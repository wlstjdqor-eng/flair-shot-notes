// 핸드드립의 다음 잔. 내린 잔의 맛과 물이 빠진 시간에서 바꿀 것 한 가지를 정한다. 화면을 모르는 순수한 계산.
// 서버와 드리퍼를 함께 저울에 올려 물이 빠지는 것은 볼 수 없다. 그래서 다 부은 뒤 드리퍼를 들 때까지를 재어, 같은 원두로 내리던 때와 견준다
// 분쇄도는 맛과 시간이, 또는 맛과 가루 크기가 같은 쪽을 가리킬 때만 바꾼다. 크기는 같은 원두로 맛있던 잔과 견준다. 시간이 다르게 말하거나 견줄 것이 없으면 물 온도를 바꾸고, 맛은 괜찮은데 묽거나 진하기만 하면 물의 양을 바꾼다
import { dripTones, feelOf } from './taste.js';
import { FIELDS, change, clockOf, drips, grainOf, ratiosOf, same, sizeOf, valueOf } from './drip.js';
import { dialFor, umOf } from './sizes.js';
import { split } from './answer.js';
import { kin } from './recipes.js';
import { LEVELS } from './fit.js';

export const about = um => Math.round(um / 10) * 10; // 어림한 크기는 10μm까지만 말한다
const HEAT = [84, 96],
  by = (l, id) => (l || []).find(x => x.id === id),
  mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];

// 마지막 물을 다 부은 뒤 드리퍼를 들 때까지(초). 저울 없이 내렸으면 null
export function drainOf(s) {
  const { t, w } = s.data,
    end = s.endT == null ? -1 : t.findLastIndex((x, i) => x <= s.endT - 6 && w[i] != null); // 드리퍼를 들 때의 흔들림은 빼고 본다
  if (end < 0) return null;
  const d = Math.round(s.endT - t[w.findIndex(x => x != null && x >= w[end] - 3)]);
  return d >= 10 ? d : null;
}
export const late = (d, usual) => (usual == null || d == null || Math.abs(d - usual) < Math.max(10, usual * 0.15) ? 0 : d - usual);
// 평소보다 얼마나 빨리(-), 늦게(+) 빠졌는지. 같은 원두를 비슷하게 내린 앞선 잔들과 견준다. usual: 견줄 것이 없으면 null
export function pace(db, s) {
  const d = drainOf(s),
    u = s.setup,
    alike = ({ setup: x }) =>
      x.grinderId === u.grinderId &&
      x.way.n === u.way.n &&
      kin(x.way) === kin(u.way) && // 레시피마다 빠지는 시간이 다르다
      Math.abs(x.dose - u.dose) <= 1.5 &&
      Math.abs(x.pour - u.pour) <= u.pour * 0.1,
    l = drips(db, u.beanId, u.ice)
      .filter(x => x.at < s.at && alike(x))
      .map(drainOf)
      .filter(x => x != null)
      .slice(0, 5),
    usual = d == null || !l.length ? null : mid(l);
  return { d, usual, off: late(d, usual) };
}

// 같은 원두로 맛있던 잔보다 가루가 얼마나 굵었는지(+), 고왔는지(-) μm. 5%까지는 같은 것으로 본다. to: 그 크기가 나올 눈금
function coarser(db, s) {
  const u = s.setup,
    best = drips(db, u.beanId, u.ice)
      .filter(x => x !== s && kin(x.setup.way) === kin(u.way) && x.taste && x.taste.overall >= 4 && umOf(db, x))
      .sort((a, b) => b.taste.overall - a.taste.overall || b.at - a.at)[0],
    um = best && umOf(db, s);
  if (!um) return { gap: 0 };
  const fit = umOf(db, best),
    level = LEVELS.indexOf((by(db.beans, u.beanId) || {}).level);
  return { gap: Math.abs(um / fit - 1) >= 0.05 ? um - fit : 0, to: dialFor(db, u.grinderId, fit, level < 0 ? null : level, u.beanId) };
}

// 다음 잔. apply: { k, to } 바꿀 값 하나, wait: 맛을 아직 적지 않음, good: 바꿀 것이 없음
export function nextCup(db, s) {
  const T = s.taste || {},
    t = dripTones(T),
    u = s.setup,
    keep = (title, why = '') => ({ title, why, good: true });
  if (T.overall == null && Object.values(t).every(v => v == null)) return { title: '', why: '', wait: true };
  if (T.overall >= 4) return keep('그대로 한 번 더');
  const over = t.bitter >= 2 || t.dry >= 1,
    sour = t.sour === 3,
    flat = t.sweet === 0 && !over,
    { off, usual } = pace(db, s),
    before = drips(db, u.beanId, u.ice).find(x => x.at < s.at && kin(x.setup.way) === kin(u.way)),
    // 앞 잔으로 되돌아가는 셈이면 그 가운데로 간다
    step = (k, by, half) => (before && before.setup[k] === u[k] + by ? u[k] + half : u[k] + by),
    move = (k, to, title, why, unit = '') => ({ title, detail: `${u[k]} → ${to}${unit}`, why, apply: { k, to } });
  if (sour && over)
    return { title: '값은 그대로, 더 고르게 부어 보세요', why: `시면서 ${t.bitter >= 2 ? '쓰면' : '떫으면'} 물이 한쪽으로만 지나갔을 수 있어요.` };

  if (sour || flat || over) {
    const more = !over, // 더 우러나게 할지
      say = over
        ? t.bitter >= 2 && t.dry >= 1
          ? '쓰고 떫어요.'
          : t.dry >= 1
            ? '떫은맛이 있어요.'
            : '쓴맛이 강해요.'
        : sour
          ? '신맛이 너무 강해요.'
          : '단맛이 거의 없어요.',
      gone = `평소보다 ${Math.abs(off)}초 ${off < 0 ? '빨리' : '늦게'} 빠졌어요.`;
    const size = coarser(db, s),
      apart = size.gap && size.gap > 0 === more; // 맛있던 잔과 크기가 달라 생긴 맛인지
    if ((off && off < 0 === more) || (apart && !off)) {
      const g = by(db.grinders, u.grinderId) || { step: 1 },
        unit = g.step < 1 ? 0.5 : 1,
        far = Math.abs(off) >= 25 && (sour || t.bitter === 3 || t.dry === 2),
        way = more === (g.finer === 'up') ? 1 : -1,
        // 맛있던 크기의 눈금을 알면 거기로 간다. 한 번에 세 단계까지만
        known = apart && (size.to - u.grind) * way > 0,
        to = known
          ? u.grind + way * Math.min(unit * 3, Math.abs(size.to - u.grind))
          : Math.max(0, step('grind', way * unit * (far ? 2 : 1), way * unit)),
        n = Math.round(Math.abs(to - u.grind) * 100) / 100,
        a = sizeOf(db, u),
        b = sizeOf(db, { ...u, grind: to }),
        out = move(
          'grind',
          to,
          `${u.grinderId === 'c40' ? `${n}클릭` : `분쇄도를 ${n}`} ${more ? '곱게' : '굵게'}`,
          `${say} ${apart ? `맛있던 잔보다 ${Math.abs(size.gap)}μm ${more ? '굵게' : '곱게'} 갈렸어요.` : gone}`,
        );
      return a && b ? { ...out, detail: `${out.detail} (약 ${about(b.um)}μm)` } : out;
    }
    const dir = more ? 1 : -1,
      to = Math.min(HEAT[1], Math.max(HEAT[0], step('water', dir * 2, dir))),
      time = off ? `그런데 ${gone}` : usual == null ? '빠진 시간은 견줄 기록이 아직 없어요.' : '빠진 시간은 평소와 비슷해요.';
    if ((to - u.water) * dir > 0)
      return move('water', to, `물을 ${Math.abs(to - u.water)}℃ ${more ? '높게' : '낮게'}`, `${say} ${time} 분쇄도는 그대로 둡니다.`, '℃');
    return { title: `분쇄도를 직접 조금 ${more ? '곱게' : '굵게'} 해 보세요`, why: `${say} 온도는 더 바꿀 데가 없어요.` };
  }
  if (t.body) {
    const some = (u.ice ? 10 : 20) * (Math.abs(t.body) > 1 ? 1.5 : 1),
      dir = Math.sign(t.body),
      to = step('pour', dir * some, dir * (some / 2)),
      l = ratiosOf(u),
      r = to / u.dose,
      word = dir < 0 ? '묽어요' : '진해요';
    if (r >= l[0] && r <= l.at(-1))
      return move('pour', to, `물을 ${Math.abs(to - u.pour)}g ${dir < 0 ? '적게' : '많이'}`, `맛은 괜찮은데 ${word}.`, 'g');
    return { title: `원두를 조금 ${dir < 0 ? '늘려' : '줄여'} 보세요`, why: `맛은 괜찮은데 ${word}. 물은 더 바꿀 데가 없어요.` };
  }
  if (feelOf(T).includes('탁함')) return { title: '값은 그대로, 물줄기를 약하게', why: '세게 부으면 고운 가루가 일어나 탁해질 수 있어요.' };
  return keep('그대로 한 번 더', '거슬리는 맛이 없어요.');
}

// 코치(Claude)에게 받은 답(s.coach, 최신순) 가운데 다음 잔을 정한 것. 이어서 물은 말뿐인 답은 건너뛴다
export const coached = s => (s.coach || []).find(n => n.change || n.keep) || null;
// 그 답을 nextCup과 같은 모양으로. su: 그 잔을 내린 값
export function moveOf(su, n) {
  const same0 = { title: '그대로 한 번 더', good: true };
  if (!n.change) return same0;
  const { field: k, value } = n.change;
  if (k === 'prep') return { title: value, hand: true };
  const [name, unit] = FIELDS[k],
    to = k === 'soak' ? Math.max(5, Math.round(value / 5) * 5) : value,
    from = valueOf(su, k);
  return from === to ? same0 : { title: `${name} ${from} → ${to}${unit}`, apply: { k, to } };
}
// 다음 잔에 넣을 것. 코치에게 받은 답이 있으면 그것이, 없으면 여기서 계산한 것이 먼저다
export function nextOf(db, s) {
  const n = coached(s);
  if (!n) return nextCup(db, s);
  const x = split(n.text);
  return { ...moveOf(s.setup, n), why: x.head || x.text.split(/(?<=[.!?])\s/)[0] };
}

// 지난 잔에서 배운 한 가지를 다음 잔의 값에 미리 넣어 둔다. 맛을 고쳐 적으면 따라 바뀌고, 손으로 고친 값은 건드리지 않는다. 바뀌었으면 true
// changed: 넣어 둔 것 { id 배운 잔, k, from, to, title, back: 함께 바뀐 값이 있으면 되돌릴 것 }, asis: 제안을 넣지 않기로 한 잔
const mark = s =>
  JSON.stringify([
    s.setup.grinderId,
    s.setup.grind,
    s.setup.water,
    s.setup.pour,
    s.endT,
    s.um,
    s.taste && s.taste.overall,
    dripTones(s.taste),
    feelOf(s.taste),
    ...(coached(s) ? [coached(s).at] : []),
  ]);
export const bare = ({ changed, asis, ...su }) => su;
export function undone(su) {
  const { changed: c, ...rest } = su;
  return c && valueOf(su, c.k) === c.to ? { ...rest, ...(c.back || { [c.k]: c.from }) } : rest;
}
function taught(db, su) {
  const s = drips(db, su.beanId, su.ice).find(x => kin(x.setup.way) === kin(su.way)),
    c = su.changed,
    mine = c && s && c.id === s.id;
  if (mine && valueOf(su, c.k) !== c.to) return { ...undone(su), asis: s.id }; // 손으로 고쳤다
  if (mine && c.mark === mark(s)) return su;
  // 넣어 둔 값으로 이미 내렸으면 표시만 떼고, 배운 잔이 지워졌거나 맛을 고쳐 적었으면 값도 되돌린다
  const base = !c ? su : !mine && by(db.drips, c.id) ? bare(su) : undone(su);
  if (!s || base.asis === s.id || !same(base, s.setup)) return base;
  const { apply, title } = nextOf(db, s);
  if (!apply) return base;
  const { k, to } = apply,
    back = k === 'dose' ? { dose: base.dose, pour: base.pour } : k in base ? null : { way: base.way };
  return { ...change(base, k, to), changed: { id: s.id, mark: mark(s), k, from: valueOf(base, k), to, title, ...(back && { back }) } };
}
export function learnDrips(db) {
  const d = db.drip;
  if (!d || !d.setup) return false;
  const was = d.setup;
  let moved = (d.setup = taught(db, was)) !== was;
  for (const [k, su] of Object.entries(d.plans || {})) {
    d.plans[k] = taught(db, su);
    moved = moved || d.plans[k] !== su;
  }
  return moved;
}

// 코치 화면의 네 줄. 에스프레소의 read.js와 같은 모양 [{ k, v, say, off }]. 코치 창은 주소로 받은 값으로 같은 줄을 만든다
export function cupLines({ w, pour, time, way, drain, usual, um, grain }) {
  const more = w == null ? 0 : Math.round(w - pour),
    wide = Math.abs(more) >= Math.max(10, pour * 0.05),
    off = late(drain, usual);
  return [
    w != null && { k: '물', v: `${Math.round(w)}g`, say: wide ? `${Math.abs(more)}g ${more < 0 ? '적게' : '많이'}` : '목표대로', off: wide },
    time != null && { k: '시간', v: clockOf(time), say: way, off: false },
    drain != null && {
      k: '다 부은 뒤',
      v: `${drain}초`,
      say: off ? `평소보다 ${Math.abs(off)}초 ${off < 0 ? '빨리' : '늦게'}` : usual == null ? '견줄 기록이 아직 없음' : '평소와 비슷',
      off: !!off,
    },
    um && {
      k: '입자 크기',
      v: `${um}μm`,
      say: !grain ? '' : grain.gap ? `${grain.name}보다 ${Math.abs(grain.gap)}μm ${grain.gap > 0 ? '굵음' : '고움'}` : `${grain.name}과 비슷`,
      off: !!(grain && grain.gap),
    },
  ].filter(Boolean);
}
export function cupRows(db, s) {
  const { d, usual } = pace(db, s);
  return cupLines({ w: s.w, pour: s.setup.pour, time: s.endT, way: s.setup.way.name, drain: d, usual, um: s.um, grain: grainOf(db, s)[0] });
}
// 그 한 가지를 그대로 따라 내린 바로 다음 잔
export function triedCup(db, s, { apply }) {
  const n = apply && drips(db, s.setup.beanId, s.setup.ice).findLast(x => x.at > s.at);
  return n && n.setup.grinderId === s.setup.grinderId && valueOf(n.setup, apply.k) === apply.to ? n : null;
}
