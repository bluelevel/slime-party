// 첫 화면
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, fmtTime, save } from '../ui.js';
import { Sound } from '../audio.js';
import { Prog } from '../prog.js';
import { Net } from '../net.js';
import { Update } from '../update.js';
import { BIG } from '../art.js';
import { CHARS, TUNE } from '../data.js';
import { RunSave } from '../run.js';
import { Account } from '../account.js';

export class Title extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    this.leaving = false;
    setupCam(this);
    this.cameras.main.setBackgroundColor('#fdf1dc');
    const { w, h } = viewSize(this);
    this.tiles = [];
    for (let x = 0; x < w + 256; x += 256) for (let y = 0; y < h + 256; y += 256) this.tiles.push(this.add.image(x, y, 'ground').setOrigin(0).setScale(TS));

    // 떠다니는 슬라임들
    const kinds = ['slime_mint', 'slime_grape', 'slime_peach', 'slime_berry', 'slime_twin', 'slime_bomb', 'slime_spit'];
    for (let i = 0; i < 12; i++) {
      const x = Math.random() * w, y = h * 0.45 + Math.random() * h * 0.5;
      const s = this.add.image(x, y, kinds[i % kinds.length]).setScale(TS * (0.9 + Math.random() * 0.5)).setDepth(y);
      this.tweens.add({ targets: s, y: y - 8, scaleY: s.scaleY * 0.9, yoyo: true, repeat: -1, duration: 420 + Math.random() * 300, ease: 'Sine.easeInOut', delay: Math.random() * 400 });
      this.tweens.add({ targets: s, x: x + (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 50), yoyo: true, repeat: -1, duration: 2600 + Math.random() * 2000, ease: 'Sine.easeInOut' });
    }

    const cy = Math.max(SAFE.top + 120, h * 0.2);
    const t1 = txt(this, w / 2, cy, '슬라임', 76, '#9ee6c4', { stroke: INK, st: 10 });
    const t2 = txt(this, w / 2, cy + 78, '파티', 84, '#ff8fab', { stroke: INK, st: 10 });
    [t1, t2].forEach((t, i) => this.tweens.add({ targets: t, angle: i ? 3 : -3, y: t.y - 6, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut', delay: i * 300 }));
    txt(this, w / 2, cy + 142, `5분만 버텨라, ${(CHARS[Prog.d.char] || CHARS.chick).name}!`, 22, INK);

    const ch = CHARS[Prog.d.char] || CHARS.chick;
    // 글자와 시작 버튼 사이에 들어가는 만큼만 크게 (작은 폰에서 글자를 가리지 않게)
    const by = h - SAFE.bottom - 205;
    const gapT = cy + 162, gapB = by - 46, size = Math.min(2.6, (gapB - gapT - 14) / 54);
    const chick = this.add.image(w / 2, Phaser.Math.Clamp(h * 0.5, gapT + 14 + size * 27, gapB - size * 27), ch.tex + '_big').setScale(TS * size / BIG).setDepth(h);
    this.tweens.add({ targets: chick, y: chick.y - 14, scaleY: TS * size / BIG * 1.06, yoyo: true, repeat: -1, duration: 520, ease: 'Sine.easeInOut' });
    this.time.addEvent({ delay: 2600, loop: true, callback: () => { chick.setTexture(ch.tex + '_big_blink'); this.time.delayedCall(130, () => chick.setTexture(ch.tex + '_big')); } });

    // 하던 판이 있으면 이어서 하기. 너무 오래됐거나 이미 끝난 판이면 모이만 받는다
    let settled = null;
    if (RunSave.get() && !RunSave.canResume()) settled = RunSave.settle();
    const run = RunSave.canResume() ? RunSave.get() : null;
    const start = button(this, w / 2, by, Math.min(w - 80, 300), 74, run ? '이어서 하기' : '시작하기', 0x7bd88f, () => this.go(), 34);
    start.setDepth(h + 10);
    this.tweens.add({ targets: start, scale: 1.05, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });

    // 모드: 어려움이 열렸으면 고를 수 있다
    const d = save.data;
    if (run) {
      const t = txt(this, 0, by + 66, `${run.mode === 'hard' ? '어려움 ' : ''}${fmtTime(run.t)} · Lv ${run.level}`, 20, INK, { ox: 0, stroke: '#fffaf0', st: 6 }).setDepth(h + 10);
      const nw = 116, x0 = w / 2 - (t.width + 14 + nw) / 2;
      t.setX(x0);
      button(this, x0 + t.width + 14 + nw / 2, by + 66, nw, 38, '새로 시작', 0xffa94d, () => { this.toast = RunSave.settle(); this.scene.restart(); }, 17, () => Sound.play('click')).setDepth(h + 10);
    } else if (Prog.d.hard) {
      this.modeRow = this.add.container(0, 0).setDepth(h + 10);
      this.drawMode(w, by + 66);
    } else {
      const rec = d.plays ? `최고 기록  ${fmtTime(d.bestTime)}  ${d.bestKills}마리` : '누르고 끌어서 움직이고, 공격은 자동!';
      txt(this, w / 2, by + 66, rec, 18, '#7a625c', { stroke: '#fffaf0', st: 5 }).setDepth(h + 10);
    }

    settled = settled || this.toast; this.toast = null;
    if (settled) this.showSettled(w, by, h, settled);

    // 아래 줄: 설정 / 둥지 / 순위표
    const bw = Math.min(124, (w - 48) / 3), gap = 8, row = by + 126;
    const sb = button(this, w / 2 - bw - gap, row, bw, 46, '설정', 0x8ecbff, () => this.scene.launch('Settings'), 20, () => Sound.play('click'));
    const nb = button(this, w / 2, row, bw, 46, '둥지', 0xff8fab, () => this.scene.launch('Nest'), 20, () => Sound.play('click'));
    const rb = button(this, w / 2 + bw + gap, row, bw, 46, '순위표', 0xffc94d, () => this.scene.launch('Rank', { mode: Prog.d.mode }), 20, () => Sound.play('click'));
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
      if ((Account.rev !== rev || Prog.d !== prog0) && this.sys.isActive() && !this.leaving) { this.scene.restart(); return; }   // 다른 사람 기록으로 바뀜
      this.drawCoins(w); this.drawNotice(w); });
    this.events.once('shutdown', () => this.offNet());
    // 새 버전 알림 (맨 아래, 엄지 닿는 곳). 판 도중에는 띄우지 않는다
    this.updateBtn = null;
    this.drawUpdate(w, h);
    this.offUpdate = Update.onChange(() => this.drawUpdate(w, h));
    this.events.once('shutdown', () => this.offUpdate());
    const nest = this.scene.get('Nest');
    const onNestStop = () => { if (this.sys.isActive()) this.scene.restart(); };
    nest.events.on('shutdown', onNestStop);
    this.events.once('shutdown', () => nest.events.off('shutdown', onNestStop));

    this.onResize = () => { this.scene.stop('Rank'); this.scene.stop('Share'); this.scene.stop('Settings'); this.scene.restart(); };
    this.scale.on('resize', this.onResize);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize));
    Sound.music(false);
    if (Net.user && !Net.mine()) Net.onLogin();   // 로그인할 때 인터넷이 끊겨 계정 확인을 못 했으면 다시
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
    this.leaving = true;
    RunSave.resuming = RunSave.canResume();
    Sound.unlock();
    Sound.play('pick');
    this.cameras.main.fadeOut(220, 253, 241, 220);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Game'));
  }
}
