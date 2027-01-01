// 게임 밸런스 데이터. 숫자를 바꾸려면 여기만 고치면 된다.

// 서버(Firebase Remote Config)에서 바꿀 수 있는 값. 여기 적힌 게 기본값이고, 서버 값은 다음 판부터 적용된다
// 키 이름은 Remote Config 매개변수 이름과 같다 (tools/remote-config.json)
export const TUNE = {
  coin_mult: 1,          // 황금 모이 배수 (이벤트 때 2 등)
  xp_mult: 1,            // 경험치 배수
  spawn_mult: 1,         // 슬라임 등장량 배수
  enemy_hp_mult: 1,      // 슬라임 체력 배수
  boss_hp_mult: 1,       // 보스 체력 배수
  upgrade_cost_mult: 1,  // 강화 가격 배수
  notice: '',            // 타이틀에 띄울 공지 (비우면 안 보임)
  ab: '',                // A/B 시험 그룹 이름 (Remote Config 조건으로 일부에게만 다른 값을 줄 때 판 기록에 같이 남김)
};

export const CLEAR_TIME = 300;          // 5분 버티면 클리어
// 템포: 시간에 따라 세지는 값들은 PACE배 빠르게 흐른다 (예전 10분 흐름을 5분에 압축)
export const PACE = 2;

export const ENEMIES = {
  mint:  { tex: 'slime_mint',  r: 12, hp: 8,   speed: 52, dmg: 7,  xp: 1, color: 0x9ee6c4 },
  grape: { tex: 'slime_grape', r: 10, hp: 6,   speed: 82, dmg: 6,  xp: 1, color: 0xc9b6ff },
  peach: { tex: 'slime_peach', r: 17, hp: 32,  speed: 42, dmg: 12, xp: 3, color: 0xffbf8a },
  berry: { tex: 'slime_berry', r: 22, hp: 95,  speed: 38, dmg: 16, xp: 6, color: 0xff9aa2 },
  twin:  { tex: 'slime_twin',  r: 15, hp: 22,  speed: 48, dmg: 9,  xp: 2, color: 0x8fd3f4, split: 2 },                 // 물리치면 아기 둘로 쪼개진다
  baby:  { tex: 'slime_baby',  r: 9,  hp: 7,   speed: 78, dmg: 6,  xp: 1, color: 0x8fd3f4, child: true },              // 쌍둥이에서만 나온다 (도감에는 안 셈)
  bomb:  { tex: 'slime_bomb',  r: 14, hp: 20,  speed: 62, dmg: 8,  xp: 2, color: 0xff8a75, fuse: 0.9, boom: 22, area: 74, hurt: 26 },   // 가까이 오면 fuse초 뒤 펑. boom: 내가 입는 피해, hurt: 다른 슬라임이 입는 피해
  spit:  { tex: 'slime_spit',  r: 15, hp: 26,  speed: 46, dmg: 8,  xp: 3, color: 0xb7dd6b, range: 215, every: 3, shot: 10, shotSpeed: 125, cap: 7 },   // 떨어져서 천천히 침방울을 쏜다. cap: 동시에 있을 수 있는 수
};

export const BOSSES = [
  { at: 90,  name: '대왕 슬라임', tex: 'boss1', r: 44, hp: 900,  speed: 46, dmg: 18, slam: 22, color: 0x8edfb8 },
  { at: 180, name: '보라 대왕 슬라임', tex: 'boss2', r: 48, hp: 2600, speed: 50, dmg: 22, slam: 28, color: 0xb39cff },
  { at: 255, name: '슬라임 킹', king: true, tex: 'boss3', r: 54, hp: 3600, speed: 54, dmg: 26, slam: 34, color: 0xffd56b },
];

// 슬라임 떼가 주인공을 빙 둘러싸고 몰려오는 시각(초)
export const SWARMS = [45, 135, 225];

export function spawnWeights(t) {
  t *= PACE;
  return [
    ['mint', 10],
    ['grape', t > 40 ? 6 : 0],
    ['peach', t > 100 ? 3 + t / 120 : 0],
    ['berry', t > 300 ? 2 + t / 200 : 0],
    ['twin', t > 130 ? 2 : 0],
    ['bomb', t > 220 ? 1.2 : 0],
    ['spit', t > 290 ? 0.8 : 0],
  ];
}
export const spawnRate = (t) => Math.min(1.2 + t * PACE / 30, 16); // 초당 등장 수
export const maxEnemies = (t) => Math.min(40 + t * PACE * 0.5, 260); // 동시에 있을 수 있는 수
export const hpScale = (t) => { const m = t * PACE / 60; return 1 + m * 0.32 + m * m * 0.03; };
export const xpNeed = (lv) => Math.round((3 + lv * 2.5 + lv * lv * 0.35) / PACE);   // 같은 시간에 PACE배 자주 레벨 업

// 무기: stats는 레벨별로 바뀌는 값만 적고, 앞 레벨 값을 이어받는다
export const WEAPONS = {
  star: {
    name: '별 던지기', icon: 'ic_star',
    desc: ['가장 가까운 슬라임에게 별을 던져요', '별이 더 아파요', '별을 2개씩 던져요', '더 빨리 던져요', '별 3개, 2마리까지 꿰뚫어요'],
    stats: [{ dmg: 12, cd: 0.85, count: 1, pierce: 1, speed: 380 }, { dmg: 17 }, { count: 2 }, { cd: 0.65, dmg: 20 }, { count: 3, pierce: 2, dmg: 25 }],
  },
  heart: {
    name: '하트 빙글빙글', icon: 'ic_heart',
    desc: ['하트가 내 주위를 돌며 지켜줘요', '하트가 더 아파요', '하트가 3개가 돼요', '더 넓고 빠르게 돌아요', '하트 4개, 더 아파요'],
    stats: [{ n: 2, dmg: 8, r: 62, spd: 2.8 }, { dmg: 12 }, { n: 3 }, { r: 78, spd: 3.4 }, { n: 4, dmg: 16 }],
  },
  bubble: {
    name: '비눗방울 방패', icon: 'ic_bubble',
    desc: ['가까이 온 슬라임을 계속 아프게, 느리게 해요', '방울이 커져요', '더 아파요', '더 커지고 더 느리게 해요', '훨씬 아프고 자주 터져요'],
    stats: [{ r: 64, dmg: 8, cd: 0.55, slow: 0.2 }, { r: 76 }, { dmg: 13 }, { r: 92, slow: 0.35 }, { dmg: 20, cd: 0.4 }],
  },
  rocket: {
    name: '팡팡 폭죽', icon: 'ic_rocket',
    desc: ['폭죽을 쏘아 슬라임 무리를 펑!', '폭발이 더 세요', '폭죽 2발씩', '더 크게, 더 자주 터져요', '폭죽 3발, 훨씬 세요'],
    stats: [{ dmg: 22, cd: 2.6, count: 1, area: 52 }, { dmg: 32 }, { count: 2 }, { area: 68, cd: 2.1 }, { count: 3, dmg: 44 }],
  },
};
// 레벨 10·20·30이 되면 주인공이 한 단계씩 멋져진다 (모습만, 능력치는 그대로). 그림은 art.js의 <새>_t1~3
export const LOOKS = [
  { at: 10, text: '목도리를 둘렀어요!' },
  { at: 20, text: '망토를 걸쳤어요!' },
  { at: 30, text: '왕관을 썼어요!' },
];
export const lookOf = (lv) => LOOKS.filter((l) => lv >= l.at).length;
export const MAX_LV = 5;

// 무기 진화: 5레벨 무기 + 짝 능력(1레벨 이상)이면 레벨 업에 금색 진화 카드가 꼭 나온다. 진화한 무기는 레벨 6(EVO_LV)으로 센다
export const EVO_LV = MAX_LV + 1;
export const EVOS = {
  star:   { need: 'clock',   name: '별똥별',      icon: 'ic_star2',   desc: '별똥별 5개가 슬라임을 3마리씩 꿰뚫어요',
    stats: { count: 5, pierce: 3, dmg: 26, cd: 0.65, speed: 460 } },
  heart:  { need: 'honey',   name: '하트 회오리', icon: 'ic_heart2',  desc: '큰 하트 9개가 두 겹으로 엇갈려 돌아요',
    stats: { n: 4, n2: 5, r: 74, r2: 122, dmg: 20, spd: 3.6 } },
  bubble: { need: 'feather', name: '무지개 방울', icon: 'ic_bubble2', desc: '훨씬 커지고, 3초마다 슬라임을 밀어내요',
    stats: { r: 110, dmg: 23, slow: 0.4, wave: 3, waveDmg: 30 } },
  rocket: { need: 'power',   name: '불꽃놀이',    icon: 'ic_rocket2', desc: '폭죽 4발, 터진 자리에서 작은 불꽃이 3번 더 펑!',
    stats: { count: 4, dmg: 46, area: 72, bursts: 3, burstDmg: 18, burstArea: 44 } },
};
// 이 능력과 짝인 무기 (없으면 undefined)
export const evoPair = (passive) => Object.keys(EVOS).find((id) => EVOS[id].need === passive);
export const weaponIcon = (id, lv) => (lv >= EVO_LV ? EVOS[id].icon : WEAPONS[id].icon);
export const lvBadge = (lv) => (lv >= EVO_LV ? '진화' : String(lv));

export const PASSIVES = {
  boots:   { name: '날쌘 발',     icon: 'ic_boots',   desc: '이동 속도 +10%' },
  feather: { name: '튼튼 깃털',   icon: 'ic_feather', desc: '최대 체력 +20, 체력 20 회복' },
  magnet:  { name: '자석 부리',   icon: 'ic_magnet',  desc: '사탕 끌어오는 범위 +35%' },
  power:   { name: '힘센 날개',   icon: 'ic_power',   desc: '모든 공격 +10%' },
  clock:   { name: '재빠른 손',   icon: 'ic_clock',   desc: '공격 간격 -8%' },
  clover:  { name: '네잎클로버',  icon: 'ic_clover',  desc: '경험치 +12%' },
  honey:   { name: '꿀단지',      icon: 'ic_honey',   desc: '1초마다 체력 0.5씩 회복' },
};

export function weaponStats(id, lv) {
  const s = {};
  for (let i = 0; i < Math.min(lv, MAX_LV); i++) Object.assign(s, WEAPONS[id].stats[i]);
  if (lv >= EVO_LV) Object.assign(s, EVOS[id].stats);
  return s;
}

// ---------- 영구 강화 (황금 모이로 산다) ----------
// per: 단계당 효과, desc의 {v}에 단계당 수치가 들어간다. cost: 다음 단계 가격 = base × (지금 단계+1)^1.5 (5 단위로 반올림)
// 전부 사는 데 황금 모이 2,485개 ≈ 5분 클리어 판(킹 못 잡으면 약 165개, 잡으면 225개) 11~15판
export const UPGRADES = {
  hp:     { name: '튼튼한 몸',   icon: 'ic_feather', max: 5, base: 15,  per: 10,   desc: '최대 체력 +{v}' },
  power:  { name: '힘센 부리',   icon: 'ic_power',   max: 5, base: 20,  per: 0.05, desc: '모든 공격 +{v}%' },
  speed:  { name: '날쌘 다리',   icon: 'ic_boots',   max: 5, base: 15,  per: 0.04, desc: '이동 속도 +{v}%' },
  magnet: { name: '큰 주머니',   icon: 'ic_magnet',  max: 3, base: 15,  per: 0.1,  desc: '사탕 끌어오는 범위 +{v}%' },
  xp:     { name: '똑똑한 머리', icon: 'ic_clover',  max: 5, base: 20,  per: 0.05, desc: '경험치 +{v}%' },
  reroll: { name: '다시 뽑기',   icon: 'ic_reroll',  max: 3, base: 30,  per: 1,    desc: '판마다 카드 다시 뽑기 +{v}번' },
  revive: { name: '한 번 더!',   icon: 'ic_revive',  max: 1, base: 100, per: 1,    desc: '한 판에 한 번 다시 일어나요' },
};
export const upgradeCost = (id, lv) => Math.max(5, Math.round(UPGRADES[id].base * Math.pow(lv + 1, 1.5) * TUNE.upgrade_cost_mult / 5) * 5);
export const upgradeText = (id) => {
  const u = UPGRADES[id];
  return u.desc.replace('{v}', u.per < 1 ? Math.round(u.per * 100) : u.per);
};

// ---------- 친구들 (업적으로 해금) ----------
export const CHARS = {
  chick:   { name: '삐약이', tex: 'chick',   weapon: 'star',   speed: 1,    hp: 0,   desc: '별을 던지는 씩씩한 병아리', need: null },
  duck:    { name: '꽥꽥이', tex: 'duck',    weapon: 'heart',  speed: 1.15, hp: -20, desc: '빠르지만 약해요. 하트로 시작', need: { boss: 1, text: '보스를 처음 물리치면 와요' } },
  penguin: { name: '펭펭이', tex: 'penguin', weapon: 'bubble', speed: 0.9,  hp: 40,  desc: '느리지만 튼튼해요. 비눗방울로 시작', need: { kills: 1000, text: '슬라임을 모두 합쳐 1000마리 물리치면 와요' } },
};

// ---------- 어려움 (5분을 한 번 버티면 열림) ----------
export const HARD = { hp: 1.7, dmg: 1.4, speed: 1.08, spawn: 1.2, coin: 1.5 };

// 한 판에 받는 황금 모이: 10초마다 1, 20마리마다 1, 보스마다 20, 슬라임 킹은 40 더, 클리어 50 (어려움은 1.5배)
export const KING_COINS = 40;
export function coinReward(run) {
  const base = Math.floor(run.time / 10) + Math.floor(run.kills / 20) + 20 * (run.bosses || 0) + (run.king ? KING_COINS : 0) + (run.won ? 50 : 0);
  return Math.round(base * (run.mode === 'hard' ? HARD.coin : 1) * TUNE.coin_mult);
}

// ---------- 도감과 업적 ----------
// 도감 칸: 슬라임 7종 + 보스 3종 + 진화 4종. Prog.d.dex에 물리친 수·진화한 수를 센다 (진화는 evo_<무기>)
export const DEX = [
  ['mint', '민트 슬라임', '느긋하게 걸어와요'],
  ['grape', '포도 슬라임', '작지만 아주 빨라요'],
  ['peach', '복숭아 슬라임', '크고 단단해요'],
  ['berry', '딸기 슬라임', '가끔 회복 딸기를 떨어뜨려요'],
  ['twin', '쌍둥이 슬라임', '물리치면 아기 둘로 쪼개져요'],
  ['bomb', '폭탄 슬라임', '가까이 오면 펑! 다른 슬라임도 다쳐요'],
  ['spit', '퉤퉤 슬라임', '멀리서 침방울을 쏘아요'],
  ...BOSSES.map((b) => [b.tex, b.name, b.king ? '4분 15초에 나오는 마지막 보스' : `${Math.floor(b.at / 60)}분${b.at % 60 ? ` ${b.at % 60}초` : ''}에 나오는 보스`]),
  ...Object.keys(EVOS).map((id) => ['evo_' + id, EVOS[id].name, `${WEAPONS[id].name} 5레벨 + ${PASSIVES[EVOS[id].need].name}`]),
].map(([id, name, desc]) => ({ id, name, desc, evo: id.startsWith('evo_'), tex: id.startsWith('evo_') ? EVOS[id.slice(4)].icon : ENEMIES[id] ? ENEMIES[id].tex : id }));
const dexCount = (d, evo) => DEX.filter((x) => x.evo === evo && d.dex[x.id]).length;

// 업적: now(진행, 이번 판) → 지금까지 한 만큼, goal에 닿으면 황금 모이 coins개를 한 번 준다
export const ACHS = [
  { id: 'first',  name: '첫 걸음',         desc: '한 판 해 보기',               goal: 1,     coins: 10,  now: (d) => d.stats.plays },
  { id: 'boss1',  name: '대왕 사냥꾼',     desc: '보스 물리치기',               goal: 1,     coins: 20,  now: (d) => d.stats.bosses },
  { id: 'evo1',   name: '첫 진화',         desc: '무기를 진화시키기',           goal: 1,     coins: 30,  now: (d) => dexCount(d, true) },
  { id: 'kill1k', name: '슬라임 청소부',   desc: '모두 합쳐 1000마리',          goal: 1000,  coins: 30,  now: (d) => d.stats.kills },
  { id: 'clear1', name: '5분의 기적',      desc: '5분 버티기',                  goal: 1,     coins: 50,  now: (d) => d.stats.clears },
  { id: 'lv30',   name: '왕관을 쓴 새',    desc: '한 판에서 30레벨 되기',       goal: 30,    coins: 50,  now: (d, r) => (r ? r.level : 0) },
  { id: 'king',   name: '킹을 이긴 새',    desc: '슬라임 킹 물리치기',          goal: 1,     coins: 60,  now: (d) => d.dex.boss3 || 0 },
  { id: 'dex',    name: '슬라임 박사',     desc: '도감의 슬라임 모두 만나기',   goal: 10,    coins: 80,  now: (d) => dexCount(d, false) },
  { id: 'evo4',   name: '진화 박사',       desc: '네 가지 진화 모두 해 보기',   goal: 4,     coins: 100, now: (d) => dexCount(d, true) },
  { id: 'clear10', name: '버티기 달인',    desc: '5분 버티기 10번',             goal: 10,    coins: 100, now: (d) => d.stats.clears },
  { id: 'kill10k', name: '슬라임 전문가',  desc: '모두 합쳐 10000마리',         goal: 10000, coins: 120, now: (d) => d.stats.kills },
  { id: 'hard1',  name: '진짜 강한 새',    desc: '어려움에서 5분 버티기',       goal: 1,     coins: 150, now: (d, r) => (r && r.won && r.mode === 'hard' ? 1 : 0) },
];
