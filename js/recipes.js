// 핸드드립 레시피 모음. 하리오 V60 02 스위치로 내릴 수 있는 것만 둔다. 화면을 모르는 자료와 순수한 계산.
// 레시피를 더하거나 고칠 때는 이 파일의 RECIPES만 고치면 된다. 고르는 창, 내리는 법, 추출 안내, 코치가 모두 여기서 읽는다.
//   id, name, who      이름과 만든 사람. id는 기록에 남으니 바꾸지 않는다. 코치 창 주소에 순서로 실리니 새 것은 맨 끝에 더한다
//   dose, pour, water  원두 g, 물 g, 물 온도 ℃
//   clicks, grind      코만단테 C40 클릭, 공개된 자료의 말. guess: 클릭이 공개되지 않아 비슷한 굵기의 레시피에서 어림한 것
//   ref                공개된 값이 겨냥한 배전도(LEVELS의 차례, 없으면 1 중약배전). 다른 배전도에는 여기서 옮겨 맞춘다
//   roast              어울리는 배전도 [가장 약한 것, 가장 강한 것]
//   acid, sweet, body, clear  강조되는 맛 0~4. 공개된 맛 설명에서 어림했다
//   say                한 줄 소개. tip: 잘 안 될 때. from: 숫자를 확인한 곳. bypass: 다 내린 뒤 컵에 더하는 뜨거운 물(원두의 몇 배)
//   ice                아이스 레시피면 얼음 g. 서버에 먼저 담는다. late: 다 내린 뒤에 넣는다
//   end                다 내려오는 때(초)
//   steps              붓는 차례마다 { at 초, to 그때까지 부은 물 g, sw 스위치(open 열고, close 닫고. 바뀔 때만), shape 붓는 모양, rate 빠르기 g/초, high 높이, hint 한마디, then [[붓기 시작한 뒤 초, 할 일]] }
// shape: spread 고루 적시기, spiral 나선형, inward 바깥에서 안으로, center 가운데만, ring 가운데에서 작은 원. high: low 낮게, mid 보통, high 높게
// 할 일: open, close 스위치 · swirl 드리퍼 돌리기 · stir 젓기 · cool 주전자 물 식히기
import { levelOf, processOf } from './fit.js';
import { NAMES, WHEEL, cupOf, nameIndex } from './taste.js';

// 평소 내리던 방식. 물은 원두의 몇 배(soak)로 뜸을 들이고 똑같이 나눠 붓는다
const OWN = [
  { id: 'two', name: '뜸 + 두 번', soak: 2.5, wait: 40, n: 2, gap: 45, end: 165 },
  { id: 'three', name: '뜸 + 세 번', soak: 2.5, wait: 40, n: 3, gap: 35, end: 180 },
];
const ABOUT = {
  two: { who: '평소 방식', acid: 2, sweet: 2, body: 2, clear: 3, roast: [0, 3], say: '닫고 뜸을 들인 뒤 열고 두 번에 나눠 붓기' },
  three: { who: '평소 방식', acid: 2, sweet: 3, body: 3, clear: 2, roast: [0, 3], say: '한 번 더 나눠 부어 조금 더 진하게' },
};
export const RECIPES = [
  {
    id: 'five',
    name: '4:6 방식',
    who: '카스야 테츠',
    dose: 20,
    pour: 300,
    water: 92,
    clicks: 30,
    grind: '굵게',
    roast: [0, 3],
    acid: 2,
    sweet: 4,
    body: 2,
    clear: 3,
    say: '앞의 40%로 단맛과 산미를, 뒤의 60%로 진하기를 정하기',
    tip: '더 달게 하려면 첫 물을 줄이고, 더 산뜻하게 하려면 늘려요. 3:30이 넘으면 굵게.',
    from: 'Hario UK, Gota, Bee & Coffee',
    end: 210,
    steps: [
      { at: 0, to: 50, sw: 'open', shape: 'center', rate: 6, high: 'mid', hint: '가운데부터 커피가 다 젖게' },
      { at: 45, to: 120, shape: 'center', rate: 6, high: 'mid', hint: '앞의 물이 거의 빠진 뒤에' },
      { at: 90, to: 180, shape: 'center', rate: 6, high: 'mid' },
      { at: 135, to: 240, shape: 'center', rate: 6, high: 'mid' },
      { at: 180, to: 300, shape: 'center', rate: 6, high: 'mid' },
    ],
  },
  {
    id: 'devil',
    name: '데빌 스위치',
    who: '카스야 테츠',
    dose: 20,
    pour: 280,
    water: 90,
    clicks: 22,
    guess: true,
    grind: '중간보다 곱게',
    ref: 2,
    roast: [1, 4],
    acid: 1,
    sweet: 4,
    body: 3,
    clear: 2,
    say: '마지막 물을 70℃로 식혀 담가, 쓴맛 없이 단맛만',
    tip: '너무 진하면 다 내린 뒤 뜨거운 물을 조금 더해요.',
    from: 'Gota, Comori Coffee, Klaire',
    end: 180,
    steps: [
      { at: 0, to: 60, sw: 'open', shape: 'spiral', rate: 6, high: 'mid', hint: '가운데에서 바깥으로' },
      { at: 30, to: 120, shape: 'spiral', rate: 6, high: 'mid', then: [[14, 'cool']] },
      { at: 75, to: 280, sw: 'close', shape: 'inward', rate: 10, high: 'low', hint: '70℃ 물로', then: [[30, 'open']] },
    ],
  },
  {
    id: 'half',
    name: '반반 스위치',
    who: '커피 크로니클러',
    dose: 20,
    pour: 320,
    water: 93,
    clicks: 22,
    grind: '중간보다 곱게',
    roast: [0, 2],
    acid: 3,
    sweet: 3,
    body: 3,
    clear: 2,
    say: '반은 흘려 향을, 반은 담가 단맛과 무게감을',
    tip: '더 달게 하려면 0:25에 닫아요. 시거나 묽으면 곱게.',
    from: 'Coffee Chronicler, Bee & Coffee, Jean Galea',
    end: 180,
    steps: [
      { at: 0, to: 160, sw: 'open', shape: 'spiral', rate: 6, high: 'mid', hint: '가운데에서 밖으로, 다시 가운데로' },
      { at: 45, to: 320, sw: 'close', shape: 'spiral', rate: 6, high: 'mid', hint: '가루가 다 섞이게 고루', then: [[75, 'open']] },
    ],
  },
  {
    id: 'hoff',
    name: '한 잔 V60',
    who: '제임스 호프만',
    dose: 15,
    pour: 250,
    water: 100,
    clicks: 20,
    grind: '중간보다 곱게',
    ref: 0,
    roast: [0, 1],
    acid: 3,
    sweet: 3,
    body: 1,
    clear: 4,
    say: '50g씩 짧게 다섯 번, 뜨거운 물로 맑고 달게',
    tip: '3:00보다 훨씬 일찍 끝나거나 시면 곱게, 쓰거나 막히면 굵게.',
    from: 'AeroPrecipe, Bee & Coffee',
    end: 180,
    steps: [
      { at: 0, to: 50, sw: 'open', shape: 'spread', rate: 5, high: 'low', hint: '커피가 다 젖게 고루', then: [[10, 'swirl']] },
      { at: 45, to: 100, shape: 'spiral', rate: 4, high: 'low' },
      { at: 70, to: 150, shape: 'spiral', rate: 5, high: 'low' },
      { at: 90, to: 200, shape: 'spiral', rate: 5, high: 'low' },
      { at: 110, to: 250, shape: 'spiral', rate: 5, high: 'low', then: [[11, 'swirl']] },
    ],
  },
  {
    id: 'hedrick',
    name: '1-2-1',
    who: '랜스 헤드릭',
    dose: 18,
    pour: 306,
    water: 100,
    clicks: 26,
    grind: '중간쯤, 보통보다 굵게',
    ref: 0,
    roast: [0, 2],
    acid: 3,
    sweet: 3,
    body: 2,
    clear: 3,
    say: '2분 동안 길게 뜸 들이고 한 번에 다 붓기',
    tip: '마른 가루가 남지 않게 뜸에서 힘껏 돌리는 것이 핵심이에요.',
    from: 'Gota, Bee & Coffee(클릭 환산)',
    end: 230,
    steps: [
      { at: 0, to: 54, sw: 'open', shape: 'spread', rate: 6, high: 'low', hint: '커피가 다 젖게 고루', then: [[10, 'swirl']] },
      { at: 120, to: 306, shape: 'spiral', rate: 6, high: 'mid', hint: '끊지 말고 한 번에', then: [[45, 'swirl']] },
    ],
  },
  {
    id: 'rao',
    name: '라오 스핀',
    who: '스캇 라오',
    dose: 20,
    pour: 330,
    water: 97,
    clicks: 24,
    guess: true,
    grind: '중간보다 곱게',
    ref: 0,
    roast: [0, 1],
    acid: 2,
    sweet: 3,
    body: 2,
    clear: 3,
    say: '두 번에 크게 붓고 드리퍼를 돌려 고르게, 충분히 우려내기',
    tip: '두 번째 물은 앞의 물이 70%쯤 빠졌을 때 부어요. 때는 어림한 것이라 눈으로 보고 정해요.',
    from: 'Hario UK(스캇 라오 인터뷰), Gota',
    end: 240,
    steps: [
      { at: 0, to: 60, sw: 'open', shape: 'spread', rate: 6, high: 'low', hint: '가운데를 오목하게 판 뒤 고루', then: [[11, 'swirl']] },
      { at: 45, to: 200, shape: 'spiral', rate: 6, high: 'low', hint: '낮은 데서 곧게, 높이는 그대로', then: [[26, 'swirl']] },
      { at: 110, to: 330, shape: 'spiral', rate: 6, high: 'low', hint: '물이 70%쯤 빠졌으면', then: [[25, 'swirl']] },
    ],
  },
  {
    id: 'soak',
    name: '통째로 담그기',
    who: '쿠라스 교토',
    dose: 15,
    pour: 200,
    water: 92,
    clicks: 32,
    guess: true,
    grind: '중간',
    roast: [0, 4],
    acid: 1,
    sweet: 2,
    body: 4,
    clear: 1,
    say: '닫고 한 번에 부은 뒤 2분. 손을 타지 않는 가장 쉬운 방법',
    tip: '묽으면 원두를 늘리고, 텁텁하면 굵게.',
    from: 'Kurasu Kyoto',
    end: 180,
    steps: [{ at: 0, to: 200, sw: 'close', shape: 'spiral', rate: 6, high: 'low', hint: '가루가 다 잠기게 고루', then: [[120, 'open']] }],
  },
  {
    id: 'center',
    name: '센터푸어 1·5·5',
    who: '도하 커피',
    dose: 20,
    pour: 140,
    water: 92,
    clicks: 19,
    grind: '중간보다 굵게',
    ref: 0,
    roast: [0, 1],
    acid: 2,
    sweet: 3,
    body: 1,
    clear: 4,
    bypass: 5,
    say: '가운데에만 가늘게 부어 진하게 뽑고, 컵에서 물을 더하기',
    tip: '줄기가 굵어지면 가운데로만 물길이 나요. 2g/초를 지켜요.',
    from: 'Gota(Doha Coffee)',
    end: 192,
    steps: [
      { at: 0, to: 20, sw: 'open', shape: 'center', rate: 2, high: 'low', hint: '가운데에만 아주 가늘게' },
      { at: 30, to: 60, shape: 'center', rate: 2, high: 'low', hint: '가운데에만, 원을 그리지 않기' },
      { at: 90, to: 100, shape: 'center', rate: 2, high: 'low' },
      { at: 170, to: 140, shape: 'center', rate: 2, high: 'low' },
    ],
  },
  // 아이스. ice는 얼음 g
  {
    id: 'icefive',
    name: '아이스 4:6',
    who: '카스야 테츠',
    dose: 20,
    pour: 150,
    water: 92,
    ice: 80,
    clicks: 26,
    guess: true,
    grind: '중간',
    ref: 1,
    roast: [0, 3],
    acid: 2,
    sweet: 4,
    body: 2,
    clear: 3,
    say: '30g씩 다섯 번 진하게 내려 얼음에 바로 식히기',
    tip: '첫 물을 붓고 두 번째 물까지 가볍게 저어요. 다 내린 뒤 서버를 저어 얼음을 녹여요.',
    from: '카스야 테츠의 영상을 옮긴 글(heibonkun)',
    end: 180,
    steps: [
      { at: 0, to: 30, shape: 'center', rate: 5, high: 'mid', sw: 'open', hint: '커피가 다 젖게', then: [[7, 'stir']] },
      { at: 40, to: 60, shape: 'center', rate: 5, high: 'mid' },
      { at: 70, to: 90, shape: 'center', rate: 5, high: 'mid' },
      { at: 100, to: 120, shape: 'center', rate: 5, high: 'mid' },
      { at: 130, to: 150, shape: 'center', rate: 5, high: 'mid' },
    ],
  },
  {
    id: 'icehoff',
    name: '아이스 V60',
    who: '제임스 호프만',
    dose: 25,
    pour: 250,
    water: 100,
    ice: 165,
    clicks: 20,
    guess: true,
    grind: '중간보다 곱게',
    ref: 0,
    roast: [0, 2],
    acid: 3,
    sweet: 3,
    body: 2,
    clear: 4,
    say: '넉넉히 담아 뜨겁게 내리고 얼음에서 바로 식히기',
    tip: '두 잔 가까이 나와요. 한 잔이면 원두를 15g으로 줄이면 물과 얼음도 따라 줄어요.',
    from: 'Gota',
    end: 165,
    steps: [
      { at: 0, to: 50, shape: 'spread', rate: 5, high: 'low', sw: 'open', hint: '커피가 다 젖게 고루' },
      { at: 45, to: 150, shape: 'spiral', rate: 5, high: 'low' },
      { at: 90, to: 250, shape: 'spiral', rate: 5, high: 'low' },
    ],
  },
  {
    id: 'icehedrick',
    name: '나중에 얼음',
    who: '랜스 헤드릭',
    dose: 20,
    pour: 240,
    water: 95,
    ice: 60,
    late: true,
    clicks: 26,
    guess: true,
    grind: '중간보다 굵게',
    ref: 0,
    roast: [0, 1],
    acid: 4,
    sweet: 3,
    body: 2,
    clear: 3,
    say: '다 내린 뒤에 얼음을 넣어, 충분히 우려내고 향을 살리기',
    tip: '서버에 얼음을 미리 넣지 않아요. 다 내리고 얼음을 넣어 저은 뒤, 새 얼음에 따라요.',
    from: 'Gota',
    end: 160,
    steps: [
      { at: 0, to: 60, shape: 'spread', rate: 6, high: 'low', sw: 'open', hint: '커피가 다 젖게 고루' },
      { at: 60, to: 150, shape: 'spiral', rate: 6, high: 'mid' },
      { at: 105, to: 240, shape: 'spiral', rate: 6, high: 'mid', then: [[20, 'swirl']] },
    ],
  },
  {
    id: 'iceswitch',
    name: '스위치 급랭',
    who: '하리오 유럽',
    dose: 20,
    pour: 200,
    water: 98,
    ice: 150,
    clicks: 20,
    guess: true,
    grind: '중간보다 곱게',
    ref: 1,
    roast: [0, 2],
    acid: 3,
    sweet: 4,
    body: 3,
    clear: 2,
    say: '반은 흘려 산뜻하게, 반은 1분 담가 달게',
    tip: '묽으면 곱게, 쓰면 굵게. 다 내린 뒤 서버를 돌려 얼음을 녹여요.',
    from: 'Gota(하리오 유럽), Kaldi’s Coffee',
    end: 195,
    steps: [
      { at: 0, to: 50, shape: 'spiral', rate: 6, high: 'mid', sw: 'open', hint: '커피가 다 젖게', then: [[13, 'swirl']] },
      { at: 45, to: 100, shape: 'spiral', rate: 5, high: 'mid' },
      { at: 95, to: 200, shape: 'spiral', rate: 7, high: 'low', sw: 'close', hint: '가루가 다 섞이게 고루', then: [[55, 'open']] },
    ],
  },
  {
    id: 'icehario',
    name: '스위치 두 번',
    who: '하리오',
    dose: 20,
    pour: 180,
    water: 96,
    ice: 120,
    clicks: 21,
    guess: true,
    grind: '중간보다 곱게',
    ref: 1,
    roast: [0, 2],
    acid: 3,
    sweet: 3,
    body: 2,
    clear: 3,
    say: '잠깐 닫아 고루 적신 뒤 열고 한 번에',
    tip: '2:00보다 오래 걸리면 굵게.',
    from: 'Gota(하리오)',
    end: 120,
    steps: [
      { at: 0, to: 50, shape: 'spiral', rate: 6, high: 'mid', sw: 'close', hint: '커피가 다 잠기게', then: [[12, 'open']] },
      { at: 60, to: 180, shape: 'spiral', rate: 6, high: 'mid' },
    ],
  },
  {
    id: 'icekurasu',
    name: '쿠라스 아이스',
    who: '쿠라스 교토',
    dose: 15,
    pour: 140,
    water: 95,
    ice: 150,
    late: true,
    clicks: 24,
    guess: true,
    grind: '중간',
    ref: 0,
    roast: [0, 1],
    acid: 4,
    sweet: 2,
    body: 1,
    clear: 4,
    say: '40초 담가 뜸 들이고 한 번 더 부어 산뜻하게',
    tip: '묽으면 곱게, 텁텁하면 굵게. 볶은 지 오래된 원두는 20g까지 늘려요.',
    from: 'Kurasu Kyoto',
    end: 115,
    steps: [
      { at: 0, to: 40, shape: 'ring', rate: 4, high: 'low', sw: 'close', hint: '나선형으로 넓히지 않기' },
      { at: 40, to: 140, shape: 'ring', rate: 4, high: 'low', sw: 'open', hint: '천천히' },
    ],
  },
  {
    id: 'icelong',
    name: '8분 담그기',
    who: '바이브런트 커피',
    dose: 20,
    pour: 200,
    water: 99,
    ice: 150,
    clicks: 20,
    grind: '중간보다 곱게',
    ref: 0,
    roast: [0, 3],
    acid: 2,
    sweet: 4,
    body: 4,
    clear: 2,
    say: '닫고 한 번에 부어 8분. 손을 타지 않고 진하고 달게',
    tip: '다크 로스트는 물을 더 식혀요.',
    from: 'Vibrant Coffee Roasters',
    end: 540,
    steps: [
      {
        at: 0,
        to: 200,
        shape: 'spiral',
        rate: 12,
        high: 'high',
        sw: 'close',
        hint: '가루가 뒤섞이게 아주 빠르게',
        then: [
          [480, 'open'],
          [488, 'swirl'],
        ],
      },
    ],
  },
  {
    id: 'iceroca',
    name: '아이스 센터푸어',
    who: 'ROCA',
    dose: 20,
    pour: 180,
    water: 88,
    ice: 60,
    clicks: 22,
    guess: true,
    grind: '중간보다 곱게',
    ref: 1,
    roast: [0, 2],
    acid: 3,
    sweet: 3,
    body: 2,
    clear: 4,
    say: '낮은 온도로 가운데에만 짧게 네 번',
    tip: '세 번째부터는 두 번째 물이 찼던 높이를 넘기지 않아요.',
    from: 'Gota(ROCA Coffee Roasters)',
    end: 105,
    steps: [
      { at: 0, to: 40, shape: 'center', rate: 4, high: 'low', sw: 'open', hint: '가운데에만' },
      { at: 40, to: 90, shape: 'center', rate: 4, high: 'low' },
      { at: 65, to: 130, shape: 'center', rate: 4, high: 'low' },
      { at: 85, to: 180, shape: 'center', rate: 4, high: 'low' },
    ],
  },
];
export const ACTS = {
  open: ['스위치를 열어 주세요', '스위치 열기'],
  close: ['스위치를 닫아 주세요', '스위치 닫기'],
  swirl: ['드리퍼를 가볍게 돌려 주세요', '드리퍼 돌리기'],
  stir: ['가볍게 저어 주세요', '젓기'],
  cool: ['주전자에 찬물을 섞어 70℃로', '물을 70℃로 식히기'],
};
export const SHAPES = {
  spread: ['고루 적시기', '마른 곳이 없게 안에서 밖으로'],
  spiral: ['나선형', '가운데에서 밖으로, 다시 가운데로'],
  inward: ['바깥에서 안으로', '돌며 들어와 마지막은 가운데에'],
  ring: ['작은 원', '가운데에서 동전만 하게'],
  center: ['센터푸어', '움직이지 말고 가운데 한 점에'],
  swirl: ['돌리기', '드리퍼를 잡고 둥글게 몇 바퀴'],
};
export const HIGH = { low: '낮게', mid: '보통 높이', high: '높게' };

const r1000 = x => Math.round(x * 1000) / 1000;
// 저장하는 붓는 법. 물은 전체에서 차지하는 몫(to 0~1)으로 적어, 원두나 물의 양을 바꿔도 그대로 따라온다
// soak, wait, n, gap은 차례를 모르는 곳(코치, 견주기)에서 읽는 어림이다
export const sum = (way, k) => {
  const { steps: s } = way,
    n = s.length - 1;
  return { ...way, soak: r1000(s[0].to * k), wait: n ? s[1].at : 0, n, gap: n > 1 ? Math.round((s[n].at - s[1].at) / (n - 1)) : 0 };
};
const wayFrom = r =>
  sum(
    {
      id: r.id,
      name: r.name,
      end: r.end,
      steps: r.steps.map(({ at, to, sw, then }) => ({ at, to: r1000(to / r.pour), ...(sw && { sw }), ...(then && { then }) })),
    },
    r.pour / r.dose,
  );
// 붓는 법. 맨 앞이 처음 쓰는 것이다
export const WAYS = [...OWN, ...RECIPES.map(wayFrom)];
export const recipeOf = id => RECIPES.find(r => r.id === id) || null;
export const aboutWay = id => recipeOf(id) || (ABOUT[id] && { ...OWN.find(w => w.id === id), ...ABOUT[id] }) || null;
// 어느 레시피에서 온 것인지. 고쳐 쓴 것도 안다. 직접 정한 방식이면 ''
export const rootOf = way => way.id || way.from || '';
// 견줄 수 있는 것끼리. 공개된 레시피는 저마다, 나머지는 한데 묶는다
export const kin = way => (way.steps ? rootOf(way) : '');
export const waysFor = ice => WAYS.filter(w => !w.steps || !!recipeOf(w.id).ice === !!ice);
// 이 차례를 붓는 법(모양, 빠르기, 높이, 한마디). 직접 정한 방식은 뜸은 고루, 그 뒤는 나선형
export const pourOf = (way, i) => {
  const r = recipeOf(rootOf(way)),
    x = r && way.steps && r.steps[i];
  return {
    shape: i ? 'spiral' : 'spread',
    rate: 6,
    high: 'low',
    hint: i ? '' : '커피가 다 젖게 고루',
    ...(x && { shape: x.shape, rate: x.rate, high: x.high, hint: x.hint || '' }),
  };
};

// 공개된 값을 이 원두에 맞춘다. 약하게 볶을수록 뜨겁고 곱게. 가공이 강하면 물을 조금 식힌다
const HEAT = [1, 0, -2, -4, -6],
  TURN = [-1, 0, 1, 2, 3];
export function tuned(r, b) {
  const i = b ? levelOf(b) : (r.ref ?? 1),
    at = r.ref ?? 1,
    cool = { 내추럴: 1, 무산소: 2 }[processOf(b)] || 0;
  return { water: Math.min(99, r.water + HEAT[i] - HEAT[at] - cool), clicks: r.clicks + TURN[i] - TURN[at] };
}

// 이 원두의 컵노트가 어느 쪽인지. 갈래마다 살리고 싶은 맛
const SIDE = {
  베리: 'acid',
  시트러스: 'acid',
  과일: 'acid',
  열대과일: 'acid',
  꽃: 'clear',
  차: 'clear',
  달콤함: 'sweet',
  초콜릿: 'body',
  견과: 'body',
  향신료: 'body',
  고소함: 'body',
  발효: 'sweet',
};
const sideOf = note => {
  const n = NAMES[nameIndex(note)],
    f = WHEEL.find(([name, list]) => name === n || list.includes(n));
  return f ? SIDE[f[0]] : null;
};
const TASTE = { acid: '산미', sweet: '단맛', body: '무게감', clear: '깔끔함' };
// 이 레시피가 살리는 맛, 센 것부터 둘
export const stress = r =>
  ['clear', 'sweet', 'acid', 'body']
    .filter(k => r[k] >= 3)
    .sort((a, b) => r[b] - r[a])
    .slice(0, 2)
    .map(k => TASTE[k]);
const join = l => l.slice(0, 2).join(', ');
const LATE = ['약배전', '중약배전', '중배전', '중강배전', '강배전'];
// 이 원두에 얼마나 어울리는지와 그 까닭. 재어 본 것이 아니라 배전도, 가공, 컵노트에서 어림한 것이다
export function suit(r, b) {
  const lv = levelOf(b),
    kind = processOf(b),
    notes = cupOf(b).map(n => [n, sideOf(n)]),
    of = k => notes.filter(x => x[1] === k).map(x => x[0]),
    [lo, hi] = r.roast,
    off = lv < lo ? lo - lv : lv > hi ? lv - hi : 0;
  // 볶은 정도가 살리고 싶은 맛의 바탕이고, 컵노트와 가공이 거기에 더한다
  const want = { acid: [2, 1.5, 0.5, -0.5, -1][lv], clear: [1.5, 1.5, 1, 0, 0][lv], sweet: 1.5, body: [0, 0.5, 1, 1.5, 2][lv] };
  for (const [, k] of notes) if (k) want[k] += 1.5 / notes.length;
  if (kind === '워시드') want.clear += 0.7;
  if (kind === '내추럴' || kind === '허니') want.sweet += 0.7;
  if (kind === '무산소') ((want.sweet += 1), (want.clear += 0.3));
  const score = Object.keys(want).reduce((n, k) => n + want[k] * (r[k] - 2), 0) - off * 3 + (r.water < 92 && lv >= 2 ? 1.5 : 0),
    fruit = [...of('acid'), ...of('clear')],
    top = ['clear', 'acid', 'sweet', 'body'].sort((x, y) => r[y] * 2 + want[y] - r[x] * 2 - want[x])[0];
  const say = off
    ? lv > hi
      ? `${LATE[lv]}에는 쓴맛이 먼저 나올 수 있음`
      : `${LATE[lv]}에는 덜 우러날 수 있음`
    : top === 'body'
      ? of('body').length
        ? `${join(of('body'))} 쪽을 묵직하게`
        : '향보다 부드럽고 묵직한 쪽으로'
      : top === 'sweet'
        ? of('sweet').length
          ? `${join(of('sweet'))} 같은 단맛을 앞으로`
          : fruit.length
            ? `${join(fruit)}의 단맛을 앞으로`
            : '단맛을 앞으로'
        : fruit.length
          ? `${join(fruit)} 향을 또렷하게`
          : top === 'clear'
            ? '맑고 또렷하게'
            : '산뜻하게';
  return { score, off, say };
}
// 이 원두에 어울리는 순서. good: 앞의 셋, fit: 이 가운데 얼마나 어울리는지 0~1(선의 길이로 보인다)
export function ranked(b, ice) {
  const l = waysFor(ice)
    .map(w => ({ id: w.id, name: w.name, r: aboutWay(w.id) }))
    .map(x => ({ ...x, ...suit(x.r, b) }))
    .sort((x, y) => y.score - x.score);
  const hi = l[0].score,
    lo = l.at(-1).score;
  return l.map((x, i) => ({ ...x, good: !!b && i < 3 && !x.off, fit: b ? 0.15 + (0.85 * (x.score - lo)) / (hi - lo || 1) : 0 }));
}
