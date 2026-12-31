// 도구: 종이필터는 어느 바스켓에서든 고르고, 주소 하나로 여러 개를 등록한다. 이미 있던 것은 이름과 스펙만 바뀐다
const { out, boot, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 790 } }),
    is = (n, a, w) => {
      const x = JSON.stringify(a);
      console.log(' ', n, x);
      if (x !== JSON.stringify(w)) errs.push(`${n}: ${x} ≠ ${JSON.stringify(w)}`);
    };
  p.on('pageerror', e => errs.push(e.stack));
  const saved = f => p.evaluate(f => new Function('d', 'return ' + f)(JSON.parse(localStorage.getItem('flair-shot-notes-1'))), f),
    pic = n => p.screenshot({ path: `${out}/k-${n}.png` }),
    { packKit } = await import('../../js/kit.js');
  await p.goto(url + '#plan');
  await p.waitForSelector('#s-paper');
  is('종이필터 처음', await p.isChecked('#s-paper'), false);
  await p.click('.tog');
  is(
    '켜기',
    [await saved('d.setup.paper'), await p.isChecked('#s-paper'), (await p.textContent('#word')).includes('지난번과 다르게')],
    [true, true, true],
  );
  await pic('paper');
  await p.selectOption('#s-basketId', 'convex');
  is('다른 바스켓에서는 그 바스켓으로 내리던 대로', await p.isChecked('#s-paper'), false);
  await p.click('.tog');
  await p.click('[data-act=go]');
  await p.click('#acts [data-act=sim]');
  await p.waitForFunction(() => location.hash.startsWith('#shot/'), null, { timeout: 60000 });
  is('샷에 남는다', await saved('[d.shots[0].setup.basketId, d.shots[0].setup.paper]'), ['convex', true]);
  await p.click('#deep>summary');
  is('자세히', (await p.textContent('.deep>p')).includes('종이필터'), true);
  await p.click('[data-act=fix-shot]');
  is('기록 고치기', await p.inputValue('#x-paper'), '1');
  await p.selectOption('#x-paper', '');
  await pic('fix');
  await p.click('#dlg [type=submit]');
  is('고친 뒤', await saved('d.shots[0].setup.paper'), false);
  // 주소로 등록
  const L = [
      { kind: 'basket', name: '플레어58 기본 18g', spec: '지름 58mm', like: 'flat' },
      { kind: 'pf', name: '플레어58 기본 포터필터', like: 'flat' },
      { kind: 'basket', name: '좁은 <b>18g</b>', spec: '높이 26mm', wide: true },
      { kind: 'tool', name: '퍽스크린', spec: '두께 0.8mm' },
    ],
    link = packKit(L);
  await p.evaluate(h => {
    location.hash = h;
  }, link);
  await p.waitForSelector('.goods');
  await pic('goods');
  is('등록할 곳', await p.locator('.goods select').evaluateAll(l => l.map(x => x.selectedOptions[0].textContent)), [
    '지금의 일반 18g',
    '지금의 포터필터 1',
    '새로 추가',
  ]);
  await p.click('#dlg [type=submit]');
  await p.waitForSelector('#dlg', { state: 'hidden' });
  const list = () =>
      saved(
        '[d.baskets.filter(b => !b.off).map(b => [b.name, b.spec || "", !!b.convex]), d.kit.pf.map(x => x.name), d.kit.tools.map(x => [x.name, x.spec])]',
      ),
    all = [
      [
        ['아이카페 가변직경 18g', '', true],
        ['플레어58 기본 18g', '지름 58mm', false],
        ['좁은 <b>18g</b>', '높이 26mm', true],
      ],
      ['플레어58 기본 포터필터', '포터필터 2'],
      [['퍽스크린', '두께 0.8mm']],
    ];
  is('등록한 도구', await list(), all);
  is('설정에 펼쳐진다', [await p.evaluate(() => location.hash), (await p.locator('.kit').count()) >= 6], ['#gear', true]);
  await p.waitForTimeout(300);
  await pic('gear');
  await p.click('#toast button');
  is(
    '되돌리기',
    (await list())[0].map(x => x[0]),
    ['아이카페 가변직경 18g', '일반 18g'],
  );
  for (let i = 0; i < 2; i++) {
    await p.evaluate(h => {
      location.hash = h;
    }, link);
    await p.waitForSelector('.goods');
    await p.click('#dlg [type=submit]');
    await p.waitForSelector('#dlg', { state: 'hidden' });
  }
  is('두 번 열어도 하나씩', await list(), all);
  await p.evaluate(() => {
    location.hash = '#gear-x';
  });
  await p.waitForFunction(() => document.getElementById('toast').textContent.includes('읽지 못했어요'));
  is('깨진 주소', await p.isVisible('#dlg'), false);
  // 설정에서 고치고 지우기. 내린 적이 있는 바스켓은 지워도 기록에 이름이 남는다
  const q = '[data-kit=baskets][data-i="0"]';
  await p.fill(q + '[data-k=spec]', '아래 32mm');
  await p.press(q + '[data-k=spec]', 'Tab');
  is('스펙 적기', await saved('d.baskets[0].spec'), '아래 32mm');
  await p.click(q + '[data-act=kit-del]');
  is('쓰던 바스켓 지우기', await saved('[d.baskets[0].off, d.baskets[0].name, d.setup.basketId]'), [true, '아이카페 가변직경 18g', 'flat']);
  await p.click('#toast button');
  is('지우기 되돌리기', await saved('[d.baskets[0].off ?? null, d.setup.basketId]'), [null, 'convex']);
  await p.click('[data-kit=baskets][data-i="2"][data-act=kit-del]');
  is('쓰지 않은 바스켓 지우기', await saved('d.baskets.length'), 2);
  await p.click('[data-act=kit-add][data-kit=tools]');
  await p.fill('[data-kit=tools][data-i="1"][data-k=name]', '탬퍼');
  await p.press('[data-kit=tools][data-i="1"][data-k=name]', 'Tab');
  is('도구 추가', await saved('d.kit.tools.map(x => x.name)'), ['퍽스크린', '탬퍼']);
  await p.goto(url + '#plan');
  await p.reload();
  await p.waitForSelector('#s-basketId');
  is('추출에서 고른다', await p.locator('#s-basketId option').allTextContents(), ['아이카페 가변직경 18g', '플레어58 기본 18g']);
  await b.close();
  srv.close();
  done(errs);
};
