// 설정 창: 배경음·효과음·흔들림·피해 숫자. 첫 화면과 일시정지에서 연다
import { INK, INKX, setupCam, viewSize, txt, button, save } from '../ui.js';
import { Sound } from '../audio.js';

const ROWS = [
  ['music', '배경음', ['끔', '작게', '보통']],
  ['sfx', '효과음', ['끔', '작게', '보통']],
  ['shake', '화면 흔들림', ['끔', '켬']],
  ['num', '피해 숫자', ['끔', '치명타만', '보통']],
];

export class Settings extends Phaser.Scene {
  constructor() { super('Settings'); }

  create() {
    setupCam(this);
    const { w, h } = viewSize(this);
    this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    const pw = Math.min(w - 32, 370), ph = 474, px = w / 2, top = (h - ph) / 2;
    const g = this.add.graphics();
    g.fillStyle(INKX, 0.25); g.fillRoundedRect(px - pw / 2, top + 8, pw, ph, 28);
    g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(px - pw / 2, top, pw, ph, 28);
    g.lineStyle(4, INKX, 1); g.strokeRoundedRect(px - pw / 2, top, pw, ph, 28);
    const title = txt(this, px, top + 42, '설정', 34, '#ffd84a', { stroke: INK, st: 8 });
    title.setScale(0.5);
    this.tweens.add({ targets: title, scale: 1, duration: 320, ease: 'Back.easeOut' });
    this.L = { px, top, pw };
    this.body = this.add.container(0, 0);
    this.draw();
    button(this, px, top + ph - 40, 170, 48, '닫기', 0xff8fab, () => this.scene.stop(), 21, () => Sound.play('click'));
  }

  draw() {
    const { px, top, pw } = this.L;
    this.body.removeAll(true);
    ROWS.forEach(([key, name, opts], i) => {
      const y = top + 92 + i * 80, left = px - pw / 2 + 22, tw = pw - 44, cw = tw / opts.length;
      this.body.add(txt(this, left + 4, y, name, 18, '#7a625c', { ox: 0 }));
      const g = this.add.graphics();
      g.fillStyle(0xf1e4d2, 1); g.fillRoundedRect(left, y + 15, tw, 42, 21);
      this.body.add(g);
      opts.forEach((label, v) => {
        const on = save.data.opt[key] === v, x = left + cw * v;
        if (on) {
          g.fillStyle(v ? 0x7bd88f : 0xcbbcb0, 1); g.fillRoundedRect(x, y + 15, cw, 42, 21);
          g.lineStyle(3, INKX, 1); g.strokeRoundedRect(x, y + 15, cw, 42, 21);
        }
        const t = txt(this, x + cw / 2, y + 36, label, 18, on ? '#ffffff' : '#9a827c', on ? { stroke: INK, st: 4 } : {});
        const z = this.add.zone(x + cw / 2, y + 36, cw, 48).setInteractive({ useHandCursor: true });
        z.on('pointerup', () => this.set(key, v));
        this.body.add([t, z]);
      });
    });
  }

  set(key, v) {
    save.data.opt[key] = v; save.write();
    Sound.apply(save.data.opt);
    Sound.play('click');
    this.draw();
  }
}
