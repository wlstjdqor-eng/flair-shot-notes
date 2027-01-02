// 코치의 답을 항목으로 나누고 카드로 그린다. 앱의 코치 화면, 조언 읽기, claude.ai의 코치 창이 같이 쓴다
// 답은 [결론] [까닭] [확인] [계획] [자세히]로 시작하는 줄이다(ai.js). 예전에 받은 줄글은 [결론]이 없으니 그대로 보여 준다
const KEYS = { 결론: 'head', 까닭: 'why', 확인: 'check', '확인할 것': 'check', 계획: 'plan', 자세히: 'more' },
  LINE = /^[\s*`#-]*\[(결론|까닭|확인|확인할 것|계획|자세히)\][*`:]*\s*/;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// 돌려주는 값: { head, why, check, plan: [[몇 번째 샷, 할 일]], more, text: 머리를 뺀 줄글 }
export function split(raw) {
  const o = { head: '', why: '', check: '', plan: [], more: '' },
    plain = [];
  let at = 'more';
  for (const l of String(raw || '').split('\n')) {
    const m = l.match(LINE),
      t = (m ? l.slice(m[0].length) : l).trim();
    if (m) at = KEYS[m[1]];
    plain.push(t);
    if (!t) continue;
    if (at !== 'plan') o[at] += (o[at] ? (at === 'more' ? '\n' : ' ') : '') + t;
    else if (m || !o.plan.length) {
      const [, n, x] = t.match(/^(\d+(?:\s*[~-]\s*\d+)?)\s*(?:번째\s*)?[샷잔]\s*[:：.]?\s*(.+)$/) || [];
      o.plan.push(n ? [n + '샷', x] : [`${o.plan.length + 1}샷`, t]);
    } else o.plan[o.plan.length - 1][1] += ' ' + t;
  }
  return { ...o, text: plain.join('\n').trim() };
}
// 기록 목록과 샷 화면에 짧게 적을 때
export const brief = raw => {
  const x = split(raw);
  return x.head ? [x.head, x.why].filter(Boolean).join('\n') : x.text;
};
// 짧게 적은 아래에 접어 두는 나머지
export const rest = raw => {
  const x = split(raw);
  return x.head ? [...x.plan.map(p => p.join(': ')), x.check && `확인할 것: ${x.check}`, x.more].filter(Boolean).join('\n') : '';
};

// 카드의 틀. rows: 추출 네 줄 [{ k, v, say, off }], move: 다음에 바꿀 것의 HTML, lines: [[이름, 말]]. 핸드드립 코치도 이 틀을 쓴다
export function sheet({ head = '', move = '', rows = [], lines = [], more = '' }) {
  const line = ([k, v]) => (v ? `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>` : '');
  return `<div class="ans">${head ? `<h3>${esc(head)}</h3>` : ''}${move}${
    rows.length
      ? `<dl class="ran">${rows.map(r => `<div${r.off ? ' class="off"' : ''}><dt>${esc(r.k)}</dt><dd>${esc(r.v)}</dd><dd>${esc(r.say)}</dd></div>`).join('')}</dl>`
      : ''
  }<dl class="whys">${lines.map(line).join('')}</dl>${more ? `<details><summary>자세히 읽기</summary><p>${esc(more)}</p></details>` : ''}</div>`;
}
// 답 한 장. rows는 read.js의 추출 네 줄(여러 샷의 계획에는 넣지 않는다), move는 다음 샷에 바꿀 것의 HTML. 결론이 없는 답이면 null. cup: 핸드드립이라 샷 대신 잔으로 적는다
export function card(raw, { rows = [], move = '', title = true, cup = false } = {}) {
  const x = split(raw);
  if (!x.head) return null;
  return sheet({
    head: title ? x.head : '',
    move,
    rows: x.plan.length ? [] : rows,
    lines: [...x.plan.map(([n, t]) => [cup ? n.replace('샷', '잔') : n, t]), ['까닭', x.why], ['확인할 것', x.check]],
    more: x.more,
  });
}

// 샷 하나에서 나눈 이야기, 오래된 것부터. 대화(db.chat)는 60마디까지만 남으므로, 밀려난 것은 샷에 적어 둔 것(s.coach)과 코치 내역(db.advice)에서 채운다
export function thread(db, s) {
  const said = (db.chat || []).filter(m => m.shotId === s.id),
    seen = new Set(said.map(m => m.text)),
    old = [];
  const add = (n, a) => {
    if (seen.has(n.text)) return;
    seen.add(n.text);
    const q = n.q || (a && a.q);
    if (q) old.push({ role: 'user', text: q, at: n.at, shotId: s.id });
    old.push({ role: 'assistant', text: n.text, at: n.at, shotId: s.id, keep: n.keep, adviceId: a && a.id, title: n.title, detail: n.detail });
  };
  for (const n of [...(s.coach || [])].reverse())
    add(
      n,
      (db.advice || []).find(a => a.text === n.text && (!a.shotId || a.shotId === s.id)),
    );
  for (const a of db.advice || []) if (a.shotId === s.id) add(a, a);
  return [
    ...old
      .map((m, i) => [m, i])
      .sort((a, b) => a[0].at - b[0].at || a[1] - b[1])
      .map(x => x[0]),
    ...said,
  ];
}
