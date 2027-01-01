// 하던 판 저장(앱이 꺼져도 이어서 하기)과 끝난 판 정산.
// 저장은 save.data.run 한 칸. 만들고 되살리는 건 game.js의 snapshot()·restore()
import { save } from './ui.js';
import { Prog } from './prog.js';
import { CHARS, CLEAR_TIME, BOARDS, boardId } from './data.js';
import { Net, scoreOf } from './net.js';

const RUN_V = 2;               // 저장 모양. 규칙이 크게 바뀌면 올린다 (옛 모양은 이어서 하지 않고 정산만)
const KEEP = 24 * 3600 * 1000;   // 하루가 지나면 이어서 할 수 없고 정산만 한다

export const RunSave = {
  resuming: false,     // 다음에 시작하는 판이 이어서 하기인지

  get() {
    const r = save.data.run;
    return r && typeof r === 'object' && r.v <= RUN_V && CHARS[r.ch] && r.t > 0 ? r : null;
  },
  canResume() { const r = this.get(); return !!r && r.v === RUN_V && !r.over && Date.now() - r.at < KEEP; },
  write(r) { save.data.run = { v: RUN_V, at: Date.now(), ...r }; save.write(); },
  clear() { if (save.data.run) { save.data.run = null; save.write(); } },
  take() { const r = this.resuming && this.canResume() ? this.get() : null; this.resuming = false; return r; },

  // 이어서 하지 않을 판: 그때까지의 모이와 기록을 준다
  settle() {
    const r = this.get();
    if (!r) { this.clear(); return null; }
    const out = commitRun({ time: Math.min(r.t, CLEAR_TIME), kills: r.kills, level: r.level, won: !!r.won, mode: r.mode, stage: r.stage || 1, bosses: r.bossKills, king: r.kingDown, bonus: r.bonus,
      weapons: r.weapons, passives: r.passives, seen: r.seen });
    if (Net.user) Net.upload(boardId(r.mode, r.stage));
    return out;
  },
};

// 끝난 판 한 번 정산: 모이·해금, 최고 기록, 하던 판 지우기
export function commitRun(run) {
  const d = save.data;
  d.run = null;
  const reward = Prog.finishRun(run);
  const key = BOARDS[boardId(run.mode, run.stage)].best, old = d[key];   // 신기록은 스테이지와 모드마다 따로 센다
  const out = { ...reward, newTime: run.time > (old ? old.time : 0), newKills: run.kills > (old ? old.kills : 0), newBest: false };
  d.bestTime = Math.max(d.bestTime, run.time);
  d.bestKills = Math.max(d.bestKills, run.kills);
  d.bestLevel = Math.max(d.bestLevel, run.level);
  d.plays++; if (run.won) d.clears++;
  Net.queueRun(run, Prog.power());   // 순위표에는 매 판이 올라간다 (로그인 전·오프라인이면 모아 뒀다가)
  // 기기의 최고 판은 스테이지와 모드마다 따로. 그 판을 할 때의 강화 단계도 같이 남긴다
  const best = { time: run.time, kills: run.kills, level: run.level, won: run.won, power: Prog.power() };
  if (!d[key] || scoreOf(best) > scoreOf(d[key])) { d[key] = best; out.newBest = true; }
  save.write();
  return out;
}
