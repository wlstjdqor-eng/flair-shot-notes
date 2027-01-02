// 몇 주 쓴 것처럼 원두와 샷을 채운다. 화면 사진과 시험에 쓰는 지어낸 기록이다. 앱의 페이지 안에서 돈다
module.exports = async () => {
  const st = await import('./js/store.js'),
    co = await import('./js/coach.js'),
    d = st.db,
    day = 864e5,
    now = Date.now();
  const beans = [
    ['k1', '에티오피아 알로 타미루 파피초 미니 74158 내추럴', '커넥츠커피', '중약배전', 12, '딸기, 자두, 꿀'],
    ['k2', '콜롬비아 엘 파라이소 리치 더블 애너로빅', '모모스커피', '약배전', 20, '리치, 장미'],
    ['k3', '에티오피아 예가체프 첼베사 워시드', '프릳츠', '중약배전', 33, '레몬, 자스민'],
    ['k4', '올드독 블렌드', '프릳츠', '중배전', 26, '초콜릿, 견과'],
    ['k5', '케냐 키린야가 AA', '테라로사', '중약배전', 48, '자몽, 토마토'],
    ['k6', '과테말라 우에우에테낭고', '', '중배전', 70, '캐러멜'],
  ];
  d.beans = beans.map(([id, name, roaster, level, ago, cup]) => ({
    id,
    name,
    roaster,
    level,
    roast: st.localDate(now - ago * day),
    cup,
    ...(id === 'k6' ? { done: true } : {}),
  }));
  d.setup.beanId = 'k1';
  const mk = (i, ago, bean, basket, grind, k, taste, o = {}) => ({
    id: 's' + i,
    at: Math.round(now - ago * day),
    setup: { beanId: bean, basketId: basket, grinderId: 'domus', grind, dose: 18, water: o.water || 94, preheat: 3, paper: false },
    recipe: { ...co.RECIPES[0] },
    ...co.simShot(co.RECIPES[0], { seed: i * 3 + 1, k, channelAt: o.ch || 0 }),
    taste: { notes: [], memo: '', ...taste },
    measured: { beans: 18.2, grounds: 17.9, pf: 520, pfName: '포터필터 1', glass: 160, cup: '흰 데미타세' },
  });
  const T = (overall, balance, spurt = 0, notes = []) => ({
    overall,
    sour: Math.max(1, 1 - balance),
    sweet: Math.max(0, overall - 2),
    bitter: Math.max(1, 1 + balance),
    spurt,
    notes,
  });
  d.shots = [
    mk(1, 0.05, 'k1', 'flat', 4.6, 1.02, T(5, 0, 0, ['딸기', '꿀'])),
    mk(2, 0.1, 'k1', 'flat', 4.6, 1, T(4, 0)),
    mk(3, 0.9, 'k1', 'flat', 4.8, 0.95, T(3, -1)),
    mk(4, 1.1, 'k1', 'flat', 4.8, 0.9, T(3, -1, 1)),
    mk(5, 2.2, 'k1', 'flat', 5.0, 0.8, T(2, -2, 2, ['풋내']), { ch: 17 }),
    mk(6, 4, 'k2', 'convex', 5.2, 1, T(4, 0, 0, ['복숭아'])),
    mk(7, 4.1, 'k2', 'convex', 5.4, 0.9, T(3, -1)),
    mk(8, 6, 'k2', 'convex', 5.0, 1.15, T(3, 1)),
    mk(9, 9, 'k3', 'flat', 4.6, 1, T(4, 0)),
    mk(10, 9.2, 'k3', 'flat', 4.8, 0.95, T(3, -1)),
    mk(11, 12, 'k4', 'flat', 5.0, 1, T(4, 0, 0, ['초콜릿'])),
    mk(12, 13, 'k4', 'flat', 4.8, 1.1, T(3, 1)),
    mk(13, 30, 'k5', 'flat', 4.6, 1, {}),
    mk(14, 45, 'k6', 'flat', 4.8, 1, { overall: 3, balance: -1, body: 0.5, feel: ['단맛'] }), // 신맛과 쓴맛을 한 줄로 적던 예전 기록
  ];
  d.kit = {
    v: 2,
    pf: [
      { id: 'p1', name: '포터필터 1', basketId: 'flat', g: 502 },
      { id: 'p2', name: '포터필터 2', basketId: 'convex', g: 530 },
    ],
    cups: [
      { id: 'c0', name: '도징 컵', kind: 'dose', g: 82 },
      { id: 'c1', name: '흰 데미타세', kind: 'drink', g: 160 },
      { id: 'c2', name: '유리잔', kind: 'drink', g: 205 },
    ],
  };
  /* KEEP 새로 등록한 원두처럼 */ const kept = { k1: [200, 0], k2: [200, 0], k3: [500, 380], k4: [250, 0] };
  for (const b of d.beans)
    if (kept[b.id]) {
      b.care = true;
      b.size = kept[b.id][0];
      if (kept[b.id][1]) b.left = { g: kept[b.id][1], at: now - 9.5 * day };
    }
  const lv = [
    [0, { 딸기: 3, 꿀: 2 }, ['깔끔함', '긴 여운'], 1],
    [1, { 딸기: 2, 자두: 1 }, ['부드러움'], 0],
    [2, { 딸기: 1 }, [], -1],
    [3, { 딸기: 1 }, ['떫음'], -1],
    [4, {}, ['풋내'], -2],
  ];
  for (const [i, l, feel, body] of lv) Object.assign(d.shots[i].taste, { notes: Object.keys(l), lv: l, feel, body });
  const s = d.shots[2],
    base = { setup: { ...s.setup }, recipe: { ...s.recipe } };
  d.advice = [
    {
      id: 'a1',
      at: now - 0.88 * day,
      q: '이 샷 기록과 맛을 보고, 다음 샷에서 바꿀 한 가지를 알려 주세요.',
      text: '[결론] 흐름은 좋고 신맛만 조금 남음\n[까닭] 물이 조금 일찍 지나가 단맛이 덜 녹았을 수 있어요.\n[확인] 30초 안팎으로 늘고 신맛이 줄었는지\n[자세히] 28초에 42g으로 흐름은 좋았어요. 첫 방울이 9초로 조금 빨라서, 한 단계만 더 곱게 갈아 보면 단맛이 올라올 것 같아요. 맛과 이어지는 까닭은 짐작이에요.',
      title: '분쇄도 바꾸기',
      detail: '4.8 → 4.6',
      apply: { setup: { grind: 4.6 } },
      base,
    },
    {
      id: 'a2',
      at: now - 2.1 * day,
      q: '물총이 튀었어요',
      text: '17초쯤 유량이 갑자기 뛰었어요. WDT를 바닥까지 넣어 고르게 풀어 주세요.',
      title: '퍽 준비 바꾸기',
      detail: 'WDT 바닥까지 20초',
      apply: { note: 'WDT 바닥까지 20초' },
      base: { setup: { ...d.shots[4].setup }, recipe: { ...s.recipe } },
    },
  ];
  d.shots[1].planned = { title: '분쇄도 바꾸기', detail: '4.8 → 4.6', adviceId: 'a1' };
  d.chat = [
    { role: 'user', text: '물총이 튀었어요', shotId: 's5' },
    { role: 'assistant', text: d.advice[1].text, shotId: 's5', adviceId: 'a2' },
    { role: 'user', text: d.advice[0].q, shotId: 's3' },
    { role: 'assistant', text: d.advice[0].text, shotId: 's3', adviceId: 'a1' },
  ];
  d.shots[3].taste.memo = '끝맛이 떫고 왼쪽에서 물총이 튀었다. 탬핑이 기울었던 것 같다.';
  if (st.noteShots) st.noteShots(d);
  const how = await import('./js/plan.js');
  d.setup.beanId = '';
  d.plans = {};
  how.pick(d, 'k1');
  st.save();
};
