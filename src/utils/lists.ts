import { COUNTRIES, COUNTRY_BY_CODE, CountryCode, Place } from '../types';
import { formatMenuSummary, formatNotes } from './format';

const SITE = 'https://omakasekim.github.io/matjip-map/';

export const LIST_FILES: Record<CountryCode, string> = {
  KR: 'lists/korea.md',
  JP: 'lists/japan.md',
  HK: 'lists/hongkong.md',
  TW: 'lists/taiwan.md',
};

const count = (n: number) => `${n.toLocaleString('en-US')}곳`;

export function buildCountryList(places: Place[], country: CountryCode): string {
  const { flag, label } = COUNTRY_BY_CODE[country];
  const mine = places.filter((p) => p.co === country);
  const regions = new Map<string, Place[]>();
  for (const p of mine) regions.set(p.r, [...(regions.get(p.r) ?? []), p]);

  const sections = [...regions].sort((a, b) => b[1].length - a[1].length).map(([region, list]) => {
    const lines = list.map((p) => {
      const others = p.an ? ` (${p.an.join(', ')})` : '';
      const badge = p.b ? ` [${p.b}]` : '';
      const notes = formatNotes(p);
      return `- **${p.n}**${others}${badge} — ${formatMenuSummary(p, 3)} · \`${p.a}\`${notes ? ` · _${notes}_` : ''}`;
    });
    return `## 📍 ${region} (${count(list.length)})\n${lines.join('\n')}\n`;
  });

  return (
    `# 🍽️ ${flag} ${label} 맛집 리스트\n\n총 **${count(mine.length)}** · **식당 이름** (다른 표기) — 무슨 음식 파는지 · \`위치\`\n\n` +
    `> 🗺️ **지도에서 보기:** ${SITE}?country=${country}\n\n${sections.join('\n')}`
  );
}

export function buildIndexList(places: Place[]): string {
  const rows = COUNTRIES.filter((c) => c.code !== 'ALL').map((c) => {
    const file = LIST_FILES[c.code as CountryCode];
    const n = places.filter((p) => p.co === c.code).length;
    return `| **${c.flag} ${c.label}** | ${count(n)} | [${file}](${file}) | [지도에서 보기](${SITE}?country=${c.code}) |`;
  });
  return (
    `# 🍽️ 맛집 리스트\n\n한국 · 일본 · 홍콩 · 대만 총 **${count(places.length)}** 맛집 목록입니다.\n\n` +
    `> 🗺️ **인터랙티브 지도 앱 바로 열기:** ${SITE}\n\n` +
    `| 국가 | 수록 맛집 수 | 마크다운 리스트 | 지도 바로가기 |\n| :--- | ---: | :--- | :--- |\n${rows.join('\n')}\n`
  );
}
