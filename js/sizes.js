// 그라인더마다 눈금과 입자 크기의 관계. 사진으로 잰 기록을 모아 다음 잔의 분쇄도를 고르는 데 쓴다. 화면을 모르는 순수한 계산.
// 크기는 눈금의 거듭제곱을 따른다고 보고(ln 크기 = a + b·ln 눈금 + c·배전도 + 그 원두만의 차이) 잰 것에 맞춘다. 기록이 적을 때는 b와 c를 흔한 값 가까이에 두고, 쌓일수록 잰 것을 따른다
import { LEVELS } from './fit.js';
import { heft } from './speck.js';

const RISE = { c40: 1, domus: 0.7 }, // 눈금이 1% 커질 때 크기가 몇 % 커지는지의 첫 어림
  LOOSE = 0.35, // 그 어림을 얼마나 못 믿는지
  ROAST = 0.02, // 배전도 한 단계에 크기가 달라질 수 있는 정도
  BEAN = 0.03, // 배전도가 같아도 원두마다 달라질 수 있는 정도
  USUAL = 1, // 시작값과 공개된 레시피가 놓고 보는 배전도(중약배전)
  CUP = 0.03, // 같은 눈금이라도 갈 때마다 달라지는 정도
  SHOT = 0.035; // 같은 가루라도 사진마다 달라지는 정도. 실제 사진 다섯 장에서 본 값이다
const by = (l, id) => (l || []).find(x => x.id === id),
  real = l => (l || []).filter(x => !x.example),
  avg = l => l.reduce((s, v) => s + v, 0) / l.length;
const step = (b, x) => {
  const i = LEVELS.indexOf((x && x.level) || (b || {}).level);
  return i < 0 ? null : i;
};
export const sized = s => (s.um && s.um !== s.oldUm ? s.um : null); // oldUm: 예전 방식으로 잰 크기
const near = (a, b) => Math.abs(Math.log(a / b)) < 1e-6;

// 잰 것 하나하나. 예시와 예전 방식은 뺀다. level: 배전도의 차례(모르면 null), lot: 같은 가루를 찍은 것끼리 같다, good: 맛있던 잔의 가루
export function points(db) {
  const grinds = real(db.grinds).filter(x => !x.old && x.um),
    cups = real(db.drips),
    tasty = s => !!(s && s.taste && s.taste.overall >= 4),
    seen = new Set(grinds.map(x => x.shotId)); // 분쇄도 탭에서 재어 그 잔에도 적은 것은 한 번만 센다
  return [
    ...grinds.map(x => {
      const s = by(cups, x.shotId),
        beanId = s ? s.setup.beanId : x.beanId;
      return { id: x.id, at: x.at, um: x.um, grinderId: x.grinderId, grind: x.grind, beanId: beanId || '', level: step(by(db.beans, beanId), x), lot: x.shotId || x.lot || x.id, good: tasty(s) }; // prettier-ignore
    }),
    ...cups
      .filter(s => !seen.has(s.id) && sized(s))
      .map(s => ({ at: s.at, um: s.um, grinderId: s.setup.grinderId, grind: s.setup.grind, beanId: s.setup.beanId || '', level: step(by(db.beans, s.setup.beanId)), lot: s.id, good: tasty(s) })), // prettier-ignore
  ];
}
// 같은 가루를 여러 장 찍은 것은 한 번 갈아 본 것이다. w: 얼마나 믿을지
function lots(l) {
  const m = new Map();
  for (const p of l) {
    const k = [p.lot, p.grind].join('|');
    m.set(k, [...(m.get(k) || []), p]);
  }
  return [...m.values()].map(g => ({ ...g[0], um: avg(g.map(p => p.um)), n: g.length, w: 1 / (CUP ** 2 + SHOT ** 2 / g.length) }));
}
// 평균과 그 오차(±)
const pool = l => {
  const g = lots(l),
    um = avg(l.map(p => p.um));
  return { um: Math.round(um), n: l.length, pm: Math.max(1, Math.round(um / Math.sqrt(g.reduce((s, o) => s + o.w, 0)))) };
};
// 한 그라인더에서 잰 눈금들. 작은 눈금부터. levels: 배전도마다 나눈 것
export function dials(db, grinderId) {
  const l = points(db).filter(p => p.grinderId === grinderId);
  return [...new Set(l.map(p => p.grind))]
    .sort((a, b) => a - b)
    .map(grind => {
      const mine = l.filter(p => p.grind === grind),
        levels = LEVELS.map((name, i) => [name, mine.filter(p => p.level === i)]).filter(x => x[1].length);
      return { grinderId, grind, ...pool(mine), ids: mine.map(p => p.id).filter(Boolean), levels: levels.map(([name, x]) => ({ name, ...pool(x) })) };
    });
}
// 한 눈금에서 배전도마다 얼마나 굵고 어떻게 퍼졌는지. 옅게 볶은 것부터, 배전도를 모르는 것(name이 빈 글자)은 끝에.
// curve: 크기의 칸(STEPS)마다 든 무게의 몫을 사진끼리 평균한 것. 더하면 1이라 배전도끼리 견줄 수 있다. 크기를 손으로만 적었으면 null
export function roasts(db, grinderId, grind) {
  const l = points(db).filter(p => p.grinderId === grinderId && p.grind === grind);
  return [...LEVELS.keys(), null]
    .map(level => {
      const mine = l.filter(p => p.level === level),
        shots = mine.map(p => p.id && by(db.grinds, p.id)).filter(x => x && x.curve && x.curve.some(v => v > 0)),
        part = shots.map(x => {
          const h = heft(x.curve),
            all = h.reduce((s, v) => s + v, 0);
          return h.map(v => v / all);
        }),
        mid = k => (shots.length ? Math.round(avg(shots.map(x => x[k]))) : null);
      return mine.length
        ? {
            name: LEVELS[level] || '',
            ...pool(mine),
            lo: mid('lo'),
            hi: mid('hi'),
            curve: part.length ? part[0].map((_, i) => avg(part.map(c => c[i]))) : null,
          }
        : null;
    })
    .filter(Boolean);
}

// 연립방정식의 역행렬
const invert = m => {
  const a = m.map((r, i) => [...r, ...m.map((_, j) => +(i === j))]);
  for (let i = 0; i < m.length; i++) {
    const d = a[i][i];
    a[i] = a[i].map(v => v / d);
    for (let k = 0; k < m.length; k++) if (k !== i) a[k] = a[k].map((v, j) => v - a[k][i] * a[i][j]);
  }
  return a.map(r => r.slice(m.length));
};
// 그 눈금으로 갈면 나올 크기 { um, pm }. beanId: 그 원두를 재어 보았으면 그 원두만의 차이까지 더한다. 적게 쟀으면 조금만 믿는다. 잰 눈금에서 멀어 오차가 7%를 넘으면 null
export function sizeAt(db, grinderId, grind, level = null, beanId = '') {
  const s = reckon(db, grinderId, grind, level, beanId);
  return s && s.pm < 0.07 ? { um: Math.round(s.um), pm: Math.max(1, Math.round(s.um * s.pm)) } : null;
}
// 오차가 커도 어림한 그대로. pm은 비율이다
function reckon(db, grinderId, grind, level, beanId) {
  if (!(grind > 0)) return null;
  const l = lots(points(db).filter(p => p.grinderId === grinderId && p.grind > 0));
  if (!l.length) return null;
  const known = l.filter(p => p.level != null),
    mid = known.length ? avg(known.map(p => p.level)) : 0,
    way = (by(db.grinders, grinderId) || {}).finer === 'up' ? -1 : 1,
    beans = [...new Set(l.map(p => p.beanId).filter(Boolean))],
    row = (g, v, id) => [1, Math.log(g / grind), v == null || !known.length ? 0 : v - mid, ...beans.map(b => +(b === id))],
    sure = [0, LOOSE ** -2, ROAST ** -2, ...beans.map(() => BEAN ** -2)],
    M = sure.map((v, i) => sure.map((_, j) => (i === j ? v : 0))),
    V = sure.map((v, i) => (i === 1 ? (RISE[grinderId] ?? 0.8) * way * v : 0));
  for (const p of l) {
    const x = row(p.grind, p.level, p.beanId),
      w = p.w * Math.exp(-0.5 * (x[1] / 0.4) ** 2); // 에스프레소 눈금은 드립의 크기를 거의 말해 주지 않는다
    for (let i = 0; i < V.length; i++) {
      V[i] += w * x[i] * Math.log(p.um);
      for (let j = 0; j < V.length; j++) M[i][j] += w * x[i] * x[j];
    }
  }
  if (!(M[0][0] > 1e-3)) return null;
  const C = invert(M),
    k = C.map(r => r.reduce((s, v, j) => s + v * V[j], 0)),
    x = row(grind, level, beanId),
    dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0),
    um = Math.exp(dot(x, k)),
    pm = Math.sqrt(
      dot(
        x,
        C.map(r => dot(r, x)),
      ),
    );
  return { um, pm };
}
// 그 크기가 나올 눈금. 3%보다 어긋나는 것밖에 없으면 null
export function dialFor(db, grinderId, um, level = null, beanId = '') {
  const l = points(db)
      .filter(p => p.grinderId === grinderId && p.grind > 0)
      .map(p => p.grind),
    unit = unitOf(db, grinderId);
  let best = null;
  for (let g = Math.floor((Math.min(...l) * 0.75) / unit) * unit; l.length && g <= Math.max(...l) * 1.3; g += unit) {
    const s = sizeAt(db, grinderId, g, level, beanId),
      off = s && Math.abs(s.um / um - 1);
    if (!s || off > 0.03) continue;
    const cost = off + (l.some(x => near(x, g)) ? 0 : 0.01); // 비슷하면 직접 재 본 눈금으로
    if (!best || cost < best.cost) best = { grind: g, cost };
  }
  return best && best.grind;
}
// 중약배전의 여느 원두를 이 눈금으로 갈았을 때와 같은 크기가, 이 원두에서는 어느 눈금에서 나오는지. 달리 갈린다는 기록이 없으면 그 눈금 그대로다.
// 두 원두의 비율만 보므로 잰 적 없는 먼 눈금에서도 쓸 수 있다
const unitOf = (db, id) => ((by(db.grinders, id) || { step: 1 }).step < 1 ? 0.5 : 1);
export function evened(db, grinderId, grind, level, beanId) {
  const want = reckon(db, grinderId, grind, USUAL, ''),
    off = g => {
      const s = reckon(db, grinderId, g, level, beanId);
      return s ? Math.abs(Math.log(s.um / want.um)) : Infinity;
    };
  if (!want || off(grind) === Infinity) return grind;
  let best = grind;
  for (let k = 1; k <= 4; k++)
    for (const g of [grind - k * unitOf(db, grinderId), grind + k * unitOf(db, grinderId)]) if (off(g) < off(best)) best = g;
  return Math.round(best * 100) / 100;
}
// 그 잔의 가루 크기. 재지 않았으면 눈금에서 어림한다
export const umOf = (db, s) =>
  sized(s) || (sizeAt(db, s.setup.grinderId, s.setup.grind, step(by(db.beans, s.setup.beanId)), s.setup.beanId) || {}).um || null;
// 맛있던(4점부터) 핸드드립들의 크기. 배전도가 같은 것에서, 없으면 한 단계 옆에서 찾는다. 핫과 아이스는 섞지 않는다
export function goodSize(db, level, ice) {
  const l = real(db.drips)
    .filter(s => s.taste && s.taste.overall >= 4 && !!s.setup.ice === !!ice)
    .map(s => ({ at: s.at, level: step(by(db.beans, s.setup.beanId)), um: umOf(db, s) }))
    .filter(x => x.um && x.level != null && level != null)
    .sort((a, b) => b.at - a.at);
  for (const far of [0, 1]) {
    const u = l
      .filter(x => Math.abs(x.level - level) === far)
      .slice(0, 6)
      .map(x => x.um);
    if (u.length) return { um: Math.round(avg(u)), lo: Math.min(...u), hi: Math.max(...u), n: u.length, same: !far };
  }
  return null;
}
// 이 눈금의 여느 크기. 자기와 함께 찍은 것은 빼고, 같은 원두로 잰 것이 있으면 그것과만 견준다
export const usual = (db, x) => {
  const l = points(db).filter(p => p.grinderId === x.grinderId && near(p.grind || 1, x.grind || 1) && p.id !== x.id && !(x.lot && p.lot === x.lot));
  const own = l.filter(p => p.beanId && p.beanId === x.beanId);
  return l.length ? pool(own.length ? own : l) : null;
};
