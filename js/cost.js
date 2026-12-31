// 원두값. 한 잔에 얼마인지(마실 때 보는 값)와 100g에 얼마인지(살 때 견주는 값). 화면을 모르는 순수한 계산.
// 원두에 담는 것: price(그 봉투를 산 값[원], 배송비는 뺀다). 양은 봉투에 적힌 g을 쓴다. 앞 봉투의 값은 past에 남는다
const ask = x =>
  x.price > 0 && (x.bought || x.size) > 0 ? { price: x.price, size: x.bought || x.size, per100: (x.price / (x.bought || x.size)) * 100 } : null;
export const cost = (b, dose = 18) => {
  const x = b && ask(b);
  return x ? { ...x, cup: (x.per100 / 100) * dose } : null;
};
// 10원 아래는 읽을 필요가 없다
export const won = n => String(Math.round(n / 10) * 10).replace(/\B(?=(\d{3})+$)/g, ',');
// 같은 원두인지. 로스터리가 달라도 이름(농장이나 생산자 + 가공)이 같으면 같은 원두로 본다
const flat = s =>
  String(s || '')
    .replace(/[^0-9a-z가-힣]/gi, '')
    .toLowerCase()
    .replace('네추럴', '내추럴')
    .replace(/아나에어로빅|애너로빅|언에어로빅|anaerobic/, '무산소');
export const alike = (a, b) => !!flat(a.name) && flat(a.name) === flat(b.name);
// 이 원두를 산 기록 모두. 싼 것부터. [{ id, roaster, price, size, per100, roast, now }]
export function bills(b, beans) {
  const own = x =>
    [{ ...x, now: true }, ...(x.past || [])].map(p => {
      const c = ask(p);
      return c && { ...c, id: x.id, roaster: p.roaster || x.roaster || '', roast: p.roast || '', now: !!p.now && x.id === b.id };
    });
  return beans
    .filter(x => !x.example && (x.id === b.id || alike(x, b)))
    .flatMap(own)
    .filter(Boolean)
    .sort((p, q) => p.per100 - q.per100);
}
