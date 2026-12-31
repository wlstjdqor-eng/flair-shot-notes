// 도구를 주소 하나에 담아 한 번에 등록한다. 그 주소를 열면 등록할 것을 보여 준다(tools/gear.mjs). 화면을 모르는 순수한 계산.
// kind: basket 바스켓, pf 포터필터, tool 그 밖의 도구. spec: 짧은 스펙. wide: 아래로 좁아지는 가변직경 바스켓. like: 이미 등록된 것 가운데 이것일 것 같은 것(바스켓은 id, 포터필터는 끼워 잰 바스켓의 id)
import { toLink, fromLink, text } from './beans.js';

const KIND = { b: 'basket', p: 'pf', t: 'tool' },
  flat = s =>
    String(s || '')
      .replace(/[^0-9a-z가-힣]/gi, '')
      .toLowerCase();
export const packKit = list =>
  '#gear-' +
  toLink(list.map(x => ({ k: x.kind[0], n: x.name, ...(x.spec && { s: x.spec }), ...(x.wide && { w: 1 }), ...(x.like && { l: x.like }) })));
// 없으면 null, 깨졌으면 false
export function readKit(from) {
  const m = String(from || '').match(/#gear-([\w-]+)/);
  if (!m) return null;
  try {
    const l = [fromLink(m[1])]
      .flat()
      .map(a => ({ kind: KIND[a.k], name: text(a.n, 40), spec: text(a.s, 80), wide: a.w === 1, like: text(a.l, 20) }))
      .filter(x => x.kind && x.name)
      .slice(0, 30);
    return l.length ? l : false;
  } catch {
    return false;
  }
}
const pool = (db, kind) => (kind === 'basket' ? db.baskets.filter(b => !b.off) : kind === 'pf' ? db.kit.pf : db.kit.tools);
// 하나하나가 이미 등록된 어느 것인지. 이름이 같은 것이 먼저이고, 하나를 두 번 고르지 않는다. 새것이면 ''
export function matchKit(db, list) {
  const used = new Set(),
    out = list.map(x => {
      const o = pool(db, x.kind).find(o => !used.has(o) && flat(o.name) === flat(x.name));
      if (o) used.add(o);
      return o ? o.id : '';
    });
  list.forEach((x, i) => {
    if (out[i] || !x.like) return;
    const l = pool(db, x.kind).filter(o => !used.has(o)),
      o = x.kind === 'basket' ? l.find(o => o.id === x.like) : x.kind === 'pf' ? l.find(o => o.basketId === x.like) || l[0] : null;
    if (o) {
      used.add(o);
      out[i] = o.id;
    }
  });
  return out;
}
// ids: matchKit이 준 것이나 직접 고른 것. 이미 있는 것은 이름과 스펙만 바꾸고 무게는 그대로 둔다
export function addKit(db, list, ids, uid) {
  list.forEach((x, i) => {
    const l = x.kind === 'basket' ? db.baskets : pool(db, x.kind);
    let o = ids[i] && l.find(o => o.id === ids[i]);
    if (!o) l.push((o = { id: uid(), name: '', ...(x.kind === 'tool' ? {} : { g: null }), ...(x.kind === 'pf' ? { basketId: '' } : {}) }));
    o.name = x.name;
    if (x.spec) o.spec = x.spec;
    if (x.kind === 'basket' && x.wide) o.convex = true;
    delete o.off;
  });
}
