// 추출 양상을 읽는다. 적시기, 압력, 흐름, 마무리를 목표와 견주고, 가장 눈에 띄는 것 하나를 한 문장으로 말한다
import { analyze, measure } from './coach.js';
import { clash, feels, lean, told } from './taste.js';

const r1 = x => Math.round(x * 10) / 10,
  mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null),
  EVEN = '처음부터 끝까지 고르게 흘렀어요';
// 레버를 다 누른 뒤부터 풀기 전까지, 곧은 선에서 얼마나 벗어나며 흔들렸나(바)
export function sway({ t, p }, from, to, least = 12) {
  const l = t.map((x, i) => [x, p[i]]).filter(([x, y]) => y != null && x >= from && x <= to);
  if (l.length < least) return 0;
  const mx = mean(l.map(a => a[0])),
    my = mean(l.map(a => a[1])),
    k = l.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / (l.reduce((s, [x]) => s + (x - mx) ** 2, 0) || 1);
  return mean(l.map(([x, y]) => Math.abs(y - my - k * (x - mx))));
}
// 추출 네 줄. x는 잰 값(piP, piT, ramp, holdP, endP, drop, avgF, flag0, out, time)과 목표(t로 시작), 누르는 힘이 흔들렸는지(wave)
// 이름은 코치 창이 주소에서 꺼낸 것(code.js)과 같다. 그래서 앱과 코치 창이 같은 표를 보여 준다
export function flow(x) {
  const end = x.time,
    rows = [],
    add = (k, v, say, off = false) => rows.push({ k, v, say, off });
  const fast = end < x.tTotal - 3,
    slow = end > x.tTotal + 5,
    gap = Math.round(Math.abs(Math.round(end) - x.tTotal)), // 화면에 적힌 초에서 빼 본 값과 맞게
    burst = x.flag0 == null ? null : Math.round(x.flag0),
    out = x.out == null ? null : x.out - x.tYield,
    wave = !!x.wave;
  let short = false,
    early = false,
    press = 0;
  if (x.holdP != null) {
    const lag = x.piT - x.tPiT;
    early = x.drop != null && x.piT > 4 && x.drop < x.piT - 3;
    short = x.tPiT > 0 && lag <= -3;
    add(
      '적시기',
      x.piT ? `${r1(x.piP)}바 ${x.piT}초` : '없음',
      early
        ? `${Math.round(x.drop)}초에 벌써 방울이 나옴`
        : x.tPiT > 0 && Math.abs(lag) >= 3
          ? `목표보다 ${Math.abs(lag)}초 ${lag < 0 ? '짧음' : '김'}`
          : '목표대로',
      early || (x.tPiT > 0 && Math.abs(lag) >= 3),
    );
    press = x.holdP - x.tHoldP;
    add(
      '압력',
      Math.abs(x.endP - x.holdP) >= 0.5 ? `${r1(x.holdP)}→${r1(x.endP)}바` : `${r1(x.holdP)}바`,
      wave
        ? '누르는 힘이 흔들림'
        : Math.abs(press) >= 0.8
          ? `목표보다 ${r1(Math.abs(press))}바 ${press < 0 ? '낮음' : '높음'}`
          : x.wave == null
            ? '목표대로'
            : '고르게 유지',
      wave || Math.abs(press) >= 0.8,
    );
  }
  if (x.avgF != null)
    add(
      '흐름',
      `${r1(x.avgF)}g/초`,
      burst != null ? `${burst}초에 갑자기 빨라짐` : fast ? '빠른 편' : slow ? '느린 편' : '고르게 이어짐',
      burst != null || fast || slow,
    );
  const wide = out != null && Math.abs(out) >= 3;
  add(
    '마무리',
    [out == null ? '' : `${r1(x.out)}g`, `${Math.round(end)}초`].filter(Boolean).join(' · '),
    [wide && `${Math.round(Math.abs(out))}g ${out < 0 ? '적게' : '많이'}`, (fast || slow) && `${gap}초 ${fast ? '빨리' : '늦게'}`]
      .filter(Boolean)
      .join(', ') || '목표대로',
    wide || fast || slow,
  );
  return { rows, fast, slow, gap, burst, out, wave, short, early, press, wide };
}
// 코치 창이 받은 기록에서. 곡선은 점 스무 개로 줄어 있어 흔들림은 크게 보일 때만 말하고, 안 보인다고 고르다고 하지 않는다
export function flowSent(d) {
  if (d.time == null || d.tTotal == null || d.tYield == null) return [];
  const t = d.p && d.p.map((_, i) => (d.time * (i + 0.5)) / d.p.length),
    wave = t && d.holdP != null ? sway({ t, p: d.p }, d.piT + d.ramp + 1, d.time - 2.5, 6) >= 0.45 || null : null;
  return flow({ ...d, wave }).rows;
}
// 돌려주는 값: { say: 한 문장, tie: 맛과 이어지는 말, rows: [{ k, v, say, off }] }. 압력도 무게도 없는 샷이면 null
export function readShot(s) {
  const a = analyze(s),
    d = measure(s),
    r = s.recipe;
  if (!a.hasP && !a.hasW) return null;
  const { rows, fast, slow, gap, burst, out, wave, short, early, press, wide } = flow({
    ...d,
    tPiT: r.piT,
    tHoldP: r.holdP,
    tYield: r.yield,
    tTotal: r.total,
    drop: a.firstDrop,
    avgF: a.avgF,
    flag0: a.flags[0],
    out: s.finalW,
    time: s.endT,
    wave: d ? sway(s.data, d.piT + d.ramp + 1, s.endT - 2.5) >= 0.45 : null,
  });
  const say =
    burst != null
      ? `${burst}초부터 물이 한쪽으로 몰렸을 수 있어요`
      : fast
        ? `목표보다 ${gap}초 빨리 흘렀어요`
        : slow
          ? `목표보다 ${gap}초 오래 걸렸어요`
          : wave
            ? '누르는 압력이 흔들렸어요'
            : short
              ? '적시는 시간이 짧았어요'
              : Math.abs(press) >= 0.8
                ? `압력이 목표보다 ${press < 0 ? '낮았어요' : '높았어요'}`
                : wide
                  ? `목표보다 ${out < 0 ? '적게' : '많이'} 나왔어요`
                  : early
                    ? '적시는 동안 벌써 방울이 떨어졌어요'
                    : EVEN;
  return { say, tie: tie(s, { burst, fast, slow, wave, short, even: say === EVEN }), rows };
}
// 저장한 맛이 추출에서 왔을지. 어디까지나 짐작이라 그렇게 말한다
function tie(s, { burst, fast, slow, wave, short, even }) {
  const T = s.taste || {},
    off = lean(T),
    sour = off < 0 || (!off && feels(s, '풋내')),
    bitter = off > 0 || (!off && feels(s, '떫음', '탄맛'));
  if (!told(T) && T.overall == null && !(T.feel || []).length) return '';
  if (clash(T))
    return burst != null || wave
      ? '시면서 쓴 맛은 물이 고르게 지나지 못한 추출과 맞아요.'
      : '곡선은 고른데 시면서 썼다면 퍽 안쪽이 고르지 않았을 수 있어요.';
  if (sour)
    return burst != null
      ? '나머지 커피가 덜 녹아 신맛이 남았을 수 있어요.'
      : fast
        ? '빨리 지나가 덜 녹은 신맛으로 보여요.'
        : short
          ? '덜 젖은 채로 눌러 신맛이 남았을 수 있어요.'
          : slow
            ? '시간은 충분했으니 신맛은 물 온도 쪽일 수 있어요.'
            : even
              ? '흐름은 좋았으니 신맛은 물 온도나 추출량 쪽일 수 있어요.'
              : '';
  if (bitter)
    return slow
      ? '오래 걸려 쓴맛까지 녹아 나왔을 수 있어요.'
      : burst != null
        ? '물이 몰린 자리가 많이 녹아 썼을 수 있어요.'
        : even
          ? '흐름은 좋았으니 쓴맛은 추출량이나 물 온도 쪽일 수 있어요.'
          : '';
  return T.overall >= 4 && even ? '흐름과 맛이 모두 좋았어요. 이 추출을 기준으로 삼아도 좋아요.' : '';
}
