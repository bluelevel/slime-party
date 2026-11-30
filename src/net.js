// 순위표: Firebase(구글 로그인 + Firestore). 게임은 이게 없어도, 오프라인이어도 그대로 돌아간다.
// SDK는 vendor/firebase 에 같이 배포하고, 게임이 뜬 뒤 뒤늦게 불러온다.
// 기록은 scores/{uid} 문서 하나에 그 사람의 최고 판만 둔다. 점수 = 버틴 초 × 100000 + 처치 수
import { save } from './ui.js';
import { CLEAR_TIME } from './data.js';

const CONFIG = {
  apiKey: 'AIzaSyBHHDZS6syd1KQkp6KvXol58fwqh2S1Pmc',
  authDomain: 'ai-game-studio-5d7d6.firebaseapp.com',
  projectId: 'ai-game-studio-5d7d6',
  storageBucket: 'ai-game-studio-5d7d6.firebasestorage.app',
  messagingSenderId: '576132326345',
  appId: '1:576132326345:web:7784b03cac007fd61bbe18',
};
const V = '../vendor/firebase/';
export const scoreOf = (run) => Math.floor(Math.min(run.time, CLEAR_TIME)) * 100000 + Math.min(run.kills, 99999);
const shortName = (s) => [...String(s || '').trim()].slice(0, 10).join('') || '삐약이';

let A = null, F = null, auth = null, db = null;
const listeners = new Set();

// ---------- 시험용 가짜 서버 (?debug&fakenet) ----------
function fakeBackend() {
  const docs = new Map([
    ['f1', { name: '노랑 삐약이', time: 300, kills: 2100, level: 31, won: true }],
    ['f2', { name: '민트초코', time: 244.2, kills: 1500, level: 24, won: false }],
    ['f3', { name: 'Kim', time: 150.5, kills: 802, level: 17, won: false }],
  ]);
  for (const d of docs.values()) d.score = scoreOf(d);
  let user = null;
  return {
    signIn: async () => { user = { uid: 'me', name: shortName('테스트 사용자 이름이 길어요') }; return user; },
    signOut: async () => { user = null; },
    get user() { return user; },
    get: async (uid) => docs.get(uid) || null,
    set: async (uid, d) => { docs.set(uid, { ...d }); },
    top: async (n) => [...docs.entries()].map(([uid, d]) => ({ uid, ...d })).sort((a, b) => b.score - a.score).slice(0, n),
    above: async (score) => [...docs.values()].filter((d) => d.score > score).length,
  };
}

export const Net = {
  state: 'off',          // off → loading → ready | error
  user: null,            // { uid, name }
  myRank: null,          // 마지막으로 알게 된 내 순위
  fake: null,

  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit() { listeners.forEach((fn) => { try { fn(this); } catch (e) { /* 무시 */ } }); },

  async init() {
    if (this.state !== 'off') return;
    const q = new URLSearchParams(location.search);
    if (q.has('debug') && q.has('fakenet')) { this.fake = fakeBackend(); this.state = 'ready'; this.emit(); return; }
    this.state = 'loading';
    try {
      const [app, au, fs] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js'), import(V + 'firebase-firestore-lite.js')]);
      A = au; F = fs;
      const fb = app.initializeApp(CONFIG);
      auth = au.getAuth(fb);
      db = fs.getFirestore(fb);
      au.getRedirectResult(auth).catch(() => {});
      au.onAuthStateChanged(auth, (u) => {
        this.user = u ? { uid: u.uid, name: shortName(u.displayName) } : null;
        this.myRank = null;
        this.emit();
        if (u) this.upload();
      });
      this.state = 'ready';
    } catch (e) {
      console.warn('순위표를 불러오지 못했어요', e);
      this.state = 'error';
    }
    this.emit();
  },

  // 버튼을 누른 그 순간에 바로 불러야 팝업이 막히지 않는다 (await 뒤에 부르면 사파리가 막음)
  signIn() {
    if (this.fake) return this.fake.signIn().then((u) => { this.user = u; this.emit(); return this.upload(); });
    if (!auth) return Promise.reject(new Error('not-ready'));
    const provider = new A.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return A.signInWithPopup(auth, provider).catch((e) => {
      // 팝업이 안 되는 곳(일부 홈 화면 앱)에서는 페이지를 넘겨서 로그인한다
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) return A.signInWithRedirect(auth, provider);
      throw e;
    });
  },

  signOut() {
    if (this.fake) { this.fake.signOut(); this.user = null; this.emit(); return Promise.resolve(); }
    return auth ? A.signOut(auth) : Promise.resolve();
  },

  // 이 기기의 최고 판을 올린다. 서버에 더 좋은 기록이 있으면 그대로 둔다. 실패하면 다음에 다시 시도
  async upload() {
    const run = save.data.bestRun;
    if (!this.user || !run || !(run.time > 0)) return null;
    const uid = this.user.uid, score = scoreOf(run);
    const sent = save.data.sent || {};
    try {
      if (sent[uid] !== score) {
        const cur = await this.getDoc(uid);
        if (!cur || score > cur.score || cur.name !== this.user.name) {
          const best = cur && cur.score >= score ? cur : { time: Math.round(Math.min(run.time, CLEAR_TIME) * 10) / 10, kills: Math.min(99999, Math.floor(run.kills)), level: Math.floor(run.level), won: !!run.won };
          await this.setDoc(uid, { name: this.user.name, time: best.time, kills: best.kills, level: best.level, won: best.won, score: scoreOf(best) });
        }
        save.data.sent = { ...sent, [uid]: score }; save.write();
      }
      this.myRank = (await this.countAbove(Math.max(score, (await this.getDoc(uid) || {}).score || 0))) + 1;
      this.emit();
      return this.myRank;
    } catch (e) {
      console.warn('기록을 올리지 못했어요', e);
      return null;
    }
  },

  async getDoc(uid) {
    if (this.fake) return this.fake.get(uid);
    const s = await F.getDoc(F.doc(db, 'scores', uid));
    return s.exists() ? s.data() : null;
  },
  async setDoc(uid, d) {
    if (this.fake) return this.fake.set(uid, d);
    return F.setDoc(F.doc(db, 'scores', uid), { ...d, updated: F.serverTimestamp() });
  },
  async countAbove(score) {
    if (this.fake) return this.fake.above(score);
    const s = await F.getCount(F.query(F.collection(db, 'scores'), F.where('score', '>', score)));
    return s.data().count;
  },
  async top(n = 10) {
    if (this.fake) return this.fake.top(n);
    if (!db) throw new Error('not-ready');
    const s = await F.getDocs(F.query(F.collection(db, 'scores'), F.orderBy('score', 'desc'), F.limit(n)));
    return s.docs.map((d) => ({ uid: d.id, ...d.data() }));
  },
};
