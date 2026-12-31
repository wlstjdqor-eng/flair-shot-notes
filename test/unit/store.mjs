// 저장과 백업
import assert from 'node:assert/strict';
import * as store from '../../js/store.js';
import { ok, mem } from './common.mjs';

ok('새로 열면 도무스 4.8, 한 단계 0.2', () => {
  const d = store.load();
  assert.equal(d.setup.grind, 4.8);
  assert.equal(d.grinders[0].step, 0.2);
});
ok('이전 저장 데이터 옮기기', () => {
  const old = JSON.parse(store.dump());
  delete old.scale;
  old.grinders[0].step = 1;
  old.setup.grind = 12;
  old.shots.forEach(s => (s.setup.grind = 12));
  old.shots.push({ ...old.shots[0], id: 'mine', example: undefined, setup: { ...old.shots[0].setup, grind: 12 } });
  mem.box = JSON.stringify(old);
  const d = store.load();
  assert.equal(d.setup.grind, 4.8);
  assert.equal(d.shots[0].setup.grind, 4.8);
  assert.equal(d.shots.at(-1).setup.grind, 12);
  assert.equal(d.shots.length, 4);
  old.setup.grind = 5;
  old.grinders[0].step = 0.5;
  mem.box = JSON.stringify(old);
  const e = store.load();
  assert.equal(e.setup.grind, 5);
  assert.equal(e.grinders[0].step, 0.5);
});
