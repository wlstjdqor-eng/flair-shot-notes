// 화면 시험 하나를 돌린다: node test/ui.cjs <캡처 폴더> <이름>. 이름은 test/ui 폴더의 파일 이름이다
// 여럿을 한꺼번에 돌리려면 node tools/check.mjs
const [, , , name] = process.argv;
require(`./ui/${name}.cjs`)().catch(e => {
  console.error(e);
  process.exit(1);
});
