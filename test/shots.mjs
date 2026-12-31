// 실제처럼 제각각인 추출을 흉내 내, 기록이 진짜 시작·끝·무게와 얼마나 맞는지 센다 (실측이 아닌 모형)
// 저울은 '올라간 무게 + 손이 누르는 힘'을 조금 늦게, 부드럽게 따라간다. 놓아도 압력이 조금 남고, 신호는 가끔 끊긴다
import { Recorder } from '../js/record.js';

// mode: both(두 기기) · scale(저울만) · em(압력계만). hand: 모든 샷에 손이 닿게 하고 그 힘의 범위(g). 진짜와 다른 샷은 miss에 담는다
// each: 끝난 샷마다 불린다. (적힌 기록, 샷의 조건). late: 신호마다 이만큼까지 늦게 온다(초). jam: 이 초마다 한 번쯤 막혔다가 한꺼번에 온다
export function trial(count, { seed = 1, mode = 'both', hand = null, each = null, late = 0, jam = 0 } = {}) {
  let x = seed * 7919,
    y = seed * 104729;
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647,
    J = () => (y = (y * 48271) % 2147483647) / 2147483647,
    U = (a, b) => a + (b - a) * rnd(),
    P = p => rnd() < p,
    out = { n: 0, miss: [], early: 0 };
  for (let k = 0; k < count; k++) {
    const c = {
      rest: P(0.5) ? U(0, 0.15) : U(0, 0.9),
      noise: U(0.005, 0.05),
      wait: U(4, 30), // 아무도 누르지 않을 때의 압력, 센서의 떨림, 준비하고 기다린 시간
      nudge: P(0.4) ? { p: U(0.3, 1.8), d: U(0.3, 2.4), gap: U(1.2, 12) } : null, // 물을 채우다 레버를 건드림
      pi: P(0.9) ? { p: U(1, 3.2), d: U(4, 14), up: U(0.4, 3) } : null,
      bloom: P(0.12) ? U(3, 9) : 0,
      ramp: U(1, 9),
      hold: U(5, 9),
      end: P(0.4) ? U(3, 5) : null,
      goal: U(30, 48),
      rel: P(0.8) ? U(0.2, 1) : U(1, 3.5),
      left: P(0.25) ? U(0.1, 0.8) : 0, // 레버를 푸는 데 걸린 시간, 놓아도 남는 압력
      sat: U(9, 22),
      res: U(2.4, 4.2),
      drip: U(0.4, 1.4),
      lag: U(0.1, 0.4),
      soft: U(0.05, 0.25),
      lift: P(0.6) ? U(0.6, 12) : null,
      early: P(0.15) ? U(0.3, 3) : 0,
      cup: U(60, 320),
      wn: U(0.02, 0.1),
      lossW: P(0.12) ? [U(2, 34), U(0.3, 6)] : null,
      lossP: P(0.12) ? [U(2, 34), U(0.3, 4)] : null,
      idle: mode !== 'scale' && P(0.15), // 신호가 끊긴 때, 준비 없이 바로 누름
      grab: [U(3, 80) * (P(0.8) ? 1 : -1), U(0.1, 0.9)],
      hand: hand
        ? { e: U(1, 34), d: U(0.1, 4), g: U(...hand) * (P(0.75) ? 1 : -1) }
        : P(0.2)
          ? { e: U(1, 34), d: U(0.1, 3), g: U(2, 120) * (P(0.8) ? 1 : -0.4) }
          : null,
      late: mode !== 'scale' && P(0.07) ? U(0.5, 8) : null,
      zero: P(0.05) ? U(12, 30) : null, // 컵을 늦게 올림, 도중에 저울의 영점을 누름
    };
    if (!c.pi) c.bloom = 0;
    if (c.late != null) c.idle = c.idle || P(0.5);
    const main = (c.pi ? c.pi.d : 0) + c.bloom,
      t0 = c.wait + (c.nudge ? c.nudge.d + c.nudge.gap : 0),
      rec = new Recorder(),
      q = [],
      wf = [];
    const want = e => {
      if (e < 0) return 0;
      if (c.pi && e < c.pi.d) return Math.min(c.pi.p, (c.pi.p * e) / c.pi.up);
      if (e < main) return 0;
      const a = c.pi && !c.bloom ? c.pi.p : 0,
        r = (e - main) / c.ramp;
      return r < 1 ? a + (c.hold - a) * r : c.end == null ? c.hold : Math.max(c.end, c.hold - ((e - main - c.ramp) * (c.hold - c.end)) / 18);
    };
    let t = 0,
      p = 0,
      wet = 0,
      f = 0,
      w = 0,
      off = null,
      sm = null,
      tare = c.idle || c.late != null ? 0 : c.cup,
      zeroed = false,
      spill = 0,
      took = null,
      away = null,
      last = null,
      hp = 0,
      hw = 0,
      hf = 0,
      fp = -9,
      fw = -9,
      cue = null,
      got = null,
      shut = 0;
    const mail = { p: [], w: [] },
      post = (to, v) => mail[to].push([Math.max(t + late * J(), ...mail[to].slice(-1).map(m => m[0])), v]);
    if (!c.idle) rec.ready(0);
    for (let i = 0; i < 2000 && !got; i++) {
      t += 0.1;
      const e = t - t0;
      let g = want(e);
      if (c.nudge && t > c.wait && t < c.wait + c.nudge.d) g = c.nudge.p;
      if (off == null && e > 0 && (w >= c.goal - 1.5 || e > 75)) off = t;
      if (off != null) g = Math.max(c.left, (c.end ?? c.hold) * (1 - (t - off) / c.rel));
      p += (g - p) * Math.min(1, off != null ? 0.9 : 0.7);
      wet += p * 0.1;
      f += ((wet > c.sat ? p / c.res : 0) - f) * Math.min(1, off != null ? c.drip * 0.14 : 0.18);
      if (f < 0.02) f = 0;
      w += f * 0.1;
      if (c.early && c.lift != null && took == null && w >= c.goal - 1.5 - 2 * c.early) took = t; // 놓기 전에 컵을 뺌
      const up = c.early && c.lift != null ? took : off != null && c.lift != null ? off + c.rel + c.lift : null,
        lifted = up != null && t > up,
        on = !lifted && !(c.late != null && e < c.late);
      if (!on && !lifted) spill = w;
      if (lifted && last == null) {
        last = w - spill;
        away = t;
      }
      let force = up != null && t > up - c.grab[1] && !lifted ? c.grab[0] : 0;
      if (c.hand && on && e > c.hand.e && e < c.hand.e + c.hand.d) force += c.hand.g * (1 + 0.1 * Math.sin(t * 7));
      if (c.late != null && on && e < c.late + 0.5) force += 30;
      if (c.zero != null && !zeroed && e > c.zero && on && off == null) {
        zeroed = true;
        tare = c.cup + w - spill;
      }
      const load = (on ? c.cup + w - spill : 0) + force - tare;
      sm = sm == null ? load : sm + (load - sm) * Math.min(1, 0.1 / c.soft);
      q.push(sm);
      const wl = q[Math.max(0, q.length - 1 - Math.round(c.lag * 10))];
      wf.push(wl);
      const lost = l => l && e >= l[0] && e < l[0] + l[1],
        a = rnd(),
        b = rnd();
      if (!lost(c.lossP)) post('p', p + c.rest + (a - 0.5) * 2 * c.noise);
      if (!lost(c.lossW)) post('w', [Math.round((wl + (b - 0.5) * 2 * c.wn) * 10) / 10, Math.max(0, (wl - wf[Math.max(0, wf.length - 9)]) / 0.8)]);
      if (jam && t > shut && J() < 0.1 / jam) shut = t + 0.15 + 0.3 * J();
      if (t >= shut) {
        while (mail.p.length && mail.p[0][0] <= t + 1e-9) {
          fp = t;
          hp = mail.p.shift()[1];
        }
        while (mail.w.length && mail.w[0][0] <= t + 1e-9) {
          fw = t;
          [hw, hf] = mail.w.shift()[1];
        }
      }
      const P0 = mode !== 'scale' && t - fp <= 0.8,
        W0 = mode !== 'em' && t - fw <= 0.8,
        s = { p: P0 ? Math.max(0, hp) : null, w: W0 ? hw : null, f: W0 ? hf : null, old: t - fw },
        ev = rec.feed(t, s, { goal: c.goal });
      if (ev === 'caught') rec.begin(t);
      if (ev === 'done') got = { ...rec.result(), from: rec.t0 - t0, worth: rec.worth };
      if (rec.mode === 'run' && cue == null) {
        const l = rec.left(s, c.goal, 1.5);
        if (l != null && l <= 0) cue = w - spill;
      }
    }
    const end = Math.min(off ?? 1e9, mode === 'em' ? 1e9 : (away ?? 1e9)) - t0,
      ee = got && got.from + got.endT - end,
      weight = last ?? w - spill,
      bad = [];
    out.n++;
    if (cue != null && cue < c.goal - 9) out.early++;
    if (!got) bad.push('끝나지 않음');
    else {
      if (mode !== 'scale' && Math.abs(got.from) > 0.8) bad.push(`시작 ${got.from.toFixed(1)}초`);
      if (!(ee > -1 && ee < 0.8 + c.rel + (mode === 'scale' ? 3 : 0))) bad.push(`끝 ${ee.toFixed(1)}초`);
      if (mode !== 'em' && !(Math.abs(got.finalW - weight) <= 2)) bad.push(`무게 ${got.finalW} ≠ ${weight.toFixed(1)}g`);
      if (!got.worth) bad.push('버림');
    }
    if (got && each) each(got, c);
    if (bad.length) out.miss.push(`#${k} ${bad.join(', ')}`);
  }
  out.rate = 1 - out.miss.length / out.n;
  return out;
}
