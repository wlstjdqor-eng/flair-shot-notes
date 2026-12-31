// 다음 샷 제안과 레시피
import { RECIPES, simShot, advise } from '../../js/coach.js';
import assert from 'node:assert/strict';
import * as pl from '../../js/plan.js';
import * as ft from '../../js/fit.js';
import * as store from '../../js/store.js';
import { ok, mem, norm } from './common.mjs';

const shelf = () => {
  const at = Date.now(),
    sim = simShot(RECIPES[0], { seed: 4 }),
    su = (id, o = {}) => ({ beanId: id, basketId: 'flat', grinderId: 'domus', grind: 4.8, dose: 18, water: 94, preheat: 3, paper: false, ...o });
  const shot = (id, bean, ago, o, taste) => ({ id, at: at - ago * 36e5, setup: su(bean, o), recipe: { ...RECIPES[0] }, ...sim, taste });
  return {
    grinders: [
      { id: 'domus', step: 0.2, finer: 'down' },
      { id: 'c40', step: 1, finer: 'down' },
    ],
    baskets: [{ id: 'convex', convex: true }, { id: 'flat' }],
    recipes: RECIPES.map(r => ({ ...r })),
    beans: [
      { id: 'a', level: '중약배전' },
      { id: 'b', level: '중배전' },
      { id: 'c', level: '약배전' },
      { id: 'd', level: '강배전' },
    ],
    shots: [
      shot('a2', 'a', 1, { grind: 4.6 }, { overall: 4, balance: 0, spurt: 0 }),
      shot('b1', 'b', 2, { grind: 5.2, water: 92 }, { overall: 3, balance: -1, spurt: 0 }),
      shot('a1', 'a', 30, { grind: 5 }, { overall: 2 }),
    ],
    setup: { ...su('a', { grind: 4.6 }), recipe: { ...RECIPES[0] }, changed: null },
  };
};
ok('원두를 바꾸면 그 원두로 내리던 값이 나오고, 돌아오면 고치던 값이 그대로다', () => {
  const d = shelf();
  d.setup.grind = 4.4;
  Object.assign(d.setup, { dose: 18.3, aim: 18 });
  assert.ok(pl.pick(d, 'b'));
  assert.deepEqual([d.setup.beanId, d.setup.grind, d.setup.aim], ['b', 5.2, undefined]);
  d.setup.recipe.yield = 40;
  assert.ok(pl.pick(d, 'a'));
  assert.deepEqual([d.setup.grind, d.setup.dose, d.setup.aim, d.setup.recipe.yield], [4.4, 18, undefined, 42]);
  assert.deepEqual(Object.keys(d.plans), ['b']);
  assert.ok(!pl.pick(d, 'a'));
  pl.pick(d, 'b');
  assert.equal(d.setup.recipe.yield, 40);
});
ok('처음 내리는 원두는 최근에 맛있던 샷과 로스팅에서 어림한다', () => {
  const d = shelf();
  assert.deepEqual(
    ['c', 'd'].map(id => {
      const x = pl.planFor(d, id);
      return [x.grind, x.water, x.dose];
    }),
    [
      [4.4, 96, 19],
      [5, 88, 17],
    ],
  );
  assert.equal(pl.startGrind(d, { beanId: 'a', basketId: 'convex', grinderId: 'domus' }), 5);
  assert.equal(pl.startGrind(d, { beanId: 'c', basketId: 'flat', grinderId: 'c40' }), 9);
  const c = pl.planFor(d, 'c'),
    k = pl.planFor(d, 'd');
  assert.deepEqual([c.preheat, c.recipe.piT, c.recipe.yield, c.recipe.endP], [3, 10, 48, 6]);
  assert.deepEqual([k.preheat, k.recipe.piT, k.recipe.yield, k.recipe.endP], [1, 5, 34, 5]);
});
ok('가공 방식에 따라 시작값이 달라지고, 내리기 전에는 원두 정보를 따라간다', () => {
  const f = (name, level = '중약배전') => ft.fit({ name, level });
  assert.deepEqual(
    ['첼베사 워시드', '알로 내추럴', '알로 무산소 내추럴', '블렌드'].map(n => {
      const x = f(n);
      return [x.label, x.water, x.recipe.endP];
    }),
    [
      ['중약배전 · 워시드', 94, 6],
      ['중약배전 · 내추럴', 93, 5],
      ['중약배전 · 무산소', 92, 4.5],
      ['중약배전', 94, 6],
    ],
  );
  assert.equal(ft.fit(null).recipe.yield, 42);
  const d = shelf();
  d.beans.push({ id: 'e', name: '알로 무산소', level: '중약배전' });
  assert.equal(pl.planFor(d, 'e').grind, 4.8); // 맛있던 4.6보다 한 단계 굵게
  pl.pick(d, 'e');
  assert.ok(pl.untouched(d, d.setup));
  d.setup.water = 95;
  assert.ok(!pl.untouched(d, d.setup));
  assert.ok(pl.fits(d, pl.toFit(d, d.setup)));
  // 내려 본 원두는 물과 곡선만 맞추고 분쇄도는 둔다
  pl.pick(d, 'b');
  const g = d.setup.grind;
  pl.toFit(d, d.setup);
  assert.deepEqual([d.setup.grind, d.setup.water, d.setup.recipe.id], [g, 92, 'fit']);
  assert.ok(!pl.untouched(d, d.setup));
});
ok('예전에 어림해 둔 시작값은 한 번만 옮기고, 직접 고친 것은 둔다', () => {
  const d = shelf(),
    old = (id, water) => ({ ...d.setup, beanId: id, water, changed: null, recipe: { ...RECIPES[0] } });
  d.settings = {};
  d.plans = { c: old('c', 96), d: old('d', 91) };
  const mine = JSON.stringify(d.setup);
  assert.ok(pl.refit(d));
  assert.deepEqual([d.plans.c.recipe.id, d.plans.c.recipe.piT, d.plans.d.recipe.id, d.plans.d.water], ['fit', 10, 'base', 91]);
  assert.equal(JSON.stringify(d.setup), mine);
  assert.equal(d.plans.c.dose, 19);
  assert.ok(!pl.refit(d));
});
ok('원두 양은 배전도를 따르고, 내려 본 원두와 직접 고친 양은 그대로 둔다', () => {
  assert.deepEqual(
    [...ft.LEVELS, ''].map(level => ft.fit({ level }).dose),
    [19, 18.5, 18, 17.5, 17, 18],
  );
  const d = shelf();
  pl.pick(d, 'b');
  assert.equal(pl.toFit(d, d.setup).dose, 18);
  // 원두를 잰 뒤에는 목표만 바뀐다
  pl.pick(d, 'c');
  Object.assign(d.setup, { dose: 18.2, aim: 18 });
  assert.ok(!pl.fits(d, d.setup));
  pl.toFit(d, d.setup);
  assert.deepEqual([d.setup.dose, d.setup.aim, pl.fits(d, d.setup)], [18.2, 19, true]);
  // 모두 18g이던 때의 시작값만 옮긴다
  const was = (id, dose) => ({
    ...d.setup,
    beanId: id,
    aim: undefined,
    dose,
    grind: pl.startGrind(d, { ...d.setup, beanId: id }),
    ...(({ water, preheat, recipe }) => ({ water, preheat, recipe }))(
      ft.fit(
        d.beans.find(b => b.id === id),
        dose,
      ),
    ),
  });
  d.settings = { fit: 1 };
  d.setup = was('c', 18);
  d.plans = { d: was('d', 17.6), b: was('b', 18) };
  assert.ok(pl.refit(d));
  assert.deepEqual([d.setup.dose, d.setup.recipe.yield, d.plans.d.dose, d.plans.b.dose], [19, 48, 17.6, 18]);
  assert.ok(!pl.refit(d));
});
ok('지난 샷의 맛에서 배운 한 가지가 다음 샷에 들어가고, 맛을 고쳐 적으면 따라 바뀐다', () => {
  const d = shelf();
  pl.pick(d, 'b');
  const su = d.setup,
    T = d.shots[1].taste;
  assert.deepEqual([su.water, su.changed.auto, su.changed.detail, pl.holds(su)], [94, true, '92℃ → 94℃', true]);
  assert.equal(pl.learn(d, su), false);
  T.balance = 1;
  assert.ok(pl.learn(d, su));
  assert.deepEqual([su.water, su.recipe.yield, su.changed.keys[0]], [92, 38, 'yield']);
  T.overall = 5;
  T.balance = 0;
  assert.ok(pl.learn(d, su));
  assert.deepEqual([su.water, su.recipe.yield, su.recipe.total, su.changed], [92, 42, 28, null]);
  Object.assign(T, { overall: 2, balance: null, spurt: 2 });
  assert.ok(pl.learn(d, su));
  assert.deepEqual([su.changed.keys, su.changed.undo], [['note'], []]);
  assert.ok(pl.holds(su));
  d.shots.splice(1, 1);
  assert.ok(pl.learn(d, su));
  assert.equal(su.changed, null);
});
ok('지난번대로를 고르거나 직접 고친 값은 저절로 바꾸지 않는다', () => {
  const d = shelf();
  pl.pick(d, 'b');
  const su = d.setup;
  su.water = 95;
  assert.ok(!pl.holds(su));
  pl.revert(su);
  assert.deepEqual([su.water, su.changed], [95, null]);
  assert.ok(!pl.learn(d, su));
  su.water = 92;
  assert.ok(pl.learn(d, su));
  assert.equal(su.water, 94);
  pl.revert(su);
  pl.asIs(d, su);
  assert.ok(!pl.learn(d, su));
  assert.deepEqual([su.water, su.asis], [92, 'b1']);
  pl.pick(d, 'a');
  pl.pick(d, 'b');
  assert.equal(d.setup.water, 92); // 다른 원두에 다녀와도
  d.shots.unshift({ ...d.shots[1], id: 'b2', at: Date.now() });
  assert.ok(pl.learn(d, d.setup));
  assert.equal(d.setup.water, 94); // 새로 내리면 다시 배운다
});
ok('코치 제안은 그대로 두고, 원두를 잰 뒤에는 값을 바꾸지 않는다', () => {
  const d = shelf();
  pl.pick(d, 'b');
  pl.revert(d.setup);
  d.setup.changed = { adviceId: 'z', title: '분쇄도 바꾸기', undo: [['', 'grind', 5.2, 5]], keys: ['grind'] };
  d.setup.grind = 5;
  assert.ok(!pl.learn(d, d.setup));
  assert.equal(d.setup.water, 92);
  pl.revert(d.setup);
  assert.equal(d.setup.grind, 5.2);
  Object.assign(d.setup, { dose: 18.2, aim: 18 });
  assert.ok(!pl.learn(d, d.setup));
  d.setup.changed = { undo: [['', 'dose', 18.5, 18]], keys: ['dose'] };
  assert.ok(pl.holds(d.setup));
  pl.revert(d.setup);
  assert.deepEqual([d.setup.dose, d.setup.aim], [18.2, 18.5]);
});
ok('이 조합의 마지막 샷에서 배운 것만 다음 샷에 저절로 들어간다', () => {
  const d = shelf();
  assert.ok(pl.lesson(d, d.shots[0]).auto && pl.lesson(d, d.shots[0]).good);
  assert.ok(!pl.lesson(d, d.shots[2]).auto);
  assert.deepEqual(pl.fromShot({ setup: { beanId: 'a', dose: 18.2, aim: 18, asis: 'q', grind: 5 }, recipe: { yield: 40 } }), {
    beanId: 'a',
    dose: 18,
    grind: 5,
    recipe: { yield: 40 },
    changed: null,
  });
});
mem.box = null;
store.load();
ok('도무스에서 시고 빠르면 4.8 → 4.6', () =>
  assert.equal(advise({ ...norm, endT: 21, setup: { ...norm.setup, grind: 4.8 } }, [], store.db.grinders[0]).detail, '4.8 → 4.6'),
);
ok('4.8은 일반 바스켓: 손대지 않은 설정만 옮긴다', () => {
  const o = JSON.parse(store.dump());
  assert.equal(o.setup.basketId, 'flat');
  o.scale = 1;
  o.setup.basketId = 'convex';
  o.setup.paper = true;
  o.shots.forEach(s => (s.setup.basketId = 'convex'));
  o.shots.push({ ...o.shots[0], id: 'mine', example: undefined, setup: { ...o.shots[0].setup } });
  o.refs = { 'ex-bean|convex': 'ex-1' };
  const d = store.migrate(JSON.parse(JSON.stringify(o)));
  assert.equal(d.setup.basketId, 'flat');
  assert.equal(d.shots[0].setup.basketId, 'flat');
  assert.equal(d.shots.at(-1).setup.basketId, 'convex');
  assert.deepEqual(d.refs, { 'ex-bean|flat': 'ex-1' });
  o.setup.grind = 5.4;
  assert.equal(store.migrate(o).setup.basketId, 'convex');
});
ok('말로 고른 물 온도를 숫자로 옮긴다', () => {
  const o = JSON.parse(store.dump());
  o.scale = 2;
  delete o.chat;
  o.setup.water = 'rest';
  o.shots[0].setup.water = 'boil';
  const d = store.migrate(o);
  assert.equal(d.setup.water, 94);
  assert.equal(d.shots[0].setup.water, 98);
  assert.deepEqual(d.chat, []);
});
ok('원두를 대표하는 샷: 기준 샷, 가장 높은 점수, 마지막 샷 순서', () => {
  const s = (id, overall) => ({ id, taste: overall ? { overall } : {} }),
    l = [s('d', 3), s('c', 4), s('b', 4), s('a')];
  assert.equal(pl.keeper(l).id, 'c');
  assert.equal(pl.keeper(l, { 'x|flat': 'a', 'y|flat': 'z' }).id, 'a');
  assert.equal(pl.keeper([s('b'), { id: 'a' }]).id, 'b');
  assert.equal(pl.keeper([]), null);
});
