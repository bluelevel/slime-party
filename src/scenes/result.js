// 결과 화면
import { PASSIVES, MAX_LV, CHARS, weaponIcon, lvBadge } from '../data.js';
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, fmtTime, save } from '../ui.js';
import { Sound } from '../audio.js';
import { Net } from '../net.js';

export class Result extends Phaser.Scene {
  constructor() { super('Result'); }

  create(r) {
    setupCam(this);
    const { w, h } = viewSize(this);
    this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    const pw = Math.min(w - 32, 380), ph = Math.min(600, h - 24), px = w / 2, py = h / 2;
    const top = py - ph / 2;
    const g = this.add.graphics();
    g.fillStyle(INKX, 0.25); g.fillRoundedRect(px - pw / 2, top + 8, pw, ph, 28);
    g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(px - pw / 2, top, pw, ph, 28);
    g.lineStyle(4, INKX, 1); g.strokeRoundedRect(px - pw / 2, top, pw, ph, 28);

    const title = txt(this, px, top + 52, r.won ? '클리어!' : r.quit ? '여기까지!' : '쓰러졌어요…', 42, r.won ? '#ffd84a' : '#ff8fab', { stroke: INK, st: 8 });
    title.setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 420, ease: 'Back.easeOut' });
    const who = (CHARS[r.char] || CHARS.chick).name;
    txt(this, px, top + 98, r.won ? (r.king ? `${who}가 슬라임 킹까지 물리쳤어요!` : `${who}가 5분을 버텼어요!`) : r.quit ? '모은 황금 모이는 잘 챙겼어요' : '다음엔 더 오래 버텨 봐요', 19, '#7a625c');
    if (r.mode === 'hard') {
      const tag = txt(this, px + pw / 2 - 22, top + 24, '어려움', 15, '#ffffff', { stroke: '#e8557a', st: 5, ox: 1 });
      tag.setAngle(8);
    }

    const rows = [
      ['버틴 시간', fmtTime(r.time), r.newTime],
      ['물리친 슬라임', r.kills + '마리', r.newKills],
      ['도달 레벨', 'Lv ' + r.level, false],
      ['받은 황금 모이', r.cheat ? '시험 판' : '+' + r.coins, false],
    ];
    rows.forEach(([k, v, best], i) => {
      const y = top + 150 + i * 50;
      g.fillStyle(0xffffff, 1); g.fillRoundedRect(px - pw / 2 + 20, y - 21, pw - 40, 42, 14);
      g.lineStyle(2.5, INKX, 0.5); g.strokeRoundedRect(px - pw / 2 + 20, y - 21, pw - 40, 42, 14);
      txt(this, px - pw / 2 + 36, y, k, 20, '#7a625c', { ox: 0 });
      const vt = txt(this, px + pw / 2 - 36, y, v, 24, i === 3 ? '#e8a33d' : INK, { ox: 1 });
      if (i === 3 && !r.cheat) this.add.image(vt.x - vt.width - 16, y, 'seed').setScale(TS * 0.9);
      if (best) {
        const b = txt(this, px + pw / 2 - 30, y - 22, '신기록!', 15, '#ffffff', { stroke: '#e8557a', st: 5, ox: 1 });
        this.tweens.add({ targets: b, scale: 1.15, yoyo: true, repeat: -1, duration: 420 });
      }
    });

    // 사용한 무기
    const list = [...Object.keys(r.weapons).map((id) => [weaponIcon(id, r.weapons[id]), r.weapons[id]]),
      ...Object.keys(r.passives).map((id) => [PASSIVES[id].icon, r.passives[id]])];
    const size = 34, gap = 6, n = list.length, per = Math.min(n, Math.floor((pw - 40) / (size + gap)));
    list.forEach(([icon, lv], i) => {
      const row = Math.floor(i / per), col = i % per, cnt = Math.min(per, n - row * per);
      const x = px - (cnt * (size + gap) - gap) / 2 + col * (size + gap) + size / 2, y = top + 364 + row * (size + gap);
      this.add.image(x, y, icon).setScale(TS * size / 44);
      txt(this, lv > MAX_LV ? x : x + 12, y + 12, lvBadge(lv), lv > MAX_LV ? 12 : 13, '#ffffff', { stroke: INK, st: 4 });
    });

    const d = save.data;
    txt(this, px, top + ph - 160, `최고 기록  ${fmtTime(d.bestTime)}  ${d.bestKills}마리`, 17, '#9a827c');

    // 새로 열린 것 (친구, 어려움 모드)
    (r.unlocked || []).forEach((msg, i) => {
      const y = Math.max(SAFE.top + 26, top - 30) + i * 44;
      const t = txt(this, px, y, msg, 19, '#ffffff', { stroke: INK, st: 5 });
      const bg = this.add.graphics();
      const bw = Math.min(w - 20, t.width + 40);
      bg.fillStyle(0xff8fab, 1); bg.fillRoundedRect(px - bw / 2, y - 19, bw, 38, 19);
      bg.lineStyle(3, INKX, 1); bg.strokeRoundedRect(px - bw / 2, y - 19, bw, 38, 19);
      t.setDepth(11); bg.setDepth(10);
      [t, bg].forEach((o) => { o.setScale(0); this.tweens.add({ targets: o, scale: 1, duration: 360, delay: 500 + i * 250, ease: 'Back.easeOut' }); });
      this.time.delayedCall(500 + i * 250, () => Sound.play('levelup'));
    });

    // 순위표 소식
    this.net = txt(this, px, top + ph - 130, '', 18, '#e8557a');
    this.uploading = !!r.upload;
    this.newBest = r.newBest;
    this.mode = r.mode || 'normal';
    if (r.upload) r.upload.then(() => { this.uploading = false; this.netText(); });
    this.off = Net.onChange(() => this.netText());
    this.events.once('shutdown', () => this.off());
    this.netText();

    button(this, px, top + ph - 84, pw - 60, 58, '한 판 더!', 0x7bd88f, () => this.again(), 28, () => Sound.play('click'));
    // 아래 줄: 순위표 / 자랑하기(공유) / 처음으로
    const bw = (pw - 60 - 16) / 3, by = top + ph - 30;
    const brag = r.won ? `슬라임 파티에서 5분을 버텼어요! ${r.kills}마리 물리침. 같이 해요`
      : `슬라임 파티에서 ${fmtTime(r.time)} 버티고 ${r.kills}마리 물리쳤어요! 같이 해요`;
    button(this, px - bw - 8, by, bw, 42, '순위표', 0xffc94d, () => this.scene.launch('Rank', { mode: this.mode }), 18, () => Sound.play('click'));
    button(this, px, by, bw, 42, '자랑하기', 0x8ecbff, () => this.scene.launch('Share', { text: brag }), 18, () => Sound.play('click'));
    button(this, px + bw + 8, by, bw, 42, '처음으로', 0xff8fab, () => this.home(), 18, () => Sound.play('click'));
  }

  netText() {
    if (!this.net || !this.net.scene) return;    // 이미 닫힌 화면
    let s = '';
    if (Net.state === 'error') s = '';
    else if (!Net.user) s = Net.state === 'ready' ? '로그인하면 순위표에 기록이 올라가요' : '';
    else if (this.uploading) s = '순위표에 올리는 중…';
    else if (Net.myRank[this.mode]) s = `${this.mode === 'hard' ? '어려움 ' : ''}순위표 ${Net.myRank[this.mode]}위` + (this.newBest ? '  내 최고 기록!' : '');
    this.net.setText(s);
  }

  again() {
    this.scene.stop('Settings');
    this.scene.stop('Rank');
    this.scene.stop('Share');
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('Game');
  }

  home() {
    this.scene.stop('Rank');
    this.scene.stop('Share');
    this.scene.stop('Hud');
    this.scene.stop('Game');
    this.scene.start('Title');
  }
}
