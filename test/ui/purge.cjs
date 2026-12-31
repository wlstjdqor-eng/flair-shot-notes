// 추출이 끝난 뒤 남은 물을 빼려고 다시 누르는 것. 맛 평가에 머물고, 다음 샷은 준비하면 다시 적는다
const { boot, fake, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(fake);
  await p.goto(url);
  for (let i = 0; i < 2; i++) {
    await p.click('[data-act=connect]');
    await p.waitForTimeout(400);
  }
  await p.evaluate(() => {
    window.__shot.em = true;
  });
  const set = (g, ms) => p.evaluate(x => (window.__shot.base = x), g).then(() => p.waitForTimeout(ms)),
    press = async (bar, ms = 3000) => {
      await p.evaluate(x => (window.__shot.p = x), bar);
      await p.waitForTimeout(ms);
      await p.evaluate(() => (window.__shot.p = 0));
      await p.waitForTimeout(700);
    },
    count = () => p.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).shots.filter(s => !s.example).length),
    where = () => p.evaluate(() => location.hash);
  await p.click('.hero');
  await p.click('[data-act=go]');
  await p.click('[data-act=seq-skip]');
  await p.waitForTimeout(150);
  await p.click('[data-act=seq-skip]');
  await set(160, 1900);
  await p.evaluate(() => (window.__shot.on = performance.now()));
  await p.waitForFunction(() => location.hash.startsWith('#shot/'), null, { timeout: 45000 });
  const at = await where();
  await p.evaluate(() => {
    window.__shot.on = 0;
    window.__shot.w = 0;
    window.__shot.p = window.__shot.f = 0;
  });
  await set(0, 1200);
  await press(5);
  if ((await where()) !== at || (await count()) !== 1) errs.push('물을 빼는데 화면이 바뀜 ' + (await where()));
  // 평가를 저장하고 첫 화면으로 간 뒤에 빼도, 받는 그릇이 저울에 있어도 마찬가지다
  await p.click('[data-taste=overall][data-v="4"]');
  await p.click('[data-act=keep-taste]');
  await p.click('#nav-brew');
  await p.waitForTimeout(300);
  await set(90, 1500);
  await p.evaluate(() => {
    window.__shot.p = 4;
  });
  await set(125, 3000);
  await p.evaluate(() => (window.__shot.p = 0));
  await p.waitForTimeout(700);
  if (!/^(#brew)?$/.test(await where()) || (await count()) !== 1) errs.push('첫 화면에서 물을 뺄 때 ' + (await where()));
  await set(0, 5000);
  await p.reload();
  await p.waitForTimeout(500);
  if ((await p.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).setup.dose)) !== 18) errs.push('빼낸 물을 원두로 셈');
  console.log('물 빼기:', at === (await where()) ? '' : await where(), await count());
  // 추출 화면으로 가면 다시 압력을 따라간다
  await p.evaluate(() => navigator.bluetooth.requestDevice);
  await p.click('[data-act=connect]').catch(() => {});
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    window.__shot.em = true;
  });
  await p.evaluate(() => {
    location.hash = '#go';
  });
  await p.waitForTimeout(1500);
  await p.evaluate(() => (window.__shot.p = 4));
  await p.waitForTimeout(2500);
  const t = await p.evaluate(() => parseFloat(document.getElementById('n-t').textContent));
  if (!(t > 1)) errs.push('다음 샷이 시작되지 않음 ' + t);
  await b.close();
  srv.close();
  done(errs);
};
