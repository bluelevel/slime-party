// 2~5스테이지의 적·보스·바닥·장식 그림. 그 스테이지에 처음 들어갈 때(또는 도감에서 볼 때) 한 번만 만든다.
// 몸(BODY) 하나를 작은 적과 큰 보스가 같이 쓴다. (x, y) 가운데, s 반지름, o.hurt 맞은 얼굴 / o.form 다른 모습(shell·mad·nap·bones)
import { INK } from './ui.js';
import { tex, circle, starPath, rr, crownOn, bandOn } from './art.js';
import { STAGES, MOBS } from './stages.js';

const TAU = Math.PI * 2;
const line = (c, lw, fn, col = INK) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); fn(); c.stroke(); };
const shape = (c, col, lw, fn) => { c.beginPath(); fn(); c.fillStyle = col; c.fill(); if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); } };
const ell = (c, col, lw, x, y, rx, ry, rot = 0) => shape(c, col, lw, () => c.ellipse(x, y, rx, ry, rot, 0, TAU));
const poly = (c, col, lw, pts) => shape(c, col, lw, () => { pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); });
const shine = (c, x, y, s) => ell(c, 'rgba(255,255,255,.65)', 0, x - s * 0.45, y - s * 0.42, s * 0.19, s * 0.1, -0.6);
// 슬라임과 같은 둥근 몸
const dome = (c, col, lw, x, y, s, k = 1) => shape(c, col, lw, () => {
  c.moveTo(x - s, y + s * 0.68); c.bezierCurveTo(x - s * 1.12, y - s * 1.25 * k, x + s * 1.12, y - s * 1.25 * k, x + s, y + s * 0.68); c.quadraticCurveTo(x, y + s * 0.86, x - s, y + s * 0.68); c.closePath();
});
// 얼굴. o.eye 눈 색, o.w 눈 사이, o.angry 화난 눈썹, o.o 동그란 입, o.fang 송곳니, o.nose 코 색
function face(c, x, y, s, o = {}) {
  const w = (o.w || 0.36) * s, r = Math.max(1.5, s * 0.13), ink = o.eye || INK, lw = Math.max(1.6, s * 0.09);
  c.lineCap = c.lineJoin = 'round';
  if (o.hurt) for (const q of [-1, 1]) line(c, lw, () => { const k = r * 1.3, ex = x + q * w; c.moveTo(ex + q * k, y - k); c.lineTo(ex - q * k * 0.6, y); c.lineTo(ex + q * k, y + k); }, ink);
  else if (o.form === 'nap') for (const q of [-1, 1]) line(c, lw, () => c.arc(x + q * w, y - r * 0.3, r * 1.25, Math.PI * 0.1, Math.PI * 0.9), ink);
  else for (const q of [-1, 1]) { ell(c, ink, 0, x + q * w, y, r, r); ell(c, o.eye ? 'rgba(74,53,48,.5)' : '#fff', 0, x + q * w + r * 0.35, y - r * 0.35, r * 0.38, r * 0.38); }
  if (o.cheek !== false) for (const q of [-1, 1]) ell(c, 'rgba(255,120,150,.38)', 0, x + q * w * 1.68, y + s * 0.24, s * 0.14, s * 0.085);
  if (o.nose) ell(c, o.nose, lw * 0.7, x, y + s * 0.15, s * 0.12, s * 0.09);
  const my = y + s * (o.nose ? 0.34 : 0.22);
  if (o.hurt) ell(c, '#8a3a40', lw * 0.8, x, my + s * 0.1, s * 0.13, s * 0.11);
  else if (o.o) ell(c, '#6b4a58', lw * 0.8, x, my + s * 0.1, s * 0.17, s * 0.14);
  else if (o.angry || o.form === 'mad') line(c, lw, () => c.arc(x, my + s * 0.18, s * 0.14, Math.PI * 1.15, Math.PI * 1.85), ink);
  else line(c, lw, () => c.arc(x, my, s * 0.13, Math.PI * 0.15, Math.PI * 0.85), ink);
  if (o.fang && !o.hurt) for (const q of [-1, 1]) poly(c, '#fff', lw * 0.6, [[x + q * s * 0.05, my + s * 0.06], [x + q * s * 0.2, my + s * 0.06], [x + q * s * 0.13, my + s * 0.24]]);
  if ((o.angry || o.form === 'mad') && !o.hurt) for (const q of [-1, 1]) line(c, lw * 1.1, () => { c.moveTo(x + q * (w + s * 0.24), y - s * 0.36); c.lineTo(x + q * (w - s * 0.18), y - s * 0.19); }, ink);
}
const spark = (c, x, y, r, col = '#ffd84a') => { starPath(c, x, y, r, 0.5, 0.3, 6); c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(1.4, r * 0.28); c.stroke(); };
const flake = (c, x, y, r, col, lw) => line(c, lw, () => { for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }, col);

// 몸 그림. 돌려주는 값은 왕관·머리띠를 얹을 높이(위로 얼마나, s의 배수. 없으면 0)
const BODY = {
  // ---------- 2 조개 바닷가 ----------
  crab(c, x, y, s, o, L) {
    for (const q of [-1, 1]) {
      for (let i = 0; i < 3; i++) line(c, L, () => { c.moveTo(x + q * s * (0.5 + i * 0.16), y + s * 0.4); c.lineTo(x + q * s * (0.72 + i * 0.22), y + s * (0.82 - i * 0.12)); });
      line(c, L * 1.3, () => { c.moveTo(x + q * s * 0.8, y); c.lineTo(x + q * s * 1.08, y - s * 0.3); });
      shape(c, o.col, L, () => { const a = q > 0 ? -0.9 : Math.PI + 0.9; c.moveTo(x + q * s * 1.1, y - s * 0.52); c.arc(x + q * s * 1.1, y - s * 0.52, s * 0.36, a + 0.35 - Math.PI * 0, a + TAU - 0.35); c.closePath(); });
    }
    ell(c, o.col, L, x, y + s * 0.12, s, s * 0.68); shine(c, x, y + s * 0.1, s); face(c, x, y, s, { ...o, angry: true }); return -0.18;
  },
  fish(c, x, y, s, o, L) {
    poly(c, '#ffb36b', L, [[x - s * 0.7, y], [x - s * 1.35, y - s * 0.55], [x - s * 1.15, y], [x - s * 1.35, y + s * 0.55]]);
    poly(c, '#ffb36b', L, [[x - s * 0.35, y - s * 0.6], [x + s * 0.1, y - s * 1.15], [x + s * 0.4, y - s * 0.6]]);
    ell(c, o.col, L, x, y, s, s * 0.78); ell(c, 'rgba(255,255,255,.5)', 0, x, y + s * 0.42, s * 0.6, s * 0.26); shine(c, x, y, s); face(c, x + s * 0.12, y - s * 0.05, s, { ...o, o: true }); return 0;
  },
  turtle(c, x, y, s, o, L) {
    const hide = o.form === 'shell';
    if (!hide) for (const q of [-1, 1]) ell(c, '#cfeeb0', L, x + q * s * 0.78, y + s * 0.6, s * 0.3, s * 0.2, q * 0.4);
    shape(c, o.col, L, () => { c.moveTo(x - s * 1.05, y + s * 0.5); c.bezierCurveTo(x - s * 1.1, y - s * 1.25, x + s * 1.1, y - s * 1.25, x + s * 1.05, y + s * 0.5); c.quadraticCurveTo(x, y + s * 0.85, x - s * 1.05, y + s * 0.5); });
    c.save(); c.clip(); for (const [a, b] of [[0, -0.62], [-0.6, -0.25], [0.6, -0.25], [0, 0.05]]) { c.save(); c.translate(x + a * s, y + b * s); c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(Math.cos(k * TAU / 6) * s * 0.3, Math.sin(k * TAU / 6) * s * 0.3); c.closePath(); c.fillStyle = 'rgba(70,130,70,.28)'; c.fill(); c.restore(); } c.restore();
    shine(c, x, y - s * 0.1, s);
    if (hide) { ell(c, '#4f6b45', L, x, y + s * 0.42, s * 0.5, s * 0.16); for (const q of [-1, 1]) ell(c, '#fff', 0, x + q * s * 0.18, y + s * 0.42, s * 0.07, s * 0.07); } else { ell(c, '#dcf3c2', L, x, y + s * 0.36, s * 0.56, s * 0.48); face(c, x, y + s * 0.3, s * 0.72, o); }
    return 0;
  },
  star(c, x, y, s, o, L) {
    c.lineJoin = 'round'; c.beginPath();
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, d = s * (k % 2 ? 0.72 : 1.18); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    c.closePath(); c.strokeStyle = INK; c.lineWidth = L * 2 + s * 0.24; c.stroke(); c.strokeStyle = o.col; c.lineWidth = s * 0.24; c.stroke(); c.fillStyle = o.col; c.fill();
    for (const [a, b] of [[0, -0.85], [-0.8, -0.2], [0.8, -0.2], [-0.5, 0.7], [0.5, 0.7]]) ell(c, 'rgba(255,255,255,.6)', 0, x + a * s, y + b * s, s * 0.09, s * 0.09);
    face(c, x, y, s * 0.9, o); return 0.2;
  },
  puffer(c, x, y, s, o, L) {
    for (let k = 0; k < 14; k++) { const a = k * TAU / 14 + 0.2; poly(c, '#fff0c9', L * 0.8, [[x + Math.cos(a - 0.13) * s * 0.9, y + Math.sin(a - 0.13) * s * 0.9], [x + Math.cos(a) * s * 1.28, y + Math.sin(a) * s * 1.28], [x + Math.cos(a + 0.13) * s * 0.9, y + Math.sin(a + 0.13) * s * 0.9]]); }
    circle(c, x, y, s * 0.96); c.save(); c.clip(); c.fillStyle = o.col; c.fillRect(x - s, y - s, s * 2, s * 2); ell(c, '#fff7e6', 0, x, y + s * 0.8, s, s * 0.66); c.restore(); line(c, L, () => c.arc(x, y, s * 0.96, 0, TAU));
    shine(c, x, y - s * 0.1, s); face(c, x, y - s * 0.08, s, { ...o, o: true }); return 0.14;
  },
  octo(c, x, y, s, o, L) {
    for (const k of [-0.84, -0.3, 0.3, 0.84]) ell(c, o.col, L, x + k * s, y + s * 0.6, s * 0.28, s * 0.24);
    dome(c, o.col, L, x, y - s * 0.06, s * 0.96, 1.06); ell(c, o.col, 0, x, y + s * 0.48, s * 0.82, s * 0.22); shine(c, x, y - s * 0.1, s); face(c, x, y, s, { ...o, o: true }); return 0.1;
  },
  jelly(c, x, y, s, o, L) {
    for (let i = -2; i <= 2; i++) line(c, L * 1.2, () => { const q = x + i * s * 0.34; c.moveTo(q, y + s * 0.3); c.quadraticCurveTo(q + s * 0.16, y + s * 0.6, q, y + s * 0.78); c.quadraticCurveTo(q - s * 0.14, y + s * 0.95, q + s * 0.05, y + s * 1.08); }, i % 2 ? '#d98fc0' : '#b98be0');
    shape(c, o.col, L, () => { c.moveTo(x - s, y + s * 0.3); c.bezierCurveTo(x - s * 1.05, y - s * 1.2, x + s * 1.05, y - s * 1.2, x + s, y + s * 0.3); for (let i = 0; i < 4; i++) c.quadraticCurveTo(x + s * (0.75 - i * 0.5), y + s * 0.56, x + s * (0.5 - i * 0.5), y + s * 0.3); c.closePath(); });
    shine(c, x, y - s * 0.1, s); face(c, x, y - s * 0.12, s * 0.9, o); return 0.05;
  },
  seal(c, x, y, s, o, L) {
    for (const q of [-1, 1]) ell(c, o.col, L, x + q * s * 0.95, y + s * 0.5, s * 0.34, s * 0.16, q * 0.5);
    dome(c, o.col, L, x, y, s); for (const [a, b] of [[0.5, -0.5], [0.66, -0.28], [-0.1, -0.68]]) ell(c, 'rgba(90,105,135,.35)', 0, x + a * s, y + b * s, s * 0.07, s * 0.06);
    for (const q of [-1, 1]) { ell(c, '#fff', L * 0.7, x + q * s * 0.16, y + s * 0.26, s * 0.2, s * 0.15); for (const k of [0.16, 0.28]) line(c, L * 0.5, () => { c.moveTo(x + q * s * 0.34, y + s * k * 1.1); c.lineTo(x + q * s * 0.72, y + s * (k * 1.4 - 0.05)); }); }
    shine(c, x, y, s); face(c, x, y - s * 0.06, s, { ...o, nose: INK }); return 0;
  },
  whale(c, x, y, s, o, L) {
    line(c, L * 2.2, () => { c.moveTo(x, y - s * 0.8); c.quadraticCurveTo(x, y - s * 1.25, x - s * 0.3, y - s * 1.2); c.moveTo(x, y - s * 0.8); c.quadraticCurveTo(x, y - s * 1.25, x + s * 0.3, y - s * 1.2); });
    line(c, L * 1.1, () => { c.moveTo(x, y - s * 0.8); c.quadraticCurveTo(x, y - s * 1.25, x - s * 0.3, y - s * 1.2); c.moveTo(x, y - s * 0.8); c.quadraticCurveTo(x, y - s * 1.25, x + s * 0.3, y - s * 1.2); }, '#a9e0ff');
    for (const q of [-1, 1]) ell(c, o.col, L, x + q * s * 1.12, y + s * 0.3, s * 0.34, s * 0.18, q * 0.6);
    circle(c, x, y + s * 0.02, 1); shape(c, o.col, L, () => c.ellipse(x, y, s * 1.12, s * 0.86, 0, 0, TAU));
    c.save(); c.clip(); ell(c, '#eef7ff', 0, x, y + s * 0.78, s * 0.95, s * 0.5); for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) line(c, L * 0.5, () => { c.moveTo(x + k * s, y + s * 0.42); c.lineTo(x + k * s * 1.1, y + s * 0.85); }, 'rgba(90,130,180,.5)'); c.restore();
    shine(c, x, y - s * 0.05, s * 1.1); face(c, x, y - s * 0.08, s, { ...o, w: 0.52, angry: true }); return 0.0;
  },
  // ---------- 3 눈꽃 언덕 ----------
  snowball(c, x, y, s, o, L) {
    ell(c, o.col, L, x, y, s * 0.96, s * 0.92); ell(c, 'rgba(120,170,215,.25)', 0, x + s * 0.12, y + s * 0.48, s * 0.66, s * 0.32);
    for (const [a, b] of [[0.55, -0.35], [0.3, -0.62], [-0.62, 0.3]]) ell(c, '#fff', 0, x + a * s, y + b * s, s * 0.11, s * 0.09);
    line(c, L, () => { c.moveTo(x - s * 0.1, y - s * 0.85); c.lineTo(x - s * 0.22, y - s * 1.25); c.moveTo(x - s * 0.16, y - s * 1.05); c.lineTo(x + s * 0.06, y - s * 1.2); }, '#8a5f43'); face(c, x, y - s * 0.02, s, { ...o, angry: true }); return 0.08;
  },
  bunny(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { ell(c, '#8fd08a', L, x + q * s * 0.42, y - s * 0.95, s * 0.2, s * 0.5, q * 0.35); line(c, L * 0.5, () => { c.moveTo(x + q * s * 0.3, y - s * 0.7); c.lineTo(x + q * s * 0.52, y - s * 1.25); }, '#5f9f5a'); }
    dome(c, o.col, L, x, y, s, 0.86); ell(c, 'rgba(120,170,215,.22)', 0, x, y + s * 0.55, s * 0.8, s * 0.2); face(c, x, y + s * 0.04, s, { ...o, eye: o.hurt ? INK : '#e0455f', nose: '#ff9db0' }); return -0.16;
  },
  snowman(c, x, y, s, o, L) {
    for (const q of [-1, 1]) line(c, L * 1.2, () => { c.moveTo(x + q * s * 0.6, y + s * 0.2); c.lineTo(x + q * s * 1.15, y - s * 0.25); c.moveTo(x + q * s * 0.95, y - s * 0.1); c.lineTo(x + q * s * 1.15, y + s * 0.05); }, '#8a5f43');
    ell(c, o.col, L, x, y + s * 0.32, s * 0.82, s * 0.62); for (const k of [0.3, 0.58]) ell(c, INK, 0, x, y + s * k, s * 0.06, s * 0.06);
    ell(c, o.col, L, x, y - s * 0.42, s * 0.62, s * 0.56); shape(c, '#ff6b8b', L * 0.8, () => c.ellipse(x, y + s * 0.05, s * 0.55, s * 0.12, 0, 0, TAU));
    face(c, x, y - s * 0.48, s * 0.72, { ...o, angry: true }); if (!o.hurt) poly(c, '#ff9a3c', L * 0.7, [[x - s * 0.05, y - s * 0.42], [x + s * 0.3, y - s * 0.34], [x - s * 0.03, y - s * 0.28]]);
    if (!o.crown && !o.band) { rr(c, x - s * 0.3, y - s * 1.3, s * 0.6, s * 0.4, s * 0.06); c.fillStyle = '#6b7fb8'; c.fill(); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); line(c, L * 1.6, () => { c.moveTo(x - s * 0.46, y - s * 0.9); c.lineTo(x + s * 0.46, y - s * 0.9); }); } return 0.06;
  },
  mitten(c, x, y, s, o, L) {
    const col = o.form === 'mad' ? '#ff5f6e' : o.col;
    ell(c, col, L, x + s * 0.82, y + s * 0.02, s * 0.3, s * 0.42, 0.5);
    shape(c, col, L, () => { c.moveTo(x - s * 0.78, y + s * 0.5); c.lineTo(x - s * 0.82, y - s * 0.2); c.bezierCurveTo(x - s * 0.8, y - s * 1.2, x + s * 0.8, y - s * 1.2, x + s * 0.78, y - s * 0.2); c.lineTo(x + s * 0.76, y + s * 0.5); c.closePath(); });
    rr(c, x - s * 0.92, y + s * 0.42, s * 1.84, s * 0.4, s * 0.18); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); if (!o.hurt) flake(c, x, y - s * 0.62, s * 0.16, '#fff', L * 0.9);
    face(c, x, y - s * 0.12, s * 0.9, o); return 0;
  },
  owl(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { poly(c, o.col, L, [[x + q * s * 0.3, y - s * 0.75], [x + q * s * 0.72, y - s * 1.12], [x + q * s * 0.78, y - s * 0.5]]); ell(c, '#d9c7a4', L, x + q * s * 0.95, y + s * 0.1, s * 0.28, s * 0.56, -q * 0.35); }
    ell(c, o.col, L, x, y, s * 0.92, s * 0.94); ell(c, '#fff', 0, x, y + s * 0.5, s * 0.55, s * 0.34); for (const [a, b] of [[-0.2, 0.46], [0.2, 0.46], [0, 0.64]]) line(c, L * 0.6, () => c.arc(x + a * s, y + b * s, s * 0.09, 0.2, Math.PI - 0.2), '#b39b74');
    for (const q of [-1, 1]) ell(c, '#fff', L * 0.8, x + q * s * 0.36, y - s * 0.16, s * 0.34, s * 0.34);
    face(c, x, y - s * 0.16, s * 1.05, { ...o, w: 0.33, cheek: false }); poly(c, '#ffb347', L * 0.7, [[x - s * 0.13, y], [x + s * 0.13, y], [x, y + s * 0.24]]); return 0.08;
  },
  icicle(c, x, y, s, o, L) {
    poly(c, '#d5f2ff', L, [[x - s * 1.0, y + s * 0.7], [x - s * 0.78, y - s * 0.3], [x - s * 0.45, y + s * 0.7]]); poly(c, '#d5f2ff', L, [[x + s * 1.0, y + s * 0.7], [x + s * 0.74, y - s * 0.1], [x + s * 0.45, y + s * 0.7]]);
    poly(c, o.col, L, [[x - s * 0.72, y + s * 0.74], [x - s * 0.6, y - s * 0.4], [x - s * 0.05, y - s * 1.3], [x + s * 0.6, y - s * 0.4], [x + s * 0.72, y + s * 0.74]]); poly(c, 'rgba(255,255,255,.55)', 0, [[x - s * 0.48, y - s * 0.35], [x - s * 0.08, y - s], [x - s * 0.22, y - s * 0.35]]); face(c, x, y + s * 0.08, s * 0.85, { ...o, angry: true }); return 0.2;
  },
  fairy(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { ell(c, 'rgba(255,255,255,.85)', L * 0.8, x + q * s * 0.9, y - s * 0.35, s * 0.34, s * 0.56, q * 0.7); ell(c, 'rgba(255,255,255,.85)', L * 0.8, x + q * s * 0.88, y + s * 0.3, s * 0.24, s * 0.36, q * 1.1); }
    dome(c, o.col, L, x, y, s * 0.82); shine(c, x, y, s * 0.82); flake(c, x, y - s * 0.95, s * 0.34, INK, L * 2.1); flake(c, x, y - s * 0.95, s * 0.34, '#fff', L); face(c, x, y, s * 0.85, { ...o, o: true }); return 0;
  },
  bear(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { ell(c, o.col, L, x + q * s * 0.66, y - s * 0.74, s * 0.26, s * 0.26); ell(c, '#ffc2cf', 0, x + q * s * 0.66, y - s * 0.74, s * 0.13, s * 0.13); ell(c, o.col, L, x + q * s * 0.62, y + s * 0.68, s * 0.3, s * 0.18); }
    ell(c, o.col, L, x, y, s * 1.02, s * 0.86); ell(c, '#fff', L * 0.5, x, y + s * 0.22, s * 0.36, s * 0.27); face(c, x, y - s * 0.06, s, { ...o, nose: INK, w: 0.42 }); return 0;
  },
  yeti(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { poly(c, '#fff0c9', L, [[x + q * s * 0.42, y - s * 0.72], [x + q * s * 0.95, y - s * 1.28], [x + q * s * 0.78, y - s * 0.5]]); ell(c, o.col, L, x + q * s * 1.05, y + s * 0.24, s * 0.3, s * 0.5, -q * 0.3); }
    shape(c, o.col, L, () => { for (let k = 0; k < 36; k++) { const a = k * TAU / 36, d = s * (k % 2 ? 0.95 : 1.08); c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9); } c.closePath(); });
    ell(c, '#7fb4e6', L, x, y - s * 0.06, s * 0.64, s * 0.5); face(c, x, y - s * 0.14, s * 0.95, { ...o, angry: true, fang: true }); return 0.02;
  },
  // ---------- 4 유령의 집 ----------
  pumpkin(c, x, y, s, o, L) {
    line(c, L * 2.4, () => { c.moveTo(x, y - s * 0.62); c.quadraticCurveTo(x, y - s, x + s * 0.24, y - s * 1.08); }, INK); line(c, L * 1.3, () => { c.moveTo(x, y - s * 0.62); c.quadraticCurveTo(x, y - s, x + s * 0.24, y - s * 1.08); }, '#6fa85a');
    for (const k of [-0.55, 0.55]) ell(c, o.col, L, x + k * s, y + s * 0.06, s * 0.54, s * 0.7); ell(c, o.col, L, x, y + s * 0.06, s * 0.56, s * 0.76); ell(c, o.col, 0, x, y + s * 0.14, s * 0.84, s * 0.48); shine(c, x, y, s); face(c, x, y, s, { ...o, angry: true, fang: true }); return -0.05;
  },
  bat(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { poly(c, '#7c68ab', L, [[x + q * s * 0.5, y - s * 0.3], [x + q * s * 1.45, y - s * 0.75], [x + q * s * 1.5, y + s * 0.1], [x + q * s * 1.18, y - s * 0.02], [x + q * s * 1.0, y + s * 0.35], [x + q * s * 0.76, y + s * 0.12], [x + q * s * 0.5, y + s * 0.4]]); poly(c, o.col, L, [[x + q * s * 0.2, y - s * 0.6], [x + q * s * 0.58, y - s * 1.15], [x + q * s * 0.74, y - s * 0.4]]); }
    ell(c, o.col, L, x, y, s * 0.82, s * 0.8); shine(c, x, y, s * 0.85); face(c, x, y - s * 0.06, s * 0.95, { ...o, fang: true }); return -0.05;
  },
  mummy(c, x, y, s, o, L) {
    const col = o.form === 'mad' ? '#ffc9a8' : o.col;
    line(c, L * 2, () => { c.moveTo(x + s * 0.8, y + s * 0.2); c.quadraticCurveTo(x + s * 1.25, y + s * 0.3, x + s * 1.2, y + s * 0.72); }); line(c, L * 1, () => { c.moveTo(x + s * 0.8, y + s * 0.2); c.quadraticCurveTo(x + s * 1.25, y + s * 0.3, x + s * 1.2, y + s * 0.72); }, col);
    dome(c, col, L, x, y, s); c.save(); c.clip(); for (const [a, b] of [[-0.72, -0.5], [-0.42, -0.6], [0.34, 0.22], [0.6, 0.5]]) line(c, L * 0.6, () => { c.moveTo(x - s * 1.1, y + a * s); c.quadraticCurveTo(x, y + (a + b) / 2 * s + s * 0.12, x + s * 1.1, y + b * s); }, 'rgba(120,95,70,.6)'); c.restore();
    line(c, L, () => c.arc(x, y, 0.01, 0, 1)); ell(c, '#6d5a6b', 0, x, y - s * 0.06, s * 0.72, s * 0.24); face(c, x, y - s * 0.06, s, { ...o, eye: '#ffe9a0', cheek: false, angry: o.angry }); return 0;
  },
  bones(c, x, y, s, o, L) {
    const bone = (bx, by, a, k) => { c.save(); c.translate(bx, by); c.rotate(a); for (const q of [-1, 1]) for (const p of [-1, 1]) ell(c, '#fff', L, q * k, p * k * 0.24, k * 0.3, k * 0.3); rr(c, -k, -k * 0.2, k * 2, k * 0.4, k * 0.1); c.fillStyle = '#fff'; c.fill(); line(c, L, () => { c.moveTo(-k * 0.75, -k * 0.2); c.lineTo(k * 0.75, -k * 0.2); c.moveTo(-k * 0.75, k * 0.2); c.lineTo(k * 0.75, k * 0.2); }); c.restore(); };
    if (o.form === 'bones') { bone(x - s * 0.2, y + s * 0.55, 0.3, s * 0.6); bone(x + s * 0.25, y + s * 0.55, -0.35, s * 0.55); ell(c, o.col, L, x, y + s * 0.2, s * 0.5, s * 0.42); for (const q of [-1, 1]) line(c, L, () => { const e = x + q * s * 0.2; c.moveTo(e - s * 0.08, y + s * 0.1); c.lineTo(e + s * 0.08, y + s * 0.26); c.moveTo(e + s * 0.08, y + s * 0.1); c.lineTo(e - s * 0.08, y + s * 0.26); }); return 0; }
    bone(x, y + s * 0.62, 0, s * 0.72); rr(c, x - s * 0.46, y + s * 0.1, s * 0.92, s * 0.56, s * 0.16); c.fillStyle = o.col; c.fill(); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); for (const k of [-0.16, 0.16]) line(c, L * 0.7, () => { c.moveTo(x + k * s, y + s * 0.42); c.lineTo(x + k * s, y + s * 0.62); });
    ell(c, o.col, L, x, y - s * 0.22, s * 0.86, s * 0.72); shine(c, x, y - s * 0.2, s * 0.9);
    for (const q of [-1, 1]) { ell(c, INK, 0, x + q * s * 0.34, y - s * 0.12, s * 0.23, s * 0.25); if (o.hurt) line(c, L, () => { const e = x + q * s * 0.34; c.moveTo(e - s * 0.1, y - s * 0.12); c.lineTo(e + s * 0.1, y - s * 0.12); }, '#fff'); else ell(c, '#fff', 0, x + q * s * 0.34 + s * 0.05, y - s * 0.18, s * 0.08, s * 0.08); }
    poly(c, INK, 0, [[x, y + s * 0.1], [x - s * 0.07, y + s * 0.22], [x + s * 0.07, y + s * 0.22]]); for (const q of [-1, 1]) ell(c, 'rgba(255,120,150,.38)', 0, x + q * s * 0.62, y + s * 0.12, s * 0.13, s * 0.08); return 0.05;
  },
  spook(c, x, y, s, o, L) {
    for (const q of [-1, 1]) ell(c, o.col, L, x + q * s * 0.95, y + s * 0.02, s * 0.26, s * 0.17, -q * 0.5);
    shape(c, o.col, L, () => { c.moveTo(x - s * 0.88, y + s * 0.75); c.lineTo(x - s * 0.86, y - s * 0.15); c.bezierCurveTo(x - s * 0.84, y - s * 1.25, x + s * 0.84, y - s * 1.25, x + s * 0.86, y - s * 0.15); c.lineTo(x + s * 0.88, y + s * 0.75); for (let i = 0; i < 4; i++) c.quadraticCurveTo(x + s * (0.66 - i * 0.44), y + s * (i % 2 ? 1.0 : 0.42), x + s * (0.44 - i * 0.44), y + s * 0.75); c.closePath(); });
    shine(c, x, y - s * 0.1, s); face(c, x, y - s * 0.16, s, { ...o, o: true }); if (!o.hurt) ell(c, '#ff8fab', L * 0.6, x + s * 0.03, y + s * 0.28, s * 0.09, s * 0.13); return 0.06;
  },
  candle(c, x, y, s, o, L) {
    line(c, L, () => { c.moveTo(x, y - s * 0.7); c.lineTo(x, y - s * 0.95); });
    shape(c, '#ff9a3c', L, () => { c.moveTo(x, y - s * 1.6); c.bezierCurveTo(x + s * 0.42, y - s * 1.15, x + s * 0.28, y - s * 0.84, x, y - s * 0.84); c.bezierCurveTo(x - s * 0.28, y - s * 0.84, x - s * 0.42, y - s * 1.15, x, y - s * 1.6); }); ell(c, '#fff3a0', 0, x, y - s * 1.02, s * 0.12, s * 0.17);
    ell(c, '#c9a24a', L, x, y + s * 0.7, s * 0.95, s * 0.22); shape(c, o.col, L, () => { c.moveTo(x - s * 0.68, y + s * 0.68); c.lineTo(x - s * 0.66, y - s * 0.6); c.quadraticCurveTo(x, y - s * 0.85, x + s * 0.66, y - s * 0.6); c.lineTo(x + s * 0.68, y + s * 0.68); c.quadraticCurveTo(x, y + s * 0.84, x - s * 0.68, y + s * 0.68); });
    shape(c, '#fffaf0', 0, () => { c.moveTo(x - s * 0.58, y - s * 0.58); c.quadraticCurveTo(x, y - s * 0.78, x + s * 0.58, y - s * 0.58); c.lineTo(x + s * 0.55, y - s * 0.2); c.quadraticCurveTo(x + s * 0.44, y - s * 0.05, x + s * 0.34, y - s * 0.34); c.lineTo(x - s * 0.58, y - s * 0.4); c.closePath(); }); face(c, x, y + s * 0.06, s * 0.85, { ...o, angry: true }); return 0;
  },
  witch(c, x, y, s, o, L) {
    dome(c, o.col, L, x, y + s * 0.06, s * 0.92, 0.9); face(c, x, y + s * 0.12, s * 0.95, { ...o, o: true }); hat(c, x, y - s * 0.42, s, '#8a6fc4', L); return 0;
  },
  tomb(c, x, y, s, o, L) {
    ell(c, '#8fb87a', L, x, y + s * 0.68, s * 1.1, s * 0.24); shape(c, o.col, L, () => { c.moveTo(x - s * 0.84, y + s * 0.68); c.lineTo(x - s * 0.84, y - s * 0.2); c.bezierCurveTo(x - s * 0.84, y - s * 1.2, x + s * 0.84, y - s * 1.2, x + s * 0.84, y - s * 0.2); c.lineTo(x + s * 0.84, y + s * 0.68); c.closePath(); });
    line(c, L * 0.8, () => { c.moveTo(x + s * 0.5, y - s * 0.75); c.lineTo(x + s * 0.3, y - s * 0.5); c.lineTo(x + s * 0.46, y - s * 0.38); }); ell(c, '#9fca86', 0, x - s * 0.55, y + s * 0.5, s * 0.26, s * 0.12); shine(c, x, y - s * 0.1, s); face(c, x, y - s * 0.02, s, o); return 0;
  },
  witchq(c, x, y, s, o, L) {
    for (const q of [-1, 1]) shape(c, '#ff9a5c', L, () => { c.moveTo(x + q * s * 0.4, y - s * 0.5); c.bezierCurveTo(x + q * s * 1.35, y - s * 0.3, x + q * s * 0.8, y + s * 0.3, x + q * s * 1.2, y + s * 0.75); c.quadraticCurveTo(x + q * s * 0.7, y + s * 0.9, x + q * s * 0.45, y + s * 0.6); c.closePath(); });
    dome(c, '#c6ea9f', L, x, y + s * 0.06, s * 0.9, 0.92); shine(c, x, y + s * 0.1, s * 0.9); face(c, x, y + s * 0.1, s * 0.95, { ...o, angry: true, fang: true }); hat(c, x, y - s * 0.45, s * 1.08, o.col, L); return null;
  },
  // ---------- 5 별나라 우주 ----------
  alien(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { line(c, L, () => { c.moveTo(x + q * s * 0.3, y - s * 0.7); c.quadraticCurveTo(x + q * s * 0.4, y - s * 1.1, x + q * s * 0.62, y - s * 1.16); }); ell(c, '#ffd84a', L * 0.8, x + q * s * 0.64, y - s * 1.18, s * 0.14, s * 0.14); ell(c, o.col, L, x + q * s * 0.4, y + s * 0.72, s * 0.24, s * 0.14); }
    shape(c, o.col, L, () => { c.moveTo(x, y + s * 0.76); c.bezierCurveTo(x - s * 0.7, y + s * 0.76, x - s * 1.25, y - s * 0.95, x, y - s * 0.9); c.bezierCurveTo(x + s * 1.25, y - s * 0.95, x + s * 0.7, y + s * 0.76, x, y + s * 0.76); }); shine(c, x, y - s * 0.15, s);
    if (o.hurt) face(c, x, y - s * 0.12, s, o); else { for (const q of [-1, 1]) { ell(c, INK, 0, x + q * s * 0.37, y - s * 0.14, s * 0.2, s * 0.27, -q * 0.35); ell(c, '#fff', 0, x + q * s * 0.37 + s * 0.04, y - s * 0.24, s * 0.07, s * 0.08); } line(c, L * 0.8, () => c.arc(x, y + s * 0.26, s * 0.12, 0.3, Math.PI - 0.3)); } return 0;
  },
  meteor(c, x, y, s, o, L) {
    shape(c, '#ff9a3c', L, () => { c.moveTo(x - s * 0.8, y - s * 0.1); c.quadraticCurveTo(x - s * 0.8, y - s * 0.9, x - s * 0.35, y - s * 1.3); c.quadraticCurveTo(x - s * 0.25, y - s * 0.95, x, y - s * 1.45); c.quadraticCurveTo(x + s * 0.2, y - s, x + s * 0.5, y - s * 1.2); c.quadraticCurveTo(x + s * 0.85, y - s * 0.7, x + s * 0.8, y - s * 0.1); c.closePath(); }); ell(c, '#ffe27a', 0, x, y - s * 0.72, s * 0.42, s * 0.3);
    ell(c, o.col, L, x, y + s * 0.06, s * 0.92, s * 0.82); for (const [a, b, r] of [[0.58, 0.34, 0.15], [-0.6, -0.28, 0.13], [-0.45, 0.55, 0.1]]) ell(c, 'rgba(110,65,45,.35)', 0, x + a * s, y + b * s, r * s, r * s * 0.8); face(c, x, y + s * 0.02, s * 0.95, { ...o, angry: true }); return 0;
  },
  robot(c, x, y, s, o, L) {
    line(c, L, () => { c.moveTo(x, y - s * 0.7); c.lineTo(x, y - s * 1.1); }); ell(c, o.form === 'mad' ? '#ff4d6d' : '#ffd84a', L * 0.8, x, y - s * 1.14, s * 0.15, s * 0.15); for (const q of [-1, 1]) { ell(c, '#8fa3bd', L, x + q * s * 0.98, y + s * 0.05, s * 0.2, s * 0.3); ell(c, '#8fa3bd', L, x + q * s * 0.45, y + s * 0.74, s * 0.28, s * 0.14); }
    rr(c, x - s * 0.9, y - s * 0.74, s * 1.8, s * 1.44, s * 0.34); c.fillStyle = o.col; c.fill(); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); rr(c, x - s * 0.68, y - s * 0.5, s * 1.36, s * 0.88, s * 0.24); c.fillStyle = o.form === 'mad' ? '#7a2f4c' : '#3f4a6b'; c.fill(); c.lineWidth = L * 0.8; c.stroke();
    face(c, x, y - s * 0.16, s * 0.9, { ...o, eye: o.form === 'mad' ? '#ffb0b0' : '#8ff5ff', cheek: false }); return -0.1;
  },
  blob(c, x, y, s, o, L) {
    shape(c, o.col, L, () => { c.moveTo(x - s * 0.95, y + s * 0.3); c.bezierCurveTo(x - s * 1.25, y - s * 0.3, x - s * 0.75, y - s * 0.7, x - s * 0.45, y - s * 0.62); c.bezierCurveTo(x - s * 0.3, y - s * 1.25, x + s * 0.35, y - s * 1.15, x + s * 0.42, y - s * 0.66); c.bezierCurveTo(x + s * 1.1, y - s * 0.8, x + s * 1.2, y, x + s * 0.92, y + s * 0.3); c.bezierCurveTo(x + s * 1.1, y + s * 0.8, x + s * 0.4, y + s * 0.95, x + s * 0.2, y + s * 0.72); c.bezierCurveTo(x - s * 0.3, y + s * 0.98, x - s * 1.1, y + s * 0.9, x - s * 0.95, y + s * 0.3); });
    for (const [a, b, r] of [[0.1, -0.72, 0.13], [-0.72, 0.1, 0.1], [0.66, 0.36, 0.12]]) ell(c, 'rgba(255,255,255,.6)', 0, x + a * s, y + b * s, r * s, r * s); face(c, x, y, s, o); return 0.1;
  },
  ufo(c, x, y, s, o, L) {
    ell(c, 'rgba(214,244,255,.9)', L, x, y - s * 0.34, s * 0.62, s * 0.62); ell(c, '#a8ec8f', L * 0.7, x, y - s * 0.28, s * 0.4, s * 0.38); face(c, x, y - s * 0.34, s * 0.62, o); ell(c, o.col, L, x, y + s * 0.28, s * 1.18, s * 0.42); ell(c, 'rgba(255,255,255,.4)', 0, x - s * 0.3, y + s * 0.12, s * 0.5, s * 0.09);
    for (const k of [-0.75, -0.26, 0.26, 0.75]) ell(c, k * k > 0.2 ? '#ffd84a' : '#ff8fab', L * 0.6, x + k * s, y + s * (0.42 - k * k * 0.14), s * 0.12, s * 0.1); return -0.02;
  },
  mine(c, x, y, s, o, L) {
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; line(c, L * 2.6, () => { c.moveTo(x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s * 0.8); c.lineTo(x + Math.cos(a) * s * 1.12, y + Math.sin(a) * s * 1.12); }); ell(c, '#ff6b8b', L * 0.7, x + Math.cos(a) * s * 1.14, y + Math.sin(a) * s * 1.14, s * 0.13, s * 0.13); }
    ell(c, o.col, L, x, y, s * 0.9, s * 0.9); shine(c, x, y, s); face(c, x, y, s, { ...o, angry: true }); return 0.06;
  },
  sat(c, x, y, s, o, L) {
    for (const q of [-1, 1]) { rr(c, x + (q > 0 ? s * 0.7 : -s * 1.5), y - s * 0.3, s * 0.8, s * 0.62, s * 0.06); c.fillStyle = '#6fa0e0'; c.fill(); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); line(c, L * 0.5, () => { c.moveTo(x + q * s * 1.1, y - s * 0.3); c.lineTo(x + q * s * 1.1, y + s * 0.3); c.moveTo(x + q * s * 0.7, y); c.lineTo(x + q * s * 1.5, y); }, '#dbeaff'); }
    line(c, L, () => { c.moveTo(x, y - s * 0.6); c.lineTo(x + s * 0.2, y - s * 0.95); }); shape(c, '#fff', L, () => { c.ellipse(x + s * 0.26, y - s * 1.0, s * 0.36, s * 0.18, 0.5, 0, Math.PI); c.closePath(); }); rr(c, x - s * 0.72, y - s * 0.66, s * 1.44, s * 1.34, s * 0.3); c.fillStyle = o.col; c.fill(); c.strokeStyle = INK; c.lineWidth = L; c.stroke(); shine(c, x + s * 0.05, y, s * 0.85); face(c, x, y - s * 0.05, s * 0.9, { ...o, o: true }); return 0;
  },
  planet(c, x, y, s, o, L) {
    const up = o.form === 'shell', ring = (a0, a1) => { for (const [lw, col] of [[s * 0.3 + L * 2, INK], [s * 0.3, '#c9a8f0'], [s * 0.1, '#e9d9ff']]) { c.lineCap = 'butt'; line(c, lw, () => c.ellipse(x, y + s * 0.06, s * (up ? 1.0 : 1.34), s * (up ? 0.94 : 0.34), up ? 0 : -0.18, a0, a1), col); } };
    if (!up) ring(Math.PI, TAU); ell(c, o.col, L, x, y, s * 0.94, s * 0.9); c.save(); circle(c, x, y, s * 0.88); c.clip(); for (const k of [-0.56, 0.62]) ell(c, 'rgba(200,110,70,.25)', 0, x, y + k * s, s * 1.1, s * 0.14); c.restore();
    shine(c, x, y - s * 0.05, s); face(c, x, y - s * 0.12, s, o); if (up) ring(0, TAU); else ring(0.02, Math.PI - 0.02); return 0.08;
  },
  hole(c, x, y, s, o, L) {
    for (let k = 0; k < 3; k++) for (const [lw, col] of [[s * 0.24 + L * 2, INK], [s * 0.24, ['#ffb37a', '#ff8fc4', '#8ecbff'][k]]]) line(c, lw, () => { const a = k * TAU / 3; for (let i = 0; i <= 14; i++) { const t = i / 14, d = s * (1.34 - t * 0.55), b = a + t * 2.3; c.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d * 0.86); } }, col);
    ell(c, '#33285c', L, x, y, s * 0.94, s * 0.88); ell(c, 'rgba(141,111,224,.5)', 0, x, y + s * 0.1, s * 0.74, s * 0.66); ell(c, '#33285c', 0, x, y, s * 0.68, s * 0.6); for (const [a, b] of [[-0.5, -0.45], [0.55, -0.35], [0.4, 0.55], [-0.55, 0.45]]) ell(c, '#fff', 0, x + a * s, y + b * s, s * 0.04, s * 0.04); face(c, x, y - s * 0.06, s, { ...o, eye: '#fff3b0', angry: true, fang: true, cheek: false }); return 0.12;
  },
};
BODY.starlet = BODY.star; BODY.blobby = BODY.blob;
function hat(c, x, y, s, col, L) {
  ell(c, col, L, x, y, s * 1.02, s * 0.24); shape(c, col, L, () => { c.moveTo(x - s * 0.58, y - s * 0.04); c.quadraticCurveTo(x - s * 0.3, y - s * 0.75, x + s * 0.34, y - s * 1.05); c.quadraticCurveTo(x + s * 0.24, y - s * 0.55, x + s * 0.58, y - s * 0.04); c.quadraticCurveTo(x, y + s * 0.16, x - s * 0.58, y - s * 0.04); });
  line(c, L * 2, () => { c.moveTo(x - s * 0.52, y - s * 0.16); c.quadraticCurveTo(x, y + s * 0.03, x + s * 0.52, y - s * 0.16); }, '#ffd84a'); spark(c, x + s * 0.08, y - s * 0.1, s * 0.17);
}

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
function mob(c, x, y, s, body, o) {
  const L = o.lw || Math.max(2.1, Math.min(2.8, s * 0.16));
  c.lineJoin = c.lineCap = 'round';
  if (o.shadow !== false) ell(c, 'rgba(60,40,50,.18)', 0, x, y + s * 0.78, s * 0.95, s * 0.26);
  const up = BODY[body](c, x, y, s, o, L);
  c.lineJoin = 'miter'; c.lineCap = 'butt';
  if (o.crown && up !== null) crownOn(c, x, y - up * s, s, L);
  if (o.band) bandOn(c, x, y - up * s, s, L);
}
const FORMS = { shell: 'shell', mad: 'mad', nap: 'nap', bones: 'bones', dash: 'mad' };   // 버릇마다 더 그리는 모습: 이름이 <그림>_<모습>

// ---------- 바닥과 장식 ----------
const blotch = (c, x, y, rx, ry, col) => ell(c, col, 0, x, y, rx, ry);
const GROUND = {
  2: { base: '#fbe7bd', blob: 'rgba(255,246,222,.75)', spot(c, x, y, i) { if (i % 3) { c.fillStyle = ['#ffb9a8', '#ffffff', '#e9c98f'][i % 3]; c.beginPath(); c.arc(x, y, 4, Math.PI, 0); c.closePath(); c.fill(); line(c, 1, () => { c.moveTo(x, y); c.lineTo(x, y - 3.5); c.moveTo(x - 1, y); c.lineTo(x - 2.4, y - 2.8); c.moveTo(x + 1, y); c.lineTo(x + 2.4, y - 2.8); }, 'rgba(150,110,80,.5)'); } else line(c, 1.6, () => { c.moveTo(x - 11, y); c.quadraticCurveTo(x - 5, y - 4, x, y); c.quadraticCurveTo(x + 5, y + 4, x + 11, y); }, 'rgba(205,165,100,.5)'); } },
  3: { base: '#eaf4fb', blob: 'rgba(200,222,240,.5)', spot(c, x, y, i) { if (i % 3) blotch(c, x, y, 5, 2.4, '#ffffff'); else flake(c, x, y, 4, 'rgba(150,190,225,.7)', 1.3); } },
  4: { base: '#cbbfe0', blob: 'rgba(172,155,205,.45)', spot(c, x, y, i) { if (i % 3 === 0) line(c, 1.6, () => { c.moveTo(x - 4, y); c.lineTo(x - 5, y - 6); c.moveTo(x, y); c.lineTo(x, y - 8); c.moveTo(x + 4, y); c.lineTo(x + 5, y - 6); }, 'rgba(110,95,150,.6)'); else if (i % 3 === 1) blotch(c, x, y, 3.4, 2.2, 'rgba(120,105,160,.4)'); else { blotch(c, x, y, 5, 2.4, '#ffbf7f'); blotch(c, x + 4, y - 3, 3.6, 1.8, '#ff9f8f'); } } },
  5: { base: '#6f6bb0', blob: 'rgba(92,86,158,.6)', spot(c, x, y, i) { if (i % 3) blotch(c, x, y, 1.5 + i % 2, 1.5 + i % 2, ['#fff6c8', '#ffffff', '#ffc9e6'][i % 3]); else { starPath(c, x, y, 4.5, 0.32, 0, 4); c.fillStyle = '#fff6c8'; c.fill(); } } },
};
const patch = { 2: 'rgba(235,200,130,.55)', 3: 'rgba(190,215,238,.75)', 4: 'rgba(150,132,188,.55)', 5: 'rgba(84,78,148,.75)' };
// 장식 다섯 가지씩 (120×96 칸, 가운데 아래가 땅)
const DECO = {
  2: [
    (c) => { for (const [x, y, k, col] of [[38, 50, 1, '#ffb9a8'], [72, 60, 1.2, '#fff3e0'], [90, 42, 0.8, '#d9c2f5']]) { shape(c, col, 2, () => { c.moveTo(x, y + 9 * k); c.arc(x, y, 13 * k, Math.PI * 0.95, Math.PI * 0.05); c.closePath(); }); for (const a of [-0.6, 0, 0.6]) line(c, 1.3, () => { c.moveTo(x, y + 7 * k); c.lineTo(x + Math.sin(a) * 11 * k, y - Math.cos(a) * 10 * k); }, 'rgba(74,53,48,.5)'); } },
    (c) => { ell(c, '#8fd6f2', 2.5, 60, 50, 50, 29); line(c, 3, () => { c.ellipse(52, 44, 32, 14, 0, 3.5, 4.6); c.moveTo(84, 62); c.ellipse(72, 58, 20, 8, 0, 0.3, 1.4); }, 'rgba(255,255,255,.9)'); BODY.fish(c, 72, 52, 8, { col: '#ffb36b' }, 1.6); },
    (c) => { line(c, 6.5, () => { c.moveTo(60, 20); c.lineTo(64, 80); }); line(c, 3, () => { c.moveTo(60, 20); c.lineTo(64, 80); }, '#fff'); for (let i = 0; i < 6; i++) shape(c, i % 2 ? '#fff' : '#ff8fab', 2, () => { c.moveTo(59, 10); const a = (k) => [59 - 44 + k * 88 / 6, 42 + Math.sin(k / 6 * Math.PI) * 6]; c.quadraticCurveTo(59 + (i - 3) * 13, 18, ...a(i)); c.quadraticCurveTo((a(i)[0] + a(i + 1)[0]) / 2, a(i)[1] - 3, ...a(i + 1)); c.quadraticCurveTo(59 + (i - 2) * 13, 18, 59, 10); }); },
    (c) => { rr(c, 30, 44, 60, 34, 4); c.fillStyle = '#eecb8a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); for (const x of [28, 76]) { rr(c, x, 32, 18, 46, 3); c.fillStyle = '#f5d9a0'; c.fill(); c.stroke(); poly(c, '#f5d9a0', 2.2, [[x - 2, 32], [x + 9, 14], [x + 20, 32]]); } shape(c, '#b98a52', 2, () => { c.moveTo(52, 78); c.arc(61, 62, 9, Math.PI, 0); c.lineTo(70, 78); c.closePath(); }); line(c, 2, () => { c.moveTo(61, 44); c.lineTo(61, 24); }); poly(c, '#ff8fab', 1.6, [[61, 24], [76, 29], [61, 34]]); },
    (c) => { for (const [x, y, h, col] of [[42, 76, 40, '#ff9fb0'], [62, 80, 52, '#ffb37a'], [82, 76, 34, '#ff9fb0']]) for (const [lw, k] of [[11, INK], [6.5, col]]) line(c, lw, () => { c.moveTo(x, y); c.lineTo(x, y - h); c.moveTo(x, y - h * 0.4); c.quadraticCurveTo(x + 11, y - h * 0.45, x + 11, y - h * 0.75); c.moveTo(x, y - h * 0.25); c.quadraticCurveTo(x - 10, y - h * 0.3, x - 10, y - h * 0.6); }, k); },
  ],
  3: [
    (c) => { rr(c, 54, 68, 12, 16, 3); c.fillStyle = '#b98462'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); for (const [y, w] of [[70, 36], [50, 29], [31, 21]]) { poly(c, '#8cc7a8', 2.2, [[60 - w, y], [60, y - 30], [60 + w, y]]); shape(c, '#fff', 0, () => { c.moveTo(60, y - 27); c.lineTo(60 + w * 0.5, y - 12); c.quadraticCurveTo(60 + w * 0.2, y - 9, 60, y - 14); c.quadraticCurveTo(60 - w * 0.2, y - 9, 60 - w * 0.5, y - 12); c.closePath(); }); } },
    (c) => { ell(c, '#bfe6fa', 2.5, 60, 52, 50, 28); line(c, 2.4, () => { c.moveTo(30, 48); c.lineTo(50, 42); c.moveTo(62, 62); c.lineTo(88, 52); c.moveTo(72, 42); c.lineTo(80, 39); }, '#fff'); },
    (c) => { for (const [x, y, rx, ry] of [[40, 62, 26, 18], [78, 64, 30, 22], [60, 54, 24, 22]]) ell(c, '#fff', 2, x, y, rx, ry); ell(c, '#fff', 0, 60, 68, 40, 13); ell(c, 'rgba(150,190,225,.3)', 0, 62, 72, 34, 7); },
    (c) => { BODY.snowman(c, 60, 52, 24, { col: '#ffffff' }, 2.2); },
    (c) => { for (const [x, y, w, h, a, b] of [[28, 50, 32, 28, '#ff8fab', '#fff'], [60, 40, 36, 38, '#8ecbff', '#ffd84a']]) { rr(c, x, y, w, h, 4); c.fillStyle = a; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); c.fillStyle = b; c.fillRect(x + w / 2 - 3, y + 1, 6, h - 2); for (const q of [-1, 1]) ell(c, b, 1.8, x + w / 2 + q * 7, y - 3, 7, 4.5, q * 0.4); } },
  ],
  4: [
    (c) => { for (const [x, k, col] of [[38, 1, '#aeb0c4'], [80, 0.8, '#c2c3d2']]) { shape(c, col, 2.2, () => { c.moveTo(x - 16 * k, 76); c.lineTo(x - 16 * k, 46); c.bezierCurveTo(x - 16 * k, 46 - 24 * k, x + 16 * k, 46 - 24 * k, x + 16 * k, 46); c.lineTo(x + 16 * k, 76); c.closePath(); }); line(c, 2.4, () => { c.moveTo(x, 42); c.lineTo(x, 60); c.moveTo(x - 6, 48); c.lineTo(x + 6, 48); }, 'rgba(74,53,48,.55)'); } },
    (c) => { for (const [lw, col] of [[11, INK], [6.5, '#8d7a96']]) { line(c, lw, () => { c.moveTo(60, 84); c.quadraticCurveTo(56, 60, 62, 42); }, col); line(c, lw * 0.62, () => { c.moveTo(60, 56); c.quadraticCurveTo(42, 48, 34, 28); c.moveTo(44, 46); c.lineTo(28, 44); c.moveTo(61, 46); c.quadraticCurveTo(78, 36, 82, 16); c.moveTo(75, 34); c.lineTo(94, 32); c.moveTo(62, 44); c.lineTo(58, 18); }, col); } },
    (c) => { ell(c, '#5d5470', 2.4, 60, 58, 30, 24); ell(c, '#a8e86f', 2.4, 60, 42, 26, 9); for (const [x, y, r] of [[50, 34, 5], [66, 28, 7], [74, 38, 4]]) ell(c, '#c8f59a', 1.8, x, y, r, r); for (const x of [42, 78]) line(c, 5, () => { c.moveTo(x, 78); c.lineTo(x, 84); }); },
    (c) => { for (const [x, y, k] of [[46, 54, 1], [74, 62, 0.75]]) { rr(c, x - 6 * k, y, 12 * k, 20 * k, 5 * k); c.fillStyle = '#efe6ff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); shape(c, '#a57be0', 2, () => { c.moveTo(x - 20 * k, y + 4 * k); c.quadraticCurveTo(x, y - 42 * k, x + 20 * k, y + 4 * k); c.quadraticCurveTo(x, y + 10 * k, x - 20 * k, y + 4 * k); }); for (const [a, b] of [[-7, -7], [5, -12], [9, -2]]) ell(c, '#d9c2ff', 0, x + a * k, y + b * k, 3 * k, 2.4 * k); } },
    (c) => { BODY.pumpkin(c, 44, 58, 19, { col: '#ffad5c' }, 2.2); BODY.pumpkin(c, 80, 64, 13, { col: '#ffc07f' }, 2); },
  ],
  5: [
    (c) => { ell(c, '#8a84c8', 2.4, 60, 54, 46, 25); ell(c, '#4f4990', 2, 62, 57, 33, 16); line(c, 2.4, () => c.ellipse(60, 54, 40, 20, 0, 3.4, 4.5), 'rgba(255,255,255,.5)'); },
    (c) => { for (const [x, y, w, h, col] of [[42, 78, 13, 38, '#8ff0e6'], [64, 82, 16, 58, '#c9b6ff'], [86, 78, 11, 30, '#ffb3dc']]) { poly(c, col, 2.2, [[x - w, y], [x - w * 0.8, y - h * 0.6], [x, y - h], [x + w * 0.8, y - h * 0.6], [x + w, y]]); poly(c, 'rgba(255,255,255,.5)', 0, [[x - w * 0.55, y - 4], [x - w * 0.5, y - h * 0.55], [x - 1, y - h * 0.85], [x - 1, y - 4]]); } },
    (c) => { ell(c, '#8a84c8', 2, 54, 78, 26, 8); line(c, 6, () => { c.moveTo(54, 76); c.lineTo(54, 20); }); line(c, 2.6, () => { c.moveTo(54, 76); c.lineTo(54, 20); }, '#fff'); shape(c, '#ffd84a', 2.2, () => { c.moveTo(56, 20); c.quadraticCurveTo(70, 14, 92, 24); c.lineTo(92, 44); c.quadraticCurveTo(70, 36, 56, 42); c.closePath(); }); BODY.star(c, 74, 31, 6, { col: '#ff8fab', hurt: false }, 1.2); },
    (c) => { BODY.planet(c, 60, 50, 24, { col: '#9fd8ff' }, 2.2); },
    (c) => { line(c, 3, () => { c.moveTo(60, 54); c.lineTo(44, 82); c.moveTo(60, 54); c.lineTo(76, 82); c.moveTo(50, 72); c.lineTo(70, 72); }); c.save(); c.translate(60, 42); c.rotate(-0.5); ell(c, '#e6e2ff', 2.4, 0, 0, 30, 18); ell(c, '#b8b0e8', 1.6, 0, 3, 22, 11); line(c, 2.4, () => { c.moveTo(0, 2); c.lineTo(0, -22); }); ell(c, '#ff8fab', 2, 0, -24, 4, 4); c.restore(); },
  ],
};
// 쏘는 것: [안쪽 색, 밝은 색], 떨어지는 것의 몸
const SHOT = { 2: ['#8a6fd0', '#d9c8ff'], 3: ['#ffffff', '#cfe8fb'], 4: ['#8fe06a', '#e6ffc2'], 5: ['#5fe0f0', '#e0fbff'] };
const FALL = { 2: ['puffer', '#ffc46b'], 3: ['icicle', '#a9e4ff'], 4: ['pumpkin', '#ffad5c'], 5: ['meteor', '#d9a585'] };

export function makeStageArt(scene, n) {
  if (n < 2 || scene.textures.exists('ground' + n)) return;
  const S = STAGES[n - 1];
  const all = [...S.mobs, ...new Set(S.mobs.map((id) => MOBS[id].into).filter((id) => id && !S.mobs.includes(id)))];
  // 적: 평소, 맞음(_hurt), 언 모습(_ice) × 모습(FORMS)
  const set = (key, s, body, o) => {
    const W = s * 3.3 + 8, at = (c, w, h, more) => mob(c, w / 2, h * 0.56, s, body, { ...o, ...more });
    tex(scene, key, W, W, (c, w, h) => at(c, w, h, {}));
    tex(scene, key + '_hurt', W, W, (c, w, h) => at(c, w, h, { hurt: true }));
    if (key.startsWith('s')) return;
    tex(scene, key + '_ice', W, W, (c, w, h) => { at(c, w, h, {}); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(176,228,255,.68)'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; line(c, 2, () => { c.moveTo(w / 2 + s * 0.3, h * 0.56 - s * 0.6); c.lineTo(w / 2 + s * 0.5, h * 0.56 - s * 0.38); c.lineTo(w / 2 + s * 0.36, h * 0.56 - s * 0.18); }, '#fff'); });
  };
  for (const id of all) {
    const d = MOBS[id], col = hex(d.color), f = FORMS[d.ai];
    set('m_' + id, d.r, id, { col });
    if (f) set(`m_${id}_${f}`, d.r, id, { col, form: f });
  }
  for (const id of S.mobs.slice(0, 3)) set('lead_' + id, MOBS[id].r * 1.5, id, { col: hex(MOBS[id].color), band: true, angry: true, lw: 3 });
  for (const b of S.bosses) set(b.tex, b.r, b.body, { col: hex(b.color), crown: true, angry: true, lw: 4, shadow: false });
  // 쏘는 것: 적(spit), 보스(shot), 큰 것(big), 떨어지는 것(fall)
  const [a, b] = SHOT[n];
  const ball = (key, r) => tex(scene, key + n, r * 2 + 6, r * 2 + 6, (c) => { const m = r + 3; ell(c, a, Math.max(2.2, r * 0.18), m, m, r, r); ell(c, b, 0, m - r * 0.25, m - r * 0.28, r * 0.36, r * 0.32); });
  ball('spit', 6.5); ball('shot', 9); ball('big', 20);
  tex(scene, 'fall' + n, 46, 50, (c) => mob(c, 23, 28, 14, FALL[n][0], { col: FALL[n][1], shadow: false }));
  // 바닥 (이어 붙여도 이음새가 없게 가장자리를 감싸서 그린다)
  const G = GROUND[n];
  tex(scene, 'ground' + n, 256, 256, (c) => {
    c.fillStyle = G.base; c.fillRect(0, 0, 256, 256);
    let seed = 7 + n * 13; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wrap = (fn) => { for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) fn(ox, oy); };
    for (let i = 0; i < 6; i++) { const x = r() * 256, y = r() * 256, rx = 30 + r() * 40, ry = 16 + r() * 22; wrap((ox, oy) => blotch(c, x + ox, y + oy, rx, ry, G.blob)); }
    for (let i = 0; i < 24; i++) { const x = r() * 256, y = r() * 256; wrap((ox, oy) => G.spot(c, x + ox, y + oy, i)); }
  });
  DECO[n].forEach((draw, i) => tex(scene, `deco${n}_${i}`, 120, 96, (c) => { c.lineJoin = c.lineCap = 'round'; ell(c, patch[n], 0, 60, i === 1 && n < 4 ? 54 : 76, 54, i === 1 && n < 4 ? 33 : 15); draw(c); }));
}
