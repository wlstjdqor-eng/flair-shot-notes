// 앱의 시작. 화면마다 파일이 따로 있다(js/ui). 어디에 무엇이 있는지는 CLAUDE.md의 표를 본다
import * as how from './plan.js';
import { db, broken } from './store.js';
import { embedded } from './ai.js';
import { shotIn, start as startRelay, welcome } from './relay.js';
import { persist, toast } from './ui/base.js';
import { gear, undose, tick } from './ui/session.js';
import './ui/beaninfo.js';
import './ui/brew.js';
import './ui/plan.js';
import './ui/go.js';
import './ui/drip.js';
import './ui/dripgo.js';
import './ui/log.js';
import './ui/taste.js';
import './ui/shot.js';
import { atWin, stepBack } from './ui/window.js';
import './ui/advice.js';
import './ui/beans.js';
import { receive } from './ui/coach.js';
import './ui/mic.js';
import './ui/gear.js';
import './ui/events.js';
import { route, rested } from './ui/nav.js';

// claude.ai 안에서는 앱에서 보낸 질문에 답하는 코치 창이 된다
const relay = () => {
  const d = shotIn(location.hash);
  if (d) startRelay(d);
  return !!d;
};
if (embedded()) {
  addEventListener('hashchange', relay);
  if (!relay() && !location.hash) welcome(route);
}
if (broken) setTimeout(() => toast('저장된 기록을 읽지 못해 새로 시작했어요. 읽지 못한 내용은 따로 남겨 두었어요.'));
undose();
if (how.refit(db)) persist();
if (atWin()) stepBack();
else rested();
const kept = await receive();
route();
setInterval(tick, 100);
if (!kept) gear.resume();
if (!embedded() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // 오래 안 열어도 지우지 말아 달라고 요청
