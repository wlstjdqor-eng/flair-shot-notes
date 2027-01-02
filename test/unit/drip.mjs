// 핸드드립: 시작값과 붓는 순서, 저울로 손을 따라가기
import assert from 'node:assert/strict';
import {
  WAYS,
  change,
  clockOf,
  drips,
  endOf,
  flowed,
  freshStart,
  grainOf,
  grains,
  lineOf,
  pickBean,
  planFor,
  ratioOf,
  same,
  setupOf,
  stagesOf,
  startOf,
  valueOf,
  wayOf,
} from '../../js/drip.js';
import * as nx from '../../js/next.js';
import { RECIPES, ranked, rootOf, tuned } from '../../js/recipes.js';
import { bypassOf, iceOf, recipeFor, turnsOf } from '../../js/drip.js';
import * as taste from '../../js/taste.js';
import { lose, supply } from '../../js/fresh.js';
import { Pot, hand } from '../../js/pot.js';
import { Follow } from '../../js/follow.js';
import { near, noise, ok } from './common.mjs';

const bean = (level, name = '콩') => ({ id: level + name, name, level }),
  tos = su => stagesOf(su).map(s => s.to),
  ats = su => stagesOf(su).map(s => s.at);

ok('핸드드립 시작값: 약하게 볶을수록 뜨겁고 곱게', () => {
  const l = ['약배전', '중약배전', '중배전', '중강배전', '강배전'].map(x => startOf(bean(x)));
  for (let i = 1; i < l.length; i++) assert.ok(l[i].water < l[i - 1].water && l[i].grind > l[i - 1].grind);
  assert.ok(l.every(x => x.dose === 16 && x.pour === 300 && x.grinderId === 'c40' && x.way.id === 'two')); // 평소 내리던 대로
  const d = ['약배전', '강배전'].map(x => startOf(bean(x), { grinderId: 'domus' }).grind);
  assert.deepEqual(d, [22, 24]); // 도무스로 드립하던 눈금
  assert.deepEqual([l[0].grind, l[4].grind], [24, 30]); // 코만단테로 드립하던 클릭
  assert.equal(startOf(bean('약배전'), { ice: true }).grind, 24); // 아이스라도 쓰던 범위를 벗어나지 않는다
  const ice = startOf(bean('중배전'), { ice: true });
  assert.deepEqual([ice.dose, ice.pour, ice.grind < l[2].grind, endOf(ice) < endOf(l[2])], [18, 200, true, true]);
  assert.deepEqual(
    [tos(l[2]), ats(l[2])],
    [
      [40, 170, 300],
      [0, 40, 85],
    ],
  );
  assert.deepEqual(tos(ice), [45, 125, 200]);
  assert.equal(startOf(bean('중배전', '무산소')).water, l[2].water - 2);
  assert.equal(startOf(null).beanId, '');
});
ok('붓는 순서: 뜸부터 끝까지 늘기만 하고 마지막은 정한 물', () => {
  for (const way of WAYS)
    for (const dose of [12, 15, 18.5, 20, 30]) {
      const su = change(startOf(bean('중배전'), { way }), 'dose', dose),
        s = stagesOf(su);
      assert.equal(s.length, way.n + 1);
      assert.equal(s.at(-1).to, su.pour);
      s.forEach((x, i) => i && assert.ok(x.to > s[i - 1].to && x.at > s[i - 1].at && x.from === s[i - 1].to));
      const l = lineOf(s, endOf(su));
      l.forEach((p, i) => i && assert.ok(p[0] >= l[i - 1][0] && p[1] >= l[i - 1][1]));
    }
  const five = startOf(bean('중배전'), { way: wayOf('five'), dose: 20 });
  five.pour = 300;
  assert.deepEqual([tos(five), ats(five), endOf(five)], [[50, 120, 180, 240, 300], [0, 45, 90, 135, 180], 210]); // 4:6 방식 그대로
});
ok('값 바꾸기: 원두를 바꾸면 비율을 지키고, 붓는 법을 고치면 직접 정한 방식이 된다', () => {
  const su = { ...startOf(bean('중배전')), dose: 20 };
  assert.equal(change(su, 'dose', 15).pour, 225);
  assert.equal(ratioOf(change(su, 'ratio', 16)), 16);
  const x = change(su, 'soak', 60);
  assert.deepEqual([valueOf(x, 'soak'), x.way.id, su.way.id], [60, '', 'two']);
  assert.equal(change(su, 'pour', 9999).pour, 1000);
  assert.equal(change(su, 'pour', NaN), su);
  assert.ok(same(su, { ...startOf(bean('중배전')), dose: 20 }) && !same(su, x));
  assert.deepEqual([0, 9, 65, 180].map(clockOf), ['0:00', '0:09', '1:05', '3:00']);
});
ok('원두마다 따로 기억하고, 지운 원두는 남은 원두로 옮긴다', () => {
  const db = { beans: [bean('약배전', 'a'), bean('중배전', 'b')], setup: { beanId: '중배전b' } };
  assert.equal(setupOf(db).beanId, '중배전b');
  db.drip.setup = change(db.drip.setup, 'grind', 30);
  assert.equal(planFor(db, '약배전a').grind, 24);
  assert.equal(setupOf(db).beanId, '중배전b'); // 미리 보기만으로 바뀌지 않는다
  pickBean(db, '약배전a');
  pickBean(db, '중배전b');
  assert.equal(setupOf(db).grind, 30);
  db.beans.pop();
  assert.equal(setupOf(db).beanId, '약배전a');
  db.beans.pop();
  assert.equal(setupOf(db).beanId, '');
  assert.deepEqual(drips(db, ''), []);
});
ok('핫과 아이스는 원두마다 따로 기억하고, 다른 원두로 가도 고른 쪽이 이어진다', () => {
  const db = { beans: [bean('약배전', 'a'), bean('중배전', 'b')], setup: { beanId: '약배전a' } };
  setupOf(db);
  db.drip.setup = change(db.drip.setup, 'grind', 27);
  pickBean(db, '약배전a', true);
  assert.deepEqual([setupOf(db).ice, setupOf(db).dose, setupOf(db).pour], [true, 18, 200]);
  db.drip.setup = change(db.drip.setup, 'grind', 21);
  pickBean(db, '중배전b');
  assert.deepEqual([setupOf(db).ice, setupOf(db).dose], [true, 18]);
  pickBean(db, '약배전a');
  assert.equal(setupOf(db).grind, 21);
  pickBean(db, '약배전a', false);
  assert.deepEqual([setupOf(db).grind, setupOf(db).dose, planFor(db, '약배전a', true).grind], [27, 16, 21]);
  db.drips = [
    { at: 1, setup: { beanId: '약배전a' } },
    { at: 2, setup: { beanId: '약배전a', ice: true } },
  ];
  assert.deepEqual([drips(db, '약배전a')[0].at, drips(db, '약배전a', true)[0].at], [1, 2]);
});
ok('첫 버전의 시작값: 손대지 않은 것만 새 값으로 바꾸고, 고쳤거나 내려 본 것은 둔다', () => {
  const b = bean('중배전', 'a'),
    way = { id: 'three', name: '뜸 + 세 번', soak: 2.5, wait: 40, n: 3, gap: 35, end: 180 },
    old = { beanId: b.id, grinderId: 'domus', grind: 23, dose: 20, water: 91, pour: 300, way },
    run = (su, more = {}) => {
      const db = { beans: [b], drip: { setup: su, plans: {} }, ...more };
      freshStart(db);
      return db.drip.setup;
    };
  assert.deepEqual([run({ ...old }).dose, run({ ...old }).beanId], [16, b.id]);
  assert.equal(run({ ...old, grind: 23.5 }).dose, 20);
  assert.equal(run({ ...old }, { drips: [{ at: 1, setup: old }] }).dose, 20);
  freshStart({ beans: [] });
  const next = { ...startOf(b), grind: 26 }; // 두 번째 시작값
  assert.equal(run({ ...next }).grind, 27);
  assert.equal(run({ ...next, dose: 15 }).grind, 26);
});

ok('핸드드립으로 쓴 원두도 남은 양에서 빼고, 저울로 잰 것은 지워도 쓴 것이다', () => {
  const b = { ...bean('중배전', 'a'), size: 200 },
    at = 10,
    shot = { at, setup: { beanId: b.id, dose: 18 } },
    weighed = { at, beans: 16.3, setup: { beanId: b.id, dose: 16 } },
    typed = { at, setup: { beanId: b.id, dose: 16 } };
  assert.equal(supply(b, [shot, weighed, typed]).g, 149.7);
  lose(b, weighed);
  lose(b, typed);
  assert.equal(supply(b, [shot]).g, 165.7);
  lose(b, weighed, true);
  assert.equal(supply(b, [shot, weighed]).g, 165.7);
});
ok('실제로 부은 차례를 읽는다', () => {
  const s = { w: 301, starts: [0, 42, 88], data: { t: [0, 8, 41, 60, 87, 110, 160], w: [0, 41, 41, 171, 171, 301, 301] } };
  assert.deepEqual(flowed(s), [
    { at: 0, to: 41 },
    { at: 42, to: 171 },
    { at: 88, to: 301 },
  ]);
  assert.deepEqual(flowed({ w: null, starts: [0], data: { t: [0], w: [null] } }), []);
});

ok('핸드드립의 맛: 또렷한 신맛은 좋은 쪽이고, 떫은맛을 따로 적는다', () => {
  assert.equal(taste.dripWord({}), '');
  assert.equal(taste.dripWord({ sour: 1, bitter: 1, dry: 0, body: 0 }), '고른 맛');
  assert.equal(
    taste.dripWord({ sour: 2, sweet: 0, bitter: 2, dry: 2, body: -1 }),
    '또렷한 신맛 · 단맛 거의 없음 · 쓴맛 조금 강함 · 많이 떫음 · 살짝 묽음',
  );
  assert.ok(!taste.blank({ dry: 0 }) && !taste.sameTaste({ dry: 1 }, { dry: 2 }));
  assert.equal('dry' in taste.tones({ dry: 1 }), false); // 에스프레소와 코치 창은 모른다
});

// 다음 잔
const poured = (id, ago, drain, T, su = {}) => ({
    id,
    at: 1e12 - ago * 864e5,
    setup: { ...startOf(bean('중약배전', 'a')), water: 92, ...su },
    data: { t: [0, 8, 40, 60, 85, 110, 110 + drain], w: [0, 40, 40, 170, 170, 300, 300] },
    starts: [0, 40, 85],
    endT: 110 + drain,
    w: 300,
    taste: T,
  }),
  box = (...drips) => ({
    beans: [bean('중약배전', 'a')],
    grinders: [
      { id: 'c40', step: 1, finer: 'down' },
      { id: 'domus', step: 0.1, finer: 'down' },
    ],
    drips,
    drip: { plans: {} },
  }),
  SOUR = { overall: 2, sour: 3, sweet: 1, bitter: 1, dry: 0, body: 0 },
  DRY = { overall: 2, sour: 1, sweet: 1, bitter: 1, dry: 1, body: 0 },
  ok4 = { overall: 4 },
  said = db => {
    const x = nx.nextCup(db, db.drips[0]);
    return x.apply ? [x.apply.k, x.apply.to] : x.title;
  };
ok('다 부은 뒤 드리퍼를 들 때까지를 재고, 평소와 견준다', () => {
  assert.equal(nx.drainOf(poured('a', 0, 50)), 50);
  assert.equal(nx.drainOf({ endT: 160, data: { t: [0, 60], w: [null, null] } }), null);
  const db = box(poured('a', 0, 30), poured('b', 1, 50), poured('c', 2, 52), poured('d', 3, 200, null, { grinderId: 'domus' }));
  assert.deepEqual(nx.pace(db, db.drips[0]), { d: 30, usual: 52, off: -22 });
  assert.equal(nx.pace(db, db.drips[1]).off, 0); // 2초는 다른 것이 아니다
  assert.equal(nx.pace(db, db.drips[2]).usual, null); // 앞선 잔만 본다. 다른 그라인더는 빼고
});
ok('분쇄도는 맛과 시간이 같은 쪽을 가리킬 때만 바꾼다', () => {
  const g = startOf(bean('중약배전', 'a')).grind,
    past = [poured('b', 1, 50, ok4), poured('c', 2, 52, ok4)];
  assert.deepEqual(said(box(poured('a', 0, 38, SOUR), ...past)), ['grind', g - 1]); // 시고 빨랐다
  assert.deepEqual(said(box(poured('a', 0, 20, SOUR), ...past)), ['grind', g - 2]); // 아주 빨랐다
  assert.deepEqual(said(box(poured('a', 0, 66, DRY), ...past)), ['grind', g + 1]); // 떫고 늦었다
  assert.deepEqual(said(box(poured('a', 0, 80, SOUR), ...past)), ['water', 94]); // 엇갈렸다
  assert.deepEqual(said(box(poured('a', 0, 51, SOUR), ...past)), ['water', 94]); // 평소와 같다
  assert.deepEqual(said(box(poured('a', 0, 51, DRY))), ['water', 90]); // 견줄 것이 없다
  assert.equal(said(box(poured('a', 0, 51, SOUR, { water: 96 }), ...past)), '분쇄도를 직접 조금 곱게 해 보세요');
  const two = (a, b) => box(poured('a', 0, a, SOUR, { grinderId: 'domus', grind: 23 }), poured('b', 1, b, ok4, { grinderId: 'domus', grind: 23 }));
  assert.deepEqual(said(two(38, 52)), ['grind', 22.5]);
});
ok('코치의 네 줄과, 그대로 따라 내린 다음 잔', () => {
  const late = box(poured('a', 0, 80, DRY), poured('b', 1, 50, ok4), poured('c', 2, 52, ok4)),
    row = nx.cupRows(late, late.drips[0]).find(r => r.k === '다 부은 뒤');
  assert.ok(row.off && /^평소보다 \d+초 늦게$/.test(row.say), row.say);
  const db = box(poured('a', 0, 51, null, { water: 90 }), poured('b', 1, 51, DRY)),
    [a, b] = db.drips;
  assert.equal(nx.triedCup(db, b, nx.nextCup(db, b)), a);
  a.setup.water = 92;
  assert.equal(nx.triedCup(db, b, nx.nextCup(db, b)), null);
  assert.equal(nx.triedCup(db, a, { apply: { k: 'water', to: 92 } }), null); // 뒤에 내린 잔이 없다
});
ok('코치에게 받은 답이 앱의 제안보다 먼저이고, 함께 바뀐 값까지 되돌아간다', () => {
  const s = poured('a', 0, 51, SOUR),
    db = box(s),
    su = () => db.drip.setup,
    say = (at, x) => (s.coach = [{ at, text: '[결론] 시다\n[까닭] 덜 녹았어요.', ...x }, ...(s.coach || [])]);
  db.drip.setup = { ...s.setup };
  nx.learnDrips(db);
  assert.equal(su().water, 94);
  say(1, { change: { field: 'dose', value: 18 } }); // 물도 같은 비율로 따라간다
  nx.learnDrips(db);
  assert.deepEqual([su().water, su().dose, su().pour, su().changed.title], [92, 18, 340, '원두의 양 16 → 18g']);
  say(2, { change: { field: 'wait', value: 50 } });
  nx.learnDrips(db);
  assert.deepEqual([su().dose, su().pour, su().way.wait, su().way.id], [16, 300, 50, '']);
  say(3, {}); // 말뿐인 답은 제안을 바꾸지 않는다
  assert.ok(!nx.learnDrips(db));
  say(4, { keep: true });
  nx.learnDrips(db);
  assert.deepEqual([su().way, su().water, su().changed], [s.setup.way, 92, undefined]);
  say(5, { change: { field: 'prep', value: '물줄기를 가늘게' } });
  nx.learnDrips(db);
  assert.deepEqual([nx.nextOf(db, s).title, nx.nextOf(db, s).apply, su().changed], ['물줄기를 가늘게', undefined, undefined]);
  say(6, { change: { field: 'n', value: 3 } });
  db.drips.unshift({ ...poured('n', -1, 51), setup: { ...s.setup, way: { ...s.setup.way, n: 3 } } });
  assert.equal(nx.triedCup(db, s, nx.nextOf(db, s)), db.drips[0]);
});
ok('맛은 괜찮은데 묽거나 진하기만 하면 물의 양을, 그 밖에는 값을 두고 말로만', () => {
  const plain = { overall: 3, sour: 1, sweet: 1, bitter: 1, dry: 0, body: 0 };
  assert.deepEqual(said(box(poured('a', 0, 50, { ...plain, body: -1 }))), ['pour', 280]);
  assert.deepEqual(said(box(poured('a', 0, 50, { ...plain, body: 1 }))), ['pour', 320]);
  assert.equal(said(box(poured('a', 0, 50, { ...plain, body: 1 }, { pour: 320 }))), '원두를 조금 줄여 보세요');
  assert.equal(said(box(poured('a', 0, 50, plain))), '그대로 한 번 더');
  assert.equal(said(box(poured('a', 0, 50, { ...SOUR, overall: 4 }))), '그대로 한 번 더'); // 맛있었으면 그대로
  assert.ok(nx.nextCup(box(), poured('a', 0, 50, { ...SOUR, bitter: 3 })).title.includes('고르게'));
  assert.ok(nx.nextCup(box(), poured('a', 0, 50)).wait);
  // 앞 잔으로 되돌아가는 셈이면 그 가운데로
  assert.deepEqual(said(box(poured('a', 0, 51, DRY, { water: 94 }), poured('b', 1, 50, SOUR))), ['water', 93]);
});
ok('배운 것은 다음 잔에 저절로 들어가고, 고치면 따라 바뀌고, 손으로 고친 값은 두고, 내리면 이어진다', () => {
  const s = poured('a', 0, 51, SOUR),
    db = box(s),
    su = () => db.drip.setup;
  db.drip.setup = { ...s.setup };
  assert.ok(nx.learnDrips(db) && !nx.learnDrips(db));
  assert.deepEqual([su().water, su().changed.from], [94, 92]);
  s.taste = DRY; // 맛을 고쳐 적었다
  nx.learnDrips(db);
  assert.equal(su().water, 90);
  s.taste = ok4;
  nx.learnDrips(db);
  assert.deepEqual([su().water, su().changed], [92, undefined]);
  s.taste = SOUR;
  nx.learnDrips(db);
  db.drip.setup = { ...su(), water: 92 }; // 손으로 되돌렸다
  nx.learnDrips(db);
  nx.learnDrips(db);
  assert.deepEqual([su().water, su().changed], [92, undefined]);
  db.drip.setup = { ...s.setup };
  nx.learnDrips(db);
  db.drips.unshift({ ...poured('n', -1, 51), setup: nx.bare(su()) }); // 그 값으로 내렸다
  nx.learnDrips(db);
  assert.deepEqual([su().water, su().changed], [94, undefined]);
  db.drips = db.drips.slice(1);
  db.drip.setup = { ...s.setup };
  nx.learnDrips(db);
  db.drips = []; // 배운 잔을 지웠다
  nx.learnDrips(db);
  assert.equal(su().water, 92);
  db.drips = [s];
  db.drip = { setup: { ...s.setup, beanId: 'z' }, plans: { a: { ...s.setup } } }; // 다른 원두를 고른 동안에도
  nx.learnDrips(db);
  assert.equal(db.drip.plans.a.water, 94);
});

ok('입자 크기를 지난 잔과 맛있던 잔에 견주고, 눈금마다 모은다', () => {
  const at = (id, ago, um, T, su) => ({ ...poured(id, ago, 50, T, su), um }),
    db = box(
      at('a', 0, 752),
      at('b', 1, 760, { overall: 2 }),
      at('c', 2, 700, ok4, { grind: 25 }),
      at('d', 3, 710, null, { grind: 25 }),
      at('e', 4, 720, null, { grinderId: 'domus', grind: 23 }),
      poured('f', 5, 50),
    );
  assert.deepEqual(
    grainOf(db, db.drips[0]).map(x => [x.name, x.s.id, x.gap]),
    [
      ['지난 잔', 'b', 0], // 8μm는 다른 것이 아니다
      ['맛있던 잔', 'c', 52],
    ],
  );
  assert.deepEqual(grainOf(db, db.drips[5]), []);
  assert.deepEqual(
    grains(db)
      .map(x => [x.grinderId, x.grind, x.um, x.n])
      .slice(0, 2),
    [
      ['c40', 25, 705, 2],
      ['domus', 23, 720, 1],
    ],
  );
  assert.deepEqual(grains({}), []);
});

// 저울 위의 일을 0.1초마다 흉내 낸다. steps: ['put', g] 올리기, ['off'] 다 내리기, ['pour', g, g/초], ['tip', g] 커피 털어 넣기, ['wait', 초]
const SU = { ...startOf(bean('중배전')), dose: 20, way: { ...wayOf('three') } },
  PLAN = { dose: SU.dose, stages: stagesOf(SU), end: endOf(SU) };
const act = (steps, pot = new Pot()) => {
  const f = new Follow(),
    ev = [];
  let t = 0,
    L = 0,
    seen = 0;
  const go = (sec, at) => {
    for (let i = 0; i < Math.round(sec * 10); i++) {
      t += 0.1;
      if (at) L = at((i + 1) / 10);
      seen += (L - seen) * 0.6; // 저울은 새 무게를 조금 늦게 따라간다
      f.base(t, Math.round((seen + noise(0.04)) * 10) / 10);
      const e = pot.feed(t, f.load, f.still, PLAN);
      if (e) ev.push([e, +t.toFixed(1)]);
    }
  };
  go(1.5);
  const marks = [];
  for (const [k, a, b, c] of steps) {
    const from = L;
    marks.push(t);
    if (k === 'put') go(1.8, s => from + a * Math.min(1, s / 0.3));
    if (k === 'off') go(a || 1.8, () => 0);
    if (k === 'pour') go(a / b, s => from + b * s);
    if (k === 'tip') go(1.2, s => from + a * Math.min(1, s / 1.2));
    if (k === 'press') go(a + 2 * c, s => (s > a + 2 * c - 0.1 ? from : from + b * Math.min(1, s / c, Math.max(0, (a + 2 * c - s) / c)))); // 손으로 누르기 [초, g, 누르고 떼는 데 걸리는 초]
    if (k === 'shake') go(a, s => (a - s < 0.05 ? from : from + b * Math.sin(s * 9))); // 잡고 돌리기 [초, g]
    if (k === 'wait') go(a);
    if (k === 'until') go(Math.max(0, pot.t0 + a - t));
  }
  return { pot, ev: ev.map(x => x[0]), at: n => ev.find(x => x[0] === n)?.[1], marks, t };
};
const BREW = [
  ['pour', 50, 5],
  ['until', 40],
  ['pour', 85, 6],
  ['until', 75],
  ['pour', 80, 6],
  ['until', 110],
  ['pour', 85, 6],
  ['until', 183],
];

ok('저울: 원두를 재고, 필터를 적셔 비우고, 다시 올려 커피를 담고 부으면 시작하고, 들면 끝난다', () => {
  // 다시 올린 뒤 저울 위에서 담기, 밖에서 담아 오기, 천천히 비우기, 적신 채로 오래 두기, 드리퍼만 먼저 들기
  for (const [i, steps] of [
    [
      ['put', 640],
      ['wait', 2],
      ['pour', 90, 8],
      ['wait', 3],
      ['off', 10],
      ['put', 648],
      ['wait', 1],
      ['tip', 20],
      ['wait', 3],
    ],
    [
      ['put', 640],
      ['wait', 2],
      ['pour', 200, 9],
      ['wait', 1],
      ['off', 2.5],
      ['put', 668],
      ['wait', 5],
    ],
    [
      ['put', 640],
      ['wait', 1],
      ['pour', 60, 7],
      ['wait', 6],
      ['pour', 60, 7],
      ['wait', 200],
      ['off', 30],
      ['put', 648],
      ['tip', 20],
      ['wait', 60],
    ],
    [
      ['put', 640],
      ['wait', 1],
      ['pour', 90, 7],
      ['wait', 5],
      ['put', -380],
      ['wait', 4],
      ['off', 3],
      ['put', 648],
      ['tip', 20],
      ['wait', 2],
    ],
  ].entries()) {
    const r = act([['put', 90], ['pour', 20, 8], ['wait', 2], ['off'], ['wait', 5], ...steps, ...BREW, ['put', -350], ['wait', 4]]);
    assert.deepEqual(
      r.ev.filter(x => !['put', 'beans', 'lift', 'fill', 'due'].includes(x)),
      ['rinse', 'drop', 'start', 'done'],
      `${i}: ${r.ev.join(' ')}`,
    );
    near(r.pot.beans, 20, 0.2);
    near(r.pot.endT, 183, 1);
    near(r.pot.w, 300, 1);
  }
});
ok('저울: 원두를 재기 전에 먼저 적셔도 된다', () => {
  const r = act([
    ['put', 640],
    ['wait', 2],
    ['pour', 90, 8],
    ['wait', 3],
    ['off', 5],
    ['put', 90],
    ['pour', 20, 8],
    ['wait', 2],
    ['off'],
    ['put', 648],
    ['wait', 3],
    ...BREW,
    ['off'],
    ['wait', 3],
  ]);
  assert.deepEqual(
    r.ev.filter(x => ['rinse', 'drop', 'start', 'done'].includes(x)),
    ['rinse', 'drop', 'start', 'done'],
  );
  near(r.pot.beans, 20, 0.2);
  near(r.pot.w, 300, 1);
});
ok('저울: 적시지 않고 커피를 담아 올렸으면, 두 번째로 부을 때 처음부터 이어서 센다', () => {
  const r = act([['put', 90], ['pour', 20, 8], ['wait', 2], ['off'], ['wait', 5], ['put', 640], ['wait', 4], ...BREW, ['put', -350], ['wait', 4]]);
  assert.deepEqual(r.ev, ['put', 'beans', 'lift', 'put', 'rinse', 'start', 'fill', 'due', 'fill', 'due', 'fill', 'done']);
  near(r.pot.beans, 20, 0.2);
  near(r.pot.endT, 183, 1);
  near(r.pot.w, 300, 1);
  near(r.pot.t0, r.marks[7], 0.6, '붓기 시작한 때');
  [0, 40, 75, 110].forEach((x, i) => near(r.pot.starts[i], x, 1.2));
  near(r.pot.data.t.at(-1), 183, 1.5);
});
ok('저울: 드리퍼를 먼저 올리고 커피를 담아도 물로 여기지 않는다', () => {
  for (const add of [
    ['tip', 20],
    ['pour', 20, 10],
  ]) {
    const r = act([['put', 640], ['wait', 1], add, ['wait', 5]]);
    assert.deepEqual([r.ev, r.pot.step], [['put', 'beans'], 'ready'], add.join());
    near(r.pot.beans, 20, 0.2);
  }
  const b = act([['put', 300], ['put', 340], ['tip', 20], ['wait', 3], ...BREW, ['off'], ['wait', 3]]); // 서버, 드리퍼, 커피 차례로
  assert.deepEqual([b.ev.filter(x => x !== 'put').slice(0, 3), b.ev.at(-1)], [['beans', 'start', 'fill'], 'done']);
  near(b.pot.w, 300, 1);
});
ok('저울: 원두를 조금씩 더 담는 동안에는 시작하지 않는다', () => {
  const r = act([
    ['put', 90],
    ['pour', 14, 4],
    ['wait', 1.5],
    ['pour', 5, 3],
    ['wait', 1.5],
    ['pour', 1, 1],
    ['wait', 2],
  ]);
  assert.ok(!r.ev.includes('start'), r.ev.join(' '));
  near(r.pot.beans, 20, 0.2);
});
ok('저울: 필터를 적신 물은 기록하지 않고, 잰 원두는 남긴다', () => {
  const r = act([
    ['put', 90],
    ['pour', 20, 8],
    ['wait', 2],
    ['off'],
    ['put', 600],
    ['wait', 2],
    ['pour', 80, 8],
    ['wait', 3],
    ['off', 12],
    ['put', 620],
    ['wait', 3],
    ...BREW,
    ['put', -350],
    ['wait', 4],
  ]);
  assert.deepEqual([r.ev.filter(x => ['start', 'drop', 'done'].includes(x)), r.pot.step], [['drop', 'start', 'done'], 'done']);
  near(r.pot.beans, 20, 0.2);
  near(r.pot.endT, 183, 1);
});
ok('저울: 뜸 들이며 흔들려고 잠깐 들어도 이어진다', () => {
  const r = act([
    ['put', 640],
    ['tip', 20],
    ['wait', 2],
    BREW[0],
    ['wait', 2],
    ['put', -660],
    ['wait', 1],
    ['put', 660],
    ...BREW.slice(1),
    ['off'],
    ['wait', 3],
  ]);
  assert.deepEqual([r.ev.filter(x => ['start', 'drop', 'done'].includes(x)), r.pot.starts.length], [['start', 'done'], 4]);
  near(r.pot.w, 300, 1.5);
});
ok('저울: 늦게 부으면 다음 차례도 밀리고, 끊어 부어도 한 차례로 본다', () => {
  const late = act([
    ['put', 640],
    ['tip', 20],
    ['wait', 2],
    ['pour', 50, 5],
    ['until', 60],
    ['pour', 85, 6],
    ['wait', 2],
  ]);
  near(late.pot.at(2), 95, 1.5);
  near(late.pot.endAt(PLAN.end), 200, 1.5);
  const cut = act([
    ['put', 640],
    ['tip', 20],
    ['wait', 2],
    ['pour', 50, 5],
    ['until', 40],
    ['pour', 40, 6],
    ['wait', 2],
    ['pour', 45, 6],
    ['wait', 3],
  ]);
  assert.deepEqual([cut.pot.i, cut.pot.filled], [1, true]);
  const short = act([
    ['put', 640],
    ['tip', 20],
    ['wait', 2],
    ['pour', 40, 5],
    ['wait', 10],
  ]); // 조금 모자라게 붓고 기다린다
  assert.deepEqual([short.pot.i, short.pot.filled], [0, true]);
  const on = act([
    ['put', 640],
    ['tip', 20],
    ['wait', 2],
    ['pour', 50, 5],
    ['until', 40],
    ['pour', 250, 7],
    ['wait', 2],
  ]); // 쉬지 않고 끝까지
  assert.deepEqual([on.pot.i, on.pot.filled], [3, true]);
});
ok('저울: 저울의 영점을 직접 누르고 부어도 시작한다', () => {
  const r = act([
    ['wait', 2],
    ['pour', 50, 5],
    ['wait', 2],
  ]);
  assert.deepEqual(r.ev, ['start', 'fill']);
  near(r.pot.w, 50, 1);
});
ok('저울 없이: 시계대로 넘어가고 끝은 손으로', () => {
  const pot = new Pot(),
    ev = [];
  pot.begin(0, PLAN.stages, true);
  for (let t = 0; t < 180; t += 0.1) {
    const e = pot.feed(t, null, false, PLAN);
    if (e) ev.push([e, Math.round(t)]);
  }
  pot.stop(181.2);
  assert.deepEqual(
    [ev, pot.endT],
    [
      [
        ['due', 40],
        ['due', 75],
        ['due', 110],
      ],
      181.2,
    ],
  );
});
ok('연습: 사람처럼 붓고 드리퍼를 들면 끝난다', () => {
  const pot = new Pot(),
    pour = hand(PLAN.stages, PLAN.end);
  pot.begin(0, PLAN.stages);
  let end = 0;
  for (let t = 0; t < 200 && !end; t += 0.1) if (pot.feed(t, pour(t), false, PLAN) === 'done') end = t;
  near(pot.endT, 181, 1);
  near(pot.w, 300, 1);
});

ok('레시피: 공개된 값 그대로 나오고, 배전도에 맞춰 옮기고, 차례를 고쳐도 어디서 왔는지 안다', () => {
  const b = bean('중약배전'),
    db = { beans: [b], grinders: [{ id: 'c40', step: 1 }], drips: [], drip: { plans: {} } },
    at = (id, x = b) => recipeFor({ ...db, beans: [x] }, startOf(x), id);
  for (const r of RECIPES) {
    const su = at(r.id);
    assert.deepEqual(
      tos(su),
      r.steps.map(s => s.to),
      r.name,
    );
    assert.deepEqual(
      ats(su),
      r.steps.map(s => s.at),
      r.name,
    );
    assert.ok(endOf(su) === r.end && su.dose === r.dose && su.water <= 99);
    for (const s of stagesOf(change(su, 'dose', 12))) assert.ok(s.to > s.from && s.shape && s.rate > 0);
  }
  assert.ok(tuned(RECIPES[0], bean('강배전')).clicks > tuned(RECIPES[0], bean('약배전')).clicks);
  const su = at('devil');
  assert.deepEqual(turnsOf(stagesOf(su)), [{ at: 105, k: 'open' }]);
  const x = change(su, 'at2', 80);
  assert.deepEqual([x.way.id, rootOf(x.way), ats(x), valueOf(x, 'at2')], ['', 'devil', [0, 30, 80], 80]);
  assert.deepEqual(tos(change(su, 'to1', 130)), [60, 130, 280]);
  assert.deepEqual(tos(change(su, 'to1', 999)), [60, 275, 280]); // 다음 차례를 넘지 않는다
  assert.deepEqual(ats(change(su, 'wait', 40)), [0, 40, 85]);
  assert.equal(change(at('soak'), 'wait', 50).way.id, 'soak'); // 한 번에 다 붓는 것에는 없는 값
  assert.equal(change(su, 'n', 3).way.steps, undefined);
  assert.equal(bypassOf(at('center')), 100);
  // 그 레시피로 내린 적이 있으면 그때 값에서 이어 간다
  db.drips = [{ id: 'r', at: 1, setup: { ...su, grind: 25 } }];
  assert.equal(recipeFor(db, startOf(b), 'devil').grind, 25);
  assert.equal(recipeFor(db, startOf(b), 'devil', true).grind, su.grind);
});
ok('레시피 고르기: 볶은 정도와 향에 어울리는 것이 앞에 온다', () => {
  const ids = x => ranked({ id: 'x', ...x }).map(r => r.id);
  assert.equal(ids({ name: '예가체프 워시드', level: '약배전', cup: '레몬, 자스민' })[0], 'hoff');
  assert.equal(ids({ name: '블렌드', level: '중강배전', cup: '초콜릿, 견과' })[0], 'devil');
  assert.deepEqual(
    ranked(null, true)
      .map(r => r.id)
      .sort(),
    ['icefive', 'icehario', 'icehedrick', 'icehoff', 'icekurasu', 'icelong', 'iceroca', 'iceswitch', 'three', 'two'],
  ); // 아이스로 공개된 것만
  const l = ranked({ id: 'x', level: '약배전' });
  assert.ok(l[0].fit === 1 && l.every((x, i) => x.fit >= 0.15 && (!i || x.fit <= l[i - 1].fit)));
  assert.ok(ranked(null).every(x => !x.fit && !x.good));
});
ok('아이스 레시피: 얼음은 원두를 따라가고, 서버에 담아 온 얼음을 커피로 보지 않는다', () => {
  const db = { beans: [], grinders: [], drips: [] },
    at = id => recipeFor(db, startOf(null, { ice: true }), id);
  assert.deepEqual(
    [iceOf(at('iceswitch')), iceOf(change(at('icehedrick'), 'dose', 10)), iceOf(at('two'))],
    [{ g: 150, late: false }, { g: 30, late: true }, null],
  );
  assert.deepEqual([at('icehoff').dose, at('icehoff').pour, endOf(at('icehoff'))], [25, 250, 165]);
  for (const [add, loaded] of [
    [60, false],
    [59, false],
    [20, true],
    [80, true],
  ]) {
    const pot = new Pot();
    Object.assign(pot, { step: 'off', bare: 600, rinsed: true });
    pot.feed(1, 600 + add, true, { dose: 20, stages: stagesOf(at('iceroca')), end: 105, ice: 60 });
    assert.equal(!!pot.loaded, loaded, String(add));
  }
});
ok('스위치를 누르는 손의 무게는 물로 세지 않는다', () => {
  const pot = new Pot(),
    su = recipeFor({ beans: [], grinders: [], drips: [] }, startOf(null), 'devil'),
    stages = stagesOf(su),
    plan = { dose: 20, stages, end: endOf(su) },
    pour = hand(stages, endOf(su));
  pot.begin(0, stages);
  for (let t = 0; t < 190 && pot.step === 'run'; t += 0.1) pot.feed(t, pour(t) + (t > 106 && t < 107.5 ? 180 : 0), false, plan);
  near(pot.w, 280, 1);
  assert.equal(pot.starts.length, 3);
});

// 손이 저울을 건드리는 일들. 어느 것도 물로 세지 않고, 차례를 넘기지 않고, 추출을 끊지 않아야 한다
const WEIGHED = [['put', 90], ['pour', 20, 8], ['wait', 2], ['off'], ['wait', 3]],
  RINSED = [
    ['put', 640],
    ['wait', 1],
    ['pour', 90, 8],
    ['wait', 3],
    ['off', 6],
    ['put', 648],
    ['wait', 1],
  ],
  FILLED = [...WEIGHED, ...RINSED, ['tip', 20], ['wait', 2]],
  END = [
    ['put', -380],
    ['wait', 14],
  ],
  whole = (n, steps) => {
    const r = act([...steps, ...END]),
      said = r.ev.join(' ');
    assert.equal(r.pot.step, 'done', `${n}: ${said}`);
    near(r.pot.w, 300, 4, `${n}: 물 ${said}`);
    assert.equal(r.pot.starts.length, 4, `${n}: 차례 ${r.pot.starts}`);
    [0, 40, 75, 110].forEach((x, i) => near(r.pot.starts[i], x, 2.5, `${n}: ${i + 1}번째 시작`));
    near(r.pot.endT, 183, 2.5, `${n}: 끝`);
    assert.equal(r.ev.filter(x => x === 'done').length, 1);
    return r;
  };
ok('저울: 커피를 고르게 하려고 들었다 놓거나 두드려도 시작하지 않고, 부으면 제때 시작한다', () => {
  for (const [n, steps] of Object.entries({
    '드리퍼만 들었다 놓기': [
      ['put', -360],
      ['wait', 5],
      ['put', 360],
      ['wait', 2],
    ],
    '통째로 들었다 놓기': [
      ['off', 8],
      ['put', 668],
      ['wait', 2],
    ],
    '여러 번 들었다 놓기': [
      ['put', -360],
      ['put', 360],
      ['put', -360],
      ['wait', 20],
      ['put', 360],
      ['wait', 2],
    ],
    '저울 위에서 두드리기': [
      ['shake', 4, 60],
      ['wait', 2],
    ],
    '손을 천천히 얹었다 떼기': [
      ['press', 1, 14, 2.5],
      ['wait', 2],
    ],
    '손을 얹고 고르기': [
      ['press', 4, 40, 0.5],
      ['wait', 2],
    ],
    '얹었다 떼고 들었다 놓기': [
      ['press', 1, 14, 2.5],
      ['put', -360],
      ['wait', 4],
      ['put', 360],
      ['wait', 2],
    ],
  })) {
    const r = whole(n, [...FILLED, ...steps, ...BREW]);
    near(r.pot.beans, 20, 0.3, n);
  }
  // 커피를 담자마자 멈추기 전에 들어 올려도
  whole('담자마자 들기', [...WEIGHED, ...RINSED, ['tip', 20], ['put', -360], ['wait', 4], ['put', 360], ['wait', 2], ...BREW]);
});
ok('저울: 추출하는 동안 스위치를 누르거나 돌리거나 들거나 기대도 물과 차례가 그대로다', () => {
  const at = (sec, ...x) => [BREW[0], ['until', sec], ...x, ...BREW.slice(1)];
  for (const [n, steps] of Object.entries({
    '스위치 짧게': at(25, ['press', 0.3, 200, 0.15]),
    '스위치 천천히': at(25, ['press', 0.5, 80, 1]),
    '아주 천천히 기대기': at(20, ['press', 1, 30, 2.5]),
    '스위치 오래 누르기': at(15, ['press', 9, 150, 0.3]),
    '스위치를 위로 당기기': at(25, ['press', 0.5, -90, 0.3]),
    '누르자마자 붓기': at(38.2, ['press', 0.3, 200, 0.2]),
    '저울 위에서 돌리기': at(12, ['shake', 6, 70]),
    '뜸에서 들고 돌리기': at(13, ['put', -380], ['wait', 12], ['put', 380]),
    '다 붓고 들어 돌리기': [...BREW.slice(0, 7), ['wait', 4], ['put', -380], ['wait', 5], ['put', 380], ['until', 183]],
    '두 번째 물 뒤에 오래 들기': [...BREW.slice(0, 3), ['wait', 2], ['put', -380], ['wait', 14], ['put', 380], ...BREW.slice(3)],
    '들었다 놓을 때 물이 조금 빠짐': at(13, ['put', -380], ['wait', 3], ['put', 366]),
    '숟가락을 얹어 두었다 치우기': at(13, ['put', 30], ['wait', 5], ['put', -30]),
  }))
    whole(n, [...FILLED, ...steps]);
});
ok('저울: 적시는 물을 담아 둔 채 스위치를 눌러도 추출로 넘어가지 않고, 흔들려고 든 것과 비운 것을 가린다', () => {
  const wet = RINSED.slice(0, 3);
  for (const press of [
    ['press', 0.4, 200, 0.2],
    ['press', 0.5, 40, 1],
  ]) {
    const r = act([...WEIGHED, ...wet, ['wait', 20], press, ['wait', 4]]);
    assert.deepEqual([r.pot.step, r.ev.includes('start')], ['wet', false], r.ev.join(' '));
  }
  // 적시지 않고 담아 온 커피. 뜸을 들이며 6초 들었다 놓아도 처음부터 이어서 센다
  whole('적시지 않고 뜸에서 들기', [
    ...WEIGHED,
    ['put', 668],
    ['wait', 2],
    BREW[0],
    ['wait', 4],
    ['put', -380],
    ['wait', 6],
    ['put', 380],
    ...BREW.slice(1),
  ]);
  // 도징 컵에 커피를 다시 담아 잰 뒤에도 처음 물은 적시는 물이다
  const cup = act([...WEIGHED, ['put', 90], ['wait', 1], ['tip', 20], ['wait', 2], ['off'], ...RINSED, ['tip', 20], ['wait', 2], ...BREW, ...END]);
  assert.deepEqual(
    cup.ev.filter(x => ['rinse', 'drop', 'start', 'done'].includes(x)),
    ['rinse', 'drop', 'start', 'done'],
  );
});
ok('저울: 오래 담그는 레시피도 도중에 끊기지 않는다', () => {
  const su = recipeFor({ beans: [], grinders: [], drips: [] }, startOf(null, { ice: true }), 'icelong'),
    stages = stagesOf(su),
    end = endOf(su),
    pour = hand(stages, end),
    pot = new Pot();
  pot.begin(0, stages);
  for (let t = 0; t < end + 20 && pot.step === 'run'; t += 0.1)
    pot.feed(t, pour(t) + (t > 481 && t < 481.6 ? 200 : 0), false, { dose: 20, stages, end });
  near(pot.endT, end + 1, 0.5);
  near(pot.w, 200, 1);
});
