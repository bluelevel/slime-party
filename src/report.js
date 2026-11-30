// 오류 보고(errors)와 판 기록(runs). 보낼 것을 기기에 모아 두었다가 Firebase가 준비되면 보낸다.
// 오프라인이면 쌓아 두고(최대 30개) 다음에 연결될 때 보낸다. 게임은 이게 실패해도 그대로 돌아간다.
// main.js가 가장 먼저 불러야 다른 모듈에서 난 오류도 잡힌다.
import { VERSION } from './version.js';

const KEY = 'slimeparty.outbox', MAX = 30, MAX_ERRORS = 5;
const q = new URLSearchParams(location.search);
// 시험(?debug)에서는 가짜 서버(?fakenet)일 때만 모은다. 진짜 서버에 시험 기록이 섞이지 않게
const enabled = !q.has('debug') || q.has('fakenet');
let box = [];
try { box = (enabled && JSON.parse(localStorage.getItem(KEY) || '[]')) || []; } catch (e) { box = []; }
let sender = null, sending = false, errCount = 0;
const seen = new Set();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(box)); } catch (e) { /* 무시 */ } };
const cut = (s, n) => String(s == null ? '' : s).slice(0, n);
const standalone = () => !!(window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches));

export const Report = {
  get box() { return box; },

  push(col, d) {
    if (!enabled) return;
    box.push({ col, d: { ...d, ver: VERSION } });
    if (box.length > MAX) box = box.slice(-MAX);
    keep();
    this.flush();
  },

  // Net이 준비되면 보내는 함수를 넘겨준다: (컬렉션, 문서) => Promise
  setSender(fn) { sender = fn; this.flush(); },

  async flush() {
    if (!sender || sending || !box.length) return;
    sending = true;
    try {
      while (box.length) {
        try { await sender(box[0].col, box[0].d); } catch (e) {
          // 규칙이 거절한 것은 다시 보내도 안 되니 버리고, 연결 문제면 다음에 다시
          if (!(e && e.code === 'permission-denied')) break;
          console.warn('보고를 서버가 받지 않았어요', e);
        }
        box.shift(); keep();
      }
    } finally { sending = false; }
  },

  // 오류 한 건. 같은 내용은 한 번만, 한 번 켤 때 5건까지
  error(msg, stack) {
    msg = cut(msg, 200);
    if (!msg || seen.has(msg) || errCount >= MAX_ERRORS) return;
    if (/ResizeObserver loop|^Script error\.?$/.test(msg)) return;   // 무해하거나 정보가 없는 것
    seen.add(msg); errCount++;
    let scene = '', t = 0;
    try {
      const G = window.__game;
      scene = G.scene.getScenes(true).map((s) => s.scene.key).join(',');
      const g = G.scene.getScene('Game');
      if (g && g.sys.isActive()) t = Math.round((g.t || 0) * 10) / 10;
    } catch (e) { /* 게임이 뜨기 전 */ }
    this.push('errors', {
      msg, stack: cut(stack, 1500), scene: cut(scene, 60), t,
      ua: cut(navigator.userAgent, 200), app: standalone(),
    });
  },
};

window.addEventListener('error', (e) => Report.error(e.message || (e.error && e.error.message), e.error && e.error.stack));
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  Report.error('unhandled: ' + (r && r.message ? r.message : r), r && r.stack);
});
window.addEventListener('online', () => Report.flush());
