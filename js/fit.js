// 원두의 특성에서 시작값을 정한다. 화면을 모르는 순수한 계산.
// 물과 예열과 비율은 플레어와 로스터들이 배전도마다 권하는 범위에서, 압력 곡선은 평소 쓰는 6바 곡선(적시기 7~10초, 25~30초)에서 잡은 어림값이다.
// 첫 잔의 맛을 적으면 plan.js가 여기서 한 가지씩 고쳐 나간다
export const LEVELS = ['약배전', '중약배전', '중배전', '중강배전', '강배전'];
// [물 ℃, 예열 단계, 비율, 적시기 초, 가압 초, 끝 압력, 전체 초]
const BASE = [
  [96, 3, 2.5, 10, 5, 6, 32],
  [94, 3, 2.33, 8, 4, 6, 28],
  [92, 2, 2.2, 8, 4, 6, 28],
  [90, 2, 2, 6, 4, 5, 26],
  [88, 1, 2, 5, 4, 5, 25],
];
export const levelOf = b => {
  const i = LEVELS.indexOf((b || {}).level);
  return i < 0 ? 1 : i;
};
// 이름에 적힌 가공 방식. 발효를 거친 것은 내추럴이라고 함께 적혀 있어도 발효로 본다
const KINDS = [
  ['무산소', /무산소|아나에어로빅|애너로빅|언에어로빅|anaerobic|카보닉|매서레이션|carbonic|macerat|발효|ferment|이스트|yeast|인퓨즈드|infused/i],
  ['허니', /허니|honey|펄프드|pulped/i],
  ['내추럴', /내추럴|네추럴|natural/i],
  ['워시드', /워시드|washed|수세/i],
];
export const processOf = b => {
  const t = b ? `${b.name || ''} ${b.title || ''}` : '';
  return (KINDS.find(k => k[1].test(t)) || [''])[0];
};
// 가공 때문에 분쇄도를 몇 단계 굵게 잡는지
export const loosen = b => +(processOf(b) === '무산소');

export function fit(b, dose = 18) {
  const i = levelOf(b),
    kind = processOf(b),
    [w, preheat, ratio, piT, ramp, end, total] = BASE[i],
    cool = { 내추럴: 1, 무산소: 2 }[kind] || 0,
    endP = Math.min(end, { 내추럴: 5, 무산소: 4.5 }[kind] || 9);
  const why = {
    grind: loosen(b)
      ? '무산소는 맛이 빨리 우러나 조금 굵게'
      : ['단단한 원두라 곱게', '맛있던 샷에 가까운 눈금', '중약배전보다 조금 굵게', '잘 우러나 굵게', '잘 우러나 굵게'][i],
    water: cool
      ? `${kind}은 잘 우러나 ${cool}℃ 낮게`.replace('무산소은', '무산소는')
      : ['덜 익은 신맛이 남지 않게 뜨겁게', '평소 온도', '쓴맛이 나지 않게 조금 낮게', '쓴맛이 나지 않게 낮게', '쓴맛이 나지 않게 낮게'][i],
    yield: ['단맛이 다 나오게 길게', '평소 비율', '진하기를 지키게 조금 짧게', '쓴맛이 나오기 전에', '쓴맛이 나오기 전에'][i],
    pi: ['속까지 젖도록 길게', '골고루 젖는 시간', '골고루 젖는 시간', '빨리 젖어 짧게', '빨리 젖어 짧게'][i],
    hold:
      endP < 6
        ? ['내추럴', '무산소'].includes(kind)
          ? '끝에 나오는 텁텁한 맛을 줄이게 서서히'
          : '끝의 쓴맛을 줄이게 서서히'
        : '평소 압력 그대로 끝까지',
  };
  return {
    label: [LEVELS[i], kind].filter(Boolean).join(' · '),
    water: w - cool,
    preheat,
    why,
    recipe: { id: 'fit', name: '원두 기준', piP: 2, piT, ramp, holdP: 6, endP, total, yield: Math.round(dose * ratio) },
  };
}
