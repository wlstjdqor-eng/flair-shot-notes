// 부쿠 미니 저울 / 에스프레소 모니터(EM) 블루투스 통신
// 규격: https://github.com/BooKooCode/OpenSource
const uuid = n => `0000${n}-0000-1000-8000-00805f9b34fb`;
export const SCALE = { svc: uuid('0ffe'), data: uuid('ff11'), cmd: uuid('ff12') };
export const EM = { svc: uuid('0fff'), data: uuid('ff02'), cmd: uuid('ff01') };

const xor = b => b.reduce((a, x) => a ^ x, 0);
export const withSum = arr => new Uint8Array([...arr, xor(arr)]);
export const CMD = {
  tare: withSum([0x03, 0x0a, 0x01, 0, 0]),
  offAfter30: withSum([0x03, 0x0a, 0x03, 0, 0x1e]), // 자동 꺼짐 30분(가장 긴 값)
  emStart: withSum([0x02, 0x0c, 0x01, 0, 0, 0]),
  emStop: withSum([0x02, 0x0c, 0x00, 0, 0, 0]),
};

export function parseScale(b) {
  if (b.length < 20 || b[0] !== 0x03 || b[1] !== 0x0b) return null;
  if (xor(Array.from(b.slice(0, 19))) !== b[19]) return null;
  const neg = x => (x === 0x2d ? -1 : 1);
  return {
    ms: (b[2] << 16) | (b[3] << 8) | b[4],
    weight: (neg(b[6]) * ((b[7] << 16) | (b[8] << 8) | b[9])) / 100,
    flow: (neg(b[10]) * ((b[11] << 8) | b[12])) / 100,
    battery: b[13],
  };
}
export function parseEM(b) {
  if (b.length < 7 || b[0] !== 0x02 || b[1] !== 0x1b) return null;
  return { pressure: ((b[4] << 8) | b[5]) / 100, battery: b[6] };
}
export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(' ');
export const supported = () => !!(globalThis.navigator && navigator.bluetooth && navigator.bluetooth.requestDevice);

// manual: 사용자가 직접 끊었다. 다시 연결을 누를 때까지 스스로 잇지 않는다. mute: 연결됐는데 신호가 없는 시간(초)
const blank = role => ({
  role,
  status: 'off',
  name: '',
  battery: null,
  last: 0,
  count: 0,
  bad: 0,
  drops: 0,
  raw: [],
  since: 0,
  manual: false,
  mute: 0,
});
const wait = ms => new Promise(r => setTimeout(r, ms));
const twins = (a, b) => !!a.id && a.id === b.id;
const cut = d => {
  try {
    d.gatt.disconnect();
  } catch {
    /* 이미 끊김 */
  }
};

export class Gear {
  constructor(onChange) {
    this.scale = blank('scale');
    this.em = blank('em');
    this.weight = 0;
    this.flow = 0;
    this.pressure = 0;
    this.box = []; // box: 아직 가져가지 않은 저울 값들
    this.bothMs = 0;
    this.onChange = onChange || (() => {});
    this.devices = new Map(); // 연결을 허락받은 기기 → 'scale' · 'em' · null(아직 모름)
    this.trying = new Set();
  }
  live(role, ms = 1500) {
    const d = this[role];
    return d.status === 'on' && Date.now() - d.last < ms;
  }

  async connect(any = false) {
    const opt = { optionalServices: [SCALE.svc, EM.svc] };
    if (any) opt.acceptAllDevices = true;
    else
      opt.filters = [{ namePrefix: 'BOOKOO' }, { namePrefix: 'bookoo' }, { namePrefix: 'Bookoo' }, { services: [SCALE.svc] }, { services: [EM.svc] }];
    const device = await navigator.bluetooth.requestDevice(opt);
    return this.attach(device);
  }

  // 전에 연결을 허락한 기기는 묻지 않고 다시 연결한다. 브라우저가 지원할 때만
  async resume() {
    let list = [];
    try {
      list = await navigator.bluetooth.getDevices();
    } catch {
      return;
    }
    for (const d of list || []) this.know(d, null);
    await this.look();
  }
  know(device, role) {
    const twin = [...this.devices.keys()].find(d => d !== device && twins(d, device)); // 같은 기기가 다른 객체로 올 수 있다. 두 번 잇지 않게 하나만 남긴다
    if (twin) {
      if (role == null) return;
      this.devices.delete(twin);
    }
    if (!this.devices.has(device)) device.addEventListener('gattserverdisconnected', () => this.lost(device));
    this.devices.set(device, role);
  }
  // 꺼져 있던 기기가 다시 켜졌는지 조용히 찾아본다
  look() {
    return Promise.all(
      [...this.devices].map(async ([d, role]) => {
        const taken = r => this[r].status !== 'off' || this[r].manual;
        if (this.trying.has(d) || (role ? taken(role) : taken('scale') && taken('em'))) return;
        const free = () => this.trying.delete(d),
          t = setTimeout(free, 30000);
        this.trying.add(d); // 대답이 영영 없으면 다음에 다시 해 본다
        try {
          await this.attach(d, true);
        } catch {
          /* 아직 꺼져 있다 */
        }
        clearTimeout(t);
        free();
      }),
    );
  }

  // 고른 기기가 저울인지 압력계인지는 서비스로 구분한다. quiet: 사용자가 누른 것이 아니라 스스로 다시 잇는 중
  async attach(device, quiet = false) {
    const server = await device.gatt.connect();
    let role, svc, def;
    for (const [r, d] of [
      ['scale', SCALE],
      ['em', EM],
    ]) {
      try {
        svc = await server.getPrimaryService(d.svc);
        role = r;
        def = d;
        break;
      } catch {
        /* 다음 후보 */
      }
    }
    if (!role) {
      cut(device);
      throw new Error('부쿠 저울이나 압력계가 아닌 것 같아요.');
    }
    const s = this[role];
    this.know(device, role);
    if (!quiet) s.manual = false;
    // 스스로 잇는 사이에 사용자가 끊었거나 다른 기기를 연결했으면 물러난다
    const late = () => {
      if (!quiet || !(s.manual || (s.status === 'on' && s.device !== device))) return false;
      cut(device);
      return true;
    };
    if (late()) return null;
    const ch = await svc.getCharacteristic(def.data),
      cmd = await svc.getCharacteristic(def.cmd);
    await ch.startNotifications();
    if (late()) return null;
    if (s.ch && s.ch.removeEventListener) s.ch.removeEventListener('characteristicvaluechanged', s.on);
    const old = s.device;
    s.ch = ch;
    s.cmd = cmd;
    s.on = e => {
      const v = e.target.value;
      this.receive(role, new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    };
    ch.addEventListener('characteristicvaluechanged', s.on);
    s.name = device.name || (role === 'em' ? '압력계' : '저울');
    s.status = 'on';
    s.since = Date.now();
    s.mute = 0;
    s.device = device;
    if (role === 'scale') this.box = [];
    if (old && old !== device && !twins(old, device)) cut(old); // 새로 고른 기기로 바꿨으면 앞의 것은 놓아 준다
    if (role === 'em') await this.write('em', CMD.emStart);
    this.onChange();
    return role;
  }

  receive(role, b) {
    const s = this[role],
      v = role === 'scale' ? parseScale(b) : parseEM(b);
    s.raw.push({ at: Date.now(), hex: hex(b), ok: !!v });
    if (s.raw.length > 60) s.raw.shift();
    if (!v) {
      s.bad++;
      return;
    }
    const now = Date.now(),
      other = role === 'scale' ? 'em' : 'scale';
    if (this.live(other) && s.last && now - s.last < 1500) this.bothMs += (now - s.last) / 2;
    s.count++;
    s.last = now;
    s.battery = v.battery;
    if (role === 'scale') {
      this.weight = v.weight;
      this.flow = v.flow;
      this.box.push(v.weight);
      if (this.box.length > 100) this.box.shift();
    } else this.pressure = v.pressure;
  }

  async write(role, bytes) {
    const c = this[role].cmd;
    if (!c) return false;
    for (const m of ['writeValueWithResponse', 'writeValueWithoutResponse', 'writeValue']) {
      if (typeof c[m] !== 'function') continue;
      try {
        await c[m](bytes);
        return true;
      } catch {
        /* 다른 방식으로 재시도 */
      }
    }
    return false;
  }

  // 연결이 끊기면 잠시 서둘러 다시 잇는다. 그래도 안 되면 '꺼짐'으로 두고 look이 이어서 찾는다
  async lost(device) {
    const s = this[this.devices.get(device)];
    if (!s || s.device !== device || s.status !== 'on') return;
    s.drops++;
    s.status = 'retry';
    this.onChange();
    for (let i = 0; i < 6; i++) {
      await wait(600 * (i + 1));
      if (s.status !== 'retry') return;
      try {
        await this.attach(device, true);
        return;
      } catch {
        /* 계속 */
      }
    }
    if (s.status === 'retry') {
      s.status = 'off';
      this.onChange();
    }
  }
  // 1초마다 부른다. 연결은 됐는데 신호가 없으면 압력계를 깨워 보고, 그래도 조용하면 다시 잇는다
  pulse(now = Date.now()) {
    for (const s of [this.scale, this.em]) {
      if (s.status !== 'on' || now - Math.max(s.last, s.since) < 2000) {
        s.mute = 0;
        continue;
      }
      if (++s.mute >= 9) {
        s.mute = 0;
        cut(s.device);
        this.lost(s.device);
      } else if (s === this.em && s.mute % 3 === 1) this.write('em', CMD.emStart);
    }
  }

  async disconnect(role) {
    const s = this[role],
      d = s.device;
    s.manual = true;
    s.status = 'off';
    this.onChange();
    if (role === 'em') await this.write('em', CMD.emStop);
    if (d) cut(d);
  }

  // 저울에 영점 명령을 보낸다. 자동 모드로 추출 중이거나 끝난 뒤에는 저울이 무시한다(부쿠 규격). 그래도 앱의 무게는 zero.js가 맞춘다
  tare() {
    return this.live('scale') ? this.write('scale', CMD.tare) : Promise.resolve(false);
  }
  // 앞서 물어본 뒤로 저울이 보낸 값들. 온 순서대로 (beat.js가 시각을 붙인다)
  fetch() {
    const l = this.box;
    this.box = [];
    return l;
  }
  // 지금 값. ms보다 오래된 신호는 모르는 것으로 둔다. w는 저울의 눈금 그대로
  read(ms) {
    const em = this.live('em', ms),
      scale = this.live('scale', ms);
    return { p: em ? this.pressure : null, f: scale ? Math.max(0, this.flow) : null, w: scale ? this.weight : null };
  }
}
