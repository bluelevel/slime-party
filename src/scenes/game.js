// 실제 플레이 장면. 물리 엔진 대신 직접 만든 격자(공간 해시)로 충돌을 계산해 수백 마리도 가볍게 돌린다.
import {
  ENEMIES, SWARMS, CLEAR_TIME, WEAPONS, PASSIVES, MAX_LV,
  spawnWeights, spawnRate, maxEnemies, hpScale, xpNeed, weaponStats, UPGRADES, CHARS, TUNE, stageOf, hardOf, EVENT, LOOKS, lookOf,
  EVOS, EVO_LV, SLOTS, GOLD_AT, swarmType, dmgScale, ITEMS, ITEM_RATE, ITEM_GAP, LEAD, leadType, boardId,
} from '../data.js';
import { NUM } from '../art.js';
import { makeStageArt } from '../mobs.js';
import { Prog } from '../prog.js';
import { TS, DPR, FONT, INK, INKX, setupCam, viewSize, save, eul } from '../ui.js';
import { Sound } from '../audio.js';
import { Net } from '../net.js';
import { Report } from '../report.js';
import { Wake } from '../wake.js';
import { RunSave, commitRun } from '../run.js';

const CELL = 48;
const SHAKE = 0.3;       // 화면 흔들림 세기 (전체에 곱한다. 0이면 안 흔들림)
const HURT_FACE = 0.2;   // 슬라임이 맞은 얼굴을 하고 있는 시간(초)
const DECO = 300;        // 땅 장식을 놓는 칸 크기
const TEXT_MAX = 44;     // 동시에 보이는 숫자 수
const key = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
const rand = (a, b) => a + Math.random() * (b - a);

export class Game extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    const q = new URLSearchParams(location.search);
    this.dbg = q.has('debug')
      ? { t: +q.get('t') || 0, god: q.has('god'), speed: +q.get('speed') || 1, lv: +q.get('lv') || 0, report: q.has('fakenet') }
      : { t: 0, speed: 1, lv: 0 };
    this.cam = setupCam(this);
    this.view = viewSize(this);

    this.t = this.dbg.t;
    this.kills = 0; this.level = 1; this.xp = 0; this.pending = 0;
    this.over = false; this.won = false; this.inLevelUp = false;
    this.p = { x: 0, y: 0, r: 13, hp: 100, maxHp: 100, hurtCd: 0, safeT: 0, blink: 2, moving: false, hurtT: 0, frame: '', look: 0, lookT: 0, starT: 0 };   // starT: 무적 별이 남은 시간
    // 영구 강화·캐릭터·모드는 판을 시작할 때 고정한다
    const pd = Prog.d;
    this.U = { ...pd.upg };
    this.ch = CHARS[pd.char] || CHARS.chick;
    this.chId = CHARS[pd.char] ? pd.char : 'chick';
    this.mode = pd.mode;
    const sq = this.dbg.god !== undefined ? +q.get('stage') : 0;   // 시험용: stage=1~5
    const old = RunSave.resuming && RunSave.canResume() ? RunSave.get() : null;
    this.useStage(sq || (old ? old.stage : pd.stage));
    this.tune = { ...TUNE };   // 서버 값은 판 도중에 바뀌지 않게 시작할 때 고정
    this.rerolls = this.U.reroll || 0;
    this.revives = this.U.revive || 0;
    this.bossKills = 0; this.kingDown = false; this.bonus = 0;   // bonus: 보물 슬라임으로 번 황금 모이
    // 판 기록(밸런스 분석용): 고른 카드 순서, 레벨이 오른 시각, 마지막에 맞은 것
    this.picks = []; this.lvAt = []; this.cause = ''; this.revived = false;
    Wake.set(true);
    this.events.once('shutdown', () => Wake.set(false));
    this.weapons = { [this.ch.weapon]: 1 };
    this.passives = {};
    this.ws = { star: { cd: 0.4 }, heart: { ang: 0, imgs: [] }, bubble: { cd: 0, img: null, wave: 3 }, rocket: { cd: 1.2 }, cloud: { cd: 0.9 }, petal: { cd: 0.6 } };
    if (this.dbg.lv) for (const id in WEAPONS) this.weapons[id] = Math.min(EVO_LV, this.dbg.lv);

    this.groundL = this.add.layer().setDepth(0);
    this.decoL = this.add.layer().setDepth(1);
    this.gemL = this.add.layer().setDepth(5);
    this.auraL = this.add.layer().setDepth(8);
    this.actorL = this.add.layer().setDepth(10);
    this.shotL = this.add.layer().setDepth(30);
    this.fxL = this.add.layer().setDepth(40);
    this.textL = this.add.layer().setDepth(50);

    this.tiles = [];
    this.enemies = []; this.enemyPool = []; this.sid = 0;
    this.gems = []; this.gemPool = [];
    this.shots = []; this.shotPool = [];
    this.rockets = []; this.bursts = []; this.petals = [];
    this.falls = [];           // 폭탄 대왕·킹이 떨어뜨리는 폭탄
    this.items = []; this.itemCd = 10;   // itemCd: 다음 아이템이 나올 수 있을 때까지
    this.iceT = 0;             // 얼음 사탕이 남은 시간
    this.nextLead = this.t + LEAD.first;
    this.texts = []; this.textPool = []; this.numPool = [];
    this.spits = []; this.decos = new Map(); this.decoPool = [];
    this.slowMo = 0;
    this.dmg = {};             // 무기마다 준 피해
    this.seen = {};            // 이번 판에 물리친 슬라임·보스, 진화 (도감)
    this.rings = []; this.beams = [];   // beams: 보스가 쏘는 빛줄기
    this.ev = null; this.nextEvent = EVENT.first;   // 스테이지마다 다른 사건 (파도, 눈보라, 정전, 별똥별)
    while (this.nextEvent < this.t) this.nextEvent += EVENT.every;
    this.grid = new Map();
    this.maxR = 22;            // 지금 땅에 있는 적 중 가장 큰 반지름 (격자 검색을 이만큼 넓힌다)
    this.spawnAcc = 0;
    this.nextBoss = this.BOSSES.findIndex((b) => b.at > this.t); if (this.nextBoss < 0) this.nextBoss = this.BOSSES.length;
    this.nextSwarm = SWARMS.findIndex((s) => s > this.t); if (this.nextSwarm < 0) this.nextSwarm = SWARMS.length;
    this.nextGold = GOLD_AT.findIndex((s) => s > this.t); if (this.nextGold < 0) this.nextGold = GOLD_AT.length;
    this.bossWarned = false;
    this.boss = null;
    this.banner = this.stage > 1 ? { text: `${this.S.name} · ${this.S.tip}`, until: this.t + 4, big: true } : null;

    // 주인공
    this.pImg = this.add.image(0, 0, this.ch.tex).setScale(TS);
    this.add.layer().setDepth(22).add(this.pImg);   // 하늘빛보다 위: 밤에도 또렷하게
    // 하늘빛: 캐릭터까지 덮고 무기·효과는 덮지 않아서 밤에 더 밝게 보인다
    this.sky = this.add.rectangle(0, 0, 10, 10, 0xffffff).setOrigin(0).setScrollFactor(0).setBlendMode(Phaser.BlendModes.MULTIPLY).setDepth(20);
    this.halo = this.add.image(0, 0, 'glow').setScale(TS * 6).setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc870).setAlpha(0).setDepth(21);
    this.flies = [];
    for (let i = 0; i < 12; i++) this.flies.push(this.add.image(0, 0, 'glow').setScale(TS * 0.34).setBlendMode(Phaser.BlendModes.ADD).setTint(this.S.glow || 0xffd060).setAlpha(0).setDepth(21));
    // 눈 (눈꽃 언덕에서만. 화면에 붙어서 내린다)
    this.snow = this.S.fall ? this.add.particles(0, -10, 'dot', { x: { min: -40, max: this.view.w + 40 }, speedY: { min: 50, max: 110 }, speedX: { min: -25, max: 15 }, lifespan: 16000, scale: { min: 0.3, max: 0.8 }, alpha: 0.9, tint: this.S.fall, frequency: 130, advance: 9000 }).setScrollFactor(0).setDepth(41) : null;
    this.evG = this.add.graphics().setDepth(4);
    this.beamG = this.add.graphics();
    this.fxL.add(this.beamG);
    this.hpBg = this.add.rectangle(0, 0, 40, 7, 0x4a3530).setOrigin(0.5);
    this.hpFill = this.add.rectangle(0, 0, 36, 3.5, 0x7bd88f).setOrigin(0, 0.5);
    this.fxL.add([this.hpBg, this.hpFill]);


    this.fxPuff = this.add.particles(0, 0, 'puff', {
      lifespan: { min: 280, max: 480 }, speed: { min: 40, max: 120 }, scale: { start: 0.55, end: 0.1 },
      alpha: { start: 1, end: 0 }, emitting: false,
    });
    this.fxSpark = this.add.particles(0, 0, 'spark', {
      lifespan: { min: 300, max: 650 }, speed: { min: 70, max: 230 }, scale: { start: 0.65, end: 0 },
      rotate: { min: 0, max: 360 }, emitting: false, tint: [0xffd84a, 0xff8fab, 0x8ecbff, 0x9ee6c4],
    });
    this.fxDot = this.add.particles(0, 0, 'dot', {
      lifespan: { min: 200, max: 400 }, speed: { min: 10, max: 40 }, scale: { start: 0.6, end: 0 },
      alpha: { start: 0.9, end: 0 }, emitting: false, tint: [0xffd84a, 0xffa94d, 0xffffff],
    });
    this.fxL.add([this.fxPuff, this.fxSpark, this.fxDot]);

    this.fxZ = this.add.particles(0, 0, 'zzz', { lifespan: 1100, speedY: { min: -32, max: -22 }, speedX: { min: 4, max: 14 }, scale: { start: 0.35, end: 0.75 }, alpha: { start: 1, end: 0 }, emitting: false });
    this.effG = this.add.graphics();   // 무적·얼음이 남은 시간 고리
    this.fxL.add([this.fxZ, this.effG]);
    this.starRay = this.add.image(0, 0, 'rays').setScale(TS * 1.1).setTint(0xffc400).setVisible(false);
    this.auraL.add(this.starRay);

    this.keys = this.input.keyboard ? this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') : null;

    this.recalc();
    this.p.hp = this.p.maxHp;
    this.snapT = 0;
    const snap = RunSave.take();
    if (snap) this.restore(snap);
    this.resumed = !!snap;
    this.scene.launch('Hud');
    this.hud = this.scene.get('Hud');
    this.updateCamera();
    Sound.music(true);
  }

  // 스테이지에 맞는 적·보스·배수·그림 (stages.js). 이름 끝의 숫자가 스테이지인 그림은 mobs.js가 만든다
  useStage(n) {
    this.S = stageOf(n); this.stage = this.S.id; this.BOSSES = this.S.bosses;
    this.hard = hardOf(this.mode, this.stage);
    makeStageArt(this, this.stage);
    n = this.stage;
    const art = n > 1;
    this.art = { ground: art ? 'ground' + n : 'ground', deco: art ? `deco${n}_` : 'deco', spit: art ? 'spit' + n : 'spitball', shot: art ? 'shot' + n : 'bossshot', big: 'big' + n, fall: art ? 'fall' + n : 'bombfall', mood: art ? 'play' + n : 'play' };
    this.cam.setBackgroundColor(this.S.bg);
  }
  // 밤의 세기 (반딧불·은은한 빛). 유령의 집과 우주는 늘 어둡다
  night() { return this.S.night || Math.max(0, Math.min(1, (this.t - 290) / 50, (545 - this.t) / 50)); }

  // ---------- 능력치 ----------
  recalc() {
    const P = this.passives, p = this.p, U = this.U, up = (id) => UPGRADES[id].per * (U[id] || 0);
    this.st = {};
    for (const id in this.weapons) this.st[id] = weaponStats(id, this.weapons[id]);
    p.speed = 150 * this.ch.speed * (1 + up('speed')) * (1 + PASSIVES.boots.per * (P.boots || 0));
    const oldMax = p.maxHp;
    p.maxHp = 100 + this.ch.hp + up('hp') + PASSIVES.feather.per * (P.feather || 0);
    if (p.maxHp > oldMax) p.hp += p.maxHp - oldMax;
    this.magnet = 70 * (1 + up('magnet')) * (1 + PASSIVES.magnet.per * (P.magnet || 0));
    this.dmgMul = (1 + up('power')) * (1 + PASSIVES.power.per * (P.power || 0));
    this.cdMul = 1 - PASSIVES.clock.per * (P.clock || 0);
    this.xpMul = (1 + up('xp')) * (1 + PASSIVES.clover.per * (P.clover || 0)) * (this.tune ? this.tune.xp_mult : 1);
    this.regen = PASSIVES.honey.per * (P.honey || 0);
  }

  // 지금 진화할 수 있는 무기들: 최고 레벨 + 짝 능력
  evoReady() { return Object.keys(EVOS).filter((id) => this.weapons[id] === MAX_LV && this.passives[EVOS[id].need]); }

  makeChoices() {
    const pool = [], evo = this.evoReady();
    const fullW = Object.keys(this.weapons).length >= SLOTS.weapon, fullP = Object.keys(this.passives).length >= SLOTS.passive;
    for (const id in WEAPONS) {
      const lv = this.weapons[id] || 0;
      if (lv < MAX_LV && (lv || !fullW)) pool.push({ kind: 'weapon', id, lv, w: lv === 0 ? 1 : 1.25 });
    }
    for (const id in PASSIVES) {
      const lv = this.passives[id] || 0;
      if (lv < MAX_LV) {
        // 최고 레벨 무기가 짝을 기다리고 있으면 그 능력이 더 잘 나오고, 칸이 꽉 차도 나온다
        const waiting = !lv && Object.keys(EVOS).some((w) => EVOS[w].need === id && this.weapons[w] === MAX_LV);
        if (lv || !fullP || waiting) pool.push({ kind: 'passive', id, lv, w: waiting ? 3 : 0.7 });
      }
    }
    const out = [];
    if (evo.length) out.push({ kind: 'evo', id: evo[Math.floor(Math.random() * evo.length)], lv: MAX_LV });
    while (out.length < 3 && pool.length) {
      let sum = 0; pool.forEach((c) => (sum += c.w));
      let r = Math.random() * sum, i = 0;
      while (r > pool[i].w) { r -= pool[i].w; i++; }
      out.push(pool.splice(i, 1)[0]);
    }
    if (!out.length) out.push({ kind: 'heal', id: 'food', lv: 0 });
    return out;
  }

  applyChoice(c) {
    if (this.picks.length < 120) this.picks.push(c.id);
    if (c.kind === 'weapon') this.weapons[c.id] = (this.weapons[c.id] || 0) + 1;
    else if (c.kind === 'passive') {
      this.passives[c.id] = (this.passives[c.id] || 0) + 1;
    } else if (c.kind === 'evo') this.evolve(c.id);
    else this.p.hp += 40;
    this.recalc();
    this.p.hp = Math.min(this.p.hp, this.p.maxHp);
    this.pending--;
    if (this.pending > 0) return this.makeChoices();
    this.inLevelUp = false;
    this.scene.stop('LevelUp');
    this.scene.resume();
    return null;
  }

  evolve(id) {
    const p = this.p;
    this.weapons[id] = EVO_LV;
    this.seen['evo_' + id] = 1;
    if (id === 'bubble') this.ws.bubble.wave = 0.6;
    p.lookT = 0.5;
    this.banner = { text: `진화! ${WEAPONS[id].name} → ${EVOS[id].name}`, until: this.t + 3, big: true };
    this.ring(p.x, p.y, 150, 0xffd84a, 0.7); this.ring(p.x, p.y, 90, 0xff8fab, 0.5);
    this.fxSpark.explode(40, p.x, p.y);
    Sound.play('evolve');
  }

  // ---------- 매 프레임 ----------
  update(time, delta) {
    let dt = Math.min(delta, 50) / 1000 * this.dbg.speed;
    if (this.slowMo > 0) { this.slowMo -= delta / 1000; dt *= 0.3; }   // 보스를 물리친 순간 잠깐 느리게
    this.view = viewSize(this);
    if (!this.over) {
      this.t += dt;
      this.updateTimeline();
      this.updatePlayer(dt);
      this.updateSpawn(dt);
      this.updateEvent(dt);
      this.updateEnemies(dt);
      this.updateSpits(this.iceT > 0 ? dt * 0.25 : dt);
      this.updateFalls(dt);
      this.updateBeams(dt);
      this.updateWeapons(dt);
      this.updateGems(dt);
      this.compact();
      Sound.mood(!this.boss ? this.art.mood : this.boss.boss.def.king ? 'king' : 'boss');
    }
    this.updateFx(dt);
    this.updateCamera();
    if (this.pending > 0 && !this.inLevelUp && !this.over) this.openLevelUp();
    this.snapT += delta / 1000;
    if (this.snapT > 8) this.saveRun();
  }

  // ---------- 하던 판 저장 (run.js) ----------
  cheat() { return this.dbg.t > 0 || this.dbg.lv > 0 || !!this.dbg.god; }

  // 8초마다, 일시정지할 때, 앱이 뒤로 갈 때 저장한다
  saveRun() {
    this.snapT = 0;
    if (this.over || this.cheat()) return;
    RunSave.write(this.snapshot());
  }

  snapshot() {
    const p = this.p, r = Math.round;
    return {
      ch: this.chId, mode: this.mode, stage: this.stage, nextEvent: this.nextEvent, U: this.U, tune: this.tune, t: this.t, kills: this.kills, level: this.level, xp: this.xp, hp: p.hp,
      pending: this.pending, rerolls: this.rerolls, revives: this.revives, bossKills: this.bossKills, kingDown: this.kingDown,
      weapons: this.weapons, passives: this.passives, picks: this.picks, lvAt: this.lvAt, cause: this.cause, revived: this.revived,
      nextBoss: this.nextBoss, nextSwarm: this.nextSwarm, nextGold: this.nextGold, nextLead: this.nextLead, bonus: this.bonus, dmg: this.dmg, seen: this.seen,
      // 적도 그대로 남긴다 (껐다 켜서 슬라임 떼를 없애지 못하게): [종류 또는 보스 번호, 주인공에서 본 자리, 남은 체력, 최대 체력]
      enemies: this.enemies.filter((e) => e.alive).map((e) => [e.boss ? this.BOSSES.indexOf(e.boss.def) : e.type, r(e.x - p.x), r(e.y - p.y), r(e.hp), r(e.maxHp), e.boss ? (e.boss.clone ? 2 : e.boss.split ? 1 : 0) : e.lead ? 3 : 0]),
      gems: r(this.gems.reduce((n, g) => n + g.v, 0)), items: this.items.map((i) => i.kind),
    };
  }

  restore(s) {
    const p = this.p;
    this.chId = s.ch; this.ch = CHARS[s.ch];
    this.mode = s.mode; if (this.stage !== (s.stage || 1)) this.useStage(s.stage || 1); else this.hard = hardOf(s.mode, this.stage);
    for (const k of ['t', 'kills', 'level', 'xp', 'pending', 'rerolls', 'revives', 'bossKills', 'kingDown', 'cause', 'revived', 'nextBoss', 'nextSwarm', 'nextGold', 'bonus']) this[k] = s[k];
    this.nextLead = s.nextLead ?? this.t + 20; this.nextEvent = s.nextEvent ?? this.t + 30;
    this.U = { ...s.U }; this.tune = { ...TUNE, ...s.tune };
    this.weapons = {}; this.passives = {};
    for (const id in s.weapons) if (WEAPONS[id]) this.weapons[id] = s.weapons[id];
    for (const id in s.passives) if (PASSIVES[id]) this.passives[id] = s.passives[id];
    this.picks = [...s.picks]; this.lvAt = [...s.lvAt];
    this.dmg = { ...s.dmg }; this.seen = { ...s.seen };
    this.recalc();
    p.hp = Math.max(1, Math.min(p.maxHp, s.hp));
    p.look = lookOf(this.level);
    this.setFrame('');
    this.updateCamera();
    for (const [id, dx, dy, hp, maxHp, flag] of s.enemies) {
      let e;
      if (this.BOSSES[id]) { e = this.spawnBoss(this.BOSSES[id], true); if (flag) this.halfBoss(e, flag === 2); } else if (ENEMIES[id]) { e = this.spawnEnemy(id, 0, 0); if (flag === 3) this.makeLead(e); }
      if (e) Object.assign(e, { x: p.x + dx, y: p.y + dy, hp, maxHp });
    }
    for (let i = 0, n = Math.min(20, s.gems); i < n; i++) { const a = rand(0, 6.28), r = rand(80, 170); this.dropGem(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, s.gems / n); }
    const its = Array.isArray(s.items) ? s.items : Array(s.items).fill('berry');   // 17 버전까지는 딸기 개수만 저장
    for (const k of its) this.dropItem(p.x + rand(-120, 120), p.y + rand(-160, -90), k === 'berry' || ITEMS[k] ? k : 'berry');
    this.banner = null;
  }

  updateTimeline() {
    if (this.nextBoss < this.BOSSES.length) {
      const b = this.BOSSES[this.nextBoss];
      if (this.t >= b.at - 10) {
        if (!this.bossWarned) { this.bossWarned = true; Sound.play('warn'); }
        // 진화·모습 변화 같은 큰 알림이 떠 있으면 잠깐 양보한다
        if (!(this.banner && this.banner.big && this.t < this.banner.until)) this.banner = { text: `${b.name} 등장까지 ${Math.max(0, Math.ceil(b.at - this.t))}초`, until: this.t + 0.2 };
      }
      if (this.t >= b.at) { this.spawnBoss(b); this.bossEnter(this.boss); this.nextBoss++; this.bossWarned = false; }
    }
    if (this.nextSwarm < SWARMS.length && this.t >= SWARMS[this.nextSwarm]) {
      this.nextSwarm++;
      this.swarm();
    }
    if (this.nextGold < GOLD_AT.length && this.t >= GOLD_AT[this.nextGold]) { this.nextGold++; this.goldCome(); }
    if (this.t >= this.nextLead) { this.nextLead = this.t + LEAD.every; this.leadCome(); }
    if (this.S.event && this.t >= this.nextEvent) { this.nextEvent += EVENT.every; this.startEvent(); }
    if (this.t >= CLEAR_TIME) this.win();
  }

  updatePlayer(dt) {
    const p = this.p;
    const joy = this.hud.joy || { x: 0, y: 0 };
    let mx = joy.x, my = joy.y;
    const k = this.keys;
    if (k) {
      const kx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      const ky = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      if (kx || ky) { const l = Math.hypot(kx, ky); mx = kx / l; my = ky / l; }
    }
    p.slowT = Math.max(0, (p.slowT || 0) - dt);   // 해파리에 찌릿
    const v = p.speed * (p.starT > 0 ? ITEMS.star.speed : (p.slowT > 0 ? 0.6 : 1) * (this.ev && this.ev.kind === 'snow' ? 0.78 : 1));
    p.x += mx * v * dt;
    p.y += my * v * dt;
    p.moving = Math.abs(mx) + Math.abs(my) > 0.05;
    if (mx < -0.1) this.pImg.setFlipX(true); else if (mx > 0.1) this.pImg.setFlipX(false);
    p.hurtCd = Math.max(0, p.hurtCd - dt);
    p.safeT = Math.max(0, p.safeT - dt);
    this.iceT = Math.max(0, this.iceT - dt); this.itemCd -= dt;
    if (p.starT > 0) {   // 무적 별: 무지개빛으로 반짝
      p.starT = Math.max(0, p.starT - dt);
      if (p.starT > 0) { this.pImg.setTint(Phaser.Display.Color.HSVToRGB((this.t * 1.6) % 1, 0.15, 1).color); if (Math.random() < dt * 22) this.fxDot.explode(1, p.x + rand(-12, 12), p.y + rand(-12, 12)); } else this.pImg.clearTint();
    }
    this.starRay.setVisible(p.starT > 0).setPosition(p.x, p.y).setRotation(this.t * 2).setAlpha(p.starT < 1.2 && Math.floor(this.t * 10) % 2 ? 0.3 : 0.95);   // 끝나기 직전엔 깜빡
    const G = this.effG; G.clear();
    for (const [left, all, r, col] of [[p.starT, ITEMS.star.time, 33, 0xffc400], [this.iceT, ITEMS.ice.time, 39, 0x6fc3f2]]) if (left > 0) {
      G.lineStyle(7, INKX, 0.85); G.beginPath(); G.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / all); G.strokePath();
      G.lineStyle(4, col, 1); G.beginPath(); G.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / all); G.strokePath();
    }
    if (this.regen) p.hp = Math.min(p.maxHp, p.hp + this.regen * dt);

    // 모습: 맞은 얼굴 > 걷기(한 번 뛸 때마다 왼발·오른발) > 서서 눈 깜빡
    p.blink -= dt;
    p.hurtT = Math.max(0, p.hurtT - dt);
    if (p.blink <= -0.12) p.blink = rand(2, 4.5);
    const step = Math.floor(this.t * 16 / Math.PI) % 2;
    this.setFrame(p.hurtT > 0 ? '_hurt' : p.moving ? (step ? '_walk2' : '_walk1') : p.blink <= 0 ? '_blink' : '');
    // 통통 걷기 + 맞으면 납작하게 찌그러졌다 돌아옴
    const bob = p.moving ? Math.sin(this.t * 16) : Math.sin(this.t * 3) * 0.3;
    const sq = p.hurtT > 0 ? Math.sin((p.hurtT / 0.4) * Math.PI) * 0.22 : 0;
    p.lookT = Math.max(0, p.lookT - dt);
    const pop = 1 + Math.sin(p.lookT / 0.5 * Math.PI) * 0.35;   // 모습이 바뀔 때 잠깐 커짐
    this.pImg.setScale(TS * pop * (1 - bob * 0.05 + sq), TS * pop * (1 + bob * 0.07 - sq));
    this.pImg.setPosition(p.x, p.y - Math.abs(bob) * (p.moving ? 3 : 0)).setDepth(p.y + 1e6); // 주인공은 늘 맨 앞
    this.pImg.setAlpha(p.hurtCd > 0 && Math.floor(this.t * 20) % 2 ? 0.45 : 1);
    this.hpBg.setPosition(p.x, p.y + 27);
    this.hpFill.setPosition(p.x - 18, p.y + 27);
    this.hpFill.scaleX = Math.max(0, p.hp / p.maxHp);
    this.hpFill.fillColor = p.hp / p.maxHp < 0.3 ? 0xff6b6b : 0x7bd88f;
  }

  // ---------- 스테이지의 사건 ----------
  startEvent() {
    const kind = this.S.event;
    this.ev = { kind, t: EVENT[kind], all: EVENT[kind], a: rand(-0.35, 0.35) + (Math.random() < 0.5 ? Math.PI : 0), drop: 0 };
    if (!(this.banner && this.banner.big && this.t < this.banner.until)) this.banner = { text: this.S.eventText, until: this.t + 2.4 };
    Sound.play('warn');
  }
  updateEvent(dt) {
    const E = this.ev, p = this.p, G = this.evG;
    G.clear();
    if (!E) return;
    E.t -= dt;
    const k = 1 - E.t / E.all, { w, h } = this.view, X = this.cam.scrollX, Y = this.cam.scrollY;
    if (E.kind === 'wave') {   // 파도: 모두를 한쪽으로 민다 (적이 더 멀리 밀린다)
      const f = Math.sin(Math.min(1, Math.max(0, k)) * Math.PI), c = Math.cos(E.a), s = Math.sin(E.a), R = Math.hypot(w, h);
      p.x += c * 62 * f * dt; p.y += s * 62 * f * dt;
      for (const e of this.enemies) if (e.alive && !e.boss) { e.x += c * 125 * f * dt; e.y += s * 125 * f * dt; }
      for (let i = 0; i < 4; i++) {
        const d = (k * 1.9 - 0.25 - i * 0.2) * R - R / 2, pts = [];
        for (let j = -12; j <= 12; j++) { const o = j / 12 * R * 0.62, q = d + Math.sin(j * 0.9 + i * 2 + this.t * 3) * 11; pts.push({ x: X + w / 2 + c * q - s * o, y: Y + h / 2 + s * q + c * o }); }
        G.lineStyle(54, 0x8fd6f2, 0.4); G.strokePoints(pts); G.lineStyle(8, 0xffffff, 0.9); G.strokePoints(pts);
      }
    } else if (E.kind === 'snow') {
      if (Math.random() < dt * 60) this.fxDot.explode(1, X + rand(0, w), Y + rand(0, h));
      G.fillStyle(0xffffff, 0.3 * Math.sin(Math.min(1, k) * Math.PI)); G.fillRect(X - 20, Y - 20, w + 40, h + 40);
    } else if (E.kind === 'meteor') {
      E.drop -= dt;
      if (E.drop <= 0) { E.drop = 0.3; this.dropBomb(X + rand(20, w - 20), Y + rand(110, h - 20), 1.2, 52, 12, 'meteor_fall').foe = 45; }
    }
    if (E.t <= 0) { this.ev = null; G.clear(); }
  }

  // ---------- 적 ----------
  spawnPoint(margin = 50) {
    const { w, h } = this.view;
    const L = this.cam.scrollX - margin, T = this.cam.scrollY - margin, W = w + margin * 2, H = h + margin * 2;
    let r = Math.random() * (W + H) * 2;
    if (r < W) return [L + r, T];
    r -= W; if (r < H) return [L + W, T + r];
    r -= H; if (r < W) return [L + r, T + H];
    r -= W; return [L, T + r];
  }

  updateSpawn(dt) {
    this.spawnAcc += spawnRate(this.t) * this.hard.spawn * this.tune.spawn_mult * dt;
    const cap = maxEnemies(this.t);
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemies.length >= cap) continue;
      const ws = spawnWeights(this.t, this.stage);
      let sum = 0; ws.forEach((x) => (sum += x[1]));
      let r = Math.random() * sum, i = 0;
      while (r > ws[i][1]) { r -= ws[i][1]; i++; }
      const [x, y] = this.spawnPoint(), d = ENEMIES[ws[i][0]];
      if (d.cap && this.enemies.reduce((n, e) => n + (e.type === ws[i][0]), 0) >= d.cap) continue;
      this.spawnEnemy(ws[i][0], x, y);
    }
  }

  spawnEnemy(type, x, y) {
    const d = ENEMIES[type];
    let e = this.enemyPool.pop();
    if (!e) { e = { img: this.add.image(0, 0, d.tex) }; this.actorL.add(e.img); }
    else e.img.setTexture(d.tex).setVisible(true).setAlpha(1).clearTint().setAngle(0);
    e.tex = d.tex; e.hurtT = 0; e.hurtFace = false;
    const hp = d.hp * hpScale(this.t) * this.hard.hp * this.tune.enemy_hp_mult;
    Object.assign(e, {
      sid: ++this.sid, type, ai: d.ai, color: d.color, x, y, r: d.r, hp, maxHp: hp, speed: d.speed * this.hard.speed * rand(0.9, 1.12), dmg: d.dmg * dmgScale(this.t) * this.hard.dmg, xp: d.xp,
      kbx: 0, kby: 0, flash: 0, alive: true, phase: rand(0, 6.28), hitHeart: -9, slowT: 0, slow: 0, boss: null, air: false, h: 0, heavy: 1, fuse: 0, spitT: rand(1, 2.5), life: d.life || 0, txt: null,
      q: d.show ? rand(1, d.show) : rand(3, 7), act: 0, dir: null, shell: false, lie: 0, risen: false, nap: 0, mad: 0, raged: false, ghost: false, lead: false, born: 1.3, side: 0, hop: 0, starHit: 0, iced: false,   // 버릇 (quirk)
    });
    e.img.setScale(TS).setPosition(x, y).setDepth(y);
    this.enemies.push(e);
    return e;
  }

  // 대장 슬라임: 크고 단단하지만 잡으면 아이템을 꼭 준다
  makeLead(e) {
    e.lead = true; e.tex = 'lead_' + e.type; e.img.setTexture(e.tex);
    e.r *= LEAD.size; e.hp *= LEAD.hp; e.maxHp *= LEAD.hp; e.xp = LEAD.xp; e.heavy = 3; e.speed *= 0.85;
    return e;
  }
  leadCome() {
    const [x, y] = this.spawnPoint(30), e = this.makeLead(this.spawnEnemy(leadType(this.t, this.stage), x, y));
    if (!(this.banner && this.t < this.banner.until)) this.banner = { text: `${this.stage > 1 ? '대장이 나타났어요' : '대장 슬라임이다'}! 잡으면 아이템이 나와요`, until: this.t + 2.5 };
    Sound.play('warn');
    return e;
  }

  // 슬라임마다 다른 버릇. 걷는 빠르기 배수를 돌려주고, 옆으로 틀 각도는 e.side에 둔다
  quirk(e, dist, dt) {
    const d = ENEMIES[e.type];
    e.side = 0; e.hop = 0;
    switch (e.ai) {
      case 'hop': {   // 깡충깡충: 쉬다가 한 번에 뛴다
        const k = (this.t * 1.15 + e.phase) % 1;
        if (k < 0.45) return 0.15;
        e.hop = Math.sin((k - 0.45) / 0.55 * Math.PI) * (e.lead ? 12 : 9);
        return 1.7;
      }
      case 'zig':      // 갈지자
        if (dist > 55) e.side = Math.sin(this.t * 3.4 + e.phase) * 0.9;
        return 1;
      case 'mad':      // 욱: 체력이 절반 아래로 떨어지면 한 번 화낸다 (대장은 빼고)
        if (e.mad > 0) {
          e.mad -= dt;
          if (Math.random() < dt * 4) this.fxPuff.explode(1, e.x, e.y - e.r);
          if (e.mad <= 0) this.face(e, d.tex);
          return d.madSpeed;
        }
        if (!e.raged && !e.lead && e.hp < e.maxHp * 0.5) { e.raged = true; e.mad = d.mad; this.face(e, d.tex + '_mad'); this.fxPuff.explode(3, e.x, e.y - e.r); }
        return 1;
      case 'nap':      // 낮잠: 자는 동안은 안 움직이고, 맞으면 두 배로 아프다
        e.q -= dt;
        if (e.nap > 0) {
          e.nap -= dt;
          if (Math.random() < dt * 1.3) this.fxZ.explode(1, e.x + e.r * 0.5, e.y - e.r);
          if (e.nap <= 0) { this.face(e, d.tex); e.q = rand(4, 7); }
          return 0;
        }
        if (e.q <= 0) { e.nap = d.nap; this.face(e, d.tex + '_nap'); }
        return 1;
      case 'baby':     // 겁쟁이: 태어나면 잠깐 도망갔다가 온다
        if (e.born > 0) { e.born -= dt; return -0.9; }
        return 1;
      case 'ghost':    // 숨기: 투명하면 아무와도 안 부딪친다 (buildGrid·nearest가 뺀다)
        e.q -= dt;
        if (e.q <= 0) { e.ghost = !e.ghost; e.q = e.ghost ? d.hide : d.show; this.fxPuff.explode(2, e.x, e.y); }
        e.img.setAlpha(e.ghost ? 0.32 : 1);
        e.side = Math.sin(this.t * 2 + e.phase) * 0.35;
        return e.ghost ? 1.25 : 1;
      case 'side': {   // 게걸음: 옆으로 걷다가 갑자기 달려든다
        const k = (this.t * 0.42 + e.phase) % 1;
        if (k > 0.68) return 1.9;
        e.side = (Math.floor(this.t * 0.42 + e.phase) % 2 ? 1 : -1) * 1.15;
        return 1.1;
      }
      case 'shell':    // 껍데기: 숨으면 멈추고 거의 안 아프다
        e.q -= dt;
        if (e.q <= 0 && !e.lead) { e.shell = !e.shell; e.q = e.shell ? d.hide : d.show; this.face(e, d.tex + (e.shell ? '_shell' : '')); }
        return e.shell ? 0 : 1;
      case 'pulse': {  // 둥실둥실: 움츠렸다가 쭉
        const s = Math.max(0, Math.sin(this.t * 3.2 + e.phase));
        e.hop = s * 7; return 0.3 + s * 1.7;
      }
      case 'roll': {   // 구르기: 방향을 정하면 곧장 지나간다
        const a = Math.atan2(this.p.y - e.y, this.p.x - e.x);
        e.q -= dt;
        if (e.dir === null || e.q <= 0 || dist > 420) { e.dir = a + rand(-0.25, 0.25); e.q = rand(1.6, 2.6); }
        e.side = e.dir - a; e.hop = Math.abs(Math.sin(this.t * 8 + e.phase)) * 5;
        return 1.15;
      }
      case 'swoop':    // 빙빙 돌다가 덮친다
        e.hop = 5 + Math.sin(this.t * 5 + e.phase) * 4;
        if (e.act > 0) { e.act -= dt; return 2.1; }
        if (dist > 190) return 1.15;
        e.q -= dt;
        if (e.q <= 0) { e.q = rand(2, 3.6); e.act = 0.85; return 1; }
        e.side = (e.sid % 2 ? 1 : -1) * (dist < 110 ? 1.9 : 1.35);
        return 1;
      case 'bones':    // 쓰러져 있다가 다시 일어난다 (누워 있는 동안은 서로 못 건드린다)
        if (e.lie > 0) { e.lie -= dt; if (e.lie <= 0) { e.ghost = false; this.face(e, d.tex); this.fxPuff.explode(4, e.x, e.y); } return 0; }
        return 1;
      case 'dash':     // 로봇: 멈춰서 힘을 모았다가 곧장 돌진
        if (e.act > 0) {
          e.act -= dt;
          if (e.act > 0.55) { e.side = 0; return -0.15; }
          if (e.dir === null) e.dir = Math.atan2(this.p.y - e.y, this.p.x - e.x);
          e.side = e.dir - Math.atan2(this.p.y - e.y, this.p.x - e.x);
          if (e.act <= 0) { this.face(e, d.tex); e.q = rand(3, 5); }
          return 5.2;
        }
        e.q -= dt;
        if (e.q <= 0 && dist < 230 && !e.lead) { e.act = 1.2; e.dir = null; this.face(e, d.tex + '_mad'); }
        return 1;
      case 'warp':     // 순간 이동: 투명해졌다가 주인공 가까이에 나타난다 (바로 옆에는 안 나온다)
        e.hop = 4 + Math.sin(this.t * 3 + e.phase) * 3;
        if (e.act > 0) {
          e.act -= dt;
          if (e.act <= 0) { const b = rand(0, 6.28); e.x = this.p.x + Math.cos(b) * 135; e.y = this.p.y + Math.sin(b) * 135; e.ghost = false; e.img.setAlpha(1); this.ring(e.x, e.y, 34, 0xc9c2ff, 0.3); }
          return 0;
        }
        e.q -= dt;
        if (e.q <= 0 && dist < 420) { e.q = rand(4, 6); e.act = 0.6; e.ghost = true; e.img.setAlpha(0.25); this.ring(e.x, e.y, 30, 0xc9c2ff, 0.3); }
        return 1;
    }
    return 1;
  }
  face(e, tex) { e.tex = tex; if (!e.hurtFace) e.img.setTexture(tex); }

  spawnBoss(def, quiet = false) {
    const { w, h } = this.view;
    const e = this.spawnEnemy('mint', this.p.x, this.cam.scrollY - 90);
    e.img.setTexture(def.tex); e.tex = def.tex;
    Object.assign(e, {
      r: def.r, hp: def.hp * this.hard.hp * this.tune.boss_hp_mult, maxHp: def.hp * this.hard.hp * this.tune.boss_hp_mult, speed: def.speed * this.hard.speed, dmg: def.dmg * this.hard.dmg, xp: 0, color: def.color, heavy: 8,
      boss: { def, state: 'chase', timer: 2.2, n: 0, move: 'slam', clone: false, split: false },
    });
    // 그림자와 착지 표시는 보스마다 따로 (앞 보스가 살아 있을 때 다음 보스가 나와도 섞이지 않게)
    e.shadow = this.add.image(0, 0, 'shadow').setScale(TS * def.r / 28);
    e.warn = this.add.image(0, 0, 'warn').setVisible(false);
    this.auraL.add([e.shadow, e.warn]);
    this.boss = e;
    if (quiet) return e;
    this.banner = { text: `${def.name} 등장!`, until: this.t + 2.5, big: true };
    this.shake(300, 0.008);
    Sound.play('thud');
    return e;
  }

  // 보스 등장: 하늘에서 주인공 위쪽으로 쿵 떨어진다 (떨어질 자리를 미리 보여 준다)
  bossEnter(e) {
    const b = e.boss, p = this.p;
    Object.assign(b, { state: 'jump', dur: 1.3, timer: 1.3, sx: p.x, sy: p.y - this.view.h * 0.8, tx: p.x, ty: p.y - Phaser.Math.Clamp(this.view.h / 2 - 190, 140, 190) });
    e.air = true; e.x = b.sx; e.y = b.sy;
    e.warn.setPosition(b.tx, b.ty).setVisible(true).setScale(0).setAlpha(0.4);
    this.banner = null;
    if (this.hud.bossIntro) this.hud.bossIntro(b.def);
    Sound.play('roar');
  }

  swarm() {
    this.banner = { text: `${this.S.crowd} 떼가 몰려와요!`, until: this.t + 2.5 };
    Sound.play('warn');
    const n = 30, R = Math.max(this.view.w, this.view.h) * 0.62;
    const type = swarmType(this.t, this.stage);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.spawnEnemy(type, this.p.x + Math.cos(a) * R, this.p.y + Math.sin(a) * R);
    }
  }

  buildGrid() {
    const g = this.grid;
    for (const arr of g.values()) arr.length = 0;
    let maxR = 0;
    for (const e of this.enemies) {
      if (!e.alive || e.air || e.ghost) continue;
      if (e.r > maxR) maxR = e.r;
      const k = key(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
      let arr = g.get(k);
      if (!arr) { arr = []; g.set(k, arr); }
      arr.push(e);
    }
    this.maxR = maxR;
    if (g.size > 3000) { for (const [k, arr] of g) if (!arr.length) g.delete(k); }
  }

  query(x, y, r, fn) {
    const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
    const y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const arr = this.grid.get(key(cx, cy));
      if (arr) for (let i = 0; i < arr.length; i++) if (arr[i].alive) fn(arr[i]);
    }
  }

  updateEnemies(dt) {
    const p = this.p, decay = Math.exp(-9 * dt);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.boss) { this.updateBoss(e, dt); continue; }
      const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
      if (dist > 900) { [e.x, e.y] = this.spawnPoint(); continue; }
      if (this.iceT > 0) { e.x += e.kbx * dt; e.y += e.kby * dt; e.kbx *= decay; e.kby *= decay; continue; }   // 꽁꽁
      e.slowT -= dt;
      let sp = e.speed * (e.slowT > 0 ? 1 - e.slow : 1);
      if (e.ai === 'bomb') { if (this.bombStep(e, dist, dt)) continue; if (e.fuse > 0) sp = 0; }
      else if (e.ai === 'gold') { if (this.goldStep(e, dx, dy, dist, dt)) continue; sp = 0; }
      else if (e.ai === 'spit') sp *= this.spitStep(e, dx, dy, dist, dt);
      else sp *= this.quirk(e, dist, dt);
      if (this.ev && this.ev.kind === 'snow') sp *= 0.6;
      const c = Math.cos(e.side), n = Math.sin(e.side);
      e.x += ((dx * c - dy * n) / dist * sp + e.kbx) * dt;
      e.y += ((dx * n + dy * c) / dist * sp + e.kby) * dt;
      e.kbx *= decay; e.kby *= decay;
    }
    this.buildGrid();
    // 서로 겹치지 않게 밀어내기
    for (const e of this.enemies) {
      if (!e.alive || e.air) continue;
      this.query(e.x, e.y, e.r + this.maxR, (o) => {
        if (o.sid <= e.sid) return;
        const dx = o.x - e.x, dy = o.y - e.y, min = (e.r + o.r) * 0.85, d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) return;
        const d = Math.sqrt(d2), push = (min - d), nx = dx / d, ny = dy / d;
        const we = o.heavy / (e.heavy + o.heavy), wo = 1 - we;
        e.x -= nx * push * we; e.y -= ny * push * we;
        o.x += nx * push * wo; o.y += ny * push * wo;
      });
    }
    // 주인공과 닿기 (무적 별이면 오히려 튕겨 낸다)
    const star = p.starT > 0 ? ITEMS.star.dmg * hpScale(this.t) : 0;
    this.query(p.x, p.y, p.r + this.maxR, (e) => {
      const dx = e.x - p.x, dy = e.y - p.y, min = e.r * 0.8 + p.r;
      if (star && dx * dx + dy * dy < (min + 10) ** 2 && this.t >= e.starHit) { e.starHit = this.t + 0.3; this.hitEnemy(e, star, dx, dy, e.boss ? 0 : 420, false, '', true); return; }
      if (this.iceT > 0 && !e.boss) return;   // 얼어 있으면 닿아도 안 아프다
      if (e.dmg && dx * dx + dy * dy < min * min) this.hurtPlayer(e.dmg, e.boss ? e.boss.def.tex : e.type);
      if (ENEMIES[e.type].sting && !e.boss && p.starT <= 0 && dx * dx + dy * dy < min * min) p.slowT = ENEMIES[e.type].sting;
    });
    // 모양
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.fuse > 0) { if (Math.floor(e.fuse * 10) % 2) e.img.setTintFill(0xffffff); else if (e.flash <= 0) e.img.clearTint(); }   // 심지가 타는 동안 깜빡깜빡
      if (e.flash > 0) { e.flash -= dt; if (e.flash <= 0) e.img.clearTint(); }
      // 맞은 얼굴은 잠깐만, 그동안 납작하게 찌그러진다
      if (e.hurtT > 0) { e.hurtT -= dt; if (e.hurtT <= 0 && e.hurtFace) { e.hurtFace = false; e.img.setTexture(e.tex); } }
      if (e.boss) continue;
      if (this.iceT > 0) { if (!e.hurtFace && e.img.texture.key !== e.tex + '_ice') e.img.setTexture(e.tex + '_ice'); e.iced = true; e.img.setPosition(e.x + (this.iceT < 1 ? Math.sin(this.t * 60) : 0), e.y).setDepth(e.y); continue; }   // 녹기 직전에는 부르르
      if (e.iced) { e.iced = false; if (!e.hurtFace) e.img.setTexture(e.tex); }
      const s = Math.sin(this.t * 9 + e.phase), q = (e.hurtT > 0 ? e.hurtT / HURT_FACE * 0.2 : 0) + (e.ai === 'spit' && e.spitT < 0.35 ? 0.16 : 0);
      if (e.fuse > 0) { const k = 1 + (1 - e.fuse / ENEMIES[e.type].fuse) * 0.45; e.img.setPosition(e.x, e.y).setDepth(e.y).setScale(TS * k); continue; }
      e.img.setPosition(e.x, e.y - (e.hop || Math.max(0, s) * 2)).setDepth(e.y).setScale(TS * (1 + 0.06 * s + q), TS * (1 - 0.07 * s - q));
    }
  }

  // 폭탄 슬라임: 가까이 오면 멈춰서 부풀다가 펑. 터지기 전에 물리치면 다른 슬라임만 다친다. 터졌으면 true
  bombStep(e, dist, dt) {
    const d = ENEMIES[e.type], p = this.p;
    if (e.fuse > 0) {
      if (e.warn) e.warn.setPosition(e.x, e.y);
      e.fuse -= dt;
      if (e.fuse > 0) return false;
      e.fuse = 0;
      if (Math.hypot(p.x - e.x, p.y - e.y) < d.area + p.r * 0.5) this.hurtPlayer(d.boom * this.hard.dmg, 'bomb_boom');
      if (d.shards) for (let i = 0; i < d.shards; i++) this.spit(e.x, e.y, (i + 0.5) / d.shards * Math.PI * 2, 130, 8, 'icicle_shard');
      this.killEnemy(e, false);
      this.bombBlast(e);
      return true;
    }
    if (dist < 62) {
      e.fuse = d.fuse;
      const w = this.add.image(e.x, e.y, 'warn').setScale(TS * d.area / 60).setAlpha(0.75);
      this.auraL.add(w);
      e.warn = w;
      Sound.play('jump');
    }
    return false;
  }
  bombBlast(e) {
    const d = ENEMIES[e.type];
    // 바로 터뜨리지 않고 불꽃 줄에 넣는다 (연달아 터질 때 계산이 겹겹이 쌓이지 않게)
    this.bursts.push({ x: e.x, y: e.y, t: 0.05, c: { dmg: d.hurt * hpScale(this.t) * this.hard.hp, raw: true, area: d.area, small: true, color: d.color } });
  }

  // 퉤퉤 슬라임: 거리를 두고 서서 침방울을 쏜다. 걷는 빠르기 배수를 돌려준다
  spitStep(e, dx, dy, dist, dt) {
    const d = ENEMIES[e.type];
    if (dist > d.range) { e.spitT = Math.max(e.spitT, 0.6); return 1; }
    e.spitT -= dt;
    if (e.spitT <= 0) {
      e.spitT = d.every;
      this.spit(e.x, e.y, Math.atan2(dy, dx), d.shotSpeed, d.shot, this.stage > 1 ? e.type + '_shot' : 'spit_shot');
      Sound.play('jump');
    }
    return dist < d.range * 0.6 ? -0.5 : 0;
  }
  // 침방울 하나 (쏘는 적과 보스가 같이 쓴다). big: false 작은 것, true 보스 것, 'big' 커다란 것
  spit(x, y, a, speed, dmg, src, big = false) {
    const img = this.add.image(x, y, big === 'big' ? this.art.big : big ? this.art.shot : this.art.spit).setScale(TS);
    this.shotL.add(img);
    this.spits.push({ img, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: big ? 4.2 : 3.2, dmg: dmg * this.hard.dmg, src, r: big === 'big' ? 17 : big ? 7 : 5 });
  }

  // 보물 슬라임: 주인공에게서 도망 다니다가 시간이 지나면 사라진다. 사라졌으면 true
  goldCome() {
    const a = rand(0, 6.28), p = this.p;
    const e = this.spawnEnemy('gold', p.x + Math.cos(a) * 170, p.y + Math.sin(a) * 170);
    this.ring(e.x, e.y, 60, 0xffd84a, 0.5); this.fxSpark.explode(16, e.x, e.y);
    this.banner = { text: '보물 슬라임이다! 도망가기 전에 잡아요', until: this.t + 2.5 };
    Sound.play('evolve');
  }
  goldStep(e, dx, dy, dist, dt) {
    e.life -= dt;
    if (e.life <= 0) { this.killEnemy(e, false); return true; }
    const a = Math.atan2(-dy, -dx) + Math.sin(this.t * 1.7 + e.phase) * 1.1, v = dist < 260 ? e.speed : e.speed * 0.25;
    e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt;
    if (Math.random() < dt * 8) this.fxDot.explode(1, e.x + rand(-10, 10), e.y + rand(-12, 6));
    return false;
  }
  goldGot(e) {
    this.bonus += ENEMIES.gold.coins;
    this.fxSpark.explode(30, e.x, e.y); this.ring(e.x, e.y, 90, 0xffd84a, 0.5);
    for (let i = 0; i < 10; i++) this.dropGem(e.x + rand(-45, 45), e.y + rand(-45, 45), 6);
    this.dmgText(e.x, e.y - 30, `황금 모이 +${ENEMIES.gold.coins}`, true, '#ffd84a');
    Sound.play('bossdown');
  }

  updateSpits(dt) {
    const p = this.p;
    for (let i = this.spits.length - 1; i >= 0; i--) {
      const s = this.spits[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      const k = 1 + Math.sin(this.t * 14) * 0.12;
      s.img.setPosition(s.x, s.y).setScale(TS * k, TS * (2 - k));
      const hit = (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (p.r + s.r) ** 2;
      if (hit) this.hurtPlayer(s.dmg, s.src);
      if (hit || s.life <= 0) { this.fxPuff.explode(2, s.x, s.y); s.img.destroy(); this.spits.splice(i, 1); }
    }
  }

  // ---------- 보스 ----------
  // 쫓아오다가(chase) → 웅크리고(windup) → 기술 하나(def.moves 차례대로) → 다시 쫓아온다
  updateBoss(e, dt) {
    const b = e.boss, p = this.p, def = b.def, angry = e.hp < e.maxHp * 0.4;
    b.timer -= dt;
    const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
    let sx = 1, sy = 1;
    if (b.state === 'chase') {
      const v = def.keep && dist < def.keep ? -0.5 : 1;   // 퉤퉤 대왕은 거리를 둔다
      e.x += dx / dist * e.speed * v * dt;
      e.y += dy / dist * e.speed * v * dt;
      const s = Math.sin(this.t * (angry ? 11 : 6)); sx = 1 + 0.05 * s; sy = 1 - 0.06 * s;
      if (b.timer <= 0 || dist > 520) {
        b.move = dist > 520 ? 'slam' : def.moves[b.n++ % def.moves.length];   // 멀어지면 뛰어서 따라온다
        b.rep = b.move === 'dash' ? def.dashes || 1 : 1;
        this.bossWindup(e, angry ? 0.45 : 0.6);
      }
    } else if (b.state === 'windup') {
      const k = Math.min(1, 1 - b.timer / b.dur); sx = 1 + 0.18 * k; sy = 1 - 0.22 * k;
      if (b.timer <= 0) { b.state = 'act'; b.dur = b.timer = 0.3; this['boss_' + b.move](e, angry); }
    } else if (b.state === 'jump') {
      const k = Math.min(1, 1 - b.timer / b.dur);
      e.x = b.sx + (b.tx - b.sx) * k; e.y = b.sy + (b.ty - b.sy) * k;
      e.h = Math.sin(Math.PI * k) * 140;
      sx = 0.9; sy = 1.12;
      e.warn.setScale(TS * (e.r + 46) / 60 * (0.3 + 0.7 * k)).setAlpha(0.4 + 0.6 * k);
      if (b.timer <= 0) this.bossLand(e);
    } else if (b.state === 'dash') {
      e.x += Math.cos(b.a) * 470 * dt; e.y += Math.sin(b.a) * 470 * dt;
      sx = 1.2; sy = 0.84;
      if (Math.random() < dt * 30) this.fxPuff.explode(1, e.x, e.y + e.r * 0.6);
      if (b.timer <= 0) { if (--b.rep > 0) this.bossWindup(e, angry ? 0.38 : 0.5); else this.bossRest(e, angry); }
    } else if (b.state === 'blink') {   // 사라졌다가 표시한 자리에 나타난다
      e.img.setAlpha(Math.max(0, b.timer / b.dur * 2 - 1)); e.shadow.setVisible(false);
      e.warn.setScale(TS * (e.r + 20) / 60 * (1.3 - 0.3 * (1 - b.timer / b.dur))).setAlpha(0.9);
      if (b.timer <= 0) this.blinkEnd(e, angry);
    } else if (b.state === 'pull') {   // 끌어당기다가 사방으로 쏜다. 반대로 걸으면 벗어난다
      if (dist < 460) { const f = 92 * dt; p.x -= dx / dist * f; p.y -= dy / dist * f; }
      b.shotT -= dt;
      if (b.shotT <= 0) { b.shotT = 0.3; const im = this.add.image(e.x, e.y, 'ring').setTint(e.color).setScale(TS * 5).setAlpha(0); this.fxL.add(im); this.tweens.add({ targets: im, scale: 0.1, alpha: 0.9, duration: 480, onComplete: () => im.destroy() }); }
      sx = sy = 1 + 0.07 * Math.sin(this.t * 20);
      if (b.timer <= 0) { b.move = 'ring'; b.state = 'act'; b.dur = b.timer = 0.3; this.boss_ring(e, angry, true); }
    } else if (b.state === 'spin') {
      // 소용돌이: 돌면서 두 갈래로 계속 쏜다
      b.shotT -= dt;
      if (b.shotT <= 0) { b.shotT = 0.13; b.a += 0.37; for (const o of [0, Math.PI]) this.spit(e.x, e.y, b.a + o, 120, def.shot, def.tex + '_shot', true); Sound.play('shoot'); }
      sx = 1 + 0.1 * Math.sin(this.t * 24); sy = 1 - 0.1 * Math.sin(this.t * 24);
      if (b.timer <= 0) this.bossRest(e, angry);
    } else {   // act: 쏘거나 부른 뒤 잠깐 부푼 채 멈춤
      const k = Math.max(0, b.timer / b.dur); sx = 1 - 0.1 * k; sy = 1 + 0.16 * k;
      if (b.timer <= 0) { if (b.again) { b.again = false; this['boss_' + b.move](e, angry, true); b.dur = b.timer = 0.3; } else this.bossRest(e, angry); }
    }
    e.kbx = e.kby = 0;
    const z = b.split || b.clone ? 0.76 : 1;   // 쪼개진 보스는 작다
    e.img.setPosition(e.x, e.y - e.h).setDepth(e.y).setScale(TS * sx * z, TS * sy * z);
    e.shadow.setPosition(e.x, e.y + e.r * 0.7).setAlpha(1 - e.h / 220);
    if (def.split && !b.split && !b.clone && !e.air && e.hp < e.maxHp * 0.5 && e.alive) this.bossSplit(e);
  }

  bossWindup(e, sec) {
    const b = e.boss;
    b.state = 'windup'; b.dur = b.timer = sec;
    if (b.move !== 'dash') return;
    // 돌진할 길을 미리 보여 준다
    const p = this.p, L = 300;
    b.a = Math.atan2(p.y - e.y, p.x - e.x);
    if (!e.lane) { e.lane = this.add.image(0, 0, 'lane').setOrigin(0, 0.5); this.auraL.add(e.lane); }
    e.lane.setVisible(true).setPosition(e.x, e.y).setRotation(b.a).setDisplaySize(L, e.r * 1.7).setAlpha(0);
    this.tweens.add({ targets: e.lane, alpha: 1, duration: sec * 500 });
  }
  bossRest(e, angry) { const b = e.boss; b.state = 'chase'; b.timer = rand(1.7, 2.8) * (angry ? 0.65 : 1); }

  // 기술들 (이름은 data.js BOSSES의 moves)
  boss_slam(e) {
    const b = e.boss, p = this.p;
    b.state = 'jump'; b.dur = b.timer = 0.9; b.sx = e.x; b.sy = e.y; b.tx = p.x; b.ty = p.y;
    e.air = true;
    e.warn.setPosition(b.tx, b.ty).setVisible(true).setScale(0).setAlpha(0.4);
    Sound.play('jump');
  }
  boss_dash(e) {
    const b = e.boss;
    b.state = 'dash'; b.dur = b.timer = 0.6;
    if (e.lane) e.lane.setVisible(false);
    Sound.play('roar');
  }
  // 물벽: 한 줄로 늘어서서 밀려온다. 가운데 어딘가에 빈틈이 있다
  boss_wall(e, angry, again = false) {
    const def = e.boss.def, a = Math.atan2(this.p.y - e.y, this.p.x - e.x), n = 13, hole = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      if (Math.abs(i - hole) <= 1) continue;
      const o = (i - (n - 1) / 2) * 32;
      this.spit(e.x - Math.sin(a) * o, e.y + Math.cos(a) * o, a, angry ? 150 : 128, def.shot, def.tex + '_shot', true);
    }
    if (angry && !again) e.boss.again = true;
    Sound.play('thud');
  }
  // 커다란 덩이 세 개 (화나면 다섯)
  boss_big(e, angry) {
    const def = e.boss.def, a = Math.atan2(this.p.y - e.y, this.p.x - e.x), n = angry ? 5 : 3;
    for (let i = 0; i < n; i++) this.spit(e.x, e.y, a + (i - (n - 1) / 2) * 0.42, 170, def.shot * 1.5, def.tex + '_big', 'big');
    Sound.play('boom');
  }
  // 사라졌다가 주인공 옆에 나타나며 여덟 방울
  boss_blink(e) {
    const b = e.boss, a = rand(0, 6.28);
    b.state = 'blink'; b.dur = b.timer = 0.9; b.tx = this.p.x + Math.cos(a) * 160; b.ty = this.p.y + Math.sin(a) * 160;
    e.air = true; e.warn.setPosition(b.tx, b.ty).setVisible(true);
    this.fxPuff.explode(12, e.x, e.y); Sound.play('jump');
  }
  blinkEnd(e, angry) {
    const b = e.boss, def = b.def;
    e.x = b.tx; e.y = b.ty; e.air = false; e.img.setAlpha(1); e.shadow.setVisible(true); e.warn.setVisible(false);
    this.fxPuff.explode(14, e.x, e.y); this.ring(e.x, e.y, e.r + 40, e.color, 0.4);
    const n = angry ? 12 : 8;
    for (let i = 0; i < n; i++) this.spit(e.x, e.y, i / n * Math.PI * 2, 120, def.shot, def.tex + '_shot', true);
    Sound.play('zap');
    this.bossRest(e, angry);
  }
  // 빛줄기: 길을 보여 준 뒤 번쩍. 두 번째는 사이사이로
  boss_beam(e, angry, again = false) {
    const n = angry ? 7 : 5, a = Math.atan2(this.p.y - e.y, this.p.x - e.x) + (again ? Math.PI / n : 0), sec = 0.95 + (again ? 0.5 : 0);
    for (let i = 0; i < n; i++) this.addBeam(e.x, e.y, a + i / n * Math.PI * 2, sec, e.boss.def.shot * 1.6, e.boss.def.tex + '_beam');
    if (!again) e.boss.again = true;
    Sound.play('warn');
  }
  addBeam(x, y, a, sec, dmg, src) {
    const lane = this.add.image(x, y, 'lane').setOrigin(0, 0.5).setRotation(a).setDisplaySize(620, 30).setAlpha(0);
    this.auraL.add(lane);
    this.beams.push({ x, y, a, t: sec, sec, on: 0.28, dmg: dmg * this.hard.dmg, src, lane });
  }
  updateBeams(dt) {
    const G = this.beamG, p = this.p;
    G.clear();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const B = this.beams[i];
      if (B.t > 0) { B.t -= dt; B.lane.setAlpha(Math.min(1, 1.3 - B.t / B.sec)); if (B.t <= 0) { B.lane.setVisible(false); Sound.play('zap'); } continue; }
      B.on -= dt;
      if (B.on <= 0) { B.lane.destroy(); this.beams.splice(i, 1); continue; }
      const c = Math.cos(B.a), s = Math.sin(B.a), k = Math.min(1, B.on / 0.14), x2 = B.x + c * 620, y2 = B.y + s * 620;
      G.lineStyle(26 * k, INKX, 0.5); G.lineBetween(B.x, B.y, x2, y2); G.lineStyle(20 * k, 0x8ff5ff, 1); G.lineBetween(B.x, B.y, x2, y2); G.lineStyle(8 * k, 0xffffff, 1); G.lineBetween(B.x, B.y, x2, y2);
      const dx = p.x - B.x, dy = p.y - B.y, al = dx * c + dy * s;
      if (al > 0 && al < 620 && Math.abs(dy * c - dx * s) < 10 + p.r * 0.6) this.hurtPlayer(B.dmg, B.src);
    }
  }
  boss_pull(e, angry) { const b = e.boss; b.state = 'pull'; b.dur = b.timer = angry ? 2.8 : 2.2; b.shotT = 0; Sound.play('roar'); }
  // 부채꼴로 두 번
  boss_fan(e, angry, again = false) {
    const def = e.boss.def, a = Math.atan2(this.p.y - e.y, this.p.x - e.x), n = angry ? 7 : 5;
    for (let i = 0; i < n; i++) this.spit(e.x, e.y, a + (i - (n - 1) / 2) * 0.24 + (again ? 0.12 : 0), 165, def.shot, def.tex + '_shot', true);
    if (!again) e.boss.again = true;
    Sound.play('jump');
  }
  // 둥글게 사방으로 두 번 (두 번째는 사이사이로)
  boss_ring(e, angry, again = false) {
    const def = e.boss.def, n = angry ? 16 : 12;
    for (let i = 0; i < n; i++) this.spit(e.x, e.y, (i + (again ? 0.5 : 0)) / n * Math.PI * 2, 115, def.shot, def.tex + '_shot', true);
    if (!again) e.boss.again = true;
    Sound.play('boom');
  }
  boss_spin(e, angry) { const b = e.boss; b.state = 'spin'; b.dur = b.timer = angry ? 2.6 : 1.9; b.shotT = 0; b.a = rand(0, 6.28); }
  // 폭탄 비: 첫 발은 주인공 자리, 나머지는 둘레에
  boss_rain(e, angry) {
    const p = this.p, def = e.boss.def, n = angry ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), r = i ? rand(60, 190) : 0;
      this.dropBomb(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 1.15 + i * 0.13, 56, def.bomb, def.tex + '_bomb');
    }
    Sound.play('warn');
  }
  boss_summon(e, angry) {
    const n = angry ? 8 : 6, type = e.boss.def.minion;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, m = this.spawnEnemy(type, e.x + Math.cos(a) * (e.r + 18), e.y + Math.sin(a) * (e.r + 18)); m.kbx = Math.cos(a) * 260; m.kby = Math.sin(a) * 260; }
    this.ring(e.x, e.y, e.r + 60, e.color, 0.45);
    Sound.play('roar');
  }

  dropBomb(x, y, sec, r, dmg, src) {
    const warn = this.add.image(x, y, 'warn').setScale(TS * r / 60).setAlpha(0), img = this.add.image(x, y - 500, this.art.fall).setScale(TS * 1.3);
    this.auraL.add(warn); this.fxL.add(img);
    const f = { warn, img, x, y, r, t: sec, sec, dmg: dmg * this.hard.dmg, src, foe: 0 };   // foe: 적에게 주는 피해 (별똥별)
    this.falls.push(f);
    return f;
  }
  updateFalls(dt) {
    const p = this.p;
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i];
      f.t -= dt;
      const k = Math.min(1, Math.max(0, f.t) / 0.45);   // 마지막 0.45초 동안 떨어진다
      f.img.setPosition(f.x, f.y - k * 500).setVisible(k < 1);
      const a0 = this.S.night ? 0.6 : 0.35; f.warn.setAlpha(a0 + (1 - a0) * (1 - f.t / f.sec));
      if (f.t > 0) continue;
      f.warn.destroy(); f.img.destroy(); this.falls.splice(i, 1);
      this.ring(f.x, f.y, f.r, 0xff8a75, 0.35); this.fxSpark.explode(8, f.x, f.y); this.shake(90, 0.005); Sound.play('boom');
      if (f.dmg && Math.hypot(p.x - f.x, p.y - f.y) < f.r + p.r * 0.5) this.hurtPlayer(f.dmg, f.src);
      if (f.foe) { const hit = f.foe * hpScale(this.t) * this.hard.hp; this.query(f.x, f.y, f.r + this.maxR, (e) => { if (Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r * 0.5) this.hitEnemy(e, hit, e.x - f.x, e.y - f.y, 200, true, '', true); }); }
    }
  }

  // 쌍둥이 대왕: 남은 체력을 나눠 가진 반쪽 둘이 된다. 보상은 원래 쪽(clone 아님)만
  halfBoss(e, clone) {
    e.r = e.boss.def.r * 0.76; e.speed *= 1.2;
    e.shadow.setScale(TS * e.r / 28);
    e.boss.clone = clone; e.boss.split = !clone;
  }
  bossSplit(e) {
    const c = this.spawnBoss(e.boss.def, true), hp = e.hp * 0.6;
    this.halfBoss(e, false); this.halfBoss(c, true);
    e.hp = c.hp = hp; e.maxHp = c.maxHp = hp;
    c.x = e.x + 50; c.y = e.y; e.x -= 50;
    c.boss.n = 1; c.boss.timer = 1.2; e.boss.timer = 2; e.boss.state = 'chase';
    if (e.lane) e.lane.setVisible(false);
    this.boss = e;
    this.banner = { text: '둘로 쪼개졌어요!', until: this.t + 2, big: true };
    this.ring(e.x + 50, e.y, 130, e.color, 0.5); this.fxPuff.explode(20, e.x + 50, e.y);
    this.shake(260, 0.01); Sound.play('pop'); Sound.play('roar');
  }

  bossLand(e) {
    const b = e.boss, def = b.def, p = this.p;
    e.air = false; e.h = 0;
    this.bossRest(e, e.hp < e.maxHp * 0.4);
    e.warn.setVisible(false);
    this.ring(e.x, e.y + e.r * 0.4, e.r + 50, 0xffffff, 0.45);
    this.fxPuff.explode(14, e.x, e.y + e.r * 0.6);
    this.shake(260, 0.012);
    Sound.play('thud');
    const dx = p.x - e.x, dy = p.y - e.y;
    if (dx * dx + dy * dy < (e.r + 46) ** 2) { p.hurtCd = 0; this.hurtPlayer(def.slam * this.hard.dmg, def.tex + '_slam'); }
  }

  shake(ms, power) { if (save.data.opt.shake) this.cam.shake(ms, power * SHAKE); }

  // 주인공 그림 바꾸기 (같은 그림이면 건너뜀). 레벨에 따른 모습(목도리·망토·왕관)이 이름에 붙는다
  setFrame(suffix) {
    const f = (this.p.look ? '_t' + this.p.look : '') + suffix;
    if (this.p.frame === f) return;
    this.p.frame = f;
    this.pImg.setTexture(this.ch.tex + f);
  }

  // 레벨 10·20·30: 한 단계 멋진 모습으로
  updateLook() {
    const p = this.p, n = lookOf(this.level);
    if (n <= p.look) return;
    p.look = n; p.lookT = 0.5;
    this.banner = { text: `${this.ch.name}가 ${LOOKS[n - 1].text}`, until: this.t + 2.5, big: true };
    this.ring(p.x, p.y, 110, 0xffd84a, 0.6);
    this.fxSpark.explode(30, p.x, p.y);
  }

  hurtPlayer(dmg, from = '') {
    const p = this.p;
    if (this.dbg.god || p.hurtCd > 0 || p.safeT > 0 || this.over) return;
    this.cause = from;
    p.hp -= dmg; p.hurtCd = 0.6; p.hurtT = 0.4;
    this.pImg.setTintFill(0xff6b6b);
    this.time.delayedCall(90, () => this.pImg.clearTint());
    this.shake(140, 0.007);
    Sound.play('hurt');
    this.hud.flashHurt && this.hud.flashHurt();
    if (p.hp <= 0) { p.hp = 0; if (this.revives > 0) this.revive(); else this.die(); }
  }

  // src: 때린 무기 (결과 화면의 무기별 피해). raw: 내 공격력 강화를 곱하지 않는 피해 (폭탄 슬라임)
  hitEnemy(e, dmg, kx = 0, ky = 0, kb = 0, quiet = false, src = '', raw = false) {
    if (!e.alive || e.lie > 0) return;
    if (e.shell) dmg *= 0.25;
    const crit = Math.random() < 0.1 || e.nap > 0;
    const d = Math.max(1, Math.round(dmg * (raw ? 1 : this.dmgMul) * (crit ? 2 : 1)));
    if (src) this.dmg[src] = (this.dmg[src] || 0) + Math.min(d, Math.max(0, e.hp));   // 남은 체력까지만 센다
    e.hp -= d;
    e.flash = 0.07; e.img.setTintFill(0xffffff);
    e.hurtT = HURT_FACE;
    if (!e.hurtFace) { e.hurtFace = true; e.img.setTexture(e.tex + '_hurt'); }
    if (kb) { const l = Math.hypot(kx, ky) || 1; e.kbx += kx / l * kb; e.kby += ky / l * kb; }
    this.dmgText(e.x, e.y - e.r - (e.h || 0), d, crit, '', e);
    if (!quiet) Sound.play('hit');
    if (e.hp <= 0) this.killEnemy(e);
  }

  killEnemy(e, drop = true) {
    if (drop && e.ai === 'bones' && !e.risen && !e.boss) {   // 해골은 한 번 더 일어난다
      const d = ENEMIES[e.type];
      e.risen = e.ghost = true; e.lie = d.lie; e.hp = e.maxHp = e.maxHp * 0.5; this.face(e, d.tex + '_bones'); this.fxPuff.explode(5, e.x, e.y); Sound.play('pop');
      return;
    }
    e.alive = false; e.txt = null;
    if (e.warn && !e.boss) { e.warn.destroy(); e.warn = null; }
    const img = e.img;
    img.clearTint();
    this.tweens.add({
      targets: img, scaleX: TS * 1.4, scaleY: TS * 0.6, alpha: 0, duration: 140, ease: 'Quad.easeOut',
      onComplete: () => { img.setVisible(false); this.enemyPool.push({ img }); },
    });
    this.fxPuff.explode(e.boss ? 24 : 4, e.x, e.y);
    if (e.boss) {
      e.shadow.destroy(); e.warn.destroy(); if (e.lane) { e.lane.destroy(); e.lane = null; }
      if (this.boss === e) this.boss = this.enemies.find((o) => o.alive && o.boss) || null;
    }
    if (!drop) return;
    this.kills++;
    Sound.play('pop');
    const d = ENEMIES[e.type], id = e.boss ? e.boss.def.tex : e.type;
    const clone = e.boss && e.boss.clone;
    if (clone) { for (let i = 0; i < 6; i++) this.dropGem(e.x + rand(-40, 40), e.y + rand(-40, 40), 8); return; }   // 쪼개진 반쪽은 보상 없이 사탕만
    if (e.boss || !d.child) this.seen[id] = (this.seen[id] || 0) + 1;
    if (e.boss) return this.bossDown(e);
    this.dropGem(e.x, e.y, e.xp);
    if (e.ai === 'gold') this.goldGot(e);
    if (e.lead) { this.dropItem(e.x, e.y, this.randItem()); this.ring(e.x, e.y, 80, 0xff8fab, 0.4); this.fxSpark.explode(16, e.x, e.y); } else if (this.itemCd <= 0 && Math.random() < ITEM_RATE) { this.itemCd = ITEM_GAP; this.dropItem(e.x, e.y, this.randItem()); }
    if (Math.random() < (d.big ? 0.05 : 0.0025)) this.dropItem(e.x + 8, e.y);
    if (d.split) for (let i = 0; i < d.split; i++) { const s = i % 2 ? 1 : -1, b = this.spawnEnemy(d.into, e.x + s * 10, e.y); b.kbx = s * 190; }
    if (e.ai === 'bomb') this.bombBlast(e);
  }

  bossDown(e) {
    const def = e.boss.def;
    this.shake(500, 0.015);
    if (def.king) { this.spits.forEach((s) => { s.life = 0; }); this.falls.forEach((f) => { f.dmg = 0; }); this.beams.forEach((b) => { b.dmg = 0; }); }
    this.slowMo = 0.7;
    this.cam.flash(180, 255, 250, 225);
    Sound.play('bossdown');
    this.fxSpark.explode(40, e.x, e.y);
    this.ring(e.x, e.y, 160, 0xffd84a, 0.6);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, r = rand(20, 70);
      this.dropGem(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, i % 3 ? 4 : 10);
    }
    this.dropItem(e.x, e.y);
    this.time.delayedCall(700, () => this.gems.forEach((g) => (g.pull = true)));
    this.pending++;
    this.bossKills++;
    if (def.king) this.kingDown = true;
    this.banner = { text: `${eul(def.name)} 물리쳤어요! ${def.king ? '황금 모이 듬뿍!' : '보너스 강화!'}`, until: this.t + 3, big: true };
  }

  compact() {
    let j = 0;
    for (let i = 0; i < this.enemies.length; i++) if (this.enemies[i].alive) this.enemies[j++] = this.enemies[i];
    this.enemies.length = j;
  }

  // ---------- 무기 ----------
  nearest(n, range) {
    const p = this.p, r2 = range * range, list = [];
    for (const e of this.enemies) {
      if (!e.alive || e.air || e.ghost) continue;
      const d2 = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d2 < r2) list.push([d2, e]);
    }
    list.sort((a, b) => a[0] - b[0]);
    return list.slice(0, n).map((x) => x[1]);
  }

  updateWeapons(dt) {
    const p = this.p, W = this.weapons, st = this.st;
    // 별
    if (W.star) {
      const s = this.ws.star, c = st.star;
      s.cd -= dt;
      if (s.cd <= 0) {
        const targets = this.nearest(c.count, 430);
        if (targets.length) {
          for (let i = 0; i < c.count; i++) {
            const e = targets[i % targets.length];
            const a = Math.atan2(e.y - p.y, e.x - p.x) + (i >= targets.length ? (i % 2 ? 0.25 : -0.25) : 0);
            this.fireStar(a, c);
          }
          Sound.play('shoot');
          s.cd = c.cd * this.cdMul;
        } else s.cd = 0.1;
      }
    }
    // 하트
    const hs = this.ws.heart;
    if (W.heart) {
      const c = st.heart, n2 = c.n2 || 0, hr = n2 ? 13 : 10;   // 진화하면 바깥 겹(n2개)이 반대로 돈다
      while (hs.imgs.length < c.n + n2) { const im = this.add.image(0, 0, 'heart').setScale(TS); this.shotL.add(im); hs.imgs.push(im); }
      if (n2 && !hs.evo) { hs.evo = true; hs.imgs.forEach((im) => im.setTexture('heart2')); }
      hs.ang += c.spd * dt;
      hs.imgs.forEach((im, i) => {
        const out = i >= c.n, r = out ? c.r2 : c.r;
        const a = out ? -hs.ang * 0.75 + ((i - c.n) / n2) * Math.PI * 2 : hs.ang + (i / c.n) * Math.PI * 2;
        const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
        im.setPosition(x, y).setScale(TS * (1 + 0.1 * Math.sin(this.t * 10 + i)));
        this.query(x, y, hr + this.maxR, (e) => {
          const min = e.r + hr;
          if ((e.x - x) ** 2 + (e.y - y) ** 2 < min * min && this.t - e.hitHeart > 0.42) {
            e.hitHeart = this.t;
            this.hitEnemy(e, c.dmg, e.x - p.x, e.y - p.y, 170, false, 'heart');
          }
        });
      });
    }
    // 비눗방울
    if (W.bubble) {
      const b = this.ws.bubble, c = st.bubble;
      if (!b.img) { b.img = this.add.image(0, 0, 'aura'); this.auraL.add(b.img); }
      if (c.wave) {
        if (!b.evo) { b.evo = true; b.img.setTexture('aura2'); }
        b.wave -= dt;
        if (b.wave <= 0) { b.wave = c.wave; this.bubbleWave(c); }
      }
      b.img.setPosition(p.x, p.y).setScale(TS * c.r / 60 * (1 + 0.03 * Math.sin(this.t * 5))).setRotation(this.t * 0.6);
      b.cd -= dt;
      if (b.cd <= 0) {
        b.cd = c.cd * this.cdMul;
        let any = false;
        this.query(p.x, p.y, c.r + this.maxR, (e) => {
          const min = c.r + e.r * 0.5;
          if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < min * min) {
            e.slowT = 0.7; e.slow = c.slow; any = true;
            this.hitEnemy(e, c.dmg, 0, 0, 0, true, 'bubble');
          }
        });
        if (any) {
          Sound.play('hit');
          for (let i = 0; i < 2; i++) { const a = rand(0, 6.28); this.fxBubble(p.x + Math.cos(a) * c.r * 0.8, p.y + Math.sin(a) * c.r * 0.8); }
        }
      }
    }
    // 폭죽
    if (W.rocket) {
      const r = this.ws.rocket, c = st.rocket;
      r.cd -= dt;
      if (r.cd <= 0) {
        const cand = this.nearest(12, 340);
        if (cand.length) {
          for (let i = 0; i < c.count; i++) {
            const e = cand[Math.floor(Math.random() * cand.length)];
            this.fireRocket(e.x, e.y, c, i);
          }
          r.cd = c.cd * this.cdMul;
        } else r.cd = 0.2;
      }
    }
    // 번개 구름: 둘레의 아무 슬라임 머리 위에 번개
    if (W.cloud) {
      const r = this.ws.cloud, c = st.cloud;
      r.cd -= dt;
      if (r.cd <= 0) {
        const cand = this.nearest(40, 340), boss = cand.find((x) => x.boss);   // 보스가 가까이 있으면 번개 절반은 보스에게
        for (let i = 0; i < c.count && cand.length; i++) {
          const e = (i % 2 === 0 && boss) || cand.splice(Math.floor(Math.random() * cand.length), 1)[0]; this.lightning(e.x, e.y, c);
        }
        r.cd = cand.length || r.cd < 0 ? c.cd * this.cdMul : 0.2;
      }
    }
    // 꽃잎 부메랑
    if (W.petal) {
      const r = this.ws.petal, c = st.petal;
      r.cd -= dt;
      if (r.cd <= 0) {
        const near = this.nearest(1, 330)[0];
        if (near) {
          const a0 = Math.atan2(near.y - p.y, near.x - p.x);
          for (let i = 0; i < c.count; i++) this.firePetal(a0 + i * Math.PI * 2 / c.count, c);
          Sound.play('shoot');
          r.cd = c.cd * this.cdMul;
        } else r.cd = 0.2;
      }
    }
    this.updateShots(dt);
    this.updateRockets(dt);
    this.updatePetals(dt);
  }

  lightning(x, y, c) {
    const evo = this.weapons.cloud >= EVO_LV, cl = this.add.image(x, y - 104, 'cloudy').setScale(0), b = this.add.image(x, y + 4, 'bolt').setOrigin(0.4, 1).setScale(TS, TS * 1.05);
    if (evo) cl.setTint(0xb39cff);
    this.fxL.add([b, cl]);
    this.tweens.add({ targets: cl, scale: TS, duration: 70, yoyo: true, hold: 190, onComplete: () => cl.destroy() });
    this.tweens.add({ targets: b, alpha: 0, duration: 170, delay: 110, onComplete: () => b.destroy() });
    this.ring(x, y, c.area, 0xfff3a0, 0.28);
    Sound.play('zap');
    let first = null;
    this.query(x, y, c.area + this.maxR, (e) => {
      const min = c.area + e.r * 0.5;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 < min * min) { first = first || e; this.hitEnemy(e, c.dmg, e.x - x, e.y - y, 90, true, 'cloud'); }
    });
    if (!c.chain) return;
    // 천둥 잔치: 가까운 다른 슬라임에게 튄다
    const list = [];
    this.query(x, y, 150, (e) => { const d = Math.hypot(e.x - x, e.y - y); if (d > c.area && d < 150) list.push([d, e]); });
    list.sort((a, b2) => a[0] - b2[0]).slice(0, c.chain).forEach(([d, e]) => {
      const im = this.add.image(x, y, 'bolt').setOrigin(0.5, 0).setScale(TS * 0.6, d / 96).setRotation(Math.atan2(e.y - y, e.x - x) - Math.PI / 2);
      this.fxL.add(im);
      this.tweens.add({ targets: im, alpha: 0, duration: 180, onComplete: () => im.destroy() });
      this.hitEnemy(e, c.chainDmg, 0, 0, 0, true, 'cloud');
    });
  }

  firePetal(a, c) {
    const evo = this.weapons.petal >= EVO_LV, img = this.add.image(this.p.x, this.p.y, evo ? 'petal2' : 'petal').setScale(0);
    this.shotL.add(img);
    this.petals.push({ img, a, c, k: 0, x0: this.p.x, y0: this.p.y, hit: new Set(), back: false, size: c.area / (evo ? 24 : 14) });
  }
  updatePetals(dt) {
    const p = this.p;
    for (let i = this.petals.length - 1; i >= 0; i--) {
      const s = this.petals[i], c = s.c;
      s.k += dt / (0.7 + c.range / 420);
      const k = Math.min(1, s.k), d = Math.sin(Math.PI * k) * c.range, a = s.a + Math.sin(Math.PI * 2 * k) * 0.22;   // 고리 모양으로 갔다 온다
      // 떠난 자리에서 지금 주인공 자리로 옮겨 가며 돌아온다
      const x = s.x0 + (p.x - s.x0) * k + Math.cos(a) * d, y = s.y0 + (p.y - s.y0) * k + Math.sin(a) * d;
      if (k > 0.5 && !s.back) { s.back = true; s.hit.clear(); }   // 갈 때 한 번, 올 때 한 번 맞는다
      s.img.setPosition(x, y).setRotation(this.t * 14).setScale(TS * s.size * Math.min(1, 0.3 + k * 6));
      this.query(x, y, c.area + this.maxR, (e) => {
        if (s.hit.has(e)) return;
        const min = e.r + c.area;
        if ((e.x - x) ** 2 + (e.y - y) ** 2 < min * min) { s.hit.add(e); this.hitEnemy(e, c.dmg, Math.cos(a), Math.sin(a), 90, false, 'petal'); }
      });
      if (k >= 1) { s.img.destroy(); this.petals.splice(i, 1); }
    }
  }

  // 무지개 방울: 방울 안팎의 슬라임을 바깥으로 밀어낸다
  bubbleWave(c) {
    const p = this.p, R = c.r + 30;
    [0xff8fab, 0xffd84a, 0x8ecbff].forEach((col, i) => this.ring(p.x, p.y, R - i * 14, col, 0.45 + i * 0.08));
    this.query(p.x, p.y, R + this.maxR, (e) => {
      const dx = e.x - p.x, dy = e.y - p.y, min = R + e.r * 0.5;
      if (dx * dx + dy * dy < min * min) this.hitEnemy(e, c.waveDmg, dx, dy, 520, true, 'bubble');
    });
    Sound.play('jump');
  }

  fireStar(a, c) {
    let s = this.shotPool.pop();
    if (!s) { s = { img: this.add.image(0, 0, 'star') }; this.shotL.add(s.img); }
    const evo = this.weapons.star >= EVO_LV;
    s.img.setTexture(evo ? 'star2' : 'star').setVisible(true).setScale(TS);
    Object.assign(s, {
      x: this.p.x, y: this.p.y, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed,
      life: 1.3, dmg: c.dmg, pierce: c.pierce, hit: new Set(), dead: false, evo, trail: 0,
    });
    this.shots.push(s);
  }

  updateShots(dt) {
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      s.img.setPosition(s.x, s.y).setRotation(this.t * 12);
      if (s.evo && (s.trail -= dt) <= 0) { s.trail = 0.05; this.fxDot.explode(1, s.x, s.y); }
      this.query(s.x, s.y, 7 + this.maxR, (e) => {
        if (s.dead || s.hit.has(e)) return;
        const min = e.r + 7;
        if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < min * min) {
          s.hit.add(e);
          this.hitEnemy(e, s.dmg, s.vx, s.vy, 120, false, 'star');
          if (--s.pierce <= 0) s.dead = true;
        }
      });
      if (s.life <= 0) s.dead = true;
      if (s.dead) { s.img.setVisible(false); this.fxDot.explode(3, s.x, s.y); }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      if (this.shots[i].dead) this.shotPool.push(this.shots.splice(i, 1)[0]);
    }
  }

  fireRocket(tx, ty, c, i) {
    const img = this.add.image(this.p.x, this.p.y, c.bursts ? 'rocket2' : 'rocket').setScale(TS);
    this.shotL.add(img);
    const side = i % 2 ? 1 : -1;
    this.rockets.push({ img, sx: this.p.x, sy: this.p.y, tx, ty, k: 0, dur: Math.max(0.35, Math.hypot(tx - this.p.x, ty - this.p.y) / 330), bend: side * rand(30, 70), c, trail: 0 });
    Sound.play('shoot');
  }

  updateRockets(dt) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      if ((b.t -= dt) <= 0) { this.bursts.splice(i, 1); this.explode(b.x, b.y, b.c); }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.k += dt / r.dur;
      const k = Math.min(1, r.k);
      const dx = r.tx - r.sx, dy = r.ty - r.sy, l = Math.hypot(dx, dy) || 1;
      const off = Math.sin(Math.PI * k) * r.bend;
      const x = r.sx + dx * k - dy / l * off, y = r.sy + dy * k + dx / l * off;
      const ang = Math.atan2(y - r.img.y, x - r.img.x);
      r.img.setPosition(x, y).setRotation(ang + Math.PI / 2).setScale(TS * Math.min(1, 0.25 + k * 4));   // 작게 나가서 커진다 (주인공을 가리지 않게)
      r.trail -= dt;
      if (r.trail <= 0) { r.trail = 0.03; this.fxDot.explode(1, x, y); }
      if (k >= 1) {
        r.img.destroy();
        this.rockets.splice(i, 1);
        this.explode(r.tx, r.ty, r.c);
      }
    }
  }

  explode(x, y, c) {
    this.ring(x, y, c.area, c.color || 0xffd84a, 0.35);
    this.fxSpark.explode(c.small ? 6 : 14, x, y);
    // 불꽃놀이: 둘레에서 작은 불꽃이 차례로 터진다
    if (c.bursts) {
      const a0 = rand(0, 6.28), d = c.area * 0.85;
      for (let i = 0; i < c.bursts; i++) {
        const a = a0 + (i / c.bursts) * Math.PI * 2;
        this.bursts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, t: 0.16 + i * 0.09, c: { dmg: c.burstDmg, area: c.burstArea, small: true, color: [0xff8fab, 0x8ecbff, 0x9ee6c4][i % 3] } });
      }
    }
    this.shake(80, 0.003);
    Sound.play('boom');
    this.query(x, y, c.area + this.maxR, (e) => {
      const min = c.area + e.r * 0.5;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 < min * min) this.hitEnemy(e, c.dmg, e.x - x, e.y - y, 260, true, c.raw ? '' : 'rocket', c.raw);
    });
  }

  // ---------- 사탕과 아이템 ----------
  dropGem(x, y, v) {
    if (this.gems.length > 360) {
      const g = this.gems[Math.floor(Math.random() * this.gems.length)];
      g.v += v; g.img.setTexture(g.v >= 8 ? 'candy3' : g.v >= 3 ? 'candy2' : 'candy1');
      return;
    }
    let g = this.gemPool.pop();
    if (!g) { g = { img: this.add.image(0, 0, 'candy1') }; this.gemL.add(g.img); }
    g.img.setTexture(v >= 8 ? 'candy3' : v >= 3 ? 'candy2' : 'candy1').setVisible(true).setScale(0);
    Object.assign(g, { x: x + rand(-4, 4), y: y + rand(-4, 4), v, pull: false, sp: 0, ph: rand(0, 6), item: null });
    this.tweens.add({ targets: g.img, scale: TS, duration: 180, ease: 'Back.easeOut' });
    this.gems.push(g);
  }

  // kind: 회복 딸기(berry) 또는 ITEMS. 아이템은 뒤에서 빛이 돌아 눈에 띈다
  dropItem(x, y, kind = 'berry') {
    const d = ITEMS[kind], img = this.add.image(x, y, d ? d.tex : 'berry').setScale(TS);
    const ray = d ? this.add.image(x, y, 'rays').setScale(TS * 0.42).setTint(0xffd84a) : null;
    if (ray) this.gemL.add(ray);
    this.gemL.add(img);
    this.items.push({ img, ray, kind, x, y, pull: false, sp: 0 });
  }
  randItem() {
    const ids = Object.keys(ITEMS); let r = Math.random() * ids.reduce((n, id) => n + ITEMS[id].w, 0);
    return ids.find((id) => (r -= ITEMS[id].w) < 0) || ids[0];
  }
  useItem(kind) {
    const p = this.p, d = ITEMS[kind];
    this.seen['it_' + kind] = (this.seen['it_' + kind] || 0) + 1;
    if (kind === 'magnet') { this.gems.forEach((g) => { g.pull = true; }); this.ring(p.x, p.y, 260, 0xff8fab, 0.5); Sound.play('levelup'); }
    if (kind === 'star') { p.starT = d.time; p.safeT = Math.max(p.safeT, d.time); this.ring(p.x, p.y, 120, 0xffd84a, 0.5); Sound.play('evolve'); }
    if (kind === 'ice') { this.iceT = d.time; this.ring(p.x, p.y, 260, 0x8ecbff, 0.5); this.cam.flash(160, 210, 240, 255); Sound.play('zap'); }
    if (kind === 'bomb') {
      const { w, h } = this.view, dmg = d.dmg * hpScale(this.t) * this.hard.hp;
      this.ring(p.x, p.y, 300, 0xffb37a, 0.5); this.cam.flash(160, 255, 240, 210); this.shake(260, 0.01); Sound.play('boom');
      for (const e of this.enemies.slice()) if (e.alive && !e.ghost && Math.abs(e.x - p.x) < w / 2 + 20 && Math.abs(e.y - p.y) < h / 2 + 20) this.hitEnemy(e, dmg, e.x - p.x, e.y - p.y, 260, true, '', true);
    }
    this.fxSpark.explode(20, p.x, p.y);
    this.banner = { text: `${d.name}! ${d.desc}`, until: this.t + 2.2 };
  }

  // 늘 주인공 쪽으로 곧장 날아온다. 옆으로 흐르는 속도가 없어서 주위를 돌지 않고, 갈수록 빨라지며 빨려든다
  pullStep(g, dt) {
    const p = this.p, dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
    if (!g.pull && d < this.magnet) g.pull = true;
    if (g.pull) {
      g.sp = Math.min(Math.max(g.sp, 140) + 1500 * dt, 650 + p.speed);
      const step = g.sp * dt;
      if (step >= d) return true;
      g.x += dx / d * step; g.y += dy / d * step;
      if (d < 50) g.img.setScale(TS * (0.5 + 0.5 * d / 50));   // 입으로 쏙 들어가듯 작아짐
    }
    return d < p.r + 4;
  }

  updateGems(dt) {
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      if (this.pullStep(g, dt)) {
        this.xp += g.v * this.xpMul;
        Sound.play('gem');
        g.img.setVisible(false);
        this.gemPool.push(this.gems.splice(i, 1)[0]);
        continue;
      }
      g.img.setPosition(g.x, g.y + (g.pull ? 0 : Math.sin(this.t * 4 + g.ph) * 1.5));
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (this.pullStep(it, dt)) {
        if (it.kind === 'berry') {
          this.p.hp = Math.min(this.p.maxHp, this.p.hp + 30);
          Sound.play('heal');
          this.dmgText(this.p.x, this.p.y - 30, '+30', false, '#7bd88f');
        } else this.useItem(it.kind);
        it.img.destroy(); if (it.ray) it.ray.destroy();
        this.items.splice(i, 1);
        continue;
      }
      it.img.setPosition(it.x, it.y + (it.pull ? 0 : Math.sin(this.t * 3) * 2));
      if (it.ray) it.ray.setPosition(it.x, it.y).setRotation(this.t);
    }
    let need = xpNeed(this.level);
    while (this.xp >= need) { this.xp -= need; this.level++; this.pending++; if (this.lvAt.length < 120) this.lvAt.push(Math.floor(this.t)); need = xpNeed(this.level); }
    this.updateLook();
  }

  openLevelUp() {
    this.inLevelUp = true;
    Sound.play('levelup');
    this.fxSpark.explode(24, this.p.x, this.p.y);
    this.ring(this.p.x, this.p.y, 70, 0xffd84a, 0.4);
    this.hud.releaseJoy && this.hud.releaseJoy();
    this.scene.pause();
    this.scene.launch('LevelUp', { choices: this.makeChoices() });
  }

  // ---------- 효과 ----------
  // 피해 숫자는 구워 둔 숫자 글꼴(num)로, 회복·알림 글자(color 있음)는 보통 글자로
  dmgText(x, y, v, crit, color, e = null) {
    const opt = save.data.opt.num;   // 0 끔, 1 치명타만, 2 보통 (회복·알림 글자는 늘 보임)
    if (!color && (opt === 0 || (opt === 1 && !crit))) return;
    if (!color) {
      // 같은 슬라임을 연달아 때리면 새 숫자를 띄우지 않고 떠 있는 숫자에 더한다
      const on = e && e.txt;
      if (on && on.e === e && on.life > 0.2 && !crit && !on.crit) {
        on.v += v; on.obj.setText(String(on.v)).setScale(1.25); on.life = Math.max(on.life, 0.45);
        return;
      }
      if (this.texts.length > TEXT_MAX && !crit) return;
      let n = this.numPool.pop();
      if (!n) { if (this.texts.length > TEXT_MAX * 2) return; n = { num: true, obj: this.add.bitmapText(0, 0, 'num', '').setOrigin(0.5).setLetterSpacing(NUM.tight) }; this.textL.add(n.obj); }
      n.obj.setFontSize(crit ? 38 : 21).setText(String(v)).setTint(crit ? 0xffd84a : 0xffffff).setPosition(x + rand(-8, 8), y).setVisible(true).setAlpha(1).setScale(crit ? 1.6 : 1.3);
      Object.assign(n, { life: crit ? 0.75 : 0.55, vy: crit ? -95 : -60, v, e, crit });
      if (e) e.txt = n;
      this.texts.push(n);
      return;
    }
    let t = this.textPool.pop();
    if (!t) {
      if (this.texts.length > TEXT_MAX * 2) return;
      t = { obj: this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '20px', color: '#fff', stroke: INK, strokeThickness: 5, resolution: DPR }).setOrigin(0.5) };
      this.textL.add(t.obj);
    }
    t.obj.setText(String(v)).setFontSize(crit ? 28 : 19).setColor(color || (crit ? '#ffd84a' : '#ffffff'))
      .setPosition(x + rand(-8, 8), y).setVisible(true).setAlpha(1).setScale(1.4);
    t.life = 0.6; t.vy = -70;
    this.texts.push(t);
  }

  ring(x, y, r, color, dur) {
    const img = this.add.image(x, y, 'ring').setTint(color).setScale(0).setAlpha(0.9);
    this.fxL.add(img);
    this.tweens.add({ targets: img, scale: TS * r / 50, alpha: 0, duration: dur * 1000, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
  }

  fxBubble(x, y) {
    const img = this.add.image(x, y, 'bubble').setScale(TS * rand(0.7, 1.3));
    this.fxL.add(img);
    this.tweens.add({ targets: img, y: y - 26, alpha: 0, duration: 600, onComplete: () => img.destroy() });
  }

  updateFx(dt) {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.obj.y += t.vy * dt; t.vy *= Math.exp(-5 * dt);
      t.obj.setScale(Math.max(1, t.obj.scale - dt * 4));
      if (t.life < 0.25) t.obj.setAlpha(Math.max(0, t.life / 0.25));
      if (t.life <= 0) { t.obj.setVisible(false); (t.num ? this.numPool : this.textPool).push(this.texts.splice(i, 1)[0]); }
    }
  }

  updateCamera() {
    const { w, h } = this.view;
    this.cam.scrollX = this.p.x - w / 2;
    this.cam.scrollY = this.p.y - h / 2;
    this.updateSky(w, h);
    if (this.snow) this.snow.frequency = this.ev && this.ev.kind === 'snow' ? 18 : 130;
    this.updateDeco(w, h);
    const T = 256, nx = Math.ceil(w / T) + 1, ny = Math.ceil(h / T) + 1;
    while (this.tiles.length < nx * ny) { const im = this.add.image(0, 0, this.art.ground).setOrigin(0).setScale(TS); this.groundL.add(im); this.tiles.push(im); }
    const x0 = Math.floor(this.cam.scrollX / T) * T, y0 = Math.floor(this.cam.scrollY / T) * T;
    this.tiles.forEach((im, i) => {
      if (i >= nx * ny) return im.setVisible(false);
      im.setVisible(true).setPosition(x0 + (i % nx) * T, y0 + Math.floor(i / nx) * T);
    });
  }

  updateSky(w, h) {
    const SKY = this.S.sky;
    let i = 1;
    while (i < SKY.length - 1 && SKY[i][0] < this.t) i++;
    const [t0, a] = SKY[i - 1], [t1, b] = SKY[i], k = Math.max(0, Math.min(1, (this.t - t0) / (t1 - t0)));
    const won = this.won ? (this.dawn = Math.min(1, (this.dawn || 0) + 0.012)) : (this.dawn = 0);   // 클리어하면 날이 밝는다
    // 정전: 0.5초 동안 어두워졌다가 끝나면 돌아온다
    const E = this.ev, dark = E && E.kind === 'dark' ? Math.max(0, Math.min(1, (E.all - E.t) * 2, E.t * 2)) * (1 - won) : 0;
    const mix = (s) => { const v = (((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) * (1 - dark * (s ? 0.62 : 0.5)); return Math.round(v + (255 - v) * won); };
    this.sky.setPosition(-20, -20).setSize(w + 40, h + 40).setFillStyle((mix(16) << 16) | (mix(8) << 8) | mix(0));
    this.sky.setVisible(this.sky.fillColor !== 0xffffff);
    const night = this.night() * (1 - won);
    this.halo.setPosition(this.p.x, this.p.y).setAlpha(Math.max(night * 0.3, dark * 0.62)).setScale(TS * (6 + dark * 3)).setVisible(night > 0);
    this.flies.forEach((f, j) => {
      f.setVisible(night > 0);
      if (!night) return;
      // 화면을 벗어나면 반대쪽에서 다시 나온다
      const wrap = (v, lo, size) => lo + ((((v - lo) % size) + size) % size);
      f.setPosition(wrap(j * 137 + Math.sin(this.t * 0.6 + j) * 30, this.cam.scrollX - 20, w + 40), wrap(j * 211 + Math.cos(this.t * 0.5 + j * 2) * 26, this.cam.scrollY - 20, h + 40));
      f.setAlpha(night * (0.45 + 0.45 * Math.sin(this.t * 2 + j * 1.7)));
    });
  }

  // 꽃밭·연못·버섯·돌·그루터기: 칸마다 자리가 정해져 있어서 돌아오면 그대로 있다
  updateDeco(w, h) {
    const X = this.cam.scrollX, Y = this.cam.scrollY, m = 90, need = new Set();
    for (let cx = Math.floor((X - m) / DECO); cx <= Math.floor((X + w + m) / DECO); cx++) for (let cy = Math.floor((Y - m) / DECO); cy <= Math.floor((Y + h + m) / DECO); cy++) {
      let n = Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); n = (n ^ (n >>> 16)) >>> 0;
      if (n % 100 >= 62) continue;
      const k = key(cx, cy); need.add(k);
      if (this.decos.has(k)) continue;
      const im = this.decoPool.pop() || this.add.image(0, 0, this.art.deco + 0);
      this.decoL.add(im);
      im.setTexture(this.art.deco + [0, 0, 1, 2, 3, 4][(n >>> 8) % 6]).setScale(TS).setFlipX(!!(n & 128)).setVisible(true)
        .setPosition((cx + 0.2 + ((n >>> 12) % 60) / 100) * DECO, (cy + 0.2 + ((n >>> 20) % 60) / 100) * DECO);
      this.decos.set(k, im);
    }
    for (const [k, im] of this.decos) if (!need.has(k)) { im.setVisible(false); this.decoPool.push(im); this.decos.delete(k); }
  }

  // 영구 강화 '한 번 더!': 체력 절반으로 일어나고 주변 슬라임을 밀어낸다
  revive() {
    this.revived = true;
    const p = this.p;
    this.revives--;
    p.hp = Math.round(p.maxHp * 0.5); p.hurtCd = p.safeT = 2.5;   // safeT: 보스 착지도 막는 무적
    this.pImg.clearTint();
    this.shake(260, 0.01); this.cam.flash(250, 255, 245, 200);
    Sound.play('levelup');
    this.ring(p.x, p.y, 180, 0xffd84a, 0.6);
    this.fxSpark.explode(30, p.x, p.y);
    this.buildGrid();
    this.query(p.x, p.y, 180 + this.maxR, (e) => {
      const dx = e.x - p.x, dy = e.y - p.y;
      if (dx * dx + dy * dy < 180 * 180 && !e.boss) { const l = Math.hypot(dx, dy) || 1; e.kbx += dx / l * 600; e.kby += dy / l * 600; }
    });
    this.dmgText(p.x, p.y - 34, '한 번 더!', true, '#ffd84a');
    this.banner = { text: `${this.ch.name}가 다시 일어났어요!`, until: this.t + 2 };
  }

  // ---------- 끝 ----------
  die() {
    if (!this.cheat()) RunSave.write({ ...this.snapshot(), over: true });   // 지금 앱이 꺼져도 모이는 받게
    this.over = true;
    this.hud.releaseJoy && this.hud.releaseJoy();
    Sound.play('over');
    Sound.music(false);
    this.tweens.add({ targets: this.pImg, angle: 360, scale: TS * 1.3, alpha: 0, duration: 900, ease: 'Quad.easeIn' });
    this.fxPuff.explode(10, this.p.x, this.p.y);
    this.time.delayedCall(1300, () => this.finish(false));
  }

  win() {
    if (!this.cheat()) RunSave.write({ ...this.snapshot(), over: true, won: true });
    this.over = true; this.won = true;
    this.hud.releaseJoy && this.hud.releaseJoy();
    Sound.play('clear');
    Sound.music(false);
    this.enemies.forEach((e, i) => this.time.delayedCall(Math.min(i * 6, 900), () => e.alive && this.killEnemy(e, false)));
    this.time.delayedCall(400, () => this.fxSpark.explode(40, this.p.x, this.p.y));
    this.time.delayedCall(1800, () => this.finish(true));
  }

  // 일시정지에서 그만하기: 쓰러진 판처럼 그때까지의 모이와 기록을 준다
  giveUp() {
    if (this.over) return;
    this.over = true;
    this.cause = 'quit';
    Sound.music(false);
    this.finish(false, true);
  }

  // 판 기록 한 건 (firestore.rules의 validRun과 모양이 같아야 한다)
  runRecord(rec) {
    const ints = (m) => { const o = {}; for (const k in m) o[k] = Math.floor(m[k]) || 0; return o; };
    const tune = {};
    for (const k in this.tune) if (typeof this.tune[k] === 'number') tune[k] = this.tune[k];
    return {
      mode: this.mode, stage: this.stage, char: this.chId, time: Math.round(rec.time * 10) / 10, kills: rec.kills, level: rec.level,
      won: rec.won, bosses: this.bossKills, power: Prog.power(), upg: ints(this.U), weapons: ints(this.weapons), passives: ints(this.passives),
      dmg: ints(this.dmg), picks: this.picks.slice(0, 120), lvAt: this.lvAt.slice(0, 120), cause: rec.won ? '' : String(this.cause).slice(0, 20),
      revived: this.revived, coins: rec.coins, tune, ab: String(this.tune.ab || '').slice(0, 20),
    };
  }

  finish(won, quit = false) {
    const rec = { time: Math.min(this.t, CLEAR_TIME), kills: this.kills, level: this.level, won, quit, king: this.kingDown, weapons: { ...this.weapons }, passives: { ...this.passives }, mode: this.mode, stage: this.stage, char: this.chId, dmg: { ...this.dmg }, seen: this.seen, bonus: this.bonus };
    // 정산: 모이 지급, 해금, 최고 기록 (시험용 시작 옵션을 쓴 판은 기록·보상 없음)
    const cheat = this.cheat();
    Object.assign(rec, { coins: 0, unlocked: [], cheat }, cheat ? {} : commitRun({ ...rec, bosses: this.bossKills }));
    Wake.set(false);
    if (!cheat || this.dbg.report) Report.push('runs', this.runRecord(rec));
    if (!cheat) rec.upload = Net.user ? Net.upload(boardId(this.mode, this.stage)) : null;   // 순위표에 올리기 (결과 화면이 기다렸다가 순위를 보여줌)
    this.scene.sleep('Hud');
    this.scene.pause();
    this.scene.launch('Result', rec);
  }
}
