// 백업 파일
const { fs, path, root, out, boot, done } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(),
    { decode } = await import(path.join(root, 'js/code.js')),
    tail = u => u.slice(u.indexOf('#'));
  // 파일로 저장하고 다시 불러오기, 쌓였을 때만 알리기, 예시는 Claude에게 보내지 않기
  const bk = await b.newContext({ viewport: { width: 1194, height: 760 }, acceptDownloads: true }),
    g = await bk.newPage();
  g.on('pageerror', e => errs.push(e.stack));
  g.setDefaultTimeout(8000);
  await bk.route('https://claude.ai/**', r => r.fulfill({ status: 200, body: 'claude' }));
  await g.goto(url + '#log');
  await g.waitForSelector('#view-log .shots a');
  if (await g.locator('.due').count()) errs.push('예시뿐인데 저장하라고 함');
  await g.evaluate(async () => {
    const st = await import('./js/store.js'),
      d = st.db,
      one = d.shots[0];
    for (let i = 0; i < 11; i++) d.shots.push({ ...one, id: 'r' + i, example: false, at: Date.now() - i * 36e5 });
    st.save();
  });
  await g.reload();
  await g.waitForSelector('.due');
  const mine = await g.locator('#view-log .shots a').count();
  if (mine !== 11) errs.push('예시가 안 숨음 ' + mine);
  await g.screenshot({ path: `${out}/b1-due.png` });
  const [dl] = await Promise.all([g.waitForEvent('download'), g.click('.due button')]),
    file = `${out}/backup.json`;
  await dl.saveAs(file);
  if (!/^flair-shot-notes-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename())) errs.push('파일 이름 ' + dl.suggestedFilename());
  if (!Array.isArray(JSON.parse(fs.readFileSync(file, 'utf8')).raw)) errs.push('백업에 신호가 없음');
  await g.waitForSelector('.due', { state: 'detached' });
  await g.evaluate(() => {
    location.hash = '#gear';
  });
  await g.waitForSelector('#restore-file', { state: 'attached' });
  if (!(await g.textContent('#view-gear')).includes('모두 저장됨')) errs.push('저장 표시 이상');
  await g.click('[data-row=backup]>summary');
  await g.locator('[data-act=backup-file]').scrollIntoViewIfNeeded();
  await g.screenshot({ path: `${out}/b2-gear.png` });
  await g.evaluate(() => {
    localStorage.clear();
  });
  await g.goto('about:blank');
  await g.goto(url + '#gear');
  await g.setInputFiles('#restore-file', file);
  await g.waitForFunction(() => JSON.parse(localStorage.getItem('flair-shot-notes-1')).shots.length === 14);
  await g.setInputFiles('#restore-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await g.waitForFunction(() => document.getElementById('toast').textContent.includes('읽을 수 없어요'));
  await g.evaluate(() => {
    location.hash = '#log';
  });
  await g.waitForSelector('#view-log .shots a');
  await g.click('[data-act=pick]');
  await g.click('#view-log .shots a[href=\"#shot/r1\"]');
  await g.click('#view-log .shots a[href=\"#shot/r2\"]');
  await g.screenshot({ path: `${out}/b3-pick.png` });
  if (!g.url().endsWith('#log')) errs.push('고르는 중에 샷이 열림');
  const left = () =>
      g.evaluate(() =>
        JSON.parse(localStorage.getItem('flair-shot-notes-1'))
          .shots.map(s => s.id)
          .join(),
      ),
    was = await left();
  await g.click('[data-act=pick-del]');
  if (/r1,|r2,/.test(await left())) errs.push('기록이 안 지워짐');
  await g.click('#toast button');
  if ((await left()).split(',').sort().join() !== was.split(',').sort().join()) errs.push('되돌리기 실패');
  await g.click('#view-log .shots a[href=\"#shot/r3\"]');
  await g.click('[data-act=del-shot]');
  await g.waitForSelector('#view-log .shots a');
  if ((await left()).includes('r3,')) errs.push('샷 화면에서 안 지워짐');
  await g.screenshot({ path: `${out}/b4-log.png` });
  await g.click('#view-log .shots a[href=\"#shot/r0\"]');
  const [cw] = await Promise.all([bk.waitForEvent('page'), g.click('[data-act=talk]')]);
  await cw.waitForLoadState();
  const sent = decode(tail(cw.url()));
  if (sent.example || !sent.past.length || sent.past.some(x => x.example)) errs.push('예시 샷이 전달됨');
  await bk.close();
  await b.close();
  srv.close();
  done(errs);
};
