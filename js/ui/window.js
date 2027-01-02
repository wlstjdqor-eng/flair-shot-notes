// 작은 창을 열고 닫는 규칙. 모든 창은 여기의 pop으로 연다
import { embedded } from '../ai.js';
import { Pour } from '../pour.js';
import { S } from './state.js';
import { calm, toast, $, settle } from './base.js';
import { pouring, unpour } from './beans.js';
import { acts } from './events.js';
import { openCup } from './taste.js';

// 창은 모두 pop으로 연다. 오른쪽 위의 ✕, 바깥 누르기, 뒤로 밀기, 아래로 밀기, Esc가 모두 똑같이 닫는다. 적던 것이 있으면 다시 열 수 있다
export const SHUT =
    '<button type="button" class="shut" data-act="close" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>',
  DONE = '<div class="acts2"><button class="btn main" type="submit">저장</button></div>';
export const prevBtn = (act, name) =>
  `<button type="button" class="back" data-act="${act}" aria-label="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`;
export const bar = (title, sub = '', from = '') =>
  `<header class="dh">${from}<div><h3>${title}</h3>${sub ? `<p class="tip">${sub}</p>` : ''}</div>${SHUT}</header>`;
export function pop(kind, html, { id = '', cls = '', field = '' } = {}) {
  const d = $('dlg'),
    f = $('dlg-form');
  for (const k of Object.keys(f.dataset)) delete f.dataset[k];
  f.dataset.kind = kind;
  f.dataset.id = id;
  d.className = cls;
  f.innerHTML = html;
  unfold(kind);
  d.scrollTop = 0;
  if (field) {
    $(field).focus();
    $(field).select();
  }
}
// 창을 띄우고, 뒤로 갈 자리를 하나 만든다. 손가락으로 뒤로 밀면 뒤의 화면이 아니라 창이 닫힌다.
// 사파리는 누르는 동안 만든 자리만 남긴다. 저절로 뜬 창은 자리를 만들지 않는다
// 자리를 정말 벗어났을 때만 닫는다(atWin). 닫자마자 새 창을 열어 앞 창의 자리를 비우는 것과 겹치면(mine) 새 창의 자리를 다시 만든다
let mine = 0;
export const atWin = () => !!(history.state || {}).win;
function unfold(kind) {
  const d = $('dlg'),
    t = navigator.userActivation;
  if (d.open) return $('dlg-form').focus({ preventScroll: true });
  d.style.transform = '';
  d.showModal();
  if (!S.over && kind !== 'back' && !embedded() && (!t || t.isActive)) {
    if (!atWin()) history.pushState({ win: 1 }, '');
    S.over = true;
  }
}
export const stepBack = () => {
  S.over = false;
  mine = performance.now() + 900;
  history.back();
};
addEventListener('popstate', () => {
  if (atWin()) return;
  const own = mine > performance.now();
  mine = 0;
  if (!S.over) return;
  if (own) return history.pushState({ win: 1 }, '');
  S.over = false;
  if ($('dlg').open) away();
});
$('dlg').addEventListener('cancel', e => {
  e.preventDefault();
  away();
});
// 아래로 끌어내리면 닫힌다. 안의 글이 맨 위에 있을 때만
let pull = null;
export const zoomed = () => (globalThis.visualViewport || { scale: 1 }).scale > 1.05,
  rolls = el => {
    for (; el && el !== $('dlg'); el = el.parentElement) if (el.scrollTop > 0) return true;
    return $('dlg').scrollTop > 0;
  };
$('dlg').addEventListener(
  'touchstart',
  e => {
    const t = e.touches[0];
    pull =
      e.touches.length > 1 || zoomed() || e.target === $('dlg') || e.target.closest('input,select,textarea,.box,.board,#toast') || rolls(e.target)
        ? null
        : { x: t.clientX, y: t.clientY, at: e.timeStamp, d: 0 };
  },
  { passive: true },
);
$('dlg').addEventListener(
  'touchmove',
  e => {
    if (!pull) return;
    const t = e.touches[0],
      dy = t.clientY - pull.y;
    if (!pull.on) {
      if (dy <= 0 || Math.abs(t.clientX - pull.x) > dy || !e.cancelable) return void (pull = null);
      pull.on = true;
    }
    e.preventDefault();
    pull.d = Math.max(0, dy);
    $('dlg').style.transform = `translateY(${pull.d}px)`;
  },
  { passive: false },
);
for (const ev of ['touchend', 'touchcancel'])
  $('dlg').addEventListener(ev, e => {
    const p = pull,
      d = $('dlg');
    pull = null;
    if (!p || !p.on) return;
    if (ev === 'touchend' && (p.d > 130 || (p.d > 40 && p.d / (e.timeStamp - p.at) > 0.7))) return away();
    d.style.transform = '';
    if (d.animate && !calm.matches)
      d.animate([{ transform: `translateY(${p.d}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
  });
$('dlg').addEventListener('close', () => {
  if ($('dlg').open) return;
  $('dlg').className = '';
  $('dlg').style.transform = '';
  document.body.append($('toast'));
  settle();
  S.editing = null;
  unpour();
  if (S.over) stepBack();
});
// 어떤 창이든 바깥을 누르면 닫힌다. 안에서 누르기 시작해 바깥에서 뗀 것(글자 고르기)은 세지 않는다. 적던 것이 있으면 다시 열 수 있게 한다
let outer = false;
const outside = e => {
  const r = $('dlg').getBoundingClientRect();
  return e.target === $('dlg') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
};
$('dlg').addEventListener('pointerdown', e => (outer = outside(e)));
$('dlg').addEventListener('click', e => {
  if (!outer || !outside(e)) return;
  outer = false;
  away();
});
const typedIn = f =>
  [...f.elements].some(x =>
    x.tagName === 'SELECT'
      ? x.selectedIndex !==
        Math.max(
          0,
          [...x.options].findIndex(o => o.defaultSelected),
        )
      : ['INPUT', 'TEXTAREA'].includes(x.tagName) && x.value !== x.defaultValue,
  );
export function away() {
  const f = $('dlg-form'),
    kind = f.dataset.kind;
  if (kind === 'back') return acts['tab-stay']();
  const keep =
      ['goods', 'again', 'grains'].includes(kind) ||
      (kind === 'bean' && S.editing && 'sizes' in S.editing) ||
      (!['advice', 'fit', 'menu'].includes(kind) && typedIn(f)),
    was = { ...f.dataset },
    cls = $('dlg').className,
    ed = S.editing,
    at = openCup(),
    byHand = S.typedG,
    weighing = !!S.pour,
    parts = [...f.childNodes];
  $('dlg').close();
  if (!keep) return;
  toast(
    '적던 창을 닫았어요.',
    () => {
      if ($('dlg').open || (['fix', 'fixdrip', 'um', 'scents', 'cup'].includes(kind) && openCup() !== at)) return;
      f.replaceChildren(...parts);
      for (const k of Object.keys(f.dataset)) delete f.dataset[k];
      Object.assign(f.dataset, was);
      $('dlg').className = cls;
      S.editing = ed;
      if (weighing) {
        S.pour = new Pour();
        S.typedG = byHand;
        pouring();
      }
      unfold(kind);
    },
    '다시 열기',
  );
}
