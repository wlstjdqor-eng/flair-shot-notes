import { Gear, supported, CMD } from './ble.js';
import { Beat } from './beat.js';
import { Zero } from './zero.js';
import { Follow, grounds, nearest } from './follow.js';
import { Recorder } from './record.js';
import { Trace } from './trace.js';
import { RECIPES, guideP, phase, analyze, measure, advise, aimed, diff, simulator } from './coach.js';
import { mount, spark, at } from './chart.js';
import { ask, context, parsePasted, embedded, toRecord } from './ai.js';
import { NOTES, ASKS, WORDS, encode } from './code.js';
import { ORIGINS, OTHER, groupBeans, guessOrigin } from './beans.js';
import { COACH, shotIn, readAnswer, welcome, start as startRelay } from './relay.js';
import { db, load, save, broken, changed as storeChanged, peek, dump, restore, keepRaw, uid, localDate } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toString()), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const by = (list, id) => list.find(x => x.id === id);
const dots = list => list.filter(Boolean).join('\u00a0· '); // 줄이 바뀌어도 점이 줄 앞에 오지 않는다
const opts = (list, val) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const real = s => !s.example && !s.demo;
load();
// 화면이 바뀔 때 [가로, 세로]만큼 떨어진 곳에서 살짝 밀려 들어온다. 움직임을 줄여 달라고 설정했으면 그대로 바꾼다
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const glide = (el, x = 0, y = 0, ms = 240, from = 0) => { if (el && el.animate && !calm.matches) el.animate([{ opacity: from, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
document.addEventListener('touchstart', () => {}, { passive: true }); // 사파리는 이 줄이 있어야 누르는 동안의 모양을 보여 준다
const look = () => { const v = db.settings.look; if (v === 'light' || v === 'dark') document.documentElement.dataset.look = v; else delete document.documentElement.dataset.look; };
look();
const gear = new Gear(() => { if (view === 'gear') renderGear(true); strip(); });
let view = 'brew', shotId = null, cursor = null, filter = { bean: '', good: false }, undo = null, detail = null;

// 기록이 바뀔 때마다 rev가 오른다. 0.1초마다 그리는 화면에서 같은 계산을 되풀이하지 않게 한다
let rev = 0; const memo = new Map();
const once = (key, f) => { if (memo.rev !== rev) { memo.clear(); memo.rev = rev; } if (!memo.has(key)) memo.set(key, f()); return memo.get(key); };
function persist() { rev++; clearTimeout(persist.t); persist.t = 0; const x = save(); if (!x) toast('저장하지 못했어요. 설정에서 백업해 주세요.'); else if (x === 'thin') toast('저장 공간이 차서 오래된 샷의 곡선을 간단하게 줄였어요.'); }
// 글자를 적는 동안에는 손을 멈췄을 때 한 번만 저장한다
const persistSoon = () => { rev++; clearTimeout(persist.t); persist.t = setTimeout(persist, 500); };
const flush = () => { if (persist.t) persist(); };
function toast(text, act, label = '되돌리기') {
  const t = $('toast'), off = () => { clearTimeout(toast.t); t.hidden = true; }; t.textContent = text; t.hidden = false;
  if (act) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { off(); act(); }; t.append(b); }
  clearTimeout(toast.t); toast.t = setTimeout(off, act ? 7000 : 4500);
}
const beanName = id => (by(db.beans, id) || { name: '원두 미지정' }).name;
const basketOf = id => by(db.baskets, id) || { name: '–' };
const grinderOf = id => by(db.grinders, id) || db.grinders[0];
const same = (a, b) => a.beanId === b.beanId && a.basketId === b.basketId && a.grinderId === b.grinderId;
// 실제로 내린 샷이 생기면 예시와 시연은 보이지 않는다
const shown = () => once('shown', () => { const mine = db.shots.filter(real); return mine.length ? mine : db.shots; });
const byNew = (a, b) => b.at - a.at;
const latest = () => once('latest', () => [...shown()].sort(byNew));
const refShot = (su = db.setup) => once(`ref ${su.beanId} ${su.basketId}`, () => {
  const list = shown(), set = by(list, db.refs[su.beanId + '|' + su.basketId]); if (set) return set;
  const c = list.filter(s => s.setup.beanId === su.beanId && s.setup.basketId === su.basketId && s.taste && s.taste.overall >= 4 && !s.demo);
  return c.sort((a, b) => b.taste.overall - a.taste.overall || b.at - a.at)[0] || null;
});
const historyOf = s => db.shots.filter(h => h.at < s.at && same(h.setup, s.setup) && real(h) === real(s)).sort((a, b) => b.at - a.at);
// 오늘, 어제, 그 밖에는 날짜. 오래된 것만 연도를 붙인다
const dateOf = ms => { const d = new Date(ms); return `${Date.now() - ms > 300 * 864e5 ? d.getFullYear() + '년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일`; };
const dayName = ms => { const d = Math.round((new Date(localDate() + 'T00:00') - new Date(localDate(ms) + 'T00:00')) / 864e5); return d === 0 ? '오늘' : d === 1 ? '어제' : dateOf(ms); };
const clock = ms => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const when = ms => `${dayName(ms)} ${clock(ms)}`;
const roastAge = b => { if (!b || !b.roast) return null; const d = Math.round((new Date(localDate() + 'T00:00') - new Date(b.roast + 'T00:00')) / 864e5); return isNaN(d) ? null : d; };

/* ───── 추출 ───── */
const live = mount($('live'));
const rec = new Recorder(); // 추출 한 번을 적는 계산. 지금 상태는 rec.mode
const run = { sim: null, isSim: false, follow: false, cue: null, panel: false };
// 받은 신호를 그대로 남긴다. out: 방금 끝난 추출. 있으면 다음 것부터 새로 모은다
const trace = new Trace(), keepTrace = out => { keepRaw(trace.read({ v: BUILD, use: flow.use, quick: db.settings.quick, auto: !!db.settings.auto, goal: db.setup.recipe.yield, ...(out && { endT: out.endT, finalW: out.finalW }) })); if (out) trace.clear(); };
const now = () => performance.now() / 1000;
// 아이패드에서는 화면을 만진 순간에만 소리를 켤 수 있고, 다른 앱에 다녀오면 다시 잠긴다. 만질 때마다 깨워 둔다
let audio = null;
function wakeAudio() {
  if (!db.settings.beep) return;
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch { /* 소리 없이 진행 */ }
}
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, wakeAudio, { capture: true, passive: true });
function beep(f = 880, n = 1) {
  if (!db.settings.beep) return; wakeAudio(); if (!audio) return;
  const play = () => { try { for (let i = 0; i < n; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.18; o.frequency.value = f; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.15); } } catch { /* 소리 없이 진행 */ } };
  if (audio.state === 'running') return play();
  const at = now(); audio.resume().then(() => { if (now() - at < 0.4) play(); }).catch(() => {}); // 잠겨 있던 동안의 알림은 나중에 몰아서 울리지 않는다
}
// 저울을 따라가는 순서. 끄면 예전처럼 직접 준비를 누른다
// 신호가 잠깐 끊긴 동안에는 화면을 바꾸지 않고 기다린다
const following = () => db.settings.follow !== false && (gear.live('scale') || (gear.scale.status !== 'off' && Date.now() - gear.scale.last < 15000));
const guided = () => db.settings.follow === false; // 목표 곡선으로 안내할지, 하는 대로 따라 적을지
// 내 포터필터와 컵. 포터필터의 basketId는 무게를 잴 때 끼워 둔 바스켓(빈 글자면 바스켓을 뺀 무게)
function kit() {
  const k = db.kit = db.kit || {};
  if (!Array.isArray(k.pf)) { const old = k.pf || {}; k.pf = db.baskets.map(b => ({ id: b.id, name: '', basketId: b.id, g: old[b.id] || null })); k.v = 1; }
  if (k.v !== 2) { k.pf.forEach((p, i) => { if (!p.g) p.basketId = ''; if (['', '가변직경 포터필터', '일반 포터필터'].includes(p.name)) p.name = `포터필터 ${i + 1}`; }); k.v = 2; }
  k.cups = k.cups || []; return k;
}
const listOf = key => (key === 'baskets' ? db.baskets : kit()[key]);
// 포터필터와 바스켓을 어떻게 짝지어도 빈 무게를 알 수 있게 모든 조합을 만든다
function combos() {
  const w = id => (basketOf(id).g > 0 ? basketOf(id).g : null), all = [];
  for (const p of kit().pf) for (const b of db.baskets) {
    const g = !(p.g > 0) ? null : p.basketId === b.id ? p.g : w(b.id) == null || (p.basketId && w(p.basketId) == null) ? null : p.g - (p.basketId ? w(p.basketId) : 0) + w(b.id);
    all.push({ id: p.id + '|' + b.id, name: `${p.name} + ${b.name}`, pfName: p.name, basketId: b.id, g: g && r1(g) });
  }
  return all;
}
const flow = new Follow(); const flowUse = () => (flow.use = { dose: db.settings.seqDose !== false, pf: db.settings.seqPf !== false, pfs: combos(), pfAll: combos().every(c => c.g), cups: kit().cups });
flowUse(); flow.reset();
let got = {};
const passed = []; // 저장하지 않기로 한 컵의 무게. 앱을 다시 열 때까지 묻지 않는다
// 목표 도징은 실제로 잰 무게와 따로 둔다. 갈면서 줄어든 양이 다음 목표에 쌓이지 않게
const aimDose = () => db.setup.aim ?? db.setup.dose;
const weighed = g => { db.setup.aim = aimDose(); db.setup.dose = g; };
const undose = () => { const su = db.setup; if (su.aim != null) { su.dose = su.aim; delete su.aim; } };
function usePf(m) {
  const su = db.setup, pf = by(combos(), m.id); got.grounds = m.g; got.pfId = m.id; weighed(m.g); db.settings.pfId = m.id;
  if (pf && pf.basketId !== su.basketId) { su.basketId = pf.basketId; if (!basketOf(pf.basketId).convex) su.paper = false; toast(`${basketOf(pf.basketId).name} 바스켓으로 바꿨어요. 분쇄도를 확인하세요.`); }
}
// 올라간 컵이 저장된 컵인지. 처음 보는 무게면 묻는다
function know() { const c = flow.drink(flow.glass); got.cup = c && c.id; got.ask = !c && flow.sure() != null && !passed.some(g => Math.abs(g - flow.glass) <= 2); }
function onFlow(ev) {
  used = now(); const su = db.setup;
  if (ev.type === 'step') beep(660);
  if (ev.type === 'tare') { beep(660); got = {}; tare(); }
  if (ev.type === 'beans') { got = { beans: ev.g }; weighed(ev.g); if (!ev.fix) beep(880); persist(); renderSetup(); }
  if (ev.beans != null && got.beans == null) { got.beans = ev.beans; if (got.grounds == null) weighed(ev.beans); } // 빈 도징 컵을 다시 올렸다 내린 사이에 지워진 것
  if (ev.type === 'pf' && (ev.more || ev.fix) && got.grounds != null) { // 커피를 더 담거나 덜어 냈을 때만. 퍽스크린이나 탬퍼를 얹은 무게는 무시한다
    const slight = ev.fix && Math.abs(ev.total - got.pf) <= 5, m = grounds(ev.total, slight ? combos() : combos().filter(c => c.id === got.pfId), got.pfId, got.beans, aimDose()); if (m.g == null || m.g === got.grounds) return;
    got.pf = ev.total; got.alts = slight ? m.alts : null; usePf(m); persist(); renderSetup(); return;
  }
  if (ev.type === 'pf') {
    const all = combos(), mine = all.filter(p => p.basketId === su.basketId), cur = by(mine, db.settings.pfId) || mine[0];
    const m = grounds(ev.total, all, cur && cur.id, got.beans, aimDose()); Object.assign(got, { pf: ev.total, grounds: m.g, off: m.off, alts: m.alts, pfId: null }); if (!ev.fix) beep(880);
    if (m.g != null) usePf(m);
    persist(); renderSetup();
  }
  if (ev.type === 'glass') { know(); run.follow = true; arm(false); }
}

// 기기를 쓰는 동안에는 화면이 꺼지지 않게 한다. 꺼지면 연결도 끊긴다. 10분 동안 아무 일이 없으면 놓아 준다
let lock = null, asked = 0, used = -1e9;
async function stayOn() {
  const want = !document.hidden && (rec.mode !== 'idle' || (anyLive() && now() - used < 600));
  if (!want) { const l = lock; lock = null; if (l) l.release().catch(() => {}); return; }
  if (lock || now() < asked) return;
  asked = now() + 10; // 거절되면 10초 뒤에 다시 청한다
  try { const l = lock = await navigator.wakeLock.request('screen'); asked = 0; l.addEventListener('release', () => { if (lock === l) lock = null; }); } catch { /* 지원하지 않거나 저전력 모드 */ }
}
addEventListener('pointerdown', () => (used = now()), { capture: true, passive: true });

// 저울 눈금에서 앱의 0을 뺀 무게
const zero = new Zero(db.settings.quick === true), beat = new Beat(), net = s => (s.w == null ? s : { ...s, w: zero.w }); let link = null;
const tare = () => { zero.set(); if (zero.expect(now())) { trace.tap('tare'); gear.tare(); } };
function readNow() { return run.sim ? run.now || { p: 0, f: 0, w: 0 } : net(gear.read()); }
const anyLive = () => gear.live('scale') || gear.live('em');

function arm(sim) {
  beep(660); used = now(); run.isSim = !!sim; run.sim = null; rec.ready(now());
  if (sim) { const k = Math.max(0.6, Math.min(1.7, db.setup.grinderId === 'domus' ? 1 + (4.8 - db.setup.grind) * 0.5 : 1)); rec.past = []; run.sim = simulator(db.setup.recipe, { seed: 1 + Math.floor(Math.random() * 9999), k, channelAt: Math.random() < 0.3 ? 18 : 0 }); run.now = { p: 0, f: 0, w: 0 }; run.simAt = now() + 1.6; }
  else tare();
  strip(); drawLive();
}
function started() { if ($('dlg').open && ['cup-name', 'advice'].includes($('dlg-form').dataset.kind)) $('dlg').close(); got.ask = false; run.cue = null; }
// 그만두기. 레버를 누르고 있어도 곧바로 다시 시작하지 않는다
function cancel() { if (run.follow) { run.follow = false; flow.waitGlass(); } if (run.sim) rec.past = []; run.sim = null; run.cue = null; rec.drop(); strip(); drawLive(); }
function stop() {
  if (!rec.worth) { cancel(); return toast('너무 짧아서 기록하지 않았어요.'); }
  rec.stop(now(), undefined, true); beep(520); strip();
}
// 추출이 끝났다. 준비 없이 시작됐고 커피도 나오지 않았으면 청소한 것으로 보고 남길지 묻는다
function finish() {
  const out = rec.result(), { recipe, changed, aim, ...setup } = db.setup; if (!run.isSim) keepTrace(out); if (aim != null && aim !== setup.dose) setup.aim = aim;
  const m = run.isSim ? {} : Object.fromEntries(Object.entries({ beans: got.beans, grounds: got.grounds, pf: got.pf, pfName: (by(combos(), got.pfId) || {}).pfName, glass: flow.sure(), cup: (by(kit().cups, got.cup) || {}).name }).filter(([, x]) => x != null));
  const shot = { id: uid(), at: Date.now(), setup, recipe: { ...recipe }, planned: changed ? { title: changed.title, detail: changed.detail, adviceId: changed.adviceId } : null, data: out.data, endT: out.endT, finalW: out.finalW, taste: { notes: [], memo: '' }, ...(Object.keys(m).length ? { measured: m } : {}), ...(run.isSim ? { demo: true } : {}) };
  const { worth } = rec, rinse = rec.origin === 'idle' && rec.data.w.some(w => w != null) && !(out.finalW >= 5);
  const keep = () => { if (!shot.demo) { flow.reset(true); got = {}; } db.setup.changed = null; undose(); talkId = null; db.shots.unshift(shot); persist(); location.hash = '#shot/' + shot.id; };
  if (!run.isSim && worth && out.drip != null) db.settings.drip = r1(db.settings.drip * 0.6 + out.drip * 0.4); // 레버를 푼 뒤 더 떨어지는 양을 배운다
  cancel(); if (!worth) return; if (rinse) return toast('커피가 나오지 않아 기록하지 않았어요.', keep, '기록하기');
  keep();
}

// 저울이 보낸 값 하나로 앱의 0을 맞추고 순서를 따라간다. 추출을 기다리다가 컵이 바뀌었으면 true
function weigh(t, x) {
  const w = x == null ? null : zero.feed(t, x, flow.empty); if (zero.moved) { zero.moved = false; flow.relink(); } if (zero.rough) { zero.rough = false; flow.unsure(t); } flow.late = zero.lost(t);
  if (rec.mode === 'idle' && following()) { const ev = view === 'brew' && !$('dlg').open ? flow.feed(t, w) : void flow.idle(t, w); if (ev) onFlow(ev); return false; }
  const ev = run.follow && rec.mode === 'ready' ? flow.watch(t, w) : null; if (!ev) return false;
  if (ev.type !== 'glass') { const { step } = flow; cancel(); flow.go(step); } if (ev.type !== 'gone') onFlow(ev); return true;
}
let last = now(), turn = 0, toldMiss = false;
function tick() {
  const t = now(), dt = Math.min(0.5, t - last); last = t;
  if (run.sim && (rec.mode === 'run' || rec.mode === 'settle' || (rec.mode === 'ready' && t > run.simAt))) for (let left = dt; left > 0.001; left -= 0.05) run.now = run.sim(Math.min(0.05, left));
  if (++turn % 10 === 0) { stayOn(); if (!document.hidden) { gear.pulse(); if (turn % 100 === 0) gear.look(); } }
  if (link !== gear.scale.since) { link = gear.scale.since; zero.relink(); beat.reset(); trace.tap('relink'); }
  const fresh = gear.read(800), beats = beat.take(t, gear.fetch()); let moved = false; for (const [at, x] of fresh.w == null ? [[t, null]] : beats) moved = weigh(at, x) || moved;
  const s = readNow(); if (s.p > 0.5) used = t;
  if (zero.quick !== (db.settings.quick === true)) { db.settings.quick = zero.quick; persist(); } // 저울이 영점 명령에 어떻게 답하는지 배워 둔다
  if (zero.missed && !toldMiss) { toldMiss = true; toast('저울을 일반 무게 모드로 바꿔 주세요. 영점은 앱이 대신 맞췄어요.'); }
  if (!run.sim && anyLive()) trace.add(t, fresh, rec.mode !== 'idle' ? rec.mode : !following() ? 'idle' : (view === 'brew' ? '' : '-') + flow.step, beats);
  if (moved) return strip();
  const r = db.setup.recipe, raw = run.sim ? s : { ...net(fresh), old: t - beat.got };
  const ev = rec.feed(t, raw, { auto: db.settings.auto || run.isSim, goal: r.yield }); // 신호가 끊기면 화면에는 잠깐 남겨 두지만 옛 값을 적지는 않는다
  if (ev === 'caught') { run.isSim = false; if (following() && flow.begun()) { if (flow.pf == null) delete got.pf; know(); } rec.begin(t); if (view !== 'brew') location.hash = '#brew'; } // 준비를 안 했어도 레버를 내리면 적는다
  if (ev === 'caught' || ev === 'start') started();
  if (ev === 'more' || ev === 'false') run.cue = null;
  if (ev === 'stop') beep(520);
  if (ev === 'done') return finish();
  if (rec.mode === 'run') {
    const ph = guided() ? phase(r, rec.sec(t)) : rec.doing(s), left = rec.left(s, r.yield, db.settings.drip);
    const cue = run.cue === 'now' || (left != null && left <= 0) ? 'now' : left != null && left <= 6 && ph === 'hold' ? 'soon' : ph; // 한 번 풀라고 했으면 말을 바꾸지 않는다
    if (cue !== run.cue) { if (run.cue && (guided() || cue === 'now' || cue === 'soon')) beep(cue === 'now' ? 1175 : 880, cue === 'now' ? 3 : 1); if (cue === 'now') rec.mark(s); run.cue = cue; }
  }
  if (view === 'brew') { strip(); drawLive(); }
  if (view === 'gear') liveGear();
}

function seq() {
  const el = $('seq'), on = rec.mode === 'idle' && following(); el.hidden = !on; if (!on) return;
  const st = flow.step, list = [], ord = { cup: 0, beans: 0, pf: 1, lift: 1, glass: 2, off: -1 }, now = ord[st];
  if (flow.use.dose) list.push([0, '원두', got.beans != null ? got.beans.toFixed(1) + 'g' : '']);
  if (flow.use.pf) list.push([1, '담긴 커피', got.grounds != null ? got.grounds.toFixed(1) + 'g' : got.pf ? '올림' : '']);
  list.push([2, '컵', ''], [3, '추출', '']);
  const h = list.map(([i, n, v]) => `<li class="${i === now ? 'on' : i < now || v ? 'ok' : ''}"${i === now ? ' aria-current="step"' : ''}><span>${n}</span>${v ? `<b>${v}</b>` : ''}</li>`).join('');
  if (el.dataset.v !== h) { el.innerHTML = h; el.dataset.v = h; }
}
const GEARS = '<button class="btn icon" data-act="panel" aria-label="샷 설정"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17.500 7H20M4 17h2.500M11 17h9"/><circle cx="15.200" cy="7" r="2.300"/><circle cx="8.800" cy="17" r="2.300"/></svg></button>';
function flowText() {
  const st = flow.step, skip = '<button class="btn" data-act="seq-skip">건너뛰기</button>', re = '<button class="btn" data-act="seq-reset">처음부터</button>';
  if (!gear.live('scale')) return ['저울을 다시 찾는 중', '<button class="btn" data-act="connect">저울 연결</button>'];
  if (st === 'off') return ['저울을 비워 주세요', skip];
  if (st === 'cup') return ['도징 컵을 올려 주세요', skip];
  if (st === 'beans') return ['원두를 담아 주세요', re + skip + GEARS];
  if (st === 'pf') return ['갈아서 포터필터를 올려 주세요', re + skip + GEARS];
  const swap = (got.alts || []).map(a => by(combos(), a.id)).filter(Boolean);
  if (st === 'lift') return ['포터필터를 끼워 주세요', re + swap.map(x => `<button class="btn" data-act="pf-swap" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('') + GEARS];
  return ['추출할 컵을 올려 주세요', re + '<button class="btn" data-act="arm">건너뛰기</button>' + GEARS];
}
// 다음 샷에서 바꾸기로 한 것을, 그 값을 정하는 순간에 다시 보여 준다
const WHERE = { beans: ['dose'], pf: ['grind', 'note'], glass: ['water', 'preheat'], ready: ['piP', 'piT', 'ramp', 'holdP', 'endP', 'yield'] };
const planAt = st => { const c = db.setup.changed; return c && (c.keys || []).some(k => (WHERE[st] || []).includes(k)) ? (c.adviceId ? '코치 제안 · ' : '') + c.detail : ''; };
// 준비하는 동안에는 지금 필요한 숫자 하나만 크게 보여 준다
function oneNow() {
  const su = db.setup, st = flow.step, L = Math.max(0, flow.net()), g = L.toFixed(1), plan = planAt(st);
  if (st === 'beans') { const want = aimDose(), d = r1(want - r1(L)); return { name: '원두', v: g, u: 'g', fill: L / want, note: L < 1 ? plan || `목표 ${want}g` : Math.abs(d) <= 0.2 ? '딱 맞아요' : d > 0 ? `${d.toFixed(1)}g 더` : `${(-d).toFixed(1)}g 많아요` }; }
  if (st === 'pf') { const old = lastOf(su); return { name: '분쇄도', v: su.grind, key: 'grind', by: grinderOf(su.grinderId).step < 1 ? 0.1 : 1, note: plan || (old && old.setup.grind !== su.grind ? `지난번 ${old.setup.grind}` : '') }; }
  if (st === 'lift') {
    const pf = by(combos(), got.pfId), loss = got.beans != null && got.grounds != null ? r1(got.beans - got.grounds) : 0;
    if (got.grounds == null) return { name: '포터필터', v: (got.pf || L).toFixed(1), u: 'g', note: got.off != null ? '등록한 무게와 달라 원두 무게로 기록해요' : '설정에서 빈 무게를 재 두면 담긴 양도 나와요' };
    return { name: '담긴 커피', v: got.grounds.toFixed(1), u: 'g', note: [pf && pf.name, loss >= 0.3 && `${loss.toFixed(1)}g 줄었어요`].filter(Boolean).join(' · ') };
  }
  if (st === 'glass') return { name: '물 온도', v: su.water, u: '℃', key: 'water', by: 1, note: plan || (L > 2 ? `저울 ${g}g` : '') };
  return { name: '저울', v: g, u: 'g' };
}
const put = (n, v) => { if (n.dataset.v !== v) { n.innerHTML = v; n.dataset.v = v; } };
const meter = (n, x) => { n.hidden = x == null; if (x != null) n.firstElementChild.style.width = Math.round(Math.min(1, Math.max(0, x)) * 1000) / 10 + '%'; };
// 이번 샷과 견줄 샷. 정해 둔 기준 샷이 없으면 같은 원두와 바스켓으로 내린 지난 샷
const rival = () => { const r = refShot(), s = r || lastOf(db.setup); return s && { s, name: r ? '기준 샷' : '지난 샷' }; };
const score = T => (T && T.overall != null ? `${T.overall}점` : '');
// 쉬는 화면은 지난 샷, 준비하는 화면은 숫자 하나와 견줄 곡선, 추출하는 화면은 세 숫자와 곡선
function faces() {
  const idle = rec.mode === 'idle', ready = idle && following(), early = ['off', 'cup'].includes(flow.step);
  if (!ready || early) run.panel = false;
  document.body.classList.toggle('focus', ready && !early && !run.panel);
  $('one').hidden = !ready; $('last').hidden = !idle || ready; $('nums').hidden = $('live').hidden = idle;
  const g = ready ? rival() : null, el = $('echo'); el.hidden = !g;
  if (g && el.dataset.v !== g.s.id + rev) { el.dataset.v = g.s.id + rev; el.innerHTML = `<p><b>${g.name}</b>${esc([`분쇄도 ${g.s.setup.grind}`, `${Math.round(g.s.endT)}초`, g.s.finalW != null && `${n1(g.s.finalW)}g`, score(g.s.taste)].filter(Boolean).join(' · '))}</p>${spark(g.s.data, g.s.endT, 'wide')}`; }
  if (ready) {
    const o = oneNow(), was = $('one-name').dataset.v; if (was && was !== o.name) glide($('one'), 0, 16, 300); put($('one-name'), o.name); put($('one-num'), esc(o.v) + (o.u ? `<small>${o.u}</small>` : '')); put($('one-note'), esc(o.note || '')); meter($('one-meter'), o.fill);
    for (const [id, k] of [['one-less', -1], ['one-more', 1]]) { const b = $(id); b.hidden = !o.key; if (o.key) { b.dataset.for = 's-' + o.key; b.dataset.step = k * o.by; } }
  } else if (idle) {
    const x = latest()[0], el = $('last'), key = x ? x.id + rev : ''; if (el.dataset.v === key) return; el.dataset.v = key;
    const f = (k, v, u = '') => `<div><dt>${k}</dt><dd>${v}<small>${u}</small></dd></div>`, T = x && x.taste || {};
    el.innerHTML = x ? `<a href="#shot/${esc(x.id)}"><p><b>${x.example ? '예시 샷' : '지난 샷'}</b><span>${when(x.at)}</span></p>${spark(x.data, x.endT, 'big')}<dl class="facts">${f('시간', n1(x.endT), '초')}${f('추출량', n1(x.finalW), 'g')}${f('분쇄도', esc(x.setup.grind))}${f('맛', T.overall != null ? T.overall : '–', T.overall != null ? '점' : ' 평가 전')}</dl></a>` : '';
  } else {
    const s = readNow(), w = rec.have(s), y = db.setup.recipe.yield, no = '<i>–</i>';
    put($('n-t'), Math.max(0, rec.sec(now())).toFixed(1) + '<small>초</small>'); put($('n-p'), s.p == null ? no : s.p.toFixed(1) + '<small>바</small>');
    put($('n-w'), w == null ? no : Math.max(0, w).toFixed(1) + `<small>/ ${y}g</small>`); meter($('n-meter'), w == null ? null : w / y);
  }
}
const lowBattery = () => [['scale', '저울'], ['em', '압력계']].filter(([r]) => gear.live(r) && gear[r].battery > 0 && gear[r].battery <= 15).map(([r, n]) => `${n} 배터리 ${gear[r].battery}%`).join(' · ');
function strip() {
  seq();
  const el = $('strip'), m = rec.mode, r = db.setup.recipe, s = readNow(), w = rec.have(s), e = m === 'run' ? rec.sec(now()) : 0;
  let say = '준비하기', sub = '', acts = '';
  if (m === 'idle') {
    sub = lowBattery() || (following() && ['beans', 'pf'].includes(flow.step) && db.setup.beanId ? beanName(db.setup.beanId) : '');
    if (following()) { [say, acts] = flowText(); if (!gear.live('em')) acts = '<button class="btn main" data-act="connect">압력계 연결</button>' + acts; }
    else if (anyLive()) {
      const miss = !gear.live('em') ? 'em' : !gear.live('scale') ? 'scale' : '', name = miss === 'em' ? '압력계' : '저울'; say = !miss ? '빈 컵을 올려 주세요' : gear[miss].status === 'retry' ? `${name}를 다시 찾는 중`.replace('저울를', '저울을') : `${name}도 연결하세요`;
      acts = miss ? `<button class="btn" data-act="arm">없이 준비</button><button class="btn main" data-act="connect">${name} 연결</button>` : '<button class="btn main" data-act="arm">준비</button>';
    } else if (gear.scale.status === 'retry' || gear.em.status === 'retry') { say = '기기를 다시 찾는 중'; acts = '<button class="btn" data-act="connect">기기 연결</button>'; }
    else { say = '기기를 연결하세요'; acts = (db.shots.some(real) ? '' : '<button class="btn" data-act="sim">시연 샷</button>') + '<button class="btn main" data-act="connect">기기 연결</button>'; }
  } else if (m === 'ready') {
    const cup = run.follow && by(kit().cups, got.cup), auto = run.isSim || (db.settings.auto && gear.live('em')); say = run.follow ? '물을 채우고 레버를 내리세요' : '레버를 내리세요';
    sub = [cup && cup.name, run.follow && `물 ${db.setup.water}℃`, planAt('ready')].filter(Boolean).join(' · '); acts = '<button class="btn" data-act="cancel">취소</button>' + (auto ? '' : '<button class="btn main" data-act="start">시작</button>');
    // 저장된 컵과 무게가 다르면 묻는다. 답하지 않고 레버를 내려도 그대로 추출된다
    if (run.follow && got.ask) { say = '처음 보는 컵이에요'; sub = `${flow.glass.toFixed(0)}g`; acts = '<button class="btn" data-act="cup-pass">그냥 추출</button><button class="btn main" data-act="cup-save">컵 추가</button>'; }
  }
  else if (m === 'run') {
    const c = run.cue, left = r.yield - (w || 0);
    if (!guided()) {
      say = { now: '지금 레버 풀기', soon: '곧 풀 준비', pi: '적시는 중', ramp: '가압 중' }[c] || '추출 중'; if (w == null) sub = '원하는 양이 되면 레버를 푸세요';
    }
    else if (c === 'pi') { say = `적시기 ${Math.max(0, Math.ceil(r.piT - e))}`; sub = `${r.piP}바로 가볍게 유지`; }
    else if (c === 'ramp') { say = `천천히 ${r.holdP}바까지`; sub = `${r.ramp}초에 걸쳐 올리기`; }
    else if (c === 'now') say = '지금 레버 풀기';
    else if (c === 'soon') { say = '곧 풀 준비'; sub = `${left.toFixed(0)}g 남음`; }
    else { say = r.endP < r.holdP ? `${guideP(r, e).toFixed(1)}바로 서서히 풀기` : `${r.holdP}바 유지`; sub = w == null ? '원하는 양이 되면 레버를 푸세요' : `${left.toFixed(0)}g 남음`; }
    if (guided() && s.p != null && e > 2 && c !== 'now') { const g = s.p - guideP(r, e); if (g > 0.7) sub = '조금 풀기 · ' + sub; else if (g < -0.7) sub = '조금 더 누르기 · ' + sub; }
    acts = '<button class="btn main" data-act="stop">정지</button>';
  } else { say = '마지막 방울 받는 중'; }
  const on = m !== 'idle', word = say.replace(/[\d.]+/g, ''); if (document.body.classList.contains('running') !== on) glide(document.querySelector('.stage'), 0, 0, 320); else if (strip.word !== word) glide($('say'), 0, 6, 200); strip.word = word;
  document.body.classList.toggle('running', on); el.classList.toggle('now', m === 'run' && run.cue === 'now');
  put($('say'), esc(say)); put($('sub'), esc(sub)); put($('acts'), acts); faces();
}
function drawLive() {
  if (view !== 'brew' || rec.mode === 'idle') return;
  const r = db.setup.recipe, s = readNow(), d = rec.data, g = db.settings.ghost ? rival() : null, e = d && d.t.length ? d.t[d.t.length - 1] : 0;
  live.draw({ data: d, live: true, ghost: g && g.s.data, ghostName: g && g.name, guide: guided() ? t => guideP(r, t) : null, guideEnd: r.total, target: r.yield, xMax: Math.max(40, Math.ceil((e + 4) / 10) * 10) });
  live.value('p', s.p, !guided() ? '' : `목표 <b>${(rec.mode === 'run' ? guideP(r, rec.sec(now())) : r.holdP).toFixed(1)}</b>바`);
  live.value('f', s.f);
}

const stepper = (id, label, val, step, unit = '', cls = 'line') => `<div class="${cls}"><label for="${id}">${label}${unit ? ` (${unit})` : ''}</label><div class="step"><button type="button" data-step="${-step}" data-for="${id}" aria-label="${label} 줄이기">−</button><input id="${id}" data-set="${id.slice(2)}" type="number" inputmode="decimal" step="any" value="${esc(val)}"><button type="button" data-step="${step}" data-for="${id}" aria-label="${label} 늘리기">+</button></div></div>`;
const pickRow = (key, label, list, val) => `<div class="line"><label for="s-${key}">${label}</label><select id="s-${key}" data-set="${key}">${opts(list, val)}</select></div>`;
const lastOf = su => once(`last ${su.beanId} ${su.basketId} ${su.grinderId}`, () => db.shots.filter(s => same(s.setup, su) && !s.demo).sort(byNew)[0] || null);
// 처음 쓰는 조합의 시작 분쇄도. 가변직경은 일반보다 두 단계 굵게 잡는다(추정치)
function startGrind(su) {
  const l = lastOf(su); if (l) return l.setup.grind;
  const g = grinderOf(su.grinderId), cx = b => !!basketOf(b).convex, two = 2 * g.step * (g.finer === 'up' ? -1 : 1);
  const o = db.shots.find(s => !s.demo && s.setup.beanId === su.beanId && s.setup.grinderId === su.grinderId), base = o ? o.setup.grind : su.grinderId === 'domus' ? 4.8 : 10;
  return r2(base + (cx(su.basketId) - (o ? cx(o.setup.basketId) : 0)) * two);
}
let openRecipe = false, openMore = false;
// 다른 원두가 생기면 예시 원두는 목록에서 뺀다
const myBeans = () => db.beans.filter(b => !b.example || db.beans.length === 1 || b.id === db.setup.beanId || db.shots.some(s => real(s) && s.setup.beanId === b.id));
const lastUse = id => once('use ' + id, () => Math.max(0, ...db.shots.filter(s => s.setup.beanId === id && real(s)).map(s => s.at)));
const grouped = () => once('beans', () => groupBeans(myBeans(), lastUse));
function beanOpts(val, more = []) {
  const { groups, done } = grouped(), now = done.filter(b => b.id === val), list = now.length ? [...groups, { name: '다 마심', beans: now }] : groups;
  const one = g => opts(g.beans.map(b => [b.id, b.name]), val), none = by(db.beans, val) ? '' : val || '';
  return (list.length > 1 ? list.map(g => `<optgroup label="${esc(g.name)}">${one(g)}</optgroup>`) : list.map(one)).join('') + opts([[none, '원두 미지정'], ...more], val);
}
function grindTip() {
  const su = db.setup, last = lastOf(su);
  return su.grinderId === 'domus' && su.grind > 10 ? '에스프레소에는 너무 굵어요' : !last && basketOf(su.basketId).convex ? '처음 쓰는 조합이라 추정치예요' : last && last.setup.grind !== su.grind ? `지난번 ${last.setup.grind}` : '';
}
function renderSetup() {
  const su = db.setup, r = su.recipe, g = grinderOf(su.grinderId), b = basketOf(su.basketId), age = roastAge(by(db.beans, su.beanId));
  $('setup').innerHTML = `
  ${su.changed ? `<div class="changed"><div>${su.changed.adviceId ? '<small>코치 제안 적용 중</small>' : ''}${esc(su.changed.title)}<small>${esc(su.changed.detail || '')}</small></div>${su.changed.undo ? '<button type="button" data-act="drop-change">적용 안 함</button>' : ''}</div>` : ''}
  <div class="bean-pick${beanName(su.beanId).length > 13 ? ' long' : ''}"><select id="s-beanId" data-set="beanId" aria-label="원두">${beanOpts(su.beanId, [['+', '새 원두 추가…']])}</select>${age != null && age >= 0 ? `<p class="tip">로스팅 ${age}일째${age < 7 ? ' · 아직 거칠 수 있어요' : ''}</p>` : ''}</div>
  ${stepper('s-grind', '분쇄도', su.grind, g.step < 1 ? 0.1 : 1, '', 'dial')}
  <p class="tip mid" id="grind-tip">${esc(grindTip())}</p>
  <div class="lines">${stepper('s-dose', '도징', su.dose, 0.1, 'g')}${stepper('s-yield', '추출량', r.yield, 1, 'g')}${stepper('s-water', '물 온도', su.water, 1, '℃')}</div>
  <details id="more"${openMore ? ' open' : ''}><summary><span>더 보기<small>${esc([b.name, `예열 ${su.preheat}`, r.name].join(' · '))}</small></span></summary><div class="lines">
  ${pickRow('basketId', '바스켓', db.baskets.map(x => [x.id, x.name]), su.basketId)}
  ${b.convex ? `<label class="check">32mm 종이필터<input type="checkbox" id="s-paper" data-set="paper"${su.paper ? ' checked' : ''}></label>` : ''}
  ${pickRow('preheat', '예열', [[3, '3단계'], [2, '2단계'], [1, '1단계']], su.preheat)}
  ${pickRow('grinderId', '그라인더', db.grinders.map(x => [x.id, x.name]), su.grinderId)}
  ${pickRow('recipe', '레시피', [...(by(db.recipes, r.id) ? [] : [[r.id || '', r.name || '지금 설정']]), ...db.recipes.map(x => [x.id, x.name])], r.id || '')}
  <label class="check">기준 샷 겹쳐 보기<input type="checkbox" id="s-ghost" data-set="ghost"${db.settings.ghost ? ' checked' : ''}></label></div>
  <details id="rec"${openRecipe ? ' open' : ''}><summary>압력 곡선</summary>
  ${stepper('r-piP', '적시기 압력', r.piP, 0.5, '바')}${stepper('r-piT', '적시기 시간', r.piT, 1, '초')}${stepper('r-ramp', '가압 시간', r.ramp, 1, '초')}${stepper('r-holdP', '유지 압력', r.holdP, 0.5, '바')}${stepper('r-endP', '끝 압력', r.endP, 0.5, '바')}${stepper('r-total', '예상 시간', r.total, 1, '초')}
  <div class="acts2"><button type="button" class="link" data-act="save-recipe">새 레시피로 저장</button>${by(db.recipes, r.id) && !by(RECIPES, r.id) ? '<button type="button" class="link" data-act="del-recipe">이 레시피 삭제</button>' : ''}</div></details></details>
  ${(db.advice || []).length ? `<button type="button" class="btn coach-list" data-act="advice">코치 내역<span>${db.advice.length}</span></button>` : ''}`;
  $('rec').addEventListener('toggle', e => (openRecipe = e.target.open)); $('more').addEventListener('toggle', e => (openMore = e.target.open));
}
const LIMIT = { grind: [0, 200], dose: [5, 30], water: [80, 100], yield: [10, 100], piP: [0, 6], piT: [0, 40], ramp: [1, 30], holdP: [1, 12], endP: [0, 12], total: [10, 90] };
function setSetup(key, el) {
  const su = db.setup, lim = LIMIT[key];
  if (lim) { // 숫자는 그 칸만 고친다. 누르고 있는 버튼이 새로 그려져 사라지지 않게
    const at = ['grind', 'dose', 'water'].includes(key) ? su : su.recipe, v = parseFloat(el.value);
    if (isFinite(v)) { at[key] = r2(Math.min(lim[1], Math.max(lim[0], v))); if (key === 'dose') delete su.aim; }
    el.value = at[key]; if (held) persistSoon(); else persist(); $('grind-tip').textContent = grindTip();
    if (view === 'brew') { strip(); drawLive(); } return;
  }
  if (key === 'ghost') db.settings.ghost = el.checked;
  else if (key === 'paper') su.paper = el.checked;
  else if (key === 'recipe') { const x = by(db.recipes, el.value); if (x) su.recipe = { ...x }; }
  else if (key === 'preheat') su.preheat = +el.value;
  else if (key === 'beanId' && el.value === '+') { renderSetup(); return editBean(); }
  else {
    su[key] = el.value;
    if (['beanId', 'basketId', 'grinderId'].includes(key)) { su.grind = startGrind(su); su.changed = null; if (!basketOf(su.basketId).convex) su.paper = false; }
  }
  persist(); renderSetup(); if (view === 'brew') { strip(); drawLive(); }
}
// − + 단추. 누르고 있으면 계속 바뀐다
const bump = b => { const i = $(b.dataset.for); if (!i) return; i.value = r2((parseFloat(i.value) || 0) + +b.dataset.step); setSetup(i.dataset.set, i); };
let hold = 0, held = false;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-step]'); clearTimeout(hold); held = false; if (!b || e.button) return;
  const go = () => { if (!b.isConnected || b.hidden) return; held = true; bump(b); hold = setTimeout(go, 90); }; hold = setTimeout(go, 450);
});
for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => clearTimeout(hold));

/* ───── 기록 ───── */
const BAL = ['찌르는 신맛', '살짝 심', '딱 좋음', '살짝 씀', '씀'], BODY = ['묽음', '살짝 묽음', '적당', '살짝 진함', '진함'], SPURT = ['없음', '조금', '많음'];

const tasteWord = T => (!T || T.overall == null && T.balance == null ? '평가 전' : [T.balance != null && BAL[T.balance + 2], T.spurt ? '물총 ' + SPURT[T.spurt] : ''].filter(Boolean).join(' · ') || '–');
const refKey = s => s.setup.beanId + '|' + s.setup.basketId;
const isRef = s => (refShot(s.setup) || {}).id === s.id;
const tags = s => [s.example && '<span class="tag">예시</span>', s.demo && '<span class="tag">시연</span>', isRef(s) && '<span class="tag ref">기준 샷</span>'].filter(Boolean).join('');
let picked = null, most = 60; // 편집 중이면 고른 샷들. most: 한 번에 보여 줄 샷 수
// 분쇄도마다 맛이 어땠는지 한눈에. 그라인더와 바스켓이 다르면 눈금을 견줄 수 없어 가장 최근 조합만 모은다
function tasteMap(list) {
  const rated = list.filter(s => s.taste && s.taste.balance != null && s.taste.overall != null); if (!rated.length) return '';
  const { grinderId, basketId } = rated[0].setup, use = rated.filter(s => s.setup.grinderId === grinderId && s.setup.basketId === basketId), g = grinderOf(grinderId);
  const cols = [...new Set(use.map(s => s.setup.grind))].slice(0, 8).sort((a, b) => a - b); if (use.length < 3 || cols.length < 2) return '';
  const avg = l => l.reduce((n, s) => n + s.taste.overall, 0) / l.length, of = x => use.filter(s => s.setup.grind === x);
  const best = [...cols].sort((a, b) => avg(of(b)) - avg(of(a)) || of(b).length - of(a).length)[0], fine = g.finer !== 'up';
  const cell = (x, y) => { const l = of(x).filter(s => s.taste.balance === y); return `<div>${l.length ? `<a href="#shot/${esc(l[0].id)}" class="${avg(l) >= 4 ? 'good' : ''}" aria-label="분쇄도 ${esc(x)}, ${BAL[y + 2]}, ${n1(avg(l))}점, ${l.length}번">${n1(avg(l))}</a>` : ''}</div>`; };
  return `<section class="map"><p><b>분쇄도 ${esc(best)}에서 가장 좋았어요</b><span>${esc(basketOf(basketId).name)}</span></p><div class="grid" style="--n:${cols.length}">
    ${[-2, -1, 0, 1, 2].map(y => `<div class="r${y === 0 ? ' mid' : ''}"><span>${{ '-2': '신맛', 0: '딱 좋음', 2: '쓴맛' }[y] || ''}</span>${cols.map(x => cell(x, y)).join('')}</div>`).join('')}
    <div class="r foot"><span></span>${cols.map((x, i) => `<div>${i === 0 ? `<small>${fine ? '곱게' : '굵게'}</small>` : i === cols.length - 1 ? `<small>${fine ? '굵게' : '곱게'}</small>` : ''}<b>${esc(x)}</b></div>`).join('')}</div></div></section>`;
}
// 기록 화면에 보이는 샷. 원두나 점수로 걸러 볼 수 있다
const usedBeans = () => once('usedBeans', () => { const seen = [...new Set(latest().map(s => s.setup.beanId))]; return seen.map(id => by(db.beans, id)).filter(Boolean); });
const logBean = () => latest().filter(s => !filter.bean || s.setup.beanId === filter.bean), logList = () => logBean().filter(s => !filter.good || (s.taste && s.taste.overall >= 4));
function renderLog() {
  const pool = latest(), used = usedBeans(), chips = used.length > 1 || pool.length > 6; if (!chips || !used.some(b => b.id === filter.bean)) filter.bean = ''; if (!chips) filter.good = false;
  const list = logList(), page = list.slice(0, most), many = k => new Set(pool.map(s => s.setup[k])).size > 1, baskets = many('basketId'), grinders = many('grinderId');
  const chip = (id, name, on) => `<button type="button" data-act="f-log" data-id="${esc(id)}" aria-pressed="${on}">${esc(name)}</button>`;
  const item = s => { const u = s.setup, T = s.taste || {}; return `<li><a href="#shot/${esc(s.id)}" data-id="${esc(s.id)}"${picked ? ` role="checkbox" aria-checked="${picked.has(s.id)}"` : ''}>${picked ? '<i class="tick"></i>' : ''}${spark(s.data, s.endT)}<div><b>분쇄도 ${esc(u.grind)}</b>${tags(s)}<span>${esc([clock(s.at), baskets && basketOf(u.basketId).name, grinders && grinderOf(u.grinderId).name].filter(Boolean).join(' · '))}</span></div><div class="num">${Math.round(s.endT)}초 · ${n1(s.finalW)}g</div><div>${esc(tasteWord(T))}</div><div class="score" aria-label="총점">${T.overall != null ? T.overall : '–'}</div></a></li>`; };
  // 날짜와 원두로 묶는다. 원두를 하나만 쓰거나 골라 볼 때는 이름을 되풀이하지 않는다
  let html = '', day = null, bean = null;
  for (const s of page) {
    const d = dayName(s.at), b = s.setup.beanId, name = used.length > 1 && !filter.bean ? beanName(b) : '';
    if (d !== day || (name && b !== bean)) { html += `${html ? '</ul>' : ''}<h3 class="day">${d !== day ? `<b>${d}</b>` : ''}${name ? `<span>${esc(name)}</span>` : ''}</h3><ul class="shots${picked ? ' picking' : ''}">`; day = d; bean = b; }
    html += item(s);
  }
  $('view-log').innerHTML = `<div class="top"><h2>${picked ? (picked.size ? `${picked.size}개 선택` : '지울 샷을 고르세요') : '기록'}</h2>${picked ? `<button class="btn" data-act="pick-all">${picked.size === page.length ? '선택 해제' : '모두 선택'}</button><button class="btn danger" data-act="pick-del"${picked.size ? '' : ' disabled'}>삭제</button><button class="btn main" data-act="pick">완료</button>` : pool.length ? '<button class="btn" data-act="pick">편집</button>' : ''}</div>
  ${picked ? '' : `${chips ? `<div class="chips filters">${chip('good', '4점 이상', filter.good)}${used.length > 1 ? used.map(b => chip(b.id, b.name, filter.bean === b.id)).join('') : ''}</div>` : ''}${dueText()}${filter.bean || used.length === 1 ? tasteMap(logBean()) : ''}`}
  ${html ? `${html}</ul>` : `<div class="empty"><h3>${pool.length ? '맞는 샷이 없어요' : '아직 기록이 없어요'}</h3>${pool.length ? '' : '<a class="btn main" href="#brew">추출하러 가기</a>'}</div>`}
  ${list.length > page.length ? '<button class="btn more" data-act="more-log">이전 샷 더 보기</button>' : ''}`;
}
// 지운 샷은 잠시 되돌릴 수 있다
function dropShots(ids) {
  const old = db.shots.slice(); db.shots = db.shots.filter(s => !ids.has(s.id)); persist();
  toast(ids.size > 1 ? `샷 ${ids.size}개를 삭제했어요.` : '샷을 삭제했어요.', () => { const now = new Set(db.shots.map(s => s.id)); db.shots = [...db.shots, ...old.filter(s => ids.has(s.id) && !now.has(s.id))].sort((a, b) => b.at - a.at); persist(); route(); });
}

// 저울과 압력계가 적은, 내가 실제로 한 추출
function didRow(s) {
  const d = measure(s), m = s.measured || {}; if (!d && !m.beans && !m.glass) return '';
  const parts = [m.beans && `원두 ${n1(m.beans)}g`, m.grounds && `담긴 커피 ${n1(m.grounds)}g`, m.pfName, m.cup, d && (d.piT ? `${n1(d.piP)}바로 ${d.piT}초 적시기` : '적시기 없음'), d && `${d.ramp}초 동안 가압`, d && `${n1(d.holdP)}바 유지`, d && Math.abs(d.endP - d.holdP) >= 0.5 && `끝 ${n1(d.endP)}바`];
  return `<div class="did"><p>${esc(dots(parts))}</p><div class="acts2">${m.glass && !m.cup ? `<button class="btn" data-act="name-cup">컵 이름 붙이기</button>` : ''}${d ? '<button class="btn" data-act="use-did">이 추출을 레시피로</button>' : ''}</div></div>`;
}
let openDeep = false, openTaste = false;
function renderShot() {
  const s = by(db.shots, shotId); if (!s) { location.hash = '#log'; return; }
  const v = $('view-shot'), a = analyze(s), prev = historyOf(s)[0], ch = diff(prev, s), T = s.taste, ref = isRef(s);
  const near = logList(), row = near.includes(s) ? near : latest(), at0 = row.indexOf(s), jump = (x, name, d) => `<button class="back" data-act="jump" data-id="${x ? esc(x.id) : ''}" aria-label="${name}"${x ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const fact = (k, val, u = '') => `<div><dt>${k}</dt><dd>${val}<small>${u}</small></dd></div>`;
  const rows = []; for (let t = 0; t <= s.endT + 0.1; t += 5) rows.push(`<tr><td>${t}초</td>${['p', 'f', 'w'].map(k => `<td>${n1(at(s.data, k, t))}</td>`).join('')}</tr>`);
  const seen = v.dataset.id === s.id ? ['.left', '.right'].map(q => (v.querySelector(q) || {}).scrollTop || 0) : [0, 0], top0 = v.dataset.id === s.id ? v.scrollTop : 0; v.dataset.id = s.id;
  const seg = (key, names, base, big) => `<div class="seg${big ? ' big' : ''}">${names.map((n, i) => `<button type="button" data-taste="${key}" data-v="${i + base}" aria-pressed="${T[key] === i + base}">${n}</button>`).join('')}</div>`;
  v.innerHTML = `<div class="left">
    <div class="top"><a class="back" href="#log" aria-label="기록으로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><div class="name"><h2>${esc(beanName(s.setup.beanId))}</h2><p class="mute">${when(s.at)}${tags(s)}</p></div>${at0 < 0 ? '' : jump(row[at0 - 1], '더 최근 샷', 'M5 15l7-7 7 7') + jump(row[at0 + 1], '더 이전 샷', 'M5 9l7 7 7-7')}<button class="back" data-act="del-shot" aria-label="샷 삭제"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.200 11v5M13.800 11v5"/></svg></button></div>
    <dl class="facts">${fact('시간', n1(s.endT), '초')}${fact('추출량', n1(s.finalW), 'g' + (a.ratio ? ` · 1:${a.ratio.toFixed(1)}` : ''))}${a.firstDrop != null && a.hasP ? fact('첫 방울', n1(a.firstDrop), '초') : ''}${fact('분쇄도', esc(s.setup.grind), ' ' + esc(grinderOf(s.setup.grinderId).name))}<button class="link fix" data-act="fix-shot">고치기</button></dl>
    <div class="plots" id="detail"></div>
    <label class="hide" aria-label="그래프 시점"><input type="range" id="scrub" min="0" max="${s.endT}" step="0.2" value="${s.endT}"></label>
    ${ch.length ? `<p class="mute">지난 샷과 다른 점 · ${esc(ch.join(', '))}</p>` : ''}
    <details id="deep"${openDeep ? ' open' : ''}><summary>자세히</summary><div class="deep">${didRow(s)}${a.flags.length ? '<p class="tip">유량이 갑자기 빨라진 곳은 채널링일 수 있어요.</p>' : ''}
    <div class="acts2"><button class="btn" data-act="ref">${db.refs[refKey(s)] === s.id ? '기준 샷 해제' : '기준 샷으로 쓰기'}</button><button class="btn" data-act="again">이 설정으로 내리기</button></div>
    <div class="scroll"><table><thead><tr><th>시간</th><th>압력(바)</th><th>유량(g/초)</th><th>무게(g)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div></details>
  </div>
  <div class="right">
    ${s.finalW == null ? '<label>최종 추출량 (g)<input id="manual-w" type="number" inputmode="decimal" step="0.1"></label>' : ''}
    <fieldset><legend>총점</legend>${seg('overall', [1, 2, 3, 4, 5], 1, true)}</fieldset>
    <fieldset><legend>맛</legend>${seg('balance', BAL, -2)}</fieldset>
    <fieldset><legend>물총</legend>${seg('spurt', SPURT, 0)}</fieldset>
    <details id="taste-more"${openTaste || T.memo || (T.notes || []).length ? ' open' : ''}><summary>더 적기</summary><div class="deep">
    <fieldset><legend>향이 터지는 정도</legend>${seg('aroma', [1, 2, 3, 4, 5], 1, true)}</fieldset>
    <fieldset><legend>농도</legend>${seg('body', BODY, -2)}</fieldset>
    <div class="chips" role="group" aria-label="느껴진 맛">${NOTES.map(n => `<button type="button" data-note="${n}" aria-pressed="${(T.notes || []).includes(n)}">${n}</button>`).join('')}</div>
    <textarea id="memo" aria-label="메모" placeholder="메모">${esc(T.memo)}</textarea></div></details>
    <div class="ask-now"><div id="next"></div><button class="btn main" data-act="talk">Claude 분석 받기</button></div>
  </div>`;
  if (detail) detail.ro.disconnect();
  detail = mount($('detail')); detail.scrub(t => { cursor = t == null ? null : Math.min(t, s.endT); if (t != null) $('scrub').value = cursor; drawShot(); });
  $('scrub').oninput = e => { cursor = +e.target.value; drawShot(); };
  $('deep').addEventListener('toggle', e => (openDeep = e.target.open)); $('taste-more').addEventListener('toggle', e => (openTaste = e.target.open));
  $('memo').oninput = e => { T.memo = e.target.value; persistSoon(); };
  if ($('manual-w')) $('manual-w').onchange = e => { const x = parseFloat(e.target.value); if (x > 0) { s.finalW = x; persist(); renderShot(); } };
  drawShot(); renderNext(); ['.left', '.right'].forEach((q, i) => (v.querySelector(q).scrollTop = seen[i])); v.scrollTop = top0;
}
// 앱에서 바꾸는 걸 잊고 내린 샷을 나중에 바로잡는다
function fixShot() {
  const s = by(db.shots, shotId), u = s.setup, names = list => list.map(x => [x.id, x.name]);
  const num = (id, label, v) => `<label>${label}<input id="${id}" type="number" inputmode="decimal" step="any" value="${esc(v ?? '')}"></label>`, pick = (id, label, inner) => `<label>${label}<select id="${id}">${inner}</select></label>`;
  $('dlg-form').innerHTML = `<h3>기록 고치기</h3>${pick('x-beanId', '원두', beanOpts(u.beanId))}
    <div class="two">${num('x-grind', '분쇄도', u.grind)}${pick('x-grinderId', '그라인더', opts(names(db.grinders), u.grinderId))}${num('x-dose', '도징 (g)', u.dose)}${pick('x-basketId', '바스켓', opts(names(db.baskets), u.basketId))}${num('x-out', '추출량 (g)', s.finalW)}${num('x-water', '물 온도 (℃)', u.water)}</div>
    <div class="acts2"><button class="btn main" type="submit">저장</button><button class="btn" type="button" data-act="close">취소</button></div>`;
  $('dlg-form').dataset.kind = 'fix'; $('dlg').showModal();
}
function saveFix() {
  const s = by(db.shots, shotId); if (!s) return;
  const u = s.setup, old = { ...u }, num = (id, lo, hi) => { const v = parseFloat($(id).value); return v >= lo && v <= hi ? r2(v) : null; }, keys = ['beanId', 'grinderId', 'basketId', 'grind', 'water'];
  const next = { beanId: $('x-beanId').value, grinderId: $('x-grinderId').value, basketId: $('x-basketId').value, grind: num('x-grind', 0, 200) ?? u.grind, water: num('x-water', 80, 100) ?? u.water }, dose = num('x-dose', 5, 30), out = num('x-out', 1, 200);
  // 방금 내린 샷이면 다음 샷 설정도 함께 바로잡는다
  if (s === latest()[0] && keys.every(k => db.setup[k] === old[k])) Object.assign(db.setup, next, basketOf(next.basketId).convex ? {} : { paper: false });
  Object.assign(u, next, basketOf(next.basketId).convex ? {} : { paper: false }); if (dose != null && dose !== old.dose) { u.dose = dose; delete u.aim; } if (out != null) s.finalW = out;
  for (const k of Object.keys(db.refs)) if (db.refs[k] === s.id && k !== refKey(s)) delete db.refs[k];
}
function drawShot() {
  const s = by(db.shots, shotId), a = analyze(s), ref = refShot(s.setup), g = ref && ref.id !== s.id ? ref : historyOf(s)[0], c = cursor == null ? s.endT : cursor; // 기준 샷이 없으면 앞 샷과 견준다
  detail.draw({ data: s.data, ghost: g && g.data, ghostName: g === ref ? '기준 샷' : '지난 샷', guide: guided() ? t => guideP(s.recipe, t) : null, guideEnd: s.recipe.total, target: s.recipe.yield, xMax: Math.max(30, Math.ceil((Math.max(s.endT, g ? g.endT : 0) + 4) / 10) * 10), cursor, flags: a.flags });
  if (cursor == null) { detail.value('p', a.avgP ?? null, '평균'); detail.value('f', a.avgF ?? null, '평균'); detail.value('w', s.finalW, '최종'); }
  else for (const k of ['p', 'f', 'w']) detail.value(k, at(s.data, k, c), c.toFixed(1) + '초');
}
function renderNext() {
  const s = by(db.shots, shotId), x = advise(s, historyOf(s), grinderOf(s.setup.grinderId));
  $('next').innerHTML = x.wait ? '' : `<div class="next"><div><b>${esc(x.title)}</b>${x.detail ? `<span>${esc(x.detail)}</span>` : ''}</div><button class="btn" data-act="apply">적용</button></div>`;
}
function useShot(s, x, go = h => { location.hash = h; }) {
  if (x && x.id && db.setup.changed && db.setup.changed.adviceId === x.id) dropChange(); // 같은 제안을 다시 눌러도 처음 값으로 되돌릴 수 있게
  const ap = (x && x.apply) || {}, old = db.setup, { recipe, changed, aim, ...from } = s.setup; if (aim != null) from.dose = aim;
  const next = { ...from, ...(ap.setup || {}), recipe: { ...s.recipe, ...(ap.recipe || {}) } }, undo = [];
  for (const k of new Set([...Object.keys(old), ...Object.keys(next)])) if (!['recipe', 'changed', 'aim'].includes(k) && old[k] !== next[k]) undo.push(['', k, old[k], next[k]]);
  for (const k of new Set([...Object.keys(old.recipe), ...Object.keys(next.recipe)])) if (old.recipe[k] !== next.recipe[k]) undo.push(['recipe', k, old.recipe[k], next.recipe[k]]);
  db.setup = { ...next, changed: x && Object.keys(ap).length ? { title: x.title, detail: x.detail, adviceId: x.id, undo, keys: [...Object.keys(ap.setup || {}), ...Object.keys(ap.recipe || {}), ...(ap.note ? ['note'] : [])] } : null };
  persist(); if (view === 'brew') { renderSetup(); drawLive(); } go('#brew');
}
// 적용을 취소한다. 적용한 뒤 직접 고친 값은 그대로 둔다
function dropChange() {
  const su = db.setup;
  for (const [at, k, from, to] of (su.changed && su.changed.undo) || []) { const o = at ? su.recipe : su; if ((o[k] ?? null) !== (to ?? null)) continue; if (from == null) delete o[k]; else o[k] = from; }
  su.changed = null; persist(); renderSetup(); drawLive();
}
const setLine = a => { const u = { ...a.base.setup, ...(a.apply.setup || {}) }, r = { ...a.base.recipe, ...(a.apply.recipe || {}) }; return dots([`분쇄도 ${u.grind}`, `${aimed(u)}g → ${r.yield}g`, `${u.water}℃`, `예열 ${u.preheat}단계`, `적시기 ${r.piP}바 ${r.piT}초`, `유지 ${r.holdP}바`]); };
function openAdvice() {
  const list = db.advice || [], now = db.setup.changed && db.setup.changed.adviceId;
  $('dlg-form').dataset.kind = 'advice';
  $('dlg-form').innerHTML = `<h3>코치 내역</h3>${list.length ? `<div class="advs">${list.map((a, i) => {
    const got = db.shots.find(s => s.planned && s.planned.adviceId === a.id), u = a.base.setup;
    return `<article class="adv${a.id === now ? ' on' : ''}"><div><p class="tip">${esc(when(a.at))} · ${esc(beanName(u.beanId))}</p><h4>${esc(a.title)}</h4><p>${esc(a.detail)}</p></div>
      ${a.id === now ? '<button type="button" class="btn" data-act="drop-advice">적용 안 함</button>' : `<button type="button" class="btn${i || got ? '' : ' main'}" data-act="set-advice" data-id="${esc(a.id)}">${got ? '다시 적용' : '적용'}</button>`}
      ${got ? `<p class="tip wide">이대로 내린 샷 · ${esc(tasteWord(got.taste))}${got.taste && got.taste.overall != null ? ` · ${got.taste.overall}점` : ''}</p>` : ''}
      <details class="wide"><summary>조언 읽기</summary><p>${a.q ? `<span class="mute">“${esc(a.q)}”</span>\n` : ''}${esc(a.text)}</p><p class="tip">${esc(setLine(a))}</p></details></article>`; }).join('')}</div>` : '<p class="tip">아직 받은 조언이 없어요.</p>'}
    <div class="acts2">${list.length ? '' : '<button class="btn main" type="button" data-act="go-coach">코치에게 묻기</button>'}<button class="btn" type="button" data-act="close">닫기</button></div>`;
  if (!$('dlg').open) $('dlg').showModal();
}

/* ───── 원두 ───── */
// 한 줄에 원두 하나. 누르면 내린 샷과 버튼이 펼쳐진다
const openBeans = new Set(); let openDone = false;
const beanShots = id => once('shots ' + id, () => latest().filter(s => s.setup.beanId === id && !s.demo));
function beanRow(b) {
  const shots = beanShots(b.id), age = roastAge(b), best = shots.filter(s => s.taste && s.taste.overall != null).sort((x, y) => y.taste.overall - x.taste.overall || y.at - x.at)[0], open = openBeans.has(b.id);
  const sub = [b.roaster, !b.done && age != null && age >= 0 && `로스팅 ${age}일째`, b.cup].filter(Boolean).join(' · '), many = new Set(shots.map(s => s.setup.basketId)).size > 1, btn = (act, t, main) => `<button class="btn${main ? ' main' : ''}" data-act="${act}" data-id="${esc(b.id)}">${t}</button>`;
  return `<details class="bean" data-bean="${esc(b.id)}"${open ? ' open' : ''}><summary><div><h4>${esc(b.name)}${b.id === db.setup.beanId ? '<span class="tag ref">사용 중</span>' : ''}${b.example ? '<span class="tag">예시</span>' : ''}</h4>${sub ? `<p>${esc(sub)}</p>` : ''}</div><div class="num">${best ? `<b>분쇄도 ${esc(best.setup.grind)}</b><span>최고 ${best.taste.overall}점</span>` : ''}</div><div class="num">${shots.length ? `${shots.length}번` : ''}</div></summary>
    <div class="deep"><div class="acts2">${btn('use-bean', '이 원두로 추출', true)}${b.done ? '' : btn('pin-bean', b.pin ? '고정 해제' : '위에 고정')}${btn('done-bean', b.done ? '다시 꺼내기' : '다 마셨어요')}${btn('edit-bean', '수정')}</div>
    ${shots.length ? `<div class="scroll"><table><thead><tr><th>날짜</th><th>분쇄도</th>${many ? '<th>바스켓</th>' : ''}<th>결과</th><th>맛</th><th>총점</th></tr></thead><tbody>${shots.slice(0, 6).map(s => `<tr><td><a class="link" href="#shot/${esc(s.id)}">${esc(dayName(s.at))}</a></td><td>${esc(s.setup.grind)}</td>${many ? `<td>${esc(basketOf(s.setup.basketId).name)}</td>` : ''}<td>${Math.round(s.endT)}초 · ${n1(s.finalW)}g</td><td>${esc(tasteWord(s.taste))}</td><td>${s.taste && s.taste.overall != null ? s.taste.overall : '–'}</td></tr>`).join('')}</tbody></table></div>${shots.length > 6 ? `<button class="link" data-act="bean-log" data-id="${esc(b.id)}">샷 ${shots.length}개 모두 보기</button>` : ''}` : ''}</div></details>`;
}
function renderBeans() {
  const { groups, done } = grouped(), plain = groups.length === 1 && groups[0].name === OTHER;
  $('view-beans').innerHTML = `<div class="top"><h2>원두</h2><button class="btn main" data-act="add-bean">원두 추가</button></div>
  ${groups.map(g => `${plain ? '' : `<h3 class="day"><b>${esc(g.name)}</b></h3>`}<div class="beans">${g.beans.map(beanRow).join('')}</div>`).join('') || `<div class="empty"><h3>${done.length ? '지금 쓰는 원두가 없어요' : '쓰는 원두를 추가하세요'}</h3></div>`}
  ${done.length ? `<details class="gone" data-bean="+"${openDone ? ' open' : ''}><summary>다 마신 원두 ${done.length}</summary><div class="beans">${done.map(beanRow).join('')}</div></details>` : ''}`;
}
$('view-beans').addEventListener('toggle', e => { const id = e.target.dataset.bean; if (id === '+') openDone = e.target.open; else if (id) openBeans[e.target.open ? 'add' : 'delete'](id); }, true);
// 쓰던 원두가 빠지면 최근에 쓴 다른 원두로 옮긴다. 되돌릴 수 있게 옮기기 전의 설정을 돌려준다
function leaveBean(id) {
  const was = db.setup; if (was.beanId !== id) return was;
  const [b] = grouped().groups.flatMap(g => g.beans).filter(b => b.id !== id && !b.example).sort((a, b) => lastUse(b.id) - lastUse(a.id));
  db.setup = { ...was, beanId: b ? b.id : '', changed: null }; db.setup.grind = startGrind(db.setup); return was;
}
// 쇼핑몰 상품명을 그대로 붙여 넣으면 앞의 [로스터리]를 떼어 낸다
function splitName(name) {
  const m = name.match(/^\s*[[(【]([^\])】]+)[\])】]\s*(.+)$/); return m ? { name: m[2].trim(), roaster: m[1].trim() } : { name: name.trim(), roaster: '' };
}
function nameCup(x) {
  $('dlg-form').innerHTML = `<h3>컵 이름</h3><input id="cn" required aria-label="컵 이름" value="${esc(x.name)}"><div class="acts2"><button class="btn main" type="submit">저장</button></div>`;
  $('dlg-form').dataset.kind = 'cup-name'; $('dlg-form').dataset.id = x.id; $('dlg').showModal(); $('cn').select();
}
function editBean(id) {
  const b = by(db.beans, id) || { name: '', roaster: '', level: '중약배전', roast: '', cup: '' };
  $('dlg-form').innerHTML = `<h3>${id ? '원두 수정' : '원두 추가'}</h3><label>상품명<input id="b-name" required autocomplete="off" value="${esc(b.name)}"${id ? '' : ' placeholder="[로스터리] 원두 이름"'}></label><p class="tip" id="b-read"></p><label>로스팅한 날<input id="b-roast" type="date" max="${localDate()}" value="${esc(b.roast)}"></label>
    <details${id ? ' open' : ''}><summary>더 적기</summary><div class="deep"><div class="two"><label>로스터리<input id="b-roaster" value="${esc(b.roaster)}"></label><label>나라<select id="b-origin"></select></label></div><div class="two"><label>로스팅 정도<select id="b-level">${opts(['약배전', '중약배전', '중배전', '중강배전', '강배전'].map(x => [x, x]), b.level)}</select></label><label>컵노트<input id="b-cup" value="${esc(b.cup)}"></label></div></div></details>
    <div class="acts2"><button class="btn main" type="submit">저장</button><button class="btn" type="button" data-act="close">취소</button>${id ? '<button class="btn danger" type="button" data-act="del-bean">삭제</button>' : ''}</div>`;
  // 붙여 넣은 상품명에서 무엇을 읽었는지 바로 보여 준다
  const read = first => { const x = splitName($('b-name').value), o = guessOrigin(x.name), pick = first === true ? b.origin || '' : $('b-origin').value; $('b-read').textContent = id ? '' : [x.roaster, o].filter(Boolean).join(' · '); $('b-origin').innerHTML = opts([['', o ? `자동 (${o})` : '자동'], ...[...ORIGINS, OTHER].map(x => [x, x])], pick); };
  read(true); $('b-name').oninput = read;
  $('dlg-form').dataset.id = id || ''; $('dlg-form').dataset.kind = 'bean'; $('dlg').showModal();
}
$('dlg-form').addEventListener('submit', e => {
  e.preventDefault(); const f = $('dlg-form').dataset;
  if (f.kind === 'bean') {
    const x = splitName($('b-name').value), v = { name: x.name, roaster: $('b-roaster').value.trim() || x.roaster, level: $('b-level').value, roast: $('b-roast').value, cup: $('b-cup').value.trim(), origin: $('b-origin').value }; if (!v.name) return;
    const b = by(db.beans, f.id); if (b) Object.assign(b, v); else { const x = { id: uid(), at: Date.now(), ...v }; db.beans.unshift(x); openBeans.clear(); Object.assign(db.setup, { beanId: x.id, changed: null }); db.setup.grind = startGrind(db.setup); }
  } else if (f.kind === 'fix') saveFix();
  else if (f.kind === 'cup-name') {
    const x = by(kit().cups, f.id), name = $('cn').value.trim(); if (x && name) { x.name = name; persist(); }
  } else if (f.kind === 'cup') {
    const name = $('cn').value.trim(), s = by(db.shots, shotId); if (!name || !s) return; const c = { id: uid(), name, kind: 'drink', g: s.measured.glass }; kit().cups.push(c); flowUse();
    for (const x of db.shots) if (x.measured && x.measured.glass && !x.measured.cup && nearest([c], x.measured.glass)) x.measured.cup = name; // 같은 컵으로 내린 앞선 샷에도
  } else { const name = $('rn').value.trim(); if (!name) return; const r = { ...db.setup.recipe, id: uid(), name }; db.recipes.push(r); db.setup.recipe = { ...r }; }
  persist(); $('dlg').close(); route();
});

/* ───── 코치 ───── */
const QUICK = ASKS.slice(1, 5), PLAN = ASKS[5], HINT = '예: 끝이 시었어요';
let talkId = null, draft = '', busy = null, chatErr = '', noAI = false, typed = '';
const talkShot = () => by(db.shots, talkId) || latest()[0] || null;
function talkInfo() {
  const s = talkShot(), su = s ? s.setup : db.setup;
  return { focus: s, shots: latest(), bean: by(db.beans, su.beanId), grinder: grinderOf(su.grinderId), names: { bean: beanName, basket: id => basketOf(id).name, grinder: id => grinderOf(id).name } };
}
// 답이 써지기 전, 무엇을 읽고 있는지 보여 준다
const lookText = () => { const s = talkShot(), n = Math.min(12, latest().length); return `${s ? `${Math.round(s.endT)}초 추출 곡선` : '설정'}${n > 1 ? `과 최근 샷 ${n}개` : ''}를`.replace('곡선를', '곡선을').replace('설정를', '설정을'); };
function showTyped(t) {
  typed = t; const el = $('typed'), m = $('msgs'); if (view !== 'coach' || !el) return;
  const end = m.scrollHeight - m.scrollTop - m.clientHeight < 80; el.textContent = t; if (t && $('look')) $('look').remove(); if (end) m.scrollTop = m.scrollHeight;
}
// 어느 샷 이야기인지. 샷이 바뀔 때와 새로 분석을 받을 때 한 번 적는다
const about = s => { const T = s.taste || {}; return `<a class="about" href="#shot/${esc(s.id)}">${spark(s.data, s.endT)}<div><b>${esc(when(s.at))}</b><span>${esc([`분쇄도 ${s.setup.grind}`, T.balance != null && BAL[T.balance + 2], score(T)].filter(Boolean).join(' · '))}</span></div></a>`; };
const tried = id => db.shots.find(s => s.planned && s.planned.adviceId === id);
// 제안 한 장. 적용했는지, 그대로 내린 샷이 어땠는지까지 이어서 보여 준다
function sugCard(ad, newest) {
  const on = db.setup.changed && db.setup.changed.adviceId === ad.id, s = tried(ad.id);
  return `<div class="sug"><div><b>${esc(ad.title)}</b><span>${esc(ad.detail)}</span>${s ? `<a class="link" href="#shot/${esc(s.id)}">이대로 내린 샷 · ${esc([tasteWord(s.taste), score(s.taste)].filter(Boolean).join(' · '))}</a>` : ''}</div>${on ? '<button class="btn" data-act="drop-here">적용 안 함</button>' : `<button class="btn${newest && !s ? ' main' : ''}" data-act="set-advice" data-id="${esc(ad.id)}">${s ? '다시 적용' : '다음 샷에 적용'}</button>`}</div>`;
}
function renderCoach() {
  const s = talkShot(), on = !noAI && embedded(), chat = db.chat || (db.chat = []);
  const last = chat[chat.length - 1], waiting = !on && last && last.role === 'user', fresh = waiting && Date.now() - (last.at || 0) < 20 * 6e4, newest = (chat.findLast(m => m.adviceId) || {}).adviceId;
  let prev; const talk = chat.map(m => {
    const x = by(db.shots, m.shotId), mine = m.role === 'user', plain = mine && m.text === ASKS[0], head = x && (plain || m.shotId !== prev) ? about(x) : '', ad = m.adviceId && by(db.advice, m.adviceId); if (x) prev = m.shotId;
    return head + (plain && x ? '' : `<div class="msg${mine ? ' me' : ''}"><p>${esc(mine && m.text === PLAN ? '앞으로의 계획' : m.text)}</p>${ad ? sugCard(ad, m.adviceId === newest) : ''}</div>`);
  }).join('');
  $('view-coach').innerHTML = `<div class="talk">
    <div class="top"><h2>코치</h2>${chat.length ? '<button class="link" data-act="clear-chat">대화 지우기</button>' : ''}</div>
    <div class="msgs" id="msgs" aria-live="polite">${talk || `<div class="hello">${s ? `<a class="mini" href="#shot/${esc(s.id)}" aria-label="샷 자세히 보기">${spark(s.data, s.endT)}</a>` : ''}<h3>${s ? '이 샷은 어땠나요?' : '아직 내린 샷이 없어요'}</h3></div>`}
      ${waiting ? `<div class="wait"><p>${fresh ? '코치 창에서 답하고 있어요' : '답을 아직 가져오지 않았어요'}</p><button class="btn" data-act="ask-again">${fresh ? '코치 창 다시 열기' : '다시 묻기'}</button></div>` : ''}${busy ? `<div class="msg live"><p id="typed">${esc(typed)}</p>${typed ? '' : `<p class="mute" id="look">${esc(lookText())} 읽고 생각하는 중</p>`}</div>` : ''}${chatErr ? `<p class="err" role="alert">${esc(chatErr)}</p>` : ''}</div>
    <div class="ask">${s ? `<select id="talk-shot" aria-label="이야기할 샷">${opts(latest().slice(0, 30).map(x => [x.id, [when(x.at), beanName(x.setup.beanId)].join(' · ')]), s.id)}</select>` : ''}<div class="chips">${QUICK.map(q => `<button type="button" data-quick="${q}">${q}</button>`).join('')}<button type="button" data-act="plan">앞으로의 계획</button></div>
      <form id="ask-form"><textarea id="ask" rows="1"${on ? '' : ` maxlength="${WORDS}"`} aria-label="피드백" placeholder="${HINT}">${esc(draft)}</textarea>${canTalk() ? `<button class="btn mic" type="button" data-act="mic" aria-label="음성으로 입력" aria-pressed="${!!mic}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>` : ''}${busy ? '<button class="btn" type="button" data-act="stop-ask">멈추기</button>' : `<button class="btn main" type="submit">${on ? '보내기' : '분석 받기'}</button>`}</form></div>
  </div>`;
  $('ask').oninput = e => (draft = e.target.value);
  $('ask-form').onsubmit = e => { e.preventDefault(); send(draft); };
  if ($('talk-shot')) $('talk-shot').onchange = e => { talkId = e.target.value; renderCoach(); };
  const m = $('msgs'); m.scrollTop = m.scrollHeight;
}
const say = m => { db.chat.push({ at: Date.now(), ...m }); if (db.chat.length > 60) db.chat.splice(0, db.chat.length - 60); };
function addAnswer(r, s, q) {
  const a = toRecord(uid(), Date.now(), q || '', r, s || { setup: db.setup, recipe: db.setup.recipe });
  if (a) { db.advice = [a, ...(db.advice || [])].slice(0, 40); }
  say({ role: 'assistant', text: r.text, change: r.change, shotId: s && s.id, adviceId: a ? a.id : undefined });
}
function takeAnswer(raw) {
  try {
    const r = parsePasted(raw), chat = db.chat, q = chat[chat.length - 1], s = by(db.shots, q && q.shotId) || talkShot();
    addAnswer(r, s, q && q.role === 'user' ? q.text : ''); chatErr = ''; persist();
  } catch (e) { chatErr = e.message; }
  renderCoach();
}
// 음성 입력. 브라우저가 음성 인식을 막으면 아이패드 키보드의 받아쓰기를 쓴다.
let mic = null;
const Speech = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
// 아이패드에서는 사파리 말고는 음성 인식이 막혀 있다. 안 되는 곳에서는 버튼을 아예 보이지 않는다
const ios = /iPad|iPhone/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const canTalk = () => !!Speech && !embedded() && !db.settings.keyMic && !(ios && (navigator.bluetooth || !/Version\/[\d.]+.*Safari\//.test(navigator.userAgent)));
const stopMic = () => { if (mic) { const m = mic; mic = null; m.stop(); } };
function toggleMic() {
  if (mic) { stopMic(); return showMic(); }
  if (!canTalk()) return;
  const r = new Speech(), base = draft ? draft.trimEnd() + ' ' : '';
  r.lang = 'ko-KR'; r.interimResults = true; r.continuous = true;
  r.onresult = e => { if (mic !== r) return; draft = base + [...e.results].map(x => x[0].transcript).join(''); if ($('ask')) $('ask').value = draft; };
  r.onerror = e => { if (e.error === 'service-not-allowed' || e.error === 'language-not-supported') { db.settings.keyMic = true; persist(); draft = $('ask') ? $('ask').value : draft; mic = null; if (view === 'coach') renderCoach(); return toast('여기서는 음성 버튼을 쓸 수 없어 숨겼어요.'); } if (e.error !== 'aborted' && e.error !== 'no-speech') toast(e.error === 'not-allowed' ? '마이크 사용이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.' : '음성을 알아듣지 못했어요. 다시 눌러 주세요.'); };
  r.onend = () => { if (mic === r) { mic = null; showMic(); } };
  mic = r; showMic();
  try { r.start(); } catch { mic = null; showMic(); }
}
const showMic = () => { const b = document.querySelector('.mic'); if (b) b.setAttribute('aria-pressed', !!mic); if ($('ask')) $('ask').placeholder = mic ? '듣고 있어요…' : HINT; };
// 누른 순간에 열어야 앱으로 넘어가므로 복사가 끝나기를 기다리지 않는다
// 코치 창에서 "다음 샷에 적용"을 누르면 이 앱이 새 탭으로 열린다. 답을 저장하고 바로 적용한다
// 저울이나 압력계가 연결된 탭이 따로 있는지 적어 둔다
const WAIT = 'flair-coach-open';
const waitingTab = v => { try { if (v === undefined) return Date.now() - (+localStorage.getItem(WAIT) || 0) < 36e5; if (v) localStorage.setItem(WAIT, Date.now()); else localStorage.removeItem(WAIT); } catch { /* 저장이 막힌 화면 */ } return false; };
// 주소창 기록을 늘리지 않고 화면만 바꾼다. 그래야 새 탭을 버튼으로 닫을 수 있다
const quiet = to => history.replaceState(null, '', location.pathname + to);
async function receive() {
  const t = readAnswer(location.hash); if (t == null) return false;
  quiet('#coach');
  if (!t) { setTimeout(() => toast('답을 읽지 못했어요. 코치 창에서 다시 눌러 주세요.')); return false; }
  const had = new Set((db.advice || []).map(a => a.id)); view = 'coach'; takeAnswer(t);
  const a = (db.advice || []).find(x => !had.has(x.id)), other = waitingTab();
  if (a) { useShot(a.base, a, quiet); if (!other) setTimeout(() => toast('코치 제안대로 맞췄어요.')); } else if (!chatErr) setTimeout(() => toast('답을 코치 화면에 남겼어요.'));
  if (!other) return false;
  // 저울이 연결된 원래 탭이 따로 있으면 그쪽으로 돌려보낸다. 두 탭이 저울을 두고 다투지 않게 여기서는 연결하지 않는다
  $('dlg-form').innerHTML = `<h3>${a ? '다음 샷에 적용했어요' : '답을 남겼어요'}</h3><p>${a ? `${esc(a.title)}<br><b>${esc(a.detail)}</b>` : ''}</p><p class="tip">저울이 연결된 원래 탭에도 똑같이 반영됐어요.</p><div class="acts2"><button class="btn main" type="button" data-act="tab-close">이 탭 닫기</button><button class="btn" type="button" data-act="tab-stay">여기서 계속 쓰기</button></div>`; $('dlg-form').dataset.kind = 'back'; $('dlg').showModal();
  return true;
}
// 답이 다른 탭으로 돌아왔을 때 이 탭의 옛 기록이 덮어쓰지 않게 맞춘다
function syncTabs() {
  if (!storeChanged()) return;
  closeCoach(); // 답이 돌아왔으니 다 쓴 코치 창은 닫는다
  if (rec.mode === 'idle') {
    const was = db.setup.changed && db.setup.changed.adviceId; load(); rev++; flowUse(); if ($('dlg').open) return;
    const now = db.setup.changed && db.setup.changed.adviceId;
    if (now && now !== was && view !== 'brew') { location.hash = '#brew'; toast('코치 제안대로 맞췄어요.'); } else route();
  }
  else { const x = peek(); if (x && x.chat) { db.chat = x.chat; db.advice = x.advice || []; } }
}
window.addEventListener('storage', syncTabs);
// 코치 창이 분석할 때마다 쌓이지 않게 앞서 연 창을 기억해 닫는다. 브라우저가 막으면 그대로 남는다
let coachTab = null;
const closeCoach = () => { try { if (coachTab && !coachTab.closed) coachTab.close(); } catch { /* 닫을 수 없는 창 */ } coachTab = null; };
function openCoach(text) {
  const info = talkInfo(), h = encode(info, text); if (!h) return toast('먼저 샷을 한 번 내려 주세요.');
  waitingTab(gear.scale.status === 'on' || gear.em.status === 'on');
  closeCoach(); coachTab = window.open(COACH + h, '_blank');
  if (!coachTab) { const a = document.createElement('a'); a.href = COACH + h; a.target = '_blank'; document.body.append(a); a.click(); a.remove(); }
  while (db.chat.length && db.chat[db.chat.length - 1].role === 'user') db.chat.pop(); // 답을 가져오지 않은 앞 질문은 남기지 않는다
  say({ role: 'user', text, shotId: info.focus.id });
  draft = ''; chatErr = ''; persist(); if (view === 'coach') renderCoach();
}
async function send(text) {
  stopMic();
  text = String(text || '').trim(); if (!text || busy) { if (!text) $('ask').focus(); return; }
  if (!embedded()) return openCoach(text);
  const s = talkShot(), data = context(talkInfo());
  const chat = db.chat, ctl = new AbortController(); say({ role: 'user', text, shotId: s && s.id }); const mine = chat[chat.length - 1];
  draft = ''; chatErr = ''; typed = ''; busy = ctl; renderCoach();
  try {
    const r = await ask(chat, data, ctl.signal, t => busy === ctl && showTyped(t));
    addAnswer(r, s, text);
  } catch (e) { const i = chat.indexOf(mine); if (i >= 0) chat.splice(i, 1); if (!draft) draft = text; if (e.code === 'none') noAI = true; chatErr = ctl.signal.aborted ? '' : e.code ? e.message : 'Claude에 연결하지 못했어요. 다시 보내 주세요.'; }
  if (busy === ctl) busy = null; persist(); if (view === 'coach') renderCoach();
}

/* ───── 기기 ───── */
const seen = { w: [Infinity, -Infinity], p: 0 };
const LEAST = { pf: 100, baskets: 8, cups: 15 };
const KINDS = [['drink', '마시는 컵'], ['dose', '도징 컵']];
function kitRows(key) {
  const list = listOf(key), pf = key === 'pf', cup = key === 'cups', all = combos();
  const close = pf ? all.some((a, i) => all.some((b, j) => j > i && a.g && b.g && a.basketId !== b.basketId && Math.abs(a.g - b.g) < 3)) : cup && list.some((a, i) => list.some((b, j) => j > i && a.g && b.g && Math.abs(a.g - b.g) < 2));
  return list.map((x, i) => { const at = `data-kit="${key}" data-i="${i}"`, pick = pf ? ['basketId', '잴 때 바스켓', [['', '바스켓 빼고 잼'], ...db.baskets.map(b => [b.id, b.name + ' 끼움'])]] : ['kind', '쓰임', KINDS];
    return `<div class="kit"><input ${at} data-k="name" value="${esc(x.name)}" aria-label="이름">${pf || cup ? `<select ${at} data-k="${pick[0]}" aria-label="${pick[1]}">${opts(pick[2], x[pick[0]])}</select>` : '<span></span>'}<input type="number" inputmode="decimal" step="0.1" ${at} data-k="g" value="${esc(x.g || '')}" placeholder="무게 g" aria-label="빈 무게 (g)"><button class="btn" data-act="kit-now" ${at}>저울에서 재기</button>${pf || cup ? `<button class="link" data-act="kit-del" ${at}>삭제</button>` : '<span></span>'}</div>`; }).join('')
    + (close ? `<p class="tip">${pf ? '무게가 비슷한 조합이 있어 헷갈릴 수 있어요.' : '무게가 비슷한 컵이 있어 헷갈릴 수 있어요.'}</p>` : '')
    + (pf || cup ? `<div class="acts2"><button class="btn" data-act="kit-add" data-kit="${key}">${pf ? '포터필터 추가' : '컵 추가'}</button></div>` : '');
}
// 저울에 가만히 올려 둔 물건의 무게. 재는 중이던 순서는 저울을 비우면 처음부터 다시 시작한다
function onScale(min) {
  const w = flow.load; if (!following() || !flow.still || w < min) return null;
  flow.reset(true); got = {}; flow.load = w; flow.still = true; return r1(w);
}
const knownText = () => { const all = combos(), n = all.filter(c => c.g).length; return !n ? '등록 전' : n === all.length ? '모두 등록됨' : `${all.length}가지 중 ${n}가지`; };
const openRows = new Set();
$('view-gear').addEventListener('toggle', e => { const id = e.target.dataset.row; if (id) openRows[e.target.open ? 'add' : 'delete'](id); }, true);
let stale = false;
$('view-gear').addEventListener('focusout', () => setTimeout(() => { if (stale && view === 'gear') renderGear(true); }, 400));
function renderGear(soft) {
  const at = document.activeElement; stale = !!soft && $('view-gear').contains(at) && at.matches('input,select,textarea'); if (stale) return liveGear();
  const card = (role, title) => { const d = gear[role]; return `<div class="dev${d.status === 'on' ? ' on' : ''}" id="dev-${role}"><h3>${title}</h3><div class="val" data-live="${role}">–</div><p class="mute" data-info="${role}"></p><div>${d.status === 'on' ? `<button class="link" data-act="off" data-id="${role}">연결 끊기</button>${role === 'scale' ? ' <button class="link" data-act="tare" style="margin-left:20px">영점</button> <button class="link" data-act="stay" style="margin-left:20px">30분 뒤 꺼지게</button>' : ''}` : ''}</div></div>`; };
  const su = db.settings, on = k => (su[k] !== false ? ' checked' : ''), flowOn = su.follow !== false, left = unsaved().length;
  const row = (id, name, val, body, vid = '') => `<details class="row" data-row="${id}"${openRows.has(id) ? ' open' : ''}><summary><span>${name}</span><b${vid && ` id="${vid}"`}>${val}</b></summary><div>${body}</div></details>`;
  const head = t => `<h3 class="day"><b>${t}</b></h3>`, sw = (name, attr, yes, sub) => `<label class="row check${sub ? ' sub' : ''}">${name}<input type="checkbox" ${attr}${yes}></label>`, g = db.grinders[0];
  $('view-gear').innerHTML = `<div class="top"><h2>설정</h2><button class="btn main" data-act="connect">기기 연결</button></div>
  ${supported() ? '' : `<p class="intro">${embedded() ? 'claude.ai 안에서는 기기를 연결할 수 없어요.' : 'Safari 확장 프로그램 beacio를 켜면 연결할 수 있어요.'}</p>`}
  <div class="gear">${card('scale', '저울')}${card('em', '압력계')}</div>
  ${head('내 도구')}
  ${flowOn && su.seqPf !== false ? row('pf', '포터필터와 바스켓', knownText(), `<p class="tip">퍽스크린은 빼고 재세요.</p>${kitRows('pf')}<p class="tip" id="why-basket"${db.baskets.every(b => b.g) ? ' hidden' : ''}>바스켓 무게도 재 두면 바꿔 끼워도 알아봐요.</p>${kitRows('baskets')}`, 'known') : ''}
  ${flowOn ? row('cups', '컵', kit().cups.length ? kit().cups.length + '개' : '등록 전', `<p class="tip">컵을 저울에 올리고 추가를 누르세요.</p>${kitRows('cups')}`) : ''}
  ${row('grind', '그라인더 한 단계', g ? esc(g.step) : '', db.grinders.map((g, i) => `<div class="kit g"><span>${esc(g.name)}</span><input id="g-step-${i}" aria-label="${esc(g.name)} 한 단계" data-grinder="${i}" data-k="step" type="number" inputmode="decimal" step="any" min="0.01" value="${esc(g.step)}"><select id="g-finer-${i}" aria-label="곱게 가는 방향" data-grinder="${i}" data-k="finer">${opts([['down', '작을수록 고움'], ['up', '클수록 고움']], g.finer)}</select></div>`).join(''), 'grind-now')}
  ${head('추출')}
  ${sw('저울 순서 따라가기', 'data-seq="follow"', on('follow'))}${flowOn ? sw('원두 재기', 'data-seq="seqDose"', on('seqDose'), true) + sw('포터필터 재기', 'data-seq="seqPf"', on('seqPf'), true) : ''}
  ${sw('압력이 오르면 자동 시작', 'id="o-auto" data-opt="auto"', su.auto ? ' checked' : '')}${sw('소리로 알림', 'id="o-beep" data-opt="beep"', su.beep ? ' checked' : '')}
  <label class="row flat">레버를 푼 뒤 떨어지는 양 (g)<input id="o-drip" class="short" data-opt="drip" type="number" inputmode="decimal" step="0.1" value="${esc(su.drip)}"></label>
  ${head('앱')}
  <div class="row"><label class="flat" for="o-look">밝기<select id="o-look" data-opt="look">${opts([['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']], su.look || 'auto')}</select></label></div>
  ${row('backup', '백업', left ? `저장 안 된 샷 ${left}개` : su.backupAt ? '모두 저장됨' : '', `<div class="acts2"><button class="btn main" data-act="backup-file">파일로 저장</button><label class="btn pick">파일에서 불러오기<input type="file" id="restore-file" accept=".json,application/json"></label></div>
    <details id="backup-text"><summary>글자로 옮기기</summary><div class="acts2"><button class="btn" data-act="backup">백업 복사</button><button class="btn" data-act="restore">이 백업으로 바꾸기</button></div><textarea id="backup" aria-label="백업 붙여 넣기" placeholder="여기에 붙여 넣기"></textarea></details>`)}
  ${row('help', '연결이 안 될 때', '', `<p class="tip">부쿠 앱과 Bluefy를 완전히 닫고 다시 연결해 보세요.</p><div class="acts2"><button class="btn" data-act="connect-any">모든 기기에서 찾기</button><button class="btn" data-act="copy-test">확인 결과 복사</button></div><ul class="checks" id="checks"></ul><details id="raw-box"><summary>받은 신호</summary><pre id="raw"></pre></details>${BUILD ? `<p class="tip">버전 ${esc(BUILD)}</p>` : ''}`)}`;
  liveGear();
}
const rate = d => { const n = Date.now(), r = d.raw.filter(x => n - x.at < 3000 && x.ok).length; return r1(r / 3); };
function checks() {
  const sc = gear.scale, em = gear.em, both = gear.bothMs / 1000, span = seen.w[1] - seen.w[0];
  return [['저울 신호', gear.live('scale'), `초당 ${rate(sc)}번`], ['압력계 신호', gear.live('em'), `초당 ${rate(em)}번`], ['두 기기 동시에 30초', both >= 30, `${Math.min(999, Math.floor(both))}초`], ['저울에 물건 올렸다 내리기', span > 10, isFinite(span) && span > 0 ? `${r1(span)}g 변화` : '대기'], ['레버를 눌러 1바 넘기기', seen.p > 1, `최고 ${r1(seen.p)}바`], ['끊김 없음', (sc.count || em.count) > 0 && !(sc.drops + em.drops), `끊김 ${sc.drops + em.drops}회`]];
}
function liveGear() {
  if (gear.live('scale')) { seen.w[0] = Math.min(seen.w[0], gear.weight); seen.w[1] = Math.max(seen.w[1], gear.weight); }
  if (gear.live('em')) seen.p = Math.max(seen.p, gear.pressure);
  const s = gear.read(), st = { off: '연결 안 됨', on: '연결됨', retry: '다시 연결하는 중' }, q = x => $('view-gear').querySelector(x); if (!q('#checks')) return;
  for (const [r, v, u] of [['scale', s.w, 'g'], ['em', s.p, '바']]) { const el = q(`[data-live=${r}]`); el.classList.toggle('none', v == null); el.innerHTML = v == null ? (gear[r].status === 'off' ? '연결 안 됨' : '신호 없음') : v.toFixed(1) + `<small>${u}</small>`; }
  for (const r of ['scale', 'em']) q(`[data-info=${r}]`).textContent = gear[r].status === 'off' ? '' : [st[gear[r].status], gear[r].battery != null ? `배터리 ${gear[r].battery}%` : ''].filter(Boolean).join(' · ');
  q('#checks').innerHTML = checks().map(([n, ok, v]) => `<li><i class="${ok ? 'y' : ''}" role="img" aria-label="${ok ? '확인됨' : '아직'}"></i><span>${n}</span><span class="mute num">${v}</span></li>`).join('');
  if (q('#raw-box').open) q('#raw').textContent = [...gear.scale.raw.slice(-4).map(x => '저울   ' + x.hex), ...gear.em.raw.slice(-4).map(x => '압력계 ' + x.hex)].join('\n') || '아직 받은 신호가 없어요.';
}
const BUILD = document.documentElement.dataset.build || '';
const report = () => ['플레어 샷 노트 연결 결과 ' + BUILD, navigator.userAgent, ...checks().map(([n, ok, v]) => `${ok ? 'O' : 'X'} ${n}: ${v}`), ...['scale', 'em'].flatMap(r => { const d = gear[r]; return [`[${r}] ${d.name} 상태=${d.status} 정상=${d.count} 오류=${d.bad} 배터리=${d.battery}`, ...d.raw.slice(-4).map(x => '  ' + x.hex)]; })].join('\n');
// 파일로 저장한 뒤에 새로 내린 샷
const unsaved = () => db.shots.filter(s => real(s) && s.at > (db.settings.backupAt || 0));
// 샷이 꽤 쌓였을 때만 기록 화면에서 알린다
const dueText = () => { const l = unsaved(), n = l.length, from = db.settings.backupAt || Math.min(...l.map(s => s.at)); return n >= 10 || (n >= 3 && Date.now() - from > 14 * 864e5) ? `<div class="due"><p>백업하지 않은 샷 ${n}개</p><button class="link" data-act="backup-file">파일로 저장</button></div>` : ''; };
function saveFile() {
  db.settings.backupAt = Date.now(); persist(); keepTrace();
  const a = document.createElement('a'), u = URL.createObjectURL(new Blob([dump(true)], { type: 'application/json' })); a.href = u; a.download = `flair-shot-notes-${localDate()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  toast('파일 앱에 저장돼요.'); if (view === 'log') renderLog(); else if (view === 'gear') renderGear();
}
function bring(text) {
  const old = JSON.stringify(db), use = x => { const ok = restore(x); rev++; look(); flowUse(); flow.reset(true); got = {}; talkId = null; filter = { bean: '', good: false }; renderGear(); return ok; };
  try { if (!use(text)) return toast('저장 공간이 모자라 불러오지 못했어요.'); } catch { return toast('백업 내용을 읽을 수 없어요.'); }
  toast(`샷 ${db.shots.filter(real).length}개를 불러왔어요.`, () => use(old));
}
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { const b = $('backup'); openRows.add('backup'); b.closest('.row').open = true; $('backup-text').open = true; b.value = text; b.focus(); b.select(); toast('자동 복사가 안 돼요. 아래 칸의 글자를 직접 복사해 주세요.'); } }

async function connect(any) {
  if (!supported()) { location.hash = '#gear'; toast(embedded() ? 'claude.ai 안에서는 블루투스가 막혀 있어요.' : 'Safari 확장 프로그램 beacio를 켜 주세요.'); return; }
  try { const role = await gear.connect(any); toast(role === 'em' ? '압력계를 연결했어요.' : '저울을 연결했어요.'); }
  catch (e) { if (e && e.name === 'NotFoundError') toast('기기를 켜고 다시 눌러 주세요.'); else toast('연결하지 못했어요. ' + (e && e.message ? e.message : '')); }
}

/* ───── 입력 처리 ───── */
const acts = {
  plan: () => send(PLAN), 'ask-again': () => { const m = db.chat[db.chat.length - 1]; if (!m || m.role !== 'user') return renderCoach(); if (by(db.shots, m.shotId)) talkId = m.shotId; send(m.text); }, 'drop-here': () => { dropChange(); renderCoach(); }, 'stop-ask': () => busy && busy.abort(), mic: toggleMic,
  'clear-chat': () => { if (busy) busy.abort(); const old = db.chat; db.chat = []; chatErr = ''; persist(); renderCoach(); toast('대화를 지웠어요.', () => { db.chat = old; persist(); if (view === 'coach') renderCoach(); }); },
  'set-advice': el => { const a = by(db.advice, el.dataset.id); if (!a) return; $('dlg').close(); useShot(a.base, a); toast('코치 제안대로 맞췄어요.'); },
  advice: openAdvice, 'drop-change': dropChange, 'drop-advice': () => { dropChange(); openAdvice(); }, 'go-coach': () => { $('dlg').close(); location.hash = '#coach'; },
  'tab-close': () => { window.close(); setTimeout(() => toast('이 탭은 직접 닫아 주세요. 원래 탭에 이미 반영돼 있어요.'), 300); },
  'tab-stay': () => { waitingTab(false); $('dlg').close(); gear.resume(); },
  // 한 번 누르면 바로 묻는다
  talk: () => { talkId = shotId; if (embedded()) { location.hash = '#coach'; view = 'coach'; } send(ASKS[0]); },
  connect: () => connect(false), 'connect-any': () => connect(true), sim: () => arm(true), arm: () => { if (!following()) return arm(false); run.follow = true; flow.glass = null; got.cup = null; got.ask = false; flow.tare(flow.load); arm(false); }, start: () => { rec.begin(now(), false); started(); strip(); }, cancel, stop,
  'seq-skip': () => { flow.skip(); strip(); }, 'seq-reset': () => { flow.reset(flow.load > 5); got = {}; undose(); run.panel = false; persist(); renderSetup(); strip(); },
  'cup-pass': () => { passed.push(flow.glass); got.ask = false; strip(); },
  'cup-save': () => { const list = kit().cups, x = { id: uid(), name: `컵 ${list.length + 1}`, kind: 'drink', g: flow.glass }; list.push(x); got.cup = x.id; got.ask = false; flowUse(); persist(); strip(); toast(`${x.name} 이름으로 저장했어요.`, () => nameCup(x), '이름 짓기'); },
  panel: () => { run.panel = !run.panel; strip(); },
  'kit-now': el => { const { kit: key, i } = el.dataset, x = listOf(key)[+i], w = onScale(LEAST[key]); if (w == null) return toast(following() ? '저울에 올리고 숫자가 멈추면 눌러 주세요.' : '저울을 먼저 연결해 주세요.'); x.g = w; flowUse(); persist(); renderGear(); toast(`${x.name} ${w}g으로 등록했어요.`); },
  'kit-add': el => { const key = el.dataset.kit, list = listOf(key), w = onScale(LEAST[key]); list.push(key === 'pf' ? { id: uid(), name: `포터필터 ${list.length + 1}`, basketId: '', g: w } : { id: uid(), name: `컵 ${list.length + 1}`, kind: 'drink', g: w }); flowUse(); persist(); renderGear(); toast(w == null ? '칸을 추가했어요. 이름과 무게를 적어 주세요.' : `${w}g으로 추가했어요. 이름을 적어 주세요.`); },
  'kit-del': el => { const { kit: key, i } = el.dataset, list = kit()[key], [x] = list.splice(+i, 1), re = () => { flowUse(); persist(); if (view === 'gear') renderGear(); }; re(); toast(`${x.name} 등록을 지웠어요.`, () => { list.splice(+i, 0, x); re(); }); },
  'pf-swap': el => { const m = got.alts.find(a => a.id === el.dataset.id); got.alts = [{ id: got.pfId, g: got.grounds }, ...got.alts.filter(a => a !== m)]; usePf(m); persist(); renderSetup(); strip(); },
  'name-cup': () => { $('dlg-form').innerHTML = `<h3>컵 이름 붙이기</h3><p class="tip">빈 무게 ${n1(by(db.shots, shotId).measured.glass)}g으로 기억해 두고, 다음부터 알아볼게요.</p><label>이름<input id="cn" required placeholder="예: 흰색 데미타세"></label><div class="acts2"><button class="btn main" type="submit">저장</button><button class="btn" type="button" data-act="close">취소</button></div>`; $('dlg-form').dataset.kind = 'cup'; $('dlg').showModal(); },
  stay: async () => toast(gear.live('scale') && await gear.write('scale', CMD.offAfter30) ? '저울에 30분 자동 꺼짐을 보냈어요.' : '저울에 보내지 못했어요. 연결을 확인해 주세요.'),
  'use-did': () => { const s = by(db.shots, shotId), d = measure(s), r = { ...s.recipe, ...d, id: uid(), name: `${dateOf(s.at)} 내 추출` }; db.recipes.push(r); useShot({ setup: s.setup, recipe: r }); toast('레시피로 저장했어요.'); },
  tare: () => { trace.tap('zero'); if (flow.empty != null) flow.tare(flow.load); tare(); }, off: el => gear.disconnect(el.dataset.id === 'em' ? 'em' : 'scale'),
  apply: () => { const s = by(db.shots, shotId); useShot(s, advise(s, historyOf(s), grinderOf(s.setup.grinderId))); }, again: () => useShot(by(db.shots, shotId)),
  ref: () => { const s = by(db.shots, shotId), k = refKey(s), off = db.refs[k] === s.id; if (off) delete db.refs[k]; else db.refs[k] = s.id; persist(); renderShot(); toast(off ? '기준 샷을 해제했어요.' : '기준 샷으로 정했어요.'); },
  'fix-shot': fixShot,
  'del-shot': () => { const id = shotId; location.hash = '#log'; dropShots(new Set([id])); },
  jump: el => { quiet('#shot/' + el.dataset.id); route(); }, 'more-log': () => { most += 60; renderLog(); },
  pick: () => { picked = picked ? null : new Set(); renderLog(); },
  'pick-all': () => { const all = [...document.querySelectorAll('.shots a')].map(a => a.dataset.id); picked = new Set(picked.size === all.length ? [] : all); renderLog(); },
  'pick-del': () => { const ids = picked; picked = null; dropShots(ids); renderLog(); },
  'f-log': el => { const id = el.dataset.id, x = el.parentElement.scrollLeft; if (id === 'good') filter.good = !filter.good; else filter.bean = filter.bean === id ? '' : id; most = 60; renderLog(); const c = document.querySelector('.filters'); if (c) c.scrollLeft = x; },
  'add-bean': () => editBean(), 'edit-bean': el => editBean(el.dataset.id), 'use-bean': el => { const b = by(db.beans, el.dataset.id); delete b.done; setSetup('beanId', { value: b.id }); location.hash = '#brew'; },
  'pin-bean': el => { const b = by(db.beans, el.dataset.id); if (b.pin) delete b.pin; else b.pin = true; persist(); renderBeans(); },
  'done-bean': el => {
    const b = by(db.beans, el.dataset.id), back = () => { delete b.done; persist(); if (view === 'beans') renderBeans(); }; if (b.done) return back();
    const was = leaveBean(b.id), pin = b.pin; b.done = true; delete b.pin; openBeans.delete(b.id); persist(); renderBeans(); toast('다 마신 원두로 옮겼어요. 기록은 남아 있어요.', () => { if (pin) b.pin = true; db.setup = was; back(); });
  },
  'bean-log': el => { filter.bean = el.dataset.id; filter.good = false; most = 60; logTop = 0; location.hash = '#log'; },
  'del-bean': () => {
    const id = $('dlg-form').dataset.id, i = db.beans.findIndex(b => b.id === id), was = leaveBean(id), [b] = db.beans.splice(i, 1); persist(); $('dlg').close(); route();
    toast('원두를 삭제했어요. 샷 기록은 남아 있어요.', () => { db.beans.splice(i, 0, b); db.setup = was; persist(); route(); });
  },
  close: () => $('dlg').close(),
  'save-recipe': () => { $('dlg-form').innerHTML = '<h3>새 레시피로 저장</h3><label>이름<input id="rn" required></label><div class="acts2"><button class="btn main" type="submit">저장</button><button class="btn" type="button" data-act="close">취소</button></div>'; $('dlg-form').dataset.kind = 'recipe'; $('dlg').showModal(); },
  'del-recipe': () => {
    const was = db.setup.recipe, i = db.recipes.findIndex(x => x.id === was.id), [x] = db.recipes.splice(i, 1), show = () => { persist(); renderSetup(); if (view === 'brew') { strip(); drawLive(); } }; db.setup.recipe = { ...db.recipes[0] }; show();
    toast(`${x.name} 레시피를 지웠어요.`, () => { db.recipes.splice(i, 0, x); db.setup.recipe = was; show(); });
  },
  'copy-test': () => copy(report(), '결과를 복사했어요.'), backup: () => copy(dump(), '백업을 복사했어요. 메모 앱에 붙여 넣으세요.'),
  restore: () => bring($('backup').value), 'backup-file': saveFile,
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-quick],[data-act],[data-step],[data-taste],[data-note],.picking a'); if (!el) return;
  const d = el.dataset;
  if (d.quick) return send(d.quick);
  if (d.act) { trace.tap(d.act); return acts[d.act](el); }
  if (el.matches('.picking a')) { e.preventDefault(); if (!picked.delete(d.id)) picked.add(d.id); return renderLog(); }
  if (d.step) { if (held) held = false; else bump(el); return; }
  const T = by(db.shots, shotId).taste;
  if (d.taste) { const v = +d.v; T[d.taste] = T[d.taste] === v ? null : v; el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', T[d.taste] === +b.dataset.v)); }
  else { T.notes = T.notes || []; const i = T.notes.indexOf(d.note); if (i < 0) T.notes.push(d.note); else T.notes.splice(i, 1); el.setAttribute('aria-pressed', i < 0); }
  persist(); renderNext();
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'restore-file') { const f = el.files[0]; if (f) f.text().then(bring, () => toast('파일을 읽을 수 없어요.')); el.value = ''; return; }
  if (d.set) setSetup(d.set, el);
  else if (d.grinder) { const g = db.grinders[+d.grinder]; if (d.k === 'step') { const v = parseFloat(el.value); if (v > 0) g.step = v; else el.value = g.step; $('grind-now').textContent = db.grinders[0].step; } else g.finer = el.value; persist(); }
  else if (d.seq) { db.settings[d.seq] = el.checked; flowUse(); flow.reset(); got = {}; persist(); renderGear(); }
  else if (d.kit) { const x = listOf(d.kit)[+d.i]; if (d.k === 'g') { const v = parseFloat(el.value); x.g = v >= LEAST[d.kit] && v < 3000 ? r1(v) : null; el.value = x.g || ''; } else x[d.k] = d.k === 'basketId' ? el.value : el.value.trim() || x[d.k]; flowUse(); persist(); if ($('known')) { $('known').textContent = knownText(); $('why-basket').hidden = db.baskets.every(b => b.g); } }
  else if (d.opt) { if (el.type === 'checkbox') db.settings[d.opt] = el.checked; else if (d.opt === 'look') { db.settings.look = el.value; look(); } else { const v = parseFloat(el.value); if (v >= 0 && v <= 10) db.settings.drip = v; else el.value = db.settings.drip; } persist(); }
});

const VIEWS = ['brew', 'log', 'shot', 'coach', 'beans', 'gear'];
let logTop = 0; // 샷을 보고 돌아왔을 때 보던 자리로
function route() {
  stopMic(); flush();
  const [h, id = ''] = location.hash.slice(1).split('/'); let to = VIEWS.includes(h) ? h : 'brew', from = null;
  if (to === 'shot') { let want = id; try { want = decodeURIComponent(id); } catch { /* 그대로 */ } if (!by(db.shots, want)) { to = 'log'; quiet('#log'); } else if (want !== shotId) { const was = by(db.shots, shotId); if (view === 'shot' && was) from = [0, by(db.shots, want).at < was.at ? 24 : -24]; shotId = want; cursor = null; } }
  // 추출하는 동안 화면이 뒤로 넘어가도 샷을 잃지 않게 제자리에 둔다
  if (to !== 'brew' && rec.mode !== 'idle') { if (rec.mode === 'run' || rec.mode === 'settle') { quiet('#brew'); to = 'brew'; } else cancel(); }
  if (view === 'log') logTop = $('view-log').scrollTop; const back = view === 'shot' && to === 'log'; if (view !== to) from = to === 'shot' ? [28, 0] : back ? [-28, 0] : [0, 8]; view = to; picked = null;
  for (const v of VIEWS) { $('view-' + v).hidden = v !== view; const n = $('nav-' + v); if (n) { if (v === view || (v === 'log' && view === 'shot')) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); } }
  ({ brew: () => { renderSetup(); strip(); drawLive(); }, log: renderLog, shot: renderShot, coach: renderCoach, beans: renderBeans, gear: renderGear })[view]();
  if (back) $('view-log').scrollTop = logTop;
  if (from) glide($('view-' + view), ...from, 240, 0.25);
}
// 보고 있는 탭을 다시 누르면 맨 위로
document.querySelector('nav').addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.hash === '#' + view) $('view-' + view).scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); });
addEventListener('hashchange', async () => { if (/^#(a|set)-/.test(location.hash)) { if (!embedded()) await receive(); else return; } route(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { keepTrace(); return flush(); }
  syncTabs(); if (!$('dlg').open || $('dlg-form').dataset.kind !== 'back') waitingTab(false);
  asked = 0; stayOn(); gear.look(); news();
});
addEventListener('pagehide', flush);
// 앱을 켜 둔 채 새 버전이 올라오면 알려 준다. 기기가 연결돼 있거나 추출하는 중에는 묻지 않는다
let looked = Date.now();
async function news() {
  if (!BUILD || embedded() || Date.now() - looked < 6e5 || rec.mode !== 'idle' || gear.scale.status !== 'off' || gear.em.status !== 'off') return;
  looked = Date.now();
  try { const m = (await (await fetch('index.html', { cache: 'no-store' })).text()).match(/data-build="(\w+)"/); if (m && m[1] !== BUILD && $('toast').hidden) toast('새 버전이 있어요.', () => { flush(); location.reload(); }, '새로 고침'); } catch { /* 인터넷이 없을 때 */ }
}
// claude.ai 안에서는 앱에서 보낸 질문에 답하는 코치 창이 된다
const relay = () => { const d = shotIn(location.hash); if (d) startRelay(d); return !!d; };
if (embedded()) { addEventListener('hashchange', relay); if (!relay() && !location.hash) welcome(route); }
if (broken) setTimeout(() => toast('저장된 기록을 읽지 못해 새로 시작했어요. 읽지 못한 내용은 따로 남겨 두었어요.'));
undose(); const kept = await receive(); route(); setInterval(tick, 100); if (!kept) gear.resume();
if (!embedded() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // 오래 안 열어도 지우지 말아 달라고 요청
