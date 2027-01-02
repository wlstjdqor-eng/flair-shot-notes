// 핸드드립의 원두 고르기 (#drip)와 내리는 법 (#dripplan). 에스프레소의 brew.js, plan.js와 같은 모양이다
import { db } from '../store.js';
import { spark } from '../chart.js';
import { ageAt } from '../fresh.js';
import { cost, won } from '../cost.js';
import { cupOf } from '../taste.js';
import {
  bypassOf,
  iceOf,
  change,
  clockOf,
  drips,
  endOf,
  fitName,
  pickBean,
  planFor,
  ratioOf,
  ratiosOf,
  same,
  setupOf,
  firstOf,
  leanOf,
  recipeFor,
  sizeOf,
  swap,
  stagesOf,
  valueOf,
} from '../drip.js';
import { ACTS, HIGH, SHAPES, aboutWay, kin, ranked, recipeOf, rootOf, stress } from '../recipes.js';
import { about, learnDrips, nextOf } from '../next.js';
import { drawnSteps, shape, small, steps } from '../pours.js';
import { S } from './state.js';
import { $, by, dayName, dots, esc, grinderOf, n1, opts, persist, persistSoon, r2, toast } from './base.js';
import { art, arts, grouped, life, score, stock } from './beaninfo.js';
import { band, hues, lamps, named, pastHead, pastList, tabs } from './brew.js';
import { MINUS, PLUS, CHEV } from './plan.js';
import { goTo, tops } from './nav.js';
import { forget } from './dripgo.js';
import { bar, pop } from './window.js';
import { put } from './go.js';

export const DRIP = ['drip', 'dripplan', 'dripgo'];
export const mine = () => setupOf(db);
const age = b => {
  const n = ageAt(b);
  return n != null && n >= 0 ? `로스팅 ${n}일째` : '';
};

export function renderDrip() {
  const { groups, done } = grouped(),
    cur = by(db.beans, mine().beanId),
    all = groups.flatMap(g => g.beans.map(b => [b, !!g.wait])).filter(([b]) => b !== cur),
    list = [cur, ...all.filter(x => !x[1]).map(x => x[0]), ...all.filter(x => x[1]).map(x => x[0])].filter(Boolean),
    gone = done.filter(b => b !== cur),
    n = list.length,
    was = $('view-drip').querySelector('.shelf'),
    x = was ? was.scrollLeft : 0;
  $('view-drip').innerHTML =
    `<div class="now"><header class="hh">${tabs('drip')}<div class="lamps"></div>${n ? '<button class="btn" data-act="add-bean">+ 새 원두</button>' : ''}</header>
  ${n ? `<div class="shelf n${Math.min(n, 5)}">${list.map(b => poster(b, b === cur, n === 1)).join('')}</div>` : '<div class="acts"><button class="btn main" data-act="add-bean">+ 새 원두</button><a class="btn" href="#dripplan">원두 없이 내리기</a></div>'}</div>${pastList(gone, past)}`;
  if (n) $('view-drip').querySelector('.shelf').scrollLeft = x;
  arts($('view-drip'));
  lamps();
}
// 다 마신 원두 한 줄. 핫과 아이스를 통틀어 가장 좋았던 잔, 평가가 없으면 마지막 잔
function past(b) {
  const l = [false, true].flatMap(ice => drips(db, b.id, ice)).sort((x, y) => y.at - x.at),
    rank = x => (x.taste && x.taste.overall) || 0,
    s = [...l].sort((x, y) => rank(y) - rank(x))[0],
    { who, more, bare } = pastHead(b);
  if (!s) return bare('#drip', '핸드드립으로 내린 적이 없어요');
  const u = s.setup,
    c = cost(b, u.dose),
    seen = s.data.w.some(w => w != null),
    f = (k, v, x = '') => `<div><dt>${k}</dt><dd>${v}<small>${x}</small></dd></div>`,
    why = rank(s) ? (l.length > 1 ? '가장 좋았던 잔' : '내린 잔') : '마지막 잔';
  return `<li><a href="#dripshot/${esc(s.id)}">${who}<div class="set"><p><b>${why}</b><span>${esc(dots([score(s.taste), dayName(s.at), u.ice && '아이스', u.grinderId !== mine().grinderId && grinderOf(u.grinderId).name, c && `한 잔 ${won(c.cup)}원`]))}</span></p><dl class="facts">${f('분쇄도', esc(u.grind))}${f('원두', n1(u.dose), 'g')}${f('온도', n1(u.water), '℃')}${f('물', n1(u.pour), 'g')}${f('시간', s.endT != null ? clockOf(s.endT) : '–')}</dl></div>${seen ? spark(small(s.data.t, s.data.w), Math.max(s.endT || 0, s.data.t.at(-1)), 'big') : '<i></i>'}</a>${more}</li>`;
}
// 원두 하나. 곡선은 마지막에 부은 물이고, 아직 없으면 부을 순서다
function poster(b, cur, solo) {
  const to =
      (cur
        ? 'class="bag hero" draggable="false" href="#dripplan"'
        : `class="bag" draggable="false" data-act="${b.wait ? 'got-bean' : 'use-bean'}" data-id="${esc(b.id)}" href="${b.wait ? '#drip' : '#dripplan'}"`) +
      hues(b),
    su = planFor(db, b.id),
    s = drips(db, b.id, su.ice)[0],
    seen = s && s.data.w.some(w => w != null),
    end = endOf(su),
    left = b.wait ? null : stock(b, true),
    c = cost(b, su.dose),
    f = (k, v, u = '', x = '') => `<div${x}><dt>${k}</dt><dd>${esc(v)}<small>${u}</small></dd></div>`,
    mix = [`${n1(su.water)}℃`, `${n1(su.pour)}g`],
    go = t => (solo ? `<b class="btn main">${t}</b>` : '');
  return `<a ${to}>${band(b)}<div class="nm"><p>${esc(b.wait ? dots([b.roaster, '배송 중']) : b.roaster || (b.example ? '예시' : ' '))}</p><h2>${named(b)}</h2><span>${esc(b.level || '')}</span><span class="cn">${esc(cupOf(b).slice(0, 6).join(', '))}</span></div>
    <div class="cv"><p><b>${su.ice ? '아이스 ' : ''}${s ? `${dayName(s.at)} 추출` : esc(su.way.name)}</b><span>${dots(s ? [score(s.taste), ...mix] : [...mix, clockOf(end)])}</span></p>${seen ? spark(small(s.data.t, s.data.w), Math.max(s.endT || 0, s.data.t.at(-1)), 'big') : spark(drawnSteps(stagesOf(su), end), end, 'big')}</div>
    ${b.wait ? '<p class="got">도착하면 무게 재기</p>' : life(b, true, true) || `<p class="got">${age(b)}</p>`}<dl class="facts">${
      b.wait
        ? (b.size ? f('주문한 양', n1(b.size), 'g') : '') + (c ? f('한 잔', won(c.cup), '원') : '')
        : f('분쇄도', su.grind) +
          (left ? f('남은 양', left.cups || n1(left.g), left.cups ? '잔' : 'g', left.cups < 3 ? ' class="low"' : '') : '') +
          (c ? f('한 잔', won(c.cup), '원') : '')
    }</dl>${go(b.wait ? '무게 재기' : '이 원두로 내리기')}</a>`;
}

const dial = (
  key,
  label,
  unit,
  step,
  cap,
) => `<div class="cl" data-cl="${key}"><p><label for="d-${key}">${label}</label><small></small><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></p>
  <div class="nu"><span class="grow"><input id="d-${key}" data-set="${key}" type="number" inputmode="decimal" step="any"></span><i${key === 'grind' ? ' id="d-um"' : ''}>${unit}</i></div>${cap}</div>`;
const pick = (key, name, list, val) =>
  `<label class="cap"><b></b>${CHEV}<select id="d-${key}" data-set="${key}" aria-label="${name}">${opts(list, val)}</select></label>`;
const stepper = (key, label, step, unit) =>
  `<div class="line"><label for="d-${key}">${label} (${unit})</label><div class="step"><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><input id="d-${key}" data-set="${key}" type="number" inputmode="decimal" step="any"><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></div></div>`;
// 얼마나 어울리는지. 가는 선 위에 겹친 진한 선의 길이
const gauge = x => (x.fit ? `<i class="fit" style="width:${Math.round(x.fit * 100)}%" aria-hidden="true"></i>` : '');
// 이 원두에 어울리는 레시피 셋. 고른 것이 그 밖에 있으면 끝에 넣는다. 누르면 그 값으로 바뀐다
function shortlist() {
  const su = mine(),
    all = ranked(by(db.beans, su.beanId), su.ice),
    cur = all.find(x => x.id === rootOf(su.way)),
    top = all.slice(0, 3);
  if (cur && !top.includes(cur)) top[2] = cur;
  return (
    top
      .map(
        x =>
          `<button type="button" data-act="drip-way" data-id="${x.id}" aria-pressed="${x === cur}">${gauge(x)}<b>${esc(x.name)}</b><span>${esc(x.r.who)}</span><em>${esc(dots([stress(x.r).join(', '), x.say]))}</em></button>`,
      )
      .join('') + `<button type="button" class="all" data-act="drip-recipes"><b>모두 보기</b><span>${all.length}가지</span></button>`
  );
}
// 맛 넷을 가는 선 위의 점으로
const scales = r =>
  `<dl class="sca">${[
    ['산미', r.acid],
    ['단맛', r.sweet],
    ['무게감', r.body],
    ['깔끔함', r.clear],
  ]
    .map(([k, v]) => `<div><dt>${k}</dt><dd aria-label="4 가운데 ${v}"><i style="left:${v * 25}%"></i></dd></div>`)
    .join('')}</dl>`;
// 레시피를 모두 보는 창. 이 원두에 어울리는 셋은 크게, 가장 어울리는 것은 바탕을 뒤집어 앞에 세우고, 나머지는 아래에 줄로 둔다
export function pickRecipe() {
  const su = mine(),
    b = by(db.beans, su.beanId),
    cur = rootOf(su.way),
    all = ranked(b, su.ice),
    item = x => {
      const v = recipeFor(db, su, x.id),
        end = endOf(v),
        ice = iceOf(v),
        head = `<p class="h"><b>${esc(x.name)}</b><span>${esc(x.r.who)}</span></p>`,
        line = spark(drawnSteps(stagesOf(v), end), end, 'pour'),
        nums = `<p class="n">${dots([`${n1(v.dose)}g`, `물 ${n1(v.pour)}g`, ice && `얼음 ${ice.g}g`, `${n1(v.water)}℃`, `분쇄도 ${v.grind}`, clockOf(end)])}</p>`,
        why = `<p class="w">${esc(dots([stress(x.r).join(', '), x.say]))}</p><p>${esc(x.r.say)}</p>`,
        open = `<button type="button" data-act="drip-way" data-id="${x.id}" aria-pressed="${x.id === cur}">${gauge(x)}`;
      return x.good
        ? `${open}${line}${head}${why}${scales(x.r)}${nums}</button>`
        : `${open}<div>${head}${why}${nums}</div>${scales(x.r)}${line}</button>`;
    },
    top = all.filter(x => x.good),
    rest = all.filter(x => !x.good);
  pop(
    'recipes',
    bar(
      su.ice ? '아이스 레시피' : '레시피',
      esc(b ? `${b.name}. 위의 선이 길수록 잘 어울려요. 배전도, 가공, 컵노트로 어림했어요` : '원두를 고르면 어울리는 순서로 보여 드려요'),
    ) + `${top.length ? `<div class="best">${top.map(item).join('')}</div>` : ''}<div class="rcps">${rest.map(item).join('')}</div>`,
    { cls: 'wide' },
  );
}
export function chooseWay(id) {
  const su = mine();
  if ($('dlg').open) $('dlg').close();
  if (su.way.id === id) return;
  turnTo(recipeFor(db, su, id), `${aboutWay(id).name} 값으로 맞췄어요.`, true);
}
// 공개된 레시피의 설명과 차례. 차례마다 때와 물을 고칠 수 있다
function details(su) {
  const r = recipeOf(rootOf(su.way));
  if (!r || !su.way.steps)
    return `<div class="lines">${stepper('soak', '뜸 들이는 물', 5, 'g')}${stepper('wait', '뜸 들이는 시간', 5, '초')}${stepper('n', '뜸 뒤에 나눠 붓기', 1, '번')}${stepper('gap', '붓는 간격', 5, '초')}${stepper('end', '다 내려오는 때', 5, '초')}</div>`;
  const l = stagesOf(su),
    tiny = (key, label, step) =>
      `<div class="step"><button type="button" data-step="${-step}" data-key="${key}" aria-label="${label} 줄이기">${MINUS}</button><input id="d-${key}" data-set="${key}" type="number" inputmode="decimal" step="any" aria-label="${label}"><button type="button" data-step="${step}" data-key="${key}" aria-label="${label} 늘리기">${PLUS}</button></div>`;
  return `<div class="rcd"><div><p class="w">${esc(r.say)}</p><p>${esc(r.tip)}</p>${bypassOf(su) ? `<p>다 내린 뒤 컵에 뜨거운 물 ${bypassOf(su)}g을 더해요.</p>` : ''}</div><div><p>강조되는 맛 ${stress(r).join(', ')}</p><p>공개된 값 ${dots([`${r.dose}g`, `물 ${r.pour}g`, r.ice && `얼음 ${r.ice}g`, r.water === 100 ? '막 끓인 물(100℃)' : `${r.water}℃`, `${r.grind}${r.guess ? '' : `(코만단테 ${r.clicks}클릭쯤)`}`])}${r.guess ? `<br>클릭 수는 공개되지 않아 ${r.clicks}쯤으로 어림했어요` : ''}</p><p>${esc(r.from)}</p></div></div>
  <ol class="rst"><li class="h"><span>붓는 법</span><span>시작(초)</span><span>여기까지(g)</span></li>${l
    .map(
      (s, i) =>
        `<li><div>${shape(s.shape)}<p><b><time data-at="${i}"></time> ${SHAPES[s.shape][0]}</b><span>${esc(dots([{ open: '스위치 열고', close: '스위치 닫고' }[s.sw], HIGH[s.high], `${s.rate}g/초쯤`, s.hint]))}</span>${s.then.map(([t, k]) => `<span data-then="${i}/${t}/${k}"></span>`).join('')}</p></div>${i ? tiny('at' + i, `${i + 1}번째 물 시작`, 5) : '<i></i>'}${i < l.length - 1 ? tiny('to' + i, `${i + 1}번째 물`, 5) : `<b class="sum"></b>`}</li>`,
    )
    .join('')}</ol><div class="lines">${stepper('end', '다 내려오는 때', 5, '초')}</div>`;
}
let more = false;
export function renderDripPlan() {
  const su = mine(),
    b = by(db.beans, su.beanId);
  $('view-dripplan').innerHTML =
    `<div class="first"><header class="ph"><a class="back" href="#drip" aria-label="원두 고르기로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>${b ? `<button type="button" class="tb" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴">${art(b, true)}</button>` : ''}<div class="name"><h1>${esc(b ? b.name : '원두 미지정')}</h1>${b ? `<p>${esc([b.roaster, age(b), b.cup].filter(Boolean).join(' · '))}</p>` : ''}</div><div class="ways" role="group" aria-label="핫과 아이스">${['핫', '아이스'].map((n, i) => `<button type="button" data-act="drip-ice" data-ice="${i}" aria-pressed="${!!su.ice === !!i}">${n}</button>`).join('')}</div>${b ? `<button type="button" class="back" data-act="bean-menu" data-id="${esc(b.id)}" aria-label="원두 메뉴"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/></svg></button>` : ''}</header>
  <div class="rc" id="d-rec" role="group" aria-label="레시피"></div>
  <div class="cols">${dial('dose', '원두', 'g', 0.5, pick('ratio', '비율', [], ''))}${dial(
    'grind',
    '분쇄도',
    '',
    grinderOf(su.grinderId).step < 1 ? 0.5 : 1,
    pick(
      'grinderId',
      '그라인더',
      db.grinders.map(g => [g.id, g.name]),
      su.grinderId,
    ),
  )}${dial('water', '온도', '℃', 1, `<p class="cap">${esc(b ? fitName(b) : '')}</p>`)}${dial('pour', '물', 'g', 10, `<button type="button" class="cap" data-act="drip-recipes"><b id="d-way"></b>${CHEV}</button><p class="ice" id="d-ice" hidden></p>`)}</div>
  <div class="cr" id="d-course"></div>
  <footer><div id="d-word"></div><button type="button" class="btn main go" data-act="drip-go">추출 시작</button></footer></div>
  <details id="d-more" class="more"${more ? ' open' : ''}><summary>${su.way.steps ? '레시피 자세히' : '붓는 법 바꾸기'}</summary>${details(su)}</details>`;
  $('d-more').addEventListener('toggle', e => (more = e.target.open));
  arts($('view-dripplan'));
  live();
}
// 값이 바뀔 때마다 고쳐 쓰는 부분. 누르고 있는 단추와 적고 있는 칸은 새로 그리지 않는다
function live() {
  const su = mine(),
    was = (lastCup(su) || {}).setup,
    ratio = ratioOf(su);
  for (const i of $('view-dripplan').querySelectorAll('input[data-set]')) {
    if (i !== document.activeElement) i.value = valueOf(su, i.dataset.set);
    if (i.parentElement.matches('.grow')) i.parentElement.dataset.v = i.value || '0';
  }
  for (const el of $('view-dripplan').querySelectorAll('.cl')) {
    const k = el.dataset.cl;
    el.querySelector('small').textContent = was && was[k] !== su[k] ? `지난번 ${was[k]}` : '';
  }
  const list = (id, l, v) => {
    const s = $(id);
    put(s, opts(l, v));
    s.value = String(v);
    s.previousElementSibling.previousElementSibling.textContent = (l.find(x => String(x[0]) === String(v)) || [0, ''])[1];
  };
  list(
    'd-ratio',
    [...new Set([...ratiosOf(su), ratio])].sort((a, b) => a - b).map(x => [x, `1:${x}`]),
    ratio,
  );
  list(
    'd-grinderId',
    db.grinders.map(g => [g.id, g.name]),
    su.grinderId,
  );
  put($('d-way'), esc(su.way.name));
  const ice = iceOf(su);
  $('d-ice').hidden = !ice;
  if (ice) put($('d-ice'), `${ice.late ? '다 내린 뒤' : '서버에 먼저'} 얼음 <b>${ice.g}g</b>`);
  put($('d-rec'), shortlist());
  const l = stagesOf(su);
  for (const el of $('d-more').querySelectorAll('[data-at]')) el.textContent = clockOf(l[el.dataset.at].at);
  for (const el of $('d-more').querySelectorAll('[data-then]')) {
    const [i, t, k] = el.dataset.then.split('/');
    el.textContent = `${clockOf(l[i].at + +t)} ${ACTS[k][1]}`;
  }
  const last = $('d-more').querySelector('.sum');
  if (last) last.textContent = `${n1(su.pour)}g`;
  const um = sizeOf(db, su);
  $('d-um').textContent = um ? `약 ${about(um.um)}μm` : '';
  put($('d-course'), steps(stagesOf(su), endOf(su)));
  put($('d-word'), word());
}
// 이 원두를 같은 레시피로 마지막에 내린 잔
const lastCup = su => drips(db, su.beanId, su.ice).find(x => kin(x.setup.way) === kin(su.way));
// 처음 내릴 때의 값
const startFor = su => recipeFor(db, su, kin(su.way) || 'two', true);
// 지난번에 어떻게 내렸는지, 지금 값은 무엇에 맞춘 것인지 한마디로
function word() {
  const su = mine(),
    b = by(db.beans, su.beanId),
    s = lastCup(su),
    link = (act, t) => `<button type="button" class="link" data-act="${act}">${t}</button>`,
    line = (top, main, act = '') => `<p>${esc(top)}</p><p><b>${esc(main)}</b>${act}</p>`;
  if (s) {
    const past = dots([`${dayName(s.at)} 추출`, s.endT != null && clockOf(s.endT), s.w != null && `${Math.round(s.w)}g`, score(s.taste)]);
    if (su.changed && valueOf(su, su.changed.k) === su.changed.to) return line(past, su.changed.title, link('drip-last', '지난번대로'));
    if (!same(su, s.setup)) return line(past, '지난번과 다르게 맞췄어요', link('drip-last', '지난번대로'));
    const x = nextOf(db, s);
    return x.wait
      ? line(past, '맛을 적으면 다음에 바꿀 것을 알려 드려요', `<a class="link" href="#dripshot/${esc(s.id)}">맛 적기</a>`)
      : line(past, x.title, x.apply ? link('drip-take', '적용') : '');
  }
  const r = recipeOf(kin(su.way)),
    top = r ? '이 레시피로는 처음이에요' : su.ice ? '아이스로는 처음이에요' : '핸드드립으로는 처음이에요';
  const start = startFor(su),
    { good } = firstOf(db, b, { ...su, way: undefined }),
    lean = (r || !good) && leanOf(db, start);
  // 가루를 재고 나서 시작값의 분쇄도만 달라졌다
  if ((lean || good) && su.grind !== start.grind && same({ ...su, grind: start.grind }, start))
    return line(
      lean ? `${lean > 0 ? '굵게' : '곱게'} 갈리는 원두예요` : '비슷한 배전도에서 맛있던 크기가 있어요',
      `분쇄도를 ${start.grind}${su.grinderId === 'c40' ? '클릭' : ''}에서 시작해 보세요`,
      link('drip-fit', '적용'),
    );
  return same(su, start)
    ? line(
        top,
        lean
          ? `${lean > 0 ? '굵게' : '곱게'} 갈리는 원두라 그만큼 ${lean > 0 ? '곱게' : '굵게'} 잡았어요`
          : r
            ? b
              ? `공개된 값을 ${fitName(b)}에 맞췄어요`
              : '공개된 값 그대로예요'
            : good
              ? `비슷한 배전도에서 맛있던 크기로 시작해요`
              : b
                ? `${fitName(b)}에 맞춘 시작값`
                : '흔히 쓰는 시작값',
      )
    : line(top, '시작값과 다르게 맞췄어요', link('drip-fit', '시작값대로'));
}
const save = su => {
  db.drip.setup = su;
  if (S.held) persistSoon();
  else persist();
};
export function setDrip(key, el) {
  const su = mine();
  if (key === 'grinderId') {
    save(swap(db, su, el.value));
    renderDripPlan();
    $('d-grinderId').focus({ preventScroll: true });
    return;
  } else {
    const v = parseFloat(el.value);
    if (isFinite(v)) save(change(su, key, v));
    if (el.matches('input')) el.value = valueOf(mine(), key);
  }
  live();
}
export function bumpDrip(b) {
  const { key, step } = b.dataset,
    i = $('d-' + key),
    su = mine(),
    v = i && i === document.activeElement ? parseFloat(i.value) : NaN;
  save(change(su, key, r2((isFinite(v) ? v : valueOf(su, key)) + +step)));
  if (i) i.value = valueOf(mine(), key);
  if (S.view === 'dripplan') live();
}
export function chooseDrip(id) {
  const b = by(db.beans, id);
  if (b) delete b.wait;
  if (mine().beanId !== id) forget();
  pickBean(db, id);
  persist();
  if ($('dlg').open) $('dlg').close();
  tops.dripplan = 0;
  goTo('#dripplan');
}
// 핫과 아이스. 값은 저마다 기억한다
export function setIce(ice) {
  pickBean(db, mine().beanId, ice);
  learnDrips(db);
  persist();
  renderDripPlan();
  $('view-dripplan').querySelector('.ways [aria-pressed=true]').focus({ preventScroll: true });
}
const turnTo = (su, text, learn) => {
  const was = mine();
  save(su);
  if (learn && learnDrips(db)) persist();
  renderDripPlan();
  toast(text, () => {
    save(was);
    if (S.view === 'dripplan') renderDripPlan();
  });
};
export const likeLast = () => {
  const s = lastCup(mine());
  if (s) turnTo({ ...s.setup, way: { ...s.setup.way }, asis: s.id }, '지난번 값으로 맞췄어요.');
};
// 넣지 않았던 제안을 넣는다
export function takeNext() {
  const { asis, ...su } = mine();
  db.drip.setup = su;
  learnDrips(db);
  persist();
  renderDripPlan();
}
export const likeStart = () => turnTo(startFor(mine()), '시작값으로 맞췄어요.');
