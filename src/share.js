// 공유: 게임 주소 복사(기본) + 폰의 공유 창(카카오톡·문자 등, Web Share API).
// 공유 창은 안드로이드 크롬과 iOS 사파리(홈 화면 앱 포함)에 있고, 카카오톡이 깔려 있으면 목록에 나온다.
// 둘 다 버튼을 누른 그 순간에 불러야 브라우저가 막지 않는다 (await 뒤에 부르지 않기)

// 공유할 주소: 지금 주소에서 ?debug 같은 옵션과 #을 뺀 것
export const gameUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');

export const Share = {
  canShare: () => typeof navigator.share === 'function',

  // 주소 복사. 성공하면 true. 클립보드 API → 예전 방식(execCommand) 순서로 시도
  async copy(text = gameUrl()) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* 아래 예전 방식으로 */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';   // 16px: iOS 확대 방지
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  },

  // 폰의 공유 창 열기. 보냈으면 'shared', 사용자가 닫았으면 'cancel', 안 되면 'fail'
  async open(text) {
    if (!this.canShare()) return 'fail';
    try {
      await navigator.share({ title: '슬라임 파티', text, url: gameUrl() });
      return 'shared';
    } catch (e) {
      return e && e.name === 'AbortError' ? 'cancel' : 'fail';
    }
  },
};
