// 앱(블루투스가 되는 브라우저)과 claude.ai 안의 코치 창을 주소로 잇는다.
// 앱 → 코치 창: #q-…  질문과 기록   /   코치 창 → 앱: #set-…  답
// claude.ai는 영문, 숫자, 줄표로만 된 # 이름을 페이지에 전해 주므로 그 글자만 쓴다. # 뒤는 서버로 전송되지 않는다.
import { ask, FIELDS } from './ai.js';
export const APP = 'https://wlstjdqor-eng.github.io/flair-shot-notes/';
export const COACH = 'https://claude.ai/artifact/6ni8ntqL3vyDd4qnYuHxpr';

const enc = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/=+$/, '').replace(/\+/g, '-A').replace(/\//g, '-B'); };
const dec = t => Uint8Array.from(atob(t.replace(/-A/g, '+').replace(/-B/g, '/')), c => c.charCodeAt(0));
const through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
const plain = x => 'p' + enc(new TextEncoder().encode(x));
export async function pack(text) {
  try { return 'z' + enc(await through(new TextEncoder().encode(text), new CompressionStream('deflate-raw'))); } catch { return plain(text); }
}
async function unpack(t) {
  let b = dec(t.slice(1)); if (t[0] === 'z') b = await through(b, new DecompressionStream('deflate-raw'));
  return new TextDecoder('utf-8', { fatal: true }).decode(b);
}
// data는 미리 줄여 두고(시간이 걸림) 질문은 누르는 순간 붙인다. 그래야 새 창이 막히지 않는다
export const questionHash = (packed, data, q, look) => `#q-${packed || plain(data)}--${plain(JSON.stringify({ q, look }))}`;
export async function readQuestion(text) {
  const m = String(text || '').match(/#q-([\w-]+?)--([\w-]+)/); if (!m) return null;
  try { const { q, look } = JSON.parse(await unpack(m[2])), data = await unpack(m[1]); return typeof q === 'string' && q.trim() ? { q: q.slice(0, 2000), look: String(look || '기록').slice(0, 80), data: data.slice(0, 30000) } : null; } catch { return null; }
}
export const answerHash = raw => '#set-' + plain(raw);
export async function readAnswer(hash) { const m = String(hash || '').match(/^#set-([\w-]+)$/); if (!m) return null; try { return await unpack(m[1]); } catch { return ''; } }

/* 코치 창 화면. claude.ai 안에서만 쓴다 */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const tagLine = c => (c ? `[적용] ${c.field === 'prep' ? '퍽 준비' : FIELDS[c.field][0]}=${c.value}` : '[적용] 없음');
let ctl = null;
function shell() {
  if (ctl) ctl.abort(); ctl = null;
  let r = document.getElementById('relay'); if (!r) { r = el('div'); r.id = 'relay'; document.body.append(r); }
  document.body.classList.add('relay'); r.textContent = ''; return r;
}
export const leave = () => { if (ctl) ctl.abort(); document.body.classList.remove('relay'); const r = document.getElementById('relay'); if (r) r.remove(); };

// 질문 없이 열렸을 때
export function waitQuestion(tour) {
  const r = shell(), box = el('div', 'hello'), ta = el('textarea'); r.classList.add('wait');
  ta.id = 'relay-paste'; ta.rows = 2; ta.placeholder = '여기를 길게 눌러 붙여넣기'; ta.setAttribute('aria-label', '앱에서 보낸 질문');
  const err = el('p', 'err'); err.setAttribute('role', 'alert');
  ta.oninput = async () => { const x = ta.value; if (!x.trim()) return; const q = await readQuestion(x); if (q) start(q); else err.textContent = '앱에서 복사된 질문이 아니에요. 앱에서 다시 물어보기를 눌러 주세요.'; };
  const b = el('button', 'link', '예시 기록으로 둘러보기'); b.onclick = () => { leave(); tour(); };
  box.append(el('h3', '', '앱에서 물어보면 여기서 답해요'), el('p', 'mute', '앱에서 눌러 왔는데 이 화면이 보인다면 질문이 넘어오지 못한 거예요. 아래 칸에 붙여 넣으면 바로 답해요.'), ta, err, b); r.append(box);
}

export function start({ q, data, look }) {
  const r = shell(), msgs = el('div', 'msgs'), form = el('form'), ta = el('textarea'), go = el('button', 'btn', '더 물어보기'), talk = []; r.classList.remove('wait');
  msgs.setAttribute('aria-live', 'polite'); ta.id = 'relay-ask'; ta.rows = 1; ta.placeholder = '궁금한 점을 더 적어도 돼요'; ta.setAttribute('aria-label', '더 물어보기'); go.type = 'submit';
  form.append(ta, go); r.append(el('h2', '', '코치'), msgs, form);
  const down = () => { msgs.scrollTop = msgs.scrollHeight; };
  async function turn(text) {
    const c = ctl = new AbortController(); go.disabled = true;
    msgs.querySelectorAll('.sug,.link').forEach(x => x.remove());
    talk.push({ role: 'user', text }); const mine = el('div', 'msg me'); mine.append(el('p', '', text));
    const live = el('div', 'msg live'), typed = el('p'), wait = el('p', 'mute', `${look} 읽고 생각하는 중`); typed.id = 'typed'; wait.id = 'look'; live.append(typed, wait); msgs.append(mine, live); down();
    try {
      const a = await ask(talk, data, c.signal, t => { if (c !== ctl) return; const end = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 80; typed.textContent = t; if (t) wait.remove(); if (end) down(); });
      if (c !== ctl) return;
      talk.push({ role: 'assistant', text: a.text }); typed.textContent = a.text; wait.remove(); live.classList.remove('live');
      const card = el('div', 'sug'), say = el('div'), link = el('a', 'btn main', a.change ? '다음 샷에 적용' : '앱에 남기기');
      const f = a.change && a.change.field !== 'prep' && FIELDS[a.change.field];
      say.append(el('b', '', a.change ? (f ? f[0] : '퍽 준비') : '이번에는 바꿀 값이 없어요'), el('span', '', a.change ? `${a.change.value}${f ? f[1] : ''}` : '답만 앱의 코치 화면에 남겨요'));
      link.href = APP + answerHash(`${a.text}\n${tagLine(a.change)}`); link.target = '_blank'; link.rel = 'noopener'; card.append(say, link);
      const cp = el('button', 'link', '답 복사'); cp.onclick = async () => { try { await navigator.clipboard.writeText(`${a.text}\n${tagLine(a.change)}`); cp.textContent = '복사했어요'; } catch { cp.textContent = '글을 길게 눌러 복사해 주세요'; } };
      live.append(card, cp);
    } catch (e) {
      if (c !== ctl) return; talk.pop(); live.remove(); mine.remove();
      const box = el('div', 'msg'), p = el('p', 'err', e.code === 'none' ? '이 창에서 Claude를 쓸 수 없어요. 사용을 허용했는지 확인하고 다시 눌러 주세요.' : e.code ? e.message : 'Claude에 연결하지 못했어요.'), again = el('button', 'btn', '다시 묻기');
      p.setAttribute('role', 'alert'); again.onclick = () => { box.remove(); turn(text); }; box.append(p, again); msgs.append(box);
    }
    go.disabled = false; down();
  }
  form.onsubmit = e => { e.preventDefault(); const t = ta.value.trim(); if (!t || go.disabled) return; ta.value = ''; turn(t); };
  turn(q);
}
