// 코드로 그린 텍스처를 PNG 파일로 꺼낸다 (2배 해상도, 투명 배경) + 한눈에 보는 시트 한 장
// 사용법: node tools/export-art.js <출력폴더>
//   → <출력폴더>/<텍스처이름>.png, <출력폴더>/_sheet.png
// 그림판·포토샵 등에서 고친 PNG를 다시 넣고 싶으면 docs/기술.md '그림 만드는 방식' 참고
const { chromium } = require('playwright');
const { serve, BASE } = require('./serve.js');
const fs = require('fs');
const path = require('path');

const out = process.argv[2] || 'art-png';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  await serve(ctx);
  const p = await ctx.newPage();
  await p.goto(BASE + '/?debug');
  await p.waitForFunction(() => window.__game && window.__game.textures.exists('ground'));
  const list = await p.evaluate(() => {
    const T = window.__game.textures;
    // 글자 텍스처(이름이 UUID)와 Phaser 내부 텍스처는 뺀다
    return T.getTextureKeys().filter((k) => !k.startsWith('__') && !/^[0-9a-f]{8}-/.test(k))
      .map((k) => { const s = T.get(k).getSourceImage(); return { k, w: s.width, h: s.height, url: s.toDataURL('image/png') }; });
  });
  for (const t of list) fs.writeFileSync(path.join(out, t.k + '.png'), Buffer.from(t.url.split(',')[1], 'base64'));
  const light = new Set(['puff', 'spark', 'dot', 'ring', 'vignette', 'warn', 'aura']);   // 흰색으로 그려 두고 쓸 때 색을 입히는 것
  await p.setContent(`<style>body{margin:0;padding:10px;background:#fdf1dc;font:11px sans-serif;display:flex;flex-wrap:wrap;gap:6px;width:600px}
    .c{width:94px;text-align:center}.i{height:94px;display:flex;align-items:center;justify-content:center;background:#fff9ef;border:1.5px solid #4a3530;border-radius:10px;overflow:hidden}
    .d{background:#8a7570}img{max-width:88px;max-height:88px}span{display:block;margin-top:2px;color:#4a3530;word-break:break-all}</style>
    ${list.map((t) => `<div class=c><div class="i${light.has(t.k) ? ' d' : ''}"><img src="${t.url}" style="width:${t.w / 2}px"></div><span>${t.k}</span></div>`).join('')}`);
  await p.screenshot({ path: path.join(out, '_sheet.png'), fullPage: true });
  console.log(`PNG ${list.length}개 → ${out}/`);
  await b.close();
})();
