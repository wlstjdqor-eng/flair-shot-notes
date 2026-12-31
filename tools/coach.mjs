// 코치 창(claude.ai 아티팩트)에 올릴 파일을 모으고, 지난번과 달라진 것만 알려 준다. 커밋한 뒤에 쓴다
// node tools/coach.mjs <폴더> <지난번에 올린 커밋>
// 지난번에 올린 커밋은 올라가 있는 코치 창의 index.html 첫 줄에 data-from으로 적혀 있다
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { plain } from './stamp.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
// 아이콘과 홈 화면 설정은 그 안에서 쓰지 않는다
const page = html =>
  plain(html)
    .split('\n')
    .filter(l => !/rel="(icon|apple-touch-icon|manifest)"/.test(l))
    .join('\n');

export function gather(dir, since) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(join(root, 'js'), join(dir, 'js'), { recursive: true });
  cpSync(join(root, 'app.css'), join(dir, 'app.css'));
  const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1e8 }).toString();
  const from = git('rev-parse', '--short', 'HEAD').trim();
  writeFileSync(join(dir, 'index.html'), page(readFileSync(join(root, 'index.html'), 'utf8')).replace('<html ', `<html data-from="${from}" `));
  const changed = git('diff', '--name-only', '--diff-filter=d', since, '--', 'js', 'app.css').split('\n').filter(Boolean);
  const gone = git('diff', '--name-only', '--diff-filter=D', since, '--', 'js').split('\n').filter(Boolean);
  return { changed: ['index.html', ...changed], gone };
}

if ((process.argv[1] || '').endsWith('coach.mjs')) {
  const [dir, since] = process.argv.slice(2);
  if (!since) throw new Error('node tools/coach.mjs <폴더> <지난번에 올린 커밋>');
  const { changed, gone } = gather(dir, since);
  console.log(JSON.stringify({ files: changed.map(f => ({ as: f, path: join(dir, f) })), remove: gone }));
}
