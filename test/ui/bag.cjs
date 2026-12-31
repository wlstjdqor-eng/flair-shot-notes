// 판매처에서 읽은 원두: 주소를 열면 칸이 채워지고, 원두가 오면 용기를 올려 영점을 잡고 담은 만큼 잰다. 원두마다 그림이 있다
const { out, boot, fake, done, closed } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 745 } }),
    is = (n, a, w) => {
      const x = JSON.stringify(a);
      console.log(' ', n, x);
      if (x !== JSON.stringify(w)) errs.push(`${n}: ${x} ≠ ${JSON.stringify(w)}`);
    };
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(fake);
  await p.addInitScript(() => (window.__shot.late = 100));
  const { packBean } = await import('../../js/beans.js'),
    X = {
      name: '돈 카주 무산소 내추럴',
      title: '코스타리카 하시엔다 코페이 돈 카주 레드 카투아이 언에로빅 내추럴',
      roaster: '어느 로스터리',
      level: '약배전',
      cup: '럼 레이즌, 포도 사탕, 자두, 카카오닙스',
      origin: '코스타리카',
      sizes: [100, 200],
      prices: [10500, 19800],
      url: 'https://example.com/p/1',
    },
    link = url + packBean(X);
  const pic = n => p.waitForTimeout(500).then(() => p.screenshot({ path: `${out}/a-${n}.png` })),
    val = id => p.inputValue('#b-' + id),
    saved = f =>
      p.evaluate(async f => {
        const st = await import('./js/store.js');
        return new Function('d', 'return ' + f)(st.db);
      }, f),
    set = (g, ms = 1500) => p.evaluate(x => (window.__shot.base = x), g).then(() => p.waitForTimeout(ms)),
    drawn = q =>
      p.waitForFunction(q => {
        const l = [...document.querySelectorAll(q)];
        return l.length && l.every(x => x.dataset.done);
      }, q);
  await p.goto(link);
  await p.waitForSelector('#dlg.pic');
  is(
    '채워진 칸',
    [
      await val('name'),
      await val('roaster'),
      await val('level'),
      await val('cup'),
      await val('origin'),
      await val('size'),
      await val('roast'),
      (await p.textContent('#b-read')).trim(),
      await p.locator('.sizes button').allTextContents(),
      await p.locator('.lone').count(),
      await p.evaluate(() => location.hash),
    ],
    [X.name, X.roaster, X.level, X.cup, X.origin, '', '', X.title, ['100g 10,500원', '200g 19,800원'], 1, '#brew'],
  );
  await drawn('#dlg canvas');
  await pic('link');
  const was = await p.getAttribute('#dlg canvas', 'data-done');
  await p.click('[data-act=reart]');
  await p.waitForFunction(w => document.querySelector('#dlg canvas').dataset.done !== w, was);
  const cup = await p.getAttribute('#dlg canvas', 'data-done');
  await p.fill('#b-cup', '레몬, 자스민');
  await p.waitForFunction(w => document.querySelector('#dlg canvas').dataset.done !== w, cup);
  await p.fill('#b-cup', X.cup);
  await p.click('[data-size="200"]');
  await p.click('#dlg-form [type=submit]');
  await p.waitForSelector('#dlg', { state: 'hidden' });
  is(
    '오는 중',
    [
      await p.textContent('[data-wait] .nm p'),
      await p.textContent('[data-wait] .got'),
      await saved('[d.beans[0].wait, d.beans[0].size, d.beans[0].art, d.beans[0].title.length > 20, d.beans[0].url, d.setup.beanId]'),
    ],
    [`${X.roaster}\u00a0· 배송 중`, '도착하면 무게 재기', [true, 200, 1, true, X.url, 'ex-bean']],
  );
  await drawn('.bd canvas');
  is(
    '첫 화면의 띠',
    await p.evaluate(() => {
      const x = document.querySelector('[data-wait]');
      return [x.querySelector('.cn').textContent, x.style.getPropertyValue('--hue').split('%,').length, x.querySelector('.facts').textContent];
    }),
    ['럼 레이즌, 포도 사탕, 자두, 카카오닙스', 5, '주문한 양200g한 잔1,780원'],
  );
  await pic('wait');
  await p.click('[data-wait]');
  await p.click('#dlg-form [data-act=edit-bean]');
  await p.fill('#b-name', '잠깐 고친 이름');
  await p.click('#dlg-form [type=submit]');
  await p.waitForSelector('#dlg', { state: 'hidden' });
  is('오는 중에 고치기', await saved('[d.beans[0].wait, d.beans[0].name, d.beans[0].size]'), [true, '잠깐 고친 이름', 200]);
  await p.click('[data-wait]');
  await p.click('#dlg-form [data-act=edit-bean]');
  await p.fill('#b-name', X.name);
  await p.click('#dlg-form [type=submit]');
  await p.waitForSelector('#dlg', { state: 'hidden' });
  // 받았다. 저울이 없으면 연결부터
  await p.click('.shelf [data-act=got-bean]');
  is('저울이 없을 때', [await p.textContent('#wb-say'), await val('size')], ['저울을 연결하면 무게를 재서 적어 드려요', '200']);
  await p.click('#wb [data-act=connect]');
  await p.waitForTimeout(500);
  if (await p.locator('#wb [data-act=connect]').count()) await p.click('#wb [data-act=connect]');
  await p.waitForFunction(() => document.getElementById('wb-say').textContent.includes('빈 용기'));
  await pic('cup');
  await set(85.3, 1800);
  is(
    '용기',
    [await p.textContent('#wb-say'), await p.textContent('#wb-g'), await p.evaluate(() => window.__shot.zero)],
    ['이제 원두를 담아 주세요', '0.0g', 85.3],
  );
  for (let i = 1; i <= 20; i++) await set(85.3 + 9.93 * i, 90);
  // 멈춘 것을 알아보고 칸에 적을 때까지
  await p.waitForFunction(() => document.getElementById('b-size').value !== '200', null, { timeout: 5000 }).catch(() => 0);
  is(
    '담은 원두',
    [await p.textContent('#wb-g'), await val('size'), await p.textContent('#wb-tip')],
    ['198.6g', '198.6', '200g 봉투보다 1.4g 적어요'],
  );
  await pic('poured');
  await set(0);
  is(
    '내린 뒤',
    [await p.textContent('#wb-say'), await p.textContent('#wb-g'), await val('size')],
    ['다 담았으면 저장을 눌러 주세요', '198.6g', '198.6'],
  );
  await set(85.3, 1800);
  await set(105.4, 1800);
  is('나눠 담기', [await p.textContent('#wb-g'), await val('size')], ['218.7g', '218.7']);
  await set(0);
  await p.fill('#b-size', '198.6');
  await set(85.3, 1500);
  await set(95.3, 1500);
  is('직접 적은 값은 두고', await val('size'), '198.6');
  const day = n => {
    const d = new Date(Date.now() - n * 864e5);
    return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  };
  await p.fill('#b-roast', day(4));
  await p.click('#dlg-form [type=submit]');
  await p.waitForSelector('#view-plan:not([hidden])');
  is(
    '받은 뒤',
    [
      (await p.textContent('.ph h1')).trim(),
      (await p.textContent('.ph p')).trim(),
      await saved('[d.beans[0].wait === undefined, d.beans[0].size, d.beans[0].roast, d.setup.beanId === d.beans[0].id]'),
    ],
    [X.name, `${X.roaster} · 로스팅 4일째 · 8일 뒤 적기 · 11잔 남음 · ${X.cup}`, [true, 198.6, day(4), true]],
  );
  await drawn('#view-plan canvas');
  await pic('plan');
  await p.waitForTimeout(600);
  is('저울에 남은 용기로 넘어가지 않는다', await p.evaluate(() => location.hash), '#plan');
  await set(0);
  await p.click('.tb');
  await p.waitForSelector('#dlg.pic');
  await pic('menu');
  is('메뉴', await p.locator('#dlg .menu > *').allTextContents(), [
    '저울로 무게 재기',
    '남은 양과 원두 정보 수정',
    '맨 앞에 고정',
    '다 마셨어요',
    '판매처 열기',
  ]);
  await p.click('[data-act=weigh-bean]');
  await set(50, 1800);
  await set(251.2, 1800);
  is('다시 재기', [await val('size'), await p.textContent('#wb-tip')], ['201.2', '198.6g 봉투보다 2.6g 많아요']);
  await p.click('#dlg-form [type=submit]');
  await p.waitForSelector('#dlg', { state: 'hidden' });
  is('다시 잰 무게', await saved('[d.beans[0].size, d.beans[0].bought, d.beans[0].past === undefined]'), [201.2, 198.6, true]);
  await set(0);
  // 같은 원두를 또 샀다, 이름 칸에 주소를 붙여 넣었다, 주소가 깨졌다
  await p.evaluate(h => {
    location.hash = h;
  }, link.split('/').pop());
  await p.waitForSelector('[data-act=bean-apart]');
  await pic('again');
  is('전에 마신 원두', await p.textContent('#dlg h3'), '이미 등록한 원두');
  await p.click('#dlg [data-act=new-bag]');
  await p.fill('#b-size', '100');
  await p.click('#dlg-form [type=submit]');
  await p.waitForSelector('#dlg', { state: 'hidden' });
  is('새 봉투', await saved('[d.beans.length, d.beans[0].size, d.beans[0].past.length, d.beans[0].title.length > 20]'), [2, 100, 1, true]);
  await p.click('#nav-brew');
  await p.click('[data-act=add-bean]');
  await p.fill('#b-name', '이 주소예요 https://a.b/' + packBean({ ...X, name: '게샤 워시드', url: '', cup: '자스민' }));
  await p.waitForFunction(() => document.getElementById('b-name').value === '게샤 워시드');
  is('붙여 넣은 주소', [await val('cup'), await p.locator('.lone').count()], ['자스민', 0]);
  await p.click('#dlg [data-act=close]');
  await closed(p);
  await p.evaluate(() => {
    location.hash = '#bean-abc';
  });
  await p.waitForFunction(() => document.getElementById('toast').textContent.includes('읽지 못했어요'));
  is('깨진 주소', [await p.evaluate(() => location.hash), await p.evaluate(() => document.getElementById('dlg').open)], ['#brew', false]);
  // 사진을 받지 못해도 화면은 그대로 쓸 수 있다
  const q = await b.newPage({ viewport: { width: 1194, height: 745 } });
  q.on('pageerror', e => errs.push(e.stack));
  await q.route('**/art/**', r => r.abort());
  await q.goto(url);
  await q.waitForSelector('.hero .bd.bare', { state: 'attached' });
  await q.screenshot({ path: `${out}/a-bare.png` });
  is(
    '사진 없이 색 띠만',
    [await q.locator('.hero .bd canvas').isVisible(), (await q.locator('.hero .bd').boundingBox()).height, await q.textContent('.hero .cn')],
    [false, 4, '딸기, 꿀, 밀크초콜릿'],
  );
  await q.click('.hero');
  await q.waitForSelector('.ph .tb.bare', { state: 'attached' });
  is('그림 없이', await q.locator('.ph .tb').isVisible(), false);
  // 기록이 없는 창에서 연 주소: 복사가 막힌 브라우저에서도 오류 없이 알려 준다
  const c = await (await b.newContext()).newPage();
  c.on('pageerror', e => errs.push(e.stack));
  await c.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('막힘'));
    document.execCommand = () => window.__old || false;
  });
  await c.goto(link);
  for (const [old, say] of [
    [false, '이 브라우저가 복사를 막아 두었어요.'],
    [true, '주소를 복사했어요.'],
  ]) {
    await c.evaluate(x => (window.__old = x), old);
    await c.click('[data-act=copy-bean]');
    await c
      .waitForFunction(t => document.getElementById('toast').textContent.includes(t), say, { timeout: 3000 })
      .catch(() => errs.push('주소 복사: ' + say));
  }
  if (!(await c.evaluate(() => document.getElementById('dlg').open && document.querySelectorAll('#dlg>textarea').length === 0)))
    errs.push('주소 복사 뒤 창이 그대로가 아님');
  await b.close();
  srv.close();
  done(errs);
};
