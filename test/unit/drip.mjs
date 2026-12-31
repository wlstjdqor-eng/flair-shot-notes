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
  assert.deepEqual([tos(five), ats(five), endOf(five)], [[60, 120, 180, 240, 300], [0, 45, 90, 135, 180], 210]); // 4:6 방식 그대로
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
  for (const [k, a, b] of steps) {
    const from = L;
    marks.push(t);
    if (k === 'put') go(1.8, s => from + a * Math.min(1, s / 0.3));
    if (k === 'off') go(a || 1.8, () => 0);
    if (k === 'pour') go(a / b, s => from + b * s);
    if (k === 'tip') go(1.2, s => from + a * Math.min(1, s / 1.2));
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
