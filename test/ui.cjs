const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// 인터넷이 막힌 환경에서도 실제 글꼴로 보도록 FONT 폴더의 파일을 대신 준다
const font = async b => { const F = process.env.FONT, np = b.newPage.bind(b); b.newPage = async o => { const p = await np(o); p.setDefaultTimeout(8000); if (F) await p.route('https://cdn.jsdelivr.net/npm/pretendard@1.3.9/**', r => r.fulfill({ path: path.join(F, new URL(r.request().url()).pathname.split('pretendard@1.3.9/')[1]), headers: { 'access-control-allow-origin': '*' } })); return p; }; return b; };
const boot = async () => { const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(0); return { srv, url: `http://localhost:${srv.address().port}/`, b: await font(await chromium.launch()), errs: [] }; };
const flow = async () => {
  const { url, b, errs, srv } = await boot();
  const p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && !/fonts|ERR_/.test(m.text()) && errs.push(m.text()));
  const shot = n => p.screenshot({ path: `${out}/${n}.png` });
  await p.goto(url); await p.waitForTimeout(500); await shot('1-idle');
  await p.click('[data-act=sim]'); await p.waitForTimeout(15000); await shot('2-run');
  await p.waitForFunction(() => location.hash === '#shot', null, { timeout: 60000 }); await p.waitForTimeout(300);
  await p.click('[data-taste=overall][data-v="3"]'); await p.click('[data-taste=balance][data-v="-1"]'); await p.click('[data-taste=spurt][data-v="0"]'); await p.click('#taste-more summary'); await p.click('[data-note=딸기]'); await shot('3-shot');
  console.log('제안:', await p.textContent('#next'));
  await p.click('[data-act=apply]'); await p.waitForTimeout(300); await shot('4-applied');
  await p.click('#nav-log'); await p.waitForTimeout(200); await shot('5-log'); await p.click('[data-shot=ex-3]'); await p.click('#deep>summary'); await p.waitForTimeout(300); await shot('6-channel');
  await p.click('#nav-beans'); await p.waitForTimeout(200); await shot('7-beans'); await p.click('#nav-gear'); await p.waitForTimeout(200); await shot('8-gear');
  await p.reload(); await p.click('#nav-log'); await p.waitForSelector('.shots li'); const kept = await p.locator('.shots li').count(); console.log('새로고침 뒤 기록', kept); if (kept !== 4) errs.push('기록 유지 실패');
  await p.click('#nav-brew'); await p.click('#more>summary'); await p.selectOption('#s-basketId', 'convex'); const cg = await p.inputValue('#s-grind'); console.log('가변직경 시작 분쇄도', cg); if (cg !== '5.2') errs.push('가변직경 시작값'); await p.click('#nav-beans'); await p.click('[data-act=add-bean]'); await p.screenshot({ path: `${out}/7-add.png` }); await p.fill('#b-name', '[테스트로스터스] <b>에티오피아</b> 내추럴'); await p.click('#dlg button[type=submit]'); const bn = await p.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).beans[0]); if (bn.name !== '<b>에티오피아</b> 내추럴' || bn.roaster !== '테스트로스터스' || !(await p.textContent('#view-beans')).includes(bn.name)) errs.push('원두 이름 나누기 ' + JSON.stringify(bn));
  await b.close(); srv.close(); done(errs);
};
const layout = async () => {
  const { url, b, errs, srv } = await boot();
  await Promise.all([[390, 780, 'light'], [720, 800, 'dark'], [1194, 760, 'dark']].map(async ([w, h, d]) => { const q = await b.newPage({ viewport: { width: w, height: h }, colorScheme: d }); q.on('pageerror', e => errs.push(e.stack)); await q.goto(url); for (const v of ['brew', 'log', 'coach', 'beans', 'gear']) { await q.click('#nav-' + v); await q.waitForTimeout(150); const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(`${w} ${v} 가로 넘침 ${o}`); if (v === 'brew' || v === 'coach') await q.screenshot({ path: `${out}/n-${w}-${d}-${v}.png` }); } await q.click('#nav-log'); await q.click('[data-shot=ex-2]'); await q.waitForTimeout(200); await q.screenshot({ path: `${out}/n-${w}-${d}-shot.png` }); }));
  await b.close(); srv.close(); done(errs);
};
// 규격대로 신호를 보내는 가짜 저울과 압력계. lag은 영점 명령에 저울이 반응하기까지 걸리는 시간(ms)
const fake = () => {
    const U = n => `0000${n}-0000-1000-8000-00805f9b34fb`, sum = a => new Uint8Array([...a, a.reduce((x, y) => x ^ y, 0)]);
    const T = window.__shot = { base: 0, zero: 0, on: 0, w: 0, f: 0, p: 0, em: false, lag: 0 };
    const mk = (name, svc, data, cmd, packet) => { let cb; setInterval(() => cb && packet() && cb({ target: { value: new DataView(packet().buffer) } }), 100);
      return { name, addEventListener() {}, gatt: { disconnect() {}, connect: async () => ({ getPrimaryService: async u => { if (u !== svc) throw new Error('x'); return { getCharacteristic: async c => c === cmd ? { writeValue: async v => { if (v[0] === 2 && v[2] === 1) T.em = true; if (v[0] === 3) setTimeout(() => (T.zero = T.base + T.w), T.lag); } } : { startNotifications: async () => {}, addEventListener: (_, f) => (cb = f) } }; } }) } }; };
    setInterval(() => { if (!T.on) return; const e = (performance.now() - T.on) / 1000; T.p = e < 8 ? Math.min(2, e * 0.4) : e < 12 ? 2 + (e - 8) : e < 28 ? 6 : Math.max(0, 6 - (e - 28) * 6); T.f = e < 9 || e > 29.5 ? 0 : 2.05; T.w += T.f * 0.05; }, 50);
    const sc = mk('BOOKOO_SC 1', U('0ffe'), U('ff11'), U('ff12'), () => { const W = Math.round(Math.abs(T.base + T.w - T.zero) * 100), sg = T.base + T.w - T.zero < 0 ? 45 : 43, F = Math.round(T.f * 100); return sum([3, 11, 0, 0, 0, 1, sg, W >> 16, W >> 8 & 255, W & 255, 43, F >> 8, F & 255, 90, 0, 0, 0, 0, 0]); });
    const em = mk('BOOKOO_EM 1', U('0fff'), U('ff02'), U('ff01'), () => { const P = Math.round(T.p * 100); return T.em && new Uint8Array([2, 27, 0, 0, P >> 8, P & 255, 80, 0, 0, 0]); });
    const list = [em, sc]; Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => list.shift() } });
};
// 실제 기기 경로: 규격대로 신호를 보내는 가짜 저울(120g 컵, 영점 명령을 무시하는 모드)과 압력계
const device = async () => {
  const { url, b, errs, srv } = await boot(), p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(fake);
  await p.goto(url); await p.click('[data-act=connect]'); await p.waitForTimeout(400); await p.click('[data-act=connect]'); await p.waitForTimeout(400);
  console.log('연결:', await p.textContent('#say')); const set = (g, ms = 1300) => p.evaluate(x => (window.__shot.base = x), g).then(() => p.waitForTimeout(ms)), say = async w => { const x = await p.textContent('#say'); console.log('  ', x, '|', await p.textContent('#sub')); if (!x.includes(w)) errs.push(`${w} ≠ ${x}`); };
  await p.evaluate(() => { location.hash = '#gear'; }); const put = async (k, i, v) => { const q = `[data-kit=${k}][data-i="${i}"][data-k=g]`; await p.fill(q, v); await p.press(q, 'Tab'); }; for (const id of ['pf', 'cups']) await p.click(`[data-row=${id}]>summary`); await put('pf', 1, '470'); await put('baskets', 0, '40'); await set(480, 1500); await p.click('[data-act=kit-now][data-kit=pf][data-i="0"]'); await set(0); await set(22, 1500); await p.click('[data-act=kit-now][data-kit=baskets][data-i="1"]'); console.log(await p.textContent('#known')); await set(0); await set(160, 1500); await p.click('[data-act=kit-add][data-kit=cups]'); await p.fill('[data-kit=cups][data-k=name]', '흰 잔'); await p.press('[data-kit=cups][data-k=name]', 'Tab'); const reg = await p.evaluate(() => [...document.querySelectorAll('.kit [data-k=g]')].map(x => x.value).join()); if (reg !== '480,470,40,22,160') errs.push('등록 ' + reg); await set(0, 600); await p.screenshot({ path: `${out}/s0-gear.png`, fullPage: true }); await p.locator('.kit').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/s0-gear.png` }); await p.locator('[data-act=kit-add][data-kit=cups]').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/s0-cups.png` }); await p.evaluate(() => { location.hash = '#brew'; }); await p.fill('#s-dose', '18.2'); await p.press('#s-dose', 'Tab'); await p.waitForTimeout(1500);
  const big = async w => { const x = await p.textContent('#one'); console.log('     ', x.replace(/\s+/g, ' ').trim()); if (!x.includes(w)) errs.push(`${w} ≠ ${x}`); }; await p.screenshot({ path: `${out}/s0-start.png` });
  await say('도징 컵'); await set(82, 1700); await say('원두를 담아'); await big('목표 18.2g'); await set(100.3); await big('딱 맞아요'); await p.screenshot({ path: `${out}/s1-beans.png` }); await set(0, 2300); await say('포터필터를 올려'); await big('4.8'); await p.click('#one-less'); await big('4.7'); await p.click('#one-more'); await big('4.8'); await p.screenshot({ path: `${out}/s2-grind.png` }); await set(520); await say('끼워'); await big('18.0'); await set(535); await big('18.0'); await p.screenshot({ path: `${out}/s2-pf.png` }); await set(0); await say('컵을 올려'); await big('94℃'); await p.screenshot({ path: `${out}/s3-cup.png` }); await set(160, 1900); await say('레버를'); if (!(await p.textContent('#sub')).startsWith('흰 잔')) errs.push('컵 못 알아봄');
  const w0 = await p.textContent('#n-w'); await p.screenshot({ path: `${out}/9-ready.png` }); if (!/^0\.0/.test(w0)) errs.push('영점 실패 ' + w0);
  // 물을 채우다 살짝 눌린 것은 추출로 세지 않는다
  await p.evaluate(() => { window.__shot.p = 1; setTimeout(() => (window.__shot.p = 0), 600); }); await p.waitForFunction(() => document.getElementById('say').textContent.includes('적시는')); await p.waitForFunction(() => document.getElementById('say').textContent.includes('레버를'));
  await p.evaluate(() => (window.__shot.on = performance.now())); setTimeout(() => p.screenshot({ path: `${out}/s5-run.png` }).catch(() => {}), 19000); p.waitForSelector('.strip.now', { timeout: 45000 }).then(() => p.screenshot({ path: `${out}/s6-now.png` })).catch(() => errs.push('레버 풀기 알림 없음')); await p.waitForFunction(() => location.hash === '#shot', null, { timeout: 45000 });
  const s = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('flair-shot-notes-1')), x = d.shots[0]; return { aim: d.setup.aim, next: d.setup.dose, dose: x.setup.dose, m: x.measured, end: x.endT, w: x.finalW, demo: x.demo, drip: d.settings.drip, n: x.data.t.length, kb: JSON.stringify(x).length / 1024 }; });
  console.log('저장된 샷', JSON.stringify(s)); if (s.next !== 18.2 || s.aim != null) errs.push('목표 도징이 바뀜'); if (s.dose !== 18 || s.m.beans !== 18.3 || s.m.grounds !== 18 || s.m.cup !== '흰 잔' || s.m.pfName !== '포터필터 1') errs.push('저울 순서 값 이상'); await p.waitForTimeout(300); console.log(await p.textContent('.did')); const ph = await p.evaluate(() => document.querySelector('#detail').clientHeight); if (ph < 400) errs.push('그래프 높이 ' + ph); await p.screenshot({ path: `${out}/s4-shot.png` }); if (s.demo || Math.abs(s.w - 42) > 1.5 || Math.abs(s.end - 28.9) > 0.5) errs.push('측정값 이상'); await b.close(); srv.close(); done(errs);
};
// 컵을 바꿔 올리기: 처음 보는 컵은 묻고, 떼면 다시 기다린다
const cups = async () => {
  const { url, b, errs, srv } = await boot(), p = await b.newPage({ viewport: { width: 1194, height: 760 } }); p.on('pageerror', e => errs.push(e.stack)); await p.addInitScript(fake); await p.goto(url);
  await p.click('[data-act=connect]'); await p.waitForTimeout(300); await p.click('[data-act=connect]'); await p.waitForTimeout(900); await p.click('[data-act=seq-skip]'); await p.waitForTimeout(150); await p.click('[data-act=seq-skip]'); await p.evaluate(() => (window.__shot.lag = 350));
  // 저울만 연결: 컵을 올리고 바꿀 때는 시작하지 않고, 커피가 떨어지면 시작한다
  const solo = (async () => {
    const q = await b.newPage({ viewport: { width: 1194, height: 760 } }); q.on('pageerror', e => errs.push(e.stack)); await q.addInitScript(fake); await q.goto(url); await q.evaluate(() => navigator.bluetooth.requestDevice());
    await q.click('[data-act=connect]'); await q.waitForTimeout(900); await q.click('[data-act=seq-skip]'); await q.waitForTimeout(150); await q.click('[data-act=seq-skip]'); await q.evaluate(() => (window.__shot.lag = 350));
    const on = (g, ms) => q.evaluate(x => (window.__shot.base = x), g).then(() => q.waitForTimeout(ms)), running = async () => parseFloat(await q.textContent('#n-t')) > 0;
    for (const [g, ms] of [[160, 1900], [0, 900], [205, 2300]]) { await on(g, ms); if (await running()) errs.push(`저울만: ${g}g에서 잘못 시작`); }
    await q.evaluate(() => (window.__shot.on = performance.now() - 8500)); await q.waitForTimeout(3000); if (!(await running())) errs.push('저울만: 커피가 떨어져도 시작되지 않음'); console.log('   저울만:', await q.textContent('#say'), await q.textContent('#n-t'));
  })();
  const set = (g, ms) => p.evaluate(x => (window.__shot.base = x), g).then(() => p.waitForTimeout(ms)), see = async (w, sub = '') => { const x = await p.textContent('#say'), y = await p.textContent('#sub'), z = await p.textContent('#n-w'); console.log('  ', x, '|', y, '|', z); if (!x.includes(w) || !y.includes(sub) || w !== '컵을 올려' && !/^0\.0/.test(z)) errs.push(`${w} ${sub} ≠ ${x} ${y} ${z}`); };
  await set(160, 1900); await see('처음 보는 컵', '160g'); await p.screenshot({ path: `${out}/k1-ask.png` }); await p.click('[data-act=cup-save]'); await see('레버를', '컵 1'); await p.click('#toast button'); await p.fill('#cn', '흰 잔'); await p.click('#dlg button[type=submit]'); await see('레버를', '흰 잔');
  await set(0, 900); await see('컵을 올려'); await set(205, 2100); await see('처음 보는 컵', '205g'); await p.click('[data-act=cup-pass]'); await see('레버를'); // 다른 컵
  await set(0, 400); await set(160, 2100); await see('레버를', '흰 잔'); await set(0, 1100); await set(205, 2100); await see('레버를'); // 저장된 컵은 알아보고, 넘긴 컵은 다시 묻지 않는다
  await set(0, 1200); await set(120, 750); await set(0, 1600); await set(160, 2300); await see('레버를', '흰 잔'); // 영점을 잡는 중에 떼도
  await p.evaluate(() => (window.__shot.on = performance.now())); await p.waitForTimeout(3000); if (!(await p.textContent('#say')).includes('적시는')) errs.push('추출이 시작되지 않음');
  await solo;
  await b.close(); srv.close(); done(errs);
};
// 백업 파일
const backup = async () => {
  const { url, b, errs, srv } = await boot(), { decode } = await import(path.join(root, 'js/code.js')), tail = u => u.slice(u.indexOf('#'));
  // 파일로 저장하고 다시 불러오기, 쌓였을 때만 알리기, 예시는 Claude에게 보내지 않기
  const bk = await b.newContext({ viewport: { width: 1194, height: 760 }, acceptDownloads: true }), g = await bk.newPage(); g.on('pageerror', e => errs.push(e.stack)); g.setDefaultTimeout(8000); await bk.route('https://claude.ai/**', r => r.fulfill({ status: 200, body: 'claude' })); await g.goto(url + '#log'); await g.waitForSelector('.shots a'); if (await g.locator('.due').count()) errs.push('예시뿐인데 저장하라고 함');
  await g.evaluate(async () => { const st = await import('./js/store.js'), d = st.db, one = d.shots[0]; for (let i = 0; i < 11; i++) d.shots.push({ ...one, id: 'r' + i, example: false, at: Date.now() - i * 36e5 }); st.save(); }); await g.reload(); await g.waitForSelector('.due'); const mine = await g.locator('.shots a').count(); if (mine !== 11) errs.push('예시가 안 숨음 ' + mine); await g.screenshot({ path: `${out}/b1-due.png` });
  const [dl] = await Promise.all([g.waitForEvent('download'), g.click('.due button')]), file = `${out}/backup.json`; await dl.saveAs(file); if (!/^flair-shot-notes-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename())) errs.push('파일 이름 ' + dl.suggestedFilename()); await g.waitForSelector('.due', { state: 'detached' });
  await g.evaluate(() => { location.hash = '#gear'; }); await g.waitForSelector('#restore-file', { state: 'attached' }); if (!(await g.textContent('#view-gear')).includes('모두 저장됨')) errs.push('저장 표시 이상'); await g.click('[data-row=backup]>summary'); await g.locator('[data-act=backup-file]').scrollIntoViewIfNeeded(); await g.screenshot({ path: `${out}/b2-gear.png` });
  await g.evaluate(() => { localStorage.clear(); }); await g.goto('about:blank'); await g.goto(url + '#gear'); await g.setInputFiles('#restore-file', file); await g.waitForFunction(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).shots.length === 14); await g.setInputFiles('#restore-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await g.waitForFunction(() => document.getElementById('toast').textContent.includes('읽을 수 없어요'));
  await g.evaluate(() => { location.hash = '#log'; }); await g.waitForSelector('.shots a'); await g.click('[data-act=pick]'); await g.click('.shots a[data-shot=r1]'); await g.click('.shots a[data-shot=r2]'); await g.screenshot({ path: `${out}/b3-pick.png` }); if (!g.url().endsWith('#log')) errs.push('고르는 중에 샷이 열림');
  const left = () => g.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).shots.map(s => s.id).join()), was = await left(); await g.click('[data-act=pick-del]'); if (/r1,|r2,/.test(await left())) errs.push('기록이 안 지워짐'); await g.click('#toast button'); if ((await left()).split(',').sort().join() !== was.split(',').sort().join()) errs.push('되돌리기 실패');
  await g.click('.shots a[data-shot=r3]'); await g.click('[data-act=del-shot]'); await g.waitForSelector('.shots a'); if ((await left()).includes('r3,')) errs.push('샷 화면에서 안 지워짐'); await g.screenshot({ path: `${out}/b4-log.png` });
  await g.click('.shots a[data-shot=r0]'); const [cw] = await Promise.all([bk.waitForEvent('page'), g.click('[data-act=talk]')]); await cw.waitForLoadState(); const sent = decode(tail(cw.url())); if (sent.example || !sent.past.length || sent.past.some(x => x.example)) errs.push('예시 샷이 전달됨'); await bk.close();
  await b.close(); srv.close(); done(errs);
};
// 코치: Claude 열기, 답 가져오기, 음성 입력 (claude.ai에는 접속하지 않는다)
const coach = async () => {
  const { url, b, errs, srv } = await boot(), ctx = await b.newContext({ viewport: { width: 1194, height: 760 }, permissions: ['clipboard-read', 'clipboard-write'] }), opened = [];
  await ctx.route('https://claude.ai/**', r => { opened.push(r.request().url()); return r.fulfill({ status: 200, body: 'claude' }); });
  ctx.setDefaultTimeout(8000); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(() => { window.webkitSpeechRecognition = window.SpeechRecognition = class { start() { setTimeout(() => window.__deny ? (this.onerror({ error: 'service-not-allowed' }), this.onend()) : this.onresult({ results: [[{ transcript: '끝이 시었어요' }]] }), 30); } stop() { setTimeout(() => this.onend(), 10); } }; });
  await p.goto(url + '#coach'); await p.waitForSelector('#ask'); await p.screenshot({ path: `${out}/c1-empty.png` });
  await p.click('.mic'); await p.waitForFunction(() => document.getElementById('ask').value === '끝이 시었어요'); await p.screenshot({ path: `${out}/c2-mic.png` });
  const { decode } = await import(path.join(root, 'js/code.js')), { answerHash } = await import(path.join(root, 'js/relay.js')), tail = u => u.slice(u.indexOf('#'));
  const pops = async act => { const [w] = await Promise.all([ctx.waitForEvent('page'), act()]); await w.waitForLoadState(); const u = w.url(); await w.close(); await p.bringToFront(); if (!/^https:\/\/claude\.ai\/artifact\/\w+#a-[0-9A-Za-z]+$/.test(u) || tail(u).length > 125) errs.push('코치 창 주소 이상 ' + u.length); return u; };
  const typed = decode(tail(await pops(() => p.click('#ask-form button[type=submit]')))); if (!typed || typed.q !== '끝이 시었어요') errs.push('질문 없음'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/c3-waiting.png` });
  // 저울을 연결하지 않은 채 돌아오면 묻지 않고 바로 적용된 화면이 나온다
  const bring = async raw => { const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.stack)); await q.goto(url + answerHash(raw)); await q.waitForSelector('#s-grind'); await q.waitForTimeout(200); return q; };
  let q = await bring('30초에 42g이라 시간은 괜찮아요. <b>물</b>을 조금 낮춰 볼게요.\n\n[적용] 물 온도=96'); if (await q.evaluate(() => document.getElementById('dlg').open)) errs.push('필요 없는 창이 뜸'); if ((await q.inputValue('#s-water')) !== '96' || q.url().includes('#set')) errs.push('새 탭 적용 안 됨'); if (await q.evaluate(() => history.length) > 2) errs.push('탭을 닫을 수 없게 기록이 늘어남'); await q.close();
  await p.waitForSelector('.changed'); await p.evaluate(() => { location.hash = '#coach'; }); await p.waitForSelector('.msgs [data-act=set-advice]'); await p.screenshot({ path: `${out}/c4-answer.png` });
  if (await p.locator('.msg > p b').count()) errs.push('답변이 HTML로 해석됨');
  const val = async (id, want, why) => { const v = await p.inputValue(id); if (v !== want) errs.push(`${why}: ${id} ${v}`); };
  await p.click('.msgs [data-act=set-advice]'); await p.waitForSelector('.changed'); await val('#s-water', '96', '적용'); await val('#s-grind', '4.8', '적용'); await p.screenshot({ path: `${out}/a1-applied.png` });
  // 도징을 직접 고친 뒤 취소하면 도징은 남고 물 온도만 돌아온다
  await p.fill('#s-dose', '18.4'); await p.press('#s-dose', 'Tab'); await p.click('[data-act=drop-change]'); await val('#s-water', '94', '취소'); await val('#s-dose', '18.4', '취소');
  // 대화를 지워도 내역에서 다시 고를 수 있다
  await p.evaluate(() => { location.hash = '#coach'; }); await p.click('[data-act=clear-chat]'); await p.evaluate(() => { location.hash = '#brew'; }); await p.click('[data-act=advice]'); await p.waitForSelector('.adv'); await p.click('.adv summary'); await p.screenshot({ path: `${out}/a2-list.png` });
  await p.click('.adv [data-act=set-advice]'); await p.waitForSelector('.changed'); await val('#s-water', '96', '내역에서 적용'); await val('#s-dose', '18', '내역에서 적용'); if (await p.evaluate(() => document.getElementById('dlg').open)) errs.push('창이 안 닫힘');
  await p.click('[data-act=advice]'); console.log('내역 버튼:', await p.textContent('.adv .btn')); await p.click('.adv [data-act=drop-advice]'); await val('#s-water', '94', '내역에서 취소'); await p.click('#dlg [data-act=close]');
  // 코치 창으로 묻고 한 번에 적용하기
  await p.evaluate(() => { location.hash = '#coach'; window.__deny = true; }); await p.waitForTimeout(200); await p.click('.mic'); await p.waitForTimeout(200); if (await p.locator('.mic').count()) errs.push('안 되는 마이크가 남음');
  await p.evaluate(() => { location.hash = '#log'; }); await p.click('.shots a'); await p.waitForSelector('[data-act=talk]'); await p.screenshot({ path: `${out}/r0-shot.png` });
  await p.evaluate(() => { document.querySelector('[data-taste=balance][data-v="-1"]').click(); }); await p.evaluate(() => { localStorage.setItem('flair-coach-open', Date.now()); });
  const link = await pops(() => p.click('[data-act=talk]')), T = '30초에 42g이라 흐름은 좋았어요. 다만 살짝 시었으니 조금만 더 곱게 갈아서 단맛을 끌어내 볼게요. 나머지는 그대로 두면 무엇이 바뀌었는지 알기 쉬워요.\n\n[적용] 분쇄도=4.6'; await p.evaluate(() => { localStorage.setItem('flair-coach-open', Date.now()); });
  const mock = `window.claude = { use: async () => async (m, o) => { (window.__m = window.__m || []).push(m); if (window.__fail) { window.__fail = false; throw { code: 'rate_limited' }; } const T = ${JSON.stringify(T)}; o.onText({ text: 'Thinking...', delta: '' }); await new Promise(r => setTimeout(r, window.__slow || 700)); for (let i = 4; i <= T.length; i += 4) { o.onText({ text: T.slice(0, i) }); await new Promise(r => setTimeout(r, 20)); } return { text: T, truncated: false }; } }`;
  const w = await b.newPage({ viewport: { width: 1194, height: 760 } }); w.on('pageerror', e => errs.push(e.stack)); await w.addInitScript(mock);
  await w.addInitScript('window.__slow = 5600'); await w.goto(url + tail(link)); await w.waitForSelector('#look'); await w.waitForTimeout(2300); await w.screenshot({ path: `${out}/r1-look.png` }); if ((await w.textContent('#typed')) !== '') errs.push('생각 중에 글자가 보임'); await w.waitForTimeout(2700); await w.screenshot({ path: `${out}/r2-look2.png` }); await w.waitForSelector('.scan.read'); await w.waitForTimeout(400); await w.screenshot({ path: `${out}/r3-typing.png` }); await w.waitForSelector('.plan'); await w.waitForTimeout(900); await w.screenshot({ path: `${out}/r4-done.png` });
  if (!(await w.textContent('.plan')).includes('4.8 → 4.6')) errs.push('제안 이상'); const m0 = await w.evaluate(() => window.__m[0][0].content); if (!m0.includes('살짝 심') || !m0.includes('이전 샷(최신순)') || !m0.includes('다음 샷에서 바꿀 한 가지')) errs.push('코치 창에 기록이 안 넘어감');
  await w.evaluate(() => { window.__fail = true; window.__slow = 200; }); await w.fill('#relay-ask', '왜 그런가요?'); await w.click('#relay form button'); await w.waitForSelector('#relay .err'); await w.click('#relay .err-box .btn'); await w.waitForSelector('.plan'); if (await w.evaluate(() => window.__m[2].length) !== 3) errs.push('이어서 묻기 이상'); await w.waitForTimeout(300); await w.screenshot({ path: `${out}/r5-more.png` });
  const href = await w.getAttribute('.plan a', 'href'); if (!href.startsWith('https://wlstjdqor-eng.github.io/flair-shot-notes/#set-')) errs.push('돌아오는 주소 이상');
  // 좁고 어두운 화면, 샷 없이 열었을 때
  const n = await b.newPage({ viewport: { width: 390, height: 780 }, colorScheme: 'dark' }); n.on('pageerror', e => errs.push(e.stack)); await n.addInitScript(mock); await n.goto(url + tail(link)); await n.waitForSelector('.plan'); await n.waitForTimeout(700); await n.screenshot({ path: `${out}/r6-phone.png` }); if (await n.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push('코치 창 가로 넘침');
  await n.goto('about:blank'); await n.goto(url); await n.waitForSelector('#relay.wait'); await n.screenshot({ path: `${out}/r7-welcome.png` }); await n.click('#relay .link'); await n.waitForSelector('#view-brew:not([hidden])'); if (await n.locator('#relay').count()) errs.push('둘러보기 이상');
  // 저울이 연결된 탭이 따로 있으면 그쪽으로 돌려보낸다
  q = await bring('조금 더 곱게.\n\n[적용] 분쇄도=4.6'); await q.waitForSelector('[data-act=tab-close]'); await q.screenshot({ path: `${out}/r8-back.png` }); if ((await q.inputValue('#s-grind')) !== '4.6') errs.push('새 탭 적용 안 됨');
  await p.waitForSelector('.changed'); await val('#s-grind', '4.6', '원래 탭 적용'); console.log('한 번에 적용:', await p.textContent('.changed')); await q.click('[data-act=tab-stay]'); if (await q.evaluate(() => document.getElementById('dlg').open)) errs.push('창이 안 닫힘'); await q.close();
  // 분석을 거듭해도 코치 창은 하나만 남고, 답이 돌아오면 닫힌다. claude.ai가 창 연결을 끊어도 오류 없이 넘어간다
  for (const cut of [false, true]) {
    const c2 = await b.newContext({ viewport: { width: 1194, height: 760 } }); c2.setDefaultTimeout(8000); await c2.route('https://claude.ai/**', r => r.fulfill({ status: 200, body: 'claude', headers: cut ? { 'Cross-Origin-Opener-Policy': 'same-origin' } : {} }));
    const a = await c2.newPage(); a.on('pageerror', e => errs.push(e.stack)); await a.goto(url + '#log'); await a.click('.shots a'); const count = () => c2.pages().filter(x => x.url().startsWith('https://claude.ai')).length;
    for (let i = 0; i < 2; i++) { const [w] = await Promise.all([c2.waitForEvent('page'), a.click('[data-act=talk]')]); await w.waitForLoadState(); await a.bringToFront(); }
    await a.waitForTimeout(200); const two = count(), r = await c2.newPage(); await r.goto(url + answerHash('곱게.\n\n[적용] 분쇄도=4.6')); await r.waitForSelector('.changed'); await a.bringToFront(); await a.waitForSelector('.changed'); await a.waitForTimeout(200);
    console.log(cut ? '창 연결이 끊긴 때' : '보통', '코치 창', two, '→', count()); if (!cut && (two !== 1 || count() !== 0)) errs.push('코치 창이 쌓임'); await c2.close();
  }
  const pad = await b.newContext({ viewport: { width: 1194, height: 760 }, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' }), ip = await pad.newPage(); await ip.addInitScript(() => { window.webkitSpeechRecognition = class {}; }); await ip.goto(url + '#coach'); await ip.waitForSelector('#ask'); if (await ip.locator('.mic').count()) errs.push('아이패드 앱 브라우저에 마이크가 보임'); await ip.screenshot({ path: `${out}/a6-pad.png` });
  // claude.ai 안에서 열렸을 때: 허용/거절
  for (const [name, use] of [['허용', `async () => async (m, o) => { window.__m = m; const T = '30초에 42g이라 흐름은 좋았어요. 조금만 더 곱게 갈아 볼게요.\\n\\n[적용] 분쇄도=4.6'; await new Promise(r => setTimeout(r, 500)); for (let i = 4; i <= T.length; i += 4) { o.onText({ text: T.slice(0, i) }); (window.__seen = window.__seen || []).push(document.getElementById('typed') && document.getElementById('typed').textContent); await new Promise(r => setTimeout(r, 25)); } return { text: T, truncated: false }; }`], ['거절', 'async () => null']]) {
    const x = await b.newPage({ viewport: { width: 1194, height: 760 } }); x.on('pageerror', e => errs.push(e.stack)); await x.addInitScript(`window.claude = { use: ${use} }`);
    await x.goto(url + '#coach'); await x.waitForSelector('#ask'); if (await x.locator('.mic').count()) errs.push('claude.ai 안에 마이크가 보임'); await x.fill('#ask', '시었어요'); await x.click('#ask-form button[type=submit]'); if (name === '허용') { await x.waitForTimeout(250); await x.screenshot({ path: `${out}/b1-look.png` }); console.log('기다릴 때:', await x.textContent('#look')); await x.waitForTimeout(550); await x.screenshot({ path: `${out}/b2-typing.png` }); }
    await x.waitForSelector(name === '허용' ? '.sug' : '.err');
    if (name === '허용') { const seen = await x.evaluate(() => window.__seen); if (new Set(seen).size < 5 || seen.some(t => /\[/.test(t || ''))) errs.push('써지는 모습 이상'); if (!(await x.textContent('.sug')).includes('4.8 → 4.6')) errs.push('제안 없음'); await x.screenshot({ path: `${out}/b3-done.png` });
      await x.evaluate(() => { location.hash = '#log'; }); await x.click('.shots a'); await x.waitForTimeout(100); await x.click('[data-act=talk]'); await x.waitForSelector('#look'); await x.waitForFunction(() => document.querySelectorAll('.sug').length === 2); console.log('한 번에 묻기:', await x.locator('.msg.me').last().textContent()); }
    console.log('미리보기', name, await x.textContent('#ask-form button[type=submit]'));
  }
  await b.close(); srv.close(); done(errs);
};
const done = errs => { console.log(errs.length ? '오류:\n' + errs.join('\n') : '화면 오류 없음'); process.exitCode = errs.length ? 1 : 0; };
({ flow, layout, device, coach, backup, cups })[process.argv[3]]().catch(e => { console.error(e); process.exit(1); });
