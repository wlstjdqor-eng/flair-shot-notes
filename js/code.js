// 샷 기록을 코치 창 주소에 실을 짧은 글자로 줄인다.
// claude.ai는 주소의 # 뒤가 영문·숫자·줄표 128자 안일 때만 페이지에 전해 주고, 넘으면 통째로 버린다. 조금 여유를 둔다.
import { aimed, analyze, measure } from './coach.js';
import { at } from './chart.js';
import { FEELS, NAMES, bloom, cupOf, feelOf, nameIndex, tasteLine, tones } from './taste.js';
import { ageAt } from './fresh.js';
const OLD_NOTES = ['딸기', '베리', '시트러스', '복숭아', '꽃', '꿀', '캐러멜', '초콜릿', '견과', '떫음', '풋내', '탄맛']; // 첫 형식에 실리던 맛
const FEELS2 = ['단맛', '산뜻한 산미', '깔끔함', '긴 여운', '부드러움', '시면서 씀', '떫음', '텁텁함', '풋내', '탄맛', '밋밋함']; // 둘째 형식의 느낌
export const LEVELS = ['약배전', '중약배전', '중배전', '중강배전', '강배전'];
export const ASKS = [
  '이 샷 기록과 맛을 보고, 다음 샷에서 바꿀 한 가지를 알려 주세요.',
  '시었어요',
  '물총이 튀었어요',
  '향이 약했어요',
  '맛있었어요',
  '최근 샷을 모두 보고 앞으로 어떤 순서로 개선하면 좋을지 알려 주세요.',
];
export const MAX = 124,
  WORDS = 30;
const HEAD = 'a-',
  AL = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  BITS = Math.floor((MAX - HEAD.length) * Math.log2(62)) - 1;
export const ROOM = BITS,
  GRINDERS = ['domus', 'c40'];
const VER = 3,
  BASKETS = ['convex', 'flat'];

// [이름, 가장 작은 값, 한 칸, 비트 수]. 비트가 1이면 예/아니오, 그 밖에는 0이 "기록 없음"
const SHOT = [
  ['example', 0, 1, 1],
  ['grinder', 0, 1, 2],
  ['step', 0, 0.05, 7],
  ['up', 0, 1, 1],
  ['basket', 0, 1, 2],
  ['paper', 0, 1, 1],
  ['grind', 0, 0.05, 11],
  ['dose', 10, 0.1, 8],
  ['water', 80, 0.5, 6],
  ['preheat', 1, 1, 2],
  ['tPiP', 0, 0.5, 5],
  ['tPiT', 0, 1, 6],
  ['tRamp', 0, 1, 5],
  ['tHoldP', 0, 0.5, 5],
  ['tEndP', 0, 0.5, 5],
  ['tYield', 0, 1, 7],
  ['tTotal', 0, 1, 7],
  ['piP', 0, 0.2, 6],
  ['piT', 0, 1, 6],
  ['ramp', 0, 1, 5],
  ['holdP', 0, 0.1, 7],
  ['endP', 0, 0.2, 6],
  ['beans', 10, 0.1, 8],
  ['grounds', 10, 0.1, 8],
  ['time', 0, 0.5, 8],
  ['out', 0, 0.1, 10],
  ['drop', 0, 0.5, 7],
  ['avgP', 0, 0.1, 7],
  ['avgF', 0, 0.1, 6],
  ['flag0', 0, 1, 6],
  ['flag1', 0, 1, 6],
  ['flag2', 0, 1, 6],
  ['level', 0, 1, 3],
  ['age', 0, 1, 6],
];
const TASTE1 = [
    ['overall', 1, 1, 3],
    ['balance', -2, 1, 3],
    ['body', -2, 1, 3],
    ['aroma', 1, 1, 3],
    ['spurt', 0, 1, 2],
  ],
  TASTE2 = [
    ['overall', 1, 1, 3],
    ['balance', -2, 0.5, 4],
    ['body', -2, 0.5, 4],
    ['bloom', 1, 1, 2],
    ['spurt', 0, 1, 2],
  ],
  TASTE = [
    ['overall', 1, 1, 3],
    ['sour', 0, 1, 3],
    ['sweet', 0, 1, 3],
    ['bitter', 0, 1, 3],
    ['body', -2, 0.5, 4],
    ['bloom', 1, 1, 2],
    ['spurt', 0, 1, 2],
  ];
const PAST = [
  ['example', 0, 1, 1],
  ['sameBean', 0, 1, 1],
  ['sameGrinder', 0, 1, 1],
  ['basket', 0, 1, 2],
  ['paper', 0, 1, 1],
  ['grind', 0, 0.05, 11],
  ['dose', 10, 0.1, 8],
  ['water', 80, 0.5, 6],
  ['preheat', 1, 1, 2],
  ['piT', 0, 1, 6],
  ['holdP', 0, 0.1, 7],
  ['time', 0, 0.5, 8],
  ['out', 0, 0.5, 8],
  ['flag0', 0, 1, 6],
];
const NP = 20,
  NF = 16,
  LAST = ['grind', 'dose', 'water', 'preheat', 'piP', 'piT', 'ramp', 'holdP', 'endP', 'yield'],
  SAY = {
    grind: ['분쇄도', ''],
    dose: ['도징', 'g'],
    water: ['물 온도', '℃'],
    preheat: ['예열', '단계'],
    piP: ['적시기 압력', '바'],
    piT: ['적시기 시간', '초'],
    ramp: ['가압 시간', '초'],
    holdP: ['유지 압력', '바'],
    endP: ['끝 압력', '바'],
    yield: ['추출량', 'g'],
  };

export const bin = (v, n) =>
  Math.max(0, Math.min(2 ** n - 1, Math.round(v)))
    .toString(2)
    .padStart(n, '0');
export const pick = (o, spec) =>
  spec
    .map(([k, lo, st, n]) => {
      const v = o[k];
      return n === 1 ? (v ? '1' : '0') : v == null || !isFinite(v) ? bin(0, n) : bin(Math.max(1, 1 + (v - lo) / st), n);
    })
    .join('');
export const words = (t, room) => {
  let s = '',
    n = 0;
  for (const c of t) {
    const u = c.codePointAt(0),
      b =
        u >= 0xac00 && u <= 0xd7a3
          ? '1' + bin(u - 0xac00, 14)
          : c === ' ' || c === '\n'
            ? '00'
            : u < 128
              ? '010' + bin(u, 7)
              : u < 65536
                ? '011' + bin(u, 16)
                : '';
    if (!b) continue;
    if (n >= WORDS || 5 + s.length + b.length > room) break;
    s += b;
    n++;
  }
  return n ? bin(n, 5) + s : '';
};
export class Reader {
  constructor(s) {
    this.s = s;
    this.i = 0;
  }
  int(n) {
    if (this.i + n > this.s.length) throw new Error('short');
    const v = parseInt(this.s.slice(this.i, (this.i += n)), 2);
    return v;
  }
  get(spec) {
    const o = {};
    for (const [k, lo, st, n] of spec) {
      const v = this.int(n);
      o[k] = n === 1 ? !!v : v ? Math.round((lo + (v - 1) * st) * 100) / 100 : null;
    }
    return o;
  }
  words() {
    let t = '';
    for (let n = this.int(5); n > 0; n--)
      t += this.int(1)
        ? String.fromCharCode(0xac00 + this.int(14))
        : !this.int(1)
          ? ' '
          : this.int(1)
            ? String.fromCharCode(this.int(16))
            : String.fromCharCode(this.int(7));
    return t;
  }
}
const sum = s => {
  let h = 7;
  for (const c of s) h = (h * 31 + (c === '1' ? 5 : 2)) % 251;
  return h;
};
export const idx = (list, id) => {
  const i = list.indexOf(id);
  return i < 0 ? 2 : i;
};

// 비트를 주소에 실을 글자로. head: 무엇이 실렸는지(a- 에스프레소, d- 핸드드립). 끝의 여덟 비트로 잘리지 않았는지 본다
export const pack = (head, b) => {
  let n = BigInt('0b1' + b + bin(sum(b), 8)),
    t = '';
  while (n) {
    t = AL[Number(n % 62n)] + t;
    n /= 62n;
  }
  return '#' + head + t;
};
export const unpack = (head, hash) => {
  const h = String(hash || '');
  if (!h.startsWith('#' + head) || !/^[0-9A-Za-z]+$/.test(h.slice(head.length + 1))) return null;
  let n = 0n;
  for (const c of h.slice(head.length + 1)) n = n * 62n + BigInt(AL.indexOf(c));
  const all = n.toString(2).slice(1),
    b = all.slice(0, -8);
  return sum(b) === parseInt(all.slice(-8), 2) ? b : null;
};
// 느낀 향을 센 것부터 다섯 개까지 [순서, 세기], 봉투에 적힌 컵노트 다섯 개까지
export const feltOf = T =>
  [...(T.notes || [])]
    .map(n => [nameIndex(n), (T.lv || {})[n] || 0])
    .filter(x => x[0] >= 0)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 5);
export const cupIdx = bean =>
  [
    ...new Set(
      cupOf(bean)
        .map(nameIndex)
        .filter(i => i >= 0),
    ),
  ].slice(0, 5);
export const listBits = (l, f) => (l.length ? bin(l.length, 3) + l.map(f).join('') : '');
// 꼭 필요한 것 뒤에, 자리가 남는 만큼 차례로 더 담는다
export const fill = (b, add, tail = '') => {
  add.forEach((f, i) => {
    const room = ROOM - 8 - tail.length - b.length - (add.length - i),
      x = f(room) || '';
    b += x && x.length <= room ? '1' + x : '0';
  });
  return b + tail;
};

const tasteOf = s => ({ ...s.taste, ...tones(s.taste), body: (s.taste || {}).body, bloom: bloom(s.taste) });
function shotOf(s, bean, grinder) {
  const a = analyze(s),
    d = measure(s) || {},
    m = s.measured || {},
    u = s.setup,
    r = s.recipe,
    fl = a.flags || [],
    lv = LEVELS.indexOf(bean && bean.level),
    age = bean ? ageAt(bean, s.at) : null;
  return {
    example: s.example || s.demo,
    grinder: idx(GRINDERS, u.grinderId),
    step: grinder && grinder.step,
    up: grinder && grinder.finer === 'up',
    basket: idx(BASKETS, u.basketId),
    paper: u.paper,
    grind: u.grind,
    dose: aimed(u),
    water: u.water,
    preheat: u.preheat,
    tPiP: r.piP,
    tPiT: r.piT,
    tRamp: r.ramp,
    tHoldP: r.holdP,
    tEndP: r.endP,
    tYield: r.yield,
    tTotal: r.total,
    piP: d.piP,
    piT: d.piT,
    ramp: d.ramp,
    holdP: d.holdP,
    endP: d.endP,
    beans: m.beans,
    grounds: m.grounds,
    time: s.endT,
    out: s.finalW,
    drop: a.firstDrop,
    avgP: a.avgP,
    avgF: a.avgF,
    flag0: fl[0],
    flag1: fl[1],
    flag2: fl[2],
    level: lv < 0 ? null : lv,
    age: age >= 0 ? age : null,
  };
}
// 꼭 필요한 것부터 담고, 자리가 모자라면 뒤에서부터 뺀다
// last: 이 샷에 이미 드린 제안 [항목, 값]. 이어서 묻는 질문에만 싣는다
export function encode({ focus: s, shots, bean, grinder, last }, q) {
  if (!s) return null;
  const T = s.taste || {},
    kind = ASKS.indexOf(q);
  let b =
    bin(VER, 2) +
    pick(shotOf(s, bean, grinder), SHOT) +
    pick(tasteOf(s), TASTE) +
    FEELS.map(n => (feelOf(T).includes(n) ? '1' : '0')).join('') +
    bin(kind < 0 ? 7 : kind, 3);
  if (kind < 0) b += words(q.trim(), 480);
  const li = last && kind !== 0 ? LAST.indexOf(last[0]) : -1,
    tail = li < 0 ? '' : '1' + bin(li, 4) + bin(last[1] * 10, 11);
  const old = shots
    .filter(x => x !== s && x.at < s.at)
    .slice(0, 3)
    .map(x => {
      const a = analyze(x),
        d = measure(x) || {},
        u = x.setup;
      return (
        pick(
          {
            example: x.example || x.demo,
            sameBean: u.beanId === s.setup.beanId,
            sameGrinder: u.grinderId === s.setup.grinderId,
            basket: idx(BASKETS, u.basketId),
            paper: u.paper,
            grind: u.grind,
            dose: u.dose,
            water: u.water,
            preheat: u.preheat,
            piT: d.piT ?? x.recipe.piT,
            holdP: d.holdP ?? x.recipe.holdP,
            time: x.endT,
            out: x.finalW,
            flag0: a.flags[0],
          },
          PAST,
        ) + pick(tasteOf(x), TASTE)
      );
    });
  const line = (k, n, st) =>
    s.data[k].some(x => x != null)
      ? Array.from({ length: n }, (_, i) => bin(1 + (at(s.data, k, (s.endT * (i + 0.5)) / n) ?? 0) / st, 5)).join('')
      : '';
  // 이번에 느낀 향과 세기, 봉투에 적힌 컵노트. 센 것부터 다섯 개까지
  const felt = feltOf(T),
    cup = cupIdx(bean),
    memo = r => words((T.memo || '').trim(), r);
  const add = [
    r => listBits(felt.slice(0, Math.max(0, Math.floor((r - 3) / 9))), ([i, n]) => bin(i, 7) + bin(n, 2)),
    () => old[0],
    () => line('p', NP, 0.4),
    () => listBits(cup, i => bin(i, 7)),
    () => old[1],
    memo,
    () => old[2],
    () => line('f', NF, 0.2),
    r => words(bean && !bean.example ? bean.name : '', r),
  ];
  return pack(HEAD, fill(b, add, tail));
}
export function decode(hash) {
  try {
    const b = unpack(HEAD, hash);
    if (b == null) return null;
    const r = new Reader(b),
      ver = r.int(2);
    if (ver < 1 || ver > VER) return null; // 새로 고치지 않은 앱이 보낸 예전 형식도 읽는다
    const T = [, TASTE1, TASTE2, TASTE][ver],
      d = { ...r.get(SHOT), taste: r.get(T), past: [] };
    if (ver === 1) d.taste.notes = OLD_NOTES.filter(() => r.int(1));
    else {
      d.taste.feel = (ver === 2 ? FEELS2 : FEELS).filter(() => r.int(1));
      d.taste.notes = [];
    }
    const kind = r.int(3);
    d.q = ASKS[kind] || r.words().trim() || ASKS[0];
    d.main = kind === 0;
    const old = () => d.past.push({ ...r.get(PAST), taste: r.get(T) }),
      line = (k, n, st) => {
        d[k] = Array.from({ length: n }, () => Math.round((r.int(5) - 1) * st * 10) / 10);
      };
    const felt = () => {
        const lv = {};
        for (let n = r.int(3); n > 0; n--) {
          const x = NAMES[r.int(7)],
            v = r.int(2);
          if (x) {
            d.taste.notes.push(x);
            if (v) lv[x] = v;
          }
        }
        d.taste.lv = lv;
      },
      cup = () => {
        d.cup = Array.from({ length: r.int(3) }, () => NAMES[r.int(7)]).filter(Boolean);
      };
    [
      ...(ver === 1 ? [] : [felt]),
      old,
      () => line('p', NP, 0.4),
      ...(ver === 1 ? [] : [cup]),
      old,
      () => {
        d.taste.memo = r.words();
      },
      old,
      () => line('f', NF, 0.2),
      () => {
        d.bean = r.words();
      },
    ].forEach(f => {
      if (r.int(1)) f();
    });
    if (r.i < b.length && r.int(1)) {
      const k = LAST[r.int(4)],
        x = r.int(11) / 10;
      if (k) d.last = [k, x];
    }
    if (d.taste.notes.length) delete d.taste.bloom; // 향마다 세기가 있으면 따로 말하지 않는다
    return d;
  } catch {
    return null;
  }
}

const G = ['WPM 도무스', '코만단테 C40', '그라인더'],
  B = ['가변직경 18g', '보통 18g', '다른 18g 바스켓'];
const v = (x, u = '') => (x == null ? '기록 없음' : x + u);
const flags = d =>
  [d.flag0, d.flag1, d.flag2]
    .filter(x => x != null)
    .map(x => x + '초')
    .join(', ') || '없음';
// Claude에게 건네는 글
export function tell(d) {
  const grinder = G[d.grinder ?? 2],
    out = [
      `원두: ${[d.bean, d.level != null && LEVELS[d.level], d.age != null && `로스팅 후 ${d.age}일`, d.cup && `봉투에 적힌 컵노트 ${d.cup.join(', ')}`].filter(Boolean).join(', ') || '기록 없음'}`,
      `그라인더: ${grinder}, 한 단계 ${v(d.step)}, 숫자를 ${d.up ? '늘리면' : '줄이면'} 고와짐`,
      `\n지금 이야기하는 샷${d.example ? ' [예시]' : ''}: ${B[d.basket ?? 2]}${d.paper ? '+종이필터' : ''} · ${grinder} ${v(d.grind)}`,
      `  설정: 도징 ${v(d.dose, 'g')}, 물 ${v(d.water, '℃')}, 예열 ${v(d.preheat, '단계')}, 적시기 ${v(d.tPiP, '바')} ${v(d.tPiT, '초')}, 가압 ${v(d.tRamp, '초')}, 유지 ${v(d.tHoldP, '바')}, 끝 ${v(d.tEndP, '바')}, 목표 ${v(d.tYield, 'g')}/${v(d.tTotal, '초')}`,
    ];
  const did = [
    d.beans && `원두 ${d.beans}g`,
    d.grounds && `담긴 커피 ${d.grounds}g`,
    d.holdP != null && `적시기 ${v(d.piP, '바')} ${v(d.piT, '초')}, 가압 ${v(d.ramp, '초')}, 유지 ${d.holdP}바, 끝 ${v(d.endP, '바')}`,
  ]
    .filter(Boolean)
    .join(', ');
  if (did) out.push('  실제: ' + did);
  out.push(
    `  결과: ${v(d.time, '초')}, ${v(d.out, 'g')}, 첫 방울 ${v(d.drop, '초')}, 평균 압력 ${v(d.avgP, '바')}, 평균 유량 ${v(d.avgF, 'g/초')}, 유량 급증 ${flags(d)}`,
    `  맛: ${tasteLine(d.taste).join(', ') || '기록 없음'}${d.taste.memo ? `, 메모 앞부분 "${d.taste.memo}"` : ''}`,
  );
  if (d.last)
    out.push(`  이 샷에 앞서 드린 제안: ${SAY[d.last[0]][0]} ${d.last[1]}${SAY[d.last[0]][1]}. 이번 질문은 그 답을 들은 뒤에 이어서 묻는 것`);
  for (const [k, name, u] of [
    ['p', '압력', '바'],
    ['f', '유량', 'g/초'],
  ])
    if (d[k] && d.time) out.push(`  ${name}(${u}), ${Math.round((d.time / d[k].length) * 10) / 10}초 간격: ${d[k].join(' ')}`);
  out.push(
    d.past.length ? '\n이전 샷(최신순):' : '\n이전 샷: 없음',
    ...d.past.map(
      (x, i) =>
        `${i + 1}번 전${x.example ? ' [예시]' : ''}${x.sameBean ? '' : ' (다른 원두)'}${x.sameGrinder ? '' : ' (다른 그라인더)'}: ${B[x.basket ?? 2]}${x.paper ? '+종이필터' : ''} · 분쇄 ${v(x.grind)}, ${v(x.dose, 'g')}→${v(x.out, 'g')}, ${v(x.time, '초')}, 물 ${v(x.water, '℃')}, 예열 ${v(x.preheat)}, 적시기 ${v(x.piT, '초')}, 유지 ${v(x.holdP, '바')}, 유량 급증 ${x.flag0 != null ? x.flag0 + '초' : '없음'} · 맛: ${tasteLine(x.taste).join(', ') || '기록 없음'}`,
    ),
  );
  return `<추출_데이터>\n${out.join('\n')}\n</추출_데이터>`;
}
