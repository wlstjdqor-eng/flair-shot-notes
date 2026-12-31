// 계산 시험이 함께 쓰는 것: 세는 도구, 지어낸 샷과 기기
import { withSum } from '../../js/ble.js';
import { RECIPES, simShot } from '../../js/coach.js';
import assert from 'node:assert/strict';
import { Recorder } from '../../js/record.js';

export const count = { n: 0 };
export const ok = (name, f) => {
  const r = f();
  count.n++;
  console.log('ok', name);
  return r;
};
export const pkt = (g, fl, neg) => {
  const W = Math.round(g * 100),
    F = Math.round(fl * 100);
  return withSum([3, 0x0b, 0, 0x30, 0x39, 1, neg ? 0x2d : 0x2b, W >> 16, (W >> 8) & 255, W & 255, 0x2b, F >> 8, F & 255, 88, 0, 50, 1, 1, 0]);
};
export const g = { step: 0.5, finer: 'down' };
export const mk = (o = {}, taste = {}) => {
  const recipe = { ...RECIPES[0], ...(o.recipe || {}) };
  return {
    recipe,
    setup: { beanId: 'b', basketId: 'k', grinderId: 'g', grind: 12, dose: 18, water: 94, preheat: 3, ...(o.setup || {}) },
    ...simShot(recipe, o.sim),
    taste,
  };
};
export const norm = { ...mk(), taste: { balance: -1, spurt: 0, overall: 3 } };
// 첫 버전에서 저장한 데이터가 그대로 열리고, 임시 분쇄도만 실제 눈금으로 바뀌는지
export const mem = { box: null, full: Infinity };
export const side = {},
  MAIN = 'flair-shot-notes-1';
globalThis.localStorage = {
  getItem: k => (k === MAIN ? mem.box : (side[k] ?? null)),
  setItem: (k, v) => {
    if (v.length + Object.entries(side).reduce((n, [x, y]) => n + (x === k ? 0 : y.length), k === MAIN ? 0 : (mem.box || '').length) > mem.full)
      throw new Error('full');
    if (k === MAIN) mem.box = v;
    else side[k] = v;
  },
  removeItem: k => {
    if (k === MAIN) mem.box = null;
    else delete side[k];
  },
};
export const near = (a, b, d = 0.2, why = '') => assert.ok(Math.abs(a - b) <= d, `${a} ≠ ${b} ${why}`);
// 추출 기록: 실제처럼 흔들리는 압력과 무게를 0.1초마다 넣는다
export let rx = 7;
export const noise = a => {
  rx = (rx * 16807) % 2147483647;
  return (rx / 2147483647 - 0.5) * 2 * a;
};
// 시간표대로 누르고 따른다. P, W는 [누르기 시작한 뒤 초, 값]들. 누르기 전 6초를 기다린다
// load: [누른 뒤 초, 저울에 더 얹힌 무게]들. 손, 늦게 올린 컵, 바꾼 컵, 영점 누름을 흉내 낸다. 저울은 새 무게를 0.3초에 걸쳐 따라간다
export const pull = (P, W, { ready = 0, cup = 0, offset = 0, goal = 42, auto = true, stopAt = null, lose = null, lift = null, load = [] } = {}) => {
  const rec = new Recorder(),
    ev = [],
    at = (a, x) => {
      let i = 0;
      while (i < a.length - 1 && a[i + 1][0] <= x) i++;
      const [t0, v0] = a[i],
        [t1, v1] = a[i + 1] || [t0 + 1, v0];
      return x < a[0][0] ? a[0][1] : v0 + (v1 - v0) * Math.min(1, (x - t0) / (t1 - t0));
    };
  let t = 0,
    w = 0,
    on = load.length && load[0][0] < 0 ? load[0][1] : 0,
    out = null;
  if (ready != null) rec.ready(0);
  for (let i = 0; i < 1500 && !out; i++) {
    t += 0.1;
    const e = t - 6,
      more = load.findLast(x => x[0] <= e)?.[1] ?? 0;
    on += (more - on) * 0.5;
    if (Math.abs(more - on) < 0.3) on = more;
    const v = W ? at(W, e) + on : null,
      f = v == null ? null : Math.max(0, (v - w) * 10);
    w = v ?? 0;
    const gone = !W || (lose && e >= lose[0] && e < lose[1]);
    if (stopAt && rec.mode === 'run' && e >= stopAt) {
      rec.stop(t, undefined, true);
      ev.push('manual');
    }
    const x = rec.feed(
      t,
      {
        p: P ? Math.max(0, at(P, e) + offset + noise(0.03)) : null,
        f: gone ? null : f,
        w: gone ? null : (lift != null && e > lift ? -160 : lift != null && e > lift - 0.3 ? v + 6 : v) + cup + noise(0.05),
      },
      { goal, auto },
    );
    if (x) ev.push(x);
    if (x === 'caught') rec.begin(t);
    if (x === 'done') out = { ...rec.result(), from: rec.t0 - 6, worth: rec.worth };
  }
  return { ev: ev.join(' '), ...out, rec };
};
export const press = [
    [0, 0],
    [1, 2],
    [8, 2],
    [12, 6],
    [30, 6],
    [30.5, 0],
  ],
  pour = [
    [0, 0],
    [9, 0],
    [30.5, 41],
    [33, 42],
  ];
