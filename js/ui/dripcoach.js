// 핸드드립 코치 (#dripcoach). 잔마다 앱이 맛과 시간을 보고 정한 한 가지를 에스프레소의 코칭과 같은 카드로 보여 준다. Claude에게는 묻지 않는다
import { db } from '../store.js';
import { spark } from '../chart.js';
import { dripWord } from '../taste.js';
import { sheet } from '../answer.js';
import { allDrips, clockOf } from '../drip.js';
import { cupRows, nextCup, triedCup } from '../next.js';
import { small } from '../pours.js';
import { S } from './state.js';
import { by, beanName, esc, when } from './base.js';
import { score } from './beaninfo.js';
import { frame } from './coachlist.js';
import { fresh } from './driplog.js';

// 까닭의 첫 문장이 결론이다
const parts = x => {
  const [head, ...why] = x.why.split(/(?<=\.)\s+/);
  return { head: (head || x.title).replace(/\.$/, ''), why: why.join(' ') };
};
const told = s => {
  const x = nextCup(db, s);
  if (x.wait) return null;
  const to = triedCup(db, s, x);
  return {
    head: x.good && !x.why ? '맛있게 내린 잔' : parts(x).head,
    move: x.title,
    got: to && score(to.taste) ? `이대로 내려 ${score(to.taste)}` : '',
  };
};
function cup(s) {
  const x = nextCup(db, s);
  if (x.wait)
    return `<div class="hello"><h3>이 잔은 어땠나요?</h3><p class="mute">맛을 적으면 다음 잔에 바꿀 한 가지가 나와요.</p><a class="btn main" href="#dripshot/${esc(s.id)}">맛 적기</a></div>`;
  const { head, why } = parts(x),
    to = triedCup(db, s, x);
  return `<div class="msg">${sheet({
    head: x.good && !x.why ? '맛있게 내린 잔' : head,
    move: `<div class="sug"><div><span>${x.good ? '다음 잔' : '다음 잔에 바꿀 한 가지'}</span><b class="big${x.apply ? '' : ' text'}">${esc(x.title)}</b>${x.detail ? `<span>${esc(x.detail)}</span>` : ''}${to ? `<a class="link" href="#dripshot/${esc(to.id)}">이대로 내린 잔 · ${esc([dripWord(to.taste || {}), score(to.taste)].filter(Boolean).join(' · ') || '평가 전')}</a>` : ''}</div>${fresh(s) ? `<button type="button" class="btn main" data-act="drip-again" data-id="${esc(s.id)}">한 잔 더</button>` : ''}</div>`,
    rows: cupRows(db, s),
    lines: [['까닭', why]],
  })}</div>`;
}
export function renderDripCoach() {
  const list = allDrips(db),
    s = by(list, S.talkDrip) || list[0];
  frame(
    'dripcoach',
    { list, sel: s, told, say: () => '평가 전', rest: n => `평가 전 ${n}잔 더` },
    s
      ? `<a class="about" href="#dripshot/${esc(s.id)}">${s.data.w.some(w => w != null) ? spark(small(s.data.t, s.data.w), s.endT ?? s.data.t.at(-1), 'pour') : ''}<div><b>${esc(beanName(s.setup.beanId))}</b><span>${esc([when(s.at), s.setup.ice && '아이스', s.endT != null && clockOf(s.endT), dripWord(s.taste || {}), score(s.taste)].filter(Boolean).join(' · '))}</span></div></a>
    <div class="msgs">${cup(s)}</div>`
      : '<div class="msgs"><div class="hello"><h3>아직 내린 잔이 없어요</h3><a class="btn main" href="#drip">내리러 가기</a></div></div>',
  );
}
