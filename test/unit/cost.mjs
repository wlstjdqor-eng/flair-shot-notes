// 한 잔 값
import assert from 'node:assert/strict';
import { cost, won, bills, alike } from '../../js/cost.js';
import { ok, near } from './common.mjs';

ok('한 잔 값과 100g 값, 같은 원두를 산 기록', () => {
  assert.deepEqual(cost({ price: 24000, size: 200 }, 18), { price: 24000, size: 200, per100: 12000, cup: 2160 });
  near(cost({ price: 24000, size: 203.4, bought: 200 }, 18).cup, 2160, 0.01); // 저울로 잰 무게가 아니라 봉투에 적힌 양으로
  for (const x of [null, {}, { price: 24000 }, { size: 200 }, { price: 0, size: 200 }, { price: 'x', size: 200 }]) assert.equal(cost(x), null);
  assert.deepEqual([won(2074), won(24000), won(1234567), won(90)], ['2,070', '24,000', '1,234,570', '90']);
  assert.ok(alike({ name: '타미루 파피초 내추럴' }, { name: '타미루파피초 네추럴' }));
  assert.ok(alike({ name: '돈 카주 애너로빅 내추럴' }, { name: '돈 카주 무산소 내추럴' }));
  assert.ok(!alike({ name: '타미루 파피초 내추럴' }, { name: '타미루 칠라카 내추럴' }));
  assert.ok(!alike({ name: '' }, { name: '' }));
  const a = {
      id: 'a',
      name: '타미루 파피초 내추럴',
      roaster: '가',
      price: 23000,
      size: 200,
      past: [{ price: 21000, size: 200, roast: '2026-10-02' }, { size: 200 }],
    },
    l = [
      a,
      { id: 'b', name: '타미루 파피초 네추럴', roaster: '나', price: 9500, size: 100, done: true },
      { id: 'c', name: '다른 원두', price: 100, size: 200 },
      { id: 'd', name: a.name, price: 1000, size: 200, example: true },
    ];
  assert.deepEqual(
    bills(a, l).map(x => [x.roaster, x.per100, x.now]),
    [
      ['나', 9500, false],
      ['가', 10500, false],
      ['가', 11500, true],
    ],
  );
});
