// 원두 창들: 메뉴, 추가와 수정, 새 봉투, 도구 등록
import * as how from '../plan.js';
import { db, localDate, uid } from '../store.js';
import { aimed } from '../coach.js';
import { embedded } from '../ai.js';
import { OTHER, BLEND, readLabel, readBean, guessOrigin, cleanMix, ORIGINS, sameBean } from '../beans.js';
import { cost, won, bills } from '../cost.js';
import { doseOf } from '../fit.js';
import { Pour } from '../pour.js';
import { matchKit, addKit } from '../kit.js';
import { S } from './state.js';
import { esc, LEVELS, persist, toast, $, by, real, r1, planOf, n1, opts } from './base.js';
import { gear, flow, kit, myBaskets, flowUse, beep, tare, undose } from './session.js';
import { stock, lastUse, grouped, arts, beanShots, life, art, cupDose } from './beaninfo.js';
import { keepWeight, redraw, choose } from './plan.js';
import { put } from './go.js';
import { relearn } from './log.js';
import { pop, bar, DONE } from './window.js';
import { renderGear, openRows } from './gear.js';
import { route, goTo, home } from './nav.js';

// 왼쪽에 원두 그림이 있는 창
function pictured(kind, b, html) {
  pop(
    kind,
    `<div class="pb">${art(b)}${['menu', 'bean'].includes(kind) ? '<button type="button" class="re" data-act="reart">다른 그림</button>' : ''}</div><div class="in">${html}</div>`,
    { id: b.id, cls: 'pic' },
  );
  arts($('dlg-form'), b);
}
export function beanMenu(id) {
  const b = by(db.beans, id);
  if (!b) return;
  const n = beanShots(id).length,
    m = (db.drips || []).filter(s => real(s) && s.setup.beanId === id).length,
    drip = S.view.startsWith('drip'),
    left = b.done ? null : stock(b, drip),
    paid = bills(b, db.beans),
    c = cost(b, cupDose(b, drip)),
    it = (act, t) => `<button type="button" data-act="${act}" data-id="${esc(id)}">${t}</button>`;
  pictured(
    'menu',
    b,
    `${bar(esc(b.name), `${esc([b.roaster, b.level, b.cup].filter(Boolean).join(' · '))}${b.title && b.title !== b.name ? `<br>${esc(b.title)}` : ''}`)}${life(b, false, drip)}${left ? `<div class="stock"><p><b>${n1(left.g)}g 남음</b><span>${left.cups}잔쯤 · ${left.size}g 가운데</span></p><div class="meter"><i style="width:${Math.round((left.g / left.size) * 100)}%"></i></div></div>` : ''}${c ? `<div class="stock"><p><b>한 잔 ${won(c.cup)}원</b><span>100g ${won(c.per100)}원 · ${n1(c.size)}g ${won(c.price)}원</span></p></div>` : ''}${paid.length > 1 ? `<table class="paid"><caption>구매처별 100g 가격</caption>${paid.map(x => `<tr${x.now ? ' class="on"' : ''}><th scope="row">${esc(x.roaster || '–')}</th><td>${x.now ? '지금 봉투' : x.roast ? `${+x.roast.slice(5, 7)}월 로스팅` : ''}</td><td>${won(x.per100)}원</td></tr>`).join('')}</table>` : ''}<div class="menu pairs">${b.done ? it('use-bean', '다시 꺼내서 내리기') : ''}${n ? it('bean-log', `샷 ${n}개 보기`) : ''}${m ? it('bean-driplog', `핸드드립 ${m}번 보기`) : ''}${b.care && !b.done && !n && !m ? it('weigh-bean', '저울로 무게 재기') : it('new-bag', '같은 원두를 새로 샀어요')}${c ? '' : it('price-bean', '가격 적기')}${it('edit-bean', left ? '남은 양과 원두 정보 수정' : '원두 정보 수정')}${b.done ? '' : it('pin-bean', b.pin ? '고정 해제' : '맨 앞에 고정') + it('done-bean', '다 마셨어요')}${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">판매처 열기</a>` : ''}</div>`,
  );
}
// 쓰던 원두가 빠지면 최근에 쓴 다른 원두로 옮긴다. 되돌릴 수 있게 옮기기 전의 것을 돌려준다
export function leaveBean(id) {
  undose();
  const was = { setup: db.setup, plans: db.plans };
  if (db.setup.beanId !== id) return was;
  const [b] = grouped()
    .groups.flatMap(g => g.beans)
    .filter(b => b.id !== id && !b.example)
    .sort((a, b) => lastUse(b.id) - lastUse(a.id));
  how.pick(db, b ? b.id : '');
  keepWeight();
  return was;
}
export function finishBean(id) {
  const b = by(db.beans, id),
    was = leaveBean(id),
    { pin } = b;
  b.done = true;
  delete b.pin;
  persist();
  toast('다 마신 원두로 옮겼어요. 첫 화면 아래에 있어요.', () => {
    delete b.done;
    if (pin) b.pin = true;
    Object.assign(db, was);
    persist();
    redraw();
  });
}
export const grams = id => {
  const v = parseFloat($(id).value);
  return v >= 10 && v <= 5000 ? r1(v) : null;
};
const roastField = v => `<label>로스팅한 날<input id="b-roast" type="date" max="${localDate()}" value="${esc(v)}"></label>`,
  sizeField = (v, name = '구매한 양') =>
    `<label>${name} (g)<input id="b-size" type="number" inputmode="numeric" step="any" value="${esc(v ?? '')}"></label>`;
const priceField = v =>
    `<label>가격 (원)<input id="b-price" type="number" inputmode="numeric" step="any" min="0" placeholder="배송비 빼고" value="${esc(v ?? '')}"></label>`,
  BILL = '<p class="tip bill" id="b-bill"></p>';
const sizeChips = (list, prices = []) =>
    list.length
      ? `<div class="chips sizes" role="group" aria-label="구매한 양">${list.map((g, i) => `<button type="button" data-size="${g}"${prices[i] ? ` data-price="${prices[i]}"` : ''}>${g < 1000 ? g + 'g' : g / 1000 + 'kg'}${prices[i] ? ` ${won(prices[i])}원` : ''}</button>`).join('')}</div>`
      : '',
  SIZES = sizeChips([200, 250, 500, 1000]);
// 받은 원두를 저울로 재서 적는다. 같은 원두를 다시 산 것이면 지난 샷과 내리는 법은 이어지고 날짜와 남은 양만 새로 시작한다
export const unpour = () => {
  if (S.pour) {
    S.pour = null;
    flow.reset(flow.load > 5);
    S.got = {};
  }
};
export function newBag(id, first, from) {
  const b = by(db.beans, id);
  if (!b) return;
  const got = first || b.wait,
    buy = priced(from, b);
  S.pour = new Pour();
  S.typedG = false;
  S.weighTo = null;
  pictured(
    'bag',
    b,
    `${bar(esc(b.name), got ? esc(b.roaster || '받은 원두') : '새 봉투 · 지난 기록에 이어서 적어요')}<div class="wb" id="wb"><p id="wb-say"></p><output id="wb-g"></output><p class="tip" id="wb-tip"></p></div><div class="two">${roastField(got ? b.roast || '' : '')}${sizeField(buy.size, '원두 무게')}</div>${priceField(buy.price)}${BILL}<div class="acts2"><button class="btn main" type="submit">저장</button>${b.wait ? `<button class="btn" type="button" data-act="edit-bean" data-id="${esc(b.id)}">원두 정보</button>` : ''}</div>`,
  );
  $('dlg-form').dataset.first = got ? 1 : '';
  pouring();
  billed();
}
// 원두 추가와 수정 창에서 저울로 재기. to는 잰 값을 적을 칸
const weighBtns = left =>
  `<div class="weigh" id="b-weigh"><button type="button" class="link" data-act="weigh-in" data-to="b-size">${left ? '구매한 양 ' : ''}저울로 재기</button>${left ? '<button type="button" class="link" data-act="weigh-in" data-to="b-left">남은 양 저울로 재기</button>' : ''}</div>`;
export function weighIn(to) {
  unpour();
  S.pour = new Pour();
  S.typedG = false;
  S.weighTo = to;
  $('b-weigh').innerHTML =
    `<div class="wb" id="wb"><p id="wb-say"></p><output id="wb-g"></output><p class="tip" id="wb-tip"></p><p class="by">${to === 'b-left' ? '남은 양' : '구매한 양'}에 적어요 · <button type="button" class="link" data-act="weigh-off">그만 재기</button></p></div>`;
  pouring();
  $('wb').scrollIntoView({ block: 'nearest' });
}
export function weighOff() {
  unpour();
  $('b-weigh').outerHTML = weighBtns(!!$('b-left'));
}
// 블렌드에 섞은 산지. 나라가 블렌드일 때만 보인다
function mixes() {
  const b = S.editing,
    el = $('b-mix');
  if (!b || !el) return;
  const name = readLabel($('b-name').value).name,
    on = ($('b-origin').value || guessOrigin(name)) === BLEND;
  if (!b.mixed) b.mix = b.mix && b.mix.length ? b.mix : b.named;
  const l = on ? cleanMix(b.mix) : [];
  el.innerHTML = on
    ? `<label>섞은 산지<select id="b-mixadd">${opts(
        [['', '나라 더하기'], ...ORIGINS.filter(x => x !== BLEND && !l.includes(x)).map(x => [x, x])],
        '',
      )}</select></label>${l.length ? `<div class="chips">${l.map(x => `<button type="button" data-act="mix-del" data-v="${x}" aria-label="${x} 빼기">${x} ×</button>`).join('')}</div>` : ''}`
    : '';
  if (on) {
    const more = el.closest('details');
    if (more) more.open = true;
    $('b-mixadd').onchange = e => mixSet([...l, e.target.value]);
  }
}
export function mixSet(l) {
  Object.assign(S.editing, { mix: cleanMix(l), mixed: true });
  mixes();
}
export const mixDrop = x => mixSet(cleanMix(S.editing.mix).filter(o => o !== x));
// 용기를 올리면 영점, 담으면 무게. 저울이 없으면 구매한 양을 그대로 쓴다
export function pouring(ev) {
  const el = $('wb');
  if (!S.pour || !el) return;
  const on = gear.live('scale') || (Date.now() - gear.scale.last < 5000 && gear.scale.status !== 'off'),
    { g } = S.pour,
    b = by(db.beans, $('dlg-form').dataset.id) || {},
    label = $('dlg-form').dataset.kind === 'bag' && (b.bought || b.size),
    d = g && label ? r1(g - label) : null;
  if (ev === 'zero') {
    if (S.pour.g == null) beep(880);
    flow.tare(flow.load);
    tare();
  } else if (ev === 'set' && g && !S.typedG) {
    $(S.weighTo || 'b-size').value = g;
    if (S.weighTo) billed();
  }
  el.dataset.step = !on ? 'off' : g && Math.abs(S.pour.now - g) < 0.3 ? 'done' : S.pour.step;
  put(
    $('wb-say'),
    !on
      ? '저울을 연결하면 무게를 재서 적어 드려요'
      : S.pour.step === 'cup'
        ? '빈 용기를 저울에 올려 주세요'
        : g
          ? '다 담았으면 저장을 눌러 주세요'
          : '이제 원두를 담아 주세요',
  );
  put(
    $('wb-g'),
    on ? `${(S.pour.away ? g : S.pour.now).toFixed(1)}<small>g</small>` : '<button type="button" class="btn" data-act="connect">저울 연결</button>',
  );
  put(
    $('wb-tip'),
    on && d != null && Math.abs(d) < label * 0.3
      ? Math.abs(d) < 0.5
        ? `${n1(label)}g 봉투, 딱 맞게 들어 있어요`
        : `${n1(label)}g 봉투보다 ${n1(Math.abs(d))}g ${d > 0 ? '많아요' : '적어요'}`
      : '',
  );
}
// 판매처 주소에 적힌 값 가운데 이 원두를 산 양의 것. 없으면 지난번 값
export const priced = (x, b) => {
  const size = b.bought || b.size,
    i = x ? Math.max(0, x.sizes.indexOf(size)) : -1;
  return x && x.prices[i] ? { size: x.sizes[i], price: x.prices[i] } : { size, price: b.price };
};
// 적는 동안 한 잔에 얼마인지, 전에 산 것보다 싼지 바로 보여 준다
export const typedWon = () => {
  const v = $('b-price') ? parseFloat($('b-price').value) : NaN;
  return v > 0 && v <= 1e6 ? Math.round(v) : null;
};
export function billed() {
  const el = $('b-bill');
  if (!el) return;
  const f = $('dlg-form').dataset,
    b = S.editing || by(db.beans, f.id) || {},
    bag = f.kind === 'bag',
    more = bag && !f.first,
    label = b.bought || b.size;
  const c = cost(
    { price: typedWon(), size: (bag && S.pour && S.pour.g && !S.typedG && label) || grams('b-size') },
    by(db.beans, b.id) ? aimed(planOf(b.id)) : doseOf({ level: $('b-level') && $('b-level').value }),
  );
  if (!c) return void (el.textContent = '');
  const me = { ...b, name: $('b-name') ? readLabel($('b-name').value).name : b.name, price: more ? b.price : null },
    old = bills(me, [me, ...db.beans.filter(x => x.id !== b.id)])[0],
    d = old ? c.per100 - old.per100 : 0,
    who = old && old.roaster && old.roaster !== b.roaster ? old.roaster : '지난번';
  el.innerHTML = `한 잔 <b>${won(c.cup)}원</b> · 100g ${won(c.per100)}원${Math.abs(d) >= 10 ? ` · ${esc(who)}보다 ${won(Math.abs(d))}원 ${d > 0 ? '높음' : '낮음'}` : ''}`;
}
export function saveBag(b, first) {
  const was = { ...b },
    t = Date.now(),
    g = grams('b-size'),
    label = b.bought || b.size,
    real = S.pour && S.pour.g && !S.typedG && label && Math.abs(g - label) < label * 0.3 ? { bought: label } : {},
    roast = $('b-roast').value,
    price = typedWon();
  if (first) {
    delete b.wait;
    delete b.left;
    delete b.bought;
    Object.assign(b, { roast, size: g, care: true, price }, real);
    return choose(b.id);
  }
  const { left, done, bought, ...rest } = b;
  for (const k of Object.keys(b)) delete b[k];
  Object.assign(
    b,
    rest,
    {
      past: [
        ...(rest.past || []),
        {
          roast: was.roast || '',
          size: was.size || null,
          ...(was.bought ? { bought: was.bought } : {}),
          ...(was.price ? { price: was.price } : {}),
          until: t,
        },
      ],
      since: t,
      roast,
      size: g,
      care: true,
      price,
    },
    real,
  );
  choose(b.id);
  toast('새 봉투로 바꿨어요.', () => {
    for (const k of Object.keys(b)) delete b[k];
    Object.assign(b, was);
    persist();
    if (was.done) {
      leaveBean(b.id);
      persist();
      goTo(home());
    } else {
      relearn();
      persist();
    }
    redraw();
  });
}
export function nameCup(x) {
  pop('cup-name', `${bar('컵 이름')}<input id="cn" required aria-label="컵 이름" value="${esc(x.name)}">${DONE}`, { id: x.id, field: 'cn' });
}
// fill은 판매처에서 읽어 온 정보 (js/beans.js의 readBean)
export function editBean(id, fill) {
  unpour();
  S.weighTo = null;
  const old = by(db.beans, id),
    b = (S.editing = old
      ? { ...old }
      : {
          id: uid(),
          name: '',
          roaster: '',
          level: '중약배전',
          roast: '',
          cup: '',
          ...(fill
            ? {
                ...fill,
                level: fill.level || '중약배전',
                size: fill.sizes.length === 1 ? fill.sizes[0] : null,
                price: fill.sizes.length === 1 ? fill.prices[0] : null,
              }
            : {}),
        }),
    left = old && !b.done && !b.wait ? stock(old) : null,
    keeps = !b.done && !b.wait; // 남은 양을 적을 수 있는 원두
  const level = `<label>로스팅 정도<select id="b-level">${opts(
      LEVELS.map(x => [x, x]),
      b.level,
    )}</select></label>`,
    cup = `<label>컵노트<input id="b-cup" autocomplete="off" value="${esc(b.cup)}"${old || fill ? '' : ' placeholder="딸기, 자두, 꿀"'}></label>`,
    where = `<div class="two"><label>로스터리<input id="b-roaster" value="${esc(b.roaster)}"></label><label>나라<select id="b-origin"></select></label></div><div class="mix" id="b-mix"></div>`;
  const alone = fill && !embedded() && !db.beans.some(x => !x.example) && !db.shots.some(real);
  pictured(
    'bean',
    b,
    `${bar(old ? '원두 수정' : '원두 추가')}${alone ? '<p class="tip lone">이 창에는 지난 기록이 없어요. 앱을 쓰던 Safari에 이 주소를 붙여 넣어 열어 주세요. <button type="button" class="link" data-act="copy-bean">주소 복사</button></p>' : ''}<label>원두 이름<input id="b-name" required autocomplete="off" value="${esc(b.name)}"${old ? '' : ' placeholder="[로스터리] 원두 이름"'}></label><p class="tip" id="b-read"></p>
    <div class="two">${roastField(b.roast)}${level}</div><div class="two${keeps ? ' three' : ''}">${sizeField(b.size)}${priceField(b.price)}${keeps ? `<label>남은 양 (g)<input id="b-left" type="number" inputmode="decimal" step="any" value="${left ? left.g : ''}"${old ? '' : ' placeholder="새것이면 비움"'}></label>` : ''}</div>${old ? '' : fill && fill.sizes.length ? sizeChips(fill.sizes.length > 1 ? fill.sizes : [], fill.prices) : SIZES}${weighBtns(keeps)}${BILL}${cup}
    ${old || fill ? where : `<details><summary>더 적기</summary><div class="deep">${where}</div></details>`}
    <div class="acts2"><button class="btn main" type="submit">저장</button>${old ? '<button class="link danger" type="button" data-act="del-bean">원두 삭제</button>' : ''}</div>`,
  );
  // 붙여 넣은 상품명에서 무엇을 읽었는지 바로 보여 준다
  let auto = {};
  const read = first => {
    const link = first === true ? null : readBean($('b-name').value);
    if (link) return offerBean(link);
    const x = readLabel($('b-name').value),
      o = guessOrigin(x.name),
      pick = first === true ? b.origin || '' : $('b-origin').value;
    $('b-read').textContent =
      b.title && b.title !== b.name ? b.title : old ? '' : [x.roaster, o, x.level, x.size && `${x.size}g`].filter(Boolean).join(' · ');
    if (!old && !fill) {
      if (x.size && (!$('b-size').value || +$('b-size').value === auto.size)) $('b-size').value = x.size;
      if (x.level && [b.level, auto.level].includes($('b-level').value)) $('b-level').value = x.level;
      auto = x;
    } // 이름에 적혀 있으면 채워 둔다. 직접 고친 값은 건드리지 않는다
    $('b-origin').innerHTML = opts([['', o ? `자동 (${o})` : '자동'], ...[BLEND, ...ORIGINS.filter(x => x !== BLEND), OTHER].map(x => [x, x])], pick);
    const two = guessOrigin(x.name, true);
    b.named = two.length > 1 ? two : [];
    mixes();
  };
  // 컵노트를 적으면 그림도 따라 바뀐다
  let wait;
  const see = () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (S.editing !== b || !$('b-cup')) return;
      Object.assign(b, { name: readLabel($('b-name').value).name, cup: $('b-cup').value, origin: $('b-origin').value });
      arts($('dlg-form'), b);
    }, 350);
  };
  read(true);
  $('b-name').oninput = e => {
    read(e);
    see();
  };
  $('b-cup').oninput = see;
  $('b-origin').onchange = () => {
    mixes();
    see();
  };
  $('dlg-form').dataset.id = old ? id : '';
  billed();
}
// 판매처에서 읽어 온 원두. 전에 마신 원두면 새 봉투로 잇는다
export let offered = null;
export function offerBean(x) {
  offered = x;
  const b = sameBean(x, db.beans);
  if (!b || b.wait) return b ? newBag(b.id, false, x) : editBean('', x);
  const { price } = priced(x, b);
  pictured(
    'again',
    b,
    `${bar('이미 등록한 원두', esc(b.name))}<div class="menu">${price && !b.price && !b.done ? `<button type="button" data-act="bean-price" data-id="${esc(b.id)}">지금 봉투에 가격 적기 · ${won(price)}원</button>` : ''}<button type="button" data-act="new-bag" data-id="${esc(b.id)}">새 봉투로 이어서 적기</button><button type="button" data-act="bean-apart">다른 원두로 따로 추가</button></div>`,
  );
}
// 링크로 받은 도구를 한 번에 등록한다. 이미 있는 것이면 그것의 이름과 스펙만 바꾼다
let goods = null;
export function offerKit(list) {
  kit();
  goods = { list, ids: matchKit(db, list) };
  const have = x => (x.kind === 'basket' ? myBaskets() : x.kind === 'pf' ? kit().pf : []).map(o => [o.id, `지금의 ${o.name}`]);
  pop(
    'goods',
    `${bar(`도구 ${list.length}개를 등록할까요?`)}<div class="goods">${list.map((x, i) => `<div><b>${esc(x.name)}</b><span>${esc(x.spec)}</span>${have(x).length ? `<select data-good="${i}" aria-label="${esc(x.name)} 등록할 곳">${opts([['', '새로 추가'], ...have(x)], goods.ids[i])}</select>` : ''}</div>`).join('')}</div><div class="acts2"><button class="btn main" type="submit">등록</button></div>`,
    { cls: 'wide' },
  );
}
export function takeKit() {
  const { list, ids } = goods,
    was = JSON.stringify([db.baskets, db.kit]);
  for (const el of $('dlg-form').querySelectorAll('[data-good]')) ids[+el.dataset.good] = el.value;
  addKit(db, list, ids, uid);
  flowUse();
  persist();
  $('dlg').close();
  openRows.add('pf').add('tools');
  if (S.view === 'gear') renderGear();
  else goTo('#gear');
  toast('도구를 등록했어요.', () => {
    [db.baskets, db.kit] = JSON.parse(was);
    flowUse();
    persist();
    route();
  });
}
