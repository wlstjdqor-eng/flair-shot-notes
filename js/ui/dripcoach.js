// 핸드드립 코치 (#dripcoach). 잔마다 Claude에게 받은 답을 에스프레소와 같은 카드로 보여 준다. 묻기 전에는 앱이 맛과 시간으로 정한 한 가지(next.js)가 보인다
// 답은 그 잔에 적는다(s.coach, 최신순 { at, q, text, change, keep }). 답을 기다리는 질문은 settings.cupAsk { id, q, at } 하나다
import { db } from '../store.js';
import { spark } from '../chart.js';
import { dripWord } from '../taste.js';
import { ask, embedded, parsePasted } from '../ai.js';
import { card, sheet, split } from '../answer.js';
import { allDrips, clockOf, planFor } from '../drip.js';
import { coached, cupRows, learnDrips, moveOf, nextCup, triedCup } from '../next.js';
import { ASKS, CUP, decode, encode, tell } from '../dripask.js';
import { small } from '../pours.js';
import { S } from './state.js';
import { $, by, beanName, dots, esc, n1, persist, toast, when } from './base.js';
import { score } from './beaninfo.js';
import { frame } from './coachlist.js';
import { againCup, fresh, renderDripBar } from './driplog.js';
import { askForm, keepAsk, liveBox, noAI, noClaude, openTab, waitBox, wireAsk } from './coach.js';
import { stopMic } from './mic.js';
import { goTo, quiet } from './nav.js';

const QUICK = [1, 2, 3, 5].map(i => ASKS[i]);
export const CUP_PLAN = ASKS[6];
const cupNow = () => {
  const l = allDrips(db);
  return by(l, S.talkDrip) || l[0] || null;
};
// 이 잔의 답을 기다리는 중인지
export const cupAsked = s => {
  const a = db.settings.cupAsk;
  return a && s && a.id === s.id ? a : null;
};
// claude.ai 안에서 둘러보는 동안에는 이 화면에서 바로 답을 받는다
let busy = null, // { ctl, id, q, text }
  oops = '';

// 까닭의 첫 문장이 결론이다
const parts = x => {
  const [head, ...why] = x.why.split(/(?<=\.)\s+/);
  return { head: (head || x.title).replace(/\.$/, ''), why: why.join(' ') };
};
const gotOf = to => (to && score(to.taste) ? `이대로 내려 ${score(to.taste)}` : '');
const told = s => {
  const [last] = s.coach || [];
  if (last) {
    const m = s.coach.find(n => split(n.text).head) || last,
      x = split(m.text),
      n = coached(s),
      mv = n && moveOf(s.setup, n);
    return {
      head: x.head || x.text.split(/(?<=[.!?])\s/)[0],
      move: mv ? (mv.hand ? CUP.hand : mv.title) : '',
      got: mv ? gotOf(triedCup(db, s, mv)) : '',
    };
  }
  const x = nextCup(db, s);
  if (x.wait) return null;
  return { head: x.good && !x.why ? '맛있게 내린 잔' : parts(x).head, move: x.title, got: gotOf(triedCup(db, s, x)) };
};
// 다음 잔 한 장. x: nextCup이나 moveOf의 것
const moveCard = (s, x, button = '') => {
  const to = triedCup(db, s, x),
    u = s.setup,
    sub = x.detail || (x.good ? dots([`분쇄도 ${u.grind}`, `${n1(u.dose)}g → ${n1(u.pour)}g`, `${n1(u.water)}℃`]) : '');
  return `<div class="sug"><div><span>${x.good ? '다음 잔' : `다음 잔에 바꿀 한 가지${x.hand ? ` · ${CUP.hand}` : ''}`}</span><b class="big${x.apply ? '' : ' text'}">${esc(x.title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${to ? `<a class="link" href="#dripshot/${esc(to.id)}">이대로 내린 잔 · ${esc([dripWord(to.taste || {}), score(to.taste)].filter(Boolean).join(' · ') || '평가 전')}</a>` : ''}</div>${button}</div>`;
};
const again = s => (fresh(s) ? `<button type="button" class="btn main" data-act="drip-again" data-id="${esc(s.id)}">한 잔 더</button>` : '');
// 코치의 제안을 넣는 단추. 이미 다음 잔에 들어가 있으면 내리러 간다
function setBtn(s, x) {
  if (!x.apply) return again(s);
  const c = planFor(db, s.setup.beanId, !!s.setup.ice).changed,
    on = c && c.id === s.id && c.k === x.apply.k && c.to === x.apply.to,
    done = triedCup(db, s, x);
  return `<button type="button" class="btn${done ? '' : ' main'}" data-act="cup-set" data-id="${esc(s.id)}">${done ? '다시 적용' : on ? '이대로 내리기' : '다음 잔에 적용'}</button>`;
}
// 앱이 정한 한 가지. Claude에게 묻기 전에만 보인다
function own(s) {
  const x = nextCup(db, s);
  if (x.wait)
    return `<div class="hello"><h3>이 잔은 어땠나요?</h3><p class="mute">맛을 적으면 다음 잔에 바꿀 한 가지가 나와요.</p><a class="btn" href="#dripshot/${esc(s.id)}">맛 적기</a></div>`;
  const { head, why } = parts(x);
  return `<div class="msg">${sheet({ head: x.good && !x.why ? '맛있게 내린 잔' : head, move: moveCard(s, x, again(s)), rows: cupRows(db, s), lines: [['까닭', why]] })}</div>`;
}
const me = (q, first) =>
  !q || (first && q === ASKS[0]) ? '' : `<div class="msg me"><p>${esc(q === ASKS[0] ? '다시 분석' : q === CUP_PLAN ? '앞으로의 계획' : q)}</p></div>`;
function talk(s) {
  const l = [...(s.coach || [])].reverse(),
    newest = coached(s),
    wait = cupAsked(s),
    live = busy && busy.id === s.id;
  return (
    l
      .map((n, i) => {
        const x = n.change || n.keep ? moveOf(s.setup, n) : null,
          move = x ? moveCard(s, x, n === newest ? setBtn(s, x) : '') : '';
        return `${me(n.q, !i)}<div class="msg">${card(n.text, { rows: cupRows(db, s), move, cup: true }) || `<p>${esc(split(n.text).text)}</p>${move}`}</div>`;
      })
      .join('') +
    (l.length || live || wait ? '' : own(s)) +
    (wait ? me(wait.q, !l.length) + waitBox(wait.at) : '') +
    (live ? me(busy.q, !l.length) + liveBox(typing(s), !busy.text && '이번 잔의 기록을') : '') +
    (oops ? `<p class="err" role="alert">${esc(oops)}</p>` : '')
  );
}
const typing = s =>
  card(busy.text, {
    rows: cupRows(db, s),
    move: '<div class="sug"><div><span>다음 잔에 바꿀 한 가지</span><b class="big">–</b></div></div>',
    cup: true,
  }) || esc(split(busy.text).text);
export function renderDripCoach() {
  const list = allDrips(db),
    s = cupNow();
  frame(
    'dripcoach',
    { list, sel: s, told, say: x => (cupAsked(x) ? '답을 기다리는 중' : '평가 전'), rest: n => `평가 전 ${n}잔 더` },
    s
      ? `<a class="about" href="#dripshot/${esc(s.id)}">${s.data.w.some(w => w != null) ? spark(small(s.data.t, s.data.w), s.endT ?? s.data.t.at(-1), 'pour') : ''}<div><b>${esc(beanName(s.setup.beanId))}</b><span>${esc([when(s.at), s.setup.ice && '아이스', s.endT != null && clockOf(s.endT), dripWord(s.taste || {}), score(s.taste)].filter(Boolean).join(' · '))}</span></div></a>
    <div class="msgs" id="msgs" aria-live="polite">${talk(s)}</div>
    ${askForm(QUICK, (s.coach || []).length, busy)}`
      : '<div class="msgs"><div class="hello"><h3>아직 내린 잔이 없어요</h3><a class="btn main" href="#drip">내리러 가기</a></div></div>',
  );
  if (s) wireAsk(sendCup);
}
const draw = () => {
  if (S.view === 'dripcoach') renderDripCoach();
  else if (S.view === 'dripshot') renderDripBar();
};

const note = (s, r, q, at = Date.now()) => {
  s.coach = [{ at, text: r.text, ...(q && { q }), ...(r.change && { change: r.change }), ...(r.keep && { keep: true }) }, ...(s.coach || [])].slice(
    0,
    20,
  );
  learnDrips(db); // 마지막에 내린 잔이면 다음 잔의 값에 바로 들어간다
};
export async function sendCup(text) {
  stopMic();
  text = String(text || '').trim();
  const s = cupNow();
  if (!text || busy || !s) {
    if (!text && $('ask')) $('ask').focus();
    return;
  }
  const h = encode(db, s, text);
  oops = '';
  S.cupDraft = '';
  S.talkDrip = s.id;
  if (!embedded() || noAI) {
    openTab(h);
    db.settings.cupAsk = { id: s.id, q: text, at: Date.now() };
    keepAsk();
    persist();
    return draw();
  }
  const me = (busy = { ctl: new AbortController(), id: s.id, q: text, text: '' }),
    was = [...(s.coach || [])].reverse().flatMap(n => [
      { role: 'user', text: n.q || ASKS[0] },
      { role: 'assistant', ...n },
    ]);
  keepAsk();
  draw();
  try {
    const r = await ask(
      [...was, { role: 'user', text }],
      tell(decode(h)),
      me.ctl.signal,
      t => {
        if (busy !== me || !t) return;
        me.text = t;
        if (S.view !== 'dripcoach' || !$('typed')) return;
        const m = $('msgs'),
          end = m.scrollHeight - m.scrollTop - m.clientHeight < 80;
        $('typed').innerHTML = typing(s);
        if ($('look')) $('look').remove();
        if (end) m.scrollTop = m.scrollHeight;
      },
      CUP,
    );
    note(s, r, text);
  } catch (e) {
    if (!S.cupDraft) S.cupDraft = text;
    if (e.code === 'none') noClaude();
    oops = me.ctl.signal.aborted ? '' : e.code ? e.message : 'Claude에 연결하지 못했어요. 다시 보내 주세요.';
  }
  busy = null;
  persist();
  draw();
}
export const stopCup = () => busy && busy.ctl.abort();
export function askCupAgain() {
  const a = db.settings.cupAsk;
  if (!a) return draw();
  if (by(db.drips || [], a.id)) S.talkDrip = a.id;
  sendCup(a.q);
}
export function dropCupAsk() {
  const a = db.settings.cupAsk;
  delete db.settings.cupAsk;
  persist();
  draw();
  toast('질문을 거뒀어요.', () => {
    db.settings.cupAsk = a;
    persist();
    draw();
  });
}
// 기록에서 이 잔의 이야기로. ask: 가서 바로 묻는다
export function talkCup(id, ask) {
  S.talkDrip = id;
  if (ask && !embedded()) return sendCup(ASKS[0]);
  goTo('#dripcoach');
  if (!ask) return;
  S.view = 'dripcoach';
  sendCup(ASKS[0]);
}
// 코치 창에서 돌아온 답을 그 잔에 적고, 바꿀 값이 있으면 다음 잔에 넣는다. 못 읽었으면 null
export function takeCup(raw) {
  const a = db.settings.cupAsk,
    s = (a && by(db.drips || [], a.id)) || cupNow();
  if (!s) {
    setTimeout(() => toast('이 답을 적을 핸드드립 기록이 없어요.'));
    return null;
  }
  let r;
  try {
    r = parsePasted(raw, CUP);
  } catch (e) {
    oops = e.message;
    return null;
  }
  oops = '';
  S.talkDrip = s.id;
  const q = a && a.id === s.id ? a.q : '';
  // 같은 답을 두 번 눌러도 한 번만 적는다
  if (!((s.coach || [])[0] && s.coach[0].text === r.text)) note(s, r, q);
  delete db.settings.cupAsk;
  const x = r.change || r.keep ? moveOf(s.setup, r) : { title: '' };
  if (x.apply) {
    againCup(s, true, quiet);
    db.drip.told = Date.now(); // 저울이 연결된 다른 탭이 이것을 보고 내리는 법을 연다
  }
  persist();
  return x;
}
