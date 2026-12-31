// 기기 없이 손으로 넘기는 순서: 재고, 갈고, 물을 채우고, 시작과 정지. 다시 열면 맛부터 묻고, 맛을 적으면 다음 샷에 바꿀 것이 들어간다
const { out, boot, tapTone, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  const is = (name, got, want) => {
      if (JSON.stringify(got) !== JSON.stringify(want)) errs.push(`${name}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`);
    },
    saved = f => p.evaluate(f => new Function('d', 'return ' + f)(JSON.parse(localStorage.getItem('flair-shot-notes-1'))), f),
    plan = () => p.waitForSelector('#view-plan:not([hidden])'),
    start = async () => {
      await p.click('[data-act=go]');
      await p.waitForSelector('#view-go:not([hidden])');
    };
  const see = async (w, big, step) => {
    const x = await p.textContent('#say'),
      y = await p.evaluate(() => {
        const o = document.getElementById('one');
        return [
          o.hidden ? '' : o.querySelector('output').textContent,
          [...document.querySelectorAll('#seq li')].findIndex(l => l.className === 'on'),
        ];
      });
    console.log('  ', x, '|', y.join(' '));
    if (!x.includes(w)) errs.push(`${w} ≠ ${x}`);
    is(w, y, [big, step]);
  };
  await p.goto(url);
  await p.click('.hero');
  await plan();
  await p.click('#view-plan [data-key=grind][data-step="-0.1"]');
  await start();
  await see('연결할 수 없어요', '', -1);
  await p.click('[data-act=alone]');
  await see('원두를 재', '18g', 0);
  await p.click('#one-more');
  await see('원두를 재', '18.1g', 0);
  await p.click('[data-act=seq-skip]');
  await see('갈아서', '4.7', 1);
  await p.click('[data-act=seq-skip]');
  await see('컵을 놓고', '94℃', 2);
  await p.screenshot({ path: `${out}/m1-water.png` });
  await p.click('#view-go .back');
  await plan();
  await start();
  await see('원두를 재', '18.1g', 0); // 내리는 법으로 돌아갔다가 다시 시작하면 처음부터
  await p.click('[data-act=seq-skip]');
  await p.click('[data-act=seq-skip]');
  await p.click('[data-act=arm]');
  await see('시작을 누르세요', '', 3);
  await p.click('[data-act=start]');
  await p.waitForTimeout(6300);
  await p.screenshot({ path: `${out}/m2-run.png` });
  is(
    '없는 기기의 자리는 비운다',
    await p.evaluate(() => [...document.querySelectorAll('.nums>*, #live .panel')].filter(x => x.getClientRects().length).length),
    2,
  );
  is(
    '목표 위의 지금 자리는 시간을 따라가고, 꺾이는 곳과 끝을 짚는다',
    await p.evaluate(() => {
      const s = document.querySelector('#live .panel.p svg'),
        x = +s.querySelector('circle[fill="var(--p)"]').getAttribute('cx') / s.clientWidth;
      return [x > 0.12 && x < 0.24, [...s.querySelectorAll('.tag,.goal')].map(x => x.textContent).join()];
    }),
    [true, '적시기 8초,6바,42g'],
  );
  await p.evaluate(() => {
    location.hash = '#brew';
  });
  await p.waitForTimeout(150);
  is('추출하는 동안에는 뒤로 가도 그대로', await p.evaluate(() => [location.hash, document.getElementById('view-go').hidden]), ['#go', false]);
  await p.click('[data-act=stop]');
  await p.waitForFunction(() => location.hash.startsWith('#shot/'));
  is('시간만 잰 샷', await saved(`[d.shots[0].setup.dose, d.shots[0].setup.grind, d.shots[0].finalW, !!d.shots[0].demo, d.shots[0].endT > 6]`), [
    18.1,
    4.7,
    null,
    false,
    true,
  ]);
  await p.fill('#manual-w', '41.5');
  await p.press('#manual-w', 'Tab');
  is('직접 적은 추출량', await saved('d.shots[0].finalW'), 41.5);
  await p.screenshot({ path: `${out}/m3-shot.png` });
  is('적힌 것이 없는 그래프는 숨긴다', await p.isVisible('#detail'), false);
  await p.goto('about:blank');
  await p.goto(url);
  await p.waitForSelector('.due2');
  await p.screenshot({ path: `${out}/m4-home.png` });
  is('곡선 없는 샷은 말로만 묻는다', [await p.locator('.due2 svg').count(), await p.locator('.hero .cv path').count()], [0, 2]);
  is('방금 내린 원두가 맨 위에', (await p.textContent('.hero .cv b')).trim(), '레시피');
  await p.click('.due2 [data-v="2"]');
  await p.waitForSelector('#view-shot:not([hidden])');
  is('첫 화면에서 준 점수는 저장해야 남는다', await saved('[d.shots[0].taste.overall ?? null, d.shots[0].draft.overall]'), [null, 2]);
  await tapTone(p, 'sour', 3);
  await p.click('[data-act=keep-taste]');
  await p.waitForTimeout(700);
  is('저장한 평가', await saved('[d.shots[0].taste.overall, d.shots[0].taste.sour, d.shots[0].draft ?? null]'), [2, 3, null]);
  const next = await p.textContent('.next b');
  await p.click('[data-act=apply]');
  await p.waitForSelector('.changed');
  const word = await p.textContent('#word');
  console.log('다음 샷:', word);
  is(
    '지난번 맛과 이번에 바꿀 것',
    [word.includes('신맛 너무 강함 · 2점'), word.includes(next), (await p.locator('.cl.on').count()) > 0],
    [true, true, true],
  );
  await p.screenshot({ path: `${out}/m5-plan.png` });
  const was = `[d.setup.grind, d.setup.water, d.setup.dose, d.setup.recipe.yield]`,
    now = await saved(was);
  await p.click('[data-act=drop-change]');
  is('지난번대로', await saved(was), [4.7, 94, 18.1, 42]);
  await p.click('#word [data-act=take]');
  is('다시 적용', await saved(was), now);
  await p.click('#nav-brew');
  await p.waitForSelector('#view-brew:not([hidden])');
  is('맛을 적었으면 더 묻지 않는다', await p.locator('.due2').count(), 0);
  await b.close();
  srv.close();
  done(errs);
};
