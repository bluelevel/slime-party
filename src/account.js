// 계정마다 기록을 따로 둔다: 한 폰에서 여러 사람이 로그인해도 진행·최고 기록이 섞이지 않게.
// save.data에는 지금 쓰는 사람의 것만 두고, 나머지는 save.data.accounts[uid]에 넣어 둔다 ('' = 로그인 안 함)
import { save } from './ui.js';
import { Prog } from './prog.js';
import { BOARDS } from './data.js';

const EMPTY = { prog: null, ...Object.fromEntries(Object.values(BOARDS).map((b) => [b.best, null])), bestTime: 0, bestKills: 0, bestLevel: 0, plays: 0, clears: 0, run: null, rankQ: null };

export const Account = {
  rev: 0,   // 사람이 바뀔 때마다 1 오른다 (화면이 다시 그릴지 판단)

  // 지금 기기 기록의 주인. undefined = 아직 한 번도 로그인·로그아웃으로 나눈 적 없음
  owner(uid) {
    const d = save.data;
    if (d.owner !== undefined) return d.owner;
    // 예전 버전 저장: 기록을 올린 적 있는 계정이 주인이다
    const sent = [...new Set(Object.keys(d.sent || {}).map((k) => k.replace(/:(normal|hard)$/, '')))];
    return !sent.length || sent.includes(uid) ? undefined : sent[sent.length - 1];
  },
  has(uid) { return !!(save.data.accounts && save.data.accounts[uid]); },

  // 지금 것을 넣어 두고 uid의 것을 꺼낸다 (없으면 처음부터)
  switchTo(uid, from = this.owner(uid) || '') {
    const d = save.data, all = { ...d.accounts }, now = {};
    for (const k in EMPTY) now[k] = d[k];
    all[from] = now;
    Object.assign(d, EMPTY, all[uid]);
    delete all[uid];
    d.accounts = all; d.owner = uid;
    Prog.load(); save.write(); this.rev++;
  },
  // 지금 기기 기록을 그대로 uid의 것으로 한다 (처음 로그인)
  adopt(uid) { save.data.owner = uid; save.write(); },
};
