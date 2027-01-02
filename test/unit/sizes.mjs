// 그라인더마다 눈금과 입자 크기: 모으기, 어림하기, 핸드드립의 시작값과 다음 잔에 쓰기
import assert from 'node:assert/strict';
import { dialFor, dials, evened, goodSize, roasts, sizeAt, usual } from '../../js/sizes.js';
import { clickTo, firstOf, leanOf, recipeFor, startOf, swap } from '../../js/drip.js';
import { nextCup } from '../../js/next.js';
import { keep, retag } from '../../js/grind.js';
import { STEPS } from '../../js/speck.js';
import { ok } from './common.mjs';

const near = (a, b, by) => assert.ok(Math.abs(a / b - 1) <= by, `${a} ≠ ${b}`),
  one = (id, grinderId, grind, um, o) => ({ id, at: 1, grinderId, grind, um, beanId: 'a', ...o }),
  base = () => ({
    grinders: [
      { id: 'c40', step: 1 },
      { id: 'domus', step: 0.2 },
    ],
    beans: [
      { id: 'a', name: 'ㄱ', level: '중약배전' },
      { id: 'b', name: 'ㄴ', level: '중약배전' },
      { id: 'z', name: 'ㄷ', level: '강배전' },
    ],
    grinds: [],
    drips: [],
  }),
  cup = (id, at, su, taste, more) => ({
    id,
    at,
    setup: { ...startOf({ id: 'a', level: '중약배전' }), beanId: 'a', ...su },
    data: { t: [], w: [] },
    taste,
    ...more,
  });
ok('그라인더와 눈금마다 모으고, 배전도마다 나눈다. 예시와 예전 방식은 뺀다', () => {
  const d = base();
  d.grinds = [
    one('1', 'c40', 24, 1000),
    one('2', 'c40', 24, 1040),
    one('3', 'c40', 24, 960, { beanId: 'z' }),
    one('4', 'c40', 22, 940),
    one('5', 'domus', 22, 1050),
    one('6', 'c40', 24, 1500, { old: true }),
    one('7', 'c40', 26, 1097, { example: true }),
  ];
  const l = dials(d, 'c40');
  assert.deepEqual(l.map(x => [x.grind, x.um, x.n]), [[22, 940, 1], [24, 1000, 3]]); // prettier-ignore
  assert.deepEqual(l[1].levels.map(x => [x.name, x.um, x.n]), [['중약배전', 1020, 2], ['강배전', 960, 1]]); // prettier-ignore
  assert.ok(l[1].pm < l[0].pm); // 여러 번 재면 오차가 준다
  d.beans = []; // 원두를 지워도 잴 때 적어 둔 배전도가 남는다
  d.grinds[0].level = '중약배전';
  assert.deepEqual(dials(d, 'c40')[1].levels.map(x => x.n), [1]); // prettier-ignore
});
ok('재지 않은 눈금의 크기를 어림하되, 너무 먼 눈금은 말하지 않는다', () => {
  const d = base();
  assert.equal(sizeAt(d, 'c40', 24), null);
  d.grinds = [one('1', 'c40', 24, 1000)];
  near(sizeAt(d, 'c40', 24).um, 1000, 0.001);
  assert.ok(sizeAt(d, 'c40', 25).um > 1010 && sizeAt(d, 'c40', 25).pm > sizeAt(d, 'c40', 24).pm);
  assert.deepEqual([sizeAt(d, 'c40', 34), sizeAt(d, 'domus', 22), sizeAt(d, 'c40', 0)], [null, null, null]);
  // 기록이 쌓이면 처음 어림이 아니라 잰 것을 따른다
  d.grinds = [22, 24, 26, 28].flatMap((g, i) => [0, 1, 2].map(k => one(`${i}${k}`, 'c40', g, 1000 + (g - 24) * 15)));
  near(sizeAt(d, 'c40', 28).um, 1060, 0.015);
  assert.equal(dialFor(d, 'c40', 1030), 26);
  assert.equal(dialFor(d, 'c40', 3000), null);
});
ok('배전도에 따라 다르게 갈리면 그것도 배운다', () => {
  const d = base();
  d.grinds = [0, 1, 2, 3, 4, 5].flatMap(i => [one('a' + i, 'c40', 24, 1040), one('z' + i, 'c40', 24, 960, { beanId: 'z' })]);
  assert.ok(sizeAt(d, 'c40', 24, 1).um > 1020 && sizeAt(d, 'c40', 24, 4).um < 980);
});
ok('원두마다 다르게 갈리는 만큼 시작값과 레시피의 눈금을 옮긴다', () => {
  const d = base(),
    lot = (beanId, um, n = 6) => Array.from({ length: n }, (_, i) => one(beanId + um + i, 'c40', 26, um, { beanId })),
    [a, b, z] = d.beans;
  d.grinds = lot('a', 1080);
  assert.equal(evened(d, 'c40', 26, 1, 'a'), 26); // 한 원두만 재어서는 다르다고 할 수 없다
  assert.deepEqual([clickTo(d, 'c40', 26, z), clickTo(d, 'c40', 26, null)], [26, 26]);
  d.grinds = [...lot('a', 1080), ...lot('b', 1180), ...lot('z', 960)];
  near(sizeAt(d, 'c40', 26, 1, 'b').um, 1180, 0.02); // 배전도가 같아도 그 원두의 크기를 안다
  near(sizeAt(d, 'c40', 26, 4, 'z').um, 960, 0.02);
  const at = x => clickTo(d, 'c40', 26, x);
  assert.ok(at(b) < at(a) && at(a) < at(z), [at(b), at(a), at(z)].join());
  assert.ok(at(b) >= 23 && at(z) <= 30);
  near(sizeAt(d, 'c40', at(b), 1, 'b').um, sizeAt(d, 'c40', at(z), 4, 'z').um, 0.04); // 옮긴 눈금에서는 크기가 비슷하다
  assert.deepEqual([leanOf(d, { ...startOf(b), grind: 26 }), leanOf(d, { ...startOf(z), grind: 26 })], [1, -1]);
  assert.equal(firstOf(d, b, {}).su.grind, evened(d, 'c40', startOf(b).grind, 1, 'b'));
  assert.ok(recipeFor(d, startOf(b), 'devil').grind < recipeFor({ ...d, grinds: [] }, startOf(b), 'devil').grind);
  // 한 장만 잰 원두는 조금만 믿는다
  d.grinds = [...lot('a', 1080), ...lot('b', 1180, 1)];
  assert.ok(sizeAt(d, 'c40', 26, 1, 'b').um < 1160);
});
ok('한 눈금에서 배전도마다의 평균과 분포', () => {
  const d = base(),
    lump = at => STEPS.map((_, i) => (Math.abs(i - at) < 2 ? 100 : 0)),
    shot = (id, um, level, at) => one(id, 'c40', 24, um, { beanId: '', level, lo: um - 200, hi: um + 200, curve: at && lump(at) });
  d.grinds = [
    shot('1', 1000, '중배전', 18),
    shot('2', 1100, '중배전', 20),
    shot('3', 1200, '약배전', 22),
    shot('4', 900, '', 0),
    one('5', 'c40', 27, 1300),
  ];
  const l = roasts(d, 'c40', 24);
  assert.deepEqual(l.map(x => [x.name, x.um, x.lo, x.n]), [['약배전', 1200, 1000, 1], ['중배전', 1050, 850, 2], ['', 900, null, 1]]); // prettier-ignore
  for (const x of l.slice(0, 2))
    near(
      x.curve.reduce((s, v) => s + v, 0),
      1,
      1e-9,
    );
  assert.equal(l[2].curve, null);
});
ok('같은 가루를 여러 장 찍은 것은 한 번 갈아 본 것으로 친다', () => {
  const d = base(),
    same = base();
  d.grinds = [1, 2, 3].map(i => one('' + i, 'c40', 24, 1000));
  same.grinds = d.grinds.map(x => ({ ...x, lot: 'l' }));
  assert.ok(dials(same, 'c40')[0].pm > dials(d, 'c40')[0].pm);
  assert.equal(usual(d, d.grinds[0]).n, 2);
  assert.equal(usual(same, same.grinds[0]), null);
});
ok('맛있던 크기에서 새 원두를 시작하고, 그라인더를 바꾸면 같은 크기의 눈금으로 옮긴다', () => {
  const d = base(),
    b = d.beans[1];
  assert.equal(firstOf(d, b, { grinderId: 'c40' }).su.grind, 26); // 잰 것이 없으면 흔한 시작값
  d.grinds = [one('1', 'c40', 24, 1000), one('2', 'c40', 28, 1160), one('3', 'domus', 22, 1000), one('4', 'domus', 24, 1080)];
  d.drips = [cup('p', 1, { grind: 28 }, { overall: 5 }), cup('q', 2, { grind: 24 }, { overall: 2 })];
  assert.deepEqual([goodSize(d, 1, false).n, goodSize(d, 1, true), goodSize(d, 4, false)], [1, null, null]);
  const { su, good } = firstOf(d, b, { grinderId: 'c40' });
  assert.equal(su.grind, 28);
  near(good.um, 1160, 0.03);
  const to = swap(d, { ...startOf(b, { grinderId: 'c40' }), grind: 24 }, 'domus');
  assert.deepEqual([to.grinderId, to.grind], ['domus', 22]);
  d.drips.push(cup('r', 3, { beanId: 'b', grinderId: 'domus', grind: 23.5 }));
  assert.equal(swap(d, { ...startOf(b, { grinderId: 'c40' }), grind: 24 }, 'domus').grind, 23.5); // 내린 적이 있으면 그 눈금
});
ok('맛있던 잔보다 굵게 갈려 시면 그 크기의 눈금으로, 맛이 반대면 바꾸지 않는다', () => {
  const d = base();
  d.grinds = [one('1', 'c40', 24, 1000), one('2', 'c40', 26, 1080), one('3', 'c40', 28, 1160)];
  const sour = { overall: 2, sour: 3, sweet: 1, bitter: 0, dry: 0, body: 0 },
    bitter = { overall: 2, sour: 1, sweet: 1, bitter: 3, dry: 1, body: 0 };
  d.drips = [cup('p', 1, { grind: 24 }, { overall: 5 }), cup('q', 2, { grind: 26 }, sour)];
  const x = nextCup(d, d.drips[1]);
  assert.deepEqual(x.apply, { k: 'grind', to: 24 });
  assert.match(x.why, /맛있던 잔보다 \d+μm 굵게 갈렸어요/);
  assert.match(x.detail, /^26 → 24 \(약 10[01]0μm\)$/);
  d.drips[1].taste = bitter;
  assert.equal(nextCup(d, d.drips[1]).apply.k, 'water');
  // 눈금이 같아도 잰 크기가 다르면 안다
  d.drips[1] = cup('q', 2, { grind: 24 }, sour, { um: 1120 });
  assert.deepEqual(nextCup(d, d.drips[1]).apply, { k: 'grind', to: 23 });
});
ok('이미 잰 것의 원두를 한꺼번에 바꾸고 되돌린다. 잔에 이은 것은 그 잔을 따른다', () => {
  const d = base();
  d.drips = [cup('s', 1, {})];
  d.grinds = [one('1', 'c40', 24, 1000, { beanId: '' }), one('2', 'c40', 24, 1010), one('3', 'c40', 24, 1000, { shotId: 's' })];
  const back = retag(d, d.grinds, 'z'),
    now = () => d.grinds.map(x => x.beanId);
  assert.deepEqual([now(), d.grinds[0].level], [['z', 'z', 'a'], '강배전']);
  back();
  assert.deepEqual(now(), ['', 'a', 'a']);
});
ok('저장하면 원두와 배전도가 함께 남고, 이은 잔의 원두를 따른다', () => {
  const d = base(),
    x = one('1', 'c40', 24, 1000),
    y = one('2', 'c40', 24, 1000, { shotId: 's' });
  d.drips = [cup('s', 1, { beanId: 'z' })];
  keep(d, x);
  keep(d, y);
  assert.deepEqual([x.level, y.beanId, y.level, d.drips[0].um], ['중약배전', 'z', '강배전', 1000]);
});
