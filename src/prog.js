// 영구 진행: 황금 모이, 강화 단계, 해금한 친구들, 어려움 모드, 누적 기록.
// 기기에는 save.data.prog 로, 로그인하면 Firebase users/{uid} 에도 저장한다 (net.js가 동기화).
import { save } from './ui.js';
import { UPGRADES, CHARS, DEX, ACHS, STAGES, UNLOCK_TIME, stageOf, upgradeCost, coinReward } from './data.js';

const fresh = () => ({
  coins: 0, earned: 0,                       // earned: 지금까지 받은 모이 합계 (어느 저장이 더 진행됐는지 비교할 때 씀)
  upg: {}, chars: ['chick'], char: 'chick',
  hard: false, mode: 'normal',
  stage: 1, open: 1,                         // 고른 스테이지, 열린 스테이지 수
  stats: { plays: 0, kills: 0, bosses: 0, clears: 0 },
  dex: {}, ach: [],                          // 도감(물리친 수·진화한 수), 받은 업적
});

// 저장된 값을 믿을 수 있는 모양으로 다듬는다 (오래된 저장, 서버에서 온 값 모두)
function clean(p) {
  const d = fresh();
  if (!p || typeof p !== 'object') return d;
  const int = (v, max = 1e7) => Math.max(0, Math.min(max, Math.floor(+v || 0)));
  d.coins = int(p.coins); d.earned = Math.max(int(p.earned), d.coins);
  for (const id in UPGRADES) { const lv = int(p.upg && p.upg[id], UPGRADES[id].max); if (lv) d.upg[id] = lv; }
  d.chars = ['chick', ...(Array.isArray(p.chars) ? p.chars.filter((c) => CHARS[c] && c !== 'chick') : [])];
  d.char = d.chars.includes(p.char) ? p.char : 'chick';
  d.hard = !!p.hard;
  d.mode = d.hard && p.mode === 'hard' ? 'hard' : 'normal';
  const clears = int(p.stats && p.stats.clears);
  d.open = Math.max(1, Math.min(STAGES.length, int(p.open) || (clears ? 2 : 1)));   // 20 버전까지의 저장에는 없다: 클리어했으면 2까지
  d.stage = Math.max(1, Math.min(d.open, int(p.stage) || 1));
  for (const k in d.stats) d.stats[k] = int(p.stats && p.stats[k]);
  for (const x of DEX) { const n = int(p.dex && p.dex[x.id]); if (n) d.dex[x.id] = n; }
  if (Array.isArray(p.ach)) d.ach = ACHS.map((a) => a.id).filter((id) => p.ach.includes(id));
  return d;
}

export const Prog = {
  get d() { return save.data.prog; },
  onSave: null,           // main.js가 Firebase 저장을 연결한다

  load() {
    const old = save.data.prog, d = save.data.prog = clean(old);
    if (!(old && old.open) && save.data.bestTime >= UNLOCK_TIME) d.open = Math.max(d.open, 2);   // 예전에 이미 5분을 버틴 사람
  },
  replace(p) { save.data.prog = clean(p); save.write(); },
  // 서버 진행을 받아오되 도감·업적·열린 스테이지는 양쪽을 합친다 (옛 버전이 저장한 진행에는 없어서 지워지지 않게)
  take(p) {
    const old = this.d, d = clean(p);
    for (const k in old.dex) d.dex[k] = Math.max(d.dex[k] || 0, old.dex[k]);
    d.ach = ACHS.map((a) => a.id).filter((id) => d.ach.includes(id) || old.ach.includes(id));
    d.open = Math.max(d.open, old.open || 1);
    save.data.prog = d; save.write();
  },
  commit() { save.write(); if (this.onSave) this.onSave(); },

  lv(id) { return this.d.upg[id] || 0; },
  // 강화 단계 합계 (순위표에 같이 보여줌)
  power() { let s = 0; for (const id in UPGRADES) s += this.lv(id); return s; },
  maxPower() { let s = 0; for (const id in UPGRADES) s += UPGRADES[id].max; return s; },
  cost(id) { return this.lv(id) >= UPGRADES[id].max ? null : upgradeCost(id, this.lv(id)); },

  buy(id) {
    const c = this.cost(id);
    if (c === null || this.d.coins < c) return false;
    this.d.coins -= c;
    this.d.upg[id] = this.lv(id) + 1;
    this.commit();
    return true;
  },

  setChar(id) { if (this.d.chars.includes(id)) { this.d.char = id; this.commit(); } },
  setMode(m) { if (m === 'normal' || this.d.hard) { this.d.mode = m; this.commit(); } },

  setStage(n) { if (n >= 1 && n <= this.d.open && n !== this.d.stage) { this.d.stage = n; this.commit(); } },

  // 판이 끝나면: 모이 지급, 누적 기록, 새로 열린 것 목록
  finishRun(run) {
    const d = this.d, coins = coinReward(run);
    d.coins += coins; d.earned += coins;
    d.stats.plays++; d.stats.kills += run.kills; d.stats.bosses += run.bosses || 0;
    if (run.won) d.stats.clears++;
    const unlocked = [];
    for (const id in CHARS) {
      const need = CHARS[id].need;
      if (!need || d.chars.includes(id)) continue;
      if ((need.boss && d.stats.bosses >= need.boss) || (need.kills && d.stats.kills >= need.kills)) {
        d.chars.push(id); unlocked.push(`새 친구 ${CHARS[id].name}가 둥지에 왔어요!`);   // 이름이 모두 받침 없이 끝난다
      }
    }
    if ((run.stage || 1) === d.open && d.open < STAGES.length && run.time >= UNLOCK_TIME) { d.open++; unlocked.push(`새 스테이지 '${stageOf(d.open).name}' 열림!`); }
    if (run.won && !d.hard) { d.hard = true; unlocked.push('어려움 모드가 열렸어요!'); }
    for (const x of DEX) { const n = Math.floor((run.seen && run.seen[x.id]) || 0); if (n) d.dex[x.id] = (d.dex[x.id] || 0) + n; }
    const achs = ACHS.filter((a) => !d.ach.includes(a.id) && a.now(d, run) >= a.goal);
    const achCoins = achs.reduce((n, a) => n + a.coins, 0);
    achs.forEach((a) => d.ach.push(a.id));
    d.coins += achCoins; d.earned += achCoins;
    this.commit();
    return { coins, unlocked, achs: achs.map((a) => a.name), achCoins };
  },
};
