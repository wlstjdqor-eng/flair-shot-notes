// 핸드드립의 기록: 목록 (#driplog)과 하나 (#dripshot). 에스프레소의 log.js, shot.js와 같은 모양이다
import { db } from '../store.js';
import { spark } from '../chart.js';
import { dripWord, feelOf, noteWords, sameTaste } from '../taste.js';
import { lose } from '../fresh.js';
import { allDrips, change, clockOf, drips, endOf, flowed, grainOf, grains, pickBean, ratioOf, same, sizeOf, stagesOf, usedOf } from '../drip.js';
import { about, bare, coached, drainOf, learnDrips, nextOf, undone } from '../next.js';
import { draw, small } from '../pours.js';
import { S } from './state.js';
import { $, by, beanName, clock, dayName, dots, esc, grinderOf, n1, opts, persist, r1, r2, toast, when } from './base.js';
import { beanOpts } from './beaninfo.js';
import { tabs } from './brew.js';
import { mine } from './drip.js';
import { put } from './go.js';
import { forget } from './dripgo.js';
import { dripForm, drawTaste, takeMemo, tasteCard, writing } from './taste.js';
import { grindOf } from './grind.js';
import { DONE, bar, pop } from './window.js';
import { dripFrom, goTo, route, tops } from './nav.js';
import { cupAsked } from './dripcoach.js';

const iceTag = s => (s.setup.ice ? '<span class="tag">아이스</span>' : '') + (s.example ? '<span class="tag">예시</span>' : '');
const timeOf = s => (s.endT == null ? '' : clockOf(s.endT)),
  ratio = s => (s.w == null ? ratioOf(s.setup) : r1(s.w / usedOf(s)));
const seen = s => s.data.w.some(w => w != null);
// 맛을 한 줄로
const tasteSum = s => {
  const T = s.taste || {};
  if (s.draft && !sameTaste(s.draft, T)) return '저장하지 않은 평가가 있어요';
  return dots([dripWord(T), ...feelOf(T), noteWords(T).join(', ')]) || (T.overall == null ? '평가 전' : '');
};
const tip = s => {
  const x = nextOf(db, s);
  return x.wait || x.good ? '' : `<p class="fb"><i>제안</i><b>${esc(x.title)}</b> ${esc(x.detail || '')}</p>`;
};
const row = (s, grinders) => {
  const pick = S.picked,
    T = s.taste || {},
    memo = (T.memo || '').trim();
  return `<li><a href="#dripshot/${esc(s.id)}" data-id="${esc(s.id)}"${pick ? ` role="checkbox" aria-checked="${pick.has(s.id)}"` : ''}>${pick ? '<i class="tick"></i>' : ''}${seen(s) ? spark(small(s.data.t, s.data.w), s.endT ?? s.data.t.at(-1), 'pour') : '<svg viewBox="0 0 140 56" aria-hidden="true"></svg>'}<div class="what"><b>분쇄도 ${esc(s.setup.grind)}</b>${iceTag(s)}<span class="num">${esc(dots([clock(s.at), timeOf(s), s.w != null && `${Math.round(s.w)}g`]))}</span>${grinders || s.um ? `<span>${esc(dots([grinders && grinderOf(s.setup.grinderId).name, s.um && `${s.um}μm`]))}</span>` : ''}</div><div class="sum"><p>${esc(tasteSum(s))}</p>${memo ? `<p class="memo">${esc(memo)}</p>` : ''}<p class="memo">${esc(dots([`원두 ${n1(usedOf(s))}g`, `1:${ratio(s)}`, `${s.setup.water}℃`]))}</p>${tip(s)}</div><div class="score" aria-label="총점">${T.overall ?? '–'}</div></a></li>`;
};
export function renderDripLog() {
  const pool = allDrips(db),
    f = S.dripFilter,
    beans = [...new Set(pool.map(s => s.setup.beanId))].map(id => by(db.beans, id)).filter(Boolean),
    both = new Set(pool.map(s => !!s.setup.ice)).size > 1;
  if (beans.length < 2 || !beans.some(b => b.id === f.bean)) f.bean = '';
  if (!both) f.ice = '';
  const list = pool.filter(s => (!f.bean || s.setup.beanId === f.bean) && (!f.ice || !!s.setup.ice === (f.ice === 'ice'))),
    page = list.slice(0, S.most),
    grinders = new Set(pool.map(s => s.setup.grinderId)).size > 1,
    chip = (k, id, name) =>
      `<button type="button" data-act="f-drip" data-k="${k}" data-id="${esc(id)}" aria-pressed="${f[k] === id}">${esc(name)}</button>`;
  let html = '',
    lot = '';
  for (const s of page) {
    const d = dayName(s.at),
      name = beans.length > 1 && !f.bean ? beanName(s.setup.beanId) : '',
      key = d + '|' + name;
    if (key !== lot) {
      html += `${html ? '</ul></section>' : ''}<section class="lot"><h3>${name ? `<b>${esc(name)}</b><span>${d}</span>` : `<b>${d}</b>`}</h3><ul class="shots drips${S.picked ? ' picking' : ''}">`;
      lot = key;
    }
    html += row(s, grinders);
  }
  const chips = [
    ...(both ? [chip('ice', 'hot', '핫'), chip('ice', 'ice', '아이스')] : []),
    ...(beans.length > 1 ? beans.map(b => chip('bean', b.id, b.name)) : []),
  ];
  $('view-driplog').innerHTML = `<div class="top">${
    S.picked
      ? `<h2>${S.picked.size ? `${S.picked.size}개 선택` : '지울 기록을 고르세요'}</h2><button class="btn" data-act="pick-all">${S.picked.size === page.length ? '선택 해제' : '모두 선택'}</button><button class="btn danger" data-act="pick-del"${S.picked.size ? '' : ' disabled'}>삭제</button><button class="btn main" data-act="pick">완료</button>`
      : tabs('driplog') + (pool.length ? '<button class="btn" data-act="pick">편집</button>' : '')
  }</div>
  ${!S.picked && chips.length ? `<div class="chips filters">${chips.join('')}</div>` : ''}
  ${html ? `${html}</ul></section>` : `<div class="empty"><h3>${pool.length ? '맞는 기록이 없어요' : '아직 핸드드립 기록이 없어요'}</h3>${pool.length ? '' : '<a class="btn main" href="#drip">내리러 가기</a>'}</div>`}
  ${list.length > page.length ? '<button class="btn more" data-act="more-log">이전 기록 더 보기</button>' : ''}`;
}
// 지운 것은 잠시 되돌릴 수 있다. 저울로 잰 원두는 지워도 쓴 것이다
export function dropDrips(ids) {
  const gone = (db.drips || []).filter(s => ids.has(s.id)),
    beans = back => gone.forEach(s => lose(by(db.beans, s.setup.beanId), s, back));
  beans(false);
  db.drips = db.drips.filter(s => !ids.has(s.id));
  persist();
  toast(gone.length > 1 ? `핸드드립 ${gone.length}개를 삭제했어요.` : '핸드드립 기록을 삭제했어요.', () => {
    db.drips = [...db.drips, ...gone];
    beans(true);
    persist();
    route();
  });
}

const now = () => by(db.drips || [], S.dripId);
export function renderDripShot() {
  const s = now();
  if (!s) return goTo('#driplog');
  const su = s.setup,
    list = allDrips(db),
    i = list.indexOf(s),
    ps = flowed(s),
    jump = (x, name, d) =>
      `<button class="back" data-act="drip-jump" data-id="${x ? esc(x.id) : ''}" aria-label="${name}"${x ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`,
    fact = (k, v, u = '') => `<div><dt>${k}</dt><dd>${esc(v)}<small>${esc(u)}</small></dd></div>`;
  const v = $('view-dripshot'),
    seenAt = v.dataset.id === s.id ? ['.left', '.right'].map(q => (v.querySelector(q) || {}).scrollTop || 0) : [0, 0],
    top0 = v.dataset.id === s.id ? v.scrollTop : 0;
  v.dataset.id = s.id;
  $('view-shot').replaceChildren(); // 같은 이름의 칸을 쓴다
  v.innerHTML = `<div class="left"><div class="top"><a class="back" href="#${dripFrom}" aria-label="${dripFrom === 'dripcoach' ? '코치로' : '기록으로'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><div class="name"><h2>${esc(beanName(su.beanId))}</h2><p class="mute">${when(s.at)}${iceTag(s)}</p></div>${jump(list[i - 1], '더 최근 기록', 'M5 15l7-7 7 7')}${jump(list[i + 1], '더 이전 기록', 'M5 9l7 7 7-7')}<button class="back" data-act="drip-drop" aria-label="기록 삭제"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.200 11v5M13.800 11v5"/></svg></button></div>
    <dl class="facts">${fact('시간', timeOf(s) || '–')}${s.w == null ? '' : fact('물', Math.round(s.w), `g · 1:${ratio(s)}`)}${fact('원두', n1(usedOf(s)), 'g')}${fact('분쇄도', su.grind, ' ' + grinderOf(su.grinderId).name)}${fact('온도', su.water, '℃')}<button class="link fix" data-act="drip-fix">고치기</button></dl>
    ${seen(s) ? '' : '<p class="mute">저울 없이 시간만 적은 기록이에요.</p>'}
    <div class="pours"><svg id="ds-plot" role="img" aria-label="부은 물 그래프"></svg></div>
    <footer>${ps.length ? `<dl class="facts">${ps.map((p, k) => fact(k ? clockOf(p.at) : '뜸', Math.round(p.to), 'g')).join('')}${drainOf(s) == null ? '' : fact('다 부은 뒤', drainOf(s), '초')}</dl>` : `<p class="mute">${esc(su.way.name)}</p>`}${grain(s)}</footer></div>
    <div class="right">${writing(s) ? dripForm(s) : tasteCard(s)}<div class="ask-now" id="t-bar"></div></div>`;
  drawTaste();
  takeMemo(s);
  plot();
  renderDripBar();
  ['.left', '.right'].forEach((q, i) => (v.querySelector(q).scrollTop = seenAt[i]));
  v.scrollTop = top0;
}
// 사진으로 잰 입자 크기. 적은 것이 없으면 적는 길만 둔다
function grain(s) {
  const guess = !s.um && sizeOf(db, s.setup);
  if (guess)
    return `<button type="button" class="um" data-act="drip-um" aria-label="입자 크기 적기"><small>입자 크기</small><b>약 ${about(guess.um)}<small>μm</small></b><span>잰 기록에서 어림했어요</span></button>`;
  if (!s.um) return '<button type="button" class="link" data-act="drip-um">입자 크기 적기</button>';
  const say = grainOf(db, s).map(x => (x.gap ? `${x.name}보다 ${Math.abs(x.gap)}μm ${x.gap > 0 ? '굵어요' : '고와요'}` : `${x.name}과 거의 같아요`));
  return `<button type="button" class="um" data-act="drip-um" aria-label="입자 크기 고치기"><small>입자 크기</small><b>${s.um}<small>μm</small></b>${say.map(x => `<span>${x}</span>`).join('')}</button>`;
}
function askGrain() {
  const s = now(),
    list = grains(db);
  pop(
    'um',
    `${bar('입자 크기', '분쇄도 탭에서 사진으로 재면 저절로 적혀요. 무게로 가운데인 크기예요.')}<label>평균 크기 (μm)<input id="x-um" type="number" inputmode="decimal" step="any" min="50" max="3000" value="${esc(s.um ?? '')}"></label>${
      list.length
        ? `<dl class="grains">${list.map(x => `<div><dt>${esc(grinderOf(x.grinderId).name)} <b>${esc(x.grind)}</b></dt><dd>${x.um}μm</dd></div>`).join('')}</dl>`
        : ''
    }<div class="acts2"><button type="button" class="btn${s.um ? '' : ' main'}" data-act="drip-photo">사진으로 재기</button><button class="btn${s.um ? ' main' : ''}" type="submit">저장</button></div>`,
  );
}
// 비우고 저장하면 지운다
export function saveGrain() {
  const s = now(),
    text = $('x-um').value.trim(),
    v = Math.round(parseFloat(text));
  if (!s) return;
  if (!text) delete s.um;
  else if (v >= 50 && v <= 3000) s.um = v;
  learnDrips(db);
}
// 그 원두로 마지막에 내린 잔이라 다음 잔이 여기서 이어지는지
export const fresh = s => {
  const b = by(db.beans, s.setup.beanId);
  return !!b && !b.done && drips(db, b.id, s.setup.ice)[0] === s;
};
// 적는 동안에는 취소와 저장만. 저장하면 다음 잔에 바꿀 한 가지가 정해지고, 마지막 잔이면 다음 잔에 저절로 들어간다
const heard = s => (s.coach || []).some(n => n.at >= (s.ratedAt || 0));
export function renderDripBar() {
  const s = now(),
    x = s && !s.draft && nextOf(db, s);
  if (!s || !$('t-bar')) return;
  put(
    $('t-bar'),
    s.draft
      ? '<div class="duo"><button type="button" class="btn" data-act="drop-taste">취소</button><button type="button" class="btn main" data-act="keep-taste">저장</button></div>'
      : `${x.wait ? '' : `<div class="next"><small>다음 잔</small><b>${esc(x.title)}</b>${x.detail || x.why ? `<span>${esc(dots([x.detail, x.why]))}</span>` : ''}</div>`}<div class="duo"><button type="button" class="btn" data-act="drip-again">${fresh(s) ? '한 잔 더' : '이 값으로'}</button><button type="button" class="btn main" data-act="${cupAsked(s) || heard(s) ? 'cup-on' : 'cup-talk'}">${cupAsked(s) ? '받던 분석 이어 보기' : heard(s) ? '이어서 묻기' : 'Claude 분석 받기'}</button></div>`,
  );
}
function plot() {
  const s = now();
  if (S.view !== 'dripshot' || !s || !$('ds-plot')) return;
  draw($('ds-plot'), {
    data: s.data,
    stages: stagesOf(s.setup),
    end: endOf(s.setup),
    now: s.endT ?? s.data.t.at(-1) ?? 0,
    i: 0,
    live: false,
    whole: true,
  });
}
addEventListener('resize', plot);
function fixDrip() {
  const s = now(),
    u = s.setup,
    num = (id, label, v) => `<label>${label}<input id="${id}" type="number" inputmode="decimal" step="any" value="${esc(v ?? '')}"></label>`,
    pick = (id, label, inner) => `<label>${label}<select id="${id}">${inner}</select></label>`;
  pop(
    'fixdrip',
    `${bar('기록 고치기')}${pick('x-beanId', '원두', beanOpts(u.beanId))}<div class="two">${num('x-grind', '분쇄도', u.grind)}${pick(
      'x-grinderId',
      '그라인더',
      opts(
        db.grinders.map(g => [g.id, g.name]),
        u.grinderId,
      ),
    )}${num('x-dose', '원두 (g)', usedOf(s))}${num('x-w', '물 (g)', s.w == null ? '' : Math.round(s.w))}${num('x-water', '물 온도 (℃)', u.water)}${pick(
      'x-ice',
      '핫, 아이스',
      opts(
        [
          ['', '핫'],
          ['1', '아이스'],
        ],
        u.ice ? '1' : '',
      ),
    )}</div>${DONE}`,
  );
}
export function saveDripFix() {
  const s = now();
  if (!s) return;
  const on = undone(mine()),
    follow = fresh(s) && same(on, s.setup) && mine().beanId === s.setup.beanId; // 방금 내린 잔을 바로잡으면 다음 잔도 거기서 이어 간다
  const num = (id, lo, hi) => {
      const v = parseFloat($(id).value);
      return v >= lo && v <= hi ? r2(v) : null;
    },
    u = s.setup,
    dose = num('x-dose', 5, 60),
    w = num('x-w', 20, 1000);
  Object.assign(u, {
    beanId: $('x-beanId').value,
    grinderId: $('x-grinderId').value,
    grind: num('x-grind', 0, 200) ?? u.grind,
    water: num('x-water', 60, 100) ?? u.water,
    ice: !!$('x-ice').value,
  });
  if (dose != null && dose !== usedOf(s)) s.beans = dose;
  if (w != null && w !== Math.round(s.w ?? 0)) s.w = w;
  if (follow && u.beanId === on.beanId && !!u.ice === !!on.ice) db.drip.setup = { ...on, grinderId: u.grinderId, grind: u.grind, water: u.water };
  learnDrips(db);
}
// 이 잔의 값으로 내리는 법을 연다. 그 원두로 마지막에 내린 잔이면 배운 한 가지가 함께 들어간다. advice: 지난 잔이라도 코치의 제안을 넣는다
export function againCup(s, advice = false, go = goTo) {
  const b = by(db.beans, s.setup.beanId);
  mine();
  forget();
  pickBean(db, b && !b.done ? b.id : mine().beanId, !!s.setup.ice);
  const last = drips(db, mine().beanId, s.setup.ice)[0],
    x = advice && last !== s && coached(s) && nextOf(db, s).apply,
    su = { ...bare(s.setup), beanId: mine().beanId, way: { ...s.setup.way } };
  db.drip.setup = { ...(x ? change(su, x.k, x.to) : su), ...(last && last !== s && { asis: last.id }) };
  learnDrips(db);
  persist();
  tops.dripplan = 0;
  go('#dripplan');
}
export const dripLogActs = {
  'f-drip': el => {
    const { k, id } = el.dataset,
      x = el.parentElement.scrollLeft;
    S.dripFilter[k] = S.dripFilter[k] === id ? '' : id;
    S.most = 60;
    renderDripLog();
    const c = $('view-driplog').querySelector('.filters');
    if (c) c.scrollLeft = x;
  },
  'bean-driplog': el => {
    S.dripFilter = { bean: el.dataset.id, ice: '' };
    S.most = 60;
    tops.driplog = 0;
    if ($('dlg').open) $('dlg').close();
    goTo('#driplog');
  },
  'drip-jump': el => {
    history.replaceState(null, '', location.pathname + '#dripshot/' + el.dataset.id);
    route();
  },
  'drip-drop': () => {
    const id = S.dripId;
    goTo('#driplog');
    dropDrips(new Set([id]));
  },
  'drip-fix': fixDrip,
  'drip-um': askGrain,
  'drip-photo': () => {
    const id = S.dripId;
    $('dlg').close();
    grindOf(id);
  },
  // 그 원두가 남아 있으면 그 원두로, 없으면 지금 원두에 값만 옮긴다
  'drip-again': el => againCup((el && by(db.drips, el.dataset.id)) || now()),
};
