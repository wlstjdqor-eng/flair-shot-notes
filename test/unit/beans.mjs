// 원두 이름과 링크 등록
import assert from 'node:assert/strict';
import * as bn from '../../js/beans.js';
import * as store from '../../js/store.js';
import { analyze, advise } from '../../js/coach.js';
import * as ai from '../../js/ai.js';
import * as cd from '../../js/code.js';
import { ok, near, mk, g, norm, pull, press, pour } from './common.mjs';

ok('상품명에서 나라 읽기', () => {
  const T = {
    에티오피아: [
      '[커넥츠커피] 에티오피아 알로 타미루 파피초 미니 74158 내추럴',
      '예가체프 코케 허니',
      '구지 우라가 내추럴',
      '하라 롱베리',
      'Ethiopia Guji Natural',
      '게샤 빌리지 오마',
    ],
    콜롬비아: ['콜롬비아 우일라 핑크버번', '컬럼비아 수프리모', '엘파라이소 리치'],
    케냐: ['케냐 AA 키린야가', 'Kenya Nyeri AB'],
    브라질: ['브라질 세하도 NY2', '산토스 NY2'],
    코스타리카: ['Costa Rica Tarrazu Honey', '코스타 리카 센트럴 밸리'],
    인도네시아: ['수마트라 만델링', '가요 마운틴'],
    인도: ['인도 몬순 말라바', 'Indian Monsooned Malabar'],
    하와이: ['하와이 코나 엑스트라 팬시', '코나커피 원두'],
    블렌드: ['시그니처 블렌드', '에티오피아 콜롬비아 5:5', '인도네시아 인도 5:5', 'Blend No.7'],
    '': ['하우스 에스프레소', '딸기잼', '하라주쿠 로스터스 다크', '알로하 다크', '가요계 다크', '콜드브루용', ''],
  };
  for (const [want, names] of Object.entries(T)) for (const name of names) assert.equal(bn.guessOrigin(name), want, name);
  assert.equal(bn.originOf({ name: '하우스' }), '기타');
  assert.equal(bn.originOf({ name: '케냐 AA', origin: '블렌드' }), '블렌드');
});
ok('원두 순서: 고정한 것, 최근에 쓴 나라, 최근에 쓴 원두, 다 마신 것은 따로', () => {
  const B = [
    { id: 'a', name: '케냐 AA', at: 10 },
    { id: 'b', name: '에티오피아 1', at: 20 },
    { id: 'c', name: '에티오피아 2', at: 5 },
    { id: 'd', name: '콜롬비아', at: 1, pin: true },
    { id: 'e', name: '브라질', done: true, at: 100 },
    { id: 'f', name: '무명', at: 2 },
  ];
  const { groups, done } = bn.groupBeans(B, id => ({ c: 50, a: 30 })[id]);
  assert.deepEqual(
    groups.map(g => g.name + ' ' + g.beans.map(b => b.id).join('')),
    ['고정 d', '에티오피아 cb', '케냐 a', '기타 f'],
  );
  assert.deepEqual(
    done.map(b => b.id),
    ['e'],
  );
  near(bn.bornAt({ id: store.uid() }), Date.now(), 5000);
  assert.equal(bn.bornAt({ id: 'ex-bean' }), 0);
  assert.deepEqual(bn.groupBeans([]).groups, []);
});
// 저장: 자리가 모자랄 때, 읽을 수 없을 때, 불러오다 실패할 때
ok('저장 공간이 차면 오래된 곡선만 간단히 줄인다', () => {
  const real = globalThis.localStorage,
    m = new Map();
  let room = Infinity;
  globalThis.localStorage = {
    getItem: k => m.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > room) throw new Error('quota');
      m.set(k, v);
    },
  };
  const d = store.load(),
    one = d.shots[0];
  d.shots = Array.from({ length: 50 }, (_, i) => ({ ...one, id: 's' + i, at: 1e12 - i * 1e6, data: JSON.parse(JSON.stringify(one.data)) }));
  const n = one.data.t.length;
  assert.equal(store.save(), true);
  room = m.get('flair-shot-notes-1').length - 100;
  assert.equal(store.save(), 'thin');
  assert.equal(d.shots[29].data.t.length, n);
  const o = d.shots[30].data;
  assert.ok(o.t.length < n / 3 && o.t.length === o.p.length && o.w.length === o.t.length);
  assert.equal(o.t.at(-1), one.data.t.at(-1));
  assert.ok(Math.abs(analyze(d.shots[30]).avgP - analyze(d.shots[0]).avgP) < 0.15);
  room = 100;
  assert.equal(store.save(), false);
  const was = store.dump();
  assert.equal(store.restore(was), false);
  assert.equal(store.dump(), was);
  room = Infinity;
  assert.throws(() => store.restore('{"v":2}'));
  assert.throws(() => store.restore('엉뚱한 글'));
  assert.equal(store.dump(), was);
  // 깨진 내용은 새 기록으로 덮어쓰기 전에 따로 남긴다
  m.set('flair-shot-notes-1', '{"v":1,"shots":[');
  store.load();
  assert.equal(store.broken, true);
  assert.equal(m.get('flair-shot-notes-1-broken'), '{"v":1,"shots":[');
  assert.equal(store.db.shots.length, 3);
  m.clear();
  store.load();
  assert.equal(store.broken, false);
  globalThis.localStorage = real;
  store.load();
});
ok('첫 방울은 시작할 때의 눈금에서부터 센다', () => {
  const s = mk(),
    base = analyze(s).firstDrop,
    up = d => ({ ...s, data: { ...s.data, w: s.data.w.map(d) } });
  assert.equal(analyze(up(w => w + 0.8)).firstDrop, base);
  assert.equal(analyze(up(w => w - 1.2)).firstDrop, base);
  assert.equal(analyze(up((w, i) => (i === 10 ? 3 : w))).firstDrop, base);
});
ok('도징 제안은 저울로 잰 무게가 아니라 목표에서 시작한다', () => {
  const s = { ...norm, setup: { ...norm.setup, dose: 17.6, aim: 18 }, taste: { balance: -2, spurt: 2, overall: 2 } };
  assert.equal(advise(s, [s, s], g).apply.setup.dose, 17.5);
  assert.equal(ai.toAdvice({ field: 'dose', value: 18.5 }, s).detail, '18g → 18.5g');
  assert.equal(ai.toAdvice({ field: 'dose', value: 18 }, s), null);
  assert.equal(cd.decode(cd.encode({ focus: { ...s, at: Date.now() }, shots: [] }, cd.ASKS[0])).dose, 18);
});
ok('제안하는 물 온도는 80~100℃를 벗어나지 않는다', () => {
  for (const water of [80, 88, 94, 97, 98, 100])
    for (const balance of [-2, -1, 1, 2])
      for (const endT of [28, 40]) {
        const x = advise({ ...norm, endT, setup: { ...norm.setup, water }, taste: { balance, spurt: 0, overall: 3 } }, [], g).apply;
        if (x.setup && x.setup.water != null) assert.ok(x.setup.water >= 80 && x.setup.water <= 100, `${water} → ${x.setup.water}`);
      }
});
ok('맛을 고르지 않은 낮은 점수에는 시간이 크게 다를 때만 제안한다', () => {
  const low = (endT, more = {}) => advise({ ...norm, endT, taste: { overall: 2, spurt: 0, ...more } }, [], g);
  assert.equal(low(norm.recipe.total).wait, true);
  assert.equal(low(norm.recipe.total, { aroma: 1 }).wait, true);
  assert.match(low(14).title, /곱게/);
  assert.match(low(45).title, /굵게/);
  assert.ok(low(norm.recipe.total, { balance: 0 }).apply.recipe);
});
ok('무엇을 넣어도 제안은 지금과 다른 값이고 말이 되는 범위 안이다', () => {
  let x = 42;
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647,
    any = (...a) => a[Math.floor(rnd() * a.length)];
  const some = () => ({
    ...norm,
    endT: any(14, 24, 28, 33, 45),
    setup: { ...norm.setup, grind: any(2, 4.8, 22), dose: any(16, 18, 20), water: any(80, 88, 94, 98, 100), preheat: any(1, 2, 3) },
    recipe: { ...norm.recipe, ramp: any(1, 4, 8, 9, 10, 20), endP: any(4, 6), yield: any(30, 42, 60) },
    taste: {
      overall: any(null, 1, 2, 3, 4, 5),
      balance: any(null, -2, -1, 0, 1, 2),
      sour: any(undefined, 0, 1, 2, 3),
      sweet: any(undefined, 0, 1, 2, 3),
      bitter: any(undefined, 0, 1, 2, 3),
      spurt: any(null, 0, 1, 2),
      body: any(null, -1, 0, 1),
      aroma: any(null, 1, 5),
    },
  });
  for (let i = 0; i < 4000; i++) {
    const s = some(),
      r = advise(s, Array.from({ length: any(0, 1, 2, 3) }, some), any(g, { ...g, finer: 'up' })),
      why = JSON.stringify([s.setup, s.recipe, s.taste, r]);
    assert.ok(!/undefined|NaN/.test(why), why);
    if (r.wait) continue;
    for (const [at, o] of Object.entries(r.apply))
      if (typeof o === 'object')
        for (const [k, v] of Object.entries(o)) {
          if (k !== 'total') assert.notEqual(v, s[at][k], why);
          if (k === 'ramp') assert.ok(v > s[at].ramp, why);
          if (k === 'water') assert.ok(v >= 80 && v <= 100, why);
          if (k === 'grind') assert.ok(v >= 0, why);
        }
  }
});
ok('추출 기록: 레버를 놓자마자 컵을 들어도 그때까지의 무게만 남긴다', () => {
  for (const lift of [30.7, 30.9, 31.1, 31.5, 32, 33]) {
    const r = pull(press, pour, { lift }),
      want = lift > 32.5 ? 42 : 41.2;
    assert.equal(r.ev, 'start stop done');
    assert.ok(
      r.data.w.every(w => w == null || w > -5),
      `${lift}: ${Math.min(...r.data.w)}`,
    );
    near(r.endT, 30.5, 0.4);
    near(r.finalW, want, 0.7);
  }
});

ok('블렌드에 섞은 산지', () => {
  assert.deepEqual(bn.guessOrigin('에티오피아 콜롬비아 블렌드', true), ['에티오피아', '콜롬비아']);
  assert.equal(bn.fromText({ name: '하우스 블렌드', mix: ['브라질', '에티오피아'] }), '브라질 + 에티오피아');
  assert.equal(bn.fromText({ name: '하우스 블렌드' }), '');
  assert.deepEqual(bn.readBean(bn.packBean({ name: '하우스 블렌드', mix: ['브라질', '화성', '블렌드', '브라질'] })).mix, ['브라질']);
});
