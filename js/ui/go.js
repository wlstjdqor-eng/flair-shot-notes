// 추출 화면 (#go). 0.1초마다 다시 그린다
import * as how from '../plan.js';
import { db } from '../store.js';
import { guideP } from '../coach.js';
import { spark } from '../chart.js';
import { embedded } from '../ai.js';
import { supported } from '../ble.js';
import { S } from './state.js';
import { esc, $, by, once, real, r1, change, n1, sees, grinderOf, beanName, lastOf, refShot, glide } from './base.js';
import { gear, run, flow, now, rec, road, kit, combos, aimDose, following, readNow, guided, live } from './session.js';
import { beanShots, score } from './beaninfo.js';
import { weak, NAME } from './brew.js';

// 저울 없이 같은 순서를 손으로 넘긴다. 저울 따라가기를 껐거나 연결 없이 내리기로 했을 때
export const hand = () => !following() && (run.alone || db.settings.follow === false);
const early = () => flow.step === 'off' || flow.step === flow.first();
// 기기부터 연결할 차례인지. 저울만 있으면 첫 단계에서 한 번 권하고, 저울에 무언가 올리기 시작하면 넘어간다
const linking = () => rec.mode === 'idle' && !hand() && (!following() || (!run.noEm && gear.em.status === 'off' && early() && flow.load < 5));
const grindNow = () => flow.step === 'pf' || (flow.step === 'glass' && flow.use.pf === false && !hand()); // 포터필터를 재지 않으면 컵을 올리기 전에 간다
function seq() {
  const su = db.setup,
    st = flow.step,
    on = rec.mode !== 'idle' ? 3 : linking() ? -1 : grindNow() || st === 'lift' ? 1 : st === 'glass' ? 2 : 0;
  put(
    $('seq'),
    [
      ['원두', (S.got.beans ?? aimDose()) + 'g'],
      ['분쇄도', su.grind],
      ['물', su.water + '℃'],
      ['추출', su.recipe.yield + 'g'],
    ]
      .map(
        ([n, v], i) =>
          `<li class="${i === on ? 'on' : i < on ? 'ok' : ''}"${i === on ? ' aria-current="step"' : ''}><span>${n}</span><b>${esc(v)}</b></li>`,
      )
      .join(''),
  );
}
// 준비하는 동안 지금 할 일 한 줄과 누를 것
const btn = (act, t, main) => `<button class="btn${main ? ' main' : ''}" data-act="${act}">${t}</button>`,
  eul = n => n + (n === '저울' ? '을' : '를');
function task() {
  const st = flow.step,
    self = hand(),
    re = early() ? '' : btn('seq-reset', '처음부터');
  if (linking()) {
    const miss = following() ? 'em' : gear.live('em') ? 'scale' : '',
      seek = ['scale', 'em'].find(r => gear[r].status === 'retry'),
      can = supported();
    return [
      seek
        ? `${eul(NAME[seek])} 다시 찾는 중`
        : !can
          ? '여기서는 기기를 연결할 수 없어요'
          : miss
            ? `${NAME[miss]}도 연결해 주세요`
            : '저울과 압력계를 연결해 주세요',
      can ? '' : embedded() ? '' : 'Safari 확장 프로그램 beacio를 켜 주세요',
      (db.shots.some(real) ? '' : btn('sim', '연습 샷')) +
        btn('alone', miss ? `${NAME[miss]} 없이 내리기` : '연결 없이 내리기', !can) +
        (can ? btn('connect', `${miss ? NAME[miss] : '기기'} 연결`, true) : ''),
    ];
  }
  const bean = db.setup.beanId ? beanName(db.setup.beanId) : '';
  if (self)
    return st === 'pf'
      ? ['갈아서 포터필터에 담아 주세요', '', re + btn('seq-skip', '다음', true)]
      : st === 'lift'
        ? ['탬핑하고 끼워 주세요', '', re + btn('seq-skip', '다음', true)]
        : st === 'glass'
          ? ['컵을 놓고 물을 채워 주세요', '', re + btn('arm', '다음', true)]
          : ['원두를 재 주세요', bean, btn('seq-skip', '다음', true)];
  const em = gear.em.status === 'off' && !run.noEm ? btn('connect', '압력계 연결') : '',
    skip = btn('seq-skip', '건너뛰기'),
    swap = (S.got.alts || []).map(a => by(combos(), a.id)).filter(Boolean);
  if (!gear.live('scale')) return ['저울을 다시 찾는 중', '', btn('connect', '저울 연결')];
  if (st === 'off') return ['저울을 비워 주세요', '', skip + em];
  if (st === 'cup') return ['도징 컵을 저울에 올려 주세요', bean, skip + em];
  if (st === 'beans') return ['원두를 담아 주세요', bean, re + skip + em];
  if (st === 'pf') return ['갈아서 포터필터째 저울에 올려 주세요', '', re + skip + em];
  if (st === 'lift')
    return [
      '탬핑하고 끼워 주세요',
      '',
      re + swap.map(x => `<button class="btn" data-act="pf-swap" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join('') + em,
    ];
  return [grindNow() ? '갈아서 끼우고 컵을 올려 주세요' : '컵을 저울에 올려 주세요', '', re + btn('arm', '건너뛰기') + em];
}
// 이번에 바꾸기로 한 것을, 그 값을 정하는 순간에 다시 보여 준다
const WHERE = {
  dose: ['dose'],
  grind: ['grind'],
  lift: ['note'],
  water: ['water', 'preheat'],
  ready: ['piP', 'piT', 'ramp', 'holdP', 'endP', 'yield'],
};
const planAt = st => {
  const c = change();
  return c && (c.keys || []).some(k => WHERE[st].includes(k)) ? c.detail : '';
};
// 준비하는 동안에는 지금 필요한 숫자 하나만 크게 보여 준다
function oneNow() {
  const su = db.setup,
    self = hand(),
    st = self && ['off', 'cup', 'beans'].includes(flow.step) ? 'cup' : flow.step,
    L = Math.max(0, flow.net()),
    g = L.toFixed(1),
    want = aimDose(),
    was = lastOf(su);
  if (st === 'off') return { name: '저울에 남은 무게', v: Math.max(0, flow.load).toFixed(1), u: 'g' };
  if (st === 'cup') return { name: '담을 원두', v: want, u: 'g', key: 'dose', by: 0.1, note: planAt('dose') };
  if (st === 'beans') {
    const d = r1(want - r1(L));
    return {
      name: '원두',
      v: g,
      u: 'g',
      fill: L / want,
      note: L < 1 ? `목표 ${want}g` : Math.abs(d) <= 0.2 ? '딱 맞아요' : d > 0 ? `${d.toFixed(1)}g 더` : `${(-d).toFixed(1)}g 많아요`,
    };
  }
  if (grindNow())
    return {
      name: '분쇄도',
      v: su.grind,
      key: 'grind',
      by: grinderOf(su.grinderId).step < 1 ? 0.1 : 1,
      note:
        planAt('grind') ||
        (was && was.setup.grind !== su.grind ? `지난번 ${was.setup.grind}` : st === 'glass' ? `물 ${su.water}℃` : self ? planAt('lift') : ''),
    };
  if (st === 'lift') {
    const pf = by(combos(), S.got.pfId),
      loss = S.got.beans != null && S.got.grounds != null ? r1(S.got.beans - S.got.grounds) : 0,
      tip = planAt('lift');
    if (S.got.grounds == null)
      return {
        name: '포터필터',
        v: (S.got.pf || L).toFixed(1),
        u: 'g',
        note: tip || (S.got.off != null ? '등록한 무게와 달라 원두 무게로 기록해요' : '설정에서 빈 무게를 재 두면 담긴 양도 나와요'),
      };
    return {
      name: '담긴 커피',
      v: S.got.grounds.toFixed(1),
      u: 'g',
      note: tip || [pf && pf.name, loss >= 0.3 && `${loss.toFixed(1)}g 줄었어요`].filter(Boolean).join(' · '),
    };
  }
  return {
    name: '물 온도',
    v: su.water,
    u: '℃',
    key: 'water',
    by: 1,
    note: planAt('water') || (!self && L > 2 ? `저울 ${g}g` : `예열 ${su.preheat}단계`),
  };
}
export const put = (n, v) => {
  if (n.dataset.v !== v) {
    n.innerHTML = v;
    n.dataset.v = v;
  }
};
const meter = (n, x) => {
  n.hidden = x == null;
  if (x != null) n.firstElementChild.style.width = Math.round(Math.min(1, Math.max(0, x)) * 1000) / 10 + '%';
};
// 이번 샷과 견줄 샷. 정해 둔 기준 샷이 없으면 같은 원두와 바스켓으로 내린 지난 샷
const rival = () => {
  const su = db.setup;
  return once(`rival ${su.beanId} ${su.basketId} ${su.grinderId}`, () => {
    const r = refShot(),
      l = [r, lastOf(su), ...beanShots(su.beanId).filter(s => how.same(s.setup, su))],
      s = l.find(s => sees(s, 'p')) || l.find(s => sees(s, 'f', 'w'));
    return s && { s, name: s === r ? '기준 샷' : '지난 샷' };
  });
};
// 준비하는 화면은 숫자 하나와 견줄 곡선, 추출하는 화면은 세 숫자와 곡선
function faces() {
  const idle = rec.mode === 'idle',
    link = linking(),
    g = idle && !link && sees((rival() || {}).s, 'p') ? rival() : null,
    el = $('echo');
  $('pair').hidden = !link;
  $('one').hidden = !idle || link;
  $('nums').hidden = $('live').hidden = idle;
  el.hidden = !g;
  if (g && el.dataset.v !== g.s.id + S.rev) {
    el.dataset.v = g.s.id + S.rev;
    el.innerHTML = `<p><b>${g.name}</b>${esc([`분쇄도 ${g.s.setup.grind}`, `${Math.round(g.s.endT)}초`, g.s.finalW != null && `${n1(g.s.finalW)}g`, score(g.s.taste)].filter(Boolean).join(' · '))}</p>${spark(g.s.data, g.s.endT, 'wide')}`;
  }
  if (link)
    put(
      $('pair'),
      ['scale', 'em']
        .map(r => {
          const st = gear[r].status,
            tap = st === 'off' && supported();
          return `<${tap ? 'button type="button" data-act="connect"' : 'div'} class="${st}"><i></i><b>${NAME[r]}</b><span>${{ on: '연결됨', retry: '찾는 중', off: '연결 전' }[st]}</span></${tap ? 'button' : 'div'}>`;
        })
        .join(''),
    );
  else if (idle) {
    const o = oneNow(),
      was = $('one-name').dataset.v;
    if (was && was !== o.name) glide($('one'), 0, 16, 300);
    put($('one-name'), o.name);
    put($('one-num'), esc(o.v) + (o.u ? `<small>${o.u}</small>` : ''));
    put($('one-note'), esc(o.note || ''));
    meter($('one-meter'), o.fill);
    $('one').classList.toggle('set', !!o.key);
    for (const [id, k] of [
      ['one-less', -1],
      ['one-more', 1],
    ]) {
      const b = $(id);
      b.hidden = !o.key;
      if (o.key) {
        b.dataset.key = o.key;
        b.dataset.step = k * o.by;
      }
    }
  } else {
    const s = readNow(),
      w = rec.have(s),
      y = db.setup.recipe.yield,
      no = '<i>–</i>',
      lack = r => gear[r].status === 'off' && !run.sim && !run.isSim,
      noP = s.p == null && lack('em'),
      noW = w == null && lack('scale');
    // 없는 기기의 자리는 비워 두지 않는다
    $('n-p').parentElement.hidden = noP;
    $('n-w').parentElement.hidden = noW;
    $('live').classList.toggle('nop', noP && !guided());
    $('live').classList.toggle('nof', noW);
    put($('n-t'), Math.max(0, rec.sec(now())).toFixed(1) + '<small>초</small>');
    put($('n-p'), s.p == null ? no : s.p.toFixed(1) + '<small>바</small>');
    put($('n-w'), w == null ? no : Math.max(0, w).toFixed(1) + `<small>/ ${y}g</small>`);
    meter($('n-meter'), w == null ? null : w / y);
    aims().forEach((x, i) => put($(['a-t', 'a-p'][i]), x));
  }
}
// 숫자마다 지금의 목표. 딱 맞출 값이 아니라 그 언저리면 된다. 흐름이 자리를 잡으면 시간은 목표 대신 이대로면 끝날 때를 말한다
let due = 0;
function aims() {
  const r = db.setup.recipe,
    on = rec.mode === 'run',
    pi = on && run.cue === 'pi' && r.piP > 0 && rec.sec(now()) < r.piT;
  if (rec.mode !== 'ready' && (!on || run.cue === 'now' || road.over || !(road.hand || guided()))) return ['', ''];
  if (Math.abs(road.end - due) > 0.7) due = Math.round(road.end);
  return [
    pi ? `적시기 ${r.piT}초 안팎` : road.sure ? `이대로면 ${due}초` : `${Math.round(road.due)}초 안팎`,
    pi
      ? `${r.piP}바 안팎`
      : on && road.away && road.stay
        ? '' // 이대로 두기로 했으면 목표 압력은 잊는다
        : r.endP === r.holdP
          ? `${r.holdP}바 안팎`
          : `${r.holdP}에서 ${r.endP}바로`,
  ];
}
// 추출하는 동안의 말. 잘되고 있으면 지금 하는 일만 말하고, 벗어났을 때도 목표에 맞추라고 다그치지 않는다. 고칠 것은 다음 샷으로 넘긴다
function telling(w, e) {
  const r = db.setup.recipe,
    c = run.cue,
    left = w == null ? '원하는 양이 되면 레버를 푸세요' : `${Math.max(0, r.yield - w).toFixed(0)}g 남음`,
    { pace, back } = road,
    pressed = pace === 'fast' ? '빠른 편' : '느린 편';
  if (c === 'now') return ['지금 레버 풀기', ''];
  if (c === 'soon') return ['곧 풀 준비', left];
  // 압력을 모르면 정해 둔 시간대로 알려 준다
  if (!road.hand && guided())
    return c === 'pi'
      ? [`적시기 ${Math.max(0, Math.ceil(r.piT - e))}`, `${r.piP}바로 가볍게 유지`]
      : c === 'ramp'
        ? [`천천히 ${r.holdP}바까지`, `${r.ramp}초에 걸쳐 올리기`]
        : [r.endP < r.holdP ? `${guideP(r, e).toFixed(1)}바로 서서히 풀기` : `${r.holdP}바 유지`, left];
  if (c === 'pi') return ['적시는 중', road.hand && e >= r.piT ? `준비되면 천천히 ${r.holdP}바까지` : ''];
  if (pace && !back) return ['압력은 이대로', `${pressed} · 조정은 다음 샷에서`];
  if (c === 'ramp') return ['가압 중', `천천히 ${r.holdP}바까지`];
  if (pace) return [`천천히 ${road.goal}바까지`, `${pressed} · 조금 ${pace === 'fast' ? '풀어도' : '더 눌러도'} 돼요`];
  if (road.shaky) return ['고르게 누르기', `${r.endP === r.holdP ? `${r.holdP}바` : '목표'}에 꼭 맞추지 않아도 돼요`];
  return [
    '추출 중',
    w == null ? left : road.sure && road.stay ? '흐름이 좋아요 · 압력은 이대로' : r.endP < r.holdP ? `${r.endP}바까지 서서히 풀기` : '',
  ];
}
const lowBattery = () =>
  ['scale', 'em']
    .filter(weak)
    .map(r => `${NAME[r]} 배터리 ${gear[r].battery}%`)
    .join(' · ');
export function strip() {
  seq();
  const el = $('strip'),
    m = rec.mode,
    r = db.setup.recipe,
    s = readNow(),
    w = rec.have(s),
    e = m === 'run' ? rec.sec(now()) : 0;
  let say = '',
    sub = '',
    acts = '';
  if (m === 'idle') {
    [say, sub, acts] = task();
    sub = lowBattery() || sub;
  } else if (m === 'ready') {
    const cup = run.follow && by(kit().cups, S.got.cup),
      auto = run.isSim || (db.settings.auto && gear.live('em'));
    say = !auto ? '레버를 내리면서 시작을 누르세요' : run.follow ? '물을 채우고 레버를 내리세요' : '레버를 내리세요';
    sub = [cup && cup.name, run.follow && `물 ${db.setup.water}℃`, planAt('ready')].filter(Boolean).join(' · ');
    acts = btn('cancel', '취소') + (auto ? '' : btn('start', '시작', true));
    // 저장된 컵과 무게가 다르면 묻는다. 답하지 않고 레버를 내려도 그대로 추출된다
    if (run.follow && S.got.ask) {
      say = '처음 보는 컵이에요';
      sub = `${flow.glass.toFixed(0)}g`;
      acts = btn('cup-pass', '그냥 추출') + btn('cup-save', '컵 추가', true);
    }
  } else if (m === 'run') {
    [say, sub] = telling(w, e);
    acts = btn('stop', '정지', true);
  } else {
    say = '마지막 방울 받는 중';
  }
  const box = $('view-go'),
    idle = m === 'idle',
    word = say.replace(/[\d.]+/g, '');
  if (box.classList.contains('prep') !== idle) glide(document.querySelector('.stage'), 0, 0, 320);
  else if (strip.word !== word) glide($('say'), 0, 6, 200);
  strip.word = word;
  box.classList.toggle('prep', idle);
  box.classList.toggle('busy', m === 'run' || m === 'settle');
  el.classList.toggle('now', m === 'run' && run.cue === 'now');
  put($('say'), esc(say));
  put($('sub'), esc(sub));
  put($('acts'), acts);
  faces();
}
export function drawLive() {
  if (S.view !== 'go' || rec.mode === 'idle') return;
  const r = db.setup.recipe,
    s = readNow(),
    d = rec.data,
    g = db.settings.ghost ? rival() : null,
    e = d && d.t.length ? d.t[d.t.length - 1] : 0,
    ready = rec.mode === 'ready',
    blind = !ready && !road.hand; // 압력을 모르면 정해 둔 곡선 위에 지금 눌러야 할 자리를 찍는다
  live.draw({
    data: d,
    live: true,
    ghost: g && g.s.data,
    road:
      road.path.length && (ready || (rec.mode === 'run' && run.cue !== 'now' && !road.over))
        ? {
            path: road.path,
            at: t => road.at(t),
            now: e,
            end: road.end,
            goal: `${r.yield}g`,
            marks: road.marks.map(([k, t, p]) => [t, p, k === 'pi' ? `적시기 ${r.piT}초` : `${Math.round(p * 2) / 2}바`]),
            dot: ready ? [0, s.p ?? 0] : blind ? [e, road.at(e)] : null,
          }
        : null,
    target: r.yield,
    xMax: Math.max(40, Math.ceil((Math.max(e, road.due) + 4) / 10) * 10),
  });
  live.value('p', s.p, blind && guided() ? `목표 <b>${road.at(e).toFixed(1)}</b>바` : '');
  live.value('f', s.f, g ? `<i></i>${g.name}` : '');
}
