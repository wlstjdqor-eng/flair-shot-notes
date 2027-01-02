// 가루 크기를 잰 기록(db.grinds)과 예시. 화면을 모른다
// 하나의 모양: { id, at, grinderId, grind, um, lo, hi, n, curve, beanId?, level?, shotId?, example?, old?, lot? }. level은 잴 때의 배전도(원두를 지워도 남는다), lot는 한꺼번에 고른 사진들의 표시이고, shotId는 그 가루로 내린 핸드드립이다
import { grains, startOf } from './drip.js';
import { fromCurve } from './speck.js';

export const EX = 'ex-bean'; // 예시 기록의 원두
// 예시의 사진. sample.js로 그린다
export const PHOTO = {
  w: 1600,
  h: 1200,
  scale: 15,
  um: 1400,
  n: 420,
  seed: 3,
  coins: [
    [0.13, 0.2],
    [0.87, 0.24],
    [0.8, 0.82],
  ],
};
// 분쇄도 탭과 핸드드립 기록이 비어 있을 때 보여 줄 예시 하나씩. 실제로 잰 것, 내린 것이 생기면 보이지 않는다
export function examples(x, now = Date.now()) {
  const at = now - 864e5;
  if (!(x.grinds || []).length)
    x.grinds = [
      {
        id: 'ex-grind',
        at,
        example: true,
        grinderId: 'c40',
        grind: 26,
        um: 1414,
        lo: 922,
        hi: 2220,
        n: 412,
        curve: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 8, 20, 33, 48, 69, 92, 100, 97, 87, 65, 45, 33, 23, 15, 9, 3, 1, 0],
        shotId: 'ex-drip',
      },
    ];
  if (!(x.drips || []).length)
    x.drips = [
      {
        id: 'ex-drip',
        at,
        example: true,
        setup: { ...startOf({ id: EX, level: '중약배전' }, { grinderId: 'c40' }), beanId: EX, grind: 26 },
        beans: 16,
        data: { t: [0, 4, 8, 42, 50, 62, 88, 100, 112, 158], w: [0, 20, 41, 41, 100, 170, 170, 230, 301, 301] },
        starts: [0, 42, 88],
        endT: 158,
        w: 301,
        um: 1414,
        taste: {
          overall: 4,
          sour: 2,
          sweet: 2,
          bitter: 1,
          dry: 0,
          body: 0,
          notes: ['딸기', '꿀'],
          lv: { 딸기: 2, 꿀: 1 },
          feel: ['깔끔함'],
          memo: '',
        },
      },
    ];
  return x;
}
// 처음에는 무게로 가운데인 크기를 평균이라 했다. 한 알씩의 평균보다 훨씬 커서 새로 잰 것과 견줄 수 없다. 기록은 두고 견줄 때만 뺀다
export function oldSizes(x) {
  x.grinds = (x.grinds || []).filter(o => !o.example);
  x.drips = (x.drips || []).filter(s => !s.example);
  for (const o of x.grinds) {
    o.old = true;
    const s = x.drips.find(s => s.id === o.shotId);
    if (s && s.um === o.um) s.oldUm = s.um;
  }
  examples(x);
}
// 그다음에는 한 알씩의 평균을 썼다. 잔가루가 몇 알 떨어졌는지에 따라 흔들려 다시 무게로 가운데인 크기로 바꾼다(speck.js의 average).
// 잰 기록은 곡선에서 다시 셈해 새로 잰 것과 견줄 수 있게 한다. 앞의 숫자는 was에 둔다. 잔에 손으로 적은 크기는 옮길 수 없으니 보이기만 한다
export function newSizes(x) {
  x.grinds = (x.grinds || []).filter(o => !o.example);
  x.drips = (x.drips || []).filter(s => !s.example);
  const had = new Map(x.drips.map(s => [s, mean(x, s.id)]));
  for (const o of x.grinds) {
    if (o.old) continue;
    if (!o.curve || !o.curve.some(v => v > 0)) o.old = true;
    else Object.assign(o, { was: o.um }, fromCurve(o.curve));
  }
  for (const [s, um] of had) {
    if (!s.um || s.um === s.oldUm) continue;
    if (s.um === um && mean(x, s.id)) s.um = mean(x, s.id);
    else s.oldUm = s.um;
  }
  examples(x);
}
// 잰 것, 최신순. 실제로 잰 것이 있으면 예시는 뺀다
export const measured = db => {
  const l = [...(db.grinds || [])].sort((a, b) => b.at - a.at),
    mine = l.filter(x => !x.example);
  return mine.length ? mine : l;
};
// 같은 그라인더로 지난번에 잰 것
export const before = (db, x) =>
  measured(db).find(
    o => !x.old && !o.old && !o.example && o.id !== x.id && !(x.lot && x.lot === o.lot) && o.grinderId === x.grinderId && o.at < x.at,
  ) || null;
// 다른 그라인더에서 크기가 가장 비슷한 눈금. 4%까지만 비슷하다고 본다
export const twin = (db, x) =>
  (x.old ? [] : grains(db))
    .filter(o => o.grinderId !== x.grinderId && Math.abs(o.um / x.um - 1) <= 0.04)
    .sort((a, b) => Math.abs(a.um - x.um) - Math.abs(b.um - x.um))[0] || null;
// 방금 내린 핸드드립의 가루를 잰 것인지. 같은 그라인더와 눈금으로 12시간 안에 내렸고 아직 크기를 적지 않은 마지막 잔
export const shotFor = (db, x) => {
  const s = (db.drips || []).filter(s => !s.example).sort((a, b) => b.at - a.at)[0];
  return s &&
    !s.um &&
    (!x.beanId || x.beanId === s.setup.beanId) &&
    s.setup.grinderId === x.grinderId &&
    s.setup.grind === x.grind &&
    Math.abs(x.at - s.at) < 432e5
    ? s
    : null;
};
// 한 잔의 가루를 여러 장 찍었으면 그 평균을 그 잔에 적는다
const mean = (db, id) => {
  const l = db.grinds.filter(o => o.shotId === id && !o.old);
  return l.length ? Math.round(l.reduce((s, o) => s + o.um, 0) / l.length) : undefined;
};
export function keep(db, x) {
  const cup = (db.drips || []).find(s => s.id === x.shotId),
    b = db.beans && db.beans.find(b => b.id === (cup ? cup.setup.beanId : x.beanId));
  if (b) Object.assign(x, { beanId: b.id, level: b.level || '' });
  db.grinds = [x, ...(db.grinds || []).filter(o => o.id !== x.id)];
  const s = (db.drips || []).find(s => s.id === x.shotId);
  if (s) s.um = x.old ? x.um : mean(db, s.id);
}
// 핸드드립에 이어 둔 것은 그 잔의 원두를 따른다
export const linked = (db, x) => (db.drips || []).some(s => s.id === x.shotId);
// 이미 잰 것의 원두를 바꾼다. 되돌리는 함수를 준다
export function retag(db, l, beanId) {
  const b = (db.beans || []).find(b => b.id === beanId),
    was = l.filter(x => !linked(db, x)).map(x => [x, x.beanId, x.level]);
  for (const [x] of was) Object.assign(x, { beanId: b ? b.id : '', level: (b && b.level) || '' });
  return () => was.forEach(([x, beanId, level]) => Object.assign(x, { beanId, level }));
}
export function toss(db, x) {
  const s = (db.drips || []).find(s => s.id === x.shotId),
    same = s && s.um === (x.old ? x.um : mean(db, s.id)); // 손으로 고쳐 적었으면 그대로 둔다
  db.grinds = db.grinds.filter(o => o !== x);
  if (!same) return;
  s.um = mean(db, s.id);
  if (!s.um) delete s.um;
}
