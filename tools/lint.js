// 배포 전 파일 검사 (빠름, 브라우저 없음). 틀리면 종료 코드 1
//   node tools/lint.js            — 지금 파일만 검사
//   node tools/lint.js <기준커밋>  — 기준 커밋 이후 게임 파일이 바뀌었는데 버전을 안 올렸으면 실패 (CI에서 사용)
// 검사: sw.js FILES에 배포 파일이 빠짐없이(없는 파일 없이) 있는지, CACHE 숫자 = src/version.js의 VERSION,
//       화면에 쓰는 한글이 글꼴(KS X 1001 2350자) 안에 있는지
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const fails = [];
const fail = (m) => fails.push(m);

// 1) 배포 파일 목록
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name).split(path.sep).join('/')]));
const shipped = ['index.html', 'style.css', 'manifest.webmanifest', 'fonts/jua.woff2', 'vendor/phaser.min.js',
  ...walk('src').filter((f) => f.endsWith('.js')), ...walk('vendor/firebase').filter((f) => f.endsWith('.js')),
  ...walk('icons').filter((f) => f.endsWith('.png'))];
const sw = read('sw.js');
const list = JSON.parse('[' + sw.match(/const FILES = \[([\s\S]*?)\];/)[1].replace(/'/g, '"').replace(/,\s*$/, '') + ']');
for (const f of shipped) if (!list.includes(f)) fail(`sw.js FILES에 없음: ${f}`);
for (const f of list) if (f !== './' && !fs.existsSync(path.join(ROOT, f))) fail(`sw.js FILES에 있는데 파일이 없음: ${f}`);

// 2) 버전
const ver = +(read('src/version.js').match(/VERSION\s*=\s*(\d+)/) || [])[1];
const cache = +(sw.match(/CACHE = 'slimeparty-v(\d+)'/) || [])[1];
if (!ver || ver !== cache) fail(`버전 불일치: src/version.js ${ver} / sw.js CACHE v${cache}`);

// 3) 글꼴 범위: EUC-KR 2바이트 B0A1~C8FE가 KS X 1001 한글 2350자
const ok = new Set();
const dec = new TextDecoder('euc-kr');
for (let a = 0xb0; a <= 0xc8; a++) for (let b = 0xa1; b <= 0xfe; b++) ok.add(dec.decode(new Uint8Array([a, b])));
for (const f of [...shipped.filter((f) => f.startsWith('src/')), 'index.html', 'manifest.webmanifest']) {
  const bad = new Set([...read(f)].filter((c) => /[가-힣]/.test(c) && !ok.has(c)));
  if (bad.size) fail(`${f}: 글꼴에 없는 한글 ${[...bad].join(' ')}`);
}

// 4) 기준 커밋 이후 게임 파일이 바뀌었으면 버전도 올라가야 한다
const base = process.argv[2];
if (base && !/^0+$/.test(base)) {
  try {
    const changed = execSync(`git diff --name-only ${base} HEAD`, { cwd: ROOT }).toString().split('\n').filter(Boolean);
    const game = changed.filter((f) => f === 'sw.js' || shipped.includes(f));
    const old = +((execSync(`git show ${base}:src/version.js`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().match(/VERSION\s*=\s*(\d+)/) || [])[1] || 0);
    if (game.length && !(ver > old)) fail(`게임 파일이 바뀌었는데 버전을 안 올림 (${old} → ${ver}): ${game.join(', ')}`);
  } catch (e) {
    // 기준 커밋에 version.js가 없으면(처음 도입) CACHE 숫자로 비교
    try {
      const oldSw = execSync(`git show ${base}:sw.js`, { cwd: ROOT }).toString();
      const old = +(oldSw.match(/slimeparty-v(\d+)/) || [])[1];
      if (oldSw !== sw && !(cache > old)) fail(`sw.js CACHE를 안 올림 (v${old} → v${cache})`);
    } catch (e2) { console.log('기준 커밋을 찾지 못해 버전 비교는 건너뜀:', base); }
  }
}

fails.forEach((m) => console.log('FAIL ' + m));
console.log(`lint: ${fails.length ? fails.length + '개 문제' : '통과'} (배포 파일 ${shipped.length}개, 버전 ${ver})`);
if (fails.length) process.exitCode = 1;
