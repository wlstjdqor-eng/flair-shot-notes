// 샷 화면 오른쪽의 맛 평가. 에스프레소와 핸드드립이 같이 쓰고, 묻는 것만 다르다
import { db } from '../store.js';
import { allDrips } from '../drip.js';
import { learnDrips } from '../next.js';
import { SPURT, TONES, DRIP_TONES, DRIP_FEELS, tones, dripTones, feelOf, sameTaste, blank, LV, palette, GOOD, BAD, WHEEL } from '../taste.js';
import { S } from './state.js';
import { esc, persist, toast, $, by, dots, persistSoon, historyOf } from './base.js';
import { now } from './session.js';
import { beanShots } from './beaninfo.js';
import { relearn } from './log.js';
import { renderShot, renderBar } from './shot.js';
import { renderDripShot, renderDripBar } from './driplog.js';
import { pop, bar } from './window.js';
import { route, keys } from './nav.js';

export let keptAt = -9;
// 지금 화면에서 평가하는 것
const inDrips = id => by(db.drips || [], id),
  find = id => by(db.shots, id) || inDrips(id),
  isDrip = s => !!s && inDrips(s.id) === s;
export const openCup = () => (S.view === 'shot' ? S.shotId : S.view === 'dripshot' ? S.dripId : null),
  cup = () => find(openCup()),
  drawCup = () => (S.view === 'dripshot' ? renderDripShot() : renderShot());
// 같은 원두로 먼저 내린 것. 핸드드립은 핫과 아이스를 따로 본다
const before = s =>
  isDrip(s) ? allDrips(db).filter(x => x.at < s.at && x.setup.beanId === s.setup.beanId && !!x.setup.ice === !!s.setup.ice) : historyOf(s);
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
  if (isDrip(s)) learnDrips(db);
  else relearn();
  persist();
}
export function dropTaste(s) {
  const was = s.draft,
    id = s.id;
  delete s.draft;
  persist();
  if (!sameTaste(was, s.taste))
    toast(blank(s.taste) ? '적던 평가를 지웠어요.' : '고치기 전으로 돌아갔어요.', () => {
      const x = find(id);
      if (!x) return;
      x.draft = was;
      persist();
      if (openCup() === id) drawCup();
    });
}
// 저장하지 않고 다른 화면으로 갔다. 적던 것은 그대로 두고, 그 자리에서 저장할 수 있게 한다
export function leaveTaste(id) {
  const s = find(id);
  if (!s || !s.draft) return;
  if (sameTaste(s.draft, s.taste)) {
    delete s.draft;
    return persist();
  }
  toast(
    '평가를 저장하지 않았어요.',
    () => {
      keepTaste(find(id));
      route();
    },
    '저장',
  );
  toast.of = id; // 그 샷으로 돌아오면 거둔다
}
// 저장한 평가. 보기만 하고, 고치려면 고치기를 누른다
export function tasteCard(s, prev = before(s)) {
  const T = s.taste,
    l = prev[0],
    was = l && l.taste && l.taste.overall != null ? `지난번 ${l.taste.overall}점` : '',
    lines = tonesHtml(s, T, prev, true),
    feel = [...feelOf(T), T.spurt != null && `물총 ${SPURT[T.spurt]}`].filter(Boolean),
    memo = (T.memo || '').trim();
  return `<section class="mine"><header><b>${T.overall != null ? `${T.overall}<small>점</small>` : '–'}</b><span>${was}</span><button type="button" class="link" data-act="edit-taste">고치기</button></header>
    ${lines}${feel.length ? `<p>${esc(dots(feel))}</p>` : ''}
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
/* 맛 적기. 총점, 맛의 세기, 이 원두의 향, 마신 뒤의 느낌, 물총 순서 */
// 신맛, 단맛, 쓴맛, 농도를 한 줄씩. 빈 동그라미는 지난번 자리
function tonesHtml(s, T, prev, still) {
  const [list, read] = isDrip(s) ? [DRIP_TONES, dripTones] : [TONES, tones],
    t = read(T),
    l = prev.map(x => read(x.taste)).find(x => Object.values(x).some(v => v != null)) || {};
  const rows = list
    .filter(([k]) => !still || t[k] != null)
    .map(([k, name, words, base]) => {
      const now = t[k] != null ? words[t[k] - base] : '',
        dots = words.map((w, i) => {
          const v = i + base,
            was = l[k] === v ? ' class="was"' : '',
            at = `style="--x:${i / (words.length - 1)}"`;
          return still
            ? `<i${was} ${at}${t[k] === v ? ' data-on' : ''}></i>`
            : `<button type="button"${was} ${at} data-tone="${k}" data-v="${v}" aria-pressed="${t[k] === v}" aria-label="${name} ${w}"></button>`;
        });
      return `<div ${still ? `role="img" aria-label="${name} ${now}"` : `role="group" aria-label="${name}"`} style="--n:${words.length - 1}"><span>${name}</span><div class="dots">${dots.join('')}</div><b>${now}</b></div>`;
    });
  return rows.length ? `<div class="tones${still ? ' still' : ''}">${rows.join('')}</div>` : '';
}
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
      [...beanShots(s.setup.beanId), ...(isDrip(s) ? allDrips(db).filter(x => x.setup.beanId === s.setup.beanId) : [])].filter(x => x !== s),
      T,
    );
  return `<legend>향 <small>누를수록 세게</small></legend><div class="chips scent">${list.map(n => noteChip(n, T)).join('')}<button type="button" class="add" data-act="scents">다른 향</button></div>`;
}
const feelChip = (n, on) => `<button type="button" data-feel="${n}" aria-pressed="${on}">${n}</button>`;
function feelHtml(s, T) {
  if (isDrip(s))
    return `<legend>마신 뒤</legend><div class="chips">${DRIP_FEELS.map(n => feelChip(n, feelOf(T).includes(n))).join('')}${$('memo').hidden ? '<button type="button" class="add" data-act="memo">메모</button>' : ''}</div>`;
  const mine = feelOf(T),
    up = T.overall >= 4,
    a = up ? GOOD : BAD,
    b = up ? BAD : GOOD;
  if (T.overall == null && !mine.length) return '';
  return `<legend>${up ? '무엇이 좋았나요?' : '무엇이 아쉬웠나요?'}</legend><div class="chips">${[...a, ...(S.moreFeel ? b : b.filter(x => mine.includes(x)))].map(n => feelChip(n, mine.includes(n))).join('')}${S.moreFeel ? '' : `<button type="button" class="add" data-act="more-feel">${up ? '아쉬운 점도' : '좋았던 점도'}</button>`}</div>`;
}
// 누른 것만 다시 그린다. 화면 전체를 다시 그리면 보던 자리가 흔들린다
export function drawTaste(what) {
  const s = cup();
  if (!s || !$('t-map')) return;
  const T = penned(s),
    prev = before(s);
  if (!what || what === 'map') {
    const { tone, v } = (document.activeElement || {}).dataset || {};
    $('t-map').innerHTML = `<legend>맛 <small>오른쪽일수록 세게</small></legend>${tonesHtml(s, T, prev)}`;
    if (tone) document.querySelector(`[data-tone=${tone}][data-v="${v}"]`).focus();
  }
  if (!what || what === 'notes') $('t-notes').innerHTML = notesHtml(s);
  if (!what || what === 'feel') {
    const h = feelHtml(s, T);
    $('t-feel').innerHTML = h;
    $('t-feel').hidden = !h;
  }
  if (what !== 'map') fitMap();
}
// 향이 많거나 화면이 낮아 넘치면 맛 줄의 높이를 조금 줄여 한 화면에 담는다. 점수를 누르면 나올 칸의 자리도 미리 셈에 넣어, 누를 때 줄이 움직이지 않는다
export function fitMap() {
  const r = $('view-' + S.view).querySelector('.right'),
    bar = $('t-bar'),
    n = $('t-map').querySelectorAll('.dots').length;
  r.style.removeProperty('--map');
  if (keys || getComputedStyle(r).overflowY !== 'auto') return;
  const m = $('memo'),
    last = m.hidden ? m.previousElementSibling : m,
    over =
      last.offsetTop + last.offsetHeight - r.firstElementChild.offsetTop + ($('t-feel').hidden ? 140 : 0) + 32 + bar.offsetHeight - r.clientHeight;
  if (over > 0) r.style.setProperty('--map', Math.max(n * 31, n * 40 - over) + 'px');
}
// 아무것도 적지 않은 처음으로 돌아왔으면 적는 중이 아니다
export function tasted(what) {
  const s = cup();
  if (!s) return;
  if (blank(s.taste) && blank(s.draft)) delete s.draft;
  persistSoon();
  if (what) drawTaste(what);
  if (isDrip(s)) renderDripBar();
  else renderBar();
}
// 총점 단추. 메모는 적는 대로 담는다
export const seg = (T, key, names, base, big) =>
  `<div class="seg${big ? ' big' : ''}">${names.map((n, i) => `<button type="button" data-taste="${key}" data-v="${i + base}" aria-pressed="${T[key] === i + base}">${n}</button>`).join('')}</div>`;
export const overall = (T, prev) =>
  `<fieldset><legend>총점${prev && prev.taste && prev.taste.overall != null ? ` <small>지난번 ${prev.taste.overall}점</small>` : ''}</legend>${seg(T, 'overall', [1, 2, 3, 4, 5], 1, true)}</fieldset>
    <fieldset id="t-map"></fieldset><fieldset id="t-notes"></fieldset><fieldset id="t-feel"></fieldset>`;
export const memoBox = T => `<textarea id="memo" aria-label="메모" placeholder="메모" rows="1"${T.memo ? '' : ' hidden'}>${esc(T.memo)}</textarea>`;
export function takeMemo(s) {
  if ($('memo'))
    $('memo').oninput = e => {
      pen(s).memo = e.target.value;
      tasted();
    };
}
// 핸드드립에서 적는 칸
export const dripForm = s => overall(penned(s), before(s)[0]) + memoBox(penned(s));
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
  const s = cup();
  if (!s) return;
  const T = penned(s);
  pop(
    'scents',
    `${bar('어떤 향이 났나요?')}<div class="wheel">${WHEEL.map(([f, list]) => `<div>${noteChip(f, T)}<div class="chips">${list.map(n => noteChip(n, T)).join('')}</div></div>`).join('')}</div><div class="own"><input id="own" aria-label="직접 적기" placeholder="직접 적기" autocomplete="off" maxlength="14"><button class="btn main" type="submit">완료</button></div>`,
    { cls: 'wide' },
  );
}
