// 추출 한 번을 적는다. 언제 누르기 시작했고 언제 끝났는지 압력과 무게로 알아낸다. 화면과 블루투스를 모르는 순수한 계산.
// mode: idle(쉬는 중) · tare(영점 잡는 중) · ready(레버를 기다림) · run(추출 중) · settle(마지막 방울 받는 중)
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const KEEP = 20; // 누르기 전의 압력을 기억해 두는 시간(초)

// 압력이 기준을 넘은 순간에서 거슬러 올라가, 쉬지 않고 오르기 시작한 자리를 찾는다. list는 { t, p } 순서대로
// 물을 채우거나 레버를 얹어 살짝 눌린 채 멈춰 있던 시간은 세지 않는다
export function onset(list) {
  let j = list.length - 1; if (j < 0) return 0;
  const rest = Math.min(...list.map(x => x.p));
  while (j > 0 && list[j].p > rest + 0.08) {
    let k = j; while (k > 0 && list[j].t - list[k].t < 0.8) k--;
    if (list[j].t - list[k].t >= 0.8 && list[j].p - list[k].p < 0.04 || list[j].t - list[j - 1].t > 1.5) break; // 신호가 끊겼던 자리도 넘어가지 않는다
    j--;
  }
  return j;
}

export class Recorder {
  constructor() { this.past = []; this.calm = true; this.idle(); }
  idle() { this.mode = 'idle'; this.data = null; this.w0 = 0; this.hard = null; }
  drop() { this.idle(); this.calm = false; } // 그만두기. 압력이 한 번 빠질 때까지는 다시 시작하지 않는다
  zero() { this.idle(); this.mode = 'tare'; }
  ready(t) { this.idle(); this.mode = 'ready'; this.from = t; this.drip = null; }

  // 아무도 누르지 않을 때의 압력. 압력계가 0에 딱 서지 않아도 되게 한다
  get rest() { return this.past.length ? Math.min(1, Math.max(0, Math.min(...this.past.map(x => x.p)))) : 0; }
  // 저울 눈금에서 컵 무게를 뺀 값
  net(w) { return w == null ? null : w - this.w0; }
  sec(t) { return this.mode === 'run' ? t - this.t0 : this.mode === 'settle' ? this.endT : 0; }

  // 0.1초마다 지금 값을 넣는다. s: {p, f, w}, 신호가 없으면 null. 일어난 일이 있으면 이름을 돌려준다
  // caught(준비 전인데 추출이 시작됨) · start · false(잘못 시작함) · stop · more(놓았다가 다시 누름) · done
  feed(t, s, { auto = true, goal = 42 } = {}) {
    const rest = this.rest, fresh = s.p != null && this.past.length < 5; // 방금 연결돼 쉴 때의 압력을 아직 모른다
    if (s.p != null) { this.past.push({ t, p: s.p, f: s.f, w: s.w }); while (t - this.past[0].t > KEEP) this.past.shift(); }
    if (this.mode === 'run' || this.mode === 'settle') return this.add(t, s, goal);
    if (fresh) return null;
    if (this.mode === 'idle') {
      if (s.p != null && s.p < rest + 0.5) this.calm = true; // 앞 샷의 압력이 다 빠졌다
      this.hard = this.calm && s.p != null && s.p >= rest + 1 ? this.hard ?? t : null;
      return auto && this.hard != null && t - this.hard >= 0.5 ? 'caught' : null;
    }
    if (this.mode !== 'ready' || !auto) return null;
    if (s.p != null) { this.drip = null; if (s.p < Math.max(0.5, rest + 0.4)) return null; this.begin(t); return 'start'; }
    // 압력계가 없으면 커피가 떨어지는 것으로 안다. 컵을 올린 것처럼 갑자기 무거워진 것은 세지 않는다
    if (s.w == null || s.w <= 0.8 || s.w > 8) this.drip = null; else this.drip = this.drip ?? t;
    if (this.drip == null || t - this.drip < 0.6 || !(s.f > 0.2)) return null;
    this.begin(this.drip, false); return 'start';
  }

  // 추출 시작. 압력을 알면 실제로 누르기 시작한 때부터 센다
  begin(t, back = true) {
    const was = this.mode, list = back ? this.past : [], i = list.length ? onset(list) : -1, rest = this.rest;
    this.origin = was; this.mode = 'run'; this.base = rest; this.t0 = i < 0 ? t : list[i].t;
    this.w0 = was === 'idle' && i >= 0 ? list[i].w ?? 0 : 0; // 준비 없이 시작했으면 그때 올라가 있던 무게가 컵이다
    this.data = { t: [], p: [], f: [], w: [] }; this.max = this.hit = this.prev = 0; this.held = false; this.quiet = this.slack = this.fell = this.cue = this.endT = null; this.manual = false;
    // 영점을 잡기 전의 무게는 컵 무게라서 커피가 아니다
    for (const x of i < 0 ? [] : list.slice(i)) { const old = was === 'ready' && x.t < this.from; this.put(x.t - this.t0, { p: x.p, f: old && x.f != null ? 0 : x.f, w: old && x.w != null ? 0 : x.w }); }
  }
  put(e, s) { const d = this.data; d.t.push(e); d.p.push(s.p); d.f.push(s.f); d.w.push(this.net(s.w)); if (s.p != null) this.max = Math.max(this.max, s.p); }
  // 물을 채우다 잠깐 건드린 뒤 제대로 누르면, 제대로 누르기 시작한 때부터 다시 센다
  again() {
    const d = this.data, a = Math.max(0, d.t.findIndex(t => t >= this.slack)), cut = a + onset(d.t.slice(a).map((t, i) => ({ t, p: d.p[a + i] ?? 0 }))), shift = d.t[cut];
    for (const k of ['p', 'f', 'w']) d[k].splice(0, cut); d.t = d.t.slice(cut).map(t => t - shift); this.t0 += shift; this.max = Math.max(...d.p.map(p => p ?? 0)); this.prev = d.t[d.t.length - 1]; this.hit = 0; this.slack = null;
  }

  add(t, s, goal) {
    const e = t - this.t0, w = this.net(s.w); this.put(e, s);
    if (this.mode === 'settle') {
      if (this.wEnd > 5 && w != null && w < this.wEnd * 0.5) { this.trim(); return 'done'; } // 컵을 들었다
      if (!this.manual && s.p != null && s.p >= this.base + 1.5) { this.mode = 'run'; this.quiet = this.fell = this.endT = null; return 'more'; }
      const d = this.data, back = d.w[Math.max(0, d.t.findIndex(x => x >= e - 1))], drips = w != null && back != null && w - back > 0.2;
      return t >= this.until && (!drips || t >= this.until + 4) ? 'done' : null;
    }
    const press = s.p != null, low = press && s.p < this.base + 0.45; if (press && !low) this.hit += Math.min(0.5, e - this.prev); this.prev = e;
    if (low) { this.dip = this.slack == null ? s.p : Math.min(this.dip, s.p); this.slack = this.slack ?? e; }
    else if (press && this.slack != null) { if (this.touched && e - this.slack > 0.5 && this.dip < this.base + 0.25) { this.again(); return 'start'; } this.slack = null; }
    // 커피가 아직 나오지 않았으면 적시고 쉬는 중이거나, 물을 채우다 건드린 것이다. 오래 눌렀는데도 무게가 없으면 컵이 저울에 없는 것
    const weak = this.max < this.base + 2.5, dry = w == null ? weak : w < 3 && (weak || this.hit < 12), rested = this.slack == null ? 0 : e - this.slack;
    if (low && dry) { if (rested <= (this.touched ? 5 : 20)) return null; if (weak) { if (this.origin === 'ready') this.ready(t); else this.idle(); return 'false'; } this.stop(t, this.slack); return 'stop'; }
    // 레버를 놓은 때를 찾는다. 놓아도 압력이 조금 남는 때가 있어, 많이 떨어지고 커피도 멈췄으면 놓은 것으로 본다. 압력계가 없으면 커피가 멈춘 것으로 안다
    const still = w != null && s.f < 0.2; this.fell = press && w > 5 && s.p < this.max * 0.3 ? this.fell ?? e : null; this.quiet = !press && w > goal * 0.6 && still ? this.quiet ?? e : null;
    const since = low ? this.slack : still && this.fell != null ? this.fell : this.quiet;
    if (since != null && e > 8 && e - since > (low ? 0.6 : 2)) { this.stop(t, since); return 'stop'; }
    if (e > 120) { this.stop(t, e); return 'stop'; }
    return null;
  }
  // 컵을 든 뒤의 눈금과, 들려고 손을 댄 동안의 눈금은 커피가 아니다
  trim() {
    const d = this.data, i = d.t.findIndex((t, j) => t > this.endT && d.w[j] != null && d.w[j] < this.wEnd - 3); if (i < 0) return;
    const from = d.t[i] - 0.4, n = Math.max(1, d.t.findLastIndex(t => t <= Math.max(this.endT, from)) + 1);
    for (const k of ['t', 'p', 'f', 'w']) d[k].length = n; d.t.forEach((t, j) => { if (t > from) d.w[j] = null; });
  }
  // 물을 채우다 잠깐 건드린 정도인지
  get touched() { return this.max < this.base + 1 || this.hit < 1.5; }
  stop(t, endT = t - this.t0, manual = false) {
    const d = this.data; let i = d.w.length - 1; while (i >= 0 && (d.w[i] == null || d.t[i] > endT + 0.001)) i--; // 끝났을 때의 무게. 그새 컵을 들었어도 알 수 있게
    this.mode = 'settle'; this.endT = endT; this.manual = manual; this.calm = false; this.wEnd = i < 0 ? null : d.w[i]; this.until = t + (i < 0 ? 0 : 3);
  }
  // 적을 만한 추출이었는지
  get worth() { const d = this.data; return !!d && d.t.length > 1 && d.t[d.t.length - 1] > 5 && (this.max >= this.base + 2.5 || d.w.some(w => w > 5)); }

  // 지금 실제로 하고 있는 동작: 적시기, 가압, 유지
  doing(s) {
    if (this.held) return 'hold';
    if (s.p == null) return this.net(s.w) > 1 ? 'hold' : 'pi';
    if (this.max < 3) return 'pi';
    const d = this.data, e = d.t[d.t.length - 1]; let i = d.t.length - 1; while (i > 0 && e - d.t[i] < 1) i--;
    if (e > 2 && d.p[i] != null && s.p - d.p[i] < 0.35) this.held = true;
    return this.held ? 'hold' : 'ramp';
  }
  // 레버를 풀 때까지 남은 양. drip은 신호를 준 뒤에도 더 떨어지는 양
  left(s, goal, drip) { return s.w == null ? null : goal - this.net(s.w) - drip - (s.f || 0) * 0.3; }
  mark(s) { this.cue = { e: this.data.t[this.data.t.length - 1], w: this.net(s.w), f: s.f || 0 }; }

  // 저장할 값. finalW는 마지막 방울까지 받은 무게, drip은 신호를 준 뒤 더 나온 양(배운 값)
  result() {
    const d = this.data, end = this.endT ?? d.t[d.t.length - 1], keep = []; let i = -1, last = -1;
    d.t.forEach((t, j) => { if (t <= end + 0.001 && d.w[j] != null) i = j; if (last < 0 || t - last >= 0.18) { keep.push(j); last = t; } });
    // 끝날 때 저울 신호가 끊겨 있었으면, 그사이 늘었을 만큼은 받아들인다
    const from = i < 0 ? null : d.w[i], gap = i < 0 ? 0 : end - d.t[i], tail = from == null ? [] : d.w.filter((w, j) => w != null && j >= i && (gap <= 2 || d.t[j] > end) && w >= from - 1 && w <= from + 8 + gap * 4);
    let finalW = tail.length ? Math.max(...tail) : null; if (!(finalW >= 2)) finalW = null;
    const pick = (k, f) => keep.map(j => (d[k][j] == null ? null : f(d[k][j])));
    let drip = null; const c = this.cue;
    if (c && finalW != null) { let off = d.t.findIndex((t, j) => t > c.e && d.p[j] != null && d.p[j] < this.max * 0.6); off = off < 0 ? end : d.t[off]; if (off - c.e <= 3) drip = Math.max(0, Math.min(6, finalW - c.w - c.f * 0.3)); }
    return { data: { t: pick('t', r1), p: pick('p', r2), f: pick('f', r2), w: pick('w', r1) }, endT: r1(end), finalW: finalW == null ? null : r1(finalW), drip };
  }
}
