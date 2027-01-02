// 저울과 압력계의 신호를 추출 한 번으로 엮는다. 무엇이 올라왔는지 알아보고, 시작과 끝을 잡고, 샷을 남긴다
import { db, keepRaw, uid } from '../store.js';
import { Gear } from '../ble.js';
import { mount } from '../chart.js';
import { Recorder } from '../record.js';
import { Trace } from '../trace.js';
import { Follow, grounds } from '../follow.js';
import { Zero } from '../zero.js';
import { Beat } from '../beat.js';
import { Road } from '../road.js';
import { simulator, aimed, phase } from '../coach.js';
import { S } from './state.js';
import { persist, toast, $, by, once, real, byNew, latest, basketOf, r1, change } from './base.js';
import { stock } from './beaninfo.js';
import { lamps } from './brew.js';
import { strip, drawLive } from './go.js';
import { finishBean, pouring } from './beans.js';
import { renderGear, BUILD, liveGear } from './gear.js';
import { quiet, route, goTo } from './nav.js';
import { DRIP } from './drip.js';
import { dripTick, potFeed } from './dripgo.js';

export const gear = new Gear(() => {
  if (gear.scale.status === 'on') run.alone = false;
  if (S.view === 'gear') renderGear(true);
  paint();
});
// 원두 고르기(brew) → 내리는 법(plan) → 추출(go). 저울은 이 세 화면에서 따라간다
export const BREW = ['brew', 'plan', 'go'],
  brewing = () => BREW.includes(S.view),
  paint = () => {
    if (S.view === 'go') {
      strip();
      drawLive();
    } else if (['brew', 'drip'].includes(S.view)) lamps();
  };
export const live = mount($('live'));
export const rec = new Recorder(); // 추출 한 번을 적는 계산. 지금 상태는 rec.mode
export const road = new Road(); // 남은 추출의 목표. 손을 따라 다시 그려진다
export const run = { sim: null, isSim: false, follow: false, cue: null, alone: false, noEm: false, blind: false }; // alone: 연결 없이, noEm: 압력계 없이 내리기로 했다. blind: 재는 기기 없이 시간만 적는 중
// 받은 신호를 그대로 남긴다. out: 방금 끝난 추출. 있으면 다음 것부터 새로 모은다
export const trace = new Trace(),
  keepTrace = out => {
    keepRaw(
      trace.read({
        v: BUILD,
        use: flow.use,
        quick: db.settings.quick,
        auto: !!db.settings.auto,
        goal: db.setup.recipe.yield,
        ...(out && { endT: out.endT, finalW: out.finalW }),
      }),
    );
    if (out) trace.clear();
  };
export const now = () => performance.now() / 1000;
// 아이패드에서는 화면을 만진 순간에만 소리를 켤 수 있고, 다른 앱에 다녀오면 다시 잠긴다. 만질 때마다 깨워 둔다
let audio = null;
function wakeAudio() {
  if (!db.settings.beep) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    /* 소리 없이 진행 */
  }
}
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, wakeAudio, { capture: true, passive: true });
export function beep(f = 880, n = 1) {
  if (!db.settings.beep) return;
  wakeAudio();
  if (!audio) return;
  const play = () => {
    try {
      for (let i = 0; i < n; i++) {
        const o = audio.createOscillator(),
          g = audio.createGain(),
          t = audio.currentTime + i * 0.18;
        o.frequency.value = f;
        g.gain.setValueAtTime(0.25, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + 0.15);
      }
    } catch {
      /* 소리 없이 진행 */
    }
  };
  if (audio.state === 'running') return play();
  const at = now();
  audio
    .resume()
    .then(() => {
      if (now() - at < 0.4) play();
    })
    .catch(() => {}); // 잠겨 있던 동안의 알림은 나중에 몰아서 울리지 않는다
}
// 저울을 따라가는 순서. 끄면 예전처럼 직접 준비를 누른다
// 신호가 잠깐 끊긴 동안에는 화면을 바꾸지 않고 기다린다
export const following = () =>
  db.settings.follow !== false && (gear.live('scale') || (gear.scale.status !== 'off' && Date.now() - gear.scale.last < 15000));
export const guided = () =>
  db.settings.follow === false || (rec.mode !== 'idle' && (run.blind || (rec.mode === 'ready' && !run.isSim && !anyLive()))); // 목표 곡선으로 안내할지, 하는 대로 따라 적을지
// 내 포터필터와 컵. 포터필터의 basketId는 무게를 잴 때 끼워 둔 바스켓(빈 글자면 바스켓을 뺀 무게)
export function kit() {
  const k = (db.kit = db.kit || {});
  if (!Array.isArray(k.pf)) {
    const old = k.pf || {};
    k.pf = db.baskets.map(b => ({ id: b.id, name: '', basketId: b.id, g: old[b.id] || null }));
    k.v = 1;
  }
  if (k.v !== 2) {
    k.pf.forEach((p, i) => {
      if (!p.g) p.basketId = '';
      if (['', '가변직경 포터필터', '일반 포터필터'].includes(p.name)) p.name = `포터필터 ${i + 1}`;
    });
    k.v = 2;
  }
  k.cups = k.cups || [];
  k.tools = k.tools || [];
  return k;
}
export const myBaskets = keep => db.baskets.filter(b => !b.off || b.id === keep); // 지운 바스켓은 이름만 남겨 지난 샷에서 보이게 한다
// 이 바스켓으로 마지막에 내릴 때 종이필터를 썼는지
export const paperOf = id => {
  const s = latest().find(s => s.setup.basketId === id);
  return !!(s && s.setup.paper);
};
export const listOf = key => (key === 'baskets' ? db.baskets : kit()[key]);
// 포터필터와 바스켓을 어떻게 짝지어도 빈 무게를 알 수 있게 모든 조합을 만든다
export function combos() {
  const w = id => (basketOf(id).g > 0 ? basketOf(id).g : null),
    all = [];
  for (const p of kit().pf)
    for (const b of myBaskets()) {
      const g = !(p.g > 0)
        ? null
        : p.basketId === b.id
          ? p.g
          : w(b.id) == null || (p.basketId && w(p.basketId) == null)
            ? null
            : p.g - (p.basketId ? w(p.basketId) : 0) + w(b.id);
      all.push({ id: p.id + '|' + b.id, name: `${p.name} + ${b.name}`, pfName: p.name, basketId: b.id, g: g && r1(g) });
    }
  return all;
}
export const flow = new Follow();
export const flowUse = () =>
  (flow.use = {
    dose: db.settings.seqDose !== false,
    pf: db.settings.seqPf !== false,
    pfs: combos(),
    pfAll: combos().every(c => c.g),
    cups: kit().cups,
  });
flowUse();
flow.reset();
export const passed = []; // 저장하지 않기로 한 컵의 무게. 앱을 다시 열 때까지 묻지 않는다
// 목표 도징은 실제로 잰 무게와 따로 둔다. 갈면서 줄어든 양이 다음 목표에 쌓이지 않게
export const aimDose = () => db.setup.aim ?? db.setup.dose;
export const weighed = g => {
  db.setup.aim = aimDose();
  db.setup.dose = g;
};
export const undose = () => {
  const su = db.setup;
  if (su.aim != null) {
    su.dose = su.aim;
    delete su.aim;
  }
};
export function usePf(m) {
  const su = db.setup,
    pf = by(combos(), m.id);
  S.got.grounds = m.g;
  S.got.pfId = m.id;
  weighed(m.g);
  db.settings.pfId = m.id;
  if (pf && pf.basketId !== su.basketId) {
    su.basketId = pf.basketId;
    su.paper = paperOf(pf.basketId);
    toast(`${basketOf(pf.basketId).name} 바스켓으로 바꿨어요. 분쇄도를 확인하세요.`);
  }
}
// 올라간 컵이 저장된 컵인지. 처음 보는 무게면 묻는다
function know() {
  const c = flow.drink(flow.glass);
  S.got.cup = c && c.id;
  S.got.ask = !c && flow.sure() != null && !passed.some(g => Math.abs(g - flow.glass) <= 2);
}
// 추출이 끝나면 헤드에 남은 물을 빼려고 레버를 한 번 더 누른다. 다음 샷을 준비하기 전까지는 그 압력에 반응하지 않고 맛 평가에 머문다
let freed = '',
  pushed = -9,
  rinsing = false;
const lastReal = () => once('real', () => db.shots.filter(real).sort(byNew)[0] || null);
export const deaf = () => {
    const s = lastReal();
    return !!s && freed !== s.id && Date.now() - s.at < 18e5;
  },
  free = () => (freed = (lastReal() || {}).id || '');
function onFlow(ev) {
  used = now();
  const su = db.setup;
  if (['beans', 'pf', 'glass'].includes(ev.type)) free();
  if (ev.type === 'step') beep(660);
  if (ev.type === 'tare') {
    beep(660);
    S.got = {};
    tare();
  }
  if (ev.type === 'beans') {
    S.got = { beans: ev.g };
    weighed(ev.g);
    if (!ev.fix) beep(880);
    persist();
  }
  if (ev.beans != null && S.got.beans == null) {
    S.got.beans = ev.beans;
    if (S.got.grounds == null) weighed(ev.beans);
  } // 빈 도징 컵을 다시 올렸다 내린 사이에 지워진 것
  if (ev.type === 'pf' && (ev.more || ev.fix) && S.got.grounds != null) {
    // 커피를 더 담거나 덜어 냈을 때만. 퍽스크린이나 탬퍼를 얹은 무게는 무시한다
    const slight = ev.fix && Math.abs(ev.total - S.got.pf) <= 5,
      m = grounds(ev.total, slight ? combos() : combos().filter(c => c.id === S.got.pfId), S.got.pfId, S.got.beans, aimDose());
    if (m.g == null || m.g === S.got.grounds) return;
    S.got.pf = ev.total;
    S.got.alts = slight ? m.alts : null;
    usePf(m);
    persist();
    return;
  }
  if (ev.type === 'pf') {
    const all = combos(),
      mine = all.filter(p => p.basketId === su.basketId),
      cur = by(mine, db.settings.pfId) || mine[0];
    const m = grounds(ev.total, all, cur && cur.id, S.got.beans, aimDose());
    Object.assign(S.got, { pf: ev.total, grounds: m.g, off: m.off, alts: m.alts, pfId: null });
    if (!ev.fix) beep(880);
    if (m.g != null) usePf(m);
    persist();
  }
  if (ev.type === 'glass') {
    know();
    run.follow = true;
    arm(false);
  }
}
// 기기를 쓰는 동안에는 화면이 꺼지지 않게 한다. 꺼지면 연결도 끊긴다. 10분 동안 아무 일이 없으면 놓아 준다
let lock = null,
  used = -1e9;
export async function stayOn() {
  const want =
    !document.hidden &&
    (rec.mode !== 'idle' || S.dripping || ($('dlg-form').dataset.kind === 'board' && $('dlg').open) || (anyLive() && now() - used < 600));
  if (!want) {
    const l = lock;
    lock = null;
    if (l) l.release().catch(() => {});
    return;
  }
  if (lock || now() < S.asked) return;
  S.asked = now() + 10; // 거절되면 10초 뒤에 다시 청한다
  try {
    const l = (lock = await navigator.wakeLock.request('screen'));
    S.asked = 0;
    l.addEventListener('release', () => {
      if (lock === l) lock = null;
    });
  } catch {
    /* 지원하지 않거나 저전력 모드 */
  }
}
addEventListener('pointerdown', () => (used = now()), { capture: true, passive: true });
// 저울 눈금에서 앱의 0을 뺀 무게
export const zero = new Zero(db.settings.quick === true),
  beat = new Beat(),
  net = s => (s.w == null ? s : { ...s, w: zero.w });
let link = null;
export const tare = () => {
  zero.set();
  if (zero.expect(now())) {
    trace.tap('tare');
    gear.tare();
  }
};
export function readNow() {
  return run.sim ? run.now || { p: 0, f: 0, w: 0 } : net(gear.read());
}
export const anyLive = () => gear.live('scale') || gear.live('em');
export function arm(sim) {
  free();
  beep(660);
  used = now();
  run.isSim = !!sim;
  run.sim = null;
  run.blind = false;
  rec.ready(now());
  road.feed(db.setup.recipe, null);
  if (sim) {
    const k = Math.max(0.6, Math.min(1.7, db.setup.grinderId === 'domus' ? 1 + (4.8 - db.setup.grind) * 0.5 : 1));
    rec.past = [];
    run.sim = simulator(db.setup.recipe, { seed: 1 + Math.floor(Math.random() * 9999), k, channelAt: Math.random() < 0.3 ? 18 : 0 });
    run.now = { p: 0, f: 0, w: 0 };
    run.simAt = now() + 1.6;
  } else tare();
  strip();
  drawLive();
}
export function started() {
  if ($('dlg').open && ['cup-name', 'advice', 'menu', 'fit'].includes($('dlg-form').dataset.kind)) $('dlg').close();
  S.got.ask = false;
  run.cue = null;
  road.clear();
}
// 그만두기. 레버를 누르고 있어도 곧바로 다시 시작하지 않는다
export function cancel() {
  if (run.follow) {
    run.follow = false;
    flow.waitGlass();
  }
  if (run.sim) rec.past = [];
  run.sim = null;
  run.cue = null;
  rec.drop();
  strip();
  drawLive();
}
export function stop() {
  if (!rec.worth) {
    cancel();
    return toast('너무 짧아서 기록하지 않았어요.');
  }
  rec.stop(now(), undefined, true);
  beep(520);
  strip();
}
// 원두가 바닥났으면 다 마신 원두로 옮길지 묻는다
function spentUp(s) {
  const b = by(db.beans, s.setup.beanId),
    left = stock(b);
  if (!s.demo && left && left.g < aimed(s.setup) / 2) toast('원두를 다 마신 것 같아요.', () => finishBean(b.id), '다 마셨어요');
}
// 추출이 끝났다. 준비 없이 시작됐고 커피도 나오지 않았으면 청소한 것으로 보고 남길지 묻는다
function finish() {
  const out = rec.result(),
    changed = change(),
    { recipe, changed: c, aim, asis, ...setup } = db.setup;
  if (!run.isSim) keepTrace(out);
  if (aim != null && aim !== setup.dose) setup.aim = aim;
  const m = run.isSim
    ? {}
    : Object.fromEntries(
        Object.entries({
          beans: S.got.beans,
          grounds: S.got.grounds,
          pf: S.got.pf,
          pfName: (by(combos(), S.got.pfId) || {}).pfName,
          glass: flow.sure(),
          cup: (by(kit().cups, S.got.cup) || {}).name,
        }).filter(([, x]) => x != null),
      );
  const shot = {
    id: uid(),
    at: Date.now(),
    setup,
    recipe: { ...recipe },
    planned: changed ? { title: changed.title, detail: changed.detail, adviceId: changed.adviceId } : null,
    data: out.data,
    endT: out.endT,
    finalW: out.finalW,
    taste: { notes: [], memo: '' },
    ...(Object.keys(m).length ? { measured: m } : {}),
    ...(run.isSim ? { demo: true } : {}),
  };
  const { worth } = rec,
    rinse = rec.origin === 'idle' && rec.data.w.some(w => w != null) && !(out.finalW >= 5);
  // 뒤로 가면 추출 화면이 아니라 내리는 법이 나오게, 추출 화면의 자리를 샷 화면으로 바꾼다
  const keep = () => {
    undose();
    if (!shot.demo) {
      flow.reset(true);
      S.got = {};
      db.setup.changed = null;
      const b = by(db.beans, setup.beanId);
      if (b) delete b.done;
    }
    S.talkId = db.settings.talk = null;
    db.shots.unshift(shot);
    persist();
    quiet('#shot/' + shot.id);
    route();
    spentUp(shot);
  };
  if (!run.isSim && worth && out.drip != null) db.settings.drip = r1(db.settings.drip * 0.6 + out.drip * 0.4); // 레버를 푼 뒤 더 떨어지는 양을 배운다
  cancel();
  if (!worth) return;
  if (rinse) return toast('커피가 나오지 않아 기록하지 않았어요.', keep, '기록하기');
  keep();
}
// 저울이 보낸 값 하나로 앱의 0을 맞추고 순서를 따라간다. 추출을 기다리다가 컵이 바뀌었으면 true
function weigh(t, x) {
  if (S.pour) {
    const w = x == null ? null : zero.feed(t, x, flow.load > 3 ? flow.empty : null); // 비어 있던 저울이 0이 된 것은 영점을 뺀 용기를 다시 올린 것이다
    if (zero.moved) {
      zero.moved = false;
      flow.relink();
    }
    flow.idle(t, w);
    if (w != null) pouring(S.pour.feed(flow.load, flow.still ? flow.dwell : 0));
    else if (turn % 5 === 0) pouring();
    return false;
  }
  const w = x == null ? null : zero.feed(t, x, flow.empty);
  if (zero.moved) {
    zero.moved = false;
    flow.relink();
  }
  if (zero.rough) {
    zero.rough = false;
    flow.unsure(t);
  }
  flow.late = zero.lost(t);
  // 핸드드립 화면에서는 에스프레소의 순서를 멈추고 드리퍼를 따라간다
  if (DRIP.includes(S.view)) {
    flow.idle(t, w);
    if (w != null) potFeed(t, flow.load, flow.still);
    return false;
  }
  if (rec.mode === 'idle' && deaf() && t - pushed < 4) {
    flow.idle(t, w);
    rinsing = true;
    return false;
  } // 빼낸 물을 받는 그릇을 원두로 여기지 않는다
  if (rinsing) {
    rinsing = false;
    flow.reset(true);
    S.got = {};
  }
  if (rec.mode === 'idle' && following()) {
    const ev = brewing() && !$('dlg').open ? flow.feed(t, w) : void flow.idle(t, w);
    if (ev) onFlow(ev);
    return false;
  }
  const ev = run.follow && rec.mode === 'ready' ? flow.watch(t, w) : null;
  if (!ev) return false;
  if (ev.type !== 'glass') {
    const { step } = flow;
    cancel();
    flow.go(step);
  }
  if (ev.type !== 'gone') onFlow(ev);
  return true;
}
let last = now(),
  turn = 0,
  toldMiss = false;
export function tick() {
  const t = now(),
    dt = Math.min(0.5, t - last);
  last = t;
  if (run.sim && (rec.mode === 'run' || rec.mode === 'settle' || (rec.mode === 'ready' && t > run.simAt)))
    for (let left = dt; left > 0.001; left -= 0.05) run.now = run.sim(Math.min(0.05, left));
  if (++turn % 10 === 0) {
    stayOn();
    if (!document.hidden) {
      gear.pulse();
      if (turn % 100 === 0) gear.look();
    }
  }
  if (link !== gear.scale.since) {
    link = gear.scale.since;
    zero.relink();
    beat.reset();
    trace.tap('relink');
  }
  const fresh = gear.read(800),
    beats = beat.take(t, gear.fetch());
  let moved = false;
  for (const [at, x] of fresh.w == null ? [[t, null]] : beats) moved = weigh(at, x) || moved;
  const s = readNow();
  if (s.p > 0.5) used = t;
  if (rec.mode === 'idle' && s.p >= rec.rest + 0.5) pushed = t;
  if (zero.quick !== (db.settings.quick === true)) {
    db.settings.quick = zero.quick;
    persist();
  } // 저울이 영점 명령에 어떻게 답하는지 배워 둔다
  if (zero.missed && !toldMiss) {
    toldMiss = true;
    toast('저울을 일반 무게 모드로 바꿔 주세요. 영점은 앱이 대신 맞췄어요.');
  }
  if (!run.sim && anyLive()) trace.add(t, fresh, rec.mode !== 'idle' ? rec.mode : !following() ? 'idle' : (brewing() ? '' : '-') + flow.step, beats);
  if (moved) return paint();
  const r = db.setup.recipe,
    raw = run.sim ? s : { ...net(fresh), old: t - beat.got };
  const ev = rec.feed(t, raw, { auto: (db.settings.auto || run.isSim) && !DRIP.includes(S.view) && !(rec.mode === 'idle' && deaf()), goal: r.yield }); // 신호가 끊기면 화면에는 잠깐 남겨 두지만 옛 값을 적지는 않는다
  if (ev === 'caught') {
    run.isSim = false;
    if (following() && flow.begun()) {
      if (flow.pf == null) delete S.got.pf;
      know();
    }
    rec.begin(t);
  } // 준비를 안 했어도 레버를 내리면 적는다
  if (ev === 'caught' || ev === 'start') {
    started();
    if (S.view !== 'go') goTo('#go');
  }
  if (ev === 'more' || ev === 'false') run.cue = null;
  if (ev === 'stop') beep(520);
  if (ev === 'done') return finish();
  if (rec.mode === 'ready') road.feed(r, null);
  if (rec.mode === 'run') {
    road.feed(r, rec.data, db.settings.drip);
    const ph = road.hand ? road.step : guided() ? phase(r, rec.sec(t)) : rec.doing(),
      left = rec.left(s, r.yield, db.settings.drip);
    const cue = run.cue === 'now' || (left != null && left <= 0) ? 'now' : left != null && left <= 6 && ph === 'hold' ? 'soon' : ph; // 한 번 풀라고 했으면 말을 바꾸지 않는다
    if (cue !== run.cue) {
      if (run.cue && (guided() || cue === 'now' || cue === 'soon')) beep(cue === 'now' ? 1175 : 880, cue === 'now' ? 3 : 1);
      if (cue === 'now') rec.mark(s);
      run.cue = cue;
    }
  }
  paint();
  catchUp();
  if (S.view === 'gear') liveGear();
  dripTick(t);
}
// 저울에 무언가 올리면 추출 화면으로 따라간다. 원두를 고르는 중에는 포터필터나 잔이 올라왔을 때만. 내려놓은 것만으로는 옮기지 않는다
export const RANK = { off: 0, cup: 0, beans: 1, pf: 2, lift: 3, glass: 4 },
  rank = () => (rec.mode === 'ready' ? 5 : (RANK[flow.step] ?? 5)),
  poured = () => (flow.step === 'beans' ? Math.max(0, flow.net()) : 0);
function catchUp() {
  const n = rank(),
    g = poured(),
    more = n > S.seenRank && n % 2 === 1,
    pour = n === 1 && Math.abs(g - S.seenPour) > 2;
  if (S.view === 'go' || n < S.seenRank) {
    S.seenRank = n;
    S.seenPour = g;
  }
  if (!['brew', 'plan'].includes(S.view) || !following() || $('dlg').open || !['idle', 'ready'].includes(rec.mode)) return;
  if (S.view === 'plan' ? more || pour : more && n > 1) goTo('#go');
}
