// 원두를 나라별로 묶고, 최근에 쓴 순서로 늘어놓는다. 화면을 모르는 순수한 계산.
// [나라, 상품명에 자주 나오는 지역과 이름들]
const PLACES = [
  [
    '에티오피아',
    '에디오피아 이디오피아 예가체프 예가체페 이르가체페 이르가체프 시다마 시다모 구지 하라르 하라 리무 짐마 함벨라 우라가 첼베사 첼첼레 아리차 코케 벤사 봄베 케라모 게뎁 워르카 알로 타미루 아바야 샤키소 훈쿠테 게샤빌리지 ethiopia yirgacheffe sidama sidamo guji harrar hambela uraga chelbesa',
  ],
  [
    '콜롬비아',
    '컬럼비아 우일라 나리뇨 카우카 톨리마 킨디오 안티오키아 산탄데르 수프리모 엘파라이소 라팔마 몬테블랑코 핑크버번 colombia huila narino nariño cauca tolima quindio supremo',
  ],
  ['케냐', '키린야가 니에리 키암부 엠부 무랑아 키리냐가 kenya kirinyaga nyeri kiambu'],
  ['브라질', '세하도 모지아나 술데미나스 미나스 카르모 바이아 산토스 brazil brasil cerrado mogiana'],
  ['과테말라', '안티구아 우에우에테낭고 아카테낭고 코반 아티틀란 guatemala antigua huehuetenango acatenango'],
  ['코스타리카', '타라주 따라주 센트럴밸리 웨스트밸리 costarica tarrazu'],
  ['파나마', '보케테 보케떼 에스메랄다 볼칸 panama boquete esmeralda'],
  ['온두라스', '코판 마르칼라 산타바바라 honduras copan marcala'],
  ['엘살바도르', '산타아나 아파네카 파카마라 elsalvador salvador'],
  ['니카라과', '히노테가 마타갈파 nicaragua jinotega matagalpa'],
  ['페루', '카하마르카 쿠스코 peru cajamarca'],
  ['볼리비아', '카라나비 bolivia caranavi'],
  ['에콰도르', '로하 피친차 ecuador pichincha'],
  ['멕시코', '치아파스 오악사카 mexico chiapas oaxaca'],
  ['자메이카', '블루마운틴 jamaica bluemountain'],
  ['르완다', '냐마셰케 rwanda nyamasheke'],
  ['부룬디', '카얀자 은고지 burundi kayanza ngozi'],
  ['탄자니아', '킬리만자로 음베야 tanzania kilimanjaro'],
  ['우간다', '르웬조리 uganda rwenzori'],
  ['콩고', '키부 congo kivu'],
  ['예멘', '모카마타리 하라즈 yemen'],
  ['인도네시아', '만델링 만데링 수마트라 토라자 가요 자바 발리 플로레스 린통 indonesia mandheling sumatra toraja gayo lintong'],
  ['인도', '몬순 말라바 indian india monsoon'],
  ['베트남', '달랏 vietnam dalat'],
  ['태국', '도이창 thailand doichang'],
  ['중국', '운남 윈난 china yunnan'],
  ['파푸아뉴기니', '시그리 papuanewguinea papua png sigri'],
  ['하와이', '코나 hawaii kona'],
];
export const BLEND = '블렌드',
  OTHER = '기타';
export const ORIGINS = [...PLACES.map(p => p[0]), BLEND];

// 상품명에서 나라를 읽는다. 나라가 둘 이상이거나 블렌드라고 적혀 있으면 블렌드, 모르겠으면 빈 글자
export function guessOrigin(name, all = false) {
  const low = String(name || '').toLowerCase(),
    flat = low.replace(/[^0-9a-zñ가-힣]+/g, ''),
    words = low
      .split(/[^0-9a-zñ가-힣]+/)
      .map(w => w.replace(/(커피|원두)$/, ''))
      .filter(Boolean);
  if (!all && /블렌드|블랜드|blend/.test(flat)) return BLEND;
  // 나라 이름은 어디에 붙어 있어도 읽는다. 지역 이름은 낱말의 첫머리에 있을 때만, 짧으면 낱말째 같을 때만 읽는다("가요계"는 가요가 아니다)
  const country = n => (n === '인도' ? flat.replaceAll('인도네시아', '') : flat).includes(n);
  const place = w =>
    w.length < (/^[a-z]/.test(w) ? 5 : 3) ? words.includes(w) : words.some(x => x.startsWith(w)) || (w.length > 4 && flat.includes(w));
  let hit = PLACES.filter(([n]) => country(n));
  if (!hit.length) hit = PLACES.filter(([, list]) => list.split(' ').some(place));
  if (all) return hit.map(p => p[0]);
  return hit.length > 1 ? BLEND : hit.length ? hit[0][0] : '';
}
// 쇼핑몰 상품명을 그대로 붙여 넣으면 앞의 [로스터리]와 몇 g인지를 떼어 내고, 로스팅 정도도 적혀 있으면 읽는다
export function readLabel(text) {
  const m = String(text || '').match(/^\s*[[(【]([^\])】]+)[\])】]\s*(.+)$/),
    roaster = m ? m[1].trim() : '';
  let name = (m ? m[2] : String(text || '')).trim(),
    size = null;
  const w = name.match(/(^|[\s([,/·_-])(\d{2,4}|\d(?:\.\d+)?)\s*(kg|g|킬로|그램)(?=$|[\s)\],/·_-])/i);
  if (w) {
    const g = w[2] * (/k|킬/i.test(w[3]) ? 1000 : 1);
    if (g >= 50 && g <= 5000) {
      size = g;
      const rest = name
        .replace(w[0], w[1])
        .replace(/[([]\s*[)\]]/g, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s,/·_-]+$/, '')
        .trim();
      if (rest) name = rest;
    }
  }
  return { name, roaster, size, level: (name.match(/중약배전|중강배전|약배전|중배전|강배전/) || [''])[0] };
}
export const originOf = b => b.origin || guessOrigin(b.name) || OTHER;
// 블렌드에 섞은 산지로 적을 수 있는 나라
export const cleanMix = l => [...new Set([l || []].flat())].filter(x => ORIGINS.includes(x) && x !== BLEND);
// 원두 이름 곁에 적는 산지. 블렌드는 섞은 나라들을 적는다. 이름에 이미 있는 나라는 되풀이하지 않는다
export const fromText = b => {
  const from = originOf(b),
    mix = from === BLEND ? cleanMix(b.mix) : [];
  return mix.length ? mix.join(' + ') : from === OTHER || b.name.includes(from) ? '' : from;
};

// 원두를 추가한 때. 예전 기록에는 없어서 만든 순간이 담긴 id에서 읽는다
export const bornAt = b => {
  if (b.at) return b.at;
  const t = parseInt(String(b.id).slice(0, 8), 36);
  return /^[0-9a-z]{9,}$/.test(b.id) && t > 16e11 && t < 4e12 ? t : 0;
};

// 고정한 원두가 맨 위, 다음은 먼저 마실 원두, 나머지는 나라별로. 나라와 원두 모두 최근에 쓴 것이 먼저다. used(id)는 마지막으로 내린 때
export function groupBeans(beans, used = () => 0, first = () => false) {
  const wait = beans.filter(b => b.wait && !b.done);
  if (wait.length) {
    const l = groupBeans(
      beans.filter(b => !wait.includes(b)),
      used,
      first,
    );
    l.groups.unshift({ name: '오는 중', wait: true, beans: wait.sort((a, b) => bornAt(b) - bornAt(a)) });
    return l;
  }
  const last = new Map(beans.map(b => [b, Math.max(used(b.id) || 0, bornAt(b))])),
    sort = l => l.sort((a, b) => last.get(b) - last.get(a)),
    out = [];
  const open = beans.filter(b => !b.done),
    pins = sort(open.filter(b => b.pin));
  if (pins.length) out.push({ name: '고정', pin: true, beans: pins });
  const soon = sort(open.filter(b => !b.pin && first(b)));
  if (soon.length) out.push({ name: '먼저 마시기', beans: soon });
  const map = new Map();
  for (const b of sort(open.filter(b => !b.pin && !soon.includes(b)))) {
    const o = originOf(b);
    if (!map.has(o)) map.set(o, []);
    map.get(o).push(b);
  }
  for (const [name, list] of map) out.push({ name, beans: list });
  return { groups: out, done: sort(beans.filter(b => b.done)) };
}

// 글자를 주소에 실을 수 있게 바꾸고 되돌린다
export const toLink = x =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
export const fromLink = x =>
  JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

// 판매처에서 읽은 원두 정보를 주소 하나에 담는다. 그 주소를 열면 원두 추가 창이 채워진 채로 열린다(tools/bean.mjs).
// name 부르기 쉬운 이름, title 판매처의 상품명, roaster, level, cup, origin, mix 블렌드에 섞은 나라들, sizes 파는 양[g], prices 그 양마다의 값[원], roast 로스팅한 날, url 판매처
const LEVEL = ['약배전', '중약배전', '중배전', '중강배전', '강배전'];
export const text = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
export function packBean(x) {
  const a = {
    n: x.name,
    t: x.title,
    r: x.roaster,
    l: x.level,
    c: x.cup,
    o: x.origin,
    m: [x.mix || []].flat(),
    g: [x.sizes || []].flat(),
    p: [x.prices || []].flat(),
    d: x.roast,
    u: x.url,
  };
  for (const k of Object.keys(a)) if (!a[k] || !a[k].length) delete a[k];
  return '#bean-' + toLink(a);
}
// 글 속에 그런 주소가 있으면 원두 정보로. 없으면 null, 깨졌으면 false
export function readBean(from) {
  const m = String(from || '').match(/#bean-([\w-]+)/);
  if (!m) return null;
  try {
    const a = fromLink(m[1]),
      name = text(a.n, 60) || text(a.t, 60);
    if (!name) return false;
    return {
      name,
      title: text(a.t, 160),
      roaster: text(a.r, 40),
      level: LEVEL.includes(a.l) ? a.l : '',
      cup: text(a.c, 160),
      origin: [...ORIGINS, OTHER].includes(a.o) ? a.o : '',
      ...(m => (m.length ? { mix: m } : {}))(cleanMix(a.m)),
      ...(l => ({ sizes: l.map(x => x[0]), prices: l.map(x => x[1]) }))(
        [a.g]
          .flat()
          .map((g, i) => [g, [a.p].flat()[i]])
          .filter(([g]) => typeof g === 'number' && g >= 20 && g <= 5000)
          .slice(0, 4)
          .map(([g, p]) => [g, typeof p === 'number' && p >= 100 && p <= 1e6 ? Math.round(p) : null]),
      ),
      roast: /^\d{4}-\d\d-\d\d$/.test(a.d) ? a.d : '',
      url: /^https:\/\/[^\s"'<>]+$/.test(a.u) ? a.u.slice(0, 300) : '',
    };
  } catch {
    return false;
  }
}
// 전에 산 같은 원두. 판매처 주소나 이름이 같은 것
export function sameBean(x, beans) {
  const flat = s =>
    String(s || '')
      .replace(/[^0-9a-z가-힣]/gi, '')
      .toLowerCase();
  return (
    beans.find(
      b =>
        !b.example &&
        ((x.url && b.url === x.url) || (flat(b.name) === flat(x.name) && (!x.roaster || !b.roaster || flat(b.roaster) === flat(x.roaster)))),
    ) || null
  );
}
