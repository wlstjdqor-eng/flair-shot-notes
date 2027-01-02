// 핸드드립의 시작값과 붓는 순서. 화면을 모르는 순수한 계산.
// 원두와 물의 양은 평소 내리던 대로(핫 16g에 300g, 아이스 18g에 200g이고 얼음은 따로), 분쇄도는 평소 드립에 쓰던 범위(코만단테 24~30, 도무스 22~24)다. 물 온도와 아이스에서 더 곱게 가는 만큼은 어림값이다
import { LEVELS, levelOf, processOf } from './fit.js';
import { dialFor, dials, evened, goodSize, points, sizeAt, sized } from './sizes.js';
import { WAYS, pourOf, recipeOf, rootOf, sum, tuned } from './recipes.js';

// 붓는 법은 recipes.js에 있다. soak: 뜸에 붓는 물이 원두의 몇 배인지, wait: 뜸 들이는 시간, n: 뜸 뒤에 나눠 붓는 수, gap: 붓기 시작하는 사이, end: 다 내려오는 때(초)
// 공개된 레시피는 차례마다 때와 물이 달라 steps에 따로 적혀 있다
export { WAYS };
const HEAT = [94, 93, 91, 89, 87],
  GRIND = { domus: [22, 22.5, 23, 23.5, 24], c40: [24, 26, 27, 28, 30] },
  FINER = { domus: 0.5, c40: 2 }, // 아이스는 물이 적으니 조금 더 곱게
  HOT = { dose: 16, pour: 300 },
  ICE = { dose: 18, pour: 200 };
const r1 = x => Math.round(x * 10) / 10,
  by = (l, id) => l.find(x => x.id === id);
export const ratiosOf = su => (su.ice ? [9, 10, 11, 12, 13] : [14, 15, 16, 17, 18, 19, 20]);
export const wayOf = (id, ice) => {
  const w = by(WAYS, id) || WAYS[0];
  return { ...w, end: w.end - (ice && !(recipeOf(w.id) || {}).ice ? 15 : 0) };
};
export const ratioOf = su => (su.dose > 0 ? r1(su.pour / su.dose) : 0);
export const clockOf = t => {
  const s = Math.max(0, Math.round(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// 처음 내리는 원두의 값. 그라인더와 담는 양은 쓰던 대로 이어 간다
export function startOf(b, { grinderId = 'c40', ice = false, dose = (ice ? ICE : HOT).dose, way = wayOf('', ice) } = {}) {
  const i = levelOf(b),
    id = GRIND[grinderId] ? grinderId : 'c40',
    cup = ice ? ICE : HOT,
    cool = { 내추럴: 1, 무산소: 2 }[processOf(b)] || 0;
  return {
    beanId: (b && b.id) || '',
    grinderId,
    ice: !!ice,
    grind: Math.max(GRIND[id][0], GRIND[id][i] - (ice ? FINER[id] : 0)),
    dose,
    water: HEAT[i] - cool,
    pour: Math.round((dose * cup.pour) / cup.dose / 5) * 5,
    way: { ...way },
  };
}
// 처음 내리는 원두의 값에, 지금까지 재어 온 가루 크기를 더한다. 배전도가 비슷한 원두로 맛있던 잔이 있으면 그 크기가 나오는 눈금에서, 없으면 여느 원두와 같은 크기가 나오는 눈금에서 시작한다. good: 무엇에 맞췄는지
const levelIn = b => {
  const i = LEVELS.indexOf((b || {}).level);
  return i < 0 ? null : i;
};
export function firstOf(db, b, o) {
  const su = startOf(b, o),
    good = goodSize(db, levelIn(b), su.ice),
    grind = good && dialFor(db, su.grinderId, good.um, levelIn(b), su.beanId);
  return grind == null
    ? { su: { ...su, grind: evened(db, su.grinderId, su.grind, levelIn(b), su.beanId) }, good: null }
    : { su: { ...su, grind }, good };
}
// 이 값으로 갈면 나올 크기. 잰 기록이 모자라면 null
export const sizeOf = (db, su) => sizeAt(db, su.grinderId, su.grind, levelIn(by(db.beans, su.beanId)), su.beanId);
// 이 원두가 여느 원두보다 굵게 갈리면 1, 곱게 갈리면 -1, 눈금을 옮길 만큼 다르지 않으면 0
export function leanOf(db, su) {
  const to = evened(db, su.grinderId, su.grind, levelIn(by(db.beans, su.beanId)), su.beanId),
    up = (by(db.grinders || [], su.grinderId) || {}).finer === 'up';
  return Math.sign(su.grind - to) * (up ? -1 : 1);
}
// 그라인더를 바꿀 때의 눈금. 이 원두를 그 그라인더로 내린 적이 있으면 그 눈금, 없으면 지금과 같은 크기가 나오는 눈금
export function swap(db, su, grinderId) {
  const b = by(db.beans, su.beanId),
    s = drips(db, su.beanId, su.ice).find(x => x.setup.grinderId === grinderId),
    now = sizeOf(db, su);
  return {
    ...su,
    grinderId,
    grind: s ? s.setup.grind : ((now && dialFor(db, grinderId, now.um, levelIn(b), su.beanId)) ?? firstOf(db, b, { ...su, grinderId }).su.grind),
  };
}
export const fitName = b => [LEVELS[levelOf(b)], processOf(b)].filter(Boolean).join(' · ');

// 그 레시피로 내릴 값. 이 원두를 그 레시피로 내린 적이 있으면 그때 값, 없으면 공개된 값을 원두에 맞춘 것
export function recipeFor(db, su, id, clean = false) {
  const b = by(db.beans, su.beanId),
    r = recipeOf(id),
    way = wayOf(id, su.ice),
    own = w => !w.steps;
  if (own(way) && own(su.way) && !clean) return { ...su, way };
  const s = !clean && drips(db, su.beanId, su.ice).find(x => rootOf(x.setup.way) === id);
  if (s) return { ...s.setup, way: { ...s.setup.way } };
  const start = firstOf(db, b, { grinderId: su.grinderId, ice: su.ice, way }).su;
  if (!r) return start;
  const { water, clicks } = tuned(r, b);
  return {
    ...start,
    dose: su.ice && !r.ice ? start.dose : r.dose,
    pour: su.ice && !r.ice ? start.pour : r.pour,
    water,
    grind: clickTo(db, su.grinderId, clicks - (su.ice && !r.ice ? FINER.c40 : 0), b),
  };
}
// 레시피에 적힌 코만단테의 클릭을 이 원두와 그라인더의 눈금으로. 원두가 달리 갈리면 그만큼 옮긴다. 잰 기록이 있으면 같은 크기가 나오는 눈금, 없으면 평소 쓰던 범위끼리 견준다(24~30클릭이 도무스 22~24)
export function clickTo(db, grinderId, clicks, b) {
  const level = levelIn(b),
    id = (b && b.id) || '';
  if (grinderId !== 'domus') return evened(db, grinderId, clicks, level, id);
  const um = sizeAt(db, 'c40', clicks, 1);
  return (um && dialFor(db, grinderId, um.um, level, id)) ?? evened(db, grinderId, Math.round((22 + (clicks - 24) / 3) * 2) / 2, level, id);
}
const five = x => Math.round(x / 5) * 5;
// 다 내린 뒤 컵에 더할 뜨거운 물 g. 없으면 0
export const bypassOf = su => five(((su.way.steps && recipeOf(rootOf(su.way))) || {}).bypass * su.dose || 0);
// 레시피에 적힌 얼음 { g, late: 다 내린 뒤에 넣는다 }. 원두의 양을 따라간다. 없으면 null
export const iceOf = su => {
  const r = su.ice && su.way.steps && recipeOf(rootOf(su.way));
  return r && r.ice ? { g: five((r.ice * su.dose) / r.dose), late: !!r.late } : null;
};
// 붓는 순서. from, to: 이 차례에 저울이 가리킬 물(g, 쌓인 양), at: 붓기 시작하는 때(초), sw: 부으면서 바꿀 스위치, then: 붓기 시작한 뒤에 할 일 [[초, 할 일]], shape, rate, high, hint: 붓는 법
export function stagesOf(su) {
  const { soak, wait, n, gap, steps } = su.way;
  if (steps) {
    const l = steps.map((s, i) => ({
      to: i === steps.length - 1 ? su.pour : Math.round(s.to * su.pour),
      at: s.at,
      sw: s.sw,
      then: s.then || [],
      ...pourOf(su.way, i),
    }));
    return l.map((s, i) => ({ from: i ? l[i - 1].to : 0, ...s }));
  }
  const first = Math.min(su.pour, Math.max(5, five(su.dose * soak))),
    out = [{ from: 0, to: first, at: 0 }];
  for (let i = 1; i <= n && first < su.pour; i++) {
    const from = out[i - 1].to;
    out.push({ from, to: i === n ? su.pour : five(first + ((su.pour - first) * i) / n), at: wait + gap * (i - 1) });
  }
  return out.map((s, i) => ({ ...s, sw: ['close', 'open'][i], then: [], ...pourOf(su.way, i) })); // 뜸 들이는 동안만 스위치를 닫는다
}
// 스위치를 여닫는 때와 그때의 말. 그래프에 표시한다
export const turnsOf = stages => stages.flatMap(s => s.then.filter(([, k]) => k === 'open' || k === 'close').map(([t, k]) => ({ at: s.at + t, k })));
// 마지막으로 붓기 시작한 뒤에 다 부을 때까지는 걸리니, 끝은 그보다 앞설 수 없다
export const endOf = su => Math.max(su.way.end, stagesOf(su).at(-1).at + 20);
export const SPEED = 6; // 붓는 빠르기 g/초. 그림을 그릴 때만 쓴다
// 계획대로 부으면 그려질 선. [초, g]들. last: 끝까지 긋는다
export function lineOf(stages, end) {
  const out = [[0, 0]];
  for (const s of stages) {
    const next = stages[stages.indexOf(s) + 1],
      to = Math.min(s.at + (s.to - s.from) / (s.rate || SPEED), (next ? next.at : end) - 1);
    if (s.at > 0) out.push([s.at, s.from]);
    out.push([to, s.to]);
  }
  out.push([end, stages.at(-1).to]);
  return out;
}

// 저장된 핸드드립 설정. 없으면 쓰던 원두로 만든다. 고른 원두가 지워졌거나 다 마셨으면 남은 원두로 옮긴다
export function setupOf(db) {
  const d = (db.drip = db.drip || { plans: {} }),
    has = id => db.beans.some(b => b.id === id && !b.done);
  if (!d.setup || !has(d.setup.beanId)) {
    const b = db.beans.find(b => b.id === db.setup.beanId && !b.done) || db.beans.find(b => !b.done && !b.wait);
    pickBean(db, b ? b.id : '');
  }
  return d.setup;
}
// 원두를 바꾸거나 핫과 아이스를 바꾼다. 원두마다, 핫과 아이스마다 맞춰 둔 값을 따로 기억한다
const keyOf = (id, ice) => (ice ? id + '/ice' : id);
export function pickBean(db, id, ice = !!(db.drip && db.drip.setup && db.drip.setup.ice)) {
  const d = (db.drip = db.drip || { plans: {} }),
    was = d.setup;
  if (was && was.beanId === id && !!was.ice === ice) return;
  d.setup = planFor(db, id, ice);
  delete d.plans[keyOf(id, ice)];
  if (was) d.plans[keyOf(was.beanId, was.ice)] = was;
}
// 그 원두로 내린다면 쓸 값. 고르기 전에는 미리 보기만 한다
export function planFor(db, id, ice = !!(db.drip && db.drip.setup && db.drip.setup.ice)) {
  const { setup: was, plans } = db.drip || { plans: {} };
  if (was && was.beanId === id && !!was.ice === ice) return was;
  return plans[keyOf(id, ice)] || firstOf(db, by(db.beans, id), was ? (!!was.ice === ice ? was : { grinderId: was.grinderId, ice }) : { ice }).su;
}
// 값 하나를 바꾼다. 원두 양을 바꾸면 비율을 지켜 물도 따라간다
const LIMIT = {
  grind: [0, 200],
  dose: [5, 60],
  water: [60, 100],
  pour: [50, 1000],
  ratio: [5, 25],
  soak: [5, 300],
  wait: [10, 120],
  n: [1, 6],
  gap: [10, 120],
  end: [60, 720],
};
// 코치(Claude)가 다음 잔에 바꾸자고 할 수 있는 것 [이름, 단위, 가장 작은 값, 가장 큰 값]
export const FIELDS = {
  grind: ['분쇄도', '', 0, 100],
  water: ['물 온도', '℃', 80, 100],
  pour: ['물의 양', 'g', 50, 1000],
  dose: ['원두의 양', 'g', 5, 60],
  soak: ['뜸 물', 'g', 5, 300],
  wait: ['뜸 시간', '초', 10, 120],
  n: ['나눠 붓는 수', '번', 1, 6],
  gap: ['붓는 간격', '초', 10, 120],
};
// at1, to1처럼 차례마다 하나씩 고치는 값
const nth = k => /^(at|to)(\d)$/.exec(k);
export const valueOf = (su, k) =>
  nth(k) ? (stagesOf(su)[nth(k)[2]] || {})[nth(k)[1]] : k === 'soak' ? stagesOf(su)[0].to : k === 'ratio' ? ratioOf(su) : (su[k] ?? su.way[k]);
// 공개된 레시피의 차례를 고친다. 어느 레시피에서 왔는지(from)는 남긴다
function shift(su, k, x) {
  const { way, pour } = su,
    s = way.steps.map(x => ({ ...x })),
    at = nth(k),
    between = (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
    n = s.length - 1,
    g = i => between(x / pour, (i ? s[i - 1].to : 0) + 5 / pour, (i < n ? s[i + 1].to : 1) - 5 / pour);
  let { end } = way;
  if (at) {
    const i = +at[2];
    if (at[1] === 'to') {
      if (i >= n) return su;
      s[i].to = Math.round(g(i) * 1e4) / 1e4;
    } else {
      if (!i || i > n) return su;
      s[i].at = between(x, s[i - 1].at + 10, i < n ? s[i + 1].at - 10 : 400);
    }
  } else if (k === 'soak') {
    if (!n) return su;
    s[0].to = Math.round(g(0) * 1e4) / 1e4;
  } else if (k === 'end') end = x;
  else {
    if (n < (k === 'gap' ? 2 : 1)) return su;
    const was = s[n].at,
      from = s[1].at;
    for (let i = 1; i <= n; i++) s[i].at = k === 'gap' ? from + x * (i - 1) : s[i].at + x - from;
    end += s[n].at - was;
  }
  return { ...su, way: sum({ ...way, id: '', from: rootOf(way), name: `${recipeOf(rootOf(way)).name} 고침`, end, steps: s }, pour / su.dose) };
}
export function change(su, k, v) {
  const [lo, hi] = LIMIT[k] || (nth(k)[1] === 'at' ? [0, 400] : [5, 1000]),
    x = Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100;
  if (!isFinite(x)) return su;
  if (k === 'dose') return { ...su, dose: x, pour: Math.round((x * su.pour) / su.dose / 5) * 5 };
  if (k === 'ratio') return { ...su, pour: Math.round(su.dose * x) };
  if (k in su) return { ...su, [k]: x };
  if (su.way.steps && k !== 'n') return shift(su, k, x);
  const { steps, from, ...way } = su.way;
  return { ...su, way: { ...way, id: '', name: '직접 정한 방식', [k]: k === 'soak' ? x / su.dose : Math.round(x) } };
}
const KEYS = ['grinderId', 'grind', 'dose', 'water', 'pour'],
  WAY = ['soak', 'wait', 'n', 'gap', 'end'];
export const same = (a, b) =>
  KEYS.every(k => a[k] === b[k]) && WAY.every(k => a.way[k] === b.way[k]) && JSON.stringify(a.way.steps) === JSON.stringify(b.way.steps);
// 이 원두로 내린 것, 최신순. 핫과 아이스는 서로 견주지 않는다
export const drips = (db, id, ice) =>
  (db.drips || []).filter(x => !x.example && x.setup.beanId === id && !!x.setup.ice === !!ice).sort((a, b) => b.at - a.at);
// 기록에 보일 것. 실제로 내린 것이 있으면 예시는 뺀다
export const allDrips = db => {
  const l = [...(db.drips || [])].sort((a, b) => b.at - a.at),
    mine = l.filter(x => !x.example);
  return mine.length ? mine : l;
};
// 쓴 원두. 저울로 쟀으면 잰 것, 아니면 담으려던 것
export const usedOf = s => s.beans ?? s.setup.dose;
// 실제로 부은 차례. at: 붓기 시작한 때, to: 그 차례에 저울이 가리킨 물
export const flowed = s =>
  s.w == null || !s.data.w.some(w => w != null)
    ? []
    : (s.starts || [0]).map((at, i, l) => {
        const next = l[i + 1] ?? Infinity,
          k = s.data.t.findLastIndex((t, j) => t <= next && s.data.w[j] != null);
        return { at, to: next === Infinity ? s.w : k < 0 ? 0 : s.data.w[k] };
      });
// 사진으로 잰 입자의 평균 크기(um, μm). 같은 원두로 먼저 내린 잔과, 가장 맛있던 잔에 견준다. gap: 0이면 거의 같다(재는 방법의 오차라 3%까지는 같은 것으로 본다)
export function grainOf(db, s) {
  if (!sized(s)) return [];
  const l = drips(db, s.setup.beanId, s.setup.ice).filter(x => x !== s && sized(x)),
    last = l.find(x => x.at < s.at),
    best = l.filter(x => x.taste && x.taste.overall >= 4).sort((a, b) => b.taste.overall - a.taste.overall || b.at - a.at)[0],
    gap = x => (Math.abs(s.um - x.um) <= x.um * 0.03 ? 0 : s.um - x.um);
  if (last && last === best) return [{ name: '맛있던 지난 잔', s: last, gap: gap(last) }];
  return [last && { name: '지난 잔', s: last, gap: gap(last) }, best && { name: '맛있던 잔', s: best, gap: gap(best) }].filter(Boolean);
}
// 지금까지 잰 것을 그라인더와 눈금마다 모아 고운 것부터. 다른 그라인더에서 비슷한 눈금을 찾을 때 본다
export const grains = db => [...new Set(points(db).map(p => p.grinderId))].flatMap(id => dials(db, id)).sort((a, b) => a.um - b.um);
// 첫 버전은 도무스, 20g에 300g쯤, 세 번을, 그다음은 코만단테 24~28을 시작값으로 두었다. 한 번도 내리지 않고 손대지 않은 것만 새 시작값으로 바꾼다
export function freshStart(x) {
  const d = x.drip;
  if (!d) return;
  const old = su => {
    const b = by(x.beans, su.beanId),
      i = levelOf(b),
      s = startOf(b, { grinderId: 'domus' });
    return (
      su.ice === undefined &&
      su.grinderId === 'domus' &&
      su.dose === 20 &&
      su.way.id === 'three' &&
      su.grind === s.grind &&
      su.water === s.water &&
      su.pour === 20 * [16, 15, 15, 15, 14][i] &&
      !drips(x, su.beanId).length
    );
  };
  const second = su => {
    const s = startOf(by(x.beans, su.beanId), { ice: su.ice }),
      grind = 24 + levelOf(by(x.beans, su.beanId)) - (su.ice ? 2 : 0);
    return su.ice !== undefined && su.grind === grind && same({ ...su, grind: s.grind }, s) && !drips(x, su.beanId, su.ice).length;
  };
  const stale = su => old(su) || second(su);
  if (d.setup && stale(d.setup)) d.setup = startOf(by(x.beans, d.setup.beanId), { ice: d.setup.ice });
  for (const [k, su] of Object.entries(d.plans || {})) if (stale(su)) delete d.plans[k];
}
