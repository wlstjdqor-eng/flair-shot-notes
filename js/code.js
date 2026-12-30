// 샷 기록을 코치 창 주소에 실을 짧은 글자로 줄인다.
// claude.ai는 주소의 # 뒤가 영문·숫자·줄표 128자 안일 때만 페이지에 전해 주고, 넘으면 통째로 버린다. 조금 여유를 둔다.
import { aimed, analyze, measure } from './coach.js';
import { at } from './chart.js';
export const NOTES = ['딸기', '베리', '시트러스', '복숭아', '꽃', '꿀', '캐러멜', '초콜릿', '견과', '떫음', '풋내', '탄맛'];
const LEVELS = ['약배전', '중약배전', '중배전', '중강배전', '강배전'];
export const ASKS = ['이 샷 기록과 맛을 보고, 다음 샷에서 바꿀 한 가지를 알려 주세요.', '시었어요', '물총이 튀었어요', '향이 약했어요', '맛있었어요', '최근 샷을 모두 보고 앞으로 어떤 순서로 개선하면 좋을지 알려 주세요.'];
export const MAX = 124, WORDS = 30;
const HEAD = 'a-', AL = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', ROOM = Math.floor((MAX - HEAD.length) * Math.log2(62)) - 1;
const VER = 1, GRINDERS = ['domus', 'c40'], BASKETS = ['convex', 'flat'];

// [이름, 가장 작은 값, 한 칸, 비트 수]. 비트가 1이면 예/아니오, 그 밖에는 0이 "기록 없음"
const SHOT = [['example', 0, 1, 1], ['grinder', 0, 1, 2], ['step', 0, 0.05, 7], ['up', 0, 1, 1], ['basket', 0, 1, 2], ['paper', 0, 1, 1], ['grind', 0, 0.05, 11], ['dose', 10, 0.1, 8], ['water', 80, 0.5, 6], ['preheat', 1, 1, 2],
  ['tPiP', 0, 0.5, 5], ['tPiT', 0, 1, 6], ['tRamp', 0, 1, 5], ['tHoldP', 0, 0.5, 5], ['tEndP', 0, 0.5, 5], ['tYield', 0, 1, 7], ['tTotal', 0, 1, 7],
  ['piP', 0, 0.2, 6], ['piT', 0, 1, 6], ['ramp', 0, 1, 5], ['holdP', 0, 0.1, 7], ['endP', 0, 0.2, 6], ['beans', 10, 0.1, 8], ['grounds', 10, 0.1, 8],
  ['time', 0, 0.5, 8], ['out', 0, 0.1, 10], ['drop', 0, 0.5, 7], ['avgP', 0, 0.1, 7], ['avgF', 0, 0.1, 6], ['flag0', 0, 1, 6], ['flag1', 0, 1, 6], ['flag2', 0, 1, 6], ['level', 0, 1, 3], ['age', 0, 1, 6]];
const TASTE = [['overall', 1, 1, 3], ['balance', -2, 1, 3], ['body', -2, 1, 3], ['aroma', 1, 1, 3], ['spurt', 0, 1, 2]];
const PAST = [['example', 0, 1, 1], ['sameBean', 0, 1, 1], ['sameGrinder', 0, 1, 1], ['basket', 0, 1, 2], ['paper', 0, 1, 1], ['grind', 0, 0.05, 11], ['dose', 10, 0.1, 8], ['water', 80, 0.5, 6], ['preheat', 1, 1, 2], ['piT', 0, 1, 6], ['holdP', 0, 0.1, 7], ['time', 0, 0.5, 8], ['out', 0, 0.5, 8], ['flag0', 0, 1, 6]];
const NP = 20, NF = 16;

const bin = (v, n) => Math.max(0, Math.min(2 ** n - 1, Math.round(v))).toString(2).padStart(n, '0');
const pick = (o, spec) => spec.map(([k, lo, st, n]) => { const v = o[k]; return n === 1 ? (v ? '1' : '0') : v == null || !isFinite(v) ? bin(0, n) : bin(Math.max(1, 1 + (v - lo) / st), n); }).join('');
const words = (t, room) => { let s = '', n = 0; for (const c of t) { const u = c.codePointAt(0), b = u >= 0xAC00 && u <= 0xD7A3 ? '1' + bin(u - 0xAC00, 14) : c === ' ' || c === '\n' ? '00' : u < 128 ? '010' + bin(u, 7) : u < 65536 ? '011' + bin(u, 16) : ''; if (!b) continue; if (n >= WORDS || 5 + s.length + b.length > room) break; s += b; n++; } return n ? bin(n, 5) + s : ''; };
class Reader {
  constructor(s) { this.s = s; this.i = 0; }
  int(n) { if (this.i + n > this.s.length) throw new Error('short'); const v = parseInt(this.s.slice(this.i, this.i += n), 2); return v; }
  get(spec) { const o = {}; for (const [k, lo, st, n] of spec) { const v = this.int(n); o[k] = n === 1 ? !!v : v ? Math.round((lo + (v - 1) * st) * 100) / 100 : null; } return o; }
  words() { let t = ''; for (let n = this.int(5); n > 0; n--) t += this.int(1) ? String.fromCharCode(0xAC00 + this.int(14)) : !this.int(1) ? ' ' : this.int(1) ? String.fromCharCode(this.int(16)) : String.fromCharCode(this.int(7)); return t; }
}
const sum = s => { let h = 7; for (const c of s) h = (h * 31 + (c === '1' ? 5 : 2)) % 251; return h; };
const idx = (list, id) => { const i = list.indexOf(id); return i < 0 ? 2 : i; };

function shotOf(s, bean, grinder) {
  const a = analyze(s), d = measure(s) || {}, m = s.measured || {}, u = s.setup, r = s.recipe, fl = a.flags || [], lv = LEVELS.indexOf(bean && bean.level), age = bean && bean.roast ? Math.floor((s.at - new Date(bean.roast + 'T00:00').getTime()) / 864e5) : null;
  return { example: s.example || s.demo, grinder: idx(GRINDERS, u.grinderId), step: grinder && grinder.step, up: grinder && grinder.finer === 'up', basket: idx(BASKETS, u.basketId), paper: u.paper, grind: u.grind, dose: aimed(u), water: u.water, preheat: u.preheat,
    tPiP: r.piP, tPiT: r.piT, tRamp: r.ramp, tHoldP: r.holdP, tEndP: r.endP, tYield: r.yield, tTotal: r.total, piP: d.piP, piT: d.piT, ramp: d.ramp, holdP: d.holdP, endP: d.endP, beans: m.beans, grounds: m.grounds,
    time: s.endT, out: s.finalW, drop: a.firstDrop, avgP: a.avgP, avgF: a.avgF, flag0: fl[0], flag1: fl[1], flag2: fl[2], level: lv < 0 ? null : lv, age: age >= 0 ? age : null };
}
// 꼭 필요한 것부터 담고, 자리가 모자라면 뒤에서부터 뺀다
export function encode({ focus: s, shots, bean, grinder }, q) {
  if (!s) return null;
  const T = s.taste || {}, kind = ASKS.indexOf(q);
  let b = bin(VER, 2) + pick(shotOf(s, bean, grinder), SHOT) + pick(T, TASTE) + NOTES.map(n => ((T.notes || []).includes(n) ? '1' : '0')).join('') + bin(kind < 0 ? 7 : kind, 3);
  if (kind < 0) b += words(q.trim(), 480);
  const old = shots.filter(x => x !== s && x.at < s.at).slice(0, 3).map(x => { const a = analyze(x), d = measure(x) || {}, u = x.setup; return pick({ example: x.example || x.demo, sameBean: u.beanId === s.setup.beanId, sameGrinder: u.grinderId === s.setup.grinderId, basket: idx(BASKETS, u.basketId), paper: u.paper, grind: u.grind, dose: u.dose, water: u.water, preheat: u.preheat, piT: d.piT ?? x.recipe.piT, holdP: d.holdP ?? x.recipe.holdP, time: x.endT, out: x.finalW, flag0: a.flags[0] }, PAST) + pick(x.taste || {}, TASTE); });
  const line = (k, n, st) => (s.data[k].some(x => x != null) ? Array.from({ length: n }, (_, i) => bin(1 + (at(s.data, k, s.endT * (i + 0.5) / n) ?? 0) / st, 5)).join('') : '');
  const memo = r => words((T.memo || '').trim(), r), add = [() => old[0], () => line('p', NP, 0.4), () => old[1], memo, () => old[2], () => line('f', NF, 0.2), r => words(bean && !bean.example ? bean.name : '', r)];
  add.forEach((f, i) => { const room = ROOM - 8 - b.length - (add.length - i), x = f(room) || ''; b += x && x.length <= room ? '1' + x : '0'; });
  let n = BigInt('0b1' + b + bin(sum(b), 8)), t = ''; while (n) { t = AL[Number(n % 62n)] + t; n /= 62n; }
  return '#' + HEAD + t;
}
export function decode(hash) {
  const m = String(hash || '').match(/^#a-([0-9A-Za-z]+)$/); if (!m) return null;
  try {
    let n = 0n; for (const c of m[1]) n = n * 62n + BigInt(AL.indexOf(c));
    const all = n.toString(2).slice(1), b = all.slice(0, -8); if (sum(b) !== parseInt(all.slice(-8), 2)) return null;
    const r = new Reader(b); if (r.int(2) !== VER) return null;
    const d = { ...r.get(SHOT), taste: r.get(TASTE), past: [] }; d.taste.notes = NOTES.filter(() => r.int(1));
    const kind = r.int(3); d.q = ASKS[kind] || r.words().trim() || ASKS[0]; d.main = kind === 0;
    const old = () => d.past.push({ ...r.get(PAST), taste: r.get(TASTE) }), line = (k, n, st) => { d[k] = Array.from({ length: n }, () => Math.round((r.int(5) - 1) * st * 10) / 10); };
    [old, () => line('p', NP, 0.4), old, () => { d.taste.memo = r.words(); }, old, () => line('f', NF, 0.2), () => { d.bean = r.words(); }].forEach(f => { if (r.int(1)) f(); });
    return d;
  } catch { return null; }
}

const BAL = ['찌르는 신맛', '살짝 심', '균형', '살짝 씀', '씀'], BODY = ['묽음', '살짝 묽음', '적당', '살짝 진함', '진함'], SPURT = ['없음', '조금', '많음'];
const G = ['WPM 도무스', '코만단테 C40', '그라인더'], B = ['아이카페 가변직경 18g', '일반 18g', '바스켓'];
const v = (x, u = '') => (x == null ? '기록 없음' : x + u);
export const tasteLine = T => [T.overall != null && `총점 ${T.overall}/5`, T.balance != null && BAL[T.balance + 2], T.body != null && `농도 ${BODY[T.body + 2]}`, T.aroma != null && `향 ${T.aroma}/5`, T.spurt != null && `물총 ${SPURT[T.spurt]}`, ...(T.notes || [])].filter(Boolean);
const flags = d => [d.flag0, d.flag1, d.flag2].filter(x => x != null).map(x => x + '초').join(', ') || '없음';
// Claude에게 건네는 글
export function tell(d) {
  const grinder = G[d.grinder ?? 2], out = [`원두: ${[d.bean, d.level != null && LEVELS[d.level], d.age != null && `로스팅 후 ${d.age}일`].filter(Boolean).join(', ') || '기록 없음'}`, `그라인더: ${grinder}, 한 단계 ${v(d.step)}, 숫자를 ${d.up ? '늘리면' : '줄이면'} 고와짐`,
    `\n지금 이야기하는 샷${d.example ? ' [예시]' : ''}: ${B[d.basket ?? 2]}${d.paper ? '+종이필터' : ''} · ${grinder} ${v(d.grind)}`,
    `  설정: 도징 ${v(d.dose, 'g')}, 물 ${v(d.water, '℃')}, 예열 ${v(d.preheat, '단계')}, 적시기 ${v(d.tPiP, '바')} ${v(d.tPiT, '초')}, 가압 ${v(d.tRamp, '초')}, 유지 ${v(d.tHoldP, '바')}, 끝 ${v(d.tEndP, '바')}, 목표 ${v(d.tYield, 'g')}/${v(d.tTotal, '초')}`];
  const did = [d.beans && `원두 ${d.beans}g`, d.grounds && `담긴 커피 ${d.grounds}g`, d.holdP != null && `적시기 ${v(d.piP, '바')} ${v(d.piT, '초')}, 가압 ${v(d.ramp, '초')}, 유지 ${d.holdP}바, 끝 ${v(d.endP, '바')}`].filter(Boolean).join(', ');
  if (did) out.push('  실제: ' + did);
  out.push(`  결과: ${v(d.time, '초')}, ${v(d.out, 'g')}, 첫 방울 ${v(d.drop, '초')}, 평균 압력 ${v(d.avgP, '바')}, 평균 유량 ${v(d.avgF, 'g/초')}, 유량 급증 ${flags(d)}`, `  맛: ${tasteLine(d.taste).join(', ') || '기록 없음'}${d.taste.memo ? `, 메모 앞부분 "${d.taste.memo}"` : ''}`);
  for (const [k, name, u] of [['p', '압력', '바'], ['f', '유량', 'g/초']]) if (d[k] && d.time) out.push(`  ${name}(${u}), ${Math.round(d.time / d[k].length * 10) / 10}초 간격: ${d[k].join(' ')}`);
  out.push(d.past.length ? '\n이전 샷(최신순):' : '\n이전 샷: 없음', ...d.past.map((x, i) => `${i + 1}번 전${x.example ? ' [예시]' : ''}${x.sameBean ? '' : ' (다른 원두)'}${x.sameGrinder ? '' : ' (다른 그라인더)'}: ${B[x.basket ?? 2]}${x.paper ? '+종이필터' : ''} · 분쇄 ${v(x.grind)}, ${v(x.dose, 'g')}→${v(x.out, 'g')}, ${v(x.time, '초')}, 물 ${v(x.water, '℃')}, 예열 ${v(x.preheat)}, 적시기 ${v(x.piT, '초')}, 유지 ${v(x.holdP, '바')}, 유량 급증 ${x.flag0 != null ? x.flag0 + '초' : '없음'} · 맛: ${tasteLine(x.taste).join(', ') || '기록 없음'}`));
  return `<추출_데이터>\n${out.join('\n')}\n</추출_데이터>`;
}
