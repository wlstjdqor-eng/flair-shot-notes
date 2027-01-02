// 핸드드립 추출 (#dripgo). 저울에 올라오는 것을 따라 넘어가고, 붓는 동안에는 0.1초마다 다시 그린다
import { db, uid } from '../store.js';
import { supported } from '../ble.js';
import { embedded } from '../ai.js';
import { bypassOf, clockOf, endOf, iceOf, ratioOf, stagesOf } from '../drip.js';
import { ACTS, HIGH, SHAPES } from '../recipes.js';
import { lose } from '../fresh.js';
import { Pot, hand } from '../pot.js';
import { draw, shape } from '../pours.js';
import { S } from './state.js';
import { $, by, beanName, esc, glide, n1, persist, r1, real, toast } from './base.js';
import { gear, flow, now, beep, following } from './session.js';
import { weak } from './brew.js';
import { put } from './go.js';
import { mine } from './drip.js';
import { bare } from '../next.js';
import { goTo } from './nav.js';

export const pot = new Pot();
// alone: 저울 없이 손으로 넘긴다(step: 0 원두, 1 분쇄도, 2 물). sim: 연습. shot: 방금 끝난 것
const me = { alone: false, step: 0, sim: null, simAt: 0, shot: null, demo: false, setup: null, seen: 0, fill: [-1, 0], rung: '' };
export const pouringNow = () => pot.step === 'run';
const solo = () => me.alone && !following(),
  linking = () => pot.step !== 'run' && pot.step !== 'done' && !following() && !me.alone && !me.sim;
const btn = (act, t, main) => `<button class="btn${main ? ' main' : ''}" data-act="${act}">${t}</button>`;
const plan = () => {
  const su = me.setup || mine();
  return { dose: su.dose, stages: stagesOf(su), end: endOf(su), ice: bed() };
};
// 서버에 먼저 담을 얼음 g. 나중에 넣거나 얼음이 적히지 않은 레시피면 0
const bed = () => {
  const x = iceOf(me.setup || mine());
  return x && !x.late ? x.g : 0;
};
// 다 내린 뒤에 할 일
const after = su => {
  const x = iceOf(su);
  if (bypassOf(su)) return `컵에 뜨거운 물 ${bypassOf(su)}g을 더해 주세요`;
  return x ? (x.late ? `얼음 ${x.g}g을 넣고 차가워질 때까지 저어 주세요` : '얼음이 녹게 서버를 저어 주세요') : '';
};

// 저울이 보낸 값 하나. 원두를 고르는 동안에는 따라가지 않는다
export function potFeed(t, L, still) {
  if (me.sim) return;
  if (S.view !== 'dripgo' && !(S.view === 'dripplan' && !$('dlg').open)) return;
  if (pot.step !== 'run' && !following()) return;
  took(pot.feed(t, L, still, plan()));
}
function took(ev) {
  if (!ev) return;
  me.seen = now();
  if (['beans', 'put', 'rinse'].includes(ev)) beep(ev === 'beans' ? 880 : 660);
  if (ev === 'start') started();
  if (ev === 'due') beep(880, 2);
  if (ev === 'fill') beep(1175);
  if (ev === 'drop' || ev === 'undo') {
    S.dripping = false;
    me.setup = null;
  }
  if (ev === 'done') return finish();
  if (S.view === 'dripplan' && ['beans', 'rinse', 'start'].includes(ev)) goTo('#dripgo');
}
function started() {
  S.dripping = true;
  me.setup = mine();
  me.shot = null;
  me.fill = [-1, 0];
  me.rung = '';
  beep(660);
  if ($('dlg').open) $('dlg').close();
}
// 저울 신호가 없는 동안에도 시간은 간다
export function dripTick(t) {
  if (me.sim) {
    const s = t - me.simAt;
    took(pot.feed(t, me.sim(s), false, plan()));
  } else if (pot.step === 'run' && (pot.blind || !gear.live('scale'))) took(pot.feed(t, null, false, plan()));
  if (S.view === 'dripgo') paintDrip();
}
export const dripActs = {
  // 저울이 있으면 저울에 있는 데서 이어 가고, 손으로 넘길 때는 처음부터
  'drip-go': () => {
    if (!following() || now() - me.seen > 1800) forget();
    me.step = 0;
    goTo('#dripgo');
  },
  'drip-alone': () => {
    me.alone = true;
    paintDrip();
  },
  'drip-next': () => {
    if (solo()) me.step++;
    else pot.skip();
    paintDrip();
  },
  'drip-reset': () => {
    pot.reset(flow.load > 5);
    me.step = 0;
    paintDrip();
  },
  'drip-start': () => {
    pot.begin(now(), plan().stages, solo());
    started();
    paintDrip();
  },
  'drip-brew': () => {
    pot.brew();
    started();
    paintDrip();
  },
  'drip-sim': () => {
    const { stages, end } = plan();
    me.sim = hand(stages, end);
    me.simAt = now();
    pot.reset();
    pot.begin(now(), stages);
    started();
    paintDrip();
  },
  'drip-stop': () => {
    if (pot.sec(now()) < 20) {
      leave();
      toast('너무 짧아서 기록하지 않았어요.');
      return paintDrip();
    }
    pot.stop(now());
    finish();
  },
  'drip-del': () => {
    const s = me.shot,
      i = db.drips.indexOf(s),
      used = back => lose(by(db.beans, s.setup.beanId), s, back);
    if (i >= 0) db.drips.splice(i, 1);
    used(false);
    persist();
    goTo('#dripplan');
    toast('기록하지 않았어요.', () => {
      db.drips.splice(Math.max(0, i), 0, s);
      used(true);
      persist();
      if (S.view === 'dripplan') goTo('#dripplan');
    });
  },
  'drip-end': () => goTo(me.shot && !me.demo ? '#dripshot/' + me.shot.id : '#dripplan'),
};
// 끝났다. 결과를 저장하고 그 자리에서 보여 준다
function finish() {
  const su = me.setup,
    { sim } = me;
  beep(520);
  S.dripping = false;
  me.sim = null;
  me.demo = !!sim;
  me.shot = {
    id: uid(),
    at: Date.now(),
    setup: { ...bare(su), dose: pot.beans ?? su.dose, way: { ...su.way } },
    data: pot.data,
    starts: pot.starts.map(r1),
    endT: pot.endT,
    w: pot.blind ? null : r1(pot.w),
  };
  if (!sim) {
    me.shot.setup.dose = su.dose; // 다음에도 담으려던 양에서 시작한다
    if (pot.beans != null) me.shot.beans = pot.beans;
    db.drips = [me.shot, ...(db.drips || [])];
    persist();
  }
  if (S.view === 'dripgo') paintDrip();
}
// 재 둔 원두를 잊고 처음부터. 다른 원두를 골랐거나 한참 지났을 때
export const forget = () => pot.reset(pot.full);
// 추출 화면을 떠났다. 끝난 것은 치우고, 재 둔 원두는 이어 간다
export function leave() {
  S.dripping = false;
  if (pot.step === 'wet') pot.drop();
  if (me.sim || me.shot || pot.step === 'done' || pot.step === 'run') {
    const { sim } = me;
    me.sim = me.shot = me.setup = null;
    pot.reset(!sim && flow.load > 5);
    me.step = 0;
  }
}

// 처음 부을 때의 스위치와 모양
const begins = () => {
  const [x] = plan().stages;
  return `스위치는 ${x.sw === 'close' ? '닫고' : '열고'}${mine().way.steps ? ` · ${SHAPES[x.shape][0]}` : ''}`;
};
// 준비하는 동안 지금 할 일과 숫자 하나
function prep() {
  const su = mine(),
    bean = su.beanId ? beanName(su.beanId) : '',
    grinder = (by(db.grinders, su.grinderId) || {}).name,
    dose = { name: '담을 원두', v: n1(su.dose), u: 'g', key: 'dose', by: 0.5, note: `물 ${n1(su.pour)}g · 1:${ratioOf(su)}` },
    grind = { name: '분쇄도', v: su.grind, key: 'grind', by: (by(db.grinders, su.grinderId) || {}).step < 1 ? 0.5 : 1, note: grinder },
    water = { name: '물 온도', v: su.water, u: '℃', key: 'water', by: 1, note: `뜸 ${plan().stages[0].to}g부터` };
  if (linking()) {
    const seek = gear.scale.status === 'retry',
      can = supported();
    return {
      on: -1,
      say: seek ? '저울을 다시 찾는 중' : can ? '저울을 연결해 주세요' : '여기서는 기기를 연결할 수 없어요',
      sub: can || embedded() ? '' : 'Safari 확장 프로그램 beacio를 켜 주세요',
      acts:
        ((db.drips || []).some(real) ? '' : btn('drip-sim', '연습')) +
        btn('drip-alone', '연결 없이 내리기', !can) +
        (can ? btn('connect', '저울 연결', true) : ''),
    };
  }
  const re = btn('drip-reset', '처음부터'),
    cold = bed() ? `서버에 얼음 ${bed()}g을 담아서` : '';
  if (solo())
    return [
      { on: 0, say: '원두를 재 주세요', sub: bean, one: dose, acts: btn('drip-next', '다음', true) },
      {
        on: 1,
        say: '갈아서 드리퍼에 담아 주세요',
        sub: bed() ? `필터를 먼저 적시고, 서버에 얼음 ${bed()}g` : '필터를 먼저 적셔 주세요',
        one: grind,
        acts: re + btn('drip-next', '다음', true),
      },
      { on: 2, say: '물을 부으면서 시작을 누르세요', sub: begins(), one: water, acts: re + btn('drip-start', '시작', true) },
    ][Math.min(2, me.step)];
  if (!gear.live('scale')) return { on: 0, say: '저울을 다시 찾는 중', sub: '', one: dose, acts: btn('connect', '저울 연결') };
  const skip = btn('drip-next', '건너뛰기');
  if (pot.full)
    return { on: 0, say: '저울을 비워 주세요', sub: '', one: { name: '저울에 남은 무게', v: Math.max(0, flow.load).toFixed(1), u: 'g' }, acts: skip };
  if (pot.step === 'wet')
    return {
      on: 2,
      say: '물을 비우고 다시 올려 주세요',
      sub: cold,
      one: { name: '필터를 적신 물', v: Math.round(pot.w), u: 'g' },
      acts: btn('drip-brew', '바로 추출'),
    };
  if (pot.step === 'ready' && !pot.rinsed && !pot.loaded)
    return { on: 2, say: '필터를 적셔 주세요', sub: '적셨으면 커피를 담아 주세요', one: water, acts: re + btn('drip-start', '시작') };
  if (pot.step === 'ready')
    return {
      on: 3,
      say: pot.loaded ? '물을 부으면 시작해요' : '커피를 담고 물을 부으면 시작해요',
      sub: begins(),
      one: water,
      acts: re + btn('drip-start', '시작'),
    };
  if (pot.step === 'off' && pot.loaded)
    return { on: 3, say: '드리퍼를 다시 올려 주세요', sub: begins(), one: water, acts: re + btn('drip-start', '시작') };
  if (pot.step === 'off' && pot.rinsed) return { on: 2, say: '물을 비우고 다시 올려 주세요', sub: cold, one: water, acts: re };
  if (pot.step === 'off' && (pot.beans != null || pot.skipped))
    return { on: 1, say: '갈고, 드리퍼를 올려 주세요', sub: `물 ${su.water}℃ 준비`, one: grind, acts: re + btn('drip-start', '시작') };
  if (pot.step === 'off') return { on: 0, say: '도징 컵이나 드리퍼를 올려 주세요', sub: bean, one: dose, acts: skip };
  const g = pot.net,
    d = r1(su.dose - r1(g)),
    done = pot.beans != null && Math.abs(pot.beans - g) < 0.5;
  return {
    on: 0,
    say: done ? '갈고, 드리퍼를 올려 주세요' : '원두를 담아 주세요',
    sub: bean,
    one: {
      name: '원두',
      v: g.toFixed(1),
      u: 'g',
      fill: g / su.dose,
      note: g < 1 ? `목표 ${n1(su.dose)}g` : Math.abs(d) <= 0.2 ? '딱 맞아요' : d > 0 ? `${d.toFixed(1)}g 더` : `${(-d).toFixed(1)}g 많아요`,
    },
    acts: re + skip,
  };
}
const turn = x => ({ open: '스위치를 열고 ', close: '스위치를 닫고 ' })[x.sw] || '';
// 붓는 동안의 말. 할 일 하나만 말하고, 선에 맞추라고 다그치지 않는다
// how: 옆에 보여 줄 붓는 법 { kind 그림, x 붓는 차례, when }
function telling(t) {
  const { stages, i } = pot,
    end = pot.endAt(plan().end),
    s = pot.sec(t),
    x = stages[i],
    next = stages[i + 1],
    stop = (n, main) => btn('drip-stop', n, main);
  // 돌리거나 고르려고 들었다. 놓으면 그대로 이어진다
  if (pot.lifted(t) && !(pot.last && pot.soon(plan().end)))
    return {
      say: '다시 올리면 이어져요',
      sub: pot.last && pot.filled ? '다 내렸으면 그대로 두세요' : '',
      acts: stop(pot.last && pot.filled ? '끝' : '정지'),
      how: { kind: 'swirl', job: 'swirl', when: '지금' },
    };
  if (!pot.filled)
    return {
      say: i ? `${x.to}g까지 붓기` : `${next ? '뜸 ' : ''}${x.to}g까지`,
      sub: [x.hint, i ? turn(x).trim() : ''].filter(Boolean).join(' · '),
      acts: stop('정지'),
      cue: pot.blind && i > 0 && s - pot.starts[i] < 3,
      how: { kind: x.shape, x, when: '지금' },
    };
  // 다 부은 뒤에 할 일(스위치, 돌리기). 늦게 다 부었으면 그만큼 밀린다
  if (me.fill[0] !== i) me.fill = [i, s];
  const jobs = x.then.map(([sec, k]) => ({ k, at: Math.max(pot.starts[i] + sec, me.fill[1]) })),
    pour = next ? pot.at(i + 1) : Infinity,
    job = jobs.findLast(j => j.at <= s),
    soon = jobs.find(j => j.at > s),
    then = soon && soon.at < pour ? { at: soon.at, sub: ACTS[soon.k][1] } : next && { at: pour, sub: `${turn(next)}${next.to}g까지` },
    how = next && { kind: next.shape, x: next, when: clockOf(pour) };
  if (job && s < pour && s - job.at < (job.k === 'cool' ? 999 : 7))
    return {
      say: ACTS[job.k][0],
      sub: then ? `${clockOf(then.at)}에 ${then.sub}` : `${clockOf(end)}쯤 끝`,
      acts: stop('정지'),
      cue: job.k === 'open' || job.k === 'close',
      ring: `${i}${job.k}${job.at}`,
      how: { kind: job.k === 'stir' ? 'swirl' : job.k, job: job.k, when: '지금' },
    };
  if (!then)
    return {
      say: '다 내려오면 드리퍼를 들어 주세요',
      sub: `${clockOf(end)}쯤`,
      acts: stop('끝', true),
      how: { kind: 'open', job: 'wait', when: clockOf(end) },
    };
  const left = Math.ceil(then.at - s);
  return left > 0
    ? {
        say: `기다리기 ${left > 99 ? clockOf(left) : left}`,
        sub: `다음은 ${then.sub}`,
        acts: stop('정지'),
        how: soon && soon.at < pour ? { kind: soon.k, job: soon.k, when: clockOf(soon.at) } : how,
      }
    : { say: `${turn(next)}${next.to}g까지 부어 주세요`, sub: next.hint, acts: stop('정지'), cue: true, how: { ...how, when: '지금' } };
}
// 스위치가 지금 어떻게 있어야 하는지
function valve(s) {
  let on = 'open';
  pot.stages.slice(0, pot.i + 1).forEach((x, i) => {
    if (x.sw) on = x.sw;
    for (const [sec, k] of x.then) if ((k === 'open' || k === 'close') && (i < pot.i || pot.starts[i] + sec <= s)) on = k;
  });
  return on === 'open' ? '열림' : '닫힘';
}
// 붓는 모양과 높이와 빠르기. 기다리는 동안에는 다음에 부을 것을 미리 보여 준다
function guide(h, s) {
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`,
    [name, how] = h.job ? [h.job === 'wait' ? '기다리기' : ACTS[h.job][1], h.job === 'swirl' ? SHAPES.swirl[1] : ''] : SHAPES[h.kind];
  return `${shape(h.kind)}<p><small>${h.when}</small><b>${name}</b>${how ? `<span>${how}</span>` : ''}</p><dl>${h.x ? row('주전자', HIGH[h.x.high]) + row('빠르기', `${h.x.rate}g/초쯤`) : ''}${row('스위치', valve(s))}</dl>`;
}
let word = '';
export function paintDrip() {
  if (S.view !== 'dripgo') return;
  const t = now(),
    box = $('view-dripgo'),
    run = pot.step === 'run',
    done = pot.step === 'done' && me.shot,
    idle = !run && !done,
    o = idle
      ? prep()
      : run
        ? telling(t)
        : {
            say: me.demo ? '연습이 끝났어요' : '다 내렸어요',
            sub: after(me.shot.setup) || (me.demo ? '' : esc(beanName(me.shot.setup.beanId))),
            acts: (me.demo ? '' : btn('drip-del', '기록 안 함')) + btn('drip-end', me.demo ? '완료' : '맛 적기', true),
          },
    su = (!idle && me.setup) || mine(),
    { stages, end } = plan(),
    low = weak('scale') && idle ? `저울 배터리 ${gear.scale.battery}%` : '';
  const list = idle
    ? [
        ['원두', `${n1(pot.beans ?? su.dose)}g`],
        ['분쇄도', su.grind],
        ['온도', `${su.water}℃`],
        ['물', `${n1(su.pour)}g`],
      ]
    : stages.map(s => ['', '']);
  const on = idle ? o.on : run ? pot.i : 99;
  $('d-seq').style.setProperty('--n', list.length);
  put(
    $('d-seq'),
    list
      .map(
        ([n, v], i) =>
          `<li class="${i === on && !(run && pot.filled && pot.last) ? 'on' : i <= on ? 'ok' : ''}"${i === on ? ' aria-current="step"' : ''}><span>${n}</span><b>${esc(v)}</b></li>`,
      )
      .join(''),
  );
  if (run && o.ring && me.rung !== o.ring) {
    me.rung = o.ring;
    beep(880, 2);
  }
  $('d-how').hidden = !run;
  if (run) put($('d-how'), guide(o.how, pot.sec(t)));
  const bare = o.say.replace(/[\d.:]+/g, '');
  if (box.classList.contains('prep') !== idle) glide(box.querySelector('.stage'), 0, 0, 320);
  else if (word !== bare) glide($('d-say'), 0, 6, 200);
  word = bare;
  box.classList.toggle('prep', idle);
  box.classList.toggle('busy', run);
  $('d-strip').classList.toggle('now', !!o.cue);
  put($('d-say'), esc(o.say));
  put($('d-sub'), low || o.sub);
  put($('d-acts'), o.acts);
  const link = linking();
  $('d-pair').hidden = !link;
  $('d-one').hidden = !idle || link;
  $('d-nums').hidden = $('d-live').hidden = idle;
  if (link) {
    const st = gear.scale.status,
      tap = st === 'off' && supported();
    put(
      $('d-pair'),
      `<${tap ? 'button type="button" data-act="connect"' : 'div'} class="${st}"><i></i><b>저울</b><span>${{ on: '연결됨', retry: '찾는 중', off: '연결 전' }[st]}</span></${tap ? 'button' : 'div'}>`,
    );
  } else if (idle) big(o.one);
  else numbers(t, done, stages, end);
}
function big(o) {
  const was = $('d-name').dataset.v;
  if (was && was !== o.name) glide($('d-one'), 0, 16, 300);
  put($('d-name'), o.name);
  put($('d-num'), esc(o.v) + (o.u ? `<small>${o.u}</small>` : ''));
  put($('d-note'), esc(o.note || ''));
  bar($('d-fill'), o.fill);
  $('d-one').classList.toggle('set', !!o.key);
  for (const [id, k] of [
    ['d-less', -1],
    ['d-plus', 1],
  ]) {
    const b = $(id);
    b.hidden = !o.key;
    if (o.key) {
      b.dataset.key = o.key;
      b.dataset.step = k * o.by;
    }
  }
}
const bar = (n, x) => {
  n.hidden = x == null;
  if (x != null) n.firstElementChild.style.width = Math.round(Math.min(1, Math.max(0, x)) * 1000) / 10 + '%';
};
function numbers(t, done, stages, end) {
  const x = stages[pot.i],
    blind = pot.blind,
    s = pot.sec(t);
  put($('d-t'), done ? (me.shot.endT == null ? '<i>–</i>' : clockOf(me.shot.endT)) : clockOf(Math.floor(s)));
  put($('d-at'), done || blind ? '' : `${clockOf(pot.endAt(end))}쯤 끝`);
  $('d-f').parentElement.hidden = blind;
  put($('d-flab'), done ? '비율' : '유량');
  if (!blind) put($('d-f'), done ? `1:${r1(me.shot.w / (me.shot.beans ?? me.shot.setup.dose))}` : `${pot.flow.toFixed(1)}<small>g/초</small>`);
  put($('d-w'), blind ? `${x.to}<small>g까지</small>` : `${Math.round(pot.w)}<small>${done ? 'g' : `/ ${x.to}g`}</small>`);
  bar($('d-meter'), blind || done ? null : (pot.w - x.from) / (x.to - x.from));
  // 앞으로 부을 때는 손을 따라 밀린다
  const moved = done
    ? stages
    : stages.map((x, j) => ({ ...x, at: j <= pot.i ? (pot.starts[j] ?? x.at) : Math.max(pot.at(j), pot.filled && j === pot.i + 1 ? s : 0) }));
  draw($('d-plot'), {
    data: pot.data,
    stages: moved,
    end: done ? end : pot.endAt(end),
    now: done ? (me.shot.endT ?? pot.data.t.at(-1) ?? 0) : s,
    i: pot.i,
    live: !done,
    whole: !!done || blind,
  });
}
addEventListener('resize', () => paintDrip());
