// 핸드드립을 하는 손을 저울로 따라간다. 화면과 블루투스를 모르는 순수한 계산.
// off 저울이 비었다 → set 용기가 올라왔다, 커피를 기다린다 → ready 물을 기다린다 → wet 필터를 적신다 → run 붓는 중 → done 끝
// 필터는 저울 위에서 적시고, 물을 비워 다시 올린다. 그래서 드리퍼에 커피가 담긴 것을 보지 못했으면 처음 부은 물은 적시는 물로 본다.
// 비우지 않고 한참 뒤에 또 부으면 추출이었던 것이니, 처음 부은 때부터 이어서 센다
// 무엇을 올렸는지 묻지 않는다. 올라온 것은 0으로 삼고, 원두만큼 담기면 커피, 고르게 계속 늘면 물로 본다
const r1 = x => Math.round(x * 10) / 10;
const HEAVY = 250, // 서버와 드리퍼가 함께 올라가면 이보다 무겁다. 도징 컵은 가볍다
  LIFT = 25; // 이만큼 갑자기 줄면 드리퍼나 서버를 든 것이다

export class Pot {
  constructor() {
    this.reset();
  }
  // full: 앞에 내린 것이 아직 저울에 있다. 비운 뒤에 새로 시작한다
  reset(full = false) {
    this.step = 'off';
    this.full = full;
    this.beans = null;
    this.skipped = false;
    this.rinsed = this.loaded = false; // 필터를 적셨는지, 드리퍼에 커피가 담긴 것을 봤는지
    this.left = null; // 적신 물을 비운 줄 알았던 때의 기록
    this.bare = null; // 커피도 물도 없는 서버와 드리퍼의 무게
    this.base = 0;
    this.L = 0;
    this.win = [];
    this.low = null;
    this.clear();
  }
  clear() {
    this.t0 = this.endT = this.up = null;
    this.w = this.flow = this.i = 0;
    this.data = { t: [], w: [] };
    this.starts = [0];
    this.filled = this.rested = false;
    this.poured = 0;
    this.mark = 0;
    this.less = this.high = null;
    this.jar = null; // 저울이 흔들리는 동안
    this.extra = 0; // 도중에 얹힌 것의 무게
    this.froms = [0]; // 차례마다 붓기 시작할 때까지 부은 물
    this.auto = false;
    this.blind = false;
  }
  get net() {
    return Math.max(0, this.L - this.base);
  }
  sec(t) {
    return this.t0 == null ? 0 : (this.endT ?? t - this.t0);
  }
  // 원두를 재지 않고 넘어간다
  skip() {
    if (this.full) return void (this.full = false);
    this.skipped = true;
    if (this.step === 'set') this.step = 'ready';
    this.base = this.L;
    this.low = null;
  }
  // 손으로 시작한다. blind: 저울이 없다. 시간만 센다
  begin(t, stages, blind = false, from = null) {
    this.clear();
    this.stages = stages;
    this.step = 'run';
    this.blind = blind;
    this.sure = true; // 적시는 물이 아니라 추출인 것이 분명하다
    this.t0 = from ? from[0] : t;
    this.base = from ? from[1] : this.L;
    this.poured = t;
    if (from) for (const [at, L] of this.win) if (at >= this.t0) this.keep(at - this.t0, Math.max(0, L - this.base));
  }
  keep(s, w) {
    const { t, w: ws } = this.data;
    if (t.length && s - t.at(-1) < 0.45) return;
    t.push(r1(s));
    ws.push(w == null ? null : r1(w));
  }
  // L: 저울에 올라간 무게(신호가 없으면 null), still: 멈춰 있는지, plan: {dose, stages, end}
  // 일어난 일을 돌려준다. put 용기, beans 원두를 쟀다, start 붓기 시작, due 다음 물을 부을 때, fill 이번 물을 다 부었다, rinse 필터를 적신다, drop 적신 물을 비웠다, back 비운 것이 아니었다, undo 붓기 시작한 것이 아니었다, done 끝
  feed(t, L, still, plan) {
    if (this.step === 'done') return null;
    if (L != null) {
      this.L = L;
      this.win.push([t, L]);
      while (t - this.win[0][0] > 9) this.win.shift();
    }
    if (this.step === 'run') return this.watch(t, L, plan.end);
    if (this.step === 'wet') return L == null ? null : this.wet(t, L, still);
    if (L == null) return null;
    return this.prep(t, L, still, plan);
  }
  prep(t, L, still, { dose, stages, ice = 0 }) {
    const from = this.water(t, L, still, dose, stages[0].to);
    if (from) {
      const rinse = this.step !== 'off' && !this.rinsed && !this.loaded;
      this.begin(t, stages, false, from);
      this.auto = true;
      this.sure = !rinse;
      if (rinse) {
        this.step = 'wet';
        this.bare = this.base;
        this.w = Math.max(0, L - this.base);
        return 'rinse';
      }
      return 'start';
    }
    if (!still) return null;
    const net = L - this.base;
    if (L < 3) {
      const was = this.step;
      this.full = false;
      this.step = 'off';
      this.base = 0;
      return was === 'off' ? null : 'lift';
    }
    if (this.full) return null;
    // 물을 비우러 든 줄 알았는데 물이 그대로 담겨 돌아왔다. 가루를 적시며 흔든 것이니 이어 간다
    const { left } = this;
    if (left && t - left.t < 60 && left.w >= 40 && Math.abs(L - left.base - left.w) < 6) {
      Object.assign(this, left.was, { step: 'wet', up: null, jar: null, left: null, rinsed: false, base: L - left.w, poured: t });
      return 'back';
    }
    if (this.step === 'off' || net < -3) {
      // 비우고 다시 올렸는데 원두만큼 무거워졌으면 커피를 담아 온 것이다. 젖은 필터와 남은 물은 그보다 가볍다
      // 서버에 담아 온 얼음은 커피가 아니다
      const more = this.bare == null ? 0 : L - this.bare,
        bed = ice && more > ice * 0.7 ? more - ice : more;
      if (bed > dose * 0.8 && bed < dose * 3) this.loaded = true;
      return this.put(L);
    }
    if (net < dose * 0.4) return null;
    if (net > dose * 1.6) return this.put(L); // 서버 위에 드리퍼를 얹은 것처럼 하나 더 올렸다
    // 원두만큼 담겼다. 가벼운 용기면 갈기 전의 원두, 아니면 드리퍼에 담은 커피다
    const g = r1(net);
    if (this.step === 'set') {
      if (this.beans === g) return null;
      this.beans = g;
      if (this.base >= HEAVY) {
        this.step = 'ready';
        this.base = L;
        this.loaded = true;
      }
      return 'beans';
    }
    if (this.beans == null) this.beans = g;
    if (L >= HEAVY) this.loaded = true; // 가벼운 도징 컵에 다시 담은 것은 드리퍼의 커피가 아니다
    this.base = L;
    return 'beans';
  }
  // 추출하다가 드리퍼를 들고 있는지. 스치듯 가벼워진 것은 말하지 않는다
  lifted(t) {
    return this.up != null && t - this.up > 0.8;
  }
  put(L) {
    this.base = L;
    this.step = this.beans == null && !this.skipped ? 'set' : 'ready';
    return 'put';
  }
  // 물을 붓기 시작했는지. 마지막으로 멈춰 있던 때부터 고르게 늘면 그때를 시작으로 돌려준다. 물건을 올리면 한 번에 뛰고, 커피는 금방 다 담긴다
  water(t, L, still, dose, first) {
    if (this.full) return null;
    if (still || !this.low) {
      this.low = [t, L];
      this.thrown = false;
      return null;
    }
    const back = this.win.findLast(x => t - x[0] >= 0.29),
      up = L - this.low[1],
      sec = t - this.low[0];
    if (back && Math.abs(L - back[1]) > 14) this.thrown = true;
    if (this.thrown || up < 0) return null;
    const ago = this.win.findLast(x => t - x[0] >= 1),
      even = ago && L - ago[1] > 1 && L - ago[1] < 14,
      sure = this.loaded || this.step === 'off' ? 6 : this.step === 'ready' ? Math.max(dose * 1.25, Math.min(dose * 1.6, first * 0.8)) : dose * 1.6; // 커피를 아직 담지 않았으면 원두보다 많이 늘어야 물이다
    if (!even || sec < 1.5 || up < sure) return null;
    // 멈춘 것으로 보던 동안에 이미 붓기 시작했을 수 있다. 실제로 늘기 시작한 자리를 찾는다
    const from = this.win.find(x => x[0] >= this.low[0] - 0.7 && x[1] > this.low[1] + 0.4);
    return [from ? Math.max(this.low[0] - 0.7, from[0] - 0.1) : this.low[0], this.low[1]];
  }
  // 저울이 갑자기 뛰거나 꺼졌는지. 물은 아무리 빨리 부어도 이렇게 바뀌지 않는다
  jolt(t, L) {
    const back = this.win.findLast(x => t - x[0] >= 0.25);
    return back && Math.abs(L - back[1]) > Math.max(10, 28 * (t - back[0])) ? back : null;
  }
  // 1초 동안 그대로이거나 물처럼 고르게 늘었으면 그 1초의 처음 무게. 아직 흔들리면 null
  calm(t, flat = false) {
    const l = this.win.filter(x => t - x[0] <= 1.05);
    if (l.length < 3 || t - l[0][0] < 0.85) return null;
    let top = -Infinity;
    for (const [, L] of l) {
      if (L < top - 1.5) return null;
      top = Math.max(top, L);
    }
    return top - l[0][1] <= (flat ? 0.6 : 20) ? l[0][1] : null;
  }
  // 물이 아닌 무게를 걸러 낸다. 스위치를 누르는 손, 들었다 놓기, 돌리기, 얹었다 치운 것.
  // 흔들리는 동안에는 부은 물을 그대로 두고, 가라앉으면 어디서 이어 갈지 정한다. hold 기다린다, undo 붓기 시작한 것이 아니었다, null 그대로 믿는다
  settle(t, L) {
    const back = this.jolt(t, L);
    let { jar } = this;
    if (!jar) {
      const w = L - this.base;
      if (!back && w >= this.w - LIFT) {
        const c = w < this.w - 3 ? this.calm(t, true) : null;
        if (w >= this.w - 3) this.less = null;
        if (w >= this.w - 1) this.high = t;
        if (c == null) return null;
        if (this.seen(this.high, c)) return this.sink(t, c - this.base);
        // 위로 당기고 있거나 무엇을 치웠다. 3초 넘게 그대로면 치운 것이다
        this.less ??= t;
        if (t - this.less > 3) this.base = c - this.w;
        return null;
      }
      // 뛰는 것을 알아채기 전에 조금 딸려 올라간 무게를 되돌린다
      if (
        back &&
        L > back[1] &&
        t - this.high < 0.5 &&
        back[1] - this.base < this.w - 0.5 &&
        this.sink(t, Math.max(0, back[1] - this.base)) === 'undo'
      )
        return 'undo';
      jar = this.jar = { ref: this.w, from: this.high ?? t, at: t, lo: w, hi: w };
    }
    const { ref } = jar,
      now = L - this.base;
    if (back) jar.at = t;
    jar.lo = Math.min(jar.lo, now);
    jar.hi = Math.max(jar.hi, now);
    this.flow = 0;
    if (now >= ref - LIFT) this.up = null;
    else this.up ??= t;
    let c = t - jar.at < 1.5 ? null : this.calm(t); // 놓은 직후에는 저울이 아직 따라오는 중이다
    if (c == null && t - jar.at > 6) c = Math.min(...this.win.filter(x => t - x[0] <= 1).map(x => x[1]));
    if (c == null) return 'hold';
    const w = c - this.base,
      raised = jar.lo < ref - LIFT && (jar.lo < -5 || w > ref - LIFT);
    if (this.extra && w + this.extra - ref >= -8 && w + this.extra - ref < Math.max(8, Math.min(25, this.extra / 3))) {
      // 얹혔던 것을 치웠다
      this.base -= this.extra;
      this.extra = 0;
    } else if (w < ref - LIFT && (w < -5 || !this.seen(jar.from, c))) {
      return 'hold'; // 아직 들고 있다
    } else if (raised) {
      // 들었다 놓았다. 그동안 물은 늘지 않았다
      this.base = c - ref;
      this.mark = ref;
      if (this.filled) this.rested = true;
    } else if (w > ref + 8 && jar.hi - w < 8) {
      // 뛴 채로 그대로다. 손을 얹고 있거나 무엇을 올려 두었다
      this.extra += w - ref;
      this.base += w - ref;
    } else if (w < ref - 3 && this.seen(jar.from, c)) {
      this.jar = this.up = null;
      return this.sink(t, w);
    } else if (w > ref && w <= ref + 8 && this.calm(t, true) != null) this.base = c - ref;
    this.jar = this.up = null;
    return null;
  }
  // 바로 앞에도 저울이 이 무게였는지. 그랬으면 그 뒤에 는 것은 손의 무게였다
  seen(t, L) {
    return this.win.some(x => x[0] < t && t - x[0] < 5 && Math.abs(x[1] - L) < 4);
  }
  // 물은 줄지 않는다. 줄었으면 앞서 는 것이 손의 무게였으니 그만큼 되돌리고, 넘어간 차례도 되돌린다
  sink(t, w) {
    w = Math.max(0, w);
    if (this.auto && this.i === 0 && t - this.t0 < 60 && w < 5 && w < this.w * 0.3) return this.undo();
    this.w = w;
    this.data.w = this.data.w.map(x => (x == null ? x : Math.min(x, r1(w))));
    while (this.i && w < this.froms[this.i] + 2) {
      this.i--;
      this.starts.pop();
      this.froms.pop();
      this.filled = this.rested = true;
    }
    const x = this.stages[this.i];
    if (this.filled && w < x.from + (x.to - x.from) * 0.5) this.filled = false;
    this.mark = Math.min(this.mark, w);
    return null;
  }
  // 물을 부은 것이 아니었다. 기다리던 데로 돌아간다
  undo(step = 'ready') {
    this.clear();
    this.step = step;
    this.base = step === 'off' ? 0 : this.L;
    this.low = null;
    return 'undo';
  }
  // 필터를 적시는 물. 비우고 다시 올리기를 기다린다
  wet(t, L, still) {
    const s = t - this.t0,
      r = this.settle(t, L);
    if (r === 'undo') return r;
    if (r === 'hold') {
      const gone = this.up ? t - this.up : 0,
        w = L - this.base;
      if (s < 240) this.keep(s, this.w);
      return gone > 4 || (still && gone > 0.8 && Math.abs(w) < this.w / 2) ? this.drop(t) : null;
    }
    const w = L - this.base,
      ago = this.win.findLast(x => t - x[0] >= 1.2) || this.win[0],
      rest = t - this.poured;
    if (w > this.w) this.w = w;
    if (s < 240) this.keep(s, this.w);
    if (rest <= 12) {
      this.mark = this.w;
      if (L - ago[1] > 1) this.poured = t;
    } else if (w > this.mark + 6 && this.win.findLast(x => t - x[0] >= 2)?.[1] - this.base > this.mark + 2 && this.calm(t) != null) {
      // 2초 넘게 고르게 는 것만 물로 본다. 스위치를 누르는 손은 금방 돌아온다
      this.poured = t;
      if (s > 120) return null;
      this.step = 'run';
      this.sure = this.filled = this.rested = true;
      this.turn(t, s);
      return 'start';
    }
    return null;
  }
  // 적시는 물이 아니라 추출이라고 손으로 알려 줬다
  brew() {
    this.step = 'run';
    this.sure = true;
    this.up = this.jar = null;
  }
  // 적신 물을 비웠다. 원두를 잰 것은 남긴다
  drop(t) {
    const { t0, base, w, data, mark, auto, stages } = this;
    this.left = t == null ? null : { t, base, w, was: { t0, w, data, mark, auto, stages } };
    this.clear();
    this.step = 'off';
    this.base = 0;
    this.low = null;
    this.rinsed = true;
    return 'drop';
  }
  // 앞으로 j번째 물을 부을 때. 먼저 붓거나 늦게 부었으면 그만큼 밀린다
  at(j) {
    return this.starts[this.i] + this.stages[j].at - this.stages[this.i].at;
  }
  endAt(end) {
    return this.starts[this.i] + end - this.stages[this.i].at;
  }
  get last() {
    return this.i >= this.stages.length - 1;
  }
  // 다음 물을 부을 때가 됐는데 아직 붓지 않았다
  due(t) {
    return this.step === 'run' && this.filled && !this.last && !this.up && this.sec(t) >= this.at(this.i + 1);
  }
  watch(t, L, end) {
    const s = t - this.t0,
      { stages } = this;
    if (this.blind) {
      this.keep(s, null);
      // 저울이 없으면 시계대로 넘긴다
      if (!this.last && s >= stages[this.i + 1].at) {
        this.starts[++this.i] = stages[this.i].at;
        this.filled = false;
        return 'due';
      }
      if (!this.filled && s > this.starts[this.i] + (stages[this.i].to - stages[this.i].from) / (stages[this.i].rate || 6) + 2) this.filled = true;
      return null;
    }
    if (L == null) {
      this.keep(s, null);
      return null;
    }
    const r = this.settle(t, L);
    if (r === 'undo') return r;
    if (r === 'hold') {
      this.keep(s, this.w);
      return this.up ? this.raised(t, end) : null;
    }
    const w = L - this.base;
    const ago = this.win.findLast(x => t - x[0] >= 1.2) || this.win[0];
    this.flow = t - ago[0] > 0.5 ? Math.max(0, (L - ago[1]) / (t - ago[0])) : 0;
    if (w > this.w + 0.3) this.w = w;
    if (this.flow > 0.8) this.poured = t;
    this.keep(s, this.w);
    return (
      this.turn(t, s) ||
      (s > 1200 || (t - this.poured > 300 && s > this.endAt(end) + 120) ? /* 오래 담그는 레시피는 붓지 않는 때가 길다 */ this.stop(null) : null)
    );
  }
  // 드리퍼나 서버를 들고 있다. 흔들고 다시 놓으면 이어 가고, 돌아오지 않으면 끝난 것이다.
  // 끝날 때가 아닌데 들었으면 돌리거나 고르는 것일 수 있으니 더 기다린다. 끝난 때는 늘 든 때로 적는다
  raised(t, end) {
    const gone = t - this.up,
      x = this.stages[this.i];
    if (this.w >= this.stages.at(-1).to * 0.9) return gone > (this.soon(end) ? 2.5 : 12) ? this.stop(this.up) : null;
    if (this.i === 0) {
      if (this.auto && !this.filled && this.w < x.to * 0.5 && gone > 0.8) return this.undo('off'); // 평탄화하며 건드린 것을 물로 보았다
      return gone > (this.sure ? 45 : 8) ? this.drop(t) : null;
    }
    return gone > 45 ? this.stop(this.up) : null;
  }
  // 지금 들면 끝난 것으로 볼 때인지
  soon(end) {
    return this.up - this.t0 >= this.endAt(end) - 12;
  }
  // 몇 번째 물을 붓고 있는지. 정한 양에 거의 닿았거나, 조금 모자라도 한참 쉬었으면 그 차례는 끝난 것이다
  turn(t, s) {
    const { stages, i, w } = this,
      x = stages[i],
      size = x.to - x.from,
      rest = t - this.poured;
    if (!this.filled) {
      if (w >= x.to - 1 || (rest > 1 && w >= x.to - Math.max(4, size * 0.12)) || (rest > 6 && w >= x.from + size * 0.6)) {
        this.filled = true;
        this.rested = false;
        this.mark = w;
        return 'fill';
      }
      return null;
    }
    if (this.last) return null;
    if (rest > 1.2) {
      if (!this.rested) this.told = false;
      this.rested = true;
      this.mark = w;
    }
    const next = stages[i + 1];
    // 잠깐 튄 것이 아니라 반 초 전에도 늘어 있었는지
    const was = this.win.findLast(x => this.t0 + s - x[0] >= 0.4);
    if (was && was[1] - this.base < this.mark + 1) return this.told || !this.due(t) ? null : ((this.told = true), 'due');
    if ((this.rested && w > this.mark + 3) || w > next.from + (next.to - next.from) * 0.4) {
      const { t: ts, w: ws } = this.data,
        k = ws.findLastIndex(v => v != null && v <= this.mark + 0.5);
      this.starts[i + 1] = this.rested && k >= 0 ? ts[k] : Math.min(s, this.at(i + 1));
      this.froms[i + 1] = Math.min(w, this.mark);
      this.i++;
      this.filled = this.told = false;
      return this.turn(t, s);
    }
    if (!this.told && this.due(t)) {
      this.told = true;
      return 'due';
    }
    return null;
  }
  // at: 끝난 때. 모르면 null (한참 동안 아무 일이 없었다)
  stop(at) {
    this.endT = at == null ? null : r1(at - this.t0);
    if (at == null) this.lost = true;
    this.step = 'done';
    const { t, w } = this.data,
      end = this.endT ?? this.poured - this.t0,
      n = t.findLastIndex(x => x <= end) + 1;
    this.data = { t: t.slice(0, n), w: w.slice(0, n) };
    return 'done';
  }
}
// 연습. 사람이 붓는 것처럼 조금 늦고 조금 흔들리는 물. t초에 저울이 가리킬 무게, 끝나면 드리퍼를 든다
export function hand(stages, end) {
  const late = i => (i ? 0.8 + ((i * 7) % 3) * 0.5 : 0);
  return t => {
    if (t > end + 1) return -300;
    let w = 0;
    stages.forEach((s, i) => {
      const k = Math.min(1, Math.max(0, (t - s.at - late(i)) / ((s.to - s.from) / Math.min(5.5, s.rate || 5.5))));
      w += (s.to - s.from) * (k * k * (3 - 2 * k) * 0.35 + k * 0.65);
    });
    return w;
  };
}
