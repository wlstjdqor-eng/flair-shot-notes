// 핸드드립: 추출 탭의 두 갈래, 값 바꾸기, 저울을 따라 내리기, 저울 없이 내리기. 에스프레소 쪽은 그대로 있어야 한다
const { out, boot, fake, fill, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(4),
    is = (n, a, w) => {
      if (JSON.stringify(a) !== JSON.stringify(w)) errs.push(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(w)}`);
    },
    page = async (gear, fast = 4) => {
      const p = await (await b.newContext({ viewport: { width: 1194, height: 745 }, hasTouch: true })).newPage();
      p.on('pageerror', e => errs.push(e.stack));
      if (gear) await p.addInitScript(fake);
      await require('./common.cjs').hurry(p, fast);
      p.setDefaultTimeout(8000);
      await p.goto(url);
      await fill(p);
      await p.goto(url + '#drip');
      await p.reload();
      await p.waitForSelector('#view-drip .shelf');
      return p;
    },
    db = (p, f) => p.evaluate(f => new Function('d', 'return ' + f)(JSON.parse(localStorage.getItem('flair-shot-notes-1'))), f),
    show = (p, v) => p.waitForSelector(`#view-${v}:not([hidden])`),
    hash = p => p.evaluate(() => location.hash),
    say = (p, t) =>
      p
        .waitForFunction(t => document.getElementById('d-say').textContent.includes(t), t, { timeout: 12000 })
        .catch(() => errs.push('말이 나오지 않음: ' + t)),
    val = (p, k) => p.inputValue('#d-' + k);

  // 갈래와 값, 저울 없이 내리기
  const alone = async () => {
    const p = await page();
    await p.tap('#view-drip .ways a >> nth=0');
    await show(p, 'brew');
    const was = await db(p, 'JSON.stringify([d.setup,d.shots.length])');
    await p.tap('#view-brew .ways a >> nth=1');
    await show(p, 'drip');
    await p.tap('#nav-log');
    await show(p, 'driplog'); // 기록도 쓰던 갈래로
    await p.tap('#nav-brew');
    await show(p, 'drip'); // 쓰던 갈래로 돌아온다
    await p.goto(url);
    await p.waitForSelector('.view:not([hidden]) .shelf');
    is('다시 열어도 쓰던 갈래', await p.isVisible('#view-drip'), true);
    await p.tap('#view-drip .bag >> nth=1');
    await show(p, 'dripplan');
    await p.goBack();
    await show(p, 'drip');
    await p.tap('#view-drip .hero');
    await show(p, 'dripplan');
    await p.tap('[data-cl=dose] [data-step="-0.5"]');
    is('원두를 바꾸면 물도', [await val(p, 'dose'), await val(p, 'pour'), await val(p, 'ratio')], ['15.5', '290', '18.7']);
    await p.tap('[data-cl=dose] [data-step="0.5"]');
    await p.selectOption('#d-ratio', '16');
    is('비율', await val(p, 'pour'), '256');
    // 레시피를 고르면 값과 차례가 함께 바뀌고, 되돌릴 수 있다
    await p.tap('#d-way');
    is('레시피를 모두 보여 준다', await p.locator('#dlg [data-act=drip-way]').count(), 10);
    await p.tap('#dlg [data-id=five]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    is('붓는 순서', await p.locator('#d-course .a').count(), 5);
    is('레시피의 값', [await val(p, 'dose'), await val(p, 'pour'), await p.textContent('#d-way')], ['20', '300', '4:6 방식']);
    is('고른 레시피', await p.locator('#d-rec [aria-pressed=true][data-id=five]').count(), 1);
    await p.tap('#d-more>summary');
    await p.tap('#d-more [data-key=at1][data-step="5"]');
    is('차례를 고치면', [await p.textContent('#d-way'), await p.textContent('#d-more [data-at="1"]')], ['4:6 방식 고침', '0:50']);
    await p.tap('#d-more>summary');
    await p.tap('#d-rec [data-act=drip-recipes]');
    await p.tap('#dlg [data-act=close]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    is('닫아도 그대로', await p.textContent('#d-way'), '4:6 방식 고침');
    await p.tap('#d-way');
    await p.tap('#dlg [data-id=two]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    is('평소 방식으로', [await val(p, 'dose'), await val(p, 'pour')], ['16', '300']);
    await p.selectOption('#d-grinderId', 'domus');
    is('그라인더마다 눈금', await val(p, 'grind'), '22.5');
    await p.selectOption('#d-grinderId', 'c40');
    is('그라인더를 되돌리면', await val(p, 'grind'), '26');
    await p.fill('#d-grind', '29');
    await p.keyboard.press('Enter');
    await p.tap('#d-more>summary');
    await p.tap('#d-more [data-key=wait][data-step="5"]');
    is('직접 정한 방식', await p.textContent('#d-way'), '직접 정한 방식');
    await p.tap('#nav-gear');
    await show(p, 'gear');
    await p.tap('#nav-brew');
    await show(p, 'dripplan');
    is('떠났다 와도 그대로', [await val(p, 'grind'), await val(p, 'wait')], ['29', '45']);
    await p.tap('[data-act=drip-fit]');
    is('시작값대로', [await val(p, 'grind'), await val(p, 'pour')], ['26', '300']);
    await p.tap('#toast button');
    is('되돌리기', await val(p, 'grind'), '29');
    // 핫과 아이스
    await p.tap('.ph [data-ice="1"]');
    is('아이스', [await val(p, 'dose'), await val(p, 'pour'), await val(p, 'grind')], ['18', '200', '24']);
    await p.tap('#d-way');
    is('아이스 레시피', await p.locator('#dlg [data-act=drip-way]').count(), 10);
    await p.tap('#dlg [data-id=iceswitch]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    is('얼음', [await val(p, 'dose'), await p.textContent('#d-ice')], ['20', '서버에 먼저 얼음 150g']);
    await p.tap('#view-dripplan .back >> nth=0');
    await show(p, 'drip');
    is('카드에도 아이스', (await p.textContent('#view-drip .hero .cv')).includes('아이스'), true);
    await p.tap('#view-drip .hero');
    await show(p, 'dripplan');
    await p.tap('.ph [data-ice="0"]');
    is('핫은 고친 그대로', await val(p, 'grind'), '29');
    // 원두 창은 핸드드립에서 열어도 핸드드립에 머문다
    await p.tap('#view-dripplan [data-act=bean-menu] >> nth=-1');
    await p.tap('#dlg [data-act=pin-bean]');
    await p.waitForFunction(() => !document.getElementById('dlg').open && !(history.state || {}).win);
    is('원두 메뉴 뒤', await hash(p), '#dripplan');
    await p.tap('#view-dripplan .back >> nth=0');
    await show(p, 'drip');
    await p.tap('[data-act=add-bean]');
    await p.fill('#b-name', '드립용 원두');
    await p.tap('#dlg [type=submit]');
    await show(p, 'dripplan');
    is('새 원두', await p.textContent('#view-dripplan h1'), '드립용 원두');
    await p.tap('[data-act=drip-go]');
    await show(p, 'dripgo');
    await p.tap('[data-act=drip-alone]');
    await say(p, '원두를 재');
    await p.tap('#d-plus');
    is('그 자리에서 고치기', await p.textContent('#d-num'), '16.5g');
    await p.tap('[data-act=drip-next]');
    await say(p, '갈아서');
    await p.tap('[data-act=drip-next]');
    await say(p, '시작을 누르세요');
    await p.tap('[data-act=drip-start]');
    await say(p, '뜸 40g');
    await p.evaluate(() => (location.hash = '#log'));
    await p.waitForTimeout(400);
    is('붓는 동안에는 떠나지 않는다', [await hash(p), await p.isVisible('#view-dripgo')], ['#dripgo', true]);
    await p.evaluate(() => (location.hash = '#gear-x'));
    await p.waitForFunction(() => /추출이 끝난 뒤|읽지 못했어요/.test(document.getElementById('toast').textContent));
    is('붓는 동안에는 주소를 열어도 제자리', [await hash(p), await p.isVisible('#view-dripgo')], ['#dripgo', true]);
    await p.tap('[data-act=drip-stop]');
    is('너무 짧으면 남기지 않는다', await db(p, '(d.drips||[]).length'), 0);
    await p.tap('[data-act=drip-next]');
    await p.tap('[data-act=drip-next]');
    await p.tap('[data-act=drip-start]');
    await say(p, '까지 붓기'); // 40초가 지나면 저절로 다음 물
    await p.screenshot({ path: `${out}/drip-blind.png` });
    await p.tap('[data-act=drip-stop]');
    await say(p, '다 내렸어요');
    is('저울 없이도 시간은 남는다', await db(p, '[d.drips.length,d.drips[0].w,d.drips[0].endT>39]'), [1, null, true]);
    await p.tap('[data-act=drip-del]');
    await show(p, 'dripplan');
    is('기록 안 함', await db(p, 'd.drips.length'), 0);
    await p.tap('#toast button');
    is('기록 안 함 되돌리기', await db(p, 'd.drips.length'), 1);
    is('에스프레소는 그대로', await db(p, 'JSON.stringify([d.setup,d.shots.length])'), was);
    await p.context().close();
  };
  // 공개된 레시피: 스위치를 여닫는 때와 붓는 모양을 그때그때 알려 준다
  const recipe = async () => {
    const p = await page(false, 8);
    await p.tap('#view-drip .hero');
    await show(p, 'dripplan');
    await p.tap('#d-way');
    await p.tap('#dlg [data-id=devil]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    await p.tap('[data-act=drip-go]');
    await show(p, 'dripgo');
    await p.tap('[data-act=drip-sim]');
    const how = async t => is('붓는 법', (await p.textContent('#d-how')).includes(t), true);
    await say(p, '뜸 60g까지');
    await how('나선형');
    await say(p, '찬물을 섞어 70℃로');
    await say(p, '280g까지 붓기');
    await how('바깥에서 안으로');
    await how('닫힘');
    await p.screenshot({ path: `${out}/drip-recipe-pour.png` });
    await say(p, '스위치를 열어 주세요');
    await how('열림');
    await p.screenshot({ path: `${out}/drip-recipe-open.png` });
    await say(p, '드리퍼를 들어');
    await p.screenshot({ path: `${out}/drip-recipe-wait.png` });
    await p.context().close();
  };
  // 저울을 따라 내리기
  const scale = async () => {
    const p = await page(true);
    await p.evaluate(async () => {
      const { db, save } = await import('./js/store.js');
      db.drip.setup.dose = 20;
      db.drip.setup.way = { id: '', name: '짧게', soak: 2.5, wait: 15, n: 1, gap: 20, end: 60 };
      db.drip.setup.pour = 150;
      save();
    });
    const put = (g, sec = 0) =>
        p.evaluate(
          ([g, sec]) =>
            new Promise(ok => {
              const T = window.__shot,
                from = T.base,
                t0 = performance.now(),
                id = setInterval(() => {
                  const k = sec ? Math.min(1, (performance.now() - t0) / 1000 / sec) : 1;
                  T.base = from + g * k;
                  if (k === 1) ok(clearInterval(id));
                }, 50);
            }),
          [g, sec],
        ),
      wait = s => p.waitForTimeout(s * 1000);
    await p.tap('#view-drip [data-act=connect]');
    await p.tap('#view-drip [data-act=connect]').catch(() => 0);
    await wait(1.5);
    is('저울만 있으면 된다', await p.locator('#view-drip [data-act=connect]').count(), 0);
    await p.tap('#view-drip .hero');
    await show(p, 'dripplan');
    await put(90);
    await wait(2);
    await put(20, 3);
    await show(p, 'dripgo'); // 원두를 담으면 추출 화면으로 따라간다
    await say(p, '갈고,');
    is('원두 무게', (await p.textContent('#d-num')).slice(0, 2), '20');
    await put(-110);
    await say(p, '갈고,');
    await wait(1.5);
    await put(640);
    await say(p, '필터를 적셔');
    await wait(1);
    await put(90, 12);
    await say(p, '물을 비우고');
    await p.screenshot({ path: `${out}/drip-wet.png` });
    await put(-730);
    await wait(5);
    await put(648);
    await say(p, '커피를 담고');
    await wait(1);
    await put(20, 0.6);
    await say(p, '물을 부으면');
    is('뜸에는 스위치를 닫는다', await p.textContent('#d-sub'), '스위치는 닫고');
    await wait(1);
    // 고르게 하려고 들었다 놓아도 그대로 기다린다
    await put(-360);
    await wait(3);
    await put(360);
    await wait(2);
    is(
      '들었다 놓아도 기다린다',
      [await p.textContent('#d-sub'), await p.evaluate(() => document.getElementById('d-say').textContent.includes('물을 부으면'))],
      ['스위치는 닫고', true],
    );
    await put(50, 9);
    await say(p, '기다리기');
    // 들고 돌리는 동안에도 끊기지 않는다
    await put(-380);
    await say(p, '다시 올리면 이어져요');
    await p.screenshot({ path: `${out}/drip-lift.png` });
    await put(380);
    await say(p, '기다리기');
    await p.evaluate(() => (window.__shot.p = 4)); // 압력계가 흔들려도 에스프레소로 넘어가지 않는다
    await say(p, '스위치를 열고 150g까지 부어 주세요');
    is(
      '부을 때는 띠가 붉다',
      await p.evaluate(() => document.getElementById('d-strip').matches('.now') && getComputedStyle(document.getElementById('d-strip')).display),
      'flex',
    );
    await p.evaluate(() => (window.__shot.p = 0));
    await p.waitForTimeout(1600);
    await p.screenshot({ path: `${out}/drip-due.png` });
    await put(100, 15);
    await say(p, '드리퍼를 들어');
    await wait(8);
    await put(-300);
    await say(p, '다 내렸어요');
    await p.screenshot({ path: `${out}/drip-done.png` });
    const s = await db(p, '(x=>[d.drips.length,Math.round(x.w/2)*2,Math.round(x.beans),x.endT,x.starts.length,d.shots.length])(d.drips[0])');
    is('기록', [s[3] > 35 && s[3] < 70 ? '' : s[3], ...s.toSpliced(3, 1)], ['', 1, 150, 20, 2, 130]);
    await p.tap('[data-act=drip-end]');
    await show(p, 'dripshot'); // 다 내리면 맛을 적는 화면으로
    is('맛을 적는 칸', await p.locator('#t-map .dots').count(), 5);
    await p.evaluate(() => (location.hash = '#dripplan'));
    await show(p, 'dripplan');
    is('맛 적기로 가는 길', await p.isVisible('#d-word a[href^="#dripshot/"]'), true);
    is('맛을 적으라고', (await p.textContent('#d-word')).includes('맛을 적으면'), true);
    await wait(3);
    is('서버가 남아 있어도 다시 시작하지 않는다', await hash(p), '#dripplan');
    await p.tap('[data-act=drip-go]');
    await show(p, 'dripgo');
    await say(p, '저울을 비워');
    await put(-518);
    await say(p, '올려 주세요');
    // 에스프레소로 돌아가면 하던 순서대로 저울을 따라간다
    await p.evaluate(() => (location.hash = '#brew'));
    await show(p, 'brew');
    await p.tap('#view-brew .hero');
    await show(p, 'plan');
    await p.tap('[data-act=go]');
    await show(p, 'go');
    await p.waitForFunction(() => /도징 컵/.test(document.getElementById('say').textContent) || document.querySelector('[data-act=alone]'));
    await p.context().close();
  };
  // 기록: 갈래, 거르기, 하나 보기, 고치기, 지우기, 다시 내리기, 남은 양
  const log = async () => {
    const p = await page(),
      rows = () => p.locator('#view-driplog .shots li').count(),
      left = () => db(p, 'd.beans.find(b=>b.id==="k1").left');
    await p.goto(url + '#driplog');
    await show(p, 'driplog');
    is('기록이 없을 때', await p.isVisible('#view-driplog .empty a[href="#drip"]'), true);
    await p.evaluate(async drank => {
      const { db, save } = await import('./js/store.js');
      new Function('day', 'd', '(' + drank + ')(d)')(864e5, db);
      save();
    }, require('../../tools/views.cjs').driplog[1].toString());
    await p.reload();
    await show(p, 'driplog');
    is('모두', [await rows(), await p.getAttribute('#nav-log', 'aria-current')], [5, 'page']);
    await p.tap('#view-driplog [data-k=ice][data-id=ice]');
    is('아이스만', await rows(), 2);
    await p.tap('#view-driplog [data-k=ice][data-id=ice]');
    await p.tap('#view-driplog .ways a >> nth=0');
    await show(p, 'log');
    await p.tap('#nav-brew');
    await show(p, 'brew'); // 기록에서 갈래를 바꾸면 추출 탭도 따라온다
    await p.tap('#nav-log');
    await show(p, 'log');
    await p.tap('#view-log .ways a >> nth=1');
    await show(p, 'driplog');
    await p.tap('#view-driplog .shots a >> nth=0');
    await show(p, 'dripshot');
    is('부은 차례', (await p.locator('#view-dripshot footer dd').allTextContents()).join(' '), '41g 171g 301g 48초');
    await p.tap('[data-act=drip-jump] >> nth=1');
    is('이전 기록', await hash(p), '#dripshot/d2');
    await p.tap('#nav-gear');
    await show(p, 'gear');
    await p.tap('#nav-log');
    await show(p, 'dripshot'); // 보던 기록으로 돌아온다
    is('보던 기록', await hash(p), '#dripshot/d2');
    await p.tap('[data-act=drip-fix]');
    await p.fill('#x-grind', '28');
    await p.fill('#x-dose', '17');
    await p.tap('#dlg [type=submit]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    is('고친 뒤', await db(p, '(x=>[x.setup.grind,x.beans,x.setup.dose,x.w])(d.drips.find(x=>x.id==="d2"))'), [28, 17, 16, 303]);
    is('화면도', (await p.textContent('#view-dripshot .facts')).includes('28'), true);
    await p.tap('[data-act=drip-again]');
    await show(p, 'dripplan');
    is('이 값으로 내리기', [await val(p, 'grind'), await p.getAttribute('.ph [data-ice="0"]', 'aria-pressed')], ['28', 'true']);
    // 맛 평가: 저장을 눌러야 기록이 되고, 적던 것은 떠났다 와도 남는다
    const taste = id => db(p, `(x=>[x.taste||null,x.draft||null])(d.drips.find(x=>x.id==="${id}"))`);
    await p.evaluate(() => (location.hash = '#dripshot/d1'));
    await show(p, 'dripshot');
    is('물총은 묻지 않는다', await p.locator('#view-dripshot [data-taste=spurt]').count(), 0);
    is('지난번 자리', await p.locator('#t-map .was').count(), 5);
    await p.tap('#view-dripshot [data-taste=overall][data-v="4"]');
    await p.tap('[data-tone=dry][data-v="1"]');
    await p.tap('[data-tone=sour][data-v="3"]');
    await p.tap('[data-feel=탁함]');
    await p.tap('#t-notes [data-note] >> nth=0');
    await p.tap('[data-act=memo]');
    await p.fill('#memo', '식으니 떫다');
    await p.tap('[data-act=scents]');
    await p.tap('#dlg [data-note=자몽]');
    await p.tap('#dlg [type=submit]');
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    await p.tap('#nav-gear');
    await show(p, 'gear');
    is('저장하지 않았다고 알린다', (await p.textContent('#toast')).includes('저장하지 않았어요'), true);
    is('아직 기록이 아니다', (await taste('d1'))[0], null);
    await p.tap('#nav-log');
    await show(p, 'dripshot');
    is(
      '적던 것이 남는다',
      [await p.inputValue('#memo'), await p.getAttribute('[data-tone=dry][data-v="1"]', 'aria-pressed')],
      ['식으니 떫다', 'true'],
    );
    await p.tap('[data-act=keep-taste]');
    await p.waitForSelector('#view-dripshot .mine');
    const [kept, rest] = await taste('d1');
    is(
      '저장한 평가',
      [kept.overall, kept.dry, kept.sour, kept.feel, kept.notes.length, kept.memo, rest],
      [4, 1, 3, ['탁함'], 2, '식으니 떫다', null],
    );
    await p.tap('[data-act=edit-taste]');
    await p.tap('[data-tone=dry][data-v="2"]');
    await p.tap('[data-act=drop-taste]');
    await p.waitForSelector('#view-dripshot .mine');
    is('취소하면 저장된 것으로', (await taste('d1'))[0].dry, 1);
    await p.tap('#toast button');
    await p.waitForSelector('#t-map');
    is('취소를 되돌리기', (await taste('d1'))[1].dry, 2);
    await p.tap('[data-act=drop-taste]');
    await p.tap('#view-dripshot .left > .top a.back');
    await show(p, 'driplog');
    is(
      '목록의 맛',
      [await p.textContent('#view-driplog .score >> nth=0'), (await p.textContent('#view-driplog .sum >> nth=0')).includes('조금 떫음')],
      ['4', true],
    );
    // 다음 잔: 맛을 고쳐 적으면 정해지고, 저절로 들어가고, 지난번대로 돌렸다가 다시 넣을 수 있다
    await p.tap('#view-driplog .shots a >> nth=0');
    await show(p, 'dripshot');
    is('맛있었으면 그대로', (await p.textContent('#t-bar b')).trim(), '그대로 한 번 더');
    await p.tap('[data-act=edit-taste]');
    await p.tap('#view-dripshot [data-taste=overall][data-v="2"]');
    await p.tap('[data-tone=sour][data-v="1"]');
    is('적는 동안에는 말하지 않는다', await p.locator('#t-bar .next').count(), 0);
    await p.tap('[data-act=keep-taste]');
    await p.waitForSelector('#t-bar .next');
    is('다음 잔', [await p.textContent('#t-bar .next b'), (await p.textContent('#t-bar .next span')).startsWith('92 → 90℃')], ['물을 2℃ 낮게', true]);
    await p.tap('[data-act=drip-again]');
    await show(p, 'dripplan');
    const water = async () => [await val(p, 'water'), (await p.textContent('#d-word b')).trim()];
    is('저절로 들어간다', await water(), ['90', '물을 2℃ 낮게']);
    await p.tap('#nav-gear');
    await show(p, 'gear');
    await p.tap('#nav-brew');
    await show(p, 'dripplan');
    is('다녀와도', await water(), ['90', '물을 2℃ 낮게']);
    await p.tap('[data-act=drip-last]');
    is('지난번대로', await water(), ['92', '물을 2℃ 낮게']);
    await p.reload();
    await show(p, 'dripplan');
    is('돌린 것은 돌린 대로', (await water())[0], '92');
    await p.tap('[data-act=drip-take]');
    is('다시 넣기', (await water())[0], '90');
    await p.evaluate(() => (location.hash = '#driplog'));
    await show(p, 'driplog');
    is('목록의 제안', (await p.textContent('#view-driplog .fb >> nth=0')).includes('물을 2℃ 낮게'), true);
    // 입자 크기: 적고, 견주고, 지운다
    const grain = async (id, v) => {
      await p.evaluate(id => (location.hash = '#dripshot/' + id), id);
      await show(p, 'dripshot');
      await p.waitForFunction(id => document.getElementById('view-dripshot').dataset.id === id, id);
      await p.tap('[data-act=drip-um]');
      await p.fill('#x-um', v);
      await p.tap('#dlg [type=submit]');
      await p.waitForFunction(() => !document.getElementById('dlg').open);
      return db(p, `d.drips.find(x=>x.id==="${id}").um??null`);
    };
    is('크기 적기', [await grain('d2', '798.4'), await grain('d1', '752.32')], [798, 752]);
    is('견주기', await p.locator('#view-dripshot .um span').allTextContents(), ['맛있던 지난 잔보다 46μm 고와요']);
    await p.tap('[data-act=drip-um]');
    is('눈금마다 모은 것', await p.locator('.grains dd').allTextContents(), ['752μm', '798μm']);
    await p.fill('#x-um', '9');
    await p.evaluate(() => document.getElementById('dlg').querySelector('[data-act=close]').click());
    await p.waitForFunction(() => !document.getElementById('dlg').open);
    is('닫으면 그대로', await db(p, 'd.drips.find(x=>x.id==="d1").um'), 752);
    is('비우면 지운다', [await grain('d1', ''), (await p.textContent('#view-dripshot .um b')).startsWith('약 ')], [null, true]);
    // 에스프레소 평가와 칸이 섞이지 않는다
    await p.evaluate(() => (location.hash = '#shot/' + JSON.parse(localStorage['flair-shot-notes-1']).shots[0].id));
    await show(p, 'shot');
    is('에스프레소에는 떫은맛 줄이 없다', [await p.locator('[data-tone=dry]').count(), await p.locator('[id=t-bar]').count()], [0, 1]);
    // 지우면 저울로 잰 만큼은 쓴 것으로 남고, 되돌리면 그대로다
    await p.evaluate(() => (location.hash = '#dripshot/d1'));
    await show(p, 'dripshot');
    const had = await left();
    await p.tap('[data-act=drip-drop]');
    await show(p, 'driplog');
    is('하나 삭제', [await rows(), (await left()).g], [4, 183.9]);
    await p.tap('#toast button');
    await p.waitForFunction(() => document.querySelectorAll('#view-driplog .shots li').length === 5);
    is('되돌리기', [(await left()).g, had], [200, null]);
    await p.tap('#view-driplog [data-act=pick]');
    await p.tap('#view-driplog .shots a >> nth=0');
    await p.tap('#view-driplog .shots a >> nth=2');
    await p.tap('#view-driplog [data-act=pick-del]');
    is('골라 지우기', await rows(), 3);
    is('에스프레소 기록은 그대로', await db(p, 'd.shots.length'), 130);
    await p.goto(url + '#dripshot/none');
    await show(p, 'driplog'); // 없는 기록
    await p.context().close();
  };
  await Promise.all(
    [alone(), scale(), log(), recipe()].map(x =>
      x.catch(e => errs.push(e.message.split('\n').slice(0, 3).join(' ') + ((e.stack || '').match(/drip\.cjs:\d+/) || [''])[0])),
    ),
  );
  await b.close();
  srv.close();
  done(errs);
};
