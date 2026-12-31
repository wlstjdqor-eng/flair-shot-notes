// 내리는 법 화면 (#plan)과 그 값 바꾸기
import * as how from '../plan.js';
import { db } from '../store.js';
import { aimed, guideP, RECIPES } from '../coach.js';
import { course } from '../chart.js';
import { balWord } from '../taste.js';
import { S } from './state.js';
import {
  esc,
  holds,
  fromShot,
  persist,
  toast,
  $,
  by,
  dayName,
  basketOf,
  change,
  n1,
  opts,
  grinderOf,
  beanName,
  lastOf,
  when,
  r2,
  persistSoon,
} from './base.js';
import { paint, myBaskets, aimDose, weighed, paperOf, undose } from './session.js';
import { stock, rated, arts, beanShots, art, aboutBean, score } from './beaninfo.js';
import { renderHome } from './brew.js';
import { put } from './go.js';
import { maps, shotRow } from './log.js';
import { pop, bar } from './window.js';
import { goTo, tops } from './nav.js';
import { DRIP, bumpDrip, chooseDrip, renderDrip, renderDripPlan, setDrip } from './drip.js';
import { paintDrip } from './dripgo.js';

const PLACE = { grind: 0, dose: 0, water: 0, yield: 1, piP: 1, piT: 1, ramp: 1, holdP: 1, endP: 1, total: 1 },
  spot = k => (PLACE[k] ? db.setup.recipe : db.setup),
  valueOf = k => (k === 'dose' ? aimDose() : spot(k)[k]);
const LIMIT = {
  grind: [0, 200],
  dose: [5, 30],
  water: [80, 100],
  yield: [10, 100],
  piP: [0, 6],
  piT: [0, 40],
  ramp: [1, 30],
  holdP: [1, 12],
  endP: [0, 12],
  total: [10, 90],
};
const stepper = (key, label, step, unit, base) =>
  `<div class="line"><label for="s-${key}">${label} (${unit})<small data-base="${key}">기준 ${base}</small></label><div class="step"><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><input id="s-${key}" data-set="${key}" type="number" inputmode="decimal" step="any" value="${esc(valueOf(key))}"><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></div></div>`;
// 큰 숫자 하나와 그 아래 고르는 것 하나
export const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,
  MINUS = ico('M5.500 12h13'),
  PLUS = ico('M5.500 12h13M12 5.500v13'),
  CHEV = ico('M6 9.500l6 6 6-6');
const dial = (
  key,
  label,
  unit,
  step,
  id,
  list,
  val,
  more = '',
) => `<div class="cl" data-cl="${key}"><p><label for="s-${key}">${label}</label><small></small><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></p>
  <div class="nu"><span class="grow"><input id="s-${key}" data-set="${key}" type="number" inputmode="decimal" step="any"></span><i>${unit}</i></div><label class="cap"><b>${esc((list.find(x => String(x[0]) === String(val)) || [0, '–'])[1])}</b>${CHEV}<select id="s-${id}" data-set="${id}" aria-label="${{ basketId: '바스켓', grinderId: '그라인더', preheat: '예열', recipe: '레시피' }[id]}">${opts(list, val)}</select></label>${more}</div>`;
let openMore = false;
export function renderPlan() {
  const su = db.setup,
    r = su.recipe,
    b = by(db.beans, su.beanId),
    g = grinderOf(su.grinderId),
    names = l => l.map(x => [x.id, x.name]),
    fit = how.fitOf(db, su),
    l = su.beanId ? beanShots(su.beanId) : [];
  $('view-plan').innerHTML =
    `<div class="first"><header class="ph"><a class="back" href="#brew" aria-label="원두 고르기로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>${b ? `<button type="button" class="tb" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴">${art(b, true)}</button>` : ''}<div class="name"><h1>${esc(beanName(su.beanId))}</h1>${b ? `<p>${esc([...aboutBean(b), b.cup].filter(Boolean).join(' · '))}</p>` : ''}</div>${(db.advice || []).length ? '<button type="button" class="btn" data-act="advice">코치 내역</button>' : ''}${b ? `<button type="button" class="back" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/></svg></button>` : ''}</header>
  <div class="cols">${dial('dose', '원두', 'g', 0.1, 'basketId', names(myBaskets(su.basketId)), su.basketId, `<label class="tog">종이필터<input type="checkbox" role="switch" id="s-paper" data-set="paper"${su.paper ? ' checked' : ''}></label>`)}${dial('grind', '분쇄도', '', g.step < 1 ? 0.1 : 1, 'grinderId', names(db.grinders), su.grinderId)}${dial(
    'water',
    '물',
    '℃',
    1,
    'preheat',
    [3, 2, 1].map(x => [x, `예열 ${x}단계`]),
    su.preheat,
  )}${dial('yield', '추출', 'g', 1, 'recipe', [['fit', '원두 기준'], ...(r.id === 'fit' || by(db.recipes, r.id) ? [] : [[r.id || '', r.name || '지금 설정']]), ...names(db.recipes)], r.id || '')}</div>
  <div class="cr" id="course"></div>
  <footer><div id="word"></div><button type="button" class="btn main go" data-act="go">추출 시작</button></footer></div>
  <details id="more" class="more"${openMore ? ' open' : ''}><summary>압력 곡선 바꾸기</summary><p class="std"><b>${esc(fit.label)}</b> 기준<button type="button" class="link" data-act="why">기준값과 이유</button></p><div class="lines">${stepper('piP', '적시기 압력', 0.5, '바', fit.recipe.piP)}${stepper('piT', '적시기 시간', 1, '초', fit.recipe.piT)}${stepper('ramp', '가압 시간', 1, '초', fit.recipe.ramp)}${stepper('holdP', '유지 압력', 0.5, '바', fit.recipe.holdP)}${stepper('endP', '끝 압력', 0.5, '바', fit.recipe.endP)}${stepper('total', '예상 시간', 1, '초', fit.recipe.total)}
  <label class="check">추출할 때 기준 샷의 유량 겹쳐 보기<input type="checkbox" id="s-ghost" data-set="ghost"${db.settings.ghost ? ' checked' : ''}></label></div>
  <div class="acts2"><button type="button" class="link" data-act="save-recipe">새 레시피로 저장</button>${by(db.recipes, r.id) && !by(RECIPES, r.id) ? '<button type="button" class="link" data-act="del-recipe">이 레시피 삭제</button>' : ''}</div></details>
  ${
    l.length
      ? `<h3 class="day"><b>이 원두로 내린 샷</b></h3>${maps(l)}<ul class="shots">${l
          .slice(0, 6)
          .map(s => shotRow(s, dayName(s.at), [new Set(l.map(x => x.setup.basketId)).size > 1 && basketOf(s.setup.basketId).name]))
          .join(
            '',
          )}</ul>${l.length > 6 ? `<button type="button" class="link" data-act="bean-log" data-id="${esc(su.beanId)}">샷 ${l.length}개 모두 보기</button>` : ''}`
      : ''
  }`;
  $('more').addEventListener('toggle', e => (openMore = e.target.open));
  arts($('view-plan'));
  planLive();
}
// 값이 바뀔 때마다 고쳐 쓰는 부분. 누르고 있는 단추와 적고 있는 칸은 새로 그리지 않는다
const CELL = { dose: 'dose', grind: 'grind', water: 'water', preheat: 'water', yield: 'yield', total: 'yield' };
function planLive() {
  const su = db.setup,
    r = su.recipe,
    was = lastOf(su),
    left = stock(by(db.beans, su.beanId)),
    c = change(),
    keys = (c && c.keys) || [],
    old = was && { dose: aimed(was.setup), grind: was.setup.grind, water: was.setup.water, yield: was.recipe.yield };
  for (const el of $('view-plan').querySelectorAll('.cl')) {
    const k = el.dataset.cl,
      i = $('s-' + k),
      v = String(valueOf(k));
    el.classList.toggle(
      'on',
      keys.some(x => CELL[x] === k),
    );
    if (i !== document.activeElement) i.value = v;
    i.parentElement.dataset.v = i.value || '0';
    const far = k === 'grind' && su.grinderId === 'domus' && su.grind > 10; // 핸드드립 눈금을 그대로 둔 것
    el.querySelector('small').textContent = far
      ? '너무 굵어요'
      : old && old[k] !== valueOf(k)
        ? `지난번 ${old[k]}`
        : k === 'yield'
          ? `${r.total}초쯤`
          : k === 'dose' && left && left.g < aimDose()
            ? `${n1(left.g)}g 남음`
            : '';
  }
  for (const el of $('view-plan').querySelectorAll('[data-base]')) el.classList.toggle('off', el.textContent !== `기준 ${valueOf(el.dataset.base)}`);
  put(
    $('course'),
    course(r, t => guideP(r, t), keys),
  );
  put($('word'), word());
}
// 지난번 맛이 어땠고, 그래서 이번에 무엇을 바꾸는지 한마디로
const pastTaste = s => {
  const T = s.taste || {};
  return [balWord(T), score(T)].filter(Boolean).join(' · ');
};
const plain = k => ['dose', 'grind', 'water', 'preheat', 'yield'].includes(k); // 큰 숫자로 이미 보이는 것
function word() {
  const su = db.setup,
    c = change(),
    s = lastOf(su),
    x = s && how.lesson(db, s),
    past = s && rated(s) ? '지난번 ' + pastTaste(s) : '',
    same = s && !how.moved(su, s);
  const line = (top, main, act = '', more = '') =>
      `${top ? `<p>${esc(top)}</p>` : ''}<p${c ? ' class="changed"' : ''}><b>${esc(main)}</b>${more ? `<span>${esc(more)}</span>` : ''}${act}</p>`,
    link = (act, t) => `<button type="button" class="link" data-act="${act}">${t}</button>`;
  if (c)
    return line(
      c.adviceId ? '코치 제안' : past,
      c.title,
      link('drop-change', c.adviceId ? '적용 안 함' : '지난번대로'),
      (c.keys || []).every(plain) ? '' : c.detail,
    );
  if (!s)
    return su.beanId && beanShots(su.beanId).length
      ? line('이 바스켓과 그라인더로는 처음이에요', '분쇄도는 어림한 값이에요')
      : how.fits(db, su)
        ? line('처음 내리는 원두예요', `${how.fitOf(db, su).label}에 맞춘 시작값`, link('why', '이유 보기'))
        : line('처음 내리는 원두예요', '시작값과 다르게 맞췄어요', link('to-fit', '시작값대로'));
  if (!same) return line(past, '지난번과 다르게 맞췄어요', link('as-last', '지난번대로'));
  if (!past)
    return line(`${when(s.at)}에 내린 샷`, '맛을 적으면 다음에 바꿀 것을 알려 드려요', `<a class="link" href="#shot/${esc(s.id)}">맛 적기</a>`);
  return x.good || x.wait
    ? line(past, '그대로 한 번 더')
    : line(past, x.title, link('take', '적용'), Object.keys((x.apply || {}).setup || {}).length ? '' : x.detail);
}
// 이 원두를 무엇에 맞췄는지, 값마다 까닭 한 줄
export function openWhy() {
  const su = db.setup,
    f = how.fitOf(db, su),
    r = f.recipe,
    s = lastOf(su),
    grind = s ? su.grind : how.startGrind(db, su),
    row = (k, v, u, why) => `<div><dt>${k}</dt><dd><b>${esc(v)}<small>${u}</small></b><span>${esc(why)}</span></dd></div>`;
  pop(
    'fit',
    `${bar(s ? '이 원두의 기준값' : '이 원두의 시작값', esc(f.label))}
    <dl class="why">${row('원두', f.dose, 'g', s ? '이 원두에 담던 양' : f.why.dose)}${row('분쇄도', grind, '', s ? '내린 샷의 맛으로 맞춘 값' : f.why.grind)}${row('물', f.water, '℃', `예열 ${f.preheat}단계 · ${f.why.water}`)}${row('추출', r.yield, 'g', `원두의 ${n1(r.yield / f.dose)}배 · ${f.why.yield}`)}${row('적시기', r.piT, '초', `${r.piP}바 · ${f.why.pi}`)}${row('압력', r.holdP === r.endP ? r.holdP : `${r.holdP}→${r.endP}`, '바', f.why.hold)}</dl>
    <p class="tip">첫 잔을 위한 어림값이에요. 맛을 적으면 한 가지씩 고쳐 나가요.</p>
    ${how.fits(db, su) ? '' : '<div class="acts2"><button class="btn main" type="button" data-act="to-fit">이 값으로 맞추기</button></div>'}`,
  );
}
export function useFit() {
  const was = db.setup;
  db.setup = how.toFit(db, { ...was });
  how.asIs(db, db.setup);
  keepWeight();
  persist();
  if ($('dlg').open) $('dlg').close();
  redraw();
  toast('이 원두의 기준값으로 맞췄어요.', () => {
    db.setup = was;
    persist();
    redraw();
  });
}
// 적는 동안에도 칸이 글자만큼 늘어나 단위가 바로 옆에 붙는다
document.addEventListener('input', e => {
  const i = e.target,
    box = i.parentElement;
  if (box && box.classList.contains('grow') && !i.validity.badInput) box.dataset.v = i.value || '0';
});
// 숫자 칸을 누르면 적힌 숫자가 통째로 골라져, 지우지 않고 바로 새로 적는다
document.addEventListener('focusin', e => {
  const i = e.target;
  if (!i.matches('input')) return;
  i.enterKeyHint = i.enterKeyHint || 'done';
  if (i.type === 'number') {
    i.select();
    setTimeout(() => document.activeElement === i && i.select());
  }
});
// 자판의 완료는 자판만 내린다. 칸이 하나뿐인 창에서는 저장까지 한다
document.addEventListener('keydown', e => {
  const i = e.target;
  if (
    e.key !== 'Enter' ||
    e.isComposing ||
    e.keyCode === 229 ||
    !i.matches('input:not([type=checkbox],[type=file])') ||
    (i.form && [...i.form.elements].filter(x => x.matches('input,select,textarea')).length < 2)
  )
    return;
  e.preventDefault();
  i.blur();
});
// 값 하나를 바꾼다. 화면에 그 칸이 없어도 된다
function setNum(key, v) {
  const su = db.setup,
    lim = LIMIT[key],
    i = $('s-' + key);
  v = parseFloat(v);
  if (isFinite(v)) {
    v = r2(Math.min(lim[1], Math.max(lim[0], v)));
    if (key !== 'dose') spot(key)[key] = v;
    else if (su.aim != null) su.aim = v;
    else su.dose = v;
  }
  if (i) i.value = valueOf(key);
  touched();
  if (S.held) persistSoon();
  else persist();
  if (S.view === 'plan') planLive();
  else if (S.view === 'go') paint();
}
// 바꾸기로 한 값을 직접 고쳤으면 그 뒤로는 손대지 않는다
export const touched = () => {
  const su = db.setup;
  if (su.changed && !holds(su)) {
    su.changed = null;
    how.asIs(db, su);
  }
};
export const redraw = () => {
  if (S.view === 'plan') renderPlan();
  else if (S.view === 'brew') renderHome();
  else if (S.view === 'go') paint();
  else if (S.view === 'drip') renderDrip();
  else if (S.view === 'dripplan') renderDripPlan();
};
export function setSetup(key, el) {
  if (DRIP.includes(S.view)) return setDrip(key, el);
  const su = db.setup;
  if (LIMIT[key]) return setNum(key, el.value);
  if (key === 'ghost') db.settings.ghost = el.checked;
  else if (key === 'paper') su.paper = el.checked;
  else if (key === 'recipe') {
    const x = el.value === 'fit' ? how.fitOf(db, su, aimDose()).recipe : by(db.recipes, el.value);
    if (x) su.recipe = { ...x };
    touched();
  } else if (key === 'preheat') {
    su.preheat = +el.value;
    touched();
  } else {
    su[key] = el.value;
    su.changed = null;
    su.grind = how.startGrind(db, su);
    if (key === 'basketId') su.paper = paperOf(el.value);
    how.learn(db, su);
  }
  persist();
  redraw();
  const now = $('s-' + key);
  if (now && S.view === 'plan') now.focus({ preventScroll: true });
}
// − + 단추. 누르고 있으면 계속 바뀐다. 적던 칸이 있으면 거기 적힌 값에서 이어 간다
export const bump = b => {
  if (DRIP.includes(S.view)) {
    bumpDrip(b);
    return paintDrip();
  }
  const { key, step } = b.dataset,
    i = $('s-' + key),
    v = i && i === document.activeElement ? parseFloat(i.value) : NaN;
  setNum(key, r2((isFinite(v) ? v : valueOf(key)) + +step));
};
let hold = 0;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-step]');
  clearTimeout(hold);
  S.held = false;
  if (!b || e.button) return;
  const go = () => {
    if (!b.isConnected || b.hidden) return;
    S.held = true;
    bump(b);
    hold = setTimeout(go, 90);
  };
  hold = setTimeout(go, 450);
});
for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => clearTimeout(hold));
// 이미 잰 무게는 원두나 내리는 법을 바꿔도 이어 간다
export const keepWeight = () => {
  const g = S.got.grounds ?? S.got.beans;
  if (g != null) weighed(g);
};
export function choose(id) {
  if (DRIP.includes(S.view)) return chooseDrip(id);
  const b = by(db.beans, id);
  if (b) delete b.wait;
  undose();
  how.pick(db, id);
  keepWeight();
  persist();
  if ($('dlg').open) $('dlg').close();
  tops.plan = 0;
  goTo('#plan');
}
// 이 샷대로 맞추고 내리는 법을 보여 준다. x는 그 위에 얹을 제안
export function useShot(s, x, go = goTo) {
  undose();
  how.pick(db, s.setup.beanId);
  const old = db.setup,
    c = old.changed;
  if (c && (c.auto || (x && x.id && c.adviceId === x.id))) how.revert(old); // 같은 제안을 다시 눌러도 처음 값으로 되돌릴 수 있게
  const ap = (x && x.apply) || {},
    from = fromShot(s),
    next = { ...from, ...(ap.setup || {}), recipe: { ...from.recipe, ...(ap.recipe || {}) } },
    undo = [],
    some = Object.keys(ap).length > 0;
  for (const k of new Set([...Object.keys(old), ...Object.keys(next)]))
    if (!['recipe', 'changed', 'asis'].includes(k) && old[k] !== next[k]) undo.push(['', k, old[k], next[k]]);
  for (const k of new Set([...Object.keys(old.recipe), ...Object.keys(next.recipe)]))
    if (old.recipe[k] !== next.recipe[k]) undo.push(['recipe', k, old.recipe[k], next.recipe[k]]);
  db.setup = {
    ...next,
    changed: some
      ? {
          title: x.title,
          detail: x.detail,
          adviceId: x.id,
          undo,
          keys: [...Object.keys(ap.setup || {}), ...Object.keys(ap.recipe || {}), ...(ap.note ? ['note'] : [])],
        }
      : null,
  };
  if (!some) how.asIs(db, db.setup);
  keepWeight();
  persist();
  tops.plan = 0;
  go('#plan');
}
// 바꾸기로 한 것을 그만두고 바꾸기 전대로 내린다
export function dropChange() {
  how.revert(db.setup);
  how.asIs(db, db.setup);
  persist();
  redraw();
}
