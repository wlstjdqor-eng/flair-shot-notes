// 측정판에서 찍은 사진을 재어, 그 기록을 앱에 넣는 주소를 만든다. 그 주소를 아이패드에서 열면 넣을 것이 보이고, 누르면 들어간다. 사진은 담기지 않는다.
// node tools/grain.mjs c40 "원두 이름의 일부" 24=a.jpg,b.jpg 27=c.jpg,d.jpg
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { measure } from '../js/speck.js';
import { packGrinds, readGrinds } from '../js/grind.js';

const HOME = 'https://wlstjdqor-eng.github.io/flair-shot-notes/',
  [grinderId, bean, ...sets] = process.argv.slice(2),
  b = await chromium.launch(),
  p = await b.newPage(),
  list = [];
for (const s of sets) {
  const [grind, files] = s.split('=');
  for (const f of files.split(',')) {
    const [w, h, raw] = await p.evaluate(
      async src => {
        const i = new Image();
        i.src = src;
        await i.decode();
        const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }),
          g = c.getContext('2d');
        g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let t = '';
        for (let k = 0; k < d.length; k += 32768) t += String.fromCharCode(...d.subarray(k, k + 32768));
        return [c.width, c.height, btoa(t)];
      },
      `data:image/${/png$/i.test(f) ? 'png' : 'jpeg'};base64,${readFileSync(f).toString('base64')}`,
    );
    const { um, lo, hi, n, curve, err, warn } = measure({ w, h, data: Buffer.from(raw, 'base64') });
    console.error(grind, f.split(/[\\/]/).pop(), err || `${um}μm ${n}개 ${warn.join(' ')}`);
    if (!err) list.push({ grind: +grind, um, lo, hi, n, curve });
  }
}
await b.close();
const link = packGrinds({ grinderId, bean, at: Date.now(), list });
if (!readGrinds(link)) {
  console.error('주소를 만들지 못했어요. 그라인더(c40, domus), 원두, 눈금=사진들을 차례로 적어 주세요.');
  process.exit(1);
}
console.log(HOME + link);
