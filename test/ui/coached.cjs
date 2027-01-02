// 코치의 갈래와 추출 목록: 고르고, 거르고, 기록에 다녀오고, 핸드드립으로 건너간다
const { out, boot, done } = require('./common.cjs');
const demo = require('../../tools/demo.cjs'),
  VIEWS = require('../../tools/views.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    is = (why, got, want) => JSON.stringify(got) === JSON.stringify(want) || errs.push(`${why}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
  const p = await b.newPage({ viewport: { width: 1194, height: 745 }, hasTouch: true });
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.stack));
  await p.goto(url);
  await p.evaluate(demo);
  const KEY = 'flair-shot-notes-1',
    d = JSON.parse(await p.evaluate(k => localStorage.getItem(k), KEY));
  VIEWS.coachdrip[1](d);
  delete d.settings.way;
  await p.goto(url + 'favicon.svg');
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(d)]);
  await p.goto(url + '#coach');
  const on = v => p.waitForSelector(`#view-${v}:not([hidden]) .talk`),
    rows = v => p.locator(`#view-${v} .runs button[data-id]`),
    cur = v => p.getAttribute(`#view-${v} .runs [aria-current]`, 'data-id');
  await on('coach');
  // 코칭 받은 것과 가장 최근 샷만 보이고, 누르면 그 샷의 이야기만 나온다
  is('처음 목록', await rows('coach').evaluateAll(l => l.map(x => x.dataset.id)), ['s1', 's3', 's5']);
  is('처음 고른 샷', await cur('coach'), 's1');
  await p.tap('.runs [data-id=s3]');
  is('고른 샷', [await cur('coach'), await p.locator('.msgs .ans').count(), await p.inputValue('#talk-shot')], ['s3', 1, 's3']);
  is('결론과 결과', /흐름은 좋고[^]*4.8 → 4.6[^]*이대로 내려 4점/.test(await p.textContent('.runs [data-id=s3]')), true);
  await p.tap('.runs [data-id=s5]');
  is('다른 샷의 말이 섞이지 않는다', [/WDT/.test(await p.textContent('.msgs')), /흐름은 좋고/.test(await p.textContent('.msgs'))], [true, false]);
  // 기록에 다녀와도, 다른 탭에 다녀와도 보던 추출이다
  await p.tap('#view-coach .about');
  await p.waitForSelector('#view-shot:not([hidden]) .left');
  await p.tap('#view-shot .back');
  await on('coach');
  is('기록에 다녀온 뒤', await cur('coach'), 's5');
  await p.tap('#nav-gear');
  await p.tap('#nav-coach');
  await on('coach');
  is('탭에 다녀온 뒤', await cur('coach'), 's5');
  // 모두 펼치고, 보던 자리를 지키고, 원두로 거른다
  await p.tap('[data-act=talk-all]');
  const all = await rows('coach').count();
  is('모두 보기', all, d.shots.length);
  await p.evaluate(() => (document.querySelector('.runs').scrollTop = 300));
  await p.waitForTimeout(100);
  const low = await p.evaluate(() => {
    const v = document.querySelector('.runs').getBoundingClientRect(),
      x = [...document.querySelectorAll('.runs button[data-id]')].find(e => e.getBoundingClientRect().top > v.top + 200);
    return x.dataset.id;
  });
  await p.tap(`.runs [data-id=${low}]`);
  is('누른 뒤 목록의 자리', await p.evaluate(() => document.querySelector('.runs').scrollTop), 300);
  const bean = d.beans[0].id;
  await p.selectOption('#coach-bean', bean);
  is('원두로 거르기', await rows('coach').count(), d.shots.filter(s => s.setup.beanId === bean).length);
  await p.selectOption('#coach-bean', '');
  // 핸드드립: 잔마다 바꿀 한 가지
  await p.tap('#view-coach .ways a >> nth=1');
  await on('dripcoach');
  is('핸드드립 첫 잔', await cur('dripcoach'), 'd1');
  is('핸드드립에는 묻는 칸이 없다', await p.locator('#view-dripcoach textarea').count(), 0);
  await p.screenshot({ path: `${out}/h1-drip.png` });
  await p.tap('#view-dripcoach .runs [data-id=d3]');
  is('핸드드립 카드', /물을 2℃ 낮게/.test(await p.textContent('#view-dripcoach .ans')), true);
  await p.tap('#view-dripcoach .about');
  await p.waitForSelector('#view-dripshot:not([hidden]) .left');
  await p.tap('#view-dripshot .back');
  await on('dripcoach');
  is('잔에 다녀온 뒤', await cur('dripcoach'), 'd3');
  // 마지막에 쓰던 갈래로 돌아온다. 기록에서 연 잔은 기록으로 돌아간다
  await p.tap('#nav-gear');
  await p.tap('#nav-coach');
  await on('dripcoach');
  is('코치 탭이 켜져 있다', await p.getAttribute('#nav-coach', 'aria-current'), 'page');
  await p.tap('#nav-log');
  await p.waitForSelector('#view-driplog:not([hidden]) .shots a, #view-dripshot:not([hidden]) .left');
  if (await p.locator('#view-dripshot:not([hidden])').count())
    is('기록 탭에서 열면 기록으로', await p.getAttribute('#view-dripshot .back', 'href'), '#driplog');
  await p.tap('#nav-coach');
  await on('dripcoach');
  await p.tap('#view-dripcoach .runs [data-id=d1]');
  await p.tap('#view-dripcoach [data-act=drip-again]');
  await p.waitForSelector('#view-dripplan:not([hidden])');
  // 좁은 화면에는 목록 대신 고르는 칸이 있다
  await p.setViewportSize({ width: 390, height: 780 });
  await p.evaluate(() => {
    location.hash = '#coach';
  });
  await on('coach');
  await p.selectOption('#talk-shot', 's3');
  is('좁은 화면', /흐름은 좋고/.test(await p.textContent('.msgs')), true);
  await p.screenshot({ path: `${out}/h2-phone.png` });
  await b.close();
  srv.close();
  done(errs);
};
