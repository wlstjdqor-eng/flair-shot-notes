// 박자와 추출 자취
import assert from 'node:assert/strict';
import { Beat } from '../../js/beat.js';
import * as store from '../../js/store.js';
import { Trace, pack, unpack, TICK, BEAT } from '../../js/trace.js';
import { Recorder } from '../../js/record.js';
import { replay } from '../../tools/replay.mjs';
import { ok, near, noise, mem, pull, press, pour } from './common.mjs';

// 예시 기록에서 시작한다
mem.box = null;
store.load();

ok('저울 값이 늦게 오거나 뭉쳐 와도 빠뜨리지 않고 고른 간격으로 되찾는다', () => {
  // gap초마다 보낸 값이 저마다 늦게(late) 오고, 4초마다 0.4초씩 막혔다가 한꺼번에 온다(jam). cut: 아예 오지 않은 동안. 앱은 0.1초마다 들여다본다
  const go = (gap, late, jam, cut = [0, 0]) => {
    const b = new Beat(),
      out = [],
      mail = [];
    let k = 0,
      shut = 0,
      was = 0;
    for (let i = 1; i < 900; i++) {
      const t = i / 10,
        l = [];
      for (; k * gap <= t; k++) if (k * gap <= cut[0] || k * gap >= cut[1]) mail.push([(was = Math.max(was, k * gap + Math.abs(noise(late)))), k]);
      if (jam && i % 40 === 0) shut = t + 0.4;
      while (t >= shut && mail.length && mail[0][0] <= t) l.push(mail.shift()[1]);
      out.push(...b.take(t, l));
    }
    return { out, b };
  };
  for (const gap of [0.1, 0.12, 0.2, 0.25])
    for (const [late, jam] of [
      [0, false],
      [0.1, false],
      [0.15, true],
    ]) {
      const { out, b } = go(gap, late, jam),
        why = `${gap}초 ${late} ${jam}`,
        steps = out
          .slice(1)
          .map((x, i) => x[0] - out[i][0])
          .slice(40);
      near(b.gap, gap, gap * 0.08, why);
      out.forEach(([, w], i) => assert.equal(w, i, why));
      assert.ok(Math.min(...steps) > gap * 0.35 && Math.max(...steps) < gap * 1.6, `${why}: ${Math.min(...steps)}~${Math.max(...steps)}`);
      assert.ok(
        out.slice(40).every(([t, w]) => t - w * gap > -0.12 && t - w * gap < 0.4),
        why,
      );
    }
  const fast = go(0.05, 0.05, true).out.slice(60);
  assert.ok(fast.every((x, i) => !i || (x[0] - fast[i - 1][0] > 0.03 && x[1] > fast[i - 1][1])));
  near(fast.length / (fast[fast.length - 1][0] - fast[0][0]), 10, 1.5); // 자주 보내는 저울은 0.1초쯤마다 하나로 솎는다
  const { out } = go(0.1, 0.1, false, [30, 33]);
  assert.ok(out.every(([t, w], i) => (!i || t > out[i - 1][0]) && (w < 30 || Math.abs(t - w / 10) < 0.4))); // 3초 끊겼다 이어져도 시각이 밀리지 않는다
});
ok('받은 신호 남기기: 줄여 적어도 그대로 돌아오고, 마지막 5분과 네 번만 둔다', () => {
  const same = (a, b, unit) => {
    assert.equal(a.length, b.length);
    a.forEach((r, i) =>
      r.forEach((m, k) => (m == null ? assert.equal(b[i][k], null) : assert.ok(Math.abs(m - b[i][k]) <= 0.51 / unit[k], `${i}: ${m} ≠ ${b[i][k]}`))),
    );
  };
  let t = 0;
  const rows = Array.from({ length: 1500 }, (_, i) => [
    (t += i === 700 ? 42 : 0.1 + noise(0.01)),
    i % 97 < 20 ? null : Math.abs(noise(9)),
    i % 300 > 250 ? null : 0,
    i % 53 < 8 ? -1 : i % 4,
  ]);
  same(rows, unpack(pack(rows, TICK), TICK), TICK);
  const list = rows.map(([t], i) => [t - 0.03, i % 2 ? 0 : noise(600)]);
  same(list, unpack(pack(list, BEAT), BEAT), BEAT);
  assert.deepEqual(unpack(pack([], BEAT), BEAT), []);
  const tr = new Trace();
  for (let i = 0; i < 100; i++) tr.add(i / 10, { p: 0.1, f: 0, w: 0.2 }, 'cup', [[i / 10, 0.2]]);
  assert.equal(tr.read(), null); // 아무 일도 없었다
  // 한 번에 두 개가 오거나 하나도 오지 않은 때가 섞여 있고, 끊긴 동안도 있다
  for (let i = 0; i < 4000; i++) {
    if (i === 3500) tr.tap('seq-skip');
    tr.add(
      10 + i / 10,
      { p: 0.1, f: 0, w: i % 500 < 10 ? null : i / 10 },
      i < 500 ? 'beans' : i < 3000 ? 'pf' : 'glass',
      i % 3 === 0
        ? []
        : i % 3 === 1
          ? [[10 + i / 10, i / 10]]
          : [
              [9.95 + i / 10, i / 10 - 0.05],
              [10 + i / 10, i / 10],
            ],
    );
  }
  const x = tr.read({ goal: 42 }),
    back = unpack(x.rows, TICK),
    beats = unpack(x.beats, BEAT);
  assert.equal(back.length, 3000);
  assert.deepEqual(x.marks, [
    [0, 'pf'],
    [2000, 'glass'],
    [2500, '@seq-skip'],
  ]);
  near(back[2000][0], 200, 0.01);
  near(beats[beats.length - 1][1], 399.8, 0.11);
  let k = 0;
  for (const [t, , , m] of back) for (let j = 0; j < m; j++) near(beats[k++][0], t, 0.06);
  assert.equal(beats.length, k);
  assert.ok(x.rows.length + x.beats.length < 32000, `${x.rows.length + x.beats.length}자`);
  for (let i = 0; i < 6; i++) store.keepRaw({ ...x, id: i });
  store.keepRaw({ ...x, id: 5, goal: 40 });
  assert.deepEqual(
    store.raws().map(r => [r.id, r.goal]),
    [
      [5, 40],
      [4, 42],
      [3, 42],
      [2, 42],
    ],
  );
});
ok('받은 신호는 백업 파일에만 담기고, 자리가 모자라면 기록보다 먼저 지운다', () => {
  store.load();
  assert.equal(JSON.parse(store.dump()).raw, undefined);
  const file = store.dump(true);
  assert.equal(JSON.parse(file).raw.length, 4);
  assert.equal(store.restore(file), true);
  assert.equal(JSON.parse(mem.box).raw, undefined);
  for (let i = 0; i < 40; i++) store.db.shots.push({ ...store.db.shots[0], id: 'm' + i, data: { ...store.db.shots[0].data } });
  const size = JSON.stringify(store.db).length;
  mem.full = size + 100;
  assert.equal(store.save(), true);
  assert.equal(store.raws().length, 0);
  assert.equal(JSON.stringify(store.db).length, size);
  mem.full -= 5000;
  store.db.memo = 'x'.repeat(4000);
  assert.equal(store.save(), 'thin');
  mem.full = Infinity;
  mem.box = null;
  store.load();
});
ok('남긴 신호를 다시 흘리면 그때와 같은 기록이 나온다', () => {
  for (const o of [
    {},
    { ready: null, cup: 180 },
    { lose: [14, 17] },
    { lift: 32 },
    {
      load: [
        [15, 40],
        [16.5, 0],
      ],
    },
  ]) {
    const { feed } = Recorder.prototype,
      tr = new Trace(),
      old = [];
    Recorder.prototype.feed = function (t, s, x) {
      tr.add(t, s, this.mode, [[t, s.w]]);
      old.push([t, s.p, s.f, s.w, 0]);
      return feed.call(this, t, s, x);
    };
    let r;
    try {
      r = pull(press, pour, o);
    } finally {
      Recorder.prototype.feed = feed;
    }
    const raw = JSON.parse(JSON.stringify(tr.read({ auto: true, goal: 42 }))),
      why = JSON.stringify(o);
    // 한 줄에 저울 값이 하나씩 들어 있던 예전 모양도 읽는다
    for (const x of [replay(raw), replay({ ...raw, rows: pack(old, [100, 100, 100, 100, 10]), beats: undefined })]) {
      const [one] = x.shots;
      assert.equal(x.shots.length, 1, why);
      near(one.from - 6, r.from, 0.11);
      near(one.endT, r.endT, 0.11);
      near(one.finalW, r.finalW, 0.21);
      assert.equal(one.worth, true);
    }
  }
});
