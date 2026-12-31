// 자판이 올라와도 적는 칸과 저장 단추가 보인다. 내려가면 화면이 제자리로 돌아온다
const { boot, done } = require('./common.cjs'),
  demo = require('../../tools/demo.cjs');

const memo = async p => {
  await p.tap('[data-act=edit-taste]');
  await p.waitForSelector('#t-map');
  if (await p.locator('[data-act=memo]').count()) await p.tap('[data-act=memo]');
};
const recipe = async p => {
  await p.tap('#more>summary');
  await p.tap('[data-act=save-recipe]');
};
const FIELDS = [
  ['원두 추가', '#brew', p => p.tap('[data-act=add-bean]'), '#b-cup'],
  ['기록 고치기', '#shot/s2', p => p.tap('[data-act=fix-shot]'), '#x-water'],
  ['메모', '#shot/s2', memo, '#memo'],
  ['코치에게 묻기', '#coach', () => {}, '#ask'],
  ['레시피 저장', '#plan', recipe, '#rn'],
];

module.exports = async () => {
  const { srv, url, b, errs } = await boot();
  const one = async ([name, hash, act, field]) => {
    const ctx = await b.newContext({ viewport: { width: 1194, height: 745 }, hasTouch: true }),
      p = await ctx.newPage();
    p.setDefaultTimeout(20000); // 전체 시험과 함께 돌면 여는 데만 6초가 넘기도 한다
    p.on('pageerror', e => errs.push(e.stack));
    await p.goto(url);
    await p.evaluate(demo);
    await p.goto(url + hash);
    await p.reload();
    await p.waitForSelector('.view:not([hidden]) .top,.view:not([hidden]) header');
    await act(p);
    await p.waitForTimeout(150);
    await p.tap(field);
    // 자판 흉내: 보이는 높이만 줄어든다
    const height = async h => {
      await p.evaluate(h => {
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => h });
        visualViewport.dispatchEvent(new Event('resize'));
      }, h);
      await p.waitForTimeout(350);
    };
    await height(350);
    const seen = await p.evaluate(f => {
      const box = e => e.getBoundingClientRect(),
        dlg = document.getElementById('dlg'),
        save = dlg.open && [...dlg.querySelectorAll('.btn.main')].pop();
      const x = box(document.querySelector(f)),
        at = document.elementFromPoint(x.left + 10, x.top + x.height / 2);
      return { 칸: x.top >= 0 && x.bottom <= 350 && !!at && at.matches(f), 저장: !save || box(save).bottom <= 350 };
    }, field);
    if (!seen.칸 || !seen.저장) errs.push(`${name}: 자판에 가림 ${JSON.stringify(seen)}`);
    await height(745);
    const left = await p.evaluate(() => [document.documentElement.hasAttribute('data-keys'), document.body.style.height, scrollY]);
    if (left[0] || left[1] || left[2]) errs.push(`${name}: 자판이 내려간 뒤 제자리가 아님 ${left}`);
    await ctx.close();
  };
  await Promise.all(FIELDS.map(f => one(f).catch(e => errs.push(`${f[0]}: ${e.message.split('\n')[0]}`))));
  await b.close();
  srv.close();
  done(errs);
};
