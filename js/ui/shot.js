// 샷 하나의 화면 (#shot)
import * as how from '../plan.js';
import { db } from '../store.js';
import { mount, at } from '../chart.js';
import { guideP, measure, analyze, diff } from '../coach.js';
import { SPURT } from '../taste.js';
import { readShot } from '../read.js';
import { S } from './state.js';
import { esc, persist, $, by, latest, basketOf, n1, sees, dots, opts, grinderOf, beanName, when, r2, refShot, historyOf } from './base.js';
import { myBaskets, guided } from './session.js';
import { beanOpts } from './beaninfo.js';
import { keepWeight } from './plan.js';
import { put } from './go.js';
import { isRef, advised, tags, logList, relearn, refKey } from './log.js';
import { penned, drawTaste, tasted, pen, writing, tasteCard } from './taste.js';
import { pop, bar, DONE } from './window.js';
import { goTo, cameFrom } from './nav.js';

// 저울과 압력계가 적은, 내가 실제로 한 추출
function didRow(s) {
  const d = measure(s),
    m = s.measured || {};
  if (!d && !m.beans && !m.glass) return '';
  const parts = [
    m.beans && `원두 ${n1(m.beans)}g`,
    m.grounds && `담긴 커피 ${n1(m.grounds)}g`,
    m.pfName,
    m.cup,
    d && (d.piT ? `${n1(d.piP)}바로 ${d.piT}초 적시기` : '적시기 없음'),
    d && `${d.ramp}초 동안 가압`,
    d && `${n1(d.holdP)}바 유지`,
    d && Math.abs(d.endP - d.holdP) >= 0.5 && `끝 ${n1(d.endP)}바`,
  ];
  return `<div class="did"><p>${esc(dots(parts))}</p><div class="acts2">${m.glass && !m.cup ? `<button class="btn" data-act="name-cup">컵 이름 붙이기</button>` : ''}${d ? '<button class="btn" data-act="use-did">이 추출을 레시피로</button>' : ''}</div></div>`;
}
// 추출이 어떻게 흘렀는지. 적는 동안에는 한 줄만, 저장하면 맛 아래에 펼친다
function flowCard(s) {
  const x = readShot(s);
  if (!x) return '';
  return `<section class="flowed"><h4>추출</h4><b>${esc(x.say)}</b>${x.tie ? `<p>${esc(x.tie)}</p>` : ''}<dl>${x.rows.map(r => `<div${r.off ? ' class="off"' : ''}><dt>${r.k}</dt><dd>${esc(r.v)}</dd><dd>${esc(r.say)}</dd></div>`).join('')}</dl></section>`;
}
export function renderShot() {
  const s = by(db.shots, S.shotId);
  if (!s) {
    goTo('#log');
    return;
  }
  const v = $('view-shot'),
    a = analyze(s),
    old = historyOf(s),
    prev = old[0],
    ch = diff(prev, s),
    T = penned(s),
    ref = isRef(s),
    how1 = readShot(s);
  const near = logList(),
    row = near.includes(s) ? near : latest(),
    at0 = row.indexOf(s),
    jump = (x, name, d) =>
      `<button class="back" data-act="jump" data-id="${x ? esc(x.id) : ''}" aria-label="${name}"${x ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const fact = (k, val, u = '') => `<div><dt>${k}</dt><dd>${val}<small>${u}</small></dd></div>`;
  const rows = [];
  for (let t = 0; t <= s.endT + 0.1; t += 5)
    rows.push(`<tr><td>${t}초</td>${['p', 'f', 'w'].map(k => `<td>${n1(at(s.data, k, t))}</td>`).join('')}</tr>`);
  if (v.dataset.id !== s.id) S.moreFeel = false;
  const seen = v.dataset.id === s.id ? ['.left', '.right'].map(q => (v.querySelector(q) || {}).scrollTop || 0) : [0, 0],
    top0 = v.dataset.id === s.id ? v.scrollTop : 0;
  v.dataset.id = s.id;
  const seg = (key, names, base, big) =>
    `<div class="seg${big ? ' big' : ''}">${names.map((n, i) => `<button type="button" data-taste="${key}" data-v="${i + base}" aria-pressed="${T[key] === i + base}">${n}</button>`).join('')}</div>`;
  v.innerHTML = `<div class="left">
    <div class="top"><a class="back" href="#${cameFrom}" aria-label="${{ plan: '내리는 법으로', coach: '코치로', brew: '원두 고르기로' }[cameFrom] || '기록으로'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><div class="name"><h2>${esc(beanName(s.setup.beanId))}</h2><p class="mute">${when(s.at)}${tags(s)}</p></div>${at0 < 0 ? '' : jump(row[at0 - 1], '더 최근 샷', 'M5 15l7-7 7 7') + jump(row[at0 + 1], '더 이전 샷', 'M5 9l7 7 7-7')}<button class="back" data-act="del-shot" aria-label="샷 삭제"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.200 11v5M13.800 11v5"/></svg></button></div>
    <dl class="facts">${fact('시간', n1(s.endT), '초')}${fact('추출량', n1(s.finalW), 'g' + (a.ratio ? ` · 1:${a.ratio.toFixed(1)}` : ''))}${a.firstDrop != null && a.hasP ? fact('첫 방울', n1(a.firstDrop), '초') : ''}${fact('분쇄도', esc(s.setup.grind), ' ' + esc(grinderOf(s.setup.grinderId).name))}<button class="link fix" data-act="fix-shot">고치기</button></dl>
    ${writing(s) && how1 ? `<p class="how1">${esc(how1.say)}</p>` : ''}
    ${sees(s, 'p', 'f', 'w') ? '' : '<p class="mute">기기를 연결하지 않고 시간만 적은 샷이에요.</p>'}
    <div class="plots${sees(s, 'p') ? '' : ' nop'}" id="detail"${sees(s, 'p', 'f', 'w') ? '' : ' hidden'}></div>
    <label class="hide" aria-label="그래프 시점"><input type="range" id="scrub" min="0" max="${s.endT}" step="0.2" value="${s.endT}"></label>
    ${ch.length ? `<p class="mute">지난 샷과 다른 점 · ${esc(ch.join(', '))}</p>` : ''}
    <details id="deep"${S.openDeep ? ' open' : ''}><summary>자세히</summary><div class="deep"><p>${esc(dots([basketOf(s.setup.basketId).name, s.setup.paper && '종이필터', grinderOf(s.setup.grinderId).name, `${s.setup.water}℃`]))}</p>${didRow(s)}
    <div class="acts2"><button class="btn" data-act="ref">${db.refs[refKey(s)] === s.id ? '기준 샷 해제' : '기준 샷으로 쓰기'}</button><button class="btn" data-act="again">이 설정으로 내리기</button></div>
    ${sees(s, 'p', 'f', 'w') ? `<div class="scroll"><table><thead><tr><th>시간</th><th>압력(바)</th><th>유량(g/초)</th><th>무게(g)</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>` : ''}</div></details>
  </div>
  <div class="right">
    ${s.finalW == null ? '<label>최종 추출량 (g)<input id="manual-w" type="number" inputmode="decimal" step="0.1"></label>' : ''}
    ${
      writing(s)
        ? `<fieldset><legend>총점${prev && prev.taste && prev.taste.overall != null ? ` <small>지난번 ${prev.taste.overall}점</small>` : ''}</legend>${seg('overall', [1, 2, 3, 4, 5], 1, true)}</fieldset>
    <fieldset id="t-map"></fieldset><fieldset id="t-notes"></fieldset><fieldset id="t-feel"></fieldset>
    <fieldset class="row1"><legend>물총</legend>${seg('spurt', SPURT, 0)}${T.memo ? '' : '<button type="button" class="add" data-act="memo">메모</button>'}</fieldset>
    <textarea id="memo" aria-label="메모" placeholder="메모" rows="1"${T.memo ? '' : ' hidden'}>${esc(T.memo)}</textarea>`
        : tasteCard(s, old) + flowCard(s)
    }
    ${(s.coach || []).map(n => `<section class="said"><h4>코치</h4>${n.title ? `<b>${esc(advised(n))}</b>` : ''}<p>${esc(n.text)}</p></section>`).join('')}
    <div class="ask-now" id="t-bar"></div>
  </div>`;
  if (S.detail) S.detail.ro.disconnect();
  S.detail = mount($('detail'));
  S.detail.scrub(t => {
    S.cursor = t == null ? null : Math.min(t, s.endT);
    if (t != null) $('scrub').value = S.cursor;
    drawShot();
  });
  $('scrub').oninput = e => {
    S.cursor = +e.target.value;
    drawShot();
  };
  $('deep').addEventListener('toggle', e => (S.openDeep = e.target.open));
  drawTaste();
  if ($('memo'))
    $('memo').oninput = e => {
      pen(s).memo = e.target.value;
      tasted();
    };
  if ($('manual-w'))
    $('manual-w').onchange = e => {
      const x = parseFloat(e.target.value);
      if (x > 0) {
        s.finalW = x;
        persist();
        renderShot();
      }
    };
  drawShot();
  renderBar();
  ['.left', '.right'].forEach((q, i) => (v.querySelector(q).scrollTop = seen[i]));
  v.scrollTop = top0;
}
// 앱에서 바꾸는 걸 잊고 내린 샷을 나중에 바로잡는다
export function fixShot() {
  const s = by(db.shots, S.shotId),
    u = s.setup,
    names = list => list.map(x => [x.id, x.name]);
  const num = (id, label, v) => `<label>${label}<input id="${id}" type="number" inputmode="decimal" step="any" value="${esc(v ?? '')}"></label>`,
    pick = (id, label, inner) => `<label>${label}<select id="${id}">${inner}</select></label>`;
  pop(
    'fix',
    `${bar('기록 고치기')}${pick('x-beanId', '원두', beanOpts(u.beanId))}
    <div class="two">${num('x-grind', '분쇄도', u.grind)}${pick('x-grinderId', '그라인더', opts(names(db.grinders), u.grinderId))}${num('x-dose', '도징 (g)', u.dose)}${pick('x-basketId', '바스켓', opts(names(myBaskets(u.basketId)), u.basketId))}${num('x-out', '추출량 (g)', s.finalW)}${num('x-water', '물 온도 (℃)', u.water)}${pick(
      'x-paper',
      '종이필터',
      opts(
        [
          ['', '안 씀'],
          ['1', '씀'],
        ],
        u.paper ? '1' : '',
      ),
    )}</div>
    ${DONE}`,
  );
}
export function saveFix() {
  const s = by(db.shots, S.shotId);
  if (!s) return;
  const u = s.setup,
    old = { ...u },
    num = (id, lo, hi) => {
      const v = parseFloat($(id).value);
      return v >= lo && v <= hi ? r2(v) : null;
    },
    keys = ['beanId', 'grinderId', 'basketId', 'grind', 'water'];
  const next = {
      beanId: $('x-beanId').value,
      grinderId: $('x-grinderId').value,
      basketId: $('x-basketId').value,
      grind: num('x-grind', 0, 200) ?? u.grind,
      water: num('x-water', 80, 100) ?? u.water,
    },
    dose = num('x-dose', 5, 30),
    out = num('x-out', 1, 200);
  const su = db.setup,
    tin = { paper: !!$('x-paper').value };
  if (su.changed && su.changed.auto) how.revert(su);
  const mine = s === latest()[0] && keys.every(k => su[k] === old[k]);
  Object.assign(u, next, tin);
  if (dose != null && dose !== old.dose) {
    u.dose = dose;
    delete u.aim;
  }
  if (out != null) s.finalW = out;
  // 방금 내린 샷이면 다음 샷도 바로잡은 것에서 이어 간다. 원두를 잘못 골랐던 것이면 두 원두 모두 내린 샷에서 다시 정한다
  if (mine && next.beanId === old.beanId) Object.assign(su, next, tin);
  else if (mine) {
    const drop = id => {
      const { [id]: x, ...rest } = db.plans || {};
      db.plans = rest;
    };
    drop(next.beanId);
    how.pick(db, next.beanId);
    keepWeight();
    if (db.shots.some(x => !x.demo && x.setup.beanId === old.beanId)) drop(old.beanId);
  }
  for (const k of Object.keys(db.refs)) if (db.refs[k] === s.id && k !== refKey(s)) delete db.refs[k];
  relearn();
}
function drawShot() {
  const s = by(db.shots, S.shotId),
    a = analyze(s),
    ref = refShot(s.setup),
    g = ref && ref.id !== s.id ? ref : historyOf(s)[0],
    c = S.cursor == null ? s.endT : S.cursor; // 기준 샷이 없으면 앞 샷과 견준다
  S.detail.draw({
    data: s.data,
    ghost: g && g.data,
    ghostName: g === ref ? '기준 샷' : '지난 샷',
    guide: guided() ? t => guideP(s.recipe, t) : null,
    guideEnd: s.recipe.total,
    target: s.recipe.yield,
    xMax: Math.max(30, Math.ceil((Math.max(s.endT, g ? g.endT : 0) + 4) / 10) * 10),
    cursor: S.cursor,
    flags: a.flags,
  });
  if (S.cursor == null) {
    S.detail.value('p', a.avgP ?? null, '평균');
    S.detail.value('f', a.avgF ?? null, '평균');
    S.detail.value('w', s.finalW, '최종');
  } else for (const k of ['p', 'f', 'w']) S.detail.value(k, at(s.data, k, c), c.toFixed(1) + '초');
}
// 이 샷의 분석이 어디까지 왔나. wait: 물어보고 답을 아직 안 가져옴, told: 답을 받음. 그 뒤에 평가를 고쳤으면 새로 분석받는다
const asking = () => {
  const m = (db.chat || [])[db.chat ? db.chat.length - 1 : 0];
  return m && m.role === 'user' ? m : null;
};
export const said = s => {
  const m = asking();
  return m && m.shotId === s.id ? 'wait' : (s.coach || []).some(n => n.at >= (s.ratedAt || 0)) ? 'told' : '';
};
// 적는 동안에는 취소와 저장만. 저장하면 다음에 바꿀 한 가지가 정해지고, 마지막 샷이면 다음 샷에 저절로 들어간다
export function renderBar() {
  const s = by(db.shots, S.shotId),
    x = s.draft ? null : how.lesson(db, s);
  if (!$('t-bar')) return;
  put(
    $('t-bar'),
    !x
      ? '<div class="duo"><button type="button" class="btn" data-act="drop-taste">취소</button><button type="button" class="btn main" data-act="keep-taste">저장</button></div>'
      : `${x.wait || ((s.coach || [])[0] || {}).title ? '' : `<div class="next"><small>다음 샷</small><b>${esc(x.title)}</b>${x.detail ? `<span>${esc(x.detail)}</span>` : ''}</div>`}<div class="duo"><button type="button" class="btn" data-act="apply">한 잔 더</button><button type="button" class="btn main" data-act="${said(s) ? 'talk-on' : 'talk'}">${{ wait: '받던 분석 이어 보기', told: '이어서 묻기' }[said(s)] || 'Claude 분석 받기'}</button></div>`,
  );
}
