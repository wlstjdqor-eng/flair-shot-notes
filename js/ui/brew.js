// 원두 고르기 화면 (#brew)
import { db } from '../store.js';
import { aimed, measure } from '../coach.js';
import { keeper } from '../plan.js';
import { spark } from '../chart.js';
import { bands } from '../art.js';
import { embedded } from '../ai.js';
import { originOf, OTHER } from '../beans.js';
import { cupOf } from '../taste.js';
import { cost, won } from '../cost.js';
import { esc, $, by, real, dayName, clock, latest, planOf, n1, sees, dots, grinderOf } from './base.js';
import { gear, flow, zero, following } from './session.js';
import { stock, rated, grouped, art, arts, beanShots, drawn, life } from './beaninfo.js';
import { S } from './state.js';
import { put } from './go.js';
import { feedback } from './log.js';
import { said } from './shot.js';

// 추출 탭과 기록 탭의 두 갈래
export const tabs = on =>
  `<h1 class="ways">${(/log$/.test(on)
    ? [
        ['log', '에스프레소'],
        ['driplog', '핸드드립'],
      ]
    : /coach$/.test(on)
      ? [
          ['coach', '에스프레소'],
          ['dripcoach', '핸드드립'],
        ]
      : [
          ['brew', '에스프레소'],
          ['drip', '핸드드립'],
        ]
  )
    .map(([v, t]) => `<a href="#${v}"${v === on ? ' aria-current="page"' : ''}>${t}</a>`)
    .join('')}</h1>`;
let shelfAt = ['', 0]; // 옆으로 넘겨 보던 자리
// 당장 마실 원두를 포스터처럼 나란히 건다. 쓰던 원두가 맨 앞, 아직 오는 중인 원두가 맨 뒤
// 이전 추출에서 하던 일. 평가하다 만 것, 총점, 받던 분석, 다 했으면 그 샷의 피드백으로 바로 이어진다
function lastRow(s) {
  const at = `${{ 오늘: '', 어제: '어제 ' }[dayName(s.at)] ?? dayName(s.at) + ' '}${clock(s.at)}`,
    id = esc(s.id),
    dark = (say, act) => `<div class="due2">${sees(s, 'p') ? spark(s.data, s.endT) : ''}<p>${at}에 내린 샷 · ${say}</p>${act}</div>`;
  if (s.draft) return dark('적던 평가', `<a class="btn" href="#shot/${id}">이어 적기</a>`);
  if (!rated(s))
    return dark(
      '총점',
      `<div class="sc" role="group" aria-label="총점">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-act="rate" data-id="${id}" data-v="${i}" aria-label="${i}점">${i}</button>`).join('')}</div>`,
    );
  if (said(s) === 'wait') return dark('받던 분석', `<button type="button" class="btn" data-act="resume" data-id="${id}">이어 보기</button>`);
  const f = feedback(s);
  return `<a class="prior" href="#shot/${id}"><span>이전 추출${s.taste.overall != null ? ` · ${s.taste.overall}점` : ''}</span><b>${esc(f ? (f[0] === '코치' ? f[1] || f[2] : dots([f[1], f[2]])) : '')}</b><i>이어 보기</i></a>`;
}
export function renderHome() {
  const { groups, done } = grouped(),
    cur = by(db.beans, db.setup.beanId),
    flat = w =>
      groups
        .filter(g => !!g.wait === w)
        .flatMap(g => g.beans)
        .filter(b => b !== cur),
    list = [cur, ...flat(false), ...flat(true)].filter(Boolean),
    gone = done.filter(b => b !== cur);
  const s = latest().find(x => real(x) && x.draft && Date.now() - x.at < 6048e5) || latest()[0],
    ask = s && real(s) && (s.draft || Date.now() - s.at < 864e5),
    n = list.length,
    was = document.querySelector('.shelf'),
    key = cur ? cur.id : '';
  if (was && shelfAt[0] === key) shelfAt[1] = was.scrollLeft;
  else shelfAt = [key, 0];
  $('view-brew').innerHTML =
    `<div class="now"><header class="hh">${tabs('brew')}<div class="lamps"></div>${n ? '<button class="btn" data-act="add-bean">+ 새 원두</button>' : ''}</header>
  ${ask ? lastRow(s) : ''}
  ${n ? `<div class="shelf n${Math.min(n, 5)}">${list.map(b => poster(b, b === cur, n === 1)).join('')}</div>` : '<div class="acts"><button class="btn main" data-act="add-bean">+ 새 원두</button><a class="btn" href="#plan">원두 없이 내리기</a></div>'}</div>${pastList(gone, past)}`;
  if (n) document.querySelector('.shelf').scrollLeft = shelfAt[1];
  arts($('view-brew'));
  lamps();
}
export const pastList = (gone, row) => (gone.length ? `<section class="past"><h2>다 마신 원두</h2><ul>${gone.map(row).join('')}</ul></section>` : '');
// 다 마신 원두 한 줄: 어떤 원두였고, 어떻게 내렸을 때 가장 좋았는지. 누르면 그 샷이 열리고, 다시 꺼내는 일은 ⋯에 있다
function past(b) {
  const l = beanShots(b.id),
    s = keeper(l, db.refs),
    { who, more, bare } = pastHead(b);
  if (!s) return bare('#brew', '내린 샷이 없어요');
  const u = s.setup,
    T = s.taste || {},
    did = measure(s),
    f = (k, v, x = '') => `<div><dt>${k}</dt><dd>${v}<small>${x}</small></dd></div>`,
    why = Object.values(db.refs).includes(s.id) ? '기준 샷' : T.overall != null ? (l.length > 1 ? '가장 좋았던 샷' : '내린 샷') : '마지막 샷';
  return `<li><a href="#shot/${esc(s.id)}">${who}<div class="set"><p><b>${why}</b><span>${esc(dots([T.overall != null && `${T.overall}점`, dayName(s.at), u.grinderId !== db.setup.grinderId && grinderOf(u.grinderId).name]))}</span></p><dl class="facts">${f('분쇄도', esc(u.grind))}${f('원두', n1(u.dose), 'g')}${f('물', n1(u.water), '℃')}${f('추출', n1(s.finalW), 'g')}${f('시간', Math.round(s.endT), '초')}${f('압력', n1(did ? did.holdP : s.recipe.holdP), '바')}</dl></div>${sees(s, 'p') ? spark(s.data, s.endT, 'big') : '<i></i>'}</a>${more}</li>`;
}
// 다 마신 원두 줄의 앞(그림과 이름)과 뒤(⋯). bare: 내린 적이 없는 원두의 줄
export function pastHead(b) {
  const id = esc(b.id),
    from = originOf(b),
    who = `<i>${art(b, true)}</i><div class="who"><h3>${named(b)}</h3><p>${esc(dots([b.roaster, from === OTHER || b.name.includes(from) ? '' : from, b.level]))}</p><p class="cn">${esc(cupOf(b).join(', '))}</p></div>`,
    more = `<button type="button" class="back" data-act="bean-menu" data-id="${id}" aria-label="${esc(b.name)} 메뉴"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/></svg></button>`,
    bare = (href, say) => `<li><a href="${href}" data-act="bean-menu" data-id="${id}">${who}<p class="none">${say}</p></a>${more}</li>`;
  return { who, more, bare };
}
// 이름 끝의 가공 방식은 다음 줄에 옅게 적는다
const PROCESS =
  /^(.*?\S)\s+((?:(?:더블|풀리|화이트|옐로우?|레드|블랙|카보닉|이스트)\s+)?(?:내추럴|네추럴|워시드|허니|무산소(?:\s?발효)?|애너로빅|아나에어로빅|매서레이션|펄프드\s?내추럴|웻\s?헐드|디카페인|natural|washed|honey|anaerobic))$/i;
export const named = b => {
  const m = PROCESS.exec(b.name);
  return m ? `${esc(m[1])} <i>${esc(m[2])}</i>` : esc(b.name);
};
// 맨 위의 띠: 향마다 색 하나, 그 아래 당겨 찍은 사진 한 칸. 코치 창에는 사진 파일이 없어 색만 남는다
export const hues = b => {
  const l = bands(b),
    n = l.length;
  return ` style="--hue:linear-gradient(90deg,${l.map((o, i) => `${o.color} ${(i / n) * 100}% ${((i + 1) / n) * 100}%`).join()})"`;
};
export const band = b => `<div class="bd">${embedded() ? '' : `<canvas data-art="${esc(b.id)}" data-band aria-hidden="true"></canvas>`}</div>`;
// 원두 하나. 곡선은 마지막에 내린 샷의 압력이고, 압력을 잰 샷이 없으면 내릴 곡선이다. 어디를 눌러도 그 원두를 내리는 법으로 간다. solo: 하나뿐일 때는 옆으로 넓게
function poster(b, cur, solo) {
  const to =
      (cur
        ? 'class="bag hero" draggable="false" href="#plan"'
        : `class="bag" draggable="false" data-act="${b.wait ? 'got-bean' : 'use-bean'}" data-id="${esc(b.id)}" href="${b.wait ? '#brew' : '#plan'}"`) +
      hues(b),
    from = originOf(b);
  const head = `${band(b)}<div class="nm"><p>${esc(b.wait ? dots([b.roaster, '배송 중']) : b.roaster || (b.example ? '예시' : ' '))}</p><h2>${named(b)}</h2><span>${esc(dots([from === OTHER || b.name.includes(from) ? '' : from, b.level]))}</span><span class="cn">${esc(cupOf(b).slice(0, 6).join(', '))}</span></div>`,
    go = t => (solo ? `<b class="btn main">${t}</b>` : '');
  const su = planOf(b.id),
    s = beanShots(b.id).find(x => sees(x, 'p')),
    r = su.recipe,
    T = (s && s.taste) || {},
    left = b.wait ? null : stock(b),
    c = cost(b, aimed(su)),
    f = (k, v, u = '', x = '') => `<div${x}><dt>${k}</dt><dd>${v}<small>${u}</small></dd></div>`;
  if (b.wait)
    return `<a ${to} data-wait>${head}<div class="cv yet"><p><b>레시피</b><span>${r.holdP}바 · ${r.total}초</span></p>${spark(drawn(r), r.total, 'big')}</div><p class="got">도착하면 무게 재기</p><dl class="facts">${b.size ? f('주문한 양', n1(b.size), 'g') : ''}${c ? f('한 잔', won(c.cup), '원') : ''}</dl>${go('무게 재기')}</a>`;
  return `<a ${to}>${head}<div class="cv"><p><b>${s ? `${dayName(s.at)} 추출` : '레시피'}</b><span>${s ? dots([T.overall != null && `${T.overall}점`, `${Math.round(s.endT)}초`]) : `${r.holdP}바 · ${r.total}초`}</span></p>${s ? spark(s.data, s.endT, 'big') : spark(drawn(r), r.total, 'big')}</div>
    ${life(b, true) || '<i></i>'}<dl class="facts">${f('분쇄도', esc(su.grind))}${left ? f('남은 양', left.cups || n1(left.g), left.cups ? '잔' : 'g', left.cups < 3 ? ' class="low"' : '') : ''}${c ? f('한 잔', won(c.cup), '원') : ''}</dl>${go('이 원두로 내리기')}</a>`;
}
// 저울과 압력계가 이어져 있는지. 빠진 것이 있으면 그 자리에서 연결한다
export const NAME = { scale: '저울', em: '압력계' },
  weak = r => gear.live(r) && gear[r].battery > 0 && gear[r].battery <= 15;
export function lamps() {
  const el = $('view-' + S.view).querySelector('.lamps'),
    all = S.view === 'drip' ? ['scale'] : ['scale', 'em']; // 핸드드립에는 압력계가 없다
  if (!el) return;
  const off = all.filter(r => gear[r].status === 'off'),
    w = following() ? flow.load : gear.live('scale') ? zero.w : 0;
  const lamp = r =>
    off.includes(r)
      ? ''
      : `<span class="${gear[r].status}${weak(r) ? ' weak' : ''}">${NAME[r]}${gear[r].status === 'retry' ? ' 찾는 중' : weak(r) ? ` 배터리 ${gear[r].battery}%` : r === 'scale' && Math.abs(w) >= 1 ? ` ${w.toFixed(1)}g` : ''}</span>`;
  put(
    el,
    all.map(lamp).join('') + (off.length ? `<button class="btn" data-act="connect">${off.length > 1 ? '기기' : NAME[off[0]]} 연결</button>` : ''),
  );
}
