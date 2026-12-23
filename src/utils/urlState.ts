import { BADGE_FILTERS, BadgeFilter, COUNTRIES, CountryFilter, MACRO_CATEGORIES, Place } from '../types';

export interface UrlState {
  country: CountryFilter;
  q: string;
  region: string;
  sub: string;
  cat: string;
  badge: BadgeFilter;
  view: 'map' | 'list';
  place: number | null;
}

const ALL = '전체';

export function parseUrlState(search: string): UrlState {
  const params = new URLSearchParams(search);
  const get = (key: string) => params.get(key)?.trim() ?? '';
  const place = get('place');
  return {
    country: COUNTRIES.find((c) => c.code === get('country'))?.code ?? 'ALL',
    q: get('q'),
    region: get('region') || ALL,
    sub: get('sub') || ALL,
    cat: MACRO_CATEGORIES.find((c) => c === get('cat')) ?? ALL,
    badge: BADGE_FILTERS.find((b) => b.id === get('grade'))?.id ?? 'ALL',
    view: get('view') === 'list' ? 'list' : 'map',
    place: /^\d{1,9}$/.test(place) ? Number(place) : null,
  };
}

export function toQueryString(s: UrlState): string {
  const params = new URLSearchParams();
  if (s.country !== 'ALL') params.set('country', s.country);
  if (s.q.trim()) params.set('q', s.q.trim());
  if (s.region !== ALL) params.set('region', s.region);
  if (s.sub !== ALL) params.set('sub', s.sub);
  if (s.cat !== ALL) params.set('cat', s.cat);
  if (s.badge !== 'ALL') params.set('grade', s.badge);
  if (s.view === 'list') params.set('view', 'list');
  if (s.place !== null) params.set('place', String(s.place));
  return params.toString();
}

/** Current id for an id that may have been merged into another entry; null when there is no such place. */
export function resolveIds(places: Place[]): (id: number) => number | null {
  const current = new Map<number, number>();
  for (const p of places) {
    current.set(p.i, p.i);
    for (const old of p.oi ?? []) current.set(old, p.i);
  }
  return (id) => current.get(id) ?? null;
}

/** Drops regions that the data does not have (typing errors, labels of older versions) and follows merged ids. */
export function reconcile(s: UrlState, places: Place[]): UrlState {
  const inCountry = places.filter((p) => s.country === 'ALL' || p.co === s.country);
  const region = inCountry.some((p) => p.r === s.region) ? s.region : ALL;
  const sub = inCountry.some((p) => (region === ALL || p.r === region) && p.sr === s.sub) ? s.sub : ALL;
  return { ...s, region, sub, place: s.place === null ? null : resolveIds(places)(s.place) };
}
