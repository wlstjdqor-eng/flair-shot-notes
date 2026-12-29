import assert from 'node:assert/strict';
import { parseScale, parseEM, CMD, hex, withSum, Gear, SCALE, EM } from '../js/ble.js';
import { RECIPES, simShot, analyze, advise, guideP } from '../js/coach.js';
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
ok('목표 압력 곡선', () => { assert.equal(guideP(RECIPES[0], 5), 2); assert.equal(guideP(RECIPES[0], 10), 4); assert.equal(guideP(RECIPES[0], 20), 6); });

// 첫 버전에서 저장한 데이터가 그대로 열리고, 임시 분쇄도만 실제 눈금으로 바뀌는지
let box = null; globalThis.localStorage = { getItem: () => box, setItem: (_, v) => (box = v) };
const store = await import('../js/store.js');
ok('새로 열면 도무스 4.8, 한 단계 0.2', () => { const d = store.load(); assert.equal(d.setup.grind, 4.8); assert.equal(d.grinders[0].step, 0.2); });
ok('이전 저장 데이터 옮기기', () => {
  const old = JSON.parse(store.dump()); delete old.scale; old.grinders[0].step = 1; old.setup.grind = 12; old.shots.forEach(s => (s.setup.grind = 12)); old.shots.push({ ...old.shots[0], id: 'mine', example: undefined, setup: { ...old.shots[0].setup, grind: 12 } });
  box = JSON.stringify(old); const d = store.load(); assert.equal(d.setup.grind, 4.8); assert.equal(d.shots[0].setup.grind, 4.8); assert.equal(d.shots.at(-1).setup.grind, 12); assert.equal(d.shots.length, 4);
  old.setup.grind = 5; old.grinders[0].step = 0.5; box = JSON.stringify(old); const e = store.load(); assert.equal(e.setup.grind, 5); assert.equal(e.grinders[0].step, 0.5);
});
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
ok('Claude에게 보내는 기록', () => { const n = { bean: () => '원두', basket: () => '일반', grinder: () => '도무스' }, d = ai.context({ focus: store.db.shots[0], shots: store.db.shots, bean: store.db.beans[0], grinder: store.db.grinders[0], names: n }); assert.ok(d.includes('물 98℃') && d.includes('[예시]') && !/undefined|NaN/.test(d), d); console.log('   기록 길이', d.length, '자'); });
ok('대화는 사용자 말로 시작하고 기록은 마지막에만', () => { const t = ai.turns([{ role: 'assistant', text: 'x' }, { role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }, { role: 'user', text: 'c' }], 'DATA'); assert.deepEqual(t, [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'DATA\n\nc' }]); });

ok('Claude 앱에서 복사해 온 답', () => {
  const g = ai.parsePasted;
  assert.deepEqual(g('시간은 괜찮아요.\n\n[적용] 물 온도=96'), { text: '시간은 괜찮아요.', change: { field: 'water', value: 96 } });
  assert.deepEqual(g('좋아요.\n**[적용] 분쇄도 = 4.6**').change, { field: 'grind', value: 4.6 });
  assert.deepEqual(g('[적용] 물 온도: 96℃').change, { field: 'water', value: 96 });
  assert.equal(g('a\n[적용] 퍽 준비=WDT 20초').change.value, 'WDT 20초');
  for (const x of ['그냥 답', 'a\n[적용] 없음', 'a\n[적용] 물 온도=200', 'a\n[적용] 분쇄도=4.6에서 4.4', 'a\n[적용] 비밀=1']) assert.equal(g(x).change, null, x);
  assert.throws(() => g('  ')); assert.throws(() => g(ai.forPaste('q', '<추출_데이터>\n</추출_데이터>')));
});
ok('Claude를 여는 주소', () => {
  const n = { bean: () => '원두', basket: () => '아이카페 가변직경 18g', grinder: () => '도무스' }, many = Array.from({ length: 12 }, () => ({ ...store.db.shots[2], taste: { ...store.db.shots[2].taste, memo: '가'.repeat(500) } }));
  const u = ai.claudeLink('끝이 시었어요 & 100%?', { focus: many[0], shots: many, bean: store.db.beans[0], grinder: store.db.grinders[0], names: n }), q = new URL(u).searchParams.get('q');
  assert.ok(u.startsWith('https://claude.ai/new?q=') && u.length <= 6000, String(u.length)); assert.ok(q.includes('끝이 시었어요 & 100%?') && q.includes('이 샷:') && q.includes('[적용]') && !/undefined|NaN/.test(q)); console.log('   주소 길이', u.length, '· 이전 샷', q.split('이전:').length - 1);
});

const rl = await import('../js/relay.js');
{
  const n = { bean: () => '아주 긴 이름의 에티오피아 원두', basket: () => '아이카페 가변직경 18g', grinder: () => '도무스' }, many = Array.from({ length: 12 }, (_, i) => ({ ...store.db.shots[i % 3], id: 'm' + i, at: 1.79e12 - i * 5e7, setup: { ...store.db.shots[i % 3].setup, grind: 4 + i / 10 }, taste: { ...store.db.shots[2].taste, memo: `${i}번째 샷은 끝이 시고 & 향이 100% 좋았어요 +/= ` } }));
  const data = ai.context({ focus: many[0], shots: many, bean: store.db.beans[0], grinder: store.db.grinders[0], names: n }, 6), q = '끝이 시었어요 & 100%? #1 -- 딸기 🍓', z = await rl.pack(data);
  const h = rl.questionHash(z, data, q, '30초 곡선을'), h2 = rl.questionHash('', data, q, '30초 곡선을'), a = await rl.readQuestion(rl.COACH + h), b = await rl.readQuestion(h2);
  const raw = '물을 1% 낮춰요 & 천천히.\n\n[적용] 물 온도=96', back = rl.answerHash(raw), got = await rl.readAnswer(back), none = [await rl.readQuestion('그냥 글'), await rl.readQuestion('#q-zAAA--pBBB'), await rl.readAnswer('#coach')], bad = await rl.readAnswer('#set-p-A-A');
  ok('질문과 답을 주소에 담아 주고받기', () => { for (const x of [h, h2, back]) assert.match(x, /^#[A-Za-z0-9-]+$/); assert.deepEqual(a, { q, look: '30초 곡선을', data }); assert.deepEqual(b, a); assert.equal(got, raw); assert.deepEqual(none, [null, null, null]); assert.equal(bad, ''); assert.equal(data.split('번째 샷').length - 1, 7); assert.ok(h.length < 5000, String(h.length)); console.log('   주소 길이', h.length, '(줄이기 전', h2.length + ')'); });
}
ok('대화 속 제안을 코치 내역으로 옮긴다', () => {
  const o = JSON.parse(store.dump()); o.scale = 3; delete o.advice; o.chat = [{ role: 'user', text: '시어요', shotId: 'ex-2' }, { role: 'assistant', text: '올려요', shotId: 'ex-2', change: { field: 'water', value: 96 } }, { role: 'assistant', text: '없음', shotId: 'ex-2', change: null }, { role: 'assistant', text: 'x', shotId: '지운샷', change: { field: 'water', value: 96 } }];
  const d = store.migrate(o); assert.equal(d.advice.length, 1); assert.deepEqual([d.advice[0].q, d.advice[0].apply, d.advice[0].base.recipe.holdP, d.chat[1].adviceId], ['시어요', { setup: { water: 96 } }, 6, d.advice[0].id]);
});

// 저울 순서: 실제 저울처럼 0.1초마다 무게를 넣는다. zero=true면 저울이 영점 명령을 따른다
const coachMod = await import('../js/coach.js');
const { Follow, grounds } = await import('../js/follow.js');
const scale = (use, start = 0) => {
  const f = new Follow(use), o = { f, t: 0, on: 0, off: -start, ev: [], x: 1 };
  o.sec = (n, load = o.on, how = 'jump') => { const from = o.on, k = Math.round(n * 10);
    for (let i = 1; i <= k; i++) { o.t += 0.1; o.x = (o.x * 16807) % 2147483647; o.on = how === 'pour' ? from + (load - from) * i / k : load; const e = f.feed(o.t, Math.round((o.on - o.off + (o.x / 2147483647 - 0.5) * 0.1) * 10) / 10); if (e) { o.ev.push(e.type + (e.g ?? e.total ?? '')); if (e.type === 'tare' || e.type === 'glass' || e.type === 'zero') { o.sec2(3); o.off = f.tareLoad; f.zeroed(); } } } return o; };
  o.sec2 = n => { o.t += n / 10; }; o.press = () => { o.off = o.on; return o; };
  return o;
};
const near = (a, b, d = 0.2) => assert.ok(Math.abs(a - b) <= d, `${a} ≠ ${b}`);
ok('저울 순서: 컵, 원두, 포터필터, 추출 컵', () => {
  const o = scale().sec(1.5).sec(1.5, 82); assert.equal(o.f.step, 'beans'); o.sec(1, 82 + 11, 'pour').sec(1.2).sec(2, 82 + 18.2, 'pour').sec(1.2); near(o.f.beans, 18.2);
  o.sec(0.3, 112).sec(1.5, 0); assert.equal(o.f.step, 'pf'); near(o.f.beans, 18.2); o.sec(20).sec(1.5, 520); assert.equal(o.f.step, 'lift'); near(o.f.pf, 520); o.sec(1.5, 0); assert.equal(o.f.step, 'glass'); o.sec(1.5, 160); assert.equal(o.f.step, 'ready'); near(o.f.glass, 160);
  assert.equal(o.f.glassGone(0.3), false); o.f.glassGone(-160); assert.equal(o.f.glassGone(-160), true);
});
ok('저울 순서: 저울에서 직접 영점을 눌러도 이어진다', () => { const o = scale().sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1.2).press().sec(1.5).sec(1.5, 0); assert.equal(o.f.step, 'pf'); near(o.f.beans, 18); o.sec(1.5, 520); near(o.f.pf, 520, 0.4); });
ok('저울 순서: 빈 컵을 들었다 놓기, 덜어 내기, 원두 다시 재기', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.2, 0); assert.equal(o.f.step, 'cup'); o.sec(1.5, 100); near(o.f.beans, 18); o.sec(1.2, 99); near(o.f.beans, 17); o.sec(1.2, 0); assert.equal(o.f.step, 'pf');
  o.sec(1.5, 98.7); assert.equal(o.f.step, 'pf'); near(o.f.beans, 17); o.sec(1, 0).sec(1.5, 82); assert.equal(o.f.step, 'beans'); assert.equal(o.f.beans, null); o.sec(1.5, 100.5).sec(1.2, 0); near(o.f.beans, 18.5);
});
ok('저울 순서: 앞 샷의 컵이 남아 있으면 비울 때까지 기다린다', () => { const o = scale({ dose: false, pf: false }).sec(1).sec(1.5, 160); assert.equal(o.f.step, 'ready'); o.on = 202; o.f.reset(true); o.sec(3); assert.equal(o.f.step, 'off'); o.sec(1.5, 0); assert.equal(o.f.step, 'glass'); });
ok('저울 순서: 껐다 켜도 이어진다', () => { const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(1.2, 0); o.t += 30; o.off = 0; o.f.relink(); o.sec(1.5, 0); assert.equal(o.f.step, 'pf'); o.sec(1.5, 520); near(o.f.pf, 520); });
ok('저울 순서: 다른 화면에 다녀와도 컵과 원두를 잃지 않는다', () => { const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100); o.t += 40; o.sec(1.5); assert.equal(o.f.step, 'beans'); near(o.f.beans, 18); near(o.f.load, 100); });
ok('저울 순서: 비우면 저절로 0으로 돌아가 영점을 눌러도 틀어지지 않는다', () => { const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(3, 0); assert.ok(o.ev.includes('zero')); near(o.off, 0); o.press().sec(2); assert.equal(o.f.step, 'pf'); o.sec(1.5, 520); near(o.f.pf, 520); });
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
  const dev = { name, wrote, emit: b => ch.f({ target: { value: new DataView(b.buffer) } }), addEventListener: (e, f) => (listeners[e] = f), drop: () => listeners.gattserverdisconnected(),
    gatt: { disconnect() {}, connect: async () => ({ getPrimaryService: async u => { if (u !== def.svc) throw new Error('none'); return { getCharacteristic: async c => (c === def.cmd ? cmd : ch) }; } }) } };
  return dev;
};
const gear = new Gear(), sc = fake('BOOKOO_SC', SCALE), em = fake('BOOKOO_EM', EM);
assert.equal(await gear.attach(em), 'em'); assert.equal(await gear.attach(sc), 'scale');
assert.deepEqual(em.wrote, ['02 0c 01 00 00 00 0f']);
em.emit(new Uint8Array([2, 0x1b, 0, 0, 2, 0x58, 77, 0, 0, 0])); sc.emit(pkt(120, 1.2));
assert.deepEqual(gear.read(), { p: 6, f: 1.2, w: 120 });
await gear.tare(); assert.deepEqual(sc.wrote, ['03 0a 01 00 00 08']); sc.emit(pkt(121, 1.2)); assert.equal(gear.read().w, 1);
em.drop(); assert.equal(gear.em.status, 'retry'); await new Promise(r => setTimeout(r, 900)); assert.equal(gear.em.status, 'on'); assert.equal(gear.em.drops, 1);
console.log('ok 두 기기 동시 연결·영점·재연결(가짜 기기)'); n++;
console.log(`\n${n}개 통과`);
