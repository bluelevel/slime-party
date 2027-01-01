// 스테이지 다섯 곳: 적, 보스, 하늘빛, 사건. 1스테이지의 적·보스는 data.js의 ENEMIES·BOSSES에 있다.
// 그림은 mobs.js가 그 스테이지에 처음 들어갈 때 만든다

// ai: 버릇 (game.js의 quirk). side 게걸음, zig 갈지자, shell 껍데기에 숨기, pulse 둥실둥실, roll 구르기, hop 깡충, swoop 빙빙 돌다 덮치기,
//     mad 욱, nap 낮잠, bones 한 번 되살아나기, ghost 투명, dash 돌진, warp 순간 이동, bomb 폭탄, spit 쏘기, baby 겁쟁이
const bomb = { ai: 'bomb', r: 14, hp: 20, speed: 62, dmg: 8, xp: 2, fuse: 0.9, boom: 22, area: 74, hurt: 26 };
const spit = { ai: 'spit', r: 15, hp: 26, speed: 46, dmg: 8, xp: 3, range: 215, every: 3, shot: 10, shotSpeed: 125, cap: 8 };
const big = { ai: 'nap', r: 22, hp: 95, speed: 38, dmg: 14, xp: 6, nap: 2.6, big: true };
export const MOBS = {
  // 2 조개 바닷가
  crab:    { ai: 'side',  r: 13, hp: 9,  speed: 56, dmg: 7,  xp: 1, color: 0xff8f7a },
  fish:    { ai: 'zig',   r: 10, hp: 6,  speed: 84, dmg: 6,  xp: 1, color: 0x7fc8f5 },
  turtle:  { ai: 'shell', r: 18, hp: 30, speed: 42, dmg: 11, xp: 3, color: 0x8fcf8a, show: 3.6, hide: 1.5 },
  star:    { ai: '',      r: 15, hp: 22, speed: 48, dmg: 9,  xp: 2, color: 0xffcf70, split: 2, into: 'starlet' },
  starlet: { ai: 'baby',  r: 9,  hp: 7,  speed: 78, dmg: 6,  xp: 1, color: 0xffe3a0, child: true },
  jelly:   { ai: 'pulse', r: 14, hp: 20, speed: 62, dmg: 8,  xp: 2, color: 0xffb8e0, sting: 1.2 },          // 닿으면 sting초 동안 느려진다
  puffer:  { ...bomb, color: 0xffc46b },
  octo:    { ...spit, color: 0xd79bf0 },
  seal:    { ...big, color: 0xb8c8dc },
  // 3 눈꽃 언덕
  snowball: { ai: 'roll', r: 12, hp: 8,  speed: 78, dmg: 7,  xp: 1, color: 0xe3f2fb },
  bunny:   { ai: 'hop',   r: 10, hp: 6,  speed: 74, dmg: 6,  xp: 1, color: 0xffffff },
  snowman: { ai: '',      r: 18, hp: 30, speed: 38, dmg: 11, xp: 2, color: 0xf4fbff, split: 2, into: 'snowball' },
  mitten:  { ai: 'mad',   r: 15, hp: 24, speed: 44, dmg: 9,  xp: 3, color: 0xff8f9a, mad: 3, madSpeed: 1.8 },
  owl:     { ai: 'swoop', r: 14, hp: 18, speed: 74, dmg: 8,  xp: 2, color: 0xf3ead9 },
  icicle:  { ...bomb, boom: 18, area: 62, shards: 6, color: 0xa9e4ff },                                     // 터지면서 얼음 조각이 튄다
  fairy:   { ...spit, color: 0xcfd8ff },
  bear:    { ...big, color: 0xfff6e6 },
  // 4 유령의 집
  pumpkin: { ai: 'hop',   r: 13, hp: 9,  speed: 52, dmg: 7,  xp: 1, color: 0xffad5c },
  bat:     { ai: 'swoop', r: 10, hp: 6,  speed: 82, dmg: 6,  xp: 1, color: 0x9a86c9 },
  mummy:   { ai: 'mad',   r: 17, hp: 32, speed: 38, dmg: 11, xp: 3, color: 0xf3ead7, mad: 3, madSpeed: 1.8 },
  bones:   { ai: 'bones', r: 14, hp: 16, speed: 50, dmg: 9,  xp: 2, color: 0xffffff, lie: 2 },             // 쓰러지면 lie초 뒤 한 번 더 일어난다
  spook:   { ai: 'ghost', r: 15, hp: 24, speed: 56, dmg: 9,  xp: 3, color: 0xf0eaff, show: 2.8, hide: 1.7 },
  candle:  { ...bomb, color: 0xffe3b0 },
  witch:   { ...spit, color: 0xb6e08a },
  tomb:    { ...big, color: 0xb9bccb },
  // 5 별나라 우주
  alien:   { ai: 'zig',   r: 12, hp: 8,  speed: 56, dmg: 7,  xp: 1, color: 0xa8ec8f },
  meteor:  { ai: 'roll',  r: 11, hp: 6,  speed: 96, dmg: 6,  xp: 1, color: 0xd9a585 },
  robot:   { ai: 'dash',  r: 17, hp: 32, speed: 40, dmg: 11, xp: 3, color: 0xc3d2e2 },
  blob:    { ai: '',      r: 15, hp: 22, speed: 48, dmg: 9,  xp: 2, color: 0x8ff0d8, split: 2, into: 'blobby' },
  blobby:  { ai: 'baby',  r: 9,  hp: 7,  speed: 78, dmg: 6,  xp: 1, color: 0xc4f8ea, child: true },
  ufo:     { ai: 'warp',  r: 15, hp: 20, speed: 50, dmg: 9,  xp: 3, color: 0xc9c2ff },
  mine:    { ...bomb, color: 0x8a86c0 },
  sat:     { ...spit, color: 0xffd98a },
  planet:  { ai: 'shell', r: 22, hp: 85, speed: 40, dmg: 14, xp: 6, color: 0xffc59a, show: 4, hide: 1.5, big: true },
};
for (const id in MOBS) MOBS[id].tex = 'm_' + id;

// 보스: [이름, 그림(mobs.js의 몸), 색, 기술, 부르는 적, 힌트, 더 붙일 값]. 시각·체력·피해는 BASE를 차례로 쓴다
const BASE = [
  { at: 90,  r: 44, hp: 460,   speed: 46, dmg: 18, slam: 22, shot: 10, bomb: 18 },
  { at: 180, r: 46, hp: 1250,  speed: 48, dmg: 16, slam: 20, shot: 10, bomb: 18 },
  { at: 270, r: 46, hp: 2500,  speed: 40, dmg: 16, slam: 22, shot: 10, bomb: 20 },
  { at: 360, r: 48, hp: 4800,  speed: 50, dmg: 19, slam: 25, shot: 11, bomb: 22 },
  { at: 450, r: 48, hp: 10500, speed: 46, dmg: 21, slam: 27, shot: 13, bomb: 23 },
  { at: 535, r: 54, hp: 16000, speed: 52, dmg: 23, slam: 30, shot: 13, bomb: 23 },
];
const bosses = (stage, list) => list.map(([name, body, color, moves, minion, tip, more], i) => ({
  ...BASE[i], name, body, color, moves, minion, tip, dashes: 2, tex: `s${stage}b${i + 1}`, king: i === 5, ...more,
}));

// mobs: [기본, 빠른, 단단한, 갈라지는, 까다로운, 폭탄, 쏘는, 커다란] 차례 (spawnWeights의 SLOT과 같은 자리)
// hp·dmg·spawn·speed·coin: 1스테이지와 견준 배수. 뒤로 갈수록 어렵고 모이를 더 준다. sky: [시각(초), 곱하는 색]. night: 반딧불·은은한 빛 세기(없으면 밤에만). event: 사건 (game.js의 startEvent)
export const STAGES = [
  {
    id: 1, name: '초록 들판', short: '들판', crowd: '슬라임', hp: 1, dmg: 1, spawn: 1, speed: 1, coin: 1, bg: '#fdf1dc', bosses: null,
    mobs: ['mint', 'grape', 'peach', 'twin', 'ghost', 'bomb', 'spit', 'berry'],
    // 낮 → 노을 → 밤 → 킹이 나올 때 새벽
    sky: [[0, 0xffffff], [170, 0xffffff], [235, 0xffd9b5], [290, 0xffc2b8], [345, 0xb4beef], [490, 0xb4beef], [545, 0xffcfd0], [600, 0xfff2e0]],
  },
  {
    id: 2, name: '조개 바닷가', short: '바다', crowd: '바다 친구', hp: 1.15, dmg: 1.1, spawn: 1.05, speed: 1.02, coin: 1.2, bg: '#fbe7bd', event: 'wave', eventText: '큰 파도가 밀려와요!',
    tip: '파도에 떠밀려요',
    mobs: ['crab', 'fish', 'turtle', 'star', 'jelly', 'puffer', 'octo', 'seal'],
    bosses: bosses(2, [
      ['집게 대장', 'crab', 0xff7f6b, ['dash', 'dash', 'summon'], 'crab', '옆으로 쌩 달려들어요'],
      ['복어 대왕', 'puffer', 0xffb84d, ['ring', 'slam', 'ring'], 'puffer', '가시가 사방으로 튀어요'],
      ['문어 대왕', 'octo', 0xc77fe8, ['fan', 'wall', 'spin'], 'octo', '먹물 벽의 빈틈으로 피해요', { keep: 210 }],
      ['불가사리 쌍둥이', 'star', 0xffbf55, ['dash', 'slam', 'summon'], 'star', '체력이 줄면 둘로 쪼개져요', { split: true }],
      ['거북 할아버지', 'turtle', 0x79bf7a, ['slam', 'wall', 'rain', 'summon'], 'turtle', '느려 보여도 높이 뛰어요'],
      ['고래 임금', 'whale', 0x6fa8e8, ['wall', 'slam', 'rain', 'fan', 'wall', 'summon'], 'jelly', '물벽이 연달아 와요!'],
    ]),
    sky: [[0, 0xffffff], [170, 0xffffff], [235, 0xffe0b8], [290, 0xffb9a8], [345, 0xa9bdf2], [490, 0xa9bdf2], [545, 0xffd6c8], [600, 0xfff6e6]],
  },
  {
    id: 3, name: '눈꽃 언덕', short: '눈꽃', crowd: '눈 친구', hp: 1.35, dmg: 1.2, spawn: 1.1, speed: 1.04, coin: 1.45, bg: '#eaf4fb', event: 'snow', eventText: '눈보라예요! 모두 느려져요',
    tip: '눈보라가 불면 느려져요', fall: 0xffffff,
    mobs: ['snowball', 'bunny', 'snowman', 'mitten', 'owl', 'icicle', 'fairy', 'bear'],
    bosses: bosses(3, [
      ['눈토끼 대장', 'bunny', 0xffffff, ['slam', 'slam', 'summon'], 'bunny', '깡충 뛰어서 쿵 떨어져요'],
      ['올빼미 대왕', 'owl', 0xe8d9bd, ['dash', 'dash', 'fan'], 'owl', '빨간 길로 쌩 덮쳐요'],
      ['눈사람 대왕', 'snowman', 0xf4fbff, ['big', 'slam', 'big', 'summon'], 'snowball', '커다란 눈덩이를 굴려요'],
      ['눈덩이 쌍둥이', 'snowball', 0xd5ecfa, ['dash', 'big', 'slam'], 'snowball', '체력이 줄면 둘로 쪼개져요', { split: true }],
      ['북극곰 대왕', 'bear', 0xfff1d8, ['slam', 'rain', 'big', 'summon'], 'mitten', '고드름이 떨어져요'],
      ['설인 임금', 'yeti', 0xbfe3fa, ['big', 'slam', 'fan', 'rain', 'dash', 'summon'], 'snowman', '눈덩이와 고드름을 다 써요!'],
    ]),
    sky: [[0, 0xffffff], [200, 0xffffff], [270, 0xe3d3f5], [345, 0xa9b6ee], [490, 0xa9b6ee], [545, 0xffd9e2], [600, 0xffffff]],
  },
  {
    id: 4, name: '유령의 집', short: '유령', crowd: '유령', hp: 1.6, dmg: 1.32, spawn: 1.15, speed: 1.06, coin: 1.75, bg: '#cbbfe0', event: 'dark', eventText: '불이 꺼졌어요!',
    tip: '가끔 불이 꺼져요', night: 0.8, glow: 0xa8ff9a,
    mobs: ['pumpkin', 'bat', 'mummy', 'bones', 'spook', 'candle', 'witch', 'tomb'],
    bosses: bosses(4, [
      ['호박 대장', 'pumpkin', 0xff9a3c, ['slam', 'blink', 'summon'], 'pumpkin', '사라졌다가 옆에서 나타나요'],
      ['박쥐 백작', 'bat', 0x8a74c4, ['dash', 'blink', 'dash'], 'bat', '빨간 길을 조심해요'],
      ['해골 대왕', 'bones', 0xffffff, ['fan', 'big', 'ring'], 'bones', '커다란 뼈다귀를 던져요', { keep: 190 }],
      ['유령 쌍둥이', 'spook', 0xe3d8ff, ['blink', 'ring', 'summon'], 'spook', '체력이 줄면 둘로 쪼개져요', { split: true }],
      ['미라 대왕', 'mummy', 0xf0e2c4, ['dash', 'rain', 'wall', 'summon'], 'mummy', '호박이 떨어져요'],
      ['마녀 여왕', 'witchq', 0xb58cf0, ['blink', 'fan', 'rain', 'spin', 'wall', 'summon'], 'bat', '마법을 모두 써요!'],
    ]),
    sky: [[0, 0xd9cdf5], [240, 0xc4b6ee], [400, 0xb0a4e6], [545, 0xc9b2e8], [600, 0xffe3d6]],
  },
  {
    id: 5, name: '별나라 우주', short: '우주', crowd: '외계 친구', hp: 1.9, dmg: 1.45, spawn: 1.2, speed: 1.08, coin: 2.1, bg: '#6f6bb0', event: 'meteor', eventText: '별똥별이 쏟아져요! 적도 다쳐요',
    tip: '별똥별이 떨어져요', night: 0.6, glow: 0xfff2b0,
    mobs: ['alien', 'meteor', 'robot', 'blob', 'ufo', 'mine', 'sat', 'planet'],
    bosses: bosses(5, [
      ['초록별 대장', 'alien', 0x93e37a, ['fan', 'dash', 'summon'], 'alien', '광선총을 부채처럼 쏴요'],
      ['원반 대왕', 'ufo', 0xb7adff, ['beam', 'blink', 'beam'], 'ufo', '빛줄기 사이로 피해요'],
      ['로봇 대왕', 'robot', 0xa9c0da, ['beam', 'dash', 'slam', 'summon'], 'robot', '빛을 쏘고 돌진해요'],
      ['말랑 쌍둥이', 'blob', 0x6fe6c8, ['slam', 'ring', 'big'], 'blob', '체력이 줄면 둘로 쪼개져요', { split: true }],
      ['아기 행성', 'planet', 0xffb27a, ['pull', 'rain', 'ring', 'summon'], 'meteor', '끌려가지 않게 도망쳐요'],
      ['블랙홀 대왕', 'hole', 0x8d6fe0, ['pull', 'beam', 'spin', 'rain', 'blink', 'wall', 'summon'], 'ufo', '모든 걸 빨아들여요!'],
    ]),
    sky: [[0, 0xe6e2ff], [300, 0xd0c8ff], [500, 0xd0c8ff], [560, 0xffdcec], [600, 0xffffff]],
  },
];
// 다음 스테이지는 앞 스테이지에서 이만큼(초) 버티면 열린다
export const UNLOCK_TIME = 300;
// 스테이지마다 일어나는 사건: first초에 처음, 그 뒤 every초마다. time: 이어지는 시간
export const EVENT = { first: 75, every: 70, wave: 2.6, snow: 5, dark: 6, meteor: 3 };

// 도감 설명
export const MOB_DEX = {
  crab: ['꽃게', '옆으로 걷다가 갑자기 달려와요'], fish: ['파랑 물고기', '꼬리를 흔들며 갈지자로 와요'], turtle: ['바다거북', '껍데기에 숨으면 거의 안 아파요'],
  star: ['불가사리', '물리치면 아기 둘로 쪼개져요'], jelly: ['해파리', '닿으면 찌릿! 잠깐 느려져요'], puffer: ['복어', '가까이 오면 부풀어서 펑!'],
  octo: ['먹물 문어', '멀리서 먹물을 쏘아요'], seal: ['물범', '잠꾸러기. 자는 동안 때리면 두 배로 아파요'],
  snowball: ['눈덩이', '데굴데굴 굴러서 지나가요'], bunny: ['눈토끼', '빠르게 깡충깡충 뛰어와요'], snowman: ['눈사람', '물리치면 눈덩이 둘이 굴러 나와요'],
  mitten: ['벙어리장갑', '욱하는 성격. 많이 맞으면 달려와요'], owl: ['흰 올빼미', '빙빙 돌다가 쌩 덮쳐요'], icicle: ['고드름', '터지면서 얼음 조각이 튀어요'],
  fairy: ['눈꽃 요정', '멀리서 눈송이를 쏘아요'], bear: ['아기 북극곰', '겨울잠을 자요. 잘 때 때리면 두 배!'],
  pumpkin: ['호박 등불', '깡충, 쉬고, 또 깡충 뛰어와요'], bat: ['꼬마 박쥐', '빙빙 돌다가 쌩 덮쳐요'], mummy: ['꼬마 미라', '욱하는 성격. 많이 맞으면 달려와요'],
  bones: ['해골', '쓰러져도 한 번 더 일어나요'], spook: ['꼬마 유령', '투명해지면 서로 못 건드려요'], candle: ['촛불', '가까이 오면 활활 타다가 펑!'],
  witch: ['꼬마 마녀', '멀리서 마법을 쏘아요'], tomb: ['졸린 비석', '쿨쿨 잘 때 때리면 두 배로 아파요'],
  alien: ['초록 외계인', '이리저리 갈지자로 달려요'], meteor: ['꼬마 운석', '아주 빠르게 굴러 지나가요'], robot: ['로봇', '멈춰서 힘을 모았다가 돌진해요'],
  blob: ['말랑 외계인', '물리치면 아기 둘로 쪼개져요'], ufo: ['꼬마 원반', '사라졌다가 가까이에 나타나요'], mine: ['우주 지뢰', '가까이 오면 깜빡이다 펑!'],
  sat: ['인공위성', '멀리서 전파를 쏘아요'], planet: ['고리 행성', '고리를 세우면 거의 안 아파요'],
};
