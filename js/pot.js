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
    this.press = null;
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
  // 일어난 일을 돌려준다. put 용기, beans 원두를 쟀다, start 붓기 시작, due 다음 물을 부을 때, fill 이번 물을 다 부었다, rinse 필터를 적신다, drop 적신 물을 비웠다, done 끝
  feed(t, L, still, plan) {
    if (this.step === 'done') return null;
    if (L != null) {
      this.L = L;
      this.win.push([t, L]);
      while (t - this.win[0][0] > 9) this.win.shift();
    }
    if (this.step === 'run') return this.watch(t, L);
    if (this.step === 'wet') return L == null ? null : this.wet(t, L, still);
    if (L == null) return null;
    return this.prep(t, L, still, plan);
  }
  prep(t, L, still, { dose, stages, ice = 0 }) {
    const from = this.water(t, L, still, dose, stages[0].to);
    if (from) {
      const rinse = this.step !== 'off' && !this.rinsed && !this.loaded;
      this.begin(t, stages, false, from);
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
    this.loaded = true;
    this.base = L;
    return 'beans';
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
      sure = this.loaded || this.step === 'off' ? 6 : this.step === 'ready' ? Math.min(dose * 1.6, first * 0.8) : dose * 1.6; // 커피를 아직 담지 않았으면 원두보다 많이 늘어야 물이다
    if (!even || sec < 1.5 || up < sure) return null;
    // 멈춘 것으로 보던 동안에 이미 붓기 시작했을 수 있다. 실제로 늘기 시작한 자리를 찾는다
    const from = this.win.find(x => x[0] >= this.low[0] - 0.7 && x[1] > this.low[1] + 0.4);
    return [from ? Math.max(this.low[0] - 0.7, from[0] - 0.1) : this.low[0], this.low[1]];
  }
  // 필터를 적시는 물. 비우고 다시 올리기를 기다린다
  wet(t, L, still) {
    const s = t - this.t0,
      w = L - this.base;
    if (this.up) {
      const gone = t - this.up;
      if (w > this.w - 8) this.up = null;
      else return gone > 4 || (still && gone > 0.8 && Math.abs(w) < this.w / 2) ? this.drop() : null;
    } else if (w < this.w - LIFT || (still && w < this.w / 2)) {
      this.up = t;
      return null;
    }
    const ago = this.win.findLast(x => t - x[0] >= 1.2) || this.win[0],
      rest = t - this.poured;
    if (w > this.w) this.w = w;
    if (s < 240) this.keep(s, this.w);
    if (rest <= 12) {
      this.mark = this.w;
      if (L - ago[1] > 1) this.poured = t;
    } else if (w > this.mark + 3) {
      this.poured = t;
      if (s > 120) return null;
      this.step = 'run';
      this.filled = this.rested = true;
      this.turn(t, s);
      return 'start';
    }
    return null;
  }
  // 적시는 물이 아니라 추출이라고 손으로 알려 줬다
  brew() {
    this.step = 'run';
    this.up = null;
  }
  // 적신 물을 비웠다. 원두를 잰 것은 남긴다
  drop() {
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
  watch(t, L) {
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
    const w = L - this.base;
    // 스위치를 누르는 손의 무게. 물은 그렇게 한 번에 늘지 않는다. 손을 떼면 돌아오니 그때까지 무게를 그대로 둔다
    const just = this.win.at(-2);
    if (!this.up && !this.press && just && t - just[0] < 0.4 && L - just[1] > 14) this.press = { t, w: Math.max(this.w, just[1] - this.base) };
    if (this.press) {
      if (w > this.press.w + 8 && t - this.press.t < 4) {
        this.flow = 0;
        this.keep(s, this.w);
        return null;
      }
      this.press = null;
    }
    // 드리퍼나 서버를 들었다. 흔들고 다시 놓으면 이어 가고, 돌아오지 않으면 끝난 것이다
    if (this.up) {
      if (w > this.w - 8) {
        this.up = null;
        this.poured = Math.max(this.poured, t - 1.6);
        this.mark = w;
      } else {
        const gone = t - this.up,
          enough = this.w >= stages.at(-1).to * 0.9;
        if (enough && gone > 2.5) return this.stop(this.up);
        if (!enough && this.i === 0 && this.up - this.t0 < 60) {
          if (gone < 8) return null;
          return this.drop();
        }
        if (gone > 20) return this.stop(this.up);
        return null;
      }
    } else if (w < this.w - LIFT) {
      this.up = t;
      this.flow = 0;
      return null;
    }
    const ago = this.win.findLast(x => t - x[0] >= 1.2) || this.win[0];
    this.flow = t - ago[0] > 0.5 ? Math.max(0, (L - ago[1]) / (t - ago[0])) : 0;
    if (w > this.w + 0.3) this.w = w;
    if (this.flow > 0.8) this.poured = t;
    this.keep(s, this.w);
    return this.turn(t, s) || (s > 900 || t - this.poured > 300 ? this.stop(null) : null);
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
    if ((this.rested && w > this.mark + 3) || w > next.from + (next.to - next.from) * 0.4) {
      const { t: ts, w: ws } = this.data,
        k = ws.findLastIndex(v => v != null && v <= this.mark + 0.5);
      this.starts[i + 1] = this.rested && k >= 0 ? ts[k] : Math.min(s, this.at(i + 1));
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
