// 시간축을 공유하는 압력·유량·무게 그래프. 압력을 크게, 유량과 무게는 아래에 나란히
const NS = [['p', '압력', '바'], ['f', '유량', 'g/초'], ['w', '무게', 'g']];
const near = (t, x) => { let lo = 0, hi = t.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } return lo > 0 && x - t[lo - 1] < t[lo] - x ? lo - 1 : lo; };
export function at(data, key, x) { if (!data || !data.t.length) return null; return data[key][near(data.t, x)]; }

let serial = 0;
export function mount(el) {
  el.dataset.gid = 'g' + serial++;
  el.innerHTML = '<div class="keys"></div>' + NS.map(([k, n, u]) => `<div class="panel ${k}" style="--c:var(--${k})"><div class="head"><div class="lab">${n}</div><output data-k="${k}">–<small>${u}</small></output><div class="aim" data-aim="${k}"></div></div><svg data-k="${k}" role="img" aria-label="${n} 그래프"></svg></div>`).join('');
  const c = { el, last: null };
  c.draw = o => { c.last = o; draw(el, o); };
  c.ro = new ResizeObserver(() => c.last && draw(el, c.last)); c.ro.observe(el);
  c.value = (k, v, aim = '') => {
    const out = el.querySelector(`output[data-k=${k}]`), u = NS.find(n => n[0] === k)[2];
    out.classList.toggle('none', v == null);
    out.innerHTML = (v == null ? '–' : v.toFixed(1)) + `<small>${u}</small>`;
    el.querySelector(`[data-aim=${k}]`).innerHTML = aim;
  };
  // 손을 대고 있는 동안 그 시점의 값을 알려 주고, 떼면 null
  c.scrub = fn => el.querySelectorAll('svg').forEach(s => {
    const off = () => fn(null), go = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left - 30) / (r.width - 42) * c.last.xMax; fn(Math.max(0, Math.min(c.last.xMax, x))); };
    for (const x of ['pointermove', 'pointerdown']) s.addEventListener(x, go); for (const x of ['pointerleave', 'pointercancel']) s.addEventListener(x, off); s.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') off(); });
  });
  return c;
}

// 가장 큰 값. 저울을 건드려 한두 번 튄 값은 뺀다
const usual = a => { const b = a.filter(x => x != null).sort((x, y) => x - y); return b.length ? b[Math.max(0, b.length - 1 - Math.floor(b.length * 0.015))] : 0; };
// o: {data, ghost, guide(t), xMax, target, cursor, flags, end}
function draw(el, o) {
  const keys = [];
  if (o.data && o.data.t.length) keys.push('<span><i></i>이번 샷</span>');
  if (o.ghost) keys.push(`<span><i class="g"></i>${o.ghostName || '기준 샷'}</span>`);
  if (o.guide) keys.push('<span><i class="t"></i>목표</span>');
  el.querySelector('.keys').innerHTML = keys.join('');
  const max = { p: 9, f: 4, w: 50 };
  for (const k of ['p', 'f', 'w']) for (const d of [o.data, o.ghost]) if (d) max[k] = Math.max(max[k], usual(d[k]));
  max.p = Math.ceil(max.p / 3) * 3; max.f = Math.ceil((max.f + (o.flags && o.flags.length ? 1 : 0)) / 2) * 2; max.w = Math.ceil(Math.max(max.w, (o.target || 0) + 5) / 25) * 25;
  el.querySelectorAll('svg').forEach(s => {
    const k = s.dataset.k, W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
    const L = 30, R = 12, T = 12, B = 24, gid = el.dataset.gid + k;
    const X = t => L + t / o.xMax * (W - L - R), Y = v => H - B - Math.min(max[k], Math.max(0, v)) / max[k] * (H - T - B);
    const path = d => { let s = '', pen = false; d.t.forEach((t, i) => { const v = d[k][i]; if (v == null || t > o.xMax) { pen = false; return; } s += (pen ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; }); return s; };
    // 선 아래를 옅게 채운다. 신호가 끊긴 구간은 채우지 않는다
    const area = d => { const segs = []; let c = null; d.t.forEach((t, i) => { const v = d[k][i]; if (v == null || t > o.xMax) { c = null; return; } if (!c) segs.push(c = []); c.push(X(t).toFixed(1) + ' ' + Y(v).toFixed(1)); });
      return `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--${k})" stop-opacity=".24"/><stop offset="1" stop-color="var(--${k})" stop-opacity="0"/></linearGradient></defs>` + segs.filter(a => a.length > 1).map(a => `<path d="M${a.join('L')}L${a[a.length - 1].split(' ')[0]} ${H - B}L${a[0].split(' ')[0]} ${H - B}z" fill="url(#${gid})"/>`).join(''); };
    const ticks = k === 'p' ? [0, 3, 6, 9, 12, 15].filter(v => v <= max.p) : k === 'f' ? [0, max.f / 2, max.f] : [0, max.w / 2, max.w];
    let h = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    for (let t = 0; t <= o.xMax; t += 10) h += `<text x="${X(t)}" y="${H - 4}" text-anchor="middle">${t}초</text>`;
    if (k === 'p' && o.guide) { let g = ''; for (let t = 0; t <= Math.min(o.guideEnd || o.xMax, o.xMax); t += 0.25) g += (g ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(o.guide(t)).toFixed(1); h += `<path d="${g}" fill="none" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/>`; }
    if (k === 'w' && o.target) h += `<line x1="${L}" x2="${W - R}" y1="${Y(o.target)}" y2="${Y(o.target)}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 6}" y="${Y(o.target) - 6}">목표 ${o.target}g</text>`;
    if (o.ghost) h += `<path d="${path(o.ghost)}" fill="none" stroke="var(--ghost)" stroke-width="2.5" stroke-linejoin="round"/>`;
    if (o.data && o.data.t.length) {
      h += area(o.data);
      h += `<path d="${path(o.data)}" fill="none" stroke="var(--${k})" stroke-width="${o.live ? 3.5 : 2.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (k === 'f') for (const t of o.flags || []) { const left = X(t) > W - 120; h += `<line x1="${X(t)}" x2="${X(t)}" y1="${T + 12}" y2="${Y(at(o.data, 'f', t))}" stroke="var(--warn)" stroke-width="1.5"/><path d="M${X(t)} ${T + 14}l-7 -12h14z" fill="var(--warn)"/><text x="${X(t) + (left ? -12 : 12)}" y="${T + 13}" text-anchor="${left ? 'end' : 'start'}">유량 급증 ${t.toFixed(0)}초</text>`; }
      const c = o.cursor != null ? o.cursor : o.live ? o.data.t[o.data.t.length - 1] : null;
      if (c != null) { const v = at(o.data, k, c); if (o.cursor != null) h += `<line x1="${X(c)}" x2="${X(c)}" y1="${T}" y2="${H - B}" stroke="var(--mute)"/>`; if (v != null) h += `<circle cx="${X(c)}" cy="${Y(v)}" r="6" fill="var(--${k})" stroke="var(--bg)" stroke-width="2"/>`; }
    }
    s.innerHTML = h;
  });
}
// 작은 그림. kind가 없으면 목록용으로 눈금을 같게 두고, big과 wide는 자리를 채우게 가장 높은 곳에 맞춘다
export function spark(d, end, kind) {
  const top = kind ? Math.max(4, ...d.p.map(v => v ?? 0)) * 1.04 : 10, W = kind === 'wide' ? end + 1.5 : Math.max(30, end + 2);
  const x = t => 2 + t / W * 136, y = v => 54 - Math.min(top, v) / top * 50, segs = []; let c = null;
  d.t.forEach((t, i) => { if (d.p[i] == null || t > W) { c = null; return; } if (!c) segs.push(c = []); c.push(x(t).toFixed(1) + ' ' + y(d.p[i]).toFixed(1)); });
  const id = 'spark-' + kind, col = kind === 'wide' ? 'var(--ghost)' : 'var(--p)', line = segs.map(a => 'M' + a.join('L')).join(''), of = a => a.split(' ')[0];
  const under = kind ? `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="${kind === 'wide' ? 0.45 : 0.22}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>` + segs.filter(a => a.length > 1).map(a => `<path d="M${a.join('L')}L${of(a[a.length - 1])} 56L${of(a[0])} 56z" fill="url(#${id})"/>`).join('') : '';
  return `<svg viewBox="0 0 140 56"${kind ? ' preserveAspectRatio="none"' : ''} aria-hidden="true">${under}<path d="${line}" fill="none" stroke="${col}" stroke-width="${kind ? 3 : 2}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}
