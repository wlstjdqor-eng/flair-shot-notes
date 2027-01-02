// 앱(블루투스가 되는 브라우저)과 claude.ai 안의 코치 창을 주소로 잇는다.
// 앱 → 코치 창: #a-…  샷 기록과 질문(code.js)   /   코치 창 → 앱: #set-…  답
import { ask, FIELDS, tagLine } from './ai.js';
import { decode, tell } from './code.js';
import { tasteLine } from './taste.js';
import { card, split } from './answer.js';
import { flowSent } from './read.js';
export const APP = 'https://wlstjdqor-eng.github.io/flair-shot-notes/';
export const COACH = 'https://claude.ai/artifact/6ni8ntqL3vyDd4qnYuHxpr';

export const answerHash = raw => {
  let s = '';
  for (const b of new TextEncoder().encode(raw)) s += String.fromCharCode(b);
  return '#set-' + btoa(s).replace(/=+$/, '').replace(/\+/g, '-A').replace(/\//g, '-B');
};
export function readAnswer(hash) {
  const m = String(hash || '').match(/^#set-([\w-]+)$/);
  if (!m) return null;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(
      Uint8Array.from(atob(m[1].replace(/-A/g, '+').replace(/-B/g, '/')), c => c.charCodeAt(0)),
    );
  } catch {
    return '';
  }
}

/* 코치 창 화면. claude.ai 안에서만 쓴다 */
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const NOW = {
  grind: 'grind',
  dose: 'dose',
  water: 'water',
  preheat: 'preheat',
  piP: 'tPiP',
  piT: 'tPiT',
  ramp: 'tRamp',
  holdP: 'tHoldP',
  endP: 'tEndP',
  yield: 'tYield',
};
let ctl = null;
function shell() {
  if (ctl) ctl.abort();
  ctl = null;
  let r = document.getElementById('relay');
  if (!r) {
    r = el('div');
    r.id = 'relay';
    document.body.append(r);
  }
  document.body.classList.add('relay');
  r.textContent = '';
  return r;
}
export const leave = () => {
  if (ctl) ctl.abort();
  document.body.classList.remove('relay');
  const r = document.getElementById('relay');
  if (r) r.remove();
};

// 샷 없이 이 창만 열었을 때
export function welcome(tour) {
  const r = shell(),
    box = el('div', 'hello'),
    go = el('a', 'btn main', '앱 열기'),
    b = el('button', 'link', '예시 기록으로 둘러보기');
  r.classList.add('wait');
  go.href = APP;
  go.target = '_blank';
  go.rel = 'noopener';
  b.onclick = () => {
    leave();
    tour();
  };
  box.append(el('h3', '', '분석할 샷이 아직 없어요'), el('p', 'mute', '앱에서 샷을 내리고 분석 받기를 누르면 여기서 바로 답해요.'), go, b);
  r.append(box);
}

// 기다리는 동안: 방금 내린 샷의 압력 곡선을 훑으며 Claude에게 건넨 기록을 하나씩 보여 준다
const curve = d => {
  // 곡선이 안 실려 왔으면 잰 값으로 대략의 모양을 만든다
  if (d.p) return d.p;
  const g = (a, b) => d[a] ?? d[b] ?? 0,
    pt = g('piT', 'tPiT'),
    up = g('ramp', 'tRamp') || 1,
    h = g('holdP', 'tHoldP'),
    e = g('endP', 'tEndP') || h,
    T = d.time || 30;
  return Array.from({ length: 20 }, (_, i) => {
    const t = (T * (i + 0.5)) / 20;
    return t < pt
      ? Math.min(1, t / 2) * g('piP', 'tPiP')
      : t < pt + up
        ? g('piP', 'tPiP') + ((h - g('piP', 'tPiP')) * (t - pt)) / up
        : h + ((e - h) * (t - pt - up)) / Math.max(1, T - pt - up);
  });
};
function scan(d) {
  const p = [0, ...curve(d)],
    n = p.length,
    top = Math.max(7, ...p) * 1.45,
    T = d.time || 30,
    X = i => (i ? ((i - 0.5) / (n - 1)) * 100 : 0),
    Y = v => 100 - (Math.max(0, v) / top) * 100;
  let line = `M0 ${Y(0)}`;
  for (let i = 1; i < n; i++) {
    const m = (X(i - 1) + X(i)) / 2;
    line += `C${m} ${Y(p[i - 1])} ${m} ${Y(p[i])} ${X(i)} ${Y(p[i])}`;
  }
  line += `L100 ${Y(p[n - 1])}`;
  const box = el('div', 'scan'),
    plot = el('div', 'scan-plot'),
    facts = el('div', 'scan-facts');
  box.setAttribute('aria-hidden', 'true');
  const svg = c =>
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="${c}"><path class="area" d="${line}V100H0Z"/><path class="line" d="${line}"/></svg>`;
  plot.innerHTML = svg('dim') + `<div class="lit">${svg('hot')}</div><i class="beam"></i>`;
  const near = t => Math.max(1, Math.min(n - 1, Math.round((t / T) * (n - 1) + 0.5))); // 점이 곡선 위에 오도록 가장 가까운 자리에 붙인다
  const pins = [
    d.piT > 2 && [d.piT / 2, `적시기 ${d.piT}초`, ''],
    d.drop != null && d.drop > 3 && [d.drop, `첫 방울 ${Math.round(d.drop)}초`, 'low'],
    d.holdP != null && [T * 0.6, `${d.holdP}바 유지`, ''],
    d.flag0 != null && [d.flag0, `유량 튐 ${d.flag0}초`, 'low'],
    d.out != null && [T, `${d.out}g · ${Math.round(T)}초`, 'last'],
  ].filter(Boolean);
  for (const [t, text, cls] of pins) {
    const e = el('div', `pin ${cls}`, text),
      i = near(t),
      x = cls === 'last' ? 100 : X(i);
    e.style.left = x + '%';
    e.style.top = Y(p[i]) + '%';
    e.style.setProperty('--at', x / 100);
    plot.append(e);
  }
  const old = d.past.length,
    rows = [
      `${d.main ? '' : '질문과 '}이번 샷의 추출 곡선`,
      old &&
        `지난 샷 ${old}개 · 분쇄도 ${d.past
          .map(x => x.grind)
          .reverse()
          .join(' → ')} → ${d.grind}`,
      tasteLine(d.taste).length && `맛 · ${tasteLine(d.taste).slice(0, 4).join(', ')}`,
    ].filter(Boolean);
  rows.forEach((x, i) => {
    const e = el('span', '', x);
    e.style.setProperty('--at', 0.35 + i * 0.3);
    facts.append(e);
  });
  box.append(plot, facts);
  return box;
}
// 새로 써진 글자만 떠오르게 이어 붙인다
function writer(p) {
  let was = '';
  return t => {
    if (t === was) return;
    if (t.startsWith(was)) p.append(el('span', 'ink', t.slice(was.length)));
    else p.textContent = t;
    was = t;
  };
}

export function start(d) {
  const r = shell(),
    msgs = el('div', 'msgs'),
    form = el('form'),
    ta = el('textarea'),
    go = el('button', 'btn', '더 물어보기'),
    talk = [],
    data = tell(d),
    rows = flowSent(d);
  let given = null; // 마지막으로 카드로 드린 답. 이어서 물은 뒤에도 이것을 앱으로 보낸다
  r.classList.remove('wait');
  msgs.id = 'relay-msgs';
  ta.id = 'relay-ask';
  ta.rows = 1;
  ta.placeholder = '더 궁금한 점';
  ta.setAttribute('aria-label', '더 물어보기');
  go.type = 'submit';
  form.append(ta, go);
  r.append(el('h2', '', '이번 샷 분석'), msgs, form);
  const down = () => {
    msgs.scrollTop = msgs.scrollHeight;
  };
  async function turn(text, first) {
    const c = (ctl = new AbortController());
    go.disabled = true;
    msgs.querySelectorAll('.err-box').forEach(x => x.remove());
    talk.push({ role: 'user', text });
    const mine = el('div', 'msg me');
    mine.append(el('p', '', text));
    if (!first || !d.main) msgs.append(mine);
    let top = null,
      map = msgs.querySelector('.scan');
    if (first) {
      if (map) map.remove();
      map = scan(d);
      msgs.append(map);
    }
    const live = el('div', 'msg'),
      typed = el('div'),
      wait = el('p', 'think', 'Claude가 생각하는 중'),
      write = writer(typed),
      slot = '<div class="plan wait"><div><span>다음 샷</span><b>–</b></div></div>',
      put = t => {
        const h = card(t, { rows, move: slot });
        if (h) typed.innerHTML = h;
        else write(split(t).text);
      };
    typed.id = 'typed';
    wait.id = 'look';
    live.setAttribute('aria-live', 'polite');
    live.append(wait, typed);
    msgs.append(live);
    down();
    const begun = () => {
      if (wait.isConnected) {
        wait.remove();
        if (map) map.classList.add('read');
      }
    };
    try {
      const a = await ask(talk, data, c.signal, t => {
        if (c !== ctl || !t) return;
        const end = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 80;
        begun();
        put(t);
        if (end) down();
      });
      if (c !== ctl) return;
      begun();
      put(a.text);
      typed.removeAttribute('id');
      talk.push({ role: 'assistant', text: a.text, change: a.change, keep: a.keep });
      // 까닭을 더 물은 답이면 앞서 드린 카드의 제안이 그대로 살아 있다
      const full = !!split(a.text).head,
        same0 = given && !full && (!a.change || JSON.stringify(a.change) === JSON.stringify(given.change)),
        g = same0 ? given : a;
      if (full) given = a;
      const c1 = g.change,
        f = c1 && c1.field !== 'prep' && FIELDS[c1.field],
        from = f ? d[NOW[c1.field]] : null,
        keep = g.keep || (f && from === c1.value),
        move = c1 && !keep,
        box = el('div', 'plan'),
        say = el('div'),
        big = el('b', move && f ? '' : 'text'),
        link = el('a', 'btn main', move ? '다음 샷에 적용' : '앱에 남기기');
      if (move && f) {
        big.append(f[0] + ' ');
        if (from != null) big.append(el('s', '', from + f[1]), ' → ');
        big.append(c1.value + f[1]);
      } else big.textContent = move ? c1.value : keep ? '그대로 한 번 더' : '이번에는 바꿀 값이 없어요';
      say.append(el('span', '', move ? `다음 샷에 바꿀 한 가지${f ? '' : ' · 퍽 준비'}` : '다음 샷'), big);
      if (keep)
        say.append(
          el(
            'span',
            '',
            [`분쇄도 ${d.grind}`, d.dose && d.out && `${d.dose}g → ${Math.round(d.out)}g`, d.time && `${Math.round(d.time)}초`]
              .filter(Boolean)
              .join(' · '),
          ),
        );
      link.href = APP + answerHash(`${g.text}\n${tagLine(g.change, g.keep)}`);
      link.target = '_blank';
      link.rel = 'noopener';
      box.append(say, link);
      // 단추는 늘 가장 새 답에 하나만 둔다
      msgs.querySelectorAll('.plan .btn').forEach(x => x.remove());
      const hole = typed.querySelector('.plan.wait');
      if (hole) hole.replaceWith(box);
      else msgs.append(box);
      top = full && live;
    } catch (e) {
      if (c !== ctl) return;
      talk.pop();
      live.remove();
      mine.remove();
      if (map) map.classList.add('read');
      const box = el('div', 'msg err-box'),
        p = el(
          'p',
          'err',
          e.code === 'none'
            ? '이 창에서 Claude를 쓸 수 없어요. 사용을 허용했는지 확인하고 다시 눌러 주세요.'
            : e.code
              ? e.message
              : 'Claude에 연결하지 못했어요.',
        ),
        again = el('button', 'btn', '다시 묻기');
      p.setAttribute('role', 'alert');
      again.onclick = () => turn(text, first);
      box.append(p, again);
      msgs.append(box);
    }
    go.disabled = false;
    down();
    if (top && top.offsetTop - 8 < msgs.scrollTop) msgs.scrollTop = top.offsetTop - 8; // 창이 낮아도 결론부터 보인다
  }
  form.onsubmit = e => {
    e.preventDefault();
    const t = ta.value.trim();
    if (!t || go.disabled) return;
    ta.value = '';
    turn(t);
  };
  turn(d.q, true);
}
export const shotIn = decode;
