// 화면 시험이 함께 쓰는 것: 브라우저 켜기, 흉내 낸 저울과 압력계, 연습용 기록
const { chromium } = require('playwright');
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url');
const root = path.join(__dirname, '..', '..'),
  out = process.argv[2],
  // 앱의 js를 시험에서 불러온다. 윈도우에서는 주소 모양이어야 열린다
  load = f => import(pathToFileURL(path.join(root, f)).href);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
// 추출을 실제 시간으로 흉내 내는 시험은 페이지의 시계를 fast배로 돌리고, 시험이 기다리는 시간도 그만큼 줄인다
const began = Date.now();
const hurry = async (p, fast) => {
  const wait = p.waitForTimeout.bind(p);
  p.waitForTimeout = ms => wait(ms / fast);
  await p.addInitScript(
    ([k, t0]) => {
      const now = Date.now,
        perf = performance.now.bind(performance),
        p0 = perf(),
        later = setTimeout,
        every = setInterval,
        frame = requestAnimationFrame,
        D = Date;
      window.Date = class extends D {
        constructor(...a) {
          super(...(a.length ? a : [Date.now()]));
        }
        static now = () => Math.round(t0 + (now() - t0) * k); // 새로 열어도 이어지게 시험이 시작한 때부터 센다
      };
      performance.now = () => p0 + (perf() - p0) * k;
      window.setTimeout = (f, ms = 0, ...a) => later(f, ms / k, ...a);
      window.setInterval = (f, ms = 0, ...a) => every(f, ms / k, ...a);
      window.requestAnimationFrame = f => frame(t => f(p0 + (t - p0) * k));
    },
    [fast, began],
  );
};
// 글꼴 주소가 막힌 곳에서도 실제 글꼴로 보도록 FONT 폴더(tools/font.mjs)의 파일을 대신 준다. 없으면 바로 기본 글꼴로 넘어간다
const typeset = to =>
  to.route('https://cdn.jsdelivr.net/**', r => {
    const f = process.env.FONT && path.join(process.env.FONT, new URL(r.request().url()).pathname.split('pretendard@1.3.9/')[1] || '-');
    return f && fs.existsSync(f) ? r.fulfill({ path: f, headers: { 'access-control-allow-origin': '*' } }) : r.abort();
  });
const font = async (b, fast = 1) => {
  const page = b.newPage.bind(b),
    context = b.newContext.bind(b);
  b.newPage = async o => {
    const p = await page(o);
    p.setDefaultTimeout(8000);
    if (fast > 1) await hurry(p, fast);
    await typeset(p);
    return p;
  };
  b.newContext = async o => {
    const c = await context(o);
    await typeset(c);
    return c;
  };
  return b;
};
const boot = async fast => {
  const srv = http
    .createServer((q, r) => {
      const f = path.join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]);
      fs.readFile(f, (e, b) => {
        if (e) {
          r.writeHead(404);
          return r.end();
        }
        r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' });
        r.end(b);
      });
    })
    .listen(0);
  return { srv, url: `http://localhost:${srv.address().port}/`, b: await font(await chromium.launch(), fast), errs: [] };
};
// 창을 닫으면 앱이 뒤로 한 칸 간다. 그 일이 끝나기를 기다린다. 닫자마자 주소를 바꾸면 서로 꼬인다
const closed = p => p.waitForFunction(() => !document.getElementById('dlg').open && !(history.state || {}).win);
// 지금 화면에서 바탕과 구별되지 않는 글자와 아이콘을 찾는다. 앱의 페이지 안에서 돈다. [명암비, 글자, 자리]
// 창이 열려 있으면 창 안만 본다. 사진이나 번지는 색 위의 글자는 잴 수 없어 넘긴다
const faint = (least = 3) => {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true }),
    known = new Map();
  const rgba = c => {
    if (!known.has(c)) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = c;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      known.set(c, [r, g, b, a / 255]);
    }
    return known.get(c);
  };
  const over = (t, u, a = t[3]) => [0, 1, 2].map(i => t[i] * a + u[i] * (1 - a));
  const light = c => [0.2126, 0.7152, 0.0722].reduce((s, k, i) => s + k * ((c[i] / 255 + 0.055) / 1.055) ** 2.4, 0);
  const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  // 손가락이 통과하는 글자도 자리를 물을 수 있게 잠깐 바꾼다
  const all = document.createElement('style');
  all.textContent = '*{pointer-events:auto!important}';
  document.head.append(all);
  // 색이나 진하기가 지금 바뀌고 있는 것만 넘긴다. 다 끝난 움직임도 목록에 남아 있으니 걸러야 한다
  const PAINT = ['opacity', 'color', 'backgroundColor', 'fill', 'stroke', 'filter'];
  const moving = new Set(
      document
        .getAnimations()
        .filter(a => a.playState === 'running' && a.effect && a.effect.getKeyframes().some(k => PAINT.some(x => x in k)))
        .map(a => a.effect.target),
    ),
    bad = [];
  // el의 x, y 자리에서 뒤로 가며 바탕색을 겹친다
  const under = (el, x, y) => {
    const stack = document.elementsFromPoint(x, y),
      i = stack.indexOf(el);
    if (i < 0 || stack.slice(0, i).some(e => !el.contains(e) && !e.contains(el) && rgba(getComputedStyle(e).backgroundColor)[3] > 0.5)) return null;
    const layers = [];
    let fade = 1,
      e = el;
    for (const s of stack.slice(i)) {
      const c = getComputedStyle(s);
      for (; e && !e.contains(s); e = e.parentElement) fade *= +getComputedStyle(e).opacity;
      if (/^(CANVAS|IMG|VIDEO)$/.test(s.tagName) || /url|gradient/.test(c.backgroundImage)) return null;
      layers.push(rgba(c.backgroundColor));
      if (layers.at(-1)[3] > 0.99) break;
    }
    return { back: layers.reverse().reduce((u, t) => over(t, u), [255, 255, 255]), fade };
  };
  const look = (el, box, color, what, min = least) => {
    const x = box.left + box.width / 2,
      y = box.top + box.height / 2;
    if (box.width < 2 || box.height < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return;
    for (let e = el; e; e = e.parentElement) if (moving.has(e)) return;
    const u = under(el, x, y);
    if (!u) return;
    const c = rgba(color),
      r = ratio(over(c, u.back, c[3] * u.fade), u.back);
    if (r < min)
      bad.push([
        +r.toFixed(1),
        what,
        `${el.closest('[data-act]')?.dataset.act || ''} ${el.parentElement.className || el.parentElement.tagName}>${el.className?.baseVal ?? el.className ?? ''}${el.tagName}`,
      ]);
  };
  const dlg = document.getElementById('dlg'),
    root = dlg && dlg.open ? dlg : document.body,
    shown = e => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (!n.data.trim() || /^(SCRIPT|STYLE|OPTION|TITLE)$/i.test(el.tagName) || !shown(el)) continue;
    const at = document.createRange();
    at.selectNodeContents(n);
    const c = getComputedStyle(el);
    look(el, at.getClientRects()[0] || { width: 0 }, el instanceof SVGElement ? c.fill : c.color, n.data.trim().slice(0, 24));
  }
  for (const el of root.querySelectorAll('input,textarea,select')) {
    if (!shown(el) || /checkbox|radio|range|file|hidden/.test(el.type)) continue;
    look(
      el,
      el.getBoundingClientRect(),
      el.value ? getComputedStyle(el).color : getComputedStyle(el, '::placeholder').color,
      `칸 ${el.value || el.placeholder}`.slice(0, 24),
      el.value ? least : 2,
    );
  }
  for (const el of root.querySelectorAll('button svg,a svg,summary svg')) {
    if (!shown(el) || el.closest(':disabled')) continue;
    // 그림을 이루는 선 가운데 하나라도 보이면 된다
    const paints = [...el.querySelectorAll('path,line,circle,polyline,rect')]
        .map(x => getComputedStyle(x))
        .map(c => (c.stroke !== 'none' ? c.stroke : c.fill)),
      was = bad.length;
    for (const c of paints.filter(c => c !== 'none' && !c.startsWith('url'))) {
      bad.length = was;
      look(el, el.getBoundingClientRect(), c, '아이콘', 2);
      if (bad.length === was) break;
    }
  }
  all.remove();
  return bad;
};
// 맛 지도에서 [신맛-쓴맛, 농도] 자리를 누른다
const tapPad = (p, x, y = 0) =>
  p.evaluate(
    ([x, y]) => {
      const e = document.getElementById('pad'),
        r = e.getBoundingClientRect();
      e.dispatchEvent(
        new MouseEvent('click', {
          bubbles: true,
          clientX: r.left + (r.width * (50 + x * 21)) / 100,
          clientY: r.top + (r.height * (50 - y * 19)) / 100,
        }),
      );
    },
    [x, y],
  );
// 규격대로 신호를 보내는 가짜 저울과 압력계. lag은 영점 명령에 저울이 반응하기까지 걸리는 시간(ms)
// late: 신호마다 이만큼(ms)까지 늦게 오고, 4초마다 0.35초씩 막혔다가 한꺼번에 온다
const fake = () => {
  const U = n => `0000${n}-0000-1000-8000-00805f9b34fb`,
    sum = a => new Uint8Array([...a, a.reduce((x, y) => x ^ y, 0)]);
  const T = (window.__shot = { base: 0, zero: 0, on: 0, w: 0, f: 0, p: 0, em: false, lag: 0, late: 0, shut: 0, off: 28, drop: {} }); // off: 손이 레버를 풀기 시작하는 때(초)
  setInterval(() => {
    if (T.late) T.shut = performance.now() + 350;
  }, 4000);
  const mk = (name, svc, data, cmd, packet) => {
    let cb,
      was = 0;
    setInterval(() => {
      const b = cb && packet(),
        t = performance.now();
      if (b) setTimeout(() => cb({ target: { value: new DataView(b.buffer) } }), (was = Math.max(was, t + Math.random() * T.late, T.shut)) - t);
    }, 100);
    return {
      name,
      addEventListener: (_, f) => (T.drop[name] = f),
      gatt: {
        disconnect() {},
        connect: async () => ({
          getPrimaryService: async u => {
            if (u !== svc) throw new Error('x');
            return {
              getCharacteristic: async c =>
                c === cmd
                  ? {
                      writeValue: async v => {
                        if (v[0] === 2 && v[2] === 1) T.em = true;
                        if (v[0] === 3) setTimeout(() => (T.zero = T.base + T.w), T.lag);
                      },
                    }
                  : { startNotifications: async () => {}, addEventListener: (_, f) => (cb = f) },
            };
          },
        }),
      },
    };
  };
  setInterval(() => {
    if (!T.on) return;
    const e = (performance.now() - T.on) / 1000;
    T.p = e < 8 ? Math.min(2, e * 0.4) : e < 12 ? 2 + (e - 8) : e < T.off ? 6 : Math.max(0, 6 - (e - T.off) * 6);
    T.f = e < 9 || e > 29.5 ? 0 : 2.05;
    T.w += T.f * 0.05;
  }, 50);
  const sc = mk('BOOKOO_SC 1', U('0ffe'), U('ff11'), U('ff12'), () => {
    const W = Math.round(Math.abs(T.base + T.w - T.zero) * 100),
      sg = T.base + T.w - T.zero < 0 ? 45 : 43,
      F = Math.round(T.f * 100);
    return sum([3, 11, 0, 0, 0, 1, sg, W >> 16, (W >> 8) & 255, W & 255, 43, F >> 8, F & 255, 90, 0, 0, 0, 0, 0]);
  });
  const em = mk('BOOKOO_EM 1', U('0fff'), U('ff02'), U('ff01'), () => {
    const P = Math.round(T.p * 100);
    return T.em && new Uint8Array([2, 27, 0, 0, P >> 8, P & 255, 80, 0, 0, 0]);
  });
  const list = [em, sc];
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => list.shift() } });
};
// 몇 주 쓴 것처럼 채운 기록으로: 거르기, 더 보기, 고치기, 원두 묶기와 정리, 코치에게 다시 묻기, 백업, 새 버전 알림
const fill = async p =>
  p.evaluate(async () => {
    const st = await import('./js/store.js'),
      co = await import('./js/coach.js'),
      d = st.db,
      day = 864e5,
      now = Date.now(),
      sim = co.simShot(co.RECIPES[0], { seed: 4 });
    d.beans = [
      ['k1', '에티오피아 알로 타미루 파피초 미니 74158 내추럴'],
      ['k2', '콜롬비아 엘 파라이소 리치 더블 애너로빅'],
      ['k3', '에티오피아 예가체프 첼베사 워시드'],
      ['k4', '올드독 블렌드'],
      ['k5', '케냐 키린야가 AA'],
    ].map(([id, name], i) => ({ id, name, roaster: '로스터', level: '중약배전', roast: st.localDate(now - (9 + i * 9) * day), cup: '딸기' }));
    d.shots = Array.from({ length: 130 }, (_, i) => ({
      id: 's' + i,
      at: now - 36e5 - i * day * 0.6,
      setup: {
        beanId: ['k1', 'k1', 'k2', 'k1', 'k3', 'k4'][i % 6],
        basketId: 'flat',
        grinderId: 'domus',
        grind: [4.6, 4.8, 5][i % 3],
        dose: 18,
        water: 94,
        preheat: 3,
        paper: false,
      },
      recipe: { ...co.RECIPES[0] },
      data: sim.data,
      endT: sim.endT,
      finalW: sim.finalW,
      taste: { overall: 1 + (i % 5), balance: (i % 5) - 2, spurt: 0, notes: [], memo: '' },
    }));
    Object.assign(d.setup, { beanId: 'k1', grind: 4.6, water: 94 });
    d.settings.backupAt = now;
    st.save();
  });
const done = errs => {
  console.log(errs.length ? '오류:\n' + errs.join('\n') : '화면 오류 없음');
  process.exitCode = errs.length ? 1 : 0;
};
module.exports = { chromium, http, fs, path, root, out, mime, font, boot, tapPad, fake, fill, done, hurry, faint, closed, load };
