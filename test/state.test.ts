import { describe, expect, it } from 'vitest';
import type { Place } from '../src/types';
import { parseUrlState, reconcile, toQueryString } from '../src/utils/urlState';
import { escapeHtml } from '../src/utils/html';
import { buildDiscordChunks, getGoogleMapUrl, getKakaoMapUrl, getNaverMapUrl } from '../src/utils/format';

const place = (o: Partial<Place>): Place => ({
  i: 1, co: 'KR', n: '식당', c: '한식', mc: '한식', r: '서울', sr: '서울 강남구', a: '서울 강남구 테스트로 1', lat: 37.5, lng: 127.03, ...o,
});

describe('sharing links', () => {
  it('round-trips every filter, the grade included', () => {
    const qs = '?country=JP&q=%E9%AE%A8&region=%EB%8F%84%EC%BF%84&sub=%EB%8F%84%EC%BF%84+%EC%8B%9C%EB%B6%80%EC%95%BC%EA%B5%AC&cat=%EC%9D%BC%EC%8B%9D%C2%B7%EC%B4%88%EB%B0%A5&grade=MICHELIN&view=list&place=7';
    expect(`?${toQueryString(parseUrlState(qs))}`).toBe(qs);
    expect(parseUrlState(qs).badge).toBe('MICHELIN');
  });

  it('ignores values that do not exist instead of showing an empty page', () => {
    const s = parseUrlState('?country=XX&cat=nope&grade=constructor&view=zzz&place=1e3');
    expect(s).toEqual(parseUrlState(''));
    const places = [place({}), place({ i: 2, co: 'JP', r: '도쿄', sr: '도쿄 시부야구' })];
    expect(reconcile(parseUrlState('?region=없음&sub=없음'), places)).toMatchObject({ region: '전체', sub: '전체' });
    expect(reconcile(parseUrlState('?country=KR&region=도쿄'), places).region).toBe('전체');
    expect(reconcile(parseUrlState('?country=JP&region=도쿄&sub=도쿄 시부야구'), places)).toMatchObject({ region: '도쿄', sub: '도쿄 시부야구' });
  });

  it('follows links to an id that was merged into another entry', () => {
    const places = [place({ i: 5, oi: [9] })];
    expect(reconcile(parseUrlState('?place=9'), places).place).toBe(5);
    expect(reconcile(parseUrlState('?place=77'), places).place).toBeNull();
  });
});

describe('escapeHtml', () => {
  it('makes names safe for map tooltips', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe('&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;');
  });
});

describe('map links lead to the right place', () => {
  const mingles = place({ n: 'Mingles', a: '2F, 19 Dosan-daero 67-gil, Gangnam-gu, Seoul, 06016, South Korea', lat: 37.52535, lng: 127.04426 });

  it('does not search Naver or Kakao for the floor number of a romanised address', () => {
    expect(getNaverMapUrl(mingles)).toBe(`https://map.naver.com/p/search/${encodeURIComponent('Mingles 서울 강남구')}`);
    expect(getKakaoMapUrl(mingles)).toBe(`https://map.kakao.com/link/map/${encodeURIComponent('Mingles')},37.52535,127.04426`);
  });

  it('searches Google by address when the address merely contains brackets and a comma', () => {
    const p = place({ n: '용문해장국', a: '서울 용산구 효창원로 110 1층, 용문해장국 (용문동)' });
    expect(new URL(getGoogleMapUrl(p)).searchParams.get('query')).toBe(`${p.n} ${p.a}`);
  });

  it('opens the exact coordinates when they are all that is known, not another branch', () => {
    const p = place({ co: 'JP', n: 'Ichiran Ramen', r: '도쿄', a: '도쿄 신주쿠구 (35.6906, 139.7028)', lat: 35.690612, lng: 139.702811 });
    expect(new URL(getGoogleMapUrl(p)).searchParams.get('query')).toBe('35.690612,139.702811');
  });
});

describe('Discord blocks', () => {
  it('stay under 2,000 characters even with a very long search in the title', () => {
    const places = Array.from({ length: 80 }, (_, i) => place({ i, n: `식당 ${i} ${'가'.repeat(30)}` }));
    for (const chunk of buildDiscordChunks(places, `"${'긴 검색어 '.repeat(400)}"`)) expect(chunk.length).toBeLessThanOrEqual(2000);
  });
});
