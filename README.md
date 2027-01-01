# 슬라임 파티 🐥

10분만 버텨라, 삐약이! 폰으로 하는 귀여운 서바이벌 게임.

- 화면을 누른 채 끌면 움직이고, 공격은 자동
- 사탕을 모아 레벨 업 → 카드 3장 중 하나를 골라 강해지기
- 무기 6종(별 던지기, 하트 빙글빙글, 비눗방울 방패, 팡팡 폭죽, 번개 구름, 꽃잎 부메랑) + 능력 7종, 각각 10레벨까지
- 90초마다 기술이 다른 보스 6마리, 10분 버티면 클리어
- 판이 끝나면 황금 모이 → 삐약이 둥지에서 영구 강화, 업적으로 새 친구(꽥꽥이, 펭펭이) 해금
- 10분을 한 번 버티면 어려움 모드
- 구글 로그인하면 친구들과 순위표(보통/어려움), 진행도 계정에 저장 (Firebase)

## 실행
빌드 없이 정적 파일 그대로 올리면 된다 (GitHub Pages 등). `index.html`을 웹 서버로 열기.

## 사용한 것
- [Phaser 3.90](https://phaser.io) (MIT) — `vendor/`
- [Firebase JS SDK 12.19](https://github.com/firebase/firebase-js-sdk) (Apache-2.0) — `vendor/firebase/`
- 주아체 Jua (SIL Open Font License 1.1) — `fonts/`, 한글 2350자로 줄여서 사용

## 설정
Firebase·Google Cloud·GitHub 설정은 [docs/설정.md](docs/설정.md), 코드 구조와 시험은 [docs/기술.md](docs/기술.md), 게임 기획은 [docs/기획.md](docs/기획.md) 참고.
