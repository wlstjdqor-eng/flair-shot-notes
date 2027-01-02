const { out, boot, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot();
  await Promise.all(
    [
      [390, 780, 'light'],
      [720, 800, 'dark'],
      [1194, 760, 'dark'],
    ].map(async ([w, h, d]) => {
      const q = await b.newPage({ viewport: { width: w, height: h }, colorScheme: d });
      q.on('pageerror', e => errs.push(e.stack));
      await q.goto(url);
      for (const v of ['brew', 'log', 'coach', 'gear', 'drip', 'dripplan', 'dripgo', 'driplog', 'dripcoach', 'plan', 'go']) {
        if (/^(plan|go|drip.*)$/.test(v))
          await q.evaluate(v => {
            location.hash = '#' + v;
          }, v);
        else await q.click('#nav-' + v);
        await q.waitForTimeout(150);
        const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (o > 0) errs.push(`${w} ${v} 가로 넘침 ${o}`);
        if (!['log', 'gear'].includes(v)) await q.screenshot({ path: `${out}/n-${w}-${d}-${v}.png` });
      }
      await q.click('#view-go .back');
      await q.waitForSelector('#view-plan:not([hidden])');
      await q.click('#nav-log');
      await q.click('#view-log [href=\"#shot/ex-2\"]');
      await q.waitForTimeout(200);
      await q.screenshot({ path: `${out}/n-${w}-${d}-shot.png` });
    }),
  );
  await b.close();
  srv.close();
  done(errs);
};
