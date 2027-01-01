import { afterEach, describe, expect, it } from 'vitest';
import { browser, open } from './support/page';

type App = Awaited<ReturnType<typeof open>>;
let app: App;
const start = async (search: string) => (app = await open(search));

afterEach(async () => {
  await app.close();
  Object.assign(browser, { stored: {}, position: null, width: 1000 });
});

const shown = () => Number(app.text().match(/표시\s*([\d,]+)곳/)?.[1].replace(',', ''));

describe('the full list', () => {
  it('opens from a link with a country instead of a blank page', async () => {
    await start('?view=list&country=HK');
    await app.wait(100);
    expect(app.text()).toContain('전체 리스트 보기');
    expect(shown()).toBe(244);
  });

  it('shows a place on the map from its card', async () => {
    await start('?view=list');
    await app.click(app.find('button', '지도 보기'));
    await app.wait(900);
    expect(app.box.all((e: any) => e.attributes.role === 'dialog')).toHaveLength(1);
    const center = app.map().getCenter();
    expect(center.lat).toBeCloseTo(37.516291, 2);
    expect(center.lng).toBeCloseTo(127.03129, 2);

    // Again after the map was moved away, with the same card still open.
    app.map().setView([35, 129], 10, { animate: false });
    await app.click(app.find('button', '전체 리스트'));
    await app.click(app.find('button', '지도 보기'));
    await app.wait(900);
    expect(app.map().getCenter().lat).toBeCloseTo(37.516291, 2);
  });

  it('leaves the map at the chosen region', async () => {
    await start('?view=list');
    await app.click(app.find('button', '제주 ('));
    await app.wait(500);
    await app.click(app.box.all((e: any) => e.tagName === 'BUTTON' && e.textContent === '지도')[0]);
    await app.wait(500);
    const bounds = app.map().getBounds();
    expect(bounds.contains([33.3, 126.25]) && bounds.contains([33.4, 126.9])).toBe(true);
    expect(app.map().getZoom()).toBeGreaterThan(8);
  });

  it('keeps the places of the map area when the list opens', async () => {
    await start('?region=제주');
    await app.wait(900);
    await app.click(app.find('button', '지도 내'));
    const onMap = shown();
    expect(onMap).toBe(64);
    await app.click(app.find('button', '전체 리스트'));
    await app.wait(100);
    expect(shown()).toBe(onMap);
  });
});

describe('distance', () => {
  const firstNames = () => app.box.getElementsByTagName('h3').slice(0, 2).map((e: any) => e.textContent);

  it('sorts by distance when the user asks for it, and lets go of it again', async () => {
    browser.position = { latitude: 33.4996, longitude: 126.5312 };
    await start('?view=list');
    const usual = firstNames();
    const sort = () => app.box.all((e: any) => e.attributes['aria-label'] === '정렬')[0];
    await app.choose(sort(), 'name');
    await app.click(app.find('button', '내 주변'));
    expect(sort().value).toBe('distance');
    expect(app.text()).toContain('제주 제주시');
    expect(firstNames()).not.toEqual(usual);
    await app.choose(sort(), 'default');
    expect(firstNames()).toEqual(usual);
  });
});

describe('favourites', () => {
  const KEY = 'matjip_map_favorites_v2';
  const heart = (name: string) => app.find('button', `${name} 즐겨찾기`);

  it('of another tab are kept', async () => {
    browser.stored[KEY] = '[2]';
    await start('?view=list');
    browser.stored[KEY] = '[2,3]'; // saved by another tab meanwhile
    await app.click(heart('향동가'));
    expect(JSON.parse(browser.stored[KEY]).sort()).toEqual([1, 2, 3]);
    expect(app.text()).toContain('저장 (3)');
    browser.stored[KEY] = '[2]';
    await app.storageChanged(KEY);
    expect(app.text()).toContain('저장 (1)');
  });

  it('that are damaged do not count', async () => {
    browser.stored[KEY] = '[1,"2",null,{"a":1}]';
    await start('?view=list');
    expect(app.text()).toContain('저장 (1)');
  });
});

describe('on a phone', () => {
  it('keeps the chosen place above its card', async () => {
    browser.width = 390;
    await start('?place=162');
    await app.wait(900);
    const y = app.map().latLngToContainerPoint([37.552947, 127.110487]).y;
    expect(y).toBeGreaterThan(100);
    expect(y).toBeLessThan(800 * 0.4 - 16);
  });
});

describe('typing in Korean', () => {
  it('never empties the list between two syllables', async () => {
    await start('');
    const counts: number[] = [];
    for (const text of ['ㅍ', '펴', '평', '평ㅇ', '평야', '평양', '평양ㄴ', '평양내', '평양냉']) {
      await app.type(app.box.getElementsByTagName('input')[0], text);
      await app.wait(20);
      counts.push(shown());
    }
    expect(counts[0]).toBeLessThan(10494);
    expect(counts.filter((n) => !(n > 0))).toEqual([]);
  });
});
