// 그림과 저울로 원두 받기
import assert from 'node:assert/strict';
import * as art from '../../js/art.js';
import { SHAPES } from '../../js/shapes.js';
import * as ts from '../../js/taste.js';
import { NAMES } from '../../js/taste.js';
import * as disk from 'node:fs';
import * as bns from '../../js/beans.js';
import { Pour } from '../../js/pour.js';
import * as kt from '../../js/kit.js';
import { ok } from './common.mjs';

ok('컵노트마다 그릴 재료가 있고, 재료마다 사진이 있다', () => {
  for (const x of NAMES) assert.ok(art.foods([x]).length, x);
  const have = disk
    .readdirSync(new URL('../../art/', import.meta.url))
    .map(f => f.replace('.webp', ''))
    .sort();
  assert.deepEqual(have, Object.keys(SHAPES).sort());
  assert.deepEqual(
    art.bands({ cup: '딸기, 토마토, 레몬 자스민' }).map(x => x.what),
    ['strawberry', 'lemon', 'jasmine'],
  );
  assert.deepEqual(
    art.bands({ cup: '체리, 블랙체리, 체리 콜라' }).map(x => x.what).length,
    new Set(art.bands({ cup: '체리, 블랙체리, 체리 콜라' }).map(x => x.what)).size,
  );
  assert.deepEqual(
    art.bands({ cup: '' }).map(x => x.what),
    ['bean'],
  );
  assert.ok(!art.bands({ name: '케냐 AA', cup: '' }).some(x => x.what === 'bean')); // 첫 화면의 띠: 향마다 다른 사진 하나
  const look = (cup, o = {}) =>
    art
      .traits({ id: 'a', name: '', cup, ...o })
      .map(x => x.what[0])
      .join(' ');
  assert.equal(look('럼 레이즌, 포도 사탕, 자두, 카카오닙스'), 'raisin barrel grape plum nibs');
  assert.equal(look('grapefruit / Pineapple'), 'grapefruit pineapple');
  assert.equal(look('유자차, 청포도'), 'yuja blacktea grape');
  assert.equal(look('트로피칼 프루트'), 'pineapple');
  assert.equal(look('건과일, 넛맥, 로즈마리, 캐슈넛'), 'fig clove mint almond');
  assert.equal(look('포도 젤리, 시럽'), 'grape caramel');
  assert.equal(look(''), 'bean');
  assert.equal(look('뭔지 모를 맛'), 'bean');
  assert.match(look('', { name: '케냐 AA' }), /^currant .*bean$/);
});
ok('그림은 원두마다 정해져 있고 판을 고르게 채운다', () => {
  const cups = ['딸기, 자두, 꿀', '초콜릿', '레몬, 자스민', '리치, 장미, 와인, 유자, 복숭아', '', '바닐라, 정향'];
  let slow = 0;
  for (let i = 0; i < 60; i++) {
    const b = { id: 'b' + i, name: '', cup: cups[i % 6] },
      t = performance.now(),
      l = art.stack(b, 250, 510);
    slow = Math.max(slow, i > 5 ? performance.now() - t : 0);
    assert.deepEqual(art.stack({ ...b }, 250, 510), l);
    assert.notDeepEqual(art.stack({ ...b, art: 1 }, 250, 510), l);
    assert.ok(l.length >= 4 && l.length < 24, `${b.cup} ${l.length}`);
    for (const o of l) assert.ok(o.x > -90 && o.x < 340 && o.y > -90 && o.y < 600 && o.d > 25 && o.d < 480, JSON.stringify(o));
    for (const { what } of art.traits(b).slice(0, 3))
      assert.ok(
        l.some(o => what.includes(o.name)),
        `${b.cup}: ${what}`,
      ); // 적힌 향은 하나씩이라도 나온다
  }
  console.log('   한 장 자리 잡기', Math.round(slow), 'ms');
});
ok('판매처에서 읽은 원두를 주소에 담았다가 그대로 꺼낸다', () => {
  const x = {
      name: '돈 카주 무산소 내추럴',
      title: '코스타리카 하시엔다 “돈 카주” & 100%',
      roaster: '어느 로스터리',
      level: '약배전',
      cup: '럼 레이즌, 자두',
      origin: '코스타리카',
      sizes: [100, 200],
      prices: [10500, null],
      roast: '2026-12-28',
      url: 'https://example.com/a?b=1',
    },
    link = bns.packBean(x);
  assert.match(link, /^#bean-[\w-]+$/);
  assert.deepEqual(bns.readBean('https://a.b/' + link + ' 이거예요'), x);
  assert.deepEqual(bns.readBean(bns.packBean({ name: '게샤' })), {
    name: '게샤',
    title: '',
    roaster: '',
    level: '',
    cup: '',
    origin: '',
    sizes: [],
    prices: [],
    roast: '',
    url: '',
  });
  const bad = bns.readBean(
    bns.packBean({ name: 'x', level: '센 불', origin: '화성', sizes: [-1, 'a', 9e9], roast: '어제', url: 'javascript:alert(1)' }),
  );
  assert.deepEqual([bad.level, bad.origin, bad.sizes, bad.roast, bad.url], ['', '', [], '', '']);
  assert.equal(bns.readBean(link.slice(0, 60)), false);
  assert.equal(bns.readBean('#bean-@@'), null);
  assert.equal(bns.readBean('원두 이름'), null);
  assert.equal(bns.readBean(bns.packBean({ roaster: 'x' })), false);
  const mine = [
    { id: 'a', name: '돈카주 무산소 내추럴', roaster: '' },
    { id: 'b', name: '다른 것', url: x.url },
  ];
  assert.equal(bns.sameBean({ ...x, url: '' }, mine).id, 'a');
  assert.equal(bns.sameBean({ ...x, name: '새 이름' }, mine).id, 'b');
  assert.equal(bns.sameBean({ name: '없는 것' }, mine), null);
  const { groups } = bns.groupBeans([
    { id: 'p', name: '케냐', pin: true },
    { id: 'w', name: '파나마', wait: true },
    { id: 'd', name: '페루', done: true, wait: true },
  ]);
  assert.deepEqual(
    groups.map(g => g.name),
    ['오는 중', '고정'],
  );
});
ok('받은 원두 재기: 용기 무게를 빼고, 나눠 담으면 더한다', () => {
  const p = new Pour(),
    hold = (g, s = 1) => {
      let e = null;
      for (let t = 0; t <= s + 0.01; t += 0.1) e = p.feed(g, t) || e;
      return e;
    },
    seen = () => [p.step, p.g];
  assert.equal(hold(0), null);
  assert.equal(hold(1.2), null);
  assert.equal(hold(60), 'zero');
  assert.deepEqual(seen(), ['pour', null]);
  hold(0);
  assert.deepEqual(seen(), ['cup', null]); // 담기 전에 다른 용기로 바꿨다
  assert.equal(hold(85.3), 'zero');
  for (let g = 90; g < 280; g += 9) p.feed(g, 0);
  assert.equal(p.g, null);
  assert.equal(hold(283.9), 'set');
  assert.equal(p.g, 198.6);
  hold(280);
  assert.equal(p.g, 194.7);
  hold(283.9);
  hold(0);
  assert.equal(p.g, 198.6);
  hold(283.9);
  assert.equal(p.g, 198.6); // 들었다 놓아도 그대로
  hold(0);
  assert.equal(hold(85.3), 'zero');
  assert.equal(p.g, 198.6);
  hold(105.4);
  assert.equal(p.g, 218.7);
  hold(0);
  hold(85.3);
  hold(0);
  assert.equal(p.g, 218.7);
  p.again();
  assert.deepEqual(seen(), ['cup', null]);
  hold(120);
  assert.equal(hold(40), 'zero');
  hold(140);
  assert.equal(p.g, 100);
});
ok('평가 견주기: 켰다가 끈 것은 적지 않은 것과 같다', () => {
  assert.ok(ts.blank({ notes: [], memo: ' ', lv: {}, feel: [], overall: null }));
  assert.ok(ts.blank(undefined));
  assert.ok(!ts.blank({ spurt: 0 }));
  assert.ok(!ts.blank({ body: 0 }));
  assert.ok(
    ts.sameTaste(
      { overall: 4, notes: ['딸기', '꿀'], lv: { 딸기: 2, 꿀: 1 }, memo: 'a' },
      { memo: 'a', overall: 4, balance: null, notes: ['꿀', '딸기'], lv: { 꿀: 1, 딸기: 2 }, feel: [] },
    ),
  );
  assert.ok(!ts.sameTaste({ notes: ['딸기'], lv: { 딸기: 2 } }, { notes: ['딸기'], lv: { 딸기: 3 } }));
});
ok('신맛, 단맛, 쓴맛은 따로 적고, 한 줄로 적던 예전 기록도 읽는다', () => {
  const t = T => Object.values(ts.tones(T)).slice(0, 3);
  assert.deepEqual(
    [-2, -0.5, 0, 1, 2].map(balance => t({ balance })),
    [
      [3, null, null],
      [2, null, null],
      [1, null, 1],
      [null, null, 2],
      [null, null, 3],
    ],
  );
  assert.deepEqual(t({ balance: -1, feel: ['시면서 씀', '단맛'] }), [2, 2, 2]);
  assert.deepEqual(t(undefined), [null, null, null]);
  assert.deepEqual([{}, { sour: 1 }, { sour: 3 }, { bitter: 2 }, { sour: 2, bitter: 1 }].map(ts.lean), [null, 0, -2, 1, -1]);
  assert.deepEqual([{}, { balance: 0 }, { sour: 2, bitter: 2, sweet: 0 }, { sour: 1, sweet: 3 }].map(ts.balWord), [
    '',
    '고른 맛',
    '시면서 씀 · 단맛 거의 없음',
    '가득한 단맛',
  ]);
  // 고칠 때만 새 모양이 되고, 나머지는 그대로 남는다
  const T = { overall: 3, balance: -1, body: 0.5, feel: ['단맛', '떫음'] };
  ts.setTone(T, 'body', 1);
  assert.equal(T.balance, -1);
  ts.setTone(T, 'bitter', 1);
  assert.deepEqual(T, { overall: 3, sour: 2, sweet: 2, bitter: 1, body: 1, feel: ['떫음'] });
  assert.ok(ts.sameTaste({ balance: -1 }, { sour: 2 }) && ts.blank({ sour: null }) && !ts.blank({ sweet: 0 }));
});
ok('도구 주소: 그대로 돌아오고, 이미 있는 것은 이름과 스펙만 바꾼다', () => {
  const L = [
      { kind: 'basket', name: '플레어58 기본 18g', spec: '58mm', like: 'flat' },
      { kind: 'pf', name: '기본 포터필터', like: 'flat' },
      { kind: 'pf', name: '새 포터필터', like: 'x' },
      { kind: 'basket', name: '좁은 18g', wide: true },
      { kind: 'tool', name: '퍽스크린', spec: '0.8mm' },
    ],
    got = kt.readKit('https://a.b/' + kt.packKit(L));
  assert.deepEqual(
    got.map(x => [x.kind, x.name, x.spec, x.wide, x.like]),
    L.map(x => [x.kind, x.name, x.spec || '', !!x.wide, x.like || '']),
  );
  for (const x of ['#gear-', '#gear-x', kt.packKit([]), '#gear-' + btoa('{"k":"z","n":"a"}')]) assert.ok(!kt.readKit(x));
  assert.equal(kt.readKit('#bean-x'), null);
  let i = 0;
  const uid = () => 'n' + i++,
    db = {
      baskets: [
        { id: 'convex', name: '가', convex: true },
        { id: 'flat', name: '일반 18g', g: 21 },
      ],
      kit: {
        pf: [
          { id: 'p1', name: '포터필터 1', basketId: 'convex', g: 500 },
          { id: 'p2', name: '포터필터 2', basketId: 'flat', g: 510 },
        ],
        tools: [],
        cups: [],
      },
    };
  const ids = kt.matchKit(db, got);
  assert.deepEqual(ids, ['flat', 'p2', 'p1', '', '']);
  kt.addKit(db, got, ids, uid);
  assert.deepEqual(db.baskets[1], { id: 'flat', name: '플레어58 기본 18g', g: 21, spec: '58mm' });
  assert.deepEqual(
    [db.kit.pf[1].name, db.kit.pf[1].g, db.kit.pf.length, db.baskets[2].convex, db.kit.tools.length],
    ['기본 포터필터', 510, 2, true, 1],
  );
  const again = kt.matchKit(db, got);
  assert.ok(again.every(Boolean));
  kt.addKit(db, got, again, uid);
  assert.deepEqual([db.baskets.length, db.kit.pf.length, db.kit.tools.length], [3, 2, 1]);
});
