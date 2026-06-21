# PIXEL FIGHTER — 8bit 격투게임

순수 HTML/CSS/JS로 만든 8비트 느낌의 1:1 격투 게임. 외부 이미지/라이브러리 없이
스프라이트를 캔버스에 코드로 그려서 생성합니다. **YOU vs CPU**, 3판 2선승.

## 플레이 방법
브라우저에서 `index.html`을 열면 끝. (로컬에서 더블클릭해도 동작)

### 조작
| 키 | 동작 |
|----|------|
| ← → | 이동 |
| ↑ | 점프 |
| ↓ | 앉기 |
| `Z` | 펀치 (빠름, 약함) |
| `X` | 킥 (느림, 강함, 사거리 김) |
| `Shift` | 가드 (피해 80% 감소) |
| `Enter` / `Space` | 시작 / 다음 |

- 체력 0 또는 60초 종료 시 라운드 승패 결정, 먼저 2승 시 매치 승리.
- 라운드가 진행될수록 CPU가 강해집니다.

## Vercel 배포
정적 사이트라 별도 빌드 설정이 필요 없습니다.

**방법 A — Vercel CLI**
```bash
npm i -g vercel
cd fightinggame
vercel        # 미리보기 배포
vercel --prod # 프로덕션 배포
```

**방법 B — GitHub 연동**
1. 이 폴더를 GitHub 저장소로 푸시
2. vercel.com → New Project → 저장소 import
3. Framework Preset: **Other** (그대로 두면 자동 감지) → Deploy

루트의 `index.html`을 Vercel이 자동으로 서빙합니다. `vercel.json`은 캐시 헤더만
지정합니다.

## 파일 구성
- `index.html` — 캔버스 + 조작 안내
- `style.css` — CRT/스캔라인 레트로 스타일
- `game.js` — 게임 로직, AI, 코드로 그리는 8비트 스프라이트
- `vercel.json` — 배포 설정(캐시 헤더)
