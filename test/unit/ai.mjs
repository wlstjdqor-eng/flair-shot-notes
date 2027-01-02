// Claude에게 보내는 글과 받은 답 읽기
import assert from 'node:assert/strict';
import * as ai from '../../js/ai.js';
import * as store from '../../js/store.js';
import { ok, mem } from './common.mjs';

// 예시 기록에서 시작한다
mem.box = null;
store.load();

ok('Claude 답 읽기: 범위 밖 값과 모르는 항목은 버린다', () => {
  assert.deepEqual(ai.parseReply('{"reply":"좋아요","field":"grind","value":"4.6"}'), { text: '좋아요', change: { field: 'grind', value: 4.6 } });
  for (const [f, v] of [
    ['water', '140'],
    ['grind', ''],
    ['constructor', '1'],
    ['none', ''],
    ['preheat', '2.5'],
  ])
    assert.equal(ai.parseReply(JSON.stringify({ reply: 'a', field: f, value: v })).change, null, f);
  assert.throws(() => ai.parseReply('{"reply":'));
});
ok('제안을 다음 샷 설정으로 바꾼다', () => {
  const s = store.db.shots[0];
  assert.deepEqual(ai.toAdvice({ field: 'ramp', value: 6 }, s).apply, { recipe: { ramp: 6 } });
  assert.equal(ai.toAdvice({ field: 'grind', value: s.setup.grind }, s), null);
});
ok('Claude에게 보내는 기록', () => {
  const n = { bean: () => '원두', basket: () => '일반', grinder: () => '도무스' },
    d = ai.context({ focus: store.db.shots[0], shots: store.db.shots, bean: store.db.beans[0], grinder: store.db.grinders[0], names: n });
  assert.ok(d.includes('물 94℃') && d.includes('[예시]') && !/undefined|NaN/.test(d), d);
  console.log('   기록 길이', d.length, '자');
});
ok('대화는 사용자 말로 시작하고 기록은 마지막에만', () => {
  const t = ai.turns(
    [
      { role: 'assistant', text: 'x' },
      { role: 'user', text: 'a' },
      { role: 'assistant', text: 'b' },
      { role: 'user', text: 'c' },
    ],
    'DATA',
  );
  assert.deepEqual(t, [
    { role: 'user', content: 'a' },
    { role: 'assistant', content: 'b' },
    { role: 'user', content: 'DATA\n\nc' },
  ]);
});
ok('Claude의 답 읽기', () => {
  const g = ai.parsePasted;
  assert.deepEqual(g('시간은 괜찮아요.\n\n[적용] 물 온도=96'), { text: '시간은 괜찮아요.', change: { field: 'water', value: 96 } });
  assert.deepEqual(g('좋아요.\n**[적용] 분쇄도 = 4.6**').change, { field: 'grind', value: 4.6 });
  assert.deepEqual(g('[적용] 물 온도: 96℃').change, { field: 'water', value: 96 });
  assert.equal(g('a\n[적용] 퍽 준비=WDT 20초').change.value, 'WDT 20초');
  for (const x of ['그냥 답', 'a\n[적용] 없음', 'a\n[적용] 물 온도=200', 'a\n[적용] 분쇄도=4.6에서 4.4', 'a\n[적용] 비밀=1'])
    assert.equal(g(x).change, null, x);
  assert.throws(() => g('  '));
  assert.equal(g('a\n[적용] 그대로').keep, true);
  for (const x of ['[결', '[결론] 좋은 샷\n[까', '[결론] 좋은 샷\n[적용] 분쇄']) assert.ok(!/\n|\[[까적]|^\[결$/.test(ai.readable(x)), x);
});
ok('이어서 물을 때 앞서 드린 제안을 함께 보낸다', () => {
  const t = ai.turns(
    [
      { role: 'user', text: 'a' },
      { role: 'assistant', text: 'b', change: { field: 'grind', value: 4.6 } },
      { role: 'user', text: 'c' },
    ],
    'D',
  );
  assert.equal(t[1].content, 'b\n[적용] 분쇄도=4.6');
});
