import assert from 'node:assert/strict';
import { parseScale, parseEM, CMD, hex, withSum, Gear, SCALE, EM } from '../js/ble.js';
import { RECIPES, simShot, analyze, advise, guideP } from '../js/coach.js';
import * as ft from '../js/fit.js';
import { trial } from './shots.mjs';
let n = 0; const ok = (name, f) => { const r = f(); n++; console.log('ok', name); return r; };

ok('명령 체크섬이 공식 문서와 같다', () => { assert.equal(hex(CMD.emStart), '02 0c 01 00 00 00 0f'); assert.equal(hex(CMD.emStop), '02 0c 00 00 00 00 0e'); assert.equal(hex(CMD.tare), '03 0a 01 00 00 08'); });
const pkt = (g, fl, neg) => { const W = Math.round(g * 100), F = Math.round(fl * 100); return withSum([3, 0x0b, 0, 0x30, 0x39, 1, neg ? 0x2d : 0x2b, W >> 16, (W >> 8) & 255, W & 255, 0x2b, F >> 8, F & 255, 88, 0, 50, 1, 1, 0]); };
ok('저울 패킷', () => { const v = parseScale(pkt(36.52, 2.15)); assert.deepEqual(v, { ms: 12345, weight: 36.52, flow: 2.15, battery: 88 }); assert.equal(parseScale(pkt(700.25, 0)).weight, 700.25); assert.equal(parseScale(pkt(1.5, 0, true)).weight, -1.5); });
ok('깨진 저울 패킷은 버린다', () => { const b = pkt(10, 1); b[8] ^= 1; assert.equal(parseScale(b), null); });
ok('압력 패킷', () => assert.deepEqual(parseEM(new Uint8Array([2, 0x1b, 0, 0, 0x02, 0x58, 77, 0, 0, 0])), { pressure: 6, battery: 77 }));

const g = { step: 0.5, finer: 'down' };
const mk = (o = {}, taste = {}) => { const recipe = { ...RECIPES[0], ...(o.recipe || {}) }; return { recipe, setup: { beanId: 'b', basketId: 'k', grinderId: 'g', grind: 12, dose: 18, water: 94, preheat: 3, ...(o.setup || {}) }, ...simShot(recipe, o.sim), taste }; };
ok('정상 샷에는 채널링 표시가 없다', () => { for (let s = 1; s < 40; s++) for (const recipe of RECIPES) { const a = analyze(mk({ recipe, sim: { seed: s } })); assert.deepEqual(a.flags, [], `seed ${s} ${recipe.id}`); } });
ok('유량이 튀면 표시한다', () => { for (let s = 1; s < 40; s++) assert.ok(analyze(mk({ sim: { seed: s, channelAt: 18 } })).flags.length >= 1, 'seed ' + s); });
ok('컵에 손이 닿거나 적시고 쉬었다가 눌러 유량이 뛴 것은 물길로 보지 않는다', () => {
  const wrong = o => { let n = 0, bad = 0; trial(300, { ...o, each: (g, c) => { const pi = c.pi || { p: 0.5, d: 0 }; n++; if (analyze({ ...g, setup: { dose: 18 }, recipe: { piP: pi.p, piT: pi.d + c.bloom, ramp: c.ramp, holdP: c.hold, endP: c.end ?? c.hold, total: 30, yield: c.goal } }).flags.length) bad++; } }); return bad / n; };
  const plain = wrong({ seed: 21 }), light = wrong({ seed: 22, hand: [1, 8] }), hard = wrong({ seed: 23, hand: [10, 90] }); console.log('   잘못 알린 비율', [plain, light, hard].map(x => (x * 100).toFixed(1) + '%').join(' · ')); assert.ok(plain < 0.01 && light < 0.04 && hard < 0.02);
});
ok('분석 값', () => { const a = analyze(mk()); console.log('  ', JSON.stringify(a)); assert.ok(a.pi > 8 && a.pi < 13); assert.ok(a.yield > 40 && a.yield < 45); assert.ok(a.total > 23 && a.total < 34); });
const norm = { ...mk(), taste: { balance: -1, spurt: 0, overall: 3 } };
ok('시고 시간이 맞으면 물 온도', () => assert.deepEqual(advise(norm, [], g).apply, { setup: { water: 96 } }));
ok('시고 빠르면 곱게', () => assert.deepEqual(advise({ ...norm, endT: 21 }, [], g).apply, { setup: { grind: 11.5 } }));
ok('숫자가 클수록 고운 그라인더', () => assert.deepEqual(advise({ ...norm, endT: 21 }, [], { step: 1, finer: 'up' }).apply, { setup: { grind: 13 } }));
ok('물총이 있으면 퍽 준비 먼저, 반복되면 단계적으로', () => {
  const c = { ...norm, taste: { balance: -2, spurt: 2, overall: 2 } };
  assert.ok(advise(c, [], g).apply.note); assert.equal(advise(c, [c], g).apply.recipe.ramp, 6); assert.equal(advise(c, [c, c], g).apply.setup.dose, 17.5); assert.equal(advise(c, [c, c, c], g).apply.setup.grind, 12.5);
});
ok('좋은 샷은 유지', () => assert.ok(advise({ ...norm, taste: { balance: 0, spurt: 0, overall: 5 } }, [], g).good));
ok('바꾼 뒤 나빠지면 되돌리기', () => assert.equal(advise({ ...norm, setup: { ...norm.setup, grind: 11 }, taste: { balance: 1, spurt: 0, overall: 2 } }, [{ ...norm, taste: { overall: 4 } }], g).apply.setup.grind, 12));
ok('맛 기록 전에는 기다린다', () => assert.ok(advise({ ...norm, taste: {} }, [], g).wait));
ok('센서가 하나 없어도 분석된다', () => { const s = mk(); s.data.p = s.data.p.map(() => null); s.taste = { balance: -1 }; analyze(s); advise(s, [], g); const q = mk(); q.data.w = q.data.w.map(() => null); q.data.f = q.data.f.map(() => null); q.finalW = null; q.taste = { balance: 1 }; analyze(q); advise(q, [], g); });
ok('떫고 풋내 나고 시면서 쓴 맛도 다음 샷에 쓴다', () => {
  const t = (feel, o = {}, end = norm.endT) => advise({ ...norm, endT: end, taste: { overall: 3, spurt: 0, feel, ...o } }, [], g);
  assert.ok(t(['시면서 씀']).apply.note); assert.ok(t(['시면서 씀'], { overall: 4 }).apply.note); // 물총이 안 보였어도 고르지 않게 추출된 것
  assert.deepEqual(t(['풋내']).apply, { setup: { water: 96 } }); assert.deepEqual(t(['떫음'], { balance: 0 }, 40).apply, { setup: { grind: 12.5 } }); assert.ok(t(['떫음']).apply.recipe || t(['떫음']).apply.setup); assert.ok(t(['단맛'], { overall: 5 }).good);
  assert.equal(t([], { balance: 0, notes: ['딸기'], lv: { 딸기: 1 } }).dull, true); assert.equal(t([], { balance: 0, notes: ['딸기'], lv: { 딸기: 3 } }).dull, undefined);
  assert.deepEqual(advise({ ...norm, taste: { balance: -0.5, spurt: 0, overall: 3 } }, [], g).apply, { setup: { water: 96 } });
});
ok('목표 압력 곡선', () => { assert.equal(guideP(RECIPES[0], 5), 2); assert.equal(guideP(RECIPES[0], 10), 4); assert.equal(guideP(RECIPES[0], 20), 6); });

// 첫 버전에서 저장한 데이터가 그대로 열리고, 임시 분쇄도만 실제 눈금으로 바뀌는지
let box = null, full = Infinity; const side = {}, MAIN = 'flair-shot-notes-1'; // full: 저장 공간의 크기
globalThis.localStorage = { getItem: k => (k === MAIN ? box : side[k] ?? null), setItem: (k, v) => { if (v.length + Object.entries(side).reduce((n, [x, y]) => n + (x === k ? 0 : y.length), k === MAIN ? 0 : (box || '').length) > full) throw new Error('full'); if (k === MAIN) box = v; else side[k] = v; }, removeItem: k => { if (k === MAIN) box = null; else delete side[k]; } };
const store = await import('../js/store.js');
ok('새로 열면 도무스 4.8, 한 단계 0.2', () => { const d = store.load(); assert.equal(d.setup.grind, 4.8); assert.equal(d.grinders[0].step, 0.2); });
ok('이전 저장 데이터 옮기기', () => {
  const old = JSON.parse(store.dump()); delete old.scale; old.grinders[0].step = 1; old.setup.grind = 12; old.shots.forEach(s => (s.setup.grind = 12)); old.shots.push({ ...old.shots[0], id: 'mine', example: undefined, setup: { ...old.shots[0].setup, grind: 12 } });
  box = JSON.stringify(old); const d = store.load(); assert.equal(d.setup.grind, 4.8); assert.equal(d.shots[0].setup.grind, 4.8); assert.equal(d.shots.at(-1).setup.grind, 12); assert.equal(d.shots.length, 4);
  old.setup.grind = 5; old.grinders[0].step = 0.5; box = JSON.stringify(old); const e = store.load(); assert.equal(e.setup.grind, 5); assert.equal(e.grinders[0].step, 0.5);
});
// 원두마다 내리는 법
const pl = await import('../js/plan.js');
const shelf = () => { const at = Date.now(), sim = simShot(RECIPES[0], { seed: 4 }), su = (id, o = {}) => ({ beanId: id, basketId: 'flat', grinderId: 'domus', grind: 4.8, dose: 18, water: 94, preheat: 3, paper: false, ...o });
  const shot = (id, bean, ago, o, taste) => ({ id, at: at - ago * 36e5, setup: su(bean, o), recipe: { ...RECIPES[0] }, ...sim, taste });
  return { grinders: [{ id: 'domus', step: 0.2, finer: 'down' }, { id: 'c40', step: 1, finer: 'down' }], baskets: [{ id: 'convex', convex: true }, { id: 'flat' }], recipes: RECIPES.map(r => ({ ...r })), beans: [{ id: 'a', level: '중약배전' }, { id: 'b', level: '중배전' }, { id: 'c', level: '약배전' }, { id: 'd', level: '강배전' }],
    shots: [shot('a2', 'a', 1, { grind: 4.6 }, { overall: 4, balance: 0, spurt: 0 }), shot('b1', 'b', 2, { grind: 5.2, water: 92 }, { overall: 3, balance: -1, spurt: 0 }), shot('a1', 'a', 30, { grind: 5 }, { overall: 2 })], setup: { ...su('a', { grind: 4.6 }), recipe: { ...RECIPES[0] }, changed: null } }; };
ok('원두를 바꾸면 그 원두로 내리던 값이 나오고, 돌아오면 고치던 값이 그대로다', () => {
  const d = shelf(); d.setup.grind = 4.4; Object.assign(d.setup, { dose: 18.3, aim: 18 }); assert.ok(pl.pick(d, 'b')); assert.deepEqual([d.setup.beanId, d.setup.grind, d.setup.aim], ['b', 5.2, undefined]);
  d.setup.recipe.yield = 40; assert.ok(pl.pick(d, 'a')); assert.deepEqual([d.setup.grind, d.setup.dose, d.setup.aim, d.setup.recipe.yield], [4.4, 18, undefined, 42]); assert.deepEqual(Object.keys(d.plans), ['b']); assert.ok(!pl.pick(d, 'a')); pl.pick(d, 'b'); assert.equal(d.setup.recipe.yield, 40);
});
ok('처음 내리는 원두는 최근에 맛있던 샷과 로스팅에서 어림한다', () => {
  const d = shelf(); assert.deepEqual(['c', 'd'].map(id => { const x = pl.planFor(d, id); return [x.grind, x.water, x.dose]; }), [[4.4, 96, 18], [5, 88, 18]]); assert.equal(pl.startGrind(d, { beanId: 'a', basketId: 'convex', grinderId: 'domus' }), 5); assert.equal(pl.startGrind(d, { beanId: 'c', basketId: 'flat', grinderId: 'c40' }), 9);
  const c = pl.planFor(d, 'c'), k = pl.planFor(d, 'd'); assert.deepEqual([c.preheat, c.recipe.piT, c.recipe.yield, c.recipe.endP], [3, 10, 45, 6]); assert.deepEqual([k.preheat, k.recipe.piT, k.recipe.yield, k.recipe.endP], [1, 5, 36, 5]);
});
ok('가공 방식에 따라 시작값이 달라지고, 내리기 전에는 원두 정보를 따라간다', () => {
  const f = (name, level = '중약배전') => ft.fit({ name, level }); assert.deepEqual(['첼베사 워시드', '알로 내추럴', '알로 무산소 내추럴', '블렌드'].map(n => { const x = f(n); return [x.label, x.water, x.recipe.endP]; }), [['중약배전 · 워시드', 94, 6], ['중약배전 · 내추럴', 93, 5], ['중약배전 · 무산소', 92, 4.5], ['중약배전', 94, 6]]);
  assert.equal(ft.fit(null).recipe.yield, 42);
  const d = shelf(); d.beans.push({ id: 'e', name: '알로 무산소', level: '중약배전' }); assert.equal(pl.planFor(d, 'e').grind, 4.8); // 맛있던 4.6보다 한 단계 굵게
  pl.pick(d, 'e'); assert.ok(pl.untouched(d, d.setup)); d.setup.water = 95; assert.ok(!pl.untouched(d, d.setup)); assert.ok(pl.fits(d, pl.toFit(d, d.setup)));
  // 내려 본 원두는 물과 곡선만 맞추고 분쇄도는 둔다
  pl.pick(d, 'b'); const g = d.setup.grind; pl.toFit(d, d.setup); assert.deepEqual([d.setup.grind, d.setup.water, d.setup.recipe.id], [g, 92, 'fit']); assert.ok(!pl.untouched(d, d.setup));
});
ok('예전에 어림해 둔 시작값은 한 번만 옮기고, 직접 고친 것은 둔다', () => {
  const d = shelf(), old = (id, water) => ({ ...d.setup, beanId: id, water, changed: null, recipe: { ...RECIPES[0] } }); d.settings = {}; d.plans = { c: old('c', 96), d: old('d', 91) }; const mine = JSON.stringify(d.setup);
  assert.ok(pl.refit(d)); assert.deepEqual([d.plans.c.recipe.id, d.plans.c.recipe.piT, d.plans.d.recipe.id, d.plans.d.water], ['fit', 10, 'base', 91]); assert.equal(JSON.stringify(d.setup), mine); assert.ok(!pl.refit(d));
});
ok('지난 샷의 맛에서 배운 한 가지가 다음 샷에 들어가고, 맛을 고쳐 적으면 따라 바뀐다', () => {
  const d = shelf(); pl.pick(d, 'b'); const su = d.setup, T = d.shots[1].taste; assert.deepEqual([su.water, su.changed.auto, su.changed.detail, pl.holds(su)], [94, true, '92℃ → 94℃', true]); assert.equal(pl.learn(d, su), false);
  T.balance = 1; assert.ok(pl.learn(d, su)); assert.deepEqual([su.water, su.recipe.yield, su.changed.keys[0]], [92, 38, 'yield']); T.overall = 5; T.balance = 0; assert.ok(pl.learn(d, su)); assert.deepEqual([su.water, su.recipe.yield, su.recipe.total, su.changed], [92, 42, 28, null]);
  Object.assign(T, { overall: 2, balance: null, spurt: 2 }); assert.ok(pl.learn(d, su)); assert.deepEqual([su.changed.keys, su.changed.undo], [['note'], []]); assert.ok(pl.holds(su)); d.shots.splice(1, 1); assert.ok(pl.learn(d, su)); assert.equal(su.changed, null);
});
ok('지난번대로를 고르거나 직접 고친 값은 저절로 바꾸지 않는다', () => {
  const d = shelf(); pl.pick(d, 'b'); const su = d.setup; su.water = 95; assert.ok(!pl.holds(su)); pl.revert(su); assert.deepEqual([su.water, su.changed], [95, null]); assert.ok(!pl.learn(d, su)); su.water = 92; assert.ok(pl.learn(d, su)); assert.equal(su.water, 94);
  pl.revert(su); pl.asIs(d, su); assert.ok(!pl.learn(d, su)); assert.deepEqual([su.water, su.asis], [92, 'b1']); pl.pick(d, 'a'); pl.pick(d, 'b'); assert.equal(d.setup.water, 92); // 다른 원두에 다녀와도
  d.shots.unshift({ ...d.shots[1], id: 'b2', at: Date.now() }); assert.ok(pl.learn(d, d.setup)); assert.equal(d.setup.water, 94); // 새로 내리면 다시 배운다
});
ok('코치 제안은 그대로 두고, 원두를 잰 뒤에는 값을 바꾸지 않는다', () => {
  const d = shelf(); pl.pick(d, 'b'); pl.revert(d.setup); d.setup.changed = { adviceId: 'z', title: '분쇄도 바꾸기', undo: [['', 'grind', 5.2, 5]], keys: ['grind'] }; d.setup.grind = 5; assert.ok(!pl.learn(d, d.setup)); assert.equal(d.setup.water, 92); pl.revert(d.setup); assert.equal(d.setup.grind, 5.2);
  Object.assign(d.setup, { dose: 18.2, aim: 18 }); assert.ok(!pl.learn(d, d.setup)); d.setup.changed = { undo: [['', 'dose', 18.5, 18]], keys: ['dose'] }; assert.ok(pl.holds(d.setup)); pl.revert(d.setup); assert.deepEqual([d.setup.dose, d.setup.aim], [18.2, 18.5]);
});
ok('이 조합의 마지막 샷에서 배운 것만 다음 샷에 저절로 들어간다', () => { const d = shelf(); assert.ok(pl.lesson(d, d.shots[0]).auto && pl.lesson(d, d.shots[0]).good); assert.ok(!pl.lesson(d, d.shots[2]).auto); assert.deepEqual(pl.fromShot({ setup: { beanId: 'a', dose: 18.2, aim: 18, asis: 'q', grind: 5 }, recipe: { yield: 40 } }), { beanId: 'a', dose: 18, grind: 5, recipe: { yield: 40 }, changed: null }); });

box = null; store.load();
ok('도무스에서 시고 빠르면 4.8 → 4.6', () => assert.equal(advise({ ...norm, endT: 21, setup: { ...norm.setup, grind: 4.8 } }, [], store.db.grinders[0]).detail, '4.8 → 4.6'));

ok('4.8은 일반 바스켓: 손대지 않은 설정만 옮긴다', () => {
  const o = JSON.parse(store.dump()); assert.equal(o.setup.basketId, 'flat'); o.scale = 1; o.setup.basketId = 'convex'; o.setup.paper = true; o.shots.forEach(s => (s.setup.basketId = 'convex')); o.shots.push({ ...o.shots[0], id: 'mine', example: undefined, setup: { ...o.shots[0].setup } }); o.refs = { 'ex-bean|convex': 'ex-1' };
  const d = store.migrate(JSON.parse(JSON.stringify(o))); assert.equal(d.setup.basketId, 'flat'); assert.equal(d.shots[0].setup.basketId, 'flat'); assert.equal(d.shots.at(-1).setup.basketId, 'convex'); assert.deepEqual(d.refs, { 'ex-bean|flat': 'ex-1' });
  o.setup.grind = 5.4; assert.equal(store.migrate(o).setup.basketId, 'convex');
});

ok('말로 고른 물 온도를 숫자로 옮긴다', () => { const o = JSON.parse(store.dump()); o.scale = 2; delete o.chat; o.setup.water = 'rest'; o.shots[0].setup.water = 'boil'; const d = store.migrate(o); assert.equal(d.setup.water, 94); assert.equal(d.shots[0].setup.water, 98); assert.deepEqual(d.chat, []); });
const ai = await import('../js/ai.js');
ok('Claude 답 읽기: 범위 밖 값과 모르는 항목은 버린다', () => {
  assert.deepEqual(ai.parseReply('{"reply":"좋아요","field":"grind","value":"4.6"}'), { text: '좋아요', change: { field: 'grind', value: 4.6 } });
  for (const [f, v] of [['water', '140'], ['grind', ''], ['constructor', '1'], ['none', ''], ['preheat', '2.5']]) assert.equal(ai.parseReply(JSON.stringify({ reply: 'a', field: f, value: v })).change, null, f);
  assert.throws(() => ai.parseReply('{"reply":'));
});
ok('제안을 다음 샷 설정으로 바꾼다', () => { const s = store.db.shots[0]; assert.deepEqual(ai.toAdvice({ field: 'ramp', value: 6 }, s).apply, { recipe: { ramp: 6 } }); assert.equal(ai.toAdvice({ field: 'grind', value: s.setup.grind }, s), null); });
ok('Claude에게 보내는 기록', () => { const n = { bean: () => '원두', basket: () => '일반', grinder: () => '도무스' }, d = ai.context({ focus: store.db.shots[0], shots: store.db.shots, bean: store.db.beans[0], grinder: store.db.grinders[0], names: n }); assert.ok(d.includes('물 94℃') && d.includes('[예시]') && !/undefined|NaN/.test(d), d); console.log('   기록 길이', d.length, '자'); });
ok('대화는 사용자 말로 시작하고 기록은 마지막에만', () => { const t = ai.turns([{ role: 'assistant', text: 'x' }, { role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }, { role: 'user', text: 'c' }], 'DATA'); assert.deepEqual(t, [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'DATA\n\nc' }]); });

ok('Claude의 답 읽기', () => {
  const g = ai.parsePasted;
  assert.deepEqual(g('시간은 괜찮아요.\n\n[적용] 물 온도=96'), { text: '시간은 괜찮아요.', change: { field: 'water', value: 96 } });
  assert.deepEqual(g('좋아요.\n**[적용] 분쇄도 = 4.6**').change, { field: 'grind', value: 4.6 });
  assert.deepEqual(g('[적용] 물 온도: 96℃').change, { field: 'water', value: 96 });
  assert.equal(g('a\n[적용] 퍽 준비=WDT 20초').change.value, 'WDT 20초');
  for (const x of ['그냥 답', 'a\n[적용] 없음', 'a\n[적용] 물 온도=200', 'a\n[적용] 분쇄도=4.6에서 4.4', 'a\n[적용] 비밀=1']) assert.equal(g(x).change, null, x);
  assert.throws(() => g('  '));
});

const rl = await import('../js/relay.js'), cd = await import('../js/code.js');
ok('샷 기록을 짧은 주소에 담기', () => {
  const day = 864e5, many = Array.from({ length: 6 }, (_, i) => ({ ...store.db.shots[i % 3], id: 'm' + i, example: false, at: 1.79e12 - i * day, setup: { ...store.db.shots[i % 3].setup, grind: Math.round((4.2 + i / 10) * 100) / 100 }, taste: { ...store.db.shots[2].taste, balance: -1.5, notes: ['꿀', '우리집 향', '딸기잼'], lv: { 꿀: 1, 딸기잼: 3 }, feel: ['풋내', '단맛'], memo: '끝이 시고 & 향이 100% 좋았어요. 다음에는 조금 더 곱게 갈아 봐야겠다 '.repeat(4) }, measured: { beans: 18.3, grounds: 18.1 } }));
  const bean = { name: '에티오피아 예가체프 첼베사 내추럴 🍓', level: '중약배전', roast: '2026-09-01', cup: '딸기잼, 홍차, 우리집 향' }, info = { focus: many[0], shots: many, bean, grinder: store.db.grinders[0] };
  for (const q of [...cd.ASKS, '끝맛이 떫고 신데 & 향은 100% 좋았어요', '가'.repeat(80), '🍓 ok?']) for (const focus of [many[0], many[2], many[5]]) {
    const h = cd.encode({ ...info, focus }, q), d = cd.decode(h); assert.match(h, /^#[A-Za-z][A-Za-z0-9-]*$/); assert.ok(h.length - 1 <= 124, String(h.length)); assert.ok(d, q);
    assert.equal(d.q, cd.ASKS.includes(q) ? q : [...q].filter(c => c !== '🍓').join('').trim().slice(0, 30).trim()); assert.equal(d.grind, focus.setup.grind); assert.equal(d.water, focus.setup.water); assert.equal(d.out, focus.finalW); assert.deepEqual([d.beans, d.grounds, d.tHoldP, d.taste.balance, d.taste.notes, d.taste.lv, d.taste.feel], [18.3, 18.1, 6, -1.5, ['딸기', '꿀'], { 딸기: 3, 꿀: 1 }, ['단맛', '풋내']]);
    assert.ok(!/undefined|NaN|null/.test(cd.tell(d)), cd.tell(d));
  }
  const d = cd.decode(cd.encode(info, cd.ASKS[0])); assert.equal(d.p.length, 20); assert.ok(d.past.length >= 2 && d.past[0].grind === 4.3 && d.taste.memo.startsWith('끝이 시고')); assert.deepEqual(d.cup, ['딸기', '홍차']); assert.match(cd.tell(d), /컵노트 딸기, 홍차[^]*느낀 향 딸기 터짐, 꿀 은은, 단맛, 풋내/);
  // 첫 형식으로 보낸 것도 읽는다. 앱과 코치 창이 함께 바뀌지 않아도 된다
  const v1 = cd.decode('#a-2JqSaAOOYMScKtfRelgHhKARYPnmqaYJLX5TPAJoRaSKcSbeFzk1GJ5NjWy7MlDeTK2ijK1HRxWNdEww8vJ4bGiGoa9ZZVzfqrUf4AzmyNb'); assert.deepEqual([v1.taste.overall, v1.taste.balance, v1.taste.body, v1.taste.aroma, v1.taste.notes, v1.taste.memo, v1.past.length, v1.past[0].taste.overall, v1.bean], [3, -1, 1, 4, ['딸기', '떫음'], '끝이 시다', 1, 4, '콜롬비아']);
  // 아무것도 재지 않은 샷, 망가진 주소
  const bare = { ...many[0], data: { t: [0, 1], p: [null, null], f: [null, null], w: [null, null] }, finalW: null, taste: {}, measured: undefined }, e = cd.decode(cd.encode({ focus: bare, shots: [bare] }, cd.ASKS[1])); assert.ok(e && e.out === null && e.past.length === 0 && !e.p); assert.ok(!/undefined|NaN/.test(cd.tell(e)));
  const h = cd.encode(info, cd.ASKS[0]); for (const x of ['', '#coach', '#a-', '#a-zzz', h.slice(0, -1), h.replace(/.$/, c => (c === 'A' ? 'B' : 'A'))]) assert.equal(cd.decode(x), null, x); assert.equal(cd.encode({ focus: null, shots: [] }, 'x'), null);
  console.log('   주소 길이', h.length - 1, '· 이전 샷', d.past.length);
});
ok('답을 주소에 담아 돌려주기', () => { const raw = '물을 1% 낮춰요 & 천천히.\n\n[적용] 물 온도=96', h = rl.answerHash(raw); assert.match(h, /^#[A-Za-z0-9-]+$/); assert.equal(rl.readAnswer(h), raw); assert.equal(rl.readAnswer('#coach'), null); assert.equal(rl.readAnswer('#set-p-A-A'), ''); });
ok('대화 속 제안을 코치 내역으로 옮긴다', () => {
  const o = JSON.parse(store.dump()); o.scale = 3; delete o.advice; o.chat = [{ role: 'user', text: '시어요', shotId: 'ex-2' }, { role: 'assistant', text: '올려요', shotId: 'ex-2', change: { field: 'water', value: 96 } }, { role: 'assistant', text: '없음', shotId: 'ex-2', change: null }, { role: 'assistant', text: 'x', shotId: '지운샷', change: { field: 'water', value: 96 } }];
  const d = store.migrate(o); assert.equal(d.advice.length, 1); assert.deepEqual([d.advice[0].q, d.advice[0].apply, d.advice[0].base.recipe.holdP, d.chat[1].adviceId], ['시어요', { setup: { water: 96 } }, 6, d.advice[0].id]);
});

ok('코치의 답을 샷에도 적어 둔다', () => {
  const o = JSON.parse(store.dump()), PLAN = cd.ASKS[5], base = id => { const s = o.shots.find(s => s.id === id); return { setup: { ...s.setup }, recipe: { ...s.recipe } }; }, now = Date.now(); o.scale = 4; o.shots.forEach(s => delete s.coach);
  o.advice = [{ id: 'A', at: now, q: '시어요', text: '물을 올려요', title: '물 온도 바꾸기', detail: '90℃ → 94℃', apply: {}, base: base('ex-2') }, { id: 'B', at: now, q: '', text: '대화를 지운 답', title: '분쇄도 바꾸기', detail: '5.2 → 5', apply: {}, base: base('ex-3') }];
  o.chat = [{ role: 'user', text: '시어요', shotId: 'ex-2' }, { role: 'assistant', text: '물을 올려요', shotId: 'ex-2', adviceId: 'A' }, { role: 'user', text: '왜요?', shotId: 'ex-2' }, { role: 'assistant', text: '그대로 좋아요', shotId: 'ex-2', at: now + 5 }, { role: 'user', text: PLAN, shotId: 'ex-1' }, { role: 'assistant', text: '긴 계획', shotId: 'ex-1' }, { role: 'assistant', text: 'x', shotId: '지운샷' }];
  const d = store.migrate(o), of = id => (d.shots.find(s => s.id === id).coach || []).map(n => [n.text, n.title, n.detail]);
  assert.equal(d.scale, 6); assert.deepEqual(of('ex-2'), [['그대로 좋아요', undefined, undefined], ['물을 올려요', '물 온도 바꾸기', '90℃ → 94℃']]); assert.deepEqual(of('ex-3'), [['대화를 지운 답', '분쇄도 바꾸기', '5.2 → 5']]); assert.deepEqual(of('ex-1'), []);
  const was = JSON.stringify(d.shots); store.noteShots(d); d.chat = []; store.noteShots(d); assert.equal(JSON.stringify(d.shots), was); // 다시 불러도, 대화를 지워도 그대로
});

const kt = await import('../js/kit.js'), fr = await import('../js/fresh.js'), ts = await import('../js/taste.js'), plan = await import('../js/plan.js'), DAY = 864e5;
const NOW = new Date('2027-03-20T09:00').getTime(), ago = n => store.localDate(NOW - n * DAY), bag = (n, o = {}) => ({ id: 'n1', name: '새 원두', level: '중약배전', roast: ago(n), size: 200, care: true, ...o });
ok('원두가 언제 맛있는지', () => {
  const st = (n, level) => { const f = fr.fresh(bag(n, level && { level }), NOW); return [f.state, f.days]; };
  assert.deepEqual([st(0), st(8), st(9), st(35), st(36), st(50), st(51)], [['rest', 9], ['rest', 1], ['peak', 26], ['peak', 0], ['late', 14], ['late', 0], ['old', 0]]);
  assert.deepEqual([st(9, '약배전'), st(9, '강배전'), st(25, '강배전')].map(x => x[0]), ['rest', 'peak', 'late']);
  assert.equal(fr.fresh({ ...bag(10), care: false }, NOW), null); assert.equal(fr.fresh(bag(10, { roast: '' }), NOW), null); assert.equal(fr.fresh(bag(-3), NOW), null); assert.equal(fr.fresh(undefined, NOW), null); // 관리하지 않는 원두, 날짜가 없거나 앞날인 원두
});
ok('내린 만큼 남은 양이 준다', () => {
  const sh = (d, o = {}) => ({ id: 's' + d, at: NOW - d * DAY, setup: { beanId: 'n1', dose: 18 }, ...o }), l = [sh(1), sh(2, { measured: { beans: 18.4 } }), sh(3, { demo: true }), sh(4, { setup: { beanId: 'x', dose: 18 } })], b = bag(12);
  assert.deepEqual(fr.supply(b, l, 18), { g: 163.6, size: 200, cups: 9 }); assert.equal(fr.supply({ ...b, size: null }, l), null); assert.equal(fr.supply({ ...b, size: 30 }, l).g, 0);
  // 직접 고친 뒤로는 그때부터 센다. 저울로 잰 샷은 지워도 원두를 쓴 것이고, 재지 않은 샷은 지우면 돌아온다
  assert.equal(fr.supply({ ...b, left: { g: 100, at: NOW - 1.5 * DAY } }, l).g, 82);
  const c = { ...b }; fr.lose(c, l[1]); assert.equal(fr.supply(c, l.filter(s => s !== l[1])).g, 163.6); fr.lose(c, l[1], true); assert.equal(fr.supply(c, l).g, 163.6); const e = { ...b }; fr.lose(e, l[0]); assert.equal(e.left, undefined);
  // 새 봉투는 새로 산 때부터 센다. 지난 샷의 로스팅 날짜는 그대로다
  const n = bag(8, { since: NOW - 1.5 * DAY, past: [{ roast: ago(60), size: 200, until: NOW - 1.5 * DAY }] }); assert.equal(fr.supply(n, l).g, 182); assert.deepEqual([fr.ageAt(n, l[1].at), fr.ageAt(n, l[0].at)], [58, 7]);
});
ok('맛있을 때 다 마실 수 있는지', () => {
  assert.equal(fr.rush(bag(12), [], 18, NOW), 0); assert.equal(fr.rush(bag(31), [], 18, NOW), 3); assert.equal(fr.hurry(bag(31), [], 18, NOW), true); assert.equal(fr.hurry(bag(40), [], 18, NOW), true); assert.equal(fr.hurry(bag(12), [], 18, NOW), false); assert.equal(fr.hurry(bag(3), [], 18, NOW), false); assert.equal(fr.hurry(bag(80), [], 18, NOW), false);
  assert.equal(fr.hurry(bag(31, { size: null }), [], 18, NOW), false); assert.equal(fr.hurry(bag(40, { done: true }), [], 18, NOW), false);
});
ok('오래 쉬었거나 새 봉투면 분쇄도를 옮긴다', () => {
  const base = JSON.parse(store.dump()), mk = (id, d, grind, overall, more = {}) => ({ ...JSON.parse(JSON.stringify(base.shots[0])), id, example: false, at: NOW - d * DAY, setup: { ...base.shots[0].setup, beanId: 'n1', grind, water: 94 }, taste: { overall, balance: 0, spurt: 0, notes: [], ...more } });
  const D = (b, ...shots) => { const d = JSON.parse(JSON.stringify(base)); d.beans = [b]; d.shots = shots; d.plans = {}; const l = plan.lastOf(d, { beanId: 'n1', basketId: 'flat', grinderId: 'domus' }); d.setup = plan.fromShot(l); return d; }, run = d => { plan.learn(d, d.setup, NOW); return [d.setup.grind, d.setup.changed && d.setup.changed.title]; };
  let d = D(bag(30), mk('a', 9, 4.8, 5)); assert.deepEqual(run(d), [4.6, '9일 만이라 한 단계 곱게']); assert.equal(plan.learn(d, d.setup, NOW), false); // 다시 불러도 한 번만
  plan.revert(d.setup); plan.asIs(d, d.setup); assert.deepEqual(run(d), [4.8, null]); // 지난번대로 하겠다고 했으면 다시 권하지 않는다
  assert.deepEqual(run(D(bag(30), mk('a', 3, 4.8, 5))), [4.8, null]); assert.deepEqual(run(D(bag(12), mk('a', 8, 4.8, 5))), [4.8, null]); assert.deepEqual(run(D(bag(30, { care: false }), mk('a', 9, 4.8, 5))), [4.8, null]);
  assert.equal(run(D(bag(30), mk('a', 9, 4.8, 3, { balance: -1 })))[1], '물 온도만 올리기'); // 맛에서 배운 것이 먼저다
  // 앞 봉투에서 끝에 4.4까지 조였어도, 새 봉투는 비슷한 무렵에 맛있던 4.8에서 시작한다
  const again = bag(10, { since: NOW - DAY, past: [{ roast: ago(70), size: 200, until: NOW - DAY }] }); assert.deepEqual(run(D(again, mk('a', 12, 4.4, 4), mk('b', 58, 4.8, 5))), [4.8, '새 봉투라 굵게 시작']); assert.deepEqual(run(D(again, mk('a', 12, 4.4, 3))), [4.8, '새 봉투라 굵게 시작']);
  // 처음부터 오래된 원두면 한 단계 곱게 잡는다
  const f = JSON.parse(JSON.stringify(base)); f.shots = []; f.beans = [bag(45), { ...bag(10), id: 'n2' }]; const at = id => plan.startGrind(f, { beanId: id, basketId: 'flat', grinderId: 'domus' }, NOW); assert.deepEqual([at('n1'), at('n2')], [4.6, 4.8]);
  // 오래된 원두에서 향이 약한 것은 내리는 법을 바꿔 쫓지 않는다
  d = D(bag(80), mk('a', 1, 4.8, 3, { notes: ['딸기'], lv: { 딸기: 1 } })); const x = plan.lesson(d, d.shots[0]); assert.deepEqual([x.good, x.apply], [true, {}]); assert.match(x.title, /오래돼/); d.beans[0].roast = ago(15); assert.equal(plan.lesson(d, d.shots[0]).title, '후반에 압력을 서서히 풀기');
});
ok('원두마다 다른 향 목록', () => {
  assert.deepEqual(ts.cupOf({ cup: '딸기잼, 자두·꿀 / 밀크초콜릿' }), ['딸기잼', '자두', '꿀', '밀크초콜릿']); assert.deepEqual(ts.cupOf({ cup: '딸기 자두 꿀' }), ['딸기', '자두', '꿀']); assert.deepEqual(ts.cupOf({ cup: '잘 익은 딸기' }), ['잘 익은 딸기']); assert.deepEqual(ts.cupOf(null), []);
  assert.ok(ts.NAMES.length < 128 && new Set(ts.NAMES).size === ts.NAMES.length); assert.deepEqual(['딸기잼', '밀크초콜릿바', '벚꽃향', '모름'].map(x => ts.NAMES[ts.nameIndex(x)]), ['딸기', '밀크초콜릿', '꽃', undefined]);
  for (const n of ['딸기', '베리', '시트러스', '복숭아', '꽃', '꿀', '캐러멜', '초콜릿', '견과']) assert.ok(ts.NAMES.includes(n), n); // 예전 기록의 향도 모두 있다
  const S = (notes, lv, overall = 4) => ({ taste: { notes, lv, overall } }), nut = { name: '브라질 세하도' }, berry = { name: '에티오피아 내추럴', cup: '딸기, 자두' };
  assert.ok(ts.usual(nut).includes('견과') && !ts.usual(nut).includes('딸기') && ts.usual(berry).includes('딸기')); assert.deepEqual(ts.palette(berry, [S(['망고'], {}), S(['망고', '딸기'], {})], { notes: ['와인'] }), ['딸기', '자두', '망고', '와인']);
  const p = ts.profile([S(['딸기'], { 딸기: 3 }, 5), S(['딸기', '자두'], { 딸기: 1, 자두: 1 }), S([], {})]); assert.deepEqual([p.of, p.list[0], p.best.taste.overall], [2, { name: '딸기', n: 2, lv: 2 }, 5]); assert.equal(ts.profile([]).best, null);
  assert.deepEqual([ts.bloom({ notes: ['a', 'b'], lv: { a: 1, b: 3 } }), ts.bloom({ aroma: 4 }), ts.bloom({ notes: ['a'] }), ts.bloom({})], [3, 2, null, null]); assert.deepEqual([-2, -1.5, -1, -0.5, 0, 0.5, 2].map(ts.bucket), [-2, -2, -1, -1, 0, 1, 2]);
});
ok('떫음, 풋내를 향에서 떼어 옮긴다', () => { const o = JSON.parse(store.dump()); o.scale = 5; o.shots[0].taste = { notes: ['딸기', '떫음', '풋내'] }; o.shots[1].taste = {}; const d = store.migrate(o); assert.equal(d.scale, 6); assert.deepEqual(d.shots[0].taste, { notes: ['딸기'], feel: ['떫음', '풋내'] }); assert.deepEqual(d.shots[1].taste, {}); });

const coachMod = await import('../js/coach.js');
const { Follow, grounds } = await import('../js/follow.js'), { Recorder, onset } = await import('../js/record.js'), { Zero } = await import('../js/zero.js'), { Shadow } = await import('../tools/replay.mjs'), { walk } = await import('./steps.mjs');
ok('압력이 오르기 시작한 때부터 시간 세기', () => {
  const mk = f => { const l = []; for (let i = 0; ; i++) { const p = f(i / 10); l.push({ t: i / 10, p }); if (p >= 0.45 || i > 200) return l; } }, near = (l, want, tol = 0.25) => { const t = l[onset(l)].t; assert.ok(Math.abs(t - want) <= tol, `${t} ≠ ${want}`); };
  near(mk(t => (t < 3 ? 0 : (t - 3) * 0.2)), 3.3, 0.35); // 천천히
  near(mk(t => (t < 3 ? 0 : (t - 3) * 4)), 3); // 빠르게
  near(mk(t => 0.05 + 0.03 * Math.sin(t * 9) + (t < 3 ? 0 : (t - 3) * 0.3)), 3.2, 0.35); // 흔들리는 센서
  near(mk(t => (t < 1 ? 0 : t < 5 ? 0.25 : 0.25 + (t - 5) * 0.4)), 5, 0.35); // 살짝 눌린 채 기다린 시간은 빼기
  assert.equal(onset([]), 0); assert.equal(onset([{ t: 0, p: 0.2 }]), 0);
});
const near = (a, b, d = 0.2, why = '') => assert.ok(Math.abs(a - b) <= d, `${a} ≠ ${b} ${why}`);
// 추출 기록: 실제처럼 흔들리는 압력과 무게를 0.1초마다 넣는다
let rx = 7; const noise = a => { rx = (rx * 16807) % 2147483647; return (rx / 2147483647 - 0.5) * 2 * a; };
// 시간표대로 누르고 따른다. P, W는 [누르기 시작한 뒤 초, 값]들. 누르기 전 6초를 기다린다
// load: [누른 뒤 초, 저울에 더 얹힌 무게]들. 손, 늦게 올린 컵, 바꾼 컵, 영점 누름을 흉내 낸다. 저울은 새 무게를 0.3초에 걸쳐 따라간다
const pull = (P, W, { ready = 0, cup = 0, offset = 0, goal = 42, auto = true, stopAt = null, lose = null, lift = null, load = [] } = {}) => {
  const rec = new Recorder(), ev = [], at = (a, x) => { let i = 0; while (i < a.length - 1 && a[i + 1][0] <= x) i++; const [t0, v0] = a[i], [t1, v1] = a[i + 1] || [t0 + 1, v0]; return x < a[0][0] ? a[0][1] : v0 + (v1 - v0) * Math.min(1, (x - t0) / (t1 - t0)); };
  let t = 0, w = 0, on = load.length && load[0][0] < 0 ? load[0][1] : 0, out = null; if (ready != null) rec.ready(0);
  for (let i = 0; i < 1500 && !out; i++) {
    t += 0.1; const e = t - 6, more = load.findLast(x => x[0] <= e)?.[1] ?? 0; on += (more - on) * 0.5; if (Math.abs(more - on) < 0.3) on = more; const v = W ? at(W, e) + on : null, f = v == null ? null : Math.max(0, (v - w) * 10); w = v ?? 0; const gone = !W || lose && e >= lose[0] && e < lose[1];
    if (stopAt && rec.mode === 'run' && e >= stopAt) { rec.stop(t, undefined, true); ev.push('manual'); }
    const x = rec.feed(t, { p: P ? Math.max(0, at(P, e) + offset + noise(0.03)) : null, f: gone ? null : f, w: gone ? null : (lift != null && e > lift ? -160 : lift != null && e > lift - 0.3 ? v + 6 : v) + cup + noise(0.05) }, { goal, auto }); if (x) ev.push(x); if (x === 'caught') rec.begin(t);
    if (x === 'done') out = { ...rec.result(), from: rec.t0 - 6, worth: rec.worth };
  }
  return { ev: ev.join(' '), ...out, rec };
};
const press = [[0, 0], [1, 2], [8, 2], [12, 6], [30, 6], [30.5, 0]], pour = [[0, 0], [9, 0], [30.5, 41], [33, 42]];
const shot = (r, ev, from, end, w, why = '') => { assert.equal(r.ev, ev, why); near(r.from, from, 0.35); near(r.from + r.endT, end, 0.35); if (w == null) assert.equal(r.finalW, null, why); else near(r.finalW, w, 0.4); };
ok('추출 기록: 누르기 시작한 때부터 놓은 때까지, 마지막 방울까지', () => {
  shot(pull(press, pour), 'start stop done', 0, 30.5, 42); shot(pull(press, pour, { offset: 0.7 }), 'start stop done', 0, 30.5, 42, '압력계가 0에 서지 않음');
  shot(pull([[0, 0], [20, 4], [25, 6], [45, 6], [45.6, 0]], [[0, 0], [16, 0], [18, 1], [46, 44]]), 'start stop done', 0.3, 45.6, 44, '천천히');
  shot(pull([[0, 0], [1, 2], [8, 2], [12, 6], [30, 6], [30.5, 0.8], [90, 0.8]], pour), 'start stop done', 0, 30.5, 42, '놓아도 압력이 남음');
  shot(pull([[0, 0], [1, 2], [8, 2], [12, 6], [20, 6], [34, 1.2], [34.5, 0]], [[0, 0], [10, 0], [35, 44]]), 'start stop done', 0, 34.3, 44, '서서히 풀기');
  assert.equal(pull(press, pour).data.t.length < 175, true);
});
ok('추출 기록: 적시고 쉬었다가 누르기, 놓았다가 다시 누르기', () => {
  shot(pull([[0, 0], [1, 3], [5, 3], [5.5, 0], [13, 0], [15, 6], [35, 6], [35.6, 0]], [[0, 0], [15, 0], [17, 1], [36, 42], [38, 42.5]]), 'start stop done', 0, 35.6, 42.5);
  shot(pull([[0, 0], [1, 2], [8, 2], [12, 6], [20, 6], [20.5, 0], [22.5, 0], [23.5, 6], [32, 6], [32.4, 0]], [[0, 0], [9, 0], [20, 22], [23, 23], [33, 42]]), 'start stop more stop done', 0, 32.4, 42);
});
ok('추출 기록: 물을 채우다 살짝 건드린 것은 세지 않는다', () => {
  for (const [p, sec, gap] of [[0.35, 3, 1], [0.8, 3, 1], [1.7, 1, 1.2], [1, 0.6, 6], [0.7, 2, 9]]) {
    const wait = sec + gap, P = [[0, 0], [0.1, p], [sec, p], [sec + 0.1, 0], [wait, 0], ...press.slice(1).map(([t, v]) => [t + wait, v])], r = pull(P, pour.map(([t, v]) => [t + wait, v])), why = `${p}바 ${sec}초 뒤 ${gap}초: ${r.ev}`;
    assert.match(r.ev, /^start( false)?( start)? stop done$/, why); near(r.from, wait, 0.35); near(r.endT, 30.5, 0.4); near(r.finalW, 42, 0.4);
  }
});
ok('추출 기록: 준비 없이 눌러도 컵 무게를 빼고 적고, 끄면 적지 않는다', () => { shot(pull(press, pour, { ready: null, cup: 160 }), 'caught stop done', 0, 30.5, 42); assert.equal(pull(press, pour, { ready: null, cup: 160, auto: false }).ev, ''); });
ok('추출 기록: 저울이나 압력계가 없거나 끊길 때', () => {
  shot(pull(press, null), 'start stop done', 0, 30.5, null, '저울 없음'); shot(pull(press, [[0, 0]]), 'start stop done', 0, 30.5, null, '컵이 저울에 없음');
  const r = pull(null, pour); assert.equal(r.ev, 'start stop done'); near(r.finalW, 42, 0.4);
  shot(pull(press, pour, { lose: [15, 18] }), 'start stop done', 0, 30.5, 42, '잠깐 끊김'); shot(pull(press, pour, { lose: [28, 32] }), 'start stop done', 0, 30.5, 42, '끊겼다 돌아옴'); shot(pull(press, pour, { lose: [27, 99] }), 'start stop done', 0, 30.5, null, '끝까지 끊김');
  const up = pull(press, pour, { lift: 31.3 }); assert.equal(up.ev, 'start stop done'); near(up.finalW, 41.4, 0.6);
});
ok('추출 기록: 직접 멈추기, 너무 짧은 것', () => {
  const r = pull(press, pour, { stopAt: 20 }); assert.equal(r.ev, 'start manual done'); near(r.endT, 20, 0.3); assert.equal(r.worth, true);
  assert.equal(pull([[0, 0], [1, 2], [3, 2], [3.2, 0]], [[0, 0]]).ev, 'start false');
});
ok('추출 기록: 컵에 손이 닿아도 커피만 센다', () => {
  for (const [why, load] of Object.entries({ '꾹 짚고 있기': [[16, 90], [19, 0]], '잠깐 치기': [[16, 40], [16.4, 0]], '살짝 닿기': [[14, 5], [17, 0]], '들어 올리기': [[18, -30], [20, 0]], '무언가 얹고 그대로 두기': [[15, 25]], '두 번 닿기': [[13, 60], [14.5, 0], [22, 8], [24, 0]] })) {
    const r = pull(press, pour, { load }); assert.equal(r.ev, 'start stop done', why); near(r.from, 0, 0.35); near(r.from + r.endT, 30.5, 0.35); near(r.finalW, 42, 1.2);
    assert.ok(r.data.w.every(w => w == null || w < 43.5), `${why}: ${Math.max(...r.data.w)}`); // 손의 무게가 그래프에 남지 않는다
  }
});
ok('추출 기록: 컵을 늦게 올리거나 바꾸거나, 도중에 영점을 눌러도 이어서 센다', () => {
  let r = pull(press, pour, { ready: null, load: [[4, 160]] }); assert.equal(r.ev, 'caught stop done'); near(r.finalW, 42, 0.6); // 누른 뒤에 컵을 올림
  r = pull(press, pour, { load: [[20, -160], [21.2, 45]] }); assert.equal(r.ev, 'start stop done'); near(r.from + r.endT, 30.5, 0.4); near(r.finalW, 42, 3.5); // 다른 컵으로 바꿈. 그사이 떨어진 만큼은 모른다
  r = pull(press, pour, { cup: 0, load: [[18, -17.2]] }); assert.equal(r.ev, 'start stop done'); near(r.finalW, 42, 1); // 커피가 든 채로 영점
});
ok('추출 기록: 놓기 전에 컵을 빼거나 저울 값이 멈춰 있어도', () => {
  const r = pull(press, pour, { load: [[28, -200]] }); assert.equal(r.ev, 'start stop done'); near(r.from + r.endT, 28, 0.6); near(r.finalW, 36.2, 1); // 컵을 뺀 때까지
  const only = pull(null, [[0, 0], [9, 0], [30.5, 41], [33, 42], [60, 42.6]]); assert.equal(only.ev, 'start stop done'); near(only.from + only.endT, 30.5, 1.2); near(only.finalW, 42.2, 0.6); // 압력계 없이
});
ok('추출 기록: 제각각인 추출 1,900번에서 시작·끝·무게가 맞는다', () => {
  for (const [name, count, o, rate] of [['두 기기', 800, { seed: 11 }, 0.985], ['손이 늘 닿음', 400, { seed: 12, hand: [1, 8] }, 0.95], ['저울만', 400, { seed: 13, mode: 'scale' }, 0.955], ['압력계만', 300, { seed: 14, mode: 'em' }, 0.985]]) {
    const r = trial(count, o); console.log('  ', name, (r.rate * 100).toFixed(1) + '%', '· 너무 이른 신호', r.early); assert.ok(r.rate >= rate, r.miss.slice(0, 8).join('\n')); assert.ok(r.early <= 3);
  }
});
ok('추출 기록: 레시피, 흐름, 센서, 건드림을 바꿔 가며', () => {
  let n = 0;
  for (const recipe of coachMod.RECIPES) for (const k of [0.8, 1.3]) for (const offset of [0, 0.3, 0.8]) for (const cup of [0, 160]) for (const em of [true, false]) {
    if (!em && cup) continue; const rec = new Recorder(), sim = coachMod.simulator(recipe, { seed: ++n, k }), ev = []; let t = 0, end = null, out = null, w = 0; if (!cup) rec.ready(0);
    for (let i = 0; i < 1500 && !out; i++) { t += 0.1; const s = t > 6 ? sim(0.1) : { p: 0, f: 0, w: 0 }; w = s.w; if (!end && s.t > 8 && s.p < 0.5) end = t - 6; const x = rec.feed(t, { p: em ? Math.max(0, s.p + offset + noise(0.03)) : null, f: Math.max(0, s.f), w: s.w + cup + noise(0.05) }, { goal: recipe.yield }); if (x) ev.push(x); if (x === 'caught') rec.begin(t); if (x === 'done') out = rec.result(); }
    const why = `${recipe.id} ${k} ${offset} ${cup} ${em}: ${ev}`; assert.equal(ev.join(' '), (cup ? 'caught' : 'start') + ' stop done', why); near(out.finalW, w, 0.8); if (em) { near(rec.t0 - 6, 0, 0.6); near(rec.t0 - 6 + out.endT, end, 0.7); }
  }
});
// 저울 하나와 그것을 따라가는 앱(화면만 없다). 실제처럼 0.1초마다 눈금을 넣고, 물건은 두 번에 걸쳐 실리며, 저울은 영점 명령을 lag초 뒤에 듣는다
const scale = (use, { start = 0, lag = 0.2 } = {}) => {
  const o = { t: 0, on: 0, off: -start, ev: [], x: 1, due: null }, app = o.app = new Shadow({ use, send: t => { if (app.zero.expect(t)) o.due = t + lag; } }), f = o.f = app.flow, { event } = app;
  app.event = (ev, t) => { o.ev.push(ev.type + (ev.g ?? ev.total ?? '')); event.call(app, ev, t); };
  o.sec = (n, load = o.on, how = 'jump') => { const from = o.on, k = Math.round(n * 10);
    for (let i = 1; i <= k; i++) {
      o.t += 0.1; o.x = (o.x * 16807) % 2147483647; o.on = how === 'pour' ? from + (load - from) * i / k : i === 1 ? from + (load - from) * 0.6 : load; if (o.due != null && o.t >= o.due) { o.off = o.on; o.due = null; }
      const w = Math.round((o.on - o.off + (o.x / 2147483647 - 0.5) * 0.1) * 10) / 10; app.tick(o.t, { p: 0, f: 0, w }, [[o.t, w]]);
    } return o; };
  o.press = () => { o.off = o.on; return o; };
  return o;
};
// 앱의 0: 160g을 0으로 삼은 뒤 초당 rate g씩 붓는다. 저울은 lag초 뒤 한 번에(jump) 또는 스르르(melt) 0으로 가거나, 듣지 않는다(deaf). lost: 신호가 끊긴 [초, 길이]
const tared = (how, lag, rate = 0, { lost = null, z = new Zero() } = {}) => {
  let t = 0, on = 160, off = 0, melt = 0, due = null, worst = 0;
  for (let i = 0; i < 70; i++) {
    t += 0.1; if (i > 12) on += rate * 0.1; if (due != null && t >= due) { if (how === 'melt') melt = on - off; off = on; due = null; } melt *= 0.6;
    if (!(lost && t > lost[0] && t < lost[0] + lost[1])) z.feed(t, Math.round((on - off + melt) * 10) / 10); if (i === 10) { z.set(); assert.ok(z.expect(t)); if (how !== 'deaf') due = t + lag; }
    if (i > 10 && !lost) worst = Math.max(worst, Math.abs(z.w - (on - 160)));
  } return { z, worst, off: Math.abs(z.w - (on - 160)) };
};
ok('앱의 0: 저울이 언제 어떻게 0으로 돌아가도 무게가 이어진다', () => {
  for (const rate of [0, 3, 8]) for (const how of ['jump', 'melt']) for (const lag of [0.05, 0.4, 1, 1.4]) { const r = tared(how, lag, rate), why = `${how} ${lag}초 ${rate}g/초`; near(r.off, 0, 0.15 + rate * 0.12, why); near(r.worst, 0, 0.5 + rate * 0.9, why); assert.ok(!r.z.missed, why); }
  near(tared('jump', 3, 3).off, 0, 0.5); near(tared('jump', 0.6, 3, { lost: [1.5, 0.8] }).off, 0, 2.6); assert.ok(tared('jump', 0.4).z.quick); assert.ok(!tared('melt', 0.4).z.quick);
});
ok('앱의 0: 명령을 듣지 않는 저울에서도 맞고, 그런 줄 안다', () => { const r = tared('deaf', 0, 3); near(r.worst, 0, 0.1); assert.ok(r.z.missed); });
ok('앱의 0: 이미 0이면 명령을 보내지 않고, 저울의 단추를 누른 것도 알아챈다', () => {
  let z = new Zero(), t = 0; const put = (raw, n = 5, bare) => { for (let i = 0; i < n; i++) z.feed(t += 0.1, raw, bare); return z.w; };
  put(0.4); z.set(); assert.equal(z.expect(t), false); near(put(20.4), 20, 0.01);
  z = new Zero(); put(82); z.set(); assert.ok(z.expect(t)); near(put(0, 5, -82), 0, 0.01); near(put(18, 5, -82), 18, 0.01); near(put(0, 5, -82), 18, 0.01); near(put(5, 5, -82), 23, 0.01); // 82g 컵에 18g을 붓고 단추를 눌렀다
  z = new Zero(); put(82); near(put(0, 5, 0), 0, 0.01); // 빈 저울이 원래 0이면 그냥 내린 것이다
});
ok('앱의 0: 한 번에 0이 되는 저울인 줄 알면, 물건을 내리는 것과 헷갈리지 않는다', () => { const z = new Zero(true); let t = 0; for (const x of [160, 160, 160, 160]) z.feed(t += 0.1, x); z.set(); z.expect(t); for (const x of [160, 110, 48, 12, 0.2, 0, 0, 0]) z.feed(t += 0.1, x); near(z.w, -160, 12); });
ok('저울 순서: 컵, 원두, 포터필터, 추출 컵', () => {
  const o = scale().sec(1.5).sec(1.5, 82); assert.equal(o.f.step, 'beans'); o.sec(1, 82 + 11, 'pour').sec(1.2).sec(2, 82 + 18.2, 'pour').sec(1.2); near(o.f.beans, 18.2);
  o.sec(0.3, 112).sec(1.5, 0); assert.equal(o.f.step, 'pf'); near(o.f.beans, 18.2); o.sec(20).sec(1.5, 520); assert.equal(o.f.step, 'lift'); near(o.f.pf, 520); o.sec(1.5, 0); assert.equal(o.f.step, 'glass'); o.sec(1.5, 160); assert.equal(o.f.step, 'ready'); near(o.f.glass, 160);
  near(o.f.glass, 160);
});
ok('저울 순서: 저울에서 직접 영점을 눌러도 이어진다', () => { const o = scale().sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1.2).press().sec(1.5).sec(1.5, 0); assert.equal(o.f.step, 'pf'); near(o.f.beans, 18); o.sec(1.5, 520); near(o.f.pf, 520, 0.4); });
ok('저울 순서: 빈 컵을 들었다 놓기, 덜어 내기, 원두 다시 재기', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.2, 0); assert.equal(o.f.step, 'cup'); o.sec(1.5, 100); near(o.f.beans, 18); o.sec(1.2, 99); near(o.f.beans, 17); o.sec(1.2, 0); assert.equal(o.f.step, 'pf');
  o.sec(1.5, 98.7); assert.equal(o.f.step, 'pf'); near(o.f.beans, 17); o.sec(1, 0).sec(1.5, 82); assert.equal(o.f.step, 'beans'); assert.equal(o.f.beans, null); o.sec(1.5, 100.5).sec(1.2, 0); near(o.f.beans, 18.5);
});
ok('저울 순서: 앞 샷의 컵이 남아 있으면 비울 때까지 기다린다', () => { const o = scale({ dose: false, pf: false }).sec(1).sec(1.5, 160); assert.equal(o.f.step, 'ready'); o.app.drop(); o.f.reset(true); o.on = 202; o.sec(3); assert.equal(o.f.step, 'off'); o.sec(1.5, 0); assert.equal(o.f.step, 'glass'); });
ok('저울 순서: 껐다 켜도 이어진다', () => { const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(1.2, 0); o.t += 30; o.off = 0; o.app.zero.relink(); o.sec(1.5, 0); assert.equal(o.f.step, 'pf'); o.sec(1.5, 520); near(o.f.pf, 520); });
ok('저울 순서: 다른 화면에 다녀와도 컵과 원두를 잃지 않는다', () => { const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100); o.t += 40; o.sec(1.5); assert.equal(o.f.step, 'beans'); near(o.f.beans, 18); near(o.f.load, 100); });
ok('저울 순서: 빈 저울에서 영점 단추를 눌러도 틀어지지 않는다', () => { const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(3, 0); assert.equal(o.f.step, 'pf'); o.press().sec(2); assert.equal(o.f.step, 'pf'); o.sec(1.5, 520); near(o.f.pf, 520); o.sec(2, 0).press().sec(1).sec(1.5, 160); near(o.f.glass, 160); assert.equal(o.app.state, 'ready'); });
ok('저울 순서: 영점이 잡히는 동안 원두를 부어도 잃지 않는다', () => { for (const lag of [0.1, 0.5, 1, 1.4]) { const o = scale(undefined, { lag }).sec(1).sec(0.8, 82).sec(2, 100, 'pour').sec(1.2); near(o.f.beans, 18, 1); o.sec(1.5, 0); assert.equal(o.f.step, 'pf'); near(o.f.beans, 18); } }); // 컵을 내리면 앞뒤의 차이로 정확해진다
ok('저울 순서: 영점 명령을 듣지 않는 저울에서도 무게가 맞는다', () => { const o = scale(undefined, { lag: 1e9 }).sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1.2).sec(1.5, 0).sec(1.5, 520).sec(1.5, 0).sec(6, 160); near(o.f.beans, 18); near(o.f.pf, 520); near(o.f.glass, 160); near(o.app.zero.w, 0); });
ok('저울 순서: 잔으로 알고 부은 원두도 도징으로 본다', () => { const o = scale({ cups: [{ id: 'd', g: 82, kind: 'dose' }, { id: 'x', g: 160, kind: 'drink' }] }).sec(1).sec(1.5, 160); assert.equal(o.app.state, 'ready'); o.sec(3, 178, 'pour').sec(1.2).sec(1.2, 0); assert.equal(o.app.state, 'pf'); near(o.app.got.beans, 18); });
ok('저울 순서: 준비를 건너뛰고 추출을 시작하면 저울에 있는 것이 잔이다', () => { const o = scale().sec(1).sec(1.5, 160); assert.equal(o.f.step, 'beans'); assert.ok(o.f.begun()); near(o.f.glass, 160); const x = scale().sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1); assert.ok(!x.f.begun()); });
ok('저울 순서: 원두를 재지 않고 바로 포터필터', () => { const o = scale().sec(1).sec(1.5, 520); assert.equal(o.f.step, 'lift'); near(o.f.pf, 520); });
ok('담긴 커피 계산과 포터필터 알아채기', () => {
  const A = { id: 'a', g: 502 }, B = { id: 'b', g: 510 };
  assert.deepEqual(grounds(520, [A], 'a', 18.2), { id: 'a', g: 18 }); assert.deepEqual(grounds(528, [A, B], 'a', 18.2), { id: 'b', g: 18 }); assert.deepEqual(grounds(520, [A, B], 'b', 18.2), { id: 'a', g: 18 });
  assert.deepEqual(grounds(545, [A], 'a', 18.2), { g: null, off: 43 }); assert.equal(grounds(520, [{ id: 'a', g: null }], 'a', 18.2).g, null);
  assert.deepEqual(grounds(520, [A, { id: 'c', g: 502.8 }], 'a', 18), { id: 'a', g: 18, alts: [{ id: 'c', g: 17.2 }] }); assert.equal(grounds(520, [A, { id: 'c', g: 503.2 }], 'c', 18).id, 'a'); // 비슷하면 지금 것, 차이가 나면 원두에 가까운 것
  assert.equal(grounds(520, [A, { id: 'c', g: 507 }], 'c', null, 18).id, 'a');
});
ok('저울 순서: 빈 도징 컵을 잠깐 내려놓거나 퍽스크린을 얹어도 그대로', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(1.8, 0).sec(1.5, 82); assert.equal(o.f.step, 'beans'); o.sec(1.8, 0); assert.equal(o.f.step, 'pf'); near(o.f.beans, 18);
  o.sec(1.5, 520).sec(1.5, 535); assert.equal(o.f.step, 'lift'); assert.ok(/^pf53/.test(o.ev[o.ev.length - 1])); o.sec(1.8, 0); assert.equal(o.f.step, 'glass'); o.sec(1.5, 82); assert.equal(o.f.step, 'glass'); o.sec(1.5, 0).sec(1.5, 160); assert.equal(o.f.step, 'ready');
});
// act: [초, 올라간 무게]들, lag: 영점이 잡히기까지 걸리는 초
const swap = (cups, lag, acts) => {
  const o = scale({ dose: false, pf: false, cups }, { lag }), log = o.ev; for (const [sec, w] of acts) if (sec) o.sec(sec, w);
  return { f: o.f, log: log.map(x => (/^glass/.test(x) ? Math.round(+x.slice(5)) : x)), ready: o.app.state === 'ready', zero: Math.round(o.app.zero.w) };
};
ok('컵을 언제 바꿔 올려도 알아챈다', () => {
  let n = 0; const miss = [];
  for (const lag of [0.05, 0.3, 0.6, 0.9]) for (const other of [160, 205, 120, 400]) for (let gap = 0.1; gap <= 2; gap += 0.1) for (let first = 0.5; first <= 2; first += 0.1) {
    const r = swap([], lag, [[1, 0], [first, 160], [gap, 0], [3.5, other]]), why = `반응 ${lag} · 첫 컵 ${first.toFixed(1)}초 · 빈 시간 ${gap.toFixed(1)}초 · ${other}g: ${r.log} 영점 ${r.zero}`;
    n++; if (gap > 0.35) assert.ok(r.ready && r.zero === 0, why); if (gap > 0.35 && Math.abs(r.f.glass - other) > 1) miss.push(why);
  }
  console.log('   바꿔 올린 경우', n, '· 무게를 놓친 경우', miss.length); assert.ok(miss.length / n < 0.02, miss.slice(0, 5).join('\n')); // 영점이 잡히는 바로 그 순간에 올린 컵은 눈금에 나타나지 않는다
});
const walked = [await walk(300, { seed: 11 }), await walk(300, { seed: 12, only: { scale: 'jump', swap: null, back: null, twice: false, button: null, lost: null, finger: false, topping: 0, eager: false } }), await walk(200, { seed: 13, only: { gap: 4 } })]; // 시계를 바꿔 쓰니 차례로 돌린다
ok('제각각으로 올리고 내려도 순서와 무게를 알아본다', () => { const [any, usual, slow] = walked.map(x => x.rate), pc = x => (x * 100).toFixed(1) + '%'; console.log(`   온갖 버릇 ${pc(any)} · 흔한 순서 ${pc(usual)} · 1초에 다섯 번만 보내는 저울 ${pc(slow)}`); assert.ok(any >= 0.97 && usual >= 0.99 && slow >= 0.92, walked.flatMap(x => x.miss).map(m => m.bad).join('\n')); });
ok('물을 채우다 몇 방울 떨어져도 컵을 바꾼 것으로 보지 않는다', () => { const r = swap([], 0.3, [[1, 0], [2, 160], [2, 166]]); assert.deepEqual(r.log, [160]); assert.equal(r.f.glass, 160); });
const mine = { pfAll: true, pfs: [{ id: 'a', g: 502 }, { id: 'b', g: 530 }], cups: [{ id: 'd', g: 82, kind: 'dose' }, { id: 'x', g: 160, kind: 'drink' }, { id: 'y', g: 163, kind: 'drink' }] };
ok('컵을 무게로 알아본다', () => {
  let last; const go = (use, ...w) => { const o = scale(use).sec(1); const t = o.f.toGlass.bind(o.f); o.f.toGlass = L => (last = t(L)); w.forEach(x => o.sec(1.8, x)); return o; };
  let o = go(mine, 100.2); assert.equal(o.f.step, 'beans'); near(o.f.beans, 18.2); // 도징 컵에 원두를 미리 담아 옴
  o = go(mine, 82, 100, 0, 520, 0, 162.6); assert.equal(o.f.step, 'ready'); assert.equal(last.cup, 'y'); o = go(mine, 82, 100, 0, 160.4); assert.equal(o.f.step, 'ready'); assert.equal(last.cup, 'x'); // 포터필터를 건너뜀
  o = go(mine, 160); assert.equal(o.f.step, 'ready'); o = go({ cups: [{ id: 'x', g: 160, kind: 'drink' }] }, 160); assert.equal(o.f.step, 'beans');
  o = go(mine, 82, 100, 0, 240); assert.equal(o.f.step, 'pf'); o.sec(1.8, 0).sec(1.8, 548); assert.equal(o.f.step, 'lift'); o.sec(1.8, 0).sec(1.8, 82); assert.equal(o.f.step, 'glass'); o.sec(1.8, 0).sec(1.8, 240); assert.equal(o.f.step, 'ready'); assert.equal(last.cup, null);
});
ok('실제로 한 추출 읽기', () => {
  const { measure, simShot } = coachMod;
  for (const r of RECIPES) for (const seed of [1, 2, 3, 4]) { const m = measure(simShot(r, { seed, k: 1 })); near(m.piP, r.piP, 0.4); near(m.piT, r.piT, 2); near(m.ramp, r.ramp, 2); near(m.holdP, r.holdP, 0.6); near(m.endP, r.endP, 1); }
  const flat = simShot({ ...RECIPES[0], piP: 6, piT: 0, ramp: 3 }, { seed: 2 }); assert.equal(measure(flat).piT, 0); assert.equal(measure({ data: { t: [1, 2], p: [null, null], f: [], w: [] }, endT: 2 }), null);
});

// 가짜 블루투스 기기로 연결 흐름 확인
const fake = (name, def) => {
  const listeners = {}, wrote = []; const ch = { addEventListener: (_, f) => (ch.f = f), startNotifications: async () => {} };
  const cmd = { writeValue: async b => wrote.push(hex(b)) };
  const dev = { name, wrote, emit: b => ch.f({ target: { value: new DataView(b.buffer) } }), addEventListener: (e, f) => (listeners[e] = f), drop: () => listeners.gattserverdisconnected && listeners.gattserverdisconnected(),
    gatt: { disconnect() {}, connect: async () => ({ getPrimaryService: async u => { if (u !== def.svc) throw new Error('none'); return { getCharacteristic: async c => (c === def.cmd ? cmd : ch) }; } }) } };
  return dev;
};
const gear = new Gear(), sc = fake('BOOKOO_SC', SCALE), em = fake('BOOKOO_EM', EM);
assert.equal(await gear.attach(em), 'em'); assert.equal(await gear.attach(sc), 'scale');
assert.deepEqual(em.wrote, ['02 0c 01 00 00 00 0f']);
em.emit(new Uint8Array([2, 0x1b, 0, 0, 2, 0x58, 77, 0, 0, 0])); sc.emit(pkt(120, 1.2));
assert.deepEqual(gear.read(), { p: 6, f: 1.2, w: 120 }); assert.deepEqual([gear.read(-1).p, gear.read(-1).w], [null, null]);
await gear.tare(); assert.deepEqual(sc.wrote, ['03 0a 01 00 00 08']); sc.emit(pkt(121, 1.2)); assert.equal(gear.read().w, 121); // 앱의 0은 zero.js가 맡고, 여기서는 눈금 그대로다
assert.deepEqual(gear.fetch(), [120, 121]); assert.deepEqual(gear.fetch(), []); for (let i = 0; i < 300; i++) sc.emit(pkt(i, 0)); assert.equal(gear.box.length, 100); assert.equal(gear.fetch()[99], 299); // 화면이 멈춰 있던 동안의 것은 마지막 100개만
em.drop(); assert.equal(gear.em.status, 'retry'); await new Promise(r => setTimeout(r, 900)); assert.equal(gear.em.status, 'on'); assert.equal(gear.em.drops, 1);
console.log('ok 두 기기 동시 연결·영점·재연결(가짜 기기)'); n++;
// 꺼졌다 켜지고, 조용해지고, 직접 끊는 기기. off: 꺼져 있어 연결이 안 됨
const thing = (name, def, id = name) => { const d = fake(name, def), up = d.gatt.connect; let on = false; Object.assign(d, { id, off: false, tries: 0 }); Object.defineProperty(d, 'linked', { get: () => on });
  d.gatt.connect = async () => { d.tries++; if (d.off) throw new Error('off'); on = true; return up(); }; d.gatt.disconnect = () => { if (on) { on = false; setTimeout(d.drop, 0); } }; d.die = () => { d.off = true; if (on) { on = false; d.drop(); } }; return d; };
const nap = ms => new Promise(r => setTimeout(r, ms)), wrap = async (name, f) => { await f(); console.log('ok ' + name); n++; };
await Promise.all([
  wrap('껐다 켠 저울을 스스로 다시 찾는다', async () => {
    const g = new Gear(), d = thing('BOOKOO_SC', SCALE); await g.attach(d); d.die(); assert.equal(g.scale.status, 'retry'); await nap(700); assert.equal(g.scale.status, 'retry');
    g.scale.status = 'off'; const t = d.tries; await g.look(); assert.equal(g.scale.status, 'off'); assert.equal(d.tries, t + 1); d.off = false; await g.look(); assert.equal(g.scale.status, 'on'); await g.look(); assert.equal(d.tries, t + 2); // 연결돼 있으면 건드리지 않는다
  }),
  wrap('직접 끊은 기기는 다시 누를 때까지 잇지 않는다', async () => {
    const g = new Gear(), d = thing('BOOKOO_EM', EM); await g.attach(d); await g.disconnect('em'); assert.equal(d.linked, false); await nap(700); assert.equal(g.em.status, 'off'); assert.equal(g.em.drops, 0); await g.look(); assert.equal(g.em.status, 'off');
    assert.deepEqual(d.wrote.slice(-1), ['02 0c 00 00 00 00 0e']); await g.attach(d); assert.equal(g.em.status, 'on'); d.die(); d.off = false; await nap(700); assert.equal(g.em.status, 'on');
  }),
  wrap('다시 잇는 중에 직접 끊으면 그만둔다', async () => { const g = new Gear(), d = thing('BOOKOO_SC', SCALE); await g.attach(d); d.die(); d.off = false; await g.disconnect('scale'); await nap(700); assert.equal(g.scale.status, 'off'); assert.equal(d.linked, false); }),
  wrap('신호가 멈춘 압력계를 깨우고, 안 되면 다시 잇는다', async () => {
    const g = new Gear(), d = thing('BOOKOO_EM', EM); await g.attach(d); const from = Date.now(); for (let i = 0; i < 6; i++) g.pulse(from + 1000 * i); assert.ok(d.wrote.length >= 2 && d.wrote.every(x => x === '02 0c 01 00 00 00 0f'), d.wrote.join());
    for (let i = 6; i < 14; i++) g.pulse(from + 1000 * i); assert.equal(g.em.status, 'retry'); assert.equal(g.em.drops, 1); await nap(700); assert.equal(g.em.status, 'on'); assert.equal(d.linked, true);
  }),
  wrap('같은 기기는 한 번만, 새로 고른 기기는 바꿔 잇는다', async () => {
    const g = new Gear(), a = thing('BOOKOO_SC', SCALE, 's1'), again = thing('BOOKOO_SC', SCALE, 's1'), other = thing('BOOKOO_SC 2', SCALE, 's2'); await g.attach(a); g.know(again, null); assert.equal(g.devices.size, 1);
    await g.attach(other); assert.equal(g.scale.device, other); assert.equal(a.linked, false); await nap(700); assert.equal(g.scale.device, other); assert.equal(g.scale.status, 'on'); await g.look(); assert.equal(g.scale.device, other);
    const t = thing('이어폰', { svc: 'x' }); await assert.rejects(g.attach(t)); assert.equal(t.linked, false); assert.equal(g.scale.status, 'on');
  }),
]);
// 원두를 나라별로 묶기
const bn = await import('../js/beans.js');
ok('상품명에서 나라 읽기', () => {
  const T = { 에티오피아: ['[커넥츠커피] 에티오피아 알로 타미루 파피초 미니 74158 내추럴', '예가체프 코케 허니', '구지 우라가 내추럴', '하라 롱베리', 'Ethiopia Guji Natural', '게샤 빌리지 오마'], 콜롬비아: ['콜롬비아 우일라 핑크버번', '컬럼비아 수프리모', '엘파라이소 리치'], 케냐: ['케냐 AA 키린야가', 'Kenya Nyeri AB'], 브라질: ['브라질 세하도 NY2', '산토스 NY2'], 코스타리카: ['Costa Rica Tarrazu Honey', '코스타 리카 센트럴 밸리'], 인도네시아: ['수마트라 만델링', '가요 마운틴'], 인도: ['인도 몬순 말라바', 'Indian Monsooned Malabar'], 하와이: ['하와이 코나 엑스트라 팬시', '코나커피 원두'],
    블렌드: ['시그니처 블렌드', '에티오피아 콜롬비아 5:5', '인도네시아 인도 5:5', 'Blend No.7'], '': ['하우스 에스프레소', '딸기잼', '하라주쿠 로스터스 다크', '알로하 다크', '가요계 다크', '콜드브루용', ''] };
  for (const [want, names] of Object.entries(T)) for (const name of names) assert.equal(bn.guessOrigin(name), want, name);
  assert.equal(bn.originOf({ name: '하우스' }), '기타'); assert.equal(bn.originOf({ name: '케냐 AA', origin: '블렌드' }), '블렌드');
});
ok('원두 순서: 고정한 것, 최근에 쓴 나라, 최근에 쓴 원두, 다 마신 것은 따로', () => {
  const B = [{ id: 'a', name: '케냐 AA', at: 10 }, { id: 'b', name: '에티오피아 1', at: 20 }, { id: 'c', name: '에티오피아 2', at: 5 }, { id: 'd', name: '콜롬비아', at: 1, pin: true }, { id: 'e', name: '브라질', done: true, at: 100 }, { id: 'f', name: '무명', at: 2 }];
  const { groups, done } = bn.groupBeans(B, id => ({ c: 50, a: 30 })[id]); assert.deepEqual(groups.map(g => g.name + ' ' + g.beans.map(b => b.id).join('')), ['고정 d', '에티오피아 cb', '케냐 a', '기타 f']); assert.deepEqual(done.map(b => b.id), ['e']);
  near(bn.bornAt({ id: store.uid() }), Date.now(), 5000); assert.equal(bn.bornAt({ id: 'ex-bean' }), 0); assert.deepEqual(bn.groupBeans([]).groups, []);
});

// 저장: 자리가 모자랄 때, 읽을 수 없을 때, 불러오다 실패할 때
ok('저장 공간이 차면 오래된 곡선만 간단히 줄인다', () => {
  const real = globalThis.localStorage, m = new Map(); let room = Infinity; globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => { if (v.length > room) throw new Error('quota'); m.set(k, v); } };
  const d = store.load(), one = d.shots[0]; d.shots = Array.from({ length: 50 }, (_, i) => ({ ...one, id: 's' + i, at: 1e12 - i * 1e6, data: JSON.parse(JSON.stringify(one.data)) })); const n = one.data.t.length;
  assert.equal(store.save(), true); room = m.get('flair-shot-notes-1').length - 100; assert.equal(store.save(), 'thin');
  assert.equal(d.shots[29].data.t.length, n); const o = d.shots[30].data; assert.ok(o.t.length < n / 3 && o.t.length === o.p.length && o.w.length === o.t.length); assert.equal(o.t.at(-1), one.data.t.at(-1)); assert.ok(Math.abs(analyze(d.shots[30]).avgP - analyze(d.shots[0]).avgP) < 0.15);
  room = 100; assert.equal(store.save(), false); const was = store.dump(); assert.equal(store.restore(was), false); assert.equal(store.dump(), was); room = Infinity;
  assert.throws(() => store.restore('{"v":2}')); assert.throws(() => store.restore('엉뚱한 글')); assert.equal(store.dump(), was);
  // 깨진 내용은 새 기록으로 덮어쓰기 전에 따로 남긴다
  m.set('flair-shot-notes-1', '{"v":1,"shots":['); store.load(); assert.equal(store.broken, true); assert.equal(m.get('flair-shot-notes-1-broken'), '{"v":1,"shots":['); assert.equal(store.db.shots.length, 3); m.clear(); store.load(); assert.equal(store.broken, false);
  globalThis.localStorage = real; store.load();
});
ok('첫 방울은 시작할 때의 눈금에서부터 센다', () => {
  const s = mk(), base = analyze(s).firstDrop, up = d => ({ ...s, data: { ...s.data, w: s.data.w.map(d) } });
  assert.equal(analyze(up(w => w + 0.8)).firstDrop, base); assert.equal(analyze(up(w => w - 1.2)).firstDrop, base); assert.equal(analyze(up((w, i) => (i === 10 ? 3 : w))).firstDrop, base);
});
ok('도징 제안은 저울로 잰 무게가 아니라 목표에서 시작한다', () => {
  const s = { ...norm, setup: { ...norm.setup, dose: 17.6, aim: 18 }, taste: { balance: -2, spurt: 2, overall: 2 } }; assert.equal(advise(s, [s, s], g).apply.setup.dose, 17.5);
  assert.equal(ai.toAdvice({ field: 'dose', value: 18.5 }, s).detail, '18g → 18.5g'); assert.equal(ai.toAdvice({ field: 'dose', value: 18 }, s), null);
  assert.equal(cd.decode(cd.encode({ focus: { ...s, at: Date.now() }, shots: [] }, cd.ASKS[0])).dose, 18);
});
ok('제안하는 물 온도는 80~100℃를 벗어나지 않는다', () => { for (const water of [80, 88, 94, 97, 98, 100]) for (const balance of [-2, -1, 1, 2]) for (const endT of [28, 40]) { const x = advise({ ...norm, endT, setup: { ...norm.setup, water }, taste: { balance, spurt: 0, overall: 3 } }, [], g).apply; if (x.setup && x.setup.water != null) assert.ok(x.setup.water >= 80 && x.setup.water <= 100, `${water} → ${x.setup.water}`); } });
ok('맛을 고르지 않은 낮은 점수에는 시간이 크게 다를 때만 제안한다', () => {
  const low = (endT, more = {}) => advise({ ...norm, endT, taste: { overall: 2, spurt: 0, ...more } }, [], g); assert.equal(low(norm.recipe.total).wait, true); assert.equal(low(norm.recipe.total, { aroma: 1 }).wait, true);
  assert.match(low(14).title, /곱게/); assert.match(low(45).title, /굵게/); assert.ok(low(norm.recipe.total, { balance: 0 }).apply.recipe);
});
ok('무엇을 넣어도 제안은 지금과 다른 값이고 말이 되는 범위 안이다', () => {
  let x = 42; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647), any = (...a) => a[Math.floor(rnd() * a.length)];
  const some = () => ({ ...norm, endT: any(14, 24, 28, 33, 45), setup: { ...norm.setup, grind: any(2, 4.8, 22), dose: any(16, 18, 20), water: any(80, 88, 94, 98, 100), preheat: any(1, 2, 3) }, recipe: { ...norm.recipe, ramp: any(1, 4, 8, 9, 10, 20), endP: any(4, 6), yield: any(30, 42, 60) }, taste: { overall: any(null, 1, 2, 3, 4, 5), balance: any(null, -2, -1, 0, 1, 2), spurt: any(null, 0, 1, 2), body: any(null, -1, 0, 1), aroma: any(null, 1, 5) } });
  for (let i = 0; i < 4000; i++) {
    const s = some(), r = advise(s, Array.from({ length: any(0, 1, 2, 3) }, some), any(g, { ...g, finer: 'up' })), why = JSON.stringify([s.setup, s.recipe, s.taste, r]); assert.ok(!/undefined|NaN/.test(why), why); if (r.wait) continue;
    for (const [at, o] of Object.entries(r.apply)) if (typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k !== 'total') assert.notEqual(v, s[at][k], why); if (k === 'ramp') assert.ok(v > s[at].ramp, why); if (k === 'water') assert.ok(v >= 80 && v <= 100, why); if (k === 'grind') assert.ok(v >= 0, why); }
  }
});
ok('추출 기록: 레버를 놓자마자 컵을 들어도 그때까지의 무게만 남긴다', () => { for (const lift of [30.7, 30.9, 31.1, 31.5, 32, 33]) { const r = pull(press, pour, { lift }), want = lift > 32.5 ? 42 : 41.2; assert.equal(r.ev, 'start stop done'); assert.ok(r.data.w.every(w => w == null || w > -5), `${lift}: ${Math.min(...r.data.w)}`); near(r.endT, 30.5, 0.4); near(r.finalW, want, 0.7); } });
const { Beat } = await import('../js/beat.js');
ok('저울 값이 늦게 오거나 뭉쳐 와도 빠뜨리지 않고 고른 간격으로 되찾는다', () => {
  // gap초마다 보낸 값이 저마다 늦게(late) 오고, 4초마다 0.4초씩 막혔다가 한꺼번에 온다(jam). cut: 아예 오지 않은 동안. 앱은 0.1초마다 들여다본다
  const go = (gap, late, jam, cut = [0, 0]) => {
    const b = new Beat(), out = [], mail = []; let k = 0, shut = 0, was = 0;
    for (let i = 1; i < 900; i++) {
      const t = i / 10, l = []; for (; k * gap <= t; k++) if (k * gap <= cut[0] || k * gap >= cut[1]) mail.push([was = Math.max(was, k * gap + Math.abs(noise(late))), k]);
      if (jam && i % 40 === 0) shut = t + 0.4; while (t >= shut && mail.length && mail[0][0] <= t) l.push(mail.shift()[1]); out.push(...b.take(t, l));
    } return { out, b };
  };
  for (const gap of [0.1, 0.12, 0.2, 0.25]) for (const [late, jam] of [[0, false], [0.1, false], [0.15, true]]) {
    const { out, b } = go(gap, late, jam), why = `${gap}초 ${late} ${jam}`, steps = out.slice(1).map((x, i) => x[0] - out[i][0]).slice(40); near(b.gap, gap, 0.012, why);
    out.forEach(([, w], i) => assert.equal(w, i, why)); assert.ok(Math.min(...steps) > gap * 0.35 && Math.max(...steps) < gap * 1.6, `${why}: ${Math.min(...steps)}~${Math.max(...steps)}`); assert.ok(out.slice(40).every(([t, w]) => t - w * gap > -0.12 && t - w * gap < 0.4), why);
  }
  const fast = go(0.05, 0.05, true).out.slice(60); assert.ok(fast.every((x, i) => !i || x[0] - fast[i - 1][0] > 0.03 && x[1] > fast[i - 1][1])); near(fast.length / (fast[fast.length - 1][0] - fast[0][0]), 10, 1.5); // 자주 보내는 저울은 0.1초쯤마다 하나로 솎는다
  const { out } = go(0.1, 0.1, false, [30, 33]); assert.ok(out.every(([t, w], i) => (!i || t > out[i - 1][0]) && (w < 30 || Math.abs(t - w / 10) < 0.4))); // 3초 끊겼다 이어져도 시각이 밀리지 않는다
});
const { Trace, pack, unpack, TICK, BEAT } = await import('../js/trace.js'), { replay } = await import('../tools/replay.mjs');
ok('받은 신호 남기기: 줄여 적어도 그대로 돌아오고, 마지막 5분과 네 번만 둔다', () => {
  const same = (a, b, unit) => { assert.equal(a.length, b.length); a.forEach((r, i) => r.forEach((m, k) => (m == null ? assert.equal(b[i][k], null) : assert.ok(Math.abs(m - b[i][k]) <= 0.51 / unit[k], `${i}: ${m} ≠ ${b[i][k]}`)))); };
  let t = 0; const rows = Array.from({ length: 1500 }, (_, i) => [(t += i === 700 ? 42 : 0.1 + noise(0.01)), i % 97 < 20 ? null : Math.abs(noise(9)), i % 300 > 250 ? null : 0, i % 53 < 8 ? -1 : i % 4]); same(rows, unpack(pack(rows, TICK), TICK), TICK);
  const list = rows.map(([t], i) => [t - 0.03, i % 2 ? 0 : noise(600)]); same(list, unpack(pack(list, BEAT), BEAT), BEAT); assert.deepEqual(unpack(pack([], BEAT), BEAT), []);
  const tr = new Trace(); for (let i = 0; i < 100; i++) tr.add(i / 10, { p: 0.1, f: 0, w: 0.2 }, 'cup', [[i / 10, 0.2]]); assert.equal(tr.read(), null); // 아무 일도 없었다
  // 한 번에 두 개가 오거나 하나도 오지 않은 때가 섞여 있고, 끊긴 동안도 있다
  for (let i = 0; i < 4000; i++) { if (i === 3500) tr.tap('seq-skip'); tr.add(10 + i / 10, { p: 0.1, f: 0, w: i % 500 < 10 ? null : i / 10 }, i < 500 ? 'beans' : i < 3000 ? 'pf' : 'glass', i % 3 === 0 ? [] : i % 3 === 1 ? [[10 + i / 10, i / 10]] : [[9.95 + i / 10, i / 10 - 0.05], [10 + i / 10, i / 10]]); }
  const x = tr.read({ goal: 42 }), back = unpack(x.rows, TICK), beats = unpack(x.beats, BEAT); assert.equal(back.length, 3000); assert.deepEqual(x.marks, [[0, 'pf'], [2000, 'glass'], [2500, '@seq-skip']]); near(back[2000][0], 200, 0.01); near(beats[beats.length - 1][1], 399.8, 0.11);
  let k = 0; for (const [t, , , m] of back) for (let j = 0; j < m; j++) near(beats[k++][0], t, 0.06); assert.equal(beats.length, k); assert.ok(x.rows.length + x.beats.length < 32000, `${x.rows.length + x.beats.length}자`);
  for (let i = 0; i < 6; i++) store.keepRaw({ ...x, id: i }); store.keepRaw({ ...x, id: 5, goal: 40 }); assert.deepEqual(store.raws().map(r => [r.id, r.goal]), [[5, 40], [4, 42], [3, 42], [2, 42]]);
});
ok('받은 신호는 백업 파일에만 담기고, 자리가 모자라면 기록보다 먼저 지운다', () => {
  store.load(); assert.equal(JSON.parse(store.dump()).raw, undefined); const file = store.dump(true); assert.equal(JSON.parse(file).raw.length, 4); assert.equal(store.restore(file), true); assert.equal(JSON.parse(box).raw, undefined);
  for (let i = 0; i < 40; i++) store.db.shots.push({ ...store.db.shots[0], id: 'm' + i, data: { ...store.db.shots[0].data } }); const size = JSON.stringify(store.db).length; full = size + 100; assert.equal(store.save(), true); assert.equal(store.raws().length, 0); assert.equal(JSON.stringify(store.db).length, size);
  full -= 5000; store.db.memo = 'x'.repeat(4000); assert.equal(store.save(), 'thin'); full = Infinity; box = null; store.load();
});
ok('남긴 신호를 다시 흘리면 그때와 같은 기록이 나온다', () => {
  for (const o of [{}, { ready: null, cup: 180 }, { lose: [14, 17] }, { lift: 32 }, { load: [[15, 40], [16.5, 0]] }]) {
    const { feed } = Recorder.prototype, tr = new Trace(), old = []; Recorder.prototype.feed = function (t, s, x) { tr.add(t, s, this.mode, [[t, s.w]]); old.push([t, s.p, s.f, s.w, 0]); return feed.call(this, t, s, x); };
    let r; try { r = pull(press, pour, o); } finally { Recorder.prototype.feed = feed; } const raw = JSON.parse(JSON.stringify(tr.read({ auto: true, goal: 42 }))), why = JSON.stringify(o);
    // 한 줄에 저울 값이 하나씩 들어 있던 예전 모양도 읽는다
    for (const x of [replay(raw), replay({ ...raw, rows: pack(old, [100, 100, 100, 100, 10]), beats: undefined })]) { const [one] = x.shots; assert.equal(x.shots.length, 1, why); near(one.from - 6, r.from, 0.11); near(one.endT, r.endT, 0.11); near(one.finalW, r.finalW, 0.21); assert.equal(one.worth, true); }
  }
});
const { cost, won, bills, alike } = await import('../js/cost.js');
ok('한 잔 값과 100g 값, 같은 원두를 산 기록', () => {
  assert.deepEqual(cost({ price: 24000, size: 200 }, 18), { price: 24000, size: 200, per100: 12000, cup: 2160 }); near(cost({ price: 24000, size: 203.4, bought: 200 }, 18).cup, 2160, 0.01); // 저울로 잰 무게가 아니라 봉투에 적힌 양으로
  for (const x of [null, {}, { price: 24000 }, { size: 200 }, { price: 0, size: 200 }, { price: 'x', size: 200 }]) assert.equal(cost(x), null); assert.deepEqual([won(2074), won(24000), won(1234567), won(90)], ['2,070', '24,000', '1,234,570', '90']);
  assert.ok(alike({ name: '타미루 파피초 내추럴' }, { name: '타미루파피초 네추럴' })); assert.ok(alike({ name: '돈 카주 애너로빅 내추럴' }, { name: '돈 카주 무산소 내추럴' })); assert.ok(!alike({ name: '타미루 파피초 내추럴' }, { name: '타미루 칠라카 내추럴' })); assert.ok(!alike({ name: '' }, { name: '' }));
  const a = { id: 'a', name: '타미루 파피초 내추럴', roaster: '가', price: 23000, size: 200, past: [{ price: 21000, size: 200, roast: '2026-10-02' }, { size: 200 }] }, l = [a, { id: 'b', name: '타미루 파피초 네추럴', roaster: '나', price: 9500, size: 100, done: true }, { id: 'c', name: '다른 원두', price: 100, size: 200 }, { id: 'd', name: a.name, price: 1000, size: 200, example: true }];
  assert.deepEqual(bills(a, l).map(x => [x.roaster, x.per100, x.now]), [['나', 9500, false], ['가', 10500, false], ['가', 11500, true]]);
});
const art = await import('../js/art.js'), { SHAPES } = await import('../js/shapes.js'), { NAMES } = await import('../js/taste.js'), { Pour } = await import('../js/pour.js'), bns = await import('../js/beans.js'), disk = (await import('node:fs'));
ok('컵노트마다 그릴 재료가 있고, 재료마다 사진이 있다', () => {
  for (const x of NAMES) assert.ok(art.foods([x]).length, x); const have = disk.readdirSync(new URL('../art/', import.meta.url)).map(f => f.replace('.webp', '')).sort(); assert.deepEqual(have, Object.keys(SHAPES).sort());
  assert.deepEqual(art.bands({ cup: '딸기, 토마토, 레몬 자스민' }).map(x => x.what), ['strawberry', 'lemon', 'jasmine']); assert.deepEqual(art.bands({ cup: '체리, 블랙체리, 체리 콜라' }).map(x => x.what).length, new Set(art.bands({ cup: '체리, 블랙체리, 체리 콜라' }).map(x => x.what)).size); assert.deepEqual(art.bands({ cup: '' }).map(x => x.what), ['bean']); assert.ok(!art.bands({ name: '케냐 AA', cup: '' }).some(x => x.what === 'bean')); // 첫 화면의 띠: 향마다 다른 사진 하나
  const look = (cup, o = {}) => art.traits({ id: 'a', name: '', cup, ...o }).map(x => x.what[0]).join(' '); assert.equal(look('럼 레이즌, 포도 사탕, 자두, 카카오닙스'), 'raisin barrel grape plum nibs'); assert.equal(look('grapefruit / Pineapple'), 'grapefruit pineapple'); assert.equal(look('유자차, 청포도'), 'yuja blacktea grape'); assert.equal(look('트로피칼 프루트'), 'pineapple');
  assert.equal(look('건과일, 넛맥, 로즈마리, 캐슈넛'), 'fig clove mint almond'); assert.equal(look('포도 젤리, 시럽'), 'grape caramel'); assert.equal(look(''), 'bean'); assert.equal(look('뭔지 모를 맛'), 'bean'); assert.match(look('', { name: '케냐 AA' }), /^currant .*bean$/);
});
ok('그림은 원두마다 정해져 있고 판을 고르게 채운다', () => {
  const cups = ['딸기, 자두, 꿀', '초콜릿', '레몬, 자스민', '리치, 장미, 와인, 유자, 복숭아', '', '바닐라, 정향']; let slow = 0;
  for (let i = 0; i < 60; i++) { const b = { id: 'b' + i, name: '', cup: cups[i % 6] }, t = performance.now(), l = art.stack(b, 250, 510); slow = Math.max(slow, i > 5 ? performance.now() - t : 0); assert.deepEqual(art.stack({ ...b }, 250, 510), l); assert.notDeepEqual(art.stack({ ...b, art: 1 }, 250, 510), l);
    assert.ok(l.length >= 4 && l.length < 24, `${b.cup} ${l.length}`); for (const o of l) assert.ok(o.x > -90 && o.x < 340 && o.y > -90 && o.y < 600 && o.d > 25 && o.d < 480, JSON.stringify(o));
    for (const { what } of art.traits(b).slice(0, 3)) assert.ok(l.some(o => what.includes(o.name)), `${b.cup}: ${what}`); // 적힌 향은 하나씩이라도 나온다
  } console.log('   한 장 자리 잡기', Math.round(slow), 'ms');
});
ok('판매처에서 읽은 원두를 주소에 담았다가 그대로 꺼낸다', () => {
  const x = { name: '돈 카주 무산소 내추럴', title: '코스타리카 하시엔다 “돈 카주” & 100%', roaster: '어느 로스터리', level: '약배전', cup: '럼 레이즌, 자두', origin: '코스타리카', sizes: [100, 200], prices: [10500, null], roast: '2026-12-28', url: 'https://example.com/a?b=1' }, link = bns.packBean(x);
  assert.match(link, /^#bean-[\w-]+$/); assert.deepEqual(bns.readBean('https://a.b/' + link + ' 이거예요'), x); assert.deepEqual(bns.readBean(bns.packBean({ name: '게샤' })), { name: '게샤', title: '', roaster: '', level: '', cup: '', origin: '', sizes: [], prices: [], roast: '', url: '' });
  const bad = bns.readBean(bns.packBean({ name: 'x', level: '센 불', origin: '화성', sizes: [-1, 'a', 9e9], roast: '어제', url: 'javascript:alert(1)' })); assert.deepEqual([bad.level, bad.origin, bad.sizes, bad.roast, bad.url], ['', '', [], '', '']); assert.equal(bns.readBean(link.slice(0, 60)), false); assert.equal(bns.readBean('#bean-@@'), null); assert.equal(bns.readBean('원두 이름'), null); assert.equal(bns.readBean(bns.packBean({ roaster: 'x' })), false);
  const mine = [{ id: 'a', name: '돈카주 무산소 내추럴', roaster: '' }, { id: 'b', name: '다른 것', url: x.url }]; assert.equal(bns.sameBean({ ...x, url: '' }, mine).id, 'a'); assert.equal(bns.sameBean({ ...x, name: '새 이름' }, mine).id, 'b'); assert.equal(bns.sameBean({ name: '없는 것' }, mine), null);
  const { groups } = bns.groupBeans([{ id: 'p', name: '케냐', pin: true }, { id: 'w', name: '파나마', wait: true }, { id: 'd', name: '페루', done: true, wait: true }]); assert.deepEqual(groups.map(g => g.name), ['오는 중', '고정']);
});
ok('받은 원두 재기: 용기 무게를 빼고, 나눠 담으면 더한다', () => {
  const p = new Pour(), hold = (g, s = 1) => { let e = null; for (let t = 0; t <= s + 0.01; t += 0.1) e = p.feed(g, t) || e; return e; }, seen = () => [p.step, p.g];
  assert.equal(hold(0), null); assert.equal(hold(1.2), null); assert.equal(hold(60), 'zero'); assert.deepEqual(seen(), ['pour', null]); hold(0); assert.deepEqual(seen(), ['cup', null]); // 담기 전에 다른 용기로 바꿨다
  assert.equal(hold(85.3), 'zero'); for (let g = 90; g < 280; g += 9) p.feed(g, 0); assert.equal(p.g, null); assert.equal(hold(283.9), 'set'); assert.equal(p.g, 198.6); hold(280); assert.equal(p.g, 194.7); hold(283.9); hold(0); assert.equal(p.g, 198.6); hold(283.9); assert.equal(p.g, 198.6); // 들었다 놓아도 그대로
  hold(0); assert.equal(hold(85.3), 'zero'); assert.equal(p.g, 198.6); hold(105.4); assert.equal(p.g, 218.7); hold(0); hold(85.3); hold(0); assert.equal(p.g, 218.7); p.again(); assert.deepEqual(seen(), ['cup', null]);
  hold(120); assert.equal(hold(40), 'zero'); hold(140); assert.equal(p.g, 100);
});
ok('평가 견주기: 켰다가 끈 것은 적지 않은 것과 같다', () => {
  assert.ok(ts.blank({ notes: [], memo: ' ', lv: {}, feel: [], overall: null })); assert.ok(ts.blank(undefined)); assert.ok(!ts.blank({ spurt: 0 })); assert.ok(!ts.blank({ body: 0 }));
  assert.ok(ts.sameTaste({ overall: 4, notes: ['딸기', '꿀'], lv: { 딸기: 2, 꿀: 1 }, memo: 'a' }, { memo: 'a', overall: 4, balance: null, notes: ['꿀', '딸기'], lv: { 꿀: 1, 딸기: 2 }, feel: [] })); assert.ok(!ts.sameTaste({ notes: ['딸기'], lv: { 딸기: 2 } }, { notes: ['딸기'], lv: { 딸기: 3 } }));
});
ok('도구 주소: 그대로 돌아오고, 이미 있는 것은 이름과 스펙만 바꾼다', () => {
  const L = [{ kind: 'basket', name: '플레어58 기본 18g', spec: '58mm', like: 'flat' }, { kind: 'pf', name: '기본 포터필터', like: 'flat' }, { kind: 'pf', name: '새 포터필터', like: 'x' }, { kind: 'basket', name: '좁은 18g', wide: true }, { kind: 'tool', name: '퍽스크린', spec: '0.8mm' }], got = kt.readKit('https://a.b/' + kt.packKit(L));
  assert.deepEqual(got.map(x => [x.kind, x.name, x.spec, x.wide, x.like]), L.map(x => [x.kind, x.name, x.spec || '', !!x.wide, x.like || ''])); for (const x of ['#gear-', '#gear-x', kt.packKit([]), '#gear-' + btoa('{"k":"z","n":"a"}')]) assert.ok(!kt.readKit(x)); assert.equal(kt.readKit('#bean-x'), null);
  let i = 0; const uid = () => 'n' + i++, db = { baskets: [{ id: 'convex', name: '가', convex: true }, { id: 'flat', name: '일반 18g', g: 21 }], kit: { pf: [{ id: 'p1', name: '포터필터 1', basketId: 'convex', g: 500 }, { id: 'p2', name: '포터필터 2', basketId: 'flat', g: 510 }], tools: [], cups: [] } };
  const ids = kt.matchKit(db, got); assert.deepEqual(ids, ['flat', 'p2', 'p1', '', '']); kt.addKit(db, got, ids, uid); assert.deepEqual(db.baskets[1], { id: 'flat', name: '플레어58 기본 18g', g: 21, spec: '58mm' }); assert.deepEqual([db.kit.pf[1].name, db.kit.pf[1].g, db.kit.pf.length, db.baskets[2].convex, db.kit.tools.length], ['기본 포터필터', 510, 2, true, 1]);
  const again = kt.matchKit(db, got); assert.ok(again.every(Boolean)); kt.addKit(db, got, again, uid); assert.deepEqual([db.baskets.length, db.kit.pf.length, db.kit.tools.length], [3, 2, 1]);
});
const { readShot } = await import('../js/read.js');
ok('추출 양상: 목표와 견주어 가장 눈에 띄는 것을 말하고, 저장한 맛과 잇는다', () => {
  const s = (k, taste, o = {}) => ({ recipe: RECIPES[0], setup: { dose: 18 }, taste, ...simShot(RECIPES[0], { seed: 3, k, ...o }) }), off = x => x.rows.filter(r => r.off).map(r => r.k);
  for (const r of RECIPES) for (const seed of [1, 2, 3, 4, 5]) { const x = readShot({ recipe: r, setup: { dose: 18 }, taste: {}, ...simShot(r, { seed, k: 1 }) }); assert.equal(x.say, '처음부터 끝까지 고르게 흘렀어요', r.name + seed + x.say); assert.equal(x.tie, ''); }
  const fast = readShot(s(0.6, { balance: -1 })), slow = readShot(s(1.6, { balance: 1 })); assert.match(fast.say, /초 빨리 흘렀어요/); assert.match(fast.tie, /신맛/); assert.deepEqual(off(fast), ['흐름', '마무리']); assert.match(slow.say, /오래 걸렸어요/); assert.match(slow.tie, /쓴맛/);
  assert.match(readShot(s(1, { overall: 5, balance: 0 })).tie, /기준/); assert.equal(readShot(s(0.6, { overall: 5, balance: 0 })).tie, ''); // 빨리 끝난 샷은 맛있어도 기준으로 삼으라고 하지 않는다
  const shaky = s(1, {}); shaky.data.p = shaky.data.p.map((p, i) => (p > 4 ? p + (i % 10 < 5 ? 1 : -1) : p)); assert.equal(readShot(shaky).say, '누르는 압력이 흔들렸어요');
  const full = s(1, {}), none = full.data.t.map(() => null); assert.deepEqual(readShot({ ...full, data: { ...full.data, p: none } }).rows.map(r => r.k), ['흐름', '마무리']); assert.deepEqual(readShot({ ...full, finalW: null, data: { ...full.data, f: none, w: none } }).rows.map(r => r.k), ['적시기', '압력', '마무리']); assert.equal(readShot({ ...full, data: { t: full.data.t, p: none, f: none, w: none } }), null);
});
ok('이어서 묻는 질문에는 앞서 드린 제안을 함께 싣고, 새 분석에는 싣지 않는다', () => {
  const s = { ...mk({}, { overall: 3, balance: -1, notes: [], memo: '끝이 시고 물총이 왼쪽에서 조금 튀었다' }), id: 'x', at: Date.now() };
  for (const last of [['grind', 4.6], ['water', 96], ['yield', 46], ['endP', 4.5]]) { const h = cd.encode({ focus: s, shots: [s], last }, '물 온도는 그대로 둘까요?'), d = cd.decode(h); assert.ok(h.length - 1 <= 124); assert.deepEqual(d.last, last); assert.equal(d.q, '물 온도는 그대로 둘까요?'); assert.match(cd.tell(d), /앞서 드린 제안/); }
  assert.equal(cd.decode(cd.encode({ focus: s, shots: [s], last: ['grind', 4.6] }, cd.ASKS[0])).last, undefined); assert.equal(cd.decode(cd.encode({ focus: s, shots: [s] }, '왜요?')).last, undefined);
});
const { stamp, plain } = await import('../tools/stamp.mjs'), html = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok('올리는 파일의 이름표가 내용과 맞다 (node tools/stamp.mjs)', () => { assert.equal(stamp(html), html, 'node tools/stamp.mjs를 실행하세요'); assert.ok(!/\?v=|importmap|data-build/.test(plain(html))); });
console.log(`\n${n}개 통과`);
