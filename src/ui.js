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

// 메뉴 창: 어두운 바탕 + 물방울무늬 종이 + 색 머리띠(줄무늬·물결 끝) + 제목. 모든 창이 같이 쓴다
// o: { pw, ph, top, title, color(머리띠), icon(머리띠 왼쪽 그림), size, titleY, headH, pop(톡 튀어나오기) }
export function panel(scene, o) {
  const { w, h } = viewSize(scene), px = w / 2, { pw, ph, top } = o, left = px - pw / 2, headH = o.headH || 58;
  const dim = scene.add.rectangle(-40, -80, w + 80, h + 160, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
  const g = scene.add.graphics();
  g.fillStyle(INKX, 0.25); g.fillRoundedRect(left, top + 8, pw, ph, 28);
  g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(left, top, pw, ph, 28);
  g.fillStyle(0xf7ead6, 1);
  for (let y = headH + 24, r = 0; y < ph - 14; y += 22, r++) for (let x = r % 2 ? 31 : 18; x < pw - 14; x += 26) g.fillCircle(left + x, top + y, 2.6);
  // 머리띠
  const n = Math.round(pw / 22), sw = pw / n;
  g.fillStyle(o.color, 1); g.fillRoundedRect(left, top, pw, headH, { tl: 28, tr: 28, bl: 0, br: 0 });
  for (let i = 0; i < n; i++) g.fillCircle(left + (i + 0.5) * sw, top + headH - 1, sw / 2);
  g.fillStyle(0xffffff, 0.2);
  for (let x = 30; x < pw - 50; x += 40) g.fillPoints([{ x: left + x + 16, y: top + 3 }, { x: left + x + 34, y: top + 3 }, { x: left + x + 14, y: top + headH }, { x: left + x - 4, y: top + headH }], true);
  g.fillStyle(0xffffff, 0.85);
  for (let i = 0; i < n; i++) g.fillCircle(left + (i + 0.5) * sw, top + headH + 1, 2);
  g.lineStyle(4, INKX, 1); g.strokeRoundedRect(left, top, pw, ph, 28);
  const title = txt(scene, px, top + (o.titleY || 36), o.title, o.size || 32, o.titleColor || '#ffffff', { stroke: INK, st: 8 });
  title.setScale(0.4);
  scene.tweens.add({ targets: title, scale: 1, duration: 380, ease: 'Back.easeOut' });
  const extra = [];
  if (o.icon) {   // 제목 양옆에 그림을 기울여 붙인다
    const d = title.width / 2 + 30;
    [-1, 1].forEach((s) => {
      const im = scene.add.image(px + s * d, title.y, o.icon).setScale(TS * 1.05).setAngle(s * 12);
      scene.tweens.add({ targets: im, angle: -s * 8, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' });
      extra.push(im);
    });
  }
  if (o.pop !== false) {
    const cam = scene.cameras.main;
    cam.setAlpha(0).setScroll(0, -26);
    scene.tweens.add({ targets: cam, alpha: 1, scrollY: 0, duration: 200, ease: 'Quad.easeOut' });
  }
  return { dim, g, title, extra, px, left };
}

// 그림이 있는 네모 버튼 (첫 화면 아래 줄). badge가 참이면 빨간 점
export function tile(scene, x, y, w, h, icon, label, fill, onClick, badge) {
  const c = scene.add.container(x, y), g = scene.add.graphics();
  const draw = (d) => {
    g.clear();
    g.fillStyle(INKX, 0.22); g.fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 20);
    g.fillStyle(fill, 1); g.fillRoundedRect(-w / 2, -h / 2 + d, w, h, 20);
    g.fillStyle(0xffffff, 0.35); g.fillRoundedRect(-w / 2 + 10, -h / 2 + 5 + d, w - 20, 9, 4.5);
    g.lineStyle(3, INKX, 1); g.strokeRoundedRect(-w / 2, -h / 2 + d, w, h, 20);
  };
  draw(0);
  const ic = scene.add.image(0, -11, icon).setScale(TS * 1.15), t = txt(scene, 0, h / 2 - 15, label, 17, '#ffffff', { stroke: INK, st: 4 });
  const z = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  let down = false;
  const set = (v) => { down = v; draw(v ? 3 : 0); ic.y = v ? -8 : -11; };
  z.on('pointerdown', () => set(true)); z.on('pointerout', () => set(false));
  z.on('pointerup', () => { if (!down) return; set(false); onClick(); });
  c.add([g, ic, t, z]);
  if (badge) {
    const b = scene.add.graphics().setPosition(w / 2 - 8, -h / 2 + 6);
    b.fillStyle(0xff4d6d, 1); b.fillCircle(0, 0, 9); b.lineStyle(2.5, INKX, 1); b.strokeCircle(0, 0, 9); b.fillStyle(0xffffff, 1); b.fillCircle(-2.5, -2.5, 2.4);
    scene.tweens.add({ targets: b, scale: 1.25, yoyo: true, repeat: -1, duration: 480, ease: 'Sine.easeInOut' });
    c.add(b);
  }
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
