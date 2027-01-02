// 말로 묻기
import { db } from '../store.js';
import { embedded } from '../ai.js';
import { S } from './state.js';
import { persist, toast, $ } from './base.js';
import { HINT, draft, renderCoach } from './coach.js';
import { renderDripCoach } from './dripcoach.js';

// 음성 입력. 브라우저가 음성 인식을 막으면 아이패드 키보드의 받아쓰기를 쓴다.
export let mic = null;
const Speech = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
// 아이패드에서는 사파리 말고는 음성 인식이 막혀 있다. 안 되는 곳에서는 버튼을 아예 보이지 않는다
const ios = /iPad|iPhone/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
export const canTalk = () =>
  !!Speech && !embedded() && !db.settings.keyMic && !(ios && (navigator.bluetooth || !/Version\/[\d.]+.*Safari\//.test(navigator.userAgent)));
export const stopMic = () => {
  if (mic) {
    const m = mic;
    mic = null;
    m.stop();
  }
};
export function toggleMic() {
  if (mic) {
    stopMic();
    return showMic();
  }
  if (!canTalk()) return;
  const r = new Speech(),
    to = draft(),
    base = S[to] ? S[to].trimEnd() + ' ' : '';
  r.lang = 'ko-KR';
  r.interimResults = true;
  r.continuous = true;
  r.onresult = e => {
    if (mic !== r) return;
    S[to] = base + [...e.results].map(x => x[0].transcript).join('');
    if ($('ask')) $('ask').value = S[to];
  };
  r.onerror = e => {
    if (e.error === 'service-not-allowed' || e.error === 'language-not-supported') {
      db.settings.keyMic = true;
      persist();
      S[to] = $('ask') ? $('ask').value : S[to];
      mic = null;
      if (S.view === 'coach') renderCoach();
      else if (S.view === 'dripcoach') renderDripCoach();
      return toast('여기서는 음성 버튼을 쓸 수 없어 숨겼어요.');
    }
    if (e.error !== 'aborted' && e.error !== 'no-speech')
      toast(
        e.error === 'not-allowed' ? '마이크 사용이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.' : '음성을 알아듣지 못했어요. 다시 눌러 주세요.',
      );
  };
  r.onend = () => {
    if (mic === r) {
      mic = null;
      showMic();
    }
  };
  mic = r;
  showMic();
  try {
    r.start();
  } catch {
    mic = null;
    showMic();
  }
}
const showMic = () => {
  const b = document.querySelector('.mic');
  if (b) b.setAttribute('aria-pressed', !!mic);
  if ($('ask')) $('ask').placeholder = mic ? '듣고 있어요…' : HINT;
};
