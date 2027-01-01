// 화면 배율, 안전 영역, 글자·버튼 도우미, 저장
// 캔버스는 기기 픽셀(DPR배)로 그리고 카메라를 DPR배 확대한다.
// 그래서 모든 장면의 좌표는 CSS 픽셀(폰 폭 412 기준) 단위로 쓰면 된다.

export const DPR = Math.min(window.devicePixelRatio || 1, 2);
export const TS = 0.5;                  // 텍스처는 2배로 그려 두었으니 0.5배로 붙인다
export const FONT = 'Jua, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
export const INK = '#4a3530', INKX = 0x4a3530;
export const CREAM = '#fdf1dc';
export const SAFE = { top: 0, bottom: 0 };

export function measureSafe() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(d);
  const cs = getComputedStyle(d);
  SAFE.top = parseFloat(cs.paddingTop) || 0;
  SAFE.bottom = parseFloat(cs.paddingBottom) || 0;
  d.remove();
}

export function setupCam(scene) {
  const cam = scene.cameras.main;
  cam.setOrigin(0, 0);
  cam.setZoom(DPR);
  return cam;
}

export function viewSize(scene) {
  return { w: scene.scale.width / DPR, h: scene.scale.height / DPR };
}

export function txt(scene, x, y, s, size, color = INK, o = {}) {
  const t = scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: size + 'px', color,
    stroke: o.stroke || INK, strokeThickness: o.st || 0,
    align: o.align || 'center', resolution: DPR,
    lineSpacing: o.ls || 0,
    wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined,
  });
  t.setOrigin(o.ox ?? 0.5, o.oy ?? 0.5);
  if (o.align === undefined && o.ox === 0) t.setAlign('left');
  return t;
}

// 둥근 버튼. onClick은 손을 뗄 때 실행
export function button(scene, x, y, w, h, label, fill, onClick, size = 26, play) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (down) => {
    g.clear();
    g.fillStyle(INKX, 0.22); g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, h / 2);
    g.fillStyle(fill, 1); g.fillRoundedRect(-w / 2, -h / 2 + (down ? 3 : 0), w, h, h / 2);
    g.lineStyle(3, INKX, 1); g.strokeRoundedRect(-w / 2, -h / 2 + (down ? 3 : 0), w, h, h / 2);
    g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(-w / 2 + 12, -h / 2 + 6 + (down ? 3 : 0), w - 24, h * 0.22, h * 0.11);
  };
  draw(false);
  const t = txt(scene, 0, 0, label, size, '#ffffff', { stroke: INK, st: 5 });
  const z = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  let pressed = false;
  z.on('pointerdown', () => { pressed = true; draw(true); t.y = 3; });
  z.on('pointerout', () => { pressed = false; draw(false); t.y = 0; });
  z.on('pointerup', () => {
    if (!pressed) return;
    pressed = false; draw(false); t.y = 0;
    if (play) play();
    onClick();
  });
  c.add([g, t, z]);
  c.label = t;
  return c;
}

// 받침이 있으면 '을', 없으면 '를'
export const eul = (s) => s + ((s.charCodeAt(s.length - 1) - 0xac00) % 28 ? '을' : '를');

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

// 저장 (기기 안에만). 실패해도 게임은 돌아간다
const KEY = 'slimeparty.v1';
export const save = {
  data: { ver: 2, bestTime: 0, bestKills: 0, bestLevel: 0, plays: 0, clears: 0, opt: null },
  load() {
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* 무시 */ }
    Object.assign(this.data, stored);
    // 10분 판 시절 기록은 5분 판과 비교할 수 없어서 지운다 (순위표 서버 기록은 그대로)
    if (Object.keys(stored).length && (stored.ver || 1) < 2) {
      Object.assign(this.data, { bestTime: 0, bestKills: 0, bestLevel: 0, bestRun: null, ver: 2 });
      this.write();
    }
    // 설정. 예전 '소리 끔'은 배경음·효과음 둘 다 끔으로 옮긴다
    const on = this.data.sound === false ? 0 : 2;
    this.data.opt = { music: on, sfx: on, shake: 1, num: 2, ...this.data.opt };
    delete this.data.sound;
    return this.data;
  },
  write() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* 무시 */ }
  },
};
