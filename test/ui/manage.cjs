const { out, boot, fill, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    ctx = await b.newContext({ viewport: { width: 1194, height: 760 } }),
    p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.stack));
  await ctx.route('https://claude.ai/**', r => r.fulfill({ status: 200, body: 'claude' }));
  const is = (name, got, want) => {
      if (JSON.stringify(got) !== JSON.stringify(want)) errs.push(`${name}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
    },
    go = h =>
      p.evaluate(h => {
        location.hash = h;
      }, h),
    saved = f => p.evaluate(f => new Function('d', 'return ' + f)(JSON.parse(localStorage.getItem('flair-shot-notes-1'))), f),
    undo = () => p.click('#toast button');
  await p.goto(url);
  await fill(p);
  await p.goto(url + '#log');
  await p.reload();
  await p.waitForSelector('#view-log .shots li');
  // 기록: 한 줄로 넘기는 칩, 거르기, 더 보기, 보던 자리
  const rows = () => p.locator('#view-log .shots li').count();
  is('처음 보이는 샷', await rows(), 60);
  await p.click('[data-act=more-log]');
  is('더 보기', await rows(), 120);
  await p.click('[data-act=more-log]');
  is('모두 보기', await rows(), 130);
  is('다 보면 버튼이 없다', await p.locator('[data-act=more-log]').count(), 0);
  is(
    '칩은 한 줄',
    await p.evaluate(() => {
      const c = document.querySelector('.filters');
      return c.clientHeight < 60;
    }),
    true,
  );
  await p.click('.filters [data-id=k2]');
  is('원두로 거르기', await rows(), 22);
  await p.click('.filters [data-id=k2]');
  is('다시 눌러 풀기', await rows(), 60);
  await p.click('.filters [data-id=good]');
  is('4점 이상', await rows(), 52);
  await p.click('.filters [data-id=good]');
  await p.evaluate(() => {
    document.getElementById('view-log').scrollTop = 1500;
  });
  is(
    '보고 있는 샷의 원두 이름이 위에 붙어 있다',
    await p.evaluate(() => {
      const lot = [...document.querySelectorAll('#view-log .lot')].find(x => x.getBoundingClientRect().bottom > 60),
        h = lot.querySelector('h3').getBoundingClientRect(),
        d = JSON.parse(localStorage.getItem('flair-shot-notes-1')),
        names = new Set(
          [...lot.querySelectorAll('a')].map(a => d.beans.find(b => b.id === d.shots.find(s => s.id === a.dataset.id).setup.beanId).name),
        );
      return [Math.round(h.top - Math.max(0, lot.getBoundingClientRect().top)), names.size, names.has(lot.querySelector('h3 b').textContent)];
    }),
    [0, 1, true],
  );
  const pick = await p.evaluate(() => [...document.querySelectorAll('#view-log .shots a')].find(a => a.getBoundingClientRect().top > 100).dataset.id);
  await p.click(`#view-log .shots a[data-id=${pick}]`);
  await p.waitForSelector('#detail svg');
  const at = () => p.evaluate(() => location.hash.slice(6));
  await p.click('[aria-label="더 이전 샷"]');
  is('이전 샷', await at(), 's' + (+pick.slice(1) + 1));
  await p.click('[aria-label="더 최근 샷"]');
  is('최근 샷', await at(), pick);
  await p.click('#view-shot .back[href]');
  await p.waitForSelector('#view-log:not([hidden])');
  is('보던 자리', await p.evaluate(() => Math.round(document.getElementById('view-log').scrollTop / 100)), 15);
  await p.click('#nav-log');
  await p
    .waitForFunction(() => document.getElementById('view-log').scrollTop === 0)
    .catch(() => errs.push('보고 있는 탭을 다시 눌러도 맨 위로 가지 않음'));
  // 샷: 그래프를 짚었다 떼면 평균으로, 기록 고치기, 기준 샷
  await go('#shot/s0');
  await p.waitForSelector('#detail svg');
  const avg = await p.textContent('#detail output[data-k=p]');
  const box = await p.locator('#detail svg[data-k=p]').boundingBox();
  await p.mouse.move(box.x + 60, box.y + 60);
  const there = await p.textContent('#detail [data-aim=p]');
  await p.mouse.move(5, 5);
  is(
    '짚은 시점과 평균',
    [/초$/.test(there), await p.textContent('#detail output[data-k=p]'), await p.textContent('#detail [data-aim=p]')],
    [true, avg, '평균'],
  );
  await p.click('[data-act=fix-shot]');
  await p.screenshot({ path: `${out}/g1-fix.png` });
  await p.fill('#x-grind', '4.4');
  await p.selectOption('#x-beanId', 'k3');
  await p.fill('#x-water', '300');
  await p.click('#dlg button[type=submit]');
  is('고친 샷', await saved(`[d.shots[0].setup.grind, d.shots[0].setup.beanId, d.shots[0].setup.water]`), [4.4, 'k3', 94]);
  is('방금 내린 샷이면 다음 샷 설정도', await saved(`[d.setup.beanId, d.setup.grind, d.setup.changed.title, d.setup.changed.undo]`), [
    'k3',
    4.8,
    '직전 분쇄도로 되돌리기',
    [['', 'grind', 4.4, 4.8]],
  ]);
  is('고친 이름', await p.textContent('.name h2'), '에티오피아 예가체프 첼베사 워시드');
  await go('#shot/s6');
  await p.click('[data-act=fix-shot]');
  await p.fill('#x-grind', '5.2');
  await p.click('#dlg button[type=submit]');
  is('예전 샷을 고치면 다음 샷은 그대로', await saved(`[d.shots[6].setup.grind, d.setup.grind, d.setup.beanId]`), [5.2, 4.8, 'k3']);
  await p.click('#deep>summary');
  const top = () => p.evaluate(() => Math.round(document.querySelector('.left').scrollTop));
  await p.evaluate(() => {
    document.querySelector('.left').scrollTop = 260;
  });
  const y = await top();
  await p.click('[data-act=ref]');
  is('기준 샷', [await saved(`d.refs['k1|flat']`), await p.textContent('[data-act=ref]'), await top()], ['s6', '기준 샷 해제', y]);
  await p.click('[data-act=ref]');
  is('기준 샷 해제', await saved(`Object.keys(d.refs).length`), 0);
  // 원두: 지금 원두가 맨 앞에, 나머지는 옆에 나란히. 정리는 그 원두를 내리는 법의 ⋯에서. 고정, 다 마심, 되돌리기, 삭제
  const row = () => p.$$eval('#view-brew .bag', l => l.map(a => a.dataset.id || '*')),
    home = async () => {
      await p.click('#nav-brew');
      await p.waitForSelector('#view-brew:not([hidden])');
    },
    plan = () => p.waitForSelector('#view-plan:not([hidden])');
  const use = async id => {
      await home();
      await p.click(`#view-brew .shelf [data-id=${id}]`);
      await plan();
    },
    menu = async act => {
      await p.click('#view-plan [data-act=bean-menu]');
      await p.click(`#dlg .menu [data-act=${act}]`);
    };
  await home();
  is('첫 화면', [await p.textContent('.hero h2'), await row()], ['에티오피아 예가체프 첼베사 워시드', ['*', 'k1', 'k2', 'k4', 'k5']]);
  const slide = () =>
    p.evaluate(() => {
      const e = document.querySelector('.shelf');
      return [e.scrollWidth > e.clientWidth, Math.round(e.scrollLeft)];
    });
  await p.evaluate(() => (document.querySelector('.shelf').scrollLeft = 9999));
  const far = (await slide())[1];
  await p.click('#nav-log');
  await home();
  is('다섯부터는 옆으로 넘기고 보던 자리를 지킨다', [far > 100, await slide()], [true, [true, far]]);
  await use('k5');
  is(
    '원두를 누르면 그 원두를 내리는 법',
    [await p.textContent('#view-plan h1'), await saved('d.setup.beanId'), (await p.textContent('#word')).includes('처음 내리는 원두')],
    ['케냐 키린야가 AA', 'k5', true],
  );
  await menu('pin-bean');
  await use('k3');
  await p.fill('#s-grind', '4.4');
  await p.press('#s-grind', 'Tab');
  await use('k2');
  is('원두를 바꾸면 그 원두로 내리던 값', await saved(`[d.setup.beanId, d.setup.grind]`), ['k2', 5]);
  await use('k3');
  is('다른 원두에 다녀와도 맞춰 둔 값은 그대로', await saved(`[d.setup.beanId, d.setup.grind]`), ['k3', 4.4]);
  await home();
  is('고정', await row(), ['*', 'k5', 'k1', 'k2', 'k4']);
  await p.screenshot({ path: `${out}/g2-beans.png` });
  await p.click('.hero');
  await plan();
  await p.click('#view-plan [data-act=bean-menu]');
  await p.screenshot({ path: `${out}/g2-menu.png` });
  await p.click('#dlg [data-act=close]');
  await menu('done-bean');
  is(
    '다 마심',
    [
      await p.locator('.past li').count(),
      await row(),
      await slide(),
      await saved(`d.setup.beanId`),
      await saved(`d.beans.find(b => b.id === 'k3').done`),
    ],
    [1, ['*', 'k5', 'k2', 'k4'], [false, 0], 'k1', true],
  );
  is(
    '다 마신 원두는 같은 화면 아래에 컵노트와 내린 값까지',
    await p.evaluate(() => {
      const q = s => [...document.querySelectorAll('.past ' + s)].map(e => e.textContent);
      return [location.hash, q('.cn'), q('.set b'), q('dt').join(' '), q('dd')[0]];
    }),
    ['#brew', ['딸기'], ['가장 좋았던 샷'], '분쇄도 원두 물 추출 시간 압력', '4.8'],
  );
  is('아래에 더 있다는 것이 보인다', await p.evaluate(() => document.querySelector('.past h2').getBoundingClientRect().bottom <= innerHeight), true);
  await p.screenshot({ path: `${out}/g2-four.png` });
  await undo();
  is('다 마심 되돌리기', [await p.locator('.past li').count(), await saved(`[d.setup.beanId, d.setup.grind]`)], [0, ['k3', 4.4]]);
  await p.click('.hero');
  await plan();
  await menu('done-bean');
  await go('#shot/s6');
  await p.click('[data-act=fix-shot]');
  is('고르는 목록', await p.evaluate(() => [...document.querySelectorAll('#x-beanId optgroup')].map(g => g.label + g.children.length)), [
    '고정1',
    '에티오피아1',
    '콜롬비아1',
    '블렌드1',
  ]);
  await p.click('#dlg [data-act=close]');
  await home();
  await p.click('.past li>a');
  await p.waitForSelector('#detail svg');
  is('줄을 누르면 그 샷', await p.textContent('.name h2'), '에티오피아 예가체프 첼베사 워시드');
  const past = () => p.evaluate(() => Math.round(document.getElementById('view-brew').scrollTop));
  await p.click('#view-shot .back[href]');
  await p.waitForSelector('#view-brew:not([hidden])');
  is('돌아오면 보던 자리', (await past()) > 0, true);
  await p.click('.past [data-act=bean-menu][data-id=k3]');
  await p.click('#dlg .menu [data-act=use-bean]');
  await plan();
  is('다 마신 원두를 다시 쓰기', await saved(`[d.setup.beanId, d.beans.find(b => b.id === 'k3').done || false]`), ['k3', false]);
  await menu('edit-bean');
  await p.selectOption('#b-origin', '블렌드');
  await p.click('#dlg button[type=submit]');
  await use('k1');
  await home();
  is('나라 고치기', await row(), ['*', 'k5', 'k3', 'k4', 'k2']);
  await use('k3');
  await menu('edit-bean');
  await p.click('[data-act=del-bean]');
  is('원두 삭제', await saved(`[d.beans.length, d.setup.beanId, d.shots.length]`), [4, 'k1', 130]);
  await undo();
  is('원두 삭제 되돌리기', await saved(`[d.beans.length, d.setup.beanId, d.setup.grind]`), [5, 'k3', 4.4]);
  await use('k2');
  await menu('bean-log');
  await p.waitForSelector('#view-log:not([hidden])');
  is('원두의 모든 샷', [await rows(), await p.getAttribute('.filters [data-id=k2]', 'aria-pressed')], [22, 'true']);
  await p.click('[data-act=pick]');
  await p.click('[data-act=pick-all]');
  is('모두 선택은 보이는 샷만', await p.textContent('#view-log h2'), '22개 선택');
  await p.click('[data-act=pick]');
  // 내리는 법: 누르고 있으면 계속 바뀌고, 적은 레시피는 지울 수 있다
  await go('#plan');
  await p.waitForSelector('#s-water');
  const plus = '#view-plan [data-key=water][data-step="1"]',
    num = id => p.inputValue(id),
    w0 = +(await num('#s-water'));
  await p.click(plus);
  is('한 번 누르기', [await num('#s-water'), await saved('d.setup.water')], [String(w0 + 1), w0 + 1]);
  const pb = await p.locator('#view-plan [data-key=water][data-step="-1"]').boundingBox();
  await p.mouse.move(pb.x + 10, pb.y + 10);
  await p.mouse.down();
  await p.waitForTimeout(1000);
  await p.mouse.up();
  const low = +(await num('#s-water'));
  if (!(low < w0 - 2 && low > w0 - 12)) errs.push('누르고 있기 ' + low);
  await p.waitForTimeout(650);
  is('놓으면 멈춘다', [+(await num('#s-water')), await saved('d.setup.water')], [low, low]);
  await p.fill('#s-dose', '99');
  await p.click(plus);
  is('적다가 바로 다른 단추를 눌러도 된다', [await num('#s-dose'), +(await num('#s-water'))], ['30', low + 1]);
  await p.fill('#s-dose', '18');
  await p.press('#s-dose', 'Enter');
  await p.click('#more>summary');
  is('기본 레시피는 지울 수 없다', await p.locator('[data-act=del-recipe]').count(), 0);
  await p.click('[data-act=save-recipe]');
  await p.fill('#rn', '내 레시피');
  await p.click('#dlg button[type=submit]');
  is('새 레시피', await saved('[d.recipes.length, d.setup.recipe.name]'), [4, '내 레시피']);
  await p.click('[data-act=del-recipe]');
  is('레시피 삭제', await saved('[d.recipes.length, d.setup.recipe.id]'), [3, await saved('d.recipes[0].id')]);
  await undo();
  is('레시피 삭제 되돌리기', await saved('[d.recipes.length, d.setup.recipe.name]'), [4, '내 레시피']);
  // 코치: 답을 못 받았으면 같은 질문을 겹치지 않고 다시 묻는다
  const ask = sel => Promise.all([ctx.waitForEvent('page'), p.click(sel)]).then(([w]) => w.close());
  await go('#coach');
  await ask('[data-quick=시었어요]');
  await p.waitForSelector('.wait');
  is('기다리는 중', await p.textContent('.wait button'), '코치 창 다시 열기');
  await ask('[data-act=ask-again]');
  is('질문은 하나', await saved(`d.chat.map(m => m.text)`), ['시었어요']);
  await ask('[data-act=plan]');
  is('답을 안 가져온 질문은 남기지 않는다', await saved(`d.chat.length`), 1);
  is('계획 묻기', await p.textContent('.msg.me'), '앞으로의 계획');
  await p.evaluate(async () => {
    const st = await import('./js/store.js');
    st.db.chat[0].at -= 36e5;
    st.save();
  });
  await p.reload();
  await p.waitForSelector('.wait');
  is('오래 답이 없음', await p.textContent('.wait button'), '다시 묻기');
  await p.screenshot({ path: `${out}/g3-wait.png` });
  // 설정: 백업 불러오기와 되돌리기
  await go('#gear');
  await p.click('[data-row=grind]>summary');
  await p.fill('#g-step-0', '0.3');
  await p.press('#g-step-0', 'Tab');
  is('그라인더 한 단계를 바꾸면 접힌 줄의 값도 바뀐다', await p.textContent('#grind-now'), '0.3');
  await p.click('[data-row=grind]>summary');
  await p.click('[data-row=backup]>summary');
  await p.click('#backup-text>summary');
  const before = await saved('d.shots.length');
  await p.evaluate(async () => {
    const st = await import('./js/store.js'),
      d = JSON.parse(st.dump());
    d.shots = d.shots.slice(0, 7);
    d.settings.look = 'dark';
    document.getElementById('backup').value = JSON.stringify(d);
  });
  await p.click('[data-act=restore]');
  is('불러오기', [await saved('d.shots.length'), await p.evaluate(() => document.documentElement.dataset.look)], [7, 'dark']);
  await undo();
  is('불러오기 되돌리기', [await saved('d.shots.length'), await p.evaluate(() => document.documentElement.dataset.look || 'auto')], [before, 'auto']);
  // 새 버전이 올라오면 쉬고 있을 때 알린다
  await p.route('**/index.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html data-build="0new0">' }));
  await p.waitForTimeout(100);
  await p.evaluate(() => {
    const t = Date.now();
    Date.now = () => t + 7e5;
    document.getElementById('toast').hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p
    .waitForFunction(() => document.getElementById('toast').textContent.includes('새 버전'), null, { timeout: 3000 })
    .catch(() => errs.push('새 버전 알림 없음'));
  await b.close();
  srv.close();
  done(errs);
};
