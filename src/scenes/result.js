// 결과 화면
import { WEAPONS, PASSIVES } from '../data.js';
import { TS, INK, INKX, setupCam, viewSize, txt, button, fmtTime, save } from '../ui.js';
import { Sound } from '../audio.js';
import { Net } from '../net.js';

export class Result extends Phaser.Scene {
  constructor() { super('Result'); }

  create(r) {
    setupCam(this);
    const { w, h } = viewSize(this);
    this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    const pw = Math.min(w - 32, 380), ph = 560, px = w / 2, py = h / 2;
    const top = py - ph / 2;
    const g = this.add.graphics();
    g.fillStyle(INKX, 0.25); g.fillRoundedRect(px - pw / 2, top + 8, pw, ph, 28);
    g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(px - pw / 2, top, pw, ph, 28);
    g.lineStyle(4, INKX, 1); g.strokeRoundedRect(px - pw / 2, top, pw, ph, 28);

    const title = txt(this, px, top + 52, r.won ? '클리어!' : '쓰러졌어요…', 42, r.won ? '#ffd84a' : '#ff8fab', { stroke: INK, st: 8 });
    title.setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 420, ease: 'Back.easeOut' });
    txt(this, px, top + 98, r.won ? '삐약이가 10분을 버텼어요!' : '다음엔 더 오래 버텨 봐요', 19, '#7a625c');

    const rows = [
      ['버틴 시간', fmtTime(r.time), r.newTime],
      ['물리친 슬라임', r.kills + '마리', r.newKills],
      ['도달 레벨', 'Lv ' + r.level, false],
    ];
    rows.forEach(([k, v, best], i) => {
      const y = top + 150 + i * 50;
      g.fillStyle(0xffffff, 1); g.fillRoundedRect(px - pw / 2 + 20, y - 21, pw - 40, 42, 14);
      g.lineStyle(2.5, INKX, 0.5); g.strokeRoundedRect(px - pw / 2 + 20, y - 21, pw - 40, 42, 14);
      txt(this, px - pw / 2 + 36, y, k, 20, '#7a625c', { ox: 0 });
      txt(this, px + pw / 2 - 36, y, v, 24, INK, { ox: 1 });
      if (best) {
        const b = txt(this, px + pw / 2 - 30, y - 22, '신기록!', 15, '#ffffff', { stroke: '#e8557a', st: 5, ox: 1 });
        this.tweens.add({ targets: b, scale: 1.15, yoyo: true, repeat: -1, duration: 420 });
      }
    });

    // 사용한 무기
    const list = [...Object.keys(r.weapons).map((id) => [WEAPONS[id].icon, r.weapons[id]]),
      ...Object.keys(r.passives).map((id) => [PASSIVES[id].icon, r.passives[id]])];
    const size = 34, gap = 6, n = list.length, per = Math.min(n, Math.floor((pw - 40) / (size + gap)));
    list.forEach(([icon, lv], i) => {
      const row = Math.floor(i / per), col = i % per, cnt = Math.min(per, n - row * per);
      const x = px - (cnt * (size + gap) - gap) / 2 + col * (size + gap) + size / 2, y = top + 318 + row * (size + gap);
      this.add.image(x, y, icon).setScale(TS * size / 44);
      txt(this, x + 12, y + 11, String(lv), 13, '#ffffff', { stroke: INK, st: 4 });
    });

    const d = save.data;
    txt(this, px, top + ph - 160, `최고 기록  ${fmtTime(d.bestTime)} · ${d.bestKills}마리`, 17, '#9a827c');

    // 순위표 소식
    this.net = txt(this, px, top + ph - 130, '', 18, '#e8557a');
    this.uploading = !!r.upload;
    this.newBest = r.newBest;
    if (r.upload) r.upload.then(() => { this.uploading = false; this.netText(); });
    this.off = Net.onChange(() => this.netText());
    this.events.once('shutdown', () => this.off());
    this.netText();

    button(this, px, top + ph - 84, pw - 60, 58, '한 판 더!', 0x7bd88f, () => this.again(), 28, () => Sound.play('click'));
    const bw = (pw - 72) / 2;
    button(this, px - bw / 2 - 6, top + ph - 30, bw, 42, '순위표', 0xffc94d, () => this.scene.launch('Rank'), 19, () => Sound.play('click'));
    button(this, px + bw / 2 + 6, top + ph - 30, bw, 42, '처음으로', 0xff8fab, () => this.home(), 19, () => Sound.play('click'));
  }

  netText() {
    if (!this.sys.isActive() && !this.sys.isPaused()) return;
    let s = '';
    if (Net.state === 'error') s = '';
    else if (!Net.user) s = Net.state === 'ready' ? '로그인하면 순위표에 기록이 올라가요' : '';
    else if (this.uploading) s = '순위표에 올리는 중…';
    else if (Net.myRank) s = `순위표 ${Net.myRank}위` + (this.newBest ? ' · 내 최고 기록!' : '');
    this.net.setText(s);
  }

  again() {
    this.scene.stop('Rank');
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('Game');
  }

  home() {
    this.scene.stop('Rank');
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('Title');
  }
}
