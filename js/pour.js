// 받은 원두를 용기에 담아 무게를 잰다. 용기를 올리면 그 무게를 빼고, 담은 만큼만 센다. 화면과 블루투스를 모르는 순수한 계산.
const r1 = x => Math.round(x * 10) / 10;
export class Pour {
  constructor() {
    this.again();
  }
  // step: cup 빈 용기를 기다린다, pour 원두를 담는다. g: 멈춰서 잰 무게, sum: 여러 번 나눠 담았을 때 앞서 잰 것
  again() {
    this.step = 'cup';
    this.base = 0;
    this.part = null;
    this.sum = 0;
    this.away = false;
    this.now = 0;
  }
  get g() {
    return this.part == null ? this.sum || null : r1(this.sum + this.part);
  }
  // load: 저울에 올라간 모든 무게, dwell: 같은 무게로 멈춰 있은 시간(초). 'zero' 용기를 알아봤으니 영점을 잡을 때, 'set' 무게를 새로 쟀을 때
  feed(load, dwell) {
    if (this.step === 'cup') {
      this.now = 0;
      if (load < 4 || dwell < 0.5) return null;
      this.base = load;
      this.step = 'pour';
      return 'zero';
    }
    const x = load - this.base;
    if (load < Math.min(3, this.base * 0.5)) {
      if (this.g == null) this.again();
      else this.away = true;
      return null;
    } // 용기를 내렸다. 담기 전이었으면 다른 용기를 기다린다
    this.now = this.away ? 0 : Math.max(0, r1(this.sum + x));
    if (dwell < 0.6) return null;
    if (this.away) {
      // 비우고 다시 올렸으면 이어서 더 담는 것이다
      this.away = false;
      if (x < 2.5 && this.part != null) {
        this.sum = r1(this.sum + this.part);
        this.part = null;
        this.base = load;
        this.now = this.sum;
        return 'zero';
      }
    } else if (x < -2.5 && this.part == null) {
      this.base = load;
      return 'zero';
    } // 더 가벼운 용기로 바꿨다
    if (x < 3) {
      if (this.part != null) {
        this.part = null;
        return 'set';
      }
      return null;
    }
    if (this.part === r1(x)) return null;
    this.part = r1(x);
    this.now = this.g;
    return 'set';
  }
}
