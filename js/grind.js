// 가루 크기를 잰 기록(db.grinds)과 예시. 화면을 모른다
// 하나의 모양: { id, at, grinderId, grind, um, lo, hi, n, curve, shotId?, example? }. shotId는 그 가루로 내린 핸드드립이다
import { grains, startOf } from './drip.js';

export const EX = 'ex-bean'; // 예시 기록의 원두
// 예시의 사진. sample.js로 그린다
export const PHOTO = {
  w: 1600,
  h: 1200,
  scale: 15,
  um: 760,
  n: 520,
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
        um: 764,
        lo: 492,
        hi: 1202,
        n: 513,
        curve: [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 5, 11, 21, 35, 50, 65, 80, 93, 100, 95, 78, 52, 35, 25, 18, 13, 6, 1, 0, 0, 0, 0],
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
        um: 764,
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
// 잰 것, 최신순. 실제로 잰 것이 있으면 예시는 뺀다
export const measured = db => {
  const l = [...(db.grinds || [])].sort((a, b) => b.at - a.at),
    mine = l.filter(x => !x.example);
  return mine.length ? mine : l;
};
// 같은 그라인더로 지난번에 잰 것
export const before = (db, x) => measured(db).find(o => !o.example && o.id !== x.id && o.grinderId === x.grinderId && o.at < x.at) || null;
// 다른 그라인더에서 크기가 가장 비슷한 눈금. 4%까지만 비슷하다고 본다
export const twin = (db, x) =>
  grains(db)
    .filter(o => o.grinderId !== x.grinderId && Math.abs(o.um / x.um - 1) <= 0.04)
    .sort((a, b) => Math.abs(a.um - x.um) - Math.abs(b.um - x.um))[0] || null;
// 방금 내린 핸드드립의 가루를 잰 것인지. 같은 그라인더와 눈금으로 12시간 안에 내렸고 아직 크기를 적지 않은 마지막 잔
export const shotFor = (db, x) => {
  const s = (db.drips || []).filter(s => !s.example).sort((a, b) => b.at - a.at)[0];
  return s && !s.um && s.setup.grinderId === x.grinderId && s.setup.grind === x.grind && Math.abs(x.at - s.at) < 432e5 ? s : null;
};
export function keep(db, x) {
  db.grinds = [x, ...(db.grinds || []).filter(o => o.id !== x.id)];
  const s = (db.drips || []).find(s => s.id === x.shotId);
  if (s) s.um = x.um;
}
export function toss(db, x) {
  db.grinds = db.grinds.filter(o => o !== x);
  const s = (db.drips || []).find(s => s.id === x.shotId);
  if (s && s.um === x.um) delete s.um;
}
