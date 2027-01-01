// 레벨 업: 카드 3장 중 하나 고르기
import { WEAPONS, PASSIVES, MAX_LV, EVOS, SLOTS, evoPair, weaponIcon } from '../data.js';
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, eul } from '../ui.js';
import { Sound } from '../audio.js';

export class LevelUp extends Phaser.Scene {
  constructor() { super('LevelUp'); }

  create(data) {
    setupCam(this);
    this.g = this.scene.get('Game');
    this.root = null;
    this.build(data.choices);
  }

  build(choices) {
    if (this.root) this.root.destroy();
    const { w, h } = viewSize(this);
    const root = this.add.container(0, 0);
    this.root = root;
    const dim = this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    root.add(dim);

    const cw = Math.min(w - 32, 390), ch = 112, gap = 14;
    const total = ch * choices.length + gap * (choices.length - 1);
    const startY = Math.max(SAFE.top + 150, h / 2 - total / 2 + 30);
    const title = txt(this, w / 2, startY - 78, '레벨 업!', 44, '#ffd84a', { stroke: INK, st: 8 });
    const sub = txt(this, w / 2, startY - 32, `Lv ${this.g.level - this.g.pending + 1} · 하나를 골라요`, 20, '#ffffff', { stroke: INK, st: 5 });
    const ray = this.add.image(w / 2, startY - 70, 'rays').setScale(TS * 3.4).setTint(0xffe9a0).setAlpha(0.55);
    this.tweens.add({ targets: ray, angle: 360, duration: 16000, repeat: -1 });
    root.add([ray, title, sub]);
    title.setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 380, ease: 'Back.easeOut' });

    let ready = false;
    this.time.delayedCall(380, () => (ready = true)); // 움직이던 손가락에 잘못 눌리지 않게

    choices.forEach((c, i) => {
      const y = startY + i * (ch + gap) + ch / 2;
      const card = this.add.container(w / 2, y);
      const g = this.add.graphics();
      const isNew = c.lv === 0, isEvo = c.kind === 'evo';
      const draw = (down) => {
        g.clear();
        g.fillStyle(INKX, 0.25); g.fillRoundedRect(-cw / 2, -ch / 2 + 6, cw, ch, 20);
        g.fillStyle(isEvo ? (down ? 0xffd970 : 0xffe89a) : down ? 0xfff0c9 : 0xfff9ef, 1); g.fillRoundedRect(-cw / 2, -ch / 2 + (down ? 3 : 0), cw, ch, 20);
        // 왼쪽 색 칸: 무기 파랑, 능력 초록, 진화·음식은 금색·분홍
        const dy = down ? 3 : 0;
        g.fillStyle(isEvo ? 0xffc94d : c.kind === 'weapon' ? 0xcfe6ff : c.kind === 'passive' ? 0xd2f2dc : 0xffdbe4, 1);
        g.fillRoundedRect(-cw / 2, -ch / 2 + dy, 84, ch, { tl: 20, bl: 20, tr: 0, br: 0 });
        g.fillStyle(0xffffff, 0.5); for (const [a, b2] of [[14, 16], [70, 26], [12, 78], [72, 84]]) g.fillCircle(-cw / 2 + a, -ch / 2 + b2 + dy, 3);
        // 레벨 점: 지금까지는 진하게, 이번에 오를 칸은 금색
        if (c.kind === 'weapon' || c.kind === 'passive') for (let k = 0; k < MAX_LV; k++) {
          g.fillStyle(k < c.lv ? INKX : k === c.lv ? 0xffb020 : 0xffffff, 1);
          g.fillRoundedRect(-cw / 2 + 10 + (k % 5) * 13, ch / 2 - 25 + Math.floor(k / 5) * 9 + dy, 11, 6, 3);
        }
        if (isEvo) { g.lineStyle(4, 0xffb020, 1); g.strokeRoundedRect(-cw / 2 + 6, -ch / 2 + 6 + (down ? 3 : 0), cw - 12, ch - 12, 15); }
        g.lineStyle(3.5, INKX, 1); g.strokeRoundedRect(-cw / 2, -ch / 2 + (down ? 3 : 0), cw, ch, 20);
      };
      draw(false);
      let name, desc, icon, lvLabel, hint = '';
      if (isEvo) {
        const E = EVOS[c.id];
        name = E.name; icon = E.icon; desc = E.desc; lvLabel = '진화!';
        hint = `${WEAPONS[c.id].name} + ${PASSIVES[E.need].name}`;
      } else if (c.kind === 'weapon') {
        const W = WEAPONS[c.id];
        name = W.name; icon = W.icon; desc = W.desc[c.lv]; lvLabel = isNew ? '새 무기!' : `Lv ${c.lv} → ${c.lv + 1}`;
        // 최고 레벨이 되는 카드에는 진화 짝을 알려 준다
        if (c.lv + 1 >= MAX_LV) hint = this.g.passives[EVOS[c.id].need] ? '다음에 진화할 수 있어요!' : `${eul(PASSIVES[EVOS[c.id].need].name)} 얻으면 진화!`;
      } else if (c.kind === 'passive') {
        const P = PASSIVES[c.id];
        name = P.name; icon = P.icon; desc = P.desc; lvLabel = isNew ? '새 능력!' : `Lv ${c.lv} → ${c.lv + 1}`;
        const w = evoPair(c.id);
        if (isNew && w && this.g.weapons[w]) hint = `${WEAPONS[w].name}의 진화 짝`;
      } else {
        name = '딸기 한 바구니'; icon = 'ic_food'; desc = '체력을 40 회복해요'; lvLabel = '';
      }
      const left = -cw / 2;
      const ic = this.add.image(left + 42, c.kind === 'weapon' || c.kind === 'passive' ? -11 : 0, icon).setScale(TS * 58 / 44);
      const nameT = txt(this, left + 92, -ch / 2 + 30, name, 25, INK, { ox: 0 });
      const lvT = txt(this, cw / 2 - 16, -ch / 2 + 30, lvLabel, 17, isNew || isEvo ? '#e8557a' : '#6b8fb8', { ox: 1 });
      const descT = txt(this, left + 92, hint ? 7 : 14, desc, 18, '#7a625c', { ox: 0, oy: 0.5, wrap: cw - 110 });
      const parts = [g, ic, nameT, lvT, descT];
      if (hint) parts.push(txt(this, left + 92, ch / 2 - 18, hint, 15, '#d98a1f', { ox: 0 }));
      if (isEvo) this.tweens.add({ targets: ic, scale: ic.scale * 1.12, yoyo: true, repeat: -1, duration: 380, ease: 'Sine.easeInOut' });
      if (c.kind !== 'heal' && !isEvo && c.lv + 1 >= MAX_LV) parts.push(txt(this, cw / 2 - 16, ch / 2 - 18, '최고 레벨', 14, '#e8a33d', { ox: 1 }));
      const z = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
      let pressed = false;
      z.on('pointerdown', () => { if (!ready) return; pressed = true; draw(true); });
      z.on('pointerout', () => { pressed = false; draw(false); });
      z.on('pointerup', () => {
        if (!pressed || !ready) return;
        pressed = false; ready = false;
        Sound.play('pick');
        const next = this.g.applyChoice(c);
        if (next) this.build(next);
      });
      card.add([...parts, z]);
      root.add(card);
      card.setAlpha(0); card.y += 40;
      this.tweens.add({ targets: card, alpha: 1, y, duration: 260, delay: 80 + i * 70, ease: 'Back.easeOut' });
    });

    // 지금 가진 것: 무기 칸 / 능력 칸 (빈칸은 점선 대신 옅은 동그라미)
    const sy = startY + total + (this.g.rerolls > 0 ? 98 : 40), ss = Math.min(34, (w - 40) / (SLOTS.weapon + SLOTS.passive + 1)), sg = this.add.graphics();
    root.add(sg);
    const W = Object.keys(this.g.weapons).map((id) => weaponIcon(id, this.g.weapons[id])), A = Object.keys(this.g.passives).map((id) => PASSIVES[id].icon);
    const nW = Math.max(SLOTS.weapon, W.length), nA = Math.max(SLOTS.passive, A.length), x0 = w / 2 - ((nW + nA) * ss + 14) / 2;
    for (let i = 0; i < nW + nA; i++) {
      const x = x0 + (i + 0.5) * ss + (i < nW ? 0 : 14), key = i < nW ? W[i] : A[i - nW];
      if (key) root.add(this.add.image(x, sy, key).setScale(TS * (ss - 4) / 44));
      else { sg.fillStyle(0xffffff, 0.18); sg.fillRoundedRect(x - ss / 2 + 3, sy - ss / 2 + 3, ss - 6, ss - 6, 8); sg.lineStyle(2, 0xffffff, 0.45); sg.strokeRoundedRect(x - ss / 2 + 3, sy - ss / 2 + 3, ss - 6, ss - 6, 8); }
    }

    // 영구 강화 '다시 뽑기'
    if (this.g.rerolls > 0) {
      const ry = startY + total + 46;
      const b = button(this, w / 2, ry, 220, 52, `다시 뽑기 (${this.g.rerolls})`, 0x8ecbff, () => {
        if (!ready) return;
        ready = false;
        this.g.rerolls--;
        Sound.play('pick');
        this.build(this.g.makeChoices());
      }, 21, null);
      root.add(b);
      b.setAlpha(0);
      this.tweens.add({ targets: b, alpha: 1, duration: 200, delay: 320 });
    }
  }
}
