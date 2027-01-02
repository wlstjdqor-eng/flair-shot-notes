// 코치 내역과 조언 읽기 창
import { db } from '../store.js';
import { aimed } from '../coach.js';
import { card, split } from '../answer.js';
import { ASKS } from '../code.js';
import { esc, by, dots, beanName, when } from './base.js';
import { tasteWord } from './log.js';
import { pop, bar, prevBtn, SHUT } from './window.js';
import { moveText, ran, shotOfAdvice } from './coach.js';

const setLine = a => {
  const u = { ...a.base.setup, ...(a.apply.setup || {}) },
    r = { ...a.base.recipe, ...(a.apply.recipe || {}) };
  return dots([
    `분쇄도 ${u.grind}`,
    `${aimed(u)}g → ${r.yield}g`,
    `${u.water}℃`,
    `예열 ${u.preheat}단계`,
    `적시기 ${r.piP}바 ${r.piT}초`,
    `유지 ${r.holdP}바`,
  ]);
};
export function openAdvice() {
  const list = db.advice || [],
    now = db.setup.changed && db.setup.changed.adviceId;
  pop(
    'advice',
    `${bar('코치 내역')}${
      list.length
        ? `<div class="advs">${list
            .map((a, i) => {
              const got = db.shots.find(s => s.planned && s.planned.adviceId === a.id),
                u = a.base.setup;
              return `<article class="adv${a.id === now ? ' on' : ''}"><div><p class="tip">${esc(when(a.at))} · ${esc(beanName(u.beanId))}</p><h4>${esc(a.title)}</h4><p>${esc(a.detail)}</p></div>
      ${a.id === now ? '<button type="button" class="btn" data-act="drop-advice">적용 안 함</button>' : `<button type="button" class="btn${i || got ? '' : ' main'}" data-act="set-advice" data-id="${esc(a.id)}">${got ? '다시 적용' : '적용'}</button>`}
      ${got ? `<p class="tip all">이대로 내린 샷 · ${esc(tasteWord(got.taste))}${got.taste && got.taste.overall != null ? ` · ${got.taste.overall}점` : ''}</p>` : ''}
      <button type="button" class="link all" data-act="read-advice" data-id="${esc(a.id)}">조언 읽기</button></article>`;
            })
            .join('')}</div>`
        : '<p class="tip">아직 받은 조언이 없어요.</p><div class="acts2"><button class="btn main" type="button" data-act="go-coach">코치에게 묻기</button></div>'
    }`,
  );
}
// 조언 하나를 넓은 창에 펼쳐 읽는다
export function readAdvice(id) {
  const a = by(db.advice || [], id);
  if (!a) return;
  const on = db.setup.changed && db.setup.changed.adviceId === a.id,
    x = split(a.text),
    full = card(a.text, { title: false, rows: ran(shotOfAdvice(a)), move: `<div class="sug"><div>${moveText(a)}</div></div>` });
  pop(
    'advice',
    `<header class="dh">${prevBtn('advice', '코치 내역으로')}<div><p class="tip">${esc(when(a.at))} · ${esc(beanName(a.base.setup.beanId))}</p><h3>${esc(x.head || a.title)}</h3>${full ? '' : `<p>${esc(a.detail)}</p>`}</div>${SHUT}</header>
    <div class="read">${a.q && a.q !== ASKS[0] ? `<p class="mute">“${esc(a.q)}”</p>` : ''}${full || `<p>${esc(x.text)}</p>`}<p class="tip">${esc(setLine(a))}</p></div>
    <div class="acts2">${on ? '<button type="button" class="btn" data-act="drop-advice">적용 안 함</button>' : `<button type="button" class="btn main" data-act="set-advice" data-id="${esc(a.id)}">적용</button>`}${shotOfAdvice(a) ? `<button type="button" class="btn" data-act="advice-on" data-id="${esc(a.id)}">이어서 묻기</button>` : ''}</div>`,
    { cls: 'wide' },
  );
}
