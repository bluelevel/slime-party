// 판 도중에는 화면이 어두워지거나 꺼지지 않게 한다 (Screen Wake Lock: 안드로이드 크롬, iOS 16.4+).
// 앱이 뒤로 가면 브라우저가 알아서 풀기 때문에, 다시 앞으로 오면 다시 잡는다. 안 되는 곳에서는 조용히 넘어간다
let want = false, lock = null, pending = false;

async function grab() {
  if (!want || lock || pending || document.hidden || !navigator.wakeLock) return;
  pending = true;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
  } catch (e) { lock = null; }
  pending = false;
  if (!want) drop();
}

function drop() {
  const l = lock; lock = null;
  if (l) l.release().catch(() => {});
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) grab(); });

export const Wake = {
  set(on) { want = !!on; if (want) grab(); else drop(); },
  get want() { return want; },
  get held() { return !!lock; },
};
