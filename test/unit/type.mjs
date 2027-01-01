// 글자 크기는 app.css의 --fs- 단계만 쓴다
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ok } from './common.mjs';

const css = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');
// 추출하며 멀리서 보는 숫자와, 적힌 칸의 너비를 재는 숫자만 따로다
const FAR = ['60px', '72px', '76px', '92px', '104px', '112px', 'clamp(64px,7.6vw,92px)', 'clamp(110px,25vh,216px)', 'inherit'];

ok('글자 크기: 단계에 없는 크기를 쓰지 않는다', () => {
  const bad = [...css.matchAll(/(?<![-\w])font-size:([^;}]+)/g)].map(m => m[1]).filter(v => !v.startsWith('var(--fs-') && !FAR.includes(v));
  assert.deepEqual(bad, []);
  assert.deepEqual(css.match(/(?<![-\w])font:[^;}]*\dpx[^;}]*/g), null);
});
ok('원두 이름: 카드의 개수나 화면 높이로 크기가 달라지지 않는다', () => {
  const sizes = [...css.matchAll(/^\s*(\.(?:nm|shelf)[^{]*h2)\{[^}]*font-size:([^;}]+)/gm)].map(m => `${m[1]} ${m[2]}`);
  assert.deepEqual(sizes, ['.nm h2 var(--fs-xl)', '.shelf.n1 .nm h2 var(--fs-2xl)']);
});
