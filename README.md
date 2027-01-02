# Gamer's secret

보드게임 복기 노트. 판마다 점수·승자·확장판·맞춤 기록·내가 쓴 전략·복기 메모를 남기고, 게임별·확장판별·전략별·상대별 승률을 봅니다.
게임 이름을 검색하면 AI가 게임 정보, 룰 요약, 추천 전략을 정리해 줍니다.

- 배포 주소: https://paulkim910728.github.io/gamers-secret/ (**v0.9 무료 베타**)
- `index.html`: 앱 전체(단일 파일). AI 게임 검색·공용 캐시(`gs_game_catalog`)·코칭·복기 도우미(`gs-ai`), 게임 표지, 확장판 구분, 게임별 맞춤 필드, 점수 세부 항목·차례 순서별 승률, 친구 맞대결·클랜·공유 기록 이의 제기, 이달의 게임 순위(내 순위·전체 사용자), 게임 소개·구매 검색 링크, 구글 로그인·Supabase 동기화.
- `sw.js`, `manifest.json`, 아이콘: 홈 화면 추가 및 오프라인 지원(PWA).
- `PLAN.md`: 기획(기능, 화면, 데이터 구조, AI 연동, 다음 단계).
- `GEMINI.md`: 작업 규칙 및 핸드오프 안내.

로컬에서 보기: `npx serve .` 후 브라우저로 열기.

## Supabase 구성 (Daily flow 프로젝트, `gs_` 접두어)
- `supabase/001_gamers_secret.sql`: 계정·친구·클랜·공유 기록 테이블과 RLS 보안 규칙
- `supabase/002_gamers_secret_grants.sql`: 로그인 사용자 테이블 권한
- `supabase/003_gamers_secret_ai_quota.sql`: 일일 무료 AI 사용량(`gs_ai_usage`)
- `supabase/004_gamers_secret_social.sql`: 앱 전체 이달의 게임 순위 RPC(`gs_monthly_game_ranking`) 및 공유 기록 수정 요청(`gs_session_disputes`)
- `supabase/functions/gs-ai/index.ts`: 운영자 Gemini 키 프록시(사용자 일일 무료 한도 적용 + `gs_game_catalog` 공용 캐시 조회·저장)

## 제휴(구매) 링크 넣는 곳
`index.html`에서 `const AFF=` 부분을 찾아 `links`에 게임 id별 제휴 링크를 넣으면(예: `catan:'https://...'`) 그 게임의 "구매하기" 버튼이 제휴 링크로 바뀌고 `note`의 표시 문구가 함께 보여요. 비워 두면 검색 링크만 보여요. 표시 문구는 가입한 제휴 프로그램이 정한 문구로 바꿔 주세요.
