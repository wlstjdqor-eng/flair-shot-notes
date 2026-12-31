// 추출하는 동안 앞으로 갈 길: 목표를 쫓게 하지 않고 지금 누르는 자리에서 이어진다
import assert from 'node:assert/strict';
import { RECIPES } from '../../js/coach.js';
import { Road, WIDE } from '../../js/road.js';
import { ok } from './common.mjs';

const R = RECIPES[0], // 2바로 8초, 4초 동안 6바까지, 28초에 42g
  DRIP = 1.6;
// 손과 퍽을 흉내 낸다. want(t): 손이 내려는 압력, k: 퍽의 저항(작을수록 빨리 흐른다), cap: 물길이 나서 흐름이 이만큼 되면 압력이 더 오르지 않는다
const pull = (want, { k = 1, cap = 0, r = R } = {}) => {
  const d = { t: [], p: [], f: [], w: [] },
    road = new Road(),
    log = [];
  let p = 0,
    f = 0,
    w = 0,
    wet = 0,
    hard = 3.3 * k;
  for (let i = 0; w < r.yield - DRIP && i < 1600; i++) {
    const t = i / 20,
      hand = Math.max(0, want(t));
    p += ((cap && wet > 15 ? Math.min(hand, cap * hard) : hand) - p) * 0.25;
    wet += p / 20;
    if (wet > 15) hard = Math.max(2.3 * k, hard - 0.00225);
    f += ((wet > 15 ? p / hard : 0) - f) * 0.08;
    w += f / 20;
    if (i % 2) continue;
    d.t.push(t);
    d.p.push(p);
    d.f.push(f);
    d.w.push(Math.round(w * 10) / 10);
    road.feed(r, d, DRIP);
    log.push({ t, p, w, ...road, now: road.at(t), next: road.at(t + 4), last: road.path.at(-1)[1] });
  }
  return { log, end: log.at(-1).t, at: t => log.find(x => x.t >= t), hold: log.filter(x => x.step === 'hold' && x.t > 15) };
};
const press =
  (from, to, sec, top = to) =>
  t =>
    t < 1 ? t * 2 : t < from ? 2 : t < from + sec ? 2 + ((to - 2) * (t - from)) / sec : top;
const good = press(8, 6, 4);

ok('누르기 전에는 정해 둔 곡선이 그대로 깔린다', () => {
  const x = new Road().feed(R, null);
  assert.deepEqual(x.path, [
    [0, 0],
    [1, 2],
    [8, 2],
    [12, 6],
    [28, 6],
  ]);
  assert.deepEqual(x.marks, [
    ['pi', 8, 2],
    ['top', 12, 6],
  ]);
  assert.deepEqual([x.hand, x.sure, x.end], [false, false, 28]);
  // 압력계가 없으면 추출하는 동안에도 그 곡선을 쓴다
  const none = new Road().feed(R, { t: [0, 5], p: [null, null], f: [null, null], w: [null, null] });
  assert.deepEqual([none.hand, none.path], [false, x.path]);
});
ok('목표대로 누르면 조용하고, 길은 늘 지금 압력에서 시작한다', () => {
  for (const k of [0.9, 1, 1.1]) {
    const x = pull(good, { k });
    for (const s of x.log) {
      assert.ok(!s.pace && !s.shaky && !s.away, `${k} ${s.t} ${s.pace}`);
      if (s.t > 1.5) assert.ok(Math.abs(s.now - s.p) < 0.5, `${k} ${s.t}초에 손은 ${s.p}, 길은 ${s.now}`);
    }
    assert.deepEqual([...new Set(x.log.map(s => s.step))], ['pi', 'ramp', 'hold']);
    const late = x.log.find(s => s.w > R.yield * 0.6);
    assert.ok(late.sure && Math.abs(late.end - x.end) < 1.5, `끝 어림 ${late.end} 실제 ${x.end}`);
    assert.ok(Math.abs(late.last - 6) < 0.05);
  }
});
ok('적시기가 길어지면 기다리고, 먼저 누르면 거기서부터 잇는다', () => {
  const late = pull(press(13, 6, 4)),
    wait = late.at(11);
  assert.equal(wait.step, 'pi');
  assert.ok(Math.abs(wait.now - 2) < 0.2 && Math.abs(wait.next - 6) < 0.1, '지금 눌러도 4초에 걸쳐 오른다');
  assert.deepEqual(
    wait.marks.map(m => m[0]),
    ['top'],
  );
  assert.ok(late.at(18).due > 32); // 늦은 만큼 끝도 뒤로 간다
  const early = pull(press(4.5, 6, 3.5));
  assert.equal(early.at(8.5).step, 'hold');
  assert.ok(early.at(9).due < 26);
});
ok('빨리 흐르면 더 누르라고 하지 않는다', () => {
  for (const [k, cap, top] of [
    [0.48, 3.6, 6.4],
    [0.6, 0, 6],
    [0.55, 0, 5],
    [0.7, 0, 7.8],
  ]) {
    const x = pull(press(8, top, 4), { k, cap }),
      fast = x.log.filter(s => s.pace === 'fast');
    assert.ok(fast.length > 30, `${k} 빠른 줄 모름`);
    for (const s of fast) assert.ok(Math.max(s.next, s.last) <= s.p + 0.35, `${k} ${s.t}초 손 ${s.p} 길 ${s.next} ${s.last}`);
  }
});
ok('목표보다 약해도 흐름이 알맞으면 그대로 두고, 느릴 때만 서서히 올린다', () => {
  const fine = pull(press(8, 4.5, 3), { k: 0.78 });
  assert.ok(!fine.log.some(s => s.pace || s.back));
  for (const s of fine.hold) assert.ok(s.stay && Math.abs(s.next - s.p) < 0.4 && Math.abs(s.last - s.p) < 0.4, `${s.t} ${s.p} ${s.last}`);
  const slow = pull(press(8, 4.2, 4), { k: 1.25 }),
    s = slow.at(24);
  assert.deepEqual([s.pace, s.back, s.goal], ['slow', true, 6]);
  assert.ok(s.next > s.p + 0.8 && (s.next - s.now) / 4 <= 0.45, '1초에 0.4바보다 급하지 않다');
  assert.deepEqual([s.marks[0][0], Math.round(s.marks[0][2])], ['top', 6]);
});
ok('세게 눌렀으면 서서히 풀어 돌아오되, 느릴 때는 풀라고 하지 않는다', () => {
  const s = pull(press(8, 7.8, 4), { k: 1.25 }).at(20);
  assert.deepEqual([s.pace, s.back, s.goal, Math.round(s.last)], ['', true, 6, 6]);
  assert.ok(s.next < s.p - 1);
  const choke = pull(press(8, 6, 4, 8.4), { k: 2.1 }).at(26);
  assert.deepEqual([choke.pace, choke.back, choke.stay], ['slow', false, true]);
  assert.ok(Math.abs(choke.last - choke.p) < 0.3);
});
ok('힘이 흔들리면 흔들린다고만 하고, 길은 흔들림의 가운데를 지난다', () => {
  const x = pull(t => (t < 12 ? good(t) : 6 + 1.5 * Math.sin((t - 12) * 1.7)));
  assert.ok(x.log.filter(s => s.shaky).length > 60);
  for (const s of x.hold.filter(s => s.t > 20 && s.t < 25)) {
    assert.ok(s.shaky && !s.back && !s.pace, `${s.t}`);
    assert.ok(Math.abs(s.now - 6) < 0.9 && Math.abs(s.last - 6) < 0.3, `${s.t} ${s.now} ${s.last}`);
  }
});
ok('압력을 내리는 레시피는 지금 압력에서 끝 압력까지 이어지고, 신호가 잠깐 끊겨도 길이 남는다', () => {
  const r = { ...R, holdP: 7, endP: 4 },
    s = pull(press(8, 7, 5), { r }).at(16);
  assert.ok(Math.abs(s.now - s.p) < 0.6 && s.next < s.now && Math.abs(s.last - 4) < 0.05);
  const road = new Road(),
    d = { t: [], p: [], f: [], w: [] },
    push = (t, p, w) => (d.t.push(t), d.p.push(p), d.f.push(null), d.w.push(w), road.feed(R, d, DRIP));
  for (let t = 0; t < 14; t += 0.1) push(t, good(t), Math.max(0, t - 9) * 2);
  const was = JSON.stringify(road.path);
  for (let t = 14; t < 17; t += 0.1) push(t, null, null);
  assert.ok(road.hand && JSON.stringify(road.path) !== '[]' && was.length > 10);
  assert.deepEqual([new Road().at(3), new Road().due, new Road().path], [0, 0, []]); // 길을 내기 전에 그려도 멈추지 않는다
});
ok('어떤 레시피와 손에도 길은 앞을 보고, 이어져 있다', () => {
  let x = 20261231;
  const rnd = (a, b) => a + ((b - a) * ((x = (x * 16807) % 2147483647) - 1)) / 2147483646,
    int = (a, b) => Math.round(rnd(a, b)),
    half = (a, b) => Math.round(rnd(a, b) * 2) / 2;
  for (let i = 0; i < 200; i++) {
    const r = { piP: half(0, 6), piT: int(0, 25), ramp: int(1, 15), holdP: half(1, 12), endP: half(0, 12), total: int(5, 60), yield: int(15, 70) },
      top = r.holdP * rnd(0.6, 1.3),
      wave = i % 4 ? 0 : rnd(0.3, 1.6),
      start = rnd(1, r.piT + 5),
      up = rnd(2, 8);
    const { log } = pull(
      t => (t < start ? Math.min(r.piP, t * 2) : t < start + up ? r.piP + ((top - r.piP) * (t - start)) / up : top + wave * Math.sin(t * 1.6)),
      { r, k: rnd(0.4, 2.2) },
    );
    for (const s of log) {
      const name = `${i} ${s.t}초 ${JSON.stringify([r, s.path])}`;
      assert.ok(
        s.path.flat().every(Number.isFinite) && s.marks.every(m => Number.isFinite(m[1]) && Number.isFinite(m[2])) && Number.isFinite(s.due),
        name,
      );
      assert.ok(s.end > s.t && s.path[0][0] === s.t && s.path.every((a, j) => !j || a[0] >= s.path[j - 1][0]), name);
      assert.ok(
        s.path.every(a => a[1] > -0.01 && a[1] < 17),
        name,
      );
    }
  }
  assert.ok(WIDE > 0);
});
