// 원두 하나에 대해 아는 것: 남은 양, 마실 때, 점수, 그림
import { db } from '../store.js';
import { planFor } from '../drip.js';
import { aimed, guideP } from '../coach.js';
import { groupBeans } from '../beans.js';
import { hurry, supply, ageAt, fresh as prime, rush } from '../fresh.js';
import { paint as drawBean } from '../art.js';
import { told } from '../taste.js';
import { esc, calm, by, once, real, latest, planOf, n1, opts } from './base.js';

// 다른 원두가 생기면 예시 원두는 목록에서 뺀다
const myBeans = () =>
  db.beans.filter(b => !b.example || db.beans.length === 1 || b.id === db.setup.beanId || db.shots.some(s => real(s) && s.setup.beanId === b.id));
export const lastUse = id => once('use ' + id, () => Math.max(0, ...db.shots.filter(s => s.setup.beanId === id && real(s)).map(s => s.at)));
export const grouped = () => once('beans', () => groupBeans(myBeans(), lastUse, b => hurry(b, cups(), aimed(planOf(b.id)))));
// 원두를 쓴 일 모두. 에스프레소와 핸드드립
const cups = () => once('cups', () => [...db.shots, ...(db.drips || []).filter(real)]);
// 남은 원두. 구매한 양을 적은 원두만 센다
// 한 잔에 담는 양. drip이면 핸드드립의 값
export const cupDose = (b, drip) => (drip ? planFor(db, b.id).dose : aimed(planOf(b.id)));
export const stock = (b, drip) => (b ? once(`stock ${drip ? 'drip ' : ''}${b.id}`, () => supply(b, cups(), cupDose(b, drip))) : null);
export const beanShots = id => once('shots ' + id, () => latest().filter(s => s.setup.beanId === id && !s.demo));
export const rated = s => !!(s.taste && (s.taste.overall != null || told(s.taste)));
export const score = T => (T && T.overall != null ? `${T.overall}점` : '');
const whenGood = f =>
  f.state === 'rest'
    ? `${f.days}일 뒤 적기`
    : f.state === 'late'
      ? '적기 지남'
      : f.state === 'old'
        ? '오래됨'
        : f.days < 10
          ? `적기 ${f.days + 1}일 남음`
          : '음용 적기';
const roasted = b => {
  const age = b.done ? null : ageAt(b);
  return age != null && age >= 0 ? `로스팅 ${age}일째${!b.care && age < 7 ? ', 아직 거칠 수 있어요' : ''}` : '';
};
export function aboutBean(b) {
  const f = b.done ? null : prime(b),
    s = b.done ? null : stock(b);
  return [b.roaster, roasted(b), f && whenGood(f), s && (s.cups ? `${s.cups}잔 남음` : `${n1(s.g)}g 남음`)].filter(Boolean);
}
// 로스팅한 날부터 언제가 맛있는 때이고 지금은 어디인지
export function life(b, small, drip) {
  const f = b.done ? null : prime(b, Date.now(), drip);
  if (!f) return '';
  const at = x => Math.round(Math.min(1, x / f.end) * 1000) / 10,
    n = small ? 0 : rush(b, cups(), cupDose(b, drip), Date.now(), drip);
  return `<div class="life ${f.state}${small ? ' small' : ''}"><p><b>${whenGood(f)}</b><span>${n ? `적기 안에 마시려면 하루 ${n}잔` : small ? `로스팅 ${f.age}일째` : esc(roasted(b))}</span></p><div class="track" style="--a:${at(f.from)}%;--b:${at(f.to)}%;--n:${at(f.age)}%"><i></i></div>${small ? '' : `<div class="ends" style="--a:${at(f.from)}%;--b:${at(f.to)}%"><span>${f.from}일</span><span>${f.to}일</span></div>`}</div>`;
}
// 아직 내린 적이 없는 원두는 내릴 곡선을 그려 보여 준다
export const drawn = r => {
  const t = [];
  for (let x = 0; x <= r.total; x += 0.25) t.push(x);
  return { t: [...t, r.total * 1.025], p: [...t.map(x => guideP(r, x)), 0] };
}; // 끝에는 레버를 푸는 선을 긋는다
// 원두 그림. few는 목록에 들어가는 작은 것. 사진을 받지 못하면 그림 자리를 비운다
export const art = (b, few) => `<canvas data-art="${esc(b.id)}"${few ? ' data-few' : ''} aria-hidden="true"></canvas>`;
function drawArt(el) {
  if (!el.bean || !el.clientWidth) return;
  const was = el.dataset.done,
    box = el.parentElement;
  drawBean(el, el.bean, el.dataset.few != null, el.dataset.band != null).then(ok => {
    box.classList.toggle('bare', !ok);
    if (was && el.dataset.done !== was && el.animate && !calm.matches) el.animate([{ opacity: 0.2 }, { opacity: 1 }], 420);
  });
}
const sized = globalThis.ResizeObserver
  ? new ResizeObserver(l => l.forEach(x => (x.target.isConnected ? drawArt(x.target) : sized.unobserve(x.target))))
  : null;
export const arts = (box, bean) =>
  box.querySelectorAll('canvas[data-art]').forEach(el => {
    el.bean = bean || by(db.beans, el.dataset.art);
    drawArt(el);
    if (sized) sized.observe(el);
  });
// all: 다 마신 원두도 고를 수 있게
export function beanOpts(val, all) {
  const { groups, done } = grouped(),
    now = done.filter(b => all || b.id === val),
    list = now.length ? [...groups, { name: '다 마심', beans: now }] : groups;
  const one = g =>
      opts(
        g.beans.map(b => [b.id, b.name]),
        val,
      ),
    none = by(db.beans, val) ? '' : val || '';
  return (
    (list.length > 1 ? list.map(g => `<optgroup label="${esc(g.name)}">${one(g)}</optgroup>`) : list.map(one)).join('') +
    opts([[none, '원두 미지정']], val)
  );
}
