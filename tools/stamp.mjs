// 파일마다 내용에서 뽑은 짧은 이름표를 붙인다. 올린 뒤에 새 화면과 옛 코드가 섞여 열리지 않게 한다.
// node tools/stamp.mjs         index.html을 고쳐 쓴다
// node tools/stamp.mjs --check 고칠 것이 남았으면 1로 끝난다
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root));
const tag = d => createHash('sha256').update(d).digest('hex').slice(0, 8);
const START = '<script type="module" src="js/app.js">';

export function stamp(html = read('index.html').toString()) {
  // 윈도우는 폴더를 \로 적는다. 주소에 쓰는 이름이니 늘 /로 맞춘다
  const mods = readdirSync(new URL('js/', root), { recursive: true })
    .map(f => f.replaceAll('\\', '/'))
    .filter(f => f.endsWith('.js'))
    .sort();
  const v = Object.fromEntries(mods.map(f => [f, tag(read('js/' + f))])),
    parts = mods.filter(f => f !== 'app.js');
  const css = tag(read('app.css')),
    bare = plain(html);
  const map = JSON.stringify({ imports: Object.fromEntries(parts.map(f => [`./js/${f}`, `./js/${f}?v=${v[f]}`])) });
  // 미리 받기: 파일이 많아도 차례로 기다리지 않고 한꺼번에 받는다. 이름표 목록보다 뒤에 있어야 한다
  const ahead = parts.map(f => `<link rel="modulepreload" href="js/${f}?v=${v[f]}">`).join('');
  return bare
    .replace('<html lang="ko">', `<html lang="ko" data-build="${tag([bare, css, ...mods.map(f => v[f])].join())}">`)
    .replace('href="app.css"', `href="app.css?v=${css}"`)
    .replace(START, `<script type="importmap">${map}</script>\n${ahead}\n${START.replace('app.js', `app.js?v=${v['app.js']}`)}`);
}

// 이름표를 뗀 원래 모습. claude.ai에 올리는 코치 창은 이 모습을 쓴다
export const plain = html =>
  html
    .replace(/ data-build="\w*"/, '')
    .replace(/<script type="importmap">.*?<\/script>\n/s, '')
    .replace(/(<link rel="modulepreload"[^>]*>)+\n/, '')
    .replace(/(app\.css|app\.js)\?v=\w+/g, '$1');

if ((process.argv[1] || '').endsWith('stamp.mjs')) {
  const was = read('index.html').toString(),
    now = stamp(was);
  if (process.argv.includes('--check')) process.exitCode = was === now ? 0 : 1;
  else if (was !== now) writeFileSync(new URL('index.html', root), now);
}
