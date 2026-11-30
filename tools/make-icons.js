// 앱 아이콘과 링크 미리보기 그림(icons/og.png) 만들기
// 사용법: 저장소 폴더에서 node tools/make-icons.js
const { chromium } = require('playwright');
const { serve, BASE } = require('./serve.js');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext();
  await serve(ctx);
  const p = await ctx.newPage();
  await p.goto(BASE + '/tools/icons.html');
  await p.waitForFunction(() => window.ready);
  for (const [name, size, mask] of [['icon-192', 192, false], ['icon-512', 512, false], ['icon-maskable-512', 512, true], ['apple-touch-icon', 180, true]]) {
    const url = await p.evaluate(([s, m]) => window.make(s, m), [size, mask]);
    fs.writeFileSync(`icons/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  const og = await p.evaluate(() => window.makeOg());
  fs.writeFileSync('icons/og.png', Buffer.from(og.split(',')[1], 'base64'));   // 링크 미리보기 카드
  await b.close();
})();
