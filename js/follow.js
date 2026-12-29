// 저울에 올라오는 순서를 따라가며 원두, 담긴 커피, 컵을 알아챈다. 화면과 블루투스를 모르는 순수한 계산.
// 단계: cup(도징 컵) → beans(원두) → pf(커피 담은 포터필터) → lift(포터필터 내리기) → glass(추출 컵) → ready
//      off = 앞 샷의 컵이 아직 저울에 있어 비워지기를 기다림
const r1 = x => Math.round(x * 10) / 10;
export const NAMES = { cup: '원두', beans: '원두', pf: '포터필터', lift: '포터필터', glass: '컵' };

export class Follow {
  constructor(use = {}) { this.use = use; this.empty = null; this.reset(); }
  first() { return this.use.dose === false ? (this.use.pf === false ? 'glass' : 'pf') : 'cup'; }
  reset(busy = false) { this.step = busy ? 'off' : this.first(); this.next = this.first(); this.win = []; this.low = 0; this.cup = this.beans = this.pf = this.glass = null; this.load = 0; this.hold = false; }
  go(step) { this.step = step; this.win = []; this.low = 0; }
  skip() { this.go({ off: this.next, cup: this.use.pf === false ? 'glass' : 'pf', beans: this.use.pf === false ? 'glass' : 'pf', pf: 'glass', lift: 'glass' }[this.step] || this.step); }
  // 컵이 올라간 채로 취소했을 때: 컵을 한 번 내렸다가 올리면 다시 이어진다
  waitGlass() { this.go('off'); this.next = 'glass'; }
  // 영점을 잡은 뒤 호출. 저울 눈금 0 = 지금 올라가 있는 무게
  zeroed() { this.empty = -this.tareLoad; this.win = []; this.hold = false; }
  tare(load, type) { this.tareLoad = load; this.hold = true; this.win = []; return { type }; }
  net() { return this.step === 'beans' ? this.load - this.cup : this.load; }

  // 저울이 다시 연결되면 눈금 기준이 바뀌었을 수 있다
  relink() { this.empty = null; this.win = []; }

  // 빈 저울 기준과 지금 올라간 무게만 갱신한다. 다른 화면을 보는 동안에도 부른다
  base(t, w) {
    this.still = false; if (w == null || this.hold) return false;
    this.win.push([t, w]); while (t - this.win[0][0] > 0.8) this.win.shift();
    const ws = this.win.map(x => x[1]), lo = Math.min(...ws), hi = Math.max(...ws);
    const still = this.still = this.win.length >= 5 && t - this.win[0][0] >= 0.6 && hi - lo <= 0.25;
    if (this.empty == null) { if (!still) { this.load = 0; return false; } this.empty = Math.abs(w) < 3 || w < 0 ? w : 0; }
    // 빈 저울이 음수로 멈춰 있으면(저울에서 직접 영점을 누른 경우 등) 그 값을 새 기준으로 삼는다
    if (still && w - this.empty < -1) { this.empty = w; }
    this.load = w - this.empty; return true;
  }

  // t: 초, w: 저울 눈금(g). 일어난 일이 있으면 돌려준다
  feed(t, w) {
    if (!this.base(t, w)) return null;
    const L = this.load, still = this.still;
    // 비었는데 눈금이 0이 아니면 영점을 다시 잡는다. 사용자가 저울의 영점을 직접 누를 일이 없게
    if (still && !['off', 'beans', 'lift'].includes(this.step) && Math.abs(L) < 0.5 && Math.abs(this.empty) > 0.5) return this.tare(0, 'zero');
    this.low = this.step === 'beans' && L < Math.min(this.cup * 0.5, this.cup - 3) || this.step === 'lift' && L < this.pf * 0.5 || this.step === 'off' && still && L < 2 ? this.low + 1 : 0;

    if (this.step === 'off') { if (this.low) { this.go(this.next); return { type: 'step' }; } return null; }
    if (this.step === 'beans') {
      if (this.low >= 2) {
        if (this.beans == null) { this.go('cup'); return { type: 'step' }; }
        this.go(this.use.pf === false ? 'glass' : 'pf'); return { type: 'beans', g: this.beans };
      }
      if (still && L - this.cup >= 5) this.beans = r1(L - this.cup);
      return null;
    }
    if (this.step === 'lift') { if (this.low >= 2) { this.go('glass'); return { type: 'step' }; } if (still && L > this.pf + 0.3) { this.pf = r1(L); return { type: 'pf', total: this.pf }; } return null; }
    if (!still) return null;
    const cupBack = this.cup != null && L > this.cup - 1.5 && L < this.cup + 30;
    if (this.step === 'cup' && L >= 350 && this.use.pf !== false) { this.pf = r1(L); this.go('lift'); return { type: 'pf', total: this.pf }; } // 원두를 재지 않고 바로 포터필터
    if (this.step === 'cup' && L > 5) {
      if (cupBack && L > this.cup + 5) { this.beans = r1(L - this.cup); this.go('beans'); return { type: 'step' }; } // 컵을 들고 원두를 담아 온 경우
      this.cup = L; this.go('beans'); return this.tare(L, 'tare');
    }
    if (this.step === 'pf') {
      if (cupBack) {
        const g = L - this.cup;
        if (g < 1.5) { this.beans = null; this.go('beans'); return this.tare(L, 'tare'); }
        if (this.beans != null && Math.abs(g - this.beans) >= 1) { this.beans = r1(g); return { type: 'beans', g: this.beans }; }
        return null;
      }
      if (L >= 100) { this.pf = r1(L); this.go('lift'); return { type: 'pf', total: this.pf }; }
    }
    if (this.step === 'glass' && L >= 15) {
      if (this.pf != null && Math.abs(L - this.pf) < 5) { this.pf = r1(L); this.go('lift'); return { type: 'pf', total: this.pf }; }
      this.glass = r1(L); this.go('ready'); return this.tare(L, 'glass');
    }
    return null;
  }
  // 추출을 기다리는 동안 컵을 치웠는지 (저울 눈금 기준)
  glassGone(w) { this.low = this.glass != null && w != null && w < -this.glass * 0.5 ? this.low + 1 : 0; return this.low >= 2; }
}

// 포터필터 무게에서 담긴 커피 양을 구한다. empties: 바스켓별 빈 포터필터 무게
export function grounds(total, empties, basketId, beans) {
  const calc = id => (empties[id] > 0 ? r1(total - empties[id]) : null), fits = g => g != null && (beans != null ? Math.abs(g - beans) <= 1.5 : g >= 12 && g <= 24);
  const cur = calc(basketId); if (cur == null && !Object.values(empties).some(x => x > 0)) return { g: null };
  if (fits(cur)) return { g: cur, basketId };
  const other = beans != null && Object.keys(empties).find(id => id !== basketId && fits(calc(id)));
  return other ? { g: calc(other), basketId: other } : { g: null, off: cur };
}
