const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// 인터넷이 막힌 환경에서도 실제 글꼴로 보도록 FONT 폴더의 파일을 대신 준다
const font = async b => { const F = process.env.FONT, np = b.newPage.bind(b); b.newPage = async o => { const p = await np(o); if (F) await p.route('https://cdn.jsdelivr.net/npm/pretendard@1.3.9/**', r => r.fulfill({ path: path.join(F, new URL(r.request().url()).pathname.split('pretendard@1.3.9/')[1]), headers: { 'access-control-allow-origin': '*' } })); return p; }; return b; };
const boot = async () => { const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); r.end(b); }); }).listen(0); return { srv, url: `http://localhost:${srv.address().port}/`, b: await font(await chromium.launch()), errs: [] }; };
const flow = async () => {
  const { url, b, errs, srv } = await boot();
  const p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && !/fonts|ERR_/.test(m.text()) && errs.push(m.text()));
  const shot = n => p.screenshot({ path: `${out}/${n}.png` });
  await p.goto(url); await p.waitForTimeout(500); await shot('1-idle');
  await p.click('[data-act=sim]'); await p.waitForTimeout(15000); await shot('2-run');
  await p.waitForFunction(() => location.hash === '#shot', null, { timeout: 60000 }); await p.waitForTimeout(300);
  await p.click('[data-taste=overall][data-v="3"]'); await p.click('[data-taste=balance][data-v="-1"]'); await p.click('[data-taste=spurt][data-v="0"]'); await p.click('[data-note=딸기]'); await shot('3-shot');
  console.log('제안:', await p.textContent('#next'));
  await p.click('[data-act=apply]'); await p.waitForTimeout(300); await shot('4-applied');
  await p.click('#nav-log'); await p.waitForTimeout(200); await shot('5-log'); await p.click('[data-shot=ex-3]'); await p.waitForTimeout(300); await shot('6-channel');
  await p.click('#nav-beans'); await p.waitForTimeout(200); await shot('7-beans'); await p.click('#nav-gear'); await p.waitForTimeout(200); await shot('8-gear');
  await p.reload(); await p.click('#nav-log'); await p.waitForSelector('.shots li'); const kept = await p.locator('.shots li').count(); console.log('새로고침 뒤 기록', kept); if (kept !== 4) errs.push('기록 유지 실패');
  await p.click('#nav-brew'); await p.selectOption('#s-basketId', 'convex'); const cg = await p.inputValue('#s-grind'); console.log('가변직경 시작 분쇄도', cg); if (cg !== '5.2') errs.push('가변직경 시작값'); await p.click('#nav-log'); await p.waitForSelector('.shots li'); await p.click('[data-act=clear-fake]'); console.log('지운 뒤', await p.locator('.shots li').count()); await p.click('#nav-brew'); await p.waitForTimeout(200); await p.click('#nav-beans'); await p.click('[data-act=add-bean]'); await p.fill('#b-name', '<b>테스트</b>'); await p.click('#dlg button[type=submit]'); console.log('원두', await p.textContent('.bean h3'));
  await b.close(); srv.close(); done(errs);
};
const layout = async () => {
  const { url, b, errs, srv } = await boot();
  await Promise.all([[390, 780, 'light'], [720, 800, 'dark'], [1194, 760, 'dark']].map(async ([w, h, d]) => { const q = await b.newPage({ viewport: { width: w, height: h }, colorScheme: d }); q.on('pageerror', e => errs.push(e.stack)); await q.goto(url); for (const v of ['brew', 'log', 'coach', 'beans', 'gear']) { await q.click('#nav-' + v); await q.waitForTimeout(150); const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) errs.push(`${w} ${v} 가로 넘침 ${o}`); if (v === 'brew' || v === 'coach') await q.screenshot({ path: `${out}/n-${w}-${d}-${v}.png` }); } await q.click('#nav-log'); await q.click('[data-shot=ex-2]'); await q.waitForTimeout(200); await q.screenshot({ path: `${out}/n-${w}-${d}-shot.png` }); }));
  await b.close(); srv.close(); done(errs);
};
// 실제 기기 경로: 규격대로 신호를 보내는 가짜 저울(120g 컵, 영점 명령을 무시하는 모드)과 압력계
const device = async () => {
  const { url, b, errs, srv } = await boot(), p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(() => {
    const U = n => `0000${n}-0000-1000-8000-00805f9b34fb`, sum = a => new Uint8Array([...a, a.reduce((x, y) => x ^ y, 0)]);
    const T = window.__shot = { on: 0, w: 0, f: 0, p: 0, em: false };
    const mk = (name, svc, data, cmd, packet) => { let cb; setInterval(() => cb && packet() && cb({ target: { value: new DataView(packet().buffer) } }), 100);
      return { name, addEventListener() {}, gatt: { disconnect() {}, connect: async () => ({ getPrimaryService: async u => { if (u !== svc) throw new Error('x'); return { getCharacteristic: async c => c === cmd ? { writeValue: async v => { if (v[0] === 2 && v[2] === 1) T.em = true; } } : { startNotifications: async () => {}, addEventListener: (_, f) => (cb = f) } }; } }) } }; };
    setInterval(() => { if (!T.on) return; const e = (performance.now() - T.on) / 1000; T.p = e < 8 ? 2 : e < 12 ? 2 + (e - 8) : e < 28 ? 6 : Math.max(0, 6 - (e - 28) * 6); T.f = e < 9 || e > 29.5 ? 0 : 2.05; T.w += T.f * 0.05; }, 50);
    const sc = mk('BOOKOO_SC 1', U('0ffe'), U('ff11'), U('ff12'), () => { const W = Math.round((120 + T.w) * 100), F = Math.round(T.f * 100); return sum([3, 11, 0, 0, 0, 1, 43, W >> 16, W >> 8 & 255, W & 255, 43, F >> 8, F & 255, 90, 0, 0, 0, 0, 0]); });
    const em = mk('BOOKOO_EM 1', U('0fff'), U('ff02'), U('ff01'), () => { const P = Math.round(T.p * 100); return T.em && new Uint8Array([2, 27, 0, 0, P >> 8, P & 255, 80, 0, 0, 0]); });
    const list = [em, sc]; Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => list.shift() } });
  });
  await p.goto(url); await p.click('[data-act=connect]'); await p.waitForTimeout(400); await p.click('[data-act=connect]'); await p.waitForTimeout(400);
  console.log('연결:', await p.textContent('#say')); await p.click('[data-act=arm]'); await p.waitForTimeout(1300);
  const w0 = await p.textContent('#live output[data-k=w]'); await p.screenshot({ path: `${out}/9-ready.png` }); if (!/^0\.0/.test(w0)) errs.push('영점 실패 ' + w0);
  await p.evaluate(() => (window.__shot.on = performance.now())); await p.waitForFunction(() => location.hash === '#shot', null, { timeout: 45000 });
  const s = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('flair-shot-notes-1')), x = d.shots[0]; return { end: x.endT, w: x.finalW, demo: x.demo, drip: d.settings.drip, n: x.data.t.length, kb: JSON.stringify(x).length / 1024 }; });
  console.log('저장된 샷', JSON.stringify(s)); if (s.demo || Math.abs(s.w - 42) > 1.5 || Math.abs(s.end - 29) > 1) errs.push('측정값 이상'); await b.close(); srv.close(); done(errs);
};
// 코치: 가짜 Claude 서버로 실제 SDK 요청을 확인 (돈이 들지 않는다)
const coach = async () => {
  const { url, b, errs, srv } = await boot(), p = await b.newPage({ viewport: { width: 1194, height: 760 } }), sent = []; let mode = 'ok';
  p.on('pageerror', e => errs.push(e.stack));
  await p.route('https://api.anthropic.com/**', async r => { const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    sent.push({ h: q.headers(), body: q.postDataJSON() });
    if (mode === 'bad') return r.fulfill({ status: 401, headers: cors, json: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } });
    await r.fulfill({ status: 200, headers: cors, json: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ reply: '30초에 42g으로 시간은 목표와 비슷해요. 그래서 분쇄도보다 물 온도를 먼저 볼게요.\n<b>다음 샷</b>은 96℃로 올려 보세요.', field: 'water', value: '96' }) }], usage: { input_tokens: 1, output_tokens: 1 } } }); });
  await p.goto(url + '#coach'); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/c1-empty.png` });
  await p.fill('#api-key', 'sk-ant-test-1234'); await p.click('#key-form button'); await p.fill('#ask', '끝이 시었어요'); await p.click('#ask-form button[type=submit]'); await p.waitForSelector('.sug'); await p.screenshot({ path: `${out}/c2-reply.png` });
  const q = sent[0]; console.log('요청', q.body.model, JSON.stringify(q.body.output_config).slice(0, 60), q.body.fallbacks, q.h['anthropic-beta']);
  if (!/끝이 시었어요$/.test(q.body.messages[0].content) || !(q.h['x-api-key'] === 'sk-ant-test-1234' || q.h.authorization === 'Bearer sk-ant-test-1234')) errs.push('요청 내용 ' + JSON.stringify([Object.keys(q.h), q.body.messages[0].content.slice(-60)])); if (await p.locator('.msg b >> text=다음 샷').count()) errs.push('답변이 HTML로 해석됨');
  if (await p.evaluate(() => localStorage.getItem('flair-shot-notes-1').includes('sk-ant'))) errs.push('백업에 키 포함');
  mode = 'bad'; await p.click('[data-quick="시었어요"]'); await p.waitForSelector('.err'); console.log('오류 안내:', await p.textContent('.err')); if (await p.inputValue('#ask') !== '시었어요') errs.push('질문이 사라짐');
  await p.click('.sug button'); await p.waitForTimeout(300); console.log('적용된 온도', await p.inputValue('#s-water')); if (await p.inputValue('#s-water') !== '96') errs.push('적용 실패'); await p.screenshot({ path: `${out}/c3-applied.png` });
  // claude.ai 안에서 열렸을 때: 허용/거절
  for (const [name, use] of [['허용', `async () => async (m, o) => { window.__m = m; return { text: '{"reply":"좋아요","field":"grind","value":"4.6"}', truncated: false }; }`], ['거절', 'async () => null']]) {
    const x = await b.newPage({ viewport: { width: 1194, height: 760 } }); x.on('pageerror', e => errs.push(e.stack)); await x.addInitScript(`window.claude = { use: ${use} }`);
    await x.goto(url + '#coach'); await x.fill('#ask', '시었어요'); await x.click('#ask-form button[type=submit]'); await x.waitForSelector(name === '허용' ? '.sug' : '.err');
    console.log('미리보기', name, await x.textContent('#ask-form button')); if (name === '거절' && (await x.textContent('#ask-form button')) !== '질문 복사') errs.push('복사로 안 넘어감');
  }
  await b.close(); srv.close(); done(errs);
};
const done = errs => { console.log(errs.length ? '오류:\n' + errs.join('\n') : '화면 오류 없음'); process.exitCode = errs.length ? 1 : 0; };
({ flow, layout, device, coach })[process.argv[3]]().catch(e => { console.error(e); process.exit(1); });
