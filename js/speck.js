// 가루 사진에서 입자 크기를 잰다. 100원 동전(지름 24mm)을 찾아 자로 쓰고, 밝은 바탕 위의 어두운 알갱이를 하나씩 센다
// 사진은 { w, h, data }로 받는다. data는 RGBA. 화면도 저장도 모른다
export const COIN = 24;

const med = l => [...l].sort((a, b) => a - b)[l.length >> 1];
const gray = ({ w, h, data }) => {
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8;
  return g;
};
// 네모 칸의 평균으로 줄인다
function shrink(g, w, h, k) {
  const W = Math.floor(w / k),
    H = Math.floor(h / k),
    o = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0,
        n = 0;
      for (let v = Math.floor(y * k); v < Math.floor((y + 1) * k); v++)
        for (let u = Math.floor(x * k); u < Math.floor((x + 1) * k); u++) {
          s += g[v * w + u];
          n++;
        }
      o[y * W + x] = s / n;
    }
  return { g: o, w: W, h: H };
}
// 둘레 r칸에서 가장 밝은(또는 어두운) 값
function spread(g, w, h, r, f) {
  const a = new Float32Array(g.length),
    b = new Float32Array(g.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = g[y * w + x];
      for (let d = Math.max(-r, -x); d <= r && x + d < w; d++) v = f(v, g[y * w + x + d]);
      a[y * w + x] = v;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = a[y * w + x];
      for (let d = Math.max(-r, -y); d <= r && y + d < h; d++) v = f(v, a[(y + d) * w + x]);
      b[y * w + x] = v;
    }
  return b;
}

// 작게 줄인 사진에서 같은 크기의 동그라미를 찾는다. 가장자리마다 안팎으로 r만큼 떨어진 곳에 표를 주면 가운데에 표가 모인다
function circles(img, near) {
  const { w, h } = img,
    g = spread(spread(img.g, w, h, 3, Math.max), w, h, 3, Math.min), // 가루를 지운다
    gx = new Float32Array(w * h),
    gy = new Float32Array(w * h),
    m = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        a = g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1],
        b = g[i + w - 1] + 2 * g[i + w] + g[i + w + 1] - g[i - w - 1] - 2 * g[i - w] - g[i - w + 1],
        s = Math.hypot(a, b);
      m[i] = s;
      if (s) {
        gx[i] = a / s;
        gy[i] = b / s;
      }
    }
  const cut = Math.max(14, Float32Array.from(m).sort()[Math.floor(m.length * 0.86)]),
    edge = [];
  for (let i = 0; i < m.length; i++) if (m[i] >= cut) edge.push(i);
  const found = [],
    lo = 13,
    hi = Math.min(w, h) * 0.32,
    vote = new Float32Array(w * h);
  // 동그라미의 둘레가 실제로 얼마나 이어져 있는지
  const ring = (cx, cy, r) => {
    let n = 0;
    for (let k = 0; k < 90; k++) {
      const c = Math.cos((k * Math.PI) / 45),
        s = Math.sin((k * Math.PI) / 45),
        wide = Math.max(1.5, r * 0.04);
      let ok = false;
      for (let d = -wide; d <= wide && !ok; d += 0.75) {
        const x = Math.round(cx + c * (r + d)),
          y = Math.round(cy + s * (r + d)),
          i = y * w + x;
        ok = x > 0 && y > 0 && x < w && y < h && m[i] >= cut && Math.abs(gx[i] * c + gy[i] * s) > 0.85;
      }
      if (ok) n++;
    }
    return n / 90;
  };
  for (let r = lo; r < hi; r += Math.max(1, r * 0.025)) {
    vote.fill(0);
    for (const i of edge) {
      const x = i % w,
        y = (i - x) / w;
      for (const s of [-r, r]) {
        const u = Math.round(x + gx[i] * s),
          v = Math.round(y + gy[i] * s);
        if (u > 0 && v > 0 && u < w - 1 && v < h - 1) vote[v * w + u]++;
      }
    }
    const top = [];
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (!vote[i] || (near && Math.hypot(x - near.x, y - near.y) > r)) continue;
        let s = 0;
        for (const d of [-w - 1, -w, -w + 1, -1, 0, 1, w - 1, w, w + 1]) s += vote[i + d];
        if (s > r * 1.4) top.push([s, x, y]);
      }
    top.sort((a, b) => b[0] - a[0]);
    const kept = [];
    for (const [, x, y] of top.slice(0, 400)) {
      if (kept.some(k => Math.hypot(k[0] - x, k[1] - y) < r * 0.5)) continue;
      kept.push([x, y]);
      if (kept.length > 12) break;
      // 가운데를 조금씩 옮겨 가장 잘 맞는 자리로
      let best = { x, y, r, q: ring(x, y, r) };
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const q = ring(x + dx, y + dy, r);
          if (q > best.q) best = { x: x + dx, y: y + dy, r, q };
        }
      if (best.q > (near ? 0.4 : 0.55)) found.push(best);
    }
  }
  // 겹치는 것은 가장 뚜렷한 하나만
  const own = [];
  for (const c of found.sort((a, b) => b.q - a.q || b.r - a.r))
    if (!own.some(o => Math.hypot(o.x - c.x, o.y - c.y) < Math.max(o.r, c.r) * 1.2)) own.push(c);
  return own;
}

// 원래 크기의 사진에서 동전의 가장자리를 다시 짚는다. 동전에는 테두리의 안쪽 선이, 한쪽에는 그림자의 선이 더 있다.
// 가운데를 맞춘 뒤, 같은 거리로 길게 이어지는 선 가운데 가장 바깥 것이 동전의 가장자리다. 그림자의 선은 거리가 들쭉날쭉해 걸러진다
function rim(g, w, h, c) {
  let { x, y, r } = c;
  const N = 240,
    at = (u, v) => {
      const a = Math.floor(u),
        b = Math.floor(v);
      if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) return NaN;
      const p = u - a,
        q = v - b,
        i = b * w + a;
      return (g[i] * (1 - p) + g[i + 1] * p) * (1 - q) + (g[i + w] * (1 - p) + g[i + w + 1] * p) * q;
    },
    // 가운데에서 바깥으로 나가며 밝기가 크게 바뀌는 곳들. [방향, 거리, 바뀐 크기]
    rays = (lo, hi) => {
      const step = Math.max(0.5, r / 260),
        half = Math.max(1, Math.round((r * 0.007) / step)),
        n = Math.round(((hi - lo) * r) / step),
        out = [];
      for (let k = 0; k < N; k++) {
        const t = (k * 2 * Math.PI) / N,
          co = Math.cos(t),
          si = Math.sin(t),
          line = Array.from({ length: n + 1 }, (_, i) => at(x + co * (r * lo + i * step), y + si * (r * lo + i * step))),
          d = line.map((_, i) => {
            let a = 0;
            for (let j = 1; j <= half; j++) a += line[i + j] - line[i - j];
            return Math.abs(a) / half;
          });
        const l = [];
        for (let i = 1; i < n; i++) if (d[i] > 6 && d[i] >= d[i + 1] && d[i] > d[i - 1]) l.push([t, r * lo + i * step, d[i]]);
        if (l.length) out.push(l);
      }
      return out;
    };
  let k = null;
  for (let turn = 0; turn < 3; turn++) {
    const l = rays(turn ? 0.93 : 0.89, turn ? 1.07 : 1.11);
    if (l.length < N * 0.5) return null;
    k = wave(l.map(o => o.find(p => p[2] > 0.5 * Math.max(...o.map(v => v[2])))));
    if (!k) return null;
    x += k[1];
    y += k[2];
    r = k[0];
  }
  const tall = t => k[3] * Math.cos(2 * t) + k[4] * Math.sin(2 * t);
  const all = rays(0.9, 1.12),
    weak = med(all.map(o => Math.max(...o.map(p => p[2])))) * 0.33,
    far = all.flatMap(o => o.filter(p => p[2] > weak).map(p => ({ t: p[0], q: p[1] / (r + tall(p[0])) }))),
    on = q => far.filter(p => Math.abs(p.q - q) < 0.009);
  // 그늘진 쪽에서는 동전과 그림자가 이어져 보이므로 둘레의 40%만 이어져도 된다
  let q = 1.1;
  while (q > 0.94 && new Set(on(q).map(p => p.t)).size < N * 0.4) q -= 0.003;
  if (q > 0.94) {
    for (let turn = 0; turn < 3; turn++) q = med(on(q).map(p => p.q));
    r *= q;
  }
  return Math.abs(r / c.r - 1) < 0.2 ? { x, y, r } : null;
}
// r(θ) = a + b·cosθ + c·sinθ + d·cos2θ + e·sin2θ. 벗어난 점은 덜어 내며 맞춘다
function wave(pts) {
  let use = pts,
    k = null;
  const row = t => [1, Math.cos(t), Math.sin(t), Math.cos(2 * t), Math.sin(2 * t)];
  for (let turn = 0; turn < 6; turn++) {
    const A = Array.from({ length: 5 }, () => new Float64Array(6));
    for (const [t, v] of use) {
      const f = row(t);
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) A[i][j] += f[i] * f[j];
        A[i][5] += f[i] * v;
      }
    }
    for (let i = 0; i < 5; i++) {
      let p = i;
      for (let j = i + 1; j < 5; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      [A[i], A[p]] = [A[p], A[i]];
      if (Math.abs(A[i][i]) < 1e-9) return null;
      for (let j = 0; j < 5; j++) {
        if (j === i) continue;
        const f = A[j][i] / A[i][i];
        for (let q = i; q < 6; q++) A[j][q] -= f * A[i][q];
      }
    }
    k = A.map((a, i) => a[5] / a[i]);
    const off = pts.map(([t, v]) => Math.abs(v - row(t).reduce((s, f, i) => s + f * k[i], 0))),
      lim = Math.max(k[0] * 0.004, med(off) * 2.5);
    use = pts.filter((_, i) => off[i] <= lim);
    if (use.length < 20) return null;
  }
  return k;
}

// 바탕의 밝기. 그늘이 져도 되게 칸마다 재고, 동전이나 가루로 덮인 칸은 옆 칸에서 메운다
function ground(g, w, h, coins) {
  const k = Math.max(8, Math.round(Math.max(w, h) / 72)),
    W = Math.ceil(w / k),
    H = Math.ceil(h / k),
    b = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const l = new Uint32Array(256);
      let n = 0;
      for (let v = y * k; v < Math.min(h, (y + 1) * k); v += 2)
        for (let u = x * k; u < Math.min(w, (x + 1) * k); u += 2) {
          l[g[v * w + u]]++;
          n++;
        }
      let c = 0,
        i = 255;
      for (; i > 0 && c < n * 0.25; i--) c += l[i];
      const cx = (x + 0.5) * k,
        cy = (y + 0.5) * k;
      b[y * W + x] = coins.some(o => Math.hypot(o.x - cx, o.y - cy) < o.r * 1.15 + k) ? NaN : i + 1;
    }
  const all = [...b].filter(v => v === v),
    mid = all.length ? med(all) : 128;
  for (let i = 0; i < b.length; i++) if (!(b[i] > mid * 0.6)) b[i] = NaN;
  for (let turn = 0; turn < 200 && b.some(v => v !== v); turn++) {
    const o = b.slice();
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (o[y * W + x] === o[y * W + x]) continue;
        let s = 0,
          n = 0;
        for (let v = Math.max(0, y - 1); v <= Math.min(H - 1, y + 1); v++)
          for (let u = Math.max(0, x - 1); u <= Math.min(W - 1, x + 1); u++)
            if (o[v * W + u] === o[v * W + u]) {
              s += o[v * W + u];
              n++;
            }
        if (n) b[y * W + x] = s / n;
      }
  }
  for (let i = 0; i < b.length; i++) if (b[i] !== b[i]) b[i] = mid;
  return { b, k, W, H, mid };
}
// 바탕에 견준 밝기 0~255 (바탕 = 200)
function flat(g, w, h, { b, k, W, H }) {
  const o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const v = Math.min(H - 1.001, Math.max(0, y / k - 0.5)),
      j = Math.floor(v),
      q = v - j,
      j2 = Math.min(H - 1, j + 1);
    for (let x = 0; x < w; x++) {
      const u = Math.min(W - 1.001, Math.max(0, x / k - 0.5)),
        i = Math.floor(u),
        p = u - i,
        i2 = Math.min(W - 1, i + 1),
        t = (b[j * W + i] * (1 - p) + b[j * W + i2] * p) * (1 - q) + (b[j2 * W + i] * (1 - p) + b[j2 * W + i2] * p) * q;
      o[y * w + x] = Math.min(255, (g[y * w + x] / t) * 200);
    }
  }
  return o;
}

// 붙어 있는 알갱이를 잘록한 데서 나눈다. 가장자리에서 먼 곳부터 채워 가다 두 덩이가 만날 때, 만나는 곳이 잘록하면 다른 알갱이다
function split(px, w, box) {
  const W = box.x1 - box.x0 + 3,
    H = box.y1 - box.y0 + 3,
    d = new Int32Array(W * H),
    ids = px.map(i => ((i / w) | 0) * W - (box.y0 - 1) * W + (i % w) - (box.x0 - 1));
  for (const i of ids) d[i] = 1e6;
  for (let i = W + 1; i < d.length; i++) if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 3, d[i - W] + 3, d[i - W - 1] + 4, d[i - W + 1] + 4);
  for (let i = d.length - W - 2; i >= 0; i--) if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 3, d[i + W] + 3, d[i + W + 1] + 4, d[i + W - 1] + 4);
  const own = new Int32Array(W * H).fill(-1),
    up = [],
    peak = [],
    size = [],
    root = i => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
  for (const i of ids.sort((a, b) => d[b] - d[a])) {
    let to = -1;
    for (const s of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) {
      if (own[i + s] < 0) continue;
      const o = root(own[i + s]);
      if (to < 0 || to === o) to = o;
      else if (d[i] > Math.min(peak[to], peak[o]) * 0.72) {
        const [a, b] = peak[to] >= peak[o] ? [to, o] : [o, to];
        up[b] = a;
        size[a] += size[b];
        size[b] = 0;
        to = a;
      } else if (peak[o] > peak[to]) to = o;
    }
    if (to < 0) {
      to = up.length;
      up.push(to);
      peak.push(d[i]);
      size.push(0);
    }
    own[i] = to;
    size[to]++;
  }
  return size.filter((n, i) => up[i] === i && n);
}
// 볼록하게 감싼 넓이
function hull(rows, y0) {
  const p = [];
  rows.forEach(([a, b], i) => p.push([a, y0 + i], [b + 1, y0 + i], [a, y0 + i + 1], [b + 1, y0 + i + 1]));
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = l => {
      const o = [];
      for (const q of l) {
        while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop();
        o.push(q);
      }
      o.pop();
      return o;
    },
    k = [...turn(p), ...turn(p.reverse())];
  return Math.abs(k.reduce((s, a, i) => s + a[0] * k[(i + 1) % k.length][1] - a[1] * k[(i + 1) % k.length][0], 0)) / 2;
}

// 크기마다의 양. 넓은 쪽에 무게를 둔다. STEPS는 μm를 배율로 나눈 칸이다
export const STEPS = Array.from({ length: 33 }, (_, i) => Math.round(100 * 2 ** (i / 6.4)));
const bell = grains => {
  const o = STEPS.map(s => grains.reduce((n, [d, v]) => n + v * Math.exp(-0.5 * (Math.log(d / s) / 0.11) ** 2), 0)),
    top = Math.max(...o);
  return o.map(v => Math.round((v / top) * 100));
};
// 부피로 줄을 세워 q만큼 온 자리의 크기. 가운데(0.5)가 평균 크기다
const share = (l, q) => {
  const all = l.reduce((s, x) => s + x[1], 0);
  let s = 0;
  for (const [d, v] of l) if ((s += v) >= all * q) return d;
  return l.at(-1)[0];
};

// taps: 사람이 짚어 준 자리(사진의 칸). 동전이 있는 곳을 누르면 넣고, 이미 찾은 동전을 누르면 뺀다
// 답: { um, lo, hi, n, curve, coins, spots, warn } 또는 { err }. err와 warn은 coin 동전 없음, dark 바탕이 어두움, few 가루가 적음, clump 뭉침, far 너무 멂, tilt 비스듬함
export function measure(img, taps = []) {
  const { w, h } = img,
    g = gray(img),
    k = Math.max(1, Math.max(w, h) / 640),
    tiny = shrink(g, w, h, k),
    up = c => rim(g, w, h, { x: (c.x + 0.5) * k, y: (c.y + 0.5) * k, r: c.r * k });
  let seen = circles(tiny)
    .slice(0, 14)
    .map(c => ({ ...up(c), q: c.q }))
    .filter(c => c.r);
  // 동전은 여러 개여도 크기가 같다. 비슷한 크기끼리 모아 가장 뚜렷한 무리를 고른다
  const team = c => seen.filter(o => Math.abs(o.r / c.r - 1) < 0.18),
    worth = c => team(c).reduce((s, o) => s + o.q ** 2, 0),
    lead = seen.reduce((a, c) => (!a || worth(c) > worth(a) + 1e-9 ? c : a), null);
  let coins = lead ? team(lead) : [];
  for (const t of taps) {
    const on = coins.find(c => Math.hypot(c.x - t.x, c.y - t.y) < c.r);
    if (on) {
      coins = coins.filter(c => c !== on);
      continue;
    }
    const got = [
      ...seen,
      ...circles(tiny, { x: t.x / k, y: t.y / k })
        .slice(0, 3)
        .map(up),
    ]
      .filter(c => c && c.r && Math.hypot(c.x - t.x, c.y - t.y) < c.r)
      .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    if (got) coins.push(got);
  }
  const base = { w, h, coins: coins.map(({ x, y, r }) => ({ x, y, r })), spots: [] };
  if (!coins.length) return { ...base, err: 'coin' };
  // 1mm가 몇 칸인지. 가까운 동전을 더 믿는다
  const mm = (x, y) => {
    let s = 0,
      n = 0;
    for (const c of coins) {
      const v = 1 / (Math.hypot(c.x - x, c.y - y) ** 2 + c.r ** 2);
      s += v * ((2 * c.r) / COIN);
      n += v;
    }
    return s / n;
  };
  const bg = ground(g, w, h, [...coins, ...seen]),
    f = flat(g, w, h, bg),
    away = new Uint8Array(w * h);
  for (const c of [...coins, ...seen]) {
    const R = c.r * 1.1;
    for (let y = Math.max(0, Math.floor(c.y - R)); y < Math.min(h, c.y + R); y++) {
      const s = Math.sqrt(Math.max(0, R * R - (y - c.y) ** 2));
      away.fill(1, y * w + Math.max(0, Math.floor(c.x - s)), y * w + Math.max(0, Math.min(w, Math.ceil(c.x + s))));
    }
  }
  // 가루의 어두움을 보고 바탕과의 가운데쯤에서 가른다
  const bars = new Uint32Array(256);
  let all = 0;
  for (let i = 0; i < f.length; i++) if (!away[i] && f[i] < 125) (bars[f[i]]++, all++);
  let c = 0,
    dark = 0;
  while (dark < 255 && (c += bars[dark]) < all / 2) dark++;
  if (bg.mid < 70) return { ...base, err: 'dark' };
  const cut = 200 - (200 - Math.min(dark, 110)) * 0.56, // 알갱이 둘레의 옅은 그림자를 빼려고 한가운데보다 조금 어둡게
    size = mm(w / 2, h / 2),
    least = Math.max(3.5, size * 0.12),
    seenAt = away,
    stack = new Int32Array(w * h),
    grains = [],
    spots = [];
  let lumps = 0,
    fine = 0;
  for (let i = 0; i < f.length; i++) {
    if (seenAt[i] || f[i] >= cut) continue;
    let n = 1,
      j = 0;
    stack[0] = i;
    seenAt[i] = 1;
    const box = { x0: w, x1: 0, y0: h, y1: 0 };
    while (j < n) {
      const p = stack[j++],
        x = p % w,
        y = (p / w) | 0;
      if (x < box.x0) box.x0 = x;
      if (x > box.x1) box.x1 = x;
      if (y < box.y0) box.y0 = y;
      if (y > box.y1) box.y1 = y;
      for (const [q, ok] of [
        [p - 1, x > 0],
        [p + 1, x < w - 1],
        [p - w, y > 0],
        [p + w, y < h - 1],
      ])
        if (ok && !seenAt[q] && f[q] < cut) {
          seenAt[q] = 1;
          stack[n++] = q;
        }
    }
    if (n < least * least * 0.78 || !box.x0 || !box.y0 || box.x1 === w - 1 || box.y1 === h - 1) continue;
    const cx = (box.x0 + box.x1) / 2,
      cy = (box.y0 + box.y1) / 2,
      m = mm(cx, cy),
      long = Math.max(box.x1 - box.x0, box.y1 - box.y0) / m;
    if (long > 9) {
      lumps += n;
      continue;
    }
    const px = Array.from(stack.subarray(0, n)),
      rows = Array.from({ length: box.y1 - box.y0 + 1 }, () => [w, 0]);
    for (const p of px) {
      const r = rows[((p / w) | 0) - box.y0],
        x = p % w;
      if (x < r[0]) r[0] = x;
      if (x > r[1]) r[1] = x;
    }
    const solid = n / hull(rows, box.y0),
      parts = solid < 0.9 && n > 60 ? split(px, w, box) : [n];
    if (solid < 0.35) continue; // 실, 금, 나뭇결
    for (const a of parts) {
      const d = (2 * Math.sqrt(a / Math.PI)) / m;
      if (d * m < least) continue;
      if (d > 2.6) {
        lumps += a;
        continue;
      }
      fine += a;
      grains.push([d * 1000, d ** 3]);
    }
    spots.push([cx, cy, Math.sqrt(n / Math.PI)]);
  }
  grains.sort((a, b) => a[0] - b[0]);
  if (lumps > fine) return { ...base, err: 'clump' };
  if (grains.length < 40) return { ...base, err: dark > 105 && all > w * h * 0.02 ? 'dark' : 'few' };
  const um = Math.round(share(grains, 0.5)),
    rs = coins.map(c => c.r),
    warn = [
      (um / 1000) * size < 8 && 'far',
      lumps > fine * 0.3 && 'clump',
      grains.length < 150 && 'few',
      Math.max(...rs) / Math.min(...rs) > 1.07 && 'tilt',
    ].filter(Boolean);
  return { ...base, um, lo: Math.round(share(grains, 0.1)), hi: Math.round(share(grains, 0.9)), n: grains.length, curve: bell(grains), spots, warn };
}
