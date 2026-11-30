// 영구 진행: 황금 모이, 강화 단계, 해금한 친구들, 어려움 모드, 누적 기록.
// 기기에는 save.data.prog 로, 로그인하면 Firebase users/{uid} 에도 저장한다 (net.js가 동기화).
import { save } from './ui.js';
import { UPGRADES, CHARS, upgradeCost, coinReward } from './data.js';

const fresh = () => ({
  coins: 0, earned: 0,                       // earned: 지금까지 받은 모이 합계 (어느 저장이 더 진행됐는지 비교할 때 씀)
  upg: {}, chars: ['chick'], char: 'chick',
  hard: false, mode: 'normal',
  stats: { plays: 0, kills: 0, bosses: 0, clears: 0 },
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
  for (const k in d.stats) d.stats[k] = int(p.stats && p.stats[k]);
  return d;
}

export const Prog = {
  get d() { return save.data.prog; },
  onSave: null,           // main.js가 Firebase 저장을 연결한다

  load() { save.data.prog = clean(save.data.prog); },
  replace(p) { save.data.prog = clean(p); save.write(); },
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
    if (run.won && !d.hard) { d.hard = true; unlocked.push('어려움 모드가 열렸어요!'); }
    this.commit();
    return { coins, unlocked };
  },
};
