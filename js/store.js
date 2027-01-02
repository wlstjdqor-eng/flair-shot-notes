// 이 기기 안에만 저장 (localStorage). 백업은 글자로 내보내고 다시 붙여 넣는다.
import { RECIPES, simShot } from './coach.js';
import { toRecord } from './ai.js';
import { ASKS } from './code.js';
import { freshStart } from './drip.js';
import { examples, newSizes, oldSizes } from './grind.js';
const KEY = 'flair-shot-notes-1',
  RAW = 'flair-shot-notes-raw';
const day = 864e5;
export const localDate = (ms = Date.now()) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function seed() {
  const s = {
    v: 1,
    scale: 11,
    settings: { beep: true, look: 'auto', auto: true, drip: 1.6, ghost: true },
    grinders: [
      { id: 'domus', name: 'WPM 도무스', step: 0.2, finer: 'down' },
      { id: 'c40', name: '코만단테 C40', step: 1, finer: 'down' },
    ],
    baskets: [
      { id: 'convex', name: '아이카페 가변직경 18g', convex: true },
      { id: 'flat', name: '일반 18g' },
    ],
    beans: [
      {
        id: 'ex-bean',
        name: '예시 블렌드',
        roaster: '',
        level: '중약배전',
        roast: localDate(Date.now() - 12 * day),
        size: 200,
        care: true,
        cup: '딸기, 꿀, 밀크초콜릿',
        example: true,
      },
    ],
    recipes: RECIPES.map(r => ({ ...r })),
    refs: {},
    shots: [],
    chat: [],
    advice: [],
  };
  s.setup = {
    beanId: 'ex-bean',
    basketId: 'flat',
    grinderId: 'domus',
    grind: 4.8,
    dose: 18,
    water: 94,
    preheat: 3,
    paper: false,
    recipe: { ...RECIPES[0] },
  };
  const mk = (ago, grind, sim, taste, water = 94) => ({
    id: 'ex-' + ago,
    at: Date.now() - ago * day,
    example: true,
    setup: { ...s.setup, recipe: undefined, grind, water },
    recipe: { ...RECIPES[0] },
    ...simShot(RECIPES[0], sim),
    taste,
  });
  s.shots = [
    mk(
      1,
      4.8,
      { seed: 5, k: 1.02 },
      {
        sour: 1,
        sweet: 2,
        bitter: 1,
        body: 0,
        overall: 4,
        spurt: 0,
        notes: ['딸기', '꿀'],
        lv: { 딸기: 2, 꿀: 1 },
        feel: ['깔끔함'],
        memo: '물을 94℃로 올렸더니 신맛이 줄고 단맛이 올라왔다.',
      },
    ),
    mk(
      2,
      4.8,
      { seed: 9, k: 1 },
      { sour: 2, sweet: 1, bitter: 1, body: 0, overall: 3, spurt: 0, notes: ['딸기'], lv: { 딸기: 1 }, feel: [], memo: '' },
      90,
    ),
    mk(
      3,
      5.2,
      { seed: 3, k: 0.8, channelAt: 17 },
      { sour: 3, sweet: 0, bitter: 1, body: -1, overall: 2, spurt: 2, notes: [], lv: {}, feel: ['풋내'], memo: '왼쪽에서 물총.' },
      90,
    ),
  ];
  return examples(s);
}
// 첫 버전은 도무스 눈금을 임시로 12, 한 단계를 1로 두었다. 직접 바꾼 값은 건드리지 않고 임시 값만 실제 눈금으로 옮긴다.
export function migrate(x) {
  if (!x.scale) toDialScale(x);
  if (x.scale < 2) toFlatBasket(x);
  if (x.scale < 3) toDegrees(x);
  if (x.scale < 4) toAdviceList(x);
  if (x.scale < 5) toShotNotes(x);
  if (x.scale < 6) toFeels(x);
  if (x.scale < 8) {
    freshStart(x);
    x.scale = 8;
  }
  if (x.scale < 9) {
    examples(x);
    x.scale = 9;
  }
  if (x.scale < 10) {
    oldSizes(x);
    x.scale = 10;
  }
  if (x.scale < 11) {
    newSizes(x);
    x.scale = 11;
  }
  return x;
}
// 코치의 답을 그 샷에도 적어 둔다(s.coach, 최신순). 대화를 지우거나 오래된 말이 밀려나도 기록에서 볼 수 있다. 여러 번 불러도 같은 답은 한 번만 적는다
const note = (s, n) => {
  const l = s.coach || [],
    was = l.find(y => y.text === n.text);
  if (was) {
    if (n.q && !was.q) was.q = n.q;
  } else if (n.text) s.coach = [n, ...l].sort((a, b) => b.at - a.at).slice(0, 10);
};
export function noteShots(x) {
  let q = null; // 바로 앞의 질문
  for (const m of x.chat || []) {
    if (m.role === 'user') {
      q = m.text;
      continue;
    }
    const s = x.shots.find(y => y.id === m.shotId),
      a = (x.advice || []).find(y => y.id === m.adviceId);
    if (!s || q === ASKS[5]) continue; // 앞으로의 계획은 샷 하나의 이야기가 아니다
    note(s, {
      at: m.at ?? (a ? a.at : s.at),
      text: m.text,
      ...(q && { q }),
      ...(m.keep && { keep: true }),
      ...(a ? { title: a.title, detail: a.detail } : {}),
    });
  }
}
// 예전에 받은 답을 샷에 옮긴다. 대화를 지워 코치 내역에만 남은 것은 그때 설정이 똑같은 샷을 찾아 붙인다
function toShotNotes(x) {
  noteShots(x);
  const KEYS = ['beanId', 'basketId', 'grinderId', 'grind', 'dose', 'water', 'preheat'];
  for (const a of x.advice || []) {
    if (a.q === ASKS[5] || x.shots.some(s => (s.coach || []).some(n => n.text === a.text))) continue;
    const s = x.shots.filter(s => s.at <= a.at && KEYS.every(k => s.setup[k] === a.base.setup[k])).sort((a, b) => b.at - a.at)[0];
    if (s) note(s, { at: a.at, text: a.text, title: a.title, detail: a.detail });
  }
  x.scale = 5;
}
// 향과 함께 적던 떫음, 풋내, 탄맛을 마신 뒤의 느낌으로 옮긴다
function toFeels(x) {
  const off = ['떫음', '풋내', '탄맛'];
  for (const { taste: T } of x.shots)
    if (T && T.notes) {
      const f = T.notes.filter(n => off.includes(n));
      if (f.length) {
        T.feel = [...new Set([...(T.feel || []), ...f])];
        T.notes = T.notes.filter(n => !off.includes(n));
      }
    }
  x.scale = 6;
}
// 대화 속 제안을 코치 내역으로 옮긴다
function toAdviceList(x) {
  x.advice = [];
  (x.chat || []).forEach((m, i) => {
    const s = m.change && x.shots.find(y => y.id === m.shotId);
    if (!s) return;
    const a = toRecord(uid() + i, s.at, (x.chat[i - 1] || {}).text || '', m, s);
    if (a) {
      m.adviceId = a.id;
      x.advice.unshift(a);
    }
  });
  x.scale = 4;
}
// 물을 말로 고르던 때의 기록을 대략의 온도로 옮긴다(추정치)
function toDegrees(x) {
  for (const s of [x.setup, ...x.shots.map(s => s.setup)]) if (typeof s.water !== 'number') s.water = { boil: 98, rest: 94, cool: 90 }[s.water] ?? 94;
  x.chat = x.chat || [];
  if (x.setup.changed) x.setup.changed = null;
  x.scale = 3;
}
// 4.8은 일반 바스켓 값이었다. 손대지 않은 기본 설정과 예시만 일반 바스켓으로 옮긴다.
function toFlatBasket(x) {
  const move = s => {
      if (s.basketId === 'convex') {
        s.basketId = 'flat';
        s.paper = false;
      }
    },
    su = x.setup;
  if (su.grinderId === 'domus' && su.grind === 4.8) move(su);
  for (const s of x.shots.filter(s => s.example || s.demo)) {
    for (const k of Object.keys(x.refs || {}))
      if (x.refs[k] === s.id) {
        delete x.refs[k];
        x.refs[s.setup.beanId + '|flat'] = s.id;
      }
    move(s.setup);
  }
  x.scale = 2;
}
function toDialScale(x) {
  const g = (x.grinders || []).find(y => y.id === 'domus'),
    fix = s => {
      if (s.grinderId === 'domus') s.grind = { 12: 4.8, 13: 5.2 }[s.grind] ?? s.grind;
    };
  if (g && g.step === 1) g.step = 0.2;
  fix(x.setup);
  x.shots.filter(s => s.example || s.demo).forEach(s => fix(s.setup));
  if (x.setup.changed) x.setup.changed = null;
  x.scale = 1;
}
export let db;
let last = null; // 이 화면이 마지막으로 읽거나 쓴 내용
// 다른 탭에서 답을 받아 저장했는지
export const changed = () => {
  try {
    const x = localStorage.getItem(KEY);
    return x != null && x !== last;
  } catch {
    return false;
  }
};
export const peek = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
};
export let broken = false; // 저장된 내용을 읽지 못해 새로 시작했다
export function load() {
  db = null;
  try {
    last = localStorage.getItem(KEY);
  } catch {
    last = null;
  }
  try {
    const x = JSON.parse(last);
    if (x && x.v === 1) db = migrate(x);
  } catch {
    /* 읽을 수 없는 내용 */
  }
  if (!db) {
    broken = !!last;
    if (last)
      try {
        localStorage.setItem(KEY + '-broken', last);
      } catch {
        /* 자리가 없다 */
      }
    db = seed();
  } // 되살릴 수 있게 따로 남겨 둔다
  return db;
}
// 잘 저장되면 true, 자리가 모자라 오래된 곡선을 간단히 줄여 저장했으면 'thin', 못 했으면 false
export function save() {
  const put = () => {
    try {
      const x = JSON.stringify(db);
      localStorage.setItem(KEY, x);
      last = x;
      return true;
    } catch {
      return false;
    }
  };
  return put() || (dropRaw() && put()) || (thin() && put() ? 'thin' : false);
}
// 마지막 몇 번의 저울과 압력계 신호(trace.js). 기록과 따로 두고, 자리가 모자라면 이것부터 지운다
export const raws = () => {
  try {
    const x = JSON.parse(localStorage.getItem(RAW));
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
};
export const keepRaw = x => {
  if (x)
    try {
      localStorage.setItem(RAW, JSON.stringify([x, ...raws().filter(y => y.id !== x.id)].slice(0, 4)));
    } catch {
      /* 자리가 없다 */
    }
};
const dropRaw = () => {
  try {
    const had = localStorage.getItem(RAW) != null;
    localStorage.removeItem(RAW);
    return had;
  } catch {
    return false;
  }
};
// 최근 30개는 그대로 두고, 그보다 오래된 샷의 곡선은 네 점에 하나만 남긴다
function thin() {
  const late = l => [...l].sort((a, b) => b.at - a.at).slice(30),
    old = [...late(db.shots), ...late(db.drips || [])].filter(s => s.data.t.length > 60);
  for (const { data: d } of old) {
    const n = d.t.length;
    for (const k of Object.keys(d)) d[k] = d[k].filter((_, i) => i % 4 === 0 || i === n - 1);
  }
  return old.length > 0;
}
// raw: 저울과 압력계 신호까지 담을지. 불러올 때는 쓰지 않는다
export const dump = raw => JSON.stringify(raw ? { ...db, raw: raws() } : db);
export function restore(text) {
  const { raw, ...x } = JSON.parse(text) || {};
  if (x.v !== 1 || !Array.isArray(x.shots) || !Array.isArray(x.beans) || !x.setup || !x.settings) throw new Error('bad');
  const was = db;
  db = migrate(x);
  if (save()) return true;
  db = was;
  return false;
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
