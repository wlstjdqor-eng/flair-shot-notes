// 새로 산 원두: 등록, 남은 양, 먼저 마시기, 오래 쉰 뒤의 분쇄도, 새 봉투. 그리고 맛 적기
const { out, boot, tapPad, done, closed } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  const D = 864e5;
  const is = (what, got, want) => {
      if (JSON.stringify(got) !== JSON.stringify(want)) errs.push(`${what}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
    },
    saved = q =>
      p.evaluate(q => {
        const d = JSON.parse(localStorage.getItem('flair-shot-notes-1'));
        return eval(q);
      }, q),
    pic = n => p.screenshot({ path: `${out}/b-${n}.png` });
  const day = n => {
      const d = new Date(Date.now() - n * D);
      return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    },
    home = async () => {
      await p.click('#nav-brew');
      await p.waitForSelector('#view-brew:not([hidden])');
    },
    plan = () => p.waitForSelector('#view-plan:not([hidden])'),
    head = () => p.textContent('#view-plan .ph p'),
    menu = async act => {
      await p.click('#view-plan [data-act=bean-menu]');
      if (act) await p.click(`#dlg .menu [data-act=${act}]`);
    },
    save = () => p.click('#dlg button[type=submit]');
  await p.goto(url);
  await p.click('[data-act=add-bean]');
  // 붙여 넣은 상품명에서 로스터리, 나라, 로스팅 정도, 양을 읽는다
  await p.fill('#b-name', '[커넥츠커피] 케냐 키암부 AA 약배전 250g');
  is(
    '읽은 것',
    [await p.textContent('#b-read'), await p.inputValue('#b-size'), await p.inputValue('#b-level')],
    ['커넥츠커피 · 케냐 · 약배전 · 250g', '250', '약배전'],
  );
  await p.click('[data-size="200"]');
  await p.fill('#b-roast', day(14));
  await p.fill('#b-cup', '딸기, 자두');
  await pic('add');
  await save();
  await plan();
  is('저장한 원두', await saved('(b => [b.name, b.roaster, b.level, b.size, b.cup, b.care])(d.beans[0])'), [
    '케냐 키암부 AA 약배전',
    '커넥츠커피',
    '약배전',
    200,
    '딸기, 자두',
    true,
  ]);
  is('내리는 법 위의 원두', await head(), '커넥츠커피 · 로스팅 14일째 · 음용 적기 · 11잔 남음 · 딸기, 자두');
  // 이 원두로 두 샷을 내렸다
  await p.evaluate(async D => {
    const st = await import('./js/store.js'),
      d = st.db,
      id = d.beans[0].id,
      mk = (n, ago, taste, m) => ({
        ...JSON.parse(JSON.stringify(d.shots[0])),
        id: n,
        example: false,
        planned: null,
        at: Date.now() - ago * D,
        setup: { ...d.shots[0].setup, beanId: id, dose: 18 },
        taste,
        measured: m,
      });
    d.shots.unshift(
      mk('n1', 0.1, { notes: [], memo: '' }, { beans: 18.4 }),
      mk('n2', 1, { overall: 3, balance: -1, body: -1, spurt: 0, notes: ['딸기', '홍차'], lv: { 딸기: 1, 홍차: 2 }, feel: [], memo: '' }),
    );
    st.save();
  }, D);
  await p.goto('about:blank');
  await p.goto(url + '#shot/n1');
  await p.waitForSelector('#t-map .pad');
  await p.waitForTimeout(200);
  // 맛 적기: 지난번 점과 이 원두의 향이 보인다
  const chips = () => p.locator('#t-notes [data-note]').allTextContents(),
    T = () =>
      p.evaluate(async () => {
        const s = (await import('./js/store.js')).db.shots[0],
          { memo, ...t } = s.draft || s.taste;
        return t;
      }),
    acts = () => p.locator('#t-bar .duo .btn').allTextContents(),
    at = async (x, y) => {
      const r = await p.locator('#pad').boundingBox();
      return [r.x + (r.width * (50 + x * 21)) / 100, r.y + (r.height * (50 - y * 19)) / 100];
    };
  is('적기 전의 단추', await acts(), ['한 잔 더', 'Claude 분석 받기']);
  is(
    '적기 전',
    [
      await chips(),
      await p.locator('.pad .was').count(),
      await p.locator('.pad .now').count(),
      await p.isVisible('#t-feel'),
      (await p.textContent('.right legend')).trim(),
    ],
    [['딸기', '자두', '홍차'], 1, 0, false, '총점 지난번 3점'],
  );
  await p.mouse.click(...(await at(-0.52, 0.94)));
  is('지도를 눌러 점 찍기', [await T(), await p.textContent('#t-map legend small')], [{ notes: [], balance: -0.5, body: 1 }, '살짝 심 · 살짝 진함']);
  {
    const [x, y] = await at(-0.5, 1),
      [u, v] = await at(1, 0);
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.evaluate(() => (window.__dot = document.querySelector('.pad .now')));
    await p.mouse.move((x + u) / 2, (y + v) / 2, { steps: 4 });
    is(
      '끄는 동안 같은 점',
      await p.evaluate(() => window.__dot === document.querySelector('.pad .now') && parseFloat(window.__dot.style.left) > 45),
      true,
    );
    await p.mouse.move(u, v, { steps: 4 });
    await p.mouse.up();
    await p.waitForTimeout(80);
    is('점 끌기', [(await T()).balance, (await T()).body], [1, 0]);
    await p.mouse.click(u, v);
    is('점을 다시 누르면 지운다', [(await T()).balance, await p.locator('.pad .now').count()], [null, 0]);
  }
  await p.focus('[data-pad=balance]');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowRight');
  is('키보드로도', [(await T()).balance, await p.evaluate(() => document.activeElement.dataset.pad)], [1, 'balance']);
  await tapPad(p, 0, 0);
  is('가운데', await p.textContent('#t-map legend small'), '딱 좋음');
  const lv = () => p.getAttribute('#t-notes [data-note=딸기]', 'data-lv'),
    seen = [];
  for (let i = 0; i < 4; i++) {
    await p.click('#t-notes [data-note=딸기]');
    seen.push(await lv());
  }
  is('누를수록 세게, 네 번째에 지운다', seen, ['1', '2', '3', '0']);
  await p.click('#t-notes [data-note=딸기]');
  await p.click('#t-notes [data-note=딸기]');
  await p.click('[data-act=scents]');
  await pic('scents');
  await p.click('#dlg [data-note=망고]');
  await p.click('#dlg [data-note=망고]');
  await p.click('#dlg [data-note=꽃]');
  await p.fill('#own', '포도 사탕');
  await save();
  is(
    '다른 향',
    [await chips(), await T(), await p.isVisible('#dlg')],
    [
      ['딸기', '자두', '홍차', '망고', '꽃', '포도 사탕'],
      { notes: ['딸기', '망고', '꽃', '포도 사탕'], balance: 0, body: 0, lv: { 딸기: 2, 망고: 2, 꽃: 1, '포도 사탕': 1 } },
      false,
    ],
  );
  await p.click('[data-taste=overall][data-v="4"]');
  is('점수에 맞는 물음', [await p.textContent('#t-feel legend'), await p.locator('#t-feel [data-feel]').count()], ['무엇이 좋았나요?', 5]);
  await p.click('[data-feel=단맛]');
  await p.click('[data-act=more-feel]');
  await p.click('[data-feel=떫음]');
  await p.click('[data-taste=overall][data-v="4"]');
  await p.click('[data-taste=overall][data-v="2"]');
  is(
    '점수를 바꿔도 고른 느낌은 남는다',
    [await p.textContent('#t-feel legend'), (await T()).feel, await p.locator('#t-feel [aria-pressed=true]').count()],
    ['무엇이 아쉬웠나요?', ['단맛', '떫음'], 2],
  );
  await p.click('[data-taste=overall][data-v="5"]');
  await p.click('[data-feel=떫음]');
  await pic('taste');
  // 저장을 눌러야 기록이 된다. 취소, 되돌리기, 떠났다 돌아오기, 다시 열기
  const kept = () => saved('[d.shots[0].taste.overall ?? null, d.shots[0].draft ? d.shots[0].draft.overall ?? null : 0]');
  is('적는 동안의 단추', await acts(), ['취소', '저장']);
  await p.waitForTimeout(700);
  is('아직 기록이 아니다', await kept(), [null, 5]);
  await p.click('[data-act=drop-taste]');
  is('취소하면 처음으로', [await kept(), await acts(), await p.locator('.pad .now').count()], [[null, 0], ['한 잔 더', 'Claude 분석 받기'], 0]);
  await p.click('#toast button');
  is(
    '취소를 되돌리기',
    [await kept(), await acts()],
    [
      [null, 5],
      ['취소', '저장'],
    ],
  );
  await p.goto('about:blank');
  await p.goto(url + '#shot/n1');
  await p.waitForSelector('#t-map .pad .now');
  is(
    '앱을 다시 열어도 적던 것이 남는다',
    [(await T()).notes, await acts()],
    [
      ['딸기', '망고', '꽃', '포도 사탕'],
      ['취소', '저장'],
    ],
  );
  await p.click('#nav-log');
  await p.waitForSelector('#view-log:not([hidden])');
  is(
    '저장하지 않고 떠났을 때',
    [(await p.textContent('#toast')).trim(), (await p.textContent('.shots .sum p')).trim(), (await p.textContent('.shots .score')).trim()],
    ['평가를 저장하지 않았어요.저장', '저장하지 않은 평가가 있어요', '–'],
  );
  await p.click('#nav-brew');
  is('첫 화면에서도 이어 적는다', (await p.textContent('.due2 .btn')).trim(), '이어 적기');
  await p.click('.due2 .btn');
  await p.waitForSelector('#t-map .pad .now');
  await p.click('[data-act=keep-taste]');
  is(
    '저장하면 기록이 된다',
    [await kept(), await p.locator('#t-map').count(), (await p.textContent('.mine header b')).trim(), await acts()],
    [[5, 0], 0, '5점', ['한 잔 더', 'Claude 분석 받기']],
  );
  await p.waitForTimeout(700);
  await pic('kept');
  await p.click('.mine .pad');
  await p.click('.mine .chips span');
  is('저장한 평가는 눌러도 바뀌지 않는다', await kept(), [5, 0]);
  await p.click('[data-act=edit-taste]');
  await p.click('[data-taste=overall][data-v="1"]');
  await p.click('[data-act=drop-taste]');
  is('고치다가 취소', [await kept(), (await p.textContent('.mine header b')).trim()], [[5, 0], '5점']);
  await p.click('[data-act=edit-taste]');
  await p.click('#nav-log');
  await p.waitForSelector('#view-log:not([hidden])');
  is(
    '바꾼 것이 없으면 묻지 않는다',
    [await kept(), await p.evaluate(() => document.getElementById('toast').textContent.includes('평가를 저장하지'))],
    [[5, 0], false],
  );
  await p.click('#nav-log');
  await p.waitForSelector('#view-log:not([hidden])');
  is(
    '기록의 한 줄',
    (await p.textContent('.shots .sum p')).replace(/\u00a0/g, ' ').trim(),
    '딱 좋음 · 단맛 · 딸기 또렷, 망고 또렷, 꽃 은은, 포도 사탕 은은',
  );
  // 남은 양: 저울로 잰 샷은 지워도 줄어든 그대로, 재지 않은 샷은 돌아온다. 되돌리면 원래대로
  const cups = async () => {
      await home();
      return (await p.textContent('.hero .facts')).match(/남은 양(\d+)/)[1];
    },
    bar = async () => {
      await p.click('.hero');
      await plan();
      await menu();
      const t = await p.textContent('.stock b');
      await pic('menu');
      await p.click('#dlg [data-act=close]');
      await closed(p);
      return t;
    };
  is('남은 양', [await cups(), await p.locator('.hero .life').count(), await bar()], ['9', 1, '163.6g 남음']);
  const kill = async id => {
    await p.evaluate(id => {
      location.hash = '#shot/' + id;
    }, id);
    await p.waitForSelector('#view-shot:not([hidden]) .pad');
    await p.click('[data-act=del-shot]');
    await p.waitForSelector('#view-shot', { state: 'hidden' });
    if ((await p.evaluate(() => location.hash)) !== '#plan') errs.push('샷을 지운 뒤 온 곳으로 돌아가지 않음');
  };
  await kill('n1');
  await home();
  is('잰 샷 지우기', await bar(), '163.6g 남음');
  await kill('n2');
  await home();
  is('재지 않은 샷 지우기', await bar(), '181.6g 남음');
  await p.click('#toast button');
  await home();
  is('되돌리기', await bar(), '163.6g 남음');
  // 직접 고친 남은 양, 서둘러 마실 원두, 오래 쉰 뒤에는 한 단계 곱게
  await menu('edit-bean');
  is('수정 창', await p.inputValue('#b-left'), '163.6');
  await pic('edit');
  await p.fill('#b-left', '60');
  await p.fill('#b-roast', day(45));
  await save();
  is('고친 남은 양', [await saved('d.beans[0].left.g'), await head()], [60, '커넥츠커피 · 로스팅 45일째 · 적기 지남 · 3잔 남음 · 딸기, 자두']);
  await p.evaluate(async D => {
    const st = await import('./js/store.js'),
      d = st.db,
      how = await import('./js/plan.js');
    d.shots[0].at = Date.now() - 9 * D;
    d.shots[0].taste = { overall: 5, balance: 0, notes: [], memo: '' };
    d.beans.push({ id: 'x1', name: '콜롬비아 우일라', roaster: '', level: '중배전', roast: '', cup: '', at: 1 });
    d.beans[0].left = { g: 60, at: Date.now() - D };
    d.setup.beanId = '';
    d.plans = {};
    how.pick(d, 'x1');
    st.save();
  }, D);
  await p.goto('about:blank');
  await p.goto(url);
  await p.waitForSelector('.shelf [data-id]');
  is(
    '먼저 마시기',
    [await p.textContent('.shelf [data-id] .nm p'), await p.textContent('.shelf [data-id] .life b'), await p.locator('.hero .life').count()],
    ['커넥츠커피', '적기 지남', 0],
  );
  await pic('home');
  await p.click('.shelf [data-id]');
  await plan();
  await p.waitForSelector('.changed');
  is('오래 쉰 원두', [(await p.textContent('#word b')).trim(), await p.inputValue('#s-grind')], ['9일 만이라 한 단계 곱게', '4.6']);
  await pic('aged');
  await p.click('[data-act=drop-change]');
  await home();
  await p.click('.hero');
  await plan();
  is('지난번대로는 유지된다', await p.inputValue('#s-grind'), '4.8');
  // 새 봉투: 날짜와 양만 새로 시작한다. 지난 샷의 로스팅 날짜는 그대로
  await menu('new-bag');
  await p.fill('#b-roast', day(10));
  await p.fill('#b-size', '500');
  await pic('bag');
  await save();
  await plan();
  is(
    '새 봉투',
    [await saved('(b => [b.size, b.past.length, b.past[0].roast, b.left === undefined, d.setup.beanId === b.id])(d.beans[0])'), await head()],
    [[500, 1, day(45), true, true], '커넥츠커피 · 로스팅 10일째 · 2일 뒤 적기 · 27잔 남음 · 딸기, 자두'],
  );
  await p.click('#toast button');
  is(
    '새 봉투 되돌리기',
    [await saved('(b => [b.size, b.left.g, !!b.past, b.since === undefined])(d.beans[0])'), (await head()).includes('45일째')],
    [[200, 60, false, true], true],
  );
  // 원두값: 메뉴에서 적으면 한 잔 값이 첫 화면에, 새 봉투를 사면 앞 봉투의 값과 견주고, 다른 곳에서 사도 견준다
  await menu('price-bean');
  is('가격 칸으로', await p.evaluate(() => document.activeElement.id), 'b-price');
  await p.fill('#b-price', '22000');
  is('한 잔 값', await p.textContent('#b-bill'), '한 잔 1,980원 · 100g 11,000원');
  await save();
  await home();
  is('첫 화면의 값', (await p.textContent('.hero .facts')).match(/한 잔(.*)$/)[1], '1,980원');
  await p.click('.hero');
  await plan();
  await menu('new-bag');
  await p.fill('#b-price', '24000');
  is('지난번과 견주기', await p.textContent('#b-bill'), '한 잔 2,160원 · 100g 12,000원 · 지난번보다 1,000원 높음');
  await save();
  await plan();
  is('봉투마다의 값', await saved('[d.beans[0].price, d.beans[0].past[0].price]'), [24000, 22000]);
  await menu('');
  is(
    '구매처별 값',
    await p.locator('.paid tr').allTextContents(),
    ['커넥츠커피11월 로스팅11,000원', '커넥츠커피지금 봉투12,000원'].map(x => x.replace('11월', `${new Date(Date.now() - 45 * D).getMonth() + 1}월`)),
  );
  await pic('paid');
  await p.click('#dlg [data-act=close]');
  await home();
  await p.click('[data-act=add-bean]');
  await p.fill('#b-name', '[프릳츠] 케냐 키암부 AA 약배전');
  await p.click('[data-size="200"]');
  await p.fill('#b-price', '19000');
  is('다른 곳과 견주기', await p.textContent('#b-bill'), '한 잔 1,710원 · 100g 9,500원 · 커넥츠커피보다 1,500원 낮음');
  await p.click('#dlg [data-act=close]');
  await p.click('.hero');
  await plan();
  // 마지막 잔을 내리면 다 마셨는지 묻는다. 맛을 적던 자리는 그대로
  await menu('edit-bean');
  await p.fill('#b-left', '19');
  await save();
  await p.click('#view-plan .btn.main');
  await p.waitForSelector('#view-go:not([hidden])');
  await p.click('[data-act=alone]');
  await p.click('[data-act=seq-skip]');
  await p.click('[data-act=seq-skip]');
  await p.click('[data-act=arm]');
  await p.click('[data-act=start]');
  await p.waitForTimeout(6300);
  await p.click('[data-act=stop]');
  await p.waitForFunction(() => location.hash.startsWith('#shot/'));
  const left = await p.textContent('#toast');
  await p.click('#toast button');
  is(
    '다 마신 원두',
    [left, await saved('d.beans[0].done'), await p.isVisible('#t-map'), await p.evaluate(() => location.hash.startsWith('#shot/'))],
    ['원두를 다 마신 것 같아요.다 마셨어요', true, true, true],
  );
  await b.close();
  srv.close();
  done(errs);
};
