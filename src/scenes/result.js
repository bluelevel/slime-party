// 결과 화면
import { PASSIVES, MAX_LV, CHARS, WEAPONS, EVOS, weaponIcon } from '../data.js';
import { TS, INK, INKX, SAFE, setupCam, viewSize, txt, button, fmtTime, save } from '../ui.js';
import { Sound } from '../audio.js';
import { Net } from '../net.js';

const WEAPON_COLOR = { star: 0xffd84a, heart: 0xffa3ba, bubble: 0xa5d6ff, rocket: 0xffb37a };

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
    txt(this, px, top + 96, r.won ? (r.king ? `${who}가 슬라임 킹까지 물리쳤어요!` : `${who}가 5분을 버텼어요!`) : r.quit ? '모은 황금 모이는 잘 챙겼어요' : '다음엔 더 오래 버텨 봐요', 19, '#7a625c');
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
    // 기록 네 칸 (2×2)
    const cw = (pw - 48) / 2;
    rows.forEach(([k, v, best], i) => {
      const x = px - pw / 2 + 20 + (i % 2) * (cw + 8), y = top + 124 + Math.floor(i / 2) * 64;
      g.fillStyle(0xffffff, 1); g.fillRoundedRect(x, y, cw, 58, 14);
      g.lineStyle(2.5, INKX, 0.5); g.strokeRoundedRect(x, y, cw, 58, 14);
      txt(this, x + cw / 2, y + 17, k, 15, '#9a827c');
      const vt = txt(this, x + cw / 2 + (i === 3 && !r.cheat ? 9 : 0), y + 39, v, 24, i === 3 ? '#e8a33d' : INK);
      if (i === 3 && !r.cheat) this.add.image(vt.x - vt.width / 2 - 13, y + 39, 'seed').setScale(TS * 0.9);
      if (best) {
        const b = txt(this, x + cw - 4, y + 2, '신기록!', 14, '#ffffff', { stroke: '#e8557a', st: 5, ox: 1 });
        this.tweens.add({ targets: b, scale: 1.15, yoyo: true, repeat: -1, duration: 420 });
      }
    });

    // 무기마다 준 피해: 많은 순서로 막대
    const dmg = r.dmg || {}, ws = Object.keys(r.weapons).sort((a, b) => (dmg[b] || 0) - (dmg[a] || 0));
    const sum = ws.reduce((n, id) => n + (dmg[id] || 0), 0), most = Math.max(1, ...ws.map((id) => dmg[id] || 0));
    const bx = px - pw / 2 + 58, bw0 = pw - 78, y0 = top + 272, bh = 31;
    ws.forEach((id, i) => {
      const y = y0 + i * bh, lv = r.weapons[id], v = dmg[id] || 0, full = Math.max(8, bw0 * v / most);
      this.add.image(px - pw / 2 + 36, y, weaponIcon(id, lv)).setScale(TS * 28 / 44);
      g.fillStyle(0xf1e4d2, 1); g.fillRoundedRect(bx, y - 11, bw0, 22, 8);
      const bar = this.add.graphics();
      const st = { k: 0 };
      this.tweens.add({ targets: st, k: 1, duration: 600, delay: 250 + i * 90, ease: 'Quad.easeOut', onUpdate: () => { bar.clear(); bar.fillStyle(WEAPON_COLOR[id], 1); bar.fillRoundedRect(bx, y - 11, Math.max(8, full * st.k), 22, 8); } });
      txt(this, bx + 9, y, `${lv > MAX_LV ? EVOS[id].name : WEAPONS[id].name}${lv > MAX_LV ? '' : ' Lv ' + lv}`, 15, INK, { ox: 0 }).setDepth(2);
      txt(this, bx + bw0 - 9, y, sum ? `${v.toLocaleString('ko-KR')}  ${Math.round(v / sum * 100)}%` : '0', 15, INK, { ox: 1 }).setDepth(2);
    });
    // 고른 능력
    const list = Object.keys(r.passives).map((id) => [PASSIVES[id].icon, r.passives[id]]);
    const size = 28, gap = 8, n = list.length, py0 = y0 + ws.length * bh + 8;
    list.forEach(([icon, lv], i) => {
      const x = px - (n * (size + gap) - gap) / 2 + i * (size + gap) + size / 2;
      this.add.image(x, py0, icon).setScale(TS * size / 44);
      txt(this, x + 11, py0 + 10, String(lv), 13, '#ffffff', { stroke: INK, st: 4 });
    });

    const d = save.data;
    txt(this, px, top + ph - 153, `최고 기록  ${fmtTime(d.bestTime)}  ${d.bestKills}마리`, 17, '#9a827c');

    // 새로 열린 것 (친구, 어려움 모드)
    const achs = r.achs || [];
    const news = [...(r.unlocked || []), ...(achs.length ? [`업적 ${achs.length > 1 ? `${achs.length}개` : `'${achs[0]}'`} 달성! 모이 +${r.achCoins}`] : [])];
    news.forEach((msg, i) => {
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
