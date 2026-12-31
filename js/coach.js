// 추출 곡선 분석과 "다음 샷에 한 가지만" 제안
import { bloom, clash, feels, lean, told, tones } from './taste.js';
export const RECIPES = [
  { id: 'base', name: '내 기본 (6바 유지)', piP: 2, piT: 8, ramp: 4, holdP: 6, endP: 6, total: 28, yield: 42 },
  { id: 'fruit', name: '과일향 강조 (서서히 감압)', piP: 2, piT: 10, ramp: 4, holdP: 6, endP: 4, total: 33, yield: 45 },
  { id: 'calm', name: '채널링 줄이기 (천천히 가압)', piP: 1.5, piT: 10, ramp: 7, holdP: 6, endP: 5.5, total: 34, yield: 42 },
];
const r1 = x => Math.round(x * 10) / 10,
  r2 = x => Math.round(x * 100) / 100;

export function guideP(r, t) {
  if (t < 0) return 0;
  if (t < 1) return r.piP * t;
  if (t < r.piT) return r.piP;
  if (t < r.piT + r.ramp) return r.piP + ((r.holdP - r.piP) * (t - r.piT)) / r.ramp;
  const main = Math.max(1, r.total - r.piT - r.ramp),
    k = Math.min(1, (t - r.piT - r.ramp) / main);
  return r.holdP + (r.endP - r.holdP) * k;
}
// 실제로 누른 압력 곡선에서 적시기, 가압, 유지, 끝 압력을 읽어 낸다. 압력 기록이 없으면 null
const mid = a => {
  const b = [...a].sort((x, y) => x - y);
  return b.length ? b[b.length >> 1] : null;
};
export function measure({ data: { t, p }, endT, finalW }) {
  const ix = t.map((_, i) => i).filter(i => p[i] != null && t[i] <= endT);
  if (ix.length < 20) return null;
  const top = Math.max(...ix.map(i => p[i]));
  if (top < 2) return null;
  const holdP = mid(ix.filter(i => p[i] >= top * 0.85).map(i => p[i])),
    full = ix.find(i => p[i] >= holdP * 0.92),
    half = ix.find(i => p[i] >= holdP * 0.6);
  const soak = ix.filter(i => t[i] >= 1 && t[i] <= t[half] - 1).map(i => p[i]),
    piP = t[half] >= 4 && soak.length > 4 ? mid(soak) : 0;
  let from = ix[0];
  if (piP)
    for (const i of ix) {
      if (i >= half) break;
      if (p[i] <= piP + (holdP - piP) * 0.12) from = i;
    }
  // 레버를 놓아 압력이 빠르게 떨어지기 직전의 압력
  let rel = ix[ix.length - 1];
  while (rel > full && !(p[rel] >= holdP * 0.45)) rel--;
  const last = ix.filter(i => i >= full && t[i] >= t[rel] - 2.5 && t[i] <= t[rel] - 0.6).map(i => p[i]);
  return {
    piP: r1(piP),
    piT: piP ? Math.round(t[from]) : 0,
    ramp: Math.max(1, Math.round(t[full] - (piP ? t[from] : 0))),
    holdP: r1(holdP),
    endP: r1(mid(last) ?? holdP),
    total: Math.round(endT),
    ...(finalW != null ? { yield: Math.round(finalW) } : {}),
  };
}
export function phase(r, t) {
  return t < r.piT ? 'pi' : t < r.piT + r.ramp ? 'ramp' : 'hold';
}

const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

export function analyze(shot) {
  const { t, p, f, w } = shot.data,
    end = shot.endT,
    r = shot.recipe,
    n = t.length;
  const has = a => a.some(x => x != null);
  const out = {
    total: end,
    yield: shot.finalW,
    ratio: shot.finalW && shot.setup.dose ? shot.finalW / shot.setup.dose : null,
    hasP: has(p),
    hasW: has(w),
    flags: [],
  };
  const cut = r.piP + (r.holdP - r.piP) * 0.5;
  let main = -1;
  for (let i = 0; i < n; i++)
    if (p[i] != null && p[i] >= cut) {
      main = i;
      break;
    }
  out.pi = main >= 0 ? t[main] : null;
  const w0 = (out.hasP && mid(w.filter((x, i) => x != null && t[i] <= 1.5))) || 0,
    drop = w.findIndex((x, i) => x != null && x - w0 >= 0.5 && !(w[i + 1] - w0 < 0.5)); // 0에서 시작하지 않았거나 잠깐 흔들린 것은 세지 않는다
  out.firstDrop = drop >= 0 ? t[drop] : null;
  if (main >= 0) {
    const idx = t.map((_, i) => i).filter(i => i >= main && t[i] <= end - 0.5);
    out.avgP = mean(idx.map(i => p[i]).filter(x => x != null));
    out.peakP = Math.max(...p.filter(x => x != null));
    const dev = t
      .map((_, i) => i)
      .filter(i => t[i] > 1 && t[i] < end - 1 && p[i] != null)
      .map(i => Math.abs(p[i] - guideP(r, t[i])));
    out.dev = mean(dev);
  }
  if (out.firstDrop != null && out.yield) out.avgF = out.yield / Math.max(1, end - out.firstDrop);
  // 압력이 오른 것보다 유량이 훨씬 많이 갑자기 뛰어 그대로 이어지면 물길(채널)이 생겼을 가능성이 있다. 컵에 손이 닿은 것은 잠깐이면 가라앉는다
  if (out.hasP && out.hasW && out.firstDrop != null) {
    const span = (a, i, x, y) => {
      const l = [];
      let k = i;
      if (x < 0) while (k > 0 && t[k - 1] >= t[i] + x) k--;
      for (; k < n && t[k] <= t[i] + y; k++) if (a[k] != null && t[k] >= t[i] + x) l.push(a[k]);
      return l;
    };
    let last = -9;
    for (let i = 0; i < n; i++) {
      if (t[i] < out.firstDrop + 4 || t[i] > end - 1.5 || t[i] - last < 4) continue;
      let j = i;
      while (j > 0 && t[i] - t[j] < 1.5) j--;
      if (f[i] == null || f[j] == null || p[i] == null || p[i] < 2 || f[i] - f[j] < 0.7 || f[i] < f[j] * 1.35) continue;
      const was = mid(span(f, i, -4, -1)),
        then = mid(span(f, i, 0.5, 1.8)),
        p0 = mid(span(p, i, -5, -2)),
        p1 = mid(span(p, i, -0.5, 0.8)); // 유량은 압력보다 1초쯤 늦게 따라온다
      if (!(was >= 0.3 && p0 >= 2 && p1 <= p0 * 1.6) || then == null) continue; // 쉬었다가 다시 누르거나 한창 압력을 올리는 중이면 유량이 뛰는 것이 당연하다
      const due = was * Math.max(1, p1 / p0);
      if (then - due >= 0.5 && then >= due * 1.25) {
        out.flags.push(r1(t[i]));
        last = t[i];
      }
    }
  }
  return out;
}

export const sameCombo = (a, b) =>
  a.setup.beanId === b.setup.beanId && a.setup.basketId === b.setup.basketId && a.setup.grinderId === b.setup.grinderId;
// 시면서 쓴 것은 물이 한쪽으로만 지나간 표시다. 물총이 안 보였어도 고르지 않게 추출된 것으로 본다
export const channeled = s =>
  clash(s.taste) ||
  !!(s.taste && s.taste.spurt === 2) ||
  (s.taste && s.taste.spurt === 1 && analyze(s).flags.length > 0) ||
  (!(s.taste && s.taste.spurt === 0) && analyze(s).flags.length > 1);

const FIELDS = [
  ['분쇄도', s => s.setup.grind],
  ['도징', s => s.setup.dose, 'g'],
  ['물 온도', s => s.setup.water, '℃'],
  ['예열', s => s.setup.preheat, '단계'],
  ['종이필터', s => (s.setup.paper ? '사용' : '없음')],
  ['적시기', s => s.recipe.piT, '초'],
  ['가압 시간', s => s.recipe.ramp, '초'],
  ['유지 압력', s => s.recipe.holdP, '바'],
  ['목표 추출량', s => s.recipe.yield, 'g'],
];
export function diff(prev, cur) {
  if (!prev) return [];
  const moved = ([n, g]) => (n === '도징' ? Math.abs(g(prev) - g(cur)) >= 0.3 : String(g(prev)) !== String(g(cur))); // 저울로 잰 0.1g 차이는 바꾼 것이 아니다
  // 둘 다 압력 기록이 있으면 설정이 아니라 실제로 한 추출을 견준다
  const A = measure(prev),
    B = measure(cur);
  if (A && B) {
    const did = [
      ['적시기', 'piT', '초', 2],
      ['가압 시간', 'ramp', '초', 2],
      ['유지 압력', 'holdP', '바', 0.5],
      ['끝 압력', 'endP', '바', 0.8],
      ['추출량', 'yield', 'g', 2],
    ];
    return [
      ...FIELDS.slice(0, 5)
        .filter(moved)
        .map(([n, g, u = '']) => `${n} ${g(prev)}${u} → ${g(cur)}${u}`),
      ...did
        .filter(([, k, , min]) => A[k] != null && B[k] != null && Math.abs(A[k] - B[k]) >= min)
        .map(([n, k, u]) => `${n} ${A[k]}${u} → ${B[k]}${u}`),
    ];
  }
  return FIELDS.filter(moved).map(([n, g, u = '']) => `${n} ${g(prev)}${u} → ${g(cur)}${u}`);
}

// 목표로 한 도징. dose는 저울로 잰 무게일 수 있다
export const aimed = u => u.aim ?? u.dose;
// history: 같은 원두·바스켓·그라인더로 이 샷보다 먼저 내린 샷, 최신순
export function advise(shot, history, grinder) {
  const a = analyze(shot),
    T = shot.taste || {},
    s = { ...shot.setup, dose: aimed(shot.setup) },
    r = shot.recipe;
  const step = (grinder && grinder.step) || 1,
    down = !grinder || grinder.finer !== 'up';
  const move = d => r2(Math.max(0, s.grind + d)),
    finer = move(down ? -step : step),
    coarser = move(down ? step : -step);
  const sec = Math.round(a.total),
    fast = a.total < r.total - 3,
    slow = a.total > r.total + 5;
  const G = (to, dir, why) => ({ title: `분쇄도만 한 단계 ${dir}`, detail: `${s.grind} → ${to}`, why, apply: { setup: { grind: to } } });
  const wait = { wait: true, title: '맛을 기록하면 다음 샷을 제안해요', why: '총점과 거슬린 맛만 눌러도 돼요.' };
  if (!told(T) && T.overall == null && T.spurt == null && !(T.feel || []).length) return wait;
  // 신맛과 쓴맛을 고르지 않았거나 딱 좋다고 했어도, 떫거나 탄 맛은 많이 녹은 쪽, 풋내는 덜 녹은 쪽으로 본다
  const off = lean(T),
    side = off || (feels(shot, '떫음', '탄맛') ? 1 : feels(shot, '풋내') ? -1 : off),
    flat = tones(T).sweet === 0,
    thin = T.body || (T.body == null && feels(shot, '밋밋함') ? -1 : T.body);

  const prev = history[0],
    pt = prev && prev.taste;
  if (T.overall >= 4 && T.spurt !== 2 && !clash(T))
    return {
      good: true,
      title: '그대로 한 번 더 내려 보세요',
      detail: `분쇄도 ${s.grind} · ${s.dose}g → ${Math.round(shot.finalW || r.yield)}g · ${sec}초`,
      why: '같은 조건으로 같은 맛이 나오면 이 원두의 기준 레시피로 삼아도 좋아요.',
      apply: {},
    };

  if (channeled(shot)) {
    let c = 0;
    for (const h of history) {
      if (channeled(h)) c++;
      else break;
    }
    const link = off < 0 ? ' 물이 한쪽 길로만 빠지면 나머지 커피가 덜 추출돼서, 지금 느낀 신맛도 여기서 왔을 수 있어요.' : '';
    if (c === 0)
      return {
        title: '분쇄도는 그대로, 퍽 준비만 바꾸기',
        detail: 'WDT를 바닥까지 넣어 작은 원으로 20초, 마지막에 표면만 고르게',
        why: '물총이 있을 때 분쇄도를 바꾸면 원인을 찾기 어려워요.' + link,
        apply: { note: 'WDT 바닥까지 20초' },
      };
    if (c === 1 && r.ramp < 9)
      return {
        title: '압력을 더 천천히 올리기',
        detail: `가압 시간 ${r.ramp}초 → ${Math.min(9, r.ramp + 2)}초`,
        why: '연속으로 물총이 나왔어요. 퍽이 충분히 젖은 뒤 천천히 누르면 약한 곳이 뚫릴 가능성이 줄어요.' + link,
        apply: { recipe: { ramp: Math.min(9, r.ramp + 2), total: r.total + 2 } },
      };
    if (slow || c % 2 === 1)
      return G(coarser, '굵게', '퍽 준비를 바꾸고 천천히 눌러도 물총이 계속돼요. 너무 곱게 갈아 물이 고르게 못 지나가는 경우일 수 있어요.' + link);
    return {
      title: '도징량만 0.5g 줄이기',
      detail: `${s.dose}g → ${r1(s.dose - 0.5)}g`,
      why: '퍽 위 공간이 좁으면 물이 고르게 퍼지기 어려워요.' + link,
      apply: { setup: { dose: r1(s.dose - 0.5) } },
    };
  }

  if (pt && pt.overall != null && T.overall != null && pt.overall - T.overall >= 1 && prev.setup.grind !== s.grind)
    return {
      title: '직전 분쇄도로 되돌리기',
      detail: `${s.grind} → ${prev.setup.grind}`,
      why: `분쇄도를 바꾼 뒤 총점이 ${pt.overall}점에서 ${T.overall}점으로 내려갔어요.`,
      apply: { setup: { grind: prev.setup.grind } },
    };

  // 어떤 맛이었는지 고르지 않았으면 시간이 목표와 크게 다를 때만 제안한다
  if (side == null && thin == null && !flat)
    return fast
      ? G(finer, '곱게', `${sec}초로 목표(${r.total}초)보다 빨리 끝났어요.`)
      : slow
        ? G(coarser, '굵게', `${sec}초로 목표(${r.total}초)보다 오래 걸렸어요.`)
        : wait;

  if (side < 0) {
    if (fast) return G(finer, '곱게', `${sec}초로 목표(${r.total}초)보다 빨리 끝났어요. 물이 커피 성분을 충분히 녹이지 못해 시게 느껴질 수 있어요.`);
    if (s.water < 98)
      return {
        title: '물 온도만 올리기',
        detail: `${s.water}℃ → ${Math.min(98, s.water + 2)}℃`,
        why: '추출 시간은 괜찮아요. 약하게 볶은 원두일수록 뜨거운 물에서 단맛과 과일향이 잘 나오고, 붓는 동안에도 온도가 떨어져요.',
        apply: { setup: { water: Math.min(98, s.water + 2) } },
      };
    if (s.preheat < 3)
      return {
        title: '예열을 3단계로 올리기',
        detail: `${s.preheat}단계 → 3단계`,
        why: '추출 헤드가 차가우면 끓는 물을 부어도 온도가 빨리 떨어져요.',
        apply: { setup: { preheat: 3 } },
      };
    if (r.yield / s.dose < 2.6)
      return {
        title: '추출량만 4g 늘리기',
        detail: `${r.yield}g → ${r.yield + 4}g`,
        why: '시간과 온도가 괜찮은데도 시다면, 조금 더 뽑아 뒷부분의 단맛을 더해 균형을 맞춰요.',
        apply: { recipe: { yield: r.yield + 4, total: r.total + 2 } },
      };
    return G(finer, '곱게', '온도와 추출량은 이미 충분해요. 조금 더 곱게 갈아 성분을 더 녹여 보세요.');
  }
  if (side > 0) {
    if (slow) return G(coarser, '굵게', `${sec}초로 목표(${r.total}초)보다 오래 걸렸어요. 과하게 추출되면 쓰고 떫어져요.`);
    if (r.yield / s.dose > 2.3)
      return {
        title: '추출량만 4g 줄이기',
        detail: `${r.yield}g → ${r.yield - 4}g`,
        why: '쓴맛은 추출 뒷부분에 많이 나와요.',
        apply: { recipe: { yield: r.yield - 4, total: Math.max(20, r.total - 2) } },
      };
    if (s.water > 88)
      return {
        title: '물 온도만 낮추기',
        detail: `${s.water}℃ → ${Math.max(88, s.water - 2)}℃`,
        why: '시간과 추출량은 괜찮으니 온도를 조금 낮춰 쓴맛을 줄여요.',
        apply: { setup: { water: Math.max(88, s.water - 2) } },
      };
    return G(coarser, '굵게', '온도와 추출량을 이미 낮췄으니 분쇄도를 조금 풀어 보세요.');
  }
  if (thin < 0)
    return fast
      ? G(finer, '곱게', '맛 균형은 좋은데 묽고 빨리 나왔어요.')
      : {
          title: '추출량만 4g 줄이기',
          detail: `${r.yield}g → ${r.yield - 4}g`,
          why: '맛 균형은 좋으니 물만 줄여 진하게 만들어요.',
          apply: { recipe: { yield: r.yield - 4 } },
        };
  // 시거나 쓰지 않은데 달지 않다. 진하면 단맛이 가려지고 덜 녹으면 나오지 않으니, 더 녹이면서 풀어 준다
  if (flat && fast) return G(finer, '곱게', `${sec}초로 목표(${r.total}초)보다 빨리 끝났어요. 조금 더 녹이면 단맛이 나올 수 있어요.`);
  if (flat && r.yield / s.dose < 2.6)
    return {
      title: '추출량만 4g 늘리기',
      detail: `${r.yield}g → ${r.yield + 4}g`,
      why: '거슬리는 맛은 없는데 달지 않았어요. 조금 더 뽑아 풀어 주면 진한 맛에 가렸던 단맛이 느껴질 수 있어요.',
      apply: { recipe: { yield: r.yield + 4 } },
    };
  if (thin > 0)
    return {
      title: '추출량만 4g 늘리기',
      detail: `${r.yield}g → ${r.yield + 4}g`,
      why: '맛 균형은 좋으니 조금 풀어 주면 향이 더 잘 느껴져요.',
      apply: { recipe: { yield: r.yield + 4 } },
    };
  const dull = bloom(T) != null ? bloom(T) <= 1 : T.overall != null && T.overall <= 3;
  if (dull && r.endP >= r.holdP)
    return {
      dull,
      title: '후반에 압력을 서서히 풀기',
      detail: `끝 압력 ${r.endP}바 → 4바`,
      why: '균형은 잡혔는데 향이 약해요. 뒤로 갈수록 압력을 낮추면 유량이 급해지지 않아 향이 또렷해질 수 있어요.',
      apply: { recipe: { endP: 4 } },
    };
  if (dull && r.yield / s.dose < 2.6)
    return {
      dull,
      title: '추출량만 4g 늘리기',
      detail: `${r.yield}g → ${r.yield + 4}g`,
      why: '균형은 잡혔는데 향이 약해요. 조금 더 풀면 향이 또렷해질 수 있어요.',
      apply: { recipe: { yield: r.yield + 4 } },
    };
  return { title: '같은 조건으로 한 번 더', why: '뚜렷하게 고칠 점이 없어요. 한 번 더 내려 같은 맛인지 확인해 보세요.', apply: {} };
}

// 시연·예시 샷을 만드는 간단한 모형 (실측이 아님)
export function simulator(recipe, { seed = 1, k = 1, channelAt = 0, rough = 0.12 } = {}) {
  let x = seed * 9301 + 7,
    t = 0,
    p = 0,
    sat = 0,
    f = 0,
    w = 0,
    res = 3.3 * k,
    off = false,
    amp = 1,
    drift = 0;
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  return dt => {
    t += dt;
    if (w >= recipe.yield - 1.6) off = true;
    drift = drift * 0.93 + rnd() * rough;
    const goal = off ? 0 : Math.max(0, guideP(recipe, t) + drift);
    p += (goal - p) * Math.min(1, dt * (off ? 4 : 3));
    sat += p * dt;
    if (sat > 15) res = Math.max(2.3 * k, res - 0.045 * dt);
    if (channelAt && t > channelAt) amp = Math.min(1.75, amp + dt * 1.1);
    const target = sat > 15 ? (p / res) * amp : 0;
    f += (target - f) * Math.min(1, dt * 1.6);
    w += f * dt;
    return { t, p: Math.max(0, p), f: Math.max(0, f), w };
  };
}
export function simShot(recipe, opt) {
  const step = simulator(recipe, opt),
    d = { t: [], p: [], f: [], w: [] };
  let end = 0,
    last;
  for (let i = 0; i < 700; i++) {
    last = step(0.1);
    if (!end && last.t > 8 && last.p < 0.5) end = last.t;
    if (i % 2 === 0) {
      d.t.push(r1(last.t));
      d.p.push(r2(last.p));
      d.f.push(r2(last.f));
      d.w.push(r1(last.w));
    }
    if (end && last.t > end + 3) break;
  }
  return { data: d, endT: r1(end || last.t), finalW: r1(last.w) };
}
