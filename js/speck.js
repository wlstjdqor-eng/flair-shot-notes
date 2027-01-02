// 가루 사진에서 입자 크기를 잰다. 측정판(화면에 띄운 동그라미 넷)이나 100원 동전(지름 24mm)을 찾아 자로 쓰고, 밝은 바탕 위의 어두운 알갱이를 하나씩 센다
// 사진은 { w, h, data }로 받는다. data는 RGBA. 화면도 저장도 모른다
export const COIN = 24;
// 측정판에서 동그라미 가운데끼리의 거리(mm). 동그라미는 동전과 같은 크기다
export const BOARD = { w: 100, h: 70 };
const REACH = 62; // 측정판의 가운데에서 위아래로 이만큼(mm)까지만 센다. 그 밖에는 화면의 글과 닫기 단추가 있다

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
    g = spread(spread(img.g, w, h, 1, Math.max), w, h, 1, Math.min), // 잔가루를 지운다. 더 크게 지우면 밝은 동전의 얇은 테두리도 사라진다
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
  // 겹치는 것은 가장 뚜렷한 하나만. 다만 동전 안의 숫자 0도 뚜렷한 동그라미라, 그것을 품은 큰 동그라미가 있으면 큰 쪽이 동전이다
  const own = [],
    holds = (a, b) => a.r > b.r * 1.5 && Math.hypot(a.x - b.x, a.y - b.y) + b.r < a.r * 1.08;
  for (const c of found.sort((a, b) => b.q - a.q || b.r - a.r)) {
    const hit = own.filter(o => Math.hypot(o.x - c.x, o.y - c.y) < Math.max(o.r, c.r) * 1.2);
    if (hit.length && !(c.q > 0.6 && hit.every(o => holds(c, o)))) continue;
    for (const o of hit) own.splice(own.indexOf(o), 1);
    own.push(c);
  }
  return own;
}

// 동전의 가장자리를 다시 짚는다. 동전에는 테두리의 안쪽 선과 구슬 무늬가, 한쪽에는 두께와 그림자의 선이 더 있다.
// 가운데와 크기를 조금씩 옮기며 둘레의 선이 얼마나 또렷하게 이어지는지 재고, 가장 또렷한 것에 버금가는 원 가운데 바깥 것을 고른다
// sure: 거기에 동그라미가 있는 줄 이미 안다. 안에 가루가 쌓여 있어도 된다
function rim(g, w, h, c, sure) {
  const k = Math.max(1, c.r / 110),
    R = c.r / k,
    half = Math.ceil(R * 1.4),
    W = 2 * half + 1,
    p = new Float32Array(W * W).fill(NaN),
    n = Math.max(1, Math.round(k));
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const u = Math.round(c.x + (x - half) * k),
        v = Math.round(c.y + (y - half) * k);
      if (u < 0 || v < 0 || u + n > w || v + n > h) continue;
      let t = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t += g[(v + j) * w + u + i];
      p[y * W + x] = t / n / n;
    }
  const gx = new Float32Array(W * W),
    gy = new Float32Array(W * W);
  for (let y = 1; y < W - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x,
        a = p[i - W + 1] + 2 * p[i + 1] + p[i + W + 1] - p[i - W - 1] - 2 * p[i - 1] - p[i + W - 1],
        b = p[i + W - 1] + 2 * p[i + W] + p[i + W + 1] - p[i - W - 1] - 2 * p[i - W] - p[i - W + 1];
      if (a === a && b === b) ((gx[i] = a), (gy[i] = b));
    }
  const N = 90,
    dirs = Array.from({ length: N }, (_, i) => [Math.cos((i * 2 * Math.PI) / N), Math.sin((i * 2 * Math.PI) / N)]),
    clear = (x, y, r) => {
      let s = 0;
      for (const [co, si] of dirs) {
        let m = 0;
        for (let d = -1; d <= 1; d++) {
          const u = Math.round(x + co * (r + d)),
            v = Math.round(y + si * (r + d));
          if (u < 0 || v < 0 || u >= W || v >= W) continue;
          const i = v * W + u;
          m = Math.max(m, Math.abs(gx[i] * co + gy[i] * si));
        }
        s += Math.min(1, m / 100);
      }
      return s / N;
    },
    far = Math.ceil(R * 0.1),
    rings = [];
  for (let r = R * 0.84; r < R * 1.17; r += 1) {
    let best = { x: half, y: half, r, q: 0 };
    for (const step of [3, 1]) {
      const { x, y } = best,
        m = step === 3 ? far : 2;
      for (let dy = -m; dy <= m; dy += step)
        for (let dx = -m; dx <= m; dx += step) {
          const q = clear(x + dx, y + dy, r);
          if (q > best.q) best = { x: x + dx, y: y + dy, r, q };
        }
    }
    rings.push(best);
  }
  const top = Math.max(...rings.map(o => o.q)),
    out = rings.findLast((o, i) => o.q >= top * 0.94 && o.q >= (rings[i - 1]?.q || 0) && o.q >= (rings[i + 1]?.q || 0));
  if (!out || top < (sure ? 0.5 : 0.45)) return null;
  // 가루가 둥글게 모인 자리는 동전이 아니다. 동전의 안은 밝기가 고르다
  let sum = 0,
    sq = 0,
    m = 0;
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const v = p[y * W + x];
      if (v !== v || Math.hypot(x - out.x, y - out.y) > out.r * 0.88) continue;
      sum += v;
      sq += v * v;
      m++;
    }
  if (!sure && Math.sqrt(Math.max(0, sq / m - (sum / m) ** 2)) > (sum / m) * 0.24) return null;
  return { x: c.x + (out.x - half) * k, y: c.y + (out.y - half) * k, r: out.r * k, edge: out.q };
}

// 측정판의 동그라미 넷을 차례대로(긴 변을 따라 둘, 맞은편 둘). 가루에 덮여 못 찾은 것은 나머지의 자리에서 짚어 찾는다. 측정판이 아니면 null
function board(g, w, h, l) {
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    diag = Math.hypot(BOARD.w, BOARD.h),
    lean = Math.atan2(BOARD.h, BOARD.w),
    guess = [];
  for (const a of l)
    for (const b of l) {
      const one = (a.r + b.r) / COIN, // 1mm
        d = far(a, b) / one,
        way = Math.atan2(b.y - a.y, b.x - a.x),
        at = (x, y, t) => ({
          x: a.x + (x * Math.cos(t) - y * Math.sin(t)) * one,
          y: a.y + (x * Math.sin(t) + y * Math.cos(t)) * one,
          r: (a.r + b.r) / 2,
        });
      for (const [side, turn] of [
        [BOARD.w, 0],
        [BOARD.h, -Math.PI / 2],
        [diag, -lean],
      ])
        if (Math.abs(d / side - 1) < 0.08)
          for (const s of [1, -1])
            guess.push([at(0, 0, 0), at(BOARD.w, 0, way + turn * s), at(BOARD.w, BOARD.h * s, way + turn * s), at(0, BOARD.h * s, way + turn * s)]);
    }
  let best = null;
  for (const q of guess) {
    const own = q.map(p => l.find(c => far(c, p) < p.r * 0.5)),
      n = own.filter(Boolean).length;
    if (n < 2 || (best && n < best.n)) continue;
    if (best && best.n === n && n > 2) continue;
    // 셋을 알면 넷째는 평행사변형의 나머지 꼭짓점이다
    const all = own.map((c, i) => {
      if (c) return { ...c, edge: 1 };
      const [e, f, k] = [1, 2, 3].map(j => own[(i + j) % 4]),
        p = e && f && k ? { x: e.x + k.x - f.x, y: e.y + k.y - f.y, r: (e.r + k.r) / 2 } : q[i];
      let top = null;
      for (const dy of [0, -0.15, 0.15])
        for (const dx of [0, -0.15, 0.15]) {
          const c = top && top.edge > 0.75 ? null : rim(g, w, h, { x: p.x + dx * p.r, y: p.y + dy * p.r, r: p.r }, true);
          if (c && Math.abs(c.r / p.r - 1) < 0.1 && (!top || c.edge > top.edge)) top = c;
        }
      return top;
    });
    if (all.some(c => !c)) continue;
    const sum = all.reduce((s, c) => s + c.edge, 0);
    if (!best || n > best.n || sum > best.sum) best = { n, sum, all };
  }
  return best && best.all.map(({ x, y, r }) => ({ x, y, r }));
}
// 측정판의 네 자리에서, 사진의 어디에서나 1mm가 몇 칸인지. 비스듬히 찍은 것도 바로잡힌다
function plane(q) {
  // mm의 네모(0~1)를 사진의 네 점으로 옮기는 투영
  const [a, b, c, d] = q,
    sx = a.x - b.x + c.x - d.x,
    sy = a.y - b.y + c.y - d.y,
    x1 = b.x - c.x,
    x2 = d.x - c.x,
    y1 = b.y - c.y,
    y2 = d.y - c.y,
    det = x1 * y2 - x2 * y1,
    G = (sx * y2 - x2 * sy) / det,
    H = (x1 * sy - sx * y1) / det,
    A = b.x - a.x + G * b.x,
    B = d.x - a.x + H * d.x,
    D = b.y - a.y + G * b.y,
    E = d.y - a.y + H * d.y,
    // 사진의 자리에서 네모의 자리로 되돌려 그 둘레의 넓이 비율을 본다
    J = A * (E - H * a.y) - B * (D - G * a.y) + a.x * (D * H - E * G);
  const scale = (x, y) => {
    const u = (E - a.y * H) * x + (a.x * H - B) * y + B * a.y - a.x * E,
      v = (a.y * G - D) * x + (A - a.x * G) * y + a.x * D - A * a.y,
      k = (D * H - E * G) * x + (B * G - A * H) * y + A * E - B * D,
      W = (G * u + H * v) / k + 1;
    return Math.sqrt(Math.abs(J / W ** 3) / (BOARD.w * BOARD.h));
  };
  scale.out = (x, y) => {
    const v = (a.y * G - D) * x + (A - a.x * G) * y + a.x * D - A * a.y,
      k = (D * H - E * G) * x + (B * G - A * H) * y + A * E - B * D;
    return Math.abs(v / k - 0.5) * BOARD.h > REACH;
  };
  return scale;
}

// 멀리서 찍은 사진은 알갱이가 몇 칸밖에 되지 않아 작은 것을 놓친다. 매끄럽게 키워 놓고 센다
function enlarge(g, w, h, k) {
  const W = Math.floor(w * k),
    H = Math.floor(h * k),
    o = new Uint8Array(W * H),
    // 한 줄에서 이웃 네 칸의 몫(캣멀 롬)
    row = (n, max) =>
      Array.from({ length: n }, (_, i) => {
        const u = (i + 0.5) / k - 0.5,
          a = Math.floor(u),
          t = u - a;
        return [
          [-1, 0, 1, 2].map(d => Math.min(max - 1, Math.max(0, a + d))),
          [((2 - t) * t - 1) * t, (3 * t - 5) * t * t + 2, ((4 - 3 * t) * t + 1) * t, (t - 1) * t * t].map(v => v / 2),
        ];
      }),
    X = row(W, w),
    line = new Map(),
    wide = y => {
      if (!line.has(y)) {
        const l = new Float32Array(W);
        for (let x = 0; x < W; x++) {
          const [p, q] = X[x];
          l[x] = g[y * w + p[0]] * q[0] + g[y * w + p[1]] * q[1] + g[y * w + p[2]] * q[2] + g[y * w + p[3]] * q[3];
        }
        line.set(y, l);
        line.delete(y - 6);
      }
      return line.get(y);
    };
  row(H, h).forEach(([p, q], y) => {
    const [a, b, c, d] = p.map(wide);
    for (let x = 0; x < W; x++) o[y * W + x] = Math.min(255, Math.max(0, a[x] * q[0] + b[x] * q[1] + c[x] * q[2] + d[x] * q[3] + 0.5));
  });
  return o;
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
      else if (d[i] > Math.min(peak[to], peak[o]) * 0.8) {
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

// 크기마다 알갱이가 몇 개인지. STEPS는 μm를 배율로 나눈 칸이다
export const STEPS = Array.from({ length: 33 }, (_, i) => Math.round(100 * 2 ** (i / 6.4)));
const bell = l => {
  const o = STEPS.map(s => l.reduce((n, d) => n + Math.exp(-0.5 * (Math.log(d / s) / 0.11) ** 2), 0)),
    top = Math.max(...o);
  return o.map(v => Math.round((v / top) * 100));
};
// 한 알씩의 분포(curve)를 무게의 분포로. 그래프는 이것을 그린다. 평균 크기가 그 가운데에 온다
export const heft = curve => {
  const l = curve.map((v, i) => v * STEPS[i] ** 3),
    top = Math.max(...l);
  return l.map(v => (v / top) * 100);
};
// 크기 순으로 늘어놓고 무게를 쌓아 올려 q만큼 되는 크기
const weighed = (l, q) => {
  const all = l.reduce((s, [d, n]) => s + n * d ** 3, 0);
  let s = 0;
  for (const [d, n] of l) {
    const v = n * d ** 3;
    if (s + v >= all * q) return [d, (all * q - s) / v];
    s += v;
  }
  return [l.at(-1)[0], 1];
};
// 예전 기록(한 알씩의 평균)을 지금의 평균으로. 곡선에 남은 분포에서 셈한다. 곡선을 그릴 때 번진 만큼(0.11) 되돌린다
export function fromCurve(curve) {
  const step = Math.log(2) / 6.4,
    l = curve.map((n, i) => [100 * 2 ** (i / 6.4), n]),
    at = q => {
      const [d, t] = weighed(l, q);
      return Math.round(d * Math.exp((t - 0.5) * step - 3 * 0.11 ** 2));
    };
  return { um: at(0.5), lo: at(0.1), hi: at(0.9) };
}
// 평균 크기: 무게로 가운데인 크기(이보다 굵은 가루와 고운 가루의 무게가 같다). 한 알씩의 평균은 잔가루가 몇 알 떨어졌는지에 따라 크게 흔들린다.
// 실제 사진(24, 27, 30클릭을 다섯 장씩)에서 한 알씩의 평균은 17%, 1%씩 커졌고 이것은 9%, 8%씩 고르게 커졌다.
// 아주 작은 먼지는 사진이 얼마나 또렷한지에 따라 세기도 하고 못 세기도 하므로, 그 35%보다 작은 것은 개수에서 뺀다
export function average(sizes, least = 0) {
  const l = [...sizes].sort((a, b) => a - b).map(d => [d, 1]),
    [mid] = weighed(l, 0.5),
    use = l.filter(([d]) => d >= Math.max(mid * 0.35, least)),
    at = q => Math.round(weighed(use, q)[0]);
  return { um: at(0.5), lo: at(0.1), hi: at(0.9), n: use.length, floor: mid * 0.35, curve: bell(use.map(([d]) => d)) };
}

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
  // 측정판이면 넷을 다 쓴다. 사람이 짚어 고쳤으면 그대로 따른다
  const four = taps.length ? null : board(g, w, h, coins);
  if (four) coins = four;
  const base = { w, h, board: !!four, coins: coins.map(({ x, y, r }) => ({ x, y, r })), spots: [] };
  if (!coins.length) return { ...base, err: 'coin' };
  // 1mm가 20칸쯤 되게 키운다. 이미 크거나 사진이 너무 크면 그대로 센다
  const zoom = Math.min(2, 20 / ((2 * med(coins.map(c => c.r))) / COIN), Math.sqrt(125e5 / (w * h)));
  if (zoom < 1.15) return { ...base, ...count(g, w, h, coins, seen, four, tint(img, 1)) };
  const big = c => ({ x: c.x * zoom, y: c.y * zoom, r: c.r * zoom }),
    r = count(
      enlarge(g, w, h, zoom),
      Math.floor(w * zoom),
      Math.floor(h * zoom),
      coins.map(big),
      seen.map(big),
      four && four.map(big),
      tint(img, zoom),
    );
  return { ...base, ...r, spots: r.spots.map(p => p.map(v => v / zoom)) };
}
// 사진의 한 칸이 얼마나 붉고 누런지
const tint =
  ({ w, h, data }, k) =>
  (x, y) => {
    const i = (Math.min(h - 1, Math.floor(y / k)) * w + Math.min(w - 1, Math.floor(x / k))) * 4;
    return data[i] - data[i + 2];
  };
// 동전으로 자를 만들고 가루를 센다. seen: 동전이 아닌 동그라미까지. 그 안은 세지 않는다
function count(g, w, h, coins, seen, four, hue) {
  // 1mm가 몇 칸인지. 가까운 동전을 더 믿는다
  const mm = four
    ? plane(four)
    : (x, y) => {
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
  if (bg.mid < 70) return { spots: [], err: 'dark' };
  const cut = 200 - (200 - Math.min(dark, 110)) * 0.56, // 알갱이 둘레의 옅은 그림자를 빼려고 한가운데보다 조금 어둡게
    pale = dark + (cut - dark) * 0.8,
    size = mm(w / 2, h / 2),
    least = Math.max(3.5, size * 0.12),
    seenAt = away,
    stack = new Int32Array(w * h),
    found = [],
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
      cy = (box.y0 + box.y1) / 2;
    if (mm.out && mm.out(cx, cy)) continue;
    const m = mm(cx, cy),
      long = Math.max(box.x1 - box.x0, box.y1 - box.y0) / m;
    if (long > 9) {
      lumps += n;
      continue;
    }
    const px = Array.from(stack.subarray(0, n)),
      rows = Array.from({ length: box.y1 - box.y0 + 1 }, () => [w, 0]);
    let tone = 0,
      warm = 0;
    for (const p of px) {
      const r = rows[((p / w) | 0) - box.y0],
        x = p % w;
      tone += f[p];
      warm += hue(x, (p / w) | 0);
      if (x < r[0]) r[0] = x;
      if (x > r[1]) r[1] = x;
    }
    const solid = n / hull(rows, box.y0),
      parts = solid < 0.9 && n > 40 ? split(px, w, box) : [n];
    if (solid < 0.35 || tone / n > pale) continue; // 실, 금, 나뭇결, 은피
    // 여럿이 엉긴 덩이는 나눠도 크기를 믿을 수 없다. 세지 않는다
    if (parts.length > 3 || solid < (parts.length > 1 ? 0.62 : 0.72)) {
      lumps += n;
      continue;
    }
    found.push({ parts, m, cx, cy, n, warm: warm / n });
  }
  // 은피는 원두보다 훨씬 누렇다. 조명에 따라 색이 다르므로 이 사진의 가루들에 견준다
  const usual = found.length ? med(found.map(o => o.warm)) : 0;
  for (const { parts, m, cx, cy, n, warm } of found) {
    if (warm > usual + 28) continue;
    for (const a of parts) {
      const d = (2 * Math.sqrt(a / Math.PI)) / m;
      if (d * m < least) continue;
      if (d > 2.6) {
        lumps += a;
        continue;
      }
      fine += a;
      grains.push(d * 1000);
    }
    spots.push([cx, cy, Math.sqrt(n / Math.PI)]);
  }
  // 뭉친 데가 많아도 낱낱이 떨어진 것이 넉넉하면 그것으로 잰다
  if (lumps > fine * (grains.length < 300 ? 1 : 3)) return { spots: [], err: 'clump' };
  if (grains.length < 40) return { spots: [], err: dark > 105 && all > w * h * 0.02 ? 'dark' : 'few' };
  const r = average(grains, (least / size) * 1000),
    rs = coins.map(c => c.r),
    warn = [
      (r.floor / 1000) * size < least && 'far',
      lumps > fine * 0.3 && 'clump',
      grains.length < 150 && 'few',
      Math.max(...rs) / Math.min(...rs) > (four ? 1.25 : 1.07) && 'tilt',
    ].filter(Boolean);
  return { um: r.um, lo: r.lo, hi: r.hi, n: r.n, curve: r.curve, spots, warn };
}
