// 공유 창: 주소 복사(기본) + 카카오톡 등 다른 앱으로 보내기. 첫 화면과 결과 화면 위에 뜬다
// data.text: 공유 창으로 보낼 글 (결과 화면이면 기록이 들어감)
import { INK, INKX, setupCam, viewSize, txt, button } from '../ui.js';
import { Sound } from '../audio.js';
import { Share, gameUrl } from '../share.js';

export const DEFAULT_TEXT = '슬라임 파티: 5분만 버텨라, 삐약이! 같이 해요';

export class ShareScene extends Phaser.Scene {
  constructor() { super('Share'); }

  create(data) {
    setupCam(this);
    const text = (data && data.text) || DEFAULT_TEXT;
    const { w, h } = viewSize(this);
    const dim = this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    dim.on('pointerup', () => this.close());
    const can = Share.canShare();
    const pw = Math.min(w - 40, 360), ph = can ? 344 : 280, px = w / 2, top = (h - ph) / 2;
    const g = this.add.graphics();
    g.fillStyle(INKX, 0.25); g.fillRoundedRect(px - pw / 2, top + 8, pw, ph, 28);
    g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(px - pw / 2, top, pw, ph, 28);
    g.lineStyle(4, INKX, 1); g.strokeRoundedRect(px - pw / 2, top, pw, ph, 28);
    this.add.zone(px, top + ph / 2, pw, ph).setInteractive();   // 창 안을 눌러도 닫히지 않게
    const title = txt(this, px, top + 42, '친구에게 알려 주기', 28, '#ff8fab', { stroke: INK, st: 6 });
    title.setScale(0.5);
    this.tweens.add({ targets: title, scale: 1, duration: 320, ease: 'Back.easeOut' });

    // 주소 상자
    const url = gameUrl().replace(/^https?:\/\//, '');
    const box = this.add.graphics();
    box.fillStyle(0xffffff, 1); box.fillRoundedRect(px - pw / 2 + 24, top + 76, pw - 48, 40, 12);
    box.lineStyle(2, INKX, 0.4); box.strokeRoundedRect(px - pw / 2 + 24, top + 76, pw - 48, 40, 12);
    const ut = txt(this, px, top + 96, url, 16, '#7a625c');
    if (ut.width > pw - 64) ut.setScale((pw - 64) / ut.width);

    // 주소 복사 (기본)
    this.copyBtn = button(this, px, top + 160, pw - 48, 58, '주소 복사', 0x7bd88f, () => this.copy(), 26, () => Sound.play('click'));
    // 카카오톡 등 (공유 창이 있는 기기만)
    let y = top + 160;
    if (can) {
      y += 68;
      button(this, px, y, pw - 48, 52, '카카오톡 등으로 보내기', 0xffd84a, () => this.send(text), 21, () => Sound.play('click'));
    }
    this.msg = txt(this, px, y + 48, '', 16, '#9a827c');
    button(this, px, top + ph - 34, 140, 42, '닫기', 0xff8fab, () => this.close(), 19, () => Sound.play('click'));
  }

  copy() {
    Share.copy().then((ok) => {
      if (!this.sys.isActive()) return;
      this.copyBtn.label.setText(ok ? '복사했어요!' : '복사가 안 돼요');
      this.msg.setText(ok ? '카카오톡 대화창에 붙여 넣어 보내요' : '주소를 길게 눌러 직접 복사해 주세요');
      if (ok) Sound.play('pick');
      this.tweens.add({ targets: this.copyBtn, scale: 1.06, yoyo: true, duration: 120 });
    });
  }

  send(text) {
    Share.open(text).then((r) => {
      if (!this.sys.isActive()) return;
      if (r === 'shared') this.msg.setText('보냈어요! 고마워요');
      else if (r === 'fail') this.msg.setText('공유 창을 열 수 없어요. 주소 복사를 써 주세요');
    });
  }

  close() { this.scene.stop(); }
}
