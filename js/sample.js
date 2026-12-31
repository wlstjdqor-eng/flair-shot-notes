// 지어낸 가루 사진. 예시 기록과 시험에 쓴다. 찍는 법을 보여 주는 본보기이기도 하다. 답을 알고 그리므로 재는 것이 맞는지 견줄 수 있다
import { COIN } from './speck.js';

const dice = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// scale: 1mm가 몇 칸인지, um: 가운데 크기, wide: 크기가 흩어진 정도, coins: 동전의 자리 [가로, 세로] 0~1
export function sample({
  w = 1200,
  h = 900,
  scale = 10,
  um = 780,
  wide = 0.32,
  n = 420,
  seed = 7,
  coins = [
    [0.15, 0.22],
    [0.86, 0.74],
  ],
  paper = [236, 232, 226],
  shade = 0.12,
  noise = 3,
  blur = 1,
  tilt = 0,
  grain = 0,
  roast = 1,
  chaff = 0,
} = {}) {
  const rnd = dice(seed),
    norm = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()),
    px = [0, 1, 2].map(() => new Float32Array(w * h)),
    at = y => scale * (1 + tilt * (y / h - 0.5)); // 비스듬히 찍으면 아래쪽이 더 크다
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = 1 - shade * (x / w) - shade * 0.6 * (y / h) - grain * (0.5 + 0.5 * Math.sin(y / 9 + 3 * Math.sin(x / 170) + Math.sin(y / 31)));
      for (let c = 0; c < 3; c++) px[c][y * w + x] = paper[c] * l;
    }
  // 다각형 채우기. 가장자리는 칸을 4×4로 나누어 부드럽게
  const fill = (p, col, a = 1) => {
    const ys = p.map(q => q[1]),
      xs = p.map(q => q[0]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(h - 1, Math.max(...ys)); y++) {
      const x0 = Math.max(0, Math.floor(Math.min(...xs))),
        x1 = Math.min(w - 1, Math.ceil(Math.max(...xs))),
        cov = new Float32Array(Math.max(0, x1 - x0 + 1));
      for (let s = 0; s < 4; s++) {
        const v = y + (s + 0.5) / 4,
          cut = [];
        p.forEach((q, i) => {
          const o = p[(i + 1) % p.length];
          if (q[1] <= v !== o[1] <= v) cut.push(q[0] + ((v - q[1]) / (o[1] - q[1])) * (o[0] - q[0]));
        });
        cut.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cut.length; i += 2)
          for (let x = Math.max(x0, Math.floor(cut[i])); x <= Math.min(x1, cut[i + 1]); x++)
            cov[x - x0] += Math.max(0, Math.min(x + 1, cut[i + 1]) - Math.max(x, cut[i])) / 4;
      }
      cov.forEach((v, i) => {
        if (v) for (let c = 0; c < 3; c++) px[c][y * w + x0 + i] += (col[c] - px[c][y * w + x0 + i]) * Math.min(1, v) * a;
      });
    }
  };
  const round = (x, y, r, k = 90) =>
    Array.from({ length: k }, (_, i) => [x + r * Math.cos((i * 2 * Math.PI) / k), y + r * Math.sin((i * 2 * Math.PI) / k)]);
  const set = coins.map(([u, v]) => ({ x: u * w, y: v * h, r: (COIN / 2) * at(v * h) }));
  for (const { x, y, r } of set) {
    // 한쪽으로 번지는 그림자
    for (let i = 24; i > 0; i--) fill(round(x + r * 0.05, y + r * 0.06, r * (0.95 + i * 0.0045)), [50, 46, 42], 0.03);
    fill(round(x, y, r, 160), [120, 120, 122]);
    fill(round(x - r * 0.006, y - r * 0.006, r * 0.975, 160), [205, 205, 206]);
    fill(round(x, y, r * 0.93, 160), [150, 150, 152]);
    fill(round(x + r * 0.006, y + r * 0.006, r * 0.915, 160), [186, 186, 188]);
    for (let i = 0; i < 26; i++) {
      const t = Math.PI * (0.15 + i * 0.066);
      fill(round(x + r * 0.8 * Math.cos(t), y - r * 0.8 * Math.sin(t), r * 0.045, 7), [128, 128, 130]);
    }
    // 가운데의 숫자
    const bar = (a, b, c, d) =>
      fill(
        [
          [a, b],
          [c, b],
          [c, d],
          [a, d],
        ].map(([p, q]) => [x + p * r, y + q * r]),
        [132, 132, 134],
      );
    bar(-0.52, -0.3, -0.4, 0.32);
    for (const m of [-0.12, 0.34]) {
      fill(
        round(x + m * r, y, r * 0.3, 40).map(([p, q]) => [x + m * r + (p - x - m * r) * 0.62, q]),
        [132, 132, 134],
      );
      fill(
        round(x + m * r, y, r * 0.18, 40).map(([p, q]) => [x + m * r + (p - x - m * r) * 0.55, q]),
        [186, 186, 188],
      );
    }
  }
  const sizes = [],
    placed = [];
  for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) {
    const x = w * (0.5 + 0.2 * norm()),
      y = h * (0.5 + 0.2 * norm()),
      d = Math.min(2.2, Math.max(0.12, (um / 1000) * Math.exp(-3 * wide * wide + wide * norm()))),
      r = (d / 2) * at(y);
    if (x < r * 2 || y < r * 2 || x > w - r * 2 || y > h - r * 2 || set.some(c => Math.hypot(c.x - x, c.y - y) < c.r * 1.15 + r)) continue;
    if (placed.some(o => Math.hypot(o[0] - x, o[1] - y) < (o[2] + r) * 0.97)) continue;
    placed.push([x, y, r]);
    const k = 9 + Math.floor(rnd() * 5),
      turn = rnd() * 7,
      long = 1 + rnd() * 0.35,
      p = Array.from({ length: k }, (_, j) => {
        const t = (j * 2 * Math.PI) / k,
          q = 1 + (rnd() - 0.5) * 0.42,
          a = Math.cos(t) * q * long,
          b = (Math.sin(t) * q) / long;
        return [a * Math.cos(turn) - b * Math.sin(turn), a * Math.sin(turn) + b * Math.cos(turn)];
      }),
      area = Math.abs(p.reduce((s, a, j) => s + a[0] * p[(j + 1) % k][1] - a[1] * p[(j + 1) % k][0], 0)) / 2,
      f = r / Math.sqrt(area / Math.PI),
      body = p.map(([a, b]) => [x + a * f, y + b * f]),
      tone = (0.8 + rnd() * 0.5) * roast;
    fill(
      body.map(([a, b]) => [a + r * 0.16, b + r * 0.2]),
      [70, 60, 52],
      0.22,
    );
    fill(body, [74 * tone, 48 * tone, 32 * tone]);
    fill(
      p.map(([a, b]) => [x - r * 0.2 + a * f * 0.35, y - r * 0.2 + b * f * 0.3]),
      [104 * tone, 72 * tone, 50 * tone],
      0.7,
    );
    if (rnd() < chaff)
      fill(
        p.map(([a, b]) => [x + a * f * 0.5, y + r * 0.2 + b * f * 0.25]),
        [190, 165, 130],
        0.8,
      );
    sizes.push(d);
    i++;
  }
  // 초점과 노이즈
  for (const c of px)
    for (let turn = 0; turn < blur; turn++)
      for (const s of [1, w]) {
        const o = c.slice();
        for (let i = s; i < c.length - s; i++) c[i] = (o[i - s] + 2 * o[i] + o[i + s]) / 4;
      }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const e = noise ? norm() * noise : 0;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = px[c][i] + e;
    data[i * 4 + 3] = 255;
  }
  sizes.sort((a, b) => a - b);
  const all = sizes.reduce((s, d) => s + d ** 3, 0);
  let s = 0;
  const mid = sizes.find(d => (s += d ** 3) >= all / 2);
  return { w, h, data, um: Math.round(mid * 1000), coins: set };
}
