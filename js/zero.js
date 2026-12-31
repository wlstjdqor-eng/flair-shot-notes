// 앱의 0. 저울은 영점 명령을 듣고 제 눈금을 0으로 돌리기까지 조금 걸리고, 그사이에도 원두는 부어진다.
// 그래서 앱은 청한 순간의 눈금을 바로 0으로 삼고, 저울이 뒤늦게 0으로 돌아가면 그만큼 옮겨 무게가 끊기지 않게 한다.
// 저울이 명령을 듣지 않아도 앱의 무게는 맞는다. 화면과 블루투스를 모르는 순수한 계산.
const SOON = 1.5,
  LATE = 4; // 이 안에 0으로 가면 저울이 명령을 들은 것으로 본다(초). 늦은 것은 한 번에 0이 됐을 때만
const near = (a, b) => Math.abs(a) < Math.abs(b) - Math.max(1, Math.abs(b) * 0.06); // a가 b보다 뚜렷이 0에 가깝다

export class Zero {
  // missed: 저울이 명령을 듣지 않는다. rough: 물건을 올리거나 내리는 도중에 0이 되어 무게가 어긋났을 수 있다
  // quick: 눈금이 스르르가 아니라 한 번에 0이 되는 저울인 것을 보았다. 그때는 서서히 줄어드는 것은 물건을 내리는 것이다
  constructor(quick = false) {
    this.at = this.late = 0;
    this.w = null;
    this.quick = quick;
    this.missed = this.rough = this.heard = false;
    this.list = [];
    this.due = this.fall = this.was = this.past = null;
  }
  // 지금 올라간 만큼을 0으로 삼는다
  set() {
    if (this.w != null) {
      this.at += this.w;
      this.w = 0;
    }
  }
  // 저울에 영점 명령을 보내기 바로 앞에 부른다. 눈금이 이미 0 가까이면 보낼 것 없다(false). 뒤늦게 0이 되면서 그사이 올린 것까지 지울 수 있다
  expect(t) {
    if (!this.list.length || Math.abs(this.list[this.list.length - 1][1]) <= 1) return false;
    this.due = { t, left: this.due && t - this.due.t < SOON ? this.due.left + 1 : 1 };
    return true; // bottom: 청했을 때 빈 저울이면 나올 눈금
  }
  // 듣는 저울인데 청한 영점이 언제 잡혔는지 알아채지 못했다
  lost(t) {
    return this.heard && !!this.due && t - this.due.t > 1;
  }
  // 다시 연결됐다. 저울을 껐다 켰으면 눈금의 기준이 바뀌어 있다
  relink() {
    this.was = this.list.length ? this.list[this.list.length - 1][1] : null;
    this.list = [];
    this.due = this.fall = this.past = null;
  }

  // raw: 저울이 보낸 눈금, bare: 빈 저울일 때의 무게(알면). 앱의 0에서 잰 무게를 돌려준다. 저울이 0으로 돌아가는 동안에는 그 앞의 무게에 머문다
  feed(t, raw, bare = null) {
    if (raw == null) return null;
    if (this.was !== null) {
      this.moved = Math.abs(raw - this.was) > 1.5;
      if (this.moved) this.at = 0;
      this.was = null;
    }
    const { list, due, fall } = this,
      last = list[list.length - 1],
      bottom = bare == null ? null : bare + this.at;
    list.push([t, raw]);
    while (t - list[0][0] > Math.max(0.6, 4.6 * Math.min(0.3, (list[1] || [t])[0] - list[0][0]))) list.shift(); // 뜸하게 보내는 저울이어도 다섯 개쯤은 두고 본다
    if (fall && fall.press) {
      if (Math.abs(raw) <= 2) this.land();
      this.fall = null;
      return (this.w = raw - this.at);
    } // 0에 머물러야 한다. 지나가던 것이면 아니다
    const p = this.past;
    if (p && t - p.now > 2.5) this.past = null;
    else if (p && Math.abs(raw - p.bottom) <= 1 && Math.abs(last[1] - p.bottom) <= 1 && bottom != null && Math.abs(bottom - p.bottom) > 5) {
      this.at = p.at;
      this.due = { t: p.t, left: 1, bottom: p.bottom };
      this.fall = this.past = null;
      this.rough = true;
      return (this.w = raw - this.at);
    } // 예전 0에서의 빈 저울 눈금에 그대로 멈췄다. 0이 된 줄 알았던 것은 지나가던 것이다
    if (!due) {
      // 가만히 있던 눈금이 한 번에 0이 됐는데 저울이 비어도 0이 아닌 때라면, 누가 저울의 영점을 누른 것이다
      const l = list.slice(-4, -1).map(x => x[1]);
      if (
        bare != null &&
        Math.abs(bare + this.at) > 5 &&
        Math.abs(raw) <= 0.3 &&
        l.length > 2 &&
        Math.min(...l.map(Math.abs)) >= 3 &&
        Math.max(...l) - Math.min(...l) <= 0.3
      ) {
        this.fall = { press: true, from: last[1] };
        return this.w;
      }
      return (this.w = raw - this.at);
    }
    if (due.bottom === undefined) due.bottom = bottom;
    const edge = fall ? null : this.brink(t),
      flip = fall ? null : this.flip(edge.rough);
    if (flip != null) {
      this.fall = { from: flip, path: [], rough: true };
      this.land();
    } else if (!fall) {
      if (last && t - last[0] > 0.5 && near(raw, last[1]) && Math.abs(raw) < 45) {
        this.fall = { from: last[1], path: [] };
        this.land();
      } // 신호가 끊긴 사이에 0이 됐다
      else if (
        last &&
        near(raw, last[1]) &&
        !(this.quick && Math.abs(raw) > Math.max(1.5, Math.abs(last[1]) * 0.15)) &&
        (t - due.t <= SOON || (Math.abs(raw) <= 1.5 && !this.missed))
      ) {
        this.fall = { t, path: [last[1], raw], ...edge };
        if (this.fall.rough) {
          if (this.quick) this.fall = null;
        } else if (Math.abs(raw) <= Math.max(0.3, Math.min(2.5, Math.abs(last[1]) * 0.02)) && Math.abs(last[1]) >= 20) {
          this.quick = true;
          this.land();
        } // 옮기는 도중에 0을 지난 것은 우연일 때가 훨씬 많다
      } else if (due.bottom != null && bottom != null && (Math.max(raw, last[1]) < due.bottom - 5 || Math.abs(bottom - due.bottom) > 3)) {
        this.heard = this.rough = true;
        this.late = 0;
        this.missed = false;
        if (--due.left < 1) this.due = null;
        else due.bottom = undefined; // 빈 저울의 눈금이 달라졌으니 모르는 사이에 0이 됐다
      } else if (t - due.t > LATE) {
        this.due = null;
        this.quick = false;
        this.missed = ++this.late > (this.heard ? 1 : 0);
      }
    } else {
      const { path, from, rough } = fall,
        n = path.length,
        now = Math.abs(path[n - 1]),
        step = now - Math.abs(raw),
        was = Math.abs(path[n - 2]) - now,
        all = Math.abs(rough ? path[n - 2] : from);
      if (step > Math.max(0.3, now * 0.05) && raw * path[n - 1] >= 0 && t - fall.t < 1.2)
        path.push(raw); // 아직 0으로 가는 중
      // 0 가까이에 멈췄거나, 느려지며 거의 다 와서 다른 물건이 올라왔거나, 올리던 중에 뚝 떨어졌다
      else if (
        (Math.abs(raw) <= 1.5 + 12 * (t - fall.t) && Math.abs(raw) < all * 0.4) ||
        (n > 2 && ((now <= 1.5 && was < 3) || (now < Math.abs(from) * 0.1 && was < (Math.abs(path[n - 3]) - Math.abs(path[n - 2])) * 0.7))) ||
        (rough && now < all * 0.15 && raw * path[n - 1] > 0)
      )
        this.land();
      else {
        this.rough = now < Math.abs(from) * 0.6;
        this.fall = null;
      } // 물건을 치웠거나 올린 것
    }
    return (this.w = (this.fall ? this.fall.hold : raw) - this.at);
  }
  // 물건을 옮기는 도중에 눈금이 거꾸로 0 쪽으로 튀었으면 그때 저울이 0이 된 것이다. 그때 올라가 있던 만큼을 앞뒤의 빠르기로 어림한다
  flip(rough) {
    const [z, a, b, c] = this.list.slice(-4).map(x => x[1]);
    if (c == null) return null;
    const s = b - a,
      j = c - b,
      r = s * (a - z) > 0 ? Math.max(0.2, Math.min(1, s / (a - z))) : 0.5;
    if (
      rough &&
      Math.abs(j) >= 12 &&
      ((s < 0 && j > 0) || Math.abs(j) > Math.abs(s) * 8) &&
      Math.abs(c) < Math.abs(b) * 0.5 &&
      (Math.abs(c) <= 0.5 || (c * s > 0 && Math.abs(c) <= Math.abs(s) * 1.2))
    )
      return b + s * r - c;
    return Math.abs(s) > 5 &&
      Math.abs(a - z) > 0.4 &&
      (a - z) * (c - b) > 0 &&
      (c - b) * s < 0 &&
      Math.abs(c - b) >= 1.5 &&
      b * (c - b) >= 0 &&
      Math.abs(b) < Math.abs(a) * 0.5
      ? a + (a - z + c - b) / 2 - b
      : null;
  }
  // 돌아가기 직전의 무게. 가만히 있었거나 붓는 중이었으면 그 빠르기로 반 걸음 더 간다. rough: 물건을 옮기는 중이라 짐작일 뿐이다
  brink(t) {
    const span = Math.max(0.5, 3.6 * Math.min(0.3, (t - this.list[0][0]) / (this.list.length - 1))),
      l = this.list.slice(0, -1).filter(x => t - x[0] < span),
      n = l.length,
      [t1, last] = l[n - 1] || this.list[0];
    if (n < 3) return { from: last, hold: last, rough: false };
    const rates = [];
    for (let i = 1; i < n - 1; i++) rates.push((l[i][1] - l[i - 1][1]) / Math.max(0.05, l[i][0] - l[i - 1][0]));
    const rate = rates.sort((a, b) => a - b)[rates.length >> 1],
      [t0, prev] = l[n - 2],
      guess = prev + rate * (t1 - t0),
      half = Math.abs(rate) < 1 ? 0 : rate / 2;
    if (Math.abs(rate) >= 20 || (Math.abs(last - guess) > 3 && Math.abs(last) >= Math.abs(guess))) {
      let flat = null;
      for (let i = 2; i < n; i++) {
        const p = [l[i - 2][1], l[i - 1][1], l[i][1]];
        if (Math.max(...p) - Math.min(...p) <= 0.3) flat = p[1];
      }
      return { from: last, hold: last, rough: true, flat }; // flat: 옮기기 전에 멈춰 있던 무게
    }
    return !this.quick && Math.abs(last) < Math.abs(guess) - 0.4
      ? { from: prev + half * (t1 - t0), hold: prev, rough: false }
      : { from: last + half * Math.min(0.15, t - t1), hold: last, rough: false }; // 앞 눈금에서 이미 돌아가기 시작했으면 그 앞에서부터
  }
  land() {
    const { due, fall } = this;
    let { from } = fall;
    if (due && due.bottom != null && Math.abs(due.bottom) > 5)
      this.past = { now: this.list[this.list.length - 1][0], t: due.t, at: this.at, bottom: due.bottom };
    if (fall.rough) {
      // 뚝 떨어진 자리가 있으면 그때 저울이 0이 됐다. 스르르 갔으면 옮기기 전의 무게로 본다
      this.rough = true;
      let top = 0;
      fall.path.forEach((x, i) => {
        const d = i ? Math.abs(fall.path[i - 1]) - Math.abs(x) : 0;
        if (d > top) {
          top = d;
          from = fall.path[i - 1];
        }
      });
      if (fall.flat != null && top < Math.abs(fall.path[0]) * 0.6) from = fall.flat;
    }
    const at = this.at - from;
    this.at = Math.abs(at) < 0.25 ? 0 : at; // 청한 뒤 그대로였으면 저울의 0이 곧 앱의 0이다
    this.fall = null;
    if (due) {
      this.missed = false;
      this.heard = true;
      this.late = 0;
      if (--due.left < 1) this.due = null;
    }
  }
}
