// 핸드드립의 그림. 쌓인 물을 계단으로 그린다. 면은 채우지 않고 가는 선과 작은 점만 쓴다
import { SPEED, clockOf, lineOf, turnsOf } from './drip.js';

// 붓는 모양을 위에서 본 그림. 바깥 원이 드리퍼, 안쪽 원이 커피다. 선이 물줄기가 지나갈 길이고 점이 시작하는 자리
const coil = (r, turns, from = 0, back = false) => {
  const n = Math.round(turns * 24),
    p = Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / 24) * 2 * Math.PI - Math.PI / 2,
        d = from + ((r - from) * i) / n;
      return `${(60 + d * Math.cos(a)).toFixed(1)} ${(60 + d * Math.sin(a)).toFixed(1)}`;
    });
  return `<path class="go" pathLength="100" d="M${(back ? p.reverse() : p).join('L')}"/>`;
};
const DOT = '<circle class="dot" cx="60" cy="60" r="4"/>',
  CONE = '<path d="M20 26h80L68 82H52z"/><path d="M52 82v10h16V82"/>',
  ART = {
    spread: () => coil(38, 4) + DOT,
    spiral: () => coil(32, 3) + DOT,
    inward: () => coil(36, 3, 0, true) + '<circle class="dot" cx="60" cy="24" r="4"/>',
    ring: () => coil(12, 2, 6) + DOT,
    center: () =>
      '<circle class="wave" cx="60" cy="60" r="14"/><circle class="wave two" cx="60" cy="60" r="14"/><circle class="dot" cx="60" cy="60" r="6"/>',
    swirl: () =>
      '<path class="go" pathLength="100" d="M60 14a46 46 0 1 1-32.500 13.500"/><path class="tip" d="M17 32l11-5 3 12"/><path d="M34 60q13-9 26 0t26 0"/>',
  };
export const shape = k =>
  ART[k]
    ? `<svg viewBox="0 0 120 120" aria-hidden="true">${k === 'swirl' ? '<circle cx="60" cy="60" r="36"/>' : '<circle cx="60" cy="60" r="56"/><circle class="bed" cx="60" cy="60" r="43"/>'}${ART[k]()}</svg>`
    : `<svg viewBox="0 0 120 120" aria-hidden="true">${CONE}${
        k === 'cool'
          ? '<path class="go" pathLength="100" d="M60 34v34"/><path class="tip" d="M53 61l7 8 7-8"/>'
          : k === 'open'
            ? '<path class="go" pathLength="100" d="M60 92v22"/>'
            : '<path class="bar" d="M46 97h28"/>'
      }</svg>`;

const at = (l, t) => {
  const i = l.findIndex(p => p[0] >= t);
  if (i < 0) return l.at(-1)[1];
  if (!i) return l[0][1];
  const [a, b] = [l[i - 1], l[i]];
  return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
};
// 부을 순서. 눈금 대신 부을 물과 때를 계단 위에 적는다
export function steps(stages, end) {
  const top = stages.at(-1).to * 1.16,
    X = t => +((t / (end * 1.16)) * 100).toFixed(2),
    Y = w => +(100 - (w / top) * 100).toFixed(2),
    line = lineOf(stages, end);
  return (
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${line.map(([t, w]) => `${X(t)} ${Y(w)}`).join('L')}" fill="none" stroke="var(--w)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>` +
    stages
      .map((s, i) => {
        const x = X(i ? s.at + 3 : 1);
        return `<span class="a" style="left:${x}%;bottom:calc(${100 - Y(s.to)}% + 8px)">${s.to}g<small>${i || s.sw !== 'close' || stages.length < 2 ? clockOf(s.at) : '뜸 ·'}${s.sw ? ` 스위치 ${s.sw === 'open' ? '열고' : '닫고'}` : ''}</small></span>`;
      })
      .join('') +
    turnsOf(stages)
      .map(x => `<span class="e" style="left:${X(x.at)}%"><small>${clockOf(x.at)} 스위치 ${x.k === 'open' ? '열기' : '닫기'}</small></span>`)
      .join('') +
    `<span class="c" style="left:${X(end)}%;top:${Y(stages.at(-1).to)}%">${clockOf(end)}쯤<br>드리퍼 빼기</span>`
  );
}
// 작은 그림(chart.js의 spark)에 넣을 모양
export const small = (t, w) => ({ t, p: w });
export const drawnSteps = (stages, end) => {
  const l = lineOf(stages, end);
  return small(
    l.map(p => p[0]),
    l.map(p => p[1]),
  );
};

// 붓는 동안과 다 부은 뒤의 그래프. o: {data, stages, end, now, i, live, whole}
// stages의 at은 손을 따라 밀린 때다. 앞으로 부을 것만 지금 자리에서 이어 긋는다. whole이면 계획을 통째로 옅게 깐다
export function draw(svg, o) {
  const W = svg.clientWidth,
    H = svg.clientHeight;
  if (!W || !H) return;
  const { data: d, stages, end, now } = o,
    goal = stages.at(-1).to,
    last = [...d.w].reverse().find(v => v != null) ?? 0,
    xMax = Math.ceil((Math.max(end, now) + 12) / 30) * 30,
    top = Math.max(goal, last) * 1.08,
    [L, R, T, B] = [44, 16, 14, 26],
    X = t => L + (t / xMax) * (W - L - R),
    Y = w => H - B - (Math.min(top, Math.max(0, w)) / top) * (H - T - B),
    pt = ([t, w]) => `${X(t).toFixed(1)} ${Y(w).toFixed(1)}`,
    path = (l, more) => `<path d="M${l.map(pt).join('L')}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
  let h = [0, ...stages.map(s => s.to)]
    .map(
      w =>
        `<line x1="${L}" x2="${W - R}" y1="${Y(w).toFixed(1)}" y2="${Y(w).toFixed(1)}" stroke="var(--line)"/><text x="${L - 10}" y="${(Y(w) + 4).toFixed(1)}" text-anchor="end">${w}</text>`,
    )
    .join('');
  const gap = (30 / xMax) * (W - L - R) < 46 ? 60 : 30;
  for (let t = 0; t <= xMax; t += gap)
    h += `<text x="${X(t).toFixed(1)}" y="${H - 4}" text-anchor="${t === xMax ? 'end' : 'middle'}">${clockOf(t)}</text>`;
  const line = lineOf(stages, end);
  if (o.whole) h += path(line, 'stroke="var(--ghost)" stroke-width="1.5"');
  else if (now < end) {
    // 지금 붓는 차례에서 남은 물과 그 뒤의 차례
    const [cur, ...rest] = stages.slice(o.i),
      from = Math.min(now + (14 * xMax) / (W - L - R), end),
      go = [[from, Math.max(last, at(line, from) > cur.to ? last : 0)]],
      reach = Math.min(from + Math.max(0, cur.to - last) / (cur.rate || SPEED), (rest[0] ? Math.max(rest[0].at, from) : end) - 0.5);
    if (cur.to > last) go.push([Math.max(from, reach), cur.to]);
    for (const [k, s] of rest.entries()) {
      const next = rest[k + 1],
        t = Math.max(s.at, go.at(-1)[0]);
      go.push([t, go.at(-1)[1]], [Math.min(t + (s.to - s.from) / (s.rate || SPEED), (next ? next.at : end) - 0.5), s.to]);
    }
    go.push([end, go.at(-1)[1]]);
    h += path(go, 'stroke="var(--ink)" stroke-opacity=".45" stroke-width="1.5"');
    for (const s of rest)
      if (s.at > from) {
        const y = Y(at(go, s.at));
        h += `<circle cx="${X(s.at).toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="var(--bg)" stroke="var(--mute)" stroke-width="1.5"/><text x="${(X(s.at) + 9).toFixed(1)}" y="${(y + 21).toFixed(1)}" class="tag">${clockOf(s.at)}</text>`;
      }
    h += `<circle cx="${X(end).toFixed(1)}" cy="${Y(go.at(-1)[1]).toFixed(1)}" r="4" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/><text x="${X(end).toFixed(1)}" y="${(Y(go.at(-1)[1]) + 26).toFixed(1)}" text-anchor="middle" class="goal">${clockOf(end)}</text>`;
  }
  // 스위치를 여닫는 때
  for (const x of turnsOf(stages))
    if (o.whole || x.at > now)
      h += `<line x1="${X(x.at).toFixed(1)}" x2="${X(x.at).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--edge)" stroke-dasharray="2 5"/><text x="${(X(x.at) + 8).toFixed(1)}" y="${H - B - 10}" class="tag">${clockOf(x.at)} ${x.k === 'open' ? '열기' : '닫기'}</text>`;
  const seen = d.t.map((t, i) => [t, d.w[i]]).filter(p => p[1] != null);
  if (seen.length) {
    if (o.live) seen.push([now, last]);
    h += path(seen, `stroke="var(--w)" stroke-width="${o.live ? 3 : 2}"`);
    const e = seen.at(-1);
    h += `<circle cx="${X(e[0]).toFixed(1)}" cy="${Y(e[1]).toFixed(1)}" r="5" fill="var(--w)" stroke="var(--bg)" stroke-width="2"/>`;
  } else if (o.live)
    h += `<circle cx="${X(now).toFixed(1)}" cy="${Y(at(line, now)).toFixed(1)}" r="5" fill="var(--w)" stroke="var(--bg)" stroke-width="2"/>`; // 저울이 없으면 계획 위에 지금 자리를 찍는다
  svg.innerHTML = h;
}
