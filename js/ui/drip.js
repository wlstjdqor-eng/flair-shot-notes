// 핸드드립의 원두 고르기 (#drip)와 내리는 법 (#dripplan). 에스프레소의 brew.js, plan.js와 같은 모양이다
import { db } from '../store.js';
import { spark } from '../chart.js';
import { ageAt } from '../fresh.js';
import { cost, won } from '../cost.js';
import { cupOf } from '../taste.js';
import {
  WAYS,
  change,
  clockOf,
  drips,
  endOf,
  fitName,
  pickBean,
  planFor,
  ratioOf,
  ratiosOf,
  same,
  setupOf,
  firstOf,
  sizeOf,
  swap,
  stagesOf,
  valueOf,
  wayOf,
} from '../drip.js';
import { about, learnDrips, nextOf } from '../next.js';
import { drawnSteps, small, steps } from '../pours.js';
import { S } from './state.js';
import { $, by, dayName, dots, esc, grinderOf, n1, opts, persist, persistSoon, r2, toast } from './base.js';
import { art, arts, grouped, life, score, stock } from './beaninfo.js';
import { band, hues, lamps, named, pastHead, pastList, tabs } from './brew.js';
import { MINUS, PLUS, CHEV } from './plan.js';
import { goTo, tops } from './nav.js';
import { forget } from './dripgo.js';
import { put } from './go.js';

export const DRIP = ['drip', 'dripplan', 'dripgo'];
export const mine = () => setupOf(db);
const age = b => {
  const n = ageAt(b);
  return n != null && n >= 0 ? `로스팅 ${n}일째` : '';
};

export function renderDrip() {
  const { groups, done } = grouped(),
    cur = by(db.beans, mine().beanId),
    all = groups.flatMap(g => g.beans.map(b => [b, !!g.wait])).filter(([b]) => b !== cur),
    list = [cur, ...all.filter(x => !x[1]).map(x => x[0]), ...all.filter(x => x[1]).map(x => x[0])].filter(Boolean),
    gone = done.filter(b => b !== cur),
    n = list.length,
    was = $('view-drip').querySelector('.shelf'),
    x = was ? was.scrollLeft : 0;
  $('view-drip').innerHTML =
    `<div class="now"><header class="hh">${tabs('drip')}<div class="lamps"></div>${n ? '<button class="btn" data-act="add-bean">+ 새 원두</button>' : ''}</header>
  ${n ? `<div class="shelf n${Math.min(n, 5)}">${list.map(b => poster(b, b === cur, n === 1)).join('')}</div>` : '<div class="acts"><button class="btn main" data-act="add-bean">+ 새 원두</button><a class="btn" href="#dripplan">원두 없이 내리기</a></div>'}</div>${pastList(gone, past)}`;
  if (n) $('view-drip').querySelector('.shelf').scrollLeft = x;
  arts($('view-drip'));
  lamps();
}
// 다 마신 원두 한 줄. 핫과 아이스를 통틀어 가장 좋았던 잔, 평가가 없으면 마지막 잔
function past(b) {
  const l = [false, true].flatMap(ice => drips(db, b.id, ice)).sort((x, y) => y.at - x.at),
    rank = x => (x.taste && x.taste.overall) || 0,
    s = [...l].sort((x, y) => rank(y) - rank(x))[0],
    { who, more, bare } = pastHead(b);
  if (!s) return bare('#drip', '핸드드립으로 내린 적이 없어요');
  const u = s.setup,
    c = cost(b, u.dose),
    seen = s.data.w.some(w => w != null),
    f = (k, v, x = '') => `<div><dt>${k}</dt><dd>${v}<small>${x}</small></dd></div>`,
    why = rank(s) ? (l.length > 1 ? '가장 좋았던 잔' : '내린 잔') : '마지막 잔';
  return `<li><a href="#dripshot/${esc(s.id)}">${who}<div class="set"><p><b>${why}</b><span>${esc(dots([score(s.taste), dayName(s.at), u.ice && '아이스', u.grinderId !== mine().grinderId && grinderOf(u.grinderId).name, c && `한 잔 ${won(c.cup)}원`]))}</span></p><dl class="facts">${f('분쇄도', esc(u.grind))}${f('원두', n1(u.dose), 'g')}${f('온도', n1(u.water), '℃')}${f('물', n1(u.pour), 'g')}${f('시간', s.endT != null ? clockOf(s.endT) : '–')}</dl></div>${seen ? spark(small(s.data.t, s.data.w), Math.max(s.endT || 0, s.data.t.at(-1)), 'big') : '<i></i>'}</a>${more}</li>`;
}
// 원두 하나. 곡선은 마지막에 부은 물이고, 아직 없으면 부을 순서다
function poster(b, cur, solo) {
  const to =
      (cur
        ? 'class="bag hero" draggable="false" href="#dripplan"'
        : `class="bag" draggable="false" data-act="${b.wait ? 'got-bean' : 'use-bean'}" data-id="${esc(b.id)}" href="${b.wait ? '#drip' : '#dripplan'}"`) +
      hues(b),
    su = planFor(db, b.id),
    s = drips(db, b.id, su.ice)[0],
    seen = s && s.data.w.some(w => w != null),
    end = endOf(su),
    left = b.wait ? null : stock(b, true),
    c = cost(b, su.dose),
    f = (k, v, u = '', x = '') => `<div${x}><dt>${k}</dt><dd>${esc(v)}<small>${u}</small></dd></div>`,
    mix = [`${n1(su.water)}℃`, `${n1(su.pour)}g`],
    go = t => (solo ? `<b class="btn main">${t}</b>` : '');
  return `<a ${to}>${band(b)}<div class="nm"><p>${esc(b.wait ? dots([b.roaster, '배송 중']) : b.roaster || (b.example ? '예시' : ' '))}</p><h2>${named(b)}</h2><span>${esc(b.level || '')}</span><span class="cn">${esc(cupOf(b).slice(0, 6).join(', '))}</span></div>
    <div class="cv"><p><b>${su.ice ? '아이스 ' : ''}${s ? `${dayName(s.at)} 추출` : '레시피'}</b><span>${dots(s ? [score(s.taste), ...mix] : [...mix, clockOf(end)])}</span></p>${seen ? spark(small(s.data.t, s.data.w), Math.max(s.endT || 0, s.data.t.at(-1)), 'big') : spark(drawnSteps(stagesOf(su), end), end, 'big')}</div>
    ${b.wait ? '<p class="got">도착하면 무게 재기</p>' : life(b, true, true) || `<p class="got">${age(b)}</p>`}<dl class="facts">${
      b.wait
        ? (b.size ? f('주문한 양', n1(b.size), 'g') : '') + (c ? f('한 잔', won(c.cup), '원') : '')
        : f('분쇄도', su.grind) +
          (left ? f('남은 양', left.cups || n1(left.g), left.cups ? '잔' : 'g', left.cups < 3 ? ' class="low"' : '') : '') +
          (c ? f('한 잔', won(c.cup), '원') : '')
    }</dl>${go(b.wait ? '무게 재기' : '이 원두로 내리기')}</a>`;
}

const dial = (
  key,
  label,
  unit,
  step,
  cap,
) => `<div class="cl" data-cl="${key}"><p><label for="d-${key}">${label}</label><small></small><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></p>
  <div class="nu"><span class="grow"><input id="d-${key}" data-set="${key}" type="number" inputmode="decimal" step="any"></span><i${key === 'grind' ? ' id="d-um"' : ''}>${unit}</i></div>${cap}</div>`;
const pick = (key, name, list, val) =>
  `<label class="cap"><b></b>${CHEV}<select id="d-${key}" data-set="${key}" aria-label="${name}">${opts(list, val)}</select></label>`;
const stepper = (key, label, step, unit) =>
  `<div class="line"><label for="d-${key}">${label} (${unit})</label><div class="step"><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><input id="d-${key}" data-set="${key}" type="number" inputmode="decimal" step="any"><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></div></div>`;
let more = false;
export function renderDripPlan() {
  const su = mine(),
    b = by(db.beans, su.beanId);
  $('view-dripplan').innerHTML =
    `<div class="first"><header class="ph"><a class="back" href="#drip" aria-label="원두 고르기로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>${b ? `<button type="button" class="tb" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴">${art(b, true)}</button>` : ''}<div class="name"><h1>${esc(b ? b.name : '원두 미지정')}</h1>${b ? `<p>${esc([b.roaster, age(b), b.cup].filter(Boolean).join(' · '))}</p>` : ''}</div><div class="ways" role="group" aria-label="핫과 아이스">${['핫', '아이스'].map((n, i) => `<button type="button" data-act="drip-ice" data-ice="${i}" aria-pressed="${!!su.ice === !!i}">${n}</button>`).join('')}</div>${b ? `<button type="button" class="back" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/></svg></button>` : ''}</header>
  <div class="cols">${dial('dose', '원두', 'g', 0.5, pick('ratio', '비율', [], ''))}${dial(
    'grind',
    '분쇄도',
    '',
    grinderOf(su.grinderId).step < 1 ? 0.5 : 1,
    pick(
      'grinderId',
      '그라인더',
      db.grinders.map(g => [g.id, g.name]),
      su.grinderId,
    ),
  )}${dial('water', '온도', '℃', 1, `<p class="cap">${esc(b ? fitName(b) : '')}</p>`)}${dial('pour', '물', 'g', 10, pick('way', '붓는 법', [], ''))}</div>
  <div class="cr" id="d-course"></div>
  <footer><div id="d-word"></div><button type="button" class="btn main go" data-act="drip-go">추출 시작</button></footer></div>
  <details id="d-more" class="more"${more ? ' open' : ''}><summary>붓는 법 바꾸기</summary><div class="lines">${stepper('soak', '뜸 들이는 물', 5, 'g')}${stepper('wait', '뜸 들이는 시간', 5, '초')}${stepper('n', '뜸 뒤에 나눠 붓기', 1, '번')}${stepper('gap', '붓는 간격', 5, '초')}${stepper('end', '다 내려오는 때', 5, '초')}</div></details>`;
  $('d-more').addEventListener('toggle', e => (more = e.target.open));
  arts($('view-dripplan'));
  live();
}
// 값이 바뀔 때마다 고쳐 쓰는 부분. 누르고 있는 단추와 적고 있는 칸은 새로 그리지 않는다
function live() {
  const su = mine(),
    was = (drips(db, su.beanId, su.ice)[0] || {}).setup,
    ratio = ratioOf(su);
  for (const i of $('view-dripplan').querySelectorAll('input[data-set]')) {
    if (i !== document.activeElement) i.value = valueOf(su, i.dataset.set);
    if (i.parentElement.matches('.grow')) i.parentElement.dataset.v = i.value || '0';
  }
  for (const el of $('view-dripplan').querySelectorAll('.cl')) {
    const k = el.dataset.cl;
    el.querySelector('small').textContent = was && was[k] !== su[k] ? `지난번 ${was[k]}` : '';
  }
  const list = (id, l, v) => {
    const s = $(id);
    put(s, opts(l, v));
    s.value = String(v);
    s.previousElementSibling.previousElementSibling.textContent = (l.find(x => String(x[0]) === String(v)) || [0, ''])[1];
  };
  list(
    'd-ratio',
    [...new Set([...ratiosOf(su), ratio])].sort((a, b) => a - b).map(x => [x, `1:${x}`]),
    ratio,
  );
  list(
    'd-grinderId',
    db.grinders.map(g => [g.id, g.name]),
    su.grinderId,
  );
  list('d-way', [...(by(WAYS, su.way.id) ? [] : [['', su.way.name]]), ...WAYS.map(w => [w.id, w.name])], su.way.id);
  const um = sizeOf(db, su);
  $('d-um').textContent = um ? `약 ${about(um.um)}μm` : '';
  put($('d-course'), steps(stagesOf(su), endOf(su)));
  put($('d-word'), word());
}
// 지난번에 어떻게 내렸는지, 지금 값은 무엇에 맞춘 것인지 한마디로
function word() {
  const su = mine(),
    b = by(db.beans, su.beanId),
    s = drips(db, su.beanId, su.ice)[0],
    link = (act, t) => `<button type="button" class="link" data-act="${act}">${t}</button>`,
    line = (top, main, act = '') => `<p>${esc(top)}</p><p><b>${esc(main)}</b>${act}</p>`;
  if (s) {
    const past = dots([`${dayName(s.at)} 추출`, s.endT != null && clockOf(s.endT), s.w != null && `${Math.round(s.w)}g`, score(s.taste)]);
    if (su.changed && valueOf(su, su.changed.k) === su.changed.to) return line(past, su.changed.title, link('drip-last', '지난번대로'));
    if (!same(su, s.setup)) return line(past, '지난번과 다르게 맞췄어요', link('drip-last', '지난번대로'));
    const x = nextOf(db, s);
    return x.wait
      ? line(past, '맛을 적으면 다음에 바꿀 것을 알려 드려요', `<a class="link" href="#dripshot/${esc(s.id)}">맛 적기</a>`)
      : line(past, x.title, x.apply ? link('drip-take', '적용') : '');
  }
  const top = su.ice ? '아이스로는 처음이에요' : '핸드드립으로는 처음이에요';
  const { su: start, good } = firstOf(db, b, { ...su, way: undefined });
  return same(su, start)
    ? line(top, good ? `비슷한 배전도에서 맛있던 크기로 시작해요` : b ? `${fitName(b)}에 맞춘 시작값` : '흔히 쓰는 시작값')
    : line(top, '시작값과 다르게 맞췄어요', link('drip-fit', '시작값대로'));
}
const save = su => {
  db.drip.setup = su;
  if (S.held) persistSoon();
  else persist();
};
export function setDrip(key, el) {
  const su = mine();
  if (key === 'way') save({ ...su, way: el.value ? wayOf(el.value, su.ice) : su.way });
  else if (key === 'grinderId') {
    save(swap(db, su, el.value));
    renderDripPlan();
    $('d-grinderId').focus({ preventScroll: true });
    return;
  } else {
    const v = parseFloat(el.value);
    if (isFinite(v)) save(change(su, key, v));
    if (el.matches('input')) el.value = valueOf(mine(), key);
  }
  live();
}
export function bumpDrip(b) {
  const { key, step } = b.dataset,
    i = $('d-' + key),
    su = mine(),
    v = i && i === document.activeElement ? parseFloat(i.value) : NaN;
  save(change(su, key, r2((isFinite(v) ? v : valueOf(su, key)) + +step)));
  if (i) i.value = valueOf(mine(), key);
  if (S.view === 'dripplan') live();
}
export function chooseDrip(id) {
  const b = by(db.beans, id);
  if (b) delete b.wait;
  if (mine().beanId !== id) forget();
  pickBean(db, id);
  persist();
  if ($('dlg').open) $('dlg').close();
  tops.dripplan = 0;
  goTo('#dripplan');
}
// 핫과 아이스. 값은 저마다 기억한다
export function setIce(ice) {
  pickBean(db, mine().beanId, ice);
  learnDrips(db);
  persist();
  renderDripPlan();
  $('view-dripplan').querySelector('.ways [aria-pressed=true]').focus({ preventScroll: true });
}
const turnTo = (su, text) => {
  const was = mine();
  save(su);
  renderDripPlan();
  toast(text, () => {
    save(was);
    if (S.view === 'dripplan') renderDripPlan();
  });
};
export const likeLast = () => {
  const s = drips(db, mine().beanId, mine().ice)[0];
  if (s) turnTo({ ...s.setup, way: { ...s.setup.way }, asis: s.id }, '지난번 값으로 맞췄어요.');
};
// 넣지 않았던 제안을 넣는다
export function takeNext() {
  const { asis, ...su } = mine();
  db.drip.setup = su;
  learnDrips(db);
  persist();
  renderDripPlan();
}
export const likeStart = () => turnTo(firstOf(db, by(db.beans, mine().beanId), { ...mine(), way: undefined }).su, '시작값으로 맞췄어요.');
