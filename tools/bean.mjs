// 판매처 상품 페이지에서 읽은 원두 정보로 등록 주소를 만든다. 그 주소를 아이패드에서 열면 원두 추가 창이 채워진 채로 열린다.
// node tools/bean.mjs '{"name":"돈 카주 무산소 내추럴","title":"판매처 상품명 그대로","roaster":"로스터리","level":"약배전","cup":"자두, 꿀","origin":"코스타리카","sizes":[200],"prices":[24000],"roast":"2027-01-04","url":"https://…"}'
// 모르는 것은 빼고 적는다. level은 약배전, 중약배전, 중배전, 중강배전, 강배전 가운데 하나
import { packBean, readBean } from '../js/beans.js';
const HOME = 'https://wlstjdqor-eng.github.io/flair-shot-notes/',
  x = JSON.parse(process.argv[2] || '{}'),
  link = packBean(x),
  got = readBean(link);
if (!got) {
  console.error('이름(name)이 있어야 해요.');
  process.exit(1);
}
for (const k of ['level', 'origin', 'roast', 'url'])
  if (x[k] && !got[k]) {
    console.error(`${k} 값을 읽을 수 없어요: ${x[k]}`);
    process.exit(1);
  }
console.log(HOME + link);
