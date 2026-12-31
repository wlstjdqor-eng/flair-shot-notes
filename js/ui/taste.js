// 샷 화면 오른쪽의 맛 평가
import { db } from '../store.js';
import { balWord, SPURT, bucket, BAL, bodyWord, sameTaste, blank, LV, palette, GOOD, BAD, WHEEL } from '../taste.js';
import { S } from './state.js';
import { esc, persist, toast, $, by, dots, persistSoon, historyOf } from './base.js';
import { now } from './session.js';
import { beanShots } from './beaninfo.js';
import { relearn } from './log.js';
import { renderShot, renderBar } from './shot.js';
import { pop, bar } from './window.js';
import { route, keys } from './nav.js';

export let keptAt = -9;
/* 평가는 저장을 눌러야 기록이 된다. 적는 동안에는 s.draft에 따로 두어, 취소하면 저장된 것으로 돌아가고 앱을 닫아도 적던 것이 남는다 */
export const penned = s => s.draft || s.taste || {},
  writing = s => !!s.draft || blank(s.taste),
  pen = s => (s.draft = s.draft || { notes: [], memo: '', ...JSON.parse(JSON.stringify(s.taste || {})) });
export function keepTaste(s) {
  if (!s || !s.draft) return;
  if (!sameTaste(s.draft, s.taste)) s.ratedAt = Date.now();
  s.taste = s.draft;
  delete s.draft;
  keptAt = now();
  relearn();
  persist();
}
export function dropTaste(s) {
  const was = s.draft,
    id = s.id;
  delete s.draft;
  persist();
  if (!sameTaste(was, s.taste))
    toast(blank(s.taste) ? '적던 평가를 지웠어요.' : '고치기 전으로 돌아갔어요.', () => {
      const x = by(db.shots, id);
      if (!x) return;
      x.draft = was;
      persist();
      if (S.view === 'shot' && S.shotId === id) renderShot();
    });
}
// 저장하지 않고 다른 화면으로 갔다. 적던 것은 그대로 두고, 그 자리에서 저장할 수 있게 한다
export function leaveTaste(id) {
  const s = by(db.shots, id);
  if (!s || !s.draft) return;
  if (sameTaste(s.draft, s.taste)) {
    delete s.draft;
    return persist();
  }
  toast(
    '평가를 저장하지 않았어요.',
    () => {
      keepTaste(by(db.shots, id));
      route();
    },
    '저장',
  );
  toast.of = id; // 그 샷으로 돌아오면 거둔다
}
// 저장한 평가. 보기만 하고, 고치려면 고치기를 누른다
export function tasteCard(s, prev) {
  const T = s.taste,
    l = prev[0],
    was = l && l.taste && l.taste.overall != null ? `지난번 ${l.taste.overall}점` : '',
    on = T.balance != null || T.body != null,
    feel = [...(T.feel || []), T.spurt != null && `물총 ${SPURT[T.spurt]}`].filter(Boolean),
    memo = (T.memo || '').trim();
  return `<section class="mine"><header><b>${T.overall != null ? `${T.overall}<small>점</small>` : '–'}</b><span>${was}</span><button type="button" class="link" data-act="edit-taste">고치기</button></header>
    ${on || feel.length ? `<div class="tw"><div>${on ? `<h4>${esc(padWord(T))}</h4>` : ''}${feel.length ? `<p>${esc(dots(feel))}</p>` : ''}</div>${on ? padHtml(T, prev, true) : ''}</div>` : ''}
    ${
      (T.notes || []).length
        ? `<div class="chips scent">${[...T.notes]
            .sort((a, b) => ((T.lv || {})[b] || 0) - ((T.lv || {})[a] || 0))
            .map(n => noteChip(n, T, true))
            .join('')}</div>`
        : ''
    }
    ${memo ? `<p class="memo">${esc(memo)}</p>` : ''}</section>`;
}
/* 맛 적기. 총점, 맛 지도, 이 원두의 향, 마신 뒤의 느낌, 물총 순서 */
const spotX = v => 50 + v * 21,
  spotY = v => 50 - v * 19; // -2~2를 지도 안의 자리(%)로
function padHtml(T, prev, still) {
  const past = prev.filter(x => x.taste && x.taste.balance != null).slice(0, 5),
    pos = t => `left:${spotX(t.balance)}%;top:${spotY(t.body || 0)}%`,
    on = T.balance != null || T.body != null,
    now = { balance: T.balance || 0, body: T.body || 0 },
    l = past[0];
  const trail =
    on && l
      ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="${spotX(l.taste.balance)}" y1="${spotY(l.taste.body || 0)}" x2="${spotX(now.balance)}" y2="${spotY(now.body)}"/></svg>`
      : '';
  return `<div class="pad${still ? ' still' : ''}"${still ? ` role="img" aria-label="${esc(padWord(T))}"` : ' id="pad"'}><i class="ring"></i><span class="l">시다</span><span class="r">쓰다</span><span class="t">진하다</span><span class="b">묽다</span>${trail}${past
    .map((x, i) => `<i class="was${i ? '' : ' last'}" style="${pos(x.taste)}"></i>`)
    .reverse()
    .join('')}${on ? `<i class="now" style="${pos(now)}"></i>` : ''}</div>${
    still
      ? ''
      : `
    <div class="hide"><label>신맛과 쓴맛<input type="range" min="-2" max="2" step="0.5" value="${now.balance}" data-pad="balance" aria-valuetext="${esc(balWord(T) || '평가 전')}"></label><label>농도<input type="range" min="-2" max="2" step="0.5" value="${now.body}" data-pad="body" aria-valuetext="${esc(bodyWord(T) || '평가 전')}"></label></div>`
  }`;
}
const padWord = T =>
  T.balance == null && T.body == null
    ? '가까운 곳을 눌러요'
    : !bucket(T.balance) && !bucket(T.body)
      ? BAL[2]
      : [bucket(T.balance) ? balWord(T) : '', bucket(T.body) ? bodyWord(T) : ''].filter(Boolean).join(' · ');
export const noteChip = (n, T, still) => {
  const on = (T.notes || []).includes(n),
    lv = on ? (T.lv || {})[n] || 0 : 0;
  const pips = '<i class="pips" aria-hidden="true"><b></b><b></b><b></b></i>',
    say = esc([n, LV[lv]].filter(Boolean).join(' '));
  return still
    ? `<span data-lv="${lv}" role="img" aria-label="${say}">${esc(n)}${lv ? pips : ''}</span>`
    : `<button type="button" data-note="${esc(n)}" aria-pressed="${on}" data-lv="${lv}" aria-label="${say}">${esc(n)}${pips}</button>`;
};
function notesHtml(s) {
  const b = by(db.beans, s.setup.beanId),
    T = penned(s),
    list = palette(
      b,
      beanShots(s.setup.beanId).filter(x => x !== s),
      T,
    );
  return `<legend>향 <small>누를수록 세게</small></legend><div class="chips scent">${list.map(n => noteChip(n, T)).join('')}<button type="button" class="add" data-act="scents">다른 향</button></div>`;
}
function feelHtml(T) {
  const mine = T.feel || [],
    up = T.overall >= 4,
    a = up ? GOOD : BAD,
    b = up ? BAD : GOOD;
  if (T.overall == null && !mine.length) return '';
  return `<legend>${up ? '무엇이 좋았나요?' : '무엇이 아쉬웠나요?'}</legend><div class="chips">${[...a, ...(S.moreFeel ? b : b.filter(x => mine.includes(x)))].map(n => `<button type="button" data-feel="${n}" aria-pressed="${mine.includes(n)}">${n}</button>`).join('')}${S.moreFeel ? '' : `<button type="button" class="add" data-act="more-feel">${up ? '아쉬운 점도' : '좋았던 점도'}</button>`}</div>`;
}
// 누른 것만 다시 그린다. 화면 전체를 다시 그리면 보던 자리가 흔들린다
export function drawTaste(what) {
  const s = by(db.shots, S.shotId);
  if (!s || !$('t-map')) return;
  const T = penned(s),
    prev = historyOf(s);
  if (!what || what === 'map') {
    const f = document.activeElement,
      k = f && f.dataset.pad;
    $('t-map').innerHTML = `<legend>맛 <small>${esc(padWord(T))}</small></legend>${padHtml(T, prev)}`;
    if (k) document.querySelector(`[data-pad=${k}]`).focus();
  }
  if (!what || what === 'notes') $('t-notes').innerHTML = notesHtml(s);
  if (!what || what === 'feel') {
    const h = feelHtml(T);
    $('t-feel').innerHTML = h;
    $('t-feel').hidden = !h;
  }
  if (what !== 'map') fitMap();
}
// 향이 많거나 화면이 낮아 넘치면 맛 지도의 높이를 조금 줄여 한 화면에 담는다. 점수를 누르면 나올 칸의 자리도 미리 셈에 넣어, 누를 때 지도가 움직이지 않는다
export function fitMap() {
  const r = document.querySelector('#view-shot .right'),
    bar = $('t-bar');
  r.style.removeProperty('--map');
  if (keys || getComputedStyle(r).overflowY !== 'auto') return;
  const m = $('memo'),
    last = m.hidden ? m.previousElementSibling : m,
    over =
      last.offsetTop + last.offsetHeight - r.firstElementChild.offsetTop + ($('t-feel').hidden ? 140 : 0) + 32 + bar.offsetHeight - r.clientHeight;
  if (over > 0) r.style.setProperty('--map', Math.max(108, 152 - over) + 'px');
}
// 아무것도 적지 않은 처음으로 돌아왔으면 적는 중이 아니다
export function tasted(what) {
  const s = by(db.shots, S.shotId);
  if (!s) return;
  if (blank(s.taste) && blank(s.draft)) delete s.draft;
  persistSoon();
  if (what) drawTaste(what);
  renderBar();
}
export function setPad(T, balance, body) {
  T.balance = balance;
  T.body = body;
  tasted('map');
}
// 지도에서 누른 곳. 반 칸씩 맞춘다
export function padAt(e) {
  const r = $('pad').getBoundingClientRect(),
    v = (x, k) => Math.max(-2, Math.min(2, Math.round((x / k) * 2) / 2)) || 0;
  return [v(((e.clientX - r.left) / r.width) * 100 - 50, 21), v(50 - ((e.clientY - r.top) / r.height) * 100, 19)];
}
document.addEventListener('pointerdown', e => {
  if (e.button || !(e.target.closest && e.target.closest('#pad .now'))) return;
  S.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
});
document.addEventListener('pointermove', e => {
  if (!S.drag || e.pointerId !== S.drag.id || !$('pad')) return;
  if (!S.drag.moved && Math.hypot(e.clientX - S.drag.x, e.clientY - S.drag.y) < 6) return;
  S.drag.moved = true;
  const s = by(db.shots, S.shotId);
  if (!s) return;
  const [x, y] = padAt(e);
  let T = penned(s);
  if (x === T.balance && y === T.body) return;
  T = pen(s);
  T.balance = x;
  T.body = y;
  // 손가락이 잡고 있는 점은 새로 그리지 않고 옮긴다. 사파리는 잡은 것이 사라지면 움직임을 더 알려 주지 않는다
  const dot = document.querySelector('#pad .now'),
    line = document.querySelector('#pad line');
  dot.style.left = spotX(x) + '%';
  dot.style.top = spotY(y) + '%';
  if (line) {
    line.setAttribute('x2', spotX(x));
    line.setAttribute('y2', spotY(y));
  }
  document.querySelector('#t-map legend small').textContent = padWord(T);
});
for (const ev of ['pointerup', 'pointercancel'])
  document.addEventListener(ev, e => {
    if (!S.drag || e.pointerId !== S.drag.id) return;
    if (S.drag.moved) {
      tasted();
      const d = S.drag;
      setTimeout(() => {
        if (S.drag === d) S.drag = null;
        drawTaste('map');
      }, 50);
    } else S.drag = null;
  });
export function tapNote(T, n) {
  T.notes = T.notes || [];
  T.lv = T.lv || {};
  const i = T.notes.indexOf(n),
    lv = i < 0 ? 0 : T.lv[n] || 0;
  if (lv >= 3) {
    T.notes.splice(i, 1);
    delete T.lv[n];
  } else {
    if (i < 0) T.notes.push(n);
    T.lv[n] = lv + 1;
  }
}
// 목록에 없는 향. 갈래 이름만 골라도 된다
export function scents() {
  const s = by(db.shots, S.shotId);
  if (!s) return;
  const T = penned(s);
  pop(
    'scents',
    `${bar('어떤 향이 났나요?')}<div class="wheel">${WHEEL.map(([f, list]) => `<div>${noteChip(f, T)}<div class="chips">${list.map(n => noteChip(n, T)).join('')}</div></div>`).join('')}</div><div class="own"><input id="own" aria-label="직접 적기" placeholder="직접 적기" autocomplete="off" maxlength="14"><button class="btn main" type="submit">완료</button></div>`,
    { cls: 'wide' },
  );
}
