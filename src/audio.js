// 효과음과 배경음을 Web Audio로 직접 합성한다 (소리 파일 없음).
// iOS 사파리는 첫 터치 안에서 AudioContext를 깨워야 소리가 난다.

let ctx = null, master, sfxBus, musicBus, noiseBuf;
const MUSIC_VOL = [0, 0.08, 0.16], SFX_VOL = [0, 0.27, 0.55];   // 끔·작게·보통
let vol = { music: 2, sfx: 2 };
const last = {};
let gemStep = 0, gemT = 0;

function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_VOL[vol.sfx]; sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = MUSIC_VOL[vol.music]; musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function tone(type, f0, f1, dur, vol, delay = 0, bus = sfxBus) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, freq, vol, delay = 0, type = 'lowpass', bus = sfxBus) {
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus);
  s.start(t); s.stop(t + dur + 0.02);
}

const PENTA = [0, 2, 4, 7, 9];
const hz = (semi) => 523.25 * Math.pow(2, semi / 12);

const SFX = {
  shoot: () => tone('sine', 1300, 700, 0.07, 0.07),
  hit: () => noise(0.05, 2400, 0.12, 0, 'bandpass'),
  pop: () => { tone('sine', 380, 1150, 0.09, 0.16); tone('triangle', 760, 1500, 0.06, 0.05, 0.02); },
  gem: () => {
    const now = performance.now();
    gemStep = now - gemT < 500 ? Math.min(gemStep + 1, 14) : 0; gemT = now;
    const semi = PENTA[gemStep % 5] + 12 * Math.floor(gemStep / 5);
    tone('triangle', hz(semi), hz(semi), 0.09, 0.1);
  },
  levelup: () => [0, 4, 7, 12, 16].forEach((s, i) => tone('triangle', hz(s), hz(s), 0.16, 0.14, i * 0.07)),
  evolve: () => [0, 7, 12, 16, 19, 24].forEach((s, i) => { tone('triangle', hz(s), hz(s), 0.28, 0.13, i * 0.08); tone('sine', hz(s + 12), hz(s + 12), 0.2, 0.05, i * 0.08 + 0.04); }),
  pick: () => { tone('sine', 660, 1320, 0.12, 0.16); tone('triangle', hz(12), hz(12), 0.2, 0.1, 0.08); },
  hurt: () => { tone('square', 320, 90, 0.2, 0.08); noise(0.1, 900, 0.12); },
  boom: () => { noise(0.35, 900, 0.3); tone('sine', 140, 45, 0.3, 0.25); },
  zap: () => { noise(0.16, 3200, 0.16, 0, 'highpass'); tone('square', 900, 110, 0.14, 0.05); },
  warn: () => [0, 1, 2].forEach((i) => { tone('square', 880, 880, 0.12, 0.06, i * 0.3); tone('square', 660, 660, 0.12, 0.06, i * 0.3 + 0.15); }),
  jump: () => tone('sine', 200, 600, 0.35, 0.12),
  thud: () => { tone('sine', 110, 32, 0.45, 0.45); noise(0.3, 500, 0.35); },
  bossdown: () => { noise(0.6, 1200, 0.3); [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone('triangle', hz(s), hz(s), 0.18, 0.13, 0.1 + i * 0.08)); },
  roar: () => { tone('sawtooth', 90, 55, 0.7, 0.16); tone('square', 180, 70, 0.5, 0.06, 0.05); noise(0.5, 400, 0.3); },
  heal: () => [7, 12, 16].forEach((s, i) => tone('sine', hz(s), hz(s), 0.14, 0.12, i * 0.06)),
  click: () => tone('sine', 700, 950, 0.05, 0.12),
  clear: () => [0, 4, 7, 12, 9, 12, 16, 19, 24].forEach((s, i) => tone('triangle', hz(s), hz(s), 0.25, 0.14, i * 0.11)),
  over: () => [7, 4, 0, -5].forEach((s, i) => tone('triangle', hz(s), hz(s) * 0.97, 0.3, 0.13, i * 0.18)),
};
const GAP = { hit: 40, pop: 35, shoot: 60, gem: 30, boom: 80, zap: 70, jump: 60, pick: 40 };

// 배경음: 분위기(mood)마다 곡이 다르다. chords는 마디마다 화음, mel은 8분음표 멜로디(-99 쉼)
const _ = -99;
const SONGS = {
  // 평소: 통통 튀는 C - Am - F - G, 두 번째 절은 Am - F - C - G
  play: { bpm: 116, drum: 0.5, bass: 'triangle', lead: 'triangle',
    chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0], [0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7]],
    mel: [7, _, 9, 7, 4, _, 2, 4, 4, _, 0, 2, 4, 2, 0, _, 0, _, 4, 0, 5, 4, 2, 0, 2, _, 4, 7, 9, 7, 4, _,
      7, _, 9, 7, 4, _, 2, 4, 4, _, 0, 2, 4, 2, 0, _, 0, _, 4, 0, 5, 4, 2, 0, 2, 4, 7, _, 7, _, _, _,
      12, _, 9, _, 7, 9, 4, _, 9, _, 5, _, 4, 5, 0, _, 7, 4, 7, 12, _, 9, 7, 4, 2, _, 4, 2, 7, _, _, _,
      12, _, 9, _, 7, 9, 4, _, 9, 7, 5, 4, 5, _, 0, _, 2, 4, 7, 2, 4, 7, 11, _, 12, _, 7, _, 12, _, _, _] },
  // 2 바닷가: 느긋한 휘파람
  play2: { bpm: 108, drum: 0.45, bass: 'triangle', lead: 'sine', lv: 0.34,
    chords: [[0, 4, 7], [-7, -3, 0], [-5, -1, 2], [0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [0, 4, 7]],
    mel: [7, _, _, 4, _, 7, 9, _, 12, _, _, 9, _, 7, 5, _, 7, _, _, 2, _, 5, 7, _, 4, _, _, _, 7, 9, 11, _,
      12, _, _, 9, _, 12, 14, _, 12, _, 9, _, 5, _, 9, _, 7, _, _, 11, _, 9, 7, _, 12, _, _, 7, 12, _, _, _] },
  // 3 눈꽃: 오르골
  play3: { bpm: 104, drum: 0.25, bass: 'sine', lead: 'triangle', up: 5, lv: 0.17,
    chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-8, -5, -1], [-7, -3, 0], [0, 4, 7], [-7, -3, 0], [-5, -1, 2]],
    mel: [12, 7, 4, 7, 12, 7, 4, 7, 11, 7, 2, 7, 11, 7, 14, 11, 12, 9, 4, 9, 12, 9, 16, 12, 11, 7, 4, 7, 11, _, 7, _,
      9, 5, 0, 5, 9, 5, 12, 9, 7, 4, 0, 4, 7, _, 12, _, 9, 5, 9, 12, 14, 12, 9, 5, 7, 11, 14, 11, 7, _, _, _] },
  // 4 유령의 집: 살금살금 단조
  play4: { bpm: 100, drum: 0.4, bass: 'triangle', lead: 'triangle',
    chords: [[-3, 0, 4], [-3, 0, 4], [-10, -7, -3], [-8, -4, -1], [-3, 0, 4], [-7, -3, 0], [-8, -4, -1], [-3, 0, 4]],
    mel: [9, _, 4, _, 9, _, 8, 9, 12, _, 9, _, 4, _, _, _, 5, _, 2, _, 5, _, 4, 5, 8, _, 4, _, _, _, _, _,
      9, _, 12, _, 11, _, 9, 8, 9, _, 5, _, 0, _, _, _, 4, 5, 8, _, 11, _, 8, _, 9, _, _, 4, 9, _, _, _] },
  // 5 우주: 반짝반짝 전자 소리
  play5: { bpm: 126, drum: 0.55, bass: 'triangle', lead: 'square', lv: 0.06,
    chords: [[0, 4, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2], [0, 4, 7], [-2, 2, 5], [-7, -3, 0], [-5, -1, 2]],
    mel: [0, 7, 12, 7, 16, 12, 7, 12, -2, 5, 10, 5, 14, 10, 5, 10, -4, 3, 8, 3, 12, 8, 3, 8, -5, 2, 7, 2, 11, 7, 14, _,
      12, _, 16, _, 19, _, 16, 12, 10, _, 14, _, 17, _, 14, _, 9, _, 12, _, 17, 16, 12, 9, 7, _, 11, _, 14, _, _, _] },
  // 보스: 빠르고 둥둥거리는 Am - F - G - Em
  boss: { bpm: 144, drum: 1, bass: 'sawtooth', lead: 'square', drive: true,
    chords: [[-3, 0, 4], [-7, -3, 0], [-5, -1, 2], [-8, -5, -1]],
    mel: [9, _, 9, 12, _, 9, 7, 9, 5, _, 5, 9, _, 5, 4, 5, 7, _, 7, 11, _, 7, 5, 7, 4, _, 8, _, 11, _, 8, 4] },
};
SONGS.king = { ...SONGS.boss, bpm: 158, up: 2 };   // 슬라임 킹: 더 빠르고 높게
let musicOn = false, musicTimer = null, nextNote = 0, step = 0, mood = 'play';

function schedule() {
  const S = SONGS[mood], STEP = 60 / S.bpm / 2, up = S.up || 0, note = (type, n, len, v, d) => tone(type, hz(n + up), hz(n + up), STEP * len, v, d, musicBus);
  while (nextNote < ctx.currentTime + 0.25) {
    const i = step % 8, ch = S.chords[Math.floor(step / 8) % S.chords.length], d = Math.max(0, nextNote - ctx.currentTime);
    if (S.drive) note(S.bass, ch[0] - 24 + (i % 2 ? 12 : 0), 0.8, 0.2, d);
    else if (i === 0 || i === 4) note(S.bass, ch[0] - 24, 1.8, 0.5, d);
    if (i === 2 || i === 6) ch.forEach((s) => note('sine', s - 12, 0.9, 0.12, d));
    // 북: 쿵(0·4)·칙(2·6)
    if (i === 0 || i === 4) tone('sine', 120, 45, 0.13, 0.5 * S.drum, d, musicBus);
    if (i === 2 || i === 6) noise(0.05, 5000, 0.22 * S.drum, d, 'highpass', musicBus);
    const m = S.mel[step % S.mel.length];
    if (m !== _) note(S.lead, m, 0.9, S.lv || (S.lead === 'square' ? 0.1 : 0.22), d);
    nextNote += STEP; step++;
  }
}

export const Sound = {
  unlock() {
    init();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    if (ctx && musicOn && !musicTimer) this.music(true);
  },
  // 설정(save.data.opt)의 배경음·효과음 크기
  apply(opt) {
    vol = { music: opt.music, sfx: opt.sfx };
    if (ctx) { sfxBus.gain.value = SFX_VOL[vol.sfx]; musicBus.gain.value = MUSIC_VOL[vol.music]; }
  },
  get vol() { return vol; },
  play(name) {
    if (!ctx || !vol.sfx || ctx.state !== 'running') return;
    const now = performance.now();
    if (GAP[name] && now - (last[name] || 0) < GAP[name]) return;
    last[name] = now;
    SFX[name]();
  },
  music(on) {
    musicOn = on;
    mood = 'play'; step = 0;
    if (!ctx) return;
    clearInterval(musicTimer); musicTimer = null;
    if (on) {
      nextNote = ctx.currentTime + 0.1;
      musicTimer = setInterval(() => { if (ctx.state === 'running' && vol.music) schedule(); else nextNote = ctx.currentTime + 0.1; }, 90);
    }
  },
  // 곡 바꾸기: 'play' | 'boss' | 'king' (첫 박부터)
  mood(m) { if (m !== mood && SONGS[m]) { mood = m; step = 0; } },
  get moodNow() { return mood; },
  suspend() { if (ctx) ctx.suspend().catch(() => {}); },
  resume() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); },
  get musicOn() { return musicOn; },
};
