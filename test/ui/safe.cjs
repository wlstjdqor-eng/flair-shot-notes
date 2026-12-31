// 하던 것을 잃지 않게: 파일은 이름표대로 받고, 적는 중에 기기 상태가 바뀌어도 칸이 남고, 읽을 수 없는 기록은 따로 남긴다
const { out, boot, fake, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(),
    p = await b.newPage({ viewport: { width: 1194, height: 760 } }),
    files = [];
  p.on('pageerror', e => errs.push(e.stack));
  p.on('request', r => files.push(r.url()));
  await p.addInitScript(fake);
  await p.goto(url + '#plan');
  await p.waitForSelector('#s-grind');
  const mine = files.filter(f => f.startsWith(url) && /\.(js|css)/.test(f)),
    bare = mine.filter(f => !/\?v=\w{8}$/.test(f));
  if (bare.length || mine.length < 11) errs.push(`이름표 없이 받은 파일 ${bare} / ${mine.length}개`);
  const lost = async () => {
    await p.click('#nav-brew');
    await p.click('[data-act=connect]');
    await p.waitForTimeout(300);
    await p.click('[data-act=connect]');
    await p.waitForTimeout(500);
    await p.click('#nav-gear');
    await p.click('[data-row=cups]>summary');
    await p.evaluate(() => (window.__shot.base = 160));
    await p.waitForTimeout(1500);
    await p.click('[data-act=kit-add][data-kit=cups]');
    const name = '[data-kit=cups][data-k=name]';
    await p.fill(name, '');
    await p.type(name, '흰 ');
    await p.evaluate(() => {
      window.__shot.drop['BOOKOO_SC 1']();
    });
    await p.waitForTimeout(900);
    await p.keyboard.type('잔');
    const now = await p.evaluate(q => [document.querySelector(q).value, document.activeElement === document.querySelector(q)], name);
    if (now[0] !== '흰 잔' || !now[1]) errs.push('적던 칸이 사라짐 ' + now);
    await p.keyboard.press('Tab');
    await p.evaluate(() => document.activeElement.blur());
    await p.waitForTimeout(600);
    const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).kit.cups.map(c => [c.name, c.g]));
    if (JSON.stringify(kept) !== '[["흰 잔",160]]') errs.push('컵 이름 저장 ' + JSON.stringify(kept));
    if (!(await p.textContent('#checks')).includes('끊김 1회')) errs.push('끊김을 세지 않음');
    await p.screenshot({ path: `${out}/h1-gear.png` });
  };
  const broken = async () => {
    const q = await b.newPage();
    q.on('pageerror', e => errs.push(e.stack));
    await q.goto(url);
    await q.evaluate(() => {
      addEventListener('pagehide', () => localStorage.setItem('flair-shot-notes-1', '{"v":1,"shots":['), { once: true });
    });
    await q.reload();
    await q.waitForFunction(() => document.getElementById('toast').textContent.includes('읽지 못해'));
    if ((await q.evaluate(() => localStorage.getItem('flair-shot-notes-1-broken'))) !== '{"v":1,"shots":[') errs.push('읽지 못한 기록을 남기지 않음');
    await q.evaluate(() => {
      location.hash = '#plan';
    });
    await q.click('#view-plan [data-key=water][data-step="1"]');
    if ((await q.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).setup.water)) !== 95) errs.push('새로 시작한 뒤 저장 안 됨');
  };
  await Promise.all([lost(), broken()]);
  await b.close();
  srv.close();
  done(errs);
};
