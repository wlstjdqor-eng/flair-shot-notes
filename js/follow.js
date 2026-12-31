// 저울에 올라오는 순서를 따라가며 원두, 담긴 커피, 컵을 알아챈다. 화면과 블루투스를 모르는 순수한 계산.
// 단계: cup(도징 컵) → beans(원두) → pf(커피 담은 포터필터) → lift(포터필터 내리기) → glass(추출 컵) → ready
//      off = 앞 샷의 컵이 아직 저울에 있어 비워지기를 기다림
const r1 = x => Math.round(x * 10) / 10;

// 등록한 무게 가운데 가장 가까운 것. 물기 등을 생각해 2g까지 같은 것으로 본다
export const nearest = (list, g, tol = 2) =>
  (list || []).filter(x => x.g > 0 && Math.abs(x.g - g) <= tol).sort((a, b) => Math.abs(a.g - g) - Math.abs(b.g - g))[0] || null;

// use: {dose, pf: 단계를 쓸지, pfs: [{id, g}] 빈 포터필터와 바스켓 조합, pfAll: 모든 조합의 무게를 아는지, cups: [{id, g, kind: 'drink'|'dose'}]}
export class Follow {
  constructor(use = {}) {
    this.use = use;
    this.empty = null;
    this.reset();
  }
  first() {
    return this.use.dose === false ? (this.use.pf === false ? 'glass' : 'pf') : 'cup';
  }
  reset(busy = false) {
    this.step = busy ? 'off' : this.first();
    this.next = this.first();
    this.win = [];
    this.low = this.load = this.dip = 0;
    this.cup = this.beans = this.prev = this.pf = this.glass = this.took = this.foot = this.ghost = null;
    this.left = 1e9;
    this.shook = -1;
    this.top = this.kept = 0;
    this.min = this.floor = null;
  }
  go(step) {
    this.step = step;
    this.win = [];
    this.low = this.top = 0;
    this.foot = null;
  }
  skip() {
    this.go(
      { off: this.next, cup: this.use.pf === false ? 'glass' : 'pf', beans: this.use.pf === false ? 'glass' : 'pf', pf: 'glass', lift: 'glass' }[
        this.step
      ] || this.step,
    );
  }
  // 컵이 올라간 채로 취소했을 때: 컵을 한 번 내렸다가 올리면 다시 이어진다
  waitGlass() {
    this.go('off');
    this.next = 'glass';
  }
  // 지금 올라간 무게가 앱의 0이 된다(zero.js). 빈 저울은 그만큼 아래에 있다
  tare(load, type) {
    this.empty = -load;
    this.win = [];
    this.rest = this.took = this.min = this.floor = null;
    this.dip = 0;
    return { type };
  }
  isPf(L) {
    return (this.use.pfs || []).some(p => p.g > 0 && L > p.g - 2 && L < p.g + 30);
  }
  drink(L) {
    const c = nearest(this.use.cups, L);
    return c && c.kind !== 'dose' && !this.isPf(L) ? c : null;
  }
  toPf(L) {
    this.pf = r1(L);
    this.took = null;
    this.go('lift');
    return { type: 'pf', total: this.pf, beans: this.beans };
  }
  toGlass(L) {
    this.glass = r1(L);
    const c = this.drink(L);
    this.hazy = !!(this.rough || this.late) && !c; // 기준이 흔들린 채 잰 무게라 믿을 수 없다. 아는 컵과 맞으면 맞는 것이다
    this.go('ready');
    this.kept = 0;
    this.left = null;
    return { ...this.tare(L, 'glass'), g: this.glass, cup: c && c.id, beans: this.beans };
  }
  // 원두가 담긴 채로 올라온 도징 컵
  filled(L) {
    return !nearest(this.use.cups, L) && (this.use.cups || []).find(c => c.kind === 'dose' && c.g > 0 && L - c.g > 2 && L - c.g <= 30);
  }
  net() {
    return this.step === 'beans' ? this.load - this.cup : this.load;
  }

  // 저울이 다시 켜져 눈금의 기준이 바뀌었다
  relink() {
    this.empty = this.took = null;
    this.win = [];
  }
  // 물건을 옮기는 도중에 저울이 0이 되어 무게가 어긋났을 수 있다
  unsure(t) {
    this.rough = true;
    this.shook = t;
  }
  // 올려 둔 것을 내렸다. 여기서 더 내려가다 멈춘 자리가 빈 저울이다
  lifted(w) {
    this.min = w;
    this.floor = null;
  }

  // 빈 저울 기준과 지금 올라간 무게만 갱신한다
  base(t, w) {
    this.still = false;
    if (w == null) return false;
    const { win } = this,
      [t0, w0] = win[win.length - 1] || [t],
      k = t - t0 < 0.5 ? Math.ceil((t - t0) * 10 - 0.3) : 1;
    for (let i = 1; i < k; i++) win.push([t0 + ((t - t0) * i) / k, w0]); // 값이 뜸하게 오면 사이를 앞의 값으로 채운다
    win.push([t, w]);
    while (t - win[0][0] > 1.25) win.shift();
    // 포터필터처럼 무거운 것은 저울이 자리를 잡는 데 오래 걸리니 조금 너그럽게 본다. 덜 잡힌 만큼은 뒤에 다시 잰다
    const heavy = w - (this.empty || 0) > 300,
      sec = heavy ? 0.45 : 0.6,
      ws = this.win.filter(x => t - x[0] < sec + 0.05).map(x => x[1]);
    const still = (this.still = ws.length >= 5 && t - this.win[0][0] > sec - 0.05 && Math.max(...ws) - Math.min(...ws) <= (heavy ? 0.5 : 0.25));
    if (this.empty == null) {
      if (!still) {
        this.load = 0;
        return false;
      }
      this.empty = Math.abs(w) < 3 || w < 0 ? w : 0;
    }
    // 빈 저울이 음수로 멈춰 있으면(저울에서 직접 영점을 누른 경우 등) 그 값을 새 기준으로 삼는다
    if (still && w - this.empty < -1) this.empty = this.floor != null && w - this.floor > 5 ? this.floor : w;
    this.load = w - this.empty;
    if (this.min != null) {
      // 잠깐이라도 바닥에 머물렀으면 그 눈금을 기억한다
      this.min = Math.min(this.min, w);
      const [a, b, c] = this.win.slice(-3).map(x => x[1]),
        d = a - b,
        e = b - c;
      if (c != null && Math.max(a, b, c) - Math.min(a, b, c) <= 0.3) {
        if (b - this.min <= (this.rough ? 40 : 0.5)) {
          this.floor = b;
          this.guess = 0;
        }
      } else if (c === this.min && e > 0 && e <= 10 && e < d * 0.8) {
        this.guess = (e * e) / (d - e);
        this.floor = c - this.guess;
      } // 채 멈추기 전이면 줄어드는 빠르기로 어림한다
    }
    // 같은 무게로 가만히 있은 시간
    if (!still) this.rest = null;
    else if (!this.rest || Math.abs(this.rest.L - this.load) > 0.5) this.rest = { L: this.load, t };
    this.dwell = this.rest ? t - this.rest.t : 0;
    return true;
  }
  // 방금까지 잠깐이라도 평평하던 눈금. 멈춘 것으로 보기에는 짧게 머물다 들어 올린 것도 잴 수 있다. 바로 앞에 더 고른 자리가 있으면 그것을, 없으면 거의 멈춘 자리라도 쓴다
  // hand: 0.2초에 이만큼(g) 넘게 뛰어 오른 자리는 부은 것이 아니라 손이 누른 것이니 건너뛴다
  flat(min, gap, loose = gap * 2, hand = 1e9) {
    const l = this.win,
      mid = (i, most) => {
        if (i < 2) return null;
        const x = [l[i][1], l[i - 1][1], l[i - 2][1]].sort((a, b) => a - b);
        return x[0] - this.empty >= min && x[2] - x[0] <= most + 0.01 ? x[1] : null;
      };
    for (let i = l.length - 1; i >= 2; i--)
      if (mid(i, loose) != null && !(i >= 4 && l[i - 2][1] - l[i - 4][1] > hand)) {
        const k = [i, i - 1, i - 2, i - 3].find(j => mid(j, gap) != null) ?? i;
        this.flatAt = l[k - 2][0];
        return mid(k, loose);
      }
    return null;
  }

  // 다른 화면을 보는 동안. 앞 샷의 컵을 치운 것만 알아 둔다
  idle(t, w) {
    if (this.base(t, w) && this.step === 'off') this.feed(t, w, true);
  }

  // 방금 내린(내릴) 것. w: 올라가 있을 때의 눈금, t: 그때, was: 그때 잰 무게, rough: 그때 기준이 어긋나 있었는지
  hold(key, w) {
    return { key, w, t: this.flatAt, was: w - this.empty, rough: this.rough };
  }
  // 저울이 비었다. 남은 눈금은 기준이 어긋난 것이니 다시 잡는다. 방금 내린 것의 무게는 내리기 앞뒤의 차이가 가장 정확하다
  emptied(w) {
    const x = this.took;
    this.empty = w;
    this.load = 0;
    this.took = this.foot = this.min = null;
    this.rough = false;
    if (!x || this.shook >= x.t) return null; // 재고 나서 기준이 흔들렸으면 앞뒤를 견줄 수 없다
    // 앞뒤의 차이가 그때 잰 것과 크게 다르면 그사이 누가 저울의 영점을 누른 것이다. 그때 기준이 어긋나 있었다면 차이가 맞다
    const all = r1(Math.abs(x.w - w - x.was) < Math.max(5, x.was * 0.04) || x.rough ? x.w - w : x.was),
      next = this.use.pf === false ? 'glass' : 'pf';
    if (x.key === 'beans') {
      if (!this.cup) {
        this.cup = all - this.beans;
        return null;
      } // 영점이 잡힌 채로 원두를 부었다. 컵의 무게는 내려야 안다
      const g = r1(all - this.cup);
      if (Math.abs(g - this.beans) < 0.15 || g < 5 || g > 45) return null;
      this.beans = g;
      return { type: 'beans', g, fix: true };
    }
    if (x.key === 'late') {
      const g = r1(x.w - w - this.cup);
      if (this.step !== 'cup' || g < 5 || g > 45) return null;
      this.beans = g;
      this.go(next);
      return { type: 'beans', g };
    } // 재기도 전에 내린 원두
    if (x.key === 'pf') {
      if (Math.abs(all - this.pf) < 0.15 || all < 100) return null;
      this.pf = all;
      return { type: 'pf', total: all, beans: this.beans, fix: true };
    }
    // 알아보기도 전에 내렸다
    if (this.use.pf !== false && this.step !== 'glass' && (this.isPf(all) || all >= 350)) {
      this.pf = all;
      this.go('glass');
      return { type: 'pf', total: all, beans: this.beans };
    }
    if (this.step !== 'cup') return null;
    this.ghost = all;
    const c = this.filled(all);
    if (!c || all - c.g < 5) return null;
    this.cup = c.g;
    this.beans = r1(all - c.g);
    this.go(next);
    return { type: 'beans', g: this.beans };
  }

  // t: 초, w: 앱의 0에서 잰 무게(g). 일어난 일이 있으면 돌려준다
  feed(t, w, based) {
    if (!based && !this.base(t, w)) return null;
    const still = this.still;
    if (['cup', 'glass'].includes(this.step) && Math.abs(this.load) <= 0.3) {
      // 막 올려 둔 것이 한 번에 0이 되어 머문다. 치운 것이 아니라 저울의 영점을 직접 누른 것이다
      const l = this.win.slice(-5, -2).map(x => x[1] - this.empty);
      if (
        Math.abs(this.win[this.win.length - 2]?.[1] - this.empty) <= 0.3 &&
        l.length > 2 &&
        Math.min(...l) >= 15 &&
        Math.max(...l) - Math.min(...l) <= 0.5
      ) {
        this.empty = w - l[2];
        this.load = l[2];
      }
    }
    if (this.step === 'cup') {
      if (this.load < 1.5) this.left = t;
    }
    if (still && ['cup', 'pf', 'glass'].includes(this.step)) {
      if (Math.abs(this.load) < 5 || (this.min != null && w - this.min <= 1 && !nearest(this.use.cups, this.load))) {
        const ev = this.emptied(w);
        if (ev) return ev;
      } else if (this.min != null) {
        if (this.floor != null) {
          if (this.rough || !this.guess || Math.abs(this.floor - this.empty) > Math.max(2, this.guess)) this.empty = this.floor;
          this.load = w - this.empty;
          this.rough = false;
        }
        this.min = null;
      } // 비었던 자리가 짧아 지나쳤으면 이제라도 그 눈금을 쓴다
    }
    const L = this.load;
    this.low =
      (this.step === 'beans' && L < Math.min(this.cup * 0.5, this.cup - 3)) ||
      (this.step === 'lift' && L < this.pf * 0.5) ||
      (this.step === 'off' && L < 5)
        ? this.low + 1
        : 0;

    if (this.step === 'off') {
      // 앞 샷의 컵이 내려가기를 기다린다. 기준이 어긋나 있어도 크게 줄어 멈췄으면 내린 것이다
      if (still) this.top = Math.max(this.top, L);
      if (this.low < 2 && !(still && L < this.top - 40)) return null;
      this.lifted(w);
      this.go(this.next);
      return { type: 'step' };
    }
    if (this.step === 'beans') {
      const g = L - this.cup;
      if (this.low >= 2 || (still && g < -5)) {
        // 컵은 나뉘지 않으니, 컵보다 가벼워진 채 멈췄으면 내린 것이다
        const at = this.flat(this.cup - 1.5, 0.3, 0.6, 5),
          G = at == null ? null : at - this.empty - this.cup;
        if (G >= 5 && G <= 45) this.beans = r1(G);
        const real = this.beans != null;
        if (!real && this.prev != null) this.beans = this.prev; // 빈 도징 컵을 잠깐 내려놓은 것
        if (this.beans == null) {
          const late = this.flat(-1e9, 0.3);
          this.lifted(w);
          this.go('cup');
          this.took = late != null ? this.hold('late', late) : null;
          return { type: 'step' };
        }
        this.prev = null;
        this.lifted(w);
        this.go(this.use.pf === false ? 'glass' : 'pf');
        this.took = real && at != null ? this.hold('beans', at) : null;
        return { type: 'beans', g: this.beans };
      }
      if (still && g >= 5 && g <= 45) this.beans = r1(g);
      // 원두일 수 없이 무거워졌으면(1초 사이에 40g 넘게 뛴 것도) 영점이 잡힐 때 컵은 이미 내려가 있었던 것이다. 빈 저울에서 다시 본다
      if (still && g > 45 && (this.isPf(g) || g >= 350 || (g > this.cup - 1.5 && g < this.cup + 30) || this.drink(g) || w - this.win[0][1] > 40)) {
        if (this.beans == null) this.beans = this.prev;
        this.prev = null;
        this.empty += this.cup;
        this.load = g;
        this.step = this.use.pf !== false && this.beans != null ? 'pf' : 'cup';
        return this.place(g, t);
      }
      return null;
    }
    if (this.step === 'lift') {
      if (this.low >= 2) {
        const at = this.flat(this.pf - 3, 0.6);
        this.lifted(w);
        this.go('glass');
        this.took = at != null && at - this.empty < this.pf + 3 ? this.hold('pf', at) : null;
        return { type: 'step' };
      }
      if (still && Math.abs(L - this.pf) > 0.3) {
        this.pf = r1(L);
        return { type: 'pf', total: this.pf, more: true };
      }
      return null;
    }
    // 멈추기 전에 잠깐 머문 자리도 기억해 둔다
    const at = L > 15 ? this.flat(15, 0.3) : null;
    if (['cup', 'pf'].includes(this.step) && at != null) this.took = this.hold('seen', at);
    const calm = this.step === 'cup' && at != null ? this.flat(15, 0.3, 0.3) : null;
    if (calm != null && (!this.foot || calm - this.empty < this.foot.L + 1)) this.foot = { L: calm - this.empty, t: this.flatAt };
    return still ? this.place(L, t) : null;
  }
  // 멈춰 있는 무게 L이 무엇인지
  place(L, t) {
    const cupBack = this.cup != null && L > this.cup - 1.5 && L < this.cup + 30;
    const doses = (this.use.cups || []).filter(c => c.kind === 'dose' && c.g > 0),
      pfs = this.use.pfs || [];
    if (this.step === 'cup' && L > 5) {
      if (this.use.pf !== false && (L >= 350 || this.isPf(L))) return this.toPf(L); // 원두를 재지 않고 바로 포터필터
      // 처음 잠깐 머문 자리에서 천천히 무거워졌으면 컵을 올리자마자 붓기 시작한 것이다. 그 자리가 컵이다
      const x = this.foot,
        up = x ? L - x.L : 0,
        poured = up >= 2 && up <= 45 && up / Math.max(0.1, t - 0.6 - x.t) < 15;
      // 아는 잔이면 원두와 포터필터를 건너뛴 것. 도징 컵을 등록해 둔 때만 확신할 수 있다
      if (doses.length && this.drink(L) && !(poured && doses.some(c => Math.abs(c.g - x.L) < 1.5))) return this.toGlass(L);
      const full = !cupBack && this.filled(L);
      if (full) this.cup = full.g;
      if (full || (cupBack && L > this.cup + 5)) {
        this.beans = L - this.cup >= 5 ? r1(L - this.cup) : null;
        this.go('beans');
        return { type: 'step' };
      } // 컵에 원두를 담아 온 경우
      // 천천히 5~45g이 됐으면 사용자가 저울에서 영점을 잡은 컵에 원두를 부은 것이다
      if (L <= 45 && !nearest(this.use.cups, L) && t - 0.6 - this.left > 1) {
        this.cup = this.ghost || 0;
        this.empty -= this.cup;
        this.load += this.cup;
        this.beans = r1(L);
        this.go('beans');
        return { type: 'step' };
      }
      if (poured) {
        this.cup = x.L;
        this.beans = up >= 5 ? r1(up) : null;
        this.go('beans');
        return { type: 'step' };
      }
      this.cup = L;
      this.go('beans');
      return this.tare(L, 'tare');
    }
    if (this.step === 'pf') {
      if (this.rough) return L >= 300 ? this.toPf(L) : null; // 무게가 어긋나 있어 무엇인지 모른다. 내릴 때 앞뒤의 차이로 안다
      if (cupBack) {
        const g = L - this.cup;
        if (g < 1.5) {
          this.prev = this.beans;
          this.beans = null;
          this.go('beans');
          return this.tare(L, 'tare');
        }
        if (this.beans != null && Math.abs(g - this.beans) >= 1) {
          this.beans = r1(g);
          return { type: 'beans', g: this.beans };
        }
        return null;
      }
      if (this.drink(L)) return this.toGlass(L);
      const known = pfs.length > 0 && this.use.pfAll,
        min = known ? Math.min(...pfs.map(p => p.g)) - 5 : 100;
      if (L >= min) return this.toPf(L);
    }
    if (this.step === 'glass' && L >= 15) {
      if ((this.pf != null && Math.abs(L - this.pf) < 5) || (this.use.pf !== false && (this.isPf(L) || (this.pf == null && L >= 400))))
        return this.toPf(L);
      const c = nearest(this.use.cups, L);
      if ((c ? c.kind === 'dose' : this.cup != null && Math.abs(L - this.cup) < 1.5) && this.dwell < 2.5) return null; // 도징 컵을 잠깐 올린 것
      return this.toGlass(L);
    }
    return null;
  }
  // 확실히 잰 컵의 무게. late: 영점을 청했는데 언제 잡혔는지 모른 채 다음 것이 올라왔다(app.js가 알려 준다)
  sure() {
    return this.hazy ? null : this.glass;
  }
  // 준비를 마치기 전에 추출이 시작됐다. 포터필터는 기계에 끼워져 있으니 저울에 있는 것은 잔이다
  begun() {
    const L = this.step === 'lift' ? this.pf : this.load;
    if (
      !['cup', 'beans', 'pf', 'lift', 'glass'].includes(this.step) ||
      (this.step === 'beans' && this.beans != null) ||
      L < 15 ||
      L >= 400 ||
      this.isPf(L)
    )
      return false;
    if (this.step === 'lift') this.pf = null;
    this.glass = r1(L);
    this.hazy = !!(this.rough || this.late) && !this.drink(L);
    return true;
  }
  // 추출을 기다리는 동안 컵을 떼거나 다른 컵으로 바꾸는지 지켜본다. 지금 컵이 앱의 0이다
  watch(t, w) {
    if (!this.base(t, w) || this.glass == null) return null;
    const d = w;
    this.low = d < -this.glass * 0.5 ? this.low + 1 : 0;
    this.dip = Math.min(this.dip, d);
    if (this.left == null || Math.abs(d) < 1.5) this.left = t;
    if (this.still && d > -5) this.kept = d;
    if (d < -5 && this.min == null) this.lifted(w);
    const sunk = this.still && d < -5 && d - this.dip < 1.5; // 줄어든 채 멈췄다. 컵은 나뉘지 않으니 들어 낸 것이고, 이 눈금이 빈 저울이다
    if (this.low >= 2 || sunk) {
      const at = this.flat(this.glass + 5, 0.3, 0.6, 5);
      if (at != null) this.kept = at; // 붓자마자 들고 가서 채 멈추지 못한 무게
      const was = this.glass,
        c = (this.use.cups || []).find(x => x.kind === 'dose' && was - x.g > -2 && was - x.g < 20),
        cup = c ? c.g : was,
        g = r1(was + this.kept - cup);
      this.empty = this.floor ?? (sunk ? d : -was);
      if (this.use.dose !== false && this.beans == null && this.pf == null && this.kept >= 5 && g >= 10 && g <= 25) {
        // 잔인 줄 알았는데 원두를 부어 들고 갔다
        this.cup = cup;
        this.beans = g;
        this.glass = null;
        this.go(this.use.pf === false ? 'glass' : 'pf');
        return { type: 'beans', g };
      }
      this.go('glass');
      return { type: 'gone' };
    }
    if (!this.still || Math.abs(d) < 5) return null;
    if (d > 0 && d <= 45 && this.dip > -5 && t - 0.6 - this.left > 1) return null; // 천천히 무거워진 것은 컵을 바꾼 것이 아니라 담은 것이다
    // 떼는 모습 없이 무거워졌으면 빈 저울에서 영점이 잡힌 것이라 눈금이 곧 새 컵의 무게다
    const seen = this.dip < -5,
      alone = nearest(this.use.cups, d),
      both = nearest(this.use.cups, this.glass + d);
    if (d > 0 && d < 15 && !both) return null; // 물을 채우다 떨어진 방울
    const L = this.floor != null && d - this.floor > 5 ? d - this.floor : d > 0 && !seen && (alone || !both) ? d : this.glass + d;
    this.empty = d - L;
    this.load = L;
    return this.toGlass(L);
  }
}

// 포터필터 무게에서 어떤 포터필터인지, 커피가 얼마나 담겼는지 구한다. pfs: [{id, g: 빈 무게}], cur: 지금 고른 것, near: 원두를 재지 않았을 때 견줄 양
// alts: 무게가 비슷해 헷갈릴 수 있는 다른 조합
export function grounds(total, pfs, cur, beans, near = 18) {
  const known = pfs.filter(p => p.g > 0).map(p => ({ id: p.id, g: r1(total - p.g) })),
    want = beans ?? near;
  const fit = known
    .filter(x => (beans != null ? Math.abs(x.g - beans) <= 1.5 : x.g >= 12 && x.g <= 24))
    .sort((a, b) => Math.abs(a.g - want) - Math.abs(b.g - want));
  if (!fit.length) return { g: null, off: known.length ? (known.find(x => x.id === cur) || known[0]).g : undefined };
  const same = fit.find(x => x.id === cur),
    best = same && Math.abs(same.g - want) - Math.abs(fit[0].g - want) < 0.5 ? same : fit[0],
    alts = fit.filter(x => x !== best);
  return { ...best, ...(alts.length ? { alts } : {}) };
}
