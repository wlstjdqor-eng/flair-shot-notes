// 창은 바깥을 누르면 닫히고, 다른 탭에 다녀와도 하던 피드백이 이어지고, 저장하면 추출 양상이 함께 나온다
const { out, boot, tapTone } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(),
    ctx = await b.newContext({ viewport: { width: 1194, height: 745 } }),
    p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(e.stack));
  await ctx.route('https://claude.ai/**', r => r.fulfill({ contentType: 'text/html', body: 'ok' }));
  const is = (n, a, b) => {
      if (JSON.stringify(a) !== JSON.stringify(b)) errs.push(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
    },
    out0 = () => p.mouse.click(12, 400),
    open = () => p.evaluate(() => document.getElementById('dlg').open),
    hash = () => p.evaluate(() => location.hash),
    show = v => p.waitForSelector(`#view-${v}:not([hidden])`);
  await p.goto(url);
  await p.waitForSelector('.shelf');
  await p.evaluate(async () => {
    const st = await import('./js/store.js'),
      d = st.db,
      { simShot } = await import('./js/coach.js'),
      r = d.recipes[0];
    for (const [i, k] of [
      [0, 0.6],
      [1, 1],
    ])
      d.shots.push({
        id: 'r' + i,
        at: Date.now() - (i + 1) * 6e5,
        recipe: { ...r },
        setup: { ...d.setup, recipe: undefined, changed: undefined },
        ...simShot(r, { seed: 3, k }),
        taste: i ? { overall: 4, balance: 0, notes: [], memo: '' } : { notes: [], memo: '' },
      });
    d.shots.sort((a, b) => b.at - a.at);
    st.save();
  });
  await p.reload();
  await p.waitForSelector('.due2 .sc');
  // 모든 창: 바깥을 누르면 닫힌다
  await p.click('.hero');
  await show('plan');
  for (const [name, to] of [
    ['원두 메뉴', () => p.click('#view-plan .back[data-act=bean-menu]')],
    [
      '원두 정보 수정',
      async () => {
        await p.click('#view-plan .back[data-act=bean-menu]');
        await p.click('#dlg [data-act=edit-bean]');
      },
    ],
    [
      '새 봉투',
      async () => {
        await p.click('#view-plan .back[data-act=bean-menu]');
        await p.click('#dlg [data-act=new-bag],#dlg [data-act=weigh-bean]');
      },
    ],
    [
      '새 레시피',
      async () => {
        await p.evaluate(() => (document.getElementById('more').open = true));
        await p.click('[data-act=save-recipe]');
      },
    ],
  ]) {
    await to();
    is(name + ' 열림', await open(), true);
    await p.click('#dlg h3');
    is(name + ' 안쪽', await open(), true);
    await out0();
    is(
      name + ' 바깥',
      [
        await open(),
        await p.evaluate(() => !document.getElementById('toast').hidden && document.getElementById('toast').textContent.includes('다시 열기')),
      ],
      [false, false],
    );
  }
  // 적던 것이 있으면 다시 열 수 있다. 안에서 끌다가 바깥에서 놓은 것은 닫지 않는다
  await p.click('#view-plan .back[data-act=bean-menu]');
  await p.click('#dlg [data-act=edit-bean]');
  const old = await p.inputValue('#b-name');
  await p.fill('#b-name', '바꾼 이름');
  const bx = await p.locator('#b-name').boundingBox();
  await p.mouse.move(bx.x + 20, bx.y + 10);
  await p.mouse.down();
  await p.mouse.move(12, 400, { steps: 4 });
  await p.mouse.up();
  is('끌어서 고르기', await open(), true);
  await out0();
  is('적던 창', [await open(), (await p.textContent('#toast')).trim()], [false, '적던 창을 닫았어요.다시 열기']);
  await p.click('#toast button');
  is('다시 열기', [await open(), await p.inputValue('#b-name')], [true, '바꾼 이름']);
  await p.click('#dlg button[type=submit]');
  is('다시 연 창의 저장', [old !== '바꾼 이름', await p.textContent('#view-plan h1')], [true, '바꾼 이름']);
  // 적는 동안 한 줄, 저장하면 추출 양상. 다른 탭에 다녀와도 그 샷으로
  await p.click('#nav-brew');
  await p.click('.due2 .sc [data-v="2"]');
  await show('shot');
  is('적는 동안', [/빨리 흘렀어요/.test(await p.textContent('.how1')), await p.locator('.flowed').count()], [true, 0]);
  await tapTone(p, 'sour', 2);
  await p.click('#nav-brew');
  is('적던 평가', (await p.textContent('.due2 .btn')).trim(), '이어 적기');
  await p.click('#nav-log');
  await show('shot');
  is('기록 탭은 보던 샷으로', [await hash(), await p.isVisible('#toast')], ['#shot/r0', false]);
  await p.click('#nav-log');
  await show('log');
  is('한 번 더 누르면 목록', await hash(), '#log');
  await p.click('#nav-gear');
  await p.click('#nav-log');
  await show('log');
  await p.click('#view-log .shots a[href="#shot/r0"]');
  await p.click('[data-act=keep-taste]');
  is(
    '추출 양상',
    [
      /빨리 흘렀어요/.test(await p.textContent('.flowed>b')),
      /신맛/.test(await p.textContent('.flowed p')),
      await p.$$eval('.flowed dt', l => l.map(e => e.textContent)),
      (await p.locator('.flowed .off').count()) >= 2,
      await p.locator('.how1').count(),
    ],
    [true, true, ['적시기', '압력', '흐름', '마무리'], true, 0],
  );
  await p.screenshot({ path: `${out}/s-run.png` });
  await p.click('#nav-brew');
  is('이전 추출', [/2점/.test(await p.textContent('.prior')), /곱게/.test(await p.textContent('.prior b'))], [true, true]);
  await p.click('.prior');
  is('이어 보기', await hash(), '#shot/r0');
  // 분석을 받던 중이면 거기로, 답을 받았으면 이어서 묻기. 쓰다 만 말도 남는다
  await Promise.all([ctx.waitForEvent('page'), p.click('[data-act=talk]')]).then(([w]) => w.close());
  await p.click('#nav-brew');
  await p.click('.due2 [data-act=resume]');
  await show('coach');
  is('받던 분석', await p.locator('.wait').count(), 1);
  const ans = await p.evaluate(async () => (await import('./js/relay.js')).answerHash('22초로 빨리 끝났어요.\n[적용] 분쇄도=4.6'));
  await p.evaluate(h => {
    location.hash = h;
  }, ans);
  await show('plan');
  if (await open()) await p.keyboard.press('Escape');
  await p.click('#nav-log');
  await show('shot');
  is('답을 받은 뒤', (await p.textContent('#t-bar .main')).trim(), '이어서 묻기');
  await p.click('#t-bar .main');
  await show('coach');
  is('그 샷의 이야기', await p.inputValue('#talk-shot'), 'r0');
  await p.fill('#ask', '물 온도는요?');
  if (!(await p.locator('.runs [data-id=r1]').count())) await p.click('[data-act=talk-all]');
  await p.click('.runs [data-id=r1]');
  await p.click('#nav-brew');
  await p.waitForTimeout(700);
  await p.goto('about:blank');
  await p.goto(url + '#coach');
  await show('coach');
  is('쓰다 만 말', [await p.inputValue('#ask'), await p.inputValue('#talk-shot')], ['물 온도는요?', 'r1']);
  await p.goto(url + '#plan');
  await show('plan');
  await p.click('[data-act=advice]');
  await p.click('[data-act=read-advice]');
  await p.click('[data-act=advice-on]');
  await show('coach');
  is('코치 내역에서 이어서', await p.inputValue('#talk-shot'), 'r0');
  const [w] = await Promise.all([ctx.waitForEvent('page'), p.click('#ask-form [type=submit]')]);
  const link = await p.evaluate(async h => {
    const c = await import('./js/code.js'),
      d = c.decode(h);
    return [d.q, d.last, c.tell(d).includes('앞서 드린 제안: 분쇄도 4.6')];
  }, new URL(w.url()).hash);
  is('앞의 제안을 함께', link, ['물 온도는요?', ['grind', 4.6], true]);
  console.log(errs.length ? '화면 오류: ' + errs.join('\n') : '화면 오류 없음');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
};
