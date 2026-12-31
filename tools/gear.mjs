// 도구 여러 개를 한 번에 등록하는 주소를 만든다. 그 주소를 아이패드에서 열면 등록할 것이 보이고, 누르면 등록된다.
// node tools/gear.mjs '[{"kind":"basket","name":"플레어58 기본 18g","spec":"지름 58mm","like":"flat"},{"kind":"tool","name":"퍽스크린","spec":"두께 0.8mm"}]'
// kind와 like의 뜻은 js/kit.js 첫머리에 있다
import { packKit, readKit } from '../js/kit.js';
const HOME = 'https://wlstjdqor-eng.github.io/flair-shot-notes/',
  x = JSON.parse(process.argv[2] || '[]'),
  link = packKit(x),
  got = readKit(link);
if (!got || got.length !== x.length) {
  console.error('kind(basket, pf, tool)와 name이 모두 있어야 해요.');
  process.exit(1);
}
got.forEach((g, i) => {
  if (g.name !== x[i].name || (x[i].spec || '') !== g.spec) {
    console.error(`너무 길어 잘려요: ${x[i].name} · ${x[i].spec || ''}`);
    process.exit(1);
  }
});
console.log(HOME + link);
