// 화면 사진을 찍는다(지어낸 기록으로). 오류와 넘치는 곳도 알려 준다. 여럿이면 한 장에 모은다. 이름은 views.cjs의 표에 있다
// node tools/look.mjs plan
// node tools/look.mjs plan log shot rate --size 834x1120 --dark
// node tools/look.mjs plan --tap "[data-act=advice]" --tap "[data-act=read-advice]"
//   --out 폴더   --sharp 사람에게 보여 줄 또렷한 사진(2배, 따로따로)   --live 올라가 있는 앱에서
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { font } from './font.mjs';

const names = [],
  taps = [],
  o = { size: '1194x745', out: '' };
const args = process.argv.slice(2);
for (let a; (a = args.shift());) {
  if (a === '--tap') taps.push(args.shift());
  else if (a === '--size' || a === '--out') o[a.slice(2)] = args.shift();
  else if (a.startsWith('--')) o[a.slice(2)] = true;
  else names.push(a);
}
if (!names.length) names.push('brew', 'plan', 'menu', 'add', 'go', 'log', 'shot', 'rate', 'coach', 'gear');
process.env.FONT = font();

const need = createRequire(import.meta.url),
  { boot, chromium, font: withFont } = need('../test/ui/common.cjs'),
  demo = need('./demo.cjs'),
  VIEWS = need('./views.cjs'),
  KEY = 'flair-shot-notes-1';
const [width, height] = o.size.split('x').map(Number),
  dir = o.out || mkdtempSync(join(tmpdir(), 'look-')),
  LIVE = 'https://wlstjdqor-eng.github.io/flair-shot-notes/';
const local = await boot(),
  b = o.live ? await withFont(await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})) : local.b,
  url = o.live ? LIVE : local.url;
const shots = await Promise.all(
  names.map(async n => {
    const p = await b.newPage({
        viewport: { width, height },
        deviceScaleFactor: o.sharp ? 2 : 1,
        colorScheme: o.dark ? 'dark' : 'light',
        hasTouch: true,
      }),
      errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(url);
    await p.evaluate(demo);
    const [hash, ...steps] = VIEWS[n];
    if (steps.some(x => typeof x === 'function')) {
      const d = JSON.parse(await p.evaluate(k => localStorage.getItem(k), KEY));
      for (const f of steps) if (typeof f === 'function') f(d);
      await p.goto(url + 'favicon.svg');
      await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(d)]);
    }
    await p.goto(url + hash);
    await p.reload();
    await p.waitForTimeout(500);
    for (const q of [...steps.filter(x => typeof x !== 'function'), ...taps]) {
      if (typeof q === 'number') await p.waitForTimeout(q * 1000);
      else await p.tap(q.includes('>>') ? q : `${q} >> nth=0`);
      await p.waitForTimeout(350);
    }
    await p
      .waitForFunction(() => [...document.querySelectorAll('canvas')].every(c => !c.checkVisibility() || c.dataset.done !== ''), null, {
        timeout: 4000,
      })
      .catch(() => 0);
    await p.waitForTimeout(400);
    const over = await p.evaluate(() => {
      const root = document.getElementById('dlg').open ? document.getElementById('dlg') : document.querySelector('.view:not([hidden])');
      const wide = document.documentElement.scrollWidth - innerWidth,
        tall = document.documentElement.scrollHeight - innerHeight;
      const roll = [root, ...root.querySelectorAll('.left,.right,.in')].filter(
        e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1,
      );
      return [
        wide > 0 && `가로로 ${wide}px 넘침`,
        tall > 0 && `페이지가 ${tall}px 밀림`,
        ...roll.map(e => `${e.id || e.className} 스크롤 ${e.scrollHeight - e.clientHeight}px`),
      ].filter(Boolean);
    });
    const file = join(dir, `${n}.png`);
    await p.screenshot({ path: file });
    await p.context().close();
    console.log([n, ...(errs.length ? ['오류 ' + errs.join(' / ')] : []), ...over].join(' · '));
    return file;
  }),
);
if (shots.length > 1 && !o.sharp) {
  // 한 장에 모은다. 여러 장을 따로 보는 것보다 훨씬 가볍다
  const cols = width > height ? 2 : 4,
    w = Math.round(1560 / cols),
    p = await local.b.newPage({ viewport: { width: 1560, height: 100 } }),
    page = join(dir, 'sheet.html');
  const pic = f =>
    `<img src="data:image/png;base64,${readFileSync(f).toString('base64')}" style="width:${w - 8}px;margin:4px;outline:1px solid #ccc;display:block">`;
  writeFileSync(page, `<body style="margin:0;display:flex;flex-wrap:wrap;align-items:flex-start;background:#ddd">${shots.map(pic).join('')}`);
  await p.goto('file://' + page);
  await p.screenshot({ path: join(dir, 'sheet.png'), fullPage: true });
  console.log(join(dir, 'sheet.png'));
} else shots.forEach(f => console.log(f));
if (o.live) await b.close();
await local.b.close();
local.srv.close();
