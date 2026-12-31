// 원두마다 하나뿐인 그림. 컵노트에 나온 재료의 흑백 사진(art/*.webp)을 원두마다 정해진 자리에 쌓는다.
// 같은 원두는 언제나 같은 그림이 나온다. 재료 고르기와 자리 잡기는 화면을 모르는 순수한 계산이다.
import { cupOf, usual } from './taste.js';
import { SHAPES } from './shapes.js';

// [컵노트에 이런 말이 있으면, 이 재료를, 이 색으로]. 위에 있는 것부터 찾고, 찾은 말은 지우고 이어서 찾는다("럼 레이즌"은 오크통과 건포도)
const FOOD = [
  ['건포도|레이즌|대추|raisin', 'raisin', '#5b2a3c'],
  ['청포도|샤인머스캣|머스캣|green grape|muscat', 'grape', '#8ea63a'],
  ['포도|grape(?!\\s?fruit)', 'grape', '#7a1246'],
  ['딸기|스트로베리|strawberry', 'strawberry strawberry_half', '#d81f35'],
  ['블루베리|blueberry', 'blueberry', '#33417f'],
  ['라즈베리|산딸기|raspberry', 'raspberry', '#c2184b'],
  ['블랙베리|오디|복분자|blackberry', 'blackberry', '#3c1f4a'],
  ['크랜베리|cranberry', 'cranberry', '#a8152c'],
  ['블랙커런트|커런트|카시스|currant|cassis', 'currant', '#46123a'],
  ['베리|berry', 'strawberry blueberry raspberry', '#b01c45'],
  ['자몽|grapefruit', 'grapefruit', '#ee6a52'],
  ['유자|yuzu', 'yuja', '#f0c02a'],
  ['베르가못|bergamot', 'yuja', '#c9b43a'],
  ['레몬그라스|lemongrass', 'lemongrass', '#b7bf63'],
  ['레몬|lemon', 'lemon lemon_whole', '#f2d02c'],
  ['라임|lime', 'lime', '#8fb33a'],
  ['오렌지\\s?꽃|오렌지\\s?블로섬|orange blossom', 'blossom', '#f2e3c4'],
  ['귤|만다린|탄제린|한라봉|mandarin|tangerine|clementine', 'mandarin', '#f28a1c'],
  ['오렌지|orange', 'orange', '#f0811a'],
  ['시트러스|감귤류|citrus', 'orange lemon lime', '#f0a01a'],
  ['천도복숭아|복숭아|황도|백도|피치|넥타린|peach|nectarine', 'peach', '#f3a07c'],
  ['살구|apricot', 'apricot', '#ee9a45'],
  ['자두|매실|플럼|푸룬|프룬|plum|prune', 'plum', '#8e1f3f'],
  ['체리|앵두|cherry', 'cherry', '#a30f2a'],
  ['애플망고|망고|mango', 'mango', '#f4a62a'],
  ['파인애플|pineapple', 'pineapple', '#e9c23c'],
  ['사과|애플|apple', 'apple', '#bf2a30'],
  ['서양배|페어|(?:^|\\s)배(?=$|\\s)|pear', 'pear', '#c9c46a'],
  ['석류|pomegranate', 'pomegranate', '#a5122f'],
  ['무화과|fig', 'fig', '#74324f'],
  ['패션\\s?프루트|패션\\s?후르츠|패션\\s?후루츠|passion', 'passionfruit', '#e0a21f'],
  ['리치|라이치|람부탄|lychee|litchi', 'lychee', '#e58a96'],
  ['구아바|파파야|guava|papaya', 'guava', '#e8707a'],
  ['멜론|참외|수박|melon', 'melon', '#a9c26a'],
  ['열대|트로피칼|트로피컬|tropical', 'pineapple mango passionfruit', '#eeae2c'],
  ['석과|핵과|스톤\\s?(?:프루트|후르츠|후루츠)|stone fruit', 'peach apricot plum', '#e58a5a'],
  ['재스민|자스민|쟈스민|jasmin', 'jasmine', '#efe9d2'],
  ['장미|로즈(?!마리)|rose(?!mary)', 'rose', '#d0607f'],
  ['라벤더|lavender', 'lavender', '#8d7cc0'],
  ['아카시아|acacia', 'acacia', '#ecdf9a'],
  ['히비스커스|hibiscus', 'hibiscus', '#b3123f'],
  ['꽃|캐모마일|카모마일|플로럴|플로랄|플라워|블로섬|chamomile|floral|flower|blossom', 'jasmine rose blossom', '#e6b9c2'],
  ['홍차|얼\\s?그레이|루이보스|블랙\\s?티|다즐링|아쌈|earl grey|black tea', 'blacktea', '#8c3f1f'],
  ['녹차|말차|green tea|matcha', 'tealeaf', '#7c9450'],
  ['우롱|oolong', 'oolong', '#a57a3a'],
  ['민트|허브|허벌|로즈마리|바질|mint|herb|rosemary|basil', 'mint', '#5fa38a'],
  ['차(?=$|\\s)|(?:^|\\s)티(?=$|\\s)|tea', 'blacktea tealeaf', '#8c5a2f'],
  ['꿀|허니|honey', 'honeycomb', '#e2a21c'],
  ['흑설탕|황설탕|흑당|브라운\\s?슈거|설탕|sugar(?!\\s?cane)', 'sugar', '#8a5226'],
  ['캐러멜|카라멜|토피|버터\\s?스카치|누가|caramel|toffee|butterscotch', 'caramel', '#c0742a'],
  ['바닐라|vanilla', 'vanilla', '#ead9b0'],
  ['메이플|maple', 'maple', '#b0561f'],
  ['사탕수수|당밀|몰라세스|파넬라|sugar\\s?cane|molasses|panela', 'sugarcane', '#c8b45a'],
  ['카카오\\s?닙스|닙스|nibs', 'nibs cacao_pod', '#4a2518'],
  ['코코아|cocoa', 'cacao nibs', '#5a3220'],
  ['카카오|cacao', 'cacao_pod cacao', '#5a2c1a'],
  ['밀크\\s?초콜릿|milk choc', 'choc', '#8a5636'],
  ['초콜릿|초콜렛|초코|브라우니|모카|choc|brownie|mocha', 'choc', '#3f2116'],
  ['넛\\s?맥|너트\\s?맥|nutmeg', 'clove cinnamon', '#7a4a2a'],
  ['아몬드|아마레또|아마레토|almond|amaretto', 'almond', '#b57a45'],
  ['헤이즐넛|hazelnut', 'hazelnut', '#a56a38'],
  ['땅콩|피넛|peanut', 'peanut', '#c79a5c'],
  ['호두|walnut', 'walnut', '#9a6c42'],
  ['마카다미아|macadamia', 'macadamia', '#dcc39a'],
  ['피칸|pecan', 'pecan', '#8a4a24'],
  ['견과|너트|너티|넛|nut', 'almond hazelnut walnut', '#a8703c'],
  ['시나몬|계피|cinnamon', 'cinnamon', '#a4532a'],
  ['정향|클로브|clove', 'clove', '#5a3322'],
  ['후추|페퍼|pepper', 'pepper', '#4c4642'],
  ['생강|진저|ginger', 'ginger', '#d9b46a'],
  ['향신료|스파이스|스파이시|spice|spicy', 'cinnamon clove pepper', '#a14c26'],
  ['보리|맥아|곡물|몰트|귀리|오트밀|그래놀라|barley|malt|cereal', 'barley', '#cda85a'],
  ['토스트|빵|브레드|toast|bread', 'toast', '#c08a4a'],
  ['비스킷|쿠키|크래커|웨하스|크럼블|파이|biscuit|cookie', 'biscuit', '#d0a468'],
  ['고소', 'barley almond', '#c79a5c'],
  ['와인|상그리아|샴페인|wine|champagne', 'wine grape', '#6e1230'],
  ['럼|리큐르|리큐어|위스키|버번|브랜디|꼬냑|코냑|오크|rum|whisk|bourbon|brandy|cognac', 'barrel', '#7a3d1a'],
  ['요거트|요구르트|크림|우유|버터|yogh?urt|cream|butter', 'yogurt', '#f1ead9'],
  ['발사믹|식초|balsamic|vinegar', 'balsamic', '#3a1a1c'],
  ['발효|ferment', 'wine barrel', '#7a2340'],
  ['커피|coffee', 'bean', '#3a2317'],
  ['건과일|말린\\s?과일|dried fruit', 'fig raisin apricot', '#8a4a3a'],
  ['과일|프루트|후르츠|fruit', 'peach plum orange', '#d8693f', 1],
  ['달콤|단맛|스위트|sweet|캔디|사탕|젤리|시럽|잼|candy|jelly|syrup', 'caramel honeycomb', '#d9962e', 1], // 뒤의 1: 같은 말에서 다른 재료를 찾지 못했을 때만
].map(([re, what, color, vague]) => ({ re: new RegExp(re, 'i'), what: what.split(' '), color, vague }));
// 오렌지 반쪽을 1로 본 크기. 적지 않은 것은 0.8
const SIZE = {
  grapefruit: 1.1,
  orange: 1,
  lemon: 0.86,
  lemon_whole: 0.92,
  yuja: 0.9,
  lime: 0.74,
  mandarin: 0.84,
  peach: 1,
  plum: 0.86,
  apricot: 0.8,
  cherry: 0.66,
  apple: 1,
  pear: 1.05,
  grape: 0.72,
  raisin: 0.42,
  strawberry: 0.8,
  strawberry_half: 0.8,
  blueberry: 0.42,
  raspberry: 0.6,
  blackberry: 0.6,
  currant: 0.72,
  cranberry: 0.46,
  pomegranate: 1.1,
  fig: 0.84,
  passionfruit: 0.88,
  guava: 0.92,
  pineapple: 1.3,
  mango: 1.12,
  lychee: 0.7,
  melon: 1.25,
  cacao: 1,
  cacao_pod: 1.3,
  nibs: 0.4,
  almond: 0.5,
  hazelnut: 0.48,
  peanut: 0.62,
  walnut: 0.72,
  macadamia: 0.52,
  pecan: 0.58,
  bean: 0.44,
  barrel: 1.2,
  caramel: 0.62,
  sugar: 0.5,
  clove: 0.5,
  pepper: 0.36,
  vanilla: 1,
  cinnamon: 1,
  maple: 1,
  honeycomb: 1,
  toast: 1.05,
  wine: 1.05,
  yogurt: 1,
  balsamic: 1,
  jasmine: 0.74,
  blossom: 0.74,
  rose: 1,
  hibiscus: 1.05,
  lavender: 1.1,
  acacia: 1.05,
  lemongrass: 1.1,
  barley: 1.1,
  sugarcane: 0.8,
};
// 여럿 놓으면 어수선한 것
const ONCE = ['wine', 'barrel', 'balsamic', 'pineapple', 'yogurt', 'toast', 'maple'],
  UP = ['wine', 'yogurt', 'balsamic'];
// 띠에서 당겨 찍을 자리 [x, y, 반지름, 기울기]. 적지 않은 것은 가장 큰 덩어리. 씨가 둘인 것은 눈처럼 보이지 않게 돌린다
const CLOSE = {
  cherry: [-0.16, 0.06, 0.3],
  apple: [0.02, 0.05, 0.3, 1.2],
  pear: [0.02, 0.12, 0.3, 1.2],
  raisin: [0, 0, 0.38],
  cranberry: [0, 0, 0.36],
  rose: [0, 0, 0.4],
};
const LOOK = { ...Object.fromEntries(Object.keys(SHAPES).map(k => [k, 0.8])), ...SIZE };

// 컵노트를 재료로 바꾼다. 적힌 순서대로 [{ word, what: [재료…], color }]
export function foods(words) {
  const out = [];
  for (const word of words) {
    let left = word,
      hit = false;
    for (const f of FOOD)
      if (left.trim() && !(f.vague && hit) && f.re.test(left)) {
        left = left.replace(f.re, ' ');
        hit = true;
        if (!out.some(o => o.color === f.color)) out.push({ word, what: f.what, color: f.color });
      }
  }
  return out.slice(0, 6);
}
// 컵노트가 없으면 그 나라와 가공에서 흔한 향으로, 그것도 모르면 커피콩으로
export function traits(b) {
  const l = foods(cupOf(b));
  if (l.length) return l;
  const g = b && b.name ? foods(usual(b).slice(0, 3)) : [];
  return g.length ? [...g, ...foods(['커피'])] : foods(['커피']);
}

// 첫 화면의 띠. 향마다 색 하나와 사진 하나, 적힌 순서대로. 같은 사진이 두 번 나오지 않게 고른다
export function bands(b) {
  const out = [];
  for (const o of traits(b).filter((o, i, l) => l.length === 1 || o.what[0] !== 'bean')) {
    const what = o.what.find(n => !out.some(x => x.what === n));
    if (what) out.push({ what, color: o.color });
  }
  return out;
}

const seedOf = s => {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
};
const dice = a => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const put = (name, x, y, d, a, flip) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return SHAPES[name][2].map(([u, v, r]) => {
    const p = (flip ? -u : u) * d,
      q = v * d;
    return [x + p * c - q * s, y + p * s + q * c, r * d];
  });
};

// 재료를 w×h 칸에 빈틈없이 쌓는다. 큰 것부터, 이미 놓인 것에 닿는 자리에. [{ name, x, y, d(긴 쪽), a(기울기), flip }]
export function stack(b, w, h) {
  const list = traits(b),
    rnd = dice(seedOf(`${b.id}|${b.art || 0}`)),
    A = Math.sqrt(w * h),
    kinds = list.length,
    base = A * [0, 0.6, 0.58, 0.55, 0.52, 0.49, 0.46][Math.min(6, kinds)],
    out = [],
    rings = [];
  const step = Math.max(2, A / 60),
    cols = Math.ceil(w / step),
    rows = Math.ceil(h / step),
    cell = [],
    far = new Float32Array(cols * rows).fill(1e4);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) cell.push([(i + 0.5) * step, (j + 0.5) * step]);
  const add = (name, k, first) => {
    const d = base * LOOK[name] * k,
      core = SHAPES[name][2][0],
      r = core[2] * d;
    let best = null,
      top = -1e9;
    // 닿을 만한 자리: 이미 놓인 것들과의 거리가 이 재료의 반지름만 한 곳. 가장자리에서는 조금 잘려도 된다
    for (let n = 0; n < cell.length; n++) {
      const [x, y] = cell[n],
        edge = Math.min(x, w - x, y, h - y),
        gap = far[n] - r,
        s = first
          ? -Math.hypot(x - w * (0.35 + 0.3 * first[0]), y - h * (0.24 + 0.3 * first[1]))
          : gap < -r * 0.16
            ? -1e6
            : -Math.abs(gap) * 3 - Math.max(0, r * 0.45 - edge) * 1.2 - Math.hypot(x - w / 2, y - h / 2) * 0.12 + rnd() * r * 0.35;
      if (s > top) {
        top = s;
        best = [x, y];
      }
    }
    if (!best || top < -1e5) return false;
    let fit = null,
      low = 1e9;
    for (let t = 0; t < 14; t++) {
      const a = (rnd() - 0.5) * (UP.includes(name) ? 0.5 : t < 8 ? 1.1 : 6.2),
        flip = rnd() < 0.5,
        c = Math.cos(a),
        s = Math.sin(a),
        u = (flip ? -core[0] : core[0]) * d,
        v = core[1] * d,
        x = best[0] - (u * c - v * s),
        y = best[1] - (u * s + v * c);
      let over = 0;
      for (const [p, q, e] of put(name, x, y, d, a, flip)) {
        for (const [P, Q, E] of rings) over += Math.max(0, e + E - Math.hypot(p - P, q - Q));
        over += Math.max(0, -Math.min(p, w - p, q, h - q)) * 0.6;
      }
      over += Math.abs(a) * d * 0.01;
      if (over < low) {
        low = over;
        fit = { name, x, y, d, a, flip };
      }
    }
    if (!first && low > d * 0.22) return false;
    out.push(fit);
    for (const ring of put(name, fit.x, fit.y, fit.d, fit.a, fit.flip)) {
      rings.push(ring);
      for (let n = 0; n < cell.length; n++) far[n] = Math.min(far[n], Math.hypot(cell[n][0] - ring[0], cell[n][1] - ring[1]) - ring[2]);
    }
    return true;
  };
  add(list[0].what[0], 1.08, [rnd(), rnd()]);
  const all = list.flatMap((o, i) => o.what.map((name, j) => ({ name, i, j }))).sort((p, q) => p.j - q.j || p.i - q.i),
    used = Object.fromEntries(all.map(o => [o.name, 0]));
  used[list[0].what[0]] = 1;
  for (const o of all.slice(1)) if (add(o.name, 0.94 + rnd() * 0.16)) used[o.name]++;
  // 남은 틈은 들어갈 만한 재료로, 적게 나온 것부터 메운다
  for (let miss = 0, n = 0; miss < 3 && n < (kinds > 1 ? 9 : 14); n++) {
    const order = all.map(o => o.name).sort((p, q) => used[p] * LOOK[p] - used[q] * LOOK[q]);
    let ok = false;
    for (const k of [0.95, 0.78, 0.62]) {
      for (const name of order)
        if (LOOK[name] * k >= 0.3 && !(used[name] && kinds > 1 && ONCE.includes(name)) && add(name, k * (0.95 + rnd() * 0.1))) {
          used[name]++;
          ok = true;
          break;
        }
      if (ok) break;
    }
    if (!ok) miss++;
  }
  return out;
}

/* ───── 그리기 ───── */
const pics = new Map(),
  done = new Map();
const pic = name => {
  if (!pics.has(name))
    pics.set(
      name,
      new Promise((ok, no) => {
        const im = new Image();
        im.onload = () => ok(im);
        im.onerror = () => {
          pics.delete(name);
          no(new Error(name));
        };
        im.src = new URL(`../art/${name}.webp`, import.meta.url).href;
      }),
    );
  return pics.get(name);
};
const keyOf = (b, w, h, x, few, band) => [b.id, b.art || 0, b.cup, b.cup ? '' : `${b.name}|${b.origin}`, w, h, x, +few, +!!band].join('|');
function scene(g, list, imgs) {
  list.forEach((o, i) => {
    const im = imgs[i],
      k = o.d / Math.max(im.naturalWidth, im.naturalHeight),
      W = im.naturalWidth * k,
      H = im.naturalHeight * k;
    g.save();
    g.translate(o.x, o.y);
    g.rotate(o.a);
    if (o.flip) g.scale(-1, 1);
    g.shadowColor = '#000';
    g.shadowBlur = o.d * 0.16;
    g.drawImage(im, -W / 2, -H / 2, W, H);
    g.restore();
  });
}
// 띠의 칸마다 재료 하나를 가까이 당겨 찍은 것처럼 채운다
function slits(g, list, imgs, w, h) {
  const n = list.length,
    at = i => Math.round((w * i) / n);
  list.forEach((o, i) => {
    const im = imgs[i],
      x = at(i),
      W = at(i + 1) - x - (i < n - 1 ? 1 : 0),
      [u, v, r, a = 0] = CLOSE[o.what] || SHAPES[o.what][2][0],
      d = Math.max((Math.hypot(W, h) / 2 / Math.max(0.3, r)) * 0.94, h * 1.15),
      k = d / Math.max(im.naturalWidth, im.naturalHeight);
    g.save();
    g.beginPath();
    g.rect(x, 0, W, h);
    g.clip();
    g.translate(x + W / 2, h / 2);
    g.rotate(a);
    g.drawImage(im, -u * d - (im.naturalWidth * k) / 2, -v * d - (im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
    g.restore();
  });
  const f = g.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, '#06060726');
  f.addColorStop(0.45, '#06060700');
  f.addColorStop(1, '#06060773');
  g.fillStyle = f;
  g.fillRect(0, 0, w, h);
}
// 캔버스에 원두의 그림을 그린다. few: 목록에 들어가는 작은 그림. 그렸으면 true, 사진을 받지 못했으면 false
export async function paint(el, b, few = false, band = false) {
  const w = Math.round(el.clientWidth),
    h = Math.round(el.clientHeight),
    x = Math.min(3, globalThis.devicePixelRatio || 1);
  if (!w || !h) return false;
  const key = keyOf(b, w, h, x, few, band),
    show = c => {
      el.width = c.width;
      el.height = c.height;
      el.getContext('2d').drawImage(c, 0, 0);
      el.dataset.done = key;
      return true;
    };
  if (el.dataset.done === key || el.dataset.want === key) return true;
  el.dataset.want = key;
  if (done.has(key)) {
    const c = done.get(key);
    done.delete(key);
    done.set(key, c);
    return show(c);
  }
  if (band) {
    const l = bands(b);
    let imgs;
    try {
      imgs = await Promise.all(l.map(o => pic(o.what)));
    } catch {
      if (el.dataset.want === key) delete el.dataset.want;
      return false;
    }
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    c.width = Math.round(w * x);
    c.height = Math.round(h * x);
    g.scale(x, x);
    g.fillStyle = '#060607';
    g.fillRect(0, 0, w, h);
    slits(g, l, imgs, w, h);
    done.set(key, c);
    return el.dataset.want === key ? show(c) : true;
  }
  // 어디에 크게 그려도 같은 그림이 나오게 자리는 정해진 판에서 잡고, 칸에 꽉 차게 늘린다. 작은 그림은 그 판에서 첫 재료가 있는 네모를 잘라 낸 것이다
  const wide = w > h * 1.3,
    [W, H] = wide ? [400, 150] : [250, 510],
    deep = few || h < 220 ? 0 : Math.round(h * 0.15),
    top = h - deep,
    k = Math.max(w / W, top / H),
    all = stack(b, W, H),
    ox = (w - W * k) / 2,
    oy = few ? Math.min(0, Math.max(h - H * k, h / 2 - all[0].y * k)) : (top - H * k) / 2;
  const list = all.map(o => ({ ...o, x: o.x * k + ox, y: o.y * k + oy, d: o.d * k })).filter(o => o.y + o.d > 0 && o.y - o.d < top);
  let imgs;
  try {
    imgs = await Promise.all(list.map(o => pic(o.name)));
  } catch {
    if (el.dataset.want === key) delete el.dataset.want;
    return false;
  }
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = Math.round(w * x);
  c.height = Math.round(h * x);
  g.scale(x, x);
  g.fillStyle = '#060607';
  g.fillRect(0, 0, w, h);
  g.save();
  g.beginPath();
  g.rect(0, 0, w, top);
  g.clip();
  scene(g, list, imgs);
  g.restore();
  if (deep) {
    // 젖은 바닥에 비친 모습과 가느다란 빛 한 줄
    g.save();
    g.beginPath();
    g.rect(0, top, w, deep);
    g.clip();
    g.globalAlpha = 0.34;
    g.translate(0, top * 2);
    g.scale(1, -1);
    g.drawImage(c, 0, Math.round((top - deep) * x), c.width, Math.round(deep * x), 0, top - deep, w, deep);
    g.restore();
    const f = g.createLinearGradient(0, top, 0, h);
    f.addColorStop(0, '#06060700');
    f.addColorStop(1, '#060607');
    g.fillStyle = f;
    g.fillRect(0, top, w, deep);
    const u = g.createLinearGradient(0, top - 26, 0, top);
    u.addColorStop(0, '#06060700');
    u.addColorStop(1, '#060607b3');
    g.fillStyle = u;
    g.fillRect(0, top - 26, w, 26);
    const l = g.createLinearGradient(0, 0, w, 0);
    l.addColorStop(0, '#ffffff0a');
    l.addColorStop(0.42, '#ffffff5c');
    l.addColorStop(1, '#ffffff0f');
    g.fillStyle = l;
    g.fillRect(0, top - 0.75, w, 1.5);
  }
  if (!few) {
    const s = Math.round(Math.min(26, Math.max(16, Math.min(w, h) * 0.085)));
    [...new Set(traits(b).map(o => o.color))].slice(0, 5).forEach((q, i) => {
      g.fillStyle = q;
      if (h >= w) g.fillRect(0, i * s, s, s);
      else g.fillRect(i * s, 0, s, s);
    });
  } // 컵노트의 색
  done.set(key, c);
  let px = 0;
  for (const [n, v] of [...done].reverse()) {
    px += v.width * v.height;
    if (px > 9e6 && n !== key) {
      done.delete(n);
      v.width = 0;
    }
  } // 아이패드 Safari는 캔버스에 쓸 수 있는 메모리가 적다
  return el.dataset.want === key ? show(c) : true;
}
