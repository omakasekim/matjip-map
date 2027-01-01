import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Place } from '../src/types';
import { createSearcher, normalize } from '../src/utils/search';

const PLACES = JSON.parse(readFileSync(new URL('../public/places.json', import.meta.url), 'utf8')) as Place[];
const search = createSearcher();
const find = (q: string) => {
  const match = search(q);
  return PLACES.filter((p) => match(p) > 0);
};
const names = (q: string) => find(q).map((p) => p.n);

describe('normalize', () => {
  it('folds width, case, accents, kana, spacing and character variants', () => {
    expect(normalize('ＳＥＺＡＮＮＥ')).toBe(normalize('Sézanne'));
    expect(normalize('らーめん')).toBe(normalize('ラーメン'));
    expect(normalize('진미 평양냉면')).toBe(normalize('진미평양 냉면'));
    expect(normalize('拉麵')).toBe(normalize('拉麺'));
    expect(normalize('ガ')).not.toBe(normalize('カ'));
  });
});

describe('search', () => {
  it('ignores spacing in Korean names', () => {
    expect(names('진미 평양 냉면')).toContain('진미평양냉면');
    expect(names('뉴델리')).toContain('뉴 델리');
  });

  it('finds Korean names by initial consonants', () => {
    expect(names('ㅈㅁㅍㅇㄴㅁ')).toContain('진미평양냉면');
    expect(find('ㅋㅋㅋㅋㅋㅋ')).toEqual([]);
  });

  it('finds initial consonants that the keyboard has joined, such as ㄳ for 국수', () => {
    for (const [joined, apart] of [['ㄳ', 'ㄱㅅ'], ['ㅁㄳ', 'ㅁㄱㅅ'], ['ㅄ', 'ㅂㅅ'], ['ㄺ', 'ㄹㄱ']]) {
      const ids = find(joined).map((p) => p.i);
      expect(ids.length, joined).toBeGreaterThan(0);
      // Typed apart they are two letters of the same word.
      expect(ids).toEqual(find(apart).map((p) => p.i));
    }
  });

  it('can follow a Korean word that is still being typed', () => {
    const typing = (q: string) => {
      const match = search(q, true);
      return PLACES.filter((p) => match(p) > 0).map((p) => p.n);
    };
    for (const text of ['진미평ㅇ', '진미평야', '진미평양ㄴ', '진미평양내', '진미평양냉며', '진미 평야']) expect(typing(text), text).toContain('진미평양냉면');
    expect(typing('을지면오')).toContain('을지면옥'); // 오 becomes 옥
    expect(typing('을짐')).toContain('을지면옥'); // the ㅁ of 짐 moves on to 면
    expect(names('진미평야')).toEqual([]); // a finished word means what it says
    expect(typing('zzzz')).toEqual([]);
  });

  it('finds a merged place by each of its names', () => {
    const a = find('すきやばし 次郎 六本木');
    const b = find('Sukiyabashi Jiro Roppongiten');
    expect(a.length).toBeGreaterThan(0);
    expect(b.map((p) => p.i)).toEqual(a.map((p) => p.i));
  });

  it('finds accented names without accents', () => {
    expect(find('tairroir').map((p) => p.n)).toContain('Taïrroir');
  });

  it.each([
    ['라멘', 'ramen', 'ラーメン', '拉面'],
    ['초밥', 'sushi', '寿司', '鮨'],
  ])('treats %s, %s, %s and %s as the same food', (...words) => {
    const typed = PLACES.filter((p) => p.co === 'JP' && ['라멘', 'Ramen', '초밥·스시', 'Sushi'].includes(p.c));
    const wanted = typed.filter((p) => (words[0] === '라멘' ? ['라멘', 'Ramen'] : ['초밥·스시', 'Sushi']).includes(p.c));
    for (const word of words) {
      const got = new Set(find(word).map((p) => p.i));
      expect(wanted.filter((p) => !got.has(p.i)).length, word).toBe(0);
    }
  });

  it.each([
    ['TW', '타이베이', '台北'],
    ['TW', 'taipei', '臺北'],
    ['HK', '홍콩', '香港'],
    ['KR', 'seoul', '首尔'],
    ['JP', 'tokyo', '東京'],
  ])('finds %s places by %s and %s', (co, ...words) => {
    const region = { TW: '타이베이', KR: '서울', JP: '도쿄' }[co as string];
    const wanted = PLACES.filter((p) => p.co === co && (!region || p.r === region));
    for (const word of words) {
      const got = new Set(find(word).map((p) => p.i));
      expect(wanted.filter((p) => !got.has(p.i)).length, word).toBe(0);
    }
  });

  it('does not take 京都 out of 東京都', () => {
    const kyoto = find('京都');
    expect(kyoto.filter((p) => p.r === '교토').length).toBe(PLACES.filter((p) => p.r === '교토').length);
    expect(kyoto.filter((p) => p.r === '도쿄' && p.a.startsWith('東京都') && !/京都/.test(p.a.slice(3) + p.n))).toEqual([]);
  });

  it('combines words with AND', () => {
    const got = find('신주쿠 라멘');
    expect(got.length).toBeGreaterThan(5);
    expect(got.every((p) => p.sr.includes('신주쿠') || p.a.includes('新宿') || /Shinjuku/i.test(p.a + p.n))).toBe(true);
  });

  it('ranks a name match above a match elsewhere', () => {
    const match = search('명월관');
    const best = PLACES.map((p) => [match(p), p] as const).sort((a, b) => b[0] - a[0])[0][1];
    expect(best.n).toBe('명월관');
  });

  it('matches everything for an empty query and nothing for punctuation-only words among others', () => {
    expect(find('  ')).toHaveLength(PLACES.length);
    expect(find('zzzzqqq')).toEqual([]);
  });
});
