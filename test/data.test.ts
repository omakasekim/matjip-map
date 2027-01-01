import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Place } from '../src/types';
import { COORD_ADDRESS, haversineKm } from '../src/utils/format';
import { normalize } from '../src/utils/search';
import { buildCountryList, buildIndexList, LIST_FILES } from '../src/utils/lists';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const PLACES = JSON.parse(read('public/places.json')) as Place[];
const label = (p: Place) => `#${p.i} ${p.n}`;

// Generous boxes around the places each country can have.
const BOXES: Record<Place['co'], [number, number, number, number]> = {
  KR: [33.0, 38.7, 124.5, 132.0],
  JP: [24.0, 45.6, 122.9, 146.0],
  HK: [22.15, 22.57, 113.82, 114.45],
  TW: [21.8, 25.35, 118.1, 122.1],
};

describe('places.json', () => {
  it('has every required field, filled in and trimmed', () => {
    for (const p of PLACES) {
      for (const key of ['n', 'c', 'mc', 'r', 'sr', 'a'] as const) {
        expect(p[key], `${key} of ${label(p)}`).toBe(p[key].trim());
        expect(p[key].length, `${key} of ${label(p)}`).toBeGreaterThan(0);
      }
      if (p.m) expect(p.mt, `mt of ${label(p)}`).toBeGreaterThanOrEqual(p.m.length);
    }
  });

  it('keeps every coordinate inside its country', () => {
    const outside = PLACES.filter((p) => {
      const [south, north, west, east] = BOXES[p.co];
      return p.lat < south || p.lat > north || p.lng < west || p.lng > east;
    });
    expect(outside.map(label)).toEqual([]);
  });

  it('keeps places in one building together', () => {
    const buildings = new Map<string, Place[]>();
    for (const p of PLACES) {
      const building = p.a.replace(/^(B?\d+F|B\d+|GF), /, '').replace(/, [\d-]{3,8}(?=, )/g, '');
      if (/^[A-Z]/.test(building)) buildings.set(building, [...(buildings.get(building) ?? []), p]);
    }
    const shared = [...buildings.values()].filter((list) => list.length > 1);
    expect(shared.length).toBeGreaterThan(10);
    const apart = shared.flatMap((list) => list.slice(1).filter((p) => haversineKm(list[0].lat, list[0].lng, p.lat, p.lng) > 1));
    expect(apart.map(label)).toEqual([]);
  });

  it('has no hidden or broken characters', () => {
    const broken = PLACES.filter((p) => /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\ufeff\ufffd]|[\u3099\u309a]|&(amp|lt|gt|quot|#\d+);/.test(JSON.stringify(p)));
    expect(broken.map(label)).toEqual([]);
  });

  it('lists each Tabelog page once', () => {
    const seen = new Map<string, Place>();
    const twice: string[] = [];
    for (const p of PLACES) {
      const id = p.u?.match(/(\d{7,8})\/?$/)?.[1];
      if (!id) continue;
      const other = seen.get(id);
      if (other) twice.push(`${label(other)} = ${label(p)}`);
      seen.set(id, p);
    }
    expect(twice).toEqual([]);
  });

  it('does not list one name twice at the same spot', () => {
    const byName = new Map<string, Place[]>();
    const twice: string[] = [];
    for (const p of PLACES) {
      for (const name of new Set([p.n, ...(p.an ?? [])].map(normalize))) {
        for (const other of byName.get(name) ?? []) {
          if (haversineKm(p.lat, p.lng, other.lat, other.lng) < 0.05) twice.push(`${label(other)} = ${label(p)}`);
        }
        byName.set(name, [...(byName.get(name) ?? []), p]);
      }
    }
    expect(twice).toEqual([]);
  });

  it('keeps merged ids unique so that old links and favourites still resolve', () => {
    const ids = PLACES.flatMap((p) => [p.i, ...(p.oi ?? [])]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(11025);
  });

  it('has well-formed links', () => {
    const bad = PLACES.filter((p) => p.u && !/^https:\/\/tabelog\.com\/(en\/)?[a-z]+\/A\d{4}\/A\d{6}\/\d{7,8}\/$/.test(p.u));
    expect(bad.map(label)).toEqual([]);
  });

  it('publishes no phone numbers or e-mail addresses', () => {
    const personal = PLACES.filter((p) =>
      /\b0\d{1,3}[-. ]?\d{3,4}[-. ]\d{4}\b|[\w.]+@[\w-]+\.\w+/.test([p.n, p.a, ...(p.m ?? []).map((m) => m.n)].join('\n')),
    );
    expect(personal.map(label)).toEqual([]);
  });

  it('has no placeholder prices', () => {
    expect(PLACES.filter((p) => p.m?.some((m) => m.p !== undefined && m.p < 100)).map(label)).toEqual([]);
  });

  it('names the ward or city of an address in the sub-region label', () => {
    const bad = PLACES.filter(
      (p) =>
        / -/.test(p.sr) ||
        /^[동서남북]구$|^광산구$|^고성군$/.test(p.sr) ||
        (['도쿄', '서울', '부산'].includes(p.sr) && !COORD_ADDRESS.test(p.a)),
    );
    expect(bad.map((p) => `${label(p)}: ${p.sr} / ${p.a}`)).toEqual([]);
  });

  it('does not cut Japanese city names such as 四日市市 or 大村市 short', () => {
    const cut = PLACES.filter((p) => / (四日市|廿日市|野々市|大村|田村|余市|軽井沢町)$/.test(p.sr));
    expect(cut.map((p) => `${label(p)}: ${p.sr} / ${p.a}`)).toEqual([]);
  });

  it('flags entries whose address is only a district', () => {
    const vague = PLACES.filter((p) => /^[^\d０-９]+[市区町村]$/.test(p.a));
    expect(vague.length).toBeGreaterThan(0);
    expect(vague.filter((p) => !p.q?.includes('area')).map(label)).toEqual([]);
  });

  it('points "may be the same place" notes at existing entries, both ways', () => {
    const byId = new Map(PLACES.map((p) => [p.i, p]));
    for (const p of PLACES) if (p.sm) expect(byId.get(p.sm)?.sm, label(p)).toBe(p.i);
  });
});

describe('Markdown lists and page claims', () => {
  it('are exactly what the generator makes from places.json (npm run lists)', () => {
    expect(read('LIST.md')).toBe(buildIndexList(PLACES));
    for (const [country, file] of Object.entries(LIST_FILES)) {
      expect(read(file) === buildCountryList(PLACES, country as Place['co']), `${file} is out of date`).toBe(true);
    }
  });

  it('state the real totals in the README and the page', () => {
    const total = `${PLACES.length.toLocaleString('en-US')}곳`;
    for (const file of ['README.md', 'index.html']) {
      const claims = read(file).match(/\d{1,2},\d{3}곳/g) ?? [];
      expect(claims.length, file).toBeGreaterThan(0);
      if (file === 'index.html') expect(new Set(claims)).toEqual(new Set([total]));
      else expect(claims).toContain(total);
    }
    for (const co of ['KR', 'JP', 'HK', 'TW'] as const) {
      const n = PLACES.filter((p) => p.co === co).length.toLocaleString('en-US');
      expect(read('README.md')).toMatch(new RegExp(`\\| ${n}곳 \\|.*country=${co}`));
    }
  });
});
