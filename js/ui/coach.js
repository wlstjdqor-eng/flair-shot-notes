// 코치 화면 (#coach)과 코치 창 주고받기
import { load, db, uid, noteShots, changed as storeChanged, peek } from '../store.js';
import { spark } from '../chart.js';
import { embedded, toRecord, parsePasted, context, ask } from '../ai.js';
import { balWord } from '../taste.js';
import { card, split } from '../answer.js';
import { readShot } from '../read.js';
import { readBean } from '../beans.js';
import { ASKS, WORDS, encode } from '../code.js';
import { readKit } from '../kit.js';
import { readAnswer, COACH } from '../relay.js';
import { S } from './state.js';
import { aimed } from '../coach.js';
import { dots, esc, fromShot, persist, toast, $, by, latest, basketOf, opts, grinderOf, beanName, when, persistSoon } from './base.js';
import { gear, rec, flowUse } from './session.js';
import { score } from './beaninfo.js';
import { useShot } from './plan.js';
import { advised, tasteWord } from './log.js';
import { renderBar } from './shot.js';
import { pop } from './window.js';
import { offerBean, offerKit } from './beans.js';
import { canTalk, mic, stopMic } from './mic.js';
import { quiet, route, goTo, tops, home } from './nav.js';

S.talkId = db.settings.talk || null;
S.draft = db.settings.ask || '';
export const QUICK = ASKS.slice(1, 5),
  PLAN = ASKS[5],
  HINT = '예: 끝이 시었어요';
export let busy = null,
  noAI = false,
  typed = '';
const talkShot = () => by(db.shots, S.talkId) || latest()[0] || null;
function talkInfo() {
  const s = talkShot(),
    su = s ? s.setup : db.setup;
  const ad = s && (db.advice || []).find(a => shotOfAdvice(a) === s),
    [last] = ad ? Object.entries({ ...ad.apply.setup, ...ad.apply.recipe }) : [];
  return {
    focus: s,
    last,
    shots: latest(),
    bean: by(db.beans, su.beanId),
    grinder: grinderOf(su.grinderId),
    names: { bean: beanName, basket: id => basketOf(id).name, grinder: id => grinderOf(id).name },
  };
}
// 답이 써지기 전, 무엇을 읽고 있는지 보여 준다
const lookText = () => {
  const s = talkShot(),
    n = Math.min(12, latest().length);
  return `${s ? `${Math.round(s.endT)}초 추출 곡선` : '설정'}${n > 1 ? `과 최근 샷 ${n}개` : ''}를`
    .replace('곡선를', '곡선을')
    .replace('설정를', '설정을');
};
// 잰 값은 앱이 바로 보여 주고, Claude의 말은 써지는 대로 그 둘레에 채운다
export const ran = s => (s && (readShot(s) || {}).rows) || [];
const live = t =>
  card(t, { rows: ran(talkShot()), move: '<div class="sug"><div><span>다음 샷에 바꿀 한 가지</span><b class="big">–</b></div></div>' }) ||
  esc(split(t).text);
function showTyped(t) {
  typed = t;
  const el = $('typed'),
    m = $('msgs');
  if (S.view !== 'coach' || !el) return;
  const end = m.scrollHeight - m.scrollTop - m.clientHeight < 80;
  el.innerHTML = live(t);
  if (t && $('look')) $('look').remove();
  if (end) m.scrollTop = m.scrollHeight;
}
// 어느 샷 이야기인지. 샷이 바뀔 때와 새로 분석을 받을 때 한 번 적는다
const about = s => {
  const T = s.taste || {};
  return `<a class="about" href="#shot/${esc(s.id)}">${spark(s.data, s.endT)}<div><b>${esc(when(s.at))}</b><span>${esc([`분쇄도 ${s.setup.grind}`, balWord(T), score(T)].filter(Boolean).join(' · '))}</span></div></a>`;
};
const tried = id => db.shots.find(s => s.planned && s.planned.adviceId === id);
// 카드 안에 크게 적는 다음 샷. 숫자는 크게, 말로 된 퍽 준비는 한 단계 작게
export const moveText = ad =>
  `<span>다음 샷에 바꿀 한 가지${ad.apply.note ? ' · 퍽 준비' : ''}</span><b class="big${ad.apply.note ? ' text' : ''}">${esc(ad.apply.note ? ad.detail : advised(ad))}</b>`;
// 맛있었던 샷은 바꿀 것 대신 그대로 따라 할 값을 적는다
const keepCard = s =>
  `<div class="sug"><div><span>다음 샷</span><b class="big text">그대로 한 번 더</b><span>${esc(dots([`분쇄도 ${s.setup.grind}`, `${aimed(s.setup)}g → ${Math.round(s.finalW || s.recipe.yield)}g`, `${Math.round(s.endT)}초`]))}</span></div></div>`;
// 제안 한 장. 적용했는지, 그대로 내린 샷이 어땠는지까지 이어서 보여 준다
function sugCard(ad, newest, big) {
  const on = db.setup.changed && db.setup.changed.adviceId === ad.id,
    s = tried(ad.id);
  return `<div class="sug"><div>${big ? moveText(ad) : `<b>${esc(ad.title)}</b><span>${esc(ad.detail)}</span>`}${s ? `<a class="link" href="#shot/${esc(s.id)}">이대로 내린 샷 · ${esc([tasteWord(s.taste), score(s.taste)].filter(Boolean).join(' · '))}</a>` : ''}</div>${on ? '<button class="btn" data-act="drop-here">적용 안 함</button>' : `<button class="btn${newest && !s ? ' main' : ''}" data-act="set-advice" data-id="${esc(ad.id)}">${s ? '다시 적용' : '다음 샷에 적용'}</button>`}</div>`;
}
export function renderCoach() {
  const s = talkShot(),
    on = !noAI && embedded(),
    chat = db.chat || (db.chat = []);
  const last = chat[chat.length - 1],
    waiting = !on && last && last.role === 'user',
    fresh = waiting && Date.now() - (last.at || 0) < 20 * 6e4,
    newest = (chat.findLast(m => m.adviceId) || {}).adviceId;
  let prev;
  const talk = chat
    .map(m => {
      const x = by(db.shots, m.shotId),
        mine = m.role === 'user',
        plain = mine && m.text === ASKS[0],
        head = x && (plain || m.shotId !== prev) ? about(x) : '',
        ad = m.adviceId && by(db.advice, m.adviceId),
        sug = ad ? sugCard(ad, m.adviceId === newest, !!split(m.text).head) : x && !mine && (m.keep || m.change) ? keepCard(x) : '',
        full = mine ? null : card(m.text, { rows: ran(x), move: sug });
      if (x) prev = m.shotId;
      return (
        head +
        (plain && x
          ? ''
          : full
            ? `<div class="msg">${full}</div>`
            : `<div class="msg${mine ? ' me' : ''}"><p>${esc(mine ? (m.text === PLAN ? '앞으로의 계획' : m.text) : split(m.text).text)}</p>${ad ? sug : ''}</div>`)
      );
    })
    .join('');
  $('view-coach').innerHTML = `<div class="talk">
    <div class="top"><h2>코치</h2>${chat.length ? '<button class="link" data-act="clear-chat">대화 지우기</button>' : ''}</div>
    <div class="msgs" id="msgs" aria-live="polite">${talk || `<div class="hello">${s ? `<a class="mini" href="#shot/${esc(s.id)}" aria-label="샷 자세히 보기">${spark(s.data, s.endT)}</a>` : ''}<h3>${s ? '이 샷은 어땠나요?' : '아직 내린 샷이 없어요'}</h3></div>`}
      ${waiting ? `<div class="wait"><p>${fresh ? '코치 창에서 답하고 있어요' : '답을 아직 가져오지 않았어요'}</p><button class="btn" data-act="ask-again">${fresh ? '코치 창 다시 열기' : '다시 묻기'}</button></div>` : ''}${busy ? `<div class="msg live"><div id="typed">${live(typed)}</div>${typed ? '' : `<p class="mute" id="look">${esc(lookText())} 읽고 생각하는 중</p>`}</div>` : ''}${S.chatErr ? `<p class="err" role="alert">${esc(S.chatErr)}</p>` : ''}</div>
    <div class="ask">${
      s
        ? `<select id="talk-shot" aria-label="이야기할 샷">${opts(
            latest()
              .slice(0, 30)
              .map(x => [x.id, [when(x.at), beanName(x.setup.beanId)].join(' · ')]),
            s.id,
          )}</select>`
        : ''
    }<div class="chips">${QUICK.map(q => `<button type="button" data-quick="${q}">${q}</button>`).join('')}<button type="button" data-act="plan">앞으로의 계획</button>${s && (s.coach || []).length ? '<button type="button" data-act="again-ask">처음부터 다시 분석</button>' : ''}</div>
      <form id="ask-form"><textarea id="ask" rows="1"${on ? '' : ` maxlength="${WORDS}"`} aria-label="피드백" placeholder="${HINT}">${esc(S.draft)}</textarea>${canTalk() ? `<button class="btn mic" type="button" data-act="mic" aria-label="음성으로 입력" aria-pressed="${!!mic}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>` : ''}${busy ? '<button class="btn" type="button" data-act="stop-ask">멈추기</button>' : `<button class="btn main" type="submit">${on ? '보내기' : '분석 받기'}</button>`}</form></div>
  </div>`;
  $('ask').oninput = e => {
    S.draft = e.target.value;
    keepAsk();
  };
  $('ask-form').onsubmit = e => {
    e.preventDefault();
    send(S.draft);
  };
  if ($('talk-shot'))
    $('talk-shot').onchange = e => {
      S.talkId = e.target.value;
      keepAsk();
      renderCoach();
    };
  const m = $('msgs');
  m.scrollTop = m.scrollHeight;
  // 답이 화면보다 길면 끝이 아니라 결론부터 보인다
  const end = m.querySelector('.msg:last-child:not(.me,.live)'),
    top = end && (end.previousElementSibling && end.previousElementSibling.matches('.about,.me') ? end.previousElementSibling : end);
  if (top && top.offsetTop < m.scrollTop) m.scrollTop = top.offsetTop + (top.matches('.about') ? 20 : 0); // 샷 사이의 줄과 그 아래 여백은 지나친다
}
// 쓰다 만 말과 이야기하던 샷은 앱을 닫았다 열어도 남는다
const keepAsk = () => {
  db.settings.ask = S.draft;
  db.settings.talk = S.talkId;
  persistSoon();
};
export const shotOfAdvice = a =>
  by(db.shots, a.shotId || ((db.chat || []).find(m => m.adviceId === a.id) || {}).shotId) ||
  db.shots.find(s => (s.coach || []).some(n => n.text === a.text)) ||
  null;
export function talkOn(id) {
  S.talkId = id;
  keepAsk();
  goTo('#coach');
}
const say = m => {
  db.chat.push({ at: Date.now(), ...m });
  if (db.chat.length > 60) db.chat.splice(0, db.chat.length - 60);
};
function addAnswer(r, s, q) {
  const a = toRecord(uid(), Date.now(), q || '', r, s || { setup: fromShot({ setup: db.setup, recipe: db.setup.recipe }), recipe: db.setup.recipe });
  if (a) {
    if (s) a.shotId = s.id;
    db.advice = [a, ...(db.advice || [])].slice(0, 40);
  }
  say({ role: 'assistant', text: r.text, change: r.change, keep: r.keep, shotId: s && s.id, adviceId: a ? a.id : undefined });
  noteShots(db);
}
function takeAnswer(raw) {
  try {
    const r = parsePasted(raw),
      chat = db.chat,
      q = chat[chat.length - 1],
      s = by(db.shots, q && q.shotId) || talkShot();
    addAnswer(r, s, q && q.role === 'user' ? q.text : '');
    S.chatErr = '';
    persist();
  } catch (e) {
    S.chatErr = e.message;
  }
  renderCoach();
}
// 누른 순간에 열어야 앱으로 넘어가므로 복사가 끝나기를 기다리지 않는다
// 코치 창에서 "다음 샷에 적용"을 누르면 이 앱이 새 탭으로 열린다. 답을 저장하고 바로 적용한다
// 저울이나 압력계가 연결된 탭이 따로 있는지 적어 둔다
const WAIT = 'flair-coach-open';
export const waitingTab = v => {
  try {
    if (v === undefined) return Date.now() - (+localStorage.getItem(WAIT) || 0) < 36e5;
    if (v) localStorage.setItem(WAIT, Date.now());
    else localStorage.removeItem(WAIT);
  } catch {
    /* 저장이 막힌 화면 */
  }
  return false;
};
export async function receive() {
  const b = readBean(location.hash);
  if (b !== null) {
    quiet(home());
    setTimeout(() =>
      !b
        ? toast('원두 정보를 읽지 못했어요. 주소를 처음부터 끝까지 복사해 주세요.')
        : rec.mode !== 'idle' || S.dripping
          ? toast('추출이 끝난 뒤에 다시 열어 주세요.')
          : offerBean(b),
    );
    return false;
  }
  const g = readKit(location.hash);
  if (g !== null) {
    quiet('#gear');
    setTimeout(() =>
      !g
        ? toast('도구 정보를 읽지 못했어요. 주소를 처음부터 끝까지 복사해 주세요.')
        : rec.mode !== 'idle' || S.dripping
          ? toast('추출이 끝난 뒤에 다시 열어 주세요.')
          : offerKit(g),
    );
    return false;
  }
  const t = readAnswer(location.hash);
  if (t == null) return false;
  quiet('#coach');
  if (!t) {
    setTimeout(() => toast('답을 읽지 못했어요. 코치 창에서 다시 눌러 주세요.'));
    return false;
  }
  const had = new Set((db.advice || []).map(a => a.id));
  S.view = 'coach';
  takeAnswer(t);
  const a = (db.advice || []).find(x => !had.has(x.id)),
    other = waitingTab();
  if (a) {
    useShot(a.base, a, quiet);
    if (!other) setTimeout(() => toast('코치 제안대로 맞췄어요.'));
  } else if (!S.chatErr) setTimeout(() => toast('답을 코치 화면에 남겼어요.'));
  if (!other) return false;
  // 저울이 연결된 원래 탭이 따로 있으면 그쪽으로 돌려보낸다. 두 탭이 저울을 두고 다투지 않게 여기서는 연결하지 않는다
  pop(
    'back',
    `<h3>${a ? '다음 샷에 적용했어요' : '답을 남겼어요'}</h3><p>${a ? `${esc(a.title)}<br><b>${esc(a.detail)}</b>` : ''}</p><p class="tip">저울이 연결된 원래 탭에도 똑같이 반영됐어요.</p><div class="acts2"><button class="btn main" type="button" data-act="tab-close">이 탭 닫기</button><button class="btn" type="button" data-act="tab-stay">여기서 계속 쓰기</button></div>`,
  );
  return true;
}
// 답이 다른 탭으로 돌아왔을 때 이 탭의 옛 기록이 덮어쓰지 않게 맞춘다
export function syncTabs() {
  if (!storeChanged()) return;
  closeCoach(); // 답이 돌아왔으니 다 쓴 코치 창은 닫는다
  if (rec.mode === 'idle') {
    const was = db.setup.changed && db.setup.changed.adviceId;
    load();
    S.rev++;
    flowUse();
    if ($('dlg').open) return;
    const now = db.setup.changed && db.setup.changed.adviceId;
    if (now && now !== was && S.view !== 'plan') {
      tops.plan = 0;
      goTo('#plan');
      toast('코치 제안대로 맞췄어요.');
    } else route();
  } else {
    const x = peek();
    if (x && x.chat) {
      db.chat = x.chat;
      db.advice = x.advice || [];
      noteShots(db);
    }
  }
}
window.addEventListener('storage', syncTabs);
// 코치 창이 분석할 때마다 쌓이지 않게 앞서 연 창을 기억해 닫는다. 브라우저가 막으면 그대로 남는다
let coachTab = null;
const closeCoach = () => {
  try {
    if (coachTab && !coachTab.closed) coachTab.close();
  } catch {
    /* 닫을 수 없는 창 */
  }
  coachTab = null;
};
function openCoach(text) {
  const info = talkInfo(),
    h = encode(info, text);
  if (!h) return toast('먼저 샷을 한 번 내려 주세요.');
  waitingTab(gear.scale.status === 'on' || gear.em.status === 'on');
  closeCoach();
  coachTab = window.open(COACH + h, '_blank');
  if (!coachTab) {
    const a = document.createElement('a');
    a.href = COACH + h;
    a.target = '_blank';
    document.body.append(a);
    a.click();
    a.remove();
  }
  while (db.chat.length && db.chat[db.chat.length - 1].role === 'user') db.chat.pop(); // 답을 가져오지 않은 앞 질문은 남기지 않는다
  say({ role: 'user', text, shotId: info.focus.id });
  S.draft = '';
  keepAsk();
  S.chatErr = '';
  persist();
  if (S.view === 'coach') renderCoach();
  else if (S.view === 'shot') renderBar();
}
export async function send(text) {
  stopMic();
  text = String(text || '').trim();
  if (!text || busy) {
    if (!text) $('ask').focus();
    return;
  }
  if (!embedded()) return openCoach(text);
  const s = talkShot(),
    data = context(talkInfo());
  const chat = db.chat,
    ctl = new AbortController();
  say({ role: 'user', text, shotId: s && s.id });
  const mine = chat[chat.length - 1];
  S.draft = '';
  keepAsk();
  S.chatErr = '';
  typed = '';
  busy = ctl;
  renderCoach();
  try {
    const r = await ask(chat, data, ctl.signal, t => busy === ctl && showTyped(t));
    addAnswer(r, s, text);
  } catch (e) {
    const i = chat.indexOf(mine);
    if (i >= 0) chat.splice(i, 1);
    if (!S.draft) S.draft = text;
    if (e.code === 'none') noAI = true;
    S.chatErr = ctl.signal.aborted ? '' : e.code ? e.message : 'Claude에 연결하지 못했어요. 다시 보내 주세요.';
  }
  if (busy === ctl) busy = null;
  persist();
  if (S.view === 'coach') renderCoach();
}
