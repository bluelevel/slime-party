// 새 버전 알림: 서버의 src/version.js를 (캐시를 건너뛰고) 읽어 지금 버전보다 크면 알린다.
// 홈 화면 앱은 껐다 켜지 않고 며칠씩 뒤에 두기 때문에, 켤 때와 다시 앞으로 올 때(10분에 한 번) 확인한다.
// 판 도중에는 알리지 않고 첫 화면에서만 '새 버전' 버튼을 보여준다 (title.js)
import { VERSION } from './version.js';

const listeners = new Set();
let last = 0;

export const Update = {
  ready: false,
  latest: VERSION,
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  async check() {
    last = Date.now();
    try {
      const res = await fetch('src/version.js?nosw=' + Date.now(), { cache: 'no-store' });
      const m = res.ok && (await res.text()).match(/VERSION\s*=\s*(\d+)/);
      if (!m) return false;
      this.latest = +m[1];
      if (this.latest > VERSION && !this.ready) {
        this.ready = true;
        // 새 서비스 워커도 미리 받아 두면 다시 열 때 새 파일이 캐시에 있다
        navigator.serviceWorker && navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
        listeners.forEach((fn) => { try { fn(); } catch (e) { /* 무시 */ } });
      }
    } catch (e) { /* 오프라인 */ }
    return this.ready;
  },

  start() {
    if (new URLSearchParams(location.search).has('update')) { this.ready = true; return; }   // 시험: ?debug&update
    setTimeout(() => this.check(), 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 10 * 60 * 1000) this.check(); });
  },

  apply() { location.reload(); },
};
