// Firebase(구글 로그인 + Firestore): 순위표와 영구 진행 저장. 게임은 이게 없어도, 오프라인이어도 그대로 돌아간다.
// SDK는 vendor/firebase 에 같이 배포하고, 게임이 뜬 뒤 뒤늦게 불러온다.
// - 순위표: 모드마다 컬렉션 하나(scores, scores_hard), 사람마다 문서 하나에 최고 판만. 점수 = 버틴 초 × 100000 + 처치 수
// - 오류 보고(errors)·판 기록(runs): report.js가 모아 두면 addDoc으로 보낸다 (쓰기만, 읽기는 콘솔에서)
// - 진행: users/{uid} 에 황금 모이·강화·친구들. 기기와 서버 중 earned(받은 모이 합계)가 큰 쪽을 따른다
import { save } from './ui.js';
import { CLEAR_TIME, TUNE } from './data.js';
import { Prog } from './prog.js';
import { Report } from './report.js';
import { Account } from './account.js';

const CONFIG = {
  apiKey: 'AIzaSyBHHDZS6syd1KQkp6KvXol58fwqh2S1Pmc',
  authDomain: 'ai-game-studio-5d7d6.firebaseapp.com',
  projectId: 'ai-game-studio-5d7d6',
  storageBucket: 'ai-game-studio-5d7d6.firebasestorage.app',
  messagingSenderId: '576132326345',
  appId: '1:576132326345:web:7784b03cac007fd61bbe18',
};
// App Check(reCAPTCHA v3) 사이트 키. 비어 있으면 App Check 없이 동작한다
const APP_CHECK_KEY = '';
const V = '../vendor/firebase/';
export const COL = { normal: 'scores', hard: 'scores_hard' };
const BEST = { normal: 'bestRun', hard: 'bestRunHard' };
export const scoreOf = (run) => Math.floor(Math.min(run.time, CLEAR_TIME)) * 100000 + Math.min(run.kills, 99999);
const shortName = (s) => [...String(s || '').trim()].slice(0, 10).join('') || '삐약이';
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(+v || 0)));

let A = null, F = null, auth = null, db = null;
const listeners = new Set();

// ---------- 시험용 가짜 서버 (?debug&fakenet) ----------
function fakeBackend() {
  const store = { scores: new Map(), scores_hard: new Map(), users: new Map(), runs: [], errors: [] };
  const seed = (col, uid, d) => store[col].set(uid, { ...d, score: scoreOf(d) });
  seed('scores', 'f1', { name: '노랑 삐약이', time: 300, kills: 2100, level: 31, won: true, power: 27 });
  seed('scores', 'f2', { name: '민트초코', time: 244.2, kills: 1500, level: 24, won: false, power: 8 });
  seed('scores', 'f3', { name: 'Kim', time: 150.5, kills: 802, level: 17, won: false, power: 0 });
  seed('scores_hard', 'f1', { name: '노랑 삐약이', time: 201, kills: 1200, level: 22, won: false, power: 27 });
  let user = null;
  return {
    store,
    signIn: async () => { user = { uid: 'me', name: shortName('테스트 사용자 이름이 길어요') }; return user; },
    signOut: async () => { user = null; },
    get: async (col, uid) => (store[col].has(uid) ? { ...store[col].get(uid) } : null),
    set: async (col, uid, d) => { store[col].set(uid, JSON.parse(JSON.stringify(d))); },
    top: async (col, n) => [...store[col].entries()].map(([uid, d]) => ({ uid, ...d })).sort((a, b) => b.score - a.score).slice(0, n),
    add: async (col, d) => { store[col].push(JSON.parse(JSON.stringify(d))); },
    above: async (col, score) => [...store[col].values()].filter((d) => d.score > score).length,
  };
}

export const Net = {
  state: 'off',          // off → loading → ready | error
  user: null,            // { uid, name }
  myRank: {},            // 모드별로 마지막으로 알게 된 내 순위
  fake: null,

  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit() { listeners.forEach((fn) => { try { fn(this); } catch (e) { /* 무시 */ } }); },

  async init() {
    if (this.state !== 'off') return;
    Prog.onSave = () => this.saveProgressSoon();
    const q = new URLSearchParams(location.search);
    if (q.has('debug') && q.has('fakenet')) { this.fake = fakeBackend(); this.state = 'ready'; Report.setSender((c, d) => this.addDoc(c, d)); this.emit(); return; }
    this.state = 'loading';
    try {
      const [app, au, fs, rc, ac] = await Promise.all([
        import(V + 'firebase-app.js'), import(V + 'firebase-auth.js'), import(V + 'firebase-firestore-lite.js'),
        import(V + 'firebase-remote-config.js'), APP_CHECK_KEY ? import(V + 'firebase-app-check.js') : null,
      ]);
      A = au; F = fs;
      const fb = app.initializeApp(CONFIG);
      // 우리 게임 페이지에서 온 요청이라는 증표 (다른 서비스보다 먼저 켠다)
      if (ac) { try { ac.initializeAppCheck(fb, { provider: new ac.ReCaptchaV3Provider(APP_CHECK_KEY), isTokenAutoRefreshEnabled: true }); } catch (e) { console.warn('App Check', e); } }
      this.remoteConfig(rc, fb);
      auth = au.getAuth(fb);
      db = fs.getFirestore(fb);
      au.getRedirectResult(auth).catch(() => {});
      au.onAuthStateChanged(auth, (u) => {
        this.user = u ? { uid: u.uid, name: shortName(u.displayName) } : null;
        this.onLogin();
      });
      this.state = 'ready';
      Report.setSender((c, d) => this.addDoc(c, d));   // 모아 둔 오류·판 기록 보내기
    } catch (e) {
      console.warn('순위표를 불러오지 못했어요', e);
      this.state = 'error';
    }
    this.emit();
  },

  // 서버 밸런스 값: 지난번에 받아 둔 값을 먼저 쓰고, 새 값을 받으면 다음 판부터 적용
  async remoteConfig(rc, fb) {
    try {
      const r = rc.getRemoteConfig(fb);
      r.settings.minimumFetchIntervalMillis = 30 * 60 * 1000;
      r.defaultConfig = { ...TUNE };
      const apply = () => {
        for (const k in TUNE) {
          const v = rc.getValue(r, k);
          if (v.getSource() === 'static') continue;
          if (typeof TUNE[k] === 'number') { const n = v.asNumber(); if (Number.isFinite(n) && n >= 0.1 && n <= 10) TUNE[k] = n; }
          else TUNE[k] = v.asString().slice(0, 40);
        }
        this.emit();
      };
      await rc.activate(r); apply();
      await rc.fetchAndActivate(r); apply();
    } catch (e) { console.warn('Remote Config를 받지 못했어요', e); }
  },

  // 로그인(또는 앱을 다시 열었을 때): 진행을 맞추고 두 모드의 최고 판을 올린다
  async onLogin() {
    this.myRank = {};
    this.emit();
    if (!this.user) return;
    if (!await this.claim(this.user.uid)) return;
    this.emit();
    await this.syncProgress();
    await this.upload('normal');
    await this.upload('hard');
  },

  // 기기 기록을 이 계정의 것으로 맞춘다. 다른 사람 기록이면 넣어 두고 이 계정 것을 꺼낸다 (account.js)
  async claim(uid) {
    const o = Account.owner(uid);
    if (o === uid) return true;
    if (Account.has(uid) || o) { Account.switchTo(uid); return true; }
    // 로그인 안 하고 하던 기록: 이 계정이 처음이면 그대로 이어받는다.
    // 누가 로그아웃한 뒤의 기록('')인데 이 계정에 서버 진행이 있으면 섞지 않는다
    if (o === '') {
      let cloud;
      try { cloud = await this.getDoc('users', uid); } catch (e) { console.warn('진행을 확인하지 못했어요', e); return false; }
      if (!this.user || this.user.uid !== uid) return false;
      if (cloud) { Account.switchTo(uid); return true; }
    }
    Account.adopt(uid);
    return true;
  },
  mine() { return !!this.user && save.data.owner === this.user.uid; },

  // 버튼을 누른 그 순간에 바로 불러야 팝업이 막히지 않는다 (await 뒤에 부르면 사파리가 막음)
  signIn() {
    if (this.fake) return this.fake.signIn().then((u) => { this.user = u; return this.onLogin(); });
    if (!auth) return Promise.reject(new Error('not-ready'));
    const provider = new A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return A.signInWithPopup(auth, provider).catch((e) => {
      // 팝업이 안 되는 곳(일부 홈 화면 앱)에서는 페이지를 넘겨서 로그인한다
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) return A.signInWithRedirect(auth, provider);
      throw e;
    });
  },

  // 로그아웃: 진행을 서버에 올리고(늦으면 기다리지 않음) 기기에서는 따로 넣어 둔다
  async signOut() {
    clearTimeout(this.saveT);
    await Promise.race([this.saveProgress(), new Promise((r) => setTimeout(r, 2500))]);
    if (this.fake) await this.fake.signOut();
    else if (auth) await A.signOut(auth);
    if (save.data.owner) Account.switchTo('');
    this.user = null; this.myRank = {};
    this.emit();
  },

  // ---------- 순위표 ----------
  // 이 기기의 그 모드 최고 판을 올린다. 서버에 더 좋은 기록이 있으면 이름·강화만 맞춘다. 실패하면 다음에 다시
  async upload(mode = 'normal') {
    const run = save.data[BEST[mode]];
    if (!this.mine() || !run || !(run.time > 0)) return null;
    const uid = this.user.uid, col = COL[mode], score = scoreOf(run);
    const sentKey = uid + ':' + mode, sent = save.data.sent || {};
    try {
      if (sent[sentKey] !== score) {
        const cur = await this.getDoc(col, uid);
        const mine = {
          time: Math.round(Math.min(run.time, CLEAR_TIME) * 10) / 10, kills: int(run.kills, 99999),
          level: Math.max(1, int(run.level, 999)), won: !!run.won, power: int(run.power, 50),
        };
        const best = cur && cur.score >= scoreOf(mine) ? { time: cur.time, kills: cur.kills, level: cur.level, won: cur.won, power: int(cur.power, 50) } : mine;
        if (!cur || scoreOf(best) > cur.score || cur.name !== this.user.name || cur.power === undefined) {
          await this.setDoc(col, uid, { name: this.user.name, ...best, score: scoreOf(best) });
        }
        save.data.sent = { ...sent, [sentKey]: score }; save.write();
      }
      const cur = await this.getDoc(col, uid);
      this.myRank = { ...this.myRank, [mode]: (await this.countAbove(col, cur ? cur.score : score)) + 1 };
      this.emit();
      return this.myRank[mode];
    } catch (e) {
      console.warn('기록을 올리지 못했어요', e);
      return null;
    }
  },

  async top(n = 10, mode = 'normal') {
    if (this.fake) return this.fake.top(COL[mode], n);
    if (!db) throw new Error('not-ready');
    const s = await F.getDocs(F.query(F.collection(db, COL[mode]), F.orderBy('score', 'desc'), F.limit(n)));
    return s.docs.map((d) => ({ uid: d.id, ...d.data() }));
  },

  // ---------- 영구 진행 ----------
  async syncProgress() {
    if (!this.mine()) return;
    try {
      const uid = this.user.uid, cloud = await this.getDoc('users', uid);
      if (!this.mine() || this.user.uid !== uid) return;
      // 서버가 더 진행됨 → 받아오기. 받은 합계가 같으면 더 쓴 쪽(남은 모이가 적은 쪽)이 나중 것이다
      const ce = cloud ? cloud.earned || 0 : 0;
      if (cloud && (ce > Prog.d.earned || (ce === Prog.d.earned && (cloud.coins || 0) < Prog.d.coins))) {
        Prog.take(cloud); this.emit();
        if (JSON.stringify(this.progDoc()) !== JSON.stringify(this.progDoc(cloud))) await this.saveProgress();
      } else if (!cloud || Prog.d.earned > (cloud.earned || 0) || JSON.stringify(this.progDoc()) !== JSON.stringify(this.progDoc(cloud))) await this.saveProgress();
    } catch (e) { console.warn('진행을 맞추지 못했어요', e); }
  },
  progDoc(p = Prog.d) {
    const d = { coins: p.coins, earned: p.earned, upg: { ...p.upg }, chars: [...p.chars], char: p.char, hard: !!p.hard, mode: p.mode, stats: { ...p.stats }, dex: { ...p.dex }, ach: [...(p.ach || [])] };
    return d;
  },
  async saveProgress() {
    if (!this.mine()) return;
    try { await this.setDoc('users', this.user.uid, this.progDoc()); } catch (e) { console.warn('진행을 저장하지 못했어요', e); }
  },
  saveProgressSoon() {
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => this.saveProgress(), 1200);
  },

  // ---------- 바탕 ----------
  async getDoc(col, uid) {
    if (this.fake) return this.fake.get(col, uid);
    const s = await F.getDoc(F.doc(db, col, uid));
    return s.exists() ? s.data() : null;
  },
  async setDoc(col, uid, d) {
    if (this.fake) return this.fake.set(col, uid, d);
    return F.setDoc(F.doc(db, col, uid), { ...d, updated: F.serverTimestamp() });
  },
  // 새 문서 하나 (오류 보고·판 기록). 로그인했으면 uid를 같이 남긴다
  async addDoc(col, d) {
    const doc = { ...d, uid: this.user ? this.user.uid : '' };
    if (this.fake) return this.fake.add(col, doc);
    return F.addDoc(F.collection(db, col), { ...doc, created: F.serverTimestamp() });
  },
  async countAbove(col, score) {
    if (this.fake) return this.fake.above(col, score);
    const s = await F.getCount(F.query(F.collection(db, col), F.where('score', '>', score)));
    return s.data().count;
  },
};
