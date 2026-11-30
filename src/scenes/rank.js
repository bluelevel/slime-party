// 순위표: 친구들 기록 상위 10명. 구글 로그인하면 내 기록이 올라간다
import { INK, INKX, SAFE, setupCam, viewSize, txt, button, fmtTime } from '../ui.js';
import { Sound } from '../audio.js';
import { Net, COL } from '../net.js';

const ROWS = 10;
const MEDAL = [0xffd84a, 0xd6dde6, 0xf0b27a];

export class Rank extends Phaser.Scene {
  constructor() { super('Rank'); }

  create(data) {
    setupCam(this);
    this.mode = data && data.mode === 'hard' ? 'hard' : 'normal';
    const { w, h } = viewSize(this);
    this.add.rectangle(0, 0, w, h, 0x2b1d1a, 0.6).setOrigin(0).setInteractive();
    const pw = Math.min(w - 28, 384), ph = Math.min(h - SAFE.top - SAFE.bottom - 32, 640);
    const px = w / 2, top = SAFE.top + (h - SAFE.top - SAFE.bottom - ph) / 2;
    this.L = { pw, ph, px, top, left: px - pw / 2 };
    const g = this.add.graphics();
    g.fillStyle(INKX, 0.25); g.fillRoundedRect(px - pw / 2, top + 8, pw, ph, 28);
    g.fillStyle(0xfff9ef, 1); g.fillRoundedRect(px - pw / 2, top, pw, ph, 28);
    g.lineStyle(4, INKX, 1); g.strokeRoundedRect(px - pw / 2, top, pw, ph, 28);
    const title = txt(this, px, top + 44, '순위표', 38, '#ffd84a', { stroke: INK, st: 8 });
    title.setScale(0.4);
    this.tweens.add({ targets: title, scale: 1, duration: 380, ease: 'Back.easeOut' });
    txt(this, px, top + 80, '오래 버틴 순서, 같으면 많이 물리친 순서   ★ 강화 단계', 14, '#9a827c');
    this.tabs = this.add.container(0, 0);
    this.drawTabs();

    this.listY = top + 136;
    this.rowH = Math.min(40, (ph - 136 - 186) / ROWS);
    this.list = this.add.container(0, 0);
    this.msg = txt(this, px, this.listY + this.rowH * ROWS / 2, '', 19, '#9a827c', { wrap: pw - 60 });

    this.foot = this.add.container(0, 0);
    button(this, px, top + ph - 38, pw - 140, 46, '닫기', 0xff8fab, () => this.scene.stop(), 21, () => Sound.play('click'));

    this.rows = null; this.err = false; this.loading = false;
    this.off = Net.onChange(() => { this.drawFoot(); this.fetchRows(); });
    this.events.once('shutdown', () => this.off());
    this.drawFoot();
    this.fetchRows();
  }

  drawTabs() {
    const { px, top } = this.L, bw = 120, y = top + 108;
    this.tabs.removeAll(true);
    [['normal', '보통'], ['hard', '어려움']].forEach(([m, label], i) => {
      const on = this.mode === m, x = px + (i ? bw / 2 + 4 : -bw / 2 - 4);
      const g = this.add.graphics();
      g.fillStyle(on ? (m === 'hard' ? 0xff6b8b : 0x7bd88f) : 0xf1e4d2, 1); g.fillRoundedRect(x - bw / 2, y - 16, bw, 32, 16);
      g.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.35); g.strokeRoundedRect(x - bw / 2, y - 16, bw, 32, 16);
      const t = txt(this, x, y, label, 17, on ? '#ffffff' : '#9a827c', on ? { stroke: INK, st: 4 } : {});
      const z = this.add.zone(x, y, bw, 40).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (this.mode === m) return;
        this.mode = m; Sound.play('click');
        this.rows = null; this.drawTabs(); this.drawList(); this.fetchRows(true);
      });
      this.tabs.add([g, t, z]);
    });
  }

  async fetchRows(force) {
    if (this.loading && !force) return;
    if (Net.state !== 'ready') { this.drawList(); return; }
    this.loading = true;
    const mode = this.mode, ticket = (this.ticket = (this.ticket || 0) + 1);
    let rows = null, err = false;
    try { rows = await Net.top(ROWS, mode); } catch (e) { err = true; }
    if (ticket !== this.ticket) return;          // 그 사이 탭을 바꿨으면 버린다
    this.loading = false;
    this.rows = rows; this.err = err;
    if (this.sys.isActive()) this.drawList();
  }

  drawList() {
    const rh = this.rowH;
    this.list.removeAll(true);
    let m = '';
    if (Net.state === 'error' || this.err) m = '순위표를 불러오지 못했어요\n인터넷 연결을 확인해 주세요';
    else if (!this.rows) m = '불러오는 중…';
    else if (!this.rows.length) m = '아직 아무 기록이 없어요\n첫 번째 주인공이 되어 봐요!';
    this.msg.setText(m);
    if (m) return;
    const me = Net.user && Net.user.uid;
    let meShown = false;
    this.rows.forEach((r, i) => {
      const y = this.listY + i * rh + rh / 2;
      const isMe = r.uid === me;
      if (isMe) meShown = true;
      this.row(y, i + 1, r, isMe);
    });
    const myRank = Net.myRank[this.mode];
    if (me && !meShown && myRank) {
      const y = this.listY + this.rows.length * rh + rh / 2 + 6;
      const dots = txt(this, this.L.px, y - rh / 2 + 2, '· · ·', 16, '#c9b4ad');
      this.list.add(dots);
      const mode = this.mode;
      Net.getDoc(COL[mode], me).then((d) => { if (d && this.sys.isActive() && this.mode === mode) this.row(y + 8, myRank, d, true); }).catch(() => {});
    }
  }

  row(y, n, r, isMe) {
    const { pw, left } = this.L, rh = this.rowH;
    const g = this.add.graphics();
    if (isMe) { g.fillStyle(0xfff0c9, 1); g.fillRoundedRect(left + 14, y - rh / 2 + 2, pw - 28, rh - 4, 12); g.lineStyle(2.5, 0xe8a33d, 1); g.strokeRoundedRect(left + 14, y - rh / 2 + 2, pw - 28, rh - 4, 12); }
    const cx = left + 38;
    if (n <= 3) { g.fillStyle(MEDAL[n - 1], 1); g.fillCircle(cx, y, 14); g.lineStyle(2.5, INKX, 1); g.strokeCircle(cx, y, 14); }
    const parts = [g, txt(this, cx, y, String(n), n <= 3 ? 17 : 18, INK)];
    const kills = txt(this, left + pw - 26, y, `${r.kills}마리`, 15, '#9a827c', { ox: 1 });
    const time = txt(this, left + pw - 32 - kills.width, y, fmtTime(r.time), 20, r.won ? '#e8557a' : INK, { ox: 1 });
    // 이름 + 강화 단계. 자리가 모자라면 이름을 줄인다
    const power = r.power !== undefined ? txt(this, 0, y + 1, '★' + r.power, 13, '#e8a33d', { ox: 0 }) : null;
    const room = (time.x - time.width - 10) - (left + 62) - (power ? power.width + 6 : 0);
    const name = txt(this, left + 62, y, String(r.name || '삐약이'), 19, INK, { ox: 0 });
    if (name.width > room) name.setScale(Math.max(0.6, room / name.width));
    if (power) power.setX(name.x + name.displayWidth + 6);
    parts.push(name, time, kills);
    if (power) parts.push(power);
    this.list.add(parts);
  }

  drawFoot() {
    const { px, top, ph, pw } = this.L;
    this.foot.removeAll(true);
    const y = top + ph - 128;
    if (Net.state === 'error') return;
    if (Net.user) {
      const t = txt(this, px, y - 8, `${Net.user.name} 님으로 참여 중`, 18, INK);
      const out = txt(this, px, y + 22, '로그아웃', 16, '#6b8fb8');
      out.setInteractive({ useHandCursor: true }).on('pointerup', () => { Sound.play('click'); Net.signOut(); });
      this.foot.add([t, out]);
    } else {
      const b = button(this, px, y - 6, pw - 60, 54, 'Google로 로그인', 0x8ecbff, () => this.login(), 22, () => Sound.play('click'));
      const t = txt(this, px, y + 34, '로그인하면 내 최고 기록이 순위표에 올라가요', 15, '#9a827c');
      this.foot.add([b, t]);
    }
  }

  login() {
    if (Net.state !== 'ready') { this.msg.setText('잠시 뒤에 다시 눌러 주세요'); return; }
    Net.signIn().catch((e) => {
      const code = (e && e.code) || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      console.warn(e);
      if (this.sys.isActive()) { this.rows = null; this.list.removeAll(true); this.msg.setText('로그인하지 못했어요\n잠시 뒤에 다시 해 봐요'); }
    });
  }
}
