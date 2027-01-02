// 누르기와 적기. data-act 이름마다 할 일은 acts 표에 있다
import * as how from '../plan.js';
import { db, uid, dump } from '../store.js';
import { aimed, measure } from '../coach.js';
import { embedded } from '../ai.js';
import { cost, won } from '../cost.js';
import { readLabel, packBean, guessOrigin, BLEND } from '../beans.js';
import { nearest } from '../follow.js';
import { ASKS } from '../code.js';
import { CMD } from '../ble.js';
import { S } from './state.js';
import { same, look, persist, toast, $, by, dateOf, r1, planOf, n1, lastOf, glide } from './base.js';
import {
  gear,
  run,
  trace,
  flow,
  now,
  rec,
  anyLive,
  kit,
  myBaskets,
  flowUse,
  passed,
  tare,
  usePf,
  arm,
  cancel,
  undose,
  following,
  started,
  listOf,
  stop,
} from './session.js';
import { stock, arts } from './beaninfo.js';
import { keepWeight, redraw, touched, bump, choose, useShot, dropChange, openWhy, useFit, setSetup } from './plan.js';
import { strip, hand } from './go.js';
import { relearn, refKey, renderLog, dropShots } from './log.js';
import { cup, drawCup, keptAt, keepTaste, noteChip, penned, fitMap, drawTaste, tasted, pen, tapNote, dropTaste, scents } from './taste.js';
import { setTone, dripTones } from '../taste.js';
import { renderShot, saveFix, fixShot } from './shot.js';
import { pop, bar, DONE, away } from './window.js';
import { readAdvice, openAdvice } from './advice.js';
import {
  finishBean,
  leaveBean,
  priced,
  billed,
  typedWon,
  grams,
  offered,
  newBag,
  editBean,
  takeKit,
  saveBag,
  nameCup,
  beanMenu,
  weighIn,
  weighOff,
  mixDrop,
} from './beans.js';
import { coachActs } from './coachlist.js';
import { shotOfAdvice, PLAN, busy, send, setTalk, renderCoach, waitingTab, talkOn } from './coach.js';
import { CUP_PLAN, askCupAgain, dropCupAsk, sendCup, stopCup, talkCup } from './dripcoach.js';
import { ASKS as CUP_ASKS } from '../dripask.js';
import { toggleMic } from './mic.js';
import { dripActs } from './dripgo.js';
import { againCup, dripLogActs, dropDrips, renderDripLog, saveDripFix, saveGrain } from './driplog.js';
import { grindActs } from './grind.js';
import { likeLast, takeNext, likeStart, setIce, pickRecipe, chooseWay } from './drip.js';
import { renderGear, knownText, connect, onScale, LEAST, copy, report, bring, saveFile } from './gear.js';
import { quiet, route, goTo, home, cameFrom, tops } from './nav.js';

const drawLog = () => (S.view === 'driplog' ? renderDripLog() : renderLog());
$('dlg-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = $('dlg-form').dataset;
  if (f.kind === 'bean') {
    const x = readLabel($('b-name').value),
      v = {
        name: x.name,
        roaster: $('b-roaster').value.trim() || x.roaster,
        level: $('b-level').value,
        roast: $('b-roast').value,
        cup: $('b-cup').value.trim(),
        origin: $('b-origin').value,
        price: typedWon(),
      },
      size = grams('b-size'),
      g = $('b-left') ? parseFloat($('b-left').value) : NaN,
      kept = g >= 0 && g <= 5000,
      weighed = !!(S.pour && S.pour.g && !S.typedG);
    if (!v.name) return;
    const b = by(db.beans, f.id),
      d = S.editing || {};
    if (d.art) v.art = d.art;
    v.mix = (v.origin || guessOrigin(v.name)) === BLEND && d.mix && d.mix.length ? d.mix : undefined;
    if (!b) {
      const n = { id: d.id || uid(), at: Date.now(), ...v, size, care: true };
      if (kept) n.left = { g: r1(g), at: Date.now() };
      db.beans.unshift(n);
      if (!('sizes' in d)) return choose(n.id);
      for (const k of ['title', 'url']) if (d[k]) n[k] = d[k];
      if (weighed || kept) return choose(n.id); // 저울에 올려 봤거나 남은 양을 적었으면 이미 받은 원두다
      n.wait = true;
      persist();
      $('dlg').close();
      goTo(home());
      return toast('원두가 오면 눌러서 무게를 재 주세요.'); // 링크로 등록한 원두는 아직 오는 중이다
    }
    // 이미 있던 원두는 구매한 양을 적으면 그때부터 관리한다. 남은 양은 고쳐 적었을 때만 바꾼다
    const old = stock(b),
      su = b.id === db.setup.beanId ? db.setup : (db.plans || {})[b.id],
      auto = su && how.untouched(db, su);
    Object.assign(b, v, { size });
    if (size) b.care = true;
    if (kept && (!old || g !== old.g)) b.left = { g: r1(g), at: Date.now() };
    else if (!size && !(g >= 0)) delete b.left;
    if (auto) how.toFit(db, su);
    if (b.id === db.setup.beanId) relearn();
  } else if (f.kind === 'goods') return takeKit();
  else if (f.kind === 'bag') return saveBag(by(db.beans, f.id), !!f.first);
  else if (f.kind === 'scents') {
    const s = cup(),
      n = $('own').value.trim();
    if (s && n && !(penned(s).notes || []).includes(n)) {
      tapNote(pen(s), n);
      tasted('notes');
    }
    return $('dlg').close();
  } else if (f.kind === 'fix') saveFix();
  else if (f.kind === 'fixdrip') saveDripFix();
  else if (f.kind === 'um') saveGrain();
  else if (f.kind === 'cup-name') {
    const x = by(kit().cups, f.id),
      name = $('cn').value.trim();
    if (x && name) {
      x.name = name;
      persist();
    }
  } else if (f.kind === 'cup') {
    const name = $('cn').value.trim(),
      s = by(db.shots, S.shotId);
    if (!name || !s) return;
    const c = { id: uid(), name, kind: 'drink', g: s.measured.glass };
    kit().cups.push(c);
    flowUse();
    for (const x of db.shots) if (x.measured && x.measured.glass && !x.measured.cup && nearest([c], x.measured.glass)) x.measured.cup = name; // 같은 컵으로 내린 앞선 샷에도
  } else {
    const name = $('rn').value.trim();
    if (!name) return;
    const r = { ...db.setup.recipe, id: uid(), name };
    db.recipes.push(r);
    db.setup.recipe = { ...r };
  }
  persist();
  $('dlg').close();
  route();
});
export const acts = {
  // 코치의 두 화면은 누르는 것의 이름이 같다
  plan: () => (S.view === 'dripcoach' ? sendCup(CUP_PLAN) : send(PLAN)),
  'ask-again': () => {
    if (S.view === 'dripcoach') return askCupAgain();
    const m = db.chat[db.chat.length - 1];
    if (!m || m.role !== 'user') return renderCoach();
    if (by(db.shots, m.shotId)) setTalk(m.shotId);
    send(m.text);
  },
  'drop-here': () => {
    dropChange();
    renderCoach();
  },
  'stop-ask': () => (S.view === 'dripcoach' ? stopCup() : busy && busy.abort()),
  mic: toggleMic,
  // 답을 가져오지 않은 질문을 거둔다
  'drop-ask': () => {
    if (S.view === 'dripcoach') return dropCupAsk();
    const m = db.chat[db.chat.length - 1];
    if (!m || m.role !== 'user') return;
    db.chat.pop();
    S.chatErr = '';
    persist();
    renderCoach();
    toast('질문을 거뒀어요.', () => {
      db.chat.push(m);
      persist();
      if (S.view === 'coach') renderCoach();
    });
  },
  'set-advice': el => {
    const a = by(db.advice, el.dataset.id);
    if (!a) return;
    $('dlg').close();
    useShot(a.base, a);
    toast('코치 제안대로 맞췄어요.');
  },
  ...dripActs,
  ...dripLogActs,
  ...coachActs,
  ...grindActs,
  'drip-last': likeLast,
  'drip-take': takeNext,
  'drip-fit': likeStart,
  'drip-recipes': pickRecipe,
  'drip-way': b => chooseWay(b.dataset.id),
  'drip-ice': b => setIce(b.dataset.ice === '1'),
  why: openWhy,
  'to-fit': useFit,
  'read-advice': el => readAdvice(el.dataset.id),
  advice: openAdvice,
  'drop-change': dropChange,
  'drop-advice': () => {
    dropChange();
    openAdvice();
  },
  'go-coach': () => {
    $('dlg').close();
    goTo('#coach');
  },
  // 사파리가 늦게 닫거나 한 번에 안 닫을 수 있어 몇 번 더 닫아 본다. 끝내 막으면 알리고, 까닭을 좁힐 수 있게 이 탭에 쌓인 기록의 수를 함께 적는다
  'tab-close': el => {
    el.disabled = true;
    window.close();
    for (const ms of [150, 500, 1000]) setTimeout(() => window.close(), ms);
    setTimeout(() => {
      el.disabled = false;
      toast(`Safari가 이 탭을 닫지 못하게 막았어요. (기록 ${history.length})`);
    }, 1800);
  },
  'tab-stay': () => {
    waitingTab(false);
    $('dlg').close();
    gear.resume();
  },
  // 한 번 누르면 바로 묻는다
  talk: () => {
    if (now() - keptAt < 0.6) return;
    setTalk(S.shotId); // 저장을 두 번 눌렀을 때 바로 분석이 열리지 않게
    if (embedded()) {
      goTo('#coach');
      S.view = 'coach';
    }
    send(ASKS[0]);
  },
  // 이 샷에서 하던 이야기로 돌아간다
  'again-ask': () => (S.view === 'dripcoach' ? sendCup(CUP_ASKS[0]) : send(ASKS[0])),
  // 핸드드립 기록에서 바로 묻는다
  'cup-talk': () => now() - keptAt >= 0.6 && talkCup(S.dripId, true),
  'cup-on': () => now() - keptAt >= 0.6 && talkCup(S.dripId),
  'cup-set': el => {
    againCup(by(db.drips, el.dataset.id), true);
    toast('코치 제안대로 맞췄어요.');
  },
  resume: el => talkOn(el.dataset.id),
  'talk-on': () => {
    if (now() - keptAt < 0.6) return;
    talkOn(S.shotId);
  },
  'advice-on': el => {
    const a = by(db.advice || [], el.dataset.id),
      s = a && shotOfAdvice(a);
    if (!s) return;
    $('dlg').close();
    talkOn(s.id);
  },
  connect: () => connect(false),
  'connect-any': () => connect(true),
  sim: () => arm(true),
  arm: () => {
    if (!following()) return arm(false);
    run.follow = true;
    flow.glass = null;
    S.got.cup = null;
    S.got.ask = false;
    flow.tare(flow.load);
    arm(false);
  },
  cancel,
  stop,
  start: () => {
    rec.begin(now(), false);
    run.blind = !anyLive();
    started();
    strip();
  },
  // 저울이 있으면 저울에 있는 데서 이어 가고, 손으로 넘길 때는 처음부터
  go: () => {
    if (hand()) {
      flow.reset();
      S.got = {};
      undose();
    }
    goTo('#go');
  },
  alone: () => {
    run.alone = !following();
    run.noEm = true;
    strip();
  },
  'seq-skip': () => {
    if (hand()) flow.go(['pf', 'lift'].includes(flow.step) ? 'glass' : 'pf');
    else flow.skip();
    strip();
  },
  'seq-reset': () => {
    flow.reset(flow.load > 5);
    S.got = {};
    undose();
    persist();
    strip();
  },
  'cup-pass': () => {
    passed.push(flow.glass);
    S.got.ask = false;
    strip();
  },
  'cup-save': () => {
    const list = kit().cups,
      x = { id: uid(), name: `컵 ${list.length + 1}`, kind: 'drink', g: flow.glass };
    list.push(x);
    S.got.cup = x.id;
    S.got.ask = false;
    flowUse();
    persist();
    strip();
    toast(`${x.name} 이름으로 저장했어요.`, () => nameCup(x), '이름 짓기');
  },
  'kit-now': el => {
    const { kit: key, i } = el.dataset,
      x = listOf(key)[+i],
      w = onScale(LEAST[key]);
    if (w == null) return toast(following() ? '저울에 올리고 숫자가 멈추면 눌러 주세요.' : '저울을 먼저 연결해 주세요.');
    x.g = w;
    flowUse();
    persist();
    renderGear();
    toast(`${x.name} ${w}g으로 등록했어요.`);
  },
  'kit-add': el => {
    const key = el.dataset.kit,
      list = listOf(key),
      w = LEAST[key] ? onScale(LEAST[key]) : null;
    list.push(
      key === 'tools'
        ? { id: uid(), name: '새 도구' }
        : key === 'baskets'
          ? { id: uid(), name: `바스켓 ${myBaskets().length + 1}`, g: w }
          : key === 'pf'
            ? { id: uid(), name: `포터필터 ${list.length + 1}`, basketId: '', g: w }
            : { id: uid(), name: `컵 ${list.length + 1}`, kind: 'drink', g: w },
    );
    flowUse();
    persist();
    renderGear();
    toast(
      key === 'tools' ? '칸을 추가했어요.' : w == null ? '칸을 추가했어요. 이름과 무게를 적어 주세요.' : `${w}g으로 추가했어요. 이름을 적어 주세요.`,
    );
  },
  'kit-del': el => {
    const { kit: key, i } = el.dataset,
      list = listOf(key),
      x = list[+i],
      re = () => {
        flowUse();
        persist();
        if (S.view === 'gear') renderGear();
      },
      was = { ...db.setup };
    if (key === 'baskets' && myBaskets().length < 2) return toast('바스켓은 하나는 있어야 해요.');
    const keep = key === 'baskets' && db.shots.some(s => s.setup.basketId === x.id);
    if (keep) x.off = true;
    else list.splice(+i, 1);
    if (key === 'baskets' && db.setup.basketId === x.id) setSetup('basketId', { value: myBaskets()[0].id });
    re();
    toast(`${x.name} 등록을 지웠어요.`, () => {
      if (keep) delete x.off;
      else list.splice(+i, 0, x);
      if (key === 'baskets' && was.basketId === x.id) db.setup = was;
      re();
    });
  },
  'pf-swap': el => {
    const m = S.got.alts.find(a => a.id === el.dataset.id);
    S.got.alts = [{ id: S.got.pfId, g: S.got.grounds }, ...S.got.alts.filter(a => a !== m)];
    usePf(m);
    persist();
    strip();
  },
  'name-cup': () =>
    pop(
      'cup',
      `${bar('컵 이름 붙이기', `빈 무게 ${n1(by(db.shots, S.shotId).measured.glass)}g으로 기억해 두고, 다음부터 알아볼게요.`)}<input id="cn" required aria-label="컵 이름" placeholder="예: 흰색 데미타세">${DONE}`,
      { field: 'cn' },
    ),
  stay: async () =>
    toast(
      gear.live('scale') && (await gear.write('scale', CMD.offAfter30))
        ? '저울에 30분 자동 꺼짐을 보냈어요.'
        : '저울에 보내지 못했어요. 연결을 확인해 주세요.',
    ),
  'use-did': () => {
    const s = by(db.shots, S.shotId),
      d = measure(s),
      r = { ...s.recipe, ...d, id: uid(), name: `${dateOf(s.at)} 내 추출` };
    db.recipes.push(r);
    useShot({ setup: s.setup, recipe: r });
    toast('레시피로 저장했어요.');
  },
  tare: () => {
    trace.tap('zero');
    if (flow.empty != null) flow.tare(flow.load);
    tare();
  },
  off: el => gear.disconnect(el.dataset.id === 'em' ? 'em' : 'scale'),
  // 한 잔 더. 마지막 샷이면 배운 것이 이미 들어 있으니 그대로 보여 주고, 지난 샷이면 그 샷에서 이어 간다
  apply: () => {
    if (now() - keptAt < 0.6) return;
    const s = by(db.shots, S.shotId),
      x = how.lesson(db, s);
    if (x.auto) {
      undose();
      how.pick(db, s.setup.beanId);
      relearn();
      keepWeight();
      if (same(db.setup, s.setup)) {
        persist();
        return goTo('#plan');
      }
    }
    useShot(s, x.wait ? null : x);
  },
  again: () => useShot(by(db.shots, S.shotId)),
  take: () => {
    const s = lastOf(db.setup);
    if (s) useShot(s, how.lesson(db, s));
  },
  'as-last': () => {
    const s = lastOf(db.setup);
    if (s) useShot(s);
  },
  rate: el => {
    const s = by(db.shots, el.dataset.id);
    if (!s) return;
    pen(s).overall = +el.dataset.v;
    persist();
    goTo('#shot/' + s.id);
  },
  'keep-taste': () => {
    const s = cup();
    if (!s || !s.draft) return;
    keepTaste(s);
    drawCup();
    const r = $('view-' + S.view).querySelector('.right');
    r.scrollTop = 0;
    glide(r.firstElementChild, 0, 8, 260, 0.2);
  },
  'drop-taste': () => {
    const s = cup();
    if (!s || !s.draft) return;
    dropTaste(s);
    drawCup();
    $('view-' + S.view).querySelector('.right').scrollTop = 0;
  },
  'edit-taste': () => {
    const s = cup();
    pen(s);
    persist();
    drawCup();
  },
  ref: () => {
    const s = by(db.shots, S.shotId),
      k = refKey(s),
      off = db.refs[k] === s.id;
    if (off) delete db.refs[k];
    else db.refs[k] = s.id;
    persist();
    renderShot();
    toast(off ? '기준 샷을 해제했어요.' : '기준 샷으로 정했어요.');
  },
  'fix-shot': fixShot,
  scents,
  'more-feel': () => {
    S.moreFeel = true;
    drawTaste('feel');
  },
  memo: el => {
    const m = $('memo');
    el.remove();
    m.hidden = false;
    m.focus({ preventScroll: true });
    fitMap();
    m.scrollIntoView({ block: 'nearest' });
  }, // 누르는 순간 칸을 골라야 자판이 바로 올라온다
  'del-shot': () => {
    const id = S.shotId;
    goTo('#' + cameFrom);
    dropShots(new Set([id]));
  },
  jump: el => {
    quiet('#shot/' + el.dataset.id);
    route();
  },
  'more-log': () => {
    S.most += 60;
    drawLog();
  },
  pick: () => {
    S.picked = S.picked ? null : new Set();
    drawLog();
  },
  'pick-all': () => {
    const all = [...document.querySelectorAll('.view:not([hidden]) .shots a')].map(a => a.dataset.id);
    S.picked = new Set(S.picked.size === all.length ? [] : all);
    drawLog();
  },
  'pick-del': () => {
    const ids = S.picked;
    S.picked = null;
    (S.view === 'driplog' ? dropDrips : dropShots)(ids);
    drawLog();
  },
  'f-log': el => {
    const id = el.dataset.id,
      x = el.parentElement.scrollLeft;
    if (id === 'good') S.filter.good = !S.filter.good;
    else S.filter.bean = S.filter.bean === id ? '' : id;
    S.most = 60;
    renderLog();
    const c = document.querySelector('.filters');
    if (c) c.scrollLeft = x;
  },
  'bean-menu': el => beanMenu(el.dataset.id),
  'add-bean': () => editBean(),
  'edit-bean': el => editBean(el.dataset.id),
  'use-bean': el => {
    const b = by(db.beans, el.dataset.id);
    if (!b) return;
    delete b.done;
    choose(b.id);
  },
  'pin-bean': el => {
    const b = by(db.beans, el.dataset.id);
    if (b.pin) delete b.pin;
    else b.pin = true;
    persist();
    $('dlg').close();
    redraw();
    toast(b.pin ? '목록 맨 위에 고정했어요.' : '고정을 풀었어요.');
  },
  'done-bean': el => {
    finishBean(el.dataset.id);
    $('dlg').close();
    goTo(home());
  },
  'new-bag': el => newBag(el.dataset.id, false, $('dlg-form').dataset.kind === 'again' ? offered : null),
  'bean-price': el => {
    const b = by(db.beans, el.dataset.id);
    b.price = priced(offered, b).price;
    persist();
    $('dlg').close();
    redraw();
    toast(`한 잔 ${won(cost(b, aimed(planOf(b.id))).cup)}원으로 적었어요.`);
  },
  'price-bean': el => {
    editBean(el.dataset.id);
    $('b-price').focus();
  },
  'got-bean': el => newBag(el.dataset.id),
  'weigh-bean': el => newBag(el.dataset.id, true),
  'bean-apart': () => editBean('', offered),
  'weigh-in': el => weighIn(el.dataset.to),
  'weigh-off': () => weighOff(),
  'mix-del': el => mixDrop(el.dataset.v),
  'copy-bean': () => copy(location.origin + location.pathname + packBean(offered), '주소를 복사했어요.'),
  reart: () => {
    const b = $('dlg-form').querySelector('canvas').bean;
    b.art = (b.art || 0) + 1;
    arts($('dlg-form'), b);
    if (by(db.beans, b.id) === b) {
      persist();
      redraw();
    }
  },
  'bean-log': el => {
    S.filter.bean = el.dataset.id;
    S.filter.good = false;
    S.most = 60;
    tops.log = 0;
    if ($('dlg').open) $('dlg').close();
    goTo('#log');
  },
  'del-bean': () => {
    const id = $('dlg-form').dataset.id,
      i = db.beans.findIndex(b => b.id === id),
      was = leaveBean(id),
      [b] = db.beans.splice(i, 1),
      { [id]: x, ...rest } = db.plans || {};
    db.plans = rest;
    persist();
    $('dlg').close();
    goTo(home());
    toast('원두를 삭제했어요. 샷 기록은 남아 있어요.', () => {
      db.beans.splice(i, 0, b);
      Object.assign(db, was);
      persist();
      route();
    });
  },
  close: () => away(),
  'save-recipe': () =>
    pop('recipe', `${bar('새 레시피로 저장')}<input id="rn" required aria-label="레시피 이름" placeholder="이름">${DONE}`, { field: 'rn' }),
  'del-recipe': () => {
    const was = db.setup.recipe,
      i = db.recipes.findIndex(x => x.id === was.id),
      [x] = db.recipes.splice(i, 1),
      show = () => {
        touched();
        persist();
        redraw();
      };
    db.setup.recipe = { ...db.recipes[0] };
    show();
    toast(`${x.name} 레시피를 지웠어요.`, () => {
      db.recipes.splice(i, 0, x);
      db.setup.recipe = was;
      show();
    });
  },
  'copy-test': () => copy(report(), '결과를 복사했어요.'),
  backup: () => copy(dump(), '백업을 복사했어요. 메모 앱에 붙여 넣으세요.'),
  restore: () => bring($('backup').value),
  'backup-file': saveFile,
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-quick],[data-act],[data-step],[data-taste],[data-tone],[data-note],[data-feel],[data-size],.picking a');
  if (!el) return;
  const d = el.dataset;
  if (d.quick) return S.view === 'dripcoach' ? sendCup(d.quick) : send(d.quick);
  if (d.act) {
    trace.tap(d.act);
    return acts[d.act](el);
  }
  if (el.matches('.picking a')) {
    e.preventDefault();
    if (!S.picked.delete(d.id)) S.picked.add(d.id);
    return drawLog();
  }
  if (d.step) {
    if (S.held) S.held = false;
    else bump(el);
    return;
  }
  if (d.size) {
    $('b-size').value = d.size;
    if (d.price) $('b-price').value = d.price;
    if (S.weighTo !== 'b-left') S.typedG = true;
    billed();
    return;
  }
  const on = cup();
  if (!on) return;
  const T = pen(on); // 방금 지운 샷일 수 있다
  if (d.tone) {
    const v = +d.v;
    setTone(T, d.tone, dripTones(T)[d.tone] === v ? null : v); // 찍은 자리를 다시 누르면 지운다
    return tasted('map');
  }
  if (d.taste) {
    const v = +d.v;
    T[d.taste] = T[d.taste] === v ? null : v;
    el.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', T[d.taste] === +b.dataset.v));
    return tasted(d.taste === 'overall' ? 'feel' : '');
  }
  if (d.feel) {
    const l = T.feel || [];
    T.feel = l.includes(d.feel) ? l.filter(x => x !== d.feel) : [...l, d.feel];
    return tasted('feel');
  }
  tapNote(T, d.note);
  if ($('dlg').open) el.outerHTML = noteChip(d.note, T);
  tasted('notes');
});
document.addEventListener('input', e => {
  if (e.target.id === (S.weighTo || 'b-size')) S.typedG = true;
  if (['b-size', 'b-price', 'b-name', 'b-level'].includes(e.target.id)) billed();
});
document.addEventListener('change', e => {
  const el = e.target,
    d = el.dataset;
  if (el.id === 'log-bean') {
    S.filter.bean = el.value;
    S.most = 60;
    return renderLog();
  }
  if (el.id === 'restore-file') {
    const f = el.files[0];
    if (f) f.text().then(bring, () => toast('파일을 읽을 수 없어요.'));
    el.value = '';
    return;
  }
  if (d.set) setSetup(d.set, el);
  else if (d.grinder) {
    const g = db.grinders[+d.grinder];
    if (d.k === 'step') {
      const v = parseFloat(el.value);
      if (v > 0) g.step = v;
      else el.value = g.step;
      $('grind-now').textContent = db.grinders[0].step;
    } else g.finer = el.value;
    persist();
  } else if (d.seq) {
    db.settings[d.seq] = el.checked;
    flowUse();
    flow.reset();
    S.got = {};
    undose();
    persist();
    renderGear();
  } else if (d.kit) {
    const x = listOf(d.kit)[+d.i];
    if (d.k === 'g') {
      const v = parseFloat(el.value);
      x.g = v >= LEAST[d.kit] && v < 3000 ? r1(v) : null;
      el.value = x.g || '';
    } else if (d.k === 'convex') x.convex = !!el.value;
    else x[d.k] = d.k === 'basketId' ? el.value : d.k === 'spec' ? el.value.trim() : el.value.trim() || x[d.k];
    flowUse();
    persist();
    if ($('known')) {
      $('known').textContent = knownText();
      $('why-basket').hidden = myBaskets().every(b => b.g);
    }
  } else if (d.opt) {
    if (el.type === 'checkbox') db.settings[d.opt] = el.checked;
    else if (d.opt === 'look') {
      db.settings.look = el.value;
      look();
    } else {
      const v = parseFloat(el.value);
      if (v >= 0 && v <= 10) db.settings.drip = v;
      else el.value = db.settings.drip;
    }
    persist();
  }
});
