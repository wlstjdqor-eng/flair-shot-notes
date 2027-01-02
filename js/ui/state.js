// 여러 화면이 함께 보고 고치는 값. 화면 하나만 쓰는 값은 그 화면의 파일에 둔다
export const S = {
  // 보고 있는 것
  view: 'brew', // 지금 화면. brew 원두 고르기, plan 내리는 법, go 추출, drip과 dripplan과 dripgo는 핸드드립의 같은 세 화면, log 기록, shot 샷 하나, driplog와 dripshot은 핸드드립의 같은 두 화면, coach 코치, dripcoach 핸드드립 코치, gear 설정
  shotId: null, // 보고 있는 샷
  cursor: null, // 샷 그래프에서 짚은 시각(초)
  detail: null, // 샷 화면에 그려 둔 그래프
  openDeep: false, // 샷 화면의 "자세히"를 펼쳤는지
  // 추출
  got: {}, // 이번에 저울이 알아본 것 (원두, 커피, 포터필터, 컵)
  asked: 0, // 저울에 영점을 청한 때
  seenRank: 0, // 어디까지 온 것을 보고 화면을 넘겼는지
  seenPour: 0, // 원두 무게 재기에서 같은 것
  held: false, // -, + 단추를 길게 누르고 있는지
  dripping: false, // 핸드드립으로 물을 붓는 중인지
  // 기록
  filter: { bean: '', good: false }, // 거르기
  dripId: null, // 보고 있는 핸드드립
  dripFilter: { bean: '', ice: '' }, // 핸드드립 기록 거르기. ice: hot이나 ice
  picked: null, // 편집 중이면 고른 샷들
  most: 60, // 한 번에 보여 줄 샷 수
  rev: 0, // 기록이 바뀔 때마다 오른다. 0.1초마다 그리는 화면에서 같은 계산을 되풀이하지 않게 한다
  // 맛 평가
  moreFeel: false, // "아쉬운 점도"를 펼쳤는지
  // 작은 창
  over: false, // 창이 뒤로 갈 자리를 만들어 두었는지
  editing: null, // 창에서 고치는 동안의 원두. 저장하기 전까지는 기록에 닿지 않는다
  pour: null, // 받은 원두를 저울로 재는 동안
  typedG: false, // 그 무게를 손으로 적었는지
  // 코치
  talkId: null, // 이야기 나누는 샷
  talkDrip: null, // 코치에서 펼쳐 둔 핸드드립
  draft: '', // 묻다 만 글
  cupDraft: '', // 핸드드립에서 같은 것
  chatErr: '',
};
