// 저울은 0.1초쯤마다 값을 하나씩 보내지만, 블루투스는 그것을 늦게 또는 뭉쳐서 건넨다. 그때그때 들여다보기만 하면 같은 값을 두 번 읽거나 건너뛴다.
// 온 값을 하나도 빠뜨리지 않고, 고른 간격의 시각을 되찾아 붙인다. 화면과 블루투스를 모르는 순수한 계산.
export class Beat {
  constructor() {
    this.reset();
  }
  // at: 마지막 값이 저울에서 나온 때, got: 마지막으로 값을 받은 때, gap: 저울이 값을 보내는 간격(아직 모르면 null)
  reset() {
    this.at = this.got = this.last = this.gap = null;
    this.log = [];
    this.sum = 0;
  }

  // t: 지금(초), list: 앞서 물어본 뒤로 온 값들. [저울에서 나온 때, 값]을 순서대로 돌려준다
  take(t, list) {
    const n = list.length,
      { log, at: was } = this;
    if (!n) return [];
    if (this.got != null && t - this.got > 0.7) {
      log.length = 0;
      this.sum = 0;
    } // 끊겼던 동안은 간격을 재는 데 쓰지 않는다
    this.got = t;
    log.push([t, n]);
    this.sum += n;
    while (t - log[0][0] > 4) this.sum -= log.shift()[1];
    const span = t - log[0][0],
      many = this.sum - log[0][1],
      gap = (span < 1.5 && this.gap) || (many ? Math.min(0.4, Math.max(0.01, span / many)) : 0.1);
    if (span >= 1.5) this.gap = gap;
    // 제때 온 것으로 보고 시각을 이어 가되, 시계가 어긋나지 않게 조금씩 지금에 맞춘다. 많이 늦었으면 그사이의 값은 오지 않은 것이라 지금부터 거꾸로 붙인다
    const due = was + n * gap,
      lost = was == null || t - due > 0.3,
      end = (this.at = lost ? t : Math.max(was + n * gap * 0.4, due + (t - due) * 0.15)),
      out = [];
    list.forEach((w, i) => {
      const at = lost ? t - (n - 1 - i) * gap : was + ((end - was) * (i + 1)) / n;
      if (this.gap && this.gap < 0.07 && at - this.last < 0.085 && i < n - 1) return; // 너무 자주 보내는 저울이면 솎아 낸다
      out.push([(this.last = at), w]);
    });
    return out;
  }
}
