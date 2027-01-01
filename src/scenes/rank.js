// 순위표: 모든 판 가운데 상위 50개를 10개씩. 구글 로그인하면 내 판이 매번 올라간다
import { INK, INKX, SAFE, setupCam, viewSize, txt, button, panel, fmtTime } from '../ui.js';
import { Sound } from '../audio.js';
import { CLEAR_TIME, STAGES, boardId } from '../data.js';
import { Net } from '../net.js';

const ROWS = 10, PAGES = 5;
const MEDAL = [0xffd84a, 0xd6dde6, 0xf0b27a];

export class Rank extends Phaser.Scene {
  constructor() { super('Rank'); }

  create(data) {
    setupCam(this);
    this.mode = data && data.mode === 'hard' ? 'hard' : 'normal';
    this.stage = (data && data.stage) || 1;
    const { w, h } = viewSize(this);
    const pw = Math.min(w - 28, 384), ph = Math.min(h - SAFE.top - SAFE.bottom - 32, 690);
    const px = w / 2, top = SAFE.top + (h - SAFE.top - SAFE.bottom - ph) / 2;
    this.L = { pw, ph, px, top, left: px - pw / 2 };
    panel(this, { pw, ph, top, title: '순위표', color: 0xffc94d, icon: 'ui_trophy', headH: 56, titleY: 35 });
    this.tabs = this.add.container(0, 0);
    this.drawTabs();

    this.listY = top + 158;
    this.rowH = Math.min(40, (ph - 158 - 180) / ROWS);
    this.list = this.add.container(0, 0);
    this.msg = txt(this, px, this.listY + this.rowH * ROWS / 2, '', 19, '#9a827c', { wrap: pw - 60 });

    this.foot = this.add.container(0, 0);
    button(this, px, top + ph - 38, pw - 140, 46, '닫기', 0xff8fab, () => this.scene.stop(), 21, () => Sound.play('click'));

    this.page = 0; this.pager = this.add.container(0, 0);
    this.rows = null; this.err = false; this.loading = false;
    this.off = Net.onChange(() => { this.drawFoot(); this.fetchRows(); });
    this.events.once('shutdown', () => this.off());
    this.drawFoot();
    this.fetchRows();
  }

  drawTabs() {
    const { px, top, pw } = this.L, bw = Math.min(120, (pw - 124) / 2), y = top + 130;
    this.tabs.removeAll(true);
    const change = (o) => { Object.assign(this, o); this.page = 0; Sound.play('click'); this.rows = null; this.drawTabs(); this.drawList(); this.fetchRows(true); };
    // 윗줄: 스테이지 다섯 곳
    const sw = (pw - 28) / STAGES.length;
    STAGES.forEach((s, i) => {
      const on = this.stage === s.id, x = px + (i - 2) * sw, y1 = top + 90, g = this.add.graphics();
      g.fillStyle(on ? 0x8ecbff : 0xf1e4d2, 1); g.fillRoundedRect(x - sw / 2 + 2, y1 - 16, sw - 4, 32, 14); g.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.35); g.strokeRoundedRect(x - sw / 2 + 2, y1 - 16, sw - 4, 32, 14);
      this.tabs.add([g, txt(this, x, y1, `${s.id} ${s.short}`, 16, on ? '#ffffff' : '#9a827c', on ? { stroke: INK, st: 4 } : {}),
        this.add.zone(x, y1, sw, 38).setInteractive({ useHandCursor: true }).on('pointerup', () => { if (this.stage !== s.id) change({ stage: s.id }); })]);
    });
    [['normal', '보통'], ['hard', '어려움']].forEach(([m, label], i) => {
      const on = this.mode === m, x = px + (i ? bw / 2 + 4 : -bw / 2 - 4);
      const g = this.add.graphics();
      g.fillStyle(on ? (m === 'hard' ? 0xff6b8b : 0x7bd88f) : 0xf1e4d2, 1); g.fillRoundedRect(x - bw / 2, y - 16, bw, 32, 16);
      g.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.35); g.strokeRoundedRect(x - bw / 2, y - 16, bw, 32, 16);
      const t = txt(this, x, y, label, 17, on ? '#ffffff' : '#9a827c', on ? { stroke: INK, st: 4 } : {});
      const z = this.add.zone(x, y, bw, 40).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => {
        if (this.mode !== m) change({ mode: m });
      });
      this.tabs.add([g, t, z]);
    });
  }

  async fetchRows(force) {
    if (this.loading && !force) return;
    if (Net.state !== 'ready') { this.drawList(); return; }
    this.loading = true;
    const board = boardId(this.mode, this.stage), ticket = (this.ticket = (this.ticket || 0) + 1);
    let rows = null, err = false;
    try { rows = await Net.top(ROWS * PAGES, board); } catch (e) { err = true; }
    if (ticket !== this.ticket) return;          // 그 사이 탭을 바꿨으면 버린다
    this.loading = false;
    this.rows = rows; this.err = err;
    if (this.sys.isActive()) this.drawList();
  }

  // 탭 양옆의 앞쪽·뒤쪽 화살표
  drawPager() {
    const { px, pw, top } = this.L, y = top + 130, n = this.rows && !this.err ? Math.ceil(this.rows.length / ROWS) : 0;
    this.pager.removeAll(true);
    if (n < 2) return;
    for (const d of [-1, 1]) {
      const to = this.page + d, on = to >= 0 && to < n, x = px + d * (pw / 2 - 34), g = this.add.graphics();
      g.fillStyle(on ? 0xffc94d : 0xf1e4d2, 1); g.fillCircle(x, y, 17); g.lineStyle(on ? 3 : 2, INKX, on ? 1 : 0.3); g.strokeCircle(x, y, 17);
      g.fillStyle(INKX, on ? 1 : 0.3); g.fillTriangle(x + d * 8, y, x - d * 4, y - 8, x - d * 4, y + 8);
      this.pager.add(g);
      if (on) this.pager.add(this.add.zone(x, y, 48, 46).setInteractive({ useHandCursor: true }).on('pointerup', () => { this.page = to; Sound.play('click'); this.drawList(); }));
    }
  }

  drawList() {
    const rh = this.rowH;
    this.list.removeAll(true);
    this.page = Math.min(this.page, Math.max(0, Math.ceil((this.rows || []).length / ROWS) - 1));
    this.drawPager();
    let m = '';
    if (Net.state === 'error' || this.err) m = '순위표를 불러오지 못했어요\n인터넷 연결을 확인해 주세요';
    else if (!this.rows) m = '불러오는 중…';
    else if (!this.rows.length) m = '아직 아무 기록이 없어요\n첫 번째 주인공이 되어 봐요!';
    this.msg.setText(m);
    if (m) return;
    let meShown = false;
    const first = this.page * ROWS, rows = this.rows.slice(first, first + ROWS);
    rows.forEach((r, i) => {
      const y = this.listY + i * rh + rh / 2;
      const isMe = Net.isMine(r.uid);
      if (isMe) meShown = true;
      this.row(y, first + i + 1, r, isMe);
    });
    // 이 쪽에 내 기록이 없으면 내 최고 기록을 아래에 보여 준다
    const board = boardId(this.mode, this.stage), myRank = Net.myRank[board], best = Net.myBest[board];
    if (Net.user && !meShown && myRank && best) {
      const y = this.listY + rows.length * rh + rh / 2 + 6;
      const dots = txt(this, this.L.px, y - rh / 2 + 2, '· · ·', 16, '#c9b4ad');
      this.list.add(dots);
      this.row(y + 8, myRank, best, true);
    }
  }

  row(y, n, r, isMe) {
    const { pw, left } = this.L, rh = this.rowH;
    const g = this.add.graphics();
    if (isMe) { g.fillStyle(0xfff0c9, 1); g.fillRoundedRect(left + 14, y - rh / 2 + 2, pw - 28, rh - 4, 12); g.lineStyle(2.5, 0xe8a33d, 1); g.strokeRoundedRect(left + 14, y - rh / 2 + 2, pw - 28, rh - 4, 12); }
    const cx = left + 38;
    if (n <= 3) { g.fillStyle(MEDAL[n - 1], 1); g.fillCircle(cx, y, 14); g.lineStyle(2.5, INKX, 1); g.strokeCircle(cx, y, 14); }
    const parts = [g, txt(this, cx, y, String(n), n <= 3 ? 17 : n < 100 ? 18 : n < 1000 ? 15 : 12, INK)];
    const kills = txt(this, left + pw - 26, y, `${r.kills}마리`, 15, '#9a827c', { ox: 1 });
    const time = txt(this, left + pw - 32 - kills.width, y, fmtTime(r.time), 20, r.time >= CLEAR_TIME ? '#e8557a' : INK, { ox: 1 });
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
      const t = txt(this, px, y + 2, `${Net.user.name} 님으로 참여 중`, 18, INK);
      const out = txt(this, px, y + 30, '로그아웃', 16, '#6b8fb8');
      out.setInteractive({ useHandCursor: true }).on('pointerup', () => { Sound.play('click'); Net.signOut(); });
      this.foot.add([t, out]);
    } else {
      const b = button(this, px, y - 6, pw - 60, 54, 'Google로 로그인', 0x8ecbff, () => this.login(), 22, () => Sound.play('click'));
      const t = txt(this, px, y + 34, '로그인하면 매 판 기록이 순위표에 올라가요', 15, '#9a827c');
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
