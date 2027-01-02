// 분쇄도 (#grind). 아이폰에서 복사한 가루 사진을 붙여넣으면 측정판이나 100원 동전을 자로 삼아 크기를 잰다. 사진은 이 기기 안에서만 보고 저장하지 않는다
import { db, uid } from '../store.js';
import { BOARD, COIN, STEPS, heft, measure } from '../speck.js';
import { sample } from '../sample.js';
import { PHOTO, beanCalled, before, keep, linked, measured, retag, shotFor, toss, twin } from '../grind.js';
import { beansAt, dials, goodSize, points, sizeAt, usual } from '../sizes.js';
import { about, learnDrips } from '../next.js';
import { LEVELS } from '../fit.js';
import { beanOpts } from './beaninfo.js';
import { S } from './state.js';
import { $, beanName, by, dots, esc, grinderOf, persist, r2, toast, when } from './base.js';
import { mine } from './drip.js';
import { CHEV, MINUS, PLUS } from './plan.js';
import { SHUT, atWin, bar, pop } from './window.js';
import { goTo } from './nav.js';

// photo: 보고 있는 사진(그린 canvas), res: 잰 결과, taps: 짚어 준 동전, draft: 저장하기 전의 기록, id: 고른 기록
// by: 모아 보기에서 고른 그라인더, dial: 고른 눈금, shut: 고른 눈금을 다시 눌러 기록을 접어 두었는지
// 여러 장을 고르면 batch: 한 장마다 { file, res, taps, draft, own }, now: 그 가운데 보고 있는 것(위의 값들은 now의 것이다), run: 몇 번째를 재는 중인지
const me = {
  photo: null,
  res: null,
  taps: [],
  draft: null,
  id: null,
  busy: false,
  shotId: null,
  of: null,
  batch: null,
  now: null,
  run: 0,
  by: '',
  dial: null,
  shut: false,
};
const MOST = 125e5; // 아이패드 사파리의 canvas가 감당하는 크기
const WHY = {
    coin: ['동그라미를 찾지 못했어요', '사진에서 측정판의 동그라미나 100원 동전을 눌러 주세요. 그래도 안 되면 전체가 보이게 다시 찍어 주세요.'],
    dark: ['바탕이 어두워요', '측정판이나 흰 종이처럼 밝고 무늬 없는 곳에 뿌려 주세요.'],
    few: ['가루가 잘 보이지 않아요', '밝고 무늬 없는 곳에 한 꼬집 뿌리고, 가까이에서 찍어 주세요.'],
    open: ['사진을 열지 못했어요', '아이폰에서 다시 찍거나, 다른 사진을 골라 주세요.'],
    clump: ['가루가 뭉쳐 있어요', '양을 줄이고 톡톡 쳐서 서로 닿지 않게 펴 주세요.'],
  },
  WARN = {
    far: '멀리서 찍혀 덜 정확해요. 조금 더 가까이 찍어 주세요.',
    tilt: '비스듬히 찍혔거나 다른 동전이 섞였어요. 바로 위에서 찍어 주세요.',
    clump: '뭉친 가루는 빼고 쟀어요. 더 넓게 펴면 정확해요.',
    few: '가루가 적어 덜 정확해요.',
  };
const SHORT = { coin: '동그라미 없음', dark: '어두움', few: '가루 적음', clump: '뭉침', open: '열 수 없음', far: '멂', tilt: '비스듬함' };
const shownOf = () => {
  const l = measured(db);
  return me.draft || by(l, me.id) || (l[0] && l[0].example ? l[0] : null);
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
    old ? `<path d="${line(heft(old.curve))}" fill="none" stroke="var(--ghost)" stroke-width="1.5" stroke-linejoin="round"/>` : ''
  }<path d="${line(heft(x.curve))}" fill="none" stroke="var(--f)" stroke-width="2" stroke-linejoin="round"/>${[200, 400, 800, 1600]
    .map(v => `<text x="${X(v).toFixed(1)}" y="${H - 6}" text-anchor="middle">${v}</text>`)
    .join('')}</svg>`;
}
// 그라인더마다 부르는 말. 코만단테는 클릭으로 센다
const clicky = id => id === 'c40',
  dialOf = x => (clicky(x.grinderId) ? `${x.grind}클릭` : `${x.grind}`),
  dialName = x => (clicky(x.grinderId) ? dialOf(x) : `분쇄도 ${x.grind}`),
  fullDial = x => `${grinderOf(x.grinderId).name} ${dialOf(x)}`,
  alike = x => `${fullDial(x)}${clicky(x.grinderId) ? '과' : '와'} 비슷해요`;
const gap = (x, o) => {
  const d = x.um - o.um;
  return Math.abs(d) <= o.um * 0.03 ? `${dialOf(o)} 때와 거의 같아요` : `${dialOf(o)} 때보다 ${Math.abs(d)}μm ${d > 0 ? '굵어요' : '고와요'}`;
};
const says = x => {
  const u = !x.old && !x.example && usual(db, x);
  if (u) {
    const d = x.um - u.um;
    return [Math.abs(d) <= u.um * 0.03 ? `평소 ${dialOf(x)}만큼 갈렸어요` : `평소 ${dialOf(x)}보다 ${Math.abs(d)}μm ${d > 0 ? '굵어요' : '고와요'}`];
  }
  const o = before(db, x),
    t = twin(db, x);
  return [o && `지난번 ${gap(x, o)}`, t && alike(t)].filter(Boolean);
};
const tag = x => (x.example || x.old ? `<span class="tag">${x.old ? '예전 방식' : '예시'}</span>` : '');
// 왼쪽에 사진이 있을 때만 분포를 여기에 그린다. 사진이 없으면 왼쪽에 크게 있다
const numbers = (x, pic) =>
  `<div class="size"><small>${x === me.draft ? (me.batch ? `사진 ${me.batch.indexOf(me.now) + 1}` : '평균 크기') : esc(fullDial(x))}${tag(x)}</small><b>${x.um}<small>μm</small></b>${says(
    x,
  )
    .map(t => `<p>${esc(t)}</p>`)
    .join('')}</div>${pic ? curve(x, before(db, x), 336, 150) : ''}<p class="mute">${esc(`대부분 ${x.lo}~${x.hi}μm · 알갱이 ${x.n}개`)}</p>`;
const form = x =>
  `<div class="seg">${db.grinders
    .map(g => `<button type="button" data-act="grind-by" data-id="${esc(g.id)}" aria-pressed="${g.id === x.grinderId}">${esc(g.name)}</button>`)
    .join(
      '',
    )}</div><div class="line"><label for="g-dial">${clicky(x.grinderId) ? '클릭' : '분쇄도'}</label><div class="step"><button type="button" data-act="grind-dial" data-d="-1" aria-label="더 곱게">${MINUS}</button><input id="g-dial" type="number" inputmode="decimal" step="any" value="${esc(x.grind)}"><button type="button" data-act="grind-dial" data-d="1" aria-label="더 굵게">${PLUS}</button></div></div><div class="line bean"><label for="g-bean">원두</label><label class="cap"><b>${esc(x.beanId ? dots([beanName(x.beanId), (by(db.beans, x.beanId) || {}).level]) : '원두 미지정')}</b>${CHEV}<select id="g-bean" aria-label="원두">${beanOpts(x.beanId || '')}</select></label></div>`;
// 같은 눈금으로 갈았을 때 원두마다 나오는 크기. 레시피의 분쇄도가 여기에 맞춰 옮겨진다
function apart(d) {
  const l = beansAt(db, d.grinderId, d.grind);
  return l.length < 2
    ? ''
    : `<div class="apart"><h3>${esc(dialName(d))}에서 원두마다</h3><dl class="roasts">${l
        .map(
          o =>
            `<div><dt><span>${esc(beanName(o.id))}</span><small>${esc(dots([LEVELS[o.level], `${o.n}장`, o.same !== d.grind && `보통 크기는 ${dialOf({ ...d, grind: o.same })}`]))}</small></dt><dd>${o.um}μm</dd></div>`,
        )
        .join('')}</dl><p class="mute">핸드드립의 시작 분쇄도에 반영돼요.</p></div>`;
}
// 이미 잰 것의 원두를 나중에 정한다. l: 함께 바꿀 기록들
const owner = l => {
  const free = l.filter(x => !linked(db, x)),
    ids = [...new Set(free.map(x => x.beanId || ''))],
    id = ids.length > 1 ? null : ids[0];
  if (!free.length) return '';
  return `<div class="line bean"><label for="g-owner">원두${free.length > 1 ? ` (${free.length}장 모두)` : ''}</label><label class="cap"><b>${esc(id == null ? `원두 ${ids.length}가지` : id ? dots([beanName(id), (by(db.beans, id) || {}).level]) : '원두 미지정')}</b>${CHEV}<select id="g-owner" data-ids="${esc(free.map(x => x.id).join(' '))}" aria-label="잰 기록의 원두">${id == null ? '<option value="-" selected disabled>여러 원두</option>' : ''}${beanOpts(id, true)}</select></label></div>`;
};
// 그라인더마다 모아 보기. 처음에는 마지막에 잰 그라인더와 눈금을 연다
const here = () => by(db.grinders, me.by) || grinderOf(measured(db)[0].grinderId);
const rowsOf = id => dials(db, id);
const opened = l =>
  l.find(d => d.grind === me.dial) ||
  l.find(d => d.ids.includes((measured(db).find(x => x.grinderId === l[0].grinderId && !x.old) || {}).id)) ||
  l[0];
function together() {
  const g = here(),
    l = rowsOf(g.id),
    d = opened(l),
    t = d && twin(db, d),
    more = d && apart(d),
    old = measured(db).filter(x => x.old && x.grinderId === g.id),
    one = (x, name) =>
      `<li><button type="button" class="one" data-act="grind-see" data-id="${esc(x.id)}"><span>${when(x.at)}${name}<small>${esc(dots([x.beanId && beanName(x.beanId), x.level]))}</small></span><em>${x.um}<small>μm</small></em></button></li>`,
    seg =
      db.grinders.length > 1
        ? `<div class="seg">${db.grinders.map(o => `<button type="button" data-act="grind-of" data-id="${esc(o.id)}" aria-pressed="${o === g}">${esc(o.name)}</button>`).join('')}</div>`
        : '';
  return `${seg}${
    d
      ? `<div class="size"><small>${esc(dialName(d))}</small><b>${d.um}<small>μm</small></b><p>${d.n > 1 ? `${d.n}장 평균 · 오차 ±${d.pm}μm` : '한 장만 쟀어요. 두세 장이면 더 정확해요.'}</p>${t ? `<p>${esc(alike(t))}</p>` : ''}</div>${
          more
            ? more
            : d.levels.length > 1
              ? `<dl class="roasts">${d.levels.map(v => `<div><dt>${v.name}</dt><dd>${v.um}μm<small>${v.n}장</small></dd></div>`).join('')}</dl>`
              : ''
        }<ul class="sizes">${l
          .map(
            o =>
              `<li><button type="button" data-act="grind-open" data-g="${o.grind}" aria-pressed="${o === d}" aria-expanded="${o === d && !me.shut}"><span><b>${esc(dialName(o))}</b><small>${dots([`${o.n}장`, ...o.levels.map(v => v.name)])}</small></span><em>${o.um}<small>μm</small></em></button>${
                o === d && !me.shut && o.ids.length
                  ? `${owner(measured(db).filter(x => o.ids.includes(x.id)))}<ul>${measured(db)
                      .filter(x => o.ids.includes(x.id))
                      .map(x => one(x, ''))
                      .join('')}</ul>`
                  : ''
              }</li>`,
          )
          .join('')}</ul>${more ? '' : '<p class="mute">다른 원두도 재면 원두마다 얼마나 다르게 갈리는지 보여 드려요.</p>'}`
      : `<div class="oops"><h3>아직 잰 기록이 없어요</h3><p class="mute">${esc(g.name)}로 간 가루를 찍어 ${clicky(g.id) ? '클릭' : '분쇄도'}마다 모아 보세요.</p></div>`
  }${old.length ? `<ul class="sizes">${old.map(x => one(x, ` · ${esc(dialOf(x))}${tag(x)}`)).join('')}</ul>` : ''}${HOW}`;
}
// 눈금과 크기. 점은 사진 한 장, 채운 점은 맛있던 잔의 가루, 선은 잰 것에서 어림한 크기다
function spots(g) {
  const l = points(db).filter(p => p.grinderId === g.id && p.grind > 0);
  if (!l.length) return '';
  const W = 720,
    H = 400,
    unit = g.step < 1 ? 0.5 : 1,
    xs = l.map(p => p.grind),
    a = Math.floor(Math.min(...xs) - 3 * unit),
    z = Math.ceil(Math.max(...xs) + 3 * unit),
    line = Array.from({ length: 13 }, (_, i) => a + ((z - a) * i) / 12)
      .map(v => [v, sizeAt(db, g.id, v)])
      .filter(p => p[1]),
    ys = [...l.map(p => p.um), ...line.map(p => p[1].um)],
    y0 = Math.floor(Math.min(...ys) / 100 - 0.3) * 100,
    y1 = Math.ceil(Math.max(...ys) / 100 + 0.3) * 100,
    X = v => 56 + ((v - a) / (z - a)) * (W - 76),
    Y = v => H - 34 - ((v - y0) / (y1 - y0)) * (H - 54),
    gap = Math.max(1, Math.ceil((y1 - y0) / 500)) * 100,
    every = Math.max(1, Math.ceil((z - a) / 12)),
    f = v => v.toFixed(1),
    rules = [];
  for (let v = Math.ceil(y0 / gap) * gap; v <= y1; v += gap)
    rules.push(`<path d="M56 ${f(Y(v))}H${W}" stroke="var(--line)"/><text x="44" y="${f(Y(v) + 5)}" text-anchor="end">${v}</text>`);
  for (let v = a; v <= z; v += every) rules.push(`<text x="${f(X(v))}" y="${H - 8}" text-anchor="middle">${v}</text>`);
  return `<svg class="bell" viewBox="0 0 ${W} ${H}" role="img" aria-label="분쇄도마다 잰 입자 크기">${rules.join('')}${
    line.length ? `<path d="M${line.map(([v, s]) => `${f(X(v))} ${f(Y(s.um))}`).join('L')}" fill="none" stroke="var(--f)" stroke-width="1.5"/>` : ''
  }${l.map(p => `<circle cx="${f(X(p.grind))}" cy="${f(Y(p.um))}" r="5" fill="${p.good ? 'var(--ink)' : 'var(--bg)'}" stroke="var(--ink)" stroke-width="1.5"/>`).join('')}</svg>`;
}
// 지금 내리려는 원두의 배전도에서 맛있던 크기
function liked() {
  const su = mine(),
    level = LEVELS.indexOf((by(db.beans, su.beanId) || {}).level),
    x = level < 0 ? null : goodSize(db, level, su.ice);
  return `<p class="mute">${
    x
      ? `${x.same ? LEVELS[level] : '비슷한 배전도'}은 ${about(x.lo) === about(x.hi) ? about(x.lo) : `${about(x.lo)}~${about(x.hi)}`}μm쯤에서 맛있었어요 · ${su.ice ? '아이스' : '핸드드립'} ${x.n}잔`
      : '핸드드립의 맛을 적으면 맛있던 크기를 찾아 드려요.'
  }</p>`;
}
// 여러 장을 쟀을 때. 한 장마다 따로 저장되고, 눈금이 같은 것끼리는 평균도 보여 준다
const ready = () => me.batch.filter(o => o.draft);
const lot = () => {
  const m = new Map();
  for (const { draft: x } of ready()) {
    const k = fullDial(x);
    m.set(k, [...(m.get(k) || []), x.um]);
  }
  return `${[...m]
    .filter(([, l]) => l.length > 1)
    .map(
      ([k, l]) =>
        `<p class="mean"><span>${esc(k)} · ${l.length}장 평균</span><b>${Math.round(l.reduce((s, v) => s + v, 0) / l.length)}<small>μm</small></b></p>`,
    )
    .join('')}<ul class="sizes">${me.batch
    .map((o, i) => {
      const x = o.draft,
        note = [x && fullDial(x), ...((x && o.res.warn) || []).map(w => SHORT[w])].filter(Boolean).join(' · ');
      return `<li><button type="button" data-act="grind-item" data-i="${i}" aria-pressed="${o === me.now}"><span><b>사진 ${i + 1}</b>${note ? `<small>${esc(note)}</small>` : ''}</span><em>${x ? `${x.um}<small>μm</small>` : SHORT[o.res.err]}</em></button></li>`;
    })
    .join('')}</ul>`;
};
// 사진에서 걸리는 것, 그리고 같은 눈금으로 여러 번 잰 것과 많이 다른 것을 알린다
const warns = x => {
  const u = usual(db, x),
    odd = u && u.n >= 3 && Math.abs(x.um / u.um - 1) > 0.1;
  return [
    ...me.res.warn.map(w => WARN[w]),
    odd && `평소와 많이 달라요. ${clicky(x.grinderId) ? '클릭이' : '분쇄도가'} 맞는지 보고, 한 장 더 찍어 보세요.`,
  ]
    .filter(Boolean)
    .map(t => `<p class="warn">${t}</p>`)
    .join('');
};
// 눈금을 바꾸면 뒤의 사진에도 같이 적용한다. 따로 정해 준 사진을 만나면 거기서 멈춘다
const after = () => {
  const l = me.batch ? me.batch.slice(me.batch.indexOf(me.now) + 1) : [],
    end = l.findIndex(o => o.own);
  return (end < 0 ? l : l.slice(0, end)).filter(o => o.draft);
};
const spread = () => {
  if (!me.batch) return;
  const { grinderId, grind, beanId } = me.draft;
  for (const o of after()) Object.assign(o.draft, { grinderId, grind, beanId });
  me.now.own = true;
};
const many = err => {
  const n = ready().length,
    top = err
      ? `<div class="oops"><h3>${err[0]}</h3><p class="mute">${err[1]} 이 사진은 저장하지 않아요.</p></div>`
      : `${numbers(me.draft, false)}${warns(me.draft)}${form(me.draft)}`,
    also = !err && after().length ? '뒤의 사진에도 같이 적용돼요.' : '';
  return `${top}<div class="also"><span class="mute">${also}</span><button type="button" class="link" data-act="grind-out">이 사진 빼기</button></div>${lot()}<div class="ask-now"><div class="duo"><button type="button" class="btn" data-act="grind-drop">취소</button><button type="button" class="btn main" data-act="grind-keep"${n ? '' : ' disabled'}>${n}장 저장</button></div></div>`;
};
const HOW = `<ol class="how"><li>측정판을 화면에 띄우고 가루를 조금 뿌려, 서로 닿지 않게 폅니다. 흰 종이에 100원 동전 두세 개를 놓아도 됩니다.</li><li>화면에 전등이 비치지 않게 하고, 네 동그라미가 다 보이게 바로 위에서 찍습니다.</li><li>가루를 새로 떠서 세 장 넘게 찍으면 정확합니다. 사진 고르기로 한 번에 잽니다.</li></ol>`;

export function renderGrind() {
  const v = $('view-grind'),
    x = shownOf(),
    r = me.res,
    fresh = !!me.of && (me.of === 'new' || (x && me.of === x.id)), // 지금 보는 기록의 사진이 있다
    err = me.of === 'new' && r && r.err ? WHY[r.err] : null,
    keepTop = (v.querySelector('.right') || {}).scrollTop || 0;
  if (!me.busy && !me.of && x && x.example) return showExample(x);
  const all = !me.busy && !me.of && !x && measured(db).length > 0; // 그라인더마다 모아 보기
  const right = me.busy
    ? `<h3>재고 있어요${me.run ? ` ${me.run} / ${me.batch.length}` : ''}</h3>${me.run ? '<div class="ask-now"><button type="button" class="btn" data-act="grind-drop">취소</button></div>' : ''}`
    : me.batch
      ? many(err)
      : err
        ? `<div class="oops"><h3>${err[0]}</h3><p class="mute">${err[1]}</p></div>${HOW}<div class="ask-now"><button type="button" class="btn" data-act="grind-drop">닫기</button></div>`
        : me.draft
          ? `${numbers(me.draft, true)}${warns(me.draft)}${form(me.draft)}<div class="ask-now"><div class="duo"><button type="button" class="btn" data-act="grind-drop">취소</button><button type="button" class="btn main" data-act="grind-keep">저장</button></div></div>`
          : all
            ? together()
            : `${x ? numbers(x, fresh) : ''}${x && !x.example ? `<p class="mute">${esc(dots([when(x.at), ...(linked(db, x) ? [x.beanId && beanName(x.beanId), x.level] : [])]))}</p>${owner([x])}<div class="acts2"><button type="button" class="link" data-act="grind-del">이 기록 삭제</button></div>` : HOW}`;
  v.innerHTML = `<div class="left"><div class="top">${x && !x.example && !me.draft && !me.busy ? '<button type="button" class="back" data-act="grind-all" aria-label="모아 보기로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' : ''}<h2>분쇄도</h2><button type="button" class="btn" data-act="grind-board">측정판</button><button type="button" class="btn" data-act="grind-pick"${me.busy ? ' disabled' : ''}>사진 고르기</button><button type="button" class="btn main" data-act="grind-paste"${me.busy ? ' disabled' : ''}>사진 붙여넣기</button><input type="file" id="g-file" accept="image/*" multiple hidden></div>
    <div class="photo">${
      me.busy || fresh
        ? ''
        : x
          ? `${curve(x, before(db, x), 720, 380)}<p class="mute">사진은 저장하지 않아요.</p>`
          : all
            ? `${spots(here())}${liked()}`
            : '<p class="mute">사진을 붙여넣으면 여기에 보여요.</p>'
    }</div>${fresh && r && me.photo && !me.busy ? `<p class="mute">${r.coins.length ? (r.board ? '측정판의 동그라미 네 개로 쟀어요.' : `동그라미 친 것이 100원 동전 ${r.coins.length}개예요.${me.of === 'new' ? ' 틀렸으면 눌러서 빼거나 더해 주세요.' : x && x.example ? ' 이 사진은 그려서 만든 예시예요.' : ''}`) : '사진에서 동그라미나 100원 동전을 눌러 주세요.'}</p>` : ''}</div>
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
// 사진을 열어 재는 데 쓸 것(full)과 보여 줄 것(photo)을 만든다. 그사이 다른 일을 시작했으면 버린다
async function openUp(file, n) {
  const i = await read(file);
  if (n !== turn) return false;
  const w = i.naturalWidth || i.width,
    h = i.naturalHeight || i.height,
    k = Math.min(1, Math.sqrt(MOST / (w * h))),
    c = canvas(w * k, h * k),
    g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(i, 0, 0, c.width, c.height);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  full = { w: c.width, h: c.height, data };
  c.width = c.height = 0; // 사파리는 이렇게 해야 바로 비운다
  show(i, w, h);
  return true;
}
export async function take(file) {
  const n = ++turn;
  if (me.run) Object.assign(me, { run: 0, batch: null, now: null, draft: null, res: null, of: null }); // 여러 장을 재던 중이면 그만둔다
  const shut = $('dlg').open;
  if (shut) $('dlg').close();
  me.busy = true; // 큰 사진은 여는 데도 시간이 걸린다
  if (S.view === 'grind') renderGrind();
  await breath();
  for (let i = 0; shut && i < 15 && atWin(); i++) await breath(); // 창이 있던 자리를 다 비운 뒤에 잰다. 재는 동안에는 화면이 멈춘다
  try {
    if (!(await openUp(file, n))) return;
  } catch {
    if (n !== turn) return;
    me.busy = false;
    if (S.view === 'grind') renderGrind();
    return toast(`사진을 열지 못했어요${file.type ? ` (${file.type.replace('image/', '')})` : ''}. 사진 고르기로 넣어 주세요.`);
  }
  Object.assign(me, { taps: [], draft: null, of: 'new', batch: null, now: null });
  await weigh(n);
}
// 여러 장. 큰 사진을 모두 쥐고 있으면 아이패드가 버티지 못하므로 숫자만 남기고, 다시 볼 때 파일을 새로 연다
async function takeAll(files) {
  const n = ++turn;
  if ($('dlg').open) $('dlg').close();
  Object.assign(me, {
    batch: files.map(file => ({ file, res: null, taps: [], draft: null })),
    of: 'new',
    draft: null,
    res: null,
    photo: null,
    busy: true,
  });
  for (const o of me.batch) {
    me.run = me.batch.indexOf(o) + 1;
    Object.assign(me, { now: o, taps: o.taps, draft: null });
    if (S.view === 'grind') renderGrind();
    await breath();
    try {
      if (!(await openUp(o.file, n))) return;
    } catch {
      if (n !== turn) return;
      o.res = { w: 1, h: 1, coins: [], spots: [], err: 'open' };
      continue;
    }
    await weigh(n);
    if (n !== turn) return;
  }
  me.run = 0;
  await see(me.batch.find(o => o.draft) || me.batch[0], n);
}
async function see(o, n = ++turn) {
  try {
    if (!(await openUp(o.file, n))) return;
  } catch {
    if (n !== turn) return;
    full = me.photo = null;
  }
  Object.assign(me, { now: o, res: o.res, taps: o.taps, draft: o.draft, busy: false });
  if (S.view === 'grind') renderGrind();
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
  me.busy = me.run > 0;
  me.res = r;
  if (r.err) me.draft = null;
  else {
    const { um, lo, hi, n, curve } = r,
      s = by(db.drips || [], me.shotId),
      prev = me.now && me.batch.slice(0, me.batch.indexOf(me.now)).findLast(o => o.draft),
      su = me.draft || (prev && prev.draft) || (s ? s.setup : mine());
    me.draft = {
      id: me.draft ? me.draft.id : uid(),
      at: Date.now(),
      grinderId: su.grinderId,
      grind: su.grind,
      beanId: su.beanId || '',
      um,
      lo,
      hi,
      n,
      curve,
    };
  }
  if (me.now) Object.assign(me.now, { res: r, draft: me.draft });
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
      toast('거기에서는 동그라미를 찾지 못했어요.');
    }
  });
}
function clear() {
  turn++;
  full = null;
  Object.assign(me, { photo: null, res: null, taps: [], draft: null, busy: false, shotId: null, of: null, batch: null, now: null, run: 0 });
}
// 붙여넣은 것에서 사진을 꺼낸다. 사파리는 파일로 줄 때도 있고 낱개(items)로만 줄 때도 있다
const picture = d =>
  [...((d && d.files) || []), ...[...((d && d.items) || [])].filter(x => x.kind === 'file').map(x => x.getAsFile())].find(
    f => f && (f.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)),
  );
const boxed = () => $('dlg').open && $('dlg-form').dataset.kind === 'paste';
let came = ''; // 붙여넣은 것이 사진이 아니었을 때 무엇이 왔는지 알려 준다
document.addEventListener('paste', e => {
  if (S.view !== 'grind' || ($('dlg').open && !boxed())) return;
  const d = e.clipboardData,
    f = picture(d);
  if (f) {
    e.preventDefault();
    return take(f);
  }
  came = [...((d && d.types) || [])].join(', ');
  if (boxed()) setTimeout(dropped, 60); // 파일로 오지 않으면 칸 안에 그림으로 들어온다. 그것을 꺼낸다
});
async function dropped() {
  const box = $('g-box'),
    i = box && box.querySelector('img'),
    src = i && i.src;
  if (!box) return;
  box.replaceChildren();
  try {
    if (/^(blob|data):/.test(src)) return take(await (await fetch(src)).blob());
  } catch {
    /* 아래에서 알린다 */
  }
  $('g-none').textContent = `사진이 들어오지 않았어요${came ? ` (${came})` : ''}. 아이폰에서 다시 복사하거나, 아래에서 골라 주세요.`;
}
// 메모장처럼 빈 칸을 눌러 붙여넣는다. 아이폰에서 복사한 사진은 단추로는 건네받지 못하고 이렇게 해야 들어온다
function askPaste() {
  pop(
    'paste',
    `${bar('사진 붙여넣기')}<div id="g-box" class="box" contenteditable="true" inputmode="none" role="textbox" aria-label="사진을 붙여넣을 칸" data-hint="여기를 길게 누르고 붙여넣기"></div><p class="mute" id="g-none">아이폰에서 막 복사했으면 몇 초 걸릴 수 있어요.</p><div class="acts2"><button type="button" class="btn" data-act="grind-pick">사진 앱에서 고르기</button></div>`,
  );
  const box = $('g-box');
  // 글자를 적는 칸이 아니다
  box.addEventListener('beforeinput', e => /^insert(Text|Paragraph|LineBreak|CompositionText)$/.test(e.inputType) && e.preventDefault());
  box.focus();
}
const APPLE = navigator.maxTouchPoints > 1 && /Mac|iPad|iPhone/.test(navigator.userAgent);
$('view-grind').addEventListener('change', e => {
  if (e.target.id === 'g-bean' && me.draft) {
    me.draft.beanId = e.target.value;
    spread();
    renderGrind();
  } else if (e.target.id === 'g-owner') {
    const ids = e.target.dataset.ids.split(' '),
      l = measured(db).filter(x => ids.includes(x.id)),
      id = e.target.value,
      back = retag(db, l, id),
      done = () => {
        learnDrips(db);
        persist();
        if (S.view === 'grind') renderGrind();
      };
    done();
    toast(`${l.length > 1 ? `${l.length}장의 ` : ''}원두를 ${id ? '바꿨어요' : '비웠어요'}.`, () => {
      back();
      done();
    });
  } else if (e.target.id === 'g-file') {
    const l = [...e.target.files];
    e.target.value = '';
    if (l.length > 1) takeAll(l);
    else if (l.length) take(l[0]);
  } else if (e.target.id === 'g-dial' && me.draft) {
    const v = parseFloat(e.target.value);
    if (v >= 0 && v <= 200) me.draft.grind = r2(v);
    spread();
    renderGrind();
  }
});
// 핸드드립 기록에서 왔으면 그 잔의 가루를 재는 것이다
export const grindOf = id => {
  me.shotId = id;
  if (me.draft) {
    const { grinderId, grind, beanId } = by(db.drips, id).setup;
    Object.assign(me.draft, { grinderId, grind, beanId });
    spread();
  }
  goTo('#grind');
};
// 주소로 받은 기록. 눈금마다의 평균과 원두를 보여 주고, 누르면 넣는다
let come = null;
export function offerGrinds(x) {
  come = { ...x, beanId: (beanCalled(db, x.bean) || {}).id || '' };
  askGrinds();
}
function askGrinds() {
  const { list, beanId, bean } = come,
    m = new Map();
  for (const o of list) m.set(o.grind, [...(m.get(o.grind) || []), o.um]);
  pop(
    'grains',
    `${bar(`잰 기록 ${list.length}장을 넣을까요?`, esc(dots([grinderOf(come.grinderId).name, bean])))}<dl class="grains">${[...m]
      .sort((a, b) => a[0] - b[0])
      .map(
        ([grind, l]) =>
          `<div><dt><b>${esc(dialName({ ...come, grind }))}</b> ${l.length}장</dt><dd>${Math.round(l.reduce((s, v) => s + v, 0) / l.length)}μm</dd></div>`,
      )
      .join('')}</dl><label>원두<select id="g-come">${beanOpts(beanId, true)}</select></label>${
      bean && !beanId ? `<p class="warn">${esc(bean)} 원두를 찾지 못했어요. 골라 주세요.</p>` : ''
    }<div class="acts2"><button type="button" class="btn main" data-act="grind-come">기록 넣기</button></div>`,
  );
}
// 측정판: 화면에 띄우는 동그라미 넷. 아이패드 프로 11인치에서 1mm는 132/25.4칸이라 100원 동전과 같은 크기로 보인다. 다른 화면에서는 동전을 대 보고 쓴다
const sheet = () => {
  const w = BOARD.w + COIN,
    h = BOARD.h + COIN,
    wide = ((w * 132) / 25.4).toFixed(2),
    r = COIN / 2;
  return `<div class="board">${SHUT}<svg viewBox="0 0 ${w} ${h}" style="width:${wide}px" role="img" aria-label="측정판의 동그라미 네 개">${[r, w - r]
    .flatMap(x => [r, h - r].map(y => `<circle cx="${x}" cy="${y}" r="${r}"/>`))
    .join('')}</svg><p>100원 동전이 동그라미에 꼭 맞아야 해요</p></div>`;
};
export const grindActs = {
  'grind-come': () => {
    if (!come) return;
    const beanId = $('g-come').value,
      l = come.list.filter(x => !db.grinds.some(o => o.id === x.id)),
      // 예시는 실제 기록이 생기면 저절로 숨는다
      back = () => {
        db.grinds = db.grinds.filter(x => !l.some(o => o.id === x.id));
        tidy();
      },
      tidy = () => {
        learnDrips(db);
        persist();
        if (S.view === 'grind') renderGrind();
      };
    l.forEach(x => keep(db, { ...x, ...(beanId && { beanId }) }));
    clear();
    Object.assign(me, { id: null, by: come.grinderId, dial: come.list[0].grind, shut: false });
    come = null;
    $('dlg').close();
    tidy();
    toast(l.length ? `${l.length}장을 넣었어요.` : '이미 넣은 기록이에요.', l.length ? back : null);
  },
  'grind-board': () => pop('board', sheet(), { cls: 'sheet' }),
  'grind-pick': () => $('g-file').click(),
  'grind-paste': async () => {
    const c = navigator.clipboard;
    if (APPLE || !c || !c.read) return askPaste();
    try {
      for (const x of await c.read()) {
        const t = x.types.find(t => t.startsWith('image/'));
        if (t) return take(await x.getType(t));
      }
    } catch {
      /* 창에서 붙여넣는다 */
    }
    askPaste();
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
    spread();
    renderGrind();
  },
  'grind-dial': el => {
    const x = me.draft;
    if (!x) return;
    x.grind = Math.max(0, r2(x.grind + el.dataset.d * (grinderOf(x.grinderId).step || 1)));
    spread();
    renderGrind();
  },
  'grind-keep': () => {
    const l = me.batch ? ready().map(o => o.draft) : [me.draft].filter(Boolean),
      from = by(db.drips || [], me.shotId),
      // 여러 장이면 그 잔과 눈금이 같은 것만 잇는다
      to = l.map(x =>
        from && (l.length === 1 || (x.grinderId === from.setup.grinderId && x.grind === from.setup.grind)) ? from : from ? null : shotFor(db, x),
      ),
      s = to.find(Boolean),
      x = l.includes(me.draft) ? me.draft : l[0];
    if (!x || me.busy) return;
    l.forEach((o, i) => {
      if (to[i]) o.shotId = to[i].id;
      if (l.length > 1) Object.assign(o, { at: Date.now() - i, lot: l[0].id }); // 목록에서 고른 차례대로 보이게
    });
    l.forEach(o => keep(db, o));
    learnDrips(db);
    persist();
    // 한 장이면 그 사진과 함께, 여러 장이면 모아서 보여 준다
    if (l.length > 1) me.photo = null;
    Object.assign(me, {
      draft: null,
      id: l.length > 1 ? null : x.id,
      of: me.photo ? x.id : null,
      shotId: null,
      batch: null,
      now: null,
      by: x.grinderId,
      dial: x.grind,
      shut: false,
    });
    full = null;
    renderGrind();
    const many = l.length > 1 ? `${l.length}장을 ` : '';
    toast(s ? `${many}저장하고 핸드드립 기록에도 적었어요.` : `${many}저장했어요.`, s ? () => goTo('#dripshot/' + s.id) : null, '기록 보기');
  },
  'grind-drop': () => {
    clear();
    renderGrind();
  },
  'grind-item': el => {
    const o = me.batch && me.batch[el.dataset.i];
    if (o && o !== me.now) see(o);
  },
  'grind-out': () => {
    const l = me.batch,
      i = l.indexOf(me.now);
    l.splice(i, 1);
    if (l.length) return see(l[Math.min(i, l.length - 1)]);
    clear();
    renderGrind();
  },
  'grind-all': () => {
    const x = shownOf();
    clear();
    Object.assign(me, { id: null, by: x.grinderId, dial: x.grind, shut: false });
    renderGrind();
  },
  'grind-of': el => {
    Object.assign(me, { by: el.dataset.id, dial: null, shut: false });
    renderGrind();
  },
  'grind-open': el => {
    // 펼쳐진 것을 다시 누르면 접는다
    Object.assign(me, { dial: +el.dataset.g, shut: el.getAttribute('aria-expanded') === 'true' });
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
    learnDrips(db);
    persist();
    clear();
    Object.assign(me, { id: null, by: x.grinderId, dial: x.grind, shut: false });
    renderGrind();
    toast('기록을 삭제했어요.', () => {
      keep(db, x);
      learnDrips(db);
      persist();
      me.id = x.id;
      if (S.view === 'grind') renderGrind();
    });
  },
};
