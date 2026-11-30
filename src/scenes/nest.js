// 삐약이 둥지: 황금 모이로 영구 강화를 사고, 함께할 친구를 고른다
import { UPGRADES, CHARS, upgradeText } from '../data.js';
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button } from '../ui.js';
import { Sound } from '../audio.js';
import { Prog } from '../prog.js';
import { Net } from '../net.js';

export class Nest extends Phaser.Scene {
  constructor() { super('Nest'); }

  create(data) {
    setupCam(this);
    const { w, h } = viewSize(this);
    this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    const pw = Math.min(w - 24, 390), ph = Math.min(h - SAFE.top - SAFE.bottom - 24, 720);
    const px = w / 2, top = SAFE.top + (h - SAFE.top - SAFE.bottom - ph) / 2, left = px - pw / 2;
    this.L = { pw, ph, px, top, left };
    const g = this.add.graphics();
    g.fillStyle(INKX, 0.25); g.fillRoundedRect(left, top + 8, pw, ph, 28);
    g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(left, top, pw, ph, 28);
    g.lineStyle(4, INKX, 1); g.strokeRoundedRect(left, top, pw, ph, 28);
    const title = txt(this, px, top + 40, '삐약이 둥지', 34, '#ffd84a', { stroke: INK, st: 8 });
    title.setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 380, ease: 'Back.easeOut' });

    // 가진 모이
    this.coinG = this.add.graphics();
    this.coinIc = this.add.image(0, 0, 'seed').setScale(TS * 1.1);
    this.coinT = txt(this, 0, 0, '', 22, INK, { ox: 0 });

    // 탭
    this.tab = data && data.tab === 'chars' ? 'chars' : 'upg';
    this.tabs = this.add.container(0, 0);
    this.body = this.add.container(0, 0);
    button(this, px, top + ph - 36, pw - 150, 46, '닫기', 0xff8fab, () => this.scene.stop(), 21, () => Sound.play('click'));

    this.off = Net.onChange(() => this.draw());     // 다른 기기 진행을 받아오면 다시 그림
    this.events.once('shutdown', () => this.off());
    this.draw();
  }

  draw() {
    if (!this.coinT || !this.coinT.scene) return;    // 이미 닫힌 화면
    const { px, top, left, pw } = this.L;
    // 모이
    const s = String(Prog.d.coins);
    this.coinT.setText(s);
    const cw = this.coinT.width + 52, cx = px - cw / 2, cy = top + 82;
    this.coinG.clear();
    this.coinG.fillStyle(0xffffff, 1); this.coinG.fillRoundedRect(cx, cy - 17, cw, 34, 17);
    this.coinG.lineStyle(2.5, INKX, 1); this.coinG.strokeRoundedRect(cx, cy - 17, cw, 34, 17);
    this.coinIc.setPosition(cx + 20, cy);
    this.coinT.setPosition(cx + 36, cy + 1);

    // 탭
    this.tabs.removeAll(true);
    const tw = (pw - 48) / 2, ty = top + 128;
    [['upg', '강화'], ['chars', '친구들']].forEach(([id, label], i) => {
      const x = left + 24 + i * tw, on = this.tab === id;
      const tg = this.add.graphics();
      tg.fillStyle(on ? 0xffc94d : 0xf1e4d2, 1); tg.fillRoundedRect(x + 3, ty - 20, tw - 6, 40, 20);
      tg.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.35); tg.strokeRoundedRect(x + 3, ty - 20, tw - 6, 40, 20);
      const t = txt(this, x + tw / 2, ty, label, 20, on ? INK : '#9a827c');
      const z = this.add.zone(x + tw / 2, ty, tw, 44).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { if (this.tab !== id) { this.tab = id; Sound.play('click'); this.draw(); } });
      this.tabs.add([tg, t, z]);
    });

    (this.loops || []).forEach((t) => t.remove());
    this.loops = [];
    this.body.removeAll(true);
    if (this.tab === 'upg') this.drawUpgrades(); else this.drawChars();
  }

  drawUpgrades() {
    const { top, ph, left, pw } = this.L;
    const ids = Object.keys(UPGRADES);
    const y0 = top + 160, avail = ph - 160 - 72, rh = Math.min(76, avail / ids.length);
    ids.forEach((id, i) => {
      const u = UPGRADES[id], lv = Prog.lv(id), cost = Prog.cost(id), can = cost !== null && Prog.d.coins >= cost;
      const y = y0 + i * rh + rh / 2;
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1); g.fillRoundedRect(left + 14, y - rh / 2 + 3, pw - 28, rh - 6, 16);
      g.lineStyle(2, INKX, 0.35); g.strokeRoundedRect(left + 14, y - rh / 2 + 3, pw - 28, rh - 6, 16);
      const ic = this.add.image(left + 42, y, u.icon).setScale(TS * 40 / 44);
      const name = txt(this, left + 70, y - rh * 0.2, u.name, 19, INK, { ox: 0 });
      // 단계 표시: 동그라미
      for (let k = 0; k < u.max; k++) {
        g.fillStyle(k < lv ? 0xffc94d : 0xeee2d3, 1); g.fillCircle(left + 78 + name.width + k * 13, y - rh * 0.2, 5);
        g.lineStyle(1.5, INKX, 0.7); g.strokeCircle(left + 78 + name.width + k * 13, y - rh * 0.2, 5);
      }
      const desc = txt(this, left + 70, y + rh * 0.2, upgradeText(id), 14, '#7a625c', { ox: 0, wrap: pw - 200 });
      const parts = [g, ic, name, desc];
      // 사기 버튼
      const bx = left + pw - 62, bw = 84, bh = Math.min(44, rh - 18);
      if (cost === null) parts.push(txt(this, bx, y, '최대', 18, '#e8a33d'));
      else {
        const bg = this.add.graphics();
        const drawB = (down) => {
          bg.clear();
          bg.fillStyle(can ? 0x7bd88f : 0xe4d8c8, 1); bg.fillRoundedRect(bx - bw / 2, y - bh / 2 + (down ? 2 : 0), bw, bh, bh / 2);
          bg.lineStyle(2.5, INKX, can ? 1 : 0.4); bg.strokeRoundedRect(bx - bw / 2, y - bh / 2 + (down ? 2 : 0), bw, bh, bh / 2);
        };
        drawB(false);
        const sIc = this.add.image(bx - 22, y, 'seed').setScale(TS * 0.85).setAlpha(can ? 1 : 0.5);
        const ct = txt(this, bx + 8, y + 1, String(cost), 18, can ? '#ffffff' : '#a8988c', can ? { stroke: INK, st: 4 } : {});
        const z = this.add.zone(bx, y, bw + 8, rh - 6).setInteractive({ useHandCursor: true });
        let pressed = false;
        z.on('pointerdown', () => { pressed = true; drawB(true); });
        z.on('pointerout', () => { pressed = false; drawB(false); });
        z.on('pointerup', () => {
          if (!pressed) return;
          pressed = false; drawB(false);
          if (Prog.buy(id)) this.bought(left + 42, y);
          else { Sound.play('hurt'); this.cameras.main.shake(120, 0.004); }
        });
        parts.push(bg, sIc, ct, z);
      }
      this.body.add(parts);
    });
  }

  bought(x, y) {
    Sound.play('levelup');
    const ring = this.add.image(x, y, 'ring').setTint(0xffd84a).setScale(0).setAlpha(0.9);
    this.tweens.add({ targets: ring, scale: TS * 1.2, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
    const p = this.add.particles(x, y, 'spark', { speed: { min: 60, max: 180 }, lifespan: 450, scale: { start: 0.6, end: 0 }, tint: [0xffd84a, 0xff8fab, 0x8ecbff], emitting: false });
    p.explode(16);
    this.time.delayedCall(700, () => p.destroy());
    this.draw();
  }

  drawChars() {
    const { top, ph, left, pw } = this.L;
    const ids = Object.keys(CHARS);
    const y0 = top + 162, avail = ph - 162 - 72, rh = Math.min(150, avail / ids.length);
    const st = Prog.d.stats;
    ids.forEach((id, i) => {
      const c = CHARS[id], has = Prog.d.chars.includes(id), sel = Prog.d.char === id;
      const y = y0 + i * rh + rh / 2;
      const g = this.add.graphics();
      g.fillStyle(sel ? 0xfff0c9 : 0xffffff, 1); g.fillRoundedRect(left + 14, y - rh / 2 + 4, pw - 28, rh - 8, 18);
      g.lineStyle(sel ? 3 : 2, sel ? 0xe8a33d : INKX, sel ? 1 : 0.35); g.strokeRoundedRect(left + 14, y - rh / 2 + 4, pw - 28, rh - 8, 18);
      const img = this.add.image(left + 64, y, c.tex).setScale(TS * Math.min(1.9, (rh - 20) / 52));
      if (!has) img.setTintFill(0x9a8a84).setAlpha(0.6);
      const name = txt(this, left + 120, y - rh * 0.22, has ? c.name : '???', 22, INK, { ox: 0 });
      let info = c.desc;
      if (!has) {
        const n = c.need;
        info = n.text + (n.kills ? ` (${Math.min(st.kills, n.kills)}/${n.kills})` : '');
      }
      const desc = txt(this, left + 120, y + rh * 0.1, info, 15, '#7a625c', { ox: 0, oy: 0, wrap: pw - 150 });
      const parts = [g, img, name, desc];
      if (has && sel) parts.push(txt(this, left + pw - 30, y - rh * 0.22, '함께하는 중', 15, '#e8a33d', { ox: 1 }));
      if (has && !sel) {
        const z = this.add.zone(left + pw / 2, y, pw - 28, rh - 8).setInteractive({ useHandCursor: true });
        z.on('pointerup', () => { Prog.setChar(id); Sound.play('pick'); this.draw(); });
        parts.push(txt(this, left + pw - 30, y - rh * 0.22, '눌러서 함께하기', 15, '#6b8fb8', { ox: 1 }), z);
      }
      this.body.add(parts);
      if (sel) this.loops.push(this.tweens.add({ targets: img, y: y - 5, yoyo: true, repeat: -1, duration: 420, ease: 'Sine.easeInOut' }));
    });
  }
}
