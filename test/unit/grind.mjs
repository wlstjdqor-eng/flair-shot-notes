// 사진으로 입자 크기 재기: 답을 아는 지어낸 사진을 재고, 잰 기록을 견주고 잇기
import assert from 'node:assert/strict';
import { BOARD, COIN, average, fromCurve, measure } from '../../js/speck.js';
import { sample } from '../../js/sample.js';
import {
  PHOTO,
  before,
  examples,
  keep,
  beanCalled,
  measured,
  newSizes,
  oldSizes,
  packGrinds,
  readGrinds,
  shotFor,
  toss,
  twin,
} from '../../js/grind.js';
import { allDrips, drips, grainOf, grains } from '../../js/drip.js';
import { ok } from './common.mjs';

const x = (id, at, grinderId, grind, um) => ({ id, at, grinderId, grind, um });
const off = (r, p) => Math.abs(r.um / p.um - 1);
const close = { w: 1800, h: 1350, scale: 17, blur: 1, noise: 5 };
ok('동전을 자로 삼아 크기를 5% 안으로 잰다: 곱게, 굵게, 그늘, 나무 바탕', () => {
  for (const o of [{ um: 520 }, { um: 760 }, { um: 1020 }, { um: 760, shade: 0.3 }, { um: 760, paper: [214, 180, 140], grain: 0.12 }]) {
    const p = sample({ ...close, ...o }),
      r = measure(p);
    assert.equal(r.coins.length, 2, JSON.stringify(o));
    assert.ok(off(r, p) < 0.05, `${JSON.stringify(o)} 참 ${p.um} 잰 ${r.um}`);
    assert.ok(r.lo < r.um && r.um < r.hi);
    assert.equal(Math.max(...r.curve), 100);
  }
});
ok('평균은 무게로 가운데인 크기이고, 잔가루가 많아도 그대로다', () => {
  const l = Array.from({ length: 200 }, (_, i) => 700 + 4 * i);
  const { um, n } = average(l);
  assert.ok(um > 1100 && um < 1300, um);
  assert.equal(average([...Array(500).fill(60), ...l]).n, n); // 먼지는 세지 않는다
  assert.ok(Math.abs(average([...Array(60).fill(520), ...l]).um / um - 1) < 0.03);
  assert.ok(Math.abs(fromCurve(average(l).curve).um / um - 1) < 0.03);
});
const plate = (o = {}) => {
  const w = 1600, h = 1200, scale = 10.5; // prettier-ignore
  return sample({ w, h, scale, um: 1000, n: 420, seed: 3, blur: 1, coins: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [0.5 + (x * BOARD.w * scale) / 2 / w, 0.5 + (y * BOARD.h * scale) / 2 / h]), ...o }); // prettier-ignore
};
ok('측정판은 네 동그라미로 재고, 가루에 덮인 동그라미도 찾아낸다', () => {
  const p = plate(),
    r = measure(p);
  assert.deepEqual([r.board, r.coins.length], [true, 4]);
  assert.ok(off(r, p) < 0.05, `참 ${p.um} 잰 ${r.um}`);
  // 한 동그라미 안에 검은 가루를 쏟는다
  const c = p.coins[2];
  for (let k = 0; k < 260; k++) {
    const a = k * 2.4, d = c.r * 0.85 * Math.sqrt(k / 260), x0 = Math.round(c.x + d * Math.cos(a)), y0 = Math.round(c.y + d * Math.sin(a)); // prettier-ignore
    if (k % 3) for (let y = y0 - 4; y < y0 + 4; y++) for (let x = x0 - 4; x < x0 + 4; x++) p.data.set([15, 14, 18], (y * p.w + x) * 4);
  }
  const s = measure(p);
  assert.deepEqual([s.board, s.coins.length], [true, 4]);
  assert.ok(Math.abs(s.um / r.um - 1) < 0.02);
  assert.ok(s.coins.every(o => Math.abs(o.r / c.r - 1) < 0.05));
  assert.equal(measure(p, [p.coins[0]]).board, false); // 사람이 짚어 빼면 그대로 따른다
  assert.equal(COIN, 24);
});
ok('잰 기록을 주소에 담고 그대로 꺼낸다', () => {
  const a = average(Array.from({ length: 300 }, (_, i) => 500 + 4 * i)),
    one = grind => ({ grind, um: a.um, lo: a.lo, hi: a.hi, n: a.n, curve: a.curve }),
    link = packGrinds({ grinderId: 'c40', bean: 'K7', at: 1.7e12, list: [one(24), one(27)] }),
    { list, bean, grinderId } = readGrinds('https://x/' + link);
  assert.deepEqual([bean, grinderId, list.length, list[1].grind, list[0].um, list[0].curve], ['K7', 'c40', 2, 27, a.um, a.curve]);
  assert.notEqual(list[0].id, list[1].id);
  assert.equal(readGrinds(link).list[0].id, list[0].id);
  assert.deepEqual([readGrinds('#grind'), readGrinds(link.slice(0, -30))], [null, false]);
  const beans = [{ id: 'a', name: '우일라 k-7', done: true }, { id: 'b', name: 'K7 워시드' }, { id: 'c', name: '다른 것' }]; // prettier-ignore
  assert.deepEqual([beanCalled({ beans }, 'k7').id, beanCalled({ beans }, '없음'), beanCalled({ beans }, '')], ['b', null, null]);
});
ok('한 알씩의 평균으로 적은 기록은 곡선에서 다시 셈하고, 손으로 적은 것은 견주지 않는다', () => {
  const a = average(Array.from({ length: 300 }, (_, i) => 500 + 4 * i)),
    cup = (id, um) => ({ id, at: 1, um, setup: { grinderId: 'c40', grind: 24 } }),
    d = {
      grinds: [{ ...x('a', 1, 'c40', 24, 900), curve: a.curve, shotId: 's' }, { ...x('b', 1, 'c40', 24, 950), curve: a.curve, old: true }, x('c', 1, 'c40', 24, 950)], // prettier-ignore
      drips: [cup('s', 900), cup('t', 980)],
    };
  newSizes(d);
  const [g, h, k] = d.grinds;
  assert.ok(Math.abs(g.um / a.um - 1) < 0.03);
  assert.deepEqual([g.was, h.um, k.um, k.old], [900, 950, 950, true]);
  assert.deepEqual([d.drips[0].um, d.drips[1].um, d.drips[1].oldUm], [g.um, 980, 980]);
});
ok('같은 가루는 멀리서 찍어도, 흐려도 비슷하게 나온다', () => {
  const l = [{ scale: 26, w: 2700, h: 2000 }, { scale: 13, w: 1400, h: 1050 }, { blur: 4 }].map(o => measure(sample({ ...close, um: 1300, n: 300, ...o })).um); // prettier-ignore
  assert.ok(Math.max(...l) / Math.min(...l) < 1.08, l.join());
});
ok('멀리서 찍은 고운 가루도 작은 알을 놓치지 않는다', () => {
  const p = sample({ w: 1500, h: 1100, scale: 9.7, um: 760, n: 450, seed: 2 }),
    r = measure(p);
  assert.ok(off(r, p) < 0.07, `참 ${p.um} 잰 ${r.um}`);
  assert.ok(r.coins.every((c, i) => c.x < p.w && c.r < 130) && r.spots.every(([x, y]) => x < p.w && y < p.h)); // 자리는 원래 사진의 칸으로
});
ok('더 굵게 갈면 더 크게 나온다', () => {
  const l = [600, 700, 800, 900].map(um => measure(sample({ ...close, um, seed: 5 })).um);
  assert.deepEqual(
    l,
    [...l].sort((a, b) => a - b),
  );
});
ok('비스듬히 찍은 사진은 재고 나서 알린다', () => {
  const p = sample({ ...close, tilt: 0.25, coins: [[0.15, 0.2], [0.85, 0.8], [0.15, 0.82]] }), // prettier-ignore
    r = measure(p);
  assert.ok(off(r, p) < 0.06, `참 ${p.um} 잰 ${r.um}`);
  assert.ok(r.warn.includes('tilt'));
});
ok('잴 수 없는 사진은 까닭을 말한다', () => {
  assert.equal(measure(sample({ coins: [] })).err, 'coin');
  assert.equal(measure(sample({ paper: [52, 50, 48] })).err, 'dark');
  assert.equal(measure(sample({ n: 12 })).err, 'few');
});
ok('찾은 동전을 누르면 빼고, 다시 누르면 넣는다', () => {
  const p = sample(),
    [a, b] = p.coins,
    one = measure(p, [a]);
  assert.equal(one.coins.length, 1);
  assert.ok(Math.hypot(one.coins[0].x - b.x, one.coins[0].y - b.y) < b.r * 0.1);
  assert.equal(measure(p, [a, a]).coins.length, 2);
  assert.equal(measure(p, [{ x: p.w / 2, y: p.h / 2 }]).coins.length, 2);
});
ok('예시의 숫자는 예시 사진을 잰 것과 같고, 실제 기록이 생기면 보이지 않는다', () => {
  const d = examples({}),
    [e] = d.grinds,
    { um, lo, hi, n, curve } = measure(sample(PHOTO));
  assert.deepEqual([e.um, e.lo, e.hi, e.n, e.curve], [um, lo, hi, n, curve]);
  assert.deepEqual([measured(d), allDrips(d)], [d.grinds, d.drips]);
  assert.deepEqual([drips(d, 'ex-bean', false), grains(d)], [[], []]); // 계산에는 쓰지 않는다
  d.grinds.push(x('a', 5, 'c40', 26, 700));
  d.drips.push({ id: 'r', at: 5, setup: {} });
  assert.deepEqual([measured(d).map(o => o.id), allDrips(d).map(o => o.id)], [['a'], ['r']]);
  const own = { grinds: [x('a', 5, 'c40', 26, 700)], drips: [{ id: 'r' }] };
  assert.deepEqual(examples(structuredClone(own)), own);
});
ok('지난번과 견주고, 다른 그라인더의 비슷한 눈금을 찾는다', () => {
  const a = x('a', 1, 'c40', 26, 750),
    b = x('b', 2, 'domus', 22, 760),
    c = x('c', 3, 'c40', 27, 800),
    d = { grinds: [a, b, c], drips: [] };
  assert.equal(before(d, c), a);
  assert.equal(before(d, a), null);
  assert.equal(twin(d, a).grind, 22);
  assert.equal(twin(d, c), null);
});
ok('한 잔의 가루를 여러 장 찍으면 그 평균을 적고, 함께 찍은 것끼리는 지난번으로 치지 않는다', () => {
  const d = { drips: [{ id: 's', at: 1, setup: { grinderId: 'c40', grind: 24, beanId: 'k' } }], grinds: [x('z', 1, 'c40', 25, 1100)] },
    l = [1000, 1040, 1080].map((um, i) => ({ ...x('n' + i, 100 - i, 'c40', 24, um), shotId: 's', lot: 'n0' }));
  l.forEach(o => keep(d, o));
  assert.equal(d.drips[0].um, 1040);
  assert.equal(before(d, l[0]).id, 'z');
  toss(d, l[2]);
  assert.equal(d.drips[0].um, 1020);
  d.drips[0].um = 990; // 손으로 고침
  toss(d, l[1]);
  assert.equal(d.drips[0].um, 990);
});
ok('예전 방식으로 잰 것은 남겨 두되 새로 잰 것과 견주지 않는다', () => {
  const su = { grinderId: 'c40', grind: 24, beanId: 'k' },
    d = {
      grinds: [{ ...x('a', 1, 'c40', 24, 1500), shotId: 's' }],
      drips: [{ id: 's', at: 1, setup: su, um: 1500, data: { t: [], w: [] } }, { id: 't', at: 2, setup: su, um: 980, data: { t: [], w: [] } }], // prettier-ignore
    };
  oldSizes(d);
  const b = x('b', 3, 'c40', 24, 1000);
  d.grinds.push(b);
  assert.deepEqual(d.grinds.map(o => [o.id, o.um, !!o.old]), [['a', 1500, true], ['b', 1000, false]]); // prettier-ignore
  assert.equal(before(d, b), null);
  assert.deepEqual(grainOf(d, d.drips[1]), []);
  assert.deepEqual(grains(d).map(o => [o.um, o.n]), [[990, 2]]); // prettier-ignore
  const e = examples({});
  e.grinds[0].um = 764;
  oldSizes(e);
  assert.equal(e.grinds[0].um, 1414);
});
ok('방금 내린 잔의 가루면 그 기록에도 적고, 지우면 함께 지운다', () => {
  const s = { id: 's', at: 1000, setup: { grinderId: 'c40', grind: 26, beanId: 'k' } },
    d = { drips: [s], grinds: [] },
    a = { ...x('a', 2000, 'c40', 26, 750), shotId: 's' };
  assert.equal(shotFor(d, a), s);
  assert.equal(shotFor(d, { ...a, grind: 25 }), null);
  assert.equal(shotFor(d, { ...a, at: 1000 + 5e7 }), null);
  keep(d, a);
  assert.equal(s.um, 750);
  assert.equal(shotFor(d, a), null);
  assert.deepEqual(
    grains(d).map(o => [o.um, o.n]),
    [[750, 1]],
  );
  toss(d, a);
  assert.deepEqual([s.um, d.grinds], [undefined, []]);
});
