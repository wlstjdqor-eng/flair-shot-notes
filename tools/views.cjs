// 앱의 모든 모습. 사진(tools/look.mjs)과 글자 시험(test/ui/ink.cjs)이 함께 쓴다. 새 모습을 만들면 여기에도 더한다
// 이름: [주소, 할 일…]. 글자로 적은 일은 화면에서 누를 곳, 숫자는 기다릴 시간(초), 함수는 지어낸 기록 d를 열기 전에 고치는 일이다
const MENU = '#view-plan [data-act=bean-menu]:last-child',
  MORE = '#more>summary',
  RATE = '[data-act=edit-taste]',
  HAND = ['[data-act=alone]', '[data-act=seq-skip]', '[data-act=seq-skip]', '[data-act=arm]', '[data-act=start]'];
// 판매처와 장비를 등록하는 주소. tools/bean.mjs와 tools/gear.mjs로 만든 지어낸 것이다
const OLD =
    '#bean-eyJuIjoi7JeQ7Yuw7Jik7ZS87JWEIOyVjOuhnCDtg4Drr7jro6gg7YyM7ZS87LSIIOuvuOuLiCA3NDE1OCDrgrTstpTrn7QiLCJyIjoi7Luk64Sl7Lig7Luk7ZS8IiwibCI6IuykkeyVveuwsOyghCIsImMiOiLrlLjquLAsIOyekOuRkCwg6r-AIiwiZyI6WzIwMF0sInAiOlsyMTAwMF19',
  NEW =
    '#bean-eyJuIjoi6528IOyXkOyKpO2OmOuegOyCrCDsm4zsi5zrk5wiLCJ0Ijoi6rO87YWM66eQ6528IOudvCDsl5DsiqTtjpjrnoDsgqwg7JuM7Iuc65OcIiwiciI6Iu2FjOyKpO2KuCDroZzsiqTthLDrpqwiLCJsIjoi7KSR67Cw7KCEIiwiYyI6IuyCrOqzvCwg7LqQ65-s66mcIiwiZyI6WzIwMF0sInAiOlsxNzAwMF19',
  GRAIN =
    '#grain-eyJnIjoiYzQwIiwiYiI6IuyyvOuyoOyCrCIsInQiOjE3OTAwMDAwMDAwMDAsInIiOltbMjQsMTI3Niw5MjAsMTQ2MCwyMDAsIjAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDIwYjB5MW4yMTJiMmsyczJsMW0wajAzMDAwMDAwMDAwMCJdLFsyNCwxMzEyLDk1MiwxNTAwLDIwMCwiMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMTA1MG0xZDF5MmEyajJzMnExeDByMDUwMDAwMDAwMDAwIl0sWzI3LDEzNDgsOTg4LDE1NDAsMjAwLCIwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDIwYzEwMXEyNjJnMnEyczI2MTAwODAxMDAwMDAwMDAiXV19',
  KIT =
    '#gear-W3siayI6ImIiLCJuIjoi7ZSM66CI7Ja0NTgg6riw67O4IDE4ZyIsInMiOiLsp4DrpoQgNThtbSIsImwiOiJmbGF0In0seyJrIjoidCIsIm4iOiLtg6ztjbwiLCJzIjoiNTguNW1tIn1d';
const day = 864e5,
  taste = o => d => Object.assign(d.shots[0], o),
  asked = ago => d => d.chat.push({ role: 'user', text: '이 샷에서 바꿀 한 가지를 알려 주세요.', shotId: d.shots[0].id, at: Date.now() - ago }),
  said = (text, o) => d =>
    d.chat.push({ role: 'user', text: '맛있었어요', shotId: d.shots[0].id }, { role: 'assistant', text, shotId: d.shots[0].id, ...o }),
  none = d => Object.assign(d, { beans: [], shots: [], chat: [], plans: {}, setup: { ...d.setup, beanId: '' } }),
  coming = d => {
    d.beans = d.beans.slice(0, 3);
    Object.assign(d.beans[1], { wait: true, size: 200, price: 21000 });
    d.shots = d.shots.filter(s => s.setup.beanId !== d.beans[1].id);
  },
  first = d => {
    const b = d.beans.find(b => b.id === d.setup.beanId);
    b.level = '약배전';
    d.shots = d.shots.filter(s => s.setup.beanId !== b.id);
    d.setup = { ...d.setup, dose: 18, water: 96, changed: null, recipe: { ...d.recipes[0] } };
  },
  drunk = d => {
    d.beans.slice(2).forEach(b => (b.done = true));
    d.shots = d.shots.filter(s => s.setup.beanId !== 'k4');
  },
  // 핸드드립을 한 번 내려 본 원두. 분쇄도를 그 뒤로 고쳤다
  dripped = d => {
    const way = { id: 'three', name: '뜸 + 세 번', soak: 2.5, wait: 40, n: 3, gap: 35, end: 180 },
      setup = { beanId: 'k1', grinderId: 'domus', grind: 22.5, dose: 20, water: 92, pour: 300, way };
    d.drip = { setup: { ...setup, grind: 22 }, plans: {} };
    d.drips = [
      {
        id: 'd1',
        at: Date.now() - day,
        setup,
        data: { t: [0, 9, 42, 55, 78, 92, 112, 127, 186], w: [0, 50, 50, 132, 133, 216, 217, 302, 302] },
        endT: 186,
        w: 302,
      },
    ];
  },
  // 핸드드립을 여러 번 내렸다. 핫과 아이스, 두 원두, 저울 없이 내린 것 하나
  drank = d => {
    const way = { id: 'two', name: '뜸 + 두 번', soak: 2.5, wait: 40, n: 2, gap: 45, end: 165 },
      hot = { grinderId: 'c40', ice: false, grind: 26, dose: 16, water: 92, pour: 300, way },
      ice = { ...hot, ice: true, grind: 24, dose: 18, pour: 200, way: { ...way, end: 150 } },
      one = (id, ago, beanId, su, k, more = {}) => {
        const [a, b, c] = su.ice ? [45, 125, 200] : [40, 170, 300];
        return {
          id,
          at: Date.now() - ago * day,
          setup: { ...su, beanId },
          beans: su.dose + k / 10,
          data: {
            t: [0, 4, 8, 41 + k, 50 + k, 62 + k, 87 + k, 100 + k, 112 + k, 160 + k],
            w: [0, a / 2, a + k, a + k, a + 60, b + k, b + k, b + 60, c + k, c + k],
          },
          starts: [0, 41 + k, 87 + k],
          endT: (su.ice ? 148 : 160) + k,
          w: c + k,
          ...more,
        };
      };
    d.settings.way = 'drip';
    d.beans[0].size = 200;
    d.drips = [
      one('d1', 0.1, 'k1', hot, 1),
      one('d2', 0.2, 'k1', { ...hot, grind: 27 }, 3, {
        taste: {
          overall: 4,
          sour: 2,
          sweet: 2,
          bitter: 1,
          dry: 0,
          body: -1,
          notes: ['딸기', '꿀'],
          lv: { 딸기: 2, 꿀: 1 },
          feel: ['깔끔함'],
          memo: '식을수록 딸기가 또렷하다.',
        },
      }),
      one('d3', 1, 'k2', ice, 2, {
        taste: { overall: 2, sour: 1, sweet: 0, bitter: 2, dry: 2, body: 1, notes: [], lv: {}, feel: ['탁함'], memo: '' },
      }),
      one('d4', 2, 'k1', { ...ice, grinderId: 'domus', grind: 22 }, 0),
      one('d5', 3, 'k2', hot, 0, { beans: undefined, w: null, data: { t: [0, 60, 150], w: [null, null, null] }, starts: [0, 40, 85], endT: 158 }),
    ];
  },
  // 마지막 핸드드립이 떫고 평소보다 늦게 빠졌다. 다음 잔에 바꿀 것이 들어간다
  lateCup = d => {
    drank(d);
    const s = d.drips[0];
    s.taste = { overall: 2, sour: 1, sweet: 1, bitter: 2, dry: 1, body: 0, notes: [], lv: {}, feel: [], memo: '' };
    s.endT += 22;
    s.data.t[s.data.t.length - 1] += 22;
    d.drip = { setup: JSON.parse(JSON.stringify(s.setup)), plans: {} };
  },
  // 입자 크기를 재어 적었다
  grained = d => {
    drank(d);
    [752, 798, 690, 741].forEach((um, i) => (d.drips[i].um = um));
  },
  // 핸드드립 한 잔을 코치에게 물었다
  told = d => {
    lateCup(d);
    d.drips[0].coach = [
      { at: Date.now() - 5e4, q: '왜 온도인가요?', text: '이미 굵게 갈아 봤는데 떫은맛이 남아서예요.' },
      {
        at: Date.now() - 1e5,
        q: '떫었어요',
        text: '[결론] 늦게 빠져 떫은맛이 남음\n[까닭] 물이 오래 머물러 쓴맛과 떫은맛까지 녹았어요.\n[확인] 50초 안에 빠지고 떫은맛이 줄었는지\n[자세히] 다 부은 뒤 70초가 걸려 평소보다 길었어요.',
        change: { field: 'water', value: 90 },
      },
    ];
  },
  // 그 크기 둘레로 퍼진 분포
  bell = um => ({
    lo: Math.round(um * 0.66),
    hi: Math.round(um * 1.55),
    curve: Array.from({ length: 33 }, (_, i) => Math.round(100 * Math.exp(-0.5 * ((i - 6.4 * Math.log2((um * 0.75) / 100)) / 2.9) ** 2))),
  }),
  // 분쇄도 탭에서 여러 번 쟀다
  ground = d => {
    const [x] = d.grinds;
    drank(d);
    d.grinds = [
      ['g1', 0.1, 'c40', 26, 1088, 'd1'],
      ['g2', 0.11, 'c40', 26, 1121, 'd1'],
      ['g3', 0.12, 'c40', 26, 1059, 'd1'],
      ['g4', 1, 'c40', 28, 1196],
      ['g5', 2, 'c40', 24, 1012],
      ['g6', 2.01, 'c40', 24, 1041],
      ['g7', 3, 'domus', 22, 1052],
    ].map(([id, ago, grinderId, grind, um, shotId]) => ({
      ...x,
      example: undefined,
      shotId,
      beanId: 'k1',
      level: d.beans.find(b => b.id === 'k1').level,
      id,
      at: Date.now() - ago * day,
      grinderId,
      grind,
      um,
      ...bell(um),
    }));
  },
  // 원두마다 달리 갈렸다
  sorted = d => {
    ground(d);
    const [k, ...l] = d.beans.map(b => b.id),
      [x] = d.grinds;
    for (const [j, id] of l.slice(0, 2).entries())
      for (let i = 0; i < 4; i++)
        d.grinds.push({
          ...x,
          id: 'h' + j + i,
          shotId: undefined,
          beanId: id,
          level: d.beans.find(b => b.id === id).level,
          at: x.at - (i + 2) * day,
          um: (j ? 985 : 1205) + i * 6,
          ...bell((j ? 985 : 1205) + i * 6),
        });
  },
  // 가루를 재어 둔 원두로 처음 내린다. on: 재기 전의 분쇄도 그대로
  leant = on => d => {
    sorted(d);
    const id = d.beans[1].id;
    d.drips = d.drips.filter(s => s.setup.beanId !== id);
    d.drip = { setup: { ...d.drips[0].setup, beanId: id, grind: on }, plans: {} };
  },
  priced = d => d.beans.forEach((b, i) => Object.assign(b, { size: 200, price: 18000 + i * 3000 }));

module.exports = {
  brew: ['#brew'],
  brewrate: ['#brew', taste({ taste: { notes: [], memo: '' } })],
  brewdraft: ['#brew', taste({ draft: { notes: [], memo: '', overall: 4 } })],
  brewasked: ['#brew', asked(1000)],
  brewcoming: ['#brew', coming],
  brewprice: ['#brew', priced],
  brewone: ['#brew', d => Object.assign(d, { beans: d.beans.slice(0, 1) })],
  brewnone: ['#brew', none],
  brewpast: ['#brew', drunk, '.past [data-act=bean-menu] >> nth=-1', '#dlg [data-act=close]'],
  brewallpast: ['#brew', d => (d.beans.forEach(b => (b.done = true)), (d.setup.beanId = ''))],
  menupast: ['#brew', '.past [data-act=bean-menu]'],
  add: ['#brew', '[data-act=add-bean]'],
  addlink: [NEW],
  again: [OLD],
  price: [OLD, '[data-act=bean-price]'],
  kitlink: [KIT],
  grindlink: [GRAIN],
  weigh: ['#brew', coming, '.shelf [data-act=got-bean]'],
  plan: ['#plan'],
  planmore: ['#plan', MORE],
  planset: ['#plan', '[data-step]'],
  plansour: ['#plan', taste({ taste: { notes: [], memo: '', overall: 3, sour: 2, sweet: 1 }, endT: 22 })],
  planspurt: ['#plan', taste({ taste: { notes: [], memo: '', overall: 2, bitter: 2, sour: 1, spurt: 2 } })],
  planold: ['#plan', d => (d.beans[0].roast = new Date(Date.now() - 41 * day).toISOString().slice(0, 10))],
  planother: ['#brew', '.shelf [data-act=use-bean] >> nth=1'],
  plannew: ['#brew', d => (d.shots = d.shots.filter(s => s.setup.beanId !== d.beans[0].id))],
  planfirst: ['#plan', first, '[data-act=to-fit]'],
  why: ['#plan', MORE, '[data-act=why]'],
  whyfirst: ['#plan', first, MORE, '[data-act=why]'],
  menu: ['#plan', MENU],
  menuprice: ['#plan', priced, MENU],
  edit: ['#plan', MENU, '[data-act=edit-bean]'],
  editblend: [
    '#plan',
    d =>
      Object.assign(
        d.beans.find(b => b.id === d.setup.beanId),
        { origin: '블렌드', mix: ['에티오피아', '브라질'] },
      ),
    MENU,
    '[data-act=edit-bean]',
  ],
  editweigh: ['#plan', MENU, '[data-act=edit-bean]', '[data-act=weigh-in] >> nth=-1'],
  newbag: ['#plan', MENU, '[data-act=new-bag]'],
  advice: ['#plan', '[data-act=advice]'],
  read: ['#plan', '[data-act=advice]', '[data-act=read-advice]'],
  advised: ['#plan', '[data-act=advice]', '[data-act=set-advice]'],
  recipe: ['#plan', MORE, '[data-act=save-recipe]'],
  go: ['#go'],
  hand1: ['#go', ...HAND.slice(0, 1)],
  hand2: ['#go', ...HAND.slice(0, 2)],
  hand3: ['#go', ...HAND.slice(0, 3)],
  hand4: ['#go', ...HAND.slice(0, 4)],
  hand5: ['#go', ...HAND],
  ready: ['#go', none, '[data-act=sim]'],
  run: ['#go', none, '[data-act=sim]', 15],
  drip: ['#drip'],
  dripdone: ['#drip', dripped],
  dripone: ['#drip', d => Object.assign(d, { beans: d.beans.slice(0, 1) })],
  dripnone: ['#drip', none],
  drippast: ['#drip', d => (dripped(d), drunk(d), d.beans.forEach(b => (b.price = 18000)), (d.drips[0].setup.beanId = d.beans[2].id))],
  dripallpast: ['#drip', d => (dripped(d), d.beans.forEach(b => ((b.done = true), (b.price = 18000))), (d.setup.beanId = ''), (d.drip = undefined))],
  dripplan: ['#dripplan'],
  dripmore: ['#dripplan', '#d-more>summary'],
  driprecipes: ['#dripplan', '[data-act=drip-recipes] >> nth=0'],
  dripicerecipes: ['#dripplan', '.ph [data-ice="1"]', '[data-act=drip-recipes] >> nth=0'],
  dripiceplan: ['#dripplan', '.ph [data-ice="1"]', '[data-act=drip-recipes] >> nth=0', '#dlg [data-id=iceswitch]'],
  dripicerun: [
    '#dripplan',
    '.ph [data-ice="1"]',
    '[data-act=drip-recipes] >> nth=0',
    '#dlg [data-id=icelong]',
    '[data-act=drip-go]',
    '[data-act=drip-sim]',
    21,
  ],
  dripdevil: ['#dripplan', '[data-act=drip-recipes] >> nth=0', '#dlg [data-id=devil]'],
  dripdevilmore: ['#dripplan', '[data-act=drip-recipes] >> nth=0', '#dlg [data-id=devil]', '#d-more>summary', '#d-more [data-key=to1] >> nth=1'],
  driprunsoak: ['#dripplan', '[data-act=drip-recipes] >> nth=0', '#dlg [data-id=soak]', '[data-act=drip-go]', '[data-act=drip-sim]', 5],
  driprunhoff: ['#dripplan', '[data-act=drip-recipes] >> nth=0', '#dlg [data-id=hoff]', '[data-act=drip-go]', '[data-act=drip-sim]', 5],
  driprunswirl: ['#dripplan', '[data-act=drip-recipes] >> nth=0', '#dlg [data-id=hoff]', '[data-act=drip-go]', '[data-act=drip-sim]', 11],
  dripset: ['#dripplan', dripped],
  dripice: ['#dripplan', '.ph [data-ice="1"]'],
  dripicepick: ['#dripplan', '.ph [data-ice="1"]', '#view-dripplan .back >> nth=0'],
  dripgo: ['#dripgo'],
  driphand1: ['#dripgo', '[data-act=drip-alone]'],
  driphand2: ['#dripgo', '[data-act=drip-alone]', '[data-act=drip-next]'],
  driphand3: ['#dripgo', '[data-act=drip-alone]', '[data-act=drip-next]', '[data-act=drip-next]'],
  dripblind: ['#dripgo', '[data-act=drip-alone]', '[data-act=drip-next]', '[data-act=drip-next]', '[data-act=drip-start]', 3],
  driplog: ['#driplog', drank],
  driplogpick: ['#driplog', drank, '[data-act=pick]', '.shots a >> nth=1'],
  driplognone: ['#driplog', d => (d.drips = [])],
  driplogex: ['#driplog'],
  dripshotex: ['#dripshot/ex-drip'],
  grind: ['#grind', 2],
  grindnone: ['#grind', d => (d.grinds = [])],
  grindlist: ['#grind', ground],
  grindbeans: ['#grind', sorted],
  grindrecs: ['#grind', sorted, '[data-act=grind-list]'],
  grindhow: ['#grind', ground, '[data-act=grind-how]'],
  grindone: ['#grind', ground, '[data-act=grind-list]', '[data-act=grind-see] >> nth=0'],
  grindempty: ['#grind', d => (ground(d), (d.grinds = d.grinds.filter(x => x.grinderId === 'c40'))), '[data-act=grind-of][data-id=domus]'],
  dripplansize: ['#dripplan', ground],
  dripshotsize: ['#dripshot/d2', ground],
  dripfit: ['#dripplan', leant(26), '[data-act=drip-fit]'],
  dripfitask: ['#dripplan', leant(26)],
  grindboard: ['#grind', 2, '[data-act=grind-board]'],
  grindpaste: ['#grind', 2, '[data-act=grind-paste]'],
  dripshot: ['#dripshot/d1', drank],
  driptaste: ['#dripshot/d1', d => (drank(d), (d.drips[0].draft = { notes: ['딸기'], lv: { 딸기: 1 }, memo: '메모', overall: 4, sour: 3, dry: 1 }))],
  driprated: ['#dripshot/d2', drank],
  dripnext: ['#dripshot/d1', lateCup],
  dripplannext: ['#dripplan', lateCup],
  driplognext: ['#driplog', lateCup],
  dripum: ['#dripshot/d1', grained],
  dripumask: ['#dripshot/d1', grained, '[data-act=drip-um]'],
  dripscents: ['#dripshot/d1', drank, '[data-act=scents]'],
  dripshotice: ['#dripshot/d3', drank],
  dripshotblind: ['#dripshot/d5', drank],
  dripfix: ['#dripshot/d1', drank, '[data-act=drip-fix]'],
  dripmenu: ['#dripplan', drank, '.ph [data-act=bean-menu] >> nth=-1'],
  driprun: ['#dripgo', '[data-act=drip-sim]', 5],
  log: ['#log'],
  logbean: ['#log', '[data-act=f-log] >> nth=1'],
  logpicknone: ['#log', '[data-act=pick]'],
  logpick: ['#log', '[data-act=pick]', '.shots a >> nth=1'],
  lognone: ['#log', none],
  shot: ['#shot/s1'],
  shotold: ['#shot/s14'], // 신맛과 쓴맛을 한 줄로 적던 기록
  shotrate: ['#shot/s1', taste({ taste: { notes: [], memo: '' } })],
  shotasked: ['#shot/s1', asked(1000)],
  shotdeep: ['#shot/s3', '#deep>summary'],
  shotcoach: ['#shot/s3', '.said summary'],
  shotmenu: ['#shot/s3', '[data-act=fix-shot]'],
  rate: ['#shot/s2', RATE],
  ratemore: ['#shot/s2', RATE, '[data-act=more-feel]'],
  scents: ['#shot/s2', RATE, '[data-act=scents]'],
  coach: ['#coach'],
  coachasked: ['#coach', asked(1000)],
  coachlate: ['#coach', asked(36e5)],
  coachall: ['#coach', '[data-act=talk-all]'],
  coachnew: ['#coach', '[data-act=talk-all]', '.runs li:not(.of) button >> nth=1'],
  coachdrip: ['#dripcoach', lateCup],
  coachdripgood: ['#dripcoach', grained, '.runs [data-id=d2]'],
  coachdripwait: ['#dripcoach', drank],
  coachdriptold: ['#dripcoach', told],
  coachdripkeep: ['#dripcoach', d => (told(d), Object.assign(d.drips[0].coach[0], { change: undefined, keep: true }))],
  coachdripasked: ['#dripcoach', d => (lateCup(d), (d.settings.cupAsk = { id: 'd1', q: '떫었어요', at: Date.now() }))],
  driptold: ['#dripshot/d1', told],
  dripplantold: ['#dripplan', told],
  coachdripnone: ['#dripcoach', d => (d.drips = [])],
  coachnone: ['#coach', none],
  coachkeep: [
    '#coach',
    said(
      '[결론] 딸기 향이 터진 좋은 샷\n[까닭] 물이 고르게 지나가 단맛까지 잘 녹았어요.\n[확인] 같은 맛이 한 번 더 나오는지\n[자세히] 흐름이 끝까지 고르고 시간도 목표와 맞아요.',
      { keep: true },
    ),
    '.ans summary >> nth=-1',
  ],
  coachplan: [
    '#coach',
    said(
      '[결론] 신맛부터 잡고 향을 올릴 차례\n[계획] 1샷: 물 온도만 96℃로\n[계획] 2샷: 추출량만 4g 늘리기\n[계획] 3샷: 끝 압력을 서서히 풀기\n[까닭] 분쇄도는 이미 맞아서 온도부터 보는 편이 빨라요.\n[자세히] 한 번에 하나씩 바꿔야 무엇이 맛을 바꿨는지 알 수 있어요.',
    ),
  ],
  gear: ['#gear'],
  gearpf: ['#gear', '[data-row=pf]>summary'],
  geartools: ['#gear', '[data-row=tools]>summary'],
  gearcups: ['#gear', '[data-row=cups]>summary'],
  gearhelp: ['#gear', '[data-row=help]>summary'],
  gearbackup: ['#gear', '[data-row=backup]>summary'],
  toast: ['#plan', '[data-act=advice]', '[data-act=set-advice]', '[data-act=advice]', '[data-act=drop-advice]', '#dlg [data-act=close]'],
};
