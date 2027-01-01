# 슬라임 파티
폰으로 하는 서바이버류 로그라이트 웹게임(PWA). 삐약이(병아리)가 몰려오는 슬라임을 피하며 10분 버티면 클리어.
내 폰은 갤럭시 S26+이고, 친구들은 아이폰(사파리 → 홈 화면에 추가)으로도 설치해서 쓴다.
- 안드로이드 크롬과 iOS 사파리 모두에서 동작해야 한다 (iOS는 진동이 없으므로 진동에 기대는 연출은 만들지 않는다)
- 저장소: GitHub bluelevel/slime-party (main 브랜치)
- 엔진: Phaser 3.90 (vendor/phaser.min.js 로 같이 배포). 빌드 없는 순수 JS 모듈
- 그림과 소리는 전부 코드로 만든다: 그림 src/art.js (캔버스로 2배 크기 텍스처, 새는 서기·깜빡·걷기 2장·맞음, 슬라임은 평소·맞음), 소리 src/audio.js (Web Audio 합성). `node tools/export-art.js <폴더>`로 PNG로 꺼내 볼 수 있다
- 글꼴: 주아체(Jua, OFL)를 KS X 1001 한글 2350자로 줄여 fonts/jua.woff2 로 넣었다. 이 범위 밖 글자는 쓰지 않는다

## 구조
- src/main.js 시작, src/ui.js 화면 배율·글자·버튼·메뉴 창(panel)·저장, src/data.js 밸런스 숫자 전부, src/stages.js 스테이지 다섯 곳(적·보스·하늘·사건·난이도 배수, 해금), src/mobs.js 2~5스테이지의 적·보스·바닥 그림(그 스테이지에 처음 들어갈 때 만듦)
- 서버 밸런스 값: data.js의 TUNE(배수·공지)을 Firebase Remote Config가 덮어쓴다. 매개변수 목록은 tools/remote-config.json, 콘솔에 만드는 건 Actions 'Remote Config 매개변수 만들기'(수동 실행, 있는 값은 안 건드림)
- App Check(reCAPTCHA v3): net.js의 APP_CHECK_KEY에 사이트 키를 넣으면 켜진다
- src/prog.js 영구 진행(황금 모이·강화·친구들·어려움 해금). 기기 save.data.prog + Firebase users/{uid}, earned가 큰 쪽을 따른다
- src/account.js 계정마다 기록 따로 두기, src/run.js 이어서 하기와 판 정산(commitRun). 새로 저장하는 개인 기록은 account.js의 EMPTY에도 넣는다
- src/net.js 순위표·진행 저장(Firebase 프로젝트 ai-game-studio-5d7d6, 구글 로그인 + Firestore lite). SDK는 vendor/firebase 에 같이 배포. 규칙은 firestore.rules — main에 푸시하면 GitHub Actions(.github/workflows/firestore-rules.yml)가 자동 배포 (비밀값 FIREBASE_SERVICE_ACCOUNT). 시험은 `?debug&fakenet` 가짜 서버로
- src/scenes/: boot(텍스처 생성) → title → game(플레이) + hud(위 정보·조이스틱·일시정지) → levelup(카드 3장) → result, nest(삐약이 둥지: 강화·친구들·도감·업적), rank(순위표 보통/어려움). settings(설정). nest·rank·share·settings는 어느 화면 위에도 뜸
- 좌표는 CSS 픽셀 단위. 캔버스는 DPR(최대 2)배로 그리고 카메라를 DPR배 확대한다. 텍스처는 2배로 그렸으니 TS(0.5)배로 붙인다
- 충돌은 물리 엔진 없이 game.js의 격자(공간 해시)로 계산한다
- sw.js의 FILES 목록에 파일을 빠짐없이 넣고, 게임 파일을 바꾸면 src/version.js의 VERSION과 sw.js의 CACHE 숫자를 같이 올린다 (`node tools/lint.js`가 검사)
- src/report.js 오류 보고(errors)·판 기록(runs)을 Firestore에 보낸다(오프라인이면 모아 뒀다가). 모양을 바꾸면 firestore.rules의 validRun·validError도 같이
- src/update.js 새 버전 알림(첫 화면 아래 버튼), src/wake.js 판 도중 화면 꺼짐 막기, src/share.js 공유(주소 복사 + 폰 공유 창으로 카카오톡 등). 링크 미리보기 그림 icons/og.png는 tools/make-icons.js로 만든다
- 게임 기획(방향·흐름·성장·후보)은 docs/기획.md, 기술 구조는 docs/기술.md, 콘솔·계정 설정은 docs/설정.md

## 작업 방식
- 작업을 시작하면 저장소를 이 세션에 붙이고 클론해서 작업한다
- 수정한 뒤에는 폰 크기(폭 412px) 브라우저에서 끝까지 실행해 보고, 확인되면 커밋·푸시까지 알아서 한다
  - `node tools/playtest.js <출력폴더> full|boss|late` 로 실제 조작하며 스크린샷을 남긴다 (서버 없이 Playwright가 파일을 직접 보여줌)
  - `node tools/playtest.js <출력폴더> check` 는 값 검사(보스 판정, 보스 둘, 카드·강화 설명과 실제 수치, 일시정지 버튼, 순위표, 모이·해금, 어려움, 부활, 진행 저장, 화면 꺼짐 막기, 오류 보고, 판 기록, 새 버전 알림, 모션 그림, 공유, 이어서 하기, 계정 분리, 설정, 새 슬라임, 보스 등장, 무기별 피해, 도감·업적, 보스 기술, 쪼개지는 보스, 보물 슬라임, 칸 제한, 슬라임 버릇, 대장 슬라임, 아이템, 스테이지). 커밋 전에 `node tools/lint.js`와 같이 항상 돌리고, 새 무기·능력·규칙을 넣으면 검사도 같이 추가한다
  - main에 푸시하면 GitHub Actions '게임 검사'(.github/workflows/check.yml)가 lint·check·late를 다시 돌린다. 푸시 뒤 결과를 확인한다
  - 시험용 주소 옵션: `?debug&play` 바로 시작, `t=초` 시작 시각, `lv=n` 무기 전부 n레벨(11이면 진화), `god` 무적, `speed=n` 배속, `fakenet` 가짜 서버, `stage=1~5` 스테이지, `hour=0~23` 첫 화면 하늘, `update` 새 버전 버튼
- 바뀐 화면은 스크린샷이나 미리보기로 보여준다
- 기술적인 부분(구조, 저장, 서버, 규칙, 시험, 배포)을 바꾸면 docs/기술.md도 같이 고친다
- 게임 내용(무기·능력·적·보스·강화·해금·밸런스 숫자·흐름)을 바꾸면 docs/기획.md도 같이 고친다
- PR은 만들지 않는다. 커밋은 main에 바로 푸시한다
- 커밋할 때마다 세션 이름 끝의 날짜를 마지막 커밋 날짜로 바꾼다 (예: `슬라임파티 (2026-11-30)`)
- 답변은 한국어로, 짧고 핵심만
- 평소에는 에이전트 하나로 작업한다. 여러 에이전트로 나누는 게 확실히 나은 작업(서로 독립된 큰 작업을 동시에 할 때 등)이 생기면 먼저 이유와 함께 제안한다

## 디자인
- 파스텔 스티커 느낌: 크림색 바닥, 진한 갈색(#4a3530) 테두리, 동글동글한 캐릭터
- 폰에서 잘 보이게 글씨를 크게. 한 손 세로 조작 기준
- 특정 기존 게임의 이름·캐릭터·그림을 베끼지 않는다. 세계관과 스킬은 독자적으로
- 손맛 연출(타격 번쩍임, 넉백, 화면 흔들림, 파티클, 효과음)을 중요하게 여긴다
