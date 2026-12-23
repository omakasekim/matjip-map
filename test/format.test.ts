import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Place } from '../src/types';
import {
  buildDiscordChunks,
  buildMarkdownExport,
  formatMenuSummary,
  formatPlaceDiscordLine,
  formatPrice,
  getCountryLabel,
  getGoogleMapUrl,
  getKakaoMapUrl,
  getNaverMapUrl,
  getTabelogUrl,
  haversineKm,
} from '../src/utils/format';

const ALL_PLACES = JSON.parse(readFileSync(new URL('../public/places.json', import.meta.url), 'utf8')) as Place[];

const place = (overrides: Partial<Place> = {}): Place => ({
  i: 1,
  co: 'KR',
  n: '향동가',
  c: '한식',
  mc: '한식',
  r: '서울',
  sr: '서울 강남구',
  a: '서울 강남구 논현로136길 15 1층',
  lat: 37.516291,
  lng: 127.03129,
  m: [
    { n: '평양냉면', p: 16000 },
    { n: '들기름 냉면', p: 16000 },
    { n: '회냉면', p: 18000 },
    { n: '비빔냉면', p: 16000 },
    { n: '곰탕', p: 15000 },
  ],
  mt: 14,
  ...overrides,
});

describe('formatPrice', () => {
  it('formats won amounts and hides missing or non-positive prices', () => {
    expect(formatPrice(16000)).toBe('16,000원');
    expect(formatPrice(0)).toBe('');
    expect(formatPrice(-5)).toBe('');
    expect(formatPrice(undefined)).toBe('');
  });
});

describe('formatMenuSummary', () => {
  it('lists the first menus and counts the rest from the total menu count', () => {
    expect(formatMenuSummary(place())).toBe('한식 (평양냉면, 들기름 냉면, 회냉면, 비빔냉면 외 10종)');
    expect(formatMenuSummary(place(), 2)).toBe('한식 (평양냉면, 들기름 냉면 외 12종)');
  });

  it('falls back to the menu list length when the total is missing', () => {
    expect(formatMenuSummary(place({ mt: undefined }))).toBe('한식 (평양냉면, 들기름 냉면, 회냉면, 비빔냉면 외 1종)');
    expect(formatMenuSummary(place({ m: [{ n: '냉면' }], mt: undefined }))).toBe('한식 (냉면)');
  });

  it('returns just the category when there are no menus', () => {
    expect(formatMenuSummary(place({ m: [] }))).toBe('한식');
    expect(formatMenuSummary(place({ m: undefined }))).toBe('한식');
  });
});

describe('formatPlaceDiscordLine', () => {
  it('renders name, optional badge, menu summary and address', () => {
    expect(formatPlaceDiscordLine(place({ m: [], b: '미슐랭 1스타' }))).toBe(
      '- **향동가** [미슐랭 1스타] — 한식 · `서울 강남구 논현로136길 15 1층`',
    );
    expect(formatPlaceDiscordLine(place({ m: [] }))).toBe('- **향동가** — 한식 · `서울 강남구 논현로136길 15 1층`');
  });
});

describe('buildDiscordChunks', () => {
  it('returns no chunks for an empty list', () => {
    expect(buildDiscordChunks([], '전체')).toEqual([]);
  });

  it('keeps every chunk of the full dataset under the 2,000-character Discord limit and loses no place', () => {
    const title = '🇯🇵 일본 · 도쿄 · 도쿄 미나토구 · 일식·초밥 · 🏆 타베로그 백명점·4.0+';
    const chunks = buildDiscordChunks(ALL_PLACES, title, 1880);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(2000);

    const lines = chunks.flatMap((c) => c.split('\n').slice(1));
    expect(lines).toHaveLength(ALL_PLACES.length);
    expect(lines).toEqual(ALL_PLACES.map(formatPlaceDiscordLine));
  });

  it('numbers multi-part chunks and states the place count of each part', () => {
    const places = Array.from({ length: 40 }, (_, i) => place({ i, n: `식당${i}`, m: [] }));
    const chunks = buildDiscordChunks(places, '서울', 400);
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach((chunk, idx) => {
      const header = chunk.split('\n')[0];
      const count = chunk.split('\n').length - 1;
      expect(header).toBe(`## 📍 서울 (${idx + 1}/${chunks.length}) · ${count}곳`);
    });
  });

  it('does not number a single chunk', () => {
    expect(buildDiscordChunks([place({ m: [] })], '서울')).toEqual([
      '## 📍 서울 · 1곳\n- **향동가** — 한식 · `서울 강남구 논현로136길 15 1층`',
    ]);
  });
});

describe('buildMarkdownExport', () => {
  it('adds a title and total count above the chunks', () => {
    const md = buildMarkdownExport([place({ m: [] }), place({ i: 2, n: '서령', m: [] })], '서울 냉면');
    expect(md.startsWith('# 🍽️ 서울 냉면\n\n총 **2곳**')).toBe(true);
    expect(md).toContain('- **서령** — 한식');
    expect(md.endsWith('\n')).toBe(true);
  });
});

describe('haversineKm', () => {
  it('measures great-circle distance on a 6,371 km sphere', () => {
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo((2 * Math.PI * 6371) / 360, 6);
    expect(haversineKm(37.5665, 126.978, 37.5665, 126.978)).toBe(0);
    expect(haversineKm(90, 0, -90, 0)).toBeCloseTo(Math.PI * 6371, 6);
  });

  it('is symmetric', () => {
    const seoulToBusan = haversineKm(37.5665, 126.978, 35.1796, 129.0756);
    expect(seoulToBusan).toBeCloseTo(haversineKm(35.1796, 129.0756, 37.5665, 126.978), 9);
    expect(seoulToBusan).toBeGreaterThan(320);
    expect(seoulToBusan).toBeLessThan(330);
  });
});

describe('external map links', () => {
  it('searches Naver and Kakao by name plus the first two address tokens', () => {
    const q = encodeURIComponent('향동가 서울 강남구');
    expect(getNaverMapUrl(place())).toBe(`https://map.naver.com/p/search/${q}`);
    expect(getKakaoMapUrl(place())).toBe(`https://map.kakao.com/link/search/${q}`);
  });

  it('searches Google by full address, or by coordinates when they are all there is', () => {
    expect(getGoogleMapUrl(place())).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('향동가 서울 강남구 논현로136길 15 1층')}`,
    );
    const coordOnly = place({ co: 'JP', n: '鮨 さいとう', r: '도쿄', a: '도쿄 (35.66, 139.73)', lat: 35.66, lng: 139.73 });
    expect(getGoogleMapUrl(coordOnly)).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('35.66,139.73')}`,
    );
  });

  it('uses the stored Tabelog page when there is one, otherwise a Tabelog search', () => {
    expect(getTabelogUrl(place({ u: 'https://tabelog.com/tokyo/A1301/A130103/13000001/' }))).toBe(
      'https://tabelog.com/tokyo/A1301/A130103/13000001/',
    );
    expect(getTabelogUrl(place({ n: '鮨 さいとう', u: 'https://example.com/x' }))).toBe(
      `https://tabelog.com/rstLst/?vs=1&sa=&sk=${encodeURIComponent('鮨 さいとう')}`,
    );
  });

  it('labels countries with flag and name', () => {
    expect(getCountryLabel('KR')).toBe('🇰🇷 대한민국');
    expect(getCountryLabel('TW')).toBe('🇹🇼 대만');
  });
});

describe('bundled dataset', () => {
  it('matches the per-country totals stated in the README', () => {
    const byCountry = ALL_PLACES.reduce<Record<string, number>>((acc, p) => {
      acc[p.co] = (acc[p.co] ?? 0) + 1;
      return acc;
    }, {});
    expect(ALL_PLACES).toHaveLength(10494);
    expect(byCountry).toEqual({ KR: 2651, JP: 7142, HK: 244, TW: 457 });
  });

  it('has unique ids and finite coordinates for every place', () => {
    expect(new Set(ALL_PLACES.map((p) => p.i)).size).toBe(ALL_PLACES.length);
    for (const p of ALL_PLACES) {
      expect(Number.isFinite(p.lat) && Math.abs(p.lat) <= 90, `lat of #${p.i}`).toBe(true);
      expect(Number.isFinite(p.lng) && Math.abs(p.lng) <= 180, `lng of #${p.i}`).toBe(true);
    }
  });
});
