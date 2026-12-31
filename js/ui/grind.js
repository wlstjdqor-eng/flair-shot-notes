// 분쇄도 (#grind). 아이폰에서 복사한 가루 사진을 붙여넣으면 100원 동전을 자로 삼아 크기를 잰다. 사진은 이 기기 안에서만 보고 저장하지 않는다
import { db, uid } from '../store.js';
import { COIN, STEPS, measure } from '../speck.js';
import { sample } from '../sample.js';
import { PHOTO, before, keep, measured, shotFor, toss, twin } from '../grind.js';
import { S } from './state.js';
import { $, by, esc, grinderOf, persist, r2, toast, when } from './base.js';
import { mine } from './drip.js';
import { MINUS, PLUS } from './plan.js';
import { goTo } from './nav.js';

// photo: 보고 있는 사진(그린 canvas), res: 잰 결과, taps: 짚어 준 동전, draft: 저장하기 전의 기록, id: 고른 기록
const me = { photo: null, res: null, taps: [], draft: null, id: null, busy: false, shotId: null, of: null };
const MOST = 125e5; // 아이패드 사파리의 canvas가 감당하는 크기
const WHY = {
    coin: ['동전을 찾지 못했어요', '사진에서 100원 동전을 눌러 주세요. 그래도 안 되면 동전 전체가 보이게 다시 찍어 주세요.'],
    dark: ['바탕이 어두워요', '흰 접시나 냅킨처럼 밝고 무늬 없는 곳에 뿌려 주세요.'],
    few: ['가루가 잘 보이지 않아요', '밝고 무늬 없는 곳에 한 꼬집 뿌리고, 가까이에서 찍어 주세요.'],
    clump: ['가루가 뭉쳐 있어요', '양을 줄이고 톡톡 쳐서 서로 닿지 않게 펴 주세요.'],
  },
  WARN = {
    far: '멀리서 찍혀 덜 정확해요. 조금 더 가까이 찍어 주세요.',
    tilt: '비스듬히 찍혔거나 다른 동전이 섞였어요. 바로 위에서 찍어 주세요.',
    clump: '뭉친 가루는 빼고 쟀어요. 더 넓게 펴면 정확해요.',
    few: '가루가 적어 덜 정확해요.',
  };
const shownOf = () => {
  const l = measured(db);
  return me.draft || by(l, me.id) || l[0] || null;
};

// 크기의 분포를 가는 선으로. 지난번 것은 옅게 깐다
const LO = Math.log(STEPS[0]),
  HI = Math.log(STEPS.at(-1));
function curve(x, old, W, H) {
  const X = v => ((Math.log(v) - LO) / (HI - LO)) * (W - 24) + 12,
    base = H - 26,
    Y = v => base - (v / 100) * (base - 26),
    // 점과 점의 가운데를 이어 부드럽게
    line = l => {
      const p = l.map((v, i) => [X(STEPS[i]), Y(v)]),
        f = v => v.toFixed(1);
      return `M${f(p[0][0])} ${f(p[0][1])}${p
        .slice(1)
        .map(([x, y], i) => `Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + x) / 2)} ${f((p[i][1] + y) / 2)}`)
        .join('')}`;
    };
  return `<svg class="bell" viewBox="0 0 ${W} ${H}" role="img" aria-label="입자 크기의 분포"><path d="M0 ${base}H${W}" stroke="var(--line)"/><path d="M${X(x.um).toFixed(1)} 20V${base}" stroke="var(--edge)"/>${
    old ? `<path d="${line(old.curve)}" fill="none" stroke="var(--ghost)" stroke-width="1.5" stroke-linejoin="round"/>` : ''
  }<path d="${line(x.curve)}" fill="none" stroke="var(--f)" stroke-width="2" stroke-linejoin="round"/>${[200, 400, 800, 1600]
    .map(v => `<text x="${X(v).toFixed(1)}" y="${H - 6}" text-anchor="middle">${v}</text>`)
    .join('')}</svg>`;
}
const gap = (x, o) => {
  const d = x.um - o.um;
  return Math.abs(d) <= o.um * 0.03 ? `${o.grind} 때와 거의 같아요` : `${o.grind} 때보다 ${Math.abs(d)}μm ${d > 0 ? '굵어요' : '고와요'}`;
};
const says = x => {
  const o = before(db, x),
    t = twin(db, x);
  return [o && `지난번 ${gap(x, o)}`, t && `${grinderOf(t.grinderId).name} ${t.grind}와 비슷해요`].filter(Boolean);
};
// 왼쪽에 사진이 있을 때만 분포를 여기에 그린다. 사진이 없으면 왼쪽에 크게 있다
const numbers = (x, pic) =>
  `<div class="size"><small>${x === me.draft ? '평균 크기' : esc(`${grinderOf(x.grinderId).name} ${x.grind}`)}${x.example ? '<span class="tag">예시</span>' : ''}</small><b>${x.um}<small>μm</small></b>${says(
    x,
  )
    .map(t => `<p>${esc(t)}</p>`)
    .join('')}</div>${pic ? curve(x, before(db, x), 336, 150) : ''}<p class="mute">${esc(`대부분 ${x.lo}~${x.hi}μm · 알갱이 ${x.n}개`)}</p>`;
const form = x =>
  `<div class="seg">${db.grinders
    .map(g => `<button type="button" data-act="grind-by" data-id="${esc(g.id)}" aria-pressed="${g.id === x.grinderId}">${esc(g.name)}</button>`)
    .join(
      '',
    )}</div><div class="line"><label for="g-dial">눈금</label><div class="step"><button type="button" data-act="grind-dial" data-d="-1" aria-label="눈금 줄이기">${MINUS}</button><input id="g-dial" type="number" inputmode="decimal" step="any" value="${esc(x.grind)}"><button type="button" data-act="grind-dial" data-d="1" aria-label="눈금 늘리기">${PLUS}</button></div></div>`;
const list = on =>
  `<ul class="sizes">${measured(db)
    .map(
      x =>
        `<li><button type="button" data-act="grind-see" data-id="${esc(x.id)}" aria-pressed="${x === on}"><span><b>${esc(grinderOf(x.grinderId).name)} ${esc(x.grind)}</b>${x.example ? '<span class="tag">예시</span>' : ''}<small>${when(x.at)}</small></span><em>${x.um}<small>μm</small></em></button></li>`,
    )
    .join('')}</ul>`;
const HOW = `<ol class="how"><li>밝고 무늬 없는 곳에 가루를 한 꼬집 뿌리고, 서로 닿지 않게 톡톡 폅니다.</li><li>100원 동전 두세 개를 가루 둘레에 놓고 바로 위에서 찍습니다. 플래시는 끕니다.</li><li>아이폰에서 사진을 복사하고, 여기서 붙여넣기를 누릅니다.</li></ol>`;

export function renderGrind() {
  const v = $('view-grind'),
    x = shownOf(),
    r = me.res,
    fresh = !!me.of && (me.of === 'new' || (x && me.of === x.id)), // 지금 보는 기록의 사진이 있다
    err = me.of === 'new' && r && r.err ? WHY[r.err] : null,
    keepTop = (v.querySelector('.right') || {}).scrollTop || 0;
  if (!me.busy && !me.of && x && x.example) return showExample(x);
  const right = me.busy
    ? '<h3>재고 있어요</h3>'
    : err
      ? `<div class="oops"><h3>${err[0]}</h3><p class="mute">${err[1]}</p></div>${HOW}<div class="ask-now"><button type="button" class="btn" data-act="grind-drop">닫기</button></div>`
      : me.draft
        ? `${numbers(me.draft, true)}${r.warn.map(w => `<p class="warn">${WARN[w]}</p>`).join('')}${form(me.draft)}<div class="ask-now"><div class="duo"><button type="button" class="btn" data-act="grind-drop">취소</button><button type="button" class="btn main" data-act="grind-keep">저장</button></div></div>`
        : `${x ? numbers(x, fresh) : ''}${x && !x.example ? `<div class="acts2"><button type="button" class="link" data-act="grind-del">이 기록 삭제</button></div>` : ''}${x && x.example ? '' : list(x)}${HOW}`;
  v.innerHTML = `<div class="left"><div class="top"><h2>분쇄도</h2><button type="button" class="btn" data-act="grind-pick"${me.busy ? ' disabled' : ''}>사진 고르기</button><button type="button" class="btn main" data-act="grind-paste"${me.busy ? ' disabled' : ''}>사진 붙여넣기</button><input type="file" id="g-file" accept="image/*" hidden></div>
    <div class="photo">${
      me.busy || fresh
        ? ''
        : x
          ? `${curve(x, before(db, x), 720, 380)}<p class="mute">사진은 저장하지 않아요.</p>`
          : '<p class="mute">사진을 붙여넣으면 여기에 보여요.</p>'
    }</div>${fresh && r && !me.busy ? `<p class="mute">${r.coins.length ? `동그라미 친 것이 100원 동전 ${r.coins.length}개예요.${me.of === 'new' ? ' 틀렸으면 눌러서 빼거나 더해 주세요.' : x && x.example ? ' 이 사진은 그려서 만든 예시예요.' : ''}` : '사진에서 100원 동전을 눌러 주세요.'}</p>` : ''}</div>
    <div class="right">${right}</div>`;
  if (me.photo && (fresh || me.busy)) {
    v.querySelector('.photo').append(me.photo);
    mark();
  }
  v.querySelector('.right').scrollTop = keepTop;
}
// 사진 위에 찾은 것을 가는 선으로 그린다
function mark() {
  const c = me.photo,
    r = me.res,
    g = c.getContext('2d');
  g.drawImage(c.clean, 0, 0);
  if (!r || me.busy) return;
  const k = c.width / r.w,
    ring = (x, y, q, w, col) => {
      g.beginPath();
      g.arc(x * k, y * k, q * k, 0, 7);
      g.lineWidth = w;
      g.strokeStyle = col;
      g.stroke();
    },
    ink = '#141312';
  for (const [x, y, q] of r.spots) ring(x, y, q + 4 / k, 1.2, ink);
  for (const o of r.coins) {
    ring(o.x, o.y, o.r, 6, '#fff');
    ring(o.x, o.y, o.r, 2.5, ink);
    g.font = '600 26px "Pretendard Variable",sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    g.fillStyle = ink;
    g.strokeText(`${COIN}mm`, o.x * k, o.y * k + 9);
    g.fillText(`${COIN}mm`, o.x * k, o.y * k + 9);
  }
}
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
// 화면에 보일 만큼 줄인 사진. 표시를 지우고 다시 그릴 수 있게 깨끗한 것을 하나 더 둔다
function show(src, w, h) {
  const k = Math.min(1, 1600 / Math.max(w, h)),
    c = canvas(w * k, h * k);
  c.clean = canvas(w * k, h * k);
  c.clean.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', '가루 사진');
  c.addEventListener('click', tap);
  me.photo = c;
}
const breath = () => new Promise(r => setTimeout(r, 40)); // "재고 있어요"가 먼저 보이게
let turn = 0; // 재는 동안 새 사진이 들어오면 앞의 것은 버린다
let example = null;
async function showExample(x) {
  const n = ++turn;
  me.of = x.id;
  me.busy = !example;
  me.res = null;
  me.photo = example && example.photo;
  if (!example) {
    renderGrind();
    await breath();
    const p = sample(PHOTO),
      c = canvas(p.w, p.h);
    c.getContext('2d').putImageData(new ImageData(p.data, p.w, p.h), 0, 0);
    const res = measure(p);
    if (n !== turn) return;
    show(c, p.w, p.h);
    example = { photo: me.photo, res };
  }
  me.busy = false;
  me.res = example.res;
  if (S.view === 'grind') renderGrind();
}
async function read(file) {
  const url = URL.createObjectURL(file),
    i = new Image();
  i.src = url;
  try {
    await i.decode();
    return i;
  } catch {
    return await createImageBitmap(file);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
  }
}
let full = null; // 재는 데 쓰는 원래 크기의 사진. 저장하거나 닫으면 버린다
export async function take(file) {
  const n = ++turn;
  let i;
  try {
    i = await read(file);
  } catch {
    return toast('사진을 읽지 못했어요.');
  }
  if (n !== turn) return;
  const w = i.naturalWidth || i.width,
    h = i.naturalHeight || i.height,
    k = Math.min(1, Math.sqrt(MOST / (w * h))),
    c = canvas(w * k, h * k),
    g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(i, 0, 0, c.width, c.height);
  show(i, w, h);
  full = { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
  c.width = c.height = 0; // 사파리는 이렇게 해야 바로 비운다
  me.taps = [];
  me.draft = null;
  me.of = 'new';
  await weigh(n);
}
async function weigh(n) {
  me.busy = true;
  me.res = null;
  if (S.view === 'grind') renderGrind();
  await breath();
  if (n !== turn) return;
  let r;
  try {
    r = measure(full, me.taps);
  } catch {
    r = { w: full.w, h: full.h, coins: [], spots: [], err: 'few' };
  }
  me.busy = false;
  me.res = r;
  if (r.err) me.draft = null;
  else {
    const { um, lo, hi, n, curve } = r,
      s = by(db.drips || [], me.shotId),
      su = me.draft || (s ? s.setup : mine());
    me.draft = { id: me.draft ? me.draft.id : uid(), at: Date.now(), grinderId: su.grinderId, grind: su.grind, um, lo, hi, n, curve };
  }
  if (S.view === 'grind') renderGrind();
}
// 동전을 눌러 넣거나 뺀다
function tap(e) {
  if (me.of !== 'new' || me.busy || !full) return;
  const b = me.photo.getBoundingClientRect();
  me.taps.push({ x: ((e.clientX - b.left) / b.width) * full.w, y: ((e.clientY - b.top) / b.height) * full.h });
  const had = me.res.coins.length;
  weigh(++turn).then(() => {
    if (me.res && !me.busy && me.res.coins.length === had) {
      me.taps.pop();
      toast('거기에서는 동전을 찾지 못했어요.');
    }
  });
}
function clear() {
  turn++;
  full = null;
  Object.assign(me, { photo: null, res: null, taps: [], draft: null, busy: false, shotId: null, of: null });
}
const picture = items => [...(items || [])].find(x => x.type.startsWith('image/'));
document.addEventListener('paste', e => {
  if (S.view !== 'grind' || $('dlg').open) return;
  const f = picture((e.clipboardData || {}).files);
  if (!f) return;
  e.preventDefault();
  take(f);
});
$('view-grind').addEventListener('change', e => {
  if (e.target.id === 'g-file') {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) take(f);
  } else if (e.target.id === 'g-dial' && me.draft) {
    const v = parseFloat(e.target.value);
    if (v >= 0 && v <= 200) me.draft.grind = r2(v);
    renderGrind();
  }
});
// 핸드드립 기록에서 왔으면 그 잔의 가루를 재는 것이다
export const grindOf = id => {
  me.shotId = id;
  if (me.draft) Object.assign(me.draft, (({ grinderId, grind }) => ({ grinderId, grind }))(by(db.drips, id).setup));
  goTo('#grind');
};
const NONE = '복사한 사진이 없어요. 사진 앱에서 사진을 복사한 뒤 다시 눌러 주세요.';
export const grindActs = {
  'grind-pick': () => $('g-file').click(),
  // 사파리는 누른 자리에 작은 "붙여넣기"를 띄우고, 그것까지 눌러야 사진을 건네준다
  'grind-paste': async () => {
    const c = navigator.clipboard;
    if (!c || !c.read) return $('g-file').click();
    let l;
    try {
      l = await c.read();
    } catch (e) {
      return toast(e.name === 'NotAllowedError' ? '손가락 옆에 뜨는 "붙여넣기"를 눌러 주세요.' : NONE);
    }
    for (const x of l) {
      const t = x.types.find(t => t.startsWith('image/'));
      if (t)
        try {
          return take(await x.getType(t));
        } catch {
          break;
        }
    }
    toast(NONE);
  },
  'grind-by': el => {
    const x = me.draft,
      own = mine();
    if (!x || x.grinderId === el.dataset.id) return;
    x.grinderId = el.dataset.id;
    // 그 그라인더로 마지막에 쓴 눈금
    const last = [...(db.drips || []), ...(db.grinds || []).map(o => ({ at: o.at, setup: o }))]
      .filter(s => s.setup.grinderId === x.grinderId)
      .sort((a, b) => b.at - a.at)[0];
    x.grind = own.grinderId === x.grinderId ? own.grind : last ? last.setup.grind : x.grinderId === 'domus' ? 22 : 26;
    renderGrind();
  },
  'grind-dial': el => {
    const x = me.draft;
    if (!x) return;
    x.grind = Math.max(0, r2(x.grind + el.dataset.d * (grinderOf(x.grinderId).step || 1)));
    renderGrind();
  },
  'grind-keep': () => {
    const x = me.draft,
      s = by(db.drips || [], me.shotId) || shotFor(db, x);
    if (!x) return;
    if (s) x.shotId = s.id;
    keep(db, x);
    persist();
    me.draft = null;
    me.of = me.id = x.id;
    me.shotId = null;
    full = null;
    renderGrind();
    toast(s ? '저장하고 핸드드립 기록에도 적었어요.' : '저장했어요.', s ? () => goTo('#dripshot/' + s.id) : null, '기록 보기');
  },
  'grind-drop': () => {
    clear();
    renderGrind();
  },
  'grind-see': el => {
    if (me.of !== el.dataset.id) clear();
    me.id = el.dataset.id;
    renderGrind();
  },
  'grind-del': () => {
    const x = shownOf();
    if (!x || x === me.draft) return;
    toss(db, x);
    persist();
    clear();
    renderGrind();
    toast('기록을 삭제했어요.', () => {
      keep(db, x);
      persist();
      me.id = x.id;
      if (S.view === 'grind') renderGrind();
    });
  },
};
