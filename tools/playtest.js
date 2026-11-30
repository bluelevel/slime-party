// 폰 크기(412x915) 브라우저에서 실제로 플레이해 보며 스크린샷을 남긴다
// 사용법: node tools/playtest.js <출력폴더> [시나리오]
//   시나리오: full(기본) | boss | late | check(값 검사, 틀리면 종료 코드 1)
//   순위표는 실제 Firebase 대신 가짜 서버(?fakenet)로 시험한다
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
    await p.goto(BASE + '/?debug&play&t=82&lv=3&god');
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
    await p.goto(BASE + '/?debug&play&t=235&lv=4');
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
    await p.mouse.click(206, 915 / 2 + 280 - 84);  // 한 판 더 (결과 창 높이 560, 버튼은 아래에서 84)
    await wait(1200);
    console.log('again:', JSON.stringify(await state()));
  }

  if (mode === 'check') {
    // 값 검사: 오류 없이 돌아가도 결과가 틀린 버그를 잡는다. 하나라도 틀리면 종료 코드 1
    await p.goto(BASE + '/?debug&play&god&fakenet');
    await wait(1500);

    // 1) 조이스틱을 끌다가 일시정지 버튼 위에서 떼면 멈추지 않아야 하고, 버튼을 누르면 멈춰야 한다
    const paused = () => p.evaluate(() => window.__game.scene.getScene('Hud').paused);
    const pbx = 412 - 34, pby = 10 + 26 + 20;
    await p.mouse.move(206, 700); await p.mouse.down();
    for (let i = 1; i <= 10; i++) { await p.mouse.move(206 + (pbx - 206) * i / 10, 700 + (pby - 700) * i / 10); await wait(30); }
    await p.mouse.up(); await wait(200);
    const p1 = await paused();
    await p.mouse.click(pbx, pby); await wait(300);
    const p2 = await paused();
    if (p2) { await p.mouse.click(206, 915 / 2 - 30); await wait(300); }   // 계속하기
    const results = [
      [!p1, '조이스틱을 끌다 일시정지 버튼에서 떼도 멈추지 않음'],
      [p2, '일시정지 버튼을 누르면 멈춤'],
    ];

    results.push(...await p.evaluate(async () => {
      const { BOSSES, WEAPONS, PASSIVES, MAX_LV, weaponStats } = await import('/src/data.js');
      const g = window.__game.scene.getScene('Game');
      const out = [];
      const clear = () => { g.enemies.forEach((e) => { e.alive = false; }); g.compact(); };
      const home = { x: g.p.x, y: g.p.y };

      // 2) 보스 테두리에 닿은 별·하트는 반드시 맞아야 한다 (보스마다 360방향)
      for (const def of BOSSES) {
        clear();
        g.spawnBoss(def);
        const e = g.boss; e.hp = e.maxHp = 1e9; e.air = false;
        let starMiss = 0, heartMiss = 0;
        g.weapons = { star: 1 }; g.recalc();
        for (let i = 0; i < 360; i++) {
          const a = i * Math.PI / 180;
          e.x = home.x + 300; e.y = home.y; g.buildGrid();
          g.fireStar(0, g.st.star);
          const s = g.shots[g.shots.length - 1];
          s.x = e.x + Math.cos(a) * (e.r + 6); s.y = e.y + Math.sin(a) * (e.r + 6); s.vx = s.vy = 0;
          const hp0 = e.hp; g.updateShots(0);
          if (e.hp >= hp0) starMiss++;
          g.shots.forEach((x) => { x.dead = true; }); g.updateShots(0);
        }
        g.weapons = { heart: 1 }; g.recalc();
        g.ws.star.cd = g.ws.rocket.cd = 99;
        for (let i = 0; i < 360; i++) {
          const a = i * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), c = g.st.heart;
          // 하트 하나가 보스 테두리에 오도록 주인공을 바깥쪽에 둔다 (다른 하트는 반대편이라 닿지 않음)
          g.p.x = e.x + ux * (e.r + 9 + c.r); g.p.y = e.y + uy * (e.r + 9 + c.r);
          g.ws.heart.ang = a + Math.PI;
          e.hitHeart = -1e9; g.buildGrid(); g.updateWeapons(0);
          if (e.hitHeart < 0) heartMiss++;
        }
        g.p.x = home.x; g.p.y = home.y;
        out.push([starMiss === 0, `${def.name}: 테두리에 닿은 별 놓침 ${starMiss}/360`]);
        out.push([heartMiss === 0, `${def.name}: 테두리에 닿은 하트 놓침 ${heartMiss}/360`]);
      }

      // 3) 보스 둘이 있을 때 하나가 쓰러지면 남은 보스가 HUD와 그림자에 남아야 한다
      clear();
      g.spawnBoss(BOSSES[0]); const b0 = g.boss;
      g.spawnBoss(BOSSES[1]); const b1 = g.boss;
      g.killEnemy(b0);
      out.push([g.boss === b1 && !!b1.shadow.scene && !b0.shadow.scene, '보스 둘 중 하나가 쓰러져도 남은 보스를 표시']);
      g.killEnemy(b1);
      out.push([g.boss === null, '보스가 모두 쓰러지면 보스 표시가 사라짐']);
      clear(); g.pending = 0;

      // 4) 능력 카드 설명의 숫자와 실제 효과가 같아야 한다 (1레벨 기준)
      const pct = (d) => { const m = d.match(/([+-]\d+)%/); return m ? +m[1] / 100 : null; };
      const effect = {
        boots: () => g.p.speed, magnet: () => g.magnet, power: () => g.dmgMul, clock: () => g.cdMul, clover: () => g.xpMul,
      };
      for (const id in PASSIVES) {
        const desc = PASSIVES[id].desc;
        g.passives = {}; g.weapons = { star: 1 }; g.p.maxHp = 100; g.recalc(); g.p.hp = 50;
        const before = effect[id] ? effect[id]() : null, hp0 = g.p.hp, max0 = g.p.maxHp, regen0 = g.regen;
        g.pending = 1; g.inLevelUp = true;
        g.applyChoice({ kind: 'passive', id, lv: 0 });
        if (effect[id]) {
          const want = pct(desc), got = effect[id]() / before - 1;
          out.push([want !== null && Math.abs(got - want) < 1e-6, `${PASSIVES[id].name}: 설명 ${desc} / 실제 ${(got * 100).toFixed(1)}%`]);
        } else if (id === 'feather') {
          const [maxUp, heal] = (desc.match(/\d+/g) || []).map(Number);
          out.push([g.p.maxHp - max0 === maxUp && g.p.hp - hp0 === heal, `${PASSIVES[id].name}: 설명 ${desc} / 실제 최대 +${g.p.maxHp - max0}, 회복 ${g.p.hp - hp0}`]);
        } else if (id === 'honey') {
          out.push([g.regen > regen0, `${PASSIVES[id].name}: 체력 회복이 생김`]);
        } else out.push([false, `${PASSIVES[id].name}: 검사 방법이 없음 (playtest.js에 추가 필요)`]);
      }
      g.passives = {}; g.recalc(); g.p.hp = g.p.maxHp;
      g.p.hp = 50; g.pending = 1; g.inLevelUp = true;
      g.applyChoice({ kind: 'heal', id: 'food', lv: 0 });
      out.push([g.p.hp === 90, `딸기 한 바구니: 설명 40 회복 / 실제 ${g.p.hp - 50}`]);

      // 5) 무기 카드 설명의 개수·발수·꿰뚫기와 '더 아파요' 같은 말이 실제 수치와 맞아야 한다
      for (const id in WEAPONS) {
        const W = WEAPONS[id];
        for (let lv = 1; lv <= MAX_LV; lv++) {
          const d = W.desc[lv - 1], s = weaponStats(id, lv), prev = lv > 1 ? weaponStats(id, lv - 1) : null;
          const bad = [];
          const n = d.match(/(\d+)\s*(개|발)/);
          if (n && +n[1] !== (s.count ?? s.n)) bad.push(`개수 ${s.count ?? s.n}`);
          const pc = d.match(/(\d+)마리까지/);
          if (pc && +pc[1] !== s.pierce) bad.push(`꿰뚫기 ${s.pierce}`);
          if (prev) {
            if (/아파|아프|세요/.test(d) && !(s.dmg > prev.dmg)) bad.push('피해가 늘지 않음');
            if (/빨리|자주/.test(d) && !(s.cd < prev.cd)) bad.push('간격이 줄지 않음');
            if (/빠르게/.test(d) && !(s.spd > prev.spd)) bad.push('회전이 빨라지지 않음');
            if (/넓|커|크게/.test(d) && !((s.r ?? s.area) > (prev.r ?? prev.area))) bad.push('범위가 늘지 않음');
            if (/느리게/.test(d) && lv > 1 && !(s.slow > prev.slow)) bad.push('느려짐이 늘지 않음');
          }
          out.push([!bad.length, `${W.name} Lv${lv}: ${d}${bad.length ? ' → ' + bad.join(', ') : ''}`]);
        }
      }
      // 6) 순위표 (가짜 서버): 점수 계산, 올리기, 순위, 더 나쁜 기록으로 덮어쓰지 않기
      const { Net, scoreOf } = await import('/src/net.js');
      const { save } = await import('/src/ui.js');
      await Net.signIn();
      save.data.bestRun = { time: 300.7, kills: 10, level: 9, won: false }; save.data.sent = {};
      const rank = await Net.upload();
      const mine = await Net.getDoc(Net.user.uid);
      out.push([mine && mine.score === 300 * 100000 + 10 && mine.score === scoreOf(mine), `순위표: 점수 = 버틴 초 × 100000 + 처치 수 (${mine && mine.score})`]);
      const above = (await Net.top(50)).filter((d) => d.score > mine.score).length;
      out.push([rank === above + 1, `순위표: 내 순위 ${rank}위 (내 위에 ${above}명)`]);
      save.data.bestRun = { time: 120, kills: 999, level: 5, won: false };
      await Net.upload();
      out.push([(await Net.getDoc(Net.user.uid)).score === mine.score, '순위표: 더 나쁜 기록으로 덮어쓰지 않음']);
      out.push([mine.name.length <= 10 && mine.time <= 300 && Number.isInteger(mine.kills) && Number.isInteger(mine.level), '순위표: 올리는 값이 Firestore 규칙 범위 안 (이름 10자, 5분 이하, 정수)']);
      await Net.signOut();
      save.data.bestRun = null; save.data.sent = {};
      return out;
    }));

    const fails = results.filter(([ok]) => !ok);
    results.forEach(([ok, msg]) => { if (!ok || process.env.VERBOSE) console.log((ok ? 'PASS ' : 'FAIL ') + msg); });
    console.log(`check: ${results.length - fails.length}/${results.length} 통과`);
    if (fails.length) process.exitCode = 1;
  }

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
  if (errors.length) process.exitCode = 1;
  await b.close();
})();
