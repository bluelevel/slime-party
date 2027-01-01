// 게임 밸런스 데이터. 숫자를 바꾸려면 여기만 고치면 된다. (2~5스테이지의 적·보스는 stages.js)
import { MOBS, MOB_DEX, STAGES, UNLOCK_TIME, EVENT } from './stages.js';
export { STAGES, UNLOCK_TIME, EVENT };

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

export const CLEAR_TIME = 600;          // 10분 버티면 클리어
export const CLEAR_TEXT = '10분';       // 화면 문구에 쓰는 말

// 슬라임마다 버릇이 있다 (game.js의 quirk): 민트 깡충, 포도 갈지자, 복숭아 욱(체력 절반 아래면 mad초 동안 madSpeed배), 딸기 낮잠(nap초), 아기 겁쟁이, 유령 숨기
export const ENEMIES = {
  mint:  { ai: 'hop', tex: 'slime_mint',  r: 12, hp: 8,   speed: 52, dmg: 7,  xp: 1, color: 0x9ee6c4 },
  grape: { ai: 'zig', tex: 'slime_grape', r: 10, hp: 6,   speed: 82, dmg: 6,  xp: 1, color: 0xc9b6ff },
  peach: { ai: 'mad', tex: 'slime_peach', r: 17, hp: 32,  speed: 38, dmg: 11, xp: 3, color: 0xffbf8a, mad: 3, madSpeed: 1.8 },
  berry: { ai: 'nap', tex: 'slime_berry', r: 22, hp: 95,  speed: 38, dmg: 14, xp: 6, color: 0xff9aa2, nap: 2.6, big: true },
  twin:  { ai: '', tex: 'slime_twin',  r: 15, hp: 22,  speed: 48, dmg: 9,  xp: 2, color: 0x8fd3f4, split: 2, into: 'baby' },                 // 물리치면 아기 둘로 쪼개진다
  baby:  { ai: 'baby', tex: 'slime_baby',  r: 9,  hp: 7,   speed: 78, dmg: 6,  xp: 1, color: 0x8fd3f4, child: true },              // 쌍둥이에서만 나온다 (도감에는 안 셈)
  bomb:  { ai: 'bomb', tex: 'slime_bomb',  r: 14, hp: 20,  speed: 62, dmg: 8,  xp: 2, color: 0xff8a75, fuse: 0.9, boom: 22, area: 74, hurt: 26 },   // 가까이 오면 fuse초 뒤 펑. boom: 내가 입는 피해, hurt: 다른 슬라임이 입는 피해
  spit:  { ai: 'spit', tex: 'slime_spit',  r: 15, hp: 26,  speed: 46, dmg: 8,  xp: 3, color: 0xb7dd6b, range: 215, every: 3, shot: 10, shotSpeed: 125, cap: 8 },   // 떨어져서 천천히 침방울을 쏜다. cap: 동시에 있을 수 있는 수
  ghost: { ai: 'ghost', tex: 'slime_ghost', r: 15, hp: 24,  speed: 56, dmg: 9,  xp: 3, color: 0xe6e0ff, show: 2.8, hide: 1.7 },     // show초 보이고 hide초 투명해진다. 투명할 때는 때릴 수도 다칠 수도 없다
  gold:  { ai: 'gold', tex: 'slime_gold',  r: 14, hp: 45,  speed: 92, dmg: 0,  xp: 12, color: 0xffd84a, life: 16, coins: 10 },     // 보물 슬라임: 도망 다닌다. life초 안에 잡으면 황금 모이 (모든 스테이지에 나온다)
  ...MOBS,
};
export const stageOf = (n) => STAGES[(n || 1) - 1] || STAGES[0];
// 대장 슬라임: 머리띠를 두른 큰 슬라임. 잡으면 아이템을 꼭 떨어뜨린다. first초에 처음, 그 뒤 every초마다
export const LEAD = { first: 40, every: 70, size: 1.5, hp: 7, xp: 12 };
export const leadType = (t, stage = 1) => (stageOf(stage).mobs[t > 200 ? 2 : t > 90 ? 1 : 0]);

// 줍는 아이템. 슬라임이 ITEM_RATE 확률로 떨어뜨린다 (한 번 나오면 ITEM_GAP초 쉼). w: 나올 비율
export const ITEM_RATE = 0.004, ITEM_GAP = 25;
export const ITEMS = {
  magnet: { name: '왕자석',     tex: 'it_magnet', w: 1,   desc: '땅에 있는 사탕을 모두 빨아들여요' },
  star:   { name: '무적 별',    tex: 'it_star',   w: 0.8, desc: '3초 동안 무적! 부딪치면 적이 날아가요', time: 3, speed: 1.25, dmg: 45 },
  bomb:   { name: '왕폭죽',     tex: 'it_bomb',   w: 1,   desc: '화면 안의 적을 모두 펑!', dmg: 70 },
  ice:    { name: '얼음 사탕',  tex: 'it_ice',    w: 1,   desc: '보스 빼고 3초 동안 꽁꽁!', time: 3 },
};
export const GOLD_AT = [120, 300, 480];   // 보물 슬라임이 나오는 시각(초)

// 보스. moves: 쓰는 기술을 차례로 (game.js의 BOSS_MOVES), tip: 등장할 때 보여 주는 힌트, minion: 부르는 슬라임
// split: 체력이 절반이 되면 둘로 쪼개진다. 체력이 40% 아래면 모두 화가 나서 기술을 더 자주 쓴다
export const BOSSES = [
  { at: 90,  name: '대왕 슬라임',      tex: 'boss1', r: 44, hp: 460,   speed: 46, dmg: 18, slam: 22, color: 0x8edfb8, moves: ['slam', 'slam', 'summon'], minion: 'mint', tip: '높이 뛰어서 쿵 떨어져요' },
  { at: 180, name: '포도 대왕',        tex: 'boss2', r: 46, hp: 1250,  speed: 48, dmg: 16, slam: 20, color: 0xb39cff, moves: ['dash', 'dash', 'slam'], dashes: 2, minion: 'grape', tip: '빨간 길로 쌩 돌진해요' },
  { at: 270, name: '퉤퉤 대왕',        tex: 'boss4', r: 46, hp: 2500,  speed: 40, dmg: 16, slam: 22, shot: 10, color: 0xb7dd6b, moves: ['fan', 'ring', 'spin'], keep: 210, minion: 'spit', tip: '침방울 사이로 피해요' },
  { at: 360, name: '쌍둥이 대왕',      tex: 'boss5', r: 48, hp: 4800,  speed: 50, dmg: 19, slam: 25, color: 0x8fd3f4, moves: ['slam', 'dash', 'summon'], dashes: 2, split: true, minion: 'twin', tip: '체력이 줄면 둘로 쪼개져요' },
  { at: 450, name: '폭탄 대왕',        tex: 'boss6', r: 48, hp: 10500, speed: 46, dmg: 21, slam: 27, shot: 13, bomb: 23, color: 0xff8a75, moves: ['rain', 'slam', 'rain', 'summon'], minion: 'bomb', tip: '동그라미 밖으로 피해요' },
  { at: 535, name: '슬라임 킹', king: true, tex: 'boss3', r: 54, hp: 16000, speed: 52, dmg: 23, slam: 30, shot: 13, bomb: 23, color: 0xffd56b, moves: ['slam', 'fan', 'rain', 'dash', 'ring', 'summon'], dashes: 2, minion: 'peach', tip: '모든 기술을 다 써요!' },
];

STAGES[0].bosses = BOSSES;

// 슬라임 떼가 주인공을 빙 둘러싸고 몰려오는 시각(초)과 종류
export const SWARMS = [45, 135, 225, 315, 405, 495];
export const swarmType = (t, stage = 1) => stageOf(stage).mobs[t > 450 ? 3 : t > 200 ? 2 : t > 100 ? 1 : 0];

// 시간(초)에 따라 세지는 값
// 자리마다 나오는 비율. 자리 차례는 stages.js의 mobs와 같다: 기본, 빠른, 단단한, 갈라지는, 까다로운, 폭탄, 쏘는, 커다란
export function spawnWeights(t, stage = 1) {
  const w = [10, t > 25 ? 6 : 0, t > 65 ? 2.5 + t / 100 : 0, t > 100 ? 2.5 : 0, t > 130 ? 1.6 : 0, t > 150 ? 1.5 : 0, t > 205 ? 1 : 0, t > 240 ? 0.6 + t / 800 : 0];
  return stageOf(stage).mobs.map((id, i) => [id, w[i]]);
}
export const spawnRate = (t) => Math.min(1.3 + t / 23, 16);        // 초당 등장 수
export const maxEnemies = (t) => Math.min(42 + t * 0.7, 250);     // 동시에 있을 수 있는 수
export const hpScale = (t) => { const m = t / 60; return 1 + m * 0.22 + m * m * 0.03 + m * m * m * 0.0105; };
export const dmgScale = (t) => 1 + Math.max(0, t / 60 - 4) * 0.08;                // 슬라임이 주는 피해
export const xpNeed = (lv) => Math.round(1.5 + lv * 1.2 + lv * lv * 0.19);

// 무기: stats는 레벨별로 바뀌는 값만 적고, 앞 레벨 값을 이어받는다
export const WEAPONS = {
  star: {
    name: '별 던지기', icon: 'ic_star',
    desc: ['가장 가까운 적에게 별을 던져요', '별이 더 아파요', '별을 2개씩 던져요', '더 빨리 던져요', '별이 더 아파요', '별을 3개씩 던져요', '2마리까지 꿰뚫어요', '더 빨리, 더 아프게 던져요', '별을 4개씩 던져요', '별 5개, 3마리까지 꿰뚫어요'],
    stats: [{ dmg: 12, cd: 0.85, count: 1, pierce: 1, speed: 380 }, { dmg: 16 }, { count: 2 }, { cd: 0.74 }, { dmg: 21 }, { count: 3 }, { pierce: 2 }, { cd: 0.64, dmg: 31 }, { count: 4 }, { count: 5, pierce: 3, dmg: 36 }],
  },
  heart: {
    name: '하트 빙글빙글', icon: 'ic_heart',
    desc: ['하트가 내 주위를 돌며 지켜줘요', '하트가 더 아파요', '하트가 3개가 돼요', '더 넓고 빠르게 돌아요', '하트가 더 아파요', '하트가 4개가 돼요', '하트가 더 아파요', '더 넓고 빠르게 돌아요', '하트가 5개가 돼요', '하트 6개, 더 아파요'],
    stats: [{ n: 2, dmg: 9, r: 62, spd: 2.8 }, { dmg: 15 }, { n: 3 }, { r: 74, spd: 3.1 }, { dmg: 25 }, { n: 4 }, { dmg: 38 }, { r: 86, spd: 3.5 }, { n: 5 }, { n: 6, dmg: 56 }],
  },
  bubble: {
    name: '비눗방울 방패', icon: 'ic_bubble',
    desc: ['가까이 온 적을 계속 아프게, 느리게 해요', '방울이 커져요', '더 아파요', '적이 더 느리게 걸어요', '방울이 더 커져요', '더 아파요', '더 자주 터져요', '방울이 더 커져요', '훨씬 느리게 만들어요', '훨씬 아프고 자주 터져요'],
    stats: [{ r: 68, dmg: 8, cd: 0.55, slow: 0.2 }, { r: 78 }, { dmg: 12 }, { slow: 0.3 }, { r: 90 }, { dmg: 18 }, { cd: 0.47 }, { r: 104 }, { slow: 0.4 }, { dmg: 27, cd: 0.4 }],
  },
  rocket: {
    name: '팡팡 폭죽', icon: 'ic_rocket',
    desc: ['폭죽을 쏘아 적 무리를 펑!', '폭발이 더 세요', '더 크게 터져요', '폭죽 2발씩', '더 자주 쏘아요', '폭발이 더 세요', '폭죽 3발씩', '더 크게 터져요', '폭발이 더 세요', '폭죽 4발, 더 자주 쏘아요'],
    stats: [{ dmg: 22, cd: 2.6, count: 1, area: 52 }, { dmg: 30 }, { area: 60 }, { count: 2 }, { cd: 2.2 }, { dmg: 40 }, { count: 3 }, { area: 72 }, { dmg: 52 }, { count: 4, cd: 1.9 }],
  },
  cloud: {
    name: '번개 구름', icon: 'ic_cloud',
    desc: ['아무 적에게나 번개를 콰광!', '번개가 더 아파요', '번개 2개씩', '더 크게 터져요', '더 자주 떨어져요', '번개 3개씩', '번개가 더 아파요', '번개 4개씩', '더 크게 터져요', '번개 5개, 더 아파요'],
    stats: [{ dmg: 24, cd: 1.6, count: 1, area: 36 }, { dmg: 33 }, { count: 2 }, { area: 45 }, { cd: 1.35 }, { count: 3 }, { dmg: 45 }, { count: 4 }, { area: 55 }, { count: 5, dmg: 58 }],
  },
  petal: {
    name: '꽃잎 부메랑', icon: 'ic_petal',
    desc: ['꽃잎이 날아갔다 돌아오며 모두 스쳐요', '꽃잎이 더 아파요', '더 멀리 날아가요', '꽃잎 2개씩', '꽃잎이 더 아파요', '더 자주 날려요', '꽃잎 3개씩', '꽃잎이 커져요', '꽃잎이 더 아파요', '꽃잎 4개, 더 아파요'],
    stats: [{ dmg: 15, cd: 2.1, count: 1, range: 150, area: 13 }, { dmg: 20 }, { range: 190 }, { count: 2 }, { dmg: 27 }, { cd: 1.7 }, { count: 3 }, { area: 18 }, { dmg: 36 }, { count: 4, dmg: 40 }],
  },
};
// 한 판에 가질 수 있는 수. 꽉 차면 가진 것만 카드에 나온다 (진화 짝은 예외)
export const SLOTS = { weapon: 4, passive: 5 };
// 레벨 10·20·30이 되면 주인공이 한 단계씩 멋져진다 (모습만, 능력치는 그대로). 그림은 art.js의 <새>_t1~3
export const LOOKS = [
  { at: 10, text: '목도리를 둘렀어요!' },
  { at: 20, text: '망토를 걸쳤어요!' },
  { at: 30, text: '왕관을 썼어요!' },
];
export const lookOf = (lv) => LOOKS.filter((l) => lv >= l.at).length;
export const MAX_LV = 10;

// 무기 진화: 최고 레벨 무기 + 짝 능력(1레벨 이상)이면 레벨 업에 금색 진화 카드가 꼭 나온다. 진화한 무기는 EVO_LV(11)로 센다
export const EVO_LV = MAX_LV + 1;
export const EVOS = {
  star:   { need: 'clock',   name: '별똥별',      icon: 'ic_star2',   desc: '별똥별 7개가 적을 4마리씩 꿰뚫어요',
    stats: { count: 7, pierce: 4, dmg: 40, cd: 0.6, speed: 460 } },
  heart:  { need: 'honey',   name: '하트 회오리', icon: 'ic_heart2',  desc: '큰 하트 12개가 두 겹으로 엇갈려 돌아요',
    stats: { n: 5, n2: 7, r: 78, r2: 130, dmg: 105, spd: 3.7 } },
  bubble: { need: 'feather', name: '무지개 방울', icon: 'ic_bubble2', desc: '훨씬 커지고, 3초마다 적을 밀어내요',
    stats: { r: 124, dmg: 42, slow: 0.5, wave: 3, waveDmg: 70 } },
  rocket: { need: 'power',   name: '불꽃놀이',    icon: 'ic_rocket2', desc: '폭죽 5발, 터진 자리에서 작은 불꽃이 3번 더 펑!',
    stats: { count: 5, dmg: 66, area: 78, bursts: 3, burstDmg: 30, burstArea: 48 } },
  cloud:  { need: 'magnet',  name: '천둥 잔치',   icon: 'ic_cloud2',  desc: '번개 7개, 맞은 자리에서 3마리에게 더 튀어요',
    stats: { count: 7, dmg: 68, chain: 3, chainDmg: 34 } },
  petal:  { need: 'boots',   name: '꽃보라',      icon: 'ic_petal2',  desc: '커다란 꽃잎 8개가 사방으로 퍼졌다 돌아와요',
    stats: { count: 8, dmg: 47, area: 24, range: 215 } },
};
// 이 능력과 짝인 무기 (없으면 undefined)
export const evoPair = (passive) => Object.keys(EVOS).find((id) => EVOS[id].need === passive);
export const weaponIcon = (id, lv) => (lv >= EVO_LV ? EVOS[id].icon : WEAPONS[id].icon);
export const lvBadge = (lv) => (lv >= EVO_LV ? '진화' : String(lv));

// 능력: per = 레벨마다 오르는 양. 설명의 숫자와 같아야 한다 (playtest check가 확인)
export const PASSIVES = {
  boots:   { name: '날쌘 발',     icon: 'ic_boots',   per: 0.05, desc: '이동 속도 +5%' },
  feather: { name: '튼튼 깃털',   icon: 'ic_feather', per: 12,   desc: '최대 체력 +12, 체력 12 회복' },
  magnet:  { name: '자석 부리',   icon: 'ic_magnet',  per: 0.2,  desc: '사탕 끌어오는 범위 +20%' },
  power:   { name: '힘센 날개',   icon: 'ic_power',   per: 0.07, desc: '모든 공격 +7%' },
  clock:   { name: '재빠른 손',   icon: 'ic_clock',   per: 0.04, desc: '공격 간격 -4%' },
  clover:  { name: '네잎클로버',  icon: 'ic_clover',  per: 0.07, desc: '경험치 +7%' },
  honey:   { name: '꿀단지',      icon: 'ic_honey',   per: 0.3,  desc: '1초마다 체력 0.3씩 회복' },
};

export function weaponStats(id, lv) {
  const s = {};
  for (let i = 0; i < Math.min(lv, MAX_LV); i++) Object.assign(s, WEAPONS[id].stats[i]);
  if (lv >= EVO_LV) Object.assign(s, EVOS[id].stats);
  return s;
}

// ---------- 영구 강화 (황금 모이로 산다) ----------
// per: 단계당 효과, desc의 {v}에 단계당 수치가 들어간다. cost: 다음 단계 가격 = base × (지금 단계+1)^1.5 (5 단위로 반올림)
// 전부 사는 데 황금 모이 2,485개. 한 판에 받는 양은 아래 coinReward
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

// ---------- 어려움 (끝까지 한 번 버티면 열림) ----------
export const HARD = { hp: 1.5, dmg: 1.4, speed: 1.08, spawn: 1.2, coin: 1.5 };
// 어려움과 스테이지를 곱한 배수
export const hardOf = (mode, stage = 1) => {
  const h = mode === 'hard' ? HARD : { hp: 1, dmg: 1, speed: 1, spawn: 1 }, S = stageOf(stage);
  return { hp: h.hp * S.hp, dmg: h.dmg * S.dmg, speed: h.speed * S.speed, spawn: h.spawn * S.spawn };
};

// 순위표 이름: 스테이지와 모드마다 하나. col: Firestore 컬렉션, best: 기기의 최고 판(save.data). 1스테이지는 예전 이름 그대로
export const boardId = (mode, stage = 1) => (mode === 'hard' ? 'hard' : 'normal') + (stage > 1 ? stage : '');
export const BOARDS = Object.fromEntries(STAGES.flatMap(({ id: n }) => ['normal', 'hard'].map((m) => [boardId(m, n), {
  mode: m, stage: n, col: `scores${n > 1 ? '_s' + n : ''}${m === 'hard' ? '_hard' : ''}`, best: `bestRun${m === 'hard' ? 'Hard' : ''}${n > 1 ? n : ''}`,
}])));

// 한 판에 받는 황금 모이: 10초마다 1, 40마리마다 1, 보스마다 20, 슬라임 킹은 40 더, 클리어 80, 보물 슬라임 10 (어려움은 1.5배, 스테이지마다 더)
export const KING_COINS = 40, CLEAR_COINS = 80;
export function coinReward(run) {
  const base = Math.floor(run.time / 10) + Math.floor(run.kills / 40) + 20 * (run.bosses || 0) + (run.king ? KING_COINS : 0) + (run.won ? CLEAR_COINS : 0) + (run.bonus || 0);
  return Math.round(base * (run.mode === 'hard' ? HARD.coin : 1) * stageOf(run.stage).coin * TUNE.coin_mult);
}

// ---------- 도감과 업적 ----------
// 도감 칸: 1스테이지 슬라임 9종 + 보스 6종, 2~5스테이지 적 8종 + 보스 6종씩, 아이템 4종 + 진화 6종. page: 도감 쪽(스테이지, 6은 아이템·진화). Prog.d.dex에 물리친 수·진화한 수를 센다 (진화는 evo_<무기>)
const bossDex = (b) => [b.tex, b.name, `${b.king ? '마지막 보스' : `${Math.floor(b.at / 60)}분${b.at % 60 ? ` ${b.at % 60}초` : ''}에 나와요`}. ${b.tip}`];
export const DEX = [
  ['mint', '민트 슬라임', '깡충, 쉬고, 또 깡충 뛰어와요'],
  ['grape', '포도 슬라임', '신나서 이리저리 갈지자로 달려요'],
  ['peach', '복숭아 슬라임', '욱하는 성격. 많이 맞으면 씩씩대며 달려와요'],
  ['berry', '딸기 슬라임', '잠꾸러기. 자는 동안 때리면 두 배로 아파요'],
  ['twin', '쌍둥이 슬라임', '물리치면 겁쟁이 아기 둘로 쪼개져요'],
  ['bomb', '폭탄 슬라임', '가까이 오면 펑! 다른 슬라임도 다쳐요'],
  ['spit', '퉤퉤 슬라임', '멀리서 침방울을 쏘아요'],
  ['ghost', '유령 슬라임', '투명해지면 서로 못 건드려요'],
  ['gold', '보물 슬라임', '도망가기 전에 잡으면 황금 모이!'],
  ...BOSSES.map(bossDex),
  ...STAGES.slice(1).flatMap((s) => [...s.mobs.map((id) => [id, ...MOB_DEX[id], s.id]), ...s.bosses.map((b) => [...bossDex(b), s.id])]),
  ...Object.keys(ITEMS).map((id) => ['it_' + id, ITEMS[id].name, ITEMS[id].desc]),
  ...Object.keys(EVOS).map((id) => ['evo_' + id, EVOS[id].name, `${WEAPONS[id].name} ${MAX_LV}레벨 + ${PASSIVES[EVOS[id].need].name}`]),
].map(([id, name, desc, stage]) => ({ id, name, desc, page: stage || (/^(it|evo)_/.test(id) ? 6 : 1), evo: id.startsWith('evo_'), item: id.startsWith('it_'), tex: id.startsWith('evo_') ? EVOS[id.slice(4)].icon : ENEMIES[id] ? ENEMIES[id].tex : id }));
const dexCount = (d, evo) => DEX.filter((x) => !x.item && x.evo === evo && (evo || x.page === 1) && d.dex[x.id]).length;

// 업적: now(진행, 이번 판) → 지금까지 한 만큼, goal에 닿으면 황금 모이 coins개를 한 번 준다
export const ACHS = [
  { id: 'first',  name: '첫 걸음',         desc: '한 판 해 보기',               goal: 1,     coins: 10,  now: (d) => d.stats.plays },
  { id: 'boss1',  name: '대왕 사냥꾼',     desc: '보스 물리치기',               goal: 1,     coins: 20,  now: (d) => d.stats.bosses },
  { id: 'evo1',   name: '첫 진화',         desc: '무기를 진화시키기',           goal: 1,     coins: 30,  now: (d) => dexCount(d, true) },
  { id: 'kill1k', name: '슬라임 청소부',   desc: '모두 합쳐 1000마리',          goal: 1000,  coins: 30,  now: (d) => d.stats.kills },
  { id: 'clear1', name: '10분의 기적',     desc: `${CLEAR_TEXT} 버티기`,                  goal: 1,     coins: 50,  now: (d) => d.stats.clears },
  { id: 'lv30',   name: '왕관을 쓴 새',    desc: '한 판에서 30레벨 되기',       goal: 30,    coins: 50,  now: (d, r) => (r ? r.level : 0) },
  { id: 'king',   name: '킹을 이긴 새',    desc: '들판의 슬라임 킹 물리치기',          goal: 1,     coins: 60,  now: (d) => d.dex.boss3 || 0 },
  { id: 'dex',    name: '슬라임 박사',     desc: '들판 도감 모두 채우기',   goal: DEX.filter((x) => x.page === 1).length, coins: 80, now: (d) => dexCount(d, false) },
  { id: 'evo4',   name: '진화 박사',       desc: '서로 다른 진화 4가지 해 보기',   goal: 4,     coins: 100, now: (d) => dexCount(d, true) },
  { id: 'clear10', name: '버티기 달인',    desc: `${CLEAR_TEXT} 버티기 10번`,             goal: 10,    coins: 100, now: (d) => d.stats.clears },
  { id: 'kill10k', name: '슬라임 전문가',  desc: '모두 합쳐 10000마리',         goal: 10000, coins: 120, now: (d) => d.stats.kills },
  { id: 'hard1',  name: '진짜 강한 새',    desc: `어려움에서 ${CLEAR_TEXT} 버티기`,       goal: 1,     coins: 150, now: (d, r) => (r && r.won && r.mode === 'hard' ? 1 : 0) },
  ...[[2, '바다를 건넌 새', 80], [3, '눈밭의 새', 100], [4, '겁 없는 새', 120], [5, '우주를 난 새', 150]].map(([n, name, coins]) => ({
    id: 'stage' + n, name, desc: `${STAGES[n - 1].name}에서 ${CLEAR_TEXT} 버티기`, goal: 1, coins, now: (d, r) => (r && r.won && r.stage === n ? 1 : 0) })),
  { id: 'kings', name: '임금님 사냥꾼', desc: '스테이지 다섯 곳의 마지막 보스 모두 물리치기', goal: 5, coins: 200, now: (d) => STAGES.filter((s) => d.dex[s.bosses[5].tex]).length },
];
