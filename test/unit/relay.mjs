// 앱과 코치 창 사이의 주소
import assert from 'node:assert/strict';
import * as store from '../../js/store.js';
import * as cd from '../../js/code.js';
import * as rl from '../../js/relay.js';
import * as da from '../../js/dripask.js';
import * as ai from '../../js/ai.js';
import { cupRows } from '../../js/next.js';
import { startOf } from '../../js/drip.js';
import { ok, mem } from './common.mjs';

// 예시 기록에서 시작한다
mem.box = null;
store.load();

ok('샷 기록을 짧은 주소에 담기', () => {
  const day = 864e5,
    many = Array.from({ length: 6 }, (_, i) => ({
      ...store.db.shots[i % 3],
      id: 'm' + i,
      example: false,
      at: 1.79e12 - i * day,
      setup: { ...store.db.shots[i % 3].setup, grind: Math.round((4.2 + i / 10) * 100) / 100 },
      taste: {
        ...store.db.shots[2].taste,
        sour: 3,
        sweet: 0,
        bitter: 2,
        body: 0.5,
        notes: ['꿀', '우리집 향', '딸기잼'],
        lv: { 꿀: 1, 딸기잼: 3 },
        feel: ['풋내', '깔끔함'],
        memo: '끝이 시고 & 향이 100% 좋았어요. 다음에는 조금 더 곱게 갈아 봐야겠다 '.repeat(4),
      },
      measured: { beans: 18.3, grounds: 18.1 },
    }));
  const bean = { name: '에티오피아 예가체프 첼베사 내추럴 🍓', level: '중약배전', roast: '2026-09-01', cup: '딸기잼, 홍차, 우리집 향' },
    info = { focus: many[0], shots: many, bean, grinder: store.db.grinders[0] };
  for (const q of [...cd.ASKS, '끝맛이 떫고 신데 & 향은 100% 좋았어요', '가'.repeat(80), '🍓 ok?'])
    for (const focus of [many[0], many[2], many[5]]) {
      const h = cd.encode({ ...info, focus }, q),
        d = cd.decode(h);
      assert.match(h, /^#[A-Za-z][A-Za-z0-9-]*$/);
      assert.ok(h.length - 1 <= 124, String(h.length));
      assert.ok(d, q);
      assert.equal(
        d.q,
        cd.ASKS.includes(q)
          ? q
          : [...q]
              .filter(c => c !== '🍓')
              .join('')
              .trim()
              .slice(0, 30)
              .trim(),
      );
      assert.equal(d.grind, focus.setup.grind);
      assert.equal(d.water, focus.setup.water);
      assert.equal(d.out, focus.finalW);
      assert.deepEqual(
        [d.beans, d.grounds, d.tHoldP, d.taste.sour, d.taste.sweet, d.taste.bitter, d.taste.body, d.taste.notes, d.taste.lv, d.taste.feel],
        [18.3, 18.1, 6, 3, 0, 2, 0.5, ['딸기', '꿀'], { 딸기: 3, 꿀: 1 }, ['깔끔함', '풋내']],
      );
      assert.ok(!/undefined|NaN|null/.test(cd.tell(d)), cd.tell(d));
    }
  const d = cd.decode(cd.encode(info, cd.ASKS[0]));
  assert.equal(d.p.length, 20);
  assert.ok(d.past.length >= 2 && d.past[0].grind === 4.3 && d.taste.memo.startsWith('끝이 시고'));
  assert.deepEqual(d.cup, ['딸기', '홍차']);
  assert.match(cd.tell(d), /컵노트 딸기, 홍차[^]*느낀 향 딸기 터짐, 꿀 은은, 깔끔함, 풋내/);
  // 첫 형식으로 보낸 것도 읽는다. 앱과 코치 창이 함께 바뀌지 않아도 된다
  const v1 = cd.decode('#a-2JqSaAOOYMScKtfRelgHhKARYPnmqaYJLX5TPAJoRaSKcSbeFzk1GJ5NjWy7MlDeTK2ijK1HRxWNdEww8vJ4bGiGoa9ZZVzfqrUf4AzmyNb');
  assert.deepEqual(
    [
      v1.taste.overall,
      v1.taste.balance,
      v1.taste.body,
      v1.taste.aroma,
      v1.taste.notes,
      v1.taste.memo,
      v1.past.length,
      v1.past[0].taste.overall,
      v1.bean,
    ],
    [3, -1, 1, 4, ['딸기', '떫음'], '끝이 시다', 1, 4, '콜롬비아'],
  );
  // 신맛과 쓴맛을 한 줄로 적던 둘째 형식
  const v2 = cd.decode('#a-KA9l2bzd9OmO3WE5jRGqltz3ct5tYt356dKMtVPBE8NF12tdHIJgqHdIljKuC1UoCZG2PkoGR1CCduyiuwqUfaaMZMybJpi9uKZKkqJ2');
  assert.deepEqual(
    [v2.taste.overall, v2.taste.balance, v2.taste.body, v2.taste.feel, v2.taste.lv, v2.taste.memo, v2.past[0].taste.overall, v2.bean],
    [3, -1.5, 0.5, ['단맛', '풋내'], { 꿀: 1 }, '끝이 시다', 4, '케냐'],
  );
  assert.match(cd.tell(v2), /신맛 3\/3\(너무 강함\), 단맛 2\/3/);
  // 아무것도 재지 않은 샷, 망가진 주소
  const bare = { ...many[0], data: { t: [0, 1], p: [null, null], f: [null, null], w: [null, null] }, finalW: null, taste: {}, measured: undefined },
    e = cd.decode(cd.encode({ focus: bare, shots: [bare] }, cd.ASKS[1]));
  assert.ok(e && e.out === null && e.past.length === 0 && !e.p);
  assert.ok(!/undefined|NaN/.test(cd.tell(e)));
  const h = cd.encode(info, cd.ASKS[0]);
  for (const x of ['', '#coach', '#a-', '#a-zzz', h.slice(0, -1), h.replace(/.$/, c => (c === 'A' ? 'B' : 'A'))]) assert.equal(cd.decode(x), null, x);
  assert.equal(cd.encode({ focus: null, shots: [] }, 'x'), null);
  console.log('   주소 길이', h.length - 1, '· 이전 샷', d.past.length);
});
ok('답을 주소에 담아 돌려주기', () => {
  const raw = '물을 1% 낮춰요 & 천천히.\n\n[적용] 물 온도=96',
    h = rl.answerHash(raw);
  assert.match(h, /^#[A-Za-z0-9-]+$/);
  assert.equal(rl.readAnswer(h), raw);
  assert.equal(rl.readAnswer('#coach'), null);
  assert.equal(rl.readAnswer('#set-p-A-A'), '');
});
ok('대화 속 제안을 코치 내역으로 옮긴다', () => {
  const o = JSON.parse(store.dump());
  o.scale = 3;
  delete o.advice;
  o.chat = [
    { role: 'user', text: '시어요', shotId: 'ex-2' },
    { role: 'assistant', text: '올려요', shotId: 'ex-2', change: { field: 'water', value: 96 } },
    { role: 'assistant', text: '없음', shotId: 'ex-2', change: null },
    { role: 'assistant', text: 'x', shotId: '지운샷', change: { field: 'water', value: 96 } },
  ];
  const d = store.migrate(o);
  assert.equal(d.advice.length, 1);
  assert.deepEqual(
    [d.advice[0].q, d.advice[0].apply, d.advice[0].base.recipe.holdP, d.chat[1].adviceId],
    ['시어요', { setup: { water: 96 } }, 6, d.advice[0].id],
  );
});
ok('코치의 답을 샷에도 적어 둔다', () => {
  const o = JSON.parse(store.dump()),
    PLAN = cd.ASKS[5],
    base = id => {
      const s = o.shots.find(s => s.id === id);
      return { setup: { ...s.setup }, recipe: { ...s.recipe } };
    },
    now = Date.now();
  o.scale = 4;
  o.shots.forEach(s => delete s.coach);
  o.advice = [
    { id: 'A', at: now, q: '시어요', text: '물을 올려요', title: '물 온도 바꾸기', detail: '90℃ → 94℃', apply: {}, base: base('ex-2') },
    { id: 'B', at: now, q: '', text: '대화를 지운 답', title: '분쇄도 바꾸기', detail: '5.2 → 5', apply: {}, base: base('ex-3') },
  ];
  o.chat = [
    { role: 'user', text: '시어요', shotId: 'ex-2' },
    { role: 'assistant', text: '물을 올려요', shotId: 'ex-2', adviceId: 'A' },
    { role: 'user', text: '왜요?', shotId: 'ex-2' },
    { role: 'assistant', text: '그대로 좋아요', shotId: 'ex-2', at: now + 5 },
    { role: 'user', text: PLAN, shotId: 'ex-1' },
    { role: 'assistant', text: '긴 계획', shotId: 'ex-1' },
    { role: 'assistant', text: 'x', shotId: '지운샷' },
  ];
  const d = store.migrate(o),
    of = id => (d.shots.find(s => s.id === id).coach || []).map(n => [n.text, n.title, n.detail]);
  assert.equal(d.scale, 10);
  assert.deepEqual(of('ex-2'), [
    ['그대로 좋아요', undefined, undefined],
    ['물을 올려요', '물 온도 바꾸기', '90℃ → 94℃'],
  ]);
  assert.deepEqual(of('ex-3'), [['대화를 지운 답', '분쇄도 바꾸기', '5.2 → 5']]);
  assert.deepEqual(of('ex-1'), []);
  const was = JSON.stringify(d.shots);
  store.noteShots(d);
  d.chat = [];
  store.noteShots(d);
  assert.equal(JSON.stringify(d.shots), was); // 다시 불러도, 대화를 지워도 그대로
});

ok('핸드드립 한 잔을 짧은 주소에 담고, 답을 그 모양대로 읽는다', () => {
  const b = { id: 'b', name: '에티오피아 첼베사 내추럴 🍓', level: '중약배전', roast: '2026-09-01', cup: '딸기, 홍차, 꿀' },
    cup = (i, more = {}) => {
      const su = { ...startOf(b), grind: 26 + i, ...more.setup };
      return {
        id: 'c' + i,
        at: 1.79e12 - i * 864e5,
        setup: su,
        endT: 161 + i * 4,
        w: 303,
        beans: 16.1,
        starts: [0, 42, 88],
        um: 760 + i * 30,
        data: { t: [0, 10, 42, 70, 88, 110, 161 + i * 4], w: [0, 40, 41, 170, 171, 302, 303] },
        taste: {
          overall: i === 2 ? 5 : 2,
          sour: 3,
          sweet: 0,
          bitter: 2,
          dry: 1,
          body: -1,
          notes: ['딸기', '꿀'],
          lv: { 딸기: 3 },
          feel: ['탁함'],
          memo: '끝이 떫고 & 식으니 시었다 '.repeat(5),
        },
        ...more,
        ...(more.setup && { setup: su }),
      };
    },
    db = { beans: [b], grinders: store.db.grinders, grinds: [], drips: Array.from({ length: 6 }, (_, i) => cup(i)) };
  for (const q of [...da.ASKS, '가'.repeat(80), '🍓 ok?'])
    for (const s of [db.drips[0], db.drips[3], db.drips[5]]) {
      const h = da.encode(db, s, q),
        d = da.decode(h);
      assert.match(h, /^#d-[0-9A-Za-z]+$/);
      assert.ok(h.length - 1 <= 124, String(h.length));
      assert.ok(d && !cd.decode(h), q);
      assert.ok(rl.shotIn(h).drip);
      assert.deepEqual(
        [d.grind, d.dose, d.pour, d.water, d.soak, d.wait, d.n, d.gap, d.out, d.time],
        [s.setup.grind, 16, 300, s.setup.water, 40, 40, 2, 45, 303, s.endT],
      );
      assert.deepEqual([d.taste.sour, d.taste.sweet, d.taste.dry, d.taste.body, d.taste.feel], [3, 0, 1, -1, ['탁함']]);
      assert.deepEqual(da.rowsOf(d), cupRows(db, s)); // 코치 창의 표가 앱과 같다
      const t = da.tell(d);
      assert.ok(!/undefined|NaN|null/.test(t), t);
    }
  const d = da.decode(da.encode(db, db.drips[0], da.ASKS[0]));
  assert.deepEqual(d.flow, [
    { at: 0, to: 41 },
    { at: 42, to: 171 },
    { at: 88, to: 303 },
  ]);
  assert.deepEqual(
    d.past.map(x => x.grind),
    [27, 28, 29],
  );
  assert.equal(d.last, undefined); // 앱이 말로만 권한 것은 싣지 않는다
  Object.assign(db.drips[0].taste, { sour: 1, sweet: 1 });
  assert.ok(da.tell(da.decode(da.encode(db, db.drips[0], da.ASKS[0]))).includes('앱이 맛과 시간만 보고'));
  assert.deepEqual(d.taste.notes, ['딸기', '꿀']);
  // 앞서 받은 제안은 이어서 물을 때만 싣는다. 가장 맛있던 잔은 오래되었어도 함께 간다
  db.drips[0].coach = [{ at: 1, text: '곱게', change: { field: 'pour', value: 320 } }];
  assert.deepEqual(da.decode(da.encode(db, db.drips[0], '왜요?')).last, { coach: true, k: 'pour', to: 320 });
  assert.equal(da.decode(da.encode(db, db.drips[0], da.ASKS[0])).last.coach, false);
  // 저울 없이, 맛도 적지 않고 내린 잔
  const bare = { id: 'x', at: 1.8e12, setup: startOf(b, { grinderId: 'domus', ice: true }), endT: null, w: null, data: { t: [0], w: [null] } };
  const e = da.decode(da.encode({ ...db, drips: [bare] }, bare, da.ASKS[0]));
  assert.ok(e.ice && !e.past.length && !/undefined|NaN|null/.test(da.tell(e)), da.tell(e));
  // 답
  const read = x => ai.parsePasted('[결론] 떫음\n[적용] ' + x, da.CUP);
  assert.deepEqual(read('분쇄도=27클릭').change, { field: 'grind', value: 27 });
  assert.deepEqual(read('나눠 붓는 수=3번').change, { field: 'n', value: 3 });
  assert.equal(read('나눠 붓는 수=2.5').change, null);
  assert.deepEqual(read('붓는 손=물줄기를 가늘게').change, { field: 'prep', value: '물줄기를 가늘게' });
  assert.equal(read('유지 압력=6').change, null);
  assert.ok(read('그대로').keep);
  for (const c of [
    { field: 'soak', value: 50 },
    { field: 'prep', value: '가운데부터' },
  ])
    assert.deepEqual(read(ai.tagLine(c, false, da.CUP).slice(5)).change, c);
  const h = rl.answerHash('답 & 🍓', 'cup');
  assert.deepEqual([rl.readAnswer(h, 'cup'), rl.readAnswer(h)], ['답 & 🍓', null]);
});
