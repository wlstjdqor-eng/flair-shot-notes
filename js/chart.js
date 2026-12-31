// 시간축을 공유하는 압력·유량·무게 그래프. 압력을 크게, 유량과 무게는 아래에 나란히
const NS = [
  ['p', '압력', '바'],
  ['f', '유량', 'g/초'],
  ['w', '무게', 'g'],
];
const near = (t, x) => {
  let lo = 0,
    hi = t.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (t[m] < x) lo = m + 1;
    else hi = m;
  }
  return lo > 0 && x - t[lo - 1] < t[lo] - x ? lo - 1 : lo;
};
export function at(data, key, x) {
  if (!data || !data.t.length) return null;
  return data[key][near(data.t, x)];
}

let serial = 0;
export function mount(el) {
  el.dataset.gid = 'g' + serial++;
  el.innerHTML =
    '<div class="keys"></div>' +
    NS.map(
      ([k, n, u]) =>
        `<div class="panel ${k}" style="--c:var(--${k})"><div class="head"><div class="lab">${n}</div><output data-k="${k}">–<small>${u}</small></output><div class="aim" data-aim="${k}"></div></div><svg data-k="${k}" role="img" aria-label="${n} 그래프"></svg></div>`,
    ).join('');
  const c = { el, last: null };
  c.draw = o => {
    c.last = o;
    draw(el, o);
  };
  c.ro = new ResizeObserver(() => c.last && draw(el, c.last));
  c.ro.observe(el);
  c.value = (k, v, aim = '') => {
    const out = el.querySelector(`output[data-k=${k}]`),
      u = NS.find(n => n[0] === k)[2];
    out.classList.toggle('none', v == null);
    out.innerHTML = (v == null ? '–' : v.toFixed(1)) + `<small>${u}</small>`;
    el.querySelector(`[data-aim=${k}]`).innerHTML = aim;
  };
  // 손을 대고 있는 동안 그 시점의 값을 알려 주고, 떼면 null
  c.scrub = fn =>
    el.querySelectorAll('svg').forEach(s => {
      const off = () => fn(null),
        go = e => {
          const r = s.getBoundingClientRect(),
            x = ((e.clientX - r.left - 30) / (r.width - 42)) * c.last.xMax;
          fn(Math.max(0, Math.min(c.last.xMax, x)));
        };
      for (const x of ['pointermove', 'pointerdown']) s.addEventListener(x, go);
      for (const x of ['pointerleave', 'pointercancel']) s.addEventListener(x, off);
      s.addEventListener('pointerup', e => {
        if (e.pointerType !== 'mouse') off();
      });
    });
  return c;
}

// 가장 큰 값. 저울을 건드려 한두 번 튄 값은 뺀다
const usual = a => {
  const b = a.filter(x => x != null).sort((x, y) => x - y);
  return b.length ? b[Math.max(0, b.length - 1 - Math.floor(b.length * 0.015))] : 0;
};
// 앞으로 갈 길(road.js). 지금 누르는 자리의 조금 앞에서 시작하는 가는 선으로 긋고, 먼 데일수록 옅게 한다. 꺾이는 곳과 끝에만 점과 글을 둔다
// o: {path, at(t), now, end, goal, marks: [[초, 바, 글]…], dot}. dot이 있으면 지금 자리가 길 위에 있어 처음부터 긋는다
function ahead(o, id, { X, Y, right }) {
  const out = X(o.end) > right,
    end = out ? right : X(o.end),
    time = x => (x - X(0)) / (X(1) - X(0)),
    from = o.dot ? o.path[0][0] : Math.min(o.now + time(X(0) + 14), ...o.marks.filter(([t]) => t > o.now).map(([t]) => t)),
    to = time(end),
    spot = (t, p) => X(t).toFixed(1) + ' ' + Y(p).toFixed(1),
    now = Math.min(1, Math.max(0, (X(o.now) - X(0)) / Math.max(1, end - X(0)))).toFixed(3),
    shade = [
      [0, 0.25],
      [now, 0.25],
      [now, 0.85],
      [1, 0.25],
    ].map(([at, v]) => `<stop offset="${at}" stop-color="var(--ink)" stop-opacity="${v}"/>`),
    line = [[from, o.at(from)], ...o.path.filter(([t]) => t > from && t < to), [to, o.at(to)]].map(([t, p]) => spot(t, p));
  const mark = ([t, p, text]) => {
    const x = X(t),
      y = Y(p),
      up = y - Y(o.at(t + time(X(0) + 40))); // 여기서부터 올라가면 글은 오른쪽 아래의 빈 데에 둔다
    return x > right - 8 || t < o.now
      ? ''
      : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="var(--bg)" stroke="var(--mute)" stroke-width="1.5"/>` +
          (up > 4
            ? `<text x="${(x + (up > 24 ? 13 : 7)).toFixed(1)}" y="${(y + (up > 24 ? 5 : 21)).toFixed(1)}" class="tag">${text}</text>`
            : `<text x="${x.toFixed(1)}" y="${(o.at(o.now) <= p + 0.3 ? y - 13 : y + 25).toFixed(1)}" text-anchor="middle" class="tag">${text}</text>`);
  };
  const y = Y(o.at(to)),
    side = end > right - 56; // 오른쪽에 글을 둘 데가 없다
  return (
    (to > from
      ? `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${X(0)}" x2="${end.toFixed(1)}" y1="0" y2="0">${shade.join('')}</linearGradient></defs><path d="M${line.join('L')}" fill="none" stroke="url(#${id})" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>`
      : '') +
    o.marks.map(mark).join('') +
    (out ? '' : `<circle cx="${end.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/>`) +
    `<text x="${(side ? end : end + 13).toFixed(1)}" y="${(side ? y - 14 : y + 6).toFixed(1)}" text-anchor="${side ? 'end' : 'start'}" class="goal">${o.goal}</text>`
  );
}
// o: {data, ghost, guide(t), road, xMax, target, cursor, flags, end}
function draw(el, o) {
  const keys = [],
    blank = !o.data || !NS.some(([k]) => o.data[k].some(v => v != null)); // blank: 재는 기기 없이 시간만 있다
  if (!blank) keys.push('<span><i></i>이번 샷</span>');
  if (o.road) keys.push('<span><i class="r"></i>목표</span>');
  if (o.ghost && !o.live) keys.push(`<span><i class="g"></i>${o.ghostName || '기준 샷'}</span>`);
  if (o.guide) keys.push('<span><i class="t"></i>목표</span>');
  el.querySelector('.keys').innerHTML = keys.join('');
  const max = { p: 9, f: 4, w: 50 };
  for (const k of ['p', 'f', 'w']) for (const d of [o.data, k === 'p' && o.live ? null : o.ghost]) if (d) max[k] = Math.max(max[k], usual(d[k]));
  if (o.road) max.p = Math.max(max.p, ...o.road.path.map(([, p]) => p));
  max.p = Math.ceil(max.p / 3) * 3;
  max.f = Math.ceil((max.f + (o.flags && o.flags.length ? 1 : 0)) / 2) * 2;
  max.w = Math.ceil(Math.max(max.w, (o.target || 0) + 5) / 25) * 25;
  el.querySelectorAll('svg').forEach(s => {
    const k = s.dataset.k,
      W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const L = 30,
      R = 12,
      T = 12,
      B = 24,
      gid = el.dataset.gid + k;
    const X = t => L + (t / o.xMax) * (W - L - R),
      Y = v => H - B - (Math.min(max[k], Math.max(0, v)) / max[k]) * (H - T - B);
    const path = d => {
      let s = '',
        pen = false;
      d.t.forEach((t, i) => {
        const v = d[k][i];
        if (v == null || t > o.xMax) {
          pen = false;
          return;
        }
        s += (pen ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(v).toFixed(1);
        pen = true;
      });
      return s;
    };
    // 선 아래를 옅게 채운다. 신호가 끊긴 구간은 채우지 않는다
    const area = d => {
      const segs = [];
      let c = null;
      d.t.forEach((t, i) => {
        const v = d[k][i];
        if (v == null || t > o.xMax) {
          c = null;
          return;
        }
        if (!c) segs.push((c = []));
        c.push(X(t).toFixed(1) + ' ' + Y(v).toFixed(1));
      });
      return (
        `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--${k})" stop-opacity=".1"/><stop offset="1" stop-color="var(--${k})" stop-opacity="0"/></linearGradient></defs>` +
        segs
          .filter(a => a.length > 1)
          .map(a => `<path d="M${a.join('L')}L${a[a.length - 1].split(' ')[0]} ${H - B}L${a[0].split(' ')[0]} ${H - B}z" fill="url(#${gid})"/>`)
          .join('')
      );
    };
    const ticks = k === 'p' ? [0, 3, 6, 9, 12, 15].filter(v => v <= max.p) : k === 'f' ? [0, max.f / 2, max.f] : [0, max.w / 2, max.w];
    let h = ticks
      .map(
        v =>
          `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`,
      )
      .join('');
    for (let t = 0; t <= o.xMax; t += 10) h += `<text x="${X(t)}" y="${H - 4}" text-anchor="middle">${t}초</text>`;
    if (k === 'p' && o.road) h += ahead(o.road, gid + 'r', { X, Y, right: W - R });
    if (k === 'p' && o.guide) {
      let g = '';
      for (let t = 0; t <= Math.min(o.guideEnd || o.xMax, o.xMax); t += 0.25) g += (g ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(o.guide(t)).toFixed(1);
      h += `<path d="${g}" fill="none" stroke="var(--mute)" stroke-width="1" stroke-dasharray="4 4"/>`;
    }
    // 누르기 전이거나 압력을 모르면 지금 자리를 길 위에 찍는다
    if (k === 'p' && o.road && o.road.dot)
      h += `<circle cx="${X(o.road.dot[0])}" cy="${Y(o.road.dot[1])}" r="6" fill="var(--p)" stroke="var(--bg)" stroke-width="2"/>`;
    if (k === 'w' && o.target)
      h += `<line x1="${L}" x2="${W - R}" y1="${Y(o.target)}" y2="${Y(o.target)}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="4 4"/><text x="${L + 6}" y="${Y(o.target) - 6}">목표 ${o.target}g</text>`;
    if (o.ghost && !(k === 'p' && o.live))
      h += `<path d="${path(o.ghost)}" fill="none" stroke="var(--ghost)" stroke-width="1.5" stroke-linejoin="round"/>`;
    if (o.data && o.data.t.length) {
      h += area(o.data);
      h += `<path d="${path(o.data)}" fill="none" stroke="var(--${k})" stroke-width="${o.live ? 3 : 1.75}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (k === 'f')
        for (const t of o.flags || []) {
          const left = X(t) > W - 120;
          h += `<line x1="${X(t)}" x2="${X(t)}" y1="${T + 12}" y2="${Y(at(o.data, 'f', t))}" stroke="var(--warn)" stroke-width="1.5"/><path d="M${X(t)} ${T + 14}l-7 -12h14z" fill="var(--warn)"/><text x="${X(t) + (left ? -12 : 12)}" y="${T + 13}" text-anchor="${left ? 'end' : 'start'}">유량 급증 ${t.toFixed(0)}초</text>`;
        }
      const c = o.cursor != null ? o.cursor : o.live ? o.data.t[o.data.t.length - 1] : null;
      if (c != null) {
        const v = at(o.data, k, c);
        if (o.cursor != null) h += `<line x1="${X(c)}" x2="${X(c)}" y1="${T}" y2="${H - B}" stroke="var(--mute)"/>`;
        if (v != null) h += `<circle cx="${X(c)}" cy="${Y(v)}" r="5" fill="var(--${k})" stroke="var(--bg)" stroke-width="2"/>`;
      }
    }
    s.innerHTML = h;
  });
}
// 내릴 압력 곡선. 눈금 대신 할 일을 곡선 옆에 적는다. guide(t): 그때의 압력, keys: 이번에 바꾸는 값들
export function course(r, guide, keys = []) {
  const top = Math.max(r.holdP, r.endP, r.piP, 3) * 1.22,
    span = r.total * 1.2,
    X = t => +((t / span) * 100).toFixed(2),
    Y = p => +(100 - (p / top) * 100).toFixed(2),
    full = Math.min(r.total, r.piT + r.ramp),
    end = X(r.total * 1.025);
  let d = '';
  for (let t = 0; t < r.total; t += 0.25) d += (d ? 'L' : 'M') + X(t) + ' ' + Y(guide(t));
  d += `L${X(r.total)} ${Y(guide(r.total))}L${end} 100`;
  const tag = (cls, at, text, on) => `<span class="${cls}${keys.some(k => on.includes(k)) ? ' on' : ''}" style="${at}">${text}</span>`,
    tight = r.holdP - r.piP < top * 0.2; // 두 압력이 비슷하면 적시기는 곡선 아래에 적는다
  return (
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="course-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--p)" stop-opacity=".08"/><stop offset="1" stop-color="var(--p)" stop-opacity="0"/></linearGradient></defs><path d="${d}L0 100z" fill="url(#course-fill)"/><path d="${d}" fill="none" stroke="var(--p)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>` +
    (r.piP > 0 && r.piT > 0
      ? tag(
          'a',
          `left:${X(1.2)}%;${tight ? `top:calc(${Y(r.piP)}% + 8px)` : `bottom:calc(${100 - Y(r.piP)}% + 8px)`}`,
          `${r.piP}바로 ${r.piT}초 적시기`,
          ['piP', 'piT'],
        )
      : '') +
    tag(
      'b',
      `left:${X(full)}%;bottom:calc(${100 - Y(Math.max(r.holdP, r.endP))}% + 8px)`,
      r.endP === r.holdP ? `${r.holdP}바 유지` : `${r.holdP}바에서 ${r.endP}바로 서서히`,
      ['ramp', 'holdP', 'endP'],
    ) +
    tag('c', `left:${end}%`, `${r.yield}g에서<br>레버 풀기`, ['yield', 'total'])
  );
}
// 작은 그림. kind가 없으면 목록용으로 눈금을 같게 두고, big과 wide는 자리를 채우게 가장 높은 곳에 맞춘다
export function spark(d, end, kind) {
  // big 원두 카드, wide 배경에 까는 것, pour 핸드드립 목록에서 쌓인 물
  const top = kind ? Math.max(4, ...d.p.map(v => v ?? 0)) * 1.04 : 10,
    W = kind === 'wide' ? end + 1.5 : Math.max(30, end + 2);
  const x = t => 2 + (t / W) * 136,
    y = v => 54 - (Math.min(top, v) / top) * 50,
    segs = [];
  let c = null;
  d.t.forEach((t, i) => {
    if (d.p[i] == null || t > W) {
      c = null;
      return;
    }
    if (!c) segs.push((c = []));
    c.push(x(t).toFixed(1) + ' ' + y(d.p[i]).toFixed(1));
  });
  const id = 'spark-' + kind,
    col = kind === 'wide' ? 'var(--ghost)' : kind === 'pour' ? 'var(--w)' : 'var(--p)',
    line = segs.map(a => 'M' + a.join('L')).join(''),
    of = a => a.split(' ')[0];
  const under =
    kind && kind !== 'pour'
      ? `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${kind === 'wide' ? 0.16 : 0.1}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>` +
        segs
          .filter(a => a.length > 1)
          .map(a => `<path d="M${a.join('L')}L${of(a[a.length - 1])} 56L${of(a[0])} 56z" fill="url(#${id})"/>`)
          .join('')
      : '';
  return `<svg viewBox="0 0 140 56"${kind && kind !== 'pour' ? ' preserveAspectRatio="none"' : ''} aria-hidden="true">${under}<path d="${line}" fill="none" stroke="${col}" stroke-width="${kind ? 1.75 : 1.5}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
