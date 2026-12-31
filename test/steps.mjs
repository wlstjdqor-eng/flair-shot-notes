// 저울에 이것저것 올리고 내리는 사람을 흉내 내, 순서와 무게를 얼마나 맞게 알아보는지 센다 (실측이 아닌 모형)
// 블루투스 계산(Gear)은 진짜를 쓰고 시계만 빨리 돌린다. 저울은 영점 명령에 제각각 늦게 반응하고, 신호는 가끔 끊긴다
import { Gear, withSum } from '../js/ble.js';
import { Beat } from '../js/beat.js';
import { Shadow } from '../tools/replay.mjs';
const pkt = (g, f) => {
  const W = Math.round(Math.abs(g) * 100),
    F = Math.round(f * 100);
  return withSum([3, 11, 0, 0, 0, 1, g < 0 ? 45 : 43, W >> 16, (W >> 8) & 255, W & 255, 43, F >> 8, F & 255, 90, 0, 0, 0, 0, 0]);
};
const bar = p => {
  const P = Math.round(Math.max(0, p) * 100);
  return new Uint8Array([2, 27, 0, 0, P >> 8, P & 255, 80, 0, 0, 0]);
};
const STEP = 0.05;

// only: 상황을 고정해 볼 때. show: 이 번호의 샷만 자세히 적는다
export async function walk(count, { seed = 1, only = {}, show = null } = {}) {
  const real = { now: Date.now, set: globalThis.setTimeout },
    out = { n: 0, unsure: 0, miss: [], kinds: {} };
  let ms = 1e12;
  let x = 1;
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647,
    U = (a, b) => a + (b - a) * rnd(),
    P = p => rnd() < p,
    pick = l => l[Math.floor(rnd() * l.length)];
  Date.now = () => ms;
  try {
    for (let k = show ?? 0; k < (show == null ? count : show + 1); k++) {
      x = ((seed * 7919 + k * 104729) % 2147483646) + 1;
      for (let i = 0; i < 5; i++) rnd(); // 샷마다 제 씨앗을 써서, 코드를 고쳐도 같은 번호는 같은 상황이다
      const c = {
        lag: P(0.75) ? U(0.05, 0.5) : U(0.5, 1.2),
        scale: P(0.6) ? 'jump' : P(0.6) ? 'melt' : P(0.75) ? 'calm' : 'deaf', // 눈금이 한 번에 0으로 · 스르르 0으로 · 멈출 때까지 미룸 · 명령을 무시함
        soft: U(0.03, 0.2),
        delay: U(0.05, 0.25),
        wn: U(0, 0.06),
        start: P(0.7) ? U(-0.3, 0.3) : P(0.5) ? U(-150, -40) : U(-3, 3),
        useDose: P(0.88),
        usePf: P(0.88),
        known: pick(['all', 'all', 'pf', 'cups', 'none']),
        dose: U(17.4, 19),
        loss: U(0, 0.5),
        cupD: U(40, 200),
        cups: [U(50, 330), U(50, 330), U(50, 330)],
        left: P(0.25),
        heed: P(0.7),
        quick: U(0.35, 1.4),
        full: P(0.1),
        eager: P(0.06),
        back: P(0.15) ? pick(['empty', 'ground']) : null,
        twice: P(0.12),
        topping: P(0.12) ? U(8, 40) : 0,
        swap: P(0.2) ? pick(['other', 'same', 'fast']) : null,
        button: P(0.06) ? U(2, 30) : null,
        drops: P(0.2) ? U(0.3, 3) : 0,
        lost: P(0.1) ? [U(3, 60), U(0.3, 1.2)] : null,
        finger: P(0.25),
        knew: P(0.8),
        late: P(0.6) ? U(0.02, 0.15) : 0,
        jam: P(0.4) ? U(2, 8) : 0,
        busy: P(0.4) ? U(0.02, 0.2) : 0,
        gap: 2,
        ...only, // knew: 앞 샷에서 저울의 버릇을 보아 두었다. late, jam: 신호가 저마다 조금씩 늦고, 가끔 막혔다가 한꺼번에 온다. busy: 화면을 그리느라 늦게 들여다보는 비율. gap: 저울이 값을 보내는 간격(0.05초 단위)
      };
      for (let i = 1; i < 3; i++) while (c.cups.slice(0, i).some(g => Math.abs(g - c.cups[i]) < 5)) c.cups[i] += 6;
      while (c.cups.some(g => Math.abs(g - c.cupD) < 5 || Math.abs(g - c.cupD - c.dose) < 5)) c.cupD += 3;
      // 포터필터 둘과 바스켓 둘을 섞은 네 가지
      const pf = [U(450, 560), 0],
        bk = [U(20, 45), 0];
      pf[1] = pf[0] + U(12, 40);
      bk[1] = bk[0] + U(4, 8);
      const sets = [0, 1].flatMap(i => [0, 1].map(j => ({ id: `${i}${j}`, g: Math.round((pf[i] + bk[j]) * 10) / 10 }))),
        mine = pick(sets),
        total = mine.g + c.dose - c.loss;
      const reg = c.known === 'all' || c.known === 'pf',
        cupReg = c.known === 'all' || c.known === 'cups',
        use = {
          dose: c.useDose,
          pf: c.usePf,
          pfs: reg ? sets : sets.map(s => ({ ...s, g: null })),
          pfAll: reg,
          cups: cupReg
            ? [
                { id: 'd', g: Math.round(c.cupD * 10) / 10, kind: 'dose' },
                ...c.cups.slice(0, 2).map((g, i) => ({ id: 'c' + i, g: Math.round(g * 10) / 10, kind: 'drink' })),
              ]
            : [],
        };

      c.full = c.full && cupReg;
      const gear = new Gear(),
        log = [];
      let t = 0,
        on = c.left ? 230 : 0,
        blind = false,
        cup = null,
        go = null,
        app = null,
        ask = null;
      const said = [];
      gear.scale.status = gear.em.status = 'on';
      gear.scale.cmd = {
        writeValue: async () => {
          if (c.scale !== 'deaf') ask = t + c.lag;
        },
      };
      // 사람. [초, 무게]로 저울에 놓인 무게를 옮기거나, 앱이 알아볼 때까지 기다린다
      const person = (function* () {
        const rest = (a, b) => [U(a, b), on],
          put = function* (g) {
            yield [U(0.05, 0.2), g * U(1, 1.5)];
            yield [U(0.05, 0.25), g];
          },
          lift = function* () {
            if (P(0.5)) yield [U(0.05, 0.2), on + U(1, 40)];
            yield [U(0.05, 0.35), 0];
          };
        const look = function* (step, a, b) {
          if (c.heed) yield { step, max: 4 };
          yield rest(a, b);
        }; // 앱이 알아보면 움직이거나, 보지 않고 제 빠르기로 움직인다
        const pour = function* (g) {
          const from = on,
            n = 1 + Math.floor(U(0, 4));
          for (let i = 1; i <= n; i++) {
            yield [U(0.6, 2.5), from + ((g - from) * i) / n];
            if (i < n) yield rest(0.2, 1.4);
          }
        };
        yield rest(1.2, 3);
        if (c.left) {
          yield* lift();
          yield rest(1.2, 3);
        }
        if (c.useDose) {
          if (c.full) {
            yield* put(c.cupD + c.dose);
            yield rest(0.4, 0.6);
          } else {
            yield* put(c.cupD);
            if (c.eager) yield rest(0.05, 0.5);
            else yield* look('beans', c.quick * 0.6, c.quick * 1.6);
            blind = app.state !== 'beans' && !cupReg;
            yield* pour(c.cupD + c.dose - (c.finger ? 0.6 : 0));
          }
          yield rest(0.5, 2);
          if (c.finger && !c.full) {
            yield [0.15, on + U(3, 20)];
            yield rest(0.1, 0.5);
            yield [0.15, c.cupD + c.dose];
            yield rest(0.6, 2);
          }
          yield* lift();
          yield rest(2, 8);
          if (c.back) {
            yield* put(c.cupD + (c.back === 'empty' ? 0 : c.dose - c.loss));
            yield rest(0.6, 3);
            yield* lift();
            yield rest(1.5, 5);
          }
        }
        if (c.usePf) {
          yield* put(total);
          yield* look('lift', 0.8 + c.quick / 2, 1.5 + c.quick);
          if (c.twice) {
            yield* lift();
            yield rest(2, 6);
            yield* put(total);
            yield rest(1, 3);
          }
          if (c.topping) {
            yield* put(total + c.topping);
            yield rest(1, 3);
          }
          yield* lift();
          yield rest(1.5, 6);
        }
        cup = c.cups[0];
        yield* put(cup);
        if (c.swap) {
          yield rest(c.swap === 'fast' ? 0.3 : 1.2, c.swap === 'fast' ? 1.4 : 4);
          yield* lift();
          yield rest(0.4, 3);
          if (c.swap !== 'same') cup = c.cups[1 + Math.floor(U(0, 2))];
          yield* put(cup);
        }
        yield* look('ready', 1, 2);
        yield rest(1.5, 4);
        if (c.drops) {
          yield [0.5, on + c.drops];
          yield rest(1, 3);
        }
      })();
      let act = null,
        since = 0,
        from = on,
        zero = null,
        sm = on,
        melt = null,
        coffee = 0,
        flow = 0,
        off = null,
        gone = null,
        steady = 0,
        kept = null,
        shut = 0,
        due = 1;
      const q = [],
        mail = { scale: [], em: [] },
        base = ms,
        beat = new Beat();
      app = new Shadow({
        use,
        goal: 42,
        send: at => {
          if (app.zero.expect(at)) gear.tare();
        },
      });
      app.zero.quick = c.knew && c.scale === 'jump';
      if (c.left) app.flow.reset(true);
      let was = null;
      const post = (to, b) => mail[to].push([Math.max(t + c.late * rnd(), ...mail[to].slice(-1).map(m => m[0])), b]);
      const next = () => {
        const { value, done } = person.next();
        since = t;
        from = on;
        act = done ? null : value;
        if (done) go = t;
      };
      next();
      for (let i = 0; i < 6000 && !app.shots.length; i++) {
        t = i * STEP;
        ms = base + i * 1000 * STEP;
        while (go == null) {
          if (act.step) {
            if (app.state === act.step && !said.includes(act)) {
              said.push(act);
              act.max = t - since + U(0.2, 0.9);
            }
            if (t - since < act.max) break;
            next();
            continue;
          }
          const u = act[0] > 0 ? (t - since) / act[0] : 1;
          if (u >= 1) {
            on = act[1];
            next();
            continue;
          }
          on = from + (act[1] - from) * u;
          break;
        }
        const e = go == null ? -9 : t - go,
          bars = e < 0 ? 0 : off != null ? Math.max(0, 6 - (t - off) * 9) : e < 8 ? Math.min(2, e) : Math.min(6, 2 + (e - 8));
        if (off == null && coffee > 40) off = t;
        flow += ((e > 9 && off == null ? 2 : 0) - flow) * 0.08;
        if (e > 0 && gone == null) coffee += flow * STEP;
        if (off != null && gone == null && t > off + 4) {
          gone = t;
          kept = coffee;
        }
        const now = gone != null ? 0 : on + coffee,
          prev = sm,
          a = Math.min(1, STEP / c.soft);
        sm += (now - sm) * a;
        steady = Math.abs(sm - prev) < 0.05 ? steady + 1 : 0;
        if (zero == null) zero = c.left ? 0 : -c.start;
        const press = c.button != null && t > c.button && go == null && steady > 5;
        if (press) {
          c.button = null;
          c.pressed = [Math.round(t * 10) / 10, Math.round(now)];
        }
        if (press || (ask != null && t >= ask && (c.scale !== 'calm' || steady > 5 || t > ask + 1.5))) {
          if (c.scale === 'melt') melt = (melt || 0) + sm - zero;
          zero = sm;
          if (!press) ask = null;
        }
        if (melt) melt -= melt * a;
        q.push(sm - zero + (melt || 0));
        if (q.length > 40) q.shift();
        const v = q[Math.max(0, q.length - 1 - Math.round(c.delay / STEP))];
        if (i % c.gap === 0 && !(c.lost && t > c.lost[0] && t < c.lost[0] + c.lost[1]))
          post('scale', pkt(Math.round((v + (rnd() - 0.5) * 2 * c.wn) * 10) / 10, flow));
        if (i % 2) post('em', bar(bars + rnd() * 0.04));
        if (c.jam && t > shut && P(STEP / c.jam)) shut = t + U(0.15, 0.45);
        for (const to of ['scale', 'em']) while (t >= shut && mail[to].length && mail[to][0][0] <= t + 1e-9) gear.receive(to, mail[to].shift()[1]);
        if (i >= due) {
          due = i + 2 + (P(c.busy) ? 1 + Math.floor(rnd() * 5) : 0);
          {
            const beats = beat.take(t, gear.fetch());
            app.tick(t, { ...gear.read(800), old: t - beat.got }, beats);
          }
          if (app.state !== was) log.push(`${t.toFixed(1)} ${(was = app.state)}`);
          if (show === k && (i % 10 === 1 || only.all))
            console.log(
              t.toFixed(1),
              '실제',
              now.toFixed(1),
              '눈금',
              gear.read(800).w?.toFixed(1),
              '앱',
              app.zero.w?.toFixed(1),
              app.state,
              app.flow.load.toFixed(1),
              app.zero.fall ? '…' : app.zero.due ? '·' : '',
            );
        }
      }
      const s = app.shots[0],
        bad = [],
        far = (a, b, d) => a == null || Math.abs(a - b) > d,
        had = (kept ?? coffee) + c.drops;
      out.n++;
      if (!s) bad.push('추출이 적히지 않음 ' + app.state);
      else {
        if (c.useDose && !blind && far(s.beans, c.dose, 0.3)) bad.push(`원두 ${s.beans} ≠ ${c.dose.toFixed(1)}`);
        if (c.usePf && far(s.pf, total, 0.4) && far(s.pf, total + c.topping, 0.4)) bad.push(`포터필터 ${s.pf} ≠ ${total.toFixed(1)}`);
        if (c.usePf && reg && !blind && (far(s.grounds, c.dose - c.loss, 0.5) || s.pfId !== mine.id))
          bad.push(`담긴 커피 ${s.grounds} ${s.pfId} ≠ ${(c.dose - c.loss).toFixed(1)} ${mine.id}`);
        // 모르겠다고 하는 것은 틀린 것과 따로 센다
        if (s.glass == null) out.unsure++;
        else if (far(s.glass, cup, 1)) bad.push(`컵 ${s.glass} ≠ ${cup.toFixed(1)}`);
        if (far(s.finalW, had, 1)) bad.push(`추출량 ${s.finalW} ≠ ${had.toFixed(1)}`);
        if (far(s.from, go, 1)) bad.push(`시작 ${(s.from - go).toFixed(1)}`);
      }
      const kind = (out.kinds[c.scale] = out.kinds[c.scale] || [0, 0]);
      kind[1]++;
      if (bad.length) {
        kind[0]++;
        out.miss.push({ k, bad: bad.join(', '), log: log.join(' → '), c });
      }
      if (show === k)
        console.log(
          JSON.stringify(c, (a, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)),
          '\n',
          log.join(' → '),
          '\n',
          bad.join(', ') || '맞음',
          JSON.stringify(s),
        );
      if (k % 20 === 0) await null;
    }
  } finally {
    Date.now = real.now;
    globalThis.setTimeout = real.set;
  }
  out.rate = 1 - out.miss.length / out.n;
  return out;
}
