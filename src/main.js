import './report.js';   // 오류 보고는 맨 먼저 (다른 모듈에서 난 오류도 잡히게)
import { DPR, measureSafe, save } from './ui.js';
import { Update } from './update.js';
import { Sound } from './audio.js';
import { Net } from './net.js';
import { Prog } from './prog.js';
import { Boot } from './scenes/boot.js';
import { Title } from './scenes/title.js';
import { Game } from './scenes/game.js';
import { Hud } from './scenes/hud.js';
import { LevelUp } from './scenes/levelup.js';
import { Result } from './scenes/result.js';
import { Rank } from './scenes/rank.js';
import { Nest } from './scenes/nest.js';
import { Settings } from './scenes/settings.js';
import { ShareScene } from './scenes/share.js';

save.load();
Prog.load();
Sound.apply(save.data.opt);
measureSafe();

// iOS 사파리: 터치할 때마다 소리를 깨운다 (처음 한 번이면 충분하지만 백그라운드 복귀 대비)
['pointerdown', 'touchend', 'keydown'].forEach((ev) => window.addEventListener(ev, () => Sound.unlock(), { passive: true }));

// 글꼴이 준비된 뒤 시작해야 글자가 기본 글꼴로 그려지지 않는다
try { await Promise.race([document.fonts.load('24px Jua'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* 무시 */ }

const size = () => [Math.round(window.innerWidth * DPR), Math.round(window.innerHeight * DPR)];
const [W, H] = size();
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W, height: H,
  backgroundColor: '#fdf1dc',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR },
  render: { antialias: true, powerPreference: 'high-performance' },
  input: { activePointers: 3 },
  audio: { noAudio: true },
  banner: false,
  scene: [Boot, Title, Game, Hud, LevelUp, Result, Nest, Rank, ShareScene, Settings],   // 순위표·공유·설정은 어느 화면 위에도 뜨도록 맨 뒤
});
window.__game = game;

// 순위표는 게임이 뜬 뒤에 천천히 준비한다 (로그인 버튼을 누를 때 바로 팝업을 열 수 있게)
setTimeout(() => Net.init(), 300);
Update.start();

let rt = 0;
window.addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => { measureSafe(); game.scale.resize(...size()); }, 120);
});
