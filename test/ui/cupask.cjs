// 핸드드립을 코치에게 묻기: 묻고, 코치 창에서 답을 받고, 다음 잔에 적용하고, 이어서 묻는다 (claude.ai에는 접속하지 않는다)
const { out, boot, done, load } = require('./common.cjs');
const demo = require('../../tools/demo.cjs'),
  VIEWS = require('../../tools/views.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    is = (why, got, want) => JSON.stringify(got) === JSON.stringify(want) || errs.push(`${why}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`),
    ctx = await b.newContext({ viewport: { width: 1194, height: 745 }, hasTouch: true });
  ctx.setDefaultTimeout(8000);
  await ctx.route('https://claude.ai/**', r => r.fulfill({ status: 200, body: 'claude' }));
  const p = await ctx.newPage(),
    KEY = 'flair-shot-notes-1',
    saved = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY),
    to = h => p.evaluate(x => (location.hash = x), h),
    tail = u => u.slice(u.indexOf('#'));
  p.on('pageerror', e => errs.push(e.stack));
  await p.goto(url);
  await p.evaluate(demo);
  const d = await saved();
  VIEWS.coachdrip[1](d);
  await p.goto(url + 'favicon.svg');
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(d)]);
  await p.goto(url + '#dripshot/d1');
  const { answerHash, readAnswer } = await load('js/relay.js'),
    { decode } = await load('js/dripask.js');
  const pops = async act => {
    const [w] = await Promise.all([ctx.waitForEvent('page'), act()]);
    await w.waitForLoadState();
    const u = w.url();
    await w.close();
    await p.bringToFront();
    if (!/^https:\/\/claude\.ai\/artifact\/\w+#d-[0-9A-Za-z]+$/.test(u) || tail(u).length > 125) errs.push('코치 창 주소 이상 ' + u);
    return tail(u);
  };
  // 기록에서 바로 묻는다
  await p.waitForTimeout(700);
  const link = await pops(() => p.tap('#t-bar [data-act=cup-talk]'));
  is('실린 잔', [decode(link).grind, decode(link).main, decode(link).taste.dry], [26, true, 1]);
  is('물어본 뒤 단추', await p.textContent('#t-bar .main'), '받던 분석 이어 보기');
  await p.tap('#t-bar .main');
  await p.waitForSelector('#view-dripcoach .wait');
  is('목록의 말', /답을 기다리는 중|쓰고 떫어요/.test(await p.textContent('#view-dripcoach .runs [aria-current]')), true);
  // 거두고, 되돌리고, 다시 묻는다
  await p.tap('[data-act=drop-ask]');
  await p.waitForSelector('#view-dripcoach .ans');
  await p.tap('#toast button');
  await p.waitForSelector('#view-dripcoach .wait');
  is('다시 묻기', decode(await pops(() => p.tap('[data-act=ask-again]'))).main, true);
  // 코치 창
  const T =
    '[결론] 늦게 빠져 떫은맛이 남음\n[까닭] 물이 오래 머물러 떫은맛까지 녹았어요.\n[확인] 50초 안에 빠지고 떫은맛이 줄었는지\n[자세히] 평소보다 22초 늦었어요.\n[적용] 물 온도=89';
  const mock = `window.claude = { use: async () => async (m, o) => { (window.__m = window.__m || []).push(m); const T = m.length > 2 ? '이미 굵게 갈아 봐서예요.\\n[적용] 물 온도=89' : ${JSON.stringify(T)}; await new Promise(r => setTimeout(r, window.__slow || 200)); for (let i = 4; i <= T.length; i += 9) { o.onText({ text: T.slice(0, i) }); await new Promise(r => setTimeout(r, 15)); } return { text: T, truncated: false }; } }`;
  const w = await b.newPage({ viewport: { width: 1194, height: 745 } });
  w.on('pageerror', e => errs.push(e.stack));
  await w.addInitScript(mock);
  await w.addInitScript('window.__slow = 4200');
  await w.goto(url + link);
  await w.waitForSelector('#look');
  await w.waitForTimeout(3900);
  await w.screenshot({ path: `${out}/u1-look.png` });
  await w.waitForSelector('.plan a');
  await w.waitForTimeout(900);
  await w.screenshot({ path: `${out}/u2-done.png` });
  is(
    '코치 창의 카드',
    [/92℃ → 89℃/.test(await w.textContent('.ans .plan')), await w.locator('.ans .ran > div').count(), await w.textContent('.plan a')],
    [true, 3, '다음 잔에 적용'],
  );
  const m0 = await w.evaluate(() => window.__m[0][0].content);
  if (!m0.includes('V60') || !m0.includes('떫은맛 1/2(조금)') || !m0.includes('평소보다 22초 늦게') || /플레어/.test(m0))
    errs.push('기록이 안 넘어감');
  await w.fill('#relay-ask', '왜요?');
  await w.click('#relay form button');
  await w.waitForSelector('#relay-msgs > .plan a');
  const href = await w.getAttribute('.plan a', 'href');
  is('돌아오는 답', readAnswer(tail(href), 'cup'), T);
  // 적용하면 새 탭은 내리는 법을 열고, 원래 탭도 따라온다
  const q = await ctx.newPage();
  q.on('pageerror', e => errs.push(e.stack));
  await q.goto(url + tail(href));
  await q.waitForSelector('#view-dripplan:not([hidden]) #d-water');
  await q.waitForTimeout(250);
  is(
    '새 탭 적용',
    [await q.inputValue('#d-water'), /물 온도 92 → 89℃/.test(await q.textContent('#d-word')), q.url().includes('#dripplan')],
    ['89', true, true],
  );
  await q.screenshot({ path: `${out}/u3-plan.png` });
  await q.close();
  await p.bringToFront();
  await p.waitForSelector('#view-dripplan:not([hidden]) #d-water');
  is('원래 탭 적용', await p.inputValue('#d-water'), '89');
  // 지난번대로 돌려도 코치에서 다시 넣을 수 있다
  await p.tap('[data-act=drip-last]');
  is('지난번대로', await p.inputValue('#d-water'), '92');
  await p.tap('#nav-coach');
  await p.waitForSelector('#view-dripcoach .ans');
  is(
    '카드',
    [/늦게 빠져/.test(await p.textContent('.ans h3')), await p.locator('.wait').count(), await p.textContent('.sug .btn')],
    [true, 0, '다음 잔에 적용'],
  );
  await p.locator('.ans summary').tap();
  is('자세히', await p.locator('.ans details p').isVisible(), true);
  await p.screenshot({ path: `${out}/u4-card.png` });
  await p.tap('.sug .btn');
  await p.waitForSelector('#view-dripplan:not([hidden]) #d-water');
  is('다시 적용', await p.inputValue('#d-water'), '89');
  // 이어서 묻기: 앞서 드린 제안이 함께 간다. 쓰다 만 글은 에스프레소와 섞이지 않는다
  await p.tap('#nav-coach');
  await p.fill('#ask', '식으니 떫어요');
  await p.tap('#view-dripcoach .ways a >> nth=0');
  await p.waitForSelector('#view-coach:not([hidden]) #ask');
  is('에스프레소의 칸', await p.inputValue('#ask'), '');
  await p.tap('#view-coach .ways a >> nth=1');
  await p.waitForSelector('#view-dripcoach:not([hidden]) #ask');
  is('쓰던 글', await p.inputValue('#ask'), '식으니 떫어요');
  const more = decode(await pops(() => p.tap('#ask-form button[type=submit]')));
  is('이어서 묻기', [more.q, more.last], ['식으니 떫어요', { coach: true, k: 'water', to: 89 }]);
  // 말뿐인 답은 제안을 지우지 않고, 저울이 연결된 탭이 따로 있으면 돌려보낸다
  await p.evaluate(() => localStorage.setItem('flair-coach-open', Date.now()));
  const r = await ctx.newPage();
  r.on('pageerror', e => errs.push(e.stack));
  await r.goto(url + answerHash('<b>식으면</b> 더 잘 느껴져요.\n[적용] 없음', 'cup'));
  await r.waitForSelector('#dlg [data-act=tab-close]');
  await r.tap('[data-act=tab-stay]');
  await r.waitForSelector('#view-dripcoach .msg > p');
  is('말뿐인 답', [await r.locator('.msg > p b').count(), await r.locator('.msg.me').count(), await r.locator('.sug .btn').count()], [0, 1, 1]);
  await r.close();
  const x = await saved();
  is(
    '그 잔에 적힌다',
    [x.drips.find(s => s.id === 'd1').coach.length, x.settings.cupAsk, x.drip.setup.water, (x.chat || []).length],
    [2, undefined, 89, d.chat.length],
  );
  // 다른 잔에는 섞이지 않고, 지난 잔의 제안도 넣을 수 있다
  await to('#dripcoach');
  await p.tap('#view-dripcoach .runs [data-id=d2]');
  is('다른 잔', /늦게 빠져/.test(await p.textContent('#view-dripcoach .msgs')), false);
  await pops(() => p.tap('[data-quick=맛있었어요]'));
  const o = await ctx.newPage();
  await o.goto(url + answerHash('[결론] 좋은 잔\n[까닭] 고르게 지났어요.\n[적용] 분쇄도=28', 'cup'));
  await o.waitForSelector('#view-dripplan:not([hidden]) #d-grind');
  is('지난 잔의 제안', await o.inputValue('#d-grind'), '28');
  await o.close();
  // claude.ai 안에서 둘러볼 때는 그 자리에서 답한다
  const e = await b.newPage({ viewport: { width: 1194, height: 745 } });
  e.setDefaultTimeout(8000);
  e.on('pageerror', x => errs.push(x.stack));
  await e.addInitScript(mock);
  await e.goto(url + '#dripcoach');
  await e.waitForSelector('#ask');
  await e.click('[data-quick=떫었어요]');
  await e.waitForSelector('#look');
  await e.waitForSelector('.sug .btn');
  await e.click('[data-act=again-ask]');
  await e.waitForFunction(() => document.querySelectorAll('.msgs .msg:not(.me)').length === 2 && !document.getElementById('typed'));
  is('안에서 거듭 묻기', await e.evaluate(() => window.__m.at(-1).length), 3);
  await b.close();
  srv.close();
  done(errs);
};
