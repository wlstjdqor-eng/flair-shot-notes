// 코치 화면의 왼쪽: 추출 목록. 줄마다 받은 코칭의 결론과 바꾼 것이 보이고, 누르면 오른쪽에 펼쳐진다. 에스프레소(coach.js)와 핸드드립(dripcoach.js)이 같이 쓴다
import { db } from '../store.js';
import { S } from './state.js';
import { $, by, beanName, esc, opts, when } from './base.js';
import { score } from './beaninfo.js';
import { tabs } from './brew.js';
import { CHEV } from './plan.js';
import { renderCoach, setTalk } from './coach.js';
import { renderDripCoach } from './dripcoach.js';

// 갈래마다 거르는 원두, 코칭 전 추출도 보는지, 보던 자리
const look = { coach: { bean: '', all: false, top: 0, sel: '' }, dripcoach: { bean: '', all: false, top: 0, sel: '' } },
  draw = () => (S.view === 'coach' ? renderCoach : renderDripCoach)();

// list: 추출 최신순, sel: 펼쳐 둔 것, told: 추출 하나의 코칭 { head, move, got }. 없으면 null, say: 코칭 전인 줄에 적을 말, rest: 숨긴 줄을 더 보는 단추
export function frame(view, { list, sel, told, say = () => '코칭 전', rest = n => `코칭 전 추출 ${n}개 더` }, body) {
  const f = look[view],
    beans = [...new Set(list.map(s => s.setup.beanId))].filter(id => by(db.beans, id));
  if (beans.length < 2 || !beans.includes(f.bean)) f.bean = '';
  const pool = list.filter(s => !f.bean || s.setup.beanId === f.bean).map(s => [s, told(s)]),
    few = pool.filter(([s, x]) => x || s === sel || s === list[0]),
    show = f.all ? pool : few;
  let bean = null;
  const rows = show
    .map(([s, x]) => {
      const name = s.setup.beanId !== bean && !f.bean && beans.length > 1 ? `<li class="of">${esc(beanName(s.setup.beanId))}</li>` : '';
      bean = s.setup.beanId;
      return `${name}<li><button type="button" data-act="talk-pick" data-id="${esc(s.id)}"${s === sel ? ' aria-current="true"' : ''}><small>${esc([when(s.at), `분쇄도 ${s.setup.grind}`, score(s.taste)].filter(Boolean).join(' · '))}</small>${
        x
          ? `<b>${esc(x.head)}</b>${x.move || x.got ? `<span>${esc([x.move, x.got].filter(Boolean).join(' · '))}</span>` : ''}`
          : `<span>${esc(say(s))}</span>`
      }</button></li>`;
    })
    .join('');
  $(view === 'coach' ? 'view-dripcoach' : 'view-coach').replaceChildren(); // 같은 이름의 칸을 쓴다
  $('view-' + view).innerHTML = `<div class="talk${list.length ? '' : ' lone'}"><div class="top">${tabs(view)}${
    beans.length > 1
      ? `<label class="cap${f.bean ? ' on' : ''}"><b>${esc(f.bean ? beanName(f.bean) : '모든 원두')}</b>${CHEV}<select id="${view}-bean" aria-label="원두로 거르기">${opts([['', '모든 원두'], ...beans.map(id => [id, beanName(id)])], f.bean)}</select></label>`
      : ''
  }</div>${
    list.length
      ? `<div class="runs"><ul>${rows}</ul>${pool.length > few.length ? `<button type="button" class="link" data-act="talk-all">${f.all ? '코칭 있는 추출만' : rest(pool.length - few.length)}</button>` : ''}</div>
  <select class="runsel" id="${view === 'coach' ? 'talk-shot' : 'talk-drip'}" aria-label="추출 고르기">${opts(
    pool.map(([s]) => [s.id, [when(s.at), beanName(s.setup.beanId)].join(' · ')]),
    sel && sel.id,
  )}</select>`
      : ''
  }${body}</div>`;
  for (const x of document.querySelectorAll(`#view-${view} .runsel`)) x.onchange = e => pick(e.target.value);
  const b = $(view + '-bean');
  if (b)
    b.onchange = e => {
      f.bean = e.target.value;
      f.top = 0;
      draw();
    };
  // 목록은 보던 자리에 있다. 다른 화면에서 새로 고른 추출이면 그 줄이 보이게 한다
  const box = document.querySelector(`#view-${view} .runs`);
  if (!box) return;
  box.scrollTop = f.top;
  const on = box.querySelector('[aria-current]');
  if (on && f.sel !== sel.id) {
    const r = on.getBoundingClientRect(),
      v = box.getBoundingClientRect();
    if (r.top < v.top + 30 || r.bottom > v.bottom) box.scrollTop += r.top - v.top - 40;
  }
  f.sel = sel ? sel.id : '';
  f.top = box.scrollTop;
  box.onscroll = () => (f.top = box.scrollTop);
}
function pick(id) {
  if (S.view === 'coach') setTalk(id);
  else S.talkDrip = id;
  draw();
}
export const coachActs = {
  'talk-pick': el => pick(el.dataset.id),
  'talk-all': () => {
    look[S.view].all = !look[S.view].all;
    draw();
  },
};
