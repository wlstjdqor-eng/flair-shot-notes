// 컵을 바꿔 올리기: 처음 보는 컵은 묻고, 떼면 다시 기다린다
const { out, boot, fake, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(fake);
  await p.goto(url);
  // 연결하지 않고 추출을 시작하면 그 자리에서 하나씩 잇는다
  await p.click('.hero');
  await p.click('[data-act=go]');
  await p.waitForFunction(() => document.getElementById('say').textContent.includes('저울과 압력계'));
  await p.click('#acts [data-act=connect]');
  await p.waitForTimeout(300);
  if (!(await p.textContent('#say')).includes('저울도')) errs.push('다음에 이을 기기 ' + (await p.textContent('#say')));
  await p.click('#pair [data-act=connect]');
  await p.waitForTimeout(900);
  await p.click('[data-act=seq-skip]');
  await p.waitForTimeout(150);
  await p.click('[data-act=seq-skip]');
  await p.evaluate(() => (window.__shot.lag = 350));
  // 저울만 연결: 컵을 올리고 바꿀 때는 시작하지 않고, 커피가 떨어지면 시작한다
  const solo = (async () => {
    const q = await b.newPage({ viewport: { width: 1194, height: 760 } });
    q.on('pageerror', e => errs.push(e.stack));
    await q.addInitScript(fake);
    await q.goto(url);
    await q.evaluate(() => navigator.bluetooth.requestDevice());
    await q.click('[data-act=connect]');
    await q.waitForTimeout(900);
    await q.click('.hero');
    await q.click('[data-act=go]');
    await q.waitForSelector('#view-go:not([hidden])');
    if (!(await q.textContent('#say')).includes('압력계도')) errs.push('저울만: 압력계를 권하지 않음');
    await q.click('[data-act=alone]');
    await q.click('[data-act=seq-skip]');
    await q.waitForTimeout(150);
    await q.click('[data-act=seq-skip]');
    await q.evaluate(() => (window.__shot.lag = 350));
    const on = (g, ms) => q.evaluate(x => (window.__shot.base = x), g).then(() => q.waitForTimeout(ms)),
      running = async () => parseFloat(await q.textContent('#n-t')) > 0;
    for (const [g, ms] of [
      [160, 1900],
      [0, 900],
      [205, 2300],
    ]) {
      await on(g, ms);
      if (await running()) errs.push(`저울만: ${g}g에서 잘못 시작`);
    }
    await q.evaluate(() => (window.__shot.on = performance.now() - 8500));
    await q.waitForTimeout(3000);
    if (!(await running())) errs.push('저울만: 커피가 떨어져도 시작되지 않음');
    console.log('   저울만:', await q.textContent('#say'), await q.textContent('#n-t'));
  })();
  const set = (g, ms) => p.evaluate(x => (window.__shot.base = x), g).then(() => p.waitForTimeout(ms)),
    see = async (w, sub = '') => {
      const x = await p.textContent('#say'),
        y = await p.textContent('#sub'),
        z = await p.textContent('#n-w');
      console.log('  ', x, '|', y, '|', z);
      if (!x.includes(w) || !y.includes(sub) || (w !== '컵을 저울에' && !/^0\.0/.test(z))) errs.push(`${w} ${sub} ≠ ${x} ${y} ${z}`);
    };
  await set(160, 1900);
  await see('처음 보는 컵', '160g');
  await p.screenshot({ path: `${out}/k1-ask.png` });
  await p.click('[data-act=cup-save]');
  await see('레버를', '컵 1');
  await p.click('#toast button');
  await p.fill('#cn', '흰 잔');
  await p.click('#dlg button[type=submit]');
  await see('레버를', '흰 잔');
  await set(0, 900);
  await see('컵을 저울에');
  await set(205, 2100);
  await see('처음 보는 컵', '205g');
  await p.click('[data-act=cup-pass]');
  await see('레버를'); // 다른 컵
  await set(0, 400);
  await set(160, 2100);
  await see('레버를', '흰 잔');
  await set(0, 1100);
  await set(205, 2100);
  await see('레버를'); // 저장된 컵은 알아보고, 넘긴 컵은 다시 묻지 않는다
  await set(0, 1200);
  await set(120, 750);
  await set(0, 1600);
  await set(160, 2300);
  await see('레버를', '흰 잔'); // 영점을 잡는 중에 떼도
  await p.evaluate(() => (window.__shot.on = performance.now()));
  await p.waitForTimeout(3000);
  if (!(await p.textContent('#say')).includes('적시는')) errs.push('추출이 시작되지 않음');
  await solo;
  await b.close();
  srv.close();
  done(errs);
};
