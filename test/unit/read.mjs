// 추출이 어땠는지 읽기
import assert from 'node:assert/strict';
import { RECIPES, simShot } from '../../js/coach.js';
import { readShot } from '../../js/read.js';
import * as cd from '../../js/code.js';
import { ok, mk } from './common.mjs';

ok('추출 양상: 목표와 견주어 가장 눈에 띄는 것을 말하고, 저장한 맛과 잇는다', () => {
  const s = (k, taste, o = {}) => ({ recipe: RECIPES[0], setup: { dose: 18 }, taste, ...simShot(RECIPES[0], { seed: 3, k, ...o }) }),
    off = x => x.rows.filter(r => r.off).map(r => r.k);
  for (const r of RECIPES)
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = readShot({ recipe: r, setup: { dose: 18 }, taste: {}, ...simShot(r, { seed, k: 1 }) });
      assert.equal(x.say, '처음부터 끝까지 고르게 흘렀어요', r.name + seed + x.say);
      assert.equal(x.tie, '');
    }
  const fast = readShot(s(0.6, { balance: -1 })),
    slow = readShot(s(1.6, { balance: 1 }));
  assert.match(fast.say, /초 빨리 흘렀어요/);
  assert.match(fast.tie, /신맛/);
  assert.deepEqual(off(fast), ['흐름', '마무리']);
  assert.match(slow.say, /오래 걸렸어요/);
  assert.match(slow.tie, /쓴맛/);
  assert.match(readShot(s(1, { overall: 5, balance: 0 })).tie, /기준/);
  assert.equal(readShot(s(0.6, { overall: 5, balance: 0 })).tie, ''); // 빨리 끝난 샷은 맛있어도 기준으로 삼으라고 하지 않는다
  const shaky = s(1, {});
  shaky.data.p = shaky.data.p.map((p, i) => (p > 4 ? p + (i % 10 < 5 ? 1 : -1) : p));
  assert.equal(readShot(shaky).say, '누르는 압력이 흔들렸어요');
  const full = s(1, {}),
    none = full.data.t.map(() => null);
  assert.deepEqual(
    readShot({ ...full, data: { ...full.data, p: none } }).rows.map(r => r.k),
    ['흐름', '마무리'],
  );
  assert.deepEqual(
    readShot({ ...full, finalW: null, data: { ...full.data, f: none, w: none } }).rows.map(r => r.k),
    ['적시기', '압력', '마무리'],
  );
  assert.equal(readShot({ ...full, data: { t: full.data.t, p: none, f: none, w: none } }), null);
});
ok('이어서 묻는 질문에는 앞서 드린 제안을 함께 싣고, 새 분석에는 싣지 않는다', () => {
  const s = { ...mk({}, { overall: 3, balance: -1, notes: [], memo: '끝이 시고 물총이 왼쪽에서 조금 튀었다' }), id: 'x', at: Date.now() };
  for (const last of [
    ['grind', 4.6],
    ['water', 96],
    ['yield', 46],
    ['endP', 4.5],
  ]) {
    const h = cd.encode({ focus: s, shots: [s], last }, '물 온도는 그대로 둘까요?'),
      d = cd.decode(h);
    assert.ok(h.length - 1 <= 124);
    assert.deepEqual(d.last, last);
    assert.equal(d.q, '물 온도는 그대로 둘까요?');
    assert.match(cd.tell(d), /앞서 드린 제안/);
  }
  assert.equal(cd.decode(cd.encode({ focus: s, shots: [s], last: ['grind', 4.6] }, cd.ASKS[0])).last, undefined);
  assert.equal(cd.decode(cd.encode({ focus: s, shots: [s] }, '왜요?')).last, undefined);
});
