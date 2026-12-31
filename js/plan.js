// 원두마다 내리는 법을 정한다. 화면을 모르는 순수한 계산.
// 지금 고른 원두의 것은 db.setup, 나머지는 db.plans[원두 id]에 둔다. 정해 둔 것이 없으면 마지막으로 내린 샷에서, 처음이면 어림해서 만든다.
import { advise, aimed } from './coach.js';
import { fresh as prime, regrind } from './fresh.js';
import { doseOf, fit, levelOf, loosen, LEVELS } from './fit.js';

const by = (list, id) => (list || []).find(x => x.id === id),
  byNew = (a, b) => b.at - a.at,
  r2 = x => Math.round(x * 100) / 100,
  copy = x => JSON.parse(JSON.stringify(x));
const real = s => !s.example && !s.demo;
export const same = (a, b) => a.beanId === b.beanId && a.basketId === b.basketId && a.grinderId === b.grinderId;
export { LEVELS };
const level = (db, id) => levelOf(by(db.beans, id));

// 같은 원두, 바스켓, 그라인더로 내린 마지막 샷
export const lastOf = (db, su) => db.shots.filter(s => same(s.setup, su) && !s.demo).sort(byNew)[0] || null;
// 같은 조합으로 이 샷보다 먼저 내린 샷, 최신순
// 이 원두를 어떻게 내렸는지 대표하는 샷. 직접 정한 기준 샷, 점수가 가장 높은 샷, 마지막 샷 순서로 고른다. shots는 최신순
export function keeper(shots, refs = {}) {
  const ids = Object.values(refs),
    top = Math.max(0, ...shots.map(s => (s.taste && s.taste.overall) || 0));
  return shots.find(s => ids.includes(s.id)) || shots.find(s => top && s.taste && s.taste.overall === top) || shots[0] || null;
}
export const historyOf = (db, s) => db.shots.filter(h => h.at < s.at && same(h.setup, s.setup) && real(h) === real(s)).sort(byNew);

// 처음 쓰는 조합의 시작 분쇄도(어림한 값). 같은 원두를 다른 바스켓으로 내린 샷, 없으면 최근에 맛있던 다른 원두의 샷에서 잡는다
// 가변직경은 일반보다 두 단계 굵게, 로스팅이 한 단계 강할 때마다 한 단계 굵게(두 단계까지), 무산소는 한 단계 굵게, 맛있는 때가 지난 원두는 한 단계 곱게
export function startGrind(db, su, now = Date.now()) {
  const l = lastOf(db, su);
  if (l) return l.setup.grind;
  const g = by(db.grinders, su.grinderId) || db.grinders[0],
    turn = g.step * (g.finer === 'up' ? -1 : 1),
    wide = id => +!!(by(db.baskets, id) || {}).convex;
  const mine = db.shots.filter(s => !s.demo && s.setup.grinderId === su.grinderId).sort(byNew),
    o = mine.find(s => s.setup.beanId === su.beanId) || mine.find(s => real(s) && s.taste && s.taste.overall >= 4);
  const loose = id => loosen(by(db.beans, id)),
    dark = level(db, su.beanId) - (o ? level(db, o.setup.beanId) : 1),
    base = o ? o.setup.grind : su.grinderId === 'domus' ? 4.8 : 10,
    f = prime(by(db.beans, su.beanId), now),
    aged = f && (f.state === 'late' || f.state === 'old') && !(o && o.setup.beanId === su.beanId) ? 1 : 0;
  return r2(
    base +
      ((wide(su.basketId) - (o ? wide(o.setup.basketId) : 0)) * 2 +
        Math.max(-2, Math.min(2, dark)) +
        loose(su.beanId) -
        (o ? loose(o.setup.beanId) : 0) -
        aged) *
        turn,
  );
}

// 내린 샷과 똑같이 내리는 법. 도징은 저울로 잰 무게가 아니라 목표로 되돌린다
export function fromShot(s) {
  const { recipe, changed, aim, asis, ...su } = s.setup;
  return { ...su, dose: aimed(s.setup), recipe: { ...s.recipe }, changed: null };
}
// 이 원두의 특성에 맞춘 값(fit.js)
export const fitOf = (db, su, dose = lastOf(db, su) ? aimed(su) : doseOf(by(db.beans, su.beanId))) => fit(by(db.beans, su.beanId), dose);
// 원두에 맞춘 값으로 바꾼다. 내려 본 원두의 도징과 분쇄도는 서로 맞춰 둔 것이라 그대로 둔다
export function toFit(db, su) {
  const f = fitOf(db, su);
  Object.assign(su, { water: f.water, preheat: f.preheat, recipe: { ...f.recipe }, changed: null });
  if (!lastOf(db, su)) {
    put(su, '', 'dose', f.dose);
    su.grind = startGrind(db, su);
  }
  return su;
}
const alike = (a, b) => Object.keys(b).every(k => typeof b[k] !== 'number' || a[k] === b[k]);
export function fits(db, su, dose) {
  const f = fitOf(db, su, dose);
  return (
    aimed(su) === f.dose &&
    su.water === f.water &&
    su.preheat === f.preheat &&
    alike(su.recipe, f.recipe) &&
    (!!lastOf(db, su) || su.grind === startGrind(db, su))
  );
}
const unbrewed = (db, id) => !!by(db.beans, id) && !db.shots.some(s => s.setup.beanId === id && !s.demo);
// 아직 내리지 않았고 손대지도 않은 원두인지. 원두 정보를 고치면 시작값도 따라 바꾼다
export const untouched = (db, su) => unbrewed(db, su.beanId) && !su.changed && fits(db, su);
// 예전 시작값으로 정해 둔 것을 한 번 옮긴다. 처음에는 물과 분쇄도뿐이었고, 그다음에는 도징이 모두 18g이었다. 직접 고친 것은 두고, 바뀌었으면 true
export function refit(db) {
  const v = db.settings.fit || 0;
  if (v >= 2) return false;
  db.settings.fit = 2;
  for (const su of [db.setup, ...Object.values(db.plans || {})]) {
    if (!unbrewed(db, su.beanId) || su.changed || aimed(su) !== 18) continue;
    const old = !v && by(db.recipes, su.recipe.id);
    if (fits(db, su, 18) || (old && alike(su.recipe, old) && su.water === [96, 94, 92, 90, 88][level(db, su.beanId)])) toFit(db, su);
  }
  return true;
}
// 처음 내리는 원두. 도구는 쓰던 대로, 나머지는 원두에 맞춘다
function fresh(db, id) {
  const now = db.setup,
    su = { beanId: id, basketId: now.basketId, grinderId: now.grinderId, paper: !!now.paper };
  return toFit(db, su);
}
// 지금 고르지 않은 원두의 내리는 법. 돌려준 것을 고쳐도 저장된 것은 바뀌지 않는다
export function planFor(db, id) {
  const kept = (db.plans || {})[id],
    s = kept ? null : db.shots.filter(x => x.setup.beanId === id && !x.demo).sort(byNew)[0];
  const su = kept ? copy(kept) : s ? fromShot(s) : fresh(db, id);
  learn(db, su);
  return su;
}
// 원두를 바꾼다. 쓰던 원두의 것은 따로 둔다. 이미 고른 원두면 false
export function pick(db, id) {
  const { aim, ...was } = db.setup;
  if (was.beanId === id) return false;
  const next = planFor(db, id),
    { [id]: used, ...rest } = db.plans || {};
  if (aim != null) was.dose = aim;
  db.plans = was.beanId ? { ...rest, [was.beanId]: was } : rest;
  db.setup = next;
  return true;
}

// 도징은 저울로 잰 뒤라면 목표를 본다
const val = (su, at, k) => (at ? su.recipe[k] : k === 'dose' ? aimed(su) : su[k]) ?? null;
const put = (su, at, k, v) => {
  const o = at ? su.recipe : su;
  if (!at && k === 'dose' && su.aim != null) su.aim = v;
  else if (v == null) delete o[k];
  else o[k] = v;
};
// 바꾸기로 한 것을 되돌린다. 그 뒤에 직접 고친 값은 그대로 둔다
export function revert(su) {
  for (const [at, k, from, to] of (su.changed && su.changed.undo) || []) if (val(su, at, k) === (to ?? null)) put(su, at, k, from);
  su.changed = null;
  return su;
}
// 바꾸기로 한 값을 아직 따르고 있는지. 직접 다른 값으로 고쳤으면 아니다
export function holds(su) {
  const c = su.changed,
    u = c && (c.undo || []).find(u => u[1] === (c.keys || [])[0]);
  return !!c && (!u || val(su, u[0], u[1]) === (u[3] ?? null));
}
// 이 샷과 다르게 맞춰 놓았는지. 이름만 다른 것은 세지 않는다
export function moved(su, s) {
  const a = fromShot(s);
  return (
    ['grind', 'water', 'preheat'].some(k => su[k] !== a[k]) ||
    !!su.paper !== !!a.paper ||
    aimed(su) !== a.dose ||
    Object.keys(a.recipe).some(k => typeof a.recipe[k] === 'number' && su.recipe[k] !== a.recipe[k])
  );
}
// 지난번대로 내리기로 했다. 다음 샷을 내릴 때까지 다시 바꾸지 않는다
export const asIs = (db, su) => {
  const s = lastOf(db, su);
  if (s) su.asis = s.id;
};

const mark = s => {
  const T = s.taste || {};
  return [
    s.id,
    T.overall,
    T.balance,
    T.spurt,
    T.body,
    T.aroma,
    s.setup.grind,
    s.setup.water,
    s.finalW,
    ...(T.feel || []),
    ...Object.values(T.lv || {}),
    ...['sour', 'sweet', 'bitter'].filter(k => T[k] != null).map(k => k + T[k]), // 예전 기록의 표시는 그대로여야 한다
  ].join();
};
// 이 샷에서 배운 것. auto: 이 조합의 마지막 샷이라 다음 샷에 저절로 들어간다
export function lesson(db, s) {
  let x = advise(s, historyOf(db, s), by(db.grinders, s.setup.grinderId));
  const last = lastOf(db, s.setup),
    f = prime(by(db.beans, s.setup.beanId), s.at);
  if (x.dull && f && f.state === 'old') x = { good: true, title: '원두가 오래돼 향이 줄었을 수 있어요', detail: `로스팅 ${f.age}일째`, apply: {} }; // 내리는 법을 바꿔도 돌아오지 않는 것은 쫓지 않는다
  return last && last.id === s.id ? { ...x, auto: true } : x;
}
// 맛에서 배운 것이 없으면, 원두가 나이 든 만큼 분쇄도를 옮긴다
function aged(db, su, s, now) {
  const g = by(db.grinders, s.setup.grinderId) || db.grinders[0],
    a = regrind(by(db.beans, su.beanId), s, historyOf(db, s), g.step, g.finer, now);
  if (!a) return null;
  return { title: a.title, detail: `${s.setup.grind} → ${a.grind}`, apply: { setup: { grind: a.grind } }, aged: true };
}
// 다음 샷에 넣을 것. 맛에서 배운 것이 먼저다
const next = (db, su, s, now) => {
  const x = lesson(db, s),
    { setup, recipe, note } = x.apply || {};
  return (setup && Object.keys(setup).length) || (recipe && Object.keys(recipe).length) || note ? x : aged(db, su, s, now) || x;
};
// 지난 샷의 맛에서 배운 한 가지를 미리 넣어 둔다. 맛을 고쳐 적으면 따라 바뀐다. 코치 제안과 직접 고친 값은 건드리지 않는다. 바뀌었으면 true
export function learn(db, su, now = Date.now()) {
  const s = lastOf(db, su),
    c = su.changed,
    kept = c && s && c.mark === mark(s);
  if (su.aim != null || (c && (!c.auto || (kept && !c.aged)))) return false; // 원두를 잰 뒤에는 바꾸지 않는다
  const x = s && su.asis !== s.id ? next(db, su, s, now) : null;
  if (kept && x && x.aged && c.title === x.title && c.detail === x.detail) return false;
  if (c) revert(su);
  if (!x) return !!c;
  const { setup = {}, recipe = {}, note } = x.apply || {},
    was = fromShot(s),
    undo = [];
  for (const [at, to] of [
    ['', setup],
    ['recipe', recipe],
  ])
    for (const k of Object.keys(to)) {
      if (val(su, at, k) !== val(was, at, k)) return !!c;
      undo.push([at, k, val(su, at, k), to[k]]);
    }
  if (!(undo.length || note)) return !!c;
  for (const [at, k, , to] of undo) put(su, at, k, to);
  su.changed = {
    title: x.title,
    detail: x.detail,
    auto: true,
    ...(x.aged && { aged: true }),
    shotId: s.id,
    mark: mark(s),
    undo,
    keys: [...undo.map(u => u[1]), ...(note ? ['note'] : [])],
  };
  return true;
}
