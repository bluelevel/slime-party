// 첫 화면
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, fmtTime, save } from '../ui.js';
import { Sound } from '../audio.js';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    setupCam(this);
    this.cameras.main.setBackgroundColor('#fdf1dc');
    const { w, h } = viewSize(this);
    this.tiles = [];
    for (let x = 0; x < w + 256; x += 256) for (let y = 0; y < h + 256; y += 256) this.tiles.push(this.add.image(x, y, 'ground').setOrigin(0).setScale(TS));

    // 떠다니는 슬라임들
    const kinds = ['slime_mint', 'slime_grape', 'slime_peach', 'slime_berry'];
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * w, y = h * 0.45 + Math.random() * h * 0.5;
      const s = this.add.image(x, y, kinds[i % 4]).setScale(TS * (0.9 + Math.random() * 0.5)).setDepth(y);
      this.tweens.add({ targets: s, y: y - 8, scaleY: s.scaleY * 0.9, yoyo: true, repeat: -1, duration: 420 + Math.random() * 300, ease: 'Sine.easeInOut', delay: Math.random() * 400 });
      this.tweens.add({ targets: s, x: x + (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 50), yoyo: true, repeat: -1, duration: 2600 + Math.random() * 2000, ease: 'Sine.easeInOut' });
    }

    const cy = Math.max(SAFE.top + 120, h * 0.2);
    const t1 = txt(this, w / 2, cy, '슬라임', 76, '#9ee6c4', { stroke: INK, st: 10 });
    const t2 = txt(this, w / 2, cy + 78, '파티', 84, '#ff8fab', { stroke: INK, st: 10 });
    [t1, t2].forEach((t, i) => this.tweens.add({ targets: t, angle: i ? 3 : -3, y: t.y - 6, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut', delay: i * 300 }));
    txt(this, w / 2, cy + 142, '10분만 버텨라, 삐약이!', 22, INK);

    const chick = this.add.image(w / 2, h * 0.53, 'chick').setScale(TS * 2.6).setDepth(h);
    this.tweens.add({ targets: chick, y: chick.y - 14, scaleY: TS * 2.75, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut' });
    this.time.addEvent({ delay: 2600, loop: true, callback: () => { chick.setTexture('chick_blink'); this.time.delayedCall(130, () => chick.setTexture('chick')); } });

    const by = h - SAFE.bottom - 170;
    const start = button(this, w / 2, by, Math.min(w - 80, 300), 74, '시작하기', 0x7bd88f, () => this.go(), 34);
    start.setDepth(h + 10);
    this.tweens.add({ targets: start, scale: 1.05, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });

    const d = save.data;
    const rec = d.plays ? `최고 기록  ${fmtTime(d.bestTime)} · ${d.bestKills}마리` : '누르고 끌어서 움직이고, 공격은 자동!';
    txt(this, w / 2, by + 66, rec, 18, '#7a625c').setDepth(h + 10);

    const sLabel = () => (save.data.sound ? '♪ 소리 켜짐' : '♪ 소리 꺼짐');
    const sb = button(this, w / 2 - 80, by + 118, 148, 44, sLabel(), 0x8ecbff, () => {
      save.data.sound = !save.data.sound; save.write(); Sound.setEnabled(save.data.sound); sb.label.setText(sLabel());
      Sound.play('click');
    }, 18);
    sb.setDepth(h + 10);
    const rb = button(this, w / 2 + 80, by + 118, 148, 44, '순위표', 0xffc94d, () => this.scene.launch('Rank'), 20, () => Sound.play('click'));
    rb.setDepth(h + 10);

    this.onResize = () => { this.scene.stop('Rank'); this.scene.restart(); };
    this.scale.on('resize', this.onResize);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize));
    Sound.music(false);
  }

  go() {
    Sound.unlock();
    Sound.play('pick');
    this.cameras.main.fadeOut(220, 253, 241, 220);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game'));
  }
}
