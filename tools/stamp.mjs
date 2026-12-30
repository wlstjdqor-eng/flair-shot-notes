// 파일마다 내용에서 뽑은 짧은 이름표를 붙인다. 올린 뒤에 새 화면과 옛 코드가 섞여 열리지 않게 한다.
// node tools/stamp.mjs        index.html을 고쳐 쓴다
// node tools/stamp.mjs --check 고칠 것이 남았으면 1로 끝난다
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root)), tag = d => createHash('sha256').update(d).digest('hex').slice(0, 8);
export function stamp(html = read('index.html').toString()) {
  const mods = readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js')).sort(), v = Object.fromEntries(mods.map(f => [f, tag(read('js/' + f))]));
  const map = JSON.stringify({ imports: Object.fromEntries(mods.filter(f => f !== 'app.js').map(f => [`./js/${f}`, `./js/${f}?v=${v[f]}`])) }), css = tag(read('app.css')), bare = plain(html);
  return bare.replace('<html lang="ko">', `<html lang="ko" data-build="${tag([bare, css, ...mods.map(f => v[f])].join())}">`).replace('href="app.css"', `href="app.css?v=${css}"`)
    .replace('<script type="module" src="js/app.js">', `<script type="importmap">${map}</script>\n<script type="module" src="js/app.js?v=${v['app.js']}">`);
}
// 이름표를 뗀 원래 모습. claude.ai에 올리는 코치 창은 이 모습을 쓴다
export const plain = html => html.replace(/ data-build="\w*"/, '').replace(/<script type="importmap">.*?<\/script>\n/s, '').replace(/(app\.css|app\.js)\?v=\w+/g, '$1');
if ((process.argv[1] || '').endsWith('stamp.mjs')) {
  const was = read('index.html').toString(), now = stamp(was);
  if (process.argv.includes('--check')) process.exitCode = was === now ? 0 : 1;
  else if (was !== now) writeFileSync(new URL('index.html', root), now);
}
