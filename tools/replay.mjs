// 백업 파일에 담긴 마지막 저울·압력계 신호를 지금 코드에 다시 흘려 보고, 그때 앱이 알아본 것과 견준다.
// node tools/replay.mjs <백업 파일> [몇 번째]   번호를 주면 0.5초마다의 값도 보여 준다
import { readFileSync } from 'node:fs';
import { Follow } from '../js/follow.js';
import { Recorder } from '../js/record.js';
import { unpack } from '../js/trace.js';

// app.js의 tick이 하는 일을 화면 없이 따라 한다. 누른 단추와 다른 화면을 보던 때는 그때 적힌 것을 쓴다
export function replay({ rows, marks = [], use, auto = true, goal = 42 }) {
  const list = unpack(rows), rec = new Recorder(), flow = new Follow(use || {}), log = [], shots = [], at = new Map(); for (const [i, x] of marks) at.set(i, [...(at.get(i) || []), x]);
  let wait = null, follow = false, away = false, on = false, state = null;
  const tare = (t, w, then) => { wait = { t, w: w ?? 0, then }; }, arm = (t, w) => { rec.zero(); tare(t, w, () => { if (follow) flow.zeroed(); if (rec.mode === 'tare') rec.ready(t); }); }, drop = () => { if (follow) { follow = false; flow.waitGlass(); } rec.drop(); };
  const act = {
    'seq-skip': () => flow.skip(), 'seq-reset': () => flow.reset(flow.load > 5), 'kit-now': () => flow.reset(true), 'kit-add': () => flow.reset(true), relink: () => flow.relink(), cancel: drop, start: t => rec.begin(t, false), stop: t => (rec.worth ? rec.stop(t, undefined, true) : drop()),
    arm: (t, w) => { if (on) { follow = true; flow.glass = null; flow.tare(flow.load); } arm(t, w); },
  };
  const event = (ev, t, w) => { if (ev && (ev.type === 'tare' || ev.type === 'zero')) tare(t, w, () => flow.zeroed()); if (ev && ev.type === 'glass') { follow = true; arm(t, w); } };
  list.forEach((s, i) => {
    const { t, w } = s;
    for (const x of at.get(i) || []) {
      if (x[0] === '@') { log.push([t, x]); if (act[x.slice(1)]) act[x.slice(1)](t, w); continue; }
      away = x[0] === '-'; if (!['tare', 'ready', 'run', 'settle'].includes(x)) on = x !== 'idle';
      if (!i) { if (['tare', 'ready'].includes(x)) { on = follow = true; flow.go('ready'); rec.zero(); rec.ready(t); } else if (on) flow.go(x.replace('-', '')); } // 이 단계의 도중부터 적혀 있다
    }
    if (wait && w != null && (Math.abs(wait.w) > 0.3 && Math.abs(w) < Math.min(3, Math.abs(wait.w) / 2) || t - wait.t > 0.9)) { const { then } = wait; wait = null; then(); }
    if (rec.mode === 'idle' && on) { if (away) flow.idle(t, w); else event(flow.feed(t, w), t, w); }
    else if (follow && rec.mode === 'tare') flow.base(t, w);
    else if (follow && rec.mode === 'ready') { const ev = flow.watch(t, w); if (ev && ev.type === 'gone') { drop(); flow.go('glass'); } else event(ev, t, w); }
    const ev = rec.feed(t, s, { auto, goal }); if (ev === 'caught') rec.begin(t);
    if (ev === 'done') { const { endT, finalW } = rec.result(), { worth } = rec; shots.push({ from: rec.t0, endT, finalW, worth }); drop(); if (worth) flow.reset(true); }
    const now = rec.mode !== 'idle' ? rec.mode : on ? (away ? '-' : '') + flow.step : 'idle'; if (now !== state) log.push([t, (state = now)]);
  });
  return { log, shots, list };
}

if ((process.argv[1] || '').endsWith('replay.mjs')) {
  const { raw = [] } = JSON.parse(readFileSync(process.argv[2], 'utf8')), only = +process.argv[3] || 0, sec = x => x.toFixed(1).padStart(6);
  if (!raw.length) console.log('담긴 신호가 없어요.');
  raw.forEach((x, n) => {
    if (only && n + 1 !== only) return; const { log, shots, list } = replay(x), at = i => (list[Math.min(i, list.length - 1)] || { t: 0 }).t;
    console.log(`\n[${n + 1}] ${new Date(x.at).toLocaleString('ko')} · 버전 ${x.v || '?'} · ${Math.round(at(1e9))}초 · 목표 ${x.goal}g`);
    console.log('  그때    ', x.marks.map(([i, y]) => `${at(i).toFixed(1)} ${y}`).join(' → '), x.endT != null ? `| ${x.endT}초 ${x.finalW}g` : ''); console.log('  지금 코드', log.map(([t, y]) => `${t.toFixed(1)} ${y}`).join(' → '), ...shots.map(s => `| ${s.from.toFixed(1)}에 시작 ${s.endT}초 ${s.finalW}g${s.worth ? '' : ' (버림)'}`));
    if (only) for (let i = 0; i < list.length; i += 5) { const s = list[i]; console.log(sec(s.t), sec(s.p ?? NaN), '바', sec(s.w ?? NaN), 'g', sec(s.f ?? NaN), 'g/초'); }
  });
}
