// 코치: Claude 열기, 답 가져오기, 음성 입력 (claude.ai에는 접속하지 않는다)
const { out, boot, tapTone, done, closed, load } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    ctx = await b.newContext({ viewport: { width: 1194, height: 760 }, permissions: ['clipboard-read', 'clipboard-write'] }),
    opened = [];
  await ctx.route('https://claude.ai/**', r => {
    opened.push(r.request().url());
    return r.fulfill({ status: 200, body: 'claude' });
  });
  ctx.setDefaultTimeout(8000);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(() => {
    window.webkitSpeechRecognition = window.SpeechRecognition = class {
      start() {
        setTimeout(
          () =>
            window.__deny
              ? (this.onerror({ error: 'service-not-allowed' }), this.onend())
              : this.onresult({ results: [[{ transcript: '끝이 시었어요' }]] }),
          30,
        );
      }
      stop() {
        setTimeout(() => this.onend(), 10);
      }
    };
  });
  await p.goto(url + '#coach');
  await p.waitForSelector('#ask');
  await p.screenshot({ path: `${out}/c1-empty.png` });
  await p.click('.mic');
  await p.waitForFunction(() => document.getElementById('ask').value === '끝이 시었어요');
  await p.screenshot({ path: `${out}/c2-mic.png` });
  const { decode } = await load('js/code.js'),
    { answerHash } = await load('js/relay.js'),
    tail = u => u.slice(u.indexOf('#'));
  const pops = async act => {
    const [w] = await Promise.all([ctx.waitForEvent('page'), act()]);
    await w.waitForLoadState();
    const u = w.url();
    await w.close();
    await p.bringToFront();
    if (!/^https:\/\/claude\.ai\/artifact\/\w+#a-[0-9A-Za-z]+$/.test(u) || tail(u).length > 125) errs.push('코치 창 주소 이상 ' + u.length);
    return u;
  };
  const typed = decode(tail(await pops(() => p.click('#ask-form button[type=submit]'))));
  if (!typed || typed.q !== '끝이 시었어요') errs.push('질문 없음');
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/c3-waiting.png` });
  // 저울을 연결하지 않은 채 돌아오면 묻지 않고 바로 적용된 화면이 나온다
  const bring = async raw => {
    const q = await ctx.newPage();
    q.on('pageerror', e => errs.push(e.stack));
    await q.goto(url + answerHash(raw));
    await q.waitForSelector('#s-grind');
    await q.waitForTimeout(200);
    return q;
  };
  let q = await bring('30초에 42g이라 시간은 괜찮아요. <b>물</b>을 조금 낮춰 볼게요.\n\n[적용] 물 온도=96');
  if (await q.evaluate(() => document.getElementById('dlg').open)) errs.push('필요 없는 창이 뜸');
  if ((await q.inputValue('#s-water')) !== '96' || q.url().includes('#set')) errs.push('새 탭 적용 안 됨');
  if ((await q.evaluate(() => history.length)) > 2) errs.push('탭을 닫을 수 없게 기록이 늘어남');
  await q.close();
  await p.waitForSelector('.changed');
  await p.evaluate(() => {
    location.hash = '#coach';
  });
  await p.waitForSelector('.msgs [data-act=drop-here]');
  await p.screenshot({ path: `${out}/c4-answer.png` });
  await p.click('.msgs [data-act=drop-here]');
  await p.waitForSelector('.msgs [data-act=set-advice]');
  if (await p.locator('.msg > p b').count()) errs.push('답변이 HTML로 해석됨');
  const val = async (id, want, why) => {
    const v = await p.inputValue(id);
    if (v !== want) errs.push(`${why}: ${id} ${v}`);
  };
  await p.click('.msgs [data-act=set-advice]');
  await p.waitForSelector('.changed');
  await val('#s-water', '96', '적용');
  await val('#s-grind', '4.8', '적용');
  await p.screenshot({ path: `${out}/a1-applied.png` });
  // 도징을 직접 고친 뒤 취소하면 도징은 남고 물 온도만 돌아온다
  await p.fill('#s-dose', '18.4');
  await p.press('#s-dose', 'Tab');
  await p.click('[data-act=drop-change]');
  await val('#s-water', '94', '취소');
  await val('#s-dose', '18.4', '취소');
  // 대화에서 밀려나도 샷과 내역에 남아 다시 고를 수 있다
  await p.evaluate(() => {
    location.hash = '#coach';
  });
  await p.evaluate(async () => {
    const st = await import('./js/store.js');
    st.db.chat = [];
    st.save();
    location.hash = '#gear';
  });
  await p.waitForTimeout(150);
  await p.evaluate(() => {
    location.hash = '#coach';
  });
  await p.waitForSelector('.msgs [data-act=set-advice]');
  if (!(await p.textContent('.msgs')).includes('끝이 시었어요')) errs.push('밀려난 대화의 질문이 안 보임');
  await p.evaluate(() => {
    location.hash = '#plan';
  });
  await p.click('[data-act=advice]');
  await p.waitForSelector('.adv');
  await p.screenshot({ path: `${out}/a2-list.png` });
  // 긴 조언도 옆으로 밀지 않고 읽히고, 닫기는 늘 보인다
  const side = () =>
    p.evaluate(() => {
      const d = document.getElementById('dlg'),
        x = d.querySelector('.shut').getBoundingClientRect(),
        r = d.getBoundingClientRect();
      return [d.scrollWidth - d.clientWidth, x.top >= r.top && x.right <= r.right + 1 && x.bottom <= innerHeight];
    });
  for (const w of [1194, 390]) {
    await p.setViewportSize({ width: w, height: 745 });
    const l = await side();
    await p.click('.adv [data-act=read-advice]');
    await p.evaluate(() => {
      document.querySelector('.read p:not(.mute,.tip)').textContent = '물 온도를 올리면 신맛이 줄어요. '.repeat(90) + 'x'.repeat(200);
      document.getElementById('dlg').scrollTop = 9999;
    });
    const r = await side();
    if (l[0] > 0 || r[0] > 0 || !l[1] || !r[1]) errs.push(`조언 읽기 ${w} ${JSON.stringify([l, r])}`);
    await p.click('#dlg [data-act=advice]');
    await p.waitForSelector('.adv');
  }
  await p.setViewportSize({ width: 1194, height: 760 });
  await p.click('.adv [data-act=read-advice]');
  await p.click('.shut');
  if (await p.evaluate(() => document.getElementById('dlg').open)) errs.push('조언이 안 닫힘');
  await p.click('[data-act=advice]');
  await p.mouse.click(20, 400);
  if (await p.evaluate(() => document.getElementById('dlg').open)) errs.push('바깥을 눌러도 안 닫힘');
  await p.click('[data-act=advice]');
  await p.waitForSelector('.adv');
  await p.click('.adv [data-act=set-advice]');
  await p.waitForSelector('.changed');
  await val('#s-water', '96', '내역에서 적용');
  await val('#s-dose', '18', '내역에서 적용');
  if (await p.evaluate(() => document.getElementById('dlg').open)) errs.push('창이 안 닫힘');
  await p.click('[data-act=advice]');
  console.log('내역 버튼:', await p.textContent('.adv .btn'));
  await p.click('.adv [data-act=drop-advice]');
  await val('#s-water', '94', '내역에서 취소');
  await p.click('#dlg [data-act=close]');
  await closed(p);
  // 받은 피드백은 대화에서 밀려나도 기록에 남아 있다
  await p.evaluate(() => {
    location.hash = '#log';
  });
  await p.waitForSelector('#view-log:not([hidden]) .fb');
  const fb = p.locator('#view-log li', { has: p.locator('.fb i', { hasText: '코치' }) }),
    one = await fb.locator('.fb').allTextContents();
  if (one.length !== 1 || one[0] !== '코치물 온도 94℃ → 96℃ 30초에 42g이라 시간은 괜찮아요. <b>물</b>을 조금 낮춰 볼게요.')
    errs.push('목록의 피드백: ' + JSON.stringify(one));
  await p.screenshot({ path: `${out}/a3-log.png` });
  await fb.locator('a').click();
  await p.waitForSelector('#view-shot:not([hidden]) .said');
  const told = await p.locator('.said').allInnerTexts();
  if (told.length !== 1 || !told[0].includes('물 온도 94℃ → 96℃') || !told[0].includes('<b>물</b>을 조금'))
    errs.push('샷 화면의 피드백: ' + JSON.stringify(told));
  if (await p.locator('.next').count()) errs.push('코치와 다른 제안이 함께 보임');
  // 코치 창으로 묻고 한 번에 적용하기
  await p.evaluate(() => {
    location.hash = '#coach';
    window.__deny = true;
  });
  await p.waitForTimeout(200);
  await p.click('.mic');
  await p.waitForTimeout(200);
  if (await p.locator('.mic').count()) errs.push('안 되는 마이크가 남음');
  await p.evaluate(() => {
    location.hash = '#log';
  });
  await p.click('#view-log .shots a');
  await p.waitForSelector('[data-act=talk-on]');
  await p.screenshot({ path: `${out}/r0-shot.png` });
  await p.click('[data-act=edit-taste]');
  await tapTone(p, 'sour', 2);
  await p.click('[data-act=keep-taste]');
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    localStorage.setItem('flair-coach-open', Date.now());
  });
  const link = await pops(() => p.click('[data-act=talk]')),
    T =
      '[결론] 흐름은 좋고 신맛만 조금 남음\n[까닭] 조금 일찍 지나가 단맛이 덜 녹았을 수 있어요.\n[확인] 30초 안팎으로 늘고 신맛이 줄었는지\n[자세히] 30초에 42g이라 흐름은 좋았어요. 나머지는 그대로 두면 무엇이 바뀌었는지 알기 쉬워요.\n[적용] 분쇄도=4.6';
  await p.evaluate(() => {
    localStorage.setItem('flair-coach-open', Date.now());
  });
  const mock = `window.claude = { use: async () => async (m, o) => { (window.__m = window.__m || []).push(m); if (window.__fail) { window.__fail = false; throw { code: 'rate_limited' }; } const T = m.length > 2 ? '물이 덜 머물러서 그래요.\\n[적용] 분쇄도=4.6' : ${JSON.stringify(T)}; o.onText({ text: 'Thinking...', delta: '' }); await new Promise(r => setTimeout(r, window.__slow || 700)); for (let i = 4; i <= T.length; i += 4) { o.onText({ text: T.slice(0, i) }); await new Promise(r => setTimeout(r, 20)); } return { text: T, truncated: false }; } }`;
  const w = await b.newPage({ viewport: { width: 1194, height: 760 } });
  w.on('pageerror', e => errs.push(e.stack));
  await w.addInitScript(mock);
  await w.addInitScript('window.__slow = 5600');
  await w.goto(url + tail(link));
  await w.waitForSelector('#look');
  await w.waitForTimeout(2300);
  await w.screenshot({ path: `${out}/r1-look.png` });
  if ((await w.textContent('#typed')) !== '') errs.push('생각 중에 글자가 보임');
  await w.waitForTimeout(2700);
  await w.screenshot({ path: `${out}/r2-look2.png` });
  await w.waitForSelector('.scan.read');
  await w.waitForTimeout(400);
  await w.screenshot({ path: `${out}/r3-typing.png` });
  await w.waitForSelector('.plan a');
  await w.waitForTimeout(900);
  await w.screenshot({ path: `${out}/r4-done.png` });
  if (!(await w.textContent('.ans .plan')).includes('4.8 → 4.6')) errs.push('제안 이상');
  if ((await w.locator('.ans .ran > div').count()) !== 4) errs.push('코치 창에 추출 표가 없음');
  if (/\[/.test(await w.textContent('#relay-msgs'))) errs.push('줄 머리가 보임');
  const m0 = await w.evaluate(() => window.__m[0][0].content);
  if (!m0.includes('신맛 2/3(조금 강함)') || !m0.includes('이전 샷(최신순)') || !m0.includes('다음 샷에서 바꿀 한 가지'))
    errs.push('코치 창에 기록이 안 넘어감');
  await w.evaluate(() => {
    window.__fail = true;
    window.__slow = 200;
  });
  await w.fill('#relay-ask', '왜 그런가요?');
  await w.click('#relay form button');
  await w.waitForSelector('#relay .err');
  await w.click('#relay .err-box .btn');
  await w.waitForSelector('#relay-msgs > .plan a');
  if ((await w.locator('.plan .btn').count()) !== 1) errs.push('적용 단추가 여럿');
  if ((await w.evaluate(() => window.__m[2].length)) !== 3) errs.push('이어서 묻기 이상');
  await w.waitForTimeout(300);
  await w.screenshot({ path: `${out}/r5-more.png` });
  const href = await w.getAttribute('.plan a', 'href');
  if (!href.startsWith('https://wlstjdqor-eng.github.io/flair-shot-notes/#set-')) errs.push('돌아오는 주소 이상');
  // 까닭을 더 물은 뒤에 적용해도 짧은 답이 아니라 카드가 앱에 남는다
  const { readAnswer } = await load('js/relay.js');
  if (readAnswer(tail(href)) !== T) errs.push('카드가 앱으로 안 넘어감: ' + readAnswer(tail(href)));
  // 좁고 어두운 화면, 샷 없이 열었을 때
  const n = await b.newPage({ viewport: { width: 390, height: 780 }, colorScheme: 'dark' });
  n.on('pageerror', e => errs.push(e.stack));
  await n.addInitScript(mock);
  await n.goto(url + tail(link));
  await n.waitForSelector('.plan a');
  await n.waitForTimeout(700);
  await n.screenshot({ path: `${out}/r6-phone.png` });
  if (await n.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errs.push('코치 창 가로 넘침');
  // 낮은 창에서도 답은 결론부터 보인다
  await n.setViewportSize({ width: 1194, height: 480 });
  await n.reload();
  await n.waitForSelector('.plan a');
  await n.waitForTimeout(900);
  if (
    !(await n.evaluate(
      () => document.querySelector('.ans h3').getBoundingClientRect().top >= document.getElementById('relay-msgs').getBoundingClientRect().top,
    ))
  )
    errs.push('낮은 창에서 결론이 가려짐');
  await n.goto('about:blank');
  await n.goto(url);
  await n.waitForSelector('#relay.wait');
  await n.screenshot({ path: `${out}/r7-welcome.png` });
  await n.click('#relay .link');
  await n.waitForSelector('#view-brew:not([hidden])');
  if (await n.locator('#relay').count()) errs.push('둘러보기 이상');
  // 저울이 연결된 탭이 따로 있으면 그쪽으로 돌려보낸다
  q = await bring(T);
  await q.waitForSelector('[data-act=tab-close]');
  await q.screenshot({ path: `${out}/r8-back.png` });
  if ((await q.inputValue('#s-grind')) !== '4.6') errs.push('새 탭 적용 안 됨');
  await p.waitForSelector('.changed');
  await val('#s-grind', '4.6', '원래 탭 적용');
  console.log('한 번에 적용:', await p.textContent('.changed'));
  // 돌아온 답은 코치 탭에서도 카드다. 접어 둔 설명이 펼쳐지고, 떠났다 와도 그대로다
  for (const go of ['#coach', '#log', '#coach']) {
    await p.evaluate(h => {
      location.hash = h;
    }, go);
    await p.waitForTimeout(150);
  }
  const last = p.locator('.msgs .ans').last();
  if (!(await last.textContent()).includes('분쇄도 4.8 → 4.6') || (await last.locator('.ran > div').count()) !== 4) errs.push('코치 탭 카드 이상');
  if (!(await last.locator('h3').isVisible())) errs.push('결론이 안 보임');
  await last.locator('summary').click();
  if (!(await last.locator('details p').isVisible())) errs.push('자세히가 안 펼쳐짐');
  await p.screenshot({ path: `${out}/r9-card.png` });
  await p.evaluate(() => {
    location.hash = '#plan';
  });
  await p.waitForSelector('.changed');
  // 한 번에 안 닫히면 더 닫아 보고, 끝내 막힐 때만 알린다
  await q.evaluate(() => {
    window.shuts = 0;
    window.close = () => window.shuts++;
    document.getElementById('toast').hidden = true;
  });
  await q.click('[data-act=tab-close]');
  await q.waitForTimeout(700);
  if (!(await q.locator('#toast').isHidden())) errs.push('닫아 보는 중에 못 닫는다고 알림');
  await q.waitForFunction(() => /닫지 못하게/.test(document.getElementById('toast').textContent));
  if ((await q.evaluate(() => window.shuts)) !== 4) errs.push('다시 닫아 보지 않음');
  await q.click('[data-act=tab-stay]');
  if (await q.evaluate(() => document.getElementById('dlg').open)) errs.push('창이 안 닫힘');
  await q.close();
  // 분석을 거듭해도 코치 창은 하나만 남고, 답이 돌아오면 닫힌다. claude.ai가 창 연결을 끊어도 오류 없이 넘어간다
  for (const cut of [false, true]) {
    const c2 = await b.newContext({ viewport: { width: 1194, height: 760 } });
    c2.setDefaultTimeout(8000);
    await c2.route('https://claude.ai/**', r =>
      r.fulfill({ status: 200, body: 'claude', headers: cut ? { 'Cross-Origin-Opener-Policy': 'same-origin' } : {} }),
    );
    const a = await c2.newPage();
    a.on('pageerror', e => errs.push(e.stack));
    await a.goto(url + '#log');
    await a.click('#view-log .shots a');
    const count = () => c2.pages().filter(x => x.url().startsWith('https://claude.ai')).length;
    for (const go of ['talk', 'ask-again']) {
      if (go === 'ask-again') {
        if ((await a.textContent('#t-bar .main')) !== '받던 분석 이어 보기') errs.push('물어본 뒤 단추 이상');
        await a.click('[data-act=talk-on]');
      }
      const [w] = await Promise.all([c2.waitForEvent('page'), a.click(`[data-act=${go}]`)]);
      await w.waitForLoadState();
      await a.bringToFront();
    }
    await a.waitForTimeout(200);
    const two = count(),
      r = await c2.newPage();
    await r.goto(url + answerHash('곱게.\n\n[적용] 분쇄도=4.6'));
    await r.waitForSelector('.changed');
    await a.bringToFront();
    await a.waitForSelector('.changed');
    await a.waitForTimeout(200);
    console.log(cut ? '창 연결이 끊긴 때' : '보통', '코치 창', two, '→', count());
    if (!cut && (two !== 1 || count() !== 0)) errs.push('코치 창이 쌓임');
    await c2.close();
  }
  const pad = await b.newContext({
      viewport: { width: 1194, height: 760 },
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    }),
    ip = await pad.newPage();
  await ip.addInitScript(() => {
    window.webkitSpeechRecognition = class {};
  });
  await ip.goto(url + '#coach');
  await ip.waitForSelector('#ask');
  if (await ip.locator('.mic').count()) errs.push('아이패드 앱 브라우저에 마이크가 보임');
  await ip.screenshot({ path: `${out}/a6-pad.png` });
  // claude.ai 안에서 열렸을 때: 허용/거절
  for (const [name, use] of [
    [
      '허용',
      `async () => async (m, o) => { window.__m = m; const T = '30초에 42g이라 흐름은 좋았어요. 조금만 더 곱게 갈아 볼게요.\\n\\n[적용] 분쇄도=4.6'; await new Promise(r => setTimeout(r, 500)); for (let i = 4; i <= T.length; i += 4) { o.onText({ text: T.slice(0, i) }); (window.__seen = window.__seen || []).push(document.getElementById('typed') && document.getElementById('typed').textContent); await new Promise(r => setTimeout(r, 25)); } return { text: T, truncated: false }; }`,
    ],
    ['거절', 'async () => null'],
  ]) {
    const x = await b.newPage({ viewport: { width: 1194, height: 760 } });
    x.on('pageerror', e => errs.push(e.stack));
    await x.addInitScript(`window.claude = { use: ${use} }`);
    await x.goto(url + '#coach');
    await x.waitForSelector('#ask');
    if (await x.locator('.mic').count()) errs.push('claude.ai 안에 마이크가 보임');
    await x.fill('#ask', '시었어요');
    await x.click('#ask-form button[type=submit]');
    if (name === '허용') {
      await x.waitForTimeout(250);
      await x.screenshot({ path: `${out}/b1-look.png` });
      console.log('기다릴 때:', await x.textContent('#look'));
      await x.waitForTimeout(550);
      await x.screenshot({ path: `${out}/b2-typing.png` });
    }
    await x.waitForSelector(name === '허용' ? '.sug' : '.err');
    if (name === '허용') {
      const seen = await x.evaluate(() => window.__seen);
      if (new Set(seen).size < 5 || seen.some(t => /\[/.test(t || ''))) errs.push('써지는 모습 이상');
      if (!(await x.textContent('.sug')).includes('4.8 → 4.6')) errs.push('제안 없음');
      await x.screenshot({ path: `${out}/b3-done.png` });
      await x.evaluate(() => {
        location.hash = '#log';
      });
      await x.click('#view-log .shots a');
      await x.waitForTimeout(100);
      await x.click('[data-act=talk-on]');
      await x.click('[data-act=again-ask]');
      await x.waitForSelector('#look');
      await x.waitForFunction(() => document.querySelectorAll('.sug').length === 2);
      console.log('한 번에 묻기:', await x.locator('.msg.me').last().textContent());
    }
    console.log('미리보기', name, await x.textContent('#ask-form button[type=submit]'));
  }
  await b.close();
  srv.close();
  done(errs);
};
