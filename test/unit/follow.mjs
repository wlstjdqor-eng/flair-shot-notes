// 저울 순서 알아보기와 추출 기록
import assert from 'node:assert/strict';
import { onset, Recorder } from '../../js/record.js';
import { trial } from '../shots.mjs';
import * as coachMod from '../../js/coach.js';
import { RECIPES } from '../../js/coach.js';
import { Shadow } from '../../tools/replay.mjs';
import { Zero } from '../../js/zero.js';
import { grounds } from '../../js/follow.js';
import { walk } from '../steps.mjs';
import { ok, near, pull, press, pour, noise } from './common.mjs';

ok('압력이 오르기 시작한 때부터 시간 세기', () => {
  const mk = f => {
      const l = [];
      for (let i = 0; ; i++) {
        const p = f(i / 10);
        l.push({ t: i / 10, p });
        if (p >= 0.45 || i > 200) return l;
      }
    },
    near = (l, want, tol = 0.25) => {
      const t = l[onset(l)].t;
      assert.ok(Math.abs(t - want) <= tol, `${t} ≠ ${want}`);
    };
  near(
    mk(t => (t < 3 ? 0 : (t - 3) * 0.2)),
    3.3,
    0.35,
  ); // 천천히
  near(
    mk(t => (t < 3 ? 0 : (t - 3) * 4)),
    3,
  ); // 빠르게
  near(
    mk(t => 0.05 + 0.03 * Math.sin(t * 9) + (t < 3 ? 0 : (t - 3) * 0.3)),
    3.2,
    0.35,
  ); // 흔들리는 센서
  near(
    mk(t => (t < 1 ? 0 : t < 5 ? 0.25 : 0.25 + (t - 5) * 0.4)),
    5,
    0.35,
  ); // 살짝 눌린 채 기다린 시간은 빼기
  assert.equal(onset([]), 0);
  assert.equal(onset([{ t: 0, p: 0.2 }]), 0);
});
const shot = (r, ev, from, end, w, why = '') => {
  assert.equal(r.ev, ev, why);
  near(r.from, from, 0.35);
  near(r.from + r.endT, end, 0.35);
  if (w == null) assert.equal(r.finalW, null, why);
  else near(r.finalW, w, 0.4);
};
ok('추출 기록: 누르기 시작한 때부터 놓은 때까지, 마지막 방울까지', () => {
  shot(pull(press, pour), 'start stop done', 0, 30.5, 42);
  shot(pull(press, pour, { offset: 0.7 }), 'start stop done', 0, 30.5, 42, '압력계가 0에 서지 않음');
  shot(
    pull(
      [
        [0, 0],
        [20, 4],
        [25, 6],
        [45, 6],
        [45.6, 0],
      ],
      [
        [0, 0],
        [16, 0],
        [18, 1],
        [46, 44],
      ],
    ),
    'start stop done',
    0.3,
    45.6,
    44,
    '천천히',
  );
  shot(
    pull(
      [
        [0, 0],
        [1, 2],
        [8, 2],
        [12, 6],
        [30, 6],
        [30.5, 0.8],
        [90, 0.8],
      ],
      pour,
    ),
    'start stop done',
    0,
    30.5,
    42,
    '놓아도 압력이 남음',
  );
  shot(
    pull(
      [
        [0, 0],
        [1, 2],
        [8, 2],
        [12, 6],
        [20, 6],
        [34, 1.2],
        [34.5, 0],
      ],
      [
        [0, 0],
        [10, 0],
        [35, 44],
      ],
    ),
    'start stop done',
    0,
    34.3,
    44,
    '서서히 풀기',
  );
  assert.equal(pull(press, pour).data.t.length < 175, true);
});
ok('추출 기록: 적시고 쉬었다가 누르기, 놓았다가 다시 누르기', () => {
  shot(
    pull(
      [
        [0, 0],
        [1, 3],
        [5, 3],
        [5.5, 0],
        [13, 0],
        [15, 6],
        [35, 6],
        [35.6, 0],
      ],
      [
        [0, 0],
        [15, 0],
        [17, 1],
        [36, 42],
        [38, 42.5],
      ],
    ),
    'start stop done',
    0,
    35.6,
    42.5,
  );
  shot(
    pull(
      [
        [0, 0],
        [1, 2],
        [8, 2],
        [12, 6],
        [20, 6],
        [20.5, 0],
        [22.5, 0],
        [23.5, 6],
        [32, 6],
        [32.4, 0],
      ],
      [
        [0, 0],
        [9, 0],
        [20, 22],
        [23, 23],
        [33, 42],
      ],
    ),
    'start stop more stop done',
    0,
    32.4,
    42,
  );
});
ok('추출 기록: 물을 채우다 살짝 건드린 것은 세지 않는다', () => {
  for (const [p, sec, gap] of [
    [0.35, 3, 1],
    [0.8, 3, 1],
    [1.7, 1, 1.2],
    [1, 0.6, 6],
    [0.7, 2, 9],
  ]) {
    const wait = sec + gap,
      P = [[0, 0], [0.1, p], [sec, p], [sec + 0.1, 0], [wait, 0], ...press.slice(1).map(([t, v]) => [t + wait, v])],
      r = pull(
        P,
        pour.map(([t, v]) => [t + wait, v]),
      ),
      why = `${p}바 ${sec}초 뒤 ${gap}초: ${r.ev}`;
    assert.match(r.ev, /^start( false)?( start)? stop done$/, why);
    near(r.from, wait, 0.35);
    near(r.endT, 30.5, 0.4);
    near(r.finalW, 42, 0.4);
  }
});
ok('추출 기록: 준비 없이 눌러도 컵 무게를 빼고 적고, 끄면 적지 않는다', () => {
  shot(pull(press, pour, { ready: null, cup: 160 }), 'caught stop done', 0, 30.5, 42);
  assert.equal(pull(press, pour, { ready: null, cup: 160, auto: false }).ev, '');
});
ok('추출 기록: 저울이나 압력계가 없거나 끊길 때', () => {
  shot(pull(press, null), 'start stop done', 0, 30.5, null, '저울 없음');
  shot(pull(press, [[0, 0]]), 'start stop done', 0, 30.5, null, '컵이 저울에 없음');
  const r = pull(null, pour);
  assert.equal(r.ev, 'start stop done');
  near(r.finalW, 42, 0.4);
  shot(pull(press, pour, { lose: [15, 18] }), 'start stop done', 0, 30.5, 42, '잠깐 끊김');
  shot(pull(press, pour, { lose: [28, 32] }), 'start stop done', 0, 30.5, 42, '끊겼다 돌아옴');
  shot(pull(press, pour, { lose: [27, 99] }), 'start stop done', 0, 30.5, null, '끝까지 끊김');
  const up = pull(press, pour, { lift: 31.3 });
  assert.equal(up.ev, 'start stop done');
  near(up.finalW, 41.4, 0.6);
});
ok('추출 기록: 직접 멈추기, 너무 짧은 것', () => {
  const r = pull(press, pour, { stopAt: 20 });
  assert.equal(r.ev, 'start manual done');
  near(r.endT, 20, 0.3);
  assert.equal(r.worth, true);
  assert.equal(
    pull(
      [
        [0, 0],
        [1, 2],
        [3, 2],
        [3.2, 0],
      ],
      [[0, 0]],
    ).ev,
    'start false',
  );
});
ok('추출 기록: 컵에 손이 닿아도 커피만 센다', () => {
  for (const [why, load] of Object.entries({
    '꾹 짚고 있기': [
      [16, 90],
      [19, 0],
    ],
    '잠깐 치기': [
      [16, 40],
      [16.4, 0],
    ],
    '살짝 닿기': [
      [14, 5],
      [17, 0],
    ],
    '들어 올리기': [
      [18, -30],
      [20, 0],
    ],
    '무언가 얹고 그대로 두기': [[15, 25]],
    '두 번 닿기': [
      [13, 60],
      [14.5, 0],
      [22, 8],
      [24, 0],
    ],
  })) {
    const r = pull(press, pour, { load });
    assert.equal(r.ev, 'start stop done', why);
    near(r.from, 0, 0.35);
    near(r.from + r.endT, 30.5, 0.35);
    near(r.finalW, 42, 1.2);
    assert.ok(
      r.data.w.every(w => w == null || w < 43.5),
      `${why}: ${Math.max(...r.data.w)}`,
    ); // 손의 무게가 그래프에 남지 않는다
  }
});
ok('추출 기록: 컵을 늦게 올리거나 바꾸거나, 도중에 영점을 눌러도 이어서 센다', () => {
  let r = pull(press, pour, { ready: null, load: [[4, 160]] });
  assert.equal(r.ev, 'caught stop done');
  near(r.finalW, 42, 0.6); // 누른 뒤에 컵을 올림
  r = pull(press, pour, {
    load: [
      [20, -160],
      [21.2, 45],
    ],
  });
  assert.equal(r.ev, 'start stop done');
  near(r.from + r.endT, 30.5, 0.4);
  near(r.finalW, 42, 3.5); // 다른 컵으로 바꿈. 그사이 떨어진 만큼은 모른다
  r = pull(press, pour, { cup: 0, load: [[18, -17.2]] });
  assert.equal(r.ev, 'start stop done');
  near(r.finalW, 42, 1); // 커피가 든 채로 영점
});
ok('추출 기록: 놓기 전에 컵을 빼거나 저울 값이 멈춰 있어도', () => {
  const r = pull(press, pour, { load: [[28, -200]] });
  assert.equal(r.ev, 'start stop done');
  near(r.from + r.endT, 28, 0.6);
  near(r.finalW, 36.2, 1); // 컵을 뺀 때까지
  const only = pull(null, [
    [0, 0],
    [9, 0],
    [30.5, 41],
    [33, 42],
    [60, 42.6],
  ]);
  assert.equal(only.ev, 'start stop done');
  near(only.from + only.endT, 30.5, 1.2);
  near(only.finalW, 42.2, 0.6); // 압력계 없이
});
ok('추출 기록: 제각각인 추출 1,900번에서 시작·끝·무게가 맞는다', () => {
  for (const [name, count, o, rate] of [
    ['두 기기', 800, { seed: 11 }, 0.985],
    ['손이 늘 닿음', 400, { seed: 12, hand: [1, 8] }, 0.95],
    ['저울만', 400, { seed: 13, mode: 'scale' }, 0.955],
    ['압력계만', 300, { seed: 14, mode: 'em' }, 0.985],
  ]) {
    const r = trial(count, o);
    console.log('  ', name, (r.rate * 100).toFixed(1) + '%', '· 너무 이른 신호', r.early);
    assert.ok(r.rate >= rate, r.miss.slice(0, 8).join('\n'));
    assert.ok(r.early <= 3);
  }
});
ok('추출 기록: 레시피, 흐름, 센서, 건드림을 바꿔 가며', () => {
  let n = 0;
  for (const recipe of coachMod.RECIPES)
    for (const k of [0.8, 1.3])
      for (const offset of [0, 0.3, 0.8])
        for (const cup of [0, 160])
          for (const em of [true, false]) {
            if (!em && cup) continue;
            const rec = new Recorder(),
              sim = coachMod.simulator(recipe, { seed: ++n, k }),
              ev = [];
            let t = 0,
              end = null,
              out = null,
              w = 0;
            if (!cup) rec.ready(0);
            for (let i = 0; i < 1500 && !out; i++) {
              t += 0.1;
              const s = t > 6 ? sim(0.1) : { p: 0, f: 0, w: 0 };
              w = s.w;
              if (!end && s.t > 8 && s.p < 0.5) end = t - 6;
              const x = rec.feed(
                t,
                { p: em ? Math.max(0, s.p + offset + noise(0.03)) : null, f: Math.max(0, s.f), w: s.w + cup + noise(0.05) },
                { goal: recipe.yield },
              );
              if (x) ev.push(x);
              if (x === 'caught') rec.begin(t);
              if (x === 'done') out = rec.result();
            }
            const why = `${recipe.id} ${k} ${offset} ${cup} ${em}: ${ev}`;
            assert.equal(ev.join(' '), (cup ? 'caught' : 'start') + ' stop done', why);
            near(out.finalW, w, 0.8);
            if (em) {
              near(rec.t0 - 6, 0, 0.6);
              near(rec.t0 - 6 + out.endT, end, 0.7);
            }
          }
});
// 저울 하나와 그것을 따라가는 앱(화면만 없다). 실제처럼 0.1초마다 눈금을 넣고, 물건은 두 번에 걸쳐 실리며, 저울은 영점 명령을 lag초 뒤에 듣는다
const scale = (use, { start = 0, lag = 0.2 } = {}) => {
  const o = { t: 0, on: 0, off: -start, ev: [], x: 1, due: null },
    app = (o.app = new Shadow({
      use,
      send: t => {
        if (app.zero.expect(t)) o.due = t + lag;
      },
    })),
    f = (o.f = app.flow),
    { event } = app;
  app.event = (ev, t) => {
    o.ev.push(ev.type + (ev.g ?? ev.total ?? ''));
    event.call(app, ev, t);
  };
  o.sec = (n, load = o.on, how = 'jump') => {
    const from = o.on,
      k = Math.round(n * 10);
    for (let i = 1; i <= k; i++) {
      o.t += 0.1;
      o.x = (o.x * 16807) % 2147483647;
      o.on = how === 'pour' ? from + ((load - from) * i) / k : i === 1 ? from + (load - from) * 0.6 : load;
      if (o.due != null && o.t >= o.due) {
        o.off = o.on;
        o.due = null;
      }
      const w = Math.round((o.on - o.off + (o.x / 2147483647 - 0.5) * 0.1) * 10) / 10;
      app.tick(o.t, { p: 0, f: 0, w }, [[o.t, w]]);
    }
    return o;
  };
  o.press = () => {
    o.off = o.on;
    return o;
  };
  return o;
};
// 앱의 0: 160g을 0으로 삼은 뒤 초당 rate g씩 붓는다. 저울은 lag초 뒤 한 번에(jump) 또는 스르르(melt) 0으로 가거나, 듣지 않는다(deaf). lost: 신호가 끊긴 [초, 길이]
const tared = (how, lag, rate = 0, { lost = null, z = new Zero() } = {}) => {
  let t = 0,
    on = 160,
    off = 0,
    melt = 0,
    due = null,
    worst = 0;
  for (let i = 0; i < 70; i++) {
    t += 0.1;
    if (i > 12) on += rate * 0.1;
    if (due != null && t >= due) {
      if (how === 'melt') melt = on - off;
      off = on;
      due = null;
    }
    melt *= 0.6;
    if (!(lost && t > lost[0] && t < lost[0] + lost[1])) z.feed(t, Math.round((on - off + melt) * 10) / 10);
    if (i === 10) {
      z.set();
      assert.ok(z.expect(t));
      if (how !== 'deaf') due = t + lag;
    }
    if (i > 10 && !lost) worst = Math.max(worst, Math.abs(z.w - (on - 160)));
  }
  return { z, worst, off: Math.abs(z.w - (on - 160)) };
};
ok('앱의 0: 저울이 언제 어떻게 0으로 돌아가도 무게가 이어진다', () => {
  for (const rate of [0, 3, 8])
    for (const how of ['jump', 'melt'])
      for (const lag of [0.05, 0.4, 1, 1.4]) {
        const r = tared(how, lag, rate),
          why = `${how} ${lag}초 ${rate}g/초`;
        near(r.off, 0, 0.15 + rate * 0.12, why);
        near(r.worst, 0, 0.5 + rate * 0.9, why);
        assert.ok(!r.z.missed, why);
      }
  near(tared('jump', 3, 3).off, 0, 0.5);
  near(tared('jump', 0.6, 3, { lost: [1.5, 0.8] }).off, 0, 2.6);
  assert.ok(tared('jump', 0.4).z.quick);
  assert.ok(!tared('melt', 0.4).z.quick);
});
ok('앱의 0: 명령을 듣지 않는 저울에서도 맞고, 그런 줄 안다', () => {
  const r = tared('deaf', 0, 3);
  near(r.worst, 0, 0.1);
  assert.ok(r.z.missed);
});
ok('앱의 0: 이미 0이면 명령을 보내지 않고, 저울의 단추를 누른 것도 알아챈다', () => {
  let z = new Zero(),
    t = 0;
  const put = (raw, n = 5, bare) => {
    for (let i = 0; i < n; i++) z.feed((t += 0.1), raw, bare);
    return z.w;
  };
  put(0.4);
  z.set();
  assert.equal(z.expect(t), false);
  near(put(20.4), 20, 0.01);
  z = new Zero();
  put(82);
  z.set();
  assert.ok(z.expect(t));
  near(put(0, 5, -82), 0, 0.01);
  near(put(18, 5, -82), 18, 0.01);
  near(put(0, 5, -82), 18, 0.01);
  near(put(5, 5, -82), 23, 0.01); // 82g 컵에 18g을 붓고 단추를 눌렀다
  z = new Zero();
  put(82);
  near(put(0, 5, 0), 0, 0.01); // 빈 저울이 원래 0이면 그냥 내린 것이다
});
ok('앱의 0: 한 번에 0이 되는 저울인 줄 알면, 물건을 내리는 것과 헷갈리지 않는다', () => {
  const z = new Zero(true);
  let t = 0;
  for (const x of [160, 160, 160, 160]) z.feed((t += 0.1), x);
  z.set();
  z.expect(t);
  for (const x of [160, 110, 48, 12, 0.2, 0, 0, 0]) z.feed((t += 0.1), x);
  near(z.w, -160, 12);
});
ok('저울 순서: 컵, 원두, 포터필터, 추출 컵', () => {
  const o = scale().sec(1.5).sec(1.5, 82);
  assert.equal(o.f.step, 'beans');
  o.sec(1, 82 + 11, 'pour')
    .sec(1.2)
    .sec(2, 82 + 18.2, 'pour')
    .sec(1.2);
  near(o.f.beans, 18.2);
  o.sec(0.3, 112).sec(1.5, 0);
  assert.equal(o.f.step, 'pf');
  near(o.f.beans, 18.2);
  o.sec(20).sec(1.5, 520);
  assert.equal(o.f.step, 'lift');
  near(o.f.pf, 520);
  o.sec(1.5, 0);
  assert.equal(o.f.step, 'glass');
  o.sec(1.5, 160);
  assert.equal(o.f.step, 'ready');
  near(o.f.glass, 160);
  near(o.f.glass, 160);
});
ok('저울 순서: 저울에서 직접 영점을 눌러도 이어진다', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1.2).press().sec(1.5).sec(1.5, 0);
  assert.equal(o.f.step, 'pf');
  near(o.f.beans, 18);
  o.sec(1.5, 520);
  near(o.f.pf, 520, 0.4);
});
ok('저울 순서: 빈 컵을 들었다 놓기, 덜어 내기, 원두 다시 재기', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.2, 0);
  assert.equal(o.f.step, 'cup');
  o.sec(1.5, 100);
  near(o.f.beans, 18);
  o.sec(1.2, 99);
  near(o.f.beans, 17);
  o.sec(1.2, 0);
  assert.equal(o.f.step, 'pf');
  o.sec(1.5, 98.7);
  assert.equal(o.f.step, 'pf');
  near(o.f.beans, 17);
  o.sec(1, 0).sec(1.5, 82);
  assert.equal(o.f.step, 'beans');
  assert.equal(o.f.beans, null);
  o.sec(1.5, 100.5).sec(1.2, 0);
  near(o.f.beans, 18.5);
});
ok('저울 순서: 앞 샷의 컵이 남아 있으면 비울 때까지 기다린다', () => {
  const o = scale({ dose: false, pf: false }).sec(1).sec(1.5, 160);
  assert.equal(o.f.step, 'ready');
  o.app.drop();
  o.f.reset(true);
  o.on = 202;
  o.sec(3);
  assert.equal(o.f.step, 'off');
  o.sec(1.5, 0);
  assert.equal(o.f.step, 'glass');
});
ok('저울 순서: 껐다 켜도 이어진다', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(1.2, 0);
  o.t += 30;
  o.off = 0;
  o.app.zero.relink();
  o.sec(1.5, 0);
  assert.equal(o.f.step, 'pf');
  o.sec(1.5, 520);
  near(o.f.pf, 520);
});
ok('저울 순서: 다른 화면에 다녀와도 컵과 원두를 잃지 않는다', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100);
  o.t += 40;
  o.sec(1.5);
  assert.equal(o.f.step, 'beans');
  near(o.f.beans, 18);
  near(o.f.load, 100);
});
ok('저울 순서: 빈 저울에서 영점 단추를 눌러도 틀어지지 않는다', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(3, 0);
  assert.equal(o.f.step, 'pf');
  o.press().sec(2);
  assert.equal(o.f.step, 'pf');
  o.sec(1.5, 520);
  near(o.f.pf, 520);
  o.sec(2, 0).press().sec(1).sec(1.5, 160);
  near(o.f.glass, 160);
  assert.equal(o.app.state, 'ready');
});
ok('저울 순서: 영점이 잡히는 동안 원두를 부어도 잃지 않는다', () => {
  for (const lag of [0.1, 0.5, 1, 1.4]) {
    const o = scale(undefined, { lag }).sec(1).sec(0.8, 82).sec(2, 100, 'pour').sec(1.2);
    near(o.f.beans, 18, 1);
    o.sec(1.5, 0);
    assert.equal(o.f.step, 'pf');
    near(o.f.beans, 18);
  }
}); // 컵을 내리면 앞뒤의 차이로 정확해진다
ok('저울 순서: 영점 명령을 듣지 않는 저울에서도 무게가 맞는다', () => {
  const o = scale(undefined, { lag: 1e9 }).sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1.2).sec(1.5, 0).sec(1.5, 520).sec(1.5, 0).sec(6, 160);
  near(o.f.beans, 18);
  near(o.f.pf, 520);
  near(o.f.glass, 160);
  near(o.app.zero.w, 0);
});
ok('저울 순서: 잔으로 알고 부은 원두도 도징으로 본다', () => {
  const o = scale({
    cups: [
      { id: 'd', g: 82, kind: 'dose' },
      { id: 'x', g: 160, kind: 'drink' },
    ],
  })
    .sec(1)
    .sec(1.5, 160);
  assert.equal(o.app.state, 'ready');
  o.sec(3, 178, 'pour').sec(1.2).sec(1.2, 0);
  assert.equal(o.app.state, 'pf');
  near(o.app.got.beans, 18);
});
ok('저울 순서: 준비를 건너뛰고 추출을 시작하면 저울에 있는 것이 잔이다', () => {
  const o = scale().sec(1).sec(1.5, 160);
  assert.equal(o.f.step, 'beans');
  assert.ok(o.f.begun());
  near(o.f.glass, 160);
  const x = scale().sec(1).sec(1.5, 82).sec(2, 100, 'pour').sec(1);
  assert.ok(!x.f.begun());
});
ok('저울 순서: 원두를 재지 않고 바로 포터필터', () => {
  const o = scale().sec(1).sec(1.5, 520);
  assert.equal(o.f.step, 'lift');
  near(o.f.pf, 520);
});
ok('담긴 커피 계산과 포터필터 알아채기', () => {
  const A = { id: 'a', g: 502 },
    B = { id: 'b', g: 510 };
  assert.deepEqual(grounds(520, [A], 'a', 18.2), { id: 'a', g: 18 });
  assert.deepEqual(grounds(528, [A, B], 'a', 18.2), { id: 'b', g: 18 });
  assert.deepEqual(grounds(520, [A, B], 'b', 18.2), { id: 'a', g: 18 });
  assert.deepEqual(grounds(545, [A], 'a', 18.2), { g: null, off: 43 });
  assert.equal(grounds(520, [{ id: 'a', g: null }], 'a', 18.2).g, null);
  assert.deepEqual(grounds(520, [A, { id: 'c', g: 502.8 }], 'a', 18), { id: 'a', g: 18, alts: [{ id: 'c', g: 17.2 }] });
  assert.equal(grounds(520, [A, { id: 'c', g: 503.2 }], 'c', 18).id, 'a'); // 비슷하면 지금 것, 차이가 나면 원두에 가까운 것
  assert.equal(grounds(520, [A, { id: 'c', g: 507 }], 'c', null, 18).id, 'a');
});
ok('저울 순서: 빈 도징 컵을 잠깐 내려놓거나 퍽스크린을 얹어도 그대로', () => {
  const o = scale().sec(1).sec(1.5, 82).sec(1.5, 100).sec(1.8, 0).sec(1.5, 82);
  assert.equal(o.f.step, 'beans');
  o.sec(1.8, 0);
  assert.equal(o.f.step, 'pf');
  near(o.f.beans, 18);
  o.sec(1.5, 520).sec(1.5, 535);
  assert.equal(o.f.step, 'lift');
  assert.ok(/^pf53/.test(o.ev[o.ev.length - 1]));
  o.sec(1.8, 0);
  assert.equal(o.f.step, 'glass');
  o.sec(1.5, 82);
  assert.equal(o.f.step, 'glass');
  o.sec(1.5, 0).sec(1.5, 160);
  assert.equal(o.f.step, 'ready');
});
// act: [초, 올라간 무게]들, lag: 영점이 잡히기까지 걸리는 초
const swap = (cups, lag, acts) => {
  const o = scale({ dose: false, pf: false, cups }, { lag }),
    log = o.ev;
  for (const [sec, w] of acts) if (sec) o.sec(sec, w);
  return {
    f: o.f,
    log: log.map(x => (/^glass/.test(x) ? Math.round(+x.slice(5)) : x)),
    ready: o.app.state === 'ready',
    zero: Math.round(o.app.zero.w),
  };
};
ok('컵을 언제 바꿔 올려도 알아챈다', () => {
  let n = 0;
  const miss = [];
  for (const lag of [0.05, 0.3, 0.6, 0.9])
    for (const other of [160, 205, 120, 400])
      for (let gap = 0.1; gap <= 2; gap += 0.1)
        for (let first = 0.5; first <= 2; first += 0.1) {
          const r = swap([], lag, [
              [1, 0],
              [first, 160],
              [gap, 0],
              [3.5, other],
            ]),
            why = `반응 ${lag} · 첫 컵 ${first.toFixed(1)}초 · 빈 시간 ${gap.toFixed(1)}초 · ${other}g: ${r.log} 영점 ${r.zero}`;
          n++;
          if (gap > 0.35) assert.ok(r.ready && r.zero === 0, why);
          if (gap > 0.35 && Math.abs(r.f.glass - other) > 1) miss.push(why);
        }
  console.log('   바꿔 올린 경우', n, '· 무게를 놓친 경우', miss.length);
  assert.ok(miss.length / n < 0.02, miss.slice(0, 5).join('\n')); // 영점이 잡히는 바로 그 순간에 올린 컵은 눈금에 나타나지 않는다
});
const walked = [
  await walk(300, { seed: 11 }),
  await walk(300, {
    seed: 12,
    only: { scale: 'jump', swap: null, back: null, twice: false, button: null, lost: null, finger: false, topping: 0, eager: false },
  }),
  await walk(200, { seed: 13, only: { gap: 4 } }),
]; // 시계를 바꿔 쓰니 차례로 돌린다
ok('제각각으로 올리고 내려도 순서와 무게를 알아본다', () => {
  const [any, usual, slow] = walked.map(x => x.rate),
    pc = x => (x * 100).toFixed(1) + '%';
  console.log(`   온갖 버릇 ${pc(any)} · 흔한 순서 ${pc(usual)} · 1초에 다섯 번만 보내는 저울 ${pc(slow)}`);
  assert.ok(
    any >= 0.97 && usual >= 0.99 && slow >= 0.92,
    walked
      .flatMap(x => x.miss)
      .map(m => m.bad)
      .join('\n'),
  );
});
ok('물을 채우다 몇 방울 떨어져도 컵을 바꾼 것으로 보지 않는다', () => {
  const r = swap([], 0.3, [
    [1, 0],
    [2, 160],
    [2, 166],
  ]);
  assert.deepEqual(r.log, [160]);
  assert.equal(r.f.glass, 160);
});
const mine = {
  pfAll: true,
  pfs: [
    { id: 'a', g: 502 },
    { id: 'b', g: 530 },
  ],
  cups: [
    { id: 'd', g: 82, kind: 'dose' },
    { id: 'x', g: 160, kind: 'drink' },
    { id: 'y', g: 163, kind: 'drink' },
  ],
};
ok('컵을 무게로 알아본다', () => {
  let last;
  const go = (use, ...w) => {
    const o = scale(use).sec(1);
    const t = o.f.toGlass.bind(o.f);
    o.f.toGlass = L => (last = t(L));
    w.forEach(x => o.sec(1.8, x));
    return o;
  };
  let o = go(mine, 100.2);
  assert.equal(o.f.step, 'beans');
  near(o.f.beans, 18.2); // 도징 컵에 원두를 미리 담아 옴
  o = go(mine, 82, 100, 0, 520, 0, 162.6);
  assert.equal(o.f.step, 'ready');
  assert.equal(last.cup, 'y');
  o = go(mine, 82, 100, 0, 160.4);
  assert.equal(o.f.step, 'ready');
  assert.equal(last.cup, 'x'); // 포터필터를 건너뜀
  o = go(mine, 160);
  assert.equal(o.f.step, 'ready');
  o = go({ cups: [{ id: 'x', g: 160, kind: 'drink' }] }, 160);
  assert.equal(o.f.step, 'beans');
  o = go(mine, 82, 100, 0, 240);
  assert.equal(o.f.step, 'pf');
  o.sec(1.8, 0).sec(1.8, 548);
  assert.equal(o.f.step, 'lift');
  o.sec(1.8, 0).sec(1.8, 82);
  assert.equal(o.f.step, 'glass');
  o.sec(1.8, 0).sec(1.8, 240);
  assert.equal(o.f.step, 'ready');
  assert.equal(last.cup, null);
});
ok('실제로 한 추출 읽기', () => {
  const { measure, simShot } = coachMod;
  for (const r of RECIPES)
    for (const seed of [1, 2, 3, 4]) {
      const m = measure(simShot(r, { seed, k: 1 }));
      near(m.piP, r.piP, 0.4);
      near(m.piT, r.piT, 2);
      near(m.ramp, r.ramp, 2);
      near(m.holdP, r.holdP, 0.6);
      near(m.endP, r.endP, 1);
    }
  const flat = simShot({ ...RECIPES[0], piP: 6, piT: 0, ramp: 3 }, { seed: 2 });
  assert.equal(measure(flat).piT, 0);
  assert.equal(measure({ data: { t: [1, 2], p: [null, null], f: [], w: [] }, endT: 2 }), null);
});
