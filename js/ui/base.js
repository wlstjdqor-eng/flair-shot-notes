// 화면들이 함께 쓰는 작은 도구: 요소 찾기, 글자 다루기, 저장, 알림, 날짜, 기록에서 찾기
import * as how from '../plan.js';
import { load, db, save, localDate } from '../store.js';
import { S } from './state.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const n1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toString()),
  r1 = v => Math.round(v * 10) / 10,
  r2 = v => Math.round(v * 100) / 100;
export const by = (list, id) => list.find(x => x.id === id);
export const dots = list => list.filter(Boolean).join('\u00a0· '); // 줄이 바뀌어도 점이 줄 앞에 오지 않는다
export const opts = (list, val) =>
  list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('');
export const real = s => !s.example && !s.demo;
export const { same, holds, fromShot, LEVELS } = how;
load();
// 화면이 바뀔 때 [가로, 세로]만큼 떨어진 곳에서 살짝 밀려 들어온다. 움직임을 줄여 달라고 설정했으면 그대로 바꾼다
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const glide = (el, x = 0, y = 0, ms = 240, from = 0) => {
  if (el && el.animate && !calm.matches)
    el.animate(
      [
        { opacity: from, transform: `translate(${x}px,${y}px)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)' },
    );
};
document.addEventListener('touchstart', () => {}, { passive: true }); // 사파리는 이 줄이 있어야 누르는 동안의 모양을 보여 준다
export const look = () => {
  const v = db.settings.look;
  if (v === 'light' || v === 'dark') document.documentElement.dataset.look = v;
  else delete document.documentElement.dataset.look;
};
look();
let undo = null;
const memo = new Map();
export const once = (key, f) => {
  if (memo.rev !== S.rev) {
    memo.clear();
    memo.rev = S.rev;
  }
  if (!memo.has(key)) memo.set(key, f());
  return memo.get(key);
};
export function persist() {
  S.rev++;
  clearTimeout(persist.t);
  persist.t = 0;
  const x = save();
  if (!x) toast('저장하지 못했어요. 설정에서 백업해 주세요.');
  else if (x === 'thin') toast('저장 공간이 차서 오래된 샷의 곡선을 간단하게 줄였어요.');
}
// 글자를 적는 동안에는 손을 멈췄을 때 한 번만 저장한다
export const persistSoon = () => {
  S.rev++;
  clearTimeout(persist.t);
  persist.t = setTimeout(persist, 500);
};
export const flush = () => {
  if (persist.t) persist();
};
export function toast(text, act, label = '되돌리기') {
  const t = $('toast'),
    off = () => {
      clearTimeout(toast.t);
      t.hidden = true;
    };
  t.textContent = text;
  toast.of = '';
  t.onclick = off;
  if (act) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = e => {
      e.stopPropagation();
      off();
      act();
    };
    t.append(b);
  }
  ($('dlg').open ? $('dlg') : document.body).append(t);
  t.hidden = false;
  aside(t);
  setTimeout(settle, 320); // 창이 열려 있으면 창 뒤에 가려지지 않게 창 위에 띄운다
  clearTimeout(toast.t);
  toast.t = setTimeout(off, act ? 7000 : 4500);
}
// 알림은 단추를 가리지 않는 자리에 뜬다. 가리는 것이 있으면 조금씩 위로 비킨다. 넓은 줄은 옆을 누를 수 있으니 세지 않는다
export const settle = () => $('toast').hidden || aside($('toast')); // 화면이 바뀌면 자리를 다시 잡는다
function aside(t) {
  t.style.bottom = '';
  const { left: l, right: r } = t.getBoundingClientRect(),
    h = t.offsetHeight,
    from = parseFloat(getComputedStyle(t).bottom) || 0;
  const on = [
    ...document.querySelectorAll(
      $('dlg').open
        ? '#dlg-form :is(a,button,input,select,summary,textarea)'
        : '.view:not([hidden]) :is(a,button,input,select,summary,textarea),nav a',
    ),
  ]
    .filter(e => !e.checkVisibility || e.checkVisibility())
    .map(e => e.getBoundingClientRect())
    .filter(x => x.width && x.right > l && x.left < r);
  const hit = y =>
    on.some(
      x =>
        (Math.min(x.right, r) - Math.max(x.left, l)) * Math.max(0, Math.min(x.bottom, innerHeight - y) - Math.max(x.top, innerHeight - y - h)) >
        x.width * x.height * 0.1,
    );
  for (let y = from; y < innerHeight * 0.5; y += 8) if (!hit(y)) return void (t.style.bottom = y + 'px');
}
export const hush = () => {
  if (toast.of) {
    clearTimeout(toast.t);
    $('toast').hidden = true;
  }
};
export const beanName = id => (by(db.beans, id) || { name: id === 'ex-bean' ? '예시 블렌드' : '원두 미지정' }).name;
export const basketOf = id => by(db.baskets, id) || { name: '–' };
export const grinderOf = id => by(db.grinders, id) || db.grinders[0];
// 실제로 내린 샷이 생기면 예시와 시연은 보이지 않는다
const shown = () =>
  once('shown', () => {
    const mine = db.shots.filter(real);
    return mine.length ? mine : db.shots;
  });
export const byNew = (a, b) => b.at - a.at;
export const latest = () => once('latest', () => [...shown()].sort(byNew));
export const refShot = (su = db.setup) =>
  once(`ref ${su.beanId} ${su.basketId}`, () => {
    const list = shown(),
      set = by(list, db.refs[su.beanId + '|' + su.basketId]);
    if (set) return set;
    const c = list.filter(s => s.setup.beanId === su.beanId && s.setup.basketId === su.basketId && s.taste && s.taste.overall >= 4 && !s.demo);
    return c.sort((a, b) => b.taste.overall - a.taste.overall || b.at - a.at)[0] || null;
  });
// 이 값들 가운데 하나라도 적혀 있는 샷인지. 기기 없이 내린 샷은 시간만 있다
export const sees = (s, ...keys) => !!s && keys.some(k => s.data[k].some(v => v != null));
export const historyOf = s => how.historyOf(db, s),
  lastOf = su => once(`last ${su.beanId} ${su.basketId} ${su.grinderId}`, () => how.lastOf(db, su));
// 원두를 내리는 법. 지금 고른 원두가 아니면 미리 보기만 한다
export const planOf = id => (id === db.setup.beanId ? db.setup : once('plan ' + id, () => how.planFor(db, id)));
export const change = (su = db.setup) => (holds(su) ? su.changed : null);
// 오늘, 어제, 그 밖에는 날짜. 오래된 것만 연도를 붙인다
export const dateOf = ms => {
  const d = new Date(ms);
  return `${Date.now() - ms > 300 * 864e5 ? d.getFullYear() + '년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일`;
};
export const dayName = ms => {
  const d = Math.round((new Date(localDate() + 'T00:00') - new Date(localDate(ms) + 'T00:00')) / 864e5);
  return d === 0 ? '오늘' : d === 1 ? '어제' : dateOf(ms);
};
export const clock = ms => {
  const d = new Date(ms);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const when = ms => `${dayName(ms)} ${clock(ms)}`;
