// 아무 단추나 마구 눌러 숨은 오류를 찾는다. 씨앗이 같으면 같은 순서로 누른다
const { chromium, http, fs, path, root, fake: device, faint } = require('./common.cjs');
const secs = 25,
  seeds = [1, 2, 3, Math.floor(Math.random() * 1e6)],
  fake = device.toString();
const rich = require('../../tools/demo.cjs').toString();

module.exports = async () => {
  const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp' };
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
      fs.readFile(f, (e, b) => {
        if (e) {
          r.writeHead(404);
          return r.end();
        }
        r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'text/plain' });
        r.end(b);
      });
    })
    .listen(0, async () => {
      const b = await chromium.launch(),
        url = `http://localhost:${srv.address().port}/`,
        found = new Map();
      let total = 0;
      await Promise.all(
        seeds.map(async seed => {
          let x = seed * 48271 + 11;
          const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647,
            pick = a => a[Math.floor(rnd() * a.length)];
          const [w, h] = [
              [1194, 760],
              [1194, 760],
              [834, 1100],
              [390, 780],
            ][seed % 4],
            log = [],
            p = await b.newPage({ viewport: { width: w, height: h }, colorScheme: seed % 2 ? 'dark' : 'light' });
          p.setDefaultTimeout(1500);
          const err = k => {
            const key = k
              .split('\n')
              .slice(0, 2)
              .join(' ⏎ ')
              .replace(/http:\/\/localhost:\d+\//g, '')
              .replace(/\?v=\w+/g, '')
              .slice(0, 260);
            if (!found.has(key)) found.set(key, { seed, w, log: log.slice(-9), n: 0, full: k.slice(0, 700) });
            found.get(key).n++;
          };
          p.on('pageerror', e => err('오류 ' + e.stack));
          p.on('console', m => m.type() === 'error' && !/fonts|ERR_|Failed to load/.test(m.text()) && err('콘솔 ' + m.text()));
          p.on('dialog', d => d.dismiss().catch(() => {}));
          await p.route('https://cdn.jsdelivr.net/**', r => r.abort());
          await p.addInitScript(`(${fake})()`);
          await p.addInitScript(() => {
            window.__opened = 0;
            window.open = () => {
              window.__opened++;
              return {
                closed: false,
                close() {
                  this.closed = true;
                },
              };
            };
            window.close = () => {};
            HTMLInputElement.prototype.showPicker = () => {};
          });
          await p.goto(url);
          if (seed % 3) {
            await p.evaluate(`(${rich})()`);
            await p.reload();
          }
          await p.waitForTimeout(300);
          const until = Date.now() + secs * 1000;
          while (Date.now() < until) {
            const r = rnd();
            let what = '';
            try {
              if (r < 0.62) {
                // 보이는 것 하나 누르기
                const n = await p.evaluate(k => {
                  const dlg = document.querySelector('dialog[open]'),
                    all = [...(dlg || document).querySelectorAll('a,button,summary,select,input,textarea,label.check,.pad')].filter(e => {
                      const r = e.getBoundingClientRect();
                      return (
                        !e.disabled &&
                        r.width > 1 &&
                        r.height > 1 &&
                        getComputedStyle(e).visibility !== 'hidden' &&
                        e.type !== 'file' &&
                        !e.dataset.pad &&
                        !e.closest('[hidden]') &&
                        !e.closest('label.pick')
                      );
                    });
                  const e = all[Math.floor(k * all.length)];
                  if (!e) return null;
                  document.querySelectorAll('[data-monkey]').forEach(x => x.removeAttribute('data-monkey'));
                  e.setAttribute('data-monkey', '1');
                  return {
                    tag: e.tagName,
                    type: e.type,
                    name:
                      (e.dataset.act || e.id || e.dataset.set || e.dataset.k || '') +
                      ' ' +
                      (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24),
                  };
                }, rnd());
                if (!n) continue;
                what = `${n.tag} ${n.name}`;
                const tap = async () => {
                  const c = await p.evaluate(
                    ([u, v]) => {
                      const e = document.querySelector('[data-monkey]');
                      if (!e) return null;
                      e.scrollIntoView({ block: 'center', inline: 'center' });
                      const r = e.getBoundingClientRect();
                      return e.matches('.pad') ? [r.left + r.width * u, r.top + r.height * v] : [r.left + r.width / 2, r.top + r.height / 2];
                    },
                    [rnd(), rnd()],
                  );
                  if (c) await p.mouse.click(c[0], c[1], { delay: rnd() < 0.05 ? 700 : 0 });
                };
                if (n.tag === 'SELECT')
                  await p.evaluate(k => {
                    const e = document.querySelector('[data-monkey]');
                    if (!e) return;
                    e.selectedIndex = Math.floor(k * e.options.length);
                    e.dispatchEvent(new Event('change', { bubbles: true }));
                  }, rnd());
                else if (n.tag === 'TEXTAREA' || (n.tag === 'INPUT' && !['checkbox', 'range', 'date'].includes(n.type))) {
                  const v =
                    n.type === 'number'
                      ? pick(['', '0', '-5', '4.6', '18', '42.35', '999', '1e9', '0.0001'])
                      : pick(['', ' ', '<b>x</b>', '에티오피아 구지', '[로스터] 콜롬비아 "핑크" & 버번', '가'.repeat(60), '🍓']);
                  what += ' = ' + v.slice(0, 12);
                  await tap();
                  await p.evaluate(() => {
                    const e = document.activeElement;
                    if (e && e.select) e.select();
                  });
                  await p.keyboard.press('Delete');
                  await p.keyboard.insertText(v);
                  if (rnd() < 0.8) await p.keyboard.press(pick(['Tab', 'Enter']));
                } else if (n.type === 'date')
                  await p.evaluate(
                    v => {
                      const e = document.querySelector('[data-monkey]');
                      if (e) {
                        e.value = v;
                        e.dispatchEvent(new Event('change', { bubbles: true }));
                      }
                    },
                    pick(['', '2026-09-01', '2026-12-30', '1999-01-01']),
                  );
                else await tap();
              } else if (r < 0.8) {
                const g = pick([0, 0, 0, 22, 82, 100.3, 160, 205, 470, 480, 498, 520, 85, 85, 283.4, 283.4]);
                what = `저울 ${g}`;
                await p.evaluate(g => {
                  const T = window.__shot;
                  T.w = 0;
                  T.base = g;
                }, g);
                await p.waitForTimeout(pick([200, 900, 1600]));
              } else if (r < 0.88) {
                const m = pick(['shot', 'touch', 'stop', 'late']);
                what = '레버 ' + m;
                await p.evaluate(m => {
                  const T = window.__shot;
                  if (m === 'shot') T.on = performance.now();
                  else if (m === 'late') T.on = performance.now() - 24000;
                  else if (m === 'stop') {
                    T.on = 0;
                    T.p = 0;
                    T.f = 0;
                  } else {
                    T.on = 0;
                    T.p = 1.5;
                    setTimeout(() => (T.p = 0), 700);
                  }
                }, m);
                await p.waitForTimeout(pick([300, 1500, 4000]));
              } else if (r < 0.91) {
                what = '기기 끊김';
                await p.evaluate(k => {
                  const f = Object.values(window.__shot.drop);
                  if (f.length) f[Math.floor(k * f.length)]({});
                }, rnd());
                await p.waitForTimeout(300);
              } else if (r < 0.94) {
                what = '뒤로';
                await p.evaluate(() => {
                  if (location.hash) history.back();
                });
                await p.waitForTimeout(150);
              } else if (r < 0.95) {
                what = '주소로 원두';
                await p.evaluate(
                  h => {
                    location.hash = h;
                  },
                  pick([
                    '#bean-eyJuIjoi64-IIOy5tOyjvCDrrLTsgrDshowg64K07LaU65-0IiwidCI6Iuy9lOyKpO2DgOumrOy5tCDtlZjsi5zsl5Tri6Qg7L2U7Y6Y7J20IOuPiCDsubTso7wiLCJyIjoi7Ja064qQIOqzsyIsImwiOiLslb3rsLDsoIQiLCJjIjoi65-8IOugiOydtOymjCwg7J6Q65GQIiwibyI6Iuy9lOyKpO2DgOumrOy5tCIsImciOlsxMDAsMjAwXSwidSI6Imh0dHBzOi8vZXhhbXBsZS5jb20vMSJ9',
                    '#bean-eyJuIjoi7LyA64OQIO2CpOumsOyVvOqwgCBBQSIsImciOlsyMDBdfQ',
                    '#bean-eyJuIjoi64-IIOy5tOyjvCDrrLTsgrDshowg64K07LaU',
                  ]),
                );
                await p.waitForTimeout(200);
              } else if (r < 0.96) {
                what = 'Esc';
                await p.keyboard.press('Escape');
              } else if (r < 0.975) {
                what = '새로 열기';
                await p.goto(
                  url +
                    pick([
                      '',
                      '#log',
                      '#coach',
                      '#plan',
                      '#go',
                      '#beans',
                      '#gear',
                      '#gear-W3siayI6ImIiLCJuIjoiYSIsImwiOiJmbGF0In0seyJrIjoicCIsIm4iOiJiIiwibCI6ImZsYXQifSx7ImsiOiJ0IiwibiI6ImMiLCJzIjoiZCJ9XQ',
                      '#shot/없음',
                      '#zzz',
                      '#bean-eyJuIjoi64-IIOy5tOyjvCDrrLTsgrDshowg64K07LaU65-0IiwidCI6Iuy9lOyKpO2DgOumrOy5tCDtlZjsi5zsl5Tri6Qg7L2U7Y6Y7J20IOuPiCDsubTso7wiLCJyIjoi7Ja064qQIOqzsyIsImwiOiLslb3rsLDsoIQiLCJjIjoi65-8IOugiOydtOymjCwg7J6Q65GQIiwibyI6Iuy9lOyKpO2DgOumrOy5tCIsImciOlsxMDAsMjAwXSwidSI6Imh0dHBzOi8vZXhhbXBsZS5jb20vMSJ9',
                      '#bean-eyJuIjoi7LyA64OQIO2CpOumsOyVvOqwgCBBQSIsImciOlsyMDBdfQ',
                      '#bean-eyJuIjoi64-IIOy5tOyjvCDrrLTsgrDshowg64K07LaU',
                      '#bean-eyJuIjoi64-IIOy5tOyjvCDrrLTsgrDshowg64K07LaU65-0IiwidCI6Iuy9lOyKpO2DgOumrOy5tCDtlZjsi5zsl5Tri6Qg7L2U7Y6Y7J20IOuPiCDsubTso7wiLCJyIjoi7Ja064qQIOqzsyIsImwiOiLslb3rsLDsoIQiLCJjIjoi65-8IOugiOydtOymjCwg7J6Q65GQIiwibyI6Iuy9lOyKpO2DgOumrOy5tCIsImciOlsxMDAsMjAwXSwidSI6Imh0dHBzOi8vZXhhbXBsZS5jb20vMSJ9',
                    ]),
                );
                await p.reload();
                await p.waitForTimeout(300);
              } else {
                what = '화면 가리기';
                await p.evaluate(() => {
                  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
                  document.dispatchEvent(new Event('visibilitychange'));
                });
                await p.waitForTimeout(400);
                await p.evaluate(() => {
                  Object.defineProperty(document, 'hidden', { value: false, configurable: true });
                  document.dispatchEvent(new Event('visibilitychange'));
                });
              }
            } catch (e) {
              what += ' (안 됨: ' + e.message.split('\n')[0].slice(0, 60) + ')';
            }
            log.push(what);
            total++;
            // 어떤 화면에 가 있든 글자가 바탕에 묻히지 않는다. 바뀌는 중일 수 있으니 잠시 뒤에도 그대로인 것만 센다
            const dim = await p.evaluate(faint).catch(() => []);
            if (dim.length) {
              await p.waitForTimeout(350);
              const still = (await p.evaluate(faint).catch(() => [])).map(x => x[1] + x[2]);
              for (const [r, text, where] of dim) if (still.includes(text + where)) err(`안 보이는 글자 ${r}: ${text} (${where})`);
            }
            const s = await p
              .evaluate(() => {
                const t = document.body.innerText,
                  m = t.match(/.{0,30}(undefined|NaN|\[object|Infinity|null).{0,30}/);
                let bad = '';
                try {
                  const d = JSON.parse(localStorage.getItem('flair-shot-notes-1') || 'null');
                  if (d) {
                    const u = d.setup,
                      r = u.recipe;
                    for (const [k, v] of Object.entries({
                      grind: u.grind,
                      dose: u.dose,
                      water: u.water,
                      preheat: u.preheat,
                      yield: r.yield,
                      piP: r.piP,
                      total: r.total,
                    }))
                      if (typeof v !== 'number' || !isFinite(v)) bad = `설정 ${k}=${v}`;
                    if (!d.baskets.some(b => b.id === u.basketId)) bad = '바스켓 없음';
                    if (u.beanId && !d.beans.some(b => b.id === u.beanId)) bad = '없는 원두 ' + u.beanId;
                    for (const [id, q] of Object.entries(d.plans || {})) {
                      if (id === u.beanId) bad = '쓰는 원두의 것이 따로 또 있음';
                      if (
                        q.beanId !== id ||
                        [q.grind, q.dose, q.water, q.preheat, q.recipe.yield, q.recipe.total].some(v => typeof v !== 'number' || !isFinite(v))
                      )
                        bad = `원두별 설정 이상 ${id} ${JSON.stringify(q)}`;
                    }
                    for (const s of d.shots) if (!s.data || s.data.t.length !== s.data.p.length || !(s.endT > 0)) bad = '샷 이상 ' + s.id;
                  }
                } catch (e) {
                  bad = '저장 이상 ' + e.message;
                }
                const v = document.querySelector('.view:not([hidden])');
                return {
                  text: m && m[0],
                  over: document.documentElement.scrollWidth - innerWidth,
                  vover: v ? v.scrollWidth - v.clientWidth : -1,
                  vid: v && v.id,
                  bad,
                };
              })
              .catch(() => null);
            if (!s) continue;
            if (s.text) err('이상한 글자: ' + s.text.replace(/\n/g, ' '));
            if (s.over > 0) err(`가로 넘침 ${w} ${s.vid} ${s.over}`);
            if (s.vover > 1) err(`화면 가로 넘침 ${w} ${s.vid} ${s.vover}`);
            if (s.vover === -1) err('화면이 비었음');
            if (s.bad) err(s.bad);
          }
          await p.close();
        }),
      );
      console.log('씨앗', seeds.join(), '동작', total, '번, 문제', found.size);
      for (const [k, v] of found)
        console.log(`\n■ ${k}  (${v.n}번, 씨앗 ${v.seed}, ${v.w})\n   ${v.log.join(' → ')}\n   ${v.full.split('\n').slice(1, 5).join('\n   ')}`);
      await b.close();
      srv.close();
      process.exitCode = found.size ? 1 : 0;
    });
};
