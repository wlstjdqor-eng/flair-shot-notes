// 추출 분석과 조언
import assert from 'node:assert/strict';
import { RECIPES, analyze, advise, guideP } from '../../js/coach.js';
import { trial } from '../shots.mjs';
import { ok, mk, g, norm } from './common.mjs';

ok('정상 샷에는 채널링 표시가 없다', () => {
  for (let s = 1; s < 40; s++)
    for (const recipe of RECIPES) {
      const a = analyze(mk({ recipe, sim: { seed: s } }));
      assert.deepEqual(a.flags, [], `seed ${s} ${recipe.id}`);
    }
});
ok('유량이 튀면 표시한다', () => {
  for (let s = 1; s < 40; s++) assert.ok(analyze(mk({ sim: { seed: s, channelAt: 18 } })).flags.length >= 1, 'seed ' + s);
});
ok('컵에 손이 닿거나 적시고 쉬었다가 눌러 유량이 뛴 것은 물길로 보지 않는다', () => {
  const wrong = o => {
    let n = 0,
      bad = 0;
    trial(300, {
      ...o,
      each: (g, c) => {
        const pi = c.pi || { p: 0.5, d: 0 };
        n++;
        if (
          analyze({
            ...g,
            setup: { dose: 18 },
            recipe: { piP: pi.p, piT: pi.d + c.bloom, ramp: c.ramp, holdP: c.hold, endP: c.end ?? c.hold, total: 30, yield: c.goal },
          }).flags.length
        )
          bad++;
      },
    });
    return bad / n;
  };
  const plain = wrong({ seed: 21 }),
    light = wrong({ seed: 22, hand: [1, 8] }),
    hard = wrong({ seed: 23, hand: [10, 90] });
  console.log('   잘못 알린 비율', [plain, light, hard].map(x => (x * 100).toFixed(1) + '%').join(' · '));
  assert.ok(plain < 0.01 && light < 0.04 && hard < 0.02);
});
ok('분석 값', () => {
  const a = analyze(mk());
  console.log('  ', JSON.stringify(a));
  assert.ok(a.pi > 8 && a.pi < 13);
  assert.ok(a.yield > 40 && a.yield < 45);
  assert.ok(a.total > 23 && a.total < 34);
});
ok('시고 시간이 맞으면 물 온도', () => assert.deepEqual(advise(norm, [], g).apply, { setup: { water: 96 } }));
ok('시고 빠르면 곱게', () => assert.deepEqual(advise({ ...norm, endT: 21 }, [], g).apply, { setup: { grind: 11.5 } }));
ok('숫자가 클수록 고운 그라인더', () =>
  assert.deepEqual(advise({ ...norm, endT: 21 }, [], { step: 1, finer: 'up' }).apply, { setup: { grind: 13 } }),
);
ok('물총이 있으면 퍽 준비 먼저, 반복되면 단계적으로', () => {
  const c = { ...norm, taste: { balance: -2, spurt: 2, overall: 2 } };
  assert.ok(advise(c, [], g).apply.note);
  assert.equal(advise(c, [c], g).apply.recipe.ramp, 6);
  assert.equal(advise(c, [c, c], g).apply.setup.dose, 17.5);
  assert.equal(advise(c, [c, c, c], g).apply.setup.grind, 12.5);
});
ok('좋은 샷은 유지', () => assert.ok(advise({ ...norm, taste: { balance: 0, spurt: 0, overall: 5 } }, [], g).good));
ok('바꾼 뒤 나빠지면 되돌리기', () =>
  assert.equal(
    advise({ ...norm, setup: { ...norm.setup, grind: 11 }, taste: { balance: 1, spurt: 0, overall: 2 } }, [{ ...norm, taste: { overall: 4 } }], g)
      .apply.setup.grind,
    12,
  ),
);
ok('맛 기록 전에는 기다린다', () => assert.ok(advise({ ...norm, taste: {} }, [], g).wait));
ok('센서가 하나 없어도 분석된다', () => {
  const s = mk();
  s.data.p = s.data.p.map(() => null);
  s.taste = { balance: -1 };
  analyze(s);
  advise(s, [], g);
  const q = mk();
  q.data.w = q.data.w.map(() => null);
  q.data.f = q.data.f.map(() => null);
  q.finalW = null;
  q.taste = { balance: 1 };
  analyze(q);
  advise(q, [], g);
});
ok('떫고 풋내 나고 시면서 쓴 맛도 다음 샷에 쓴다', () => {
  const t = (feel, o = {}, end = norm.endT) => advise({ ...norm, endT: end, taste: { overall: 3, spurt: 0, feel, ...o } }, [], g);
  assert.ok(t(['시면서 씀']).apply.note);
  assert.ok(t(['시면서 씀'], { overall: 4 }).apply.note); // 물총이 안 보였어도 고르지 않게 추출된 것
  assert.deepEqual(t(['풋내']).apply, { setup: { water: 96 } });
  assert.deepEqual(t(['떫음'], { balance: 0 }, 40).apply, { setup: { grind: 12.5 } });
  assert.ok(t(['떫음']).apply.recipe || t(['떫음']).apply.setup);
  assert.ok(t(['단맛'], { overall: 5 }).good);
  // 줄에 따로 적은 맛
  assert.ok(t([], { sour: 2, bitter: 2 }).apply.note);
  assert.deepEqual(t([], { sour: 2, sweet: 0 }).apply, t([], { balance: -1 }).apply);
  assert.deepEqual(t([], { bitter: 3, sour: 1 }).apply, t([], { balance: 2 }).apply);
  assert.equal(t([], { sour: 1, sweet: 0, bitter: 1 }).apply.recipe.yield, norm.recipe.yield + 4);
  assert.ok(t([], { sweet: 0 }, 20).apply.setup.grind < norm.setup.grind);
  assert.equal(t([], { balance: 0, notes: ['딸기'], lv: { 딸기: 1 } }).dull, true);
  assert.equal(t([], { balance: 0, notes: ['딸기'], lv: { 딸기: 3 } }).dull, undefined);
  assert.deepEqual(advise({ ...norm, taste: { balance: -0.5, spurt: 0, overall: 3 } }, [], g).apply, { setup: { water: 96 } });
});
ok('목표 압력 곡선', () => {
  assert.equal(guideP(RECIPES[0], 5), 2);
  assert.equal(guideP(RECIPES[0], 10), 4);
  assert.equal(guideP(RECIPES[0], 20), 6);
});
