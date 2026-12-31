// 추출 한 번을 적는다. 언제 누르기 시작했고 언제 끝났는지 압력과 무게로 알아낸다. 화면과 블루투스를 모르는 순수한 계산.
// mode: idle(쉬는 중) · ready(레버를 기다림) · run(추출 중) · settle(마지막 방울 받는 중)
const r1 = x => Math.round(x * 10) / 10,
  r2 = x => Math.round(x * 100) / 100,
  mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const KEEP = 20; // 누르기 전의 압력을 기억해 두는 시간(초)

// 압력이 기준을 넘은 순간에서 거슬러 올라가, 쉬지 않고 오르기 시작한 자리를 찾는다. list는 { t, p } 순서대로
// 물을 채우거나 레버를 얹어 살짝 눌린 채 멈춰 있던 시간은 세지 않는다
export function onset(list) {
  let j = list.length - 1;
  if (j < 0) return 0;
  const rest = Math.min(...list.map(x => x.p));
  while (j > 0 && list[j].p > rest + 0.08) {
    let k = j;
    while (k > 0 && list[j].t - list[k].t < 0.8) k--;
    if ((list[j].t - list[k].t >= 0.8 && list[j].p - list[k].p < 0.04) || list[j].t - list[j - 1].t > 1.5) break; // 신호가 끊겼던 자리도 넘어가지 않는다
    j--;
  }
  return j;
}

export class Recorder {
  constructor() {
    this.past = [];
    this.calm = true;
    this.idle();
  }
  idle() {
    this.mode = 'idle';
    this.data = null;
    this.w0 = 0;
    this.hard = null;
  }
  drop() {
    this.idle();
    this.calm = false;
  } // 그만두기. 압력이 한 번 빠질 때까지는 다시 시작하지 않는다
  ready(t) {
    this.idle();
    this.mode = 'ready';
    this.from = t;
    this.drops = [];
  }

  // 아무도 누르지 않을 때의 압력. 압력계가 0에 딱 서지 않아도 되게 한다
  get rest() {
    return this.past.length ? Math.min(1, Math.max(0, Math.min(...this.past.map(x => x.p)))) : 0;
  }
  // 저울 눈금에서 컵 무게를 뺀 값
  net(w) {
    return w == null ? null : w - this.w0;
  }
  sec(t) {
    return this.mode === 'run' ? t - this.t0 : this.mode === 'settle' ? this.endT : 0;
  }

  // 0.1초마다 지금 값을 넣는다. s: {p, f, w}, 신호가 없으면 null. w는 앱의 0에서 잰 무게. old는 저울 값이 몇 초 전의 것인지. 일어난 일이 있으면 이름을 돌려준다
  // caught(준비 전인데 추출이 시작됨) · start · false(잘못 시작함) · stop · more(놓았다가 다시 누름) · done
  feed(t, s, { auto = true, goal = 42 } = {}) {
    const rest = this.rest,
      fresh = s.p != null && this.past.length < 5; // 방금 연결돼 쉴 때의 압력을 아직 모른다
    if (s.p != null) {
      this.past.push({ t, p: s.p, f: s.f, w: s.w, old: s.old });
      while (t - this.past[0].t > KEEP) this.past.shift();
    }
    if (this.mode === 'run' || this.mode === 'settle') return this.add(t, s, goal);
    if (fresh) return null;
    if (this.mode === 'idle') {
      if (s.p != null && s.p < rest + 0.5) this.calm = true; // 앞 샷의 압력이 다 빠졌다
      this.hard = this.calm && s.p != null && s.p >= rest + 1 ? (this.hard ?? t) : null;
      return auto && this.hard != null && t - this.hard >= 0.5 ? 'caught' : null;
    }
    if (this.mode !== 'ready' || !auto) return null;
    if (s.p != null) {
      if (s.p < Math.max(0.5, rest + 0.4)) return null;
      this.begin(t);
      return 'start';
    }
    // 압력계가 없으면 1초 동안 꾸준히 무거워지는 것으로 커피가 떨어지는 줄 안다. 컵을 올린 것처럼 갑자기 무거워진 것은 세지 않는다
    const l = this.drops;
    if (s.w != null) l.push([t, s.w]);
    while (l.length && t - l[0][0] > 1.05) l.shift();
    if (
      l.length < 4 ||
      t - l[0][0] < 0.9 ||
      s.w == null ||
      s.w < 1.2 ||
      s.w - l[0][1] < 0.5 ||
      l.some((x, i) => i && (x[1] - l[i - 1][1] > 2 || x[1] < l[i - 1][1] - 0.4))
    )
      return null;
    this.begin(l[0][0], false);
    return 'start';
  }

  // 추출 시작. 압력을 알면 실제로 누르기 시작한 때부터 센다
  begin(t, back = true) {
    const was = this.mode,
      list = back ? this.past : [],
      i = list.length ? onset(list) : -1,
      rest = this.rest;
    this.origin = was;
    this.mode = 'run';
    this.base = rest;
    this.t0 = i < 0 ? t : list[i].t;
    this.w0 = was === 'idle' && i >= 0 ? (list[i].w ?? 0) : 0; // 준비 없이 시작했으면 그때 올라가 있던 무게가 컵이다
    this.data = { t: [], p: [], f: [], w: [] };
    this.max = this.hit = this.prev = this.at = this.rate = this.top = this.best = this.shy = 0;
    this.bases = [];
    this.win = [];
    this.log = [];
    this.empty = Infinity;
    this.held = this.manual = false;
    this.had = this.jump = this.gone = this.slack = this.off = this.fell = this.cut = this.seen = this.cue = this.endT = null;
    // 영점을 잡기 전의 무게는 컵 무게라서 커피가 아니다
    for (const x of i < 0 ? [] : list.slice(i)) {
      const old = was === 'ready' && x.t < this.from;
      this.put(x.t - this.t0, { p: x.p, f: old && x.f != null ? 0 : x.f, w: old && x.w != null ? 0 : x.w, old: x.old });
    }
  }
  put(e, s) {
    const d = this.data,
      w = this.level(e, this.net(s.w), s.old || 0);
    d.t.push(e);
    d.p.push(s.p);
    d.f.push(w == null || e < this.shy ? null : s.f);
    d.w.push(w);
    if (s.p != null) {
      this.max = Math.max(this.max, s.p);
      if (s.p >= this.base + 0.45) this.hit += Math.min(0.5, e - this.prev);
    } // hit: 누르고 있던 시간
    this.prev = e;
    return w;
  }
  // 커피는 갑자기 늘거나 줄지 않는다. 눈금이 튀면 적지 않고 기다렸다가, 다시 자리를 잡으면 무슨 일이었는지 가려 커피만 이어서 센다
  // 컵에 손이 닿아도, 컵을 늦게 올려도, 도중에 저울의 영점을 눌러도 된다. 컵을 들면 gone에 그때를 적어 둔다
  level(e, w, old) {
    if (w == null) return null;
    const { data: d, win } = this,
      first = this.had == null,
      had = this.had ?? 0,
      gap = e - this.at,
      raw = w + this.w0;
    win.push([e, raw]);
    while (e - win[0][0] > 0.55) win.shift();
    // 그사이 늘 수 있는 만큼. 신호가 끊겼다 돌아왔으면 넉넉하게 본다
    const room = first
        ? this.origin === 'ready'
          ? 50
          : 15
        : gap > 0.35 && !this.jump
          ? 2 + (2 + this.top) * gap * 1.2
          : 1.5 + (2 + this.rate) * gap,
      fits = (x, down) => x > this.best - down && x < had + room;
    if (this.jump || !fits(w, first ? 3 : 1.5)) {
      if (!this.jump) win.splice(0, win.length - 1); // 튄 뒤의 눈금만 본다
      const pre = had + this.w0,
        j = (this.jump = this.jump || { from: e, t: null, up: raw > pre, hi: raw, lo: raw, tl: e }),
        off = w < -12;
      if (off && this.gone == null) {
        this.gone = e;
        this.hop(e, 1.2);
      }
      if (raw > j.hi) j.hi = raw;
      if (raw < j.lo) {
        j.lo = raw;
        j.tl = e;
      }
      const n = win.length >> 1,
        a = n && mid(win.slice(0, n).map(x => x[1])),
        z = n && mid(win.slice(-n).map(x => x[1]));
      if (!n || e - win[0][0] < 0.35 || Math.abs(raw - z) > 1 || a - z > 0.6 || z - a > 0.6 + Math.max(5, this.rate + 1) * 0.3) {
        j.t = null;
        return null;
      } // 아직 움직이는 중
      if (j.t == null) {
        j.t = e;
        j.raw = z;
      }
      const back = this.bases.find(b => raw - b > had - 1 && raw - b < had + 1.5 + (2 + this.top) * (e - j.from)),
        rose = raw - j.raw,
        base = this.w0;
      // 튄 쪽과 반대로 되돌아왔는지. 되돌아오지 않았으면 얹힌 것이 아직 그대로다
      const turned = j.up ? raw < j.hi - 0.4 * (j.hi - pre) : raw - this.rate * (e - j.tl) > j.lo + 0.4 * (pre - j.lo);
      if (turned && fits(w, 0.7)) {
        /* 손을 떼어 제자리로 왔거나, 들었던 컵을 다시 올렸다 */
      } else if (back != null)
        this.w0 = back; // 앞의 눈금으로 돌아왔다
      else if (!off && w < had && this.hop(e, 5, had - w)) {
        /* 살짝 얹혔던 손을 뗐다. 그동안 는 것은 커피가 아니다 */
      } else if (e - j.t < 0.7) return null;
      else if (!off)
        this.w0 = raw - had - ((this.rate + Math.min(6, Math.max(0, rose / (e - j.t)))) / 2) * gap; // 손이나 물건이 얹혔다. 그동안에도 커피는 내린다
      else if (rose > 3 && Math.abs(j.raw) < 8)
        this.w0 = -had; // 컵을 든 것이 아니라 영점을 눌렀다. 0에서 다시 커피가 는다
      else if (raw > this.empty + 15 && rose < 3)
        this.w0 = raw - had; // 들어낸 자리에 다른 컵을 올렸다
      else {
        this.empty = Math.min(this.empty, raw);
        return null;
      }
      if (this.w0 !== base) this.bases.push(base);
      w = raw - this.w0;
      this.jump = null;
      this.shy = e + 1; // 눈금이 튄 뒤 잠깐은 저울이 알려 주는 유량도 믿지 않는다
    }
    let i = d.t.length - 1;
    while (i > 0 && (d.w[i] == null || e - d.t[i] < 1)) i--;
    if (i >= 0 && d.w[i] != null) this.rate = Math.max(0, (w - d.w[i]) / Math.max(1, e - d.t[i])); // 지난 1초의 유량
    this.top = Math.max(this.top, this.rate);
    this.best = Math.max(this.best, w);
    this.gone = null;
    this.empty = Infinity;
    this.had = w;
    this.at = e - Math.min(1, old);
    this.log.push([e, this.rate]);
    return w; // 신호가 잠깐 멈춰 있었으면 그만큼은 끊긴 것으로 본다
  }
  // 지난 span초 안에 커피답지 않게 훌쩍 는 자리가 있으면 거기서부터 지운다. 손이 살짝 닿아 는 것이다. drop: 그 뒤에 줄어든 양
  hop(e, span, drop = 0) {
    const { t, w } = this.data,
      ok = w.map((x, i) => i).filter(i => w[i] != null && e - t[i] < span + 2),
      back = (k, sec) => {
        let i = k;
        while (i > 0 && t[ok[k]] - t[ok[i]] < sec) i--;
        return i;
      };
    for (let k = 1; k < ok.length; k++) {
      if (e - t[ok[k]] > span) continue;
      const i = back(k, 0.4),
        h = back(i, 1),
        rose = w[ok[k]] - w[ok[i]],
        sec = t[ok[k]] - t[ok[i]],
        flow = t[ok[i]] > t[ok[h]] ? Math.max(0, (w[ok[i]] - w[ok[h]]) / (t[ok[i]] - t[ok[h]])) : 0;
      if (rose < 1 + ((sec > 0.6 ? Math.max(flow, this.top) : flow) + 1) * sec || rose < drop * 0.6) continue; // 신호가 끊긴 사이에 는 것은 가장 빠르던 유량으로 견준다
      for (let j = ok[i] + 1; j < w.length; j++) w[j] = null;
      this.had = w[ok[i]];
      this.at = t[ok[i]];
      this.best = Math.max(0, ...w.filter(x => x != null));
      return true;
    }
    return false;
  }
  // 지난 sec초 동안의 유량
  gain(e, sec) {
    const { t, w } = this.data;
    let i = t.length - 1;
    while (i >= 0 && (w[i] == null || e - t[i] < sec)) i--;
    return i < 0 ? Infinity : (this.had - w[i]) / (e - t[i]);
  }
  // 물을 채우다 잠깐 건드린 뒤 제대로 누르면, 제대로 누르기 시작한 때부터 다시 센다
  again() {
    const d = this.data,
      a = Math.max(
        0,
        d.t.findIndex(t => t >= this.slack),
      ),
      cut = a + onset(d.t.slice(a).map((t, i) => ({ t, p: d.p[a + i] ?? 0 }))),
      shift = d.t[cut];
    for (const k of ['p', 'f', 'w']) d[k].splice(0, cut);
    d.t = d.t.slice(cut).map(t => t - shift);
    this.t0 += shift;
    this.max = Math.max(...d.p.map(p => p ?? 0));
    this.prev = d.t[d.t.length - 1];
    this.hit = 0;
    this.slack = this.cut = null;
    this.best = Math.max(0, ...d.w.filter(x => x != null));
    this.at -= shift;
    this.shy -= shift;
    if (this.gone != null) this.gone -= shift;
    for (const l of [this.win, this.log]) for (const x of l) x[0] -= shift;
    if (this.jump) {
      this.jump.from -= shift;
      this.jump.tl -= shift;
      if (this.jump.t != null) this.jump.t -= shift;
    }
  }

  add(t, s, goal) {
    const e = t - this.t0,
      w = this.put(e, s),
      got = this.had,
      up = this.gone != null; // got: 지금까지 받은 양. 저울 신호가 잠깐 끊겨도 안다
    if (this.mode === 'settle') {
      if (up) return 'done';
      // 받을 만큼 받은 뒤에 다시 누르는 것은 남은 물을 빼는 것이다
      if (!this.manual && s.p != null && s.p >= this.base + 1.5 && !(got >= goal * 0.9)) {
        this.mode = 'run';
        this.fell = this.off = this.endT = null;
        return 'more';
      }
      const d = this.data,
        back =
          d.w[
            Math.max(
              0,
              d.t.findIndex(x => x >= e - 1),
            )
          ],
        drips = w != null && back != null && w - back > 0.2;
      return t >= this.until && ((!drips && !this.jump) || t >= this.until + 4) ? 'done' : null; // 아직 떨어지거나 컵을 잡고 있으면 조금 더 기다린다
    }
    const press = s.p != null,
      low = press && s.p < this.base + 0.45,
      cut = press && e - (this.seen ?? e) > 0.5,
      at = cut ? (e + this.seen) / 2 : e;
    if (cut) this.cut = { e, p: this.felt };
    if (press) {
      this.seen = e;
      this.felt = s.p;
    } // at: 압력 신호가 끊긴 사이에 놓았으면 그 가운데쯤
    if (low) {
      this.dip = this.slack == null ? s.p : Math.min(this.dip, s.p);
      this.slack = this.slack ?? at;
    } else if (press && this.slack != null) {
      if (this.touched && e - this.slack > 0.5 && this.dip < this.base + 0.25) {
        this.again();
        return 'start';
      }
      this.slack = null;
    }
    // 커피가 아직 거의 나오지 않았으면 적시고 쉬는 중이거나, 물을 채우다 건드린 것이다. 오래 눌렀는데도 무게가 없으면 컵이 저울에 없는 것
    const soft = this.max < this.base + 4,
      weak = this.max < this.base + 2.5,
      dry = got == null ? soft : (got < 3 && (weak || this.hit < 12)) || (got < 10 && soft),
      rested = this.slack == null ? 0 : e - this.slack;
    if (low && dry) {
      if (rested <= (this.touched ? 5 : 20)) return null;
      if (weak) {
        if (this.origin === 'ready') this.ready(t);
        else this.idle();
        return 'false';
      }
      this.stop(t, this.slack);
      return 'stop';
    }
    // 레버를 놓은 때를 찾는다. 놓아도 레버 무게로 압력이 조금 남고 커피가 계속 떨어질 수 있어, 뚝 떨어진 뒤 오르지 않으면 놓은 것으로 본다
    if (press) {
      const d = this.data;
      let top = this.cut && e - this.cut.e < 2.5 ? this.cut.p : 0;
      for (let i = d.t.length - 1; i >= 0 && e - d.t[i] < 2.5; i--) top = Math.max(top, d.p[i] ?? 0);
      if (s.p >= this.base + 1.5) this.off = null;
      else if (!dry && s.p - this.base < (top - this.base) * 0.5) this.off = this.off ?? at;
    }
    // 서서히 풀었으면 압력이 거의 없고 커피도 멈춘 때
    this.fell = press && (got == null ? !soft : got > 5) && s.p < this.max * 0.3 ? (this.fell ?? e) : null;
    let since = this.off ?? (low ? this.slack : null);
    if (since == null && this.fell != null && e - this.fell > (got == null ? 4 : 2) && (up || got == null || this.gain(e, 2) < 0.25))
      since = this.fell;
    // 압력계가 없으면 커피가 멈춘 때나 컵을 든 때. 멈추기 전에 유량이 꺾인 자리를 놓은 때로 본다
    if (since == null && !press && e - (this.seen ?? -9) > 2) {
      if (up) since = this.gone;
      else if (w != null && got > goal * 0.6 && this.gain(e, 2.5) < Math.max(0.25, this.top * 0.15)) {
        const l = this.log.filter(x => e - x[0] < 7),
          top = Math.max(...l.map(x => x[1])),
          k = l.findLastIndex(x => x[1] >= top * 0.6);
        since = l[k][0] - 0.5;
      }
      if (this.seen == null && got != null && got < 5 && e > 15 && this.gain(e, 10) < 0.1) {
        this.ready(t);
        return 'false';
      } // 물을 채우다 몇 방울 떨어진 것이었다
    }
    if (since != null && e > 8 && e - since > (low ? 0.6 : up && !press ? 3 : 2)) {
      this.stop(t, up ? Math.min(since, this.gone) : since);
      return 'stop';
    } // 놓기 전에 컵을 뺐으면 그때까지
    if (e > 120) {
      this.stop(t, e);
      return 'stop';
    }
    return null;
  }
  // 물을 채우다 잠깐 건드린 정도인지
  get touched() {
    return this.max < this.base + 1 || this.hit < 1.5 || (this.max < this.base + 2 && this.hit < 3);
  }
  // 끝. 마지막 방울을 몇 초 더 받고, 그사이 다시 누르면 이어서 적는다
  stop(t, endT = t - this.t0, manual = false) {
    this.mode = 'settle';
    this.endT = endT;
    this.manual = manual;
    this.calm = false;
    this.until = t + (this.had != null ? 3 : manual ? 0 : 1.5);
  }
  // 적을 만한 추출이었는지. 압력계도 저울도 없이 시간만 잰 것은 직접 시작한 것이니 그대로 적는다
  get worth() {
    const d = this.data;
    return (
      !!d &&
      d.t.length > 1 &&
      d.t[d.t.length - 1] > 5 &&
      (this.max >= this.base + 2.5 || d.w.some(w => w > 5) || [...d.p, ...d.w].every(x => x == null))
    );
  }

  // 지금 실제로 하고 있는 동작: 적시기, 가압, 유지
  doing(s) {
    if (this.held) return 'hold';
    if (s.p == null) return this.had > 1 ? 'hold' : 'pi';
    if (this.max < 3) return 'pi';
    const d = this.data,
      e = d.t[d.t.length - 1];
    let i = d.t.length - 1;
    while (i > 0 && e - d.t[i] < 1) i--;
    if (e > 2 && d.p[i] != null && s.p - d.p[i] < 0.35) this.held = true;
    return this.held ? 'hold' : 'ramp';
  }
  // 지금까지 받은 커피. 눈금이 튀는 동안에는 튀기 전의 값
  have(s) {
    return s.w == null ? null : this.mode === 'run' || this.mode === 'settle' ? (this.had ?? 0) : this.net(s.w);
  }
  // 레버를 풀 때까지 남은 양. drip은 신호를 준 뒤에도 더 떨어지는 양
  left(s, goal, drip) {
    return s.w == null ? null : goal - this.have(s) - drip - this.rate * 0.3;
  }
  mark(s) {
    this.cue = { e: this.data.t[this.data.t.length - 1], w: this.have(s), f: this.rate };
  }

  // 저장할 값. finalW는 마지막 방울까지 받은 무게, drip은 신호를 준 뒤 더 나온 양(배운 값)
  result() {
    const d = this.data,
      end = this.endT ?? d.t[d.t.length - 1],
      keep = [];
    let i = -1,
      last = -1;
    d.t.forEach((t, j) => {
      if (t <= end + 0.001 && d.w[j] != null) i = j;
      if (last < 0 || t - last >= 0.18) {
        keep.push(j);
        last = t;
      }
    });
    // 끝날 때 저울 신호가 끊겨 있었고 끝내 돌아오지 않았으면 모르는 것으로 둔다. 컵을 뺀 것이면 그때까지의 무게
    const gap = i < 0 ? 0 : end - d.t[i],
      tail = d.w.filter((w, j) => w != null && j >= i && (gap <= 2 || d.t[j] > end));
    let finalW = tail.length ? Math.max(...tail) : this.gone != null && i >= 0 ? d.w[i] : null;
    if (!(finalW >= 2)) finalW = null;
    if (finalW != null && this.gone != null) finalW += this.rate * Math.min(3, Math.max(0, this.gone - this.at)) * (this.gone > end + 0.5 ? 0.4 : 1); // 컵을 잡고 들 때까지 더 받은 만큼
    const pick = (k, f) => keep.map(j => (d[k][j] == null ? null : f(d[k][j])));
    let drip = null;
    const c = this.cue;
    if (c && finalW != null) {
      let off = d.t.findIndex((t, j) => t > c.e && d.p[j] != null && d.p[j] < this.max * 0.6);
      off = off < 0 ? end : d.t[off];
      if (off - c.e <= 3) drip = Math.max(0, Math.min(6, finalW - c.w - c.f * 0.3));
    }
    return {
      data: { t: pick('t', r1), p: pick('p', r2), f: pick('f', r2), w: pick('w', r1) },
      endT: r1(end),
      finalW: finalW == null ? null : r1(finalW),
      drip,
    };
  }
}
