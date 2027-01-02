// 코치 화면 (#coach)과 코치 창 주고받기
import { load, db, uid, noteShots, changed as storeChanged, peek } from '../store.js';
import { spark } from '../chart.js';
import { embedded, toRecord, parsePasted, context, ask } from '../ai.js';
import { balWord } from '../taste.js';
import { card, split, thread } from '../answer.js';
import { readShot } from '../read.js';
import { readBean } from '../beans.js';
import { ASKS, WORDS, encode } from '../code.js';
import { readKit } from '../kit.js';
import { readGrinds } from '../grind.js';
import { offerGrinds } from './grind.js';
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
import { frame } from './coachlist.js';
import { offerBean, offerKit } from './beans.js';
import { canTalk, mic, stopMic } from './mic.js';
import { quiet, route, goTo, tops, home } from './nav.js';
import { takeCup } from './dripcoach.js';

S.talkId = db.settings.talk || null;
S.draft = db.settings.ask || '';
S.cupDraft = db.settings.cupDraft || '';
export const QUICK = ASKS.slice(1, 5),
  PLAN = ASKS[5],
  HINT = '예: 끝이 시었어요';
export let busy = null,
  busyOn = null, // 답을 쓰고 있는 샷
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
  card(t, { rows: ran(by(db.shots, busyOn)), move: '<div class="sug"><div><span>다음 샷에 바꿀 한 가지</span><b class="big">–</b></div></div>' }) ||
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
// 펼쳐 둔 샷. 누르면 기록으로 간다
const about = s => {
  const T = s.taste || {};
  return `<a class="about" href="#shot/${esc(s.id)}">${spark(s.data, s.endT)}<div><b>${esc(beanName(s.setup.beanId))}</b><span>${esc([when(s.at), `분쇄도 ${s.setup.grind}`, balWord(T), score(T)].filter(Boolean).join(' · '))}</span></div></a>`;
};
const tried = id => db.shots.find(s => s.planned && s.planned.adviceId === id);
// 카드 안에 크게 적는 다음 샷. 숫자는 크게, 말로 된 퍽 준비는 한 단계 작게
export const moveText = ad =>
  `<span>다음 샷에 바꿀 한 가지${ad.title === PREP ? ' · 퍽 준비' : ''}</span><b class="big${ad.title === PREP ? ' text' : ''}">${esc(ad.title === PREP ? ad.detail : advised(ad))}</b>`;
// 맛있었던 샷은 바꿀 것 대신 그대로 따라 할 값을 적는다
const keepCard = s =>
  `<div class="sug"><div><span>다음 샷</span><b class="big text">그대로 한 번 더</b><span>${esc(dots([`분쇄도 ${s.setup.grind}`, `${aimed(s.setup)}g → ${Math.round(s.finalW || s.recipe.yield)}g`, `${Math.round(s.endT)}초`]))}</span></div></div>`;
// 제안 한 장. 적용했는지, 그대로 내린 샷이 어땠는지까지 이어서 보여 준다
function sugCard(ad, newest, big) {
  const on = db.setup.changed && db.setup.changed.adviceId === ad.id,
    s = tried(ad.id);
  return `<div class="sug"><div>${big ? moveText(ad) : `<b>${esc(ad.title)}</b><span>${esc(ad.detail)}</span>`}${s ? `<a class="link" href="#shot/${esc(s.id)}">이대로 내린 샷 · ${esc([tasteWord(s.taste), score(s.taste)].filter(Boolean).join(' · '))}</a>` : ''}</div>${on ? '<button class="btn" data-act="drop-here">적용 안 함</button>' : `<button class="btn${newest && !s ? ' main' : ''}" data-act="set-advice" data-id="${esc(ad.id)}">${s ? '다시 적용' : '다음 샷에 적용'}</button>`}</div>`;
}
// 목록의 한 줄에 적을 것. 마지막에 받은 결론과, 그대로 내려 보니 어땠는지
const PREP = '퍽 준비 바꾸기',
  told = s => {
    const l = thread(db, s).filter(m => m.role !== 'user');
    if (!l.length) return null;
    const m = l.findLast(m => split(m.text).head) || l.findLast(m => m.adviceId || m.title) || l.at(-1),
      x = split(m.text),
      ad = by(db.advice || [], m.adviceId) || (m.title ? m : null),
      got = m.adviceId && tried(m.adviceId);
    return {
      head: x.head || x.text.split(/(?<=[.!?])\s/)[0],
      move: ad ? (ad.title === PREP ? '퍽 준비' : advised(ad)) : m.keep ? '그대로 한 번 더' : '',
      got: got ? `이대로 내려 ${score(got.taste) || '평가 전'}` : '',
    };
  };
// 아래는 핸드드립 코치(dripcoach.js)도 같이 쓴다. 두 화면의 칸은 이름이 같고, 보고 있는 화면에만 있다
export const draft = () => (S.view === 'dripcoach' ? 'cupDraft' : 'draft');
export const waitBox = at => {
  const fresh = Date.now() - (at || 0) < 20 * 6e4;
  return `<div class="wait"><p>${fresh ? '코치 창에서 답하고 있어요' : '답을 아직 가져오지 않았어요'}</p><button class="btn" data-act="ask-again">${fresh ? '코치 창 다시 열기' : '다시 묻기'}</button><button class="link" data-act="drop-ask">그만두기</button></div>`;
};
export const liveBox = (html, look) =>
  `<div class="msg live"><div id="typed">${html}</div>${look ? `<p class="mute" id="look">${esc(look)} 읽고 생각하는 중</p>` : ''}</div>`;
export const askForm = (quick, told, busy) => {
  const on = !noAI && embedded();
  return `<div class="ask"><div class="chips">${quick.map(q => `<button type="button" data-quick="${q}">${q}</button>`).join('')}<button type="button" data-act="plan">앞으로의 계획</button>${told ? '<button type="button" data-act="again-ask">처음부터 다시 분석</button>' : ''}</div>
      <form id="ask-form"><textarea id="ask" rows="1"${on ? '' : ` maxlength="${WORDS}"`} aria-label="피드백" placeholder="${HINT}">${esc(S[draft()])}</textarea>${canTalk() ? `<button class="btn mic" type="button" data-act="mic" aria-label="음성으로 입력" aria-pressed="${!!mic}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>` : ''}${busy ? '<button class="btn" type="button" data-act="stop-ask">멈추기</button>' : `<button class="btn main" type="submit">${on ? '보내기' : '분석 받기'}</button>`}</form></div>`;
};
export function wireAsk(send) {
  $('ask').oninput = e => {
    S[draft()] = e.target.value;
    keepAsk();
  };
  $('ask-form').onsubmit = e => {
    e.preventDefault();
    send(S[draft()]);
  };
  const m = $('msgs');
  m.scrollTop = m.scrollHeight;
  // 답이 화면보다 길면 끝이 아니라 결론부터 보인다
  const end = m.querySelector('.msg:last-child:not(.me,.live)'),
    top = end && (end.previousElementSibling && end.previousElementSibling.matches('.me') ? end.previousElementSibling : end);
  if (top && top.offsetTop < m.scrollTop) m.scrollTop = top.offsetTop;
}
export const noClaude = () => (noAI = true);
export function renderCoach() {
  const s = talkShot(),
    on = !noAI && embedded(),
    chat = db.chat || (db.chat = []),
    mine = s ? thread(db, s) : chat.filter(m => !m.shotId);
  const last = chat[chat.length - 1],
    asked = !on && last && last.role === 'user' ? last : null,
    waiting = asked && mine.includes(asked),
    newest = (mine.findLast(m => m.adviceId) || {}).adviceId,
    live1 = busy && busyOn === (s && s.id);
  const talk = mine
    .map((m, i) => {
      if (m.role === 'user') {
        const plain = m.text === ASKS[0];
        return plain && !i ? '' : `<div class="msg me"><p>${esc(plain ? '다시 분석' : m.text === PLAN ? '앞으로의 계획' : m.text)}</p></div>`;
      }
      const ad = by(db.advice || [], m.adviceId),
        big = !!split(m.text).head,
        sug = ad
          ? sugCard(ad, m.adviceId === newest, big)
          : m.title
            ? `<div class="sug"><div>${moveText(m)}</div></div>`
            : s && (m.keep || m.change)
              ? keepCard(s)
              : '';
      return `<div class="msg">${card(m.text, { rows: ran(s), move: sug }) || `<p>${esc(split(m.text).text)}</p>${ad || m.title ? sug : ''}`}</div>`;
    })
    .join('');
  frame(
    'coach',
    { list: latest(), sel: s, told, say: x => (asked && asked.shotId === x.id ? '답을 기다리는 중' : '코칭 전') },
    `${s ? about(s) : ''}<div class="msgs" id="msgs" aria-live="polite">${talk || (waiting || live1 ? '' : `<div class="hello"><h3>${s ? '이 샷은 어땠나요?' : '아직 내린 샷이 없어요'}</h3></div>`)}
      ${waiting ? waitBox(last.at) : ''}${live1 ? liveBox(live(typed), !typed && lookText()) : ''}${S.chatErr ? `<p class="err" role="alert">${esc(S.chatErr)}</p>` : ''}</div>
    ${askForm(QUICK, s && (s.coach || []).length, busy)}`,
  );
  wireAsk(send);
}
// 쓰다 만 말과 이야기하던 샷은 앱을 닫았다 열어도 남는다
export const keepAsk = () => {
  db.settings.ask = S.draft;
  db.settings.cupDraft = S.cupDraft;
  db.settings.talk = S.talkId;
  persistSoon();
};
export const shotOfAdvice = a =>
  by(db.shots, a.shotId || ((db.chat || []).find(m => m.adviceId === a.id) || {}).shotId) ||
  db.shots.find(s => (s.coach || []).some(n => n.text === a.text)) ||
  null;
export const setTalk = id => {
  S.talkId = id;
  keepAsk();
};
export function talkOn(id) {
  setTalk(id);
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
// 답을 받은 뒤. 저울이 연결된 원래 탭이 따로 있으면 그쪽으로 돌려보낸다. 두 탭이 저울을 두고 다투지 않게 여기서는 연결하지 않는다(true)
function landed(one, title, detail = '') {
  if (!waitingTab()) {
    setTimeout(() => toast(title ? '코치 제안대로 맞췄어요.' : '답을 코치 화면에 남겼어요.'));
    return false;
  }
  pop(
    'back',
    `<h3>${title ? `다음 ${one}에 적용했어요` : '답을 남겼어요'}</h3><p>${title ? `${esc(title)}${detail ? `<br><b>${esc(detail)}</b>` : ''}` : ''}</p><p class="tip">저울이 연결된 원래 탭에도 똑같이 반영됐어요.</p><div class="acts2"><button class="btn main" type="button" data-act="tab-close">이 탭 닫기</button><button class="btn" type="button" data-act="tab-stay">여기서 계속 쓰기</button></div>`,
  );
  return true;
}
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
  const w = readGrinds(location.hash);
  if (w !== null) {
    quiet('#grind');
    setTimeout(() =>
      !w
        ? toast('잰 기록을 읽지 못했어요. 주소를 처음부터 끝까지 복사해 주세요.')
        : rec.mode !== 'idle' || S.dripping
          ? toast('추출이 끝난 뒤에 다시 열어 주세요.')
          : offerGrinds(w),
    );
    return false;
  }
  const c = readAnswer(location.hash, 'cup');
  if (c !== null) {
    quiet('#dripcoach');
    S.view = 'dripcoach';
    const x = c && takeCup(c);
    if (!c) setTimeout(() => toast('답을 읽지 못했어요. 코치 창에서 다시 눌러 주세요.'));
    return !!x && landed('잔', x.apply && x.title);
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
    told = !S.chatErr;
  if (a) useShot(a.base, a, quiet);
  return (!!a || told) && landed('샷', a && a.title, a && a.detail);
}
// 답이 다른 탭으로 돌아왔을 때 이 탭의 옛 기록이 덮어쓰지 않게 맞춘다
export function syncTabs() {
  if (!storeChanged()) return;
  closeCoach(); // 답이 돌아왔으니 다 쓴 코치 창은 닫는다
  if (rec.mode === 'idle') {
    const was = db.setup.changed && db.setup.changed.adviceId,
      cup = (db.drip || {}).told;
    load();
    S.rev++;
    flowUse();
    if ($('dlg').open) return;
    const now = db.setup.changed && db.setup.changed.adviceId;
    if (now && now !== was && S.view !== 'plan') {
      tops.plan = 0;
      goTo('#plan');
      toast('코치 제안대로 맞췄어요.');
    } else if ((db.drip || {}).told !== cup && !S.dripping) {
      tops.dripplan = 0;
      goTo('#dripplan');
      toast('코치 제안대로 맞췄어요.');
    } else route();
  } else {
    const x = peek();
    if (x && x.chat) {
      db.chat = x.chat;
      db.advice = x.advice || [];
      noteShots(db);
      for (const c of x.drips || []) {
        const mine = by(db.drips || [], c.id);
        if (mine && c.coach) mine.coach = c.coach;
      }
      db.settings.cupAsk = (x.settings || {}).cupAsk;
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
export function openTab(h) {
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
}
function openCoach(text) {
  const info = talkInfo(),
    h = encode(info, text);
  if (!h) return toast('먼저 샷을 한 번 내려 주세요.');
  openTab(h);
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
  busyOn = s && s.id;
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
