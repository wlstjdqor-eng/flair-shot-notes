// 코치의 답을 항목으로 나누고 카드로 그리기, 코치 창의 추출 표
import assert from 'node:assert/strict';
import { brief, card, rest, split, thread } from '../../js/answer.js';
import { RECIPES, simShot } from '../../js/coach.js';
import { flowSent, readShot } from '../../js/read.js';
import * as cd from '../../js/code.js';
import { ok } from './common.mjs';

const T = '[결론] 빨리 흘러서 덜 녹은 신맛\n[까닭] 물이 빨리 지나갔어요.\n[확인] 28초 안팎인지\n[자세히] 첫 문장이에요.\n둘째 문장이에요.';
ok('답을 항목으로 나눈다. 머리가 조금 달라도 읽는다', () => {
  const x = split(T);
  assert.deepEqual(
    [x.head, x.why, x.check, x.more],
    ['빨리 흘러서 덜 녹은 신맛', '물이 빨리 지나갔어요.', '28초 안팎인지', '첫 문장이에요.\n둘째 문장이에요.'],
  );
  assert.equal(split('**[결론]** 좋은 샷\n- [확인할 것]: 같은 맛인지').check, '같은 맛인지');
  assert.equal(split('**[결론]** 좋은 샷').head, '좋은 샷');
  assert.deepEqual(split('[결론] a\n[계획] 1샷: 분쇄도 4.6으로\n[계획] 물 96℃로\n[계획] 3~4샷: 그대로').plan, [
    ['1샷', '분쇄도 4.6으로'],
    ['2샷', '물 96℃로'],
    ['3~4샷', '그대로'],
  ]);
});
ok('줄글로 받은 예전 답은 그대로 두고, 어디에도 줄 머리가 새지 않는다', () => {
  assert.equal(card('예전에 받은 조언이에요.'), null);
  assert.equal(split('첫째.\n\n둘째.').text, '첫째.\n\n둘째.');
  assert.equal(split('[까닭] 결론 없이 왔어요.').text, '결론 없이 왔어요.');
  assert.equal(brief(T), '빨리 흘러서 덜 녹은 신맛\n물이 빨리 지나갔어요.');
  assert.equal(rest(T), '확인할 것: 28초 안팎인지\n첫 문장이에요.\n둘째 문장이에요.');
  assert.equal(rest('줄글'), '');
  assert.ok(!/\[/.test(card(T)) && card('[결론] <b>x</b>').includes('&lt;b&gt;'));
});
ok('샷 하나의 코칭을 모은다. 대화에서 밀려난 것은 샷과 코치 내역에서 채운다', () => {
  const s = {
      id: 'a',
      coach: [
        { at: 2, text: 'B', q: 'b?' },
        { at: 1, text: 'A', title: '분쇄도 바꾸기', detail: '5 → 4' },
      ],
    },
    db = {
      chat: [
        { role: 'user', text: 'b?', shotId: 'a', at: 2 },
        { role: 'assistant', text: 'B', shotId: 'a', at: 2 },
        { role: 'assistant', text: 'X', shotId: 'z', at: 2 },
      ],
      advice: [
        { id: '1', shotId: 'a', text: 'A', q: 'a?', at: 1 },
        { id: '2', shotId: 'z', text: 'X', at: 2 },
        { id: '3', shotId: 'a', text: 'P', q: '계획', at: 0 },
      ],
    };
  assert.deepEqual(
    thread(db, s).map(m => [m.text, m.adviceId]),
    [
      ['계획', undefined],
      ['P', '3'],
      ['a?', undefined],
      ['A', '1'],
      ['b?', undefined],
      ['B', undefined],
    ],
  );
  assert.deepEqual(
    thread({ chat: [] }, s).map(m => m.text),
    ['A', 'b?', 'B'],
  );
});
ok('코치 창의 추출 표는 앱의 표와 같다. 흔들림을 못 보면 고르다고 하지 않는다', () => {
  let n = 0;
  const same = x => [x.k, x.say.replace('고르게 유지', '목표대로').replace(/^\d+초 (빨리|늦게)/, '$1'), x.off]; // 주소에는 시간이 0.5초 단위로 실린다
  for (const r of RECIPES)
    for (const k of [0.6, 1, 1.6])
      for (const seed of [1, 2, 3, 4]) {
        const s = {
            id: 'x',
            at: Date.now(),
            recipe: r,
            setup: { dose: 18, grind: 4.8, water: 94, preheat: 3 },
            taste: { notes: [], memo: '' },
            ...simShot(r, { seed, k }),
          },
          d = cd.decode(cd.encode({ focus: s, shots: [s] }, cd.ASKS[0]));
        assert.deepEqual(flowSent(d).map(same), readShot(s).rows.map(same), `${r.name} ${k} ${seed}`);
        assert.ok(!flowSent(d).some(x => x.say === '고르게 유지'));
        n++;
      }
  console.log('   견준 샷', n);
});
