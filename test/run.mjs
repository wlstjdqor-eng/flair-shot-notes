// 계산 시험. node test/run.mjs 전부, node test/run.mjs plan trace 고른 것만 (test/unit 폴더의 파일 이름)
import { readdirSync } from 'node:fs';
import { count } from './unit/common.mjs';

const all = readdirSync(new URL('./unit/', import.meta.url))
  .map(f => f.replace('.mjs', ''))
  .filter(f => f !== 'common');
const names = process.argv.slice(2);
for (const f of names.length ? names : all) await import(`./unit/${f}.mjs`);
console.log(`\n${count.n}개 통과`);
