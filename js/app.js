import { Gear, supported, CMD } from './ble.js';
import { Beat } from './beat.js';
import { Zero } from './zero.js';
import { Follow, grounds, nearest } from './follow.js';
import { Recorder } from './record.js';
import { Trace } from './trace.js';
import { RECIPES, guideP, phase, analyze, measure, aimed, diff, simulator } from './coach.js';
import { readShot } from './read.js';
import * as how from './plan.js';
import { mount, spark, course, at } from './chart.js';
import { ask, context, parsePasted, embedded, toRecord } from './ai.js';
import { ASKS, WORDS, encode } from './code.js';
import { ORIGINS, OTHER, groupBeans, guessOrigin, originOf, readLabel, readBean, sameBean, packBean } from './beans.js';
import { readKit, matchKit, addKit } from './kit.js';
import { paint as drawBean, bands } from './art.js';
import { cost, won, bills, alike } from './cost.js';
import { Pour } from './pour.js';
import { ageAt, fresh as prime, supply, lose, rush, hurry } from './fresh.js';
import { cupOf, SPURT, LV, WHEEL, GOOD, BAD, BAL, bucket, balWord, bodyWord, noteWords, palette, profile, sameTaste, blank } from './taste.js';
import { COACH, shotIn, readAnswer, welcome, start as startRelay } from './relay.js';
import { db, load, save, broken, changed as storeChanged, peek, dump, restore, keepRaw, noteShots, uid, localDate } from './store.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n1 = v => (v == null ? '–' : (Math.round(v * 10) / 10).toString()), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const by = (list, id) => list.find(x => x.id === id);
const dots = list => list.filter(Boolean).join('\u00a0· '); // 줄이 바뀌어도 점이 줄 앞에 오지 않는다
const opts = (list, val) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const real = s => !s.example && !s.demo;
const { same, holds, fromShot, LEVELS } = how;
load();
// 화면이 바뀔 때 [가로, 세로]만큼 떨어진 곳에서 살짝 밀려 들어온다. 움직임을 줄여 달라고 설정했으면 그대로 바꾼다
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const glide = (el, x = 0, y = 0, ms = 240, from = 0) => { if (el && el.animate && !calm.matches) el.animate([{ opacity: from, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)' }); };
document.addEventListener('touchstart', () => {}, { passive: true }); // 사파리는 이 줄이 있어야 누르는 동안의 모양을 보여 준다
const look = () => { const v = db.settings.look; if (v === 'light' || v === 'dark') document.documentElement.dataset.look = v; else delete document.documentElement.dataset.look; };
look();
const gear = new Gear(() => { if (gear.scale.status === 'on') run.alone = false; if (view === 'gear') renderGear(true); paint(); });
// 원두 고르기(brew) → 내리는 법(plan) → 추출(go). 저울은 이 세 화면에서 따라간다
const BREW = ['brew', 'plan', 'go'], brewing = () => BREW.includes(view), paint = () => { if (view === 'go') { strip(); drawLive(); } else if (view === 'brew') lamps(); };
let view = 'brew', shotId = null, cursor = null, filter = { bean: '', good: false }, undo = null, detail = null;

// 기록이 바뀔 때마다 rev가 오른다. 0.1초마다 그리는 화면에서 같은 계산을 되풀이하지 않게 한다
let rev = 0; const memo = new Map();
const once = (key, f) => { if (memo.rev !== rev) { memo.clear(); memo.rev = rev; } if (!memo.has(key)) memo.set(key, f()); return memo.get(key); };
function persist() { rev++; clearTimeout(persist.t); persist.t = 0; const x = save(); if (!x) toast('저장하지 못했어요. 설정에서 백업해 주세요.'); else if (x === 'thin') toast('저장 공간이 차서 오래된 샷의 곡선을 간단하게 줄였어요.'); }
// 글자를 적는 동안에는 손을 멈췄을 때 한 번만 저장한다
const persistSoon = () => { rev++; clearTimeout(persist.t); persist.t = setTimeout(persist, 500); };
const flush = () => { if (persist.t) persist(); };
function toast(text, act, label = '되돌리기') {
  const t = $('toast'), off = () => { clearTimeout(toast.t); t.hidden = true; }; t.textContent = text; toast.of = ''; t.onclick = off;
  if (act) { const b = document.createElement('button'); b.textContent = label; b.onclick = e => { e.stopPropagation(); off(); act(); }; t.append(b); }
  ($('dlg').open ? $('dlg') : document.body).append(t); t.hidden = false; aside(t); setTimeout(settle, 320); // 창이 열려 있으면 창 뒤에 가려지지 않게 창 위에 띄운다
  clearTimeout(toast.t); toast.t = setTimeout(off, act ? 7000 : 4500);
}
// 알림은 단추를 가리지 않는 자리에 뜬다. 가리는 것이 있으면 조금씩 위로 비킨다. 넓은 줄은 옆을 누를 수 있으니 세지 않는다
const settle = () => $('toast').hidden || aside($('toast')); // 화면이 바뀌면 자리를 다시 잡는다
function aside(t) {
  t.style.bottom = ''; const { left: l, right: r } = t.getBoundingClientRect(), h = t.offsetHeight, from = parseFloat(getComputedStyle(t).bottom) || 0;
  const on = [...document.querySelectorAll($('dlg').open ? '#dlg-form :is(a,button,input,select,summary,textarea)' : '.view:not([hidden]) :is(a,button,input,select,summary,textarea),nav a')].filter(e => !e.checkVisibility || e.checkVisibility()).map(e => e.getBoundingClientRect()).filter(x => x.width && x.right > l && x.left < r);
  const hit = y => on.some(x => (Math.min(x.right, r) - Math.max(x.left, l)) * Math.max(0, Math.min(x.bottom, innerHeight - y) - Math.max(x.top, innerHeight - y - h)) > x.width * x.height * 0.1);
  for (let y = from; y < innerHeight * 0.5; y += 8) if (!hit(y)) return void (t.style.bottom = y + 'px');
}
const hush = () => { if (toast.of) { clearTimeout(toast.t); $('toast').hidden = true; } };
const beanName = id => (by(db.beans, id) || { name: '원두 미지정' }).name;
const basketOf = id => by(db.baskets, id) || { name: '–' };
const grinderOf = id => by(db.grinders, id) || db.grinders[0];
// 실제로 내린 샷이 생기면 예시와 시연은 보이지 않는다
const shown = () => once('shown', () => { const mine = db.shots.filter(real); return mine.length ? mine : db.shots; });
const byNew = (a, b) => b.at - a.at;
const latest = () => once('latest', () => [...shown()].sort(byNew));
const refShot = (su = db.setup) => once(`ref ${su.beanId} ${su.basketId}`, () => {
  const list = shown(), set = by(list, db.refs[su.beanId + '|' + su.basketId]); if (set) return set;
  const c = list.filter(s => s.setup.beanId === su.beanId && s.setup.basketId === su.basketId && s.taste && s.taste.overall >= 4 && !s.demo);
  return c.sort((a, b) => b.taste.overall - a.taste.overall || b.at - a.at)[0] || null;
});
// 이 값들 가운데 하나라도 적혀 있는 샷인지. 기기 없이 내린 샷은 시간만 있다
const sees = (s, ...keys) => !!s && keys.some(k => s.data[k].some(v => v != null));
const historyOf = s => how.historyOf(db, s), lastOf = su => once(`last ${su.beanId} ${su.basketId} ${su.grinderId}`, () => how.lastOf(db, su));
// 원두를 내리는 법. 지금 고른 원두가 아니면 미리 보기만 한다
const planOf = id => (id === db.setup.beanId ? db.setup : once('plan ' + id, () => how.planFor(db, id)));
const change = (su = db.setup) => (holds(su) ? su.changed : null);
// 오늘, 어제, 그 밖에는 날짜. 오래된 것만 연도를 붙인다
const dateOf = ms => { const d = new Date(ms); return `${Date.now() - ms > 300 * 864e5 ? d.getFullYear() + '년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일`; };
const dayName = ms => { const d = Math.round((new Date(localDate() + 'T00:00') - new Date(localDate(ms) + 'T00:00')) / 864e5); return d === 0 ? '오늘' : d === 1 ? '어제' : dateOf(ms); };
const clock = ms => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const when = ms => `${dayName(ms)} ${clock(ms)}`;

/* ───── 추출 ───── */
const live = mount($('live'));
const rec = new Recorder(); // 추출 한 번을 적는 계산. 지금 상태는 rec.mode
const run = { sim: null, isSim: false, follow: false, cue: null, alone: false, noEm: false, blind: false }; // alone: 연결 없이, noEm: 압력계 없이 내리기로 했다. blind: 재는 기기 없이 시간만 적는 중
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
const guided = () => db.settings.follow === false || rec.mode !== 'idle' && (run.blind || rec.mode === 'ready' && !run.isSim && !anyLive()); // 목표 곡선으로 안내할지, 하는 대로 따라 적을지
// 내 포터필터와 컵. 포터필터의 basketId는 무게를 잴 때 끼워 둔 바스켓(빈 글자면 바스켓을 뺀 무게)
function kit() {
  const k = db.kit = db.kit || {};
  if (!Array.isArray(k.pf)) { const old = k.pf || {}; k.pf = db.baskets.map(b => ({ id: b.id, name: '', basketId: b.id, g: old[b.id] || null })); k.v = 1; }
  if (k.v !== 2) { k.pf.forEach((p, i) => { if (!p.g) p.basketId = ''; if (['', '가변직경 포터필터', '일반 포터필터'].includes(p.name)) p.name = `포터필터 ${i + 1}`; }); k.v = 2; }
  k.cups = k.cups || []; k.tools = k.tools || []; return k;
}
const myBaskets = keep => db.baskets.filter(b => !b.off || b.id === keep); // 지운 바스켓은 이름만 남겨 지난 샷에서 보이게 한다
// 이 바스켓으로 마지막에 내릴 때 종이필터를 썼는지
const paperOf = id => { const s = latest().find(s => s.setup.basketId === id); return !!(s && s.setup.paper); };
const listOf = key => (key === 'baskets' ? db.baskets : kit()[key]);
// 포터필터와 바스켓을 어떻게 짝지어도 빈 무게를 알 수 있게 모든 조합을 만든다
function combos() {
  const w = id => (basketOf(id).g > 0 ? basketOf(id).g : null), all = [];
  for (const p of kit().pf) for (const b of myBaskets()) {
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
  if (pf && pf.basketId !== su.basketId) { su.basketId = pf.basketId; su.paper = paperOf(pf.basketId); toast(`${basketOf(pf.basketId).name} 바스켓으로 바꿨어요. 분쇄도를 확인하세요.`); }
}
// 올라간 컵이 저장된 컵인지. 처음 보는 무게면 묻는다
function know() { const c = flow.drink(flow.glass); got.cup = c && c.id; got.ask = !c && flow.sure() != null && !passed.some(g => Math.abs(g - flow.glass) <= 2); }
// 추출이 끝나면 헤드에 남은 물을 빼려고 레버를 한 번 더 누른다. 다음 샷을 준비하기 전까지는 그 압력에 반응하지 않고 맛 평가에 머문다
let freed = '', pushed = -9, rinsing = false; const lastReal = () => once('real', () => db.shots.filter(real).sort(byNew)[0] || null);
const deaf = () => { const s = lastReal(); return !!s && freed !== s.id && Date.now() - s.at < 18e5; }, free = () => (freed = (lastReal() || {}).id || '');
function onFlow(ev) {
  used = now(); const su = db.setup; if (['beans', 'pf', 'glass'].includes(ev.type)) free();
  if (ev.type === 'step') beep(660);
  if (ev.type === 'tare') { beep(660); got = {}; tare(); }
  if (ev.type === 'beans') { got = { beans: ev.g }; weighed(ev.g); if (!ev.fix) beep(880); persist(); }
  if (ev.beans != null && got.beans == null) { got.beans = ev.beans; if (got.grounds == null) weighed(ev.beans); } // 빈 도징 컵을 다시 올렸다 내린 사이에 지워진 것
  if (ev.type === 'pf' && (ev.more || ev.fix) && got.grounds != null) { // 커피를 더 담거나 덜어 냈을 때만. 퍽스크린이나 탬퍼를 얹은 무게는 무시한다
    const slight = ev.fix && Math.abs(ev.total - got.pf) <= 5, m = grounds(ev.total, slight ? combos() : combos().filter(c => c.id === got.pfId), got.pfId, got.beans, aimDose()); if (m.g == null || m.g === got.grounds) return;
    got.pf = ev.total; got.alts = slight ? m.alts : null; usePf(m); persist(); return;
  }
  if (ev.type === 'pf') {
    const all = combos(), mine = all.filter(p => p.basketId === su.basketId), cur = by(mine, db.settings.pfId) || mine[0];
    const m = grounds(ev.total, all, cur && cur.id, got.beans, aimDose()); Object.assign(got, { pf: ev.total, grounds: m.g, off: m.off, alts: m.alts, pfId: null }); if (!ev.fix) beep(880);
    if (m.g != null) usePf(m);
    persist();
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
  free();
  beep(660); used = now(); run.isSim = !!sim; run.sim = null; run.blind = false; rec.ready(now());
  if (sim) { const k = Math.max(0.6, Math.min(1.7, db.setup.grinderId === 'domus' ? 1 + (4.8 - db.setup.grind) * 0.5 : 1)); rec.past = []; run.sim = simulator(db.setup.recipe, { seed: 1 + Math.floor(Math.random() * 9999), k, channelAt: Math.random() < 0.3 ? 18 : 0 }); run.now = { p: 0, f: 0, w: 0 }; run.simAt = now() + 1.6; }
  else tare();
  strip(); drawLive();
}
function started() { if ($('dlg').open && ['cup-name', 'advice', 'menu', 'gone', 'fit'].includes($('dlg-form').dataset.kind)) $('dlg').close(); got.ask = false; run.cue = null; }
// 그만두기. 레버를 누르고 있어도 곧바로 다시 시작하지 않는다
function cancel() { if (run.follow) { run.follow = false; flow.waitGlass(); } if (run.sim) rec.past = []; run.sim = null; run.cue = null; rec.drop(); strip(); drawLive(); }
function stop() {
  if (!rec.worth) { cancel(); return toast('너무 짧아서 기록하지 않았어요.'); }
  rec.stop(now(), undefined, true); beep(520); strip();
}
// 원두가 바닥났으면 다 마신 원두로 옮길지 묻는다
function spentUp(s) { const b = by(db.beans, s.setup.beanId), left = stock(b); if (!s.demo && left && left.g < aimed(s.setup) / 2) toast('원두를 다 마신 것 같아요.', () => finishBean(b.id), '다 마셨어요'); }
// 추출이 끝났다. 준비 없이 시작됐고 커피도 나오지 않았으면 청소한 것으로 보고 남길지 묻는다
function finish() {
  const out = rec.result(), changed = change(), { recipe, changed: c, aim, asis, ...setup } = db.setup; if (!run.isSim) keepTrace(out); if (aim != null && aim !== setup.dose) setup.aim = aim;
  const m = run.isSim ? {} : Object.fromEntries(Object.entries({ beans: got.beans, grounds: got.grounds, pf: got.pf, pfName: (by(combos(), got.pfId) || {}).pfName, glass: flow.sure(), cup: (by(kit().cups, got.cup) || {}).name }).filter(([, x]) => x != null));
  const shot = { id: uid(), at: Date.now(), setup, recipe: { ...recipe }, planned: changed ? { title: changed.title, detail: changed.detail, adviceId: changed.adviceId } : null, data: out.data, endT: out.endT, finalW: out.finalW, taste: { notes: [], memo: '' }, ...(Object.keys(m).length ? { measured: m } : {}), ...(run.isSim ? { demo: true } : {}) };
  const { worth } = rec, rinse = rec.origin === 'idle' && rec.data.w.some(w => w != null) && !(out.finalW >= 5);
  // 뒤로 가면 추출 화면이 아니라 내리는 법이 나오게, 추출 화면의 자리를 샷 화면으로 바꾼다
  const keep = () => { undose(); if (!shot.demo) { flow.reset(true); got = {}; db.setup.changed = null; const b = by(db.beans, setup.beanId); if (b) delete b.done; } talkId = db.settings.talk = null; db.shots.unshift(shot); persist(); quiet('#shot/' + shot.id); route(); spentUp(shot); };
  if (!run.isSim && worth && out.drip != null) db.settings.drip = r1(db.settings.drip * 0.6 + out.drip * 0.4); // 레버를 푼 뒤 더 떨어지는 양을 배운다
  cancel(); if (!worth) return; if (rinse) return toast('커피가 나오지 않아 기록하지 않았어요.', keep, '기록하기');
  keep();
}

// 저울이 보낸 값 하나로 앱의 0을 맞추고 순서를 따라간다. 추출을 기다리다가 컵이 바뀌었으면 true
function weigh(t, x) {
  if (pour) { const w = x == null ? null : zero.feed(t, x, flow.load > 3 ? flow.empty : null); // 비어 있던 저울이 0이 된 것은 영점을 뺀 용기를 다시 올린 것이다
    if (zero.moved) { zero.moved = false; flow.relink(); } flow.idle(t, w); if (w != null) pouring(pour.feed(flow.load, flow.still ? flow.dwell : 0)); else if (turn % 5 === 0) pouring(); return false; }
  const w = x == null ? null : zero.feed(t, x, flow.empty); if (zero.moved) { zero.moved = false; flow.relink(); } if (zero.rough) { zero.rough = false; flow.unsure(t); } flow.late = zero.lost(t);
  if (rec.mode === 'idle' && deaf() && t - pushed < 4) { flow.idle(t, w); rinsing = true; return false; } // 빼낸 물을 받는 그릇을 원두로 여기지 않는다
  if (rinsing) { rinsing = false; flow.reset(true); got = {}; }
  if (rec.mode === 'idle' && following()) { const ev = brewing() && !$('dlg').open ? flow.feed(t, w) : void flow.idle(t, w); if (ev) onFlow(ev); return false; }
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
  const s = readNow(); if (s.p > 0.5) used = t; if (rec.mode === 'idle' && s.p >= rec.rest + 0.5) pushed = t;
  if (zero.quick !== (db.settings.quick === true)) { db.settings.quick = zero.quick; persist(); } // 저울이 영점 명령에 어떻게 답하는지 배워 둔다
  if (zero.missed && !toldMiss) { toldMiss = true; toast('저울을 일반 무게 모드로 바꿔 주세요. 영점은 앱이 대신 맞췄어요.'); }
  if (!run.sim && anyLive()) trace.add(t, fresh, rec.mode !== 'idle' ? rec.mode : !following() ? 'idle' : (brewing() ? '' : '-') + flow.step, beats);
  if (moved) return paint();
  const r = db.setup.recipe, raw = run.sim ? s : { ...net(fresh), old: t - beat.got };
  const ev = rec.feed(t, raw, { auto: (db.settings.auto || run.isSim) && !(rec.mode === 'idle' && deaf()), goal: r.yield }); // 신호가 끊기면 화면에는 잠깐 남겨 두지만 옛 값을 적지는 않는다
  if (ev === 'caught') { run.isSim = false; if (following() && flow.begun()) { if (flow.pf == null) delete got.pf; know(); } rec.begin(t); } // 준비를 안 했어도 레버를 내리면 적는다
  if (ev === 'caught' || ev === 'start') { started(); if (view !== 'go') goTo('#go'); }
  if (ev === 'more' || ev === 'false') run.cue = null;
  if (ev === 'stop') beep(520);
  if (ev === 'done') return finish();
  if (rec.mode === 'run') {
    const ph = guided() ? phase(r, rec.sec(t)) : rec.doing(s), left = rec.left(s, r.yield, db.settings.drip);
    const cue = run.cue === 'now' || (left != null && left <= 0) ? 'now' : left != null && left <= 6 && ph === 'hold' ? 'soon' : ph; // 한 번 풀라고 했으면 말을 바꾸지 않는다
    if (cue !== run.cue) { if (run.cue && (guided() || cue === 'now' || cue === 'soon')) beep(cue === 'now' ? 1175 : 880, cue === 'now' ? 3 : 1); if (cue === 'now') rec.mark(s); run.cue = cue; }
  }
  paint(); catchUp();
  if (view === 'gear') liveGear();
}
// 저울에 무언가 올리면 추출 화면으로 따라간다. 원두를 고르는 중에는 포터필터나 잔이 올라왔을 때만. 내려놓은 것만으로는 옮기지 않는다
const RANK = { off: 0, cup: 0, beans: 1, pf: 2, lift: 3, glass: 4 }, rank = () => (rec.mode === 'ready' ? 5 : RANK[flow.step] ?? 5), poured = () => (flow.step === 'beans' ? Math.max(0, flow.net()) : 0); let seenRank = 0, seenPour = 0;
function catchUp() {
  const n = rank(), g = poured(), more = n > seenRank && n % 2 === 1, pour = n === 1 && Math.abs(g - seenPour) > 2; if (view === 'go' || n < seenRank) { seenRank = n; seenPour = g; }
  if (!['brew', 'plan'].includes(view) || !following() || $('dlg').open || !['idle', 'ready'].includes(rec.mode)) return;
  if (view === 'plan' ? more || pour : more && n > 1) goTo('#go');
}

/* ───── 원두 고르기 ───── */
// 다른 원두가 생기면 예시 원두는 목록에서 뺀다
const myBeans = () => db.beans.filter(b => !b.example || db.beans.length === 1 || b.id === db.setup.beanId || db.shots.some(s => real(s) && s.setup.beanId === b.id));
const lastUse = id => once('use ' + id, () => Math.max(0, ...db.shots.filter(s => s.setup.beanId === id && real(s)).map(s => s.at)));
const grouped = () => once('beans', () => groupBeans(myBeans(), lastUse, b => hurry(b, db.shots, aimed(planOf(b.id)))));
// 남은 원두. 구매한 양을 적은 원두만 센다
const stock = b => (b ? once('stock ' + b.id, () => supply(b, db.shots, aimed(planOf(b.id)))) : null);
const beanShots = id => once('shots ' + id, () => latest().filter(s => s.setup.beanId === id && !s.demo));
const rated = s => !!(s.taste && (s.taste.overall != null || s.taste.balance != null));
const score = T => (T && T.overall != null ? `${T.overall}점` : '');
const whenGood = f => (f.state === 'rest' ? `${f.days}일 뒤 적기` : f.state === 'late' ? '적기 지남' : f.state === 'old' ? '오래됨' : f.days < 10 ? `적기 ${f.days + 1}일 남음` : '음용 적기');
const roasted = b => { const age = b.done ? null : ageAt(b); return age != null && age >= 0 ? `로스팅 ${age}일째${!b.care && age < 7 ? ', 아직 거칠 수 있어요' : ''}` : ''; };
function aboutBean(b) {
  const f = b.done ? null : prime(b), s = b.done ? null : stock(b);
  return [b.roaster, roasted(b), f && whenGood(f), s && (s.cups ? `${s.cups}잔 남음` : `${n1(s.g)}g 남음`)].filter(Boolean);
}
// 로스팅한 날부터 언제가 맛있는 때이고 지금은 어디인지
function life(b, small) {
  const f = b.done ? null : prime(b); if (!f) return ''; const at = x => Math.round(Math.min(1, x / f.end) * 1000) / 10, s = stock(b), n = small ? 0 : rush(b, db.shots, aimed(planOf(b.id)));
  return `<div class="life ${f.state}${small ? ' small' : ''}"><p><b>${whenGood(f)}</b><span>${n ? `적기 안에 마시려면 하루 ${n}잔` : small ? `로스팅 ${f.age}일째` : esc(roasted(b))}</span></p><div class="track" style="--a:${at(f.from)}%;--b:${at(f.to)}%;--n:${at(f.age)}%"><i></i></div>${small ? '' : `<div class="ends" style="--a:${at(f.from)}%;--b:${at(f.to)}%"><span>${f.from}일</span><span>${f.to}일</span></div>`}</div>`;
}
// 아직 내린 적이 없는 원두는 내릴 곡선을 그려 보여 준다
const drawn = r => { const t = []; for (let x = 0; x <= r.total; x += 0.25) t.push(x); return { t: [...t, r.total * 1.025], p: [...t.map(x => guideP(r, x)), 0] }; }; // 끝에는 레버를 푸는 선을 긋는다
// 원두 그림. few는 목록에 들어가는 작은 것. 사진을 받지 못하면 그림 자리를 비운다
const art = (b, few) => `<canvas data-art="${esc(b.id)}"${few ? ' data-few' : ''} aria-hidden="true"></canvas>`;
function drawArt(el) {
  if (!el.bean || !el.clientWidth) return; const was = el.dataset.done, box = el.parentElement;
  drawBean(el, el.bean, el.dataset.few != null, el.dataset.band != null).then(ok => { box.classList.toggle('bare', !ok); if (was && el.dataset.done !== was && el.animate && !calm.matches) el.animate([{ opacity: 0.2 }, { opacity: 1 }], 420); });
}
const sized = globalThis.ResizeObserver ? new ResizeObserver(l => l.forEach(x => (x.target.isConnected ? drawArt(x.target) : sized.unobserve(x.target)))) : null;
const arts = (box, bean) => box.querySelectorAll('canvas[data-art]').forEach(el => { el.bean = bean || by(db.beans, el.dataset.art); drawArt(el); if (sized) sized.observe(el); });
let shelfAt = ['', 0]; // 옆으로 넘겨 보던 자리
// 당장 마실 원두를 포스터처럼 나란히 건다. 쓰던 원두가 맨 앞, 아직 오는 중인 원두가 맨 뒤
// 이전 추출에서 하던 일. 평가하다 만 것, 총점, 받던 분석, 다 했으면 그 샷의 피드백으로 바로 이어진다
function lastRow(s) {
  const at = `${{ 오늘: '', 어제: '어제 ' }[dayName(s.at)] ?? dayName(s.at) + ' '}${clock(s.at)}`, id = esc(s.id), dark = (say, act) => `<div class="due2">${sees(s, 'p') ? spark(s.data, s.endT) : ''}<p>${at}에 내린 샷 · ${say}</p>${act}</div>`;
  if (s.draft) return dark('적던 평가', `<a class="btn" href="#shot/${id}">이어 적기</a>`);
  if (!rated(s)) return dark('총점', `<div class="sc" role="group" aria-label="총점">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-act="rate" data-id="${id}" data-v="${i}" aria-label="${i}점">${i}</button>`).join('')}</div>`);
  if (said(s) === 'wait') return dark('받던 분석', `<button type="button" class="btn" data-act="resume" data-id="${id}">이어 보기</button>`);
  const f = feedback(s); return `<a class="prior" href="#shot/${id}"><span>이전 추출${s.taste.overall != null ? ` · ${s.taste.overall}점` : ''}</span><b>${esc(f ? f[0] === '코치' ? f[1] || f[2] : dots([f[1], f[2]]) : '')}</b><i>이어 보기</i></a>`;
}
function renderHome() {
  const { groups, done } = grouped(), cur = by(db.beans, db.setup.beanId), flat = w => groups.filter(g => !!g.wait === w).flatMap(g => g.beans).filter(b => b !== cur), list = [cur, ...flat(false), ...flat(true)].filter(Boolean), gone = done.filter(b => b !== cur).length;
  const s = latest().find(x => real(x) && x.draft && Date.now() - x.at < 6048e5) || latest()[0], ask = s && real(s) && (s.draft || Date.now() - s.at < 864e5), n = list.length, was = document.querySelector('.shelf'), key = cur ? cur.id : ''; if (was && shelfAt[0] === key) shelfAt[1] = was.scrollLeft; else shelfAt = [key, 0];
  $('view-brew').innerHTML = `<header class="hh"><h1>${n ? '원두 선택' : '원두부터 추가해 주세요'}</h1><div class="lamps" id="lamps"></div>${gone ? '<button class="link" data-act="gone-beans">다 마신 원두</button>' : ''}${n ? '<button class="btn" data-act="add-bean">+ 새 원두</button>' : ''}</header>
  ${ask ? lastRow(s) : ''}
  ${n ? `<div class="shelf n${Math.min(n, 5)}">${list.map(b => poster(b, b === cur, n === 1)).join('')}</div>` : '<div class="acts"><button class="btn main" data-act="add-bean">+ 새 원두</button><a class="btn" href="#plan">원두 없이 내리기</a></div>'}`;
  if (n) document.querySelector('.shelf').scrollLeft = shelfAt[1]; arts($('view-brew')); lamps();
}
// 이름 끝의 가공 방식은 다음 줄에 옅게 적는다
const PROCESS = /^(.*?\S)\s+((?:(?:더블|풀리|화이트|옐로우?|레드|블랙|카보닉|이스트)\s+)?(?:내추럴|네추럴|워시드|허니|무산소(?:\s?발효)?|애너로빅|아나에어로빅|매서레이션|펄프드\s?내추럴|웻\s?헐드|디카페인|natural|washed|honey|anaerobic))$/i;
const named = b => { const m = PROCESS.exec(b.name); return m ? `${esc(m[1])} <i>${esc(m[2])}</i>` : esc(b.name); };
// 맨 위의 띠: 향마다 색 하나, 그 아래 당겨 찍은 사진 한 칸. 코치 창에는 사진 파일이 없어 색만 남는다
const hues = b => { const l = bands(b), n = l.length; return ` style="--hue:linear-gradient(90deg,${l.map((o, i) => `${o.color} ${i / n * 100}% ${(i + 1) / n * 100}%`).join()})"`; };
const band = b => `<div class="bd">${embedded() ? '' : `<canvas data-art="${esc(b.id)}" data-band aria-hidden="true"></canvas>`}</div>`;
// 원두 하나. 곡선은 마지막에 내린 샷의 압력이고, 압력을 잰 샷이 없으면 내릴 곡선이다. 어디를 눌러도 그 원두를 내리는 법으로 간다. solo: 하나뿐일 때는 옆으로 넓게
function poster(b, cur, solo) {
  const to = (cur ? 'class="bag hero" draggable="false" href="#plan"' : `class="bag" draggable="false" data-act="${b.wait ? 'got-bean' : 'use-bean'}" data-id="${esc(b.id)}" href="${b.wait ? '#brew' : '#plan'}"`) + hues(b), from = originOf(b);
  const head = `${band(b)}<div class="nm"><p>${esc(b.wait ? dots([b.roaster, '배송 중']) : b.roaster || (b.example ? '예시' : ' '))}</p><h2>${named(b)}</h2><span>${esc(dots([from === OTHER || b.name.includes(from) ? '' : from, b.level]))}</span><span class="cn">${esc(cupOf(b).slice(0, 6).join(', '))}</span></div>`, go = t => (solo ? `<b class="btn main">${t}</b>` : '');
  const su = planOf(b.id), s = beanShots(b.id).find(x => sees(x, 'p')), r = su.recipe, T = (s && s.taste) || {}, left = b.wait ? null : stock(b), c = cost(b, aimed(su)), f = (k, v, u = '', x = '') => `<div${x}><dt>${k}</dt><dd>${v}<small>${u}</small></dd></div>`;
  if (b.wait) return `<a ${to} data-wait>${head}<div class="cv yet"><p><b>레시피</b><span>${r.holdP}바 · ${r.total}초</span></p>${spark(drawn(r), r.total, 'big')}</div><p class="got">도착하면 무게 재기</p><dl class="facts">${b.size ? f('주문한 양', n1(b.size), 'g') : ''}${c ? f('한 잔', won(c.cup), '원') : ''}</dl>${go('무게 재기')}</a>`;
  return `<a ${to}>${head}<div class="cv"><p><b>${s ? `${dayName(s.at)} 추출` : '레시피'}</b><span>${s ? dots([T.overall != null && `${T.overall}점`, `${Math.round(s.endT)}초`]) : `${r.holdP}바 · ${r.total}초`}</span></p>${s ? spark(s.data, s.endT, 'big') : spark(drawn(r), r.total, 'big')}</div>
    ${life(b, true) || '<i></i>'}<dl class="facts">${f('분쇄도', esc(su.grind))}${left ? f('남은 양', left.cups || n1(left.g), left.cups ? '잔' : 'g', left.cups < 3 ? ' class="low"' : '') : ''}${c ? f('한 잔', won(c.cup), '원') : ''}</dl>${go('이 원두로 내리기')}</a>`;
}
function goneBeans() {
  const cur = db.setup.beanId, l = grouped().done.filter(b => b.id !== cur), f = $('dlg-form'), top = b => Math.max(0, ...beanShots(b.id).map(s => (s.taste && s.taste.overall) || 0));
  pop('gone', `${bar('다 마신 원두')}<div class="gone">${l.map(b => `<button type="button" class="bn" data-act="bean-menu" data-id="${esc(b.id)}">${art(b, true)}<span class="t"><b>${esc(b.name)}</b><small>${esc(b.roaster || '')}</small></span><small>${top(b) ? `최고 ${top(b)}점` : ''}</small></button>`).join('')}</div>`); arts(f);
}
// 저울과 압력계가 이어져 있는지. 빠진 것이 있으면 그 자리에서 연결한다
const NAME = { scale: '저울', em: '압력계' }, weak = r => gear.live(r) && gear[r].battery > 0 && gear[r].battery <= 15;
function lamps() {
  const el = $('lamps'); if (!el) return; const off = ['scale', 'em'].filter(r => gear[r].status === 'off'), w = following() ? flow.load : gear.live('scale') ? zero.w : 0;
  const lamp = r => (off.includes(r) ? '' : `<span class="${gear[r].status}${weak(r) ? ' weak' : ''}">${NAME[r]}${gear[r].status === 'retry' ? ' 찾는 중' : weak(r) ? ` 배터리 ${gear[r].battery}%` : r === 'scale' && Math.abs(w) >= 1 ? ` ${w.toFixed(1)}g` : ''}</span>`);
  put(el, lamp('scale') + lamp('em') + (off.length ? `<button class="btn" data-act="connect">${off.length > 1 ? '기기' : NAME[off[0]]} 연결</button>` : ''));
}
// 왼쪽에 원두 그림이 있는 창
function pictured(kind, b, html) {
  pop(kind, `<div class="pb">${art(b)}${['menu', 'bean'].includes(kind) ? '<button type="button" class="re" data-act="reart">다른 그림</button>' : ''}</div><div class="in">${html}</div>`, { id: b.id, cls: 'pic' }); arts($('dlg-form'), b);
}
function beanMenu(id) {
  const b = by(db.beans, id), from = $('dlg').open && $('dlg-form').dataset.kind === 'gone' ? prevBtn('gone-beans', '다 마신 원두로') : ''; if (!b) return; const n = beanShots(id).length, left = b.done ? null : stock(b), paid = bills(b, db.beans), c = cost(b, aimed(planOf(b.id))), it = (act, t) => `<button type="button" data-act="${act}" data-id="${esc(id)}">${t}</button>`;
  pictured('menu', b, `${bar(esc(b.name), `${esc([b.roaster, b.level, b.cup].filter(Boolean).join(' · '))}${b.title && b.title !== b.name ? `<br>${esc(b.title)}` : ''}`, from)}${life(b)}${left ? `<div class="stock"><p><b>${n1(left.g)}g 남음</b><span>${left.cups}잔쯤 · ${left.size}g 가운데</span></p><div class="meter"><i style="width:${Math.round(left.g / left.size * 100)}%"></i></div></div>` : ''}${c ? `<div class="stock"><p><b>한 잔 ${won(c.cup)}원</b><span>100g ${won(c.per100)}원 · ${n1(c.size)}g ${won(c.price)}원</span></p></div>` : ''}${paid.length > 1 ? `<table class="paid"><caption>구매처별 100g 가격</caption>${paid.map(x => `<tr${x.now ? ' class="on"' : ''}><th scope="row">${esc(x.roaster || '–')}</th><td>${x.now ? '지금 봉투' : x.roast ? `${+x.roast.slice(5, 7)}월 로스팅` : ''}</td><td>${won(x.per100)}원</td></tr>`).join('')}</table>` : ''}<div class="menu pairs">${b.done ? it('use-bean', '다시 꺼내서 내리기') : ''}${n ? it('bean-log', `샷 ${n}개 보기`) : ''}${b.care && !b.done && !n ? it('weigh-bean', '저울로 무게 재기') : it('new-bag', '같은 원두를 새로 샀어요')}${c ? '' : it('price-bean', '가격 적기')}${it('edit-bean', left ? '남은 양과 원두 정보 수정' : '원두 정보 수정')}${b.done ? '' : it('pin-bean', b.pin ? '고정 해제' : '맨 앞에 고정') + it('done-bean', '다 마셨어요')}${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">판매처 열기</a>` : ''}</div>`);
}
function beanOpts(val) {
  const { groups, done } = grouped(), now = done.filter(b => b.id === val), list = now.length ? [...groups, { name: '다 마심', beans: now }] : groups;
  const one = g => opts(g.beans.map(b => [b.id, b.name]), val), none = by(db.beans, val) ? '' : val || '';
  return (list.length > 1 ? list.map(g => `<optgroup label="${esc(g.name)}">${one(g)}</optgroup>`) : list.map(one)).join('') + opts([[none, '원두 미지정']], val);
}

/* ───── 내리는 법 ───── */
const PLACE = { grind: 0, dose: 0, water: 0, yield: 1, piP: 1, piT: 1, ramp: 1, holdP: 1, endP: 1, total: 1 }, spot = k => (PLACE[k] ? db.setup.recipe : db.setup), valueOf = k => (k === 'dose' ? aimDose() : spot(k)[k]);
const LIMIT = { grind: [0, 200], dose: [5, 30], water: [80, 100], yield: [10, 100], piP: [0, 6], piT: [0, 40], ramp: [1, 30], holdP: [1, 12], endP: [0, 12], total: [10, 90] };
const stepper = (key, label, step, unit, base) => `<div class="line"><label for="s-${key}">${label} (${unit})<small data-base="${key}">기준 ${base}</small></label><div class="step"><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><input id="s-${key}" data-set="${key}" type="number" inputmode="decimal" step="any" value="${esc(valueOf(key))}"><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></div></div>`;
// 큰 숫자 하나와 그 아래 고르는 것 하나
const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, MINUS = ico('M5.500 12h13'), PLUS = ico('M5.500 12h13M12 5.500v13'), CHEV = ico('M6 9.500l6 6 6-6');
const dial = (key, label, unit, step, id, list, val, more = '') => `<div class="cl" data-cl="${key}"><p><label for="s-${key}">${label}</label><small></small><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></p>
  <div class="nu"><span class="grow"><input id="s-${key}" data-set="${key}" type="number" inputmode="decimal" step="any"></span><i>${unit}</i></div><label class="cap"><b>${esc((list.find(x => String(x[0]) === String(val)) || [0, '–'])[1])}</b>${CHEV}<select id="s-${id}" data-set="${id}" aria-label="${{ basketId: '바스켓', grinderId: '그라인더', preheat: '예열', recipe: '레시피' }[id]}">${opts(list, val)}</select></label>${more}</div>`;
let openMore = false;
function renderPlan() {
  const su = db.setup, r = su.recipe, b = by(db.beans, su.beanId), g = grinderOf(su.grinderId), names = l => l.map(x => [x.id, x.name]), fit = how.fitOf(db, su), l = su.beanId ? beanShots(su.beanId) : [];
  $('view-plan').innerHTML = `<div class="first"><header class="ph"><a class="back" href="#brew" aria-label="원두 고르기로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>${b ? `<button type="button" class="tb" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴">${art(b, true)}</button>` : ''}<div class="name"><h1>${esc(beanName(su.beanId))}</h1>${b ? `<p>${esc([...aboutBean(b), b.cup].filter(Boolean).join(' · '))}</p>` : ''}</div>${(db.advice || []).length ? '<button type="button" class="btn" data-act="advice">코치 내역</button>' : ''}${b ? `<button type="button" class="back" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/></svg></button>` : ''}</header>
  <div class="cols">${dial('dose', '원두', 'g', 0.1, 'basketId', names(myBaskets(su.basketId)), su.basketId, `<label class="tog">종이필터<input type="checkbox" role="switch" id="s-paper" data-set="paper"${su.paper ? ' checked' : ''}></label>`)}${dial('grind', '분쇄도', '', g.step < 1 ? 0.1 : 1, 'grinderId', names(db.grinders), su.grinderId)}${dial('water', '물', '℃', 1, 'preheat', [3, 2, 1].map(x => [x, `예열 ${x}단계`]), su.preheat)}${dial('yield', '추출', 'g', 1, 'recipe', [['fit', '원두 기준'], ...(r.id === 'fit' || by(db.recipes, r.id) ? [] : [[r.id || '', r.name || '지금 설정']]), ...names(db.recipes)], r.id || '')}</div>
  <div class="cr" id="course"></div>
  <footer><div id="word"></div><button type="button" class="btn main go" data-act="go">추출 시작</button></footer></div>
  <details id="more"${openMore ? ' open' : ''}><summary>압력 곡선 바꾸기</summary><p class="std"><b>${esc(fit.label)}</b> 기준<button type="button" class="link" data-act="why">기준값과 이유</button></p><div class="lines">${stepper('piP', '적시기 압력', 0.5, '바', fit.recipe.piP)}${stepper('piT', '적시기 시간', 1, '초', fit.recipe.piT)}${stepper('ramp', '가압 시간', 1, '초', fit.recipe.ramp)}${stepper('holdP', '유지 압력', 0.5, '바', fit.recipe.holdP)}${stepper('endP', '끝 압력', 0.5, '바', fit.recipe.endP)}${stepper('total', '예상 시간', 1, '초', fit.recipe.total)}
  <label class="check">추출할 때 기준 샷 겹쳐 보기<input type="checkbox" id="s-ghost" data-set="ghost"${db.settings.ghost ? ' checked' : ''}></label></div>
  <div class="acts2"><button type="button" class="link" data-act="save-recipe">새 레시피로 저장</button>${by(db.recipes, r.id) && !by(RECIPES, r.id) ? '<button type="button" class="link" data-act="del-recipe">이 레시피 삭제</button>' : ''}</div></details>
  ${l.length ? `<h3 class="day"><b>이 원두로 내린 샷</b></h3>${maps(l)}<ul class="shots">${l.slice(0, 6).map(s => shotRow(s, dayName(s.at), [new Set(l.map(x => x.setup.basketId)).size > 1 && basketOf(s.setup.basketId).name])).join('')}</ul>${l.length > 6 ? `<button type="button" class="link" data-act="bean-log" data-id="${esc(su.beanId)}">샷 ${l.length}개 모두 보기</button>` : ''}` : ''}`;
  $('more').addEventListener('toggle', e => (openMore = e.target.open)); arts($('view-plan')); planLive();
}
// 값이 바뀔 때마다 고쳐 쓰는 부분. 누르고 있는 단추와 적고 있는 칸은 새로 그리지 않는다
const CELL = { dose: 'dose', grind: 'grind', water: 'water', preheat: 'water', yield: 'yield', total: 'yield' };
function planLive() {
  const su = db.setup, r = su.recipe, was = lastOf(su), left = stock(by(db.beans, su.beanId)), c = change(), keys = (c && c.keys) || [], old = was && { dose: aimed(was.setup), grind: was.setup.grind, water: was.setup.water, yield: was.recipe.yield };
  for (const el of $('view-plan').querySelectorAll('.cl')) {
    const k = el.dataset.cl, i = $('s-' + k), v = String(valueOf(k)); el.classList.toggle('on', keys.some(x => CELL[x] === k)); if (i !== document.activeElement) i.value = v;
    i.parentElement.dataset.v = i.value || '0'; const far = k === 'grind' && su.grinderId === 'domus' && su.grind > 10; // 핸드드립 눈금을 그대로 둔 것
    el.querySelector('small').textContent = far ? '너무 굵어요' : old && old[k] !== valueOf(k) ? `지난번 ${old[k]}` : k === 'yield' ? `${r.total}초쯤` : k === 'dose' && left && left.g < aimDose() ? `${n1(left.g)}g 남음` : '';
  }
  for (const el of $('view-plan').querySelectorAll('[data-base]')) el.classList.toggle('off', el.textContent !== `기준 ${valueOf(el.dataset.base)}`);
  put($('course'), course(r, t => guideP(r, t), keys)); put($('word'), word());
}
// 지난번 맛이 어땠고, 그래서 이번에 무엇을 바꾸는지 한마디로
const pastTaste = s => { const T = s.taste || {}; return [balWord(T), score(T)].filter(Boolean).join(' · '); };
const plain = k => ['dose', 'grind', 'water', 'preheat', 'yield'].includes(k); // 큰 숫자로 이미 보이는 것
function word() {
  const su = db.setup, c = change(), s = lastOf(su), x = s && how.lesson(db, s), past = s && rated(s) ? '지난번 ' + pastTaste(s) : '', same = s && !how.moved(su, s);
  const line = (top, main, act = '', more = '') => `${top ? `<p>${esc(top)}</p>` : ''}<p${c ? ' class="changed"' : ''}><b>${esc(main)}</b>${more ? `<span>${esc(more)}</span>` : ''}${act}</p>`, link = (act, t) => `<button type="button" class="link" data-act="${act}">${t}</button>`;
  if (c) return line(c.adviceId ? '코치 제안' : past, c.title, link('drop-change', c.adviceId ? '적용 안 함' : '지난번대로'), (c.keys || []).every(plain) ? '' : c.detail);
  if (!s) return su.beanId && beanShots(su.beanId).length ? line('이 바스켓과 그라인더로는 처음이에요', '분쇄도는 어림한 값이에요') : how.fits(db, su) ? line('처음 내리는 원두예요', `${how.fitOf(db, su).label}에 맞춘 시작값`, link('why', '이유 보기')) : line('처음 내리는 원두예요', '시작값과 다르게 맞췄어요', link('to-fit', '시작값대로'));
  if (!same) return line(past, '지난번과 다르게 맞췄어요', link('as-last', '지난번대로'));
  if (!past) return line(`${when(s.at)}에 내린 샷`, '맛을 적으면 다음에 바꿀 것을 알려 드려요', `<a class="link" href="#shot/${esc(s.id)}">맛 적기</a>`);
  return x.good || x.wait ? line(past, '그대로 한 번 더') : line(past, x.title, link('take', '적용'), (Object.keys((x.apply || {}).setup || {}).length ? '' : x.detail));
}
// 이 원두를 무엇에 맞췄는지, 값마다 까닭 한 줄
function openWhy() {
  const su = db.setup, f = how.fitOf(db, su), r = f.recipe, s = lastOf(su), grind = s ? su.grind : how.startGrind(db, su), row = (k, v, u, why) => `<div><dt>${k}</dt><dd><b>${esc(v)}<small>${u}</small></b><span>${esc(why)}</span></dd></div>`;
  pop('fit', `${bar(s ? '이 원두의 기준값' : '이 원두의 시작값', esc(f.label))}
    <dl class="why">${row('분쇄도', grind, '', s ? '내린 샷의 맛으로 맞춘 값' : f.why.grind)}${row('물', f.water, '℃', `예열 ${f.preheat}단계 · ${f.why.water}`)}${row('추출', r.yield, 'g', `원두의 ${n1(r.yield / aimed(su))}배 · ${f.why.yield}`)}${row('적시기', r.piT, '초', `${r.piP}바 · ${f.why.pi}`)}${row('압력', r.holdP === r.endP ? r.holdP : `${r.holdP}→${r.endP}`, '바', f.why.hold)}</dl>
    <p class="tip">첫 잔을 위한 어림값이에요. 맛을 적으면 한 가지씩 고쳐 나가요.</p>
    ${how.fits(db, su) ? '' : '<div class="acts2"><button class="btn main" type="button" data-act="to-fit">이 값으로 맞추기</button></div>'}`);
}
function useFit() {
  const was = db.setup; db.setup = how.toFit(db, { ...was }); how.asIs(db, db.setup); keepWeight(); persist(); if ($('dlg').open) $('dlg').close(); redraw(); toast('이 원두의 기준값으로 맞췄어요.', () => { db.setup = was; persist(); redraw(); });
}
// 적는 동안에도 칸이 글자만큼 늘어나 단위가 바로 옆에 붙는다
document.addEventListener('input', e => { const i = e.target, box = i.parentElement; if (box && box.classList.contains('grow') && !i.validity.badInput) box.dataset.v = i.value || '0'; });
// 숫자 칸을 누르면 적힌 숫자가 통째로 골라져, 지우지 않고 바로 새로 적는다
document.addEventListener('focusin', e => { const i = e.target; if (!i.matches('input')) return; i.enterKeyHint = i.enterKeyHint || 'done'; if (i.type === 'number') { i.select(); setTimeout(() => document.activeElement === i && i.select()); } });
// 자판의 완료는 자판만 내린다. 칸이 하나뿐인 창에서는 저장까지 한다
document.addEventListener('keydown', e => { const i = e.target; if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !i.matches('input:not([type=checkbox],[type=file])') || (i.form && [...i.form.elements].filter(x => x.matches('input,select,textarea')).length < 2)) return; e.preventDefault(); i.blur(); });
// 값 하나를 바꾼다. 화면에 그 칸이 없어도 된다
function setNum(key, v) {
  const su = db.setup, lim = LIMIT[key], i = $('s-' + key); v = parseFloat(v);
  if (isFinite(v)) { v = r2(Math.min(lim[1], Math.max(lim[0], v))); if (key !== 'dose') spot(key)[key] = v; else if (su.aim != null) su.aim = v; else su.dose = v; }
  if (i) i.value = valueOf(key); touched(); if (held) persistSoon(); else persist(); if (view === 'plan') planLive(); else if (view === 'go') paint();
}
// 바꾸기로 한 값을 직접 고쳤으면 그 뒤로는 손대지 않는다
const touched = () => { const su = db.setup; if (su.changed && !holds(su)) { su.changed = null; how.asIs(db, su); } };
const redraw = () => { if (view === 'plan') renderPlan(); else if (view === 'brew') renderHome(); else if (view === 'go') paint(); };
function setSetup(key, el) {
  const su = db.setup; if (LIMIT[key]) return setNum(key, el.value);
  if (key === 'ghost') db.settings.ghost = el.checked;
  else if (key === 'paper') su.paper = el.checked;
  else if (key === 'recipe') { const x = el.value === 'fit' ? how.fitOf(db, su).recipe : by(db.recipes, el.value); if (x) su.recipe = { ...x }; touched(); }
  else if (key === 'preheat') { su.preheat = +el.value; touched(); }
  else { su[key] = el.value; su.changed = null; su.grind = how.startGrind(db, su); if (key === 'basketId') su.paper = paperOf(el.value); how.learn(db, su); }
  persist(); redraw(); const now = $('s-' + key); if (now && view === 'plan') now.focus({ preventScroll: true });
}
// − + 단추. 누르고 있으면 계속 바뀐다. 적던 칸이 있으면 거기 적힌 값에서 이어 간다
const bump = b => { const { key, step } = b.dataset, i = $('s-' + key), v = i && i === document.activeElement ? parseFloat(i.value) : NaN; setNum(key, r2((isFinite(v) ? v : valueOf(key)) + +step)); };
let hold = 0, held = false;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-step]'); clearTimeout(hold); held = false; if (!b || e.button) return;
  const go = () => { if (!b.isConnected || b.hidden) return; held = true; bump(b); hold = setTimeout(go, 90); }; hold = setTimeout(go, 450);
});
for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => clearTimeout(hold));

/* ───── 추출 화면 ───── */
// 저울 없이 같은 순서를 손으로 넘긴다. 저울 따라가기를 껐거나 연결 없이 내리기로 했을 때
const hand = () => !following() && (run.alone || db.settings.follow === false);
const early = () => flow.step === 'off' || flow.step === flow.first();
// 기기부터 연결할 차례인지. 저울만 있으면 첫 단계에서 한 번 권하고, 저울에 무언가 올리기 시작하면 넘어간다
const linking = () => rec.mode === 'idle' && !hand() && (!following() || !run.noEm && gear.em.status === 'off' && early() && flow.load < 5);
const grindNow = () => flow.step === 'pf' || flow.step === 'glass' && flow.use.pf === false && !hand(); // 포터필터를 재지 않으면 컵을 올리기 전에 간다
function seq() {
  const su = db.setup, st = flow.step, on = rec.mode !== 'idle' ? 3 : linking() ? -1 : grindNow() || st === 'lift' ? 1 : st === 'glass' ? 2 : 0;
  put($('seq'), [['원두', (got.beans ?? aimDose()) + 'g'], ['분쇄도', su.grind], ['물', su.water + '℃'], ['추출', su.recipe.yield + 'g']].map(([n, v], i) => `<li class="${i === on ? 'on' : i < on ? 'ok' : ''}"${i === on ? ' aria-current="step"' : ''}><span>${n}</span><b>${esc(v)}</b></li>`).join(''));
}
// 준비하는 동안 지금 할 일 한 줄과 누를 것
const btn = (act, t, main) => `<button class="btn${main ? ' main' : ''}" data-act="${act}">${t}</button>`, eul = n => n + (n === '저울' ? '을' : '를');
function task() {
  const st = flow.step, self = hand(), re = early() ? '' : btn('seq-reset', '처음부터');
  if (linking()) {
    const miss = following() ? 'em' : gear.live('em') ? 'scale' : '', seek = ['scale', 'em'].find(r => gear[r].status === 'retry'), can = supported();
    return [seek ? `${eul(NAME[seek])} 다시 찾는 중` : !can ? '여기서는 기기를 연결할 수 없어요' : miss ? `${NAME[miss]}도 연결해 주세요` : '저울과 압력계를 연결해 주세요', can ? '' : embedded() ? '' : 'Safari 확장 프로그램 beacio를 켜 주세요',
      (db.shots.some(real) ? '' : btn('sim', '연습 샷')) + btn('alone', miss ? `${NAME[miss]} 없이 내리기` : '연결 없이 내리기', !can) + (can ? btn('connect', `${miss ? NAME[miss] : '기기'} 연결`, true) : '')];
  }
  const bean = db.setup.beanId ? beanName(db.setup.beanId) : '';
  if (self) return st === 'pf' ? ['갈아서 포터필터에 담아 주세요', '', re + btn('seq-skip', '다음', true)] : st === 'lift' ? ['탬핑하고 끼워 주세요', '', re + btn('seq-skip', '다음', true)] : st === 'glass' ? ['컵을 놓고 물을 채워 주세요', '', re + btn('arm', '다음', true)] : ['원두를 재 주세요', bean, btn('seq-skip', '다음', true)];
  const em = gear.em.status === 'off' && !run.noEm ? btn('connect', '압력계 연결') : '', skip = btn('seq-skip', '건너뛰기'), swap = (got.alts || []).map(a => by(combos(), a.id)).filter(Boolean);
  if (!gear.live('scale')) return ['저울을 다시 찾는 중', '', btn('connect', '저울 연결')];
  if (st === 'off') return ['저울을 비워 주세요', '', skip + em];
  if (st === 'cup') return ['도징 컵을 저울에 올려 주세요', bean, skip + em];
  if (st === 'beans') return ['원두를 담아 주세요', bean, re + skip + em];
  if (st === 'pf') return ['갈아서 포터필터째 저울에 올려 주세요', '', re + skip + em];
  if (st === 'lift') return ['탬핑하고 끼워 주세요', '', re + swap.map(x => `<button class="btn" data-act="pf-swap" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('') + em];
  return [grindNow() ? '갈아서 끼우고 컵을 올려 주세요' : '컵을 저울에 올려 주세요', '', re + btn('arm', '건너뛰기') + em];
}
// 이번에 바꾸기로 한 것을, 그 값을 정하는 순간에 다시 보여 준다
const WHERE = { dose: ['dose'], grind: ['grind'], lift: ['note'], water: ['water', 'preheat'], ready: ['piP', 'piT', 'ramp', 'holdP', 'endP', 'yield'] };
const planAt = st => { const c = change(); return c && (c.keys || []).some(k => WHERE[st].includes(k)) ? c.detail : ''; };
// 준비하는 동안에는 지금 필요한 숫자 하나만 크게 보여 준다
function oneNow() {
  const su = db.setup, self = hand(), st = self && ['off', 'cup', 'beans'].includes(flow.step) ? 'cup' : flow.step, L = Math.max(0, flow.net()), g = L.toFixed(1), want = aimDose(), was = lastOf(su);
  if (st === 'off') return { name: '저울에 남은 무게', v: Math.max(0, flow.load).toFixed(1), u: 'g' };
  if (st === 'cup') return { name: '담을 원두', v: want, u: 'g', key: 'dose', by: 0.1, note: planAt('dose') };
  if (st === 'beans') { const d = r1(want - r1(L)); return { name: '원두', v: g, u: 'g', fill: L / want, note: L < 1 ? `목표 ${want}g` : Math.abs(d) <= 0.2 ? '딱 맞아요' : d > 0 ? `${d.toFixed(1)}g 더` : `${(-d).toFixed(1)}g 많아요` }; }
  if (grindNow()) return { name: '분쇄도', v: su.grind, key: 'grind', by: grinderOf(su.grinderId).step < 1 ? 0.1 : 1, note: planAt('grind') || (was && was.setup.grind !== su.grind ? `지난번 ${was.setup.grind}` : st === 'glass' ? `물 ${su.water}℃` : self ? planAt('lift') : '') };
  if (st === 'lift') {
    const pf = by(combos(), got.pfId), loss = got.beans != null && got.grounds != null ? r1(got.beans - got.grounds) : 0, tip = planAt('lift');
    if (got.grounds == null) return { name: '포터필터', v: (got.pf || L).toFixed(1), u: 'g', note: tip || (got.off != null ? '등록한 무게와 달라 원두 무게로 기록해요' : '설정에서 빈 무게를 재 두면 담긴 양도 나와요') };
    return { name: '담긴 커피', v: got.grounds.toFixed(1), u: 'g', note: tip || [pf && pf.name, loss >= 0.3 && `${loss.toFixed(1)}g 줄었어요`].filter(Boolean).join(' · ') };
  }
  return { name: '물 온도', v: su.water, u: '℃', key: 'water', by: 1, note: planAt('water') || (!self && L > 2 ? `저울 ${g}g` : `예열 ${su.preheat}단계`) };
}
const put = (n, v) => { if (n.dataset.v !== v) { n.innerHTML = v; n.dataset.v = v; } };
const meter = (n, x) => { n.hidden = x == null; if (x != null) n.firstElementChild.style.width = Math.round(Math.min(1, Math.max(0, x)) * 1000) / 10 + '%'; };
// 이번 샷과 견줄 샷. 정해 둔 기준 샷이 없으면 같은 원두와 바스켓으로 내린 지난 샷
const rival = () => { const su = db.setup; return once(`rival ${su.beanId} ${su.basketId} ${su.grinderId}`, () => { const r = refShot(), l = [r, lastOf(su), ...beanShots(su.beanId).filter(s => how.same(s.setup, su))], s = l.find(s => sees(s, 'p')) || l.find(s => sees(s, 'f', 'w')); return s && { s, name: s === r ? '기준 샷' : '지난 샷' }; }); };
// 준비하는 화면은 숫자 하나와 견줄 곡선, 추출하는 화면은 세 숫자와 곡선
function faces() {
  const idle = rec.mode === 'idle', link = linking(), g = idle && !link && sees((rival() || {}).s, 'p') ? rival() : null, el = $('echo');
  $('pair').hidden = !link; $('one').hidden = !idle || link; $('nums').hidden = $('live').hidden = idle; el.hidden = !g;
  if (g && el.dataset.v !== g.s.id + rev) { el.dataset.v = g.s.id + rev; el.innerHTML = `<p><b>${g.name}</b>${esc([`분쇄도 ${g.s.setup.grind}`, `${Math.round(g.s.endT)}초`, g.s.finalW != null && `${n1(g.s.finalW)}g`, score(g.s.taste)].filter(Boolean).join(' · '))}</p>${spark(g.s.data, g.s.endT, 'wide')}`; }
  if (link) put($('pair'), ['scale', 'em'].map(r => { const st = gear[r].status, tap = st === 'off' && supported(); return `<${tap ? 'button type="button" data-act="connect"' : 'div'} class="${st}"><i></i><b>${NAME[r]}</b><span>${{ on: '연결됨', retry: '찾는 중', off: '연결 전' }[st]}</span></${tap ? 'button' : 'div'}>`; }).join(''));
  else if (idle) {
    const o = oneNow(), was = $('one-name').dataset.v; if (was && was !== o.name) glide($('one'), 0, 16, 300); put($('one-name'), o.name); put($('one-num'), esc(o.v) + (o.u ? `<small>${o.u}</small>` : '')); put($('one-note'), esc(o.note || '')); meter($('one-meter'), o.fill); $('one').classList.toggle('set', !!o.key);
    for (const [id, k] of [['one-less', -1], ['one-more', 1]]) { const b = $(id); b.hidden = !o.key; if (o.key) { b.dataset.key = o.key; b.dataset.step = k * o.by; } }
  } else {
    const s = readNow(), w = rec.have(s), y = db.setup.recipe.yield, no = '<i>–</i>', lack = r => gear[r].status === 'off' && !run.sim && !run.isSim, noP = s.p == null && lack('em'), noW = w == null && lack('scale');
    // 없는 기기의 자리는 비워 두지 않는다
    $('n-p').parentElement.hidden = noP; $('n-w').parentElement.hidden = noW; $('live').classList.toggle('nop', noP && !guided()); $('live').classList.toggle('nof', noW);
    put($('n-t'), Math.max(0, rec.sec(now())).toFixed(1) + '<small>초</small>'); put($('n-p'), s.p == null ? no : s.p.toFixed(1) + '<small>바</small>');
    put($('n-w'), w == null ? no : Math.max(0, w).toFixed(1) + `<small>/ ${y}g</small>`); meter($('n-meter'), w == null ? null : w / y);
  }
}
const lowBattery = () => ['scale', 'em'].filter(weak).map(r => `${NAME[r]} 배터리 ${gear[r].battery}%`).join(' · ');
function strip() {
  seq();
  const el = $('strip'), m = rec.mode, r = db.setup.recipe, s = readNow(), w = rec.have(s), e = m === 'run' ? rec.sec(now()) : 0;
  let say = '', sub = '', acts = '';
  if (m === 'idle') { [say, sub, acts] = task(); sub = lowBattery() || sub; }
  else if (m === 'ready') {
    const cup = run.follow && by(kit().cups, got.cup), auto = run.isSim || (db.settings.auto && gear.live('em')); say = !auto ? '레버를 내리면서 시작을 누르세요' : run.follow ? '물을 채우고 레버를 내리세요' : '레버를 내리세요';
    sub = [cup && cup.name, run.follow && `물 ${db.setup.water}℃`, planAt('ready')].filter(Boolean).join(' · '); acts = btn('cancel', '취소') + (auto ? '' : btn('start', '시작', true));
    // 저장된 컵과 무게가 다르면 묻는다. 답하지 않고 레버를 내려도 그대로 추출된다
    if (run.follow && got.ask) { say = '처음 보는 컵이에요'; sub = `${flow.glass.toFixed(0)}g`; acts = btn('cup-pass', '그냥 추출') + btn('cup-save', '컵 추가', true); }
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
    acts = btn('stop', '정지', true);
  } else { say = '마지막 방울 받는 중'; }
  const box = $('view-go'), idle = m === 'idle', word = say.replace(/[\d.]+/g, ''); if (box.classList.contains('prep') !== idle) glide(document.querySelector('.stage'), 0, 0, 320); else if (strip.word !== word) glide($('say'), 0, 6, 200); strip.word = word;
  box.classList.toggle('prep', idle); box.classList.toggle('busy', m === 'run' || m === 'settle'); el.classList.toggle('now', m === 'run' && run.cue === 'now');
  put($('say'), esc(say)); put($('sub'), esc(sub)); put($('acts'), acts); faces();
}
function drawLive() {
  if (view !== 'go' || rec.mode === 'idle') return;
  const r = db.setup.recipe, s = readNow(), d = rec.data, g = db.settings.ghost ? rival() : null, e = d && d.t.length ? d.t[d.t.length - 1] : 0;
  live.draw({ data: d, live: true, ghost: g && g.s.data, ghostName: g && g.name, guide: guided() ? t => guideP(r, t) : null, guideEnd: r.total, target: r.yield, xMax: Math.max(40, Math.ceil((e + 4) / 10) * 10) });
  live.value('p', s.p, !guided() ? '' : `목표 <b>${(rec.mode === 'run' ? guideP(r, rec.sec(now())) : r.holdP).toFixed(1)}</b>바`);
  live.value('f', s.f);
}

/* ───── 기록 ───── */

const tasteWord = T => (!T || T.overall == null && T.balance == null ? '평가 전' : [balWord(T), T.spurt ? '물총 ' + SPURT[T.spurt] : ''].filter(Boolean).join(' · ') || '–');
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
  const cell = (x, y) => { const l = of(x).filter(s => bucket(s.taste.balance) === y); return `<div>${l.length ? `<a href="#shot/${esc(l[0].id)}" class="${avg(l) >= 4 ? 'good' : ''}" aria-label="분쇄도 ${esc(x)}, ${BAL[y + 2]}, ${n1(avg(l))}점, ${l.length}번">${n1(avg(l))}</a>` : ''}</div>`; };
  return `<section class="map"><p><b>분쇄도 ${esc(best)}에서 가장 좋았어요</b><span>${esc(basketOf(basketId).name)}</span></p><div class="grid" style="--n:${cols.length}">
    ${[-2, -1, 0, 1, 2].map(y => `<div class="r${y === 0 ? ' mid' : ''}"><span>${{ '-2': '신맛', 0: '딱 좋음', 2: '쓴맛' }[y] || ''}</span>${cols.map(x => cell(x, y)).join('')}</div>`).join('')}
    <div class="r foot"><span></span>${cols.map((x, i) => `<div>${i === 0 ? `<small>${fine ? '곱게' : '굵게'}</small>` : i === cols.length - 1 ? `<small>${fine ? '굵게' : '곱게'}</small>` : ''}<b>${esc(x)}</b></div>`).join('')}</div></div></section>`;
}
// 이 원두에서 어떤 향이 얼마나 났는지, 언제 가장 셌는지
function noteMap(list) {
  const p = profile(list); if (p.of < 3) return ''; const b = p.best;
  return `<section class="map prof"><p><b>${b ? `향은 분쇄도 ${esc(b.setup.grind)}, ${esc(b.setup.water)}℃에서 가장 셌어요` : '이 원두에서 느낀 향'}</b></p>${p.list.map(x => `<div><span>${esc(x.name)}</span><div class="meter"><i style="width:${Math.round(x.lv / 3 * 100)}%"></i></div><small>${x.n}번</small></div>`).join('')}</section>`;
}
const maps = l => { const x = [tasteMap(l), noteMap(l)].filter(Boolean); return x.length ? `<div class="maps">${x.join('')}</div>` : ''; };
// 한 줄로 줄인 평가와 피드백. 피드백은 코치에게 받은 것, 없으면 앱이 제안한 다음 한 가지
const tasteSum = T => [tasteWord(T), bucket(T.body) ? bodyWord(T) : '', ...(T.feel || []), T.aroma != null && `향 ${T.aroma}점`, noteWords(T).join(', ')].filter(x => x && x !== '–').join(' · ') || '–';
const advised = n => (n.title ? `${n.title.replace(/ 바꾸기$/, '')} ${n.detail}` : '');
const feedback = s => once('fb ' + s.id, () => { const [n] = s.coach || []; if (n) return ['코치', advised(n), n.text]; const x = rated(s) && how.lesson(db, s); return x && !x.wait && !x.good ? ['제안', x.title, x.detail] : null; });
function summary(s) {
  const T = s.taste || {}, f = feedback(s), memo = (T.memo || '').trim();
  return `<div class="sum"><p>${s.draft && !sameTaste(s.draft, T) ? '저장하지 않은 평가가 있어요' : esc(tasteSum(T))}</p>${memo ? `<p class="memo">${esc(memo)}</p>` : ''}${f ? `<p class="fb"><i>${f[0]}</i>${f[1] ? `<b>${esc(f[1])}</b> ` : ''}${esc(f[2])}</p>` : ''}</div>`;
}
// 샷 한 줄. subs: 시간과 추출량 아래에 적을 것들, pick: 편집 중이면 고른 샷들
const shotRow = (s, at, subs, pick) => { const T = s.taste || {}, more = subs.filter(Boolean).join(' · '); return `<li><a href="#shot/${esc(s.id)}" data-id="${esc(s.id)}"${pick ? ` role="checkbox" aria-checked="${pick.has(s.id)}"` : ''}>${pick ? '<i class="tick"></i>' : ''}${spark(s.data, s.endT)}<div class="what"><b>분쇄도 ${esc(s.setup.grind)}</b>${tags(s)}<span class="num">${esc(at)} · ${Math.round(s.endT)}초 · ${n1(s.finalW)}g</span>${more ? `<span>${esc(more)}</span>` : ''}</div>${summary(s)}<div class="score" aria-label="총점">${T.overall != null ? T.overall : '–'}</div></a></li>`; };
// 기록 화면에 보이는 샷. 원두나 점수로 걸러 볼 수 있다
const usedBeans = () => once('usedBeans', () => { const seen = [...new Set(latest().map(s => s.setup.beanId))]; return seen.map(id => by(db.beans, id)).filter(Boolean); });
const logBean = () => latest().filter(s => !filter.bean || s.setup.beanId === filter.bean), logList = () => logBean().filter(s => !filter.good || (s.taste && s.taste.overall >= 4));
const pastBeans = l => { const on = l.find(b => b.id === filter.bean); return l.length ? `<label class="cap${on ? ' on' : ''}"><b>${esc(on ? on.name : '다 마신 원두')}</b>${CHEV}<select id="log-bean" aria-label="다 마신 원두">${opts([['', '모두 보기'], ...l.map(b => [b.id, b.name])], on ? on.id : '')}</select></label>` : ''; };
function renderLog() {
  const pool = latest(), used = usedBeans(), chips = used.length > 1 || pool.length > 6; if (!chips || !used.some(b => b.id === filter.bean)) filter.bean = ''; if (!chips) filter.good = false;
  const list = logList(), page = list.slice(0, most), many = k => new Set(pool.map(s => s.setup[k])).size > 1, baskets = many('basketId'), grinders = many('grinderId'), papers = many('paper');
  const chip = (id, name, on) => `<button type="button" data-act="f-log" data-id="${esc(id)}" aria-pressed="${on}">${esc(name)}</button>`;
  // 날짜와 원두로 묶는다. 원두를 하나만 쓰거나 골라 볼 때는 이름을 되풀이하지 않는다
  let html = '', day = null, bean = null;
  for (const s of page) {
    const d = dayName(s.at), b = s.setup.beanId, name = used.length > 1 && !filter.bean ? beanName(b) : '';
    if (d !== day || (name && b !== bean)) { html += `${html ? '</ul>' : ''}<h3 class="day">${d !== day ? `<b>${d}</b>` : ''}${name ? `<span>${esc(name)}</span>` : ''}</h3><ul class="shots${picked ? ' picking' : ''}">`; day = d; bean = b; }
    html += shotRow(s, clock(s.at), [baskets && basketOf(s.setup.basketId).name, papers && s.setup.paper && '종이필터', grinders && grinderOf(s.setup.grinderId).name], picked);
  }
  $('view-log').innerHTML = `<div class="top"><h2>${picked ? (picked.size ? `${picked.size}개 선택` : '지울 샷을 고르세요') : '기록'}</h2>${picked ? `<button class="btn" data-act="pick-all">${picked.size === page.length ? '선택 해제' : '모두 선택'}</button><button class="btn danger" data-act="pick-del"${picked.size ? '' : ' disabled'}>삭제</button><button class="btn main" data-act="pick">완료</button>` : pool.length ? '<button class="btn" data-act="pick">편집</button>' : ''}</div>
  ${picked ? '' : `${chips ? `<div class="chips filters">${chip('good', '4점 이상', filter.good)}${used.length > 1 ? used.filter(b => !b.done).map(b => chip(b.id, b.name, filter.bean === b.id)).join('') + pastBeans(used.filter(b => b.done)) : ''}</div>` : ''}${dueText()}${filter.bean || used.length === 1 ? maps(logBean()) : ''}`}
  ${html ? `${html}</ul>` : `<div class="empty"><h3>${pool.length ? '맞는 샷이 없어요' : '아직 기록이 없어요'}</h3>${pool.length ? '' : '<a class="btn main" href="#brew">추출하러 가기</a>'}</div>`}
  ${list.length > page.length ? '<button class="btn more" data-act="more-log">이전 샷 더 보기</button>' : ''}`;
}
// 지난 샷이 바뀌었으면 다음 샷에 넣어 둔 것도 다시 정한다
const relearn = () => rec.mode === 'idle' && how.learn(db, db.setup);
// 지운 샷은 잠시 되돌릴 수 있다
function dropShots(ids) {
  const old = db.shots.slice(), beans = back => s => lose(by(db.beans, s.setup.beanId), s, back); old.filter(s => ids.has(s.id)).forEach(beans(false)); db.shots = db.shots.filter(s => !ids.has(s.id)); relearn(); persist();
  toast(ids.size > 1 ? `샷 ${ids.size}개를 삭제했어요.` : '샷을 삭제했어요.', () => { const now = new Set(db.shots.map(s => s.id)), more = old.filter(s => ids.has(s.id) && !now.has(s.id)); more.forEach(beans(true)); db.shots = [...db.shots, ...more].sort((a, b) => b.at - a.at); relearn(); persist(); route(); });
}

// 저울과 압력계가 적은, 내가 실제로 한 추출
function didRow(s) {
  const d = measure(s), m = s.measured || {}; if (!d && !m.beans && !m.glass) return '';
  const parts = [m.beans && `원두 ${n1(m.beans)}g`, m.grounds && `담긴 커피 ${n1(m.grounds)}g`, m.pfName, m.cup, d && (d.piT ? `${n1(d.piP)}바로 ${d.piT}초 적시기` : '적시기 없음'), d && `${d.ramp}초 동안 가압`, d && `${n1(d.holdP)}바 유지`, d && Math.abs(d.endP - d.holdP) >= 0.5 && `끝 ${n1(d.endP)}바`];
  return `<div class="did"><p>${esc(dots(parts))}</p><div class="acts2">${m.glass && !m.cup ? `<button class="btn" data-act="name-cup">컵 이름 붙이기</button>` : ''}${d ? '<button class="btn" data-act="use-did">이 추출을 레시피로</button>' : ''}</div></div>`;
}
// 추출이 어떻게 흘렀는지. 적는 동안에는 한 줄만, 저장하면 맛 아래에 펼친다
function flowCard(s) {
  const x = readShot(s); if (!x) return '';
  return `<section class="flowed"><h4>추출</h4><b>${esc(x.say)}</b>${x.tie ? `<p>${esc(x.tie)}</p>` : ''}<dl>${x.rows.map(r => `<div${r.off ? ' class="off"' : ''}><dt>${r.k}</dt><dd>${esc(r.v)}</dd><dd>${esc(r.say)}</dd></div>`).join('')}</dl></section>`;
}
let openDeep = false, moreFeel = false, keptAt = -9;
/* 평가는 저장을 눌러야 기록이 된다. 적는 동안에는 s.draft에 따로 두어, 취소하면 저장된 것으로 돌아가고 앱을 닫아도 적던 것이 남는다 */
const penned = s => s.draft || s.taste || {}, writing = s => !!s.draft || blank(s.taste), pen = s => (s.draft = s.draft || { notes: [], memo: '', ...JSON.parse(JSON.stringify(s.taste || {})) });
function keepTaste(s) { if (!s || !s.draft) return; if (!sameTaste(s.draft, s.taste)) s.ratedAt = Date.now(); s.taste = s.draft; delete s.draft; keptAt = now(); relearn(); persist(); }
function dropTaste(s) { const was = s.draft, id = s.id; delete s.draft; persist(); if (!sameTaste(was, s.taste)) toast(blank(s.taste) ? '적던 평가를 지웠어요.' : '고치기 전으로 돌아갔어요.', () => { const x = by(db.shots, id); if (!x) return; x.draft = was; persist(); if (view === 'shot' && shotId === id) renderShot(); }); }
// 저장하지 않고 다른 화면으로 갔다. 적던 것은 그대로 두고, 그 자리에서 저장할 수 있게 한다
function leaveTaste(id) {
  const s = by(db.shots, id); if (!s || !s.draft) return; if (sameTaste(s.draft, s.taste)) { delete s.draft; return persist(); }
  toast('평가를 저장하지 않았어요.', () => { keepTaste(by(db.shots, id)); route(); }, '저장'); toast.of = id; // 그 샷으로 돌아오면 거둔다
}
// 저장한 평가. 보기만 하고, 고치려면 고치기를 누른다
function tasteCard(s, prev) {
  const T = s.taste, l = prev[0], was = l && l.taste && l.taste.overall != null ? `지난번 ${l.taste.overall}점` : '', on = T.balance != null || T.body != null, feel = [...(T.feel || []), T.spurt != null && `물총 ${SPURT[T.spurt]}`].filter(Boolean), memo = (T.memo || '').trim();
  return `<section class="mine"><header><b>${T.overall != null ? `${T.overall}<small>점</small>` : '–'}</b><span>${was}</span><button type="button" class="link" data-act="edit-taste">고치기</button></header>
    ${on || feel.length ? `<div class="tw"><div>${on ? `<h4>${esc(padWord(T))}</h4>` : ''}${feel.length ? `<p>${esc(dots(feel))}</p>` : ''}</div>${on ? padHtml(T, prev, true) : ''}</div>` : ''}
    ${(T.notes || []).length ? `<div class="chips scent">${[...T.notes].sort((a, b) => ((T.lv || {})[b] || 0) - ((T.lv || {})[a] || 0)).map(n => noteChip(n, T, true)).join('')}</div>` : ''}
    ${memo ? `<p class="memo">${esc(memo)}</p>` : ''}</section>`;
}
/* 맛 적기. 총점, 맛 지도, 이 원두의 향, 마신 뒤의 느낌, 물총 순서 */
const spotX = v => 50 + v * 21, spotY = v => 50 - v * 19; // -2~2를 지도 안의 자리(%)로
function padHtml(T, prev, still) {
  const past = prev.filter(x => x.taste && x.taste.balance != null).slice(0, 5), pos = t => `left:${spotX(t.balance)}%;top:${spotY(t.body || 0)}%`, on = T.balance != null || T.body != null, now = { balance: T.balance || 0, body: T.body || 0 }, l = past[0];
  const trail = on && l ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="${spotX(l.taste.balance)}" y1="${spotY(l.taste.body || 0)}" x2="${spotX(now.balance)}" y2="${spotY(now.body)}"/></svg>` : '';
  return `<div class="pad${still ? ' still' : ''}"${still ? ` role="img" aria-label="${esc(padWord(T))}"` : ' id="pad"'}><i class="ring"></i><span class="l">시다</span><span class="r">쓰다</span><span class="t">진하다</span><span class="b">묽다</span>${trail}${past.map((x, i) => `<i class="was${i ? '' : ' last'}" style="${pos(x.taste)}"></i>`).reverse().join('')}${on ? `<i class="now" style="${pos(now)}"></i>` : ''}</div>${still ? '' : `
    <div class="hide"><label>신맛과 쓴맛<input type="range" min="-2" max="2" step="0.5" value="${now.balance}" data-pad="balance" aria-valuetext="${esc(balWord(T) || '평가 전')}"></label><label>농도<input type="range" min="-2" max="2" step="0.5" value="${now.body}" data-pad="body" aria-valuetext="${esc(bodyWord(T) || '평가 전')}"></label></div>`}`;
}
const padWord = T => (T.balance == null && T.body == null ? '가까운 곳을 눌러요' : !bucket(T.balance) && !bucket(T.body) ? BAL[2] : [bucket(T.balance) ? balWord(T) : '', bucket(T.body) ? bodyWord(T) : ''].filter(Boolean).join(' · '));
const noteChip = (n, T, still) => { const on = (T.notes || []).includes(n), lv = on ? (T.lv || {})[n] || 0 : 0; const pips = '<i class="pips" aria-hidden="true"><b></b><b></b><b></b></i>', say = esc([n, LV[lv]].filter(Boolean).join(' ')); return still ? `<span data-lv="${lv}" role="img" aria-label="${say}">${esc(n)}${lv ? pips : ''}</span>` : `<button type="button" data-note="${esc(n)}" aria-pressed="${on}" data-lv="${lv}" aria-label="${say}">${esc(n)}${pips}</button>`; };
function notesHtml(s) {
  const b = by(db.beans, s.setup.beanId), T = penned(s), list = palette(b, beanShots(s.setup.beanId).filter(x => x !== s), T);
  return `<legend>향 <small>누를수록 세게</small></legend><div class="chips scent">${list.map(n => noteChip(n, T)).join('')}<button type="button" class="add" data-act="scents">다른 향</button></div>`;
}
function feelHtml(T) {
  const mine = T.feel || [], up = T.overall >= 4, a = up ? GOOD : BAD, b = up ? BAD : GOOD; if (T.overall == null && !mine.length) return '';
  return `<legend>${up ? '무엇이 좋았나요?' : '무엇이 아쉬웠나요?'}</legend><div class="chips">${[...a, ...(moreFeel ? b : b.filter(x => mine.includes(x)))].map(n => `<button type="button" data-feel="${n}" aria-pressed="${mine.includes(n)}">${n}</button>`).join('')}${moreFeel ? '' : `<button type="button" class="add" data-act="more-feel">${up ? '아쉬운 점도' : '좋았던 점도'}</button>`}</div>`;
}
// 누른 것만 다시 그린다. 화면 전체를 다시 그리면 보던 자리가 흔들린다
function drawTaste(what) {
  const s = by(db.shots, shotId); if (!s || !$('t-map')) return; const T = penned(s), prev = historyOf(s);
  if (!what || what === 'map') { const f = document.activeElement, k = f && f.dataset.pad; $('t-map').innerHTML = `<legend>맛 <small>${esc(padWord(T))}</small></legend>${padHtml(T, prev)}`; if (k) document.querySelector(`[data-pad=${k}]`).focus(); }
  if (!what || what === 'notes') $('t-notes').innerHTML = notesHtml(s);
  if (!what || what === 'feel') { const h = feelHtml(T); $('t-feel').innerHTML = h; $('t-feel').hidden = !h; }
  if (what !== 'map') fitMap();
}
// 향이 많거나 화면이 낮아 넘치면 맛 지도의 높이를 조금 줄여 한 화면에 담는다. 점수를 누르면 나올 칸의 자리도 미리 셈에 넣어, 누를 때 지도가 움직이지 않는다
function fitMap() {
  const r = document.querySelector('#view-shot .right'), bar = $('t-bar'); r.style.removeProperty('--map'); if (keys || getComputedStyle(r).overflowY !== 'auto') return;
  const m = $('memo'), last = m.hidden ? m.previousElementSibling : m, over = last.offsetTop + last.offsetHeight - r.firstElementChild.offsetTop + ($('t-feel').hidden ? 140 : 0) + 32 + bar.offsetHeight - r.clientHeight; if (over > 0) r.style.setProperty('--map', Math.max(108, 152 - over) + 'px');
}
// 아무것도 적지 않은 처음으로 돌아왔으면 적는 중이 아니다
function tasted(what) { const s = by(db.shots, shotId); if (!s) return; if (blank(s.taste) && blank(s.draft)) delete s.draft; persistSoon(); if (what) drawTaste(what); renderBar(); }
function setPad(T, balance, body) { T.balance = balance; T.body = body; tasted('map'); }
// 지도에서 누른 곳. 반 칸씩 맞춘다
function padAt(e) {
  const r = $('pad').getBoundingClientRect(), v = (x, k) => Math.max(-2, Math.min(2, Math.round(x / k * 2) / 2)) || 0;
  return [v((e.clientX - r.left) / r.width * 100 - 50, 21), v(50 - (e.clientY - r.top) / r.height * 100, 19)];
}
let drag = null; // 점을 끌어 옮기는 동안. 지도의 나머지 자리는 화면을 넘기는 데 쓴다
document.addEventListener('pointerdown', e => { if (e.button || !(e.target.closest && e.target.closest('#pad .now'))) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; });
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || !$('pad')) return; if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.moved = true;
  const s = by(db.shots, shotId); if (!s) return; const [x, y] = padAt(e); let T = penned(s); if (x === T.balance && y === T.body) return; T = pen(s); T.balance = x; T.body = y;
  // 손가락이 잡고 있는 점은 새로 그리지 않고 옮긴다. 사파리는 잡은 것이 사라지면 움직임을 더 알려 주지 않는다
  const dot = document.querySelector('#pad .now'), line = document.querySelector('#pad line'); dot.style.left = spotX(x) + '%'; dot.style.top = spotY(y) + '%'; if (line) { line.setAttribute('x2', spotX(x)); line.setAttribute('y2', spotY(y)); } document.querySelector('#t-map legend small').textContent = padWord(T);
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, e => { if (!drag || e.pointerId !== drag.id) return; if (drag.moved) { tasted(); const d = drag; setTimeout(() => { if (drag === d) drag = null; drawTaste('map'); }, 50); } else drag = null; });
function tapNote(T, n) {
  T.notes = T.notes || []; T.lv = T.lv || {}; const i = T.notes.indexOf(n), lv = i < 0 ? 0 : T.lv[n] || 0;
  if (lv >= 3) { T.notes.splice(i, 1); delete T.lv[n]; } else { if (i < 0) T.notes.push(n); T.lv[n] = lv + 1; }
}
// 목록에 없는 향. 갈래 이름만 골라도 된다
function scents() {
  const s = by(db.shots, shotId); if (!s) return; const T = penned(s);
  pop('scents', `${bar('어떤 향이 났나요?')}<div class="wheel">${WHEEL.map(([f, list]) => `<div>${noteChip(f, T)}<div class="chips">${list.map(n => noteChip(n, T)).join('')}</div></div>`).join('')}</div><div class="own"><input id="own" aria-label="직접 적기" placeholder="직접 적기" autocomplete="off" maxlength="14"><button class="btn main" type="submit">완료</button></div>`, { cls: 'wide' });
}
function renderShot() {
  const s = by(db.shots, shotId); if (!s) { goTo('#log'); return; }
  const v = $('view-shot'), a = analyze(s), old = historyOf(s), prev = old[0], ch = diff(prev, s), T = penned(s), ref = isRef(s), how1 = readShot(s);
  const near = logList(), row = near.includes(s) ? near : latest(), at0 = row.indexOf(s), jump = (x, name, d) => `<button class="back" data-act="jump" data-id="${x ? esc(x.id) : ''}" aria-label="${name}"${x ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const fact = (k, val, u = '') => `<div><dt>${k}</dt><dd>${val}<small>${u}</small></dd></div>`;
  const rows = []; for (let t = 0; t <= s.endT + 0.1; t += 5) rows.push(`<tr><td>${t}초</td>${['p', 'f', 'w'].map(k => `<td>${n1(at(s.data, k, t))}</td>`).join('')}</tr>`);
  if (v.dataset.id !== s.id) moreFeel = false;
  const seen = v.dataset.id === s.id ? ['.left', '.right'].map(q => (v.querySelector(q) || {}).scrollTop || 0) : [0, 0], top0 = v.dataset.id === s.id ? v.scrollTop : 0; v.dataset.id = s.id;
  const seg = (key, names, base, big) => `<div class="seg${big ? ' big' : ''}">${names.map((n, i) => `<button type="button" data-taste="${key}" data-v="${i + base}" aria-pressed="${T[key] === i + base}">${n}</button>`).join('')}</div>`;
  v.innerHTML = `<div class="left">
    <div class="top"><a class="back" href="#${cameFrom}" aria-label="${{ plan: '내리는 법으로', coach: '코치로', brew: '원두 고르기로' }[cameFrom] || '기록으로'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><div class="name"><h2>${esc(beanName(s.setup.beanId))}</h2><p class="mute">${when(s.at)}${tags(s)}</p></div>${at0 < 0 ? '' : jump(row[at0 - 1], '더 최근 샷', 'M5 15l7-7 7 7') + jump(row[at0 + 1], '더 이전 샷', 'M5 9l7 7 7-7')}<button class="back" data-act="del-shot" aria-label="샷 삭제"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.200 11v5M13.800 11v5"/></svg></button></div>
    <dl class="facts">${fact('시간', n1(s.endT), '초')}${fact('추출량', n1(s.finalW), 'g' + (a.ratio ? ` · 1:${a.ratio.toFixed(1)}` : ''))}${a.firstDrop != null && a.hasP ? fact('첫 방울', n1(a.firstDrop), '초') : ''}${fact('분쇄도', esc(s.setup.grind), ' ' + esc(grinderOf(s.setup.grinderId).name))}<button class="link fix" data-act="fix-shot">고치기</button></dl>
    ${writing(s) && how1 ? `<p class="how1">${esc(how1.say)}</p>` : ''}
    ${sees(s, 'p', 'f', 'w') ? '' : '<p class="mute">기기를 연결하지 않고 시간만 적은 샷이에요.</p>'}
    <div class="plots${sees(s, 'p') ? '' : ' nop'}" id="detail"${sees(s, 'p', 'f', 'w') ? '' : ' hidden'}></div>
    <label class="hide" aria-label="그래프 시점"><input type="range" id="scrub" min="0" max="${s.endT}" step="0.2" value="${s.endT}"></label>
    ${ch.length ? `<p class="mute">지난 샷과 다른 점 · ${esc(ch.join(', '))}</p>` : ''}
    <details id="deep"${openDeep ? ' open' : ''}><summary>자세히</summary><div class="deep"><p>${esc(dots([basketOf(s.setup.basketId).name, s.setup.paper && '종이필터', grinderOf(s.setup.grinderId).name, `${s.setup.water}℃`]))}</p>${didRow(s)}
    <div class="acts2"><button class="btn" data-act="ref">${db.refs[refKey(s)] === s.id ? '기준 샷 해제' : '기준 샷으로 쓰기'}</button><button class="btn" data-act="again">이 설정으로 내리기</button></div>
    ${sees(s, 'p', 'f', 'w') ? `<div class="scroll"><table><thead><tr><th>시간</th><th>압력(바)</th><th>유량(g/초)</th><th>무게(g)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : ''}</div></details>
  </div>
  <div class="right">
    ${s.finalW == null ? '<label>최종 추출량 (g)<input id="manual-w" type="number" inputmode="decimal" step="0.1"></label>' : ''}
    ${writing(s) ? `<fieldset><legend>총점${prev && prev.taste && prev.taste.overall != null ? ` <small>지난번 ${prev.taste.overall}점</small>` : ''}</legend>${seg('overall', [1, 2, 3, 4, 5], 1, true)}</fieldset>
    <fieldset id="t-map"></fieldset><fieldset id="t-notes"></fieldset><fieldset id="t-feel"></fieldset>
    <fieldset class="row1"><legend>물총</legend>${seg('spurt', SPURT, 0)}${T.memo ? '' : '<button type="button" class="add" data-act="memo">메모</button>'}</fieldset>
    <textarea id="memo" aria-label="메모" placeholder="메모" rows="1"${T.memo ? '' : ' hidden'}>${esc(T.memo)}</textarea>` : tasteCard(s, old) + flowCard(s)}
    ${(s.coach || []).map(n => `<section class="said"><h4>코치</h4>${n.title ? `<b>${esc(advised(n))}</b>` : ''}<p>${esc(n.text)}</p></section>`).join('')}
    <div class="ask-now" id="t-bar"></div>
  </div>`;
  if (detail) detail.ro.disconnect();
  detail = mount($('detail')); detail.scrub(t => { cursor = t == null ? null : Math.min(t, s.endT); if (t != null) $('scrub').value = cursor; drawShot(); });
  $('scrub').oninput = e => { cursor = +e.target.value; drawShot(); };
  $('deep').addEventListener('toggle', e => (openDeep = e.target.open)); drawTaste();
  if ($('memo')) $('memo').oninput = e => { pen(s).memo = e.target.value; tasted(); };
  if ($('manual-w')) $('manual-w').onchange = e => { const x = parseFloat(e.target.value); if (x > 0) { s.finalW = x; persist(); renderShot(); } };
  drawShot(); renderBar(); ['.left', '.right'].forEach((q, i) => (v.querySelector(q).scrollTop = seen[i])); v.scrollTop = top0;
}
// 앱에서 바꾸는 걸 잊고 내린 샷을 나중에 바로잡는다
function fixShot() {
  const s = by(db.shots, shotId), u = s.setup, names = list => list.map(x => [x.id, x.name]);
  const num = (id, label, v) => `<label>${label}<input id="${id}" type="number" inputmode="decimal" step="any" value="${esc(v ?? '')}"></label>`, pick = (id, label, inner) => `<label>${label}<select id="${id}">${inner}</select></label>`;
  pop('fix', `${bar('기록 고치기')}${pick('x-beanId', '원두', beanOpts(u.beanId))}
    <div class="two">${num('x-grind', '분쇄도', u.grind)}${pick('x-grinderId', '그라인더', opts(names(db.grinders), u.grinderId))}${num('x-dose', '도징 (g)', u.dose)}${pick('x-basketId', '바스켓', opts(names(myBaskets(u.basketId)), u.basketId))}${num('x-out', '추출량 (g)', s.finalW)}${num('x-water', '물 온도 (℃)', u.water)}${pick('x-paper', '종이필터', opts([['', '안 씀'], ['1', '씀']], u.paper ? '1' : ''))}</div>
    ${DONE}`);
}
function saveFix() {
  const s = by(db.shots, shotId); if (!s) return;
  const u = s.setup, old = { ...u }, num = (id, lo, hi) => { const v = parseFloat($(id).value); return v >= lo && v <= hi ? r2(v) : null; }, keys = ['beanId', 'grinderId', 'basketId', 'grind', 'water'];
  const next = { beanId: $('x-beanId').value, grinderId: $('x-grinderId').value, basketId: $('x-basketId').value, grind: num('x-grind', 0, 200) ?? u.grind, water: num('x-water', 80, 100) ?? u.water }, dose = num('x-dose', 5, 30), out = num('x-out', 1, 200);
  const su = db.setup, tin = { paper: !!$('x-paper').value }; if (su.changed && su.changed.auto) how.revert(su); const mine = s === latest()[0] && keys.every(k => su[k] === old[k]);
  Object.assign(u, next, tin); if (dose != null && dose !== old.dose) { u.dose = dose; delete u.aim; } if (out != null) s.finalW = out;
  // 방금 내린 샷이면 다음 샷도 바로잡은 것에서 이어 간다. 원두를 잘못 골랐던 것이면 두 원두 모두 내린 샷에서 다시 정한다
  if (mine && next.beanId === old.beanId) Object.assign(su, next, tin);
  else if (mine) { const drop = id => { const { [id]: x, ...rest } = db.plans || {}; db.plans = rest; }; drop(next.beanId); how.pick(db, next.beanId); keepWeight(); if (db.shots.some(x => !x.demo && x.setup.beanId === old.beanId)) drop(old.beanId); }
  for (const k of Object.keys(db.refs)) if (db.refs[k] === s.id && k !== refKey(s)) delete db.refs[k];
  relearn();
}
function drawShot() {
  const s = by(db.shots, shotId), a = analyze(s), ref = refShot(s.setup), g = ref && ref.id !== s.id ? ref : historyOf(s)[0], c = cursor == null ? s.endT : cursor; // 기준 샷이 없으면 앞 샷과 견준다
  detail.draw({ data: s.data, ghost: g && g.data, ghostName: g === ref ? '기준 샷' : '지난 샷', guide: guided() ? t => guideP(s.recipe, t) : null, guideEnd: s.recipe.total, target: s.recipe.yield, xMax: Math.max(30, Math.ceil((Math.max(s.endT, g ? g.endT : 0) + 4) / 10) * 10), cursor, flags: a.flags });
  if (cursor == null) { detail.value('p', a.avgP ?? null, '평균'); detail.value('f', a.avgF ?? null, '평균'); detail.value('w', s.finalW, '최종'); }
  else for (const k of ['p', 'f', 'w']) detail.value(k, at(s.data, k, c), c.toFixed(1) + '초');
}
// 이 샷의 분석이 어디까지 왔나. wait: 물어보고 답을 아직 안 가져옴, told: 답을 받음. 그 뒤에 평가를 고쳤으면 새로 분석받는다
const asking = () => { const m = (db.chat || [])[db.chat ? db.chat.length - 1 : 0]; return m && m.role === 'user' ? m : null; };
const said = s => { const m = asking(); return m && m.shotId === s.id ? 'wait' : (s.coach || []).some(n => n.at >= (s.ratedAt || 0)) ? 'told' : ''; };
// 적는 동안에는 취소와 저장만. 저장하면 다음에 바꿀 한 가지가 정해지고, 마지막 샷이면 다음 샷에 저절로 들어간다
function renderBar() {
  const s = by(db.shots, shotId), x = s.draft ? null : how.lesson(db, s); if (!$('t-bar')) return;
  put($('t-bar'), !x ? '<div class="duo"><button type="button" class="btn" data-act="drop-taste">취소</button><button type="button" class="btn main" data-act="keep-taste">저장</button></div>'
    : `${x.wait || ((s.coach || [])[0] || {}).title ? '' : `<div class="next"><small>다음 샷</small><b>${esc(x.title)}</b>${x.detail ? `<span>${esc(x.detail)}</span>` : ''}</div>`}<div class="duo"><button type="button" class="btn" data-act="apply">한 잔 더</button><button type="button" class="btn main" data-act="${said(s) ? 'talk-on' : 'talk'}">${{ wait: '받던 분석 이어 보기', told: '이어서 묻기' }[said(s)] || 'Claude 분석 받기'}</button></div>`);
}
// 창에서 다른 화면으로 가면 창이 있던 자리를 그 화면으로 바꾼다. 그래야 뒤로 갈 때 헛걸음이 없다
const goTo = h => { if (over) { quiet(h); route(); } else if (location.hash === h) route(); else location.hash = h; };
// 이미 잰 무게는 원두나 내리는 법을 바꿔도 이어 간다
const keepWeight = () => { const g = got.grounds ?? got.beans; if (g != null) weighed(g); };
function choose(id) { const b = by(db.beans, id); if (b) delete b.wait; undose(); how.pick(db, id); keepWeight(); persist(); if ($('dlg').open) $('dlg').close(); tops.plan = 0; goTo('#plan'); }
// 이 샷대로 맞추고 내리는 법을 보여 준다. x는 그 위에 얹을 제안
function useShot(s, x, go = goTo) {
  undose(); how.pick(db, s.setup.beanId); const old = db.setup, c = old.changed; if (c && (c.auto || x && x.id && c.adviceId === x.id)) how.revert(old); // 같은 제안을 다시 눌러도 처음 값으로 되돌릴 수 있게
  const ap = (x && x.apply) || {}, from = fromShot(s), next = { ...from, ...(ap.setup || {}), recipe: { ...from.recipe, ...(ap.recipe || {}) } }, undo = [], some = Object.keys(ap).length > 0;
  for (const k of new Set([...Object.keys(old), ...Object.keys(next)])) if (!['recipe', 'changed', 'asis'].includes(k) && old[k] !== next[k]) undo.push(['', k, old[k], next[k]]);
  for (const k of new Set([...Object.keys(old.recipe), ...Object.keys(next.recipe)])) if (old.recipe[k] !== next.recipe[k]) undo.push(['recipe', k, old.recipe[k], next.recipe[k]]);
  db.setup = { ...next, changed: some ? { title: x.title, detail: x.detail, adviceId: x.id, undo, keys: [...Object.keys(ap.setup || {}), ...Object.keys(ap.recipe || {}), ...(ap.note ? ['note'] : [])] } : null };
  if (!some) how.asIs(db, db.setup); keepWeight(); persist(); tops.plan = 0; go('#plan');
}
// 바꾸기로 한 것을 그만두고 바꾸기 전대로 내린다
function dropChange() { how.revert(db.setup); how.asIs(db, db.setup); persist(); redraw(); }
/* ───── 작은 창 ───── */
// 창은 모두 pop으로 연다. 오른쪽 위의 ✕, 바깥 누르기, 뒤로 밀기, 아래로 밀기, Esc가 모두 똑같이 닫는다. 적던 것이 있으면 다시 열 수 있다
const SHUT = '<button type="button" class="shut" data-act="close" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>', DONE = '<div class="acts2"><button class="btn main" type="submit">저장</button></div>';
const prevBtn = (act, name) => `<button type="button" class="back" data-act="${act}" aria-label="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`;
const bar = (title, sub = '', from = '') => `<header class="dh">${from}<div><h3>${title}</h3>${sub ? `<p class="tip">${sub}</p>` : ''}</div>${SHUT}</header>`;
function pop(kind, html, { id = '', cls = '', field = '' } = {}) {
  const d = $('dlg'), f = $('dlg-form'); for (const k of Object.keys(f.dataset)) delete f.dataset[k]; f.dataset.kind = kind; f.dataset.id = id; d.className = cls; f.innerHTML = html; unfold(kind); d.scrollTop = 0;
  if (field) { $(field).focus(); $(field).select(); }
}
// 창을 띄우고, 뒤로 갈 자리를 하나 만든다. 손가락으로 뒤로 밀면 뒤의 화면이 아니라 창이 닫힌다.
// 사파리는 누르는 동안 만든 자리만 남긴다. 저절로 뜬 창은 자리를 만들지 않는다
// 자리를 정말 벗어났을 때만 닫는다(atWin). 닫자마자 새 창을 열어 앞 창의 자리를 비우는 것과 겹치면(mine) 새 창의 자리를 다시 만든다
let over = false, mine = 0; const atWin = () => !!(history.state || {}).win;
function unfold(kind) {
  const d = $('dlg'), t = navigator.userActivation; if (d.open) return $('dlg-form').focus({ preventScroll: true }); d.style.transform = ''; d.showModal();
  if (!over && kind !== 'back' && !embedded() && (!t || t.isActive)) { if (!atWin()) history.pushState({ win: 1 }, ''); over = true; }
}
const stepBack = () => { over = false; mine = performance.now() + 900; history.back(); };
addEventListener('popstate', () => {
  if (atWin()) return; const own = mine > performance.now(); mine = 0; if (!over) return;
  if (own) return history.pushState({ win: 1 }, ''); over = false; if ($('dlg').open) away();
});
$('dlg').addEventListener('cancel', e => { e.preventDefault(); away(); });
// 아래로 끌어내리면 닫힌다. 안의 글이 맨 위에 있을 때만
let pull = null; const zoomed = () => (globalThis.visualViewport || { scale: 1 }).scale > 1.05, rolls = el => { for (; el && el !== $('dlg'); el = el.parentElement) if (el.scrollTop > 0) return true; return $('dlg').scrollTop > 0; };
$('dlg').addEventListener('touchstart', e => { const t = e.touches[0]; pull = e.touches.length > 1 || zoomed() || e.target === $('dlg') || e.target.closest('input,select,textarea,#toast') || rolls(e.target) ? null : { x: t.clientX, y: t.clientY, at: e.timeStamp, d: 0 }; }, { passive: true });
$('dlg').addEventListener('touchmove', e => {
  if (!pull) return; const t = e.touches[0], dy = t.clientY - pull.y; if (!pull.on) { if (dy <= 0 || Math.abs(t.clientX - pull.x) > dy || !e.cancelable) return void (pull = null); pull.on = true; }
  e.preventDefault(); pull.d = Math.max(0, dy); $('dlg').style.transform = `translateY(${pull.d}px)`;
}, { passive: false });
for (const ev of ['touchend', 'touchcancel']) $('dlg').addEventListener(ev, e => {
  const p = pull, d = $('dlg'); pull = null; if (!p || !p.on) return; if (ev === 'touchend' && (p.d > 130 || p.d > 40 && p.d / (e.timeStamp - p.at) > 0.7)) return away();
  d.style.transform = ''; if (d.animate && !calm.matches) d.animate([{ transform: `translateY(${p.d}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
});
const setLine = a => { const u = { ...a.base.setup, ...(a.apply.setup || {}) }, r = { ...a.base.recipe, ...(a.apply.recipe || {}) }; return dots([`분쇄도 ${u.grind}`, `${aimed(u)}g → ${r.yield}g`, `${u.water}℃`, `예열 ${u.preheat}단계`, `적시기 ${r.piP}바 ${r.piT}초`, `유지 ${r.holdP}바`]); };
function openAdvice() {
  const list = db.advice || [], now = db.setup.changed && db.setup.changed.adviceId;
  pop('advice', `${bar('코치 내역')}${list.length ? `<div class="advs">${list.map((a, i) => {
    const got = db.shots.find(s => s.planned && s.planned.adviceId === a.id), u = a.base.setup;
    return `<article class="adv${a.id === now ? ' on' : ''}"><div><p class="tip">${esc(when(a.at))} · ${esc(beanName(u.beanId))}</p><h4>${esc(a.title)}</h4><p>${esc(a.detail)}</p></div>
      ${a.id === now ? '<button type="button" class="btn" data-act="drop-advice">적용 안 함</button>' : `<button type="button" class="btn${i || got ? '' : ' main'}" data-act="set-advice" data-id="${esc(a.id)}">${got ? '다시 적용' : '적용'}</button>`}
      ${got ? `<p class="tip all">이대로 내린 샷 · ${esc(tasteWord(got.taste))}${got.taste && got.taste.overall != null ? ` · ${got.taste.overall}점` : ''}</p>` : ''}
      <button type="button" class="link all" data-act="read-advice" data-id="${esc(a.id)}">조언 읽기</button></article>`; }).join('')}</div>` : '<p class="tip">아직 받은 조언이 없어요.</p><div class="acts2"><button class="btn main" type="button" data-act="go-coach">코치에게 묻기</button></div>'}`);
}
// 조언 하나를 넓은 창에 펼쳐 읽는다
function readAdvice(id) {
  const a = by(db.advice || [], id); if (!a) return; const on = db.setup.changed && db.setup.changed.adviceId === a.id;
  pop('advice', `<header class="dh">${prevBtn('advice', '코치 내역으로')}<div><p class="tip">${esc(when(a.at))} · ${esc(beanName(a.base.setup.beanId))}</p><h3>${esc(a.title)}</h3><p>${esc(a.detail)}</p></div>${SHUT}</header>
    <div class="read">${a.q ? `<p class="mute">“${esc(a.q)}”</p>` : ''}<p>${esc(a.text)}</p><p class="tip">${esc(setLine(a))}</p></div>
    <div class="acts2">${on ? '<button type="button" class="btn" data-act="drop-advice">적용 안 함</button>' : `<button type="button" class="btn main" data-act="set-advice" data-id="${esc(a.id)}">적용</button>`}${shotOfAdvice(a) ? `<button type="button" class="btn" data-act="advice-on" data-id="${esc(a.id)}">이어서 묻기</button>` : ''}</div>`, { cls: 'wide' });
}

/* ───── 원두 ───── */
// 쓰던 원두가 빠지면 최근에 쓴 다른 원두로 옮긴다. 되돌릴 수 있게 옮기기 전의 것을 돌려준다
function leaveBean(id) {
  undose(); const was = { setup: db.setup, plans: db.plans }; if (db.setup.beanId !== id) return was;
  const [b] = grouped().groups.flatMap(g => g.beans).filter(b => b.id !== id && !b.example).sort((a, b) => lastUse(b.id) - lastUse(a.id));
  how.pick(db, b ? b.id : ''); keepWeight(); return was;
}
function finishBean(id) {
  const b = by(db.beans, id), was = leaveBean(id), { pin } = b; b.done = true; delete b.pin; persist();
  toast('다 마신 원두로 옮겼어요. 기록은 남아 있어요.', () => { delete b.done; if (pin) b.pin = true; Object.assign(db, was); persist(); redraw(); });
}
const grams = id => { const v = parseFloat($(id).value); return v >= 10 && v <= 5000 ? r1(v) : null; };
const roastField = v => `<label>로스팅한 날<input id="b-roast" type="date" max="${localDate()}" value="${esc(v)}"></label>`, sizeField = (v, name = '구매한 양') => `<label>${name} (g)<input id="b-size" type="number" inputmode="numeric" step="any" value="${esc(v ?? '')}"></label>`;
const priceField = v => `<label>가격 (원)<input id="b-price" type="number" inputmode="numeric" step="any" min="0" placeholder="배송비 빼고" value="${esc(v ?? '')}"></label>`, BILL = '<p class="tip bill" id="b-bill"></p>';
const sizeChips = (list, prices = []) => (list.length ? `<div class="chips sizes" role="group" aria-label="구매한 양">${list.map((g, i) => `<button type="button" data-size="${g}"${prices[i] ? ` data-price="${prices[i]}"` : ''}>${g < 1000 ? g + 'g' : g / 1000 + 'kg'}${prices[i] ? ` ${won(prices[i])}원` : ''}</button>`).join('')}</div>` : ''), SIZES = sizeChips([200, 250, 500, 1000]);
// 받은 원두를 저울로 재서 적는다. 같은 원두를 다시 산 것이면 지난 샷과 내리는 법은 이어지고 날짜와 남은 양만 새로 시작한다
let pour = null, typedG = false; const unpour = () => { if (pour) { pour = null; flow.reset(flow.load > 5); got = {}; } };
function newBag(id, first, from) {
  const b = by(db.beans, id); if (!b) return; const got = first || b.wait, buy = priced(from, b); pour = new Pour(); typedG = false;
  pictured('bag', b, `${bar(esc(b.name), got ? esc(b.roaster || '받은 원두') : '새 봉투 · 지난 기록에 이어서 적어요')}<div class="wb" id="wb"><p id="wb-say"></p><output id="wb-g"></output><p class="tip" id="wb-tip"></p></div><div class="two">${roastField(got ? b.roast || '' : '')}${sizeField(buy.size, '원두 무게')}</div>${priceField(buy.price)}${BILL}<div class="acts2"><button class="btn main" type="submit">저장</button>${b.wait ? `<button class="btn" type="button" data-act="edit-bean" data-id="${esc(b.id)}">원두 정보</button>` : ''}</div>`);
  $('dlg-form').dataset.first = got ? 1 : ''; pouring(); billed();
}
// 용기를 올리면 영점, 담으면 무게. 저울이 없으면 구매한 양을 그대로 쓴다
function pouring(ev) {
  const el = $('wb'); if (!pour || !el) return; const on = gear.live('scale') || Date.now() - gear.scale.last < 5000 && gear.scale.status !== 'off', { g } = pour, b = by(db.beans, $('dlg-form').dataset.id) || {}, label = b.bought || b.size, d = g && label ? r1(g - label) : null;
  if (ev === 'zero') { if (pour.g == null) beep(880); flow.tare(flow.load); tare(); } else if (ev === 'set' && g && !typedG) { $('b-size').value = g; }
  el.dataset.step = !on ? 'off' : g && Math.abs(pour.now - g) < 0.3 ? 'done' : pour.step;
  put($('wb-say'), !on ? '저울을 연결하면 무게를 재서 적어 드려요' : pour.step === 'cup' ? '빈 용기를 저울에 올려 주세요' : g ? '다 담았으면 저장을 눌러 주세요' : '이제 원두를 담아 주세요');
  put($('wb-g'), on ? `${(pour.away ? g : pour.now).toFixed(1)}<small>g</small>` : '<button type="button" class="btn" data-act="connect">저울 연결</button>');
  put($('wb-tip'), on && d != null && Math.abs(d) < label * 0.3 ? (Math.abs(d) < 0.5 ? `${n1(label)}g 봉투, 딱 맞게 들어 있어요` : `${n1(label)}g 봉투보다 ${n1(Math.abs(d))}g ${d > 0 ? '많아요' : '적어요'}`) : '');
}
// 판매처 주소에 적힌 값 가운데 이 원두를 산 양의 것. 없으면 지난번 값
const priced = (x, b) => { const size = b.bought || b.size, i = x ? Math.max(0, x.sizes.indexOf(size)) : -1; return x && x.prices[i] ? { size: x.sizes[i], price: x.prices[i] } : { size, price: b.price }; };
// 적는 동안 한 잔에 얼마인지, 전에 산 것보다 싼지 바로 보여 준다
const typedWon = () => { const v = $('b-price') ? parseFloat($('b-price').value) : NaN; return v > 0 && v <= 1e6 ? Math.round(v) : null; };
function billed() {
  const el = $('b-bill'); if (!el) return; const f = $('dlg-form').dataset, b = editing || by(db.beans, f.id) || {}, bag = f.kind === 'bag', more = bag && !f.first, label = b.bought || b.size;
  const c = cost({ price: typedWon(), size: bag && pour && pour.g && !typedG && label || grams('b-size') }, aimed(planOf(by(db.beans, b.id) ? b.id : db.setup.beanId))); if (!c) return void (el.textContent = '');
  const me = { ...b, name: $('b-name') ? readLabel($('b-name').value).name : b.name, price: more ? b.price : null }, old = bills(me, [me, ...db.beans.filter(x => x.id !== b.id)])[0], d = old ? c.per100 - old.per100 : 0, who = old && old.roaster && old.roaster !== b.roaster ? old.roaster : '지난번';
  el.innerHTML = `한 잔 <b>${won(c.cup)}원</b> · 100g ${won(c.per100)}원${Math.abs(d) >= 10 ? ` · ${esc(who)}보다 ${won(Math.abs(d))}원 ${d > 0 ? '높음' : '낮음'}` : ''}`;
}
function saveBag(b, first) {
  const was = { ...b }, t = Date.now(), g = grams('b-size'), label = b.bought || b.size, real = pour && pour.g && !typedG && label && Math.abs(g - label) < label * 0.3 ? { bought: label } : {}, roast = $('b-roast').value, price = typedWon();
  if (first) { delete b.wait; delete b.left; delete b.bought; Object.assign(b, { roast, size: g, care: true, price }, real); return choose(b.id); }
  const { left, done, bought, ...rest } = b; for (const k of Object.keys(b)) delete b[k];
  Object.assign(b, rest, { past: [...(rest.past || []), { roast: was.roast || '', size: was.size || null, ...(was.bought ? { bought: was.bought } : {}), ...(was.price ? { price: was.price } : {}), until: t }], since: t, roast, size: g, care: true, price }, real);
  choose(b.id); toast('새 봉투로 바꿨어요.', () => { for (const k of Object.keys(b)) delete b[k]; Object.assign(b, was); persist(); if (was.done) { leaveBean(b.id); persist(); goTo('#brew'); } else { relearn(); persist(); } redraw(); });
}
function nameCup(x) {
  pop('cup-name', `${bar('컵 이름')}<input id="cn" required aria-label="컵 이름" value="${esc(x.name)}">${DONE}`, { id: x.id, field: 'cn' });
}
// 창에서 고치는 동안의 원두. 저장하기 전까지는 기록에 닿지 않는다. fill은 판매처에서 읽어 온 정보(beans.js readBean)
let editing = null;
function editBean(id, fill) {
  unpour();
  const old = by(db.beans, id), b = editing = old ? { ...old } : { id: uid(), name: '', roaster: '', level: '중약배전', roast: '', cup: '', ...(fill ? { ...fill, level: fill.level || '중약배전', size: fill.sizes.length === 1 ? fill.sizes[0] : null, price: fill.sizes.length === 1 ? fill.prices[0] : null } : {}) }, left = old && !b.done && !b.wait ? stock(old) : null;
  const level = `<label>로스팅 정도<select id="b-level">${opts(LEVELS.map(x => [x, x]), b.level)}</select></label>`, cup = `<label>컵노트<input id="b-cup" autocomplete="off" value="${esc(b.cup)}"${old || fill ? '' : ' placeholder="딸기, 자두, 꿀"'}></label>`, where = `<div class="two"><label>로스터리<input id="b-roaster" value="${esc(b.roaster)}"></label><label>나라<select id="b-origin"></select></label></div>`;
  const alone = fill && !embedded() && !db.beans.some(x => !x.example) && !db.shots.some(real);
  pictured('bean', b, `${bar(old ? '원두 수정' : '원두 추가')}${alone ? '<p class="tip lone">이 창에는 지난 기록이 없어요. 앱을 쓰던 Safari에 이 주소를 붙여 넣어 열어 주세요. <button type="button" class="link" data-act="copy-bean">주소 복사</button></p>' : ''}<label>원두 이름<input id="b-name" required autocomplete="off" value="${esc(b.name)}"${old ? '' : ' placeholder="[로스터리] 원두 이름"'}></label><p class="tip" id="b-read"></p>
    <div class="two">${roastField(b.roast)}${level}</div><div class="two${left ? ' three' : ''}">${sizeField(b.size)}${priceField(b.price)}${left ? `<label>남은 양 (g)<input id="b-left" type="number" inputmode="decimal" step="any" value="${left.g}"></label>` : ''}</div>${old ? '' : fill && fill.sizes.length ? sizeChips(fill.sizes.length > 1 ? fill.sizes : [], fill.prices) : SIZES}${BILL}${cup}
    ${old || fill ? where : `<details><summary>더 적기</summary><div class="deep">${where}</div></details>`}
    <div class="acts2"><button class="btn main" type="submit">저장</button>${old ? '<button class="link danger" type="button" data-act="del-bean">원두 삭제</button>' : ''}</div>`);
  // 붙여 넣은 상품명에서 무엇을 읽었는지 바로 보여 준다
  let auto = {}; const read = first => {
    const link = first === true ? null : readBean($('b-name').value); if (link) return offerBean(link);
    const x = readLabel($('b-name').value), o = guessOrigin(x.name), pick = first === true ? b.origin || '' : $('b-origin').value; $('b-read').textContent = b.title && b.title !== b.name ? b.title : old ? '' : [x.roaster, o, x.level, x.size && `${x.size}g`].filter(Boolean).join(' · ');
    if (!old && !fill) { if (x.size && (!$('b-size').value || +$('b-size').value === auto.size)) $('b-size').value = x.size; if (x.level && [b.level, auto.level].includes($('b-level').value)) $('b-level').value = x.level; auto = x; } // 이름에 적혀 있으면 채워 둔다. 직접 고친 값은 건드리지 않는다
    $('b-origin').innerHTML = opts([['', o ? `자동 (${o})` : '자동'], ...[...ORIGINS, OTHER].map(x => [x, x])], pick);
  };
  // 컵노트를 적으면 그림도 따라 바뀐다
  let wait; const see = () => { clearTimeout(wait); wait = setTimeout(() => { if (editing !== b || !$('b-cup')) return; Object.assign(b, { name: readLabel($('b-name').value).name, cup: $('b-cup').value, origin: $('b-origin').value }); arts($('dlg-form'), b); }, 350); };
  read(true); $('b-name').oninput = e => { read(e); see(); }; $('b-cup').oninput = $('b-origin').onchange = see;
  $('dlg-form').dataset.id = old ? id : ''; billed();
}
// 판매처에서 읽어 온 원두. 전에 마신 원두면 새 봉투로 잇는다
let offered = null;
function offerBean(x) {
  offered = x; const b = sameBean(x, db.beans);
  if (!b || b.wait) return b ? newBag(b.id, false, x) : editBean('', x); const { price } = priced(x, b);
  pictured('again', b, `${bar('이미 등록한 원두', esc(b.name))}<div class="menu">${price && !b.price && !b.done ? `<button type="button" data-act="bean-price" data-id="${esc(b.id)}">지금 봉투에 가격 적기 · ${won(price)}원</button>` : ''}<button type="button" data-act="new-bag" data-id="${esc(b.id)}">새 봉투로 이어서 적기</button><button type="button" data-act="bean-apart">다른 원두로 따로 추가</button></div>`);
}
// 링크로 받은 도구를 한 번에 등록한다. 이미 있는 것이면 그것의 이름과 스펙만 바꾼다
let goods = null;
function offerKit(list) {
  kit(); goods = { list, ids: matchKit(db, list) }; const have = x => (x.kind === 'basket' ? myBaskets() : x.kind === 'pf' ? kit().pf : []).map(o => [o.id, `지금의 ${o.name}`]);
  pop('goods', `${bar(`도구 ${list.length}개를 등록할까요?`)}<div class="goods">${list.map((x, i) => `<div><b>${esc(x.name)}</b><span>${esc(x.spec)}</span>${have(x).length ? `<select data-good="${i}" aria-label="${esc(x.name)} 등록할 곳">${opts([['', '새로 추가'], ...have(x)], goods.ids[i])}</select>` : ''}</div>`).join('')}</div><div class="acts2"><button class="btn main" type="submit">등록</button></div>`, { cls: 'wide' });
}
function takeKit() {
  const { list, ids } = goods, was = JSON.stringify([db.baskets, db.kit]); for (const el of $('dlg-form').querySelectorAll('[data-good]')) ids[+el.dataset.good] = el.value;
  addKit(db, list, ids, uid); flowUse(); persist(); $('dlg').close(); openRows.add('pf').add('tools'); if (view === 'gear') renderGear(); else goTo('#gear');
  toast('도구를 등록했어요.', () => { [db.baskets, db.kit] = JSON.parse(was); flowUse(); persist(); route(); });
}
$('dlg').addEventListener('close', () => { if ($('dlg').open) return; $('dlg').className = ''; $('dlg').style.transform = ''; document.body.append($('toast')); settle(); editing = null; unpour(); if (over) stepBack(); });
// 어떤 창이든 바깥을 누르면 닫힌다. 안에서 누르기 시작해 바깥에서 뗀 것(글자 고르기)은 세지 않는다. 적던 것이 있으면 다시 열 수 있게 한다
let outer = false; const outside = e => { const r = $('dlg').getBoundingClientRect(); return e.target === $('dlg') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
$('dlg').addEventListener('pointerdown', e => (outer = outside(e)));
$('dlg').addEventListener('click', e => { if (!outer || !outside(e)) return; outer = false; away(); });
const typedIn = f => [...f.elements].some(x => (x.tagName === 'SELECT' ? x.selectedIndex !== Math.max(0, [...x.options].findIndex(o => o.defaultSelected)) : ['INPUT', 'TEXTAREA'].includes(x.tagName) && x.value !== x.defaultValue));
function away() {
  const f = $('dlg-form'), kind = f.dataset.kind; if (kind === 'back') return acts['tab-stay']();
  const keep = ['goods', 'again'].includes(kind) || (kind === 'bean' && editing && 'sizes' in editing) || (!['advice', 'fit', 'gone', 'menu'].includes(kind) && typedIn(f)), was = { ...f.dataset }, cls = $('dlg').className, ed = editing, at = shotId, byHand = typedG, parts = [...f.childNodes];
  $('dlg').close(); if (!keep) return;
  toast('적던 창을 닫았어요.', () => {
    if ($('dlg').open || ((kind === 'fix' || kind === 'scents' || kind === 'cup') && shotId !== at)) return;
    f.replaceChildren(...parts); for (const k of Object.keys(f.dataset)) delete f.dataset[k]; Object.assign(f.dataset, was); $('dlg').className = cls; editing = ed; if (kind === 'bag') { pour = new Pour(); typedG = byHand; pouring(); } unfold(kind);
  }, '다시 열기');
}
$('dlg-form').addEventListener('submit', e => {
  e.preventDefault(); const f = $('dlg-form').dataset;
  if (f.kind === 'bean') {
    const x = readLabel($('b-name').value), v = { name: x.name, roaster: $('b-roaster').value.trim() || x.roaster, level: $('b-level').value, roast: $('b-roast').value, cup: $('b-cup').value.trim(), origin: $('b-origin').value, price: typedWon() }, size = grams('b-size'); if (!v.name) return;
    const b = by(db.beans, f.id), d = editing || {}; if (d.art) v.art = d.art; if (!b) {
      const n = { id: d.id || uid(), at: Date.now(), ...v, size, care: true }; db.beans.unshift(n); if (!('sizes' in d)) return choose(n.id);
      for (const k of ['title', 'url']) if (d[k]) n[k] = d[k]; n.wait = true; persist(); $('dlg').close(); goTo('#brew'); return toast('원두가 오면 눌러서 무게를 재 주세요.'); // 링크로 등록한 원두는 아직 오는 중이다
    }
    // 이미 있던 원두는 구매한 양을 적으면 그때부터 관리한다. 남은 양은 고쳐 적었을 때만 바꾼다
    const old = stock(b), su = b.id === db.setup.beanId ? db.setup : (db.plans || {})[b.id], auto = su && how.untouched(db, su), g = $('b-left') ? parseFloat($('b-left').value) : NaN; Object.assign(b, v, { size }); if (size) b.care = true; if (old && g >= 0 && g <= 5000 && g !== old.g) b.left = { g: r1(g), at: Date.now() }; else if (!size && !(g >= 0)) delete b.left;
    if (auto) how.toFit(db, su); if (b.id === db.setup.beanId) relearn();
  } else if (f.kind === 'goods') return takeKit(); else if (f.kind === 'bag') return saveBag(by(db.beans, f.id), !!f.first);
  else if (f.kind === 'scents') { const s = by(db.shots, shotId), n = $('own').value.trim(); if (s && n && !(penned(s).notes || []).includes(n)) { tapNote(pen(s), n); tasted('notes'); } return $('dlg').close(); } else if (f.kind === 'fix') saveFix();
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
let talkId = db.settings.talk || null, draft = db.settings.ask || '', busy = null, chatErr = '', noAI = false, typed = '';
const talkShot = () => by(db.shots, talkId) || latest()[0] || null;
function talkInfo() {
  const s = talkShot(), su = s ? s.setup : db.setup;
  const ad = s && (db.advice || []).find(a => shotOfAdvice(a) === s), [last] = ad ? Object.entries({ ...ad.apply.setup, ...ad.apply.recipe }) : [];
  return { focus: s, last, shots: latest(), bean: by(db.beans, su.beanId), grinder: grinderOf(su.grinderId), names: { bean: beanName, basket: id => basketOf(id).name, grinder: id => grinderOf(id).name } };
}
// 답이 써지기 전, 무엇을 읽고 있는지 보여 준다
const lookText = () => { const s = talkShot(), n = Math.min(12, latest().length); return `${s ? `${Math.round(s.endT)}초 추출 곡선` : '설정'}${n > 1 ? `과 최근 샷 ${n}개` : ''}를`.replace('곡선를', '곡선을').replace('설정를', '설정을'); };
function showTyped(t) {
  typed = t; const el = $('typed'), m = $('msgs'); if (view !== 'coach' || !el) return;
  const end = m.scrollHeight - m.scrollTop - m.clientHeight < 80; el.textContent = t; if (t && $('look')) $('look').remove(); if (end) m.scrollTop = m.scrollHeight;
}
// 어느 샷 이야기인지. 샷이 바뀔 때와 새로 분석을 받을 때 한 번 적는다
const about = s => { const T = s.taste || {}; return `<a class="about" href="#shot/${esc(s.id)}">${spark(s.data, s.endT)}<div><b>${esc(when(s.at))}</b><span>${esc([`분쇄도 ${s.setup.grind}`, balWord(T), score(T)].filter(Boolean).join(' · '))}</span></div></a>`; };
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
    <div class="ask">${s ? `<select id="talk-shot" aria-label="이야기할 샷">${opts(latest().slice(0, 30).map(x => [x.id, [when(x.at), beanName(x.setup.beanId)].join(' · ')]), s.id)}</select>` : ''}<div class="chips">${QUICK.map(q => `<button type="button" data-quick="${q}">${q}</button>`).join('')}<button type="button" data-act="plan">앞으로의 계획</button>${s && (s.coach || []).length ? '<button type="button" data-act="again-ask">처음부터 다시 분석</button>' : ''}</div>
      <form id="ask-form"><textarea id="ask" rows="1"${on ? '' : ` maxlength="${WORDS}"`} aria-label="피드백" placeholder="${HINT}">${esc(draft)}</textarea>${canTalk() ? `<button class="btn mic" type="button" data-act="mic" aria-label="음성으로 입력" aria-pressed="${!!mic}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg></button>` : ''}${busy ? '<button class="btn" type="button" data-act="stop-ask">멈추기</button>' : `<button class="btn main" type="submit">${on ? '보내기' : '분석 받기'}</button>`}</form></div>
  </div>`;
  $('ask').oninput = e => { draft = e.target.value; keepAsk(); };
  $('ask-form').onsubmit = e => { e.preventDefault(); send(draft); };
  if ($('talk-shot')) $('talk-shot').onchange = e => { talkId = e.target.value; keepAsk(); renderCoach(); };
  const m = $('msgs'); m.scrollTop = m.scrollHeight;
}
// 쓰다 만 말과 이야기하던 샷은 앱을 닫았다 열어도 남는다
const keepAsk = () => { db.settings.ask = draft; db.settings.talk = talkId; persistSoon(); };
const shotOfAdvice = a => by(db.shots, a.shotId || ((db.chat || []).find(m => m.adviceId === a.id) || {}).shotId) || db.shots.find(s => (s.coach || []).some(n => n.text === a.text)) || null;
function talkOn(id) { talkId = id; keepAsk(); goTo('#coach'); }
const say = m => { db.chat.push({ at: Date.now(), ...m }); if (db.chat.length > 60) db.chat.splice(0, db.chat.length - 60); };
function addAnswer(r, s, q) {
  const a = toRecord(uid(), Date.now(), q || '', r, s || { setup: fromShot({ setup: db.setup, recipe: db.setup.recipe }), recipe: db.setup.recipe });
  if (a) { if (s) a.shotId = s.id; db.advice = [a, ...(db.advice || [])].slice(0, 40); }
  say({ role: 'assistant', text: r.text, change: r.change, shotId: s && s.id, adviceId: a ? a.id : undefined }); noteShots(db);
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
const quiet = to => { over = false; history.replaceState(null, '', location.pathname + to); };
async function receive() {
  const b = readBean(location.hash); if (b !== null) { quiet('#brew'); setTimeout(() => (!b ? toast('원두 정보를 읽지 못했어요. 주소를 처음부터 끝까지 복사해 주세요.') : rec.mode !== 'idle' ? toast('추출이 끝난 뒤에 다시 열어 주세요.') : offerBean(b))); return false; }
  const g = readKit(location.hash); if (g !== null) { quiet('#gear'); setTimeout(() => (!g ? toast('도구 정보를 읽지 못했어요. 주소를 처음부터 끝까지 복사해 주세요.') : rec.mode !== 'idle' ? toast('추출이 끝난 뒤에 다시 열어 주세요.') : offerKit(g))); return false; }
  const t = readAnswer(location.hash); if (t == null) return false;
  quiet('#coach');
  if (!t) { setTimeout(() => toast('답을 읽지 못했어요. 코치 창에서 다시 눌러 주세요.')); return false; }
  const had = new Set((db.advice || []).map(a => a.id)); view = 'coach'; takeAnswer(t);
  const a = (db.advice || []).find(x => !had.has(x.id)), other = waitingTab();
  if (a) { useShot(a.base, a, quiet); if (!other) setTimeout(() => toast('코치 제안대로 맞췄어요.')); } else if (!chatErr) setTimeout(() => toast('답을 코치 화면에 남겼어요.'));
  if (!other) return false;
  // 저울이 연결된 원래 탭이 따로 있으면 그쪽으로 돌려보낸다. 두 탭이 저울을 두고 다투지 않게 여기서는 연결하지 않는다
  pop('back', `<h3>${a ? '다음 샷에 적용했어요' : '답을 남겼어요'}</h3><p>${a ? `${esc(a.title)}<br><b>${esc(a.detail)}</b>` : ''}</p><p class="tip">저울이 연결된 원래 탭에도 똑같이 반영됐어요.</p><div class="acts2"><button class="btn main" type="button" data-act="tab-close">이 탭 닫기</button><button class="btn" type="button" data-act="tab-stay">여기서 계속 쓰기</button></div>`);
  return true;
}
// 답이 다른 탭으로 돌아왔을 때 이 탭의 옛 기록이 덮어쓰지 않게 맞춘다
function syncTabs() {
  if (!storeChanged()) return;
  closeCoach(); // 답이 돌아왔으니 다 쓴 코치 창은 닫는다
  if (rec.mode === 'idle') {
    const was = db.setup.changed && db.setup.changed.adviceId; load(); rev++; flowUse(); if ($('dlg').open) return;
    const now = db.setup.changed && db.setup.changed.adviceId;
    if (now && now !== was && view !== 'plan') { tops.plan = 0; goTo('#plan'); toast('코치 제안대로 맞췄어요.'); } else route();
  }
  else { const x = peek(); if (x && x.chat) { db.chat = x.chat; db.advice = x.advice || []; noteShots(db); } }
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
  draft = ''; keepAsk(); chatErr = ''; persist(); if (view === 'coach') renderCoach(); else if (view === 'shot') renderBar();
}
async function send(text) {
  stopMic();
  text = String(text || '').trim(); if (!text || busy) { if (!text) $('ask').focus(); return; }
  if (!embedded()) return openCoach(text);
  const s = talkShot(), data = context(talkInfo());
  const chat = db.chat, ctl = new AbortController(); say({ role: 'user', text, shotId: s && s.id }); const mine = chat[chat.length - 1];
  draft = ''; keepAsk(); chatErr = ''; typed = ''; busy = ctl; renderCoach();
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
const NAMES = { pf: '포터필터', baskets: '바스켓', cups: '컵', tools: '도구' };
function kitRows(key) {
  const list = listOf(key), pf = key === 'pf', cup = key === 'cups', all = combos(), add = `<div class="acts2"><button class="btn" data-act="kit-add" data-kit="${key}">${NAMES[key]} 추가</button></div>`;
  const spec = (x, at) => `<input class="spec" ${at} data-k="spec" value="${esc(x.spec || '')}" placeholder="스펙" aria-label="스펙" maxlength="80">`, del = at => `<button class="link" data-act="kit-del" ${at}>삭제</button>`;
  if (key === 'tools') return list.map((x, i) => { const at = `data-kit="tools" data-i="${i}"`; return `<div class="kit t"><input ${at} data-k="name" value="${esc(x.name)}" aria-label="이름" maxlength="40">${spec(x, at).replace('class="spec" ', '')}${del(at)}</div>`; }).join('') + add;
  const close = pf ? all.some((a, i) => all.some((b, j) => j > i && a.g && b.g && a.basketId !== b.basketId && Math.abs(a.g - b.g) < 3)) : cup && list.some((a, i) => list.some((b, j) => j > i && a.g && b.g && Math.abs(a.g - b.g) < 2));
  return list.map((x, i) => { const at = `data-kit="${key}" data-i="${i}"`, pick = pf ? ['basketId', '잴 때 바스켓', [['', '바스켓 빼고 잼'], ...myBaskets(x.basketId).map(b => [b.id, b.name + ' 끼움'])]] : cup ? ['kind', '쓰임', KINDS] : ['convex', '모양', [['', '보통'], ['1', '가변직경']]], now = x[pick[0]] === true ? '1' : x[pick[0]] || '';
    return x.off ? '' : `<div class="kit"><input ${at} data-k="name" value="${esc(x.name)}" aria-label="이름"><select ${at} data-k="${pick[0]}" aria-label="${pick[1]}">${opts(pick[2], now)}</select><input type="number" inputmode="decimal" step="0.1" ${at} data-k="g" value="${esc(x.g || '')}" placeholder="무게 g" aria-label="빈 무게 (g)"><button class="btn" data-act="kit-now" ${at}>저울에서 재기</button>${del(at)}${cup ? '' : spec(x, at)}</div>`; }).join('')
    + (close ? `<p class="tip">${pf ? '무게가 비슷한 조합이 있어 헷갈릴 수 있어요.' : '무게가 비슷한 컵이 있어 헷갈릴 수 있어요.'}</p>` : '')
    + add;
}
// 저울에 가만히 올려 둔 물건의 무게. 재는 중이던 순서는 저울을 비우면 처음부터 다시 시작한다
function onScale(min) {
  const w = flow.load; if (!following() || !flow.still || w < min) return null;
  flow.reset(true); got = {}; undose(); flow.load = w; flow.still = true; return r1(w);
}
const knownText = () => { const all = [...kit().pf, ...myBaskets()], n = all.filter(x => !(x.g > 0)).length; return !combos().some(c => c.g) ? '무게 재기 전' : n ? `무게 안 잰 것 ${n}개` : '모두 등록됨'; };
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
  ${row('pf', '포터필터와 바스켓', knownText(), `<p class="tip">퍽스크린은 빼고 재세요.</p>${kitRows('pf')}<p class="tip" id="why-basket"${myBaskets().every(b => b.g) ? ' hidden' : ''}>바스켓 무게도 재 두면 바꿔 끼워도 알아봐요.</p>${kitRows('baskets')}`, 'known')}
  ${row('tools', '그 밖의 도구', kit().tools.length ? kit().tools.length + '개' : '', kitRows('tools'))}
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
  if (!supported()) { goTo('#gear'); toast(embedded() ? 'claude.ai 안에서는 블루투스가 막혀 있어요.' : 'Safari 확장 프로그램 beacio를 켜 주세요.'); return; }
  try { const role = await gear.connect(any); toast(role === 'em' ? '압력계를 연결했어요.' : '저울을 연결했어요.'); }
  catch (e) { if (e && e.name === 'NotFoundError') toast('기기를 켜고 다시 눌러 주세요.'); else toast('연결하지 못했어요. ' + (e && e.message ? e.message : '')); }
}

/* ───── 입력 처리 ───── */
const acts = {
  plan: () => send(PLAN), 'ask-again': () => { const m = db.chat[db.chat.length - 1]; if (!m || m.role !== 'user') return renderCoach(); if (by(db.shots, m.shotId)) talkId = m.shotId; send(m.text); }, 'drop-here': () => { dropChange(); renderCoach(); }, 'stop-ask': () => busy && busy.abort(), mic: toggleMic,
  'clear-chat': () => { if (busy) busy.abort(); const old = db.chat; db.chat = []; chatErr = ''; persist(); renderCoach(); toast('대화를 지웠어요. 받은 피드백은 기록에 남아 있어요.', () => { db.chat = old; persist(); if (view === 'coach') renderCoach(); }); },
  'set-advice': el => { const a = by(db.advice, el.dataset.id); if (!a) return; $('dlg').close(); useShot(a.base, a); toast('코치 제안대로 맞췄어요.'); },
  why: openWhy, 'to-fit': useFit, 'read-advice': el => readAdvice(el.dataset.id), advice: openAdvice, 'drop-change': dropChange, 'drop-advice': () => { dropChange(); openAdvice(); }, 'go-coach': () => { $('dlg').close(); goTo('#coach'); },
  'tab-close': () => { window.close(); setTimeout(() => toast('이 탭은 직접 닫아 주세요. 원래 탭에 이미 반영돼 있어요.'), 300); },
  'tab-stay': () => { waitingTab(false); $('dlg').close(); gear.resume(); },
  // 한 번 누르면 바로 묻는다
  talk: () => { if (now() - keptAt < 0.6) return; talkId = shotId; // 저장을 두 번 눌렀을 때 바로 분석이 열리지 않게
    if (embedded()) { goTo('#coach'); view = 'coach'; } send(ASKS[0]); },
  // 이 샷에서 하던 이야기로 돌아간다
  'again-ask': () => send(ASKS[0]), resume: el => talkOn(el.dataset.id),
  'talk-on': () => { if (now() - keptAt < 0.6) return; talkOn(shotId); }, 'advice-on': el => { const a = by(db.advice || [], el.dataset.id), s = a && shotOfAdvice(a); if (!s) return; $('dlg').close(); talkOn(s.id); },
  connect: () => connect(false), 'connect-any': () => connect(true), sim: () => arm(true), arm: () => { if (!following()) return arm(false); run.follow = true; flow.glass = null; got.cup = null; got.ask = false; flow.tare(flow.load); arm(false); }, cancel, stop,
  start: () => { rec.begin(now(), false); run.blind = !anyLive(); started(); strip(); },
  // 저울이 있으면 저울에 있는 데서 이어 가고, 손으로 넘길 때는 처음부터
  go: () => { if (hand()) { flow.reset(); got = {}; undose(); } goTo('#go'); }, alone: () => { run.alone = !following(); run.noEm = true; strip(); },
  'seq-skip': () => { if (hand()) flow.go(['pf', 'lift'].includes(flow.step) ? 'glass' : 'pf'); else flow.skip(); strip(); }, 'seq-reset': () => { flow.reset(flow.load > 5); got = {}; undose(); persist(); strip(); },
  'cup-pass': () => { passed.push(flow.glass); got.ask = false; strip(); },
  'cup-save': () => { const list = kit().cups, x = { id: uid(), name: `컵 ${list.length + 1}`, kind: 'drink', g: flow.glass }; list.push(x); got.cup = x.id; got.ask = false; flowUse(); persist(); strip(); toast(`${x.name} 이름으로 저장했어요.`, () => nameCup(x), '이름 짓기'); },
  'kit-now': el => { const { kit: key, i } = el.dataset, x = listOf(key)[+i], w = onScale(LEAST[key]); if (w == null) return toast(following() ? '저울에 올리고 숫자가 멈추면 눌러 주세요.' : '저울을 먼저 연결해 주세요.'); x.g = w; flowUse(); persist(); renderGear(); toast(`${x.name} ${w}g으로 등록했어요.`); },
  'kit-add': el => { const key = el.dataset.kit, list = listOf(key), w = LEAST[key] ? onScale(LEAST[key]) : null; list.push(key === 'tools' ? { id: uid(), name: '새 도구' } : key === 'baskets' ? { id: uid(), name: `바스켓 ${myBaskets().length + 1}`, g: w } : key === 'pf' ? { id: uid(), name: `포터필터 ${list.length + 1}`, basketId: '', g: w } : { id: uid(), name: `컵 ${list.length + 1}`, kind: 'drink', g: w }); flowUse(); persist(); renderGear(); toast(key === 'tools' ? '칸을 추가했어요.' : w == null ? '칸을 추가했어요. 이름과 무게를 적어 주세요.' : `${w}g으로 추가했어요. 이름을 적어 주세요.`); },
  'kit-del': el => { const { kit: key, i } = el.dataset, list = listOf(key), x = list[+i], re = () => { flowUse(); persist(); if (view === 'gear') renderGear(); }, was = { ...db.setup };
    if (key === 'baskets' && myBaskets().length < 2) return toast('바스켓은 하나는 있어야 해요.'); const keep = key === 'baskets' && db.shots.some(s => s.setup.basketId === x.id); if (keep) x.off = true; else list.splice(+i, 1);
    if (key === 'baskets' && db.setup.basketId === x.id) setSetup('basketId', { value: myBaskets()[0].id }); re();
    toast(`${x.name} 등록을 지웠어요.`, () => { if (keep) delete x.off; else list.splice(+i, 0, x); if (key === 'baskets' && was.basketId === x.id) db.setup = was; re(); }); },
  'pf-swap': el => { const m = got.alts.find(a => a.id === el.dataset.id); got.alts = [{ id: got.pfId, g: got.grounds }, ...got.alts.filter(a => a !== m)]; usePf(m); persist(); strip(); },
  'name-cup': () => pop('cup', `${bar('컵 이름 붙이기', `빈 무게 ${n1(by(db.shots, shotId).measured.glass)}g으로 기억해 두고, 다음부터 알아볼게요.`)}<input id="cn" required aria-label="컵 이름" placeholder="예: 흰색 데미타세">${DONE}`, { field: 'cn' }),
  stay: async () => toast(gear.live('scale') && await gear.write('scale', CMD.offAfter30) ? '저울에 30분 자동 꺼짐을 보냈어요.' : '저울에 보내지 못했어요. 연결을 확인해 주세요.'),
  'use-did': () => { const s = by(db.shots, shotId), d = measure(s), r = { ...s.recipe, ...d, id: uid(), name: `${dateOf(s.at)} 내 추출` }; db.recipes.push(r); useShot({ setup: s.setup, recipe: r }); toast('레시피로 저장했어요.'); },
  tare: () => { trace.tap('zero'); if (flow.empty != null) flow.tare(flow.load); tare(); }, off: el => gear.disconnect(el.dataset.id === 'em' ? 'em' : 'scale'),
  // 한 잔 더. 마지막 샷이면 배운 것이 이미 들어 있으니 그대로 보여 주고, 지난 샷이면 그 샷에서 이어 간다
  apply: () => { if (now() - keptAt < 0.6) return; const s = by(db.shots, shotId), x = how.lesson(db, s); if (x.auto) { undose(); how.pick(db, s.setup.beanId); relearn(); keepWeight(); if (same(db.setup, s.setup)) { persist(); return goTo('#plan'); } } useShot(s, x.wait ? null : x); },
  again: () => useShot(by(db.shots, shotId)), take: () => { const s = lastOf(db.setup); if (s) useShot(s, how.lesson(db, s)); }, 'as-last': () => { const s = lastOf(db.setup); if (s) useShot(s); },
  rate: el => { const s = by(db.shots, el.dataset.id); if (!s) return; pen(s).overall = +el.dataset.v; persist(); goTo('#shot/' + s.id); },
  'keep-taste': () => { const s = by(db.shots, shotId); if (!s || !s.draft) return; keepTaste(s); renderShot(); const r = document.querySelector('.right'); r.scrollTop = 0; glide(r.firstElementChild, 0, 8, 260, 0.2); },
  'drop-taste': () => { const s = by(db.shots, shotId); if (!s || !s.draft) return; dropTaste(s); renderShot(); document.querySelector('.right').scrollTop = 0; },
  'edit-taste': () => { const s = by(db.shots, shotId); pen(s); persist(); renderShot(); },
  ref: () => { const s = by(db.shots, shotId), k = refKey(s), off = db.refs[k] === s.id; if (off) delete db.refs[k]; else db.refs[k] = s.id; persist(); renderShot(); toast(off ? '기준 샷을 해제했어요.' : '기준 샷으로 정했어요.'); },
  'fix-shot': fixShot,
  scents, 'more-feel': () => { moreFeel = true; drawTaste('feel'); }, memo: el => { const m = $('memo'); el.remove(); m.hidden = false; m.focus({ preventScroll: true }); fitMap(); m.scrollIntoView({ block: 'nearest' }); }, // 누르는 순간 칸을 골라야 자판이 바로 올라온다
  'del-shot': () => { const id = shotId; goTo('#' + cameFrom); dropShots(new Set([id])); },
  jump: el => { quiet('#shot/' + el.dataset.id); route(); }, 'more-log': () => { most += 60; renderLog(); },
  pick: () => { picked = picked ? null : new Set(); renderLog(); },
  'pick-all': () => { const all = [...document.querySelectorAll('#view-log .shots a')].map(a => a.dataset.id); picked = new Set(picked.size === all.length ? [] : all); renderLog(); },
  'pick-del': () => { const ids = picked; picked = null; dropShots(ids); renderLog(); },
  'f-log': el => { const id = el.dataset.id, x = el.parentElement.scrollLeft; if (id === 'good') filter.good = !filter.good; else filter.bean = filter.bean === id ? '' : id; most = 60; renderLog(); const c = document.querySelector('.filters'); if (c) c.scrollLeft = x; },
  'bean-menu': el => beanMenu(el.dataset.id), 'gone-beans': goneBeans, 'add-bean': () => editBean(), 'edit-bean': el => editBean(el.dataset.id), 'use-bean': el => { const b = by(db.beans, el.dataset.id); if (!b) return; delete b.done; choose(b.id); },
  'pin-bean': el => { const b = by(db.beans, el.dataset.id); if (b.pin) delete b.pin; else b.pin = true; persist(); $('dlg').close(); redraw(); toast(b.pin ? '목록 맨 위에 고정했어요.' : '고정을 풀었어요.'); },
  'done-bean': el => { finishBean(el.dataset.id); $('dlg').close(); goTo('#brew'); }, 'new-bag': el => newBag(el.dataset.id, false, $('dlg-form').dataset.kind === 'again' ? offered : null), 'bean-price': el => { const b = by(db.beans, el.dataset.id); b.price = priced(offered, b).price; persist(); $('dlg').close(); redraw(); toast(`한 잔 ${won(cost(b, aimed(planOf(b.id))).cup)}원으로 적었어요.`); }, 'price-bean': el => { editBean(el.dataset.id); $('b-price').focus(); }, 'got-bean': el => newBag(el.dataset.id), 'weigh-bean': el => newBag(el.dataset.id, true), 'bean-apart': () => editBean('', offered),
  'copy-bean': () => copy(location.origin + location.pathname + packBean(offered), '주소를 복사했어요.'),
  reart: () => { const b = $('dlg-form').querySelector('canvas').bean; b.art = (b.art || 0) + 1; arts($('dlg-form'), b); if (by(db.beans, b.id) === b) { persist(); redraw(); } },
  'bean-log': el => { filter.bean = el.dataset.id; filter.good = false; most = 60; tops.log = 0; if ($('dlg').open) $('dlg').close(); goTo('#log'); },
  'del-bean': () => {
    const id = $('dlg-form').dataset.id, i = db.beans.findIndex(b => b.id === id), was = leaveBean(id), [b] = db.beans.splice(i, 1), { [id]: x, ...rest } = db.plans || {}; db.plans = rest; persist(); $('dlg').close(); goTo('#brew');
    toast('원두를 삭제했어요. 샷 기록은 남아 있어요.', () => { db.beans.splice(i, 0, b); Object.assign(db, was); persist(); route(); });
  },
  close: () => away(),
  'save-recipe': () => pop('recipe', `${bar('새 레시피로 저장')}<input id="rn" required aria-label="레시피 이름" placeholder="이름">${DONE}`, { field: 'rn' }),
  'del-recipe': () => {
    const was = db.setup.recipe, i = db.recipes.findIndex(x => x.id === was.id), [x] = db.recipes.splice(i, 1), show = () => { touched(); persist(); redraw(); }; db.setup.recipe = { ...db.recipes[0] }; show();
    toast(`${x.name} 레시피를 지웠어요.`, () => { db.recipes.splice(i, 0, x); db.setup.recipe = was; show(); });
  },
  'copy-test': () => copy(report(), '결과를 복사했어요.'), backup: () => copy(dump(), '백업을 복사했어요. 메모 앱에 붙여 넣으세요.'),
  restore: () => bring($('backup').value), 'backup-file': saveFile,
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-quick],[data-act],[data-step],[data-taste],[data-note],[data-feel],[data-size],#pad,.picking a'); if (!el) return;
  const d = el.dataset;
  if (d.quick) return send(d.quick);
  if (d.act) { trace.tap(d.act); return acts[d.act](el); }
  if (el.matches('.picking a')) { e.preventDefault(); if (!picked.delete(d.id)) picked.add(d.id); return renderLog(); }
  if (d.step) { if (held) held = false; else bump(el); return; }
  if (d.size) { $('b-size').value = d.size; if (d.price) $('b-price').value = d.price; typedG = true; billed(); return; }
  const on = by(db.shots, shotId); if (!on) return; const T = pen(on); // 방금 지운 샷일 수 있다
  if (el.id === 'pad') { if (drag) { drag = null; return; } return e.target.closest('.now') ? setPad(T, null, null) : setPad(T, ...padAt(e)); } // 점을 다시 누르면 지운다
  if (d.taste) { const v = +d.v; T[d.taste] = T[d.taste] === v ? null : v; el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', T[d.taste] === +b.dataset.v)); return tasted(d.taste === 'overall' ? 'feel' : ''); }
  if (d.feel) { const l = T.feel || []; T.feel = l.includes(d.feel) ? l.filter(x => x !== d.feel) : [...l, d.feel]; return tasted('feel'); }
  tapNote(T, d.note); if ($('dlg').open) el.outerHTML = noteChip(d.note, T); tasted('notes');
});
document.addEventListener('input', e => { if (e.target.id === 'b-size') typedG = true; if (['b-size', 'b-price', 'b-name'].includes(e.target.id)) billed(); });
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (el.id === 'log-bean') { filter.bean = el.value; most = 60; return renderLog(); }
  if (el.id === 'restore-file') { const f = el.files[0]; if (f) f.text().then(bring, () => toast('파일을 읽을 수 없어요.')); el.value = ''; return; }
  if (d.pad) { const s = by(db.shots, shotId); if (!s) return; const T = pen(s); setPad(T, d.pad === 'balance' ? +el.value : T.balance || 0, d.pad === 'body' ? +el.value : T.body || 0); }
  else if (d.set) setSetup(d.set, el);
  else if (d.grinder) { const g = db.grinders[+d.grinder]; if (d.k === 'step') { const v = parseFloat(el.value); if (v > 0) g.step = v; else el.value = g.step; $('grind-now').textContent = db.grinders[0].step; } else g.finer = el.value; persist(); }
  else if (d.seq) { db.settings[d.seq] = el.checked; flowUse(); flow.reset(); got = {}; undose(); persist(); renderGear(); }
  else if (d.kit) { const x = listOf(d.kit)[+d.i]; if (d.k === 'g') { const v = parseFloat(el.value); x.g = v >= LEAST[d.kit] && v < 3000 ? r1(v) : null; el.value = x.g || ''; } else if (d.k === 'convex') x.convex = !!el.value; else x[d.k] = d.k === 'basketId' ? el.value : d.k === 'spec' ? el.value.trim() : el.value.trim() || x[d.k]; flowUse(); persist(); if ($('known')) { $('known').textContent = knownText(); $('why-basket').hidden = myBaskets().every(b => b.g); } }
  else if (d.opt) { if (el.type === 'checkbox') db.settings[d.opt] = el.checked; else if (d.opt === 'look') { db.settings.look = el.value; look(); } else { const v = parseFloat(el.value); if (v >= 0 && v <= 10) db.settings.drip = v; else el.value = db.settings.drip; } persist(); }
});

const VIEWS = ['brew', 'plan', 'go', 'log', 'shot', 'coach', 'gear'], ORDER = ['brew', 'plan', 'go'];
// 화면마다 보던 자리(tops)를 기억해, 다른 탭에 다녀와도 그대로 있다. 새로 고른 원두나 새 제안이면 맨 위에서 시작한다
// openShot: 기록 탭에서 보던 샷. cameFrom: 그 샷을 연 화면. 화살표를 누르면 거기로 돌아간다. lane: 추출 탭을 떠날 때 보던 화면
let openShot = null, cameFrom = 'log', via = '', lane = null; const tops = {};
function route() {
  stopMic(); flush(); const was = view === 'shot' && shotId;
  const [h, id = ''] = location.hash.slice(1).split('/'); let to = VIEWS.includes(h) ? h : 'brew', from = null;
  if (to === 'shot') { let want = id; try { want = decodeURIComponent(id); } catch { /* 그대로 */ } if (!by(db.shots, want)) { to = 'log'; quiet('#log'); } else if (want !== shotId) { const was = by(db.shots, shotId); if (view === 'shot' && was) from = slid ? [slid, 0] : [0, by(db.shots, want).at < was.at ? 24 : -24]; shotId = want; cursor = null; } } slid = 0;
  // 추출하는 동안 화면이 뒤로 넘어가도 샷을 잃지 않게 제자리에 둔다. 컵을 올리고 기다리는 중이면 원두와 내리는 법까지는 보고 올 수 있다
  if (to !== 'go' && rec.mode !== 'idle') { if (rec.mode === 'run' || rec.mode === 'settle') { quiet('#go'); to = 'go'; } else if (run.isSim || !BREW.includes(to)) cancel(); }
  if (view !== to) { tops[view] = $('view-' + view).scrollTop; if (view === 'brew' && to === 'plan') tops.plan = 0; if (to === 'shot') cameFrom = via || (['plan', 'coach', 'brew'].includes(view) ? view : 'log'); if (BREW.includes(view) && !BREW.includes(to)) lane = { view, bean: db.setup.beanId, n: db.shots.length }; } via = '';
  const back = view === 'shot' && to === cameFrom, step = ORDER.indexOf(to) - ORDER.indexOf(view), near = ORDER.includes(to) && ORDER.includes(view);
  if (view !== to) from = to === 'shot' ? [28, 0] : back ? [-28, 0] : near ? [step > 0 ? 28 : -28, 0] : [0, 8]; view = to; if (to === 'shot') openShot = shotId; else if (to === 'log') openShot = null; picked = null; document.body.dataset.view = view;
  for (const v of VIEWS) $('view-' + v).hidden = v !== view;
  const tab = 'nav-' + (BREW.includes(view) ? 'brew' : view === 'shot' ? 'log' : view); for (const n of document.querySelectorAll('nav a')) { if (n.id === tab) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); }
  if (view === 'go' && rec.mode === 'idle') free();
  if (BREW.includes(view)) { if (relearn()) persist(); seenRank = rank(); seenPour = poured(); }
  ({ brew: renderHome, plan: renderPlan, go: paint, log: renderLog, shot: renderShot, coach: renderCoach, gear: renderGear })[view]();
  if (from && !['shot', 'coach', 'go'].includes(view)) $('view-' + view).scrollTop = tops[view] || 0; else if (from && view === 'shot') $('view-shot').scrollTop = 0;
  if (view === 'shot' && toast.of === shotId) hush(); settle(); if (from) glide($('view-' + view), ...from, 240, 0.25);
  if (was && (view !== 'shot' || shotId !== was)) leaveTaste(was);
}
// 보고 있는 탭을 다시 누르면 맨 위로
// 다른 탭에 다녀와 기록을 누르면 보던 샷으로, 추출을 누르면 보던 내리는 법으로 돌아간다. 거기서 한 번 더 누르면 목록이다
document.querySelector('nav').addEventListener('click', e => { const a = e.target.closest('a'), to = !a ? '' : a.id === 'nav-log' && !['log', 'shot'].includes(view) && by(db.shots, openShot) ? '#shot/' + openShot : a.id === 'nav-brew' && !BREW.includes(view) && lane && lane.view === 'plan' && lane.bean === db.setup.beanId && lane.n === db.shots.length ? '#plan' : ''; if (to) { e.preventDefault(); via = 'log'; goTo(to); return; } if (a && a.hash === '#' + view) $('view-' + view).scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); });
// 샷 화면을 옆으로 넘기면 앞뒤 샷으로 간다. 시간 순서라 지난 샷은 왼쪽에 있다. 그래프와 맛 지도, 적는 중인 평가, 화면을 확대해 보는 동안에는 넘기지 않는다
let swipe = null, slid = 0;
$('view-shot').addEventListener('touchstart', e => { const t = e.touches[0], s = by(db.shots, shotId), el = e.target; swipe = e.touches.length > 1 || !s || zoomed() || t.clientX < 30 || t.clientX > innerWidth - 30 || el.closest('.plots,.pad,.scroll,input,textarea') || writing(s) && el.closest('.right') ? null : { x: t.clientX, y: t.clientY, at: e.timeStamp }; }, { passive: true });
$('view-shot').addEventListener('touchend', e => {
  const p = swipe, t = e.changedTouches[0], dx = p ? t.clientX - p.x : 0; swipe = null; if (Math.abs(dx) < 70 || Math.abs(t.clientY - p.y) > Math.abs(dx) / 2 || e.timeStamp - p.at > 700) return;
  const b = document.querySelectorAll('#view-shot [data-act=jump]')[dx > 0 ? 1 : 0]; if (!b || b.disabled) return; slid = dx > 0 ? -36 : 36; acts.jump(b);
}, { passive: true });
// 자판이 올라오면 창과 적는 칸을 남은 높이 안에 두고, 내려가면 화면을 제자리로 돌린다. 내리는 법의 숫자는 위쪽에 있어 그대로 둔다
const eye = globalThis.visualViewport; let keys = false;
function fitKeys() {
  const root = document.documentElement, on = eye.scale < 1.05 && root.clientHeight - eye.height > 140, i = document.activeElement; if (!on && !keys) return; root.toggleAttribute('data-keys', on); root.style.setProperty('--vh', Math.round(eye.height) + 'px');
  document.body.style.height = on && view !== 'plan' ? 'var(--vh)' : ''; if ((on && ($('dlg').open || view !== 'plan') || !on) && (scrollY || eye.offsetTop)) scrollTo(0, 0);
  if (on && !keys && i && i.matches('input,select,textarea') && ($('dlg').open || view !== 'plan')) requestAnimationFrame(() => i.scrollIntoView({ block: 'center' })); keys = on;
}
if (eye && !embedded()) for (const ev of ['resize', 'scroll']) eye.addEventListener(ev, fitKeys);
// 한참(3시간) 만에 다시 열면 지난번에 보던 화면 말고 원두 고르기부터. 적다 만 평가는 그 화면에서 이어진다
const LEFT = 'flair-left', leaving = () => { try { sessionStorage.setItem(LEFT, Date.now()); } catch { /* 저장이 막힌 화면 */ } };
function rested() {
  let t = 0; try { t = +sessionStorage.getItem(LEFT) || 0; sessionStorage.removeItem(LEFT); } catch { /* 저장이 막힌 화면 */ }
  if (!t || Date.now() - t < 108e5 || embedded() || rec.mode !== 'idle' || $('dlg').open || /^#(a|set|bean|gear)-/.test(location.hash)) return false;
  openShot = lane = null; for (const k of Object.keys(tops)) delete tops[k]; quiet('#brew'); return true;
}
addEventListener('hashchange', async () => { if (/^#(a|set|bean|gear)-/.test(location.hash)) { if (!embedded()) await receive(); else return; } route(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { leaving(); keepTrace(); return flush(); }
  if (rested()) route(); syncTabs(); if (!$('dlg').open || $('dlg-form').dataset.kind !== 'back') waitingTab(false);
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
undose(); if (how.refit(db)) persist(); if (atWin()) stepBack(); else rested(); const kept = await receive(); route(); setInterval(tick, 100); if (!kept) gear.resume();
if (!embedded() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // 오래 안 열어도 지우지 말아 달라고 요청
