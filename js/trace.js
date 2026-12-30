// 저울과 압력계가 보낸 값을 마지막 몇 번만 그대로 남겨 둔다. 화면에는 보이지 않고 백업 파일에만 함께 담긴다.
// 실제 기기에서 추출을 잘못 알아봤을 때, 그 값을 다시 흘려 보며 까닭을 찾는다(tools/replay.mjs)
const LONG = 3000, UNIT = [100, 100, 100, 100, 10]; // 0.1초에 한 줄, 5분까지. 한 줄은 [시각, 압력, 유량, 무게, 저울 값이 몇 초 전의 것인지]

// 앞줄과 달라진 만큼만 적는다. 빈칸은 그대로, -는 신호 없음
export function pack(rows) {
  const was = [0, 0, 0, 0, 0], base = [0, 0, 0, 0, 0];
  const cell = (x, k, i) => {
    const v = x == null ? null : Math.round(x * UNIT[k]) - (k ? 0 : i * 10); if (v === was[k]) return '';
    was[k] = v; if (v == null) return '-'; const d = v - base[k]; base[k] = v; return d.toString(36);
  };
  return rows.map((r, i) => r.map((x, k) => cell(x, k, i)).join(',').replace(/,+$/, '')).join(';');
}
export function unpack(text) {
  const now = [0, 0, 0, 0, 0], base = [0, 0, 0, 0, 0];
  return String(text).split(';').map((row, i) => {
    row.split(',').forEach((x, k) => { if (x === '-') now[k] = null; else if (x) now[k] = base[k] += parseInt(x, 36); });
    const [t, p, f, w, old] = now.map((v, k) => (v == null ? null : (v + (k ? 0 : i * 10)) / UNIT[k])); return { t, p, f, w, old };
  });
}

export class Trace {
  constructor() { this.clear(); }
  clear() { this.rows = []; this.marks = []; this.gone = 0; this.state = null; }
  // 0.1초마다 받은 값. state는 그때 앱이 알아본 단계(추출 화면이 아니면 앞에 -)이고 바뀔 때만 적는다
  add(t, s, state) {
    if (!this.rows.length) { this.id = Date.now(); this.t0 = t; }
    if (state !== this.state) this.marks.push([this.gone + this.rows.length, this.state = state]);
    this.rows.push([t - this.t0, s.p, s.f, s.w, s.old]); if (this.rows.length > LONG) { this.rows.shift(); this.gone++; }
  }
  // 누른 단추, 다시 연결된 때
  tap(name) { if (this.rows.length) this.marks.push([this.gone + this.rows.length, '@' + name]); }
  // 저장할 모양으로. 저울도 압력계도 움직인 적이 없으면 남길 것이 없다
  read(about = {}) {
    const { rows, marks, gone, id } = this, span = k => { const v = rows.map(r => r[k]).filter(x => x != null); return v.length ? Math.max(...v) - Math.min(...v) : 0; };
    if (rows.length < 30 || span(1) < 1 && span(3) < 5) return null;
    const t0 = rows[0][0], first = marks.filter(m => m[0] <= gone && m[1][0] !== '@').slice(-1).map(m => [0, m[1]]), rest = marks.filter(m => m[0] > gone).map(([n, x]) => [n - gone, x]);
    return { id, at: id + Math.round(t0 * 1000), ...about, marks: [...first, ...rest], rows: pack(rows.map(([t, ...x]) => [t - t0, ...x])) };
  }
}
