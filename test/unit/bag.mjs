// 도구, 원두의 때와 남은 양, 맛 평가
import * as store from '../../js/store.js';
import assert from 'node:assert/strict';
import * as fr from '../../js/fresh.js';
import * as plan from '../../js/plan.js';
import * as ts from '../../js/taste.js';
import { ok, mem } from './common.mjs';

// 예시 기록에서 시작한다
mem.box = null;
store.load();

const DAY = 864e5;
const NOW = new Date('2027-03-20T09:00').getTime(),
  ago = n => store.localDate(NOW - n * DAY),
  bag = (n, o = {}) => ({ id: 'n1', name: '새 원두', level: '중약배전', roast: ago(n), size: 200, care: true, ...o });
ok('원두가 언제 맛있는지', () => {
  const st = (n, level) => {
    const f = fr.fresh(bag(n, level && { level }), NOW);
    return [f.state, f.days];
  };
  assert.deepEqual(
    [st(0), st(8), st(9), st(35), st(36), st(50), st(51)],
    [
      ['rest', 9],
      ['rest', 1],
      ['peak', 26],
      ['peak', 0],
      ['late', 14],
      ['late', 0],
      ['old', 0],
    ],
  );
  assert.deepEqual(
    [st(9, '약배전'), st(9, '강배전'), st(25, '강배전')].map(x => x[0]),
    ['rest', 'peak', 'late'],
  );
  assert.equal(fr.fresh({ ...bag(10), care: false }, NOW), null);
  assert.equal(fr.fresh(bag(10, { roast: '' }), NOW), null);
  assert.equal(fr.fresh(bag(-3), NOW), null);
  assert.equal(fr.fresh(undefined, NOW), null); // 관리하지 않는 원두, 날짜가 없거나 앞날인 원두
});
ok('내린 만큼 남은 양이 준다', () => {
  const sh = (d, o = {}) => ({ id: 's' + d, at: NOW - d * DAY, setup: { beanId: 'n1', dose: 18 }, ...o }),
    l = [sh(1), sh(2, { measured: { beans: 18.4 } }), sh(3, { demo: true }), sh(4, { setup: { beanId: 'x', dose: 18 } })],
    b = bag(12);
  assert.deepEqual(fr.supply(b, l, 18), { g: 163.6, size: 200, cups: 9 });
  assert.equal(fr.supply({ ...b, size: null }, l), null);
  assert.equal(fr.supply({ ...b, size: 30 }, l).g, 0);
  // 직접 고친 뒤로는 그때부터 센다. 저울로 잰 샷은 지워도 원두를 쓴 것이고, 재지 않은 샷은 지우면 돌아온다
  assert.equal(fr.supply({ ...b, left: { g: 100, at: NOW - 1.5 * DAY } }, l).g, 82);
  const c = { ...b };
  fr.lose(c, l[1]);
  assert.equal(
    fr.supply(
      c,
      l.filter(s => s !== l[1]),
    ).g,
    163.6,
  );
  fr.lose(c, l[1], true);
  assert.equal(fr.supply(c, l).g, 163.6);
  const e = { ...b };
  fr.lose(e, l[0]);
  assert.equal(e.left, undefined);
  // 새 봉투는 새로 산 때부터 센다. 지난 샷의 로스팅 날짜는 그대로다
  const n = bag(8, { since: NOW - 1.5 * DAY, past: [{ roast: ago(60), size: 200, until: NOW - 1.5 * DAY }] });
  assert.equal(fr.supply(n, l).g, 182);
  assert.deepEqual([fr.ageAt(n, l[1].at), fr.ageAt(n, l[0].at)], [58, 7]);
});
ok('맛있을 때 다 마실 수 있는지', () => {
  assert.equal(fr.rush(bag(12), [], 18, NOW), 0);
  assert.equal(fr.rush(bag(31), [], 18, NOW), 3);
  assert.equal(fr.hurry(bag(31), [], 18, NOW), true);
  assert.equal(fr.hurry(bag(40), [], 18, NOW), true);
  assert.equal(fr.hurry(bag(12), [], 18, NOW), false);
  assert.equal(fr.hurry(bag(3), [], 18, NOW), false);
  assert.equal(fr.hurry(bag(80), [], 18, NOW), false);
  assert.equal(fr.hurry(bag(31, { size: null }), [], 18, NOW), false);
  assert.equal(fr.hurry(bag(40, { done: true }), [], 18, NOW), false);
});
ok('오래 쉬었거나 새 봉투면 분쇄도를 옮긴다', () => {
  const base = JSON.parse(store.dump()),
    mk = (id, d, grind, overall, more = {}) => ({
      ...JSON.parse(JSON.stringify(base.shots[0])),
      id,
      example: false,
      at: NOW - d * DAY,
      setup: { ...base.shots[0].setup, beanId: 'n1', grind, water: 94 },
      taste: { overall, balance: 0, spurt: 0, notes: [], ...more },
    });
  const D = (b, ...shots) => {
      const d = JSON.parse(JSON.stringify(base));
      d.beans = [b];
      d.shots = shots;
      d.plans = {};
      const l = plan.lastOf(d, { beanId: 'n1', basketId: 'flat', grinderId: 'domus' });
      d.setup = plan.fromShot(l);
      return d;
    },
    run = d => {
      plan.learn(d, d.setup, NOW);
      return [d.setup.grind, d.setup.changed && d.setup.changed.title];
    };
  let d = D(bag(30), mk('a', 9, 4.8, 5));
  assert.deepEqual(run(d), [4.6, '9일 만이라 한 단계 곱게']);
  assert.equal(plan.learn(d, d.setup, NOW), false); // 다시 불러도 한 번만
  plan.revert(d.setup);
  plan.asIs(d, d.setup);
  assert.deepEqual(run(d), [4.8, null]); // 지난번대로 하겠다고 했으면 다시 권하지 않는다
  assert.deepEqual(run(D(bag(30), mk('a', 3, 4.8, 5))), [4.8, null]);
  assert.deepEqual(run(D(bag(12), mk('a', 8, 4.8, 5))), [4.8, null]);
  assert.deepEqual(run(D(bag(30, { care: false }), mk('a', 9, 4.8, 5))), [4.8, null]);
  assert.equal(run(D(bag(30), mk('a', 9, 4.8, 3, { balance: -1 })))[1], '물 온도만 올리기'); // 맛에서 배운 것이 먼저다
  // 앞 봉투에서 끝에 4.4까지 조였어도, 새 봉투는 비슷한 무렵에 맛있던 4.8에서 시작한다
  const again = bag(10, { since: NOW - DAY, past: [{ roast: ago(70), size: 200, until: NOW - DAY }] });
  assert.deepEqual(run(D(again, mk('a', 12, 4.4, 4), mk('b', 58, 4.8, 5))), [4.8, '새 봉투라 굵게 시작']);
  assert.deepEqual(run(D(again, mk('a', 12, 4.4, 3))), [4.8, '새 봉투라 굵게 시작']);
  // 처음부터 오래된 원두면 한 단계 곱게 잡는다
  const f = JSON.parse(JSON.stringify(base));
  f.shots = [];
  f.beans = [bag(45), { ...bag(10), id: 'n2' }];
  const at = id => plan.startGrind(f, { beanId: id, basketId: 'flat', grinderId: 'domus' }, NOW);
  assert.deepEqual([at('n1'), at('n2')], [4.6, 4.8]);
  // 오래된 원두에서 향이 약한 것은 내리는 법을 바꿔 쫓지 않는다
  d = D(bag(80), mk('a', 1, 4.8, 3, { notes: ['딸기'], lv: { 딸기: 1 } }));
  const x = plan.lesson(d, d.shots[0]);
  assert.deepEqual([x.good, x.apply], [true, {}]);
  assert.match(x.title, /오래돼/);
  d.beans[0].roast = ago(15);
  assert.equal(plan.lesson(d, d.shots[0]).title, '후반에 압력을 서서히 풀기');
});
ok('원두마다 다른 향 목록', () => {
  assert.deepEqual(ts.cupOf({ cup: '딸기잼, 자두·꿀 / 밀크초콜릿' }), ['딸기잼', '자두', '꿀', '밀크초콜릿']);
  assert.deepEqual(ts.cupOf({ cup: '딸기 자두 꿀' }), ['딸기', '자두', '꿀']);
  assert.deepEqual(ts.cupOf({ cup: '잘 익은 딸기' }), ['잘 익은 딸기']);
  assert.deepEqual(ts.cupOf(null), []);
  assert.ok(ts.NAMES.length < 128 && new Set(ts.NAMES).size === ts.NAMES.length);
  assert.deepEqual(
    ['딸기잼', '밀크초콜릿바', '벚꽃향', '모름'].map(x => ts.NAMES[ts.nameIndex(x)]),
    ['딸기', '밀크초콜릿', '꽃', undefined],
  );
  for (const n of ['딸기', '베리', '시트러스', '복숭아', '꽃', '꿀', '캐러멜', '초콜릿', '견과']) assert.ok(ts.NAMES.includes(n), n); // 예전 기록의 향도 모두 있다
  const S = (notes, lv, overall = 4) => ({ taste: { notes, lv, overall } }),
    nut = { name: '브라질 세하도' },
    berry = { name: '에티오피아 내추럴', cup: '딸기, 자두' };
  assert.ok(ts.usual(nut).includes('견과') && !ts.usual(nut).includes('딸기') && ts.usual(berry).includes('딸기'));
  assert.deepEqual(ts.palette(berry, [S(['망고'], {}), S(['망고', '딸기'], {})], { notes: ['와인'] }), ['딸기', '자두', '망고', '와인']);
  const p = ts.profile([S(['딸기'], { 딸기: 3 }, 5), S(['딸기', '자두'], { 딸기: 1, 자두: 1 }), S([], {})]);
  assert.deepEqual([p.of, p.list[0], p.best.taste.overall], [2, { name: '딸기', n: 2, lv: 2 }, 5]);
  assert.equal(ts.profile([]).best, null);
  assert.deepEqual(
    [ts.bloom({ notes: ['a', 'b'], lv: { a: 1, b: 3 } }), ts.bloom({ aroma: 4 }), ts.bloom({ notes: ['a'] }), ts.bloom({})],
    [3, 2, null, null],
  );
  assert.deepEqual([-2, -1.5, -1, -0.5, 0, 0.5, 2].map(ts.bucket), [-2, -2, -1, -1, 0, 1, 2]);
});
ok('떫음, 풋내를 향에서 떼어 옮긴다', () => {
  const o = JSON.parse(store.dump());
  o.scale = 5;
  o.shots[0].taste = { notes: ['딸기', '떫음', '풋내'] };
  o.shots[1].taste = {};
  const d = store.migrate(o);
  assert.equal(d.scale, 10);
  assert.deepEqual(d.shots[0].taste, { notes: ['딸기'], feel: ['떫음', '풋내'] });
  assert.deepEqual(d.shots[1].taste, {});
});

ok('핸드드립은 에스프레소보다 일찍 적기가 되고 일찍 끝난다', () => {
  const b = bag(6, { level: '중약배전' });
  assert.equal(fr.fresh(b, NOW).state, 'rest');
  assert.equal(fr.fresh(b, NOW, true).state, 'peak');
  assert.equal(fr.fresh(bag(33, { level: '중약배전' }), NOW, true).state, 'late');
});
