// 사진으로 입자 크기 재기: 답을 아는 지어낸 사진을 재고, 잰 기록을 견주고 잇기
import assert from 'node:assert/strict';
import { measure } from '../../js/speck.js';
import { sample } from '../../js/sample.js';
import { PHOTO, before, examples, keep, measured, shotFor, toss, twin } from '../../js/grind.js';
import { allDrips, drips, grains } from '../../js/drip.js';
import { ok } from './common.mjs';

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
const x = (id, at, grinderId, grind, um) => ({ id, at, grinderId, grind, um });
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
