// 이름표
import assert from 'node:assert/strict';
import { stamp, plain } from '../../tools/stamp.mjs';
import { ok } from './common.mjs';

const html = (await import('node:fs')).readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
ok('올리는 파일의 이름표가 내용과 맞다 (node tools/stamp.mjs)', () => {
  assert.equal(stamp(html), html, 'node tools/stamp.mjs를 실행하세요');
  assert.ok(!/\?v=|importmap|data-build/.test(plain(html)));
});
