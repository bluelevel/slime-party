// 삐약이 둥지: 황금 모이로 영구 강화를 사고, 함께할 친구를 고르고, 도감과 업적을 본다
import { UPGRADES, CHARS, DEX, ACHS, STAGES, upgradeText } from '../data.js';
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, panel } from '../ui.js';
import { Sound } from '../audio.js';
import { Prog } from '../prog.js';
import { Net } from '../net.js';
import { makeStageArt } from '../mobs.js';

export class Nest extends Phaser.Scene {
  constructor() { super('Nest'); }

  create(data) {
    setupCam(this);
    const { w, h } = viewSize(this);
    const pw = Math.min(w - 24, 390), ph = Math.min(h - SAFE.top - SAFE.bottom - 24, 720);
    const px = w / 2, top = SAFE.top + (h - SAFE.top - SAFE.bottom - ph) / 2, left = px - pw / 2;
    this.L = { pw, ph, px, top, left };
    panel(this, { pw, ph, top, title: '삐약이 둥지', color: 0xffa3ba, icon: 'ui_nest', headH: 60 });

    // 가진 모이
    this.coinG = this.add.graphics();
    this.coinIc = this.add.image(0, 0, 'seed').setScale(TS * 1.1);
    this.coinT = txt(this, 0, 0, '', 22, INK, { ox: 0 });

    // 탭
    this.tab = (data && data.tab) || 'upg';
    this.pick = null; this.page = 0;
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
    const tw = (pw - 32) / 4, ty = top + 128;
    const face = CHARS[Prog.d.char] || CHARS.chick;
    [['upg', '강화', 'ic_power'], ['chars', '친구들', face.tex], ['dex', '도감', 'ui_book'], ['ach', '업적', 'star2']].forEach(([id, label, icon], i) => {
      const x = left + 16 + i * tw, on = this.tab === id;
      const tg = this.add.graphics();
      tg.fillStyle(on ? 0xffc94d : 0xf1e4d2, 1); tg.fillRoundedRect(x + 3, ty - 20, tw - 6, 40, 20);
      tg.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.35); tg.strokeRoundedRect(x + 3, ty - 20, tw - 6, 40, 20);
      const t = txt(this, x + tw / 2 + 11, ty, label, 17, on ? INK : '#9a827c'), ic = this.add.image(t.x - t.width / 2 - 12, ty, icon);
      ic.setScale(21 / ic.height).setAlpha(on ? 1 : 0.55);
      const z = this.add.zone(x + tw / 2, ty, tw, 44).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { if (this.tab !== id) { this.tab = id; this.page = 0; this.pick = null; Sound.play('click'); this.draw(); } });
      this.tabs.add([tg, ic, t, z]);
    });

    (this.loops || []).forEach((t) => t.remove());
    this.loops = [];
    this.body.removeAll(true);
    ({ upg: this.drawUpgrades, chars: this.drawChars, dex: this.drawDex, ach: this.drawAchs })[this.tab].call(this);
  }

  // 도감: 스테이지마다 한 쪽, 마지막 쪽은 아이템과 진화. 만난 것만 보이고, 누르면 아래에 설명
  drawDex() {
    const { top, ph, left, pw } = this.L, dex = Prog.d.dex, pages = STAGES.length + 1, pg = this.page + 1;
    makeStageArt(this, pg <= STAGES.length ? pg : 1);
    const list = DEX.filter((x) => x.page === pg), cols = 4, rows = 4, y0 = top + 196, infoH = 62;
    const cw = (pw - 28) / cols, rh = Math.min(104, (ph - 196 - 70 - infoH) / rows);
    const g = this.add.graphics();
    this.body.add(g);
    const ty = top + 174, all = list.filter((d) => dex[d.id]).length;
    this.body.add(txt(this, left + pw / 2, ty, `${pg <= STAGES.length ? `${pg}. ${STAGES[pg - 1].name}` : '아이템과 진화'}  ${all}/${list.length}`, 19, INK));
    for (const s of [-1, 1]) {
      const to = (this.page + s + pages) % pages, x = left + pw / 2 + s * (pw / 2 - 36);
      g.fillStyle(0xffc94d, 1); g.fillCircle(x, ty, 17); g.lineStyle(3, INKX, 1); g.strokeCircle(x, ty, 17); g.fillStyle(INKX, 1); g.fillTriangle(x + s * 8, ty, x - s * 4, ty - 8, x - s * 4, ty + 8);
      this.body.add(this.add.zone(x, ty, 54, 42).setInteractive({ useHandCursor: true }).on('pointerup', () => { this.page = to; this.pick = null; Sound.play('click'); this.draw(); }));
    }
    list.forEach((x, i) => {
      const cx = left + 14 + (i % cols + 0.5) * cw, cy = y0 + (Math.floor(i / cols) + 0.5) * rh, n = dex[x.id] || 0, sel = this.pick === x.id;
      g.fillStyle(sel ? 0xfff0c9 : n ? 0xffffff : 0xf1e4d2, 1); g.fillRoundedRect(cx - cw / 2 + 3, cy - rh / 2 + 3, cw - 6, rh - 6, 14);
      g.lineStyle(sel ? 3 : 2, sel ? 0xe8a33d : INKX, sel ? 1 : 0.35); g.strokeRoundedRect(cx - cw / 2 + 3, cy - rh / 2 + 3, cw - 6, rh - 6, 14);
      const img = this.add.image(cx, cy - rh * 0.1, x.tex);
      img.setScale(Math.min(TS * 1.25, (rh - 42) / img.height, (cw - 20) / img.width));
      if (!n) img.setTintFill(0xb5a59c).setAlpha(0.6);
      const t = txt(this, cx, cy + rh / 2 - 15, n ? (x.item ? `${n}번` : x.evo ? (n > 1 ? `${n}번` : '진화!') : `${n}마리`) : '???', 14, n ? INK : '#9a827c');
      const z = this.add.zone(cx, cy, cw, rh).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { this.pick = x.id; Sound.play('click'); this.draw(); });
      this.body.add([img, t, z]);
    });
    const x = DEX.find((d) => d.id === this.pick), iy = y0 + rows * rh + infoH / 2, met = x && dex[x.id];
    const got = DEX.filter((d) => dex[d.id]).length;
    this.body.add([
      txt(this, left + pw / 2, iy - 13, x ? (met || x.evo ? x.name : '아직 못 만났어요') : `${DEX.length}개 중 ${got}개 모았어요`, 20, INK),
      txt(this, left + pw / 2, iy + 13, x ? (met || x.evo ? x.desc : '더 오래 버티면 만날 수 있어요') : '칸을 누르면 설명이 나와요', 16, '#7a625c'),
    ]);
  }

  // 업적: 여섯 개씩 두 쪽
  drawAchs() {
    const { top, ph, left, pw } = this.L, d = Prog.d, per = 6, pages = Math.ceil(ACHS.length / per);
    const y0 = top + 158, rh = Math.min(76, (ph - 158 - 70 - 46) / per);
    const g = this.add.graphics();
    this.body.add(g);
    ACHS.slice(this.page * per, this.page * per + per).forEach((a, i) => {
      const y = y0 + i * rh, done = d.ach.includes(a.id), now = done ? a.goal : Math.min(a.goal, a.now(d));
      g.fillStyle(done ? 0xfff0c9 : 0xffffff, 1); g.fillRoundedRect(left + 14, y + 3, pw - 28, rh - 6, 16);
      g.lineStyle(2, done ? 0xe8a33d : INKX, done ? 1 : 0.35); g.strokeRoundedRect(left + 14, y + 3, pw - 28, rh - 6, 16);
      const parts = [
        this.add.image(left + 42, y + rh / 2, 'star2').setScale(TS * 1.05),
        txt(this, left + 68, y + rh * 0.32, a.name, 18, INK, { ox: 0 }),
        txt(this, left + 68, y + rh * 0.68, a.desc, 14, '#7a625c', { ox: 0 }),
      ];
      if (!done) parts[0].setTintFill(0xd9cbbd);
      if (done) parts.push(txt(this, left + pw - 30, y + rh / 2, '달성!', 18, '#e8a33d', { ox: 1 }));
      else {
        const ct = txt(this, left + pw - 30, y + rh * (a.goal > 1 ? 0.32 : 0.5), '+' + a.coins, 17, '#e8a33d', { ox: 1 });
        parts.push(ct, this.add.image(ct.x - ct.width - 12, ct.y, 'seed').setScale(TS * 0.75));
        if (a.goal > 1) parts.push(txt(this, left + pw - 30, y + rh * 0.68, `${now.toLocaleString('ko-KR')}/${a.goal.toLocaleString('ko-KR')}`, 14, '#9a827c', { ox: 1 }));
      }
      this.body.add(parts);
    });
    const y = y0 + per * rh + 22, px = left + pw / 2;
    this.body.add(txt(this, px, y, `${this.page + 1} / ${pages}   달성 ${d.ach.length}개`, 17, '#7a625c'));
    [[-1, '이전'], [1, '다음']].forEach(([s, label]) => {
      if (this.page + s < 0 || this.page + s >= pages) return;
      this.body.add(button(this, px + s * (pw / 2 - 58), y, 84, 36, label, 0x8ecbff, () => { this.page += s; this.draw(); }, 17, () => Sound.play('click')));
    });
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
        g.fillStyle(k < lv ? 0xffc94d : 0xeee2d3, 1); g.fillCircle(left + 84 + name.width + k * 13, y - rh * 0.2, 5);
        g.lineStyle(1.5, INKX, 0.7); g.strokeCircle(left + 84 + name.width + k * 13, y - rh * 0.2, 5);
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
