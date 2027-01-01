// 모든 그림을 코드로 그려 텍스처로 만든다 (이미지 파일 없음).
// 텍스처는 2배 해상도로 그리고, 화면에는 TS(0.5)배로 붙인다.
import { INK } from './ui.js';

const S = 2;
const TAU = Math.PI * 2;
export const NUM = { w: 46, h: 60, size: 48, tight: -14 };   // 피해 숫자 글꼴 칸 (실제 픽셀). tight: 글자 사이
export const BIG = 2.6;   // 첫 화면용 큰 그림 배율

export function tex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, Math.ceil(w * S), Math.ceil(h * S));
  const c = t.getContext();
  c.save(); c.scale(S, S);
  c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c, w, h);
  c.restore();
  t.refresh();
}

export function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
export function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }

export function starPath(c, x, y, r, inner = 0.45, rot = 0, n = 5) {
  c.beginPath();
  for (let k = 0; k < n * 2; k++) {
    const a = rot + k * Math.PI / n - Math.PI / 2, d = k % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
}

function heartPath(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s * 0.62);
  c.bezierCurveTo(x - s * 1.15, y - s * 0.1, x - s * 0.5, y - s * 0.95, x, y - s * 0.3);
  c.bezierCurveTo(x + s * 0.5, y - s * 0.95, x + s * 1.15, y - s * 0.1, x, y + s * 0.62);
  c.closePath();
}

export function bandOn(c, cx, cy, s, lw) {
  // 대장: 빨간 머리띠와 매듭
  c.fillStyle = '#ff4d6d'; c.strokeStyle = INK; c.lineWidth = lw * 0.8;
  c.beginPath(); c.moveTo(cx + s * 0.72, cy - s * 0.5); c.lineTo(cx + s * 1.16, cy - s * 0.82); c.lineTo(cx + s * 1.08, cy - s * 0.46); c.lineTo(cx + s * 1.2, cy - s * 0.2); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(cx - s * 0.74, cy - s * 0.42); c.quadraticCurveTo(cx, cy - s * 0.72, cx + s * 0.74, cy - s * 0.42); c.lineTo(cx + s * 0.62, cy - s * 0.66); c.quadraticCurveTo(cx, cy - s * 0.98, cx - s * 0.62, cy - s * 0.66); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#ffd84a'; starPath(c, cx, cy - s * 0.74, s * 0.17, 0.5, -Math.PI / 2, 5); c.fill();
}
export function crownOn(c, cx, cy, s, lw) {
  c.strokeStyle = INK;
  const w = s * 0.9, h = s * 0.5, by = cy - s * 0.82, bx = cx - w / 2;
  c.fillStyle = '#ffd84a'; c.lineWidth = lw * 0.9;
  c.beginPath();
  c.moveTo(bx, by); c.lineTo(bx, by - h * 0.55); c.lineTo(bx + w * 0.25, by - h * 0.2);
  c.lineTo(bx + w * 0.5, by - h); c.lineTo(bx + w * 0.75, by - h * 0.2); c.lineTo(bx + w, by - h * 0.55);
  c.lineTo(bx + w, by); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#ff6b8b';
  circle(c, cx, by - h * 0.32, s * 0.07); c.fill();
}

export function drawSlime(c, cx, cy, s, col, o = {}) {
  const lw = o.lw || 2.5;
  if (o.shadow !== false) {
    c.fillStyle = 'rgba(80,50,30,.16)';
    c.beginPath(); c.ellipse(cx, cy + s * 0.75, s * 0.95, s * 0.28, 0, 0, TAU); c.fill();
  }
  c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = lw;
  c.beginPath();
  c.moveTo(cx - s, cy + s * 0.68);
  c.bezierCurveTo(cx - s * 1.12, cy - s * 1.25, cx + s * 1.12, cy - s * 1.25, cx + s, cy + s * 0.68);
  c.quadraticCurveTo(cx, cy + s * 0.86, cx - s, cy + s * 0.68);
  c.closePath(); c.fill(); c.stroke();
  // 아랫부분 살짝 진하게
  c.save(); c.clip();
  c.fillStyle = 'rgba(0,0,0,.07)';
  c.beginPath(); c.ellipse(cx, cy + s * 0.75, s * 1.1, s * 0.35, 0, 0, TAU); c.fill();
  c.restore();
  // 하이라이트
  c.fillStyle = 'rgba(255,255,255,.65)';
  c.beginPath(); c.ellipse(cx - s * 0.45, cy - s * 0.5, s * 0.2, s * 0.11, -0.6, 0, TAU); c.fill();
  circle(c, cx - s * 0.18, cy - s * 0.68, s * 0.05); c.fill();
  // 눈 (맞은 얼굴이면 질끈 감은 > < 눈)
  const ey = cy - s * 0.05, ex = s * 0.36, er = Math.max(1.6, s * 0.13);
  if (o.hurt) {
    c.strokeStyle = INK; c.lineWidth = Math.max(1.8, lw * 0.85);
    const k = er * 1.3;
    c.beginPath();
    c.moveTo(cx - ex - k, ey - k); c.lineTo(cx - ex + k * 0.6, ey); c.lineTo(cx - ex - k, ey + k);
    c.moveTo(cx + ex + k, ey - k); c.lineTo(cx + ex - k * 0.6, ey); c.lineTo(cx + ex + k, ey + k);
    c.stroke();
  } else if (o.nap) {   // 쿨쿨 감은 눈
    c.strokeStyle = INK; c.lineWidth = Math.max(1.8, lw * 0.8);
    for (const q of [-1, 1]) { c.beginPath(); c.arc(cx + q * ex, ey - er * 0.3, er * 1.25, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
  } else {
    c.fillStyle = INK;
    circle(c, cx - ex, ey, er); c.fill();
    circle(c, cx + ex, ey, er); c.fill();
    c.fillStyle = '#fff';
    circle(c, cx - ex + er * 0.35, ey - er * 0.35, er * 0.38); c.fill();
    circle(c, cx + ex + er * 0.35, ey - er * 0.35, er * 0.38); c.fill();
  }
  // 볼터치
  c.fillStyle = 'rgba(255,120,150,.35)';
  c.beginPath(); c.ellipse(cx - s * 0.6, cy + s * 0.2, s * 0.15, s * 0.09, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(cx + s * 0.6, cy + s * 0.2, s * 0.15, s * 0.09, 0, 0, TAU); c.fill();
  // 입 (맞은 얼굴이면 동그랗게 벌린 입)
  c.strokeStyle = INK; c.lineWidth = Math.max(1.5, lw * 0.7);
  if (o.hurt) {
    c.fillStyle = '#8a3a40';
    c.beginPath(); c.ellipse(cx, cy + s * 0.3, s * 0.13, s * 0.11, 0, 0, TAU); c.fill(); c.stroke();
  }
  c.beginPath();
  if (o.hurt) { /* 입은 위에서 그림 */ } else if (o.angry) c.arc(cx, cy + s * 0.32, s * 0.14, Math.PI * 1.15, Math.PI * 1.85);
  else c.arc(cx, cy + s * 0.14, s * 0.13, Math.PI * 0.15, Math.PI * 0.85);
  c.stroke();
  if (o.angry && !o.hurt) {
    c.lineWidth = Math.max(2, lw * 0.85);
    c.beginPath();
    c.moveTo(cx - s * 0.62, cy - s * 0.42); c.lineTo(cx - s * 0.18, cy - s * 0.24);
    c.moveTo(cx + s * 0.62, cy - s * 0.42); c.lineTo(cx + s * 0.18, cy - s * 0.24);
    c.stroke();
  }
  if (o.fuse) {
    // 폭탄: 머리 위 심지와 불꽃
    c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(cx, cy - s * 0.92); c.quadraticCurveTo(cx + s * 0.05, cy - s * 1.25, cx + s * 0.34, cy - s * 1.22); c.stroke();
    c.fillStyle = '#ffd84a'; c.lineWidth = 1.6; starPath(c, cx + s * 0.45, cy - s * 1.2, s * 0.26, 0.5, 0.3, 6); c.fill(); c.stroke();
  }
  if (o.spit && !o.hurt) {
    // 퉤퉤: 동그랗게 내민 입
    c.fillStyle = '#6f9a3a'; c.strokeStyle = INK; c.lineWidth = Math.max(1.8, lw * 0.8);
    c.beginPath(); c.ellipse(cx, cy + s * 0.3, s * 0.24, s * 0.2, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#4a3530'; c.beginPath(); c.ellipse(cx, cy + s * 0.31, s * 0.11, s * 0.09, 0, 0, TAU); c.fill();
  }
  if (o.twin) {
    // 쌍둥이: 가운데 갈라진 금과 앞에 붙은 작은 얼굴
    c.strokeStyle = 'rgba(74,53,48,.55)'; c.lineWidth = 1.8; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(cx, cy - s * 0.9); c.lineTo(cx, cy - s * 0.28); c.stroke(); c.setLineDash([]);
    drawSlime(c, cx + s * 0.72, cy + s * 0.4, s * 0.48, '#c8ecff', { shadow: false, lw: 2, hurt: o.hurt });
  }
  if (o.gold) {
    // 보물: 반짝이는 별
    c.fillStyle = '#fff'; starPath(c, cx + s * 0.62, cy - s * 0.72, s * 0.3, 0.35, 0, 4); c.fill();
    starPath(c, cx - s * 0.1, cy - s * 0.98, s * 0.2, 0.35, 0, 4); c.fill();
  }
  if (o.mad) {
    // 욱: 이마에 불끈 표시
    c.strokeStyle = '#d6334a'; c.lineWidth = 2;
    const mx = cx + s * 0.42, my = cy - s * 0.62, k = s * 0.16;
    c.beginPath(); c.moveTo(mx - k, my - k * 0.3); c.quadraticCurveTo(mx - k * 0.2, my - k * 0.2, mx - k * 0.3, my - k); c.moveTo(mx + k, my + k * 0.3); c.quadraticCurveTo(mx + k * 0.2, my + k * 0.2, mx + k * 0.3, my + k);
    c.moveTo(mx + k * 0.3, my - k); c.quadraticCurveTo(mx + k * 0.2, my - k * 0.2, mx + k, my - k * 0.3); c.moveTo(mx - k * 0.3, my + k); c.quadraticCurveTo(mx - k * 0.2, my + k * 0.2, mx - k, my + k * 0.3); c.stroke();
  }
  if (o.ghost) {
    // 유령: 메롱과 머리 위 고리
    c.strokeStyle = INK; c.lineWidth = 1.6;
    if (!o.hurt) { c.fillStyle = '#ff8fab'; c.beginPath(); c.ellipse(cx + s * 0.04, cy + s * 0.36, s * 0.1, s * 0.15, 0, 0, TAU); c.fill(); c.stroke(); }
    c.strokeStyle = '#b9a7ff'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(cx, cy - s * 1.04, s * 0.42, s * 0.12, 0, 0, TAU); c.stroke();
  }
  if (o.band) bandOn(c, cx, cy, s, lw);
  if (o.leaf) {
    c.fillStyle = '#7bd88f'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx + s * 0.18, cy - s * 0.98, s * 0.26, s * 0.12, -0.5, 0, TAU); c.fill(); c.stroke();
  }
  if (o.crown) crownOn(c, cx, cy, s, lw);
}

// 새 친구들: 같은 몸틀에 색과 부리·머리 모양만 다르게
const BIRDS = {
  chick:   { body: '#fff3b0', wing: '#ffe27a', foot: '#ffa94d', beak: '#ffa94d', belly: 'rgba(255,200,80,.25)', tuft: 'tuft', bill: 'tri' },
  duck:    { body: '#ffffff', wing: '#e6eef8', foot: '#ff9a3c', beak: '#ffb347', belly: 'rgba(150,180,220,.22)', tuft: 'curl', bill: 'flat' },
  penguin: { body: '#6f8fc0', wing: '#5a78a8', foot: '#ffa94d', beak: '#ffb347', belly: null, tuft: null, bill: 'tri', front: '#ffffff' },
};

export function drawChick(c, cx, cy, r, o = {}) {
  const B = BIRDS[o.kind || 'chick'];
  if (o.shadow !== false) {
    c.fillStyle = 'rgba(80,50,30,.16)';
    c.beginPath(); c.ellipse(cx, cy + r * 1.02, r * 0.95, r * 0.3, 0, 0, TAU); c.fill();
  }
  c.strokeStyle = INK; c.lineWidth = o.lw || 3;
  const look = o.look || 0;   // 레벨 10·20·30 모습: 1 목도리, 2 + 망토, 3 + 왕관
  if (look >= 2) {
    const sway = (o.step || 0) * r * 0.1;
    c.fillStyle = look >= 3 ? '#b39cff' : '#8ecbff';
    c.beginPath();
    c.moveTo(cx - r * 0.7, cy - r * 0.35);
    c.quadraticCurveTo(cx - r * 1.35, cy + r * 0.3, cx - r * 1.45 + sway, cy + r * 0.95);
    c.quadraticCurveTo(cx - r * 0.7, cy + r * 1.2, cx, cy + r * 0.95);
    c.quadraticCurveTo(cx + r * 0.7, cy + r * 1.2, cx + r * 1.45 + sway, cy + r * 0.95);
    c.quadraticCurveTo(cx + r * 1.35, cy + r * 0.3, cx + r * 0.7, cy - r * 0.35);
    c.closePath(); c.fill(); c.stroke();
  }
  // 발: 걷는 그림(step -1 / 1)에서는 한쪽 발을 들고 앞으로
  const lift = (side) => (o.step === side ? r * 0.2 : 0), fwd = (side) => (o.step === side ? r * 0.1 : 0);
  c.fillStyle = B.foot;
  c.beginPath(); c.ellipse(cx - r * 0.38 + fwd(-1), cy + r * 0.98 - lift(-1), r * 0.24, r * 0.13, o.step === -1 ? -0.3 : 0, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(cx + r * 0.38 + fwd(1), cy + r * 0.98 - lift(1), r * 0.24, r * 0.13, o.step === 1 ? -0.3 : 0, 0, TAU); c.fill(); c.stroke();
  // 날개: flap이면 위로 파닥, 맞은 얼굴이면 번쩍 든다
  const up = o.hurt ? 1 : o.flap ? 0.6 : 0;
  c.fillStyle = B.wing;
  c.beginPath(); c.ellipse(cx - r * (0.98 + up * 0.1), cy + r * (0.2 - up * 0.35), r * 0.3, r * 0.42, 0.5 + up * 0.7, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(cx + r * (0.98 + up * 0.1), cy + r * (0.2 - up * 0.35), r * 0.3, r * 0.42, -0.5 - up * 0.7, 0, TAU); c.fill(); c.stroke();
  // 몸
  c.fillStyle = B.body;
  circle(c, cx, cy, r); c.fill(); c.stroke();
  c.save(); circle(c, cx, cy, r); c.clip();
  if (B.front) { c.fillStyle = B.front; c.beginPath(); c.ellipse(cx, cy + r * 0.22, r * 0.72, r * 0.86, 0, 0, TAU); c.fill(); }
  if (B.belly) { c.fillStyle = B.belly; c.beginPath(); c.ellipse(cx, cy + r * 0.9, r * 1.1, r * 0.45, 0, 0, TAU); c.fill(); }
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.7)';
  c.beginPath(); c.ellipse(cx - r * 0.45, cy - r * 0.5, r * 0.2, r * 0.12, -0.6, 0, TAU); c.fill();
  // 머리 깃털
  if (look >= 3) {
    // 왕관 (머리 깃털 자리에)
    const y = cy - r * 0.84;
    c.fillStyle = '#ffd84a'; c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(cx - r * 0.44, y); c.lineTo(cx - r * 0.54, y - r * 0.52); c.lineTo(cx - r * 0.24, y - r * 0.28);
    c.lineTo(cx, y - r * 0.64); c.lineTo(cx + r * 0.24, y - r * 0.28); c.lineTo(cx + r * 0.54, y - r * 0.52);
    c.lineTo(cx + r * 0.44, y); c.quadraticCurveTo(cx, y - r * 0.12, cx - r * 0.44, y);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ff6b8b'; circle(c, cx, y - r * 0.24, r * 0.1); c.fill();
    c.lineWidth = o.lw || 3;
  } else if (B.tuft === 'tuft') {
    c.fillStyle = B.wing;
    c.beginPath();
    c.moveTo(cx - r * 0.2, cy - r * 0.95);
    c.quadraticCurveTo(cx - r * 0.25, cy - r * 1.55, cx + r * 0.05, cy - r * 1.35);
    c.quadraticCurveTo(cx + r * 0.35, cy - r * 1.6, cx + r * 0.25, cy - r * 0.95);
    c.fill(); c.stroke();
  } else if (B.tuft === 'curl') {
    c.beginPath(); c.arc(cx + r * 0.1, cy - r * 1.18, r * 0.2, Math.PI * 0.9, Math.PI * 2.3); c.stroke();
  }
  // 눈
  const ey = cy - r * 0.12;
  c.fillStyle = INK;
  if (o.hurt) {
    // 질끈 감은 > < 눈
    const k = r * 0.13;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(cx - r * 0.38 - k, ey - k); c.lineTo(cx - r * 0.38 + k * 0.7, ey); c.lineTo(cx - r * 0.38 - k, ey + k);
    c.moveTo(cx + r * 0.38 + k, ey - k); c.lineTo(cx + r * 0.38 - k * 0.7, ey); c.lineTo(cx + r * 0.38 + k, ey + k);
    c.stroke();
    c.lineWidth = o.lw || 3;
  } else if (o.blink) {
    c.lineWidth = 2.4;
    c.beginPath(); c.arc(cx - r * 0.38, ey, r * 0.13, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
    c.beginPath(); c.arc(cx + r * 0.38, ey, r * 0.13, Math.PI * 0.1, Math.PI * 0.9); c.stroke();
    c.lineWidth = o.lw || 3;
  } else {
    circle(c, cx - r * 0.38, ey, r * 0.15); c.fill();
    circle(c, cx + r * 0.38, ey, r * 0.15); c.fill();
    c.fillStyle = '#fff';
    circle(c, cx - r * 0.33, ey - r * 0.06, r * 0.06); c.fill();
    circle(c, cx + r * 0.43, ey - r * 0.06, r * 0.06); c.fill();
  }
  // 부리 (맞은 얼굴이면 아래로 벌린 입이 보인다)
  if (o.hurt) {
    c.fillStyle = '#8a3a40'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx, cy + r * 0.38, r * 0.16, r * 0.14, 0, 0, TAU); c.fill(); c.stroke();
  }
  c.fillStyle = B.beak; c.lineWidth = 2;
  if (B.bill === 'flat') { c.beginPath(); c.ellipse(cx, cy + r * 0.2, r * 0.34, r * 0.15, 0, 0, TAU); c.fill(); c.stroke(); }
  else { c.beginPath(); c.moveTo(cx - r * 0.2, cy + r * 0.1); c.lineTo(cx + r * 0.2, cy + r * 0.1); c.lineTo(cx, cy + r * 0.38); c.closePath(); c.fill(); c.stroke(); }
  if (o.hurt) {
    c.fillStyle = '#9fd8ff'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(cx + r * 0.95, cy - r * 0.75);
    c.quadraticCurveTo(cx + r * 1.2, cy - r * 0.4, cx + r * 0.95, cy - r * 0.35);
    c.quadraticCurveTo(cx + r * 0.7, cy - r * 0.4, cx + r * 0.95, cy - r * 0.75);
    c.fill(); c.stroke();
  }
  if (look >= 1) {
    // 목도리: 몸 아래쪽을 감고 한쪽 끝이 늘어진다
    c.fillStyle = '#ff8fab'; c.lineWidth = 2.2;
    rr(c, cx + r * 0.3, cy + r * 0.55, r * 0.34, r * 0.55, r * 0.12); c.fill(); c.stroke();
    c.beginPath();
    c.moveTo(cx - r * 0.88, cy + r * 0.38);
    c.quadraticCurveTo(cx, cy + r * 0.68, cx + r * 0.88, cy + r * 0.38);
    c.quadraticCurveTo(cx + r * 0.9, cy + r * 0.62, cx + r * 0.72, cy + r * 0.7);
    c.quadraticCurveTo(cx, cy + r * 0.98, cx - r * 0.72, cy + r * 0.7);
    c.quadraticCurveTo(cx - r * 0.9, cy + r * 0.62, cx - r * 0.88, cy + r * 0.38);
    c.closePath(); c.fill(); c.stroke();
    if (look >= 2) { c.fillStyle = '#ffd84a'; c.lineWidth = 1.6; starPath(c, cx, cy + r * 0.74, r * 0.27); c.fill(); c.stroke(); }
  }
  // 볼
  c.fillStyle = 'rgba(255,130,150,.45)';
  c.beginPath(); c.ellipse(cx - r * 0.66, cy + r * 0.22, r * 0.17, r * 0.11, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(cx + r * 0.66, cy + r * 0.22, r * 0.17, r * 0.11, 0, 0, TAU); c.fill();
}

// 황금 모이 (영구 강화 재화)
function drawSeed(c, x, y, r) {
  c.fillStyle = '#ffd84a'; c.strokeStyle = INK; c.lineWidth = 2.2;
  c.beginPath(); c.ellipse(x, y, r * 0.78, r, 0.35, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = '#e8a33d'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x - r * 0.15, y - r * 0.55); c.quadraticCurveTo(x + r * 0.2, y, x - r * 0.05, y + r * 0.6); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.8)';
  c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.4, r * 0.16, r * 0.26, 0.35, 0, TAU); c.fill();
}

function iconBase(c, w, col) {
  c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.5;
  rr(c, 2, 2, w - 4, w - 4, 10); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)';
  rr(c, 7, 6, w - 14, 7, 4); c.fill();
}

export function makeArt(scene) {
  // 주인공 삐약이
  // 새 친구마다: 서 있기, 눈 깜빡, 걷기 2장(왼발·오른발, 두 번째는 날개 파닥), 맞은 얼굴
  // 모습 단계(look)마다 한 벌씩: <새>, <새>_t1(목도리), _t2(+망토), _t3(+왕관)
  for (const kind of ['chick', 'duck', 'penguin']) for (let look = 0; look <= 3; look++) {
    const key = kind + (look ? '_t' + look : ''), one = (suffix, o) => tex(scene, key + suffix, 56, 52, (c) => drawChick(c, 28, 26, 16, { kind, look, ...o }));
    one('', {});
    one('_blink', { blink: true });
    one('_walk1', { step: -1 });
    one('_walk2', { step: 1, flap: true });
    one('_hurt', { hurt: true });
  }

  // 첫 화면용 큰 그림 (작은 그림을 늘리면 테두리가 거칠어서 따로 그린다)
  for (const kind of ['chick', 'duck', 'penguin']) for (const blink of [false, true]) {
    tex(scene, kind + '_big' + (blink ? '_blink' : ''), 56 * BIG, 52 * BIG, (c) => { c.scale(BIG, BIG); drawChick(c, 28, 26, 16, { kind, blink, lw: 2.4 }); });
  }

  // 슬라임들
  // 슬라임·보스마다 맞은 얼굴(_hurt)도 같이
  const sl = (key, s, col, o = {}) => {
    const W = s * (2.5 + (o.room || 0)) + 8;
    tex(scene, key, W, W, (c, w, h) => drawSlime(c, w / 2, h * 0.54, s, col, o));
    tex(scene, key + '_hurt', W, W, (c, w, h) => drawSlime(c, w / 2, h * 0.54, s, col, { ...o, hurt: true }));
    if (!key.startsWith('boss')) tex(scene, key + '_ice', W, W, (c, w, h) => {   // 꽁꽁 언 모습: 얼음색 몸에 흰 금
      drawSlime(c, w / 2, h * 0.54, s, '#c4ecff', { ...o, hurt: false });
      c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2 + s * 0.3, h * 0.54 - s * 0.6); c.lineTo(w / 2 + s * 0.48, h * 0.54 - s * 0.38); c.lineTo(w / 2 + s * 0.36, h * 0.54 - s * 0.2); c.moveTo(w / 2 - s * 0.7, h * 0.54 + s * 0.45); c.lineTo(w / 2 - s * 0.45, h * 0.54 + s * 0.3); c.stroke();
    });
  };
  sl('slime_mint', 12, '#9ee6c4');
  sl('slime_grape', 10, '#c9b6ff');
  sl('slime_peach', 17, '#ffbf8a', { angry: true });
  sl('slime_berry', 22, '#ff9aa2', { angry: true, leaf: true, lw: 3 });
  sl('slime_peach_mad', 17, '#ff8f70', { angry: true, mad: true });
  sl('slime_berry_nap', 22, '#ff9aa2', { nap: true, leaf: true, lw: 3 });
  sl('slime_ghost', 15, '#eeeaff', { ghost: true });
  sl('lead_mint', 18, '#9ee6c4', { angry: true, band: true, lw: 3 });
  sl('lead_grape', 15, '#c9b6ff', { angry: true, band: true, lw: 3 });
  sl('lead_peach', 25.5, '#ffbf8a', { angry: true, band: true, lw: 3 });
  sl('slime_twin', 15, '#8fd3f4', { twin: true });
  sl('slime_baby', 9, '#c8ecff');
  sl('slime_bomb', 14, '#ff8a75', { angry: true, fuse: true });
  sl('slime_spit', 15, '#b7dd6b', { spit: true });
  sl('slime_gold', 14, '#ffd84a', { gold: true });
  sl('boss1', 44, '#8edfb8', { crown: true, angry: true, lw: 4, shadow: false });
  sl('boss2', 48, '#b39cff', { crown: true, angry: true, lw: 4, shadow: false });
  sl('boss4', 46, '#b7dd6b', { crown: true, spit: true, lw: 4, shadow: false });
  sl('boss5', 48, '#8fd3f4', { crown: true, twin: true, angry: true, lw: 4, shadow: false });
  sl('boss6', 48, '#ff8a75', { fuse: true, angry: true, lw: 4, shadow: false, room: 0.3 });
  sl('boss3', 54, '#ffd56b', { crown: true, angry: true, lw: 4.5, shadow: false });
  tex(scene, 'shadow', 64, 24, (c) => { c.fillStyle = 'rgba(80,50,30,.18)'; c.beginPath(); c.ellipse(32, 12, 30, 10, 0, 0, TAU); c.fill(); });

  // 무기
  tex(scene, 'star', 22, 22, (c) => {
    c.fillStyle = '#ffd84a'; c.strokeStyle = INK; c.lineWidth = 2;
    starPath(c, 11, 11.5, 9); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.6)'; circle(c, 9, 9, 1.6); c.fill();
  });
  tex(scene, 'heart', 26, 24, (c) => {
    c.fillStyle = '#ff8fab'; c.strokeStyle = INK; c.lineWidth = 2.2;
    heartPath(c, 13, 13, 11); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(8.5, 9, 2.4, 1.5, -0.6, 0, TAU); c.fill();
  });
  tex(scene, 'aura', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 20, 64, 64, 60);
    g.addColorStop(0, 'rgba(142,203,255,0.05)'); g.addColorStop(0.8, 'rgba(142,203,255,0.18)'); g.addColorStop(1, 'rgba(142,203,255,0.32)');
    c.fillStyle = g; circle(c, 64, 64, 60); c.fill();
    c.strokeStyle = 'rgba(110,180,255,.75)'; c.lineWidth = 2.5; circle(c, 64, 64, 59); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 4;
    c.beginPath(); c.arc(64, 64, 50, Math.PI * 1.1, Math.PI * 1.4); c.stroke();
    c.fillStyle = 'rgba(255,150,220,.25)'; c.beginPath(); c.arc(64, 64, 58, 0.2, 1.2); c.arc(64, 64, 50, 1.2, 0.2, true); c.fill();
  });
  tex(scene, 'bubble', 16, 16, (c) => {
    c.strokeStyle = 'rgba(110,180,255,.9)'; c.lineWidth = 1.6; circle(c, 8, 8, 6); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)'; circle(c, 6, 6, 1.6); c.fill();
  });
  tex(scene, 'rocket', 16, 28, (c) => {
    c.strokeStyle = INK; c.lineWidth = 2;
    c.fillStyle = '#ff6b8b'; c.beginPath(); c.moveTo(8, 2); c.quadraticCurveTo(14, 8, 13, 20); c.lineTo(3, 20); c.quadraticCurveTo(2, 8, 8, 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(4, 11, 8, 3);
    c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(4, 20); c.lineTo(8, 27); c.lineTo(12, 20); c.closePath(); c.fill(); c.stroke();
  });

  // 번개 구름: 번개 줄기, 꽃잎 부메랑
  tex(scene, 'bolt', 34, 96, (c) => {
    c.fillStyle = '#fff3a0'; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(20, 2); c.lineTo(7, 50); c.lineTo(16, 50); c.lineTo(11, 94); c.lineTo(29, 38); c.lineTo(19, 38); c.lineTo(30, 2); c.closePath(); c.fill(); c.stroke();
  });
  tex(scene, 'cloudy', 50, 32, (c) => {
    c.fillStyle = '#e4dcff'; c.strokeStyle = INK; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(10, 28); c.arc(11, 20, 8, Math.PI * 0.55, Math.PI * 1.45); c.arc(24, 13, 10, Math.PI * 1.05, Math.PI * 1.9); c.arc(38, 19, 9, Math.PI * 1.45, Math.PI * 0.5); c.closePath(); c.fill(); c.stroke();
  });
  const petal = (key, r, col, mid) => tex(scene, key, r * 2 + 6, r * 2 + 6, (c) => {
    const m = r + 3;
    c.strokeStyle = INK; c.lineWidth = 2.2; c.fillStyle = col;
    for (let k = 0; k < 3; k++) { c.save(); c.translate(m, m); c.rotate(k * TAU / 3); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-r * 0.75, -r * 0.5, -r * 0.1, -r); c.quadraticCurveTo(r * 0.75, -r * 0.7, 0, 0); c.fill(); c.stroke(); c.restore(); }
    c.fillStyle = mid; circle(c, m, m, r * 0.24); c.fill(); c.stroke();
  });
  petal('petal', 14, '#ffc2e0', '#ffd84a');
  petal('petal2', 24, '#ff9ccc', '#fff3b0');
  // 보스 기술: 침방울, 떨어지는 폭탄, 돌진할 길
  tex(scene, 'bossshot', 24, 24, (c) => {
    c.fillStyle = '#ff6b8b'; c.strokeStyle = INK; c.lineWidth = 2.6; circle(c, 12, 12, 9); c.fill(); c.stroke();
    c.fillStyle = '#ffd1dc'; circle(c, 10, 9.5, 3); c.fill();
  });
  tex(scene, 'bombfall', 36, 42, (c) => {
    c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = '#5d5470'; circle(c, 18, 26, 13); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(18, 13); c.quadraticCurveTo(19, 6, 26, 7); c.stroke();
    c.fillStyle = '#ffd84a'; c.lineWidth = 1.6; starPath(c, 28, 7, 5.5, 0.5, 0, 6); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(13, 21, 3.6, 2.2, -0.6, 0, TAU); c.fill();
  });
  tex(scene, 'lane', 64, 24, (c) => {
    c.fillStyle = 'rgba(255,90,120,.28)'; c.fillRect(0, 0, 64, 24);
    c.fillStyle = 'rgba(255,90,120,.5)'; for (let x = 4; x < 64; x += 32) { c.beginPath(); c.moveTo(x, 3); c.lineTo(x + 14, 12); c.lineTo(x, 21); c.lineTo(x + 7, 12); c.closePath(); c.fill(); }
  });

  // 진화한 무기
  tex(scene, 'star2', 32, 32, (c) => {
    c.fillStyle = '#ffb020'; c.strokeStyle = INK; c.lineWidth = 2.2;
    starPath(c, 16, 16.5, 13.5); c.fill(); c.stroke();
    c.fillStyle = '#fff3b0'; starPath(c, 16, 16.5, 7.5); c.fill();
  });
  tex(scene, 'heart2', 34, 32, (c) => {
    c.fillStyle = '#ff5d8a'; c.strokeStyle = INK; c.lineWidth = 2.4;
    heartPath(c, 17, 17, 14.5); c.fill(); c.stroke();
    c.fillStyle = '#ffd1dc'; heartPath(c, 17, 17, 7); c.fill();
  });
  tex(scene, 'aura2', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 20, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,0.03)'); g.addColorStop(1, 'rgba(200,180,255,0.28)');
    c.fillStyle = g; circle(c, 64, 64, 60); c.fill();
    ['#ff8fab', '#ffc94d', '#9ee6a4', '#8ecbff', '#b39cff'].forEach((col, i) => { c.globalAlpha = 0.75; c.strokeStyle = col; c.lineWidth = 2; circle(c, 64, 64, 60 - i * 1.9); c.stroke(); });
    c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 4;
    c.beginPath(); c.arc(64, 64, 45, Math.PI * 1.1, Math.PI * 1.4); c.stroke();
  });
  tex(scene, 'rocket2', 22, 36, (c) => {
    c.strokeStyle = INK; c.lineWidth = 2.2;
    c.fillStyle = '#b39cff'; c.beginPath(); c.moveTo(11, 2); c.quadraticCurveTo(20, 10, 18, 26); c.lineTo(4, 26); c.quadraticCurveTo(2, 10, 11, 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffd84a'; starPath(c, 11, 16, 5.5); c.fill();
    c.fillStyle = '#ff8fab'; c.beginPath(); c.moveTo(5, 26); c.lineTo(11, 35); c.lineTo(17, 26); c.closePath(); c.fill(); c.stroke();
  });

  // 효과
  tex(scene, 'puff', 20, 20, (c) => { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; circle(c, 10, 10, 8); c.fill(); c.stroke(); });
  tex(scene, 'spark', 16, 16, (c) => { c.fillStyle = '#fff'; starPath(c, 8, 8, 7, 0.35, 0, 4); c.fill(); });
  tex(scene, 'dot', 8, 8, (c) => { c.fillStyle = '#fff'; circle(c, 4, 4, 3.5); c.fill(); });
  tex(scene, 'ring', 112, 112, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 6; circle(c, 56, 56, 50); c.stroke(); });
  tex(scene, 'warn', 128, 128, (c) => {
    c.fillStyle = 'rgba(255,90,120,.22)'; circle(c, 64, 64, 60); c.fill();
    c.strokeStyle = 'rgba(230,60,100,.85)'; c.lineWidth = 3; c.setLineDash([8, 6]); circle(c, 64, 64, 58); c.stroke();
  });
  tex(scene, 'vignette', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 30, 64, 64, 92);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });

  // 퉤퉤 슬라임의 침방울, 밤에 빛나는 점, 은은한 빛
  tex(scene, 'spitball', 18, 18, (c) => {
    c.fillStyle = '#d4f08a'; c.strokeStyle = INK; c.lineWidth = 2.2; circle(c, 9, 9, 6.5); c.fill(); c.stroke();
    c.fillStyle = '#fff'; circle(c, 7, 7, 1.8); c.fill();
  });
  tex(scene, 'glow', 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  // 피해 숫자 글꼴: 숫자 10개를 한 줄로 구워 둔다 (글자를 매번 새로 그리지 않아 가볍다). 칸 크기는 NUM
  tex(scene, 'numfont', NUM.w * 10 / S, NUM.h / S, (c) => {
    c.font = `${NUM.size / S}px Jua, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.strokeStyle = INK; c.fillStyle = '#fff'; c.lineWidth = 5.5;
    for (let i = 0; i < 10; i++) { const x = (i + 0.5) * NUM.w / S, y = NUM.h / S / 2 + 1; c.strokeText(String(i), x, y); c.fillText(String(i), x, y); }
  });
  scene.cache.bitmapFont.add('num', Phaser.GameObjects.RetroFont.Parse(scene, { image: 'numfont', width: NUM.w, height: NUM.h, chars: '0123456789', charsPerRow: 10, offset: { x: 0, y: 0 }, spacing: { x: 0, y: 0 }, lineSpacing: 0 }));

  // 땅의 장식 (부딪히지 않는 그림)
  const flower = (c, x, y, r, col) => {
    c.strokeStyle = INK; c.lineWidth = 1.4; c.fillStyle = col;
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - 1.57; circle(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72); c.fill(); c.stroke(); }
    c.fillStyle = '#ffd84a'; circle(c, x, y, r * 0.6); c.fill(); c.stroke();
  };
  const grass = (c, x, y, rx, ry, col = 'rgba(160,210,130,.55)') => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
  tex(scene, 'deco0', 120, 84, (c) => {
    grass(c, 60, 46, 56, 32);
    [[30, 40, '#ffb3c6'], [56, 26, '#ffffff'], [84, 38, '#ffd98a'], [46, 58, '#c9b6ff'], [74, 60, '#ffb3c6']].forEach(([x, y, col]) => flower(c, x, y, 5.5, col));
  });
  tex(scene, 'deco1', 150, 96, (c) => {
    grass(c, 75, 50, 73, 43);
    c.fillStyle = '#a5dcf5'; c.strokeStyle = 'rgba(74,53,48,.6)'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(75, 48, 58, 31, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(66, 42, 36, 16, 0, 3.5, 4.6); c.stroke(); c.beginPath(); c.ellipse(84, 54, 24, 9, 0, 0.3, 1.5); c.stroke();
    c.fillStyle = '#8fd08a'; c.strokeStyle = INK; c.lineWidth = 1.6;
    [[48, 56, 10], [102, 40, 8]].forEach(([x, y, r]) => { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, 0.4, TAU - 0.2); c.closePath(); c.fill(); c.stroke(); });
    flower(c, 50, 53, 3.6, '#ffc2d4');
  });
  tex(scene, 'deco2', 80, 64, (c) => {
    grass(c, 40, 48, 38, 14);
    [[28, 40, 1], [52, 46, 0.7]].forEach(([x, y, k]) => {
      c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = '#fff3e0';
      rr(c, x - 6 * k, y - 4 * k, 12 * k, 15 * k, 5 * k); c.fill(); c.stroke();
      c.fillStyle = '#ff8f8f'; c.beginPath(); c.moveTo(x - 16 * k, y); c.quadraticCurveTo(x, y - 34 * k, x + 16 * k, y); c.quadraticCurveTo(x, y + 6 * k, x - 16 * k, y); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; circle(c, x - 5 * k, y - 7 * k, 2.8 * k); c.fill(); circle(c, x + 5 * k, y - 9 * k, 2.2 * k); c.fill();
    });
  });
  tex(scene, 'deco3', 90, 60, (c) => {
    grass(c, 45, 42, 43, 16);
    c.strokeStyle = 'rgba(74,53,48,.75)'; c.lineWidth = 2.2;
    [[34, 32, 20, 15, '#dcd6d0'], [60, 39, 12, 9, '#ece6df']].forEach(([x, y, rx, ry, col]) => {
      c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - rx * 0.35, y - ry * 0.45, rx * 0.3, ry * 0.18, -0.4, 0, TAU); c.fill();
    });
  });
  tex(scene, 'deco4', 84, 66, (c) => {
    grass(c, 42, 48, 40, 15);
    c.strokeStyle = INK; c.lineWidth = 2.2; c.fillStyle = '#c99c72';
    c.beginPath(); c.moveTo(22, 26); c.lineTo(20, 48); c.quadraticCurveTo(42, 58, 64, 48); c.lineTo(62, 26); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#f2d9b4'; c.beginPath(); c.ellipse(42, 26, 20, 9, 0, 0, TAU); c.fill(); c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = '#b98d62'; c.beginPath(); c.ellipse(42, 26, 11, 5, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(42, 26, 4, 2, 0, 0, TAU); c.stroke();
  });

  // 사탕(경험치)과 아이템
  const candy = (key, col, r) => tex(scene, key, r * 2 + 6, r * 2 + 6, (c) => {
    const m = r + 3;
    c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2;
    circle(c, m, m, r); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; circle(c, m - r * 0.35, m - r * 0.35, r * 0.3); c.fill();
  });
  candy('candy1', '#8ecbff', 5);
  candy('candy2', '#7bd88f', 6);
  candy('candy3', '#ff8fab', 7.5);
  tex(scene, 'berry', 26, 28, (c) => {
    c.strokeStyle = INK; c.lineWidth = 2.2;
    c.fillStyle = '#ff5d73';
    c.beginPath(); c.moveTo(13, 26); c.bezierCurveTo(1, 18, 2, 6, 13, 7); c.bezierCurveTo(24, 6, 25, 18, 13, 26); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffe08a';
    [[9, 13], [16, 12], [12, 18], [17, 18], [8, 19]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 1, 1.5, 0, 0, TAU); c.fill(); });
    c.fillStyle = '#7bd88f';
    starPath(c, 13, 7, 6, 0.4, 0, 5); c.fill(); c.stroke();
  });

  // 줍는 아이템: 반짝이는 방울 안에 그림
  const it = (key, glow, draw) => tex(scene, key, 40, 40, (c) => {
    c.fillStyle = glow; circle(c, 20, 20, 17); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    c.lineWidth = 2; draw(c);
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(20, 20, 13.5, Math.PI * 1.08, Math.PI * 1.36); c.stroke();
  });
  it('it_magnet', '#ffe3ea', (c) => {
    c.lineCap = 'butt';
    for (const [col, w] of [[INK, 10.5], ['#ff5d73', 6.5]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(13.5, 29); c.lineTo(13.5, 18); c.arc(20, 18, 6.5, Math.PI, 0); c.lineTo(26.5, 29); c.stroke(); }
    c.fillStyle = '#fff'; c.fillRect(10.3, 25, 6.4, 3.4); c.fillRect(23.3, 25, 6.4, 3.4);
  });
  it('it_star', '#fff3b0', (c) => { c.fillStyle = '#ffd84a'; c.strokeStyle = INK; starPath(c, 20, 21, 11.5, 0.52, -Math.PI / 2, 5); c.fill(); c.stroke(); c.fillStyle = INK; circle(c, 17, 20, 1.4); c.fill(); circle(c, 23, 20, 1.4); c.fill(); });
  it('it_bomb', '#ffd9c2', (c) => {
    c.strokeStyle = INK; c.fillStyle = '#5d5470'; circle(c, 19, 22, 8.5); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(23, 15); c.quadraticCurveTo(25, 11, 28, 12); c.stroke(); c.fillStyle = '#ffd84a'; starPath(c, 29, 11.5, 4.5, 0.5, 0, 6); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(16, 19, 2.4, 1.5, -0.6, 0, TAU); c.fill();
  });
  it('it_ice', '#d3f0ff', (c) => {
    for (const [col, w] of [[INK, 6], ['#6fc3f2', 2.8]]) { c.strokeStyle = col; c.lineWidth = w; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + Math.PI / 2, x = Math.cos(a) * 10, y = Math.sin(a) * 10; c.beginPath(); c.moveTo(20 - x, 20 - y); c.lineTo(20 + x, 20 + y); c.stroke(); } }
  });
  tex(scene, 'zzz', 16, 16, (c) => { c.lineWidth = 5; c.strokeStyle = '#fffaf0'; const z = () => { c.beginPath(); c.moveTo(4, 4); c.lineTo(12, 4); c.lineTo(4, 12); c.lineTo(12, 12); c.stroke(); }; z(); c.strokeStyle = '#6b8fb8'; c.lineWidth = 2.4; z(); });

  // 바닥 (이어 붙여도 이음새가 없게 가장자리를 감싸서 그린다)
  tex(scene, 'ground', 256, 256, (c) => {
    c.fillStyle = '#fdf1dc'; c.fillRect(0, 0, 256, 256);
    let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wrap = (fn) => { for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) fn(ox, oy); };
    for (let i = 0; i < 5; i++) {
      const x = r() * 256, y = r() * 256, rx = 30 + r() * 40, ry = 18 + r() * 22;
      wrap((ox, oy) => { c.fillStyle = 'rgba(190,225,160,.33)'; c.beginPath(); c.ellipse(x + ox, y + oy, rx, ry, 0, 0, TAU); c.fill(); });
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * 256, y = r() * 256, col = ['#ffd1dc', '#ffffff', '#ffe08a'][i % 3];
      wrap((ox, oy) => {
        c.fillStyle = col;
        for (let k = 0; k < 4; k++) { circle(c, x + ox + Math.cos(k * 1.57) * 3, y + oy + Math.sin(k * 1.57) * 3, 2.4); c.fill(); }
        c.fillStyle = '#ffb36b'; circle(c, x + ox, y + oy, 1.4); c.fill();
      });
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * 256, y = r() * 256;
      wrap((ox, oy) => {
        c.strokeStyle = 'rgba(120,170,100,.45)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x + ox - 3, y + oy); c.lineTo(x + ox - 4, y + oy - 5); c.moveTo(x + ox, y + oy); c.lineTo(x + ox, y + oy - 7); c.moveTo(x + ox + 3, y + oy); c.lineTo(x + ox + 4, y + oy - 5); c.stroke();
      });
    }
  });

  // 아이콘 (44x44)
  const ic = (key, col, draw) => tex(scene, key, 44, 44, (c) => { iconBase(c, 44, col); draw(c); });
  ic('ic_star', '#fff6c2', (c) => { c.fillStyle = '#ffd84a'; c.strokeStyle = INK; c.lineWidth = 2; starPath(c, 22, 23, 13); c.fill(); c.stroke(); });
  ic('ic_heart', '#ffe3ea', (c) => { c.fillStyle = '#ff8fab'; c.strokeStyle = INK; c.lineWidth = 2; heartPath(c, 22, 23, 14); c.fill(); c.stroke(); });
  ic('ic_bubble', '#e3f2ff', (c) => {
    c.fillStyle = 'rgba(142,203,255,.6)'; c.strokeStyle = INK; c.lineWidth = 2; circle(c, 22, 23, 13); c.fill(); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(22, 23, 8, Math.PI * 1.1, Math.PI * 1.5); c.stroke();
  });
  ic('ic_rocket', '#ffe9d6', (c) => {
    c.save(); c.translate(22, 23); c.rotate(0.6);
    c.strokeStyle = INK; c.lineWidth = 2;
    c.fillStyle = '#ff6b8b'; c.beginPath(); c.moveTo(0, -14); c.quadraticCurveTo(8, -6, 7, 7); c.lineTo(-7, 7); c.quadraticCurveTo(-8, -6, 0, -14); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(-6, -3, 12, 3);
    c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(-5, 7); c.lineTo(0, 15); c.lineTo(5, 7); c.closePath(); c.fill(); c.stroke();
    c.restore();
  });
  // 진화한 무기 아이콘: 금색 바탕
  const evoIc = (key, draw) => ic(key, '#ffcf4a', (c) => { draw(c); c.fillStyle = '#fff'; starPath(c, 35, 10, 5, 0.35, 0, 4); c.fill(); });
  evoIc('ic_star2', (c) => {
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(8, 10); c.lineTo(16, 17); c.moveTo(15, 7); c.lineTo(20, 12); c.moveTo(6, 19); c.lineTo(11, 23); c.stroke();
    c.fillStyle = '#fff3b0'; c.strokeStyle = INK; c.lineWidth = 2; starPath(c, 25, 26, 12); c.fill(); c.stroke();
  });
  evoIc('ic_heart2', (c) => {
    c.strokeStyle = INK; c.lineWidth = 2;
    c.fillStyle = '#ff8fab'; heartPath(c, 13, 16, 7); c.fill(); c.stroke(); heartPath(c, 32, 31, 7); c.fill(); c.stroke();
    c.fillStyle = '#ff5d8a'; heartPath(c, 22, 24, 11); c.fill(); c.stroke();
  });
  evoIc('ic_bubble2', (c) => {
    c.fillStyle = 'rgba(255,255,255,.75)'; circle(c, 22, 23, 13); c.fill();
    ['#ff8fab', '#9ee6a4', '#8ecbff', '#b39cff'].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 2.2; circle(c, 22, 23, 12 - i * 2); c.stroke(); });
    c.strokeStyle = INK; c.lineWidth = 2; circle(c, 22, 23, 13.5); c.stroke();
  });
  const cloudIc = (c, y, col) => { c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(14, y + 2, 6, Math.PI * 0.5, Math.PI * 1.5); c.arc(22, y - 3, 7, Math.PI * 1.1, Math.PI * 1.9); c.arc(31, y + 2, 6, Math.PI * 1.5, Math.PI * 0.5); c.closePath(); c.fill(); c.stroke(); };
  const boltIc = (c, x, y, k) => { c.fillStyle = '#ffd84a'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x + 2 * k, y); c.lineTo(x - 5 * k, y + 9 * k); c.lineTo(x, y + 9 * k); c.lineTo(x - 3 * k, y + 17 * k); c.lineTo(x + 6 * k, y + 6 * k); c.lineTo(x + k, y + 6 * k); c.lineTo(x + 5 * k, y); c.closePath(); c.fill(); c.stroke(); };
  ic('ic_cloud', '#ece6ff', (c) => { boltIc(c, 22, 20, 1); cloudIc(c, 16, '#ffffff'); });
  evoIc('ic_cloud2', (c) => { boltIc(c, 13, 21, 0.9); boltIc(c, 30, 21, 0.9); boltIc(c, 22, 22, 1); cloudIc(c, 16, '#b39cff'); });
  const petalIc = (c, x, y, r, col) => { c.strokeStyle = INK; c.lineWidth = 1.8; for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - 1.57; c.fillStyle = col; circle(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72); c.fill(); c.stroke(); } c.fillStyle = '#ffd84a'; circle(c, x, y, r * 0.6); c.fill(); c.stroke(); };
  ic('ic_petal', '#ffe9f4', (c) => petalIc(c, 22, 23, 7.5, '#ffb3d6'));
  evoIc('ic_petal2', (c) => { petalIc(c, 14, 16, 4.5, '#ffd1e6'); petalIc(c, 32, 31, 4.5, '#ffd1e6'); petalIc(c, 22, 24, 6.5, '#ff8fc4'); });
  evoIc('ic_rocket2', (c) => {
    c.strokeStyle = INK; c.lineWidth = 2;
    for (const [x, y, col] of [[14, 16, '#ff8fab'], [31, 19, '#8ecbff'], [20, 31, '#b39cff']]) { c.fillStyle = col; starPath(c, x, y, 9, 0.5, 0, 8); c.fill(); c.stroke(); c.fillStyle = '#fff'; circle(c, x, y, 2); c.fill(); }
  });
  ic('ic_boots', '#e6f7ee', (c) => {
    c.fillStyle = '#7bd88f'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(14, 10); c.lineTo(24, 10); c.lineTo(24, 24); c.quadraticCurveTo(34, 24, 34, 32); c.lineTo(12, 32); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(5, 18); c.lineTo(10, 18); c.moveTo(3, 25); c.lineTo(9, 25); c.stroke();
  });
  ic('ic_feather', '#fff6c2', (c) => {
    c.fillStyle = '#ffe27a'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(13, 33); c.quadraticCurveTo(10, 12, 31, 9); c.quadraticCurveTo(32, 28, 13, 33); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(11, 36); c.quadraticCurveTo(20, 22, 28, 13); c.stroke();
  });
  ic('ic_magnet', '#ffe3ea', (c) => {
    c.strokeStyle = INK; c.lineWidth = 11; c.beginPath(); c.arc(22, 20, 9, Math.PI, 0); c.lineTo(31, 30); c.moveTo(13, 20); c.lineTo(13, 30); c.stroke();
    c.strokeStyle = '#ff6b8b'; c.lineWidth = 7; c.beginPath(); c.arc(22, 20, 9, Math.PI, 0); c.lineTo(31, 27); c.moveTo(13, 20); c.lineTo(13, 27); c.stroke();
    c.fillStyle = '#e8e8ef'; c.strokeStyle = INK; c.lineWidth = 2; c.fillRect(9.5, 27, 7, 6); c.strokeRect(9.5, 27, 7, 6); c.fillRect(27.5, 27, 7, 6); c.strokeRect(27.5, 27, 7, 6);
  });
  ic('ic_power', '#ffe9d6', (c) => {
    c.fillStyle = '#ffb020'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(25, 6); c.lineTo(12, 25); c.lineTo(21, 25); c.lineTo(18, 38); c.lineTo(32, 18); c.lineTo(23, 18); c.closePath(); c.fill(); c.stroke();
  });
  ic('ic_clock', '#e3f2ff', (c) => {
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5; circle(c, 22, 23, 13); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(22, 23); c.lineTo(22, 15); c.moveTo(22, 23); c.lineTo(28, 26); c.stroke();
    c.fillStyle = '#ff6b8b'; circle(c, 22, 23, 2); c.fill();
  });
  ic('ic_clover', '#e6f7ee', (c) => {
    c.fillStyle = '#56c271'; c.strokeStyle = INK; c.lineWidth = 2;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; heartPath(c, 22 + Math.cos(a) * 6, 22 + Math.sin(a) * 6, 6.5); c.save(); c.fill(); c.stroke(); c.restore(); }
    c.beginPath(); c.moveTo(22, 24); c.quadraticCurveTo(25, 32, 30, 36); c.stroke();
  });
  ic('ic_honey', '#fff6c2', (c) => {
    c.fillStyle = '#ffb020'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(12, 16); c.quadraticCurveTo(8, 36, 22, 36); c.quadraticCurveTo(36, 36, 32, 16); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffe9d6'; rr(c, 11, 11, 22, 6, 3); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(16, 25, 2, 5, 0, 0, TAU); c.fill();
  });
  ic('ic_food', '#ffe3ea', (c) => {
    c.fillStyle = '#ff5d73'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(22, 37); c.bezierCurveTo(7, 27, 8, 12, 22, 13); c.bezierCurveTo(36, 12, 37, 27, 22, 37); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#7bd88f'; starPath(c, 22, 13, 7, 0.4); c.fill(); c.stroke();
  });
  ic('ic_reroll', '#e3f2ff', (c) => {
    c.strokeStyle = INK; c.lineWidth = 3.2;
    c.beginPath(); c.arc(22, 23, 10, Math.PI * 0.15, Math.PI * 1.2); c.stroke();
    c.beginPath(); c.arc(22, 23, 10, Math.PI * 1.15, Math.PI * 2.2); c.strokeStyle = '#6b8fb8'; c.stroke();
    c.fillStyle = INK; c.beginPath(); c.moveTo(29, 14); c.lineTo(35, 22); c.lineTo(26, 22); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(15, 32); c.lineTo(9, 24); c.lineTo(18, 24); c.closePath(); c.fill();
  });
  ic('ic_revive', '#ffe3ea', (c) => {
    c.fillStyle = '#ff8fab'; c.strokeStyle = INK; c.lineWidth = 2; heartPath(c, 22, 24, 14); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(19.5, 15, 5, 14); c.fillRect(15, 19.5, 14, 5);
  });
  ic('ic_seed', '#fff6c2', (c) => drawSeed(c, 22, 23, 11));
  // 메뉴 그림
  const ui = (key, draw) => tex(scene, key, 36, 36, (c) => { c.strokeStyle = INK; c.lineWidth = 2.4; draw(c); });
  ui('ui_gear', (c) => {
    c.fillStyle = '#ffffff'; c.beginPath();
    for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r = i % 4 < 2 ? 14.5 : 10.5; c.lineTo(18 + Math.cos(a) * r, 18 + Math.sin(a) * r); }
    c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#8ecbff'; circle(c, 18, 18, 4.6); c.fill(); c.stroke();
  });
  ui('ui_nest', (c) => {
    [[11, 16, '#fff6c2'], [25, 16, '#d3f0ff'], [18, 13, '#ffffff']].forEach(([x, y, col]) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 6.4, 8.2, 0, 0, TAU); c.fill(); c.stroke(); });
    c.fillStyle = '#d9a066'; c.beginPath(); c.moveTo(3, 19); c.quadraticCurveTo(18, 25, 33, 19); c.quadraticCurveTo(32, 33, 18, 33); c.quadraticCurveTo(4, 33, 3, 19); c.fill(); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.moveTo(8, 26); c.lineTo(15, 28); c.moveTo(20, 26); c.lineTo(28, 25); c.moveTo(14, 31); c.lineTo(22, 30); c.stroke();
  });
  ui('ui_trophy', (c) => {
    c.beginPath(); c.arc(8, 11, 5, 0, TAU); c.stroke(); c.beginPath(); c.arc(28, 11, 5, 0, TAU); c.stroke();
    c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(8, 4); c.lineTo(28, 4); c.quadraticCurveTo(28, 21, 18, 22); c.quadraticCurveTo(8, 21, 8, 4); c.closePath(); c.fill(); c.stroke();
    c.fillRect(16, 22, 4, 5); c.strokeRect(16, 22, 4, 5); c.fillStyle = '#d9a066'; c.beginPath(); c.roundRect(10, 27, 16, 6, 2); c.fill(); c.stroke();
    c.fillStyle = '#fff'; starPath(c, 18, 12, 4.6, 0.5, -Math.PI / 2, 5); c.fill();
  });
  ui('ui_mail', (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(3, 17); c.lineTo(33, 4); c.lineTo(24, 32); c.lineTo(16, 23); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(33, 4); c.lineTo(16, 23); c.lineTo(15, 31); c.lineTo(20, 27); c.stroke(); });
  ui('ui_book', (c) => {
    c.fillStyle = '#9ee6c4'; c.beginPath(); c.roundRect(3, 7, 30, 23, 3); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(18, 10); c.quadraticCurveTo(12, 6, 6, 8); c.lineTo(6, 26); c.quadraticCurveTo(12, 24, 18, 28); c.quadraticCurveTo(24, 24, 30, 26); c.lineTo(30, 8); c.quadraticCurveTo(24, 6, 18, 10); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(18, 10); c.lineTo(18, 28); c.stroke();
  });
  ui('ui_tea', (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(26, 19, 5, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(6, 13); c.lineTo(26, 13); c.quadraticCurveTo(26, 29, 16, 29); c.quadraticCurveTo(6, 29, 6, 13); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ff8fab'; heartPath(c, 16, 20, 4); c.fill(); c.lineWidth = 2; c.beginPath(); c.moveTo(12, 9); c.quadraticCurveTo(9, 6, 12, 3); c.moveTo(19, 9); c.quadraticCurveTo(16, 6, 19, 3); c.stroke(); });
  tex(scene, 'ui_cloud', 120, 60, (c) => { c.fillStyle = '#ffffff'; [[30, 38, 18], [55, 28, 24], [84, 34, 20], [100, 42, 13]].forEach(([x, y, r]) => { circle(c, x, y, r); c.fill(); }); c.beginPath(); c.roundRect(14, 38, 98, 18, 9); c.fill(); });
  tex(scene, 'rays', 256, 256, (c) => {
    const gr = c.createRadialGradient(128, 128, 10, 128, 128, 126); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr;
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 126, a, a + TAU / 24); c.closePath(); c.fill(); }
  });
  tex(scene, 'seed', 24, 26, (c) => drawSeed(c, 12, 13, 9));
  ic('ic_kill', '#ffffff', (c) => drawSlime(c, 22, 24, 11, '#9ee6c4', { shadow: false, lw: 2 }));
}
