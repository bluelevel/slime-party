// 폰 크기(412x915) 브라우저에서 실제로 플레이해 보며 스크린샷을 남긴다
// 사용법: node tools/playtest.js <출력폴더> [시나리오]
//   시나리오: full(기본) | boss | late
const { chromium } = require('playwright');
const { serve, BASE } = require('./serve.js');
const fs = require('fs');

const out = process.argv[2] || 'shots';
const mode = process.argv[3] || 'full';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await serve(ctx);
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
  const wait = (ms) => p.waitForTimeout(ms);
  const state = () => p.evaluate(() => {
    const G = window.__game, g = G.scene.getScene('Game');
    return {
      scenes: G.scene.getScenes(true).map((s) => s.scene.key),
      t: g && g.t, hp: g && g.p && Math.round(g.p.hp), lv: g && g.level, kills: g && g.kills,
      enemies: g && g.enemies && g.enemies.length, fps: Math.round(G.loop.actualFps),
      boss: g && g.boss ? g.boss.boss.state : null,
    };
  });
  // 조이스틱: 화면 아래쪽을 누르고 원을 그리며 움직인다
  let ang = 0;
  const steer = async (ms) => {
    const cx = 206, cy = 700;
    await p.mouse.move(cx, cy); await p.mouse.down();
    const end = Date.now() + ms;
    while (Date.now() < end) {
      ang += 0.09;
      await p.mouse.move(cx + Math.cos(ang) * 45, cy + Math.sin(ang) * 45);
      await wait(60);
      const s = await state();
      if (s.scenes.includes('LevelUp') || s.scenes.includes('Result')) break;
    }
    await p.mouse.up();
  };
  const pickCard = async (i = 0) => {
    await wait(600);
    const s = await state();
    if (!s.scenes.includes('LevelUp')) return false;
    const ys = await p.evaluate(() => {
      const L = window.__game.scene.getScene('LevelUp');
      return L.root.list.filter((o) => o.type === 'Container').map((c) => c.y);
    });
    await p.mouse.click(206, ys[Math.min(i, ys.length - 1)]);
    await wait(250);
    return true;
  };

  if (mode === 'full') {
    await p.goto(BASE + '/');
    await wait(1200);
    await shot('01-title');
    await p.mouse.click(206, 915 - 170);           // 시작하기
    await wait(900);
    let levelShot = false, n = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 75000) {
      await steer(4000);
      const s = await state();
      if (s.scenes.includes('LevelUp')) {
        if (!levelShot) { await shot('03-levelup'); levelShot = true; }
        await pickCard(n++ % 3);
      }
      if (s.scenes.includes('Result')) break;
      if (Date.now() - t0 > 40000 && !fs.existsSync(`${out}/02-play.png`)) await shot('02-play');
    }
    console.log('after full:', JSON.stringify(await state()));
    if (!fs.existsSync(`${out}/02-play.png`)) await shot('02-play');
    // 일시정지 메뉴
    await p.mouse.click(412 - 34, 10 + 26 + 20);
    await wait(400);
    await shot('04-pause');
    await p.mouse.click(206, 915 / 2 - 30);       // 계속하기
    await wait(300);
    console.log('after resume:', JSON.stringify(await state()));
  }

  if (mode === 'boss') {
    await p.goto(BASE + '/?debug&play&t=172&lv=3&god');
    await wait(1500);
    for (let i = 0; i < 12; i++) {
      await steer(1500);
      while (await pickCard(0));
      const s = await state();
      if (s.boss === 'jump' && !fs.existsSync(`${out}/05-boss-jump.png`)) await shot('05-boss-jump');
      if (s.boss && !fs.existsSync(`${out}/05-boss.png`)) await shot('05-boss');
    }
    console.log('boss:', JSON.stringify(await state()));
  }

  if (mode === 'late') {
    // 후반 물량과 프레임, 그리고 그대로 서 있다가 쓰러지는 흐름
    await p.goto(BASE + '/?debug&play&t=470&lv=4');
    await wait(1500);
    for (let i = 0; i < 6; i++) { await steer(2500); while (await pickCard(1)); }
    await shot('06-late');
    console.log('late:', JSON.stringify(await state()));
    for (let i = 0; i < 60; i++) {
      await wait(500);
      while (await pickCard(0));
      const s = await state();
      if (s.scenes.includes('Result')) break;
    }
    await wait(800);
    await shot('07-result');
    console.log('end:', JSON.stringify(await state()));
    await p.mouse.click(206, 915 / 2 + 260 - 98);  // 한 판 더
    await wait(1200);
    console.log('again:', JSON.stringify(await state()));
  }

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
  await b.close();
})();
