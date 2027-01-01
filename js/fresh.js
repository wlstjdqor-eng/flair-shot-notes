// 원두가 언제 맛있는지, 얼마나 남았는지. 화면을 모르는 순수한 계산.
// 원두에 담는 것: roast(로스팅한 날), size(구매한 g), care(관리를 시작한 원두), since(지금 봉투를 등록한 때, 첫 봉투면 없음),
// left({g, at}, 직접 적은 남은 양과 그때), past([{roast, size, until}], 다 쓰고 새로 산 앞 봉투들)
const DAY = 864e5,
  r1 = x => Math.round(x * 10) / 10;
const midnight = t => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

// [며칠 뒤부터 맛있는지, 며칠까지 맛있는지, 며칠이 지나면 오래된 것인지]. 약하게 볶을수록 늦게 열리고 오래간다.
// 로스터와 홈바리스타들이 에스프레소에 권하는 날짜를 모아 어림한 값이다. 원두마다 다르다
const WINDOW = { 약배전: [12, 40, 60], 중약배전: [9, 35, 50], 중배전: [7, 30, 45], 중강배전: [5, 25, 40], 강배전: [4, 21, 35] };

// 걸러 내리는 커피는 압력을 쓰지 않아 가스의 영향이 덜하다. 에스프레소보다 일찍 열린다
const DRIP_WINDOW = { 약배전: [7, 35, 55], 중약배전: [5, 30, 45], 중배전: [4, 25, 40], 중강배전: [3, 21, 35], 강배전: [2, 18, 30] };

// 그때 쓰던 봉투의 로스팅 날짜. 같은 원두를 새로 사도 지난 샷의 날짜는 바뀌지 않는다
export const roastAt = (b, t) => (((b && b.past) || []).find(x => t < x.until) || b || {}).roast || '';
export function ageAt(b, t = Date.now()) {
  const r = roastAt(b, t);
  if (!r) return null;
  const d = Math.round((midnight(t) - new Date(r + 'T00:00').getTime()) / DAY);
  return isNaN(d) ? null : d;
}
// 지금이 어떤 때인지. rest 아직 이르다, peak 맛있을 때, late 서둘러 마실 때, old 향이 줄었을 때. days: 다음 때까지 남은 날
export function fresh(b, t = Date.now(), drip = false) {
  const age = b && b.care ? ageAt(b, t) : null;
  if (age == null || age < 0) return null;
  const w = drip ? DRIP_WINDOW : WINDOW,
    [from, to, end] = w[b.level] || w.중약배전,
    state = age < from ? 'rest' : age <= to ? 'peak' : age <= end ? 'late' : 'old';
  return { age, from, to, end, state, days: state === 'rest' ? from - age : state === 'peak' ? to - age : state === 'late' ? end - age : 0 };
}

// 샷 하나에 쓴 원두
const weighed = s => s.beans || (s.measured && (s.measured.beans || s.measured.grounds)); // 핸드드립은 beans에 적는다
export const spent = s => weighed(s) || s.setup.dose || 0;
const baseOf = b => (b.left ? b.left : b.size ? { g: b.size, at: b.since || 0 } : null);
// 남은 양. 구매한 양이나 직접 적은 양에서 그 뒤로 내린 샷만큼 뺀다. 적어 둔 것이 없으면 null
export function supply(b, shots, dose = 18) {
  const base = b && baseOf(b);
  if (!base) return null;
  const g = Math.max(0, r1(shots.filter(s => !s.demo && s.setup.beanId === b.id && s.at > base.at).reduce((n, s) => n - spent(s), base.g)));
  return { g, size: Math.max(b.size || 0, base.g), cups: Math.floor(g / dose + 0.06) }; // 1g쯤 모자라도 한 잔으로 친다
}
// 저울로 잰 샷은 지워도 원두를 쓴 것이다. back이면 되돌린다
export function lose(b, s, back) {
  const base = b && baseOf(b);
  if (!base || s.demo || !weighed(s) || s.at <= base.at) return;
  b.left = { ...base, g: r1(base.g + (back ? 1 : -1) * spent(s)) };
}
// 하루에 몇 잔 내리는지. 두 주 동안의 샷으로 어림한다
export const pace = (shots, t = Date.now()) => {
  const n = shots.filter(s => !s.demo && !s.example && t - s.at < 14 * DAY).length;
  return n < 3 ? 1 : n / 14;
};
// 맛있을 때 다 마시려면 하루에 몇 잔인지. 지금 속도로 충분하면 0
export function rush(b, shots, dose, t = Date.now(), drip = false) {
  const f = fresh(b, t, drip),
    s = supply(b, shots, dose);
  if (!f || !s || !s.cups || f.state === 'old' || f.state === 'rest') return 0;
  const need = s.cups / Math.max(1, f.days + 1);
  return need > Math.max(1, pace(shots, t)) ? Math.ceil(need) : 0;
}
// 다른 원두보다 먼저 마실 것인지
export const hurry = (b, shots, dose, t = Date.now()) => {
  const f = fresh(b, t);
  return !!f && !b.done && (f.state === 'late' || rush(b, shots, dose, t) > 0);
};

// 원두가 나이 들면 가스가 빠져 물이 빨리 지나간다. 오래 쉬었다 내리거나 새 봉투를 뜯었을 때 분쇄도를 얼마나 옮길지 정한다.
// s: 같은 조합으로 내린 마지막 샷, list: 같은 조합의 샷들. 옮길 것이 없으면 null
export function regrind(b, s, list, step, finer = 'down', t = Date.now()) {
  const now = b && b.care ? ageAt(b, t) : null,
    then = now == null ? null : ageAt(b, s.at);
  if (now == null || then == null || now < 0) return null;
  const go = (from, n) => Math.max(0, Math.round((from + n * step * (finer === 'up' ? 1 : -1)) * 100) / 100),
    used = s.setup.grind; // n이 크면 곱게
  if (roastAt(b, s.at) === roastAt(b, t)) {
    const gap = now - then;
    return gap >= 7 && now >= 14 ? { title: `${gap}일 만이라 한 단계 곱게`, grind: go(used, 1) } : null;
  }
  // 새 봉투: 앞 봉투에서 비슷한 무렵에 맛있던 샷을 따른다
  const good = x => !!(x.taste && x.taste.overall >= 4),
    near = [s, ...list.filter(good)]
      .filter(x => ageAt(b, x.at) != null)
      .map(x => ({ x, d: now - ageAt(b, x.at) }))
      .sort((a, b) => Math.abs(a.d) - Math.abs(b.d) + (good(b.x) - good(a.x)) * 0.5)[0];
  const n = Math.max(-2, Math.min(1, Math.round(near.d / 12))),
    grind = go(near.x.setup.grind, n);
  if (grind === used) return null;
  return { title: `새 봉투라 ${grind < used === (finer !== 'up') ? '곱게' : '굵게'} 시작`, grind };
}
