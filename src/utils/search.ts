import { COUNTRY_BY_CODE, Place } from '../types';

// Character variants that people type for the same word: traditional and simplified Chinese to the Japanese form.
const VARIANTS = new Map(
  ('麵麺 面麺 餃餃 饺餃 點点 飲飲 饮飲 壽寿 澤沢 國国 臺台 灣湾 湾湾 豐豊 關関 濱浜 滨浜 橫横 廣広 广広 龍竜 龙竜 黑黒 櫻桜 樱桜 ' +
    '燒焼 烧焼 雞鶏 鸡鶏 鷄鶏 鰻鰻 鳗鰻 圓円 會会 東東 东東 銀銀 银銀 澀渋 涩渋 環環 环環 廳庁 爾尔 沖沖 冲沖 繩縄 绳縄 縣県 县県 ' +
    '戶戸 户戸 岡岡 冈岡 島島 岛島 鐵鉄 铁鉄 鍋鍋 锅鍋 屬属 濟済 济済 齋斎 齊斉 邊辺 邉辺 團団 醬醤 酱醤 蕎蕎 荞蕎 麥麦 樓楼 館館 馆館')
    .split(' ')
    .map((pair) => [pair[0], pair[1]] as const),
);

/** Folds everything that should not matter in a search: width, case, accents, kana type, spacing, punctuation, variants. */
export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/東京都/g, '東京')
    .replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/[^\p{L}\p{N}]|ー/gu, '')
    .replace(/[\u4e00-\u9fff]/g, (c) => VARIANTS.get(c) ?? c);
}

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

function initialsOf(text: string): string {
  let out = '';
  for (const c of text) {
    const n = c.charCodeAt(0) - 0xac00;
    if (n >= 0 && n < 11172) out += INITIALS[Math.floor(n / 588)];
    else if (/[\p{L}\p{N}]/u.test(c)) out += c.toLowerCase();
  }
  return out;
}

// Korean keyboards join some neighbouring consonants: typing ㄱ and ㅅ for 국수 shows ㄳ.
const JOINED: Record<string, string> = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

const syllablesFrom = (initial: string): string => {
  const first = 0xac00 + INITIALS.indexOf(initial) * 588;
  return `[${String.fromCharCode(first)}-${String.fromCharCode(first + 587)}]`;
};

/**
 * What a word can become while its last syllable is still being typed: 평야 and 평ㅇ on the way to 평양,
 * 남 on the way to 나물. Null when the word does not end in Korean.
 */
function unfinished(raw: string): RegExp | null {
  const last = raw.slice(-1);
  const before = normalize(raw.slice(0, -1));
  if (INITIALS.includes(last) && last) return before ? new RegExp(before + syllablesFrom(last)) : null;
  const n = last.charCodeAt(0) - 0xac00;
  if (!(n >= 0 && n < 11172)) return null;
  const final = FINALS[n % 28];
  const open = last.charCodeAt(0) - (n % 28);
  if (!final) return new RegExp(`${before}[${last}-${String.fromCharCode(open + 27)}]`);
  // The final consonant can turn out to begin the next syllable: all of it, or the second half of a joined one.
  const halves = JOINED[final];
  const kept = halves ? String.fromCharCode(open + FINALS.indexOf(halves[0])) : String.fromCharCode(open);
  return new RegExp(before + kept + syllablesFrom(halves ? halves[1] : final));
}

const groups = (text: string) => text.trim().split('\n').map((line) => line.split(',').map(normalize));

// Words for one food. A search for one also finds places whose kind or name has another.
const FOODS = groups(`
라멘,일본식라면,ramen,ラーメン,拉麺
초밥,스시,sushi,寿司,鮨,すし
우동,udon,うどん,烏冬,乌冬
소바,메밀,soba,そば,蕎麦,memil
돈카츠,돈가스,돈까스,tonkatsu,とんかつ
야키토리,yakitori,焼鳥,焼き鳥,やきとり
야키니쿠,yakiniku,焼肉
텐푸라,덴푸라,tempura,天ぷら,天婦羅,天麩羅
이자카야,izakaya,居酒屋
장어,우나기,unagi,eel,うなぎ,鰻
카레,커리,curry,カレー,咖喱
가이세키,kaiseki,懐石
오코노미야키,okonomiyaki,お好み焼き
딤섬,dim sum,點心,飲茶
냉면,naengmyeon,冷麺
국밥,gukbap,クッパ
만두,교자,mandu,gyoza,dumpling,餃子,ギョーザ
피자,pizza,ピザ,披萨,披薩
햄버거,수제버거,burger,ハンバーガー,漢堡,汉堡
카페,커피,cafe,coffee,カフェ,コーヒー,珈琲,咖啡
베이커리,빵,bakery,bread,パン,麺包,麵包
프렌치,프랑스,french,フレンチ,法国菜,法國菜
이탈리안,이탈리아,italian,イタリアン
중식,chinese,中華,中国料理,中餐
한식,korean,韓国料理,韩餐,韓食
일식,japanese,和食,日本料理,日料
스테이크,steak,ステーキ,牛排
칼국수,kalguksu
삼계탕,samgyetang,参鶏湯
해산물,seafood,海鮮,海鲜
`);

// Names of one place. A search for one also finds places whose region or address has another.
const AREAS = groups(`
한국,대한민국,korea,韓国,韩国
일본,japan,日本
홍콩,hong kong,香港
대만,taiwan,台湾
서울,seoul,ソウル,首尔,首爾
부산,busan,釜山,プサン
제주,jeju,済州
인천,incheon,仁川
대구,daegu,大邱
도쿄,동경,tokyo,東京
오사카,osaka,大阪
교토,kyoto,京都
나고야,nagoya,名古屋
후쿠오카,fukuoka,福岡
홋카이도,hokkaido,北海道
삿포로,sapporo,札幌
오키나와,okinawa,沖縄
고베,kobe,神戸
요코하마,yokohama,横浜
나라,nara,奈良
히로시마,hiroshima,広島
가나자와,kanazawa,金沢
신주쿠,shinjuku,新宿
시부야,shibuya,渋谷
긴자,ginza,銀座
우에노,ueno,上野
아사쿠사,asakusa,浅草
롯폰기,roppongi,六本木
우메다,umeda,梅田
난바,namba,難波,なんば
도톤보리,dotonbori,道頓堀
구룡,kowloon,九龍
센트럴,central,中環
침사추이,tsim sha tsui,尖沙咀
몽콕,mong kok,旺角
타이베이,taipei,台北
타이중,taichung,台中
타이난,tainan,台南
가오슝,kaohsiung,高雄
신주,hsinchu,新竹
신베이,new taipei,新北
지우펀,jiufen,九份
`);

interface Indexed {
  names: string[];
  initials: string;
  kind: string;
  area: string;
  rest: string;
}

function index(p: Place): Indexed {
  const all = [p.n, ...(p.an ?? [])];
  return {
    names: all.map(normalize),
    initials: all.map(initialsOf).join('\n'),
    kind: `${normalize(p.c)}\n${normalize(p.mc)}`,
    area: [COUNTRY_BY_CODE[p.co].label, p.r, p.sr, p.a].map(normalize).join('\n'),
    rest: [p.b ?? '', ...(p.m ?? []).map((x) => x.n)].map(normalize).join('\n'),
  };
}

const synonyms = (table: string[][], word: string) => table.find((group) => group.includes(word))?.filter((w) => w !== word) ?? [];

/**
 * Returns a function that prepares a query and gives each place a score: 0 when it does not match,
 * higher when the name itself matches. Prepared places are kept, so each one is folded only once.
 * With `typing`, the last word may end in an unfinished Korean syllable; meant for a query that finds nothing otherwise.
 */
export function createSearcher() {
  const cache = new WeakMap<Place, Indexed>();
  const get = (p: Place) => {
    let entry = cache.get(p);
    if (!entry) cache.set(p, (entry = index(p)));
    return entry;
  };

  return (query: string, typing = false): ((p: Place) => number) => {
    const typed = query.trim().split(/\s+/).filter(Boolean);
    const whole = normalize(query);
    const words = typed
      .map((raw, i) => {
        const consonants = /^[ㄱ-ㅎ]+$/.test(raw);
        const word = consonants ? raw.replace(/./g, (c) => JOINED[c] ?? c) : normalize(raw);
        const partly = typing && i === typed.length - 1 ? unfinished(raw) : null;
        return { word, consonants, partly, foods: synonyms(FOODS, word), areas: synonyms(AREAS, word) };
      })
      .filter((w) => w.word);
    if (words.length === 0) return () => (typed.length === 0 ? 1 : 0);
    const wholeAreas = words.length > 1 ? synonyms(AREAS, whole) : [];
    const wholeFoods = words.length > 1 ? synonyms(FOODS, whole) : [];

    return (p) => {
      const x = get(p);
      const has = (w: string) => x.names.some((n) => n.includes(w)) || x.kind.includes(w) || x.area.includes(w) || x.rest.includes(w);
      const alike = (foods: string[], areas: string[]) =>
        foods.some((f) => x.kind.includes(f) || x.names.some((n) => n.includes(f))) || areas.some((a) => x.area.includes(a));

      const may = (pattern: RegExp) => x.names.some((n) => pattern.test(n)) || pattern.test(x.kind) || pattern.test(x.area) || pattern.test(x.rest);

      const every = words.every((w) =>
        w.consonants ? x.initials.includes(w.word) : has(w.word) || alike(w.foods, w.areas) || (w.partly !== null && may(w.partly)),
      );
      if (!every && !(whole && !words.some((w) => w.consonants) && (has(whole) || alike(wholeFoods, wholeAreas)))) return 0;
      if (x.names.includes(whole)) return 4;
      if (whole && x.names.some((n) => n.startsWith(whole))) return 3;
      if (whole && x.names.some((n) => n.includes(whole))) return 2;
      return 1;
    };
  };
}
