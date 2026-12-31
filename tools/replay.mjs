// 백업 파일에 담긴 마지막 저울·압력계 신호를 지금 코드에 다시 흘려 보고, 그때 앱이 알아본 것과 견준다.
// node tools/replay.mjs <백업 파일> [몇 번째]   번호를 주면 0.5초마다의 값도 보여 준다
import { readFileSync } from 'node:fs';
import { Follow, grounds } from '../js/follow.js';
import { Recorder } from '../js/record.js';
import { Zero } from '../js/zero.js';
import { unpack, TICK, BEAT } from '../js/trace.js';

// app.js의 weigh와 tick이 하는 일을 화면 없이 따라 한다. send(t): 저울에 영점 명령을 보낸다
export class Shadow {
  constructor({ use, auto = true, goal = 42, quick = false, send = () => {} }) {
    Object.assign(this, {
      flow: new Follow(use || {}),
      rec: new Recorder(),
      zero: new Zero(quick),
      auto,
      goal,
      send,
      on: true,
      away: false,
      follow: false,
      got: {},
      shots: [],
    });
  }
  get state() {
    return this.rec.mode !== 'idle' ? this.rec.mode : this.on ? (this.away ? '-' : '') + this.flow.step : 'idle';
  }
  tare(t) {
    this.zero.set();
    this.send(t);
  } // 되짚어 볼 때는 적힌 때에 보낸 것으로 본다
  arm(t) {
    this.rec.ready(t);
    this.tare(t);
  }
  drop() {
    if (this.follow) {
      this.follow = false;
      this.flow.waitGlass();
    }
    this.rec.drop();
  }
  tap(name, t) {
    const { rec, flow } = this;
    if (name === 'seq-skip') flow.skip();
    if (name === 'seq-reset') {
      flow.reset(flow.load > 5);
      this.got = {};
    }
    if (name === 'kit-now' || name === 'kit-add') {
      flow.reset(true);
      this.got = {};
    }
    if (name === 'relink') this.zero.relink();
    if (name === 'zero') {
      if (flow.empty != null) flow.tare(flow.load);
      this.tare(t);
    }
    if (name === 'arm') {
      if (this.on) {
        this.follow = true;
        flow.glass = null;
        flow.tare(flow.load);
      }
      this.arm(t);
    }
    if (name === 'start') rec.begin(t, false);
    if (name === 'cancel' || (name === 'stop' && !rec.worth)) this.drop();
    else if (name === 'stop') rec.stop(t, undefined, true);
  }
  event(ev, t) {
    const { flow } = this,
      pfs = flow.use.pfs || [];
    if (ev.type === 'tare') {
      this.got = {};
      this.tare(t);
    }
    if (ev.type === 'beans') this.got = { beans: ev.g };
    if (ev.beans != null && this.got.beans == null) this.got.beans = ev.beans;
    if (ev.type === 'pf') {
      const { got } = this,
        more = (ev.more || ev.fix) && got.grounds != null,
        slight = ev.fix && Math.abs(ev.total - got.pf) <= 5,
        m = grounds(ev.total, more && !slight ? pfs.filter(p => p.id === got.pfId) : pfs, got.pfId, got.beans);
      if (!more || m.g != null) Object.assign(got, { pf: ev.total, grounds: m.g, pfId: m.id });
    }
    if (ev.type === 'glass') {
      this.follow = true;
      this.arm(t);
    }
  }
  // 저울이 보낸 값 하나. now: 받은 때
  weigh(t, x, now) {
    const { rec, flow, zero } = this,
      w = x == null ? null : zero.feed(t, x, flow.empty);
    if (zero.moved) {
      zero.moved = false;
      flow.relink();
    }
    if (zero.rough) {
      zero.rough = false;
      flow.unsure(t);
    }
    flow.late = zero.lost(t);
    if (rec.mode === 'idle' && this.on) {
      const ev = this.away ? void flow.idle(t, w) : flow.feed(t, w);
      if (ev) this.event(ev, now);
      return false;
    }
    const ev = this.follow && rec.mode === 'ready' ? flow.watch(t, w) : null;
    if (!ev) return false;
    if (ev.type !== 'glass') {
      const { step } = flow;
      this.drop();
      flow.go(step);
    }
    if (ev.type !== 'gone') this.event(ev, now);
    return true;
  }
  // raw: 저울의 눈금이 그대로 든 값, beats: 그사이 저울이 보낸 값들
  tick(t, raw, beats) {
    const { rec, flow, zero } = this;
    let moved = false;
    for (const [at, x] of raw.w == null ? [[t, null]] : beats) moved = this.weigh(at, x, t) || moved;
    if (moved) return;
    const x = rec.feed(t, { ...raw, w: raw.w == null ? null : zero.w }, { auto: this.auto, goal: this.goal });
    if (x === 'caught') {
      if (this.on && flow.begun() && flow.pf == null) delete this.got.pf;
      rec.begin(t);
    }
    if (x === 'done') {
      const { endT, finalW } = rec.result(),
        { worth } = rec;
      this.shots.push({ from: rec.t0, endT, finalW, worth, glass: flow.sure(), ...this.got });
      this.drop();
      if (worth) {
        flow.reset(true);
        this.got = {};
      }
    }
  }
}
// 0.1초마다의 줄에 그사이 온 저울 값을 나눠 준다. 예전에 남긴 것은 한 줄에 저울 값이 하나씩 들어 있다
function read(rows, beats) {
  if (beats == null)
    return unpack(rows, [100, 100, 100, 100, 10]).map(([t, p, f, w, old]) => ({ t, p, f, w, old, beats: w == null ? [] : [[t, w]] }));
  const all = unpack(beats, BEAT);
  let k = 0,
    w = null,
    got = null;
  return unpack(rows, TICK).map(([t, p, f, n]) => {
    const l = all.slice(k, (k += Math.max(0, n)));
    if (l.length) {
      w = l[l.length - 1][1];
      got = t;
    }
    return { t, p, f, w: n < 0 ? null : w, old: t - got, beats: l };
  });
}
// 누른 단추, 영점 명령을 보낸 때, 다른 화면을 보던 때는 그때 적힌 것을 쓴다
export function replay({ rows, beats, marks = [], use, auto, goal, quick }) {
  const list = read(rows, beats),
    log = [],
    at = new Map();
  for (const [i, x] of marks) at.set(i, [...(at.get(i) || []), x]);
  let state = null,
    sent = 0;
  const app = new Shadow({
      use,
      auto,
      goal,
      quick,
      send: t => {
        if (sent) {
          sent--;
          app.zero.expect(t);
        }
      },
    }),
    { flow, rec } = app;
  list.forEach((s, i) => {
    const { t } = s,
      now = at.get(i) || [];
    sent = now.filter(x => x === '@tare').length;
    for (const x of now) {
      if (x === '@tare') continue;
      if (x[0] === '@') {
        log.push([t, x]);
        app.tap(x.slice(1), t);
        continue;
      }
      app.away = x[0] === '-';
      if (!['ready', 'run', 'settle'].includes(x)) app.on = x !== 'idle';
      if (!i) {
        if (x === 'ready') {
          app.follow = true;
          flow.go('ready');
          rec.ready(t);
        } else if (app.on) flow.go(x.replace('-', ''));
      } // 이 단계의 도중부터 적혀 있다
    }
    app.tick(t, s, s.beats);
    while (sent) {
      sent--;
      app.zero.expect(t);
    }
    if (app.state !== state) log.push([t, (state = app.state)]);
  });
  const end = list[list.length - 1];
  for (let i = 1; end && rec.mode === 'settle' && i < 6; i++) app.tick(end.t + i / 10, end, []); // 추출이 끝난 바로 그 순간까지만 적혀 있다
  return { log, shots: app.shots, list };
}

if ((process.argv[1] || '').endsWith('replay.mjs')) {
  const { raw = [] } = JSON.parse(readFileSync(process.argv[2], 'utf8')),
    only = +process.argv[3] || 0,
    sec = x => x.toFixed(1).padStart(6);
  if (!raw.length) console.log('담긴 신호가 없어요.');
  raw.forEach((x, n) => {
    if (only && n + 1 !== only) return;
    const { log, shots, list } = replay(x),
      at = i => (list[Math.min(i, list.length - 1)] || { t: 0 }).t;
    console.log(`\n[${n + 1}] ${new Date(x.at).toLocaleString('ko')} · 버전 ${x.v || '?'} · ${Math.round(at(1e9))}초 · 목표 ${x.goal}g`);
    console.log('  그때    ', x.marks.map(([i, y]) => `${at(i).toFixed(1)} ${y}`).join(' → '), x.endT != null ? `| ${x.endT}초 ${x.finalW}g` : '');
    console.log(
      '  지금 코드',
      log.map(([t, y]) => `${t.toFixed(1)} ${y}`).join(' → '),
      ...shots.map(s => `| ${s.from.toFixed(1)}에 시작 ${s.endT}초 ${s.finalW}g${s.worth ? '' : ' (버림)'}`),
    );
    if (only)
      for (let i = 0; i < list.length; i += 5) {
        const s = list[i];
        console.log(sec(s.t), sec(s.p ?? NaN), '바', sec(s.w ?? NaN), 'g', sec(s.f ?? NaN), 'g/초');
      }
  });
}
