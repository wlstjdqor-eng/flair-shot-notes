// 저울과 압력계가 보내는 신호 읽기
import assert from 'node:assert/strict';
import { CMD, hex, parseScale, parseEM } from '../../js/ble.js';
import { ok, pkt } from './common.mjs';

ok('명령 체크섬이 공식 문서와 같다', () => {
  assert.equal(hex(CMD.emStart), '02 0c 01 00 00 00 0f');
  assert.equal(hex(CMD.emStop), '02 0c 00 00 00 00 0e');
  assert.equal(hex(CMD.tare), '03 0a 01 00 00 08');
});
ok('저울 패킷', () => {
  const v = parseScale(pkt(36.52, 2.15));
  assert.deepEqual(v, { ms: 12345, weight: 36.52, flow: 2.15, battery: 88 });
  assert.equal(parseScale(pkt(700.25, 0)).weight, 700.25);
  assert.equal(parseScale(pkt(1.5, 0, true)).weight, -1.5);
});
ok('깨진 저울 패킷은 버린다', () => {
  const b = pkt(10, 1);
  b[8] ^= 1;
  assert.equal(parseScale(b), null);
});
ok('압력 패킷', () => assert.deepEqual(parseEM(new Uint8Array([2, 0x1b, 0, 0, 0x02, 0x58, 77, 0, 0, 0])), { pressure: 6, battery: 77 }));
