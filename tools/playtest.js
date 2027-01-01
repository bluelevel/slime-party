// 폰 크기(412x915) 브라우저에서 실제로 플레이해 보며 스크린샷을 남긴다
// 사용법: node tools/playtest.js <출력폴더> [시나리오]
//   시나리오: full(기본) | boss | late | check(값 검사, 틀리면 종료 코드 1)
//   순위표·진행 저장은 실제 Firebase 대신 가짜 서버(?fakenet)로 시험한다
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
    await p.mouse.click(206, 915 - 205);           // 시작하기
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
    await p.goto(BASE + '/?debug&play&t=475&lv=8');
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
    // 화면 꺼짐 막기(Wake Lock)는 헤드리스 브라우저에 없어서 가짜로 넣고 잡고/푸는 횟수를 센다
    await p.addInitScript(() => {
      // 공유: 클립보드와 폰 공유 창도 헤드리스에 없어서 가짜로 넣고 받은 값을 남긴다
      window.__share = { copied: null, shared: null };
      Object.defineProperty(window, 'isSecureContext', { configurable: true, get: () => true });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__share.copied = t; } } });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__share.shared = d; } });
      window.__wake = { req: 0, rel: 0 };
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
        window.__wake.req++;
        const ls = [];
        return { addEventListener: (k, f) => ls.push(f), release: async () => { window.__wake.rel++; ls.forEach((f) => f()); } };
      } } });
    });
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
          const want = +desc.match(/체력 ([\d.]+)씩/)[1];
          out.push([Math.abs(g.regen - regen0 - want) < 1e-6, `${PASSIVES[id].name}: 설명 ${desc} / 실제 ${(g.regen - regen0).toFixed(2)}`]);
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
            if (/멀리/.test(d) && !(s.range > prev.range)) bad.push('거리가 늘지 않음');
            if (/느리게/.test(d) && lv > 1 && !(s.slow > prev.slow)) bad.push('느려짐이 늘지 않음');
          }
          if (prev && !Object.keys(s).some((k) => s[k] !== prev[k])) bad.push('앞 레벨과 똑같음');
          out.push([!bad.length, `${W.name} Lv${lv}: ${d}${bad.length ? ' → ' + bad.join(', ') : ''}`]);
        }
      }
      // 5-2) 무기 진화: 조건이 맞을 때만 카드가 나오고, 고르면 설명대로 바뀐다
      const DE = await import('/src/data.js');
      const keepW = g.weapons, keepP = g.passives;
      const tries = () => { let n = 0; for (let i = 0; i < 40; i++) n += g.makeChoices().some((c) => c.kind === 'evo') ? 1 : 0; return n; };
      for (const id in DE.EVOS) {
        const E = DE.EVOS[id];
        g.weapons = { [id]: MAX_LV - 1 }; g.passives = { [E.need]: 1 }; const a = tries();
        g.weapons = { [id]: MAX_LV }; g.passives = {}; const b = tries();
        g.passives = { [E.need]: 1 }; const c = tries();
        g.pending = 1; g.inLevelUp = true; g.applyChoice({ kind: 'evo', id, lv: MAX_LV });
        const s = weaponStats(id, DE.EVO_LV), s5 = weaponStats(id, MAX_LV), d = tries();
        const num = { star: [s.count, s.pierce], heart: [s.n + s.n2], bubble: [s.wave], rocket: [s.count, s.bursts], cloud: [s.count, s.chain], petal: [s.count] }[id];
        const said = (E.desc.match(/\d+/g) || []).map(Number);
        out.push([a === 0 && b === 0 && c === 40 && d === 0 && g.weapons[id] === DE.EVO_LV && s.dmg > s5.dmg && said.join() === num.join(),
          `진화 ${WEAPONS[id].name} + ${PASSIVES[E.need].name} → ${E.name}: ${E.desc} (실제 ${num.join('/')})`]);
      }
      // 진화 무기를 하나씩 실제로 돌려서 둘레 슬라임이 다치는지
      for (const id in DE.EVOS) {
        clear(); g.weapons = { [id]: DE.EVO_LV }; g.passives = {}; g.recalc(); g.ws.star.cd = g.ws.rocket.cd = g.ws.bubble.cd = g.ws.cloud.cd = g.ws.petal.cd = 0; g.ws.bubble.wave = 0.1;
        const es = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, e = g.spawnEnemy('peach', g.p.x + Math.cos(a) * 95, g.p.y + Math.sin(a) * 95); e.hp = e.maxHp = 1e6; es.push(e); }
        const sec = id === 'rocket' ? 5 : 2;   // 폭죽은 무작위로 골라 쏘아서 두 번 쏠 때까지 본다
        for (let i = 0; i < sec * 30; i++) { g.buildGrid(); g.updateWeapons(1 / 30); }
        const hurt = es.filter((e) => e.hp < 1e6).length, sum = Math.round(es.reduce((n, e) => n + 1e6 - e.hp, 0));
        out.push([hurt >= (id === 'star' ? 5 : 8), `진화 ${DE.EVOS[id].name}: ${sec}초 동안 12마리 중 ${hurt}마리, 피해 ${sum}`]);
      }
      clear(); g.rockets.forEach((r) => r.img.destroy()); g.rockets.length = 0; g.bursts.length = 0; g.petals.forEach((r) => r.img.destroy()); g.petals.length = 0;
      g.shots.forEach((x) => { x.dead = true; }); g.updateShots(0);
      g.weapons = keepW; g.passives = keepP; g.recalc(); g.pending = 0; g.banner = null;

      // 6) 순위표 (가짜 서버): 점수 계산, 올리기, 순위, 더 나쁜 기록으로 덮어쓰지 않기, 모드별로 따로
      const { Net, scoreOf } = await import('/src/net.js'), { BOARDS } = await import('/src/data.js');
      const { save } = await import('/src/ui.js');
      const { Prog } = await import('/src/prog.js');
      const D = await import('/src/data.js');
      await Net.signIn();
const end = (run, power) => { const k = run.mode === 'hard' ? 'bestRunHard' : 'bestRun'; if (!save.data[k] || scoreOf(run) > scoreOf(save.data[k])) save.data[k] = { ...run, power }; Net.queueRun(run, power); return Net.upload(run.mode); };
      const my = (m) => [...Net.fake.store[BOARDS[m].col].entries()].filter(([id]) => Net.isMine(id)).map(([, d]) => d);
      save.data.bestRun = null; save.data.bestRunHard = null; save.data.sent = {}; save.data.rankQ = [];
      const rank = await end({ mode: 'normal', time: 600.7, kills: 10, level: 9, won: false }, 3), mine = my('normal')[0];
      out.push([mine && mine.score === 600 * 100000 + 10 && mine.score === scoreOf(mine), `순위표: 점수 = 버틴 초 × 100000 + 처치 수 (${mine && mine.score})`]);
      const above = async (s) => (await Net.top(50, 'normal')).filter((d) => d.score > s).length;
      out.push([rank === await above(mine.score) + 1, `순위표: 이번 판 순위 ${rank}위`]);
      const rk2 = await end({ mode: 'normal', time: 120, kills: 999, level: 5, won: false }, 9);
      out.push([my('normal').length === 2 && rk2 === await above(12000999) + 1 && Net.myRank.normal === rank && !save.data.rankQ.length, `순위표: 매 판 따로 기록 (둘째 판 ${rk2}위, 내 최고는 그대로 ${Net.myRank.normal}위)`]);
      out.push([mine.name.length <= 10 && mine.time <= 600 && Number.isInteger(mine.kills) && Number.isInteger(mine.level) && mine.power === 3, '순위표: 올리는 값이 Firestore 규칙 범위 안 (이름 10자, 10분 이하, 정수, 강화 단계)']);
      await end({ mode: 'hard', time: 50, kills: 70, level: 4, won: false }, 3);
      out.push([my('hard').length === 1 && my('hard')[0].score === 50 * 100000 + 70 && my('normal').length === 2, '순위표: 어려움 기록은 어려움 순위표에만']);
      const set0 = Net.fake.set; Net.fake.set = async () => { throw new Error('오프라인 시험'); };
      const fail = await end({ mode: 'normal', time: 30, kills: 3, level: 2, won: false }, 0), kept = save.data.rankQ.length; Net.fake.set = set0;
      await Promise.all([Net.upload('normal'), Net.upload('normal')]);
      out.push([fail === null && kept === 1 && my('normal').length === 3 && !save.data.rankQ.length, '순위표: 못 올린 판은 남겨 뒀다가 한 번만 올림']);
      save.data.rankQ = null; save.data.sent = { 'me:normal': scoreOf(save.data.bestRun) }; const q1 = Net.rankQ().length; save.data.rankQ = null; save.data.sent = {}; const q2 = Net.rankQ().length; save.data.rankQ = [];
      out.push([q1 === 1 && q2 === 2, '순위표: 옛 버전에서 안 올린 최고 판만 이어서 올림']);

      // 7) 영구 강화: 설명 숫자와 실제 효과, 가격, 사기
      const base = () => ({ hp: g.p.maxHp, power: g.dmgMul, speed: g.p.speed, magnet: g.magnet, xp: g.xpMul });
      g.passives = {}; g.U = {}; g.recalc(); const u0 = base();
      for (const id of ['hp', 'power', 'speed', 'magnet', 'xp']) {
        g.U = { [id]: 1 }; g.recalc(); const b1 = base();
        const num = +(D.upgradeText(id).match(/\+(\d+)/) || [])[1];
        const got = id === 'hp' ? b1.hp - u0.hp : Math.round((b1[id] / u0[id] - 1) * 1000) / 10;
        out.push([got === num, `강화 ${D.UPGRADES[id].name}: 설명 ${D.upgradeText(id)} / 실제 +${got}${id === 'hp' ? '' : '%'}`]);
      }
      g.U = {}; g.recalc();
      const saved = JSON.parse(JSON.stringify(Prog.d));
      Prog.replace({}); const c0 = Prog.cost('hp');
      Prog.d.coins = c0 - 1;
      const no = Prog.buy('hp');
      Prog.d.coins = c0;
      const yes = Prog.buy('hp');
      out.push([!no && yes && Prog.d.coins === 0 && Prog.lv('hp') === 1, `강화 사기: 모이가 모자라면 못 사고, 있으면 ${c0}개 내고 1단계`]);
      Prog.d.upg.revive = 1; Prog.d.coins = 9999;
      out.push([Prog.cost('revive') === null && !Prog.buy('revive') && Prog.d.coins === 9999, '강화 사기: 최대 단계면 더 못 삼']);

      // 8) 황금 모이와 해금
      const r1 = D.coinReward({ time: 600, kills: 400, bosses: 3, won: true, mode: 'normal' });
      const r2 = D.coinReward({ time: 600, kills: 400, bosses: 3, won: true, mode: 'hard' });
      out.push([r1 === 60 + 10 + 60 + 80 && r2 === Math.round(r1 * 1.5), `황금 모이: 10분 클리어·400마리·보스 3 = ${r1}개, 어려움 ${r2}개`]);
      const rk = D.coinReward({ time: 600, kills: 400, bosses: 3, king: true, won: true, mode: 'normal' });
      g.bossKills = 0; g.kingDown = false;
      g.spawnBoss(BOSSES[1]); g.killEnemy(g.boss); const k0 = g.kingDown;
      g.spawnBoss(BOSSES.at(-1)); g.killEnemy(g.boss); const k1 = g.kingDown;
      g.gems.forEach((x) => { x.img.setVisible(false); g.gemPool.push(x); }); g.gems.length = 0;
      g.items.forEach((x) => x.img.destroy()); g.items.length = 0;
      clear(); g.pending = 0; g.bossKills = 0; g.kingDown = false;
      out.push([!k0 && k1 && rk === r1 + D.KING_COINS, `슬라임 킹: 물리치면 모이 +${rk - r1}개 (다른 보스는 해당 없음)`]);
      Prog.replace({ stats: { kills: 990 } });
      const f1 = Prog.finishRun({ time: 100, kills: 5, bosses: 0, won: false, mode: 'normal' });
      const f2 = Prog.finishRun({ time: 100, kills: 5, bosses: 1, won: true, mode: 'normal' });
      out.push([f1.unlocked.length === 0 && Prog.d.chars.includes('duck') && Prog.d.chars.includes('penguin') && Prog.d.hard && f2.unlocked.length === 3,
        `해금: 보스 처치→꽥꽥이, 누적 1000마리→펭펭이, 클리어→어려움 (${f2.unlocked.join(' / ')})`]);

      // 9) 어려움 모드 세기, 부활
      const hpN = g.spawnEnemy('mint', home.x + 400, home.y).maxHp;
      g.hard = D.HARD; const hpH = g.spawnEnemy('mint', home.x + 400, home.y).maxHp;
      g.hard = { hp: 1, dmg: 1, speed: 1, spawn: 1 }; clear();
      out.push([Math.abs(hpH / hpN - D.HARD.hp) < 1e-9, `어려움: 슬라임 체력 ${D.HARD.hp}배`]);
      g.dbg.god = false; g.revives = 1; g.p.hp = 1; g.p.hurtCd = 0;
      g.hurtPlayer(999);
      out.push([!g.over && g.p.hp === Math.round(g.p.maxHp * 0.5) && g.revives === 0, `한 번 더!: 쓰러져도 체력 절반으로 일어남 (${g.p.hp}/${g.p.maxHp})`]);
      const hpR = g.p.hp, txtR = g.banner.text;
      g.spawnBoss(BOSSES[0]); const land = () => { const e = g.boss; e.x = g.p.x; e.y = g.p.y; g.bossLand(e); };
      land(); const hpSafe = g.p.hp;
      g.p.safeT = 0; land(); const hpAfter = g.p.hp;
      out.push([hpSafe === hpR && hpAfter < hpR, `한 번 더!: 무적 중에는 보스 착지도 막고, 끝나면 맞음 (${hpR} → ${hpSafe} → ${hpAfter})`]);
      const ch0 = g.ch; g.ch = D.CHARS.duck; g.revive(); const txtD = g.banner.text; g.ch = ch0;
      out.push([txtR === `${ch0.name}가 다시 일어났어요!` && txtD === '꽥꽥이가 다시 일어났어요!', `부활 문구가 친구 이름과 맞음 (${txtD})`]);
      g.killEnemy(g.boss);
      out.push([g.banner.text.startsWith('대왕 슬라임을 '), `보스 문구 조사 (${g.banner.text})`]);
      // 보스가 떨어뜨린 사탕을 치운다 (뒤 검사 도중에 레벨 업 창이 뜨지 않게)
      g.gems.forEach((x) => { x.img.setVisible(false); g.gemPool.push(x); }); g.gems.length = 0;
      g.items.forEach((x) => x.img.destroy()); g.items.length = 0;
      clear(); g.pending = 0; g.revives = 0; g.p.safeT = 0; g.p.hurtCd = 0; g.bossKills = 0;
      g.dbg.god = true; g.p.hp = g.p.maxHp;

      // 11) 서버 밸런스 값(Remote Config): 모이 배수, 슬라임 체력 배수, 강화 가격 배수가 실제로 적용되는지
      const T = D.TUNE, keep = { ...T };
      T.coin_mult = 2; T.upgrade_cost_mult = 2;
      const rc1 = D.coinReward({ time: 600, kills: 400, bosses: 3, won: true, mode: 'normal' }), cost2 = D.upgradeCost('hp', 0);
      Object.assign(T, keep);
      out.push([rc1 === r1 * 2 && cost2 === D.upgradeCost('hp', 0) * 2, `서버 값: 모이 2배 → ${rc1}개, 강화 가격 2배 → ${cost2}`]);
      const hp1 = g.spawnEnemy('mint', home.x + 400, home.y).maxHp;
      g.tune = { ...g.tune, enemy_hp_mult: 3 }; const hp3 = g.spawnEnemy('mint', home.x + 400, home.y).maxHp;
      g.tune = { ...keep }; clear();
      out.push([Math.abs(hp3 / hp1 - 3) < 1e-9, '서버 값: 슬라임 체력 3배가 적용됨']);

      // 10) 진행 저장: 서버가 더 진행됐으면 받아오고, 기기가 더 진행됐으면 올린다
      await Net.signOut();
      Net.fake.store.users.set('me', { coins: 777, earned: 5000, upg: { power: 4 }, chars: ['chick', 'duck'], char: 'duck', hard: true, mode: 'hard', stats: { plays: 50, kills: 3000, bosses: 9, clears: 3 } });
      Prog.replace({ coins: 10, earned: 100 });
      await Net.signIn();
      out.push([Prog.d.coins === 777 && Prog.lv('power') === 4 && Prog.d.char === 'duck', '진행 저장: 서버가 더 진행됐으면 기기로 받아옴']);
      Prog.d.coins = 800; Net.fake.store.users.set(Net.user.uid, { ...Net.fake.store.users.get(Net.user.uid), coins: 700, earned: Prog.d.earned });
      await Net.syncProgress();
      out.push([Prog.d.coins === 700, '진행 저장: 다른 기기에서 쓴 모이가 되돌아가지 않음']);
      Prog.d.coins = 777; await Net.saveProgress();
      Prog.d.coins += 1000; Prog.d.earned += 1000;
      await Net.saveProgress();
      out.push([Net.fake.store.users.get('me').coins === 1777, '진행 저장: 기기에서 바뀐 것을 서버에 올림']);
      await Net.signOut();
      Prog.replace(saved);
      save.data.bestRun = null; save.data.bestRunHard = null; save.data.sent = {}; save.data.rankQ = [];
      return out;
    }));

    // 13) 모션 그림: 걷기 2장·맞은 얼굴이 있고, 상황에 맞게 바뀌는지
    results.push(...await p.evaluate(async () => {
      const out = [];
      const { CHARS, ENEMIES, STAGES, LOOKS } = await import('/src/data.js');
      const G = window.__game, g = G.scene.getScene('Game'), T = G.textures;
      const need = [...Object.values(CHARS).flatMap((c) => ['', '_t1', '_t2', '_t3'].flatMap((t) => ['', '_blink', '_walk1', '_walk2', '_hurt'].map((s) => c.tex + t + s))),
        ...[...Object.values(ENEMIES), ...STAGES.flatMap((s) => s.bosses)].flatMap((d) => [d.tex, d.tex + '_hurt'])];
      const Mob = await import('/src/mobs.js'); for (const s of STAGES) Mob.makeStageArt(g, s.id);
      const missing = need.filter((k) => !T.exists(k));
      out.push([!missing.length, `모션 그림 ${need.length}장 준비${missing.length ? ' → 없음: ' + missing.join(', ') : ''}`]);
      // 실제 시간 대신 프레임을 직접 돌린다 (레벨 업 창이 떠서 게임이 멈춰도 결과가 같게)
      const run = (sec) => { for (let i = 0; i < sec / 0.03; i++) { g.slowMo = 0; g.update(0, 30); } };   // 앞 검사의 '잠깐 느리게'가 남지 않게
      const tex = () => g.pImg.texture.key;
      const hud = G.scene.getScene('Hud'), seen = new Set();
      hud.joy = { x: 0, y: 0 }; g.p.hurtT = 0; g.p.blink = 3; run(0.1);
      const idle = tex();
      hud.joy = { x: 1, y: 0 };   // 조이스틱을 기울여 걷게 하고 그림을 모은다
      for (let i = 0; i < 20; i++) { run(0.03); seen.add(tex()); }
      hud.joy = { x: 0, y: 0 };
      const closeLv = () => { g.xp = 0; if (g.inLevelUp) { g.pending = 1; g.applyChoice({ kind: 'heal', id: 'food', lv: 0 }); } };
      closeLv();
      const ch = g.ch.tex;
      out.push([idle === ch && seen.has(ch + '_walk1') && seen.has(ch + '_walk2'), `걷기: 서 있으면 ${idle}, 걸으면 ${[...seen].join('/')}`]);
      g.dbg.god = false; g.p.hurtCd = 0; g.p.hp = 999; g.hurtPlayer(1, 'mint'); g.dbg.god = true;
      run(0.06);
      const hurt = tex();
      run(0.6);
      g.p.hp = g.p.maxHp;
      out.push([hurt === ch + '_hurt' && !tex().endsWith('_hurt'), `맞으면 잠깐 맞은 얼굴 (${hurt} → ${tex()})`]);
      closeLv();
      const keepW = g.weapons; g.weapons = {};   // 무기가 계속 때리지 않게 잠시 무기를 뺀다
      const e = g.spawnEnemy('peach', g.p.x + 300, g.p.y);
      e.hp = 1e6; g.hitEnemy(e, 1);
      const eh = e.img.texture.key;
      g.updateEnemies(0.25);   // 실제 시간 대신 0.25초를 한 번에 흘려 보낸다 (레벨 업 창에 멈춰도 상관없게)
      out.push([eh === 'slime_peach_hurt' && e.img.texture.key === 'slime_peach', `슬라임도 맞으면 잠깐 맞은 얼굴 (${eh} → ${e.img.texture.key})`]);
      e.alive = false; g.compact(); g.weapons = keepW; closeLv();

      // 레벨 10·20·30에서 모습이 바뀌는지 (9·19·29에서는 그대로)
      const lv0 = g.level, looks = [];
      for (const l of LOOKS) for (const lv of [l.at - 1, l.at]) { g.level = lv; g.updateLook(); g.setFrame(''); looks.push(tex()); }
      out.push([looks.join() === [ch, ch + '_t1', ch + '_t1', ch + '_t2', ch + '_t2', ch + '_t3'].join(), `레벨별 모습: ${looks.join(' → ')}`]);
      g.level = lv0; g.p.look = 0; g.p.lookT = 0; g.setFrame(''); g.banner = null;

      // 사탕: 주인공이 옆으로 달려도 계속 가까워지기만 하고(돌지 않고) 금방 들어온다
      const px = g.p.x, py = g.p.y; let worst = 0, slow = 0;
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, c = { x: px + Math.cos(a) * 65, y: py + Math.sin(a) * 65, pull: false, sp: 0, img: { setScale() {} } };
        g.p.x = px; g.p.y = py;
        let d = 65, n = 0, back = 0;
        while (!g.pullStep(c, 1 / 60) && n++ < 120) { g.p.x += g.p.speed / 60; const d2 = Math.hypot(c.x - g.p.x, c.y - g.p.y); if (d2 > d) back += d2 - d; d = d2; }
        worst = Math.max(worst, back); slow = Math.max(slow, n / 60);
      }
      g.p.x = px; g.p.y = py;
      out.push([worst < 5 && slow < 0.6, `사탕: 24방향에서 곧장 빨려옴 (멀어진 거리 최대 ${worst.toFixed(1)}px, 가장 늦어도 ${slow.toFixed(2)}초)`]);
      return out;
    }));

    // 14) 공유: 주소 복사(옵션 뺀 주소), 카카오톡 등 공유 창(글 + 주소)
    results.push(...await p.evaluate(async () => {
      const out = [];
      const { gameUrl } = await import('/src/share.js');
      const G = window.__game;
      G.scene.getScene('Title').scene.launch('Share', { text: '시험 자랑' });
      await new Promise((r) => setTimeout(r, 300));
      const S = G.scene.getScene('Share');
      const labels = S.children.list.filter((o) => o.label).map((o) => o.label.text);
      out.push([S.sys.isActive() && labels.includes('주소 복사') && labels.includes('카카오톡 등으로 보내기'), `공유 창: 버튼 ${labels.join(' / ')}`]);
      S.copy(); await new Promise((r) => setTimeout(r, 100));
      const url = gameUrl();
      out.push([window.__share.copied === url && !url.includes('?') && !url.includes('debug') && S.copyBtn.label.text === '복사했어요!', `주소 복사: ${window.__share.copied} (옵션 없이)`]);
      S.send('시험 자랑'); await new Promise((r) => setTimeout(r, 100));
      const d = window.__share.shared || {};
      out.push([d.text === '시험 자랑' && d.url === url && d.title === '슬라임 파티', '카카오톡 등: 공유 창에 글과 주소를 넘김']);
      S.close(); await new Promise((r) => setTimeout(r, 100));
      out.push([!S.sys.isActive(), '공유 창 닫기']);
      return out;
    }));

    // 12) 화면 꺼짐 막기, 오류 보고, 판 기록, 새 버전 알림
    results.push(...await p.evaluate(async () => {
      const out = [];
      const { Wake } = await import('/src/wake.js');
      const { Report } = await import('/src/report.js');
      const { Update } = await import('/src/update.js');
      const { VERSION } = await import('/src/version.js');
      const { Net } = await import('/src/net.js');
      const hud = window.__game.scene.getScene('Hud'), g = window.__game.scene.getScene('Game');
      const tick = () => new Promise((r) => setTimeout(r, 50));
      out.push([Wake.want && Wake.held, '화면 꺼짐 막기: 판 도중에는 켜짐']);
      hud.pause(); await tick();
      out.push([!Wake.want && !Wake.held, '화면 꺼짐 막기: 일시정지하면 풀림']);
      hud.resumeGame(); await tick();
      out.push([Wake.want && Wake.held && window.__wake.req >= 2, '화면 꺼짐 막기: 계속하면 다시 켜짐']);

      const errs = Net.fake.store.errors;
      const n0 = errs.length;
      window.dispatchEvent(new ErrorEvent('error', { message: '시험 오류', error: new Error('시험 오류') }));
      window.dispatchEvent(new ErrorEvent('error', { message: '시험 오류', error: new Error('시험 오류') }));
      await tick();
      const e = errs[errs.length - 1];
      out.push([errs.length === n0 + 1 && e.msg === '시험 오류' && e.ver === VERSION && e.scene.length > 0 && typeof e.ua === 'string',
        `오류 보고: 한 번만 보내고 화면·버전을 같이 남김 (${errs.length - n0}건)`]);
      const errKeys = ['msg', 'stack', 'scene', 't', 'ua', 'app', 'ver', 'uid'];
      out.push([Object.keys(e).every((k) => errKeys.includes(k)) && e.stack.length <= 1500, '오류 보고: 규칙(validError)이 받는 모양']);

      g.dbg.god = false; g.p.hurtCd = 0; g.p.hp = 999; g.hurtPlayer(1, 'grape'); g.dbg.god = true; g.p.hp = g.p.maxHp;
      const rec = g.runRecord({ time: 123.456, kills: 77, level: 9, won: false, coins: 31 });
      const runKeys = ['mode', 'char', 'time', 'kills', 'level', 'won', 'bosses', 'power', 'upg', 'weapons', 'passives', 'picks', 'lvAt', 'cause', 'revived', 'coins', 'tune', 'ab', 'dmg', 'stage'];
      const ints = (m) => Object.values(m).every(Number.isInteger);
      out.push([Object.keys(rec).every((k) => runKeys.includes(k)) && rec.time === 123.5 && rec.cause === 'grape' && rec.picks.length > 0
        && ints(rec.upg) && ints(rec.weapons) && ints(rec.dmg) && Object.keys(rec.tune).length <= 20 && typeof rec.tune.spawn_mult === 'number',
        `판 기록: 규칙(validRun)이 받는 모양, 고른 카드 ${rec.picks.length}장, 마지막에 맞은 것 ${rec.cause}`]);
      const r0 = Net.fake.store.runs.length;
      Report.push('runs', rec); await tick();
      const sent = Net.fake.store.runs[r0];
      out.push([sent && sent.ver === VERSION && sent.uid === '' && sent.kills === 77, '판 기록: 서버로 보냄 (로그인 안 했으면 uid 빈칸)']);

      const realFetch = window.fetch;
      const same = await Update.check();
      window.fetch = async () => new Response(`export const VERSION = ${VERSION + 1};`);
      const newer = await Update.check();
      window.fetch = realFetch;
      out.push([!same && newer && Update.latest === VERSION + 1, `새 버전 알림: 같은 버전이면 조용, 서버가 ${VERSION + 1}이면 알림`]);
      return out;
    }));

    // 15) 그만하기: 한 번 더 묻고, 쓰러진 판처럼 모이와 기록을 준다 (새 판에서 버튼을 직접 누른다)
    await p.goto(BASE + '/?debug&play&fakenet');
    await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Hud'));
    await wait(600);
    const coins0 = await p.evaluate(() => {
      const g = window.__game.scene.getScene('Game'); g.t = 65; g.kills = 60;
      return JSON.parse(localStorage.getItem('slimeparty.v1') || '{}').prog?.coins || 0;
    });
    await p.mouse.click(pbx, pby); await wait(300);
    await p.mouse.click(206, 915 / 2 + 118); await wait(300);
    await shot('10-quit-ask');
    const asked = await p.evaluate(() => { const G = window.__game; return !G.scene.isActive('Result') && !G.scene.getScene('Game').over && G.scene.getScene('Hud').menu.list[2].text; });
    await p.mouse.click(206, 915 / 2 + 34); await wait(300);
    const resumed = await p.evaluate(() => window.__game.scene.isActive('Game') && !window.__game.scene.getScene('Hud').menu);
    await p.mouse.click(pbx, pby); await wait(300);
    await p.mouse.click(206, 915 / 2 + 118); await wait(300);
    await p.mouse.click(206, 915 / 2 + 114); await wait(700);
    await shot('11-quit-result');
    const q = await p.evaluate(() => {
      const G = window.__game, d = JSON.parse(localStorage.getItem('slimeparty.v1') || '{}');
      return { result: G.scene.isActive('Result'), coins: d.prog?.coins || 0, best: d.bestTime, cause: G.scene.getScene('Game').cause };
    });
    results.push([asked === '여기서 그만할까요?' && resumed, '그만하기: 먼저 물어보고, 계속하기를 누르면 이어서 함']);
    results.push([q.result && q.coins - coins0 === 7 + 10 && q.best >= 65 && q.cause === 'quit', `그만하기: 모이 +${q.coins - coins0}개(첫 판 업적 10개 포함)와 기록(${Math.floor(q.best)}초)을 받음`]);

    // 16) 이어서 하기: 판 도중 앱이 꺼져도(새로 고침) 레벨·무기·적까지 그대로, 멈춘 채로 시작
    await p.evaluate(() => localStorage.removeItem('slimeparty.v1'));
    await p.goto(BASE + '/?debug&play&fakenet');
    await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Hud'));
    await wait(400);
    const was = await p.evaluate(async () => {
      const g = window.__game.scene.getScene('Game'), { BOSSES } = await import('/src/data.js');
      Object.assign(g, { t: 130, kills: 210, level: 12, xp: 3, nextBoss: 1, nextSwarm: 1, bossKills: 0 });
      g.weapons = { star: 4, heart: 2 }; g.passives = { boots: 2 }; g.recalc(); g.p.hp = 61;
      for (let i = 0; i < 40; i++) g.spawnEnemy(i % 2 ? 'peach' : 'grape', g.p.x + 250 + i, g.p.y);
      g.spawnBoss(BOSSES[0]); g.boss.hp = 444;
      g.saveRun();
      return { n: g.enemies.filter((e) => e.alive).length };
    });
    await p.goto(BASE + '/?debug&fakenet');
    await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Title'));
    await wait(700);
    await shot('12-resume-title');
    await p.mouse.click(206, 915 - 205);
    await p.waitForFunction(() => window.__game.scene.isActive('Hud')); await wait(500);
    await shot('13-resume-paused');
    const now = await p.evaluate(() => {
      const G = window.__game, g = G.scene.getScene('Game');
      return { t: g.t, kills: g.kills, level: g.level, hp: g.p.hp, w: JSON.stringify(g.weapons), pas: JSON.stringify(g.passives), n: g.enemies.length, boss: g.boss && g.boss.hp, look: g.p.look,
        paused: G.scene.getScene('Hud').paused && !G.scene.isActive('Game') };
    });
    results.push([Math.abs(now.t - 130) < 0.3 && now.kills === 210 && now.level === 12 && Math.abs(now.hp - 61) < 1 && now.w === '{"star":4,"heart":2}' && now.pas === '{"boots":2}'
      && Math.abs(now.n - was.n) <= 2 && now.boss === 444 && now.look === 1 && now.paused, `이어서 하기: ${Math.floor(now.t)}초, Lv ${now.level}, 적 ${was.n} → ${now.n}마리, 보스 체력 ${now.boss}, 멈춘 채로 시작`]);
    await p.goto(BASE + '/?debug&fakenet');
    await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Title'));
    const st = await p.evaluate(async () => {
      const { RunSave } = await import('/src/run.js'), { Prog } = await import('/src/prog.js'), { save } = await import('/src/ui.js');
      const can = RunSave.canResume(), c0 = Prog.d.coins, r = RunSave.settle();
      const once = Prog.d.coins - c0; RunSave.settle();
      RunSave.write({ ...{ ch: 'chick', mode: 'normal', t: 20, kills: 0, level: 1, weapons: {}, passives: {} } }); save.data.run.at -= 25 * 3600 * 1000;
      const old = RunSave.canResume(); RunSave.clear();
      return { can, got: r.coins, once, twice: Prog.d.coins - c0, best: save.data.bestTime, old };
    });
    results.push([st.can && st.got >= 18 && st.once === st.twice && st.best >= 130 && !st.old, `새로 시작: 하던 판 모이 +${st.got}을 한 번만 주고, 하루 지난 판은 이어서 못 함`]);

    // 17) 계정마다 기록 따로: A가 로그아웃하고 B가 로그인해도 섞이지 않고, A가 돌아오면 그대로
    const ac = await p.evaluate(async () => {
      const { Net } = await import('/src/net.js'), { Prog } = await import('/src/prog.js'), { save } = await import('/src/ui.js');
      const st = Net.fake.store, as = async (uid) => { Net.fake.signIn = async () => ({ uid, name: uid }); await Net.signIn(); };
      st.users.clear(); save.data.accounts = {}; delete save.data.owner; save.data.sent = {};
      st.users.set('B', { coins: 50, earned: 300, upg: { hp: 1 }, chars: ['chick'], char: 'chick', hard: false, mode: 'normal', stats: {} });
      Prog.replace({ coins: 900, earned: 2000, upg: { power: 5 } });
      save.data.bestRun = { time: 290, kills: 1500, level: 30, won: false, power: 5 };
      await as('A'); const a1 = Prog.d.coins;
      await Net.signOut(); const guest = Prog.d.coins;
      await as('B'); await Net.upload(); const b1 = Prog.d.coins, bScore = [...st.scores.keys()].some((k) => k.startsWith('B'));
      Prog.d.coins += 7; Prog.d.earned += 7; await Net.signOut();
      await as('A'); const a2 = Prog.d.coins, aBest = save.data.bestRun && save.data.bestRun.time;
      const sv = [st.users.get('A').coins, st.users.get('B').coins];
      // 예전 버전 저장: 주인 표시가 없어도 기록을 올린 적 있는 계정이 주인
      await Net.signOut(); save.data.accounts = {}; delete save.data.owner; save.data.sent = { 'A:normal': 1 };
      Prog.replace({ coins: 900, earned: 2000 }); await as('B'); const b2 = Prog.d.coins;
      await Net.signOut(); save.data.accounts = {}; delete save.data.owner; save.data.sent = {}; Prog.replace({}); save.write();
      return { a1, guest, b1, bScore, a2, aBest, sv, b2 };
    });
    results.push([ac.a1 === 900 && ac.guest === 0 && ac.b1 === 50 && !ac.bScore && ac.a2 === 900 && ac.aBest === 290 && ac.sv[0] === 900 && ac.sv[1] === 57 && ac.b2 === 57,
      `계정마다 기록 따로: A ${ac.a1} → 로그아웃 ${ac.guest} → B ${ac.b1} → A ${ac.a2} (예전 저장도 ${ac.b2})`]);

    // 18) 설정: 소리 크기, 흔들림 끄기, 피해 숫자
    const se = await p.evaluate(async () => {
      const { save } = await import('/src/ui.js'), { Sound } = await import('/src/audio.js');
      const G = window.__game; G.scene.getScene('Title').scene.launch('Settings');
      await new Promise((r) => setTimeout(r, 500));
      const S = G.scene.getScene('Settings'), o = save.data.opt;
      S.set('music', 0); S.set('sfx', 1); const v = { ...Sound.vol };
      const g = G.scene.getScene('Game'); let shakes = 0, texts = 0;
      const ctx = { cam: { shake: () => shakes++ }, textPool: [], numPool: [], get texts() { texts++; return { length: 99 }; } };
      S.set('shake', 0); g.shake.call(ctx, 100, 1); const off = shakes; S.set('shake', 1); g.shake.call(ctx, 100, 1);
      const num = (v2, crit) => { S.set('num', v2); texts = 0; g.dmgText.call(ctx, 0, 0, 5, crit); return texts; };
      const n = [num(0, true), num(1, false), num(1, true), num(2, false)];
      const stored = JSON.parse(localStorage.getItem('slimeparty.v1')).opt;
      S.set('music', 2); S.set('sfx', 2);
      return { v, off, on: shakes, n, stored: stored.sfx, left: o.num };
    });
    await wait(200); await shot('14-settings');
    results.push([se.v.music === 0 && se.v.sfx === 1 && se.off === 0 && se.on === 1 && se.n[0] === 0 && se.n[1] === 0 && se.n[2] > 0 && se.n[3] > 0 && se.stored === 1, '설정: 배경음·효과음 따로, 흔들림 끄기, 피해 숫자, 저장']);

    // 19) 새 슬라임, 보스 등장·음악, 숫자 합치기, 무기별 피해, 밤, 땅 장식
    await p.goto(BASE + '/?debug&play&fakenet');
    await p.waitForFunction(() => window.__game && window.__game.scene.isActive('Hud'));
    await wait(300);
    const nw = await p.evaluate(async () => {
      const D = await import('/src/data.js'), { Sound } = await import('/src/audio.js');
      const G = window.__game, g = G.scene.getScene('Game'), p2 = g.p, out = [];
      g.scene.pause();
      const reset = () => { g.enemies.forEach((e) => e.alive && g.killEnemy(e, false)); g.compact(); g.buildGrid(); g.bursts = []; p2.hp = p2.maxHp = 1000; p2.hurtCd = p2.safeT = 0; };
      const run = (sec) => { for (let i = 0; i < sec * 60; i++) { g.t += 1 / 60; g.updateEnemies(1 / 60); g.updateSpits(1 / 60); g.updateRockets(1 / 60); g.compact(); p2.hurtCd = Math.max(0, p2.hurtCd - 1 / 60); } };
      reset();
      const tw = g.spawnEnemy('twin', p2.x + 300, p2.y); g.killEnemy(tw); g.compact();
      out.push([g.enemies.length === 2 && g.enemies.every((e) => e.type === 'baby') && g.seen.twin === 1, `쌍둥이 슬라임: 물리치면 아기 ${g.enemies.length}마리`]);
      g.killEnemy(g.enemies[0]); out.push([!g.seen.baby, '아기 슬라임은 도감에 안 셈']);
      // 폭탄: 가만히 있으면 fuse초 뒤에 맞고, 멀리 가면 안 맞고, 먼저 물리치면 다른 슬라임만 다친다
      const bomb = (act) => { reset(); const b = g.spawnEnemy('bomb', p2.x + 55, p2.y); b.speed = 0; run(0.1); const lit = b.fuse > 0 && !!b.warn; const x0 = p2.x; act(b); run(1.2); p2.x = x0; return { lit, lost: Math.round(1000 - p2.hp), dead: !b.alive }; };
      const stay = bomb(() => {}), away = bomb(() => { p2.x -= 200; });
      let near; const early = bomb((b) => { near = g.spawnEnemy('berry', b.x + 30, b.y); near.speed = 0; near.x = b.x + 60; g.killEnemy(b); p2.x -= 200; });
      out.push([stay.lit && stay.dead && stay.lost === D.ENEMIES.bomb.boom && away.lost === 0 && away.dead && early.lost === 0 && near.hp < near.maxHp, `폭탄 슬라임: 옆에 있으면 -${stay.lost}, 피하면 -${away.lost}, 먼저 물리치면 다른 슬라임만 다침`]);
      // 퉤퉤: 멈춰서 쏘고, 맞으면 다친다
      reset(); const sp = g.spawnEnemy('spit', p2.x + 180, p2.y); run(6);
      const d = Math.hypot(sp.x - p2.x, sp.y - p2.y);
      out.push([p2.hp < 1000 && (1000 - p2.hp) % D.ENEMIES.spit.shot === 0 && d > 100, `퉤퉤 슬라임: 거리 ${Math.round(d)}에서 쏘아 -${1000 - p2.hp}`]);
      reset(); g.spits.forEach((s) => s.img.destroy()); g.spits = [];
      // 숫자 합치기와 무기별 피해
      g.texts.forEach((t) => t.obj.setVisible(false)); g.texts = []; const rnd = Math.random; Math.random = () => 0.5;
      const e = g.spawnEnemy('berry', p2.x + 200, p2.y); e.hp = 30; g.dmg = {}; g.dmgMul = 1;
      g.hitEnemy(e, 10, 0, 0, 0, true, 'star'); g.hitEnemy(e, 10, 0, 0, 0, true, 'heart'); const shown = g.texts.map((t) => t.obj.text);
      g.hitEnemy(e, 50, 0, 0, 0, true, 'star'); Math.random = rnd;
      out.push([shown.length === 1 && shown[0] === '20', `피해 숫자: 연달아 맞으면 하나로 합침 (${shown.join(',')})`]);
      out.push([g.dmg.star === 20 && g.dmg.heart === 10, `무기별 피해: 남은 체력까지만 셈 (별 ${g.dmg.star}, 하트 ${g.dmg.heart})`]);
      // 보스 등장: 공중에서 떨어져 주인공 위쪽에 착지, 그 자리에 가만히 있으면 안 맞음. 곡이 바뀐다
      reset(); g.spawnBoss(D.BOSSES.at(-1)); g.bossEnter(g.boss); const b = g.boss, air = b.air; g.hitEnemy = g.hitEnemy; run(1.4);
      out.push([air && !b.air && p2.hp === 1000 && Math.hypot(b.x - p2.x, b.y - p2.y) > 120, '보스 등장: 하늘에서 떨어지고, 가만히 있어도 착지에 안 맞음']);
      g.over = false; g.scene.resume(); await new Promise((r) => setTimeout(r, 300)); const m1 = Sound.moodNow; p2.hp = 1000;
      g.killEnemy(g.boss); const slow = g.slowMo > 0; await new Promise((r) => setTimeout(r, 300)); const m2 = Sound.moodNow;
      out.push([m1 === 'king' && m2 === 'play' && slow && g.seen.boss3 === 1, `보스 음악: ${m1} → 물리치면 ${m2}, 잠깐 느리게`]);
      g.scene.pause(); g.scene.stop('LevelUp');
      const sky = (t) => { g.t = t; g.updateCamera(); return g.sky.visible ? g.sky.fillColor : 0xffffff; };
      const s1 = sky(30), s2 = sky(235), s3 = sky(420);
      out.push([s1 === 0xffffff && s2 === 0xffd9b5 && s3 !== s2 && g.flies[0].visible, '하늘빛: 낮 → 노을 → 밤(반딧불)']);
      const at = () => [...g.decos].map(([k, im]) => [k, im.x, im.y, im.texture.key].join()).sort().join('|'), d0 = at(); p2.x += 2000; g.updateCamera(); const d1 = at(); p2.x -= 2000; g.updateCamera();
      out.push([d0 === at() && d0 !== d1 && g.decos.size > 0, `땅 장식: 돌아오면 그대로 (${g.decos.size}개)`]);
      return out;
    });
    results.push(...nw);

    // 19-2) 보스 기술, 쪼개지는 보스, 보물 슬라임, 칸 제한, 옛 저장
    results.push(...await p.evaluate(async () => {
      const D = await import('/src/data.js'), { RunSave } = await import('/src/run.js'), { save } = await import('/src/ui.js');
      const g = window.__game.scene.getScene('Game'), p2 = g.p, out = [], home = { x: p2.x, y: p2.y };
      g.over = false; g.t = 100; g.openLevelUp = () => { g.pending = 0; };
      const reset = () => {
        g.enemies.forEach((e) => e.alive && g.killEnemy(e, false)); g.compact(); g.buildGrid(); g.weapons = {}; g.recalc();
        g.spits.forEach((s) => s.img.destroy()); g.spits = []; g.falls.forEach((f) => { f.warn.destroy(); f.img.destroy(); }); g.falls = [];
        p2.x = home.x; p2.y = home.y; p2.hp = p2.maxHp = 1e4; p2.hurtCd = p2.safeT = 0;
      };
      const step = (sec, f) => { for (let i = 0; i < sec * 60; i++) { g.t += 1 / 60; g.updateEnemies(1 / 60); g.updateSpits(1 / 60); g.updateFalls(1 / 60); g.compact(); p2.hurtCd = Math.max(0, p2.hurtCd - 1 / 60); if (f) f(); } };
      const moves = new Set(D.BOSSES.flatMap((b) => b.moves));
      out.push([[...moves].every((m) => typeof g['boss_' + m] === 'function') && new Set(D.BOSSES.map((b) => b.moves.join())).size === D.BOSSES.length, `보스 ${D.BOSSES.length}마리: 기술 ${moves.size}가지, 순서가 모두 다름`]);
      // 기술 하나만 쓰게 해서: 가만히 있으면 맞고, 알맞게 피하면 안 맞는다
      const one = (move, dist, sec, dodge) => {
        reset(); const def = D.BOSSES.find((b) => b.moves.includes(move)), e = g.spawnBoss(def, true);
        e.x = p2.x; e.y = p2.y - dist; e.speed = 0; e.boss.def = { ...def, moves: [move], split: false, keep: 0 }; e.boss.timer = 0;
        let used = ''; step(sec, () => { if (e.boss.state !== 'chase' && e.boss.state !== 'windup') used = used || e.boss.state; if (dodge) dodge(e); if (e.boss.state === 'chase' && used) e.boss.timer = 9; });
        return { lost: Math.round(1e4 - p2.hp), used, n: g.enemies.length };
      };
      const side = (e) => { if (e.boss.state !== 'chase' && !(e.boss.move === 'slam' && e.boss.state === 'windup')) p2.x += p2.speed / 60; };   // 뛰어오른 뒤, 또는 길이 보인 뒤부터 옆으로
      const far = () => { p2.x = Math.min(home.x + 330, p2.x + p2.speed / 60); };
      for (const [m, d, sec, dodge] of [['slam', 160, 2, side], ['dash', 170, 2.6, side], ['fan', 170, 3, null], ['ring', 170, 4, null], ['spin', 120, 5, null], ['rain', 200, 2.6, far]]) {
        const stay = one(m, d, sec), away = dodge ? one(m, d, sec, dodge) : null;
        // 쏘는 기술은 방울 사이에 틈이 있으므로(몸 지름 + 방울보다 넓게) 부채꼴만 맞는지 본다
        out.push([(m === 'ring' || m === 'spin' ? stay.used !== '' : stay.lost > 0) && (!away || away.lost === 0), `보스 기술 ${m}: 가만히 있으면 -${stay.lost}${away ? `, 걸어서 피하면 -${away.lost}` : ''}`]);
      }
      const sm = one('summon', 250, 1.2); out.push([sm.n === 7, `보스 기술 summon: 슬라임 ${sm.n - 1}마리를 부름`]);
      // 쌍둥이 대왕: 절반에서 쪼개지고, 반쪽 둘을 다 잡아도 보스 보상은 한 번
      reset(); g.bossKills = 0; g.seen = {};
      const tw = g.spawnBoss(D.BOSSES.find((b) => b.split), true); tw.x = p2.x + 200; tw.hp = tw.maxHp * 0.49; step(0.1);
      const two = g.enemies.filter((e) => e.boss), sum = two.reduce((n, e) => n + e.hp, 0);
      const sn = JSON.parse(JSON.stringify(g.snapshot())).enemies.filter((r) => D.BOSSES[r[0]]).map((r) => r[5]).sort().join();
      two.forEach((e) => g.killEnemy(e)); g.compact(); g.slowMo = 0;
      out.push([two.length === 2 && g.bossKills === 1 && !g.boss && sum <= tw.boss.def.hp * D.hpScale(0) * 99 && sn === '1,2' && g.seen[tw.boss.def.tex] === 1, `쌍둥이 대왕: 둘로 쪼개지고 보상은 ${g.bossKills}번, 저장에도 반쪽 표시 (${sn})`]);
      // 보물 슬라임: 안 다치고, 도망 다니고, 잡으면 모이, 놓치면 사라짐
      reset(); g.bonus = 0; g.goldCome(); const gd = g.enemies.find((e) => e.type === 'gold'); gd.x = p2.x + 60; gd.y = p2.y; step(2);
      const ran = Math.hypot(gd.x - p2.x, gd.y - p2.y), hp1 = p2.hp; g.killEnemy(gd); g.compact(); const b1 = g.bonus;
      g.goldCome(); step(D.ENEMIES.gold.life + 0.5); const left = g.enemies.some((e) => e.type === 'gold');
      const c0 = D.coinReward({ time: 100, kills: 0 }), c1 = D.coinReward({ time: 100, kills: 0, bonus: b1 });
      out.push([ran > 120 && hp1 === 1e4 && b1 === D.ENEMIES.gold.coins && !left && g.bonus === b1 && c1 - c0 === b1, `보물 슬라임: 도망가고(${Math.round(ran)}), 잡으면 모이 +${c1 - c0}, 놓치면 사라짐`]);
      // 칸 제한: 꽉 차면 새것은 안 나오고, 진화 짝만 예외
      reset(); g.weapons = { star: 2, heart: 2, bubble: 2, rocket: D.MAX_LV }; g.passives = { boots: 1, feather: 1, magnet: 1, clover: 1, honey: 1 };
      const got = new Set(); for (let i = 0; i < 300; i++) g.makeChoices().forEach((c) => { if (c.kind !== 'evo' && c.kind !== 'heal' && !c.lv) got.add(c.id); });
      out.push([[...got].join() === 'power', `칸 제한: 무기 ${D.SLOTS.weapon}·능력 ${D.SLOTS.passive}칸이 차면 진화 짝만 새로 나옴 (${[...got].join()})`]);
      // 새 무기 둘은 1레벨부터 맞는지
      for (const id of ['cloud', 'petal']) {
        reset(); g.weapons = { [id]: 1 }; g.passives = {}; g.recalc(); g.ws[id].cd = 0;
        const e = g.spawnEnemy('berry', p2.x + 90, p2.y); e.hp = e.maxHp = 1e6; e.speed = 0;
        for (let i = 0; i < 70; i++) { g.t += 1 / 60; g.buildGrid(); g.updateWeapons(1 / 60); }
        const s = D.weaponStats(id, 1), hits = Math.round((1e6 - e.hp) / s.dmg);
        out.push([id === 'petal' ? hits === 2 || hits === 3 : hits >= 1, `${D.WEAPONS[id].name} Lv1: 1.2초에 ${hits}번 맞음${id === 'petal' ? ' (갈 때 한 번, 올 때 한 번)' : ''}`]);
      }
      // 무기 균형: 번개 구름은 절반을 보스에게, 딸기 슬라임은 드물게
      { reset(); const bb = g.spawnBoss(D.BOSSES[0], true); bb.x = p2.x + 100; bb.y = p2.y; bb.hp = bb.maxHp = 1e6; for (let i = 0; i < 30; i++) { const m = g.spawnEnemy('peach', p2.x - 100 - i * 5, p2.y + 60); m.hp = 1e6; }
        g.weapons = { cloud: 10 }; g.recalc(); g.ws.cloud.cd = 0; const hits = [], L0 = g.lightning; g.lightning = (x, y) => hits.push(Math.hypot(x - bb.x, y - bb.y) < 1); g.updateWeapons(1 / 60); g.lightning = L0; g.weapons = {}; g.recalc();
        out.push([hits.length === 5 && hits.filter(Boolean).length === 3, `번개 구름: 5발 중 ${hits.filter(Boolean).length}발은 가까운 보스에게`]);
        const share = (t) => { const w = D.spawnWeights(t); return w.find((x) => x[0] === 'berry')[1] / w.reduce((n, x) => n + x[1], 0); };
        out.push([share(200) === 0 && share(300) > 0.02 && share(600) < 0.06, `딸기 슬라임은 드물게 (10분에 ${(share(600) * 100).toFixed(1)}%)`]); }
      // 슬라임 버릇
      const one2 = (type, x = 200) => { reset(); const e = g.spawnEnemy(type, p2.x + x, p2.y); return e; };
      const walk = (e, sec) => { const a = []; step(sec, () => a.push([e.x, e.y, e.hop])); return a; };
      let e = one2('mint'), w = walk(e, 2); const sp = w.slice(1).map((q, i) => Math.hypot(q[0] - w[i][0], q[1] - w[i][1]) * 60);
      out.push([Math.max(...sp) > Math.min(...sp) * 5 && Math.max(...w.map((q) => q[2])) > 7 && w.at(-1)[0] < w[0][0] - 50, '버릇 민트: 쉬었다가 깡충 뛰며 다가옴']);
      e = one2('grape'); w = walk(e, 1.8); out.push([Math.max(...w.map((q) => q[1])) - Math.min(...w.map((q) => q[1])) > 15 && w.at(-1)[0] < w[0][0] - 60, '버릇 포도: 갈지자로 다가옴']);
      e = one2('peach', 400); walk(e, 0.1); const calm = e.tex; e.hp = e.maxHp * 0.4; w = walk(e, 1); const mad = e.tex, v1 = w[0][0] - w.at(-1)[0]; walk(e, 2.5); const after = e.tex; w = walk(e, 1); const v2 = w[0][0] - w.at(-1)[0];
      out.push([calm === 'slime_peach' && mad === 'slime_peach_mad' && after === calm && v1 > v2 * 1.5, `버릇 복숭아: 체력 절반 아래면 욱해서 ${(v1 / v2).toFixed(1)}배 빠르게, 한 번만`]);
      e = one2('berry', 300); e.q = 0.05; walk(e, 0.2); const nx = e.x, napTex = e.tex; walk(e, 1); const still = e.x === nx; e.hp = 1e6; g.dmgMul = 1; g.hitEnemy(e, 10, 0, 0, 0, true); const napHit = 1e6 - e.hp; walk(e, 2);
      out.push([still && napTex === 'slime_berry_nap' && napHit === 20 && e.x < nx && e.nap <= 0, `버릇 딸기: 낮잠 동안 멈추고 피해 ${napHit / 10}배, 깨면 다시 옴`]);
      e = one2('baby', 60); w = walk(e, 1); out.push([e.x > p2.x + 90, '버릇 아기: 태어나면 잠깐 도망감']);
      e = one2('ghost', 10); e.q = 0.01; walk(e, 0.05); const hid = e.ghost; e.x = p2.x + 5; const h0 = p2.hp; walk(e, 1); g.buildGrid(); const near0 = g.nearest(5, 300).length, lost0 = h0 - p2.hp; e.q = 0.01; walk(e, 0.5);
      out.push([hid && lost0 === 0 && near0 === 0 && !e.ghost && p2.hp < h0 && g.nearest(5, 300).length === 1, '버릇 유령: 투명할 때는 서로 안 닿고, 나타나면 닿음']);
      // 대장 슬라임: 아이템을 꼭 하나, 저장해도 대장
      const wipe = () => { g.items.forEach((x) => { x.img.destroy(); if (x.ray) x.ray.destroy(); }); g.items = []; };
      reset(); wipe(); const ld = g.leadCome(), sn2 = JSON.parse(JSON.stringify(g.snapshot())).enemies[0][5]; g.killEnemy(ld);
      const drop = g.items.filter((x) => D.ITEMS[x.kind]).length; out.push([ld.maxHp > 8 * D.LEAD.hp && drop === 1 && sn2 === 3, '대장 슬라임: 단단하고, 잡으면 아이템 1개, 저장에도 표시']);
      // 아이템 네 가지
      const use = (k) => { wipe(); g.dropItem(p2.x, p2.y, k); g.updateGems(1 / 60); };
      reset(); g.gems.forEach((x) => { x.img.setVisible(false); g.gemPool.push(x); }); g.gems = []; g.seen = {};
      for (let i = 0; i < 20; i++) g.dropGem(p2.x + 500 + i * 20, p2.y, 0.01);
      g.updateGems(1 / 60); const before = g.gems.filter((x) => x.pull).length; use('magnet'); for (let i = 0; i < 180; i++) g.updateGems(1 / 60);
      out.push([before === 0 && g.gems.length === 0 && g.seen.it_magnet === 1, '왕자석: 멀리 있는 사탕 20개를 모두 먹음']);
      reset(); use('star'); e = g.spawnEnemy('peach', p2.x + 12, p2.y); e.hp = e.maxHp = 1e5; g.hurtPlayer(50); g.updateEnemies(1 / 60); g.updateEnemies(1 / 60);
      const safe = p2.hp === 1e4, hit = e.hp < 1e5; for (let i = 0; i < 60 * (D.ITEMS.star.time + 0.1); i++) g.updatePlayer(1 / 60); g.hurtPlayer(50);
      out.push([safe && hit && p2.starT === 0 && p2.hp === 1e4 - 50, `무적 별: ${D.ITEMS.star.time}초 동안 안 다치고 부딪친 슬라임이 다침, 끝나면 다시 다침`]);
      reset(); const inn = g.spawnEnemy('mint', p2.x + 100, p2.y), far2 = g.spawnEnemy('mint', p2.x + 800, p2.y); use('bomb'); out.push([!inn.alive && far2.alive, '왕폭죽: 화면 안만 터짐']);
      reset(); g.iceT = 0; e = g.spawnEnemy('mint', p2.x + 5, p2.y); const fb = g.spawnBoss(D.BOSSES[0], true); fb.x = p2.x + 400; fb.y = p2.y; const ex = e.x, bx = fb.x; use('ice'); step(1); const iceOk = Math.abs(e.x - ex) < 12 && p2.hp === 1e4 && fb.x < bx - 20;
      for (let i = 0; i < 60 * D.ITEMS.ice.time + 3; i++) g.updatePlayer(1 / 60); step(1); out.push([iceOk && g.iceT === 0 && p2.hp < 1e4, `얼음 사탕: ${D.ITEMS.ice.time}초 동안 슬라임이 멈추고 안 아픔 (보스는 움직임), 녹으면 다시 아픔`]);
      reset(); wipe(); g.items = []; g.dropItem(p2.x + 300, p2.y, 'ice'); out.push([JSON.stringify(g.snapshot().items) === '["ice"]', '떨어진 아이템 종류도 저장']); wipe();
      const cnt = {}; for (let i = 0; i < 2000; i++) { const k = g.randItem(); cnt[k] = (cnt[k] || 0) + 1; } out.push([Object.keys(D.ITEMS).every((k) => cnt[k] > 250), `아이템 비율: ${JSON.stringify(cnt)}`]);
      g.gems = g.gems.filter((x) => { x.img.setVisible(false); return false; }); g.xp = 0; g.pending = 0; g.iceT = 0; p2.starT = 0; g.pImg.clearTint();
      // 5분 판 시절 저장은 이어서 하지 않고 모이만
      const keep = save.data.run;
      RunSave.write({ ch: 'chick', mode: 'normal', t: 200, kills: 100, level: 9, weapons: { star: 5 }, passives: {} }); const okNew = RunSave.canResume(); save.data.run.v = 1;
      const old = RunSave.canResume(), r = RunSave.settle(); save.data.run = keep;
      out.push([okNew && !old && r && r.coins >= 20, `옛 저장: 이어서 하지 않고 모이 +${r && r.coins}`]);
      return out;
    }));

    // 20) 도감과 업적: 한 번만 주고, 옛 버전이 저장한 서버 진행을 받아와도 지워지지 않음
    const da = await p.evaluate(async () => {
      const { Prog } = await import('/src/prog.js'), { ACHS, DEX } = await import('/src/data.js'), Mob = await import('/src/mobs.js'), keep = JSON.parse(JSON.stringify(Prog.d));
      for (let n = 2; n <= 5; n++) Mob.makeStageArt(window.__game.scene.getScene('Game'), n);
      Prog.replace({}); const run = { time: 60, kills: 40, level: 31, bosses: 1, won: false, mode: 'normal', seen: { mint: 30, boss1: 1, evo_star: 1, zzz: 5 } };
      const a = Prog.finishRun(run), b = Prog.finishRun(run), want = ACHS.filter((x) => ['first', 'boss1', 'evo1', 'lv30'].includes(x.id)).reduce((n, x) => n + x.coins, 0);
      const r = { a: a.achCoins, want, b: b.achs.length, sum: Prog.d.coins === a.coins + b.coins + a.achCoins, mint: Prog.d.dex.mint, junk: 'zzz' in Prog.d.dex, n: DEX.length, tex: DEX.every((x) => window.__game.textures.exists(x.tex)) };
      Prog.take({ coins: 5, earned: 99999, dex: { mint: 10, grape: 4 } });
      r.merged = Prog.d.coins === 5 && Prog.d.dex.mint === 60 && Prog.d.dex.grape === 4 && Prog.d.ach.length === 4;
      Prog.replace(keep); return r;
    });
    results.push([da.a === da.want && da.b === 0 && da.sum && da.mint === 60 && !da.junk && da.tex, `업적: 모이 +${da.a}을 한 번만 줌, 도감 ${da.n}칸 그림 있음`]);
    results.push([da.merged, '도감·업적: 서버 진행을 받아와도 합쳐서 남김']);

    // 21) 스테이지: 난이도가 차례로 오르고, 적·보스·기술·사건이 모두 제대로 돌아가는지
    results.push(...await p.evaluate(async () => {
      const out = [], D = await import('/src/data.js'), { Prog } = await import('/src/prog.js'), { Net } = await import('/src/net.js'), { save } = await import('/src/ui.js'), { RunSave } = await import('/src/run.js');
      const G = window.__game, g = G.scene.getScene('Game'), p2 = g.p, T = G.textures; G.loop.stop();
      const keep = JSON.parse(JSON.stringify(Prog.d)), god = g.dbg.god; g.dbg.god = false; g.over = false; p2.look = 0;
      const ids = ['hp', 'dmg', 'spawn', 'speed', 'coin'], power = D.STAGES.map((s) => s.hp * s.dmg * s.spawn * s.speed);
      out.push([D.STAGES.length === 5 && ids.every((k) => D.STAGES.every((s, i) => !i || s[k] > D.STAGES[i - 1][k])), `스테이지 ${D.STAGES.length}곳: 갈수록 체력·피해·등장·빠르기·모이가 모두 커짐 (합친 세기 ${power.map((x) => x.toFixed(1)).join(' → ')})`]);
      const step = (sec, f) => { for (let i = 0; i < sec * 30; i++) { g.t += 1 / 30; g.updateEvent(1 / 30); g.updateEnemies(1 / 30); g.updateSpits(1 / 30); g.updateFalls(1 / 30); g.updateBeams(1 / 30); g.compact(); p2.hurtCd = Math.max(0, p2.hurtCd - 1 / 30); p2.slowT = Math.max(0, (p2.slowT || 0) - 1 / 30); if (f) f(i); } };
      const reset = (t = 100) => {
        g.enemies.forEach((e) => e.alive && g.killEnemy(e, false)); g.compact(); g.weapons = {}; g.recalc(); g.t = t; g.ev = null; g.iceT = 0; g.slowMo = 0;
        g.spits.forEach((s) => s.img.destroy()); g.spits = []; g.falls.forEach((f) => { f.warn.destroy(); f.img.destroy(); }); g.falls = []; g.beams.forEach((b) => b.lane.destroy()); g.beams = [];
        p2.x = p2.y = 0; p2.hp = p2.maxHp = 1e5; p2.hurtCd = p2.safeT = p2.slowT = p2.starT = 0; g.updateCamera(); g.buildGrid();
      };
      const names = new Set(), all = D.STAGES.slice(1).flatMap((s) => [...s.mobs, ...s.mobs.map((id) => D.ENEMIES[id].into).filter(Boolean)]);
      out.push([new Set(D.STAGES.flatMap((s) => s.mobs)).size === 40 && new Set(D.STAGES.flatMap((s) => s.bosses.map((b) => b.name))).size === 30, '스테이지마다 적 8종·보스 6마리가 서로 다름']);
      for (const s of D.STAGES.slice(1)) {
        g.useStage(s.id);
        const bad = [];
        for (const id of new Set([...s.mobs, ...s.mobs.map((m) => D.ENEMIES[m].into).filter(Boolean)])) {
          reset(); const e = g.spawnEnemy(id, 260, 0), tex = new Set(); e.hp = e.maxHp = 1e6; let near = 1e9, act = 0;
          step(11, () => { if (!e.alive) return; tex.add(e.img.texture.key); near = Math.min(near, Math.hypot(e.x - p2.x, e.y - p2.y)); act = Math.max(act, g.spits.length); });
          const hurt = 1e5 - p2.hp; if (!(hurt > 0)) bad.push(id + ' 안 닿음(' + Math.round(near) + ')');
          for (const k of tex) for (const q of ['', '_hurt', '_ice']) { const f = k.replace(/_(hurt|ice)$/, '') + q; if (!T.exists(f)) bad.push(f); }
        }
        for (const id of s.mobs.slice(0, 3)) for (const q of ['', '_hurt', '_ice']) if (!T.exists('lead_' + id + q)) bad.push('lead_' + id + q);
        for (const t of [30, 150, 300, 500]) for (const id of [D.leadType(t, s.id), D.swarmType(t, s.id)]) if (!s.mobs.includes(id) || (id === D.leadType(t, s.id) && !T.exists('lead_' + id))) bad.push(`${t}초 ${id}`);
        out.push([!bad.length, `${s.name}: 적이 모두 다가와 부딪치고 그림이 다 있음 ${bad.join(', ')}`]);
        // 보스: 기술을 한 바퀴 다 쓰고, 가만히 있으면 다친다. 잡으면 도감에 오른다
        const miss = [];
        for (const b of s.bosses) {
          reset(b.at); g.seen = {}; const e = g.spawnBoss(b, true), used = new Set(), h0 = p2.hp; e.x = 200; e.y = 0; if (!names.has(b.moves.join())) names.add(b.moves.join());
          step(b.moves.length * 7, () => { if (e.boss.state !== 'chase') used.add(e.boss.move); if (e.boss.state === 'chase' && e.boss.timer > 0.3) e.boss.timer = 0.3; if (g.enemies.length > 30) g.enemies.forEach((o) => { if (!o.boss) g.killEnemy(o, false); }); });
          if (!b.moves.every((m) => typeof g['boss_' + m] === 'function' && (used.has(m) || m === 'pull' && used.has('ring')))) miss.push(`${b.name}(${[...used]})`);
          if (!(p2.hp < h0) || !T.exists(b.tex + '_hurt')) miss.push(b.name + ' 피해 없음');
          g.enemies.filter((o) => o.boss).forEach((o) => g.killEnemy(o)); if (g.seen[b.tex] !== 1 || !D.DEX.some((x) => x.id === b.tex)) miss.push(b.name + ' 도감');
        }
        out.push([!miss.length, `${s.name}: 보스 ${s.bosses.length}마리가 기술을 모두 씀 ${miss.join(', ')}`]);
        // 사건
        reset(); const e = g.spawnEnemy(s.mobs[2], 180, 60); e.hp = e.maxHp = 1e6; g.startEvent(); const kind = g.ev.kind, x0 = p2.x, hp0 = p2.hp; let falls = 0, dark = false; step(D.EVENT[kind] + 1.6, () => { falls = Math.max(falls, g.falls.length); g.updateSky(412, 915); dark = dark || (g.sky.fillColor & 255) < 130; });
        out.push([kind === s.event && !g.ev && (kind === 'wave' ? Math.abs(p2.x - x0) > 40 : kind === 'dark' ? dark : kind === 'meteor' ? falls > 2 : true), `${s.name} 사건 ${kind}: 일어났다가 끝남`]);
      }
      // 새 보스 기술은 걸어서 피할 수 있다: 다가온 것만 보고 비키는 간단한 봇
      const dodge = (move, sid, bot) => { g.useStage(sid); const b = g.BOSSES.find((x) => x.moves.includes(move)); let n = 0; for (let k = 0; k < 8; k++) { reset(); const e = g.spawnBoss(b, true); e.x = 0; e.y = -190; e.speed = 0; e.boss.def = { ...b, moves: [move], split: false, keep: 0 }; e.boss.timer = 0; let used = false; step(5, () => { if (e.boss.state !== 'chase') used = true; else if (used) e.boss.timer = 9; if (bot) bot(e); }); n += p2.hp < 1e5 ? 1 : 0; } return n; };
      const flee = () => {   // 여덟 방향 가운데 잠시 뒤에 가장 안전한 쪽
        let best = -1e9, bx = 0, by = 0;
        for (let i = -1; i < 16; i++) {
          const x = i < 0 ? 0 : Math.cos(i * 0.3927), y = i < 0 ? 0 : Math.sin(i * 0.3927); let v = i < 0 ? 0.02 : 0;
          for (const t of [0.1, 0.25, 0.45, 0.7]) { const qx = p2.x + x * p2.speed * t, qy = p2.y + y * p2.speed * t; for (const s of g.spits) { const d = Math.hypot(s.x + s.vx * t - qx, s.y + s.vy * t - qy) - s.r - 13; if (d < 16) v -= (d < 2 ? 6 : 1) / (1 + t * 3); } for (const B of g.beams) { const dx = qx - B.x, dy = qy - B.y, al = dx * Math.cos(B.a) + dy * Math.sin(B.a), pe = Math.abs(dy * Math.cos(B.a) - dx * Math.sin(B.a)); if (al > 0 && pe < 26) v -= (26 - pe) / 20; } for (const e of g.enemies) { const d = Math.hypot(e.x - qx, e.y - qy) - e.r - 13; if (d < 30) v -= d < 4 ? 6 : 1; } }
          if (v > best) { best = v; bx = x; by = y; }
        }
        p2.x += bx * p2.speed / 30; p2.y += by * p2.speed / 30;
      };
      for (const [m, sid] of [['wall', 2], ['big', 3], ['blink', 4], ['beam', 5], ['pull', 5]]) { const stay = dodge(m, sid, null), away = dodge(m, sid, flee); out.push([stay > 0 && away <= 2, `보스 기술 ${m}: 가만히 있으면 8번 중 ${stay}번, 피하면 ${away}번 맞음`]); }
      // 해골은 두 번 쓰러뜨려야 한다, 껍데기는 피해 1/4, 해파리는 느려짐
      g.useStage(4); reset(); let e = g.spawnEnemy('bones', 300, 0); const k0 = g.kills; g.killEnemy(e); const up = e.alive && g.kills === k0; e.q = 0; step(2.3); const rose = !e.ghost && e.lie <= 0; g.killEnemy(e); out.push([up && rose && !e.alive && g.kills === k0 + 1, '해골: 쓰러졌다가 한 번만 다시 일어남']);
      g.useStage(2); reset(); e = g.spawnEnemy('turtle', 300, 0); e.hp = e.maxHp = 1e6; const rnd = Math.random; Math.random = () => 0.5; g.hitEnemy(e, 100); const d1 = 1e6 - e.hp; e.shell = true; g.hitEnemy(e, 100); const d2 = 1e6 - e.hp - d1; Math.random = rnd; out.push([Math.abs(d2 / d1 - 0.25) < 0.02, `거북 껍데기: 피해 ${d1} → ${d2}`]);
      reset(); e = g.spawnEnemy('jelly', 8, 0); step(0.1); out.push([p2.slowT > 0.5, '해파리: 닿으면 잠깐 느려짐']);
      // 해금: 5분 버티면 다음 곳이 열리고, 잠긴 곳은 고를 수 없다. 순위표·최고 기록은 스테이지마다 따로
      Prog.replace({}); Prog.setStage(3); const lock = Prog.d.stage; const r1 = Prog.finishRun({ time: 299, kills: 1, won: false, mode: 'normal', stage: 1 }), o1 = Prog.d.open, r2 = Prog.finishRun({ time: 300, kills: 1, won: false, mode: 'normal', stage: 1 }), o2 = Prog.d.open; Prog.finishRun({ time: 600, kills: 1, won: true, mode: 'normal', stage: 1 }); const o3 = Prog.d.open; Prog.setStage(2);
      out.push([lock === 1 && o1 === 1 && o2 === 2 && o3 === 2 && Prog.d.stage === 2 && r2.unlocked.some((x) => x.includes('조개 바닷가')) && !r1.unlocked.length, `스테이지 해금: 5분 버티면 다음 곳만 열림 (${r2.unlocked.join()})`]);
      Prog.replace({ stats: { clears: 1 }, open: 0 }); const mig = Prog.d.open; Prog.replace({ open: 4, stage: 9 }); const cap = Prog.d.stage; Prog.take({ earned: 9e4, coins: 1, open: 2 }); out.push([mig === 2 && cap === 4 && Prog.d.open === 4, '스테이지 해금: 옛 저장은 클리어했으면 2까지, 서버 진행을 받아와도 열린 곳은 그대로']);
      const cols = Object.values(D.BOARDS).map((b) => b.col); await Net.signIn(); save.data.rankQ = []; Net.queueRun({ mode: 'hard', stage: 3, time: 77, kills: 5, level: 3 }, 0); await Net.upload('hard3');
      out.push([new Set(cols).size === 10 && [...Net.fake.store.scores_s3_hard.values()].some((d) => d.score === 7700005 && !('mode' in d) && !('stage' in d)), `순위표 ${cols.length}개: 스테이지·모드마다 따로 올라감`]);
      // 저장과 이어서 하기에 스테이지와 보스가 남는다. 스테이지가 없는 옛 저장은 1
      g.useStage(3); reset(200); g.spawnBoss(g.BOSSES[1], true); const snap = JSON.parse(JSON.stringify(g.snapshot())); reset(); g.boss = null; g.useStage(1); g.restore(snap); const back = g.stage === 3 && g.boss && g.boss.boss.def.name === '올빼미 대왕' && g.hard.hp === D.hardOf(g.mode, 3).hp; delete snap.stage; snap.enemies = []; reset(); g.restore(snap);
      out.push([back && g.stage === 1, '이어서 하기: 스테이지와 보스가 그대로, 옛 저장은 첫 스테이지']);
      const rec = g.runRecord({ time: 1, kills: 1, level: 1, won: false, coins: 0 }); out.push([rec.stage === 1 && D.DEX.length <= 120 && D.DEX.every((x) => T.exists(x.tex) && x.page >= 1 && x.page <= 6), `판 기록에 스테이지, 도감 ${D.DEX.length}칸 그림과 쪽`]);
      reset(); g.dbg.god = god; Prog.replace(keep); RunSave.clear(); save.data.rankQ = []; G.loop.start(G.loop.callback);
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
