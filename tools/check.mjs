// 시험을 골라 한꺼번에 돌린다. 통과하면 한 줄, 틀리면 틀린 곳만 보여 준다.
// node tools/check.mjs            마지막 커밋 뒤에 고친 파일과 관련된 것만
// node tools/check.mjs all        전부 (올리기 전에 한 번)
// node tools/check.mjs log rules  이름으로 (test/ui 폴더의 파일 이름)
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { font } from './font.mjs';
import { plain } from './stamp.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
// 오래 걸리는 것부터 시작해야 전체가 빨리 끝난다
const SLOW = ['upgrade', 'device', 'purge', 'flow', 'coach', 'random', 'ink', 'rules', 'cups', 'beans', 'manage', 'bag', 'drip'];
const ALL = readdirSync(join(root, 'test/ui'))
  .map(f => f.replace('.cjs', ''))
  .filter(f => f !== 'common')
  .sort((a, b) => rank(a) - rank(b));
function rank(n) {
  return SLOW.includes(n) ? SLOW.indexOf(n) : 99;
}

// 계산 시험: 고친 파일을 거쳐서라도 불러오는 것만 고른다
const UNITS = readdirSync(join(root, 'test/unit'))
  .map(f => f.replace('.mjs', ''))
  .filter(f => f !== 'common');
const uses = f => [...readFileSync(join(root, f), 'utf8').matchAll(/(?:from |import\()'(\.[^']+)'/g)].map(m => posix.join(posix.dirname(f), m[1]));
const reach = (f, seen = new Set()) => {
  if (!seen.has(f) && existsSync(join(root, f))) {
    seen.add(f);
    uses(f).forEach(x => reach(x, seen));
  }
  return seen;
};
export const units = files =>
  UNITS.filter(u => {
    const r = reach(`test/unit/${u}.mjs`);
    return (
      files.some(f => r.has(f)) ||
      (u === 'stamp' && files.some(f => /^(js\/|app\.css|index\.html)/.test(f))) ||
      (u === 'type' && files.includes('app.css'))
    );
  });

// 화면 시험: 파일을 고치면 돌릴 것. 여기에 없는 js는 전부 돌린다
const AREAS = [
  [/^(README|CLAUDE)\.md$|^tools\/(look|font|ship|coach|replay)|^\.prettierrc/, []],
  [/^app\.css$/, ['layout', 'rules', 'resume', 'keys']],
  [/^js\/ui\/(brew|beaninfo)\.js$|^js\/(art|shapes|fresh|cost)\.js$/, ['flow', 'layout', 'beans', 'manage']],
  [/^js\/ui\/plan\.js$|^js\/(plan|fit)\.js$/, ['flow', 'layout', 'manage', 'hand', 'coach', 'rules']],
  [/^js\/ui\/(session|go)\.js$|^js\/(ble|follow|record|beat|zero|road)\.js$/, ['device', 'purge', 'cups', 'hand', 'flow', 'bag', 'drip']],
  [/^js\/ui\/drip(go|log)?\.js$|^js\/(drip|recipes|next|pot|pours)\.js$/, ['drip', 'coached', 'layout', 'rules']],
  [/^js\/(ui\/)?grind\.js$|^js\/(speck|sample|sizes)\.js$/, ['grind', 'drip', 'layout', 'rules']],
  [/^js\/trace\.js$|^js\/pour\.js$/, ['device', 'bag']],
  [/^js\/ui\/log\.js$/, ['flow', 'layout', 'manage', 'resume', 'rules']],
  [/^js\/ui\/(shot|taste)\.js$|^js\/(taste|read|chart)\.js$/, ['flow', 'layout', 'manage', 'resume', 'coach', 'rules']],
  [
    /^js\/ui\/(coach|coachlist|dripcoach|mic|advice)\.js$|^js\/(ai|answer|code|dripask|relay|coach)\.js$/,
    ['coach', 'coached', 'resume', 'rules', 'keys'],
  ],
  [/^js\/ui\/beans\.js$|^js\/(beans|kit)\.js$/, ['beans', 'bag', 'kit', 'manage', 'rules']],
  [/^js\/ui\/gear\.js$/, ['backup', 'kit', 'cups', 'layout', 'rules']],
];

export function pick(files) {
  const want = new Set();
  for (const f of files) {
    const ui = f.match(/^test\/ui\/(\w+)\.cjs$/),
      area = AREAS.find(a => a[0].test(f));
    // 화면이나 색을 고쳤으면 안 보이는 글자가 생기지 않았는지 늘 본다
    if (/^(app\.css|js\/ui\/|js\/(relay|chart)\.js|tools\/(views|demo)\.cjs)/.test(f)) want.add('ink');
    if (ui && ui[1] !== 'common') want.add(ui[1]);
    else if (area) area[1].forEach(x => want.add(x));
    else if (/^(js\/|index\.html|test\/ui)/.test(f)) ALL.forEach(x => want.add(x));
  }
  return ALL.filter(x => want.has(x));
}

const git = (...a) => execFileSync('git', a, { cwd: root }).toString().split('\n').filter(Boolean);
const run = (cmd, limit) =>
  new Promise(done => {
    const t = Date.now(),
      p = spawn('node', cmd, { cwd: root }),
      kill = setTimeout(() => p.kill(), limit * 1000);
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', d => (out += d));
    p.on('close', code => {
      clearTimeout(kill);
      done({ ok: code === 0, out, sec: Math.round((Date.now() - t) / 1000) });
    });
  });

if ((process.argv[1] || '').endsWith('check.mjs')) {
  const args = process.argv.slice(2),
    began = Date.now(),
    dir = mkdtempSync(join(tmpdir(), 'flair-')),
    bad = [],
    good = [];
  // 이름표는 여기서 붙인다. 이름표만 달라진 index.html은 고친 것으로 치지 않는다
  execFileSync('node', ['tools/stamp.mjs'], { cwd: root });
  const page = () =>
    plain(readFileSync(join(root, 'index.html'), 'utf8')) !== plain(execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root }).toString());
  process.env.FONT = font();
  const all = args[0] === 'all',
    files = args.length
      ? []
      : [...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '-o', '--exclude-standard')].filter(f => f !== 'index.html' || page());
  const screens = all ? ALL : args.length ? ALL.filter(x => args.includes(x)) : pick(files),
    sums = all ? UNITS : args.length ? UNITS.filter(x => args.includes(x)) : units(files);
  // 계산 시험에서 오래 걸리는 것은 저울 순서 하나뿐이라 따로 돌린다
  const sets = [sums.filter(x => x === 'follow'), sums.filter(x => x !== 'follow')].filter(x => x.length);
  const jobs = [
    ...screens.map(n => [n, ['test/ui.cjs', dir, n]]),
    ...sets.map(x => [x.length > 3 ? `계산 ${x.length}` : `계산(${x.join(' ')})`, ['test/run.mjs', ...x]]),
  ];
  if (!jobs.length) console.log('돌릴 시험이 없어요');
  // 코어가 많아도 여덟까지만. 브라우저를 한꺼번에 더 띄우면 서로 느려져 시간을 재는 시험이 틀린다
  await Promise.all(
    Array.from({ length: Math.min(8, Math.max(2, Math.round(availableParallelism() * 1.5))) }, async () => {
      for (let j; (j = jobs.shift());) {
        const r = await run(j[1], 170);
        (r.ok ? good : bad).push(`${j[0]} ${r.sec}초`);
        if (r.ok) continue;
        const lines = r.out.split('\n').filter(l => l.trim() && !/agent-proxy|^\s+at |^\s*[\]}],?$/.test(l));
        console.log(`✕ ${j[0]}\n${[...lines.slice(0, 3), ...lines.slice(3).slice(-9)].map(l => '  ' + l.slice(0, 400)).join('\n')}`);
      }
    }),
  );
  console.log(`${bad.length ? `틀림: ${bad.join(', ')} · ` : ''}통과: ${good.join(', ')} · 모두 ${Math.round((Date.now() - began) / 1000)}초`);
  process.exitCode = bad.length ? 1 : 0;
}
