// 화면 이동, 보던 자리, 옆으로 넘기기, 자판, 새 버전 알림
import { db } from '../store.js';
import { embedded } from '../ai.js';
import { S } from './state.js';
import { calm, persist, toast, $, settle, by, glide, flush, hush } from './base.js';
import { gear, run, paint, BREW, rec, free, cancel, keepTrace, stayOn, rank, poured } from './session.js';
import { renderHome } from './brew.js';
import { renderPlan } from './plan.js';
import { DRIP, mine, renderDrip, renderDripPlan } from './drip.js';
import { leave, paintDrip } from './dripgo.js';
import { relearn, renderLog } from './log.js';
import { renderDripLog, renderDripShot } from './driplog.js';
import { renderGrind } from './grind.js';
import { learnDrips } from '../next.js';
import { writing, leaveTaste, openCup } from './taste.js';
import { renderShot } from './shot.js';
import { zoomed } from './window.js';
import { renderCoach, waitingTab, syncTabs, receive } from './coach.js';
import { renderDripCoach } from './dripcoach.js';
import { stopMic } from './mic.js';
import { renderGear, BUILD } from './gear.js';
import { acts } from './events.js';

// 창에서 다른 화면으로 가면 창이 있던 자리를 그 화면으로 바꾼다. 그래야 뒤로 갈 때 헛걸음이 없다
export const goTo = h => {
  if (S.over) {
    quiet(h);
    route();
  } else if (location.hash === h) route();
  else location.hash = h;
};
// 주소창 기록을 늘리지 않고 화면만 바꾼다. 그래야 새 탭을 버튼으로 닫을 수 있다
export const quiet = to => {
  S.over = false;
  history.replaceState(null, '', location.pathname + to);
};
// 추출 탭의 첫 화면. 마지막에 쓰던 갈래를 연다
export const home = () => (db.settings.way === 'drip' ? '#drip' : '#brew');
const VIEWS = ['brew', 'plan', 'go', 'drip', 'dripplan', 'dripgo', 'log', 'shot', 'driplog', 'dripshot', 'grind', 'coach', 'dripcoach', 'gear'],
  PAIRS = [
    ['log', 'driplog'],
    ['coach', 'dripcoach'],
  ], // 에스프레소와 핸드드립이 나란한 탭
  pairOf = v => PAIRS.find(l => l.includes(v)),
  lanes = () => [BREW, DRIP],
  laneOf = v => lanes().find(l => l.includes(v)),
  // 추출 탭을 떠났다 돌아왔을 때 보던 내리는 법으로 갈 수 있는지 견주는 것
  mark = l => (l === DRIP ? [mine().beanId, (db.drips || []).length] : [db.setup.beanId, db.shots.length]).join();
// 화면마다 보던 자리(tops)를 기억해, 다른 탭에 다녀와도 그대로 있다. 새로 고른 원두나 새 제안이면 맨 위에서 시작한다
// openShot: 기록 탭에서 보던 샷. cameFrom: 그 샷을 연 화면. 화살표를 누르면 거기로 돌아간다. lane: 추출 탭을 떠날 때 보던 화면
export let openShot = null,
  cameFrom = 'log',
  openDrip = null, // 핸드드립에서 같은 것
  dripFrom = 'driplog',
  via = '',
  lane = null;
export const tops = {};
export function route() {
  stopMic();
  flush();
  const was = openCup();
  const [h, id = ''] = location.hash.slice(1).split('/');
  let to = VIEWS.includes(h) ? h : home().slice(1),
    from = null;
  if (to === 'shot') {
    let want = id;
    try {
      want = decodeURIComponent(id);
    } catch {
      /* 그대로 */
    }
    if (!by(db.shots, want)) {
      to = 'log';
      quiet('#log');
    } else if (want !== S.shotId) {
      const was = by(db.shots, S.shotId);
      if (S.view === 'shot' && was) from = slid ? [slid, 0] : [0, by(db.shots, want).at < was.at ? 24 : -24];
      S.shotId = want;
      S.cursor = null;
    }
  }
  if (to === 'dripshot') {
    const s = (db.drips || []).find(x => x.id === id),
      was = by(db.drips || [], S.dripId);
    if (!s) {
      to = 'driplog';
      quiet('#driplog');
    } else {
      if (S.view === 'dripshot' && was && was !== s) from = [0, s.at < was.at ? 24 : -24];
      S.dripId = s.id;
    }
  }
  slid = 0;
  // 추출하는 동안 화면이 뒤로 넘어가도 샷을 잃지 않게 제자리에 둔다. 컵을 올리고 기다리는 중이면 원두와 내리는 법까지는 보고 올 수 있다
  if (to !== 'go' && rec.mode !== 'idle') {
    if (rec.mode === 'run' || rec.mode === 'settle') {
      quiet('#go');
      to = 'go';
    } else if (run.isSim || !BREW.includes(to)) cancel();
  }
  if (S.dripping && to !== 'dripgo') {
    quiet('#dripgo');
    to = 'dripgo';
  }
  if (S.view === 'dripgo' && to !== 'dripgo') leave();
  const now = laneOf(to),
    before = laneOf(S.view),
    way = now === DRIP || to.startsWith('drip') ? 'drip' : 'brew'; // 기록에서 갈래를 바꿔도 추출 탭이 따라온다
  if ((now || pairOf(to)) && (db.settings.way || 'brew') !== way) {
    db.settings.way = way;
    persist();
  }
  if (S.view !== to) {
    tops[S.view] = $('view-' + S.view).scrollTop;
    if (S.view === 'brew' && to === 'plan') tops.plan = 0;
    if (S.view === 'drip' && to === 'dripplan') tops.dripplan = 0;
    if (to === 'shot') cameFrom = via || (['plan', 'coach', 'brew'].includes(S.view) ? S.view : 'log');
    if (to === 'dripshot') dripFrom = !via && S.view === 'dripcoach' ? 'dripcoach' : 'driplog';
    if (before && !now) lane = { view: S.view, at: mark(before) };
  }
  via = '';
  const back = (S.view === 'shot' && to === cameFrom) || (S.view === 'dripshot' && to === dripFrom),
    near = now && before,
    step = near ? (now === before ? now.indexOf(to) - now.indexOf(S.view) : lanes().indexOf(now) - lanes().indexOf(before)) : 0;
  if (S.view !== to) {
    if (to === 'shot' || to === 'dripshot') from = [28, 0];
    else if (back) from = [-28, 0];
    else if (near) from = [step > 0 ? 28 : -28, 0];
    else if (pairOf(to) && pairOf(to) === pairOf(S.view)) from = [to.startsWith('drip') ? 28 : -28, 0];
    else from = [0, 8];
  }
  S.view = to;
  if (to === 'shot') openShot = S.shotId;
  else if (to === 'log') openShot = null;
  if (to === 'dripshot') openDrip = S.dripId;
  else if (to === 'driplog') openDrip = null;
  S.picked = null;
  document.body.dataset.view = S.view;
  for (const v of VIEWS) $('view-' + v).hidden = v !== S.view;
  const tab = 'nav-' + (now ? 'brew' : ['shot', 'driplog', 'dripshot'].includes(S.view) ? 'log' : S.view === 'dripcoach' ? 'coach' : S.view);
  for (const n of document.querySelectorAll('nav a')) {
    if (n.id === tab) n.setAttribute('aria-current', 'page');
    else n.removeAttribute('aria-current');
  }
  if (S.view === 'go' && rec.mode === 'idle') free();
  if (['drip', 'dripplan'].includes(S.view) && learnDrips(db)) persist();
  if (BREW.includes(S.view)) {
    if (relearn()) persist();
    S.seenRank = rank();
    S.seenPour = poured();
  }
  ({
    brew: renderHome,
    plan: renderPlan,
    go: paint,
    drip: renderDrip,
    dripplan: renderDripPlan,
    dripgo: paintDrip,
    log: renderLog,
    shot: renderShot,
    driplog: renderDripLog,
    dripshot: renderDripShot,
    grind: renderGrind,
    coach: renderCoach,
    dripcoach: renderDripCoach,
    gear: renderGear,
  })[S.view]();
  if (from && !['shot', 'dripshot', 'grind', 'coach', 'dripcoach', 'go', 'dripgo'].includes(S.view))
    $('view-' + S.view).scrollTop = tops[S.view] || 0;
  else if (from && openCup()) $('view-' + S.view).scrollTop = 0;
  if (openCup() && toast.of === openCup()) hush();
  settle();
  if (from) glide($('view-' + S.view), ...from, 240, 0.25);
  if (was && openCup() !== was) leaveTaste(was);
}
// 보고 있는 탭을 다시 누르면 맨 위로
// 다른 탭에 다녀와 기록을 누르면 보던 샷으로, 추출을 누르면 보던 내리는 법으로 돌아간다. 거기서 한 번 더 누르면 목록이다
document.querySelector('nav').addEventListener('click', e => {
  const a = e.target.closest('a'),
    to = !a
      ? ''
      : a.id === 'nav-log' && home() === '#drip' && S.view !== 'shot'
        ? S.view === 'driplog'
          ? ''
          : S.view !== 'dripshot' && by(db.drips || [], openDrip)
            ? '#dripshot/' + openDrip
            : '#driplog'
        : a.id === 'nav-coach' && home() === '#drip'
          ? S.view === 'dripcoach'
            ? ''
            : '#dripcoach'
          : a.id === 'nav-log' && !['log', 'shot'].includes(S.view) && by(db.shots, openShot)
            ? '#shot/' + openShot
            : a.id === 'nav-brew'
              ? !laneOf(S.view) &&
                lane &&
                ['plan', 'dripplan'].includes(lane.view) &&
                laneOf(lane.view).includes(home().slice(1)) &&
                lane.at === mark(laneOf(lane.view))
                ? '#' + lane.view
                : S.view !== home().slice(1) && home() === '#drip'
                  ? home()
                  : ''
              : '';
  if (to) {
    e.preventDefault();
    via = 'log';
    goTo(to);
    return;
  }
  const again =
    a &&
    ((a.id === 'nav-brew' && S.view === 'drip') || (a.id === 'nav-log' && S.view === 'driplog') || (a.id === 'nav-coach' && S.view === 'dripcoach'));
  if (again) e.preventDefault();
  if (a && (again || a.hash === '#' + S.view)) $('view-' + S.view).scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
});
// 샷 화면을 옆으로 넘기면 앞뒤 샷으로 간다. 시간 순서라 지난 샷은 왼쪽에 있다. 그래프, 적는 중인 평가, 화면을 확대해 보는 동안에는 넘기지 않는다
let swipe = null,
  slid = 0;
$('view-shot').addEventListener(
  'touchstart',
  e => {
    const t = e.touches[0],
      s = by(db.shots, S.shotId),
      el = e.target;
    swipe =
      e.touches.length > 1 ||
      !s ||
      zoomed() ||
      t.clientX < 30 ||
      t.clientX > innerWidth - 30 ||
      el.closest('.plots,.scroll,input,textarea') ||
      (writing(s) && el.closest('.right'))
        ? null
        : { x: t.clientX, y: t.clientY, at: e.timeStamp };
  },
  { passive: true },
);
$('view-shot').addEventListener(
  'touchend',
  e => {
    const p = swipe,
      t = e.changedTouches[0],
      dx = p ? t.clientX - p.x : 0;
    swipe = null;
    if (Math.abs(dx) < 70 || Math.abs(t.clientY - p.y) > Math.abs(dx) / 2 || e.timeStamp - p.at > 700) return;
    const b = document.querySelectorAll('#view-shot [data-act=jump]')[dx > 0 ? 1 : 0];
    if (!b || b.disabled) return;
    slid = dx > 0 ? -36 : 36;
    acts.jump(b);
  },
  { passive: true },
);
// 자판이 올라오면 창과 적는 칸을 남은 높이 안에 두고, 내려가면 화면을 제자리로 돌린다. 내리는 법의 숫자는 위쪽에 있어 그대로 둔다
const eye = globalThis.visualViewport;
export let keys = false;
function fitKeys() {
  const root = document.documentElement,
    on = eye.scale < 1.05 && root.clientHeight - eye.height > 140,
    i = document.activeElement;
  if (!on && !keys) return;
  root.toggleAttribute('data-keys', on);
  root.style.setProperty('--vh', Math.round(eye.height) + 'px');
  document.body.style.height = on && S.view !== 'plan' ? 'var(--vh)' : '';
  if (((on && ($('dlg').open || S.view !== 'plan')) || !on) && (scrollY || eye.offsetTop)) scrollTo(0, 0);
  if (on && !keys && i && i.matches('input,select,textarea') && ($('dlg').open || S.view !== 'plan'))
    requestAnimationFrame(() => i.scrollIntoView({ block: 'center' }));
  keys = on;
}
if (eye && !embedded()) for (const ev of ['resize', 'scroll']) eye.addEventListener(ev, fitKeys);
// 한참(3시간) 만에 다시 열면 지난번에 보던 화면 말고 원두 고르기부터. 적다 만 평가는 그 화면에서 이어진다
const LEFT = 'flair-left',
  leaving = () => {
    try {
      sessionStorage.setItem(LEFT, Date.now());
    } catch {
      /* 저장이 막힌 화면 */
    }
  };
export function rested() {
  let t = 0;
  try {
    t = +sessionStorage.getItem(LEFT) || 0;
    sessionStorage.removeItem(LEFT);
  } catch {
    /* 저장이 막힌 화면 */
  }
  if (
    !t ||
    Date.now() - t < 108e5 ||
    embedded() ||
    rec.mode !== 'idle' ||
    S.dripping ||
    $('dlg').open ||
    /^#(a|d|set|cup|bean|gear|grain)-/.test(location.hash)
  )
    return false;
  openShot = openDrip = lane = null;
  for (const k of Object.keys(tops)) delete tops[k];
  quiet(home());
  return true;
}
addEventListener('hashchange', async () => {
  if (/^#(a|d|set|cup|bean|gear|grain)-/.test(location.hash)) {
    if (!embedded()) await receive();
    else return;
  }
  route();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    leaving();
    keepTrace();
    return flush();
  }
  if (rested()) route();
  syncTabs();
  if (!$('dlg').open || $('dlg-form').dataset.kind !== 'back') waitingTab(false);
  S.asked = 0;
  stayOn();
  gear.look();
  news();
});
addEventListener('pagehide', flush);
// 앱을 켜 둔 채 새 버전이 올라오면 알려 준다. 기기가 연결돼 있거나 추출하는 중에는 묻지 않는다
let looked = Date.now();
async function news() {
  if (
    !BUILD ||
    embedded() ||
    Date.now() - looked < 6e5 ||
    rec.mode !== 'idle' ||
    S.dripping ||
    gear.scale.status !== 'off' ||
    gear.em.status !== 'off'
  )
    return;
  looked = Date.now();
  try {
    const m = (await (await fetch('index.html', { cache: 'no-store' })).text()).match(/data-build="(\w+)"/);
    if (m && m[1] !== BUILD && $('toast').hidden)
      toast(
        '새 버전이 있어요.',
        () => {
          flush();
          location.reload();
        },
        '새로 고침',
      );
  } catch {
    /* 인터넷이 없을 때 */
  }
}
