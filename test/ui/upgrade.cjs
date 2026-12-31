// 지금 올라가 있는 버전(마지막 커밋)에서 만든 기록을, 고친 버전이 그대로 여는지 본다
const { chromium, http, fs, path, root: R, fake, font, hurry } = require('./common.cjs'),
  { execFileSync } = require('child_process'),
  os = require('os');
const S = fs.mkdtempSync(path.join(os.tmpdir(), 'flair-old-'));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

module.exports = async () => {
  const b = await font(await chromium.launch());
  let bad = 0;
  await Promise.all(
    ['HEAD'].map(async c => {
      const dir = path.join(S, c);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir);
      execFileSync('git', ['archive', '-o', path.join(dir, 'old.tar'), c], { cwd: R });
      execFileSync('tar', ['-xf', 'old.tar'], { cwd: dir });
      let root = dir;
      const errs = [],
        log = [];
      const srv = http
          .createServer((q, r) => {
            const u = q.url.split('?')[0],
              f = path.join(root, u === '/' ? 'index.html' : u);
            fs.readFile(f, (e, x) => {
              if (e) {
                r.writeHead(404);
                return r.end();
              }
              r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain', 'cache-control': 'no-store' });
              r.end(x);
            });
          })
          .listen(0),
        url = `http://localhost:${srv.address().port}/`;
      const ctx = await b.newContext({ viewport: { width: 1194, height: 790 } });
      const open = async () => {
        const p = await ctx.newPage();
        p.setDefaultTimeout(9000);
        await hurry(p, 2);
        p.on('pageerror', e => errs.push(root === R ? '새: ' + e.stack.slice(0, 300) : '옛: ' + e.message));
        await p.addInitScript(fake);
        await p.goto(url);
        await p.waitForTimeout(500);
        return p;
      };
      try {
        let p = await open();
        // 옛 버전에서 할 만한 일: 연습 추출, 원두 더하기, 맛 적기
        await p.evaluate(() => {
          location.hash = '#brew';
        });
        const sim = p.locator('[data-act=sim]').first();
        if (!(await sim.isVisible().catch(() => false)))
          for (const d of await p.locator('details:not([open])>summary').all()) await d.click().catch(() => {});
        if (await sim.count()) {
          await sim.click().catch(e => errs.push('연습 단추: ' + e.message.slice(0, 80)));
          await p
            .waitForFunction(() => location.hash.startsWith('#shot'), null, { timeout: 60000 })
            .catch(async e => errs.push('옛 연습 추출이 끝나지 않음: ' + e.message.slice(0, 120) + ' ' + (await p.evaluate(() => location.hash))));
        }
        for (const q of ['[data-taste=overall][data-v="4"]', '[data-taste=balance][data-v="-1"]', '[data-tone=sour][data-v="2"]', '[data-act=apply]'])
          await p
            .locator(q)
            .first()
            .click({ timeout: 1500 })
            .catch(() => {});
        await p.waitForTimeout(400);
        await p.evaluate(async () => {
          const K = 'flair-shot-notes-1';
          if (localStorage.getItem(K)) return;
          /* 바꾼 것이 없으면 아무것도 저장하지 않은 버전 */ const u = performance
              .getEntriesByType('resource')
              .map(e => e.name)
              .find(x => /\/js\/store\.js/.test(x)),
            m = await import(u);
          m.save();
        });
        const n = await p.evaluate(() => {
          // 연습 샷을 진짜 샷으로 바꾸고, 그때의 모양 그대로 컵과 포터필터 무게도 넣는다
          const K = 'flair-shot-notes-1',
            d = JSON.parse(localStorage.getItem(K)),
            s = d.shots.find(x => x.demo) || d.shots[0];
          if (s) {
            const real = { ...JSON.parse(JSON.stringify(s)), id: 'real-1', at: s.at - 36e5 };
            delete real.demo;
            delete real.example;
            real.measured = { beans: 18.3, grounds: 18, pf: 520, glass: 160, cup: '흰 잔' };
            d.shots.push(real, {
              ...JSON.parse(JSON.stringify(real)),
              id: 'real-2',
              at: real.at - 864e5,
              taste: { balance: -1, overall: 2, notes: [], memo: '시었다' },
            });
            d.shots.sort((a, b) => b.at - a.at);
          }
          localStorage.setItem(K, JSON.stringify(d));
          window.__keep = JSON.stringify(d);
          return {
            shots: d.shots.length,
            beans: d.beans.length,
            scale: d.scale,
            keys: Object.keys(d).join(' '),
            set: Object.keys(d.settings).join(' '),
          };
        });
        log.push(`옛 기록 ${n.shots}개 · 원두 ${n.beans} · 틀 ${n.scale} · ${n.keys} | ${n.set}`);
        const old = await p.evaluate(() => window.__keep);
        await p.close();
        // 같은 자리에서 새 버전을 연다
        root = R;
        p = await open();
        const look = async (h, wait = 350) => {
          await p.evaluate(x => {
            location.hash = x;
          }, h);
          await p.waitForTimeout(wait);
          for (const d of await p.locator('main details:not([open])>summary').all()) await d.click({ timeout: 800 }).catch(() => {});
          const t = await p.evaluate(() => ({ t: document.body.innerText, over: document.documentElement.scrollWidth - innerWidth }));
          const m = t.t.match(/.{0,30}(undefined|NaN|\[object|Infinity).{0,30}/);
          if (m) errs.push(`${h}: ${m[0]}`);
          if (t.over > 0) errs.push(`${h}: 가로로 넘침 ${t.over}`);
          return t.t;
        };
        const ids = await p.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).shots.map(s => s.id));
        if (ids.length !== n.shots) errs.push(`샷이 ${n.shots} → ${ids.length}`);
        for (const h of ['#brew', '#plan', '#go', '#log', ...ids.map(i => '#shot/' + i), '#coach', '#beans', '#gear', '#brew']) await look(h);
        await p.screenshot({ path: `${S}/${c}.png` });
        // 새 버전에서 진짜 기기로 한 번 내린다
        await p.evaluate(() => {
          location.hash = '#gear';
        });
        await p.waitForTimeout(200);
        await p.evaluate(() => {
          location.hash = '#brew';
        });
        await p.waitForTimeout(200);
        for (let i = 0; i < 2; i++) {
          await p
            .locator('[data-act=connect]')
            .first()
            .click()
            .catch(e => errs.push('연결: ' + e.message.slice(0, 90)));
          await p.waitForTimeout(500);
        }
        const put = async (g, ms) => {
          await p.evaluate(x => (window.__shot.base = x), g);
          await p.waitForTimeout(ms);
        };
        for (const [g, ms] of [
          [82, 1800],
          [100.3, 1500],
          [0, 2000],
          [520, 1800],
          [0, 2000],
          [160, 1800],
        ])
          await put(g, ms);
        const say = await p.textContent('#say');
        await p.evaluate(() => (window.__shot.on = performance.now()));
        await p
          .waitForFunction(() => location.hash.startsWith('#shot/'), null, { timeout: 50000 })
          .catch(() => errs.push('새 버전에서 추출이 기록되지 않음: ' + say));
        await p.waitForTimeout(400);
        const x = await p.evaluate(() => {
          const d = JSON.parse(localStorage.getItem('flair-shot-notes-1')),
            s = d.shots[0];
          return { n: d.shots.length, m: s.measured, end: s.endT, w: s.finalW };
        });
        if (x.n !== n.shots + 1) errs.push(`샷 수 ${x.n}`);
        log.push(`새 샷 ${JSON.stringify(x)}`);
        for (const h of ['#log', '#coach', '#gear', '#plan', '#brew']) await look(h);
        await p.screenshot({ path: `${S}/${c}-after.png` });
        await p.close();
        // 옛 백업을 새 버전에서 되돌린다
        const q2 = await b.newContext({ viewport: { width: 1194, height: 790 } }),
          q = await q2.newPage();
        q.setDefaultTimeout(6000);
        q.on('pageerror', e => errs.push('백업: ' + e.stack.slice(0, 300)));
        q.on('dialog', d => d.accept());
        await q.goto(url + '#gear');
        await q.waitForTimeout(500);
        const at = await q.evaluate(async t => {
          const u = performance
              .getEntriesByType('resource')
              .map(e => e.name)
              .find(x => /\/js\/store\.js/.test(x)),
            m = await import(u);
          return Object.keys(m).join(' ');
        }, old);
        log.push('저장 모듈 ' + at);
        const f = path.join(S, c + '.json');
        fs.writeFileSync(f, old);
        for (const d of await q.locator('main details:not([open])>summary').all()) await d.click({ timeout: 800 }).catch(() => {});
        const file = q.locator('input[type=file]').first();
        if (await file.count()) {
          await file.setInputFiles(f);
          await q.waitForTimeout(600);
          const ok = q.locator('#dlg[open] button, dialog[open] button').last();
          if (await ok.count()) {
            await ok.click().catch(() => {});
            await q.waitForTimeout(600);
          }
        } else errs.push('파일 고르는 자리가 없음');
        const got = await q.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).shots.length);
        if (got !== n.shots) errs.push(`백업을 되돌린 뒤 샷 ${got} ≠ ${n.shots}`);
        await q2.close();
      } catch (e) {
        errs.push('시험 중단: ' + e.message.slice(0, 300));
      }
      console.log(`== ${c}\n  ${log.join('\n  ')}\n  ${errs.length ? '문제 ' + [...new Set(errs)].slice(0, 8).join('\n       ') : '문제 없음'}`);
      bad += errs.length;
      await ctx.close();
      srv.close();
    }),
  );
  await b.close();
  process.exitCode = bad ? 1 : 0;
};
