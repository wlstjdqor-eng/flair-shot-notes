// 한 번에 올리기: 이름표 → 전체 시험 → 커밋 → 올리기 → 실제 주소에서 확인
// node tools/ship.mjs <커밋 글이 든 파일> [--tested]    --tested: 방금 전체 시험을 통과했을 때
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)),
  LIVE = 'https://wlstjdqor-eng.github.io/flair-shot-notes/';
const [note, tested] = process.argv.slice(2),
  git = (...a) =>
    execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
      .toString()
      .trim();
const node = (...a) => spawnSync('node', a, { cwd: root, stdio: 'inherit' }).status === 0;
const stop = why => {
  console.log(`멈춤: ${why}`);
  process.exit(1);
};
if (!note || !readFileSync(note, 'utf8').trim()) stop('커밋 글이 든 파일을 적어 주세요');
if (!node('tools/stamp.mjs')) stop('이름표');
if (tested !== '--tested' && !node('tools/check.mjs', 'all')) stop('시험');
git('add', '-A');
git('commit', '-q', '-F', note);
git('push', 'origin', 'HEAD:main');
const build = readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/data-build="(\w+)"/)[1];
console.log(`올림 ${git('log', '-1', '--format=%h %s')} · ${build}`);

const wait = ms => new Promise(r => setTimeout(r, ms)),
  began = Date.now();
const live = () =>
  execFileSync('curl', ['-s', `${LIVE}index.html?t=${Date.now()}`])
    .toString()
    .includes(`data-build="${build}"`);
try {
  live();
} catch {
  console.log('올리기는 끝났지만, 여기서는 실제 주소가 막혀 있어 떴는지 보지 못함');
  process.exit(0);
}
while (!live()) {
  if (Date.now() - began > 3e5) stop('5분이 지나도 새 버전이 뜨지 않음');
  await wait(6000);
}
const { chromium } = createRequire(import.meta.url)('playwright'),
  errs = [];
const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
  p = await b.newPage({ viewport: { width: 1194, height: 745 } });
p.on('pageerror', e => errs.push(e.message));
await p.goto(LIVE);
await p.waitForSelector('.view:not([hidden]) header, .view:not([hidden]) .top', { timeout: 20000 }).catch(() => errs.push('첫 화면이 뜨지 않음'));
for (const h of ['#plan', '#log', '#coach', '#gear', '#go', '#drip', '#dripplan', '#dripgo', '#driplog', '#brew']) {
  await p.evaluate(h => (location.hash = h), h);
  await p.waitForSelector(`#view-${h.slice(1)}:not([hidden])`, { timeout: 5000 }).catch(() => errs.push(`${h} 화면이 뜨지 않음`));
}
await b.close();
console.log(errs.length ? `실제 주소에서 오류: ${errs.join(' / ')}` : `실제 주소 확인 (${Math.round((Date.now() - began) / 1000)}초 만에 뜸)`);
process.exitCode = errs.length ? 1 : 0;
