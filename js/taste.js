// 맛을 어떻게 적는지. 화면을 모르는 순수한 계산.
// 어떤 향이 있는지는 원두가 정하고, 그 향이 얼마나 나오는지는 추출이 정한다. 그래서 향은 원두마다 다른 목록에서 세기로 적고,
// 신맛, 단맛, 쓴맛은 서로 반대가 아니라 함께 나기도 하므로 저마다 한 줄씩 세기를 찍는다(SCA 묘사 평가 양식도 따로 잰다).
// taste: overall 1~5 · sour, sweet, bitter 0(없음)~3(셈) · body -2(묽다)~2(진하다) · notes 느낀 향, lv {향: 1~3} · feel 마신 뒤의 느낌 · spurt 물총 · memo. 핸드드립은 물총 대신 dry 떫은맛 0~2. aroma 1~5는 예전 기록에만 있다
// balance -2(시다)~2(쓰다)도 예전 기록에만 있다. 고쳐 쓰지 않고, 읽을 때 tones가 신맛과 쓴맛으로 나눈다
import { guessOrigin } from './beans.js';

export const BODY = ['묽음', '살짝 묽음', '알맞음', '살짝 진함', '진함'],
  SPURT = ['없음', '조금', '많음'];
export const LV = ['', '은은', '또렷', '터짐'];
// 0.5칸씩 적은 값을 다섯 낱말로 줄인다
export const bucket = v => (v == null ? null : Math.abs(v) < 0.25 ? 0 : Math.abs(v) <= 1 ? Math.sign(v) : 2 * Math.sign(v));
// [열쇠, 이름, 세기마다의 말, 첫 칸의 값]. 신맛과 쓴맛은 1까지가 기분 좋은 정도이고 2부터 거슬린다
// 한 줄에는 얼마나 나는지만 적는다. 산뜻함, 시큼함처럼 어떤 맛인지를 섞으면 서로 반대말처럼 보인다
const MUCH = ['거의 없음', '알맞음', '조금 강함', '너무 강함'];
export const TONES = [
  ['sour', '신맛', MUCH, 0],
  ['sweet', '단맛', ['거의 없음', '은은함', '또렷함', '가득함'], 0],
  ['bitter', '쓴맛', MUCH, 0],
  ['body', '농도', BODY, -2],
];
/* 핸드드립. 산미가 장점일 때가 많아 신맛은 셋째 칸까지가 기분 좋은 정도이고, 너무 우러났는지 보는 떫은맛(dry 0~2)을 더한다. 물총은 없다 */
export const DRIP_TONES = [
  ['sour', '신맛', ['거의 없음', '은은함', '또렷함', '너무 강함'], 0],
  ...TONES.slice(1, 3),
  ['dry', '떫은맛', ['없음', '조금', '많음'], 0],
  TONES[3],
];
export const DRIP_FEELS = ['깔끔함', '긴 여운', '탁함'];
// 예전에는 느낌으로 적었고 지금은 줄에 찍는 것
const MOVED = ['단맛', '산뜻한 산미', '시면서 씀'];
export const feelOf = T => ((T && T.feel) || []).filter(x => !MOVED.includes(x));
// 신맛, 단맛, 쓴맛, 농도의 세기. 적지 않은 것은 null
export function tones(T) {
  const t = T || {},
    b = bucket(t.balance),
    had = x => (t.feel || []).includes(x),
    both = had('시면서 씀') ? 2 : null;
  return {
    sour: t.sour ?? (b < 0 ? 1 - b : (both ?? (b === 0 || had('산뜻한 산미') ? 1 : null))),
    sweet: t.sweet ?? (had('단맛') ? 2 : null),
    bitter: t.bitter ?? (b > 0 ? 1 + b : (both ?? (b === 0 ? 1 : null))),
    body: bucket(t.body),
  };
}
export const dripTones = T => ({ ...tones(T), dry: (T && T.dry) ?? null });
// 한 줄에 찍는다. 예전 기록이면 이때 새 모양으로 옮긴다
export function setTone(T, k, v) {
  if (k !== 'body') {
    const { sour, sweet, bitter } = tones(T);
    Object.assign(T, { sour, sweet, bitter });
    delete T.balance;
    if (T.feel) T.feel = feelOf(T);
  }
  T[k] = v;
}
// 신맛, 단맛, 쓴맛 가운데 하나라도 적었는지
export const told = T => {
  const t = tones(T);
  return t.sour != null || t.sweet != null || t.bitter != null;
};
// 거슬린 쪽. 시면 0보다 작고 쓰면 0보다 크다. 둘 다 적지 않았으면 null
export function lean(T) {
  const { sour, bitter } = tones(T),
    over = x => Math.max(0, (x ?? 0) - 1);
  return sour == null && bitter == null ? null : over(bitter) - over(sour);
}
// 시면서 쓰다
export const clash = T => {
  const t = tones(T);
  return t.sour >= 2 && t.bitter >= 2;
};
// 눈에 띄는 것만 한마디로
export function balWord(T) {
  if (!told(T)) return '';
  const t = tones(T);
  return (
    [
      ...(clash(T) ? ['시면서 씀'] : [t.sour >= 2 && `신맛 ${MUCH[t.sour]}`, t.bitter >= 2 && `쓴맛 ${MUCH[t.bitter]}`]),
      ['단맛 거의 없음', '', '또렷한 단맛', '가득한 단맛'][t.sweet],
    ]
      .filter(Boolean)
      .join(' · ') || '고른 맛'
  );
}
// 핸드드립에서 눈에 띄는 것만 한마디로
export function dripWord(T) {
  const t = dripTones(T);
  if (Object.values(t).every(v => v == null)) return '';
  return (
    [
      ['', '', '또렷한 신맛', '신맛 너무 강함'][t.sour],
      ['단맛 거의 없음', '', '또렷한 단맛', '가득한 단맛'][t.sweet],
      t.bitter >= 2 && `쓴맛 ${MUCH[t.bitter]}`,
      ['', '조금 떫음', '많이 떫음'][t.dry],
      t.body && bodyWord(T),
    ]
      .filter(Boolean)
      .join(' · ') || '고른 맛'
  );
}
export const bodyWord = T => (T && T.body != null ? BODY[bucket(T.body) + 2] : '');

// 향의 갈래. 정확히 무엇인지 모르겠으면 갈래 이름만 골라도 된다. 코치 창 주소에 순서로 실리므로 새 이름은 맨 뒤 갈래의 끝에만 더한다
export const WHEEL = [
  ['베리', '딸기 블루베리 라즈베리 블랙베리 크랜베리 블랙커런트'],
  ['시트러스', '레몬 라임 오렌지 자몽 귤 유자 베르가못'],
  ['과일', '복숭아 살구 자두 체리 사과 배 포도 청포도 석류 무화과 건포도'],
  ['열대과일', '망고 파인애플 패션프루트 리치 구아바 멜론'],
  ['꽃', '자스민 장미 라벤더 아카시아 히비스커스 오렌지꽃'],
  ['차', '홍차 얼그레이 녹차 우롱차 민트 레몬그라스'],
  ['달콤함', '꿀 캐러멜 흑설탕 바닐라 메이플시럽 토피 사탕수수'],
  ['초콜릿', '밀크초콜릿 다크초콜릿 카카오 코코아'],
  ['견과', '아몬드 헤이즐넛 땅콩 호두 마카다미아 피칸'],
  ['향신료', '시나몬 정향 후추 생강'],
  ['고소함', '보리 토스트 비스킷'],
  ['발효', '와인 럼 위스키 요거트 발사믹'],
].map(([name, list]) => [name, list.split(' ')]);
export const NAMES = WHEEL.flatMap(([name, list]) => [name, ...list]);
// 적힌 말이 어느 향인지. "딸기잼"은 딸기로 읽는다. 모르면 -1
export const nameIndex = x => {
  const i = NAMES.indexOf(x);
  return i >= 0
    ? i
    : NAMES.reduce(
        (best, n, i) => ((n.length > 1 || '꽃꿀'.includes(n)) && x.includes(n) && (best < 0 || n.length > NAMES[best].length) ? i : best),
        -1,
      );
};

// 마신 뒤의 느낌. 좋았으면 앞의 것, 아쉬웠으면 뒤의 것부터 보여 준다. 이것도 순서로 실린다
export const GOOD = ['깔끔함', '긴 여운', '부드러움'],
  BAD = ['떫음', '텁텁함', '풋내', '탄맛', '밋밋함'],
  FEELS = [...GOOD, ...BAD];
export const feels = (s, ...names) => !!(s && s.taste && names.some(n => (s.taste.feel || []).includes(n)));

// 두 평가가 같은지. 켰다가 다시 끈 것은 적지 않은 것과 같다. 아무것도 적지 않은 평가면 blank
const plain = (T = {}) =>
  JSON.stringify([
    ...['overall', 'body', 'aroma', 'spurt', 'dry'].map(k => T[k] ?? null),
    ...Object.values(tones(T)),
    (T.notes || []).map(n => [n, (T.lv || {})[n] || 0]).sort(),
    feelOf(T).sort(),
    (T.memo || '').trim(),
  ]);
export const sameTaste = (a, b) => plain(a || {}) === plain(b || {}),
  blank = T => sameTaste(T, {});

// 봉투에 적힌 컵노트를 하나씩 나눈다
export function cupOf(b) {
  const parts = String((b && b.cup) || '')
      .split(/[,，、·/|\n;&+]+/)
      .map(x => x.trim())
      .filter(Boolean),
    one = parts.length === 1 ? parts[0].split(/\s+/) : [];
  return [...new Set(one.length > 1 && one.filter(x => nameIndex(x) >= 0).length > 1 ? one : parts)].map(x => x.slice(0, 14)).slice(0, 8);
}
// 컵노트를 모르는 원두에서 흔히 나는 향. 나라와 가공으로 어림한다
const USUAL = {
  에티오피아: '꽃 레몬 복숭아 홍차 베리',
  케냐: '블랙커런트 자몽 자두 베리',
  콜롬비아: '오렌지 체리 캐러멜 초콜릿',
  브라질: '견과 초콜릿 캐러멜',
  과테말라: '초콜릿 오렌지 캐러멜 사과',
  코스타리카: '꿀 오렌지 자두 견과',
  파나마: '자스민 베르가못 복숭아 레몬',
  온두라스: '캐러멜 초콜릿 사과',
  엘살바도르: '초콜릿 오렌지 꿀',
  페루: '견과 초콜릿 사과',
  르완다: '홍차 오렌지 자두',
  부룬디: '홍차 자두 베리',
  탄자니아: '자몽 베리 홍차',
  인도네시아: '다크초콜릿 향신료 견과',
  예멘: '와인 건포도 초콜릿',
  블렌드: '초콜릿 견과 캐러멜 베리',
};
export function usual(b) {
  const list = (USUAL[(b && (b.origin || guessOrigin(b.name))) || ''] || '베리 시트러스 꽃 캐러멜 초콜릿 견과').split(' '),
    wild = b && /내추럴|네추럴|무산소|애너로빅|아나에어로빅|natural|anaerobic/i.test(b.name);
  return [...new Set([...(wild ? ['딸기', '블루베리', '와인'] : []), ...list])].slice(0, 6);
}
// 이 샷에 보여 줄 향. 봉투에 적힌 것, 이 원두에서 느꼈던 것, 이번에 고른 것 순서. 둘 다 없으면 흔한 향
export function palette(b, shots, T) {
  const cup = cupOf(b),
    n = new Map();
  for (const s of shots) for (const x of (s.taste && s.taste.notes) || []) n.set(x, (n.get(x) || 0) + 1);
  const known = [...new Set([...cup, ...[...n].sort((a, b) => b[1] - a[1]).map(x => x[0])])].slice(0, 7),
    now = (T && T.notes) || [];
  return [...new Set([...(cup.length || known.length > 2 ? known : [...known, ...usual(b)]), ...now])];
}
// 가장 세게 난 향의 세기. 예전 기록은 향 점수에서 옮긴다. 적지 않았으면 null
export function bloom(T) {
  const l = (T && T.notes) || [];
  return l.some(n => (T.lv || {})[n])
    ? Math.max(...l.map(n => (T.lv || {})[n] || 1))
    : T && T.aroma != null
      ? T.aroma >= 5
        ? 3
        : T.aroma >= 4
          ? 2
          : 1
      : null;
}
export const noteWords = T => ((T && T.notes) || []).map(n => [n, LV[(T.lv || {})[n] || 0]].filter(Boolean).join(' '));

// 원두 하나에서 느낀 향을 모은다. [{name, n 몇 번, lv 평균 세기}], best: 향이 가장 셌던 샷
export function profile(shots) {
  const m = new Map(),
    rated = shots.filter(s => s.taste && (s.taste.notes || []).length),
    power = s => s.taste.notes.reduce((n, x) => n + ((s.taste.lv || {})[x] || 1), 0);
  for (const s of rated)
    for (const x of s.taste.notes) {
      const o = m.get(x) || { name: x, n: 0, sum: 0 };
      o.n++;
      o.sum += (s.taste.lv || {})[x] || 1;
      m.set(x, o);
    }
  const best = [...rated].sort(
    (a, b) => (bloom(b.taste) || 0) - (bloom(a.taste) || 0) || power(b) - power(a) || (b.taste.overall || 0) - (a.taste.overall || 0),
  )[0];
  return {
    of: rated.length,
    list: [...m.values()]
      .map(o => ({ name: o.name, n: o.n, lv: o.sum / o.n }))
      .sort((a, b) => b.n * b.lv - a.n * a.lv)
      .slice(0, 5),
    best: best && (bloom(best.taste) || 0) >= 2 ? best : null,
  };
}

// Claude에게 건네는 말
export const tasteLine = T =>
  [
    T.overall != null && `총점 ${T.overall}/5`,
    ...TONES.slice(0, 3).map(([k, name, words]) => {
      const v = tones(T)[k];
      return v != null && `${name} ${v}/3(${words[v]})`;
    }),
    clash(T) && '시면서 씀',
    T.body != null && `농도 ${bodyWord(T)}`,
    T.aroma != null && `향 ${T.aroma}/5`,
    T.bloom && `향 ${LV[T.bloom]}`,
    noteWords(T).length && `느낀 향 ${noteWords(T).join(', ')}`,
    ...feelOf(T),
    T.spurt != null && `물총 ${SPURT[T.spurt]}`,
  ].filter(Boolean);
