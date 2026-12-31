// 설정 화면 (#gear), 기기 연결, 백업
import { db, localDate, dump, restore } from '../store.js';
import { embedded } from '../ai.js';
import { supported } from '../ble.js';
import { S } from './state.js';
import { esc, look, persist, toast, $, real, r1, opts } from './base.js';
import { gear, flow, kit, myBaskets, combos, flowUse, keepTrace, undose, following, listOf } from './session.js';
import { renderLog } from './log.js';
import { goTo } from './nav.js';

const seen = { w: [Infinity, -Infinity], p: 0 };
export const LEAST = { pf: 100, baskets: 8, cups: 15 };
const KINDS = [
  ['drink', '마시는 컵'],
  ['dose', '도징 컵'],
];
const NAMES = { pf: '포터필터', baskets: '바스켓', cups: '컵', tools: '도구' };
function kitRows(key) {
  const list = listOf(key),
    pf = key === 'pf',
    cup = key === 'cups',
    all = combos(),
    add = `<div class="acts2"><button class="btn" data-act="kit-add" data-kit="${key}">${NAMES[key]} 추가</button></div>`;
  const spec = (x, at) => `<input class="spec" ${at} data-k="spec" value="${esc(x.spec || '')}" placeholder="스펙" aria-label="스펙" maxlength="80">`,
    del = at => `<button class="link" data-act="kit-del" ${at}>삭제</button>`;
  if (key === 'tools')
    return (
      list
        .map((x, i) => {
          const at = `data-kit="tools" data-i="${i}"`;
          return `<div class="kit t"><input ${at} data-k="name" value="${esc(x.name)}" aria-label="이름" maxlength="40">${spec(x, at).replace('class="spec" ', '')}${del(at)}</div>`;
        })
        .join('') + add
    );
  const close = pf
    ? all.some((a, i) => all.some((b, j) => j > i && a.g && b.g && a.basketId !== b.basketId && Math.abs(a.g - b.g) < 3))
    : cup && list.some((a, i) => list.some((b, j) => j > i && a.g && b.g && Math.abs(a.g - b.g) < 2));
  return (
    list
      .map((x, i) => {
        const at = `data-kit="${key}" data-i="${i}"`,
          pick = pf
            ? ['basketId', '잴 때 바스켓', [['', '바스켓 빼고 잼'], ...myBaskets(x.basketId).map(b => [b.id, b.name + ' 끼움'])]]
            : cup
              ? ['kind', '쓰임', KINDS]
              : [
                  'convex',
                  '모양',
                  [
                    ['', '보통'],
                    ['1', '가변직경'],
                  ],
                ],
          now = x[pick[0]] === true ? '1' : x[pick[0]] || '';
        return x.off
          ? ''
          : `<div class="kit"><input ${at} data-k="name" value="${esc(x.name)}" aria-label="이름"><select ${at} data-k="${pick[0]}" aria-label="${pick[1]}">${opts(pick[2], now)}</select><input type="number" inputmode="decimal" step="0.1" ${at} data-k="g" value="${esc(x.g || '')}" placeholder="무게 g" aria-label="빈 무게 (g)"><button class="btn" data-act="kit-now" ${at}>저울에서 재기</button>${del(at)}${cup ? '' : spec(x, at)}</div>`;
      })
      .join('') +
    (close ? `<p class="tip">${pf ? '무게가 비슷한 조합이 있어 헷갈릴 수 있어요.' : '무게가 비슷한 컵이 있어 헷갈릴 수 있어요.'}</p>` : '') +
    add
  );
}
// 저울에 가만히 올려 둔 물건의 무게. 재는 중이던 순서는 저울을 비우면 처음부터 다시 시작한다
export function onScale(min) {
  const w = flow.load;
  if (!following() || !flow.still || w < min) return null;
  flow.reset(true);
  S.got = {};
  undose();
  flow.load = w;
  flow.still = true;
  return r1(w);
}
export const knownText = () => {
  const all = [...kit().pf, ...myBaskets()],
    n = all.filter(x => !(x.g > 0)).length;
  return !combos().some(c => c.g) ? '무게 재기 전' : n ? `무게 안 잰 것 ${n}개` : '모두 등록됨';
};
export const openRows = new Set();
$('view-gear').addEventListener(
  'toggle',
  e => {
    const id = e.target.dataset.row;
    if (id) openRows[e.target.open ? 'add' : 'delete'](id);
  },
  true,
);
let stale = false;
$('view-gear').addEventListener('focusout', () =>
  setTimeout(() => {
    if (stale && S.view === 'gear') renderGear(true);
  }, 400),
);
export function renderGear(soft) {
  const at = document.activeElement;
  stale = !!soft && $('view-gear').contains(at) && at.matches('input,select,textarea');
  if (stale) return liveGear();
  const card = (role, title) => {
    const d = gear[role];
    return `<div class="dev${d.status === 'on' ? ' on' : ''}" id="dev-${role}"><h3>${title}</h3><div class="val" data-live="${role}">–</div><p class="mute" data-info="${role}"></p><div>${d.status === 'on' ? `<button class="link" data-act="off" data-id="${role}">연결 끊기</button>${role === 'scale' ? ' <button class="link" data-act="tare" style="margin-left:20px">영점</button> <button class="link" data-act="stay" style="margin-left:20px">30분 뒤 꺼지게</button>' : ''}` : ''}</div></div>`;
  };
  const su = db.settings,
    on = k => (su[k] !== false ? ' checked' : ''),
    flowOn = su.follow !== false,
    left = unsaved().length;
  const row = (id, name, val, body, vid = '') =>
    `<details class="row" data-row="${id}"${openRows.has(id) ? ' open' : ''}><summary><span>${name}</span><b${vid && ` id="${vid}"`}>${val}</b></summary><div>${body}</div></details>`;
  const head = t => `<h3 class="day"><b>${t}</b></h3>`,
    sw = (name, attr, yes, sub) => `<label class="row check${sub ? ' sub' : ''}">${name}<input type="checkbox" ${attr}${yes}></label>`,
    g = db.grinders[0];
  $('view-gear').innerHTML = `<div class="top"><h2>설정</h2><button class="btn main" data-act="connect">기기 연결</button></div>
  ${supported() ? '' : `<p class="intro">${embedded() ? 'claude.ai 안에서는 기기를 연결할 수 없어요.' : 'Safari 확장 프로그램 beacio를 켜면 연결할 수 있어요.'}</p>`}
  <div class="gear">${card('scale', '저울')}${card('em', '압력계')}</div>
  ${head('내 도구')}
  ${row('pf', '포터필터와 바스켓', knownText(), `<p class="tip">퍽스크린은 빼고 재세요.</p>${kitRows('pf')}<p class="tip" id="why-basket"${myBaskets().every(b => b.g) ? ' hidden' : ''}>바스켓 무게도 재 두면 바꿔 끼워도 알아봐요.</p>${kitRows('baskets')}`, 'known')}
  ${row('tools', '그 밖의 도구', kit().tools.length ? kit().tools.length + '개' : '', kitRows('tools'))}
  ${flowOn ? row('cups', '컵', kit().cups.length ? kit().cups.length + '개' : '등록 전', `<p class="tip">컵을 저울에 올리고 추가를 누르세요.</p>${kitRows('cups')}`) : ''}
  ${row(
    'grind',
    '그라인더 한 단계',
    g ? esc(g.step) : '',
    db.grinders
      .map(
        (g, i) =>
          `<div class="kit g"><span>${esc(g.name)}</span><input id="g-step-${i}" aria-label="${esc(g.name)} 한 단계" data-grinder="${i}" data-k="step" type="number" inputmode="decimal" step="any" min="0.01" value="${esc(g.step)}"><select id="g-finer-${i}" aria-label="곱게 가는 방향" data-grinder="${i}" data-k="finer">${opts(
            [
              ['down', '작을수록 고움'],
              ['up', '클수록 고움'],
            ],
            g.finer,
          )}</select></div>`,
      )
      .join(''),
    'grind-now',
  )}
  ${head('추출')}
  ${sw('저울 순서 따라가기', 'data-seq="follow"', on('follow'))}${flowOn ? sw('원두 재기', 'data-seq="seqDose"', on('seqDose'), true) + sw('포터필터 재기', 'data-seq="seqPf"', on('seqPf'), true) : ''}
  ${sw('압력이 오르면 자동 시작', 'id="o-auto" data-opt="auto"', su.auto ? ' checked' : '')}${sw('소리로 알림', 'id="o-beep" data-opt="beep"', su.beep ? ' checked' : '')}
  <label class="row flat">레버를 푼 뒤 떨어지는 양 (g)<input id="o-drip" class="short" data-opt="drip" type="number" inputmode="decimal" step="0.1" value="${esc(su.drip)}"></label>
  ${head('앱')}
  <div class="row"><label class="flat" for="o-look">밝기<select id="o-look" data-opt="look">${opts(
    [
      ['auto', '자동'],
      ['light', '밝게'],
      ['dark', '어둡게'],
    ],
    su.look || 'auto',
  )}</select></label></div>
  ${row(
    'backup',
    '백업',
    left ? `저장 안 된 샷 ${left}개` : su.backupAt ? '모두 저장됨' : '',
    `<div class="acts2"><button class="btn main" data-act="backup-file">파일로 저장</button><label class="btn pick">파일에서 불러오기<input type="file" id="restore-file" accept=".json,application/json"></label></div>
    <details id="backup-text"><summary>글자로 옮기기</summary><div class="acts2"><button class="btn" data-act="backup">백업 복사</button><button class="btn" data-act="restore">이 백업으로 바꾸기</button></div><textarea id="backup" aria-label="백업 붙여 넣기" placeholder="여기에 붙여 넣기"></textarea></details>`,
  )}
  ${row('help', '연결이 안 될 때', '', `<p class="tip">부쿠 앱과 Bluefy를 완전히 닫고 다시 연결해 보세요.</p><div class="acts2"><button class="btn" data-act="connect-any">모든 기기에서 찾기</button><button class="btn" data-act="copy-test">확인 결과 복사</button></div><ul class="checks" id="checks"></ul><details id="raw-box"><summary>받은 신호</summary><pre id="raw"></pre></details>${BUILD ? `<p class="tip">버전 ${esc(BUILD)}</p>` : ''}`)}`;
  liveGear();
}
const rate = d => {
  const n = Date.now(),
    r = d.raw.filter(x => n - x.at < 3000 && x.ok).length;
  return r1(r / 3);
};
function checks() {
  const sc = gear.scale,
    em = gear.em,
    both = gear.bothMs / 1000,
    span = seen.w[1] - seen.w[0];
  return [
    ['저울 신호', gear.live('scale'), `초당 ${rate(sc)}번`],
    ['압력계 신호', gear.live('em'), `초당 ${rate(em)}번`],
    ['두 기기 동시에 30초', both >= 30, `${Math.min(999, Math.floor(both))}초`],
    ['저울에 물건 올렸다 내리기', span > 10, isFinite(span) && span > 0 ? `${r1(span)}g 변화` : '대기'],
    ['레버를 눌러 1바 넘기기', seen.p > 1, `최고 ${r1(seen.p)}바`],
    ['끊김 없음', (sc.count || em.count) > 0 && !(sc.drops + em.drops), `끊김 ${sc.drops + em.drops}회`],
  ];
}
export function liveGear() {
  if (gear.live('scale')) {
    seen.w[0] = Math.min(seen.w[0], gear.weight);
    seen.w[1] = Math.max(seen.w[1], gear.weight);
  }
  if (gear.live('em')) seen.p = Math.max(seen.p, gear.pressure);
  const s = gear.read(),
    st = { off: '연결 안 됨', on: '연결됨', retry: '다시 연결하는 중' },
    q = x => $('view-gear').querySelector(x);
  if (!q('#checks')) return;
  for (const [r, v, u] of [
    ['scale', s.w, 'g'],
    ['em', s.p, '바'],
  ]) {
    const el = q(`[data-live=${r}]`);
    el.classList.toggle('none', v == null);
    el.innerHTML = v == null ? (gear[r].status === 'off' ? '연결 안 됨' : '신호 없음') : v.toFixed(1) + `<small>${u}</small>`;
  }
  for (const r of ['scale', 'em'])
    q(`[data-info=${r}]`).textContent =
      gear[r].status === 'off' ? '' : [st[gear[r].status], gear[r].battery != null ? `배터리 ${gear[r].battery}%` : ''].filter(Boolean).join(' · ');
  q('#checks').innerHTML = checks()
    .map(
      ([n, ok, v]) =>
        `<li><i class="${ok ? 'y' : ''}" role="img" aria-label="${ok ? '확인됨' : '아직'}"></i><span>${n}</span><span class="mute num">${v}</span></li>`,
    )
    .join('');
  if (q('#raw-box').open)
    q('#raw').textContent =
      [...gear.scale.raw.slice(-4).map(x => '저울   ' + x.hex), ...gear.em.raw.slice(-4).map(x => '압력계 ' + x.hex)].join('\n') ||
      '아직 받은 신호가 없어요.';
}
export const BUILD = document.documentElement.dataset.build || '';
export const report = () =>
  [
    '플레어 샷 노트 연결 결과 ' + BUILD,
    navigator.userAgent,
    ...checks().map(([n, ok, v]) => `${ok ? 'O' : 'X'} ${n}: ${v}`),
    ...['scale', 'em'].flatMap(r => {
      const d = gear[r];
      return [`[${r}] ${d.name} 상태=${d.status} 정상=${d.count} 오류=${d.bad} 배터리=${d.battery}`, ...d.raw.slice(-4).map(x => '  ' + x.hex)];
    }),
  ].join('\n');
// 파일로 저장한 뒤에 새로 내린 샷
const unsaved = () => [...db.shots, ...(db.drips || [])].filter(s => real(s) && s.at > (db.settings.backupAt || 0));
// 샷이 꽤 쌓였을 때만 기록 화면에서 알린다
export const dueText = () => {
  const l = unsaved(),
    n = l.length,
    from = db.settings.backupAt || Math.min(...l.map(s => s.at));
  return n >= 10 || (n >= 3 && Date.now() - from > 14 * 864e5)
    ? `<div class="due"><p>백업하지 않은 샷 ${n}개</p><button class="link" data-act="backup-file">파일로 저장</button></div>`
    : '';
};
export function saveFile() {
  db.settings.backupAt = Date.now();
  persist();
  keepTrace();
  const a = document.createElement('a'),
    u = URL.createObjectURL(new Blob([dump(true)], { type: 'application/json' }));
  a.href = u;
  a.download = `flair-shot-notes-${localDate()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 6e4);
  toast('파일 앱에 저장돼요.');
  if (S.view === 'log') renderLog();
  else if (S.view === 'gear') renderGear();
}
export function bring(text) {
  const old = JSON.stringify(db),
    use = x => {
      const ok = restore(x);
      S.rev++;
      look();
      flowUse();
      flow.reset(true);
      S.got = {};
      S.talkId = null;
      S.filter = { bean: '', good: false };
      renderGear();
      return ok;
    };
  try {
    if (!use(text)) return toast('저장 공간이 모자라 불러오지 못했어요.');
  } catch {
    return toast('백업 내용을 읽을 수 없어요.');
  }
  toast(`샷 ${db.shots.filter(real).length}개를 불러왔어요.`, () => use(old));
}
// 새 방식의 복사를 막아 둔 브라우저에서는 예전 방식으로 한 번 더 해 본다
const copyOld = text => {
  const t = document.createElement('textarea'),
    was = document.activeElement;
  t.value = text;
  t.style.cssText = 'position:fixed;opacity:0';
  ($('dlg').open ? $('dlg') : document.body).append(t);
  t.select();
  const done = document.execCommand('copy');
  t.remove();
  if (was) was.focus({ preventScroll: true });
  return done;
};
export async function copy(text, ok) {
  try {
    await navigator.clipboard.writeText(text);
    toast(ok);
  } catch {
    if (copyOld(text)) return toast(ok);
    const b = $('backup');
    if (!b) return toast('이 브라우저가 복사를 막아 두었어요.');
    openRows.add('backup');
    b.closest('.row').open = true;
    $('backup-text').open = true;
    b.value = text;
    b.focus();
    b.select();
    toast('자동 복사가 안 돼요. 아래 칸의 글자를 직접 복사해 주세요.');
  }
}
export async function connect(any) {
  if (!supported()) {
    goTo('#gear');
    toast(embedded() ? 'claude.ai 안에서는 블루투스가 막혀 있어요.' : 'Safari 확장 프로그램 beacio를 켜 주세요.');
    return;
  }
  try {
    const role = await gear.connect(any);
    toast(role === 'em' ? '압력계를 연결했어요.' : '저울을 연결했어요.');
  } catch (e) {
    if (e && e.name === 'NotFoundError') toast('기기를 켜고 다시 눌러 주세요.');
    else toast('연결하지 못했어요. ' + (e && e.message ? e.message : ''));
  }
}
