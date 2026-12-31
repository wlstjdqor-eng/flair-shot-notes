// 어느 모습에서도 글자가 바탕에 묻히지 않는다. 밝은 화면과 어두운 화면을 모두 본다. 모습은 tools/views.cjs의 표를 따른다
const { boot, done, faint } = require('./common.cjs'),
  demo = require('../../tools/demo.cjs'),
  views = require('../../tools/views.cjs'),
  KEY = 'flair-shot-notes-1';

module.exports = async () => {
  const { srv, url, b, errs } = await boot(),
    names = Object.keys(views),
    seen = new Map();
  const page = async () => {
    const p = await b.newPage({ viewport: { width: 1194, height: 745 }, hasTouch: true, reducedMotion: 'reduce' });
    p.on('pageerror', e => errs.push(e.stack));
    return p;
  };
  // 아이패드에서 보이는 크기와, 아래에 가려진 것까지 다 나오는 긴 화면으로 본다
  const read = async (p, name) => {
    for (const [height, colorScheme] of [
      [745, 'light'],
      [745, 'dark'],
      [2600, 'dark'],
      [2600, 'light'],
    ]) {
      await p.setViewportSize({ width: 1194, height });
      await p.emulateMedia({ colorScheme });
      await p.waitForTimeout(80);
      for (const [r, text, where] of await p.evaluate(faint)) {
        const key = `${text} (${where})`;
        seen.set(key, (seen.get(key) || new Set()).add(`${name} ${colorScheme === 'dark' ? '어두운' : '밝은'} 화면 ${r}`));
      }
    }
  };
  const first = await page();
  await first.goto(url);
  await first.evaluate(demo);
  const [sample, link] = await first.evaluate(async k => {
    const { db } = await import('./js/store.js'),
      { encode, ASKS } = await import('./js/code.js');
    return [localStorage.getItem(k), encode({ focus: db.shots[1], shots: db.shots, bean: db.beans[0], grinder: db.grinders[0] }, ASKS[0])];
  }, KEY);
  const app = async (p, name) => {
    const [hash, ...steps] = views[name],
      d = JSON.parse(sample);
    for (const f of steps) if (typeof f === 'function') f(d);
    await p.goto(url + 'icon.svg');
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(d)]);
    await p.setViewportSize({ width: 1194, height: 745 });
    await p.goto(url + hash);
    await p.waitForSelector('.view:not([hidden])');
    for (const q of steps.filter(x => typeof x !== 'function')) {
      if (typeof q === 'number') await p.waitForTimeout(q * 1000);
      else await p.tap(q.includes('>>') ? q : `${q} >> nth=0`);
      await p.waitForTimeout(100);
    }
    await read(p, name);
  };
  // claude.ai 안에서 열린 코치 창. ms가 지나면 text로 답하고, text가 없으면 오류가 난다
  const coach = async (name, word, hash, ms, text) => {
    const p = await page();
    await p.addInitScript(
      ([ms, text]) => {
        const say = async (_, o) => {
          await new Promise(r => setTimeout(r, ms));
          if (!text) throw new Error('막힘');
          if (o.onText) o.onText({ text, delta: text });
          return { text };
        };
        window.claude = { use: async () => say };
      },
      [ms, text],
    );
    await p.goto(url + hash);
    await p.waitForFunction(w => document.body.innerText.includes(w), word, { timeout: 8000 }).catch(() => errs.push(`${name}: "${word}"가 안 나옴`));
    await p.waitForTimeout(600);
    await read(p, name);
    await p.close();
  };
  const jobs = [
    ...names.map(n => [n, p => app(p, n)]),
    ['코치 창 첫 화면', () => coach('코치 창 첫 화면', '앱 열기', '', 0, '')],
    ['코치 창 기다림', () => coach('코치 창 기다림', '이번 샷 분석', link, 6e4, '')],
    ['코치 창 답', () => coach('코치 창 답', '다음 샷에 적용', link, 100, '딸기 향이 은은했어요. 한 단계 곱게 갈아 보세요.\n\n[적용] 분쇄도=4.4')],
    ['코치 창 오류', () => coach('코치 창 오류', '다시 묻기', link, 100, '')],
  ];
  await Promise.all(
    [0, 1, 2, 3].map(async () => {
      const p = await page();
      for (let j; (j = jobs.shift());) await j[1](p).catch(e => errs.push(`${j[0]}: ${e.message.split('\n')[0]}`));
    }),
  );
  for (const [k, at] of seen) errs.push(`안 보이는 글자 ${k}: ${[...at].slice(0, 4).join(', ')}${at.size > 4 ? ` 밖 ${at.size - 4}` : ''}`);
  await b.close();
  srv.close();
  done(errs);
};
