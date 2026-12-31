// 실제 기기 경로: 규격대로 신호를 보내는 가짜 저울(120g 컵, 영점 명령을 무시하는 모드)과 압력계
const { fs, out, boot, fake, done, load } = require('./common.cjs');

module.exports = async () => {
  const { url, b, errs, srv } = await boot(2),
    p = await b.newPage({ viewport: { width: 1194, height: 760 } });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(fake);
  await p.addInitScript(() => Object.assign(window.__shot, { late: 100, off: 99 }));
  await p.goto(url);
  await p.click('[data-act=connect]');
  await p.waitForTimeout(400);
  await p.click('[data-act=connect]');
  await p.waitForTimeout(400);
  const lamp = await p.textContent('#view-brew .lamps');
  console.log('연결:', lamp);
  if (!/저울.*압력계/.test(lamp) || (await p.locator('#view-brew .lamps [data-act=connect]').count())) errs.push('첫 화면의 연결 표시 ' + lamp);
  const set = (g, ms = 1300) => p.evaluate(x => (window.__shot.base = x), g).then(() => p.waitForTimeout(ms)),
    say = async w => {
      const x = await p.textContent('#say');
      console.log('  ', x, '|', await p.textContent('#sub'));
      if (!x.includes(w)) errs.push(`${w} ≠ ${x}`);
    };
  await p.evaluate(() => {
    location.hash = '#gear';
  });
  const put = async (k, i, v) => {
    const q = `[data-kit=${k}][data-i="${i}"][data-k=g]`;
    await p.fill(q, v);
    await p.press(q, 'Tab');
  };
  for (const id of ['pf', 'cups']) await p.click(`[data-row=${id}]>summary`);
  await put('pf', 1, '470');
  await put('baskets', 0, '40');
  await set(480, 1500);
  await p.click('[data-act=kit-now][data-kit=pf][data-i="0"]');
  await set(0);
  await set(22, 1500);
  await p.click('[data-act=kit-now][data-kit=baskets][data-i="1"]');
  console.log(await p.textContent('#known'));
  await set(0);
  await set(160, 1500);
  await p.click('[data-act=kit-add][data-kit=cups]');
  await p.fill('[data-kit=cups][data-k=name]', '흰 잔');
  await p.press('[data-kit=cups][data-k=name]', 'Tab');
  const reg = await p.evaluate(() => [...document.querySelectorAll('.kit [data-k=g]')].map(x => x.value).join());
  if (reg !== '480,470,40,22,160') errs.push('등록 ' + reg);
  await set(0, 600);
  await p.screenshot({ path: `${out}/s0-gear.png`, fullPage: true });
  await p.locator('.kit').first().scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${out}/s0-gear.png` });
  await p.locator('[data-act=kit-add][data-kit=cups]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${out}/s0-cups.png` });
  await p.click('#nav-brew');
  await p.click('.hero');
  await p.fill('#s-dose', '18.2');
  await p.press('#s-dose', 'Tab');
  await p.waitForTimeout(1500);
  await p.click('[data-act=go]');
  const big = async w => {
    const x = await p.textContent('#one');
    console.log('     ', x.replace(/\s+/g, ' ').trim());
    if (!x.includes(w)) errs.push(`${w} ≠ ${x}`);
  };
  await p.screenshot({ path: `${out}/s0-start.png` });
  await say('도징 컵');
  await set(82, 1700);
  await say('원두를 담아');
  await big('목표 18.2g');
  await set(100.3);
  await big('딱 맞아요');
  await p.screenshot({ path: `${out}/s1-beans.png` });
  await set(0, 2300);
  await say('포터필터째');
  await big('4.8');
  await p.click('#one-less');
  await big('4.7');
  await p.click('#one-more');
  await big('4.8');
  await p.screenshot({ path: `${out}/s2-grind.png` });
  await set(520);
  await say('끼워');
  await big('18.0');
  await set(535);
  await big('18.0');
  await p.screenshot({ path: `${out}/s2-pf.png` });
  await set(0);
  await say('컵을 저울에');
  await big('94℃');
  await p.screenshot({ path: `${out}/s3-cup.png` });
  await set(160, 1900);
  await say('레버를');
  if (!(await p.textContent('#sub')).startsWith('흰 잔')) errs.push('컵 못 알아봄');
  const w0 = await p.textContent('#n-w'),
    aims = () => [
      ['a-t', 'a-p'].map(i => document.getElementById(i).textContent),
      [...document.querySelectorAll('#live .panel.p svg :is(.tag,.goal)')].map(x => x.textContent),
    ],
    road = () => p.evaluate(aims);
  const plan = JSON.stringify(await road());
  if (plan !== '[["28초 안팎","6바 안팎"],["적시기 8초","6바","42g"]]') errs.push('깔아 둔 목표 ' + plan);
  await p.screenshot({ path: `${out}/9-ready.png` });
  if (!/^0\.0/.test(w0)) errs.push('영점 실패 ' + w0);
  // 물을 채우다 살짝 눌린 것은 추출로 세지 않는다
  await p.evaluate(() => {
    window.__shot.p = 1;
    setTimeout(() => (window.__shot.p = 0), 600);
  });
  await p.waitForFunction(() => document.getElementById('say').textContent.includes('적시는'));
  await p.waitForFunction(() => document.getElementById('say').textContent.includes('레버를'));
  await p.evaluate(() => (window.__shot.on = performance.now()));
  // 목표는 누르는 손 앞으로 이어진다. 적시는 동안에는 적시기의 목표, 커피가 나오면 이대로 끝날 때
  const till = sec => p.waitForFunction(s => parseFloat(document.getElementById('n-t').textContent) > s, sec, { timeout: 45000 });
  till(4)
    .then(async () => {
      const l = JSON.stringify(await road());
      if (l !== '[["적시기 8초 안팎","2바 안팎"],["적시기 8초","6바","42g"]]') errs.push('적시는 동안의 목표 ' + l);
      await till(20);
      p.screenshot({ path: `${out}/s5-run.png` }).catch(() => {});
      const [[t, a], tags] = await road(),
        say = await p.textContent('#say');
      if (say !== '추출 중' || !/^이대로면 (28|29|30)초$/.test(t) || a !== '6바 안팎' || tags.join() !== '42g')
        errs.push(`추출하는 동안의 목표 ${say} ${t} ${a} ${tags}`);
    })
    .catch(e => errs.push('추출하는 동안의 목표 ' + e.message));
  // 손은 알림을 보고 레버를 푼다. 알림이 뜬 그 순간의 목표를 함께 읽는다
  p.waitForFunction(
    `document.querySelector('.strip.now') && ((__shot.off = (performance.now() - __shot.on) / 1000), [__shot.off, ...(${aims})()])`,
    null,
    { timeout: 45000 },
  )
    .then(async h => {
      const [at, ...l] = await h.jsonValue();
      console.log('레버 풀기 알림', at.toFixed(1));
      p.screenshot({ path: `${out}/s6-now.png` }).catch(() => {});
      if (JSON.stringify(l) !== '[["",""],[]]') errs.push('레버를 풀 때는 목표를 지운다 ' + JSON.stringify(l));
    })
    .catch(e => errs.push('레버 풀기 알림 없음 ' + e.message.split('\n')[0]));
  await p.waitForFunction(() => location.hash.startsWith('#shot/'), null, { timeout: 45000 });
  const s = await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('flair-shot-notes-1')),
      x = d.shots[0];
    return {
      aim: d.setup.aim,
      next: d.setup.dose,
      dose: x.setup.dose,
      m: x.measured,
      end: x.endT,
      w: x.finalW,
      demo: x.demo,
      drip: d.settings.drip,
      n: x.data.t.length,
      kb: JSON.stringify(x).length / 1024,
    };
  });
  console.log('저장된 샷', JSON.stringify(s));
  if (s.next !== 18.2 || s.aim != null) errs.push('목표 도징이 바뀜');
  if (s.dose !== 18 || s.m.beans !== 18.3 || s.m.grounds !== 18 || s.m.cup !== '흰 잔' || s.m.pfName !== '포터필터 1') errs.push('저울 순서 값 이상');
  await p.waitForTimeout(300);
  console.log(await p.textContent('.did'));
  const ph = await p.evaluate(() => document.querySelector('#detail').clientHeight);
  if (ph < 400) errs.push('그래프 높이 ' + ph);
  await p.screenshot({ path: `${out}/s4-shot.png` });
  if (s.demo || Math.abs(s.w - 42) > 1.5 || Math.abs(s.end - 29.2) > 0.5) errs.push('측정값 이상');
  // 남겨 둔 신호를 다시 흘리면 같은 순서와 같은 기록이 나온다
  const { replay } = await load('tools/replay.mjs'),
    raw = await p.evaluate(() => JSON.parse(localStorage.getItem('flair-shot-notes-raw'))),
    x = replay(raw[0]),
    steps = l =>
      l
        .map(m => m[1])
        .filter(y => !/^[@-]/.test(y))
        .join(' ')
        .replace(/ off$/, ''),
    z = x.shots[0] || {};
  console.log('남긴 신호', raw.length, Math.round(JSON.stringify(raw).length / 1024) + 'KB', steps(raw[0].marks));
  if (
    raw.length !== 1 ||
    steps(raw[0].marks) !== steps(x.log) ||
    x.shots.length !== 1 ||
    Math.abs(z.endT - s.end) > 0.3 ||
    Math.abs(z.finalW - s.w) > 0.5
  )
    errs.push(`다시 흘린 결과가 다름: ${steps(x.log)} ${JSON.stringify(x.shots)}`);
  fs.writeFileSync(`${out}/raw.json`, JSON.stringify({ raw }));
  await b.close();
  srv.close();
  done(errs);
};
