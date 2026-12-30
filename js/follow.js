// 저울에 올라오는 순서를 따라가며 원두, 담긴 커피, 컵을 알아챈다. 화면과 블루투스를 모르는 순수한 계산.
// 단계: cup(도징 컵) → beans(원두) → pf(커피 담은 포터필터) → lift(포터필터 내리기) → glass(추출 컵) → ready
//      off = 앞 샷의 컵이 아직 저울에 있어 비워지기를 기다림
const r1 = x => Math.round(x * 10) / 10;
export const NAMES = { cup: '원두', beans: '원두', pf: '포터필터', lift: '포터필터', glass: '컵' };

// 등록한 무게 가운데 가장 가까운 것. 물기 등을 생각해 2g까지 같은 것으로 본다
export const nearest = (list, g, tol = 2) => (list || []).filter(x => x.g > 0 && Math.abs(x.g - g) <= tol).sort((a, b) => Math.abs(a.g - g) - Math.abs(b.g - g))[0] || null;

// use: {dose, pf: 단계를 쓸지, pfs: [{id, g}] 빈 포터필터와 바스켓 조합, pfAll: 모든 조합의 무게를 아는지, cups: [{id, g, kind: 'drink'|'dose'}]}
// 압력이 기준을 넘은 순간에서 거슬러 올라가, 쉬지 않고 오르기 시작한 자리를 찾는다. list는 { t, p } 순서대로
// 물을 채우거나 레버를 얹어 살짝 눌린 채 멈춰 있던 시간은 세지 않는다
export function onset(list) {
  let j = list.length - 1; if (j < 0) return 0;
  const rest = Math.min(...list.map(x => x.p));
  while (j > 0 && list[j].p > rest + 0.08) {
    let k = j; while (k > 0 && list[j].t - list[k].t < 0.8) k--;
    if (list[j].t - list[k].t >= 0.8 && list[j].p - list[k].p < 0.04) break;
    j--;
  }
  return j;
}

export class Follow {
  constructor(use = {}) { this.use = use; this.empty = null; this.reset(); }
  first() { return this.use.dose === false ? (this.use.pf === false ? 'glass' : 'pf') : 'cup'; }
  reset(busy = false) { this.step = busy ? 'off' : this.first(); this.next = this.first(); this.win = []; this.low = 0; this.cup = this.beans = this.prev = this.pf = this.glass = null; this.load = 0; this.hold = false; }
  go(step) { this.step = step; this.win = []; this.low = 0; }
  skip() { this.go({ off: this.next, cup: this.use.pf === false ? 'glass' : 'pf', beans: this.use.pf === false ? 'glass' : 'pf', pf: 'glass', lift: 'glass' }[this.step] || this.step); }
  // 컵이 올라간 채로 취소했을 때: 컵을 한 번 내렸다가 올리면 다시 이어진다
  waitGlass() { this.go('off'); this.next = 'glass'; }
  // 영점을 잡은 뒤 호출. 눈금 0 = 저울이 영점을 잡은 순간에 올라가 있던 무게
  // 저울이 반응하기까지 1초쯤 걸리므로, 그 사이에 컵을 떼거나 다른 것을 올렸으면 그것까지 헤아린다
  zeroed() {
    const want = this.tareLoad, was = this.landed && this.pre != null ? this.pre - this.from : want;
    const load = was > want + 1 || was < want - 1 && this.sat ? was : was < want - 3 ? 0 : want; // 내려가던 중이면 치운 것으로 본다
    if (this.step === 'ready' && Math.abs(load - want) > 1 && load > 5) this.glass = r1(load);
    this.empty = -load; this.win = []; this.hold = false; this.rest = null;
  }
  tare(load, type) { this.tareLoad = load; this.from = this.empty || 0; this.pre = null; this.sat = this.landed = false; this.hold = true; this.win = []; return { type }; }
  isPf(L) { return (this.use.pfs || []).some(p => p.g > 0 && L > p.g - 2 && L < p.g + 30); }
  drink(L) { const c = nearest(this.use.cups, L); return c && c.kind !== 'dose' && !this.isPf(L) ? c : null; }
  toPf(L) { this.pf = r1(L); this.go('lift'); return { type: 'pf', total: this.pf }; }
  toGlass(L) { this.glass = r1(L); const c = this.drink(L); this.go('ready'); return { ...this.tare(L, 'glass'), g: this.glass, cup: c && c.id }; }
  net() { return this.step === 'beans' ? this.load - this.cup : this.load; }

  // 저울이 다시 연결되면 눈금 기준이 바뀌었을 수 있다
  relink() { this.empty = null; this.win = []; }

  // 빈 저울 기준과 지금 올라간 무게만 갱신한다. 다른 화면을 보는 동안에도 부른다
  base(t, w) {
    this.still = false; if (w == null) return false;
    if (this.hold) { this.landed = Math.abs(w) <= 0.5; if (!this.landed) { this.sat = this.pre != null && Math.abs(w - this.pre) <= 1; this.pre = w; } return false; }
    this.win.push([t, w]); while (t - this.win[0][0] > 0.8) this.win.shift();
    const ws = this.win.map(x => x[1]), lo = Math.min(...ws), hi = Math.max(...ws);
    const still = this.still = this.win.length >= 5 && t - this.win[0][0] >= 0.6 && hi - lo <= 0.25;
    if (this.empty == null) { if (!still) { this.load = 0; return false; } this.empty = Math.abs(w) < 3 || w < 0 ? w : 0; }
    // 빈 저울이 음수로 멈춰 있으면(저울에서 직접 영점을 누른 경우 등) 그 값을 새 기준으로 삼는다
    if (still && w - this.empty < -1) { this.empty = w; }
    this.load = w - this.empty;
    // 같은 무게로 가만히 있은 시간
    if (!still) this.rest = null; else if (!this.rest || Math.abs(this.rest.L - this.load) > 0.5) this.rest = { L: this.load, t };
    this.dwell = this.rest ? t - this.rest.t : 0; return true;
  }

  // t: 초, w: 저울 눈금(g). 일어난 일이 있으면 돌려준다
  feed(t, w) {
    if (!this.base(t, w)) return null;
    const L = this.load, still = this.still;
    // 비었는데 눈금이 0이 아니면 영점을 다시 잡는다. 사용자가 저울의 영점을 직접 누를 일이 없게
    // 컵을 바꾸는 중(glass)에는 하지 않는다. 영점 명령이 새로 올린 컵까지 0으로 만들 수 있다
    if (this.dwell >= 2 && ['cup', 'pf'].includes(this.step) && Math.abs(L) < 0.5 && Math.abs(this.empty) > 0.5) return this.tare(0, 'zero');
    this.low = this.step === 'beans' && L < Math.min(this.cup * 0.5, this.cup - 3) || this.step === 'lift' && L < this.pf * 0.5 || this.step === 'off' && still && L < 2 ? this.low + 1 : 0;

    if (this.step === 'off') { if (this.low) { this.go(this.next); return { type: 'step' }; } return null; }
    if (this.step === 'beans') {
      if (this.low >= 2) {
        if (this.beans == null && this.prev != null) this.beans = this.prev; // 빈 도징 컵을 잠깐 내려놓은 것
        if (this.beans == null) { this.go('cup'); return { type: 'step' }; }
        this.prev = null;
        this.go(this.use.pf === false ? 'glass' : 'pf'); return { type: 'beans', g: this.beans };
      }
      if (still && L - this.cup >= 5) this.beans = r1(L - this.cup);
      return null;
    }
    if (this.step === 'lift') { if (this.low >= 2) { this.go('glass'); return { type: 'step' }; } if (still && Math.abs(L - this.pf) > 0.3) { this.pf = r1(L); return { type: 'pf', total: this.pf, more: true }; } return null; }
    if (!still) return null;
    const cupBack = this.cup != null && L > this.cup - 1.5 && L < this.cup + 30;
    const doses = (this.use.cups || []).filter(c => c.kind === 'dose' && c.g > 0), pfs = (this.use.pfs || []);
    if (this.step === 'cup' && L > 5) {
      if (this.use.pf !== false && (L >= 350 || this.isPf(L))) return this.toPf(L); // 원두를 재지 않고 바로 포터필터
      // 아는 잔이면 원두와 포터필터를 건너뛴 것. 도징 컵을 등록해 둔 때만 확신할 수 있다
      if (doses.length && this.drink(L)) return this.toGlass(L);
      const full = !cupBack && !nearest(this.use.cups, L) && doses.find(c => L - c.g >= 8 && L - c.g <= 30);
      if (full) this.cup = full.g;
      if (full || cupBack && L > this.cup + 5) { this.beans = r1(L - this.cup); this.go('beans'); return { type: 'step' }; } // 컵에 원두를 담아 온 경우
      this.cup = L; this.go('beans'); return this.tare(L, 'tare');
    }
    if (this.step === 'pf') {
      if (cupBack) {
        const g = L - this.cup;
        if (g < 1.5) { this.prev = this.beans; this.beans = null; this.go('beans'); return this.tare(L, 'tare'); }
        if (this.beans != null && Math.abs(g - this.beans) >= 1) { this.beans = r1(g); return { type: 'beans', g: this.beans }; }
        return null;
      }
      if (this.drink(L)) return this.toGlass(L);
      const known = pfs.length > 0 && this.use.pfAll, min = known ? Math.min(...pfs.map(p => p.g)) - 5 : 100;
      if (L >= min) return this.toPf(L);
    }
    if (this.step === 'glass' && L >= 15) {
      if (this.pf != null && Math.abs(L - this.pf) < 5) return this.toPf(L);
      const c = nearest(this.use.cups, L); if ((c ? c.kind === 'dose' : this.cup != null && Math.abs(L - this.cup) < 1.5) && this.dwell < 2.5) return null; // 도징 컵을 잠깐 올린 것
      return this.toGlass(L);
    }
    return null;
  }
  // 추출을 기다리는 동안 컵을 떼거나 다른 컵으로 바꾸는지 지켜본다. 지금 컵이 눈금 0이다
  watch(t, w) {
    if (!this.base(t, w) || this.glass == null) return null;
    const d = w; this.low = d < -this.glass * 0.5 ? this.low + 1 : 0;
    if (this.low >= 2) { this.empty = -this.glass; this.go('glass'); return { type: 'gone' }; }
    if (!this.still || Math.abs(d) < 5) return null;
    // 떼는 모습 없이 무거워졌으면 빈 저울에서 영점이 잡힌 것이라 눈금이 곧 새 컵의 무게다
    const alone = nearest(this.use.cups, d), both = nearest(this.use.cups, this.glass + d); if (d > 0 && d < 15 && !both) return null; // 물을 채우다 떨어진 방울
    const L = d > 0 && (alone || !both) ? d : this.glass + d;
    this.empty = d - L; this.load = L; return this.toGlass(L);
  }
}

// 포터필터 무게에서 어떤 포터필터인지, 커피가 얼마나 담겼는지 구한다. pfs: [{id, g: 빈 무게}], cur: 지금 고른 것, near: 원두를 재지 않았을 때 견줄 양
// alts: 무게가 비슷해 헷갈릴 수 있는 다른 조합
export function grounds(total, pfs, cur, beans, near = 18) {
  const known = pfs.filter(p => p.g > 0).map(p => ({ id: p.id, g: r1(total - p.g) })), want = beans ?? near;
  const fit = known.filter(x => (beans != null ? Math.abs(x.g - beans) <= 1.5 : x.g >= 12 && x.g <= 24)).sort((a, b) => Math.abs(a.g - want) - Math.abs(b.g - want));
  if (!fit.length) return { g: null, off: known.length ? (known.find(x => x.id === cur) || known[0]).g : undefined };
  const same = fit.find(x => x.id === cur), best = same && Math.abs(same.g - want) - Math.abs(fit[0].g - want) < 0.5 ? same : fit[0], alts = fit.filter(x => x !== best);
  return { ...best, ...(alts.length ? { alts } : {}) };
}
