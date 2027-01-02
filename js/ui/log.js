// 기록 목록 화면 (#log)
import * as how from '../plan.js';
import { db } from '../store.js';
import { spark } from '../chart.js';
import { balWord, SPURT, bucket, TONES, tones, told, feelOf, profile, bodyWord, noteWords, sameTaste } from '../taste.js';
import { lose } from '../fresh.js';
import { split } from '../answer.js';
import { S } from './state.js';
import { esc, persist, toast, $, by, once, dayName, clock, latest, basketOf, n1, opts, grinderOf, beanName, refShot } from './base.js';
import { rec } from './session.js';
import { rated } from './beaninfo.js';
import { CHEV } from './plan.js';
import { tabs } from './brew.js';
import { dueText } from './gear.js';
import { route } from './nav.js';

export const tasteWord = T =>
  !T || (T.overall == null && !told(T)) ? '평가 전' : [balWord(T), T.spurt ? '물총 ' + SPURT[T.spurt] : ''].filter(Boolean).join(' · ') || '–';
export const refKey = s => s.setup.beanId + '|' + s.setup.basketId;
export const isRef = s => (refShot(s.setup) || {}).id === s.id;
export const tags = s =>
  [s.example && '<span class="tag">예시</span>', s.demo && '<span class="tag">시연</span>', isRef(s) && '<span class="tag ref">기준 샷</span>']
    .filter(Boolean)
    .join('');
// 분쇄도마다 맛이 어땠는지 한눈에. 그라인더와 바스켓이 다르면 눈금을 견줄 수 없어 가장 최근 조합만 모은다
function tasteMap(list) {
  const rated = list.filter(s => s.taste && told(s.taste) && s.taste.overall != null);
  if (!rated.length) return '';
  const { grinderId, basketId } = rated[0].setup,
    use = rated.filter(s => s.setup.grinderId === grinderId && s.setup.basketId === basketId),
    g = grinderOf(grinderId);
  const cols = [...new Set(use.map(s => s.setup.grind))].slice(0, 8).sort((a, b) => a - b);
  if (use.length < 3 || cols.length < 2) return '';
  const avg = l => l.reduce((n, s) => n + s.taste.overall, 0) / l.length,
    of = x => use.filter(s => s.setup.grind === x);
  const best = [...cols].sort((a, b) => avg(of(b)) - avg(of(a)) || of(b).length - of(a).length)[0],
    fine = g.finer !== 'up';
  const cell = x => {
    const l = of(x);
    return `<div><a href="#shot/${esc(l[0].id)}" class="${avg(l) >= 4 ? 'good' : ''}" aria-label="분쇄도 ${esc(x)}, ${n1(avg(l))}점, ${l.length}번">${n1(avg(l))}</a></div>`;
  };
  // 그 분쇄도에서 느낀 세기의 평균. 클수록 셌다
  const dot = (x, [k, name, words]) => {
    const l = of(x)
        .map(s => tones(s.taste)[k])
        .filter(v => v != null),
      m = l.reduce((n, v) => n + v, 0) / l.length;
    return `<div>${l.length ? `<i style="--k:${(m / 3).toFixed(2)}" role="img" aria-label="분쇄도 ${esc(x)}, ${name} ${words[Math.round(m)]}"></i>` : ''}</div>`;
  };
  const rows = TONES.slice(0, 3).filter(([k]) => use.some(s => tones(s.taste)[k] != null));
  return `<section class="map"><p><b>분쇄도 ${esc(best)}에서 가장 좋았어요</b><span>${esc(basketOf(basketId).name)}</span></p><div class="grid" style="--n:${cols.length}">
    <div class="r mid"><span>총점</span>${cols.map(cell).join('')}</div>${rows.map(t => `<div class="r"><span>${t[1]}</span>${cols.map(x => dot(x, t)).join('')}</div>`).join('')}
    <div class="r foot"><span></span>${cols.map((x, i) => `<div>${i === 0 ? `<small>${fine ? '곱게' : '굵게'}</small>` : i === cols.length - 1 ? `<small>${fine ? '굵게' : '곱게'}</small>` : ''}<b>${esc(x)}</b></div>`).join('')}</div></div></section>`;
}
// 이 원두에서 어떤 향이 얼마나 났는지, 언제 가장 셌는지
function noteMap(list) {
  const p = profile(list);
  if (p.of < 3) return '';
  const b = p.best;
  return `<section class="map prof"><p><b>${b ? `향은 분쇄도 ${esc(b.setup.grind)}, ${esc(b.setup.water)}℃에서 가장 셌어요` : '이 원두에서 느낀 향'}</b></p>${p.list.map(x => `<div><span>${esc(x.name)}</span><div class="meter"><i style="width:${Math.round((x.lv / 3) * 100)}%"></i></div><small>${x.n}번</small></div>`).join('')}</section>`;
}
export const maps = l => {
  const x = [tasteMap(l), noteMap(l)].filter(Boolean);
  return x.length ? `<div class="maps">${x.join('')}</div>` : '';
};
// 한 줄로 줄인 평가와 피드백. 피드백은 코치에게 받은 것, 없으면 앱이 제안한 다음 한 가지
const tasteSum = T =>
  [tasteWord(T), bucket(T.body) ? bodyWord(T) : '', ...feelOf(T), T.aroma != null && `향 ${T.aroma}점`, noteWords(T).join(', ')]
    .filter(x => x && x !== '–')
    .join(' · ') || '–';
export const advised = n => (n.title ? `${n.title.replace(/ 바꾸기$/, '')} ${n.detail}` : '');
export const feedback = s =>
  once('fb ' + s.id, () => {
    const [n] = s.coach || [];
    if (n) return ['코치', advised(n), split(n.text).head || split(n.text).text];
    const x = rated(s) && how.lesson(db, s);
    return x && !x.wait && !x.good ? ['제안', x.title, x.detail] : null;
  });
function summary(s) {
  const T = s.taste || {},
    f = feedback(s),
    memo = (T.memo || '').trim();
  return `<div class="sum"><p>${s.draft && !sameTaste(s.draft, T) ? '저장하지 않은 평가가 있어요' : esc(tasteSum(T))}</p>${memo ? `<p class="memo">${esc(memo)}</p>` : ''}${f ? `<p class="fb"><i>${f[0]}</i>${f[1] ? `<b>${esc(f[1])}</b> ` : ''}${esc(f[2])}</p>` : ''}</div>`;
}
// 샷 한 줄. subs: 시간과 추출량 아래에 적을 것들, pick: 편집 중이면 고른 샷들
export const shotRow = (s, at, subs, pick) => {
  const T = s.taste || {},
    more = subs.filter(Boolean).join(' · ');
  return `<li><a href="#shot/${esc(s.id)}" data-id="${esc(s.id)}"${pick ? ` role="checkbox" aria-checked="${pick.has(s.id)}"` : ''}>${pick ? '<i class="tick"></i>' : ''}${spark(s.data, s.endT)}<div class="what"><b>분쇄도 ${esc(s.setup.grind)}</b>${tags(s)}<span class="num">${esc(at)} · ${Math.round(s.endT)}초 · ${n1(s.finalW)}g</span>${more ? `<span>${esc(more)}</span>` : ''}</div>${summary(s)}<div class="score" aria-label="총점">${T.overall != null ? T.overall : '–'}</div></a></li>`;
};
// 기록 화면에 보이는 샷. 원두나 점수로 걸러 볼 수 있다
const usedBeans = () =>
  once('usedBeans', () => {
    const seen = [...new Set(latest().map(s => s.setup.beanId))];
    return seen.map(id => by(db.beans, id)).filter(Boolean);
  });
export const logBean = () => latest().filter(s => !S.filter.bean || s.setup.beanId === S.filter.bean),
  logList = () => logBean().filter(s => !S.filter.good || (s.taste && s.taste.overall >= 4));
const pastBeans = l => {
  const on = l.find(b => b.id === S.filter.bean);
  return l.length
    ? `<label class="cap${on ? ' on' : ''}"><b>${esc(on ? on.name : '다 마신 원두')}</b>${CHEV}<select id="log-bean" aria-label="다 마신 원두">${opts([['', '모두 보기'], ...l.map(b => [b.id, b.name])], on ? on.id : '')}</select></label>`
    : '';
};
export function renderLog() {
  const pool = latest(),
    used = usedBeans(),
    chips = used.length > 1 || pool.length > 6;
  if (!chips || !used.some(b => b.id === S.filter.bean)) S.filter.bean = '';
  if (!chips) S.filter.good = false;
  const list = logList(),
    page = list.slice(0, S.most),
    many = k => new Set(pool.map(s => s.setup[k])).size > 1,
    baskets = many('basketId'),
    grinders = many('grinderId'),
    papers = many('paper');
  const chip = (id, name, on) => `<button type="button" data-act="f-log" data-id="${esc(id)}" aria-pressed="${on}">${esc(name)}</button>`;
  // 날짜와 원두로 묶는다. 원두를 하나만 쓰거나 골라 볼 때는 이름을 되풀이하지 않는다
  // 제목은 띠로 깔아 아래 샷들의 것으로 읽히게 하고, 묶음을 지나는 동안 화면 위에 붙어 있다
  let html = '',
    day = null,
    bean = null;
  for (const s of page) {
    const d = dayName(s.at),
      b = s.setup.beanId,
      name = used.length > 1 && !S.filter.bean ? beanName(b) : '';
    if (d !== day || (name && b !== bean)) {
      html += `${html ? '</ul></section>' : ''}<section class="lot"><h3>${name ? `<b>${esc(name)}</b><span>${d}</span>` : `<b>${d}</b>`}</h3><ul class="shots${S.picked ? ' picking' : ''}">`;
      day = d;
      bean = b;
    }
    html += shotRow(
      s,
      clock(s.at),
      [baskets && basketOf(s.setup.basketId).name, papers && s.setup.paper && '종이필터', grinders && grinderOf(s.setup.grinderId).name],
      S.picked,
    );
  }
  $('view-log').innerHTML =
    `<div class="top">${S.picked ? `<h2>${S.picked.size ? `${S.picked.size}개 선택` : '지울 샷을 고르세요'}</h2>` : tabs('log')}${S.picked ? `<button class="btn" data-act="pick-all">${S.picked.size === page.length ? '선택 해제' : '모두 선택'}</button><button class="btn danger" data-act="pick-del"${S.picked.size ? '' : ' disabled'}>삭제</button><button class="btn main" data-act="pick">완료</button>` : pool.length ? '<button class="btn" data-act="pick">편집</button>' : ''}</div>
  ${
    S.picked
      ? ''
      : `${
          chips
            ? `<div class="chips filters">${chip('good', '4점 이상', S.filter.good)}${
                used.length > 1
                  ? used
                      .filter(b => !b.done)
                      .map(b => chip(b.id, b.name, S.filter.bean === b.id))
                      .join('') + pastBeans(used.filter(b => b.done))
                  : ''
              }</div>`
            : ''
        }${dueText()}${S.filter.bean || used.length === 1 ? maps(logBean()) : ''}`
  }
  ${html ? `${html}</ul></section>` : `<div class="empty"><h3>${pool.length ? '맞는 샷이 없어요' : '아직 기록이 없어요'}</h3>${pool.length ? '' : '<a class="btn main" href="#brew">추출하러 가기</a>'}</div>`}
  ${list.length > page.length ? '<button class="btn more" data-act="more-log">이전 샷 더 보기</button>' : ''}`;
}
// 지난 샷이 바뀌었으면 다음 샷에 넣어 둔 것도 다시 정한다
export const relearn = () => rec.mode === 'idle' && how.learn(db, db.setup);
// 지운 샷은 잠시 되돌릴 수 있다
export function dropShots(ids) {
  const old = db.shots.slice(),
    beans = back => s => lose(by(db.beans, s.setup.beanId), s, back);
  old.filter(s => ids.has(s.id)).forEach(beans(false));
  db.shots = db.shots.filter(s => !ids.has(s.id));
  relearn();
  persist();
  toast(ids.size > 1 ? `샷 ${ids.size}개를 삭제했어요.` : '샷을 삭제했어요.', () => {
    const now = new Set(db.shots.map(s => s.id)),
      more = old.filter(s => ids.has(s.id) && !now.has(s.id));
    more.forEach(beans(true));
    db.shots = [...db.shots, ...more].sort((a, b) => b.at - a.at);
    relearn();
    persist();
    route();
  });
}
