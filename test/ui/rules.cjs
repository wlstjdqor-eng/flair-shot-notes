// 어느 화면에서나 똑같이 지키는 것: 창은 다섯 가지로 닫힌다, 적던 것은 다시 연다, 탭마다 보던 자리, 숫자 칸, 알림의 자리, 단추 크기, 옆으로 넘겨 보는 샷
const { boot, fill, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(),
    is = (n, a, w) => {
      if (JSON.stringify(a) !== JSON.stringify(w)) errs.push(`${n}: ${JSON.stringify(a)} ≠ ${JSON.stringify(w)}`);
    };
  const start = async (hash, size = { width: 1194, height: 745 }) => {
    const ctx = await b.newContext({ viewport: size, hasTouch: true }),
      p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror', e => errs.push(e.stack));
    await ctx.route('https://claude.ai/**', r => r.fulfill({ status: 200, body: 'ok' }));
    await p.goto(url);
    await fill(p);
    await p.evaluate(async () => {
      const st = await import('./js/store.js'),
        d = st.db,
        day = 864e5;
      Object.assign(d.beans[0], { size: 200, price: 23000, url: 'https://example.com/a' });
      d.beans[3].done = true;
      d.advice = [1, 2, 3].map(i => ({
        id: 'a' + i,
        at: Date.now() - i * day,
        title: '분쇄도 한 단계 곱게',
        detail: '4.8 → 4.6',
        text: '조금 더 곱게 갈아 보세요. '.repeat(12),
        apply: { setup: { grind: 4.6 }, recipe: {} },
        base: { setup: { ...d.setup, recipe: undefined }, recipe: { ...d.recipes[0] } },
      }));
      st.save();
    });
    await p.goto(url + hash);
    await p.reload();
    await p.waitForSelector('.view:not([hidden]) .top,.view:not([hidden]) header');
    await p.waitForTimeout(150);
    return p;
  };
  const drag = (p, q, dx, dy) =>
    p.evaluate(
      async ([q, dx, dy]) => {
        const el = document.querySelector(q),
          r = el.getBoundingClientRect(),
          x = r.left + r.width / 2,
          y = r.top + Math.min(24, r.height / 2),
          fire = (n, x, y) => {
            const t = [new Touch({ identifier: 1, target: el, clientX: x, clientY: y })];
            el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : t, changedTouches: t }));
          };
        fire('touchstart', x, y);
        for (let i = 1; i <= 6; i++) {
          await new Promise(r => setTimeout(r, 16));
          fire('touchmove', x + (dx * i) / 6, y + (dy * i) / 6);
        }
        fire('touchend', x + dx, y + dy);
      },
      [q, dx, dy],
    );
  const open = p => p.evaluate(() => document.getElementById('dlg').open && document.getElementById('dlg-form').dataset.kind),
    hash = p => p.evaluate(() => location.hash),
    top = (p, v) => p.evaluate(v => Math.round(document.getElementById('view-' + v).scrollTop), v),
    show = (p, v) => p.waitForSelector(`#view-${v}:not([hidden])`),
    shut = p => p.waitForFunction(() => !document.getElementById('dlg').open, null, { timeout: 2500 });
  // 창마다: ✕가 손가락에 맞고, 옆으로 넘치지 않고, 큰 단추가 보이고, 어떻게 닫아도 뒤의 화면은 그대로다
  const WAYS = {
    '닫기 단추': p => p.tap('#dlg .shut'),
    '바깥 누르기': p => p.touchscreen.tap(6, 370),
    Esc: p => p.keyboard.press('Escape'),
    '뒤로 밀기': p => p.evaluate(() => history.back()),
    '아래로 밀기': p => drag(p, '#dlg h3', 0, 220),
  };
  const menu = act => async p => {
      await p.tap('#view-plan [data-act=bean-menu]:last-child');
      if (act) await p.tap(`#dlg .menu [data-act=${act}]`);
    },
    tap =
      (...q) =>
      async p => {
        for (const x of q) await p.tap(x);
      };
  const WINDOWS = [
    ['원두 메뉴', '#plan', menu()],
    ['원두 수정', '#plan', menu('edit-bean')],
    ['새 봉투', '#plan', menu('new-bag')],
    ['코치 내역', '#plan', tap('[data-act=advice]')],
    ['조언 읽기', '#plan', tap('[data-act=advice]', '[data-act=read-advice] >> nth=0')],
    ['기준값', '#plan', tap('#more>summary', '[data-act=why]')],
    ['레시피 저장', '#plan', tap('#more>summary', '[data-act=save-recipe]')],
    ['원두 추가', '#brew', tap('[data-act=add-bean]')],
    ['다 마신 원두 메뉴', '#brew', tap('.past .back')],
    ['기록 고치기', '#shot/s2', tap('[data-act=fix-shot]')],
    ['향 고르기', '#shot/s2', tap('[data-act=edit-taste]', '[data-act=scents]')],
  ];
  const names = Object.keys(WAYS),
    group = h => WINDOWS.map((w, i) => [...w, i]).filter(w => w[1] === h);
  const walk = async (h, size) => {
    const p = await start(h, size);
    for (const [name, , act, i] of group(h))
      for (const way of name === '원두 메뉴' ? names : [names[i % 5], names[(i + 2) % 5]]) {
        const at = `${name} ${size.width}`;
        if (await p.locator('#more[open]').count()) await p.tap('#more>summary');
        await act(p);
        await p.waitForTimeout(60);
        const m = await p.evaluate(() => {
          const d = document.getElementById('dlg'),
            r = d.getBoundingClientRect(),
            x = document.querySelector('#dlg .shut').getBoundingClientRect(),
            b = [...document.querySelectorAll('#dlg .btn.main')].pop(),
            y = b && b.getBoundingClientRect(),
            wide = [d, ...d.querySelectorAll('*')].filter(
              e => e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX),
            ).length;
          return {
            shut: x.width >= 44 && x.height >= 44 && x.right <= innerWidth && x.top >= 0,
            in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1,
            main: !b || (y.bottom <= innerHeight && y.height >= 44),
            wide,
          };
        });
        is('창의 모양 ' + at, m, { shut: true, in: true, main: true, wide: 0 });
        await WAYS[way](p);
        await shut(p).catch(() => errs.push(`${at}: ${way}로 닫히지 않음`));
        await p.waitForTimeout(40);
        is(`${at} ${way} 뒤`, [await open(p), await hash(p)], [false, h]);
        if (await p.locator('[data-act=drop-taste]').count()) await p.tap('[data-act=drop-taste]');
      }
    await p.context().close();
  };
  const jobs = [
    ...['#plan', '#brew', '#shot/s2'].map(h => () => walk(h, { width: 1194, height: 745 })),
    ...['#plan', '#brew', '#shot/s2'].map(h => () => walk(h, { width: 390, height: 780 })),
    // 닫자마자 다른 창을 열어도 그 창은 남고, 뒤로 밀면 그 창만 닫힌다. 다 닫은 뒤의 뒤로 밀기는 앞 화면으로
    async () => {
      const p = await start('#brew');
      await p.tap('.hero');
      await show(p, 'plan');
      await menu()(p);
      await p.evaluate(() => {
        document.querySelector('#dlg .shut').click();
      });
      await p.evaluate(() => document.querySelector('[data-act=advice]').click());
      await p.waitForTimeout(300);
      is('닫자마자 연 창', await open(p), 'advice');
      await p.goBack();
      await shut(p);
      is('그 창만 닫힌다', await hash(p), '#plan');
      await p.goBack();
      await show(p, 'brew');
      await p.context().close();
    },
    // 적던 것은 어떻게 닫아도 다시 열린다. 알림은 한 번 누르면 사라진다
    async () => {
      const p = await start('#brew');
      for (const way of names) {
        await p.tap('[data-act=add-bean]');
        await p.fill('#b-name', '새로 산 원두 ' + way);
        await WAYS[way](p);
        await shut(p);
        await p.tap('#toast button');
        is('적던 창 ' + way, [await open(p), await p.inputValue('#b-name')], ['bean', '새로 산 원두 ' + way]);
        await p.fill('#b-name', '');
        await p.keyboard.press('Escape');
        await shut(p);
        await p.evaluate(() => {
          document.getElementById('toast').hidden = true;
        });
      }
      await p.tap('[data-act=add-bean]');
      await p.fill('#b-name', '가');
      await p.tap('#dlg .shut');
      await shut(p);
      await p.locator('#toast').tap({ position: { x: 12, y: 12 } });
      is('알림을 누르면 사라진다', await p.isVisible('#toast'), false);
      await p.context().close();
    },
    // 탭마다 보던 자리, 온 곳으로 돌아가는 화살표, 오래 쉰 뒤의 첫 화면
    async () => {
      const p = await start('#log'),
        set = (v, y) =>
          p.evaluate(
            ([v, y]) => {
              document.getElementById('view-' + v).scrollTop = y;
            },
            [v, y],
          );
      await set('log', 900);
      await p.tap('#nav-coach');
      await show(p, 'coach');
      await p.tap('#nav-log');
      await show(p, 'log');
      is('기록에서 보던 자리', await top(p, 'log'), 900);
      await p.tap('#nav-gear');
      await show(p, 'gear');
      await set('gear', 200);
      await p.tap('#nav-log');
      await p.tap('#nav-gear');
      await show(p, 'gear');
      is('설정에서 보던 자리', await top(p, 'gear'), 200);
      await p.tap('#nav-brew');
      await show(p, 'brew');
      await p.tap('.hero');
      await show(p, 'plan');
      await set('plan', 400);
      await p.tap('#nav-log');
      await show(p, 'log');
      await p.tap('#nav-brew');
      await show(p, 'plan');
      is('추출 탭은 보던 내리는 법으로', await top(p, 'plan'), 400);
      await p.tap('#nav-brew');
      await show(p, 'brew');
      await p.tap('.hero');
      await show(p, 'plan');
      is('새로 고르면 맨 위에서', await top(p, 'plan'), 0);
      await p.evaluate(() => {
        location.hash = '#shot/s4';
      });
      await show(p, 'shot');
      is('온 곳으로 돌아가는 화살표', await p.getAttribute('#view-shot .back', 'href'), '#plan');
      await p.tap('#view-shot .back');
      await show(p, 'plan');
      await p.tap('#nav-log');
      await show(p, 'shot');
      is('기록 탭으로 온 샷은 목록으로', await p.getAttribute('#view-shot .back', 'href'), '#log');
      await p.tap('#view-shot .back');
      await show(p, 'log');
      for (const [h, want] of [
        [1, '#log'],
        [4, '#brew'],
      ]) {
        await p.addInitScript(h => sessionStorage.setItem('flair-left', Date.now() - h * 36e5), h);
        await p.reload();
        await p.waitForSelector('.view:not([hidden]) header,.view:not([hidden]) .top');
        is(h + '시간 뒤에 다시 열면', await hash(p), want);
      }
      await p.context().close();
    },
    // 숫자 칸: 누르고 바로 적으면 앞의 숫자를 지우지 않아도 된다. 완료를 누르면 자판이 내려간다. 창에 칸이 하나면 완료가 곧 저장
    async () => {
      const p = await start('#plan');
      await p.tap('#s-grind');
      await p.waitForTimeout(50);
      await p.keyboard.type('5.1');
      await p.keyboard.press('Enter');
      is('숫자 칸', [await p.inputValue('#s-grind'), await p.evaluate(() => document.activeElement === document.body)], ['5.1', true]);
      await menu('edit-bean')(p);
      await p.tap('#b-name');
      await p.keyboard.press('Enter');
      is('칸이 여럿이면 완료로 저장하지 않는다', await open(p), 'bean');
      await p.keyboard.press('Escape');
      await shut(p);
      await p.tap('#more>summary');
      await p.tap('[data-act=save-recipe]');
      await p.keyboard.type('내 레시피');
      await p.keyboard.press('Enter');
      await shut(p);
      is('칸이 하나면 완료로 저장', await p.evaluate(async () => (await import('./js/store.js')).db.setup.recipe.name), '내 레시피');
      await p.context().close();
    },
    // 옆으로 넘기면 앞뒤 샷. 그래프 위에서는 넘어가지 않는다
    async () => {
      const p = await start('#shot/s4'),
        go = async (q, dx, dy) => {
          await drag(p, q, dx, dy);
          await p.waitForTimeout(120);
          return hash(p);
        };
      is(
        '옆으로 넘기기',
        [
          await go('#view-shot h2', 160, 10),
          await go('#view-shot h2', -160, 10),
          await go('#view-shot h2', -40, 0),
          await go('#view-shot h2', 120, 110),
          await go('#view-shot .plots', 200, 0),
        ],
        ['#shot/s5', '#shot/s4', '#shot/s4', '#shot/s4', '#shot/s4'],
      );
      await p.context().close();
    },
    // 맛 평가는 향이 많아도, 화면이 조금 낮아도 한 화면에 들어온다. 메모는 단추를 누르면 바로 적는다. 좁은 화면에서 점수를 눌러도 페이지가 밀리지 않는다
    ...[
      [1194, 745],
      [1194, 700],
      [390, 780],
    ].map(([width, height]) => async () => {
      const p = await start('#shot/s2', { width, height }),
        over = () =>
          p.evaluate(() => {
            const e = document.querySelector('.right');
            return [e.scrollHeight - e.clientHeight, document.documentElement.scrollHeight - innerHeight].map(x => Math.max(0, x));
          });
      await p.evaluate(() => {
        document.querySelector('[data-act=edit-taste]')?.click();
      });
      await p.waitForSelector('#t-map');
      for (const n of [4, 2]) {
        await p.tap(`[data-taste=overall][data-v="${n}"]`);
        await p.waitForTimeout(60);
        is(`평가가 한 화면에 ${width}x${height} ${n}점`, await over(), [0, 0]);
      }
      const had = await p.locator('[data-act=memo]').count();
      if (had) await p.tap('[data-act=memo]');
      else await p.tap('#memo');
      await p.keyboard.type('뒷맛 짧음');
      is(
        '메모 칸이 저장 단추에 가리지 않는다 ' + width,
        await p.evaluate(
          () => document.getElementById('memo').getBoundingClientRect().bottom <= document.getElementById('t-bar').getBoundingClientRect().top + 1,
        ),
        true,
      );
      await p.tap('[data-act=keep-taste]');
      await p.waitForTimeout(150);
      is('메모 ' + width, (await p.textContent('.mine .memo')).endsWith('뒷맛 짧음'), true);
      await p.context().close();
    }),
    // 어느 화면에서나 알림이 단추를 가리지 않고, 단추는 손가락에 맞는 크기다. 페이지 자체는 움직이지 않는다
    ...[
      { width: 1194, height: 745 },
      { width: 834, height: 1120 },
      { width: 390, height: 780 },
    ].map(size => async () => {
      const p = await start('#log', size);
      for (const h of ['#brew', '#plan', '#log', '#shot/s1', '#coach', '#gear', '#go', '#drip', '#dripplan', '#dripgo', '#driplog', '#dripcoach']) {
        await p.evaluate(h => {
          location.hash = h;
        }, h);
        await p.waitForTimeout(320);
        const small = await p.evaluate(() => {
          const l = [...document.querySelectorAll('.view:not([hidden]) :is(a,button,input:not([type=file]),select,summary,textarea),nav a')].filter(
              e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) && !e.disabled && !e.closest('.hide'),
            ),
            bad = [];
          for (const e of l) {
            const r = (e.closest('label.tog,label.cap,label.row') || e).getBoundingClientRect(),
              a = getComputedStyle(e, '::after'),
              x = [r.width, r.height].map((n, i) =>
                a.position === 'absolute' && a.content !== 'none' ? Math.max(n, parseFloat(i ? a.height : a.width) || 0) : n,
              );
            if (x[0] < 43.5 || x[1] < 43.5) bad.push(`${e.id || e.dataset.act || e.className || e.tagName} ${Math.round(x[0])}×${Math.round(x[1])}`);
          }
          return [...new Set(bad)].slice(0, 6);
        });
        is(`작은 단추 ${h} ${size.width}`, small, []);
        is(
          `페이지가 밀리지 않는다 ${h} ${size.width}`,
          await p.evaluate(() =>
            [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth].some(x => x > 0),
          ),
          false,
        );
      }
      await p.evaluate(() => {
        location.hash = '#gear';
      });
      await show(p, 'gear');
      await p.context().close();
    }),
    async () => {
      const p = await start('#coach');
      await p.tap('[data-quick=시었어요]').catch(() => 0);
      for (const q of p.context().pages()) if (q !== p) await q.close();
      await p.waitForSelector('[data-act=drop-ask]');
      await p.tap('[data-act=drop-ask]');
      await p.waitForSelector('#toast:not([hidden])');
      for (const h of ['#coach', '#gear', '#log', '#plan', '#brew']) {
        await p.evaluate(h => {
          location.hash = h;
        }, h);
        await p.waitForTimeout(300);
        is(
          '알림이 가린 것 ' + h,
          await p.evaluate(() => {
            const t = document.getElementById('toast').getBoundingClientRect();
            return [...document.querySelectorAll('.view:not([hidden]) :is(a,button,input,select,summary,textarea),nav a')]
              .filter(e => {
                const r = e.checkVisibility() ? e.getBoundingClientRect() : {},
                  w = Math.min(r.right, t.right) - Math.max(r.left, t.left),
                  k = Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top);
                return r.width && w > 0 && k > 0 && w * k > r.width * r.height * 0.11;
              })
              .map(e => e.id || e.dataset.act || e.className);
          }),
          [],
        );
      }
      await p.context().close();
    },
  ];
  const left = [...jobs];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let j; (j = left.shift());)
        await j().catch(e => errs.push(e.message.split('\n').slice(0, 3).join(' ') + (e.stack.match(/ui\.cjs:\d+:\d+/) || [''])[0]));
    }),
  );
  await b.close();
  srv.close();
  done(errs);
};
