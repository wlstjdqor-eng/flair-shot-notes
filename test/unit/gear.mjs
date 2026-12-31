// 기기 연결과 끊김
import { hex, Gear, SCALE, EM } from '../../js/ble.js';
import assert from 'node:assert/strict';
import { pkt, count } from './common.mjs';

// 가짜 블루투스 기기로 연결 흐름 확인
const fake = (name, def) => {
  const listeners = {},
    wrote = [];
  const ch = { addEventListener: (_, f) => (ch.f = f), startNotifications: async () => {} };
  const cmd = { writeValue: async b => wrote.push(hex(b)) };
  const dev = {
    name,
    wrote,
    emit: b => ch.f({ target: { value: new DataView(b.buffer) } }),
    addEventListener: (e, f) => (listeners[e] = f),
    drop: () => listeners.gattserverdisconnected && listeners.gattserverdisconnected(),
    gatt: {
      disconnect() {},
      connect: async () => ({
        getPrimaryService: async u => {
          if (u !== def.svc) throw new Error('none');
          return { getCharacteristic: async c => (c === def.cmd ? cmd : ch) };
        },
      }),
    },
  };
  return dev;
};
const gear = new Gear(),
  sc = fake('BOOKOO_SC', SCALE),
  em = fake('BOOKOO_EM', EM);
assert.equal(await gear.attach(em), 'em');
assert.equal(await gear.attach(sc), 'scale');
assert.deepEqual(em.wrote, ['02 0c 01 00 00 00 0f']);
em.emit(new Uint8Array([2, 0x1b, 0, 0, 2, 0x58, 77, 0, 0, 0]));
sc.emit(pkt(120, 1.2));
assert.deepEqual(gear.read(), { p: 6, f: 1.2, w: 120 });
assert.deepEqual([gear.read(-1).p, gear.read(-1).w], [null, null]);
await gear.tare();
assert.deepEqual(sc.wrote, ['03 0a 01 00 00 08']);
sc.emit(pkt(121, 1.2));
assert.equal(gear.read().w, 121); // 앱의 0은 zero.js가 맡고, 여기서는 눈금 그대로다
assert.deepEqual(gear.fetch(), [120, 121]);
assert.deepEqual(gear.fetch(), []);
for (let i = 0; i < 300; i++) sc.emit(pkt(i, 0));
assert.equal(gear.box.length, 100);
assert.equal(gear.fetch()[99], 299); // 화면이 멈춰 있던 동안의 것은 마지막 100개만
em.drop();
assert.equal(gear.em.status, 'retry');
await new Promise(r => setTimeout(r, 900));
assert.equal(gear.em.status, 'on');
assert.equal(gear.em.drops, 1);
console.log('ok 두 기기 동시 연결·영점·재연결(가짜 기기)');
count.n++;
// 꺼졌다 켜지고, 조용해지고, 직접 끊는 기기. off: 꺼져 있어 연결이 안 됨
const thing = (name, def, id = name) => {
  const d = fake(name, def),
    up = d.gatt.connect;
  let on = false;
  Object.assign(d, { id, off: false, tries: 0 });
  Object.defineProperty(d, 'linked', { get: () => on });
  d.gatt.connect = async () => {
    d.tries++;
    if (d.off) throw new Error('off');
    on = true;
    return up();
  };
  d.gatt.disconnect = () => {
    if (on) {
      on = false;
      setTimeout(d.drop, 0);
    }
  };
  d.die = () => {
    d.off = true;
    if (on) {
      on = false;
      d.drop();
    }
  };
  return d;
};
const nap = ms => new Promise(r => setTimeout(r, ms)),
  wrap = async (name, f) => {
    await f();
    console.log('ok ' + name);
    count.n++;
  };
await Promise.all([
  wrap('껐다 켠 저울을 스스로 다시 찾는다', async () => {
    const g = new Gear(),
      d = thing('BOOKOO_SC', SCALE);
    await g.attach(d);
    d.die();
    assert.equal(g.scale.status, 'retry');
    await nap(700);
    assert.equal(g.scale.status, 'retry');
    g.scale.status = 'off';
    const t = d.tries;
    await g.look();
    assert.equal(g.scale.status, 'off');
    assert.equal(d.tries, t + 1);
    d.off = false;
    await g.look();
    assert.equal(g.scale.status, 'on');
    await g.look();
    assert.equal(d.tries, t + 2); // 연결돼 있으면 건드리지 않는다
  }),
  wrap('직접 끊은 기기는 다시 누를 때까지 잇지 않는다', async () => {
    const g = new Gear(),
      d = thing('BOOKOO_EM', EM);
    await g.attach(d);
    await g.disconnect('em');
    assert.equal(d.linked, false);
    await nap(700);
    assert.equal(g.em.status, 'off');
    assert.equal(g.em.drops, 0);
    await g.look();
    assert.equal(g.em.status, 'off');
    assert.deepEqual(d.wrote.slice(-1), ['02 0c 00 00 00 00 0e']);
    await g.attach(d);
    assert.equal(g.em.status, 'on');
    d.die();
    d.off = false;
    await nap(700);
    assert.equal(g.em.status, 'on');
  }),
  wrap('다시 잇는 중에 직접 끊으면 그만둔다', async () => {
    const g = new Gear(),
      d = thing('BOOKOO_SC', SCALE);
    await g.attach(d);
    d.die();
    d.off = false;
    await g.disconnect('scale');
    await nap(700);
    assert.equal(g.scale.status, 'off');
    assert.equal(d.linked, false);
  }),
  wrap('신호가 멈춘 압력계를 깨우고, 안 되면 다시 잇는다', async () => {
    const g = new Gear(),
      d = thing('BOOKOO_EM', EM);
    await g.attach(d);
    const from = Date.now();
    for (let i = 0; i < 6; i++) g.pulse(from + 1000 * i);
    assert.ok(d.wrote.length >= 2 && d.wrote.every(x => x === '02 0c 01 00 00 00 0f'), d.wrote.join());
    for (let i = 6; i < 14; i++) g.pulse(from + 1000 * i);
    assert.equal(g.em.status, 'retry');
    assert.equal(g.em.drops, 1);
    await nap(700);
    assert.equal(g.em.status, 'on');
    assert.equal(d.linked, true);
  }),
  wrap('같은 기기는 한 번만, 새로 고른 기기는 바꿔 잇는다', async () => {
    const g = new Gear(),
      a = thing('BOOKOO_SC', SCALE, 's1'),
      again = thing('BOOKOO_SC', SCALE, 's1'),
      other = thing('BOOKOO_SC 2', SCALE, 's2');
    await g.attach(a);
    g.know(again, null);
    assert.equal(g.devices.size, 1);
    await g.attach(other);
    assert.equal(g.scale.device, other);
    assert.equal(a.linked, false);
    await nap(700);
    assert.equal(g.scale.device, other);
    assert.equal(g.scale.status, 'on');
    await g.look();
    assert.equal(g.scale.device, other);
    const t = thing('이어폰', { svc: 'x' });
    await assert.rejects(g.attach(t));
    assert.equal(t.linked, false);
    assert.equal(g.scale.status, 'on');
  }),
]);
