// 첫 화면
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, tile, fmtTime, save } from '../ui.js';
import { Sound } from '../audio.js';
import { Prog } from '../prog.js';
import { Net } from '../net.js';
import { Update } from '../update.js';
import { BIG } from '../art.js';
import { CHARS, TUNE, UPGRADES, STAGES, BOARDS, UNLOCK_TIME, stageOf, boardId } from '../data.js';
import { makeStageArt } from '../mobs.js';
import { RunSave } from '../run.js';
import { Account } from '../account.js';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create(data) {
    this.leaving = false;
    if (RunSave.get() && !RunSave.canResume()) this.toast = RunSave.settle();   // 너무 오래됐거나 이미 끝난 판이면 모이만 받는다
    const run = RunSave.canResume() ? RunSave.get() : null, quick = !!(data && data.stage);
    // 보고 있는 스테이지 (잠긴 곳도 구경은 할 수 있다). 하던 판이 있으면 그 판의 스테이지
    const S = this.S = stageOf(run ? run.stage : quick ? data.stage : Prog.d.stage), opened = S.id <= Prog.d.open;
    makeStageArt(this, S.id);
    setupCam(this);
    this.cameras.main.setBackgroundColor('#fdf1dc');
    const { w, h } = viewSize(this);
    const ch = CHARS[Prog.d.char] || CHARS.chick;
    const cy = Math.max(SAFE.top + 120, h * 0.2), by = h - SAFE.bottom - 205;
    // 글자와 시작 버튼 사이에 들어가는 만큼만 크게 (작은 폰에서 글자를 가리지 않게)
    const gapT = cy + 196, gapB = by - 46, size = Math.min(2.6, (gapB - gapT - 14) / 54);
    const birdY = Phaser.Math.Clamp(h * 0.5, gapT + 14 + size * 27, gapB - size * 27);
    this.scenery(w, h, birdY + size * 6, birdY + size * 24);

    // 제목: 글자마다 색이 다르고 따로 통통 튄다
    [['슬라임', 74, 72, cy, ['#9ee6c4', '#ffd84a', '#8ecbff']], ['파티', 86, 84, cy + 78, ['#ff8fab', '#ffb37a']]].forEach(([word, fs, gap, y, cols], r) => [...word].forEach((s, i) => {
      const t = txt(this, w / 2 + (i - (word.length - 1) / 2) * gap, y, s, fs, cols[i], { stroke: INK, st: 11 }).setDepth(2).setAngle((i % 2 ? 1 : -1) * 4).setScale(quick ? 1 : 0);
      if (!quick) this.tweens.add({ targets: t, scale: 1, duration: 420, delay: 60 + (r * 3 + i) * 70, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, y: y - 9, angle: -t.angle, yoyo: true, repeat: -1, duration: 760, delay: 500 + (r * 3 + i) * 130, ease: 'Sine.easeInOut' });
    }));
    this.stagePick(w, h, cy + 146, !run, opened);

    // 주인공과 친구들 (열린 친구는 옆에 같이 서 있다)
    const bird = (c, x, y, k, d) => {
      const s = TS * k / BIG, im = this.add.image(x, y, c.tex + '_big').setScale(s).setDepth(h + d);
      this.add.image(x, y + k * 23, 'shadow').setScale(TS * k * 0.85, TS * k * 0.8).setDepth(h - 1);
      this.tweens.add({ targets: im, y: y - 5.4 * k, scaleY: s * 1.06, yoyo: true, repeat: -1, duration: 520, delay: d ? 0 : Math.random() * 400, ease: 'Sine.easeInOut' });
      this.time.addEvent({ delay: 2300 + Math.random() * 900, loop: true, callback: () => { im.setTexture(c.tex + '_big_blink'); this.time.delayedCall(130, () => im.setTexture(c.tex + '_big')); } });
    };
    Object.values(CHARS).filter((c) => c !== ch && Prog.d.chars.includes(Object.keys(CHARS).find((k) => CHARS[k] === c)))
      .forEach((c, i) => bird(c, w / 2 + (i % 2 ? 1 : -1) * size * 42, birdY + size * 8, size * 0.62, 0));
    bird(ch, w / 2, birdY, size, 1);

    // 하던 판이 있으면 이어서 하기
    const start = button(this, w / 2, by, Math.min(w - 80, 300), 74, run ? '이어서 하기' : opened ? '시작하기' : '잠겨 있어요', opened ? 0x7bd88f : 0xc9bdb5, () => this.go(), 34);
    start.setDepth(h + 10);
    this.tweens.add({ targets: start, scale: 1.05, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });

    // 모드: 어려움이 열렸으면 고를 수 있다
    const best = save.data[BOARDS[boardId('normal', S.id)].best];
    if (run) {
      const t = txt(this, 0, by + 66, `${run.mode === 'hard' ? '어려움 ' : ''}${fmtTime(run.t)} · Lv ${run.level}`, 20, INK, { ox: 0, stroke: '#fffaf0', st: 6 }).setDepth(h + 10);
      const nw = 116, x0 = w / 2 - (t.width + 14 + nw) / 2;
      t.setX(x0);
      button(this, x0 + t.width + 14 + nw / 2, by + 66, nw, 38, '새로 시작', 0xffa94d, () => { this.toast = RunSave.settle(); this.scene.restart({}); }, 17, () => Sound.play('click')).setDepth(h + 10);
    } else if (!opened) {
      txt(this, w / 2, by + 66, `${stageOf(S.id - 1).name}에서 ${UNLOCK_TIME / 60}분 버티면 열려요`, 19, INK, { stroke: '#fffaf0', st: 6 }).setDepth(h + 10);
    } else if (Prog.d.hard) {
      this.modeRow = this.add.container(0, 0).setDepth(h + 10);
      this.drawMode(w, by + 66);
    } else {
      const rec = best ? `최고 기록  ${fmtTime(best.time)}  ${best.kills}마리` : '누르고 끌어서 움직이고, 공격은 자동!';
      txt(this, w / 2, by + 66, rec, 18, '#7a625c', { stroke: '#fffaf0', st: 5 }).setDepth(h + 10);
    }

    const settled = this.toast; this.toast = null;
    if (settled) this.showSettled(w, by, h, settled);

    // 아래 줄: 설정 / 둥지 / 순위표
    const bw = Math.min(124, (w - 48) / 3), gap = 8, row = by + 126;
    const open = (key, data) => () => { Sound.play('click'); this.scene.launch(key, data); };
    const canBuy = Object.keys(UPGRADES).some((id) => { const c = Prog.cost(id); return c !== null && Prog.d.coins >= c; });   // 살 수 있는 강화가 있으면 빨간 점
    const sb = tile(this, w / 2 - bw - gap, row, bw, 62, 'ui_gear', '설정', 0x8ecbff, open('Settings'));
    const nb = tile(this, w / 2, row, bw, 62, 'ui_nest', '둥지', 0xff8fab, open('Nest'), canBuy);
    const rb = tile(this, w / 2 + bw + gap, row, bw, 62, 'ui_trophy', '순위표', 0xffc94d, () => open('Rank', { mode: Prog.d.mode, stage: S.id })());
    [sb, nb, rb].forEach((b) => b.setDepth(h + 10));

    // 공유 (왼쪽 위, 황금 모이와 마주 보게)
    const shb = button(this, 14 + 40, SAFE.top + 30, 80, 36, '공유', 0x8ecbff, () => this.scene.launch('Share'), 18, () => Sound.play('click'));
    shb.setDepth(h + 10);
    // 가진 황금 모이 (오른쪽 위)
    this.coinG = this.add.graphics().setDepth(h + 10);
    this.coinIc = this.add.image(0, 0, 'seed').setScale(TS).setDepth(h + 10);
    this.coinT = txt(this, 0, 0, '', 19, INK, { ox: 1 }).setDepth(h + 10);
    this.drawCoins(w);
    // 둥지에서 친구를 바꾸면 그림도 바꾼다
    // 서버 공지 (Remote Config의 notice)
    this.noticeG = this.add.graphics().setDepth(h + 10);
    this.noticeT = txt(this, w / 2, SAFE.top + 74, '', 17, '#ffffff', { stroke: INK, st: 4 }).setDepth(h + 11);
    this.drawNotice(w);
    const rev = Account.rev, prog0 = Prog.d;
    this.offNet = Net.onChange(() => {
      if ((Account.rev !== rev || Prog.d !== prog0) && this.sys.isActive() && !this.leaving) { this.scene.restart({}); return; }   // 다른 사람 기록으로 바뀜
      this.drawCoins(w); this.drawNotice(w); });
    this.events.once('shutdown', () => this.offNet());
    // 새 버전 알림 (맨 아래, 엄지 닿는 곳). 판 도중에는 띄우지 않는다
    this.updateBtn = null;
    this.drawUpdate(w, h);
    this.offUpdate = Update.onChange(() => this.drawUpdate(w, h));
    this.events.once('shutdown', () => this.offUpdate());
    const nest = this.scene.get('Nest');
    const onNestStop = () => { if (this.sys.isActive()) this.scene.restart({}); };
    nest.events.on('shutdown', onNestStop);
    this.events.once('shutdown', () => nest.events.off('shutdown', onNestStop));

    this.onResize = () => { this.scene.stop('Rank'); this.scene.stop('Share'); this.scene.stop('Settings'); this.scene.restart({}); };
    this.scale.on('resize', this.onResize);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize));
    Sound.music(false);
    if (Net.user && !Net.mine()) Net.onLogin();   // 로그인할 때 인터넷이 끊겨 계정 확인을 못 했으면 다시
  }

  // 스테이지 고르기: 이름표와 양옆 화살표, 아래에 난이도(별)와 특징
  stagePick(w, h, y, arrows, open) {
    const S = this.S, bw = Math.min(w - 130, 250), g = this.add.graphics().setDepth(h + 10);
    g.fillStyle(INKX, 0.2); g.fillRoundedRect(w / 2 - bw / 2, y - 16, bw, 42, 21);
    g.fillStyle(open ? 0xffffff : 0xe9dfd6, 1); g.fillRoundedRect(w / 2 - bw / 2, y - 21, bw, 42, 21); g.lineStyle(3, INKX, 1); g.strokeRoundedRect(w / 2 - bw / 2, y - 21, bw, 42, 21);
    txt(this, w / 2, y, `${S.id}. ${S.name}`, 24, open ? INK : '#9a827c').setDepth(h + 11);
    for (const d of [-1, 1]) {
      const n = S.id + d;
      if (!arrows || n < 1 || n > STAGES.length) continue;
      const x = w / 2 + d * (bw / 2 + 30), a = this.add.graphics().setDepth(h + 10);
      a.fillStyle(0xffc94d, 1); a.fillCircle(x, y, 20); a.lineStyle(3, INKX, 1); a.strokeCircle(x, y, 20);
      a.fillStyle(INKX, 1); a.fillTriangle(x + d * 9, y, x - d * 5, y - 9, x - d * 5, y + 9);
      this.add.zone(x, y, 56, 52).setDepth(h + 12).setInteractive({ useHandCursor: true }).on('pointerup', () => this.see(n));
      if (d > 0 && S.id === Prog.d.stage && n <= Prog.d.open && !save.data[BOARDS[boardId('normal', n)].best]) this.tweens.add({ targets: a, x: 5, yoyo: true, repeat: -1, duration: 420, ease: 'Sine.easeInOut' });   // 새로 열린 곳이 있으면 콩콩
    }
    // 난이도: 꽉 찬 별 수 = 스테이지
    const t = txt(this, 0, y + 37, S.tip || '슬라임이 몰려와요', 17, INK, { ox: 0, stroke: '#fffaf0', st: 5 }).setDepth(h + 11), x0 = w / 2 - (t.width + 5 * 17 + 8) / 2;
    for (let i = 0; i < 5; i++) { const s = this.add.image(x0 + 8 + i * 17, y + 36, 'star').setScale(TS * 0.72).setDepth(h + 11); if (i >= S.id) s.setTintFill(0xb9aca4).setAlpha(0.55); }
    t.setX(x0 + 5 * 17 + 8);
  }
  see(n) {
    if (this.leaving) return;
    Sound.play('click');
    Prog.setStage(n);
    this.scene.restart({ stage: n });
  }

  // 배경: 폰 시계에 맞춘 하늘(아침·낮·노을·밤), 해·달, 구름, 언덕, 파티 깃발, 들판의 슬라임
  // hz = 땅이 시작되는 높이, matY = 돗자리 가운데
  scenery(w, h, hz, matY) {
    const q = new URLSearchParams(location.search), hour = q.has('debug') && q.has('hour') ? +q.get('hour') : new Date().getHours();
    const n = this.S.id, K = n > 3 ? 'night' : hour < 5 || hour >= 20 ? 'night' : hour < 9 ? 'dawn' : hour < 17 ? 'day' : 'dusk';
    const [topC, botC, far, near] = { dawn: [0xa8dcff, 0xffe9c9, 0xbfe8cf, 0xa9dfb0], day: [0x8ed3ff, 0xe3f7ff, 0xbdeccb, 0x9fe0a4], dusk: [0xb9a0f0, 0xffc9a3, 0xd9c6e8, 0xb8d9a8], night: [0x4a5399, 0xa79be0, 0x7480bd, 0x6f9f9c] }[K];
    const [far2, near2] = { 2: [0x9fdcf5, 0x6fc3ea], 3: [0xd9ecf8, 0xf4fbff], 4: [0x6f62a3, 0x564c86], 5: [0x5d58a0, 0x7a74bd] }[n] || [far, near];   // 2는 바다, 3은 눈 덮인 언덕
    const g = this.add.graphics().setDepth(0);
    g.fillGradientStyle(topC, topC, botC, botC, 1); g.fillRect(0, 0, w, hz + 20);
    if (K === 'night') for (let i = 0; i < 34; i++) { const s = this.add.image(Math.random() * w, Math.random() * hz * 0.8, 'spark').setScale(TS * (0.3 + Math.random() * 0.5)).setAlpha(0.9); this.tweens.add({ targets: s, alpha: 0.25, yoyo: true, repeat: -1, duration: 700 + Math.random() * 1200 }); }
    // 해·달
    const sx = w * 0.82, sy = Math.max(SAFE.top + 130, h * 0.16);
    const ray = this.add.image(sx, sy, 'rays').setScale(TS * 2.1).setTint(K === 'night' ? 0xfff6c2 : 0xfff3b0).setAlpha(K === 'night' ? 0.35 : 0.8);
    this.tweens.add({ targets: ray, angle: 360, duration: 40000, repeat: -1 });
    const sun = this.add.graphics();
    sun.fillStyle(K === 'dusk' ? 0xffb37a : K === 'night' ? 0xfff3c4 : 0xffe27a, 1); sun.fillCircle(sx, sy, 27); sun.lineStyle(3, INKX, 1); sun.strokeCircle(sx, sy, 27);
    if (K === 'night') { sun.fillStyle(0xeadfa4, 1); sun.fillCircle(sx - 9, sy - 6, 5); sun.fillCircle(sx + 9, sy + 8, 4); sun.fillCircle(sx + 7, sy - 11, 3); }
    // 구름
    for (let i = 0; i < 5; i++) {
      const k = 0.5 + Math.random() * 0.6, y = SAFE.top + 70 + (hz - SAFE.top - 130) * (i / 5) + Math.random() * 20, c = this.add.image(0, y, 'ui_cloud').setScale(TS * k * 1.3).setAlpha(K === 'night' ? 0.35 : 0.85);
      const T = 52000 / k, from = Math.random();
      c.x = -80 + (w + 160) * from;
      this.tweens.add({ targets: c, x: w + 80, duration: T * (1 - from), onComplete: () => this.tweens.add({ targets: c, x: { from: -80, to: w + 80 }, duration: T, repeat: -1 }) });
    }
    // 언덕 두 겹과 크림색 들판
    const wave = (col, y0, amp, len, ph, line) => {
      const pts = [];
      for (let x = -8; x <= w + 8; x += 8) pts.push({ x, y: y0 - Math.sin(x / len + ph) * amp });
      const H = this.add.graphics(); H.fillStyle(col, 1); H.fillPoints([...pts, { x: w + 8, y: h + 10 }, { x: -8, y: h + 10 }], true);
      if (line) { H.lineStyle(3, INKX, line); H.strokePoints(pts, false); }
      return (x) => y0 - Math.sin(x / len + ph) * amp;
    };
    wave(far2, hz - 30, 24, 62, 0.6, 0.25);
    const nearY = wave(near2, hz - 6, 15, 88, 2.2, 0.45);
    if (n === 2) for (let i = 0; i < 9; i++) { const x = Math.random() * w, y = hz + 2 + Math.random() * 16, s = this.add.graphics(); s.lineStyle(3, 0xffffff, 0.8); s.beginPath(); s.arc(x, y, 8, Math.PI * 1.15, Math.PI * 1.85); s.strokePath(); this.tweens.add({ targets: s, x: 14, yoyo: true, repeat: -1, duration: 1400 + Math.random() * 900, ease: 'Sine.easeInOut' }); }   // 물결
    else for (let i = 0; i < 7; i++) {   // 언덕 위 나무 (우주는 수정)
      const x = w * (i + 0.5) / 7 + (Math.random() - 0.5) * 20, y = nearY(x) + 2, r = 10 + Math.random() * 6, T = this.add.graphics();
      T.fillStyle(0xc98f5a, 1); T.fillRect(x - 2.5, y - 8, 5, 12); T.fillStyle(({ 3: [0xffffff, 0xcfe6d8, 0xffffff], 4: [0x8d7ac0, 0xff9a5c, 0x6fa86a], 5: [0xffb3dc, 0x8ff0e6, 0xffe27a] }[n] || [0x7fcf97, 0xffb3c9, 0xffd98a])[i % 3], 1); T.fillCircle(x, y - 8 - r * 0.8, r); T.lineStyle(2.5, INKX, 0.7); T.strokeCircle(x, y - 8 - r * 0.8, r);
    }
    const floor = Phaser.Display.Color.HexStringToColor(this.S.bg).color;
    wave(n > 1 ? floor : K === 'night' ? 0xe3dae6 : 0xfdf1dc, hz + 26, 6, 70, 0, 0.3);
    const dots = this.add.graphics(); dots.fillStyle({ 2: 0xecd29a, 3: 0xffffff, 4: 0xb3a3cf, 5: 0xfff3c0 }[n] || (K === 'night' ? 0xcfc4d8 : 0xf3dfbf), 1);
    for (let i = 0; i < 60; i++) dots.fillCircle(Math.random() * w, hz + 44 + Math.random() * (h - hz - 44), 1.6 + Math.random() * 2);
    for (let i = 0; i < 7; i++) { const y = hz + 56 + Math.random() * (h - hz - 90); this.add.image(w * ((i * 0.37 + Math.random() * 0.2) % 1), y, (n > 1 ? `deco${n}_` : 'deco') + i % 5).setScale(TS * 0.7).setAlpha(0.9); }
    // 돗자리
    const mat = this.add.graphics(), mw = Math.min(w * 0.8, 320), mh = 62;
    mat.fillStyle(INKX, 0.15); mat.fillEllipse(w / 2, matY + 5, mw, mh); mat.fillStyle(0xffc3d2, 1); mat.fillEllipse(w / 2, matY, mw, mh); mat.lineStyle(3, INKX, 1); mat.strokeEllipse(w / 2, matY, mw, mh);
    mat.lineStyle(3, 0xffffff, 0.9); mat.strokeEllipse(w / 2, matY, mw - 20, mh - 16);
    // 파티 깃발 두 줄
    const B = this.add.graphics(), cols = [0xff8fab, 0xffd84a, 0x8ecbff, 0x9ee6c4, 0xc9b6ff];
    for (const [y0, sag, n, k0] of [[SAFE.top + 54, 34, 11, 0], [SAFE.top + 88, 26, 9, 2]]) {
      const at = (t) => ({ x: -10 + (w + 20) * t, y: y0 + Math.sin(t * Math.PI) * sag }), pts = [];
      for (let i = 0; i <= 30; i++) pts.push(at(i / 30));
      for (let i = 0; i < n; i++) { const a = at((i + 0.12) / n), b = at((i + 0.88) / n), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 24 }; B.fillStyle(cols[(i + k0) % 5], 1); B.fillTriangle(a.x, a.y, b.x, b.y, m.x, m.y); B.lineStyle(2, INKX, 0.8); B.strokeTriangle(a.x, a.y, b.x, b.y, m.x, m.y); }
      B.lineStyle(3, INKX, 0.9); B.strokePoints(pts, false);
    }
    // 색종이
    this.add.particles(0, -10, 'dot', { x: { min: 0, max: w }, speedY: { min: 18, max: 45 }, speedX: { min: -14, max: 14 }, lifespan: 15000, scale: { min: 0.4, max: 0.8 }, tint: cols, frequency: 500, advance: 9000 }).setDepth(1);
    if (this.S.fall) this.add.particles(0, -10, 'dot', { x: { min: 0, max: w }, speedY: { min: 40, max: 90 }, speedX: { min: -14, max: 14 }, lifespan: 20000, scale: { min: 0.3, max: 0.8 }, tint: this.S.fall, frequency: 120, advance: 9000 }).setDepth(1);
    // 들판의 적들
    const kinds = n > 1 ? this.S.mobs.map((id) => 'm_' + id) : ['slime_mint', 'slime_grape', 'slime_peach', 'slime_berry', 'slime_twin', 'slime_bomb', 'slime_spit', 'slime_gold'];
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * w, y = hz + 60 + Math.random() * (h - hz - 80);
      const s = this.add.image(x, y, kinds[i % kinds.length]).setScale(TS * (0.9 + Math.random() * 0.5)).setDepth(y);
      this.tweens.add({ targets: s, y: y - 8, scaleY: s.scaleY * 0.9, yoyo: true, repeat: -1, duration: 420 + Math.random() * 300, ease: 'Sine.easeInOut', delay: Math.random() * 400 });
      this.tweens.add({ targets: s, x: x + (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 50), yoyo: true, repeat: -1, duration: 2600 + Math.random() * 2000, ease: 'Sine.easeInOut' });
    }
  }

  // 지난 판 정산 알림
  showSettled(w, by, h, r) {
    const t = txt(this, w / 2, by - 66, `지난 판 황금 모이 +${r.coins}`, 20, '#ffd84a', { stroke: INK, st: 6 }).setDepth(h + 12);
    this.tweens.add({ targets: t, y: by - 86, duration: 500, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 2800, duration: 500, onComplete: () => t.destroy() });
  }

  drawCoins(w) {
    const x = w - 14, y = SAFE.top + 30;
    this.coinT.setText(String(Prog.d.coins)).setPosition(x - 14, y + 1);
    const cw = this.coinT.width + 50;
    this.coinG.clear();
    this.coinG.fillStyle(0xffffff, 0.92); this.coinG.fillRoundedRect(x - cw, y - 17, cw, 34, 17);
    this.coinG.lineStyle(2.5, INKX, 1); this.coinG.strokeRoundedRect(x - cw, y - 17, cw, 34, 17);
    this.coinIc.setPosition(x - cw + 20, y);
  }

  drawUpdate(w, h) {
    if (!Update.ready || this.updateBtn) return;
    const y = h - SAFE.bottom - 26;
    const b = button(this, w / 2, y, Math.min(w - 40, 300), 40, '새 버전이 나왔어요! 눌러서 바꾸기', 0x7bd88f, () => Update.apply(), 17, () => Sound.play('click'));
    b.setDepth(h + 20).setScale(0.6);
    this.tweens.add({ targets: b, scale: 1, duration: 360, ease: 'Back.easeOut' });
    this.updateBtn = b;
  }

  drawNotice(w) {
    const s = TUNE.notice || '';
    this.noticeT.setText(s);
    this.noticeG.clear();
    if (!s) return;
    const bw = Math.min(w - 24, this.noticeT.width + 36), y = this.noticeT.y;
    this.noticeG.fillStyle(0xff8fab, 1); this.noticeG.fillRoundedRect(w / 2 - bw / 2, y - 17, bw, 34, 17);
    this.noticeG.lineStyle(2.5, INKX, 1); this.noticeG.strokeRoundedRect(w / 2 - bw / 2, y - 17, bw, 34, 17);
  }

  drawMode(w, y) {
    const r = this.modeRow;
    r.removeAll(true);
    const bw = 116;
    [['normal', '보통'], ['hard', '어려움']].forEach(([m, label], i) => {
      const on = Prog.d.mode === m, x = w / 2 + (i ? bw / 2 + 4 : -bw / 2 - 4);
      const g = this.add.graphics();
      g.fillStyle(on ? (m === 'hard' ? 0xff6b8b : 0x7bd88f) : 0xffffff, 1); g.fillRoundedRect(x - bw / 2, y - 18, bw, 36, 18);
      g.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.4); g.strokeRoundedRect(x - bw / 2, y - 18, bw, 36, 18);
      const t = txt(this, x, y, label, 19, on ? '#ffffff' : '#9a827c', on ? { stroke: INK, st: 4 } : {});
      const z = this.add.zone(x, y, bw, 40).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { if (Prog.d.mode !== m) { Prog.setMode(m); Sound.play('click'); this.drawMode(w, y); } });
      r.add([g, t, z]);
    });
  }

  go() {
    if (this.leaving) return;
    if (!RunSave.canResume()) {
      if (this.S.id > Prog.d.open) { Sound.play('hurt'); this.cameras.main.shake(120, 0.004); return; }
      Prog.setStage(this.S.id);
    }
    this.leaving = true;
    RunSave.resuming = RunSave.canResume();
    Sound.unlock();
    Sound.play('pick');
    this.cameras.main.fadeOut(220, 253, 241, 220);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game'));
  }
}
