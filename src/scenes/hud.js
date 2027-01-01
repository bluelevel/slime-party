// 화면 위 정보(경험치, 시간, 무기), 조이스틱, 일시정지
import { PASSIVES, MAX_LV, xpNeed, weaponIcon, lvBadge } from '../data.js';
import { TS, DPR, INK, INKX, SAFE, setupCam, viewSize, txt, button, fmtTime } from '../ui.js';
import { Sound } from '../audio.js';
import { Wake } from '../wake.js';

const JOY_R = 52;

export class Hud extends Phaser.Scene {
  constructor() { super('Hud'); }

  create() {
    setupCam(this);
    this.g = this.scene.get('Game');
    this.joy = { x: 0, y: 0 };
    this.joyId = null;
    this.paused = false;
    this.hintT = 5;
    this.hurtT = 0;

    this.vig = this.add.image(0, 0, 'vignette').setOrigin(0).setTint(0xff4060).setAlpha(0);
    this.gfx = this.add.graphics();
    this.lvT = txt(this, 0, 0, '', 22);
    this.timeT = txt(this, 0, 0, '', 26);
    this.killT = txt(this, 0, 0, '', 20, INK, { ox: 1 });
    this.killIc = this.add.image(0, 0, 'ic_kill').setScale(TS * 0.7);
    this.bannerT = txt(this, 0, 0, '', 18, '#ffffff', { stroke: INK, st: 4 });
    this.bossT = txt(this, 0, 0, '', 17, INK, { stroke: '#fffaf0', st: 5 });
    this.icons = this.add.container(0, 0);
    this.iconSig = '';
    this.joyG = this.add.graphics();
    this.hintT2 = txt(this, 0, 0, '화면을 누른 채 끌어서 움직여요\n공격은 자동이에요!', 18, INK, { ls: 4, stroke: '#fffaf0', st: 5 });
    this.pauseBtn = this.add.container(0, 0);
    const pg = this.add.graphics();
    pg.fillStyle(0xffffff, 1); pg.fillCircle(0, 0, 21); pg.lineStyle(3, INKX, 1); pg.strokeCircle(0, 0, 21);
    pg.fillStyle(INKX, 1); pg.fillRoundedRect(-7, -8, 5, 16, 2); pg.fillRoundedRect(2, -8, 5, 16, 2);
    const pz = this.add.zone(0, 0, 52, 52).setInteractive({ useHandCursor: true });
    let pzDown = false;   // 버튼 위에서 누른 손가락만 (조이스틱을 끌다가 버튼 위에서 떼면 무시)
    pz.on('pointerdown', () => { pzDown = true; });
    pz.on('pointerout', () => { pzDown = false; });
    pz.on('pointerup', () => { if (!pzDown) return; pzDown = false; Sound.play('click'); this.pause(); });
    this.pauseBtn.add([pg, pz]);
    this.menu = null;

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    this.onVis = () => { if (document.hidden) { this.g.saveRun(); if (!this.paused && !this.g.over && !this.g.inLevelUp) this.pause(); Sound.suspend(); } else Sound.resume(); };
    document.addEventListener('visibilitychange', this.onVis);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', this.onVis));
    this.events.on('wake', () => { this.releaseJoy(); });
    if (this.g.resumed) { this.g.resumed = false; this.pause(); }   // 이어서 하기: 준비되면 직접 누르게 멈춘 채로
  }

  onDown(ptr, over) {
    if (over.length || this.paused || this.g.over || this.g.inLevelUp || this.joyId !== null) return;
    this.joyId = ptr.id;
    this.base = { x: ptr.x / DPR, y: ptr.y / DPR };
    this.knob = { ...this.base };
    this.hintT = Math.min(this.hintT, 0.6);
  }

  onMove(ptr) {
    if (ptr.id !== this.joyId) return;
    const x = ptr.x / DPR, y = ptr.y / DPR;
    let dx = x - this.base.x, dy = y - this.base.y;
    const l = Math.hypot(dx, dy);
    if (l > JOY_R) { // 받침이 손가락을 따라온다
      this.base.x = x - dx / l * JOY_R; this.base.y = y - dy / l * JOY_R;
      dx = x - this.base.x; dy = y - this.base.y;
    }
    this.knob = { x, y };
    const m = Math.min(1, Math.hypot(dx, dy) / (JOY_R * 0.8));
    const a = Math.atan2(dy, dx);
    this.joy = m < 0.12 ? { x: 0, y: 0 } : { x: Math.cos(a) * m, y: Math.sin(a) * m };
  }

  onUp(ptr) { if (ptr.id === this.joyId) this.releaseJoy(); }

  releaseJoy() { this.joyId = null; this.joy = { x: 0, y: 0 }; }

  // 보스 등장: 가운데 띠에 이름이 쿵 하고 박힌다
  bossIntro(def) {
    const { w, h } = viewSize(this), y = h * 0.3;
    const c = this.add.container(w / 2, y), g = this.add.graphics();
    g.fillStyle(0x2b1d1a, 0.6); g.fillRect(-w / 2, -48, w, 96);
    g.fillStyle(def.color, 1); g.fillRect(-w / 2, -52, w, 5); g.fillRect(-w / 2, 47, w, 5);
    const size = Math.min(50, (w - 30) / def.name.length * 1.12);
    const t = txt(this, 0, 10, def.name, size, '#' + def.color.toString(16).padStart(6, '0'), { stroke: INK, st: 9 });
    const s = txt(this, 0, -30, def.king ? '마지막 보스!' : '보스 등장!', 19, '#ffffff', { stroke: INK, st: 5 });
    c.add([g, t, s]);
    c.setScale(1, 0); t.setScale(2.4).setAlpha(0);
    this.tweens.add({ targets: c, scaleY: 1, duration: 160 });
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 260, delay: 140, ease: 'Quad.easeIn' });
    this.tweens.add({ targets: c, scaleY: 0, duration: 180, delay: 1700, onComplete: () => c.destroy() });
  }

  flashHurt() { this.hurtT = 0.35; }

  pause() {
    if (this.paused || this.g.over) return;
    this.paused = true;
    this.releaseJoy();
    Wake.set(false);   // 쉬는 동안은 화면이 꺼져도 된다
    if (!this.g.inLevelUp) this.scene.pause('Game');
    this.g.saveRun();
    const { w, h } = viewSize(this);
    const m = this.add.container(0, 0);
    const dim = this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.55).setOrigin(0).setInteractive();
    const pw = Math.min(w - 48, 330), ph = 330, px = w / 2, py = h / 2;
    const panel = this.add.graphics();
    panel.fillStyle(0xfff9ef, 1); panel.fillRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 26);
    panel.lineStyle(4, INKX, 1); panel.strokeRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 26);
    const title = txt(this, px, py - ph / 2 + 44, '잠깐 쉬는 중', 30);
    const b1 = button(this, px, py - 30, pw - 60, 60, '계속하기', 0x7bd88f, () => this.resumeGame(), 26);
    const b2 = button(this, px, py + 46, pw - 60, 56, '설정', 0x8ecbff, () => this.scene.launch('Settings'), 22, () => Sound.play('click'));
    const b3 = button(this, px, py + 118, pw - 60, 56, '그만하기', 0xff8fab, () => this.askQuit(), 22, () => Sound.play('click'));
    m.add([dim, panel, title, b1, b2, b3]);
    this.menu = m;
  }

  resumeGame() {
    Sound.play('click');
    if (this.menu) { this.menu.destroy(); this.menu = null; }
    this.paused = false;
    Wake.set(true);
    if (!this.g.inLevelUp) this.scene.resume('Game');
  }

  // 그만하기 전에 한 번 더 묻는다 (잘못 눌러 판을 날리지 않게)
  askQuit() {
    const { w, h } = viewSize(this);
    const m = this.menu, [dim, panel, title] = m.list;
    m.list.slice(3).forEach((o) => o.destroy());
    m.removeAll(); m.add([dim, panel, title]);
    title.setText('여기서 그만할까요?');
    const px = w / 2, py = h / 2, bw = Math.min(w - 48, 330) - 60;
    m.add([
      txt(this, px, py - 62, '지금까지 모은 황금 모이와\n기록은 남아요', 20, '#7a625c', { ls: 4 }),
      button(this, px, py + 34, bw, 60, '계속하기', 0x7bd88f, () => this.resumeGame(), 26),
      button(this, px, py + 114, bw, 56, '그만하기', 0xff8fab, () => this.g.giveUp(), 22, () => Sound.play('click')),
    ]);
  }

  update(time, delta) {
    const g = this.g, dt = delta / 1000;
    if (!g || !g.p) return;
    const { w, h } = viewSize(this);
    const top = SAFE.top + 10;
    const G = this.gfx;
    G.clear();

    // 경험치 바
    const need = xpNeed(g.level), ratio = Math.min(1, g.xp / need);
    G.fillStyle(0xffffff, 1); G.fillRoundedRect(12, top, w - 24, 16, 8);
    G.fillStyle(0x8ecbff, 1); if (ratio > 0.02) G.fillRoundedRect(15, top + 3, (w - 30) * ratio, 10, 5);
    G.lineStyle(3, INKX, 1); G.strokeRoundedRect(12, top, w - 24, 16, 8);

    // 레벨, 시간, 일시정지
    const ry = top + 26, rh = 40;
    const pill = (x, pw) => { G.fillStyle(0xffffff, 1); G.fillRoundedRect(x, ry, pw, rh, 20); G.lineStyle(3, INKX, 1); G.strokeRoundedRect(x, ry, pw, rh, 20); };
    pill(12, 84);
    this.lvT.setText('Lv ' + g.level).setPosition(54, ry + rh / 2);
    pill(w / 2 - 58, 116);
    this.timeT.setText(fmtTime(g.t)).setPosition(w / 2, ry + rh / 2);
    this.pauseBtn.setPosition(w - 12 - 22, ry + rh / 2);

    // 둘째 줄: 무기 아이콘, 처치 수
    const iy = ry + rh + 10;
    const sig = JSON.stringify([g.weapons, g.passives]);
    if (sig !== this.iconSig) { this.iconSig = sig; this.buildIcons(); }
    this.icons.setPosition(12, iy).setVisible(!g.inLevelUp);   // 카드를 고를 때는 제목과 겹치지 않게 숨긴다
    this.killT.setText(String(g.kills)).setPosition(w - 14, iy + 15);
    this.killIc.setPosition(w - 32 - this.killT.width, iy + 15);

    // 알림
    let by = iy + 72;
    if (g.banner && g.t < g.banner.until && !g.inLevelUp) {
      this.bannerT.setText(g.banner.text).setFontSize(g.banner.big ? 21 : 18).setPosition(w / 2, by + 17).setVisible(true);
      const bw = Math.min(w - 24, this.bannerT.width + 44);
      G.fillStyle(0xff8fab, 1); G.fillRoundedRect(w / 2 - bw / 2, by, bw, 34, 17);
      G.lineStyle(3, INKX, 1); G.strokeRoundedRect(w / 2 - bw / 2, by, bw, 34, 17);
      by += 44;
    } else this.bannerT.setVisible(false);

    // 보스 체력
    if (g.boss) {
      const bw = w - 60, ratio2 = Math.max(0, g.boss.hp / g.boss.maxHp);
      this.bossT.setText(g.boss.boss.def.name).setPosition(w / 2, by + 8).setVisible(true);
      G.fillStyle(0xffffff, 1); G.fillRoundedRect(30, by + 20, bw, 14, 7);
      G.fillStyle(0xff6b8b, 1); if (ratio2 > 0.01) G.fillRoundedRect(32, by + 22, (bw - 4) * ratio2, 10, 5);
      G.lineStyle(2.5, INKX, 1); G.strokeRoundedRect(30, by + 20, bw, 14, 7);
    } else this.bossT.setVisible(false);

    // 조이스틱
    const J = this.joyG; J.clear();
    if (this.joyId !== null) {
      J.fillStyle(0xffffff, 0.45); J.fillCircle(this.base.x, this.base.y, JOY_R + 8);
      J.lineStyle(3, INKX, 0.6); J.strokeCircle(this.base.x, this.base.y, JOY_R + 8);
      const dx = this.knob.x - this.base.x, dy = this.knob.y - this.base.y, l = Math.hypot(dx, dy), k = l > JOY_R ? JOY_R / l : 1;
      J.fillStyle(0xffd1dc, 0.95); J.fillCircle(this.base.x + dx * k, this.base.y + dy * k, 26);
      J.lineStyle(3, INKX, 0.9); J.strokeCircle(this.base.x + dx * k, this.base.y + dy * k, 26);
    }
    this.hintT -= dt;
    const hy = h - SAFE.bottom - 110;
    this.hintT2.setPosition(w / 2, hy).setAlpha(Math.max(0, Math.min(1, this.hintT)) * 0.9);

    // 다쳤을 때, 체력이 적을 때 붉은 테두리
    this.hurtT = Math.max(0, this.hurtT - dt);
    const low = g.p.hp / g.p.maxHp < 0.3 ? 0.25 + 0.15 * Math.sin(time / 180) : 0;
    this.vig.setDisplaySize(w, h).setAlpha(Math.max(low, this.hurtT * 1.6));
  }

  buildIcons() {
    this.icons.removeAll(true);
    const list = [...Object.keys(this.g.weapons).map((id) => [weaponIcon(id, this.g.weapons[id]), this.g.weapons[id]]),
      ...Object.keys(this.g.passives).map((id) => [PASSIVES[id].icon, this.g.passives[id]])];
    const { w } = viewSize(this);
    const size = 30, gap = 4, perRow = Math.max(4, Math.floor((w - 100) / (size + gap)));
    list.forEach(([icon, lv], i) => {
      const x = (i % perRow) * (size + gap) + size / 2, y = Math.floor(i / perRow) * (size + gap) + size / 2;
      const im = this.add.image(x, y, icon).setScale(TS * size / 44);
      const b = txt(this, lv > MAX_LV ? x : x + 11, y + 11, lvBadge(lv), lv > MAX_LV ? 12 : 13, '#ffffff', { stroke: INK, st: 4 });
      this.icons.add([im, b]);
    });
  }
}
