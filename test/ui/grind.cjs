// 분쇄도: 예시, 사진 붙여넣기와 고르기, 저장, 떠났다 오기, 지우기, 핸드드립 기록과 잇기
const { boot, closed, fill, done, faint } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(),
    is = (n, a, w) => {
      if (JSON.stringify(a) !== JSON.stringify(w)) errs.push(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(w)}`);
    },
    open = async (hash, full, userAgent) => {
      const c = await b.newContext({
          viewport: { width: 1194, height: 745 },
          hasTouch: true,
          userAgent,
          permissions: ['clipboard-read', 'clipboard-write'],
        }),
        p = await c.newPage();
      p.on('pageerror', e => errs.push(e.stack));
      if (userAgent) await p.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })); // 아이패드의 사파리로 보이게
      p.setDefaultTimeout(8000);
      await p.goto(url);
      if (full) await fill(p);
      await p.goto(url + hash);
      await p.reload();
      return p;
    },
    db = (p, f) => p.evaluate(f => new Function('d', 'return ' + f)(JSON.parse(localStorage.getItem('flair-shot-notes-1'))), f),
    shut = async p => {
      await p.tap('#dlg [data-act=close]');
      await closed(p);
    },
    show = (p, v) => p.waitForSelector(`#view-${v}:not([hidden])`),
    text = (p, q) => p.textContent('#view-grind ' + q),
    // 지어낸 사진을 붙여넣거나 클립보드에 담거나 파일로 고른다
    give = (p, how, o) =>
      p.evaluate(
        async ([how, o]) => {
          const { sample } = await import('./js/sample.js'),
            s = sample(o),
            c = Object.assign(document.createElement('canvas'), { width: s.w, height: s.h });
          c.getContext('2d').putImageData(new ImageData(s.data, s.w, s.h), 0, 0);
          const blob = await new Promise(r => c.toBlob(r, 'image/png'));
          if (how === 'clip') await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          else {
            const t = new DataTransfer();
            t.items.add(new File([blob], 'a.png', { type: 'image/png' }));
            if (how === 'inside') {
              const box = document.getElementById('g-box'),
                i = new Image();
              i.src = URL.createObjectURL(blob);
              box.append(i);
              box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: new DataTransfer(), bubbles: true }));
            } else if (how === 'paste') document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true }));
            else {
              const i = document.getElementById('g-file');
              i.files = t.files;
              i.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
          return s.um;
        },
        [how, o],
      ),
    near = async (p, n, um) => {
      await p.waitForSelector('[data-act=grind-keep]');
      const v = parseInt(await text(p, '.size>b'));
      if (!(Math.abs(v / um - 1) < 0.07)) errs.push(`${n}: 참 ${um} 잰 ${v}`);
      return v;
    };

  const first = async () => {
    const p = await open('#brew');
    await p.tap('#nav-grind');
    await p.waitForSelector('#view-grind canvas');
    is('예시', [await text(p, '.size .tag'), await text(p, '.size>b')], ['예시', '1414μm']);
    is('예시는 지울 수 없다', await p.locator('[data-act=grind-del]').count(), 0);
    await p.tap('#nav-log');
    await p.tap('#view-log .ways a >> nth=1');
    await p.waitForSelector('#view-driplog .shots .tag');
    await p.tap('#view-driplog .shots a');
    await show(p, 'dripshot');
    await p.tap('#nav-grind');
    // 측정판: 화면을 꽉 채우고, 찍으면 네 동그라미를 찾는다. 닦는 손짓에는 닫히지 않는다
    await p.tap('[data-act=grind-board]');
    await p.waitForSelector('.board svg');
    const sheet = await p.evaluate(() => {
      const q = s => document.querySelector(s).getBoundingClientRect(),
        d = q('#dlg'),
        b = q('.board svg'),
        r = q('.board circle');
      return [d.width === innerWidth && d.height === innerHeight, b.top > 0 && b.bottom < innerHeight, Math.round((r.width / 132) * 254) / 10];
    });
    is('측정판', sheet, [true, true, 24]);
    await p.waitForTimeout(400);
    const seen = await p.evaluate(
      async src => {
        const { measure } = await import('./js/speck.js'),
          i = new Image();
        i.src = src;
        await i.decode();
        const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }),
          g = c.getContext('2d');
        g.drawImage(i, 0, 0);
        const r = measure({ w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data });
        return [r.board, r.coins.length, r.err];
      },
      'data:image/png;base64,' + (await p.screenshot()).toString('base64'),
    );
    is('빈 측정판', seen, [true, 4, 'few']);
    await p.touchscreen.tap(600, 360);
    is('눌러도 그대로', await p.locator('.board').count(), 1);
    await shut(p);
    await show(p, 'grind');
    // 클립보드에서
    const um = await give(p, 'clip', { um: 700, seed: 21, w: 1600, h: 1200, scale: 15 });
    await p.tap('[data-act=grind-paste]');
    const v = await near(p, '붙여넣기 단추', um);
    is('찾은 동전', (await text(p, '.left>.mute')).includes('2개'), true);
    // 저장하기 전에 떠났다 와도 그대로
    await p.tap('#nav-gear');
    await show(p, 'gear');
    await p.tap('#nav-grind');
    await p.waitForSelector('#view-grind canvas');
    is('떠났다 와도', parseInt(await text(p, '.size>b')), v);
    await p.tap('[data-act=grind-by][data-id=domus]');
    is('그라인더', await p.getAttribute('[data-act=grind-by][data-id=domus]', 'aria-pressed'), 'true');
    await p.fill('#g-dial', '21');
    await p.press('#g-dial', 'Enter');
    await p.tap('[data-act=grind-dial][data-d="1"]');
    is('눈금', await p.inputValue('#g-dial'), '21.2');
    is('저장 전', await db(p, 'd.grinds.filter(x=>!x.example).length'), 0);
    await p.tap('[data-act=grind-keep]');
    await p.waitForSelector('[data-act=grind-del]');
    is('저장', await db(p, 'd.grinds.filter(x=>!x.example).map(x=>[x.grinderId,x.grind,x.um])'), [['domus', 21.2, v]]);
    is('사진은 저장하지 않는다', (await db(p, 'JSON.stringify(d.grinds).length')) < 1200, true);
    await p.reload();
    await p.waitForSelector('.kinds');
    is(
      '다시 열면 그라인더마다 모아서',
      [
        await p.getAttribute('[data-act=grind-of][data-id=domus]', 'aria-pressed'),
        parseInt(await text(p, '.kinds dd b')),
        await text(p, '[data-act=grind-list]'),
        await p.locator('#view-grind .photo circle').count(),
      ],
      ['true', v, '잰 기록 1장', 1],
    );
    await p.tap('[data-act=grind-of][data-id=c40]');
    is('재지 않은 그라인더', await text(p, '.oops h3'), '아직 잰 기록이 없어요');
    await p.tap('[data-act=grind-of][data-id=domus]');
    await p.tap('[data-act=grind-list]');
    await p.tap('[data-act=grind-see]');
    await closed(p);
    await p.tap('[data-act=grind-del]');
    is('지우면 다시 예시', await db(p, 'd.grinds.map(x=>x.id)'), ['ex-grind']);
    await p.tap('#toast button');
    await p.tap('[data-act=grind-all]');
    is('되돌리기', await text(p, '[data-act=grind-list]'), '잰 기록 1장');
    // 재는 단추들은 창 하나에 모여 있다
    await p.tap('[data-act=grind-how]');
    await p.tap('#dlg [data-act=grind-board]');
    await p.waitForSelector('.board svg');
    await shut(p);
    await show(p, 'grind');
    await p.close();
  };
  // 주소로 받은 기록: 원두를 찾아 놓고, 한 번만 들어가고, 되돌릴 수 있다
  const sent = async () => {
    const p = await open('#grind', true),
      { packGrinds } = await import('../../js/grind.js'),
      { average } = await import('../../js/speck.js'),
      a = average(Array.from({ length: 300 }, (_, i) => 700 + 4 * i)),
      [id, name] = await db(p, 'd.beans.filter(b=>!b.done).map(b=>[b.id,b.name])[1]'),
      link = packGrinds({ grinderId: 'c40', bean: name, at: Date.now(), list: [24, 24, 27].map(grind => ({ ...a, grind })) }),
      go = async () => {
        await p.evaluate(h => (location.hash = h), link);
        await p.waitForSelector('#g-come');
      },
      count = () => db(p, 'd.grinds.filter(x=>!x.example).length');
    await go();
    is('넣을 것', [await p.locator('#dlg .grains div').count(), await p.inputValue('#g-come')], [2, id]);
    await shut(p);
    is('닫으면 넣지 않는다', await count(), 0);
    await go();
    await p.tap('[data-act=grind-come]');
    await closed(p);
    is('넣은 뒤', await db(p, 'd.grinds.filter(x=>!x.example).map(x=>[x.grind,x.beanId]).sort()'), [[24, id], [24, id], [27, id]]); // prettier-ignore
    is('눈금마다', await p.locator('[data-act=grind-open]').count(), 2);
    await go();
    await p.tap('[data-act=grind-come]');
    await closed(p);
    is('두 번 열어도 한 번만', await count(), 3);
    await p.reload();
    is('다시 열어도', await count(), 3);
    await p.close();
  };
  const linked = async () => {
    const p = await open('#grind', true);
    await p.evaluate(async () => {
      const { db, save } = await import('./js/store.js'),
        { setupOf } = await import('./js/drip.js');
      db.drips = [{ id: 'd1', at: Date.now() - 6e5, setup: { ...setupOf(db), grinderId: 'c40', grind: 25 }, data: { t: [0, 100], w: [0, 300] }, starts: [0], endT: 150, w: 300 }]; // prettier-ignore
      save();
    });
    await p.goto(url + '#dripshot/d1');
    await p.reload();
    await p.tap('[data-act=drip-um]');
    await p.tap('[data-act=drip-photo]');
    await show(p, 'grind');
    const um = await give(p, 'paste', { um: 860, seed: 4, w: 1200, h: 1600, scale: 15 }),
      v = await near(p, '붙여넣기 글쇠', um);
    const box = await p.locator('#view-grind canvas').boundingBox();
    is('세로로 긴 사진도 화면 안에', [box.y + box.height < 745, Math.abs(box.height / box.width - 4 / 3) < 0.02], [true, true]);
    is('그 잔의 눈금', await p.inputValue('#g-dial'), '25');
    // 동전을 눌러 빼고 넣기
    const spot = async (u, w) => {
      const r = await p.locator('#view-grind canvas').boundingBox();
      await p.touchscreen.tap(r.x + r.width * u, r.y + r.height * w);
    };
    await spot(0.15, 0.22);
    await p.waitForFunction(() => /1개/.test((document.querySelector('#view-grind .left>.mute') || {}).textContent));
    await spot(0.15, 0.22);
    await p.waitForFunction(() => /2개/.test((document.querySelector('#view-grind .left>.mute') || {}).textContent));
    is('도로 넣으면 같은 값', parseInt(await text(p, '.size>b')), v);
    await p.tap('[data-act=grind-keep]');
    await p.tap('#toast button');
    await show(p, 'dripshot');
    is('원두와 배전도도 함께', await db(p, '[d.grinds[0].beanId === d.drips[0].setup.beanId, d.grinds[0].level]'), [
      true,
      await db(p, 'd.beans.find(b=>b.id===d.drips[0].setup.beanId).level'),
    ]);
    is('핸드드립 기록에도', [await db(p, 'd.drips[0].um'), parseInt(await p.textContent('.um b'))], [v, v]);
    await p.tap('[data-act=drip-um]');
    is('모인 크기는 한 번만', await p.locator('.grains div').count(), 1);
    await p.tap('[data-act=drip-photo]');
    await show(p, 'grind');
    await p.goBack();
    await show(p, 'dripshot');
    await p.close();
  };
  const wrong = async () => {
    const p = await open('#grind', true);
    await p.waitForSelector('#view-grind canvas');
    await give(p, 'file', { coins: [] });
    await p.waitForSelector('.oops');
    is('동전이 없으면', await text(p, '.oops h3'), '동그라미를 찾지 못했어요');
    const dim = await p.evaluate(faint);
    if (dim.length) errs.push('안 보이는 글자: ' + JSON.stringify(dim));
    // 잘못된 것 위에 새 사진을 바로 넣는다
    const um = await give(p, 'file', { um: 800, w: 1600, h: 1200, scale: 15 });
    await near(p, '고르기', um);
    await p.tap('[data-act=grind-drop]');
    await p.waitForSelector('#view-grind .size .tag');
    is('취소하면 남지 않는다', await db(p, 'd.grinds.length'), 1);
    await p.evaluate(() => navigator.clipboard.writeText('글자'));
    await p.tap('[data-act=grind-paste]');
    await p.waitForSelector('#g-box');
    await shut(p);
    await p.close();
  };
  // 아이패드의 사파리처럼: 단추를 누르면 빈 칸이 열리고, 거기에 붙여넣는다
  const boxed = async () => {
    const p = await open(
      '#grind',
      true,
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    );
    await p.waitForSelector('#view-grind canvas');
    await p.tap('[data-act=grind-paste]');
    await p.waitForSelector('#g-box:focus');
    await p.keyboard.type('가a');
    is('글자는 적히지 않는다', await p.textContent('#g-box'), '');
    // 사진이 아닌 것
    await p.evaluate(() => {
      const t = new DataTransfer();
      t.setData('text/plain', '글자');
      document.getElementById('g-box').dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true, cancelable: true }));
    });
    await p.waitForFunction(() => /들어오지 않았어요 \(text\/plain\)/.test(document.getElementById('g-none').textContent));
    is('창은 그대로', await p.evaluate(() => document.getElementById('dlg').open), true);
    // 파일로 오는 경우
    let um = await give(p, 'paste', { um: 720, seed: 12, w: 1600, h: 1200, scale: 15 });
    await near(p, '칸에 파일로', um);
    await closed(p);
    // 칸 안에 그림으로 들어오는 경우
    await p.tap('[data-act=grind-paste]');
    await p.waitForSelector('#g-box');
    um = await give(p, 'inside', { um: 900, seed: 13, w: 1600, h: 1200, scale: 15 });
    await closed(p);
    await p.waitForFunction(v => Math.abs(parseInt((document.querySelector('#view-grind .size>b') || {}).textContent) / v - 1) < 0.07, um);
    // 열 수 없는 사진
    await p.evaluate(() => {
      const t = new DataTransfer();
      t.items.add(new File(['x'], 'a.heic', { type: 'image/heic' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: t, bubbles: true }));
    });
    await p.waitForFunction(() => /열지 못했어요 \(heic\)/.test(document.getElementById('toast').textContent));
    is('앞의 결과는 남는다', await p.locator('[data-act=grind-keep]').count(), 1);
    // 바깥을 눌러 닫기
    await p.tap('[data-act=grind-paste]');
    await p
      .waitForSelector('#dlg[open] #g-box')
      .catch(async () =>
        errs.push(
          '다시 열리지 않음: ' +
            (await p.evaluate(() =>
              JSON.stringify([
                document.querySelector('[data-act=grind-paste]').disabled,
                history.state,
                location.hash,
                document.getElementById('toast').textContent,
              ]),
            )),
        ),
      );
    await p.touchscreen.tap(20, 300);
    await closed(p);
    await show(p, 'grind');
    await p.close();
  };
  // 여러 장을 한꺼번에: 한 장마다 따로 저장된다
  const several = async () => {
    const p = await open('#grind', true);
    await p.waitForSelector('#view-grind canvas');
    const pick = l =>
        p.evaluate(async l => {
          const { sample } = await import('./js/sample.js'),
            t = new DataTransfer(),
            ums = [];
          for (const o of l) {
            if (o === 'bad') {
              t.items.add(new File(['x'], 'a.heic', { type: 'image/heic' }));
              continue;
            }
            const s = sample({ w: 1600, h: 1200, scale: 15, ...o }),
              c = Object.assign(document.createElement('canvas'), { width: s.w, height: s.h });
            c.getContext('2d').putImageData(new ImageData(s.data, s.w, s.h), 0, 0);
            t.items.add(new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'a.png', { type: 'image/png' }));
            if (s.coins.length) ums.push(s.um);
          }
          const i = document.getElementById('g-file');
          i.files = t.files;
          i.dispatchEvent(new Event('change', { bubbles: true }));
          return ums;
        }, l),
      rows = () => p.$$eval('#view-grind .sizes li', l => l.map(x => x.innerText.replace(/\s+/g, ' ')));
    const ums = await pick([{ um: 1200, seed: 31 }, { coins: [] }, 'bad', { um: 1200, seed: 32 }, { um: 1600, seed: 33 }]);
    await p.waitForFunction(() => /재고 있어요 \d \/ 5/.test(document.querySelector('#view-grind h3').textContent));
    await p.waitForSelector('[data-act=grind-item]');
    is('다섯 장', await p.locator('[data-act=grind-item]').count(), 5);
    is('못 잰 것은 까닭을', (await rows()).slice(1, 3), ['사진 2 동그라미 없음', '사진 3 열 수 없음']);
    is('저장할 것만 센다', await text(p, '[data-act=grind-keep]'), '3장 저장');
    // 눈금은 뒤의 사진에도 같이, 따로 정하면 그것만
    await p.fill('#g-dial', '24');
    await p.press('#g-dial', 'Enter');
    await p.tap('[data-act=grind-item][data-i="4"]');
    await p.waitForSelector('[data-i="4"][aria-pressed=true]');
    is('뒤에도 같이', await p.inputValue('#g-dial'), '24');
    await p.fill('#g-dial', '28');
    await p.press('#g-dial', 'Enter');
    await p.tap('[data-act=grind-item][data-i="0"]');
    await p.waitForSelector('[data-i="0"][aria-pressed=true]');
    await p.tap('[data-act=grind-dial][data-d="-1"]');
    is(
      '따로 정한 것은 그대로',
      (await rows()).filter(t => /코만|도무스/.test(t)).map(t => /(\d+(\.\d+)?)(?:클릭)?( ·.*)? \d+ ?μm/.exec(t)[1])[2],
      '28',
    );
    is('평균', await p.locator('#view-grind .mean').count(), 1);
    // 떠났다 와도 그대로, 못 잰 사진과 열 수 없는 사진도 눌러 볼 수 있다
    await p.tap('#nav-gear');
    await show(p, 'gear');
    await p.tap('#nav-grind');
    is('떠났다 와도 다섯 장', await p.locator('[data-act=grind-item]').count(), 5);
    await p.tap('[data-act=grind-item][data-i="1"]');
    await p.waitForSelector('.oops');
    await p.tap('[data-act=grind-item][data-i="2"]');
    await p.waitForFunction(() => /열지 못했어요/.test(document.querySelector('.oops h3').textContent));
    const dim = await p.evaluate(faint);
    if (dim.length) errs.push('여러 장, 안 보이는 글자: ' + JSON.stringify(dim));
    await p.tap('[data-act=grind-out]');
    await p.waitForFunction(() => document.querySelectorAll('[data-act=grind-item]').length === 4);
    await p.tap('[data-act=grind-keep]');
    await p.waitForFunction(() => /3장을 저장/.test(document.getElementById('toast').textContent));
    const got = await db(p, 'd.grinds.filter(x=>!x.example).sort((a,b)=>b.at-a.at).map(x=>x.um)');
    is('한 장마다 하나씩', [got.length, got.every((v, i) => Math.abs(v / ums[i] - 1) < 0.07)], [3, true]);
    await p.waitForSelector('[data-act=grind-open]');
    is('눈금마다 하나씩', await p.locator('[data-act=grind-open]').count(), 2);
    await p.tap('[data-act=grind-open][data-g="28"]');
    is('고른 눈금', Math.abs(parseInt(await text(p, '.kinds dd b')) / ums[2] - 1) < 0.07, true);
    is('코만단테는 클릭', await text(p, '[data-act=grind-open][data-g="28"] b'), '28클릭');
    await p.tap('#nav-gear');
    await show(p, 'gear');
    await p.tap('#nav-grind');
    is('떠났다 와도 고른 눈금', await p.getAttribute('[data-act=grind-open][data-g="28"]', 'aria-pressed'), 'true');
    // 잰 뒤에 원두를 정한다
    const beanOf = () => db(p, '(d.grinds.find(x=>x.grind===28&&!x.example)||{}).beanId'),
      was = await beanOf(),
      to = await db(p, `d.beans.find(b=>b.id!=='${was}').id`);
    await p.tap('[data-act=grind-list]');
    await p.selectOption('#g-owner', to);
    is('원두를 바꾼다', await beanOf(), to);
    is('창은 그대로', [await p.inputValue('#g-owner'), await p.locator('#dlg [data-act=grind-see]').count()], [to, 1]);
    await p.tap('#toast button');
    is('원두 되돌리기', [await beanOf(), await p.inputValue('#g-owner')], [was, was]);
    await shut(p);
    // 잰 크기가 내리는 법에 보인다
    await p.goto(url + '#dripplan');
    await p.waitForFunction(() => /^약 \d+0μm$/.test(document.getElementById('d-um').textContent));
    await p.goto(url + '#grind');
    // 재는 중에 그만두기
    await pick([{ seed: 1 }, { seed: 2 }, { seed: 3 }]);
    await p.waitForFunction(() => /재고 있어요 \d/.test((document.querySelector('#view-grind h3') || {}).textContent));
    await p.tap('[data-act=grind-drop]');
    await p.waitForSelector('[data-act=grind-open]');
    await p.waitForTimeout(400);
    is('그만두면 그대로', [await p.locator('[data-act=grind-open]').count(), await p.locator('[data-act=grind-item]').count()], [2, 0]);
    await p.close();
  };
  // 클립보드는 모든 화면이 함께 쓰므로 그것을 쓰는 둘은 차례로
  await Promise.all([first().then(wrong), linked(), sent(), boxed(), several()].map(x => x.catch(e => errs.push(e.stack))));
  await b.close();
  srv.close();
  done(errs);
};
