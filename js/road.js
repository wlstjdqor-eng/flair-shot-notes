// 추출하는 동안 앞으로 갈 길. 목표 곡선을 그대로 쫓게 하지 않고, 내비게이션처럼 지금 누르는 자리에서 남은 길을 다시 낸다. 화면을 모르는 순수한 계산.
// 목표를 제자리에 박아 두면 맞추려고 힘을 자꾸 고치게 되고, 그러면 압력이 흔들려 물길이 생긴다. 그래서
// 1. 길은 늘 지금 압력에서 시작해 완만하게 이어진다. 벗어난 만큼을 보여 주지 않으니 쫓을 것이 없다. WIDE 안이면 목표대로 누른 것이다
// 2. 적시기와 가압은 시계가 아니라 손을 따라간다. 늦으면 기다리고, 먼저 누르면 거기서부터 잇는다
// 3. 많이 벗어나면 지금 압력을 그대로 이어 간다. 푸는 쪽은 안전하니 서서히 돌아오는 길을 내고, 더 누르는 쪽은 흐름이 느릴 때만 낸다
// 4. 끝은 시간이 아니라 무게다. 지금 흐름으로 목표 무게에 닿을 때를 어림한다
import { sway } from './read.js';

export const WIDE = 0.8; // 목표에서 이만큼(바)까지는 벗어난 것이 아니다. 샷 화면의 "추출 양상"이 목표대로라고 말하는 폭과 같다
const FAST = 3,
  SLOW = 5; // 목표보다 이만큼(초) 빨리, 늦게 끝날 것 같으면 빠른 편, 느린 편. 이것도 "추출 양상"과 같다
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Road {
  constructor() {
    this.path = [];
    this.marks = [];
    this.clear();
  }
  // hand: 압력을 알아 손을 따라가는 중. step: 지금 하는 일(pi 적시기, ramp 가압, hold 유지)
  // path: 길을 잇는 [초, 바]. marks: 길에서 짚어 줄 곳 [무엇, 초, 바]. pi는 적시기의 끝, top은 닿을 압력
  // due: 지금부터 목표대로 하면 끝날 때, end: 지금 흐름으로 끝날 때, sure: end를 흐름에서 읽었는지. pace: 'fast', 'slow'
  // away: 목표에서 많이 벗어났는지, stay: 그대로 이어 가는지, back: 목표로 돌아가는지(goal 바까지). shaky: 힘이 흔들리는지, over: 레버를 푸는 중
  clear() {
    this.step = 'pi';
    this.pace = this.hint = '';
    this.full = this.top = this.end = this.from = this.here = null;
    this.hand = this.soaked = this.sure = this.shaky = this.away = this.stay = this.back = this.over = false;
    this.e = this.due = this.keep = this.since = 0;
  }
  // 0.1초마다. r: 레시피, d: 지금까지 받은 신호(누르기 전이면 null), drip: 레버를 푼 뒤 더 떨어지는 양
  feed(r, d, drip = 0) {
    const n = d ? d.t.length : 0,
      e = n ? d.t[n - 1] : 0;
    if (!n || e < this.e) this.clear();
    const dt = e - this.e,
      soft = (was, to, sec) => (was == null || !dt ? to : was + (to - was) * Math.min(1, dt / sec)), // 길이 튀지 않고 미끄러지게
      main = Math.max(1, r.total - r.piT - r.ramp),
      gap = r.holdP - r.piP,
      slope = Math.max(0.1, gap / Math.max(0.5, r.ramp));
    this.e = e;
    // a초 전부터 b초 전까지의 평균
    const mean = (k, a, b = 0) => {
      let s = 0,
        c = 0;
      for (let i = n - 1; i >= 0 && e - d.t[i] <= a; i--)
        if (d[k][i] != null && e - d.t[i] >= b) {
          s += d[k][i];
          c++;
        }
      return c ? s / c : null;
    };
    const p = n ? (mean('p', 0.35) ?? mean('p', 2)) : null;
    if (p == null) {
      if (this.hand) return this; // 압력 신호가 잠깐 끊겼다
      // 아직 누르지 않았거나 압력계가 없다. 정해 둔 곡선 그대로
      const full = r.piT + r.ramp;
      this.due = this.end = r.total;
      this.path = [
        [0, 0],
        [Math.min(1, r.piT), r.piP],
        [r.piT, r.piP],
        [full, r.holdP],
        [r.total, r.endP],
      ];
      this.marks = [r.piP > 0 && r.piT > 0 && ['pi', r.piT, r.piP], ['top', full, r.holdP]].filter(Boolean);
      return this;
    }
    this.hand = true;
    const w = mean('w', 0.35),
      had = w ?? 0,
      mid = r.piP + gap / 2,
      wet = r.piP + WIDE, // 여기까지는 적시는 압력
      was = mean('p', 1.9, 1.4),
      rising = was != null && p - was >= 0.3,
      out = had >= 0.5 || e >= r.piT, // 커피가 나왔거나 정해 둔 적시기가 지났다. 그 전에 높은 압력에서 멈춰 있으면 세게 적시는 것이다
      reach = gap < 1 ? r.holdP - WIDE : Math.max(mid, r.holdP - WIDE);
    if (was != null && !rising) this.soaked = true; // 처음 적시는 압력까지 올라가는 것을 가압으로 읽지 않는다
    // 유지로 들어갔는지: 목표 압력에 거의 닿았거나, 그보다 낮은 데서 자리를 잡고 커피가 나온다
    if (this.full == null) {
      if (p >= reach) {
        this.full = e + Math.max(0, r.holdP - p) / slope;
        this.top = e;
      } else if (was != null && !rising && e > 4 && ((p > wet && had >= 2) || (p >= mid && e >= r.piT + 3) || had >= 10)) {
        this.full = e;
        this.top = e - 2;
      }
    }
    const pressing = rising && (p >= mid || (p > wet && this.soaked));
    this.step = this.full != null ? 'hold' : pressing || (out && (p >= mid || (this.step === 'ramp' && p > wet))) ? 'ramp' : 'pi';
    // from: 가압을 시작할 때. 적시는 동안에는 정해 둔 때까지, 그 뒤로는 누를 때까지 기다린다. 누르기 시작하면 지금 압력에서 이어진다
    if (this.full != null) this.from = this.full - r.ramp;
    else if (this.step === 'pi' && e >= r.piT) this.from = e;
    else this.from = soft(this.from, this.step === 'pi' ? r.piT : e - clamp((p - r.piP) / slope, 0, r.ramp), 0.35);
    const { from } = this,
      full = from + r.ramp,
      due = (this.due = full + main),
      held = this.top == null ? 0 : e - this.top;
    // 끝날 때. 흐름이 자리를 잡을수록 목표에서 실제 흐름으로 옮겨 간다
    let k = 0,
      raw = due;
    const past = mean('w', 1.75, 1.4),
      flow = w == null || past == null ? null : Math.max(0, (w - past) / 1.4);
    if (flow != null && this.step !== 'pi') {
      const rest = Math.max(0, r.yield - drip - had),
        part = had / r.yield,
        rush = part >= 0.05 && part < 0.35 && flow > ((1.4 * r.yield) / (main + r.ramp)) * (this.pace === 'fast' ? 0.85 : 1); // 커피가 나오자마자 쏟아진다
      if (this.step === 'hold') k = clamp(Math.max((part - 0.1) / 0.2, (held - 4) / 4), 0, 1);
      raw = due + (e + Math.min(90, rest / Math.max(0.05, flow)) - due) * k;
      const late = raw - due,
        hint =
          rush || (k >= 0.5 && late < (this.pace === 'fast' ? 1 - FAST : -FAST))
            ? 'fast'
            : k >= 0.5 && held >= 5 && late > (this.pace === 'slow' ? SLOW - 1.5 : SLOW)
              ? 'slow'
              : '';
      if (hint !== this.hint) {
        this.hint = hint;
        this.since = e;
      }
      if (rest > 5 && e - this.since >= (rush ? 0.5 : 1.2)) this.pace = hint; // 잠깐 그런 것에는 말을 바꾸지 않는다
    }
    this.sure = k >= 0.5;
    this.end = Math.max(soft(this.end, raw, 0.8), e + 0.3);
    this.over = this.full != null && (d.p[n - 1] ?? p) < 0.55 * Math.max(...d.p.filter((x, i) => x != null && e - d.t[i] < 2.5));
    this.shaky = !this.over && held >= 5 && sway(d, Math.max(this.top + 1, e - 5), e) >= (this.shaky ? 0.3 : 0.45);
    // 목표에서 벗어난 만큼과, 그대로 갈지 돌아갈지
    const { pace, end } = this,
      level = t => r.holdP + (r.endP - r.holdP) * clamp((t - full) / Math.max(1, end - full), 0, 1),
      dev = pace === 'fast' ? p - level(e) : held >= 2 && (pace || !this.shaky) ? (mean('p', 1.5) ?? p) - level(e - 0.7) : 0;
    this.away = Math.abs(dev) > (this.away ? WIDE - 0.2 : WIDE);
    this.stay = pace === 'fast' ? dev < 0 : pace === 'slow' ? dev > 0 : this.away && dev < 0;
    this.back = this.step === 'hold' && this.away && !this.stay;
    this.keep = soft(this.keep, this.stay ? 1 : 0, 0.6);
    // 길의 처음. 작은 떨림에는 천천히, 일부러 옮긴 힘에는 바로 따라간다. 흔들리는 동안에는 그 가운데를 지난다
    this.here = soft(this.here, p, this.shaky ? 2.5 : this.step === 'hold' && Math.abs(p - this.here) < 0.4 ? 0.8 : 0.2);
    if (pace === 'fast') this.here = Math.min(this.here, p);
    const { here } = this;
    if (this.step === 'pi') {
      const wet = t => here + (r.piP - here) * Math.min(1, (t - e) / 1.5);
      this.path = [[e, here], e + 1.5 < from && [e + 1.5, r.piP], from > e && [from, wet(from)], [full, r.holdP], [end, r.endP]].filter(Boolean);
      this.marks = [from - e > 0.5 && r.piP > 0 && ['pi', from, wet(from)], ['top', full, r.holdP]].filter(Boolean);
    } else if (full > e && pace !== 'fast') {
      const top = e + Math.max(0.1, (r.holdP - here) / slope);
      this.path = [
        [e, here],
        [top, r.holdP],
        [Math.max(end, top + 1), r.endP],
      ];
      this.marks = here < r.holdP - 0.5 ? [['top', top, r.holdP]] : [];
    } else {
      const join = e + Math.max(4, Math.abs(here - level(e)) / 0.4), // 돌아가더라도 1초에 0.4바보다 급하지 않게
        back = t => (t < join ? here + ((level(join) - here) * (t - e)) / (join - e) : level(t)),
        same = t => (here < level(e) ? Math.min(here, level(t)) : here),
        meet = r.endP === r.holdP ? e : full + ((here - r.holdP) / (r.endP - r.holdP)) * (end - full), // 내려오는 목표가 지금 압력과 만날 때
        to = t => back(t) + (same(t) - back(t)) * this.keep;
      this.goal = Math.round(level(join) * 2) / 2;
      this.path = [e, meet, join, end]
        .filter(t => t >= e && t <= end)
        .sort((a, b) => a - b)
        .map(t => [t, pace === 'fast' ? Math.min(here, to(t)) : to(t)]); // 빠르면 더 누르는 길은 내지 않는다
      this.marks = this.back && join < end - 2 ? [['top', join, level(join)]] : [];
    }
    return this;
  }
  // 그때 길의 자리(바)
  at(t) {
    const l = this.path,
      i = l.findIndex(x => x[0] >= t);
    if (i < 0) return l.length ? l[l.length - 1][1] : 0;
    if (!i) return l[0][1];
    const [a, x] = l[i - 1],
      [b, y] = l[i];
    return b - a < 1e-6 ? y : x + ((y - x) * (t - a)) / (b - a);
  }
}
