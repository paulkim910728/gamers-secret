# GEMINI.md — Gamer's secret (저장소 paulkim910728/gamers-secret)

이 파일은 Google Antigravity(Gemini)가 이 저장소에서 일할 때 먼저 읽는 안내입니다. 기획 전체는 `PLAN.md`에 있습니다. 2027-01-01 Claude에서 넘겨받은 내용 기준.

## 프로젝트
- 보드게임 복기 노트: 판마다 점수·승자·전략 태그·복기 메모, 게임별·전략별·상대별·차례 순서별 승률, AI 게임 검색(정보·룰 요약·추천 전략), AI 코칭·복기 도우미, 친구 맞대결, 클랜, 이달의 게임 순위, 제휴 구매 링크 자리.
- 배포: https://paulkim910728.github.io/gamers-secret/ (main → GitHub Pages). v0.6 **무료 베타**.
- 백엔드: Supabase "Daily flow"(ref `alghyflcgmmkshpdszil`) — MeGo와 같은 프로젝트·같은 구글 로그인. gs_ 접두어 테이블만 이 앱 것.

## 구조
- `index.html` — 앱 전체(단일 파일). 제휴 설정 `const AFF=`(links, note, any), 구독 자리 `PREMIUM.url`.
- `manifest.json`, 아이콘, `brand/index.html`(로고·색 시안)
- `supabase/001_gamers_secret.sql`(테이블 10개, `gs_private` 권한 함수, `gs_find_by_code`, `gs_join_clan`), `002_gamers_secret_grants.sql`(로그인 사용자 권한), `003_gamers_secret_ai_quota.sql`(`gs_ai_usage`) — 모두 적용됨
- `supabase/functions/gs-ai/index.ts` — 운영자 Gemini 키로 AI 호출, 사용자 하루 20회·앱 전체 300회(Secrets `GS_AI_DAILY_LIMIT`, `GS_AI_GLOBAL_LIMIT`, `GS_GEMINI_MODEL`, 키 `GS_GEMINI_API_KEY` 없으면 `GEMINI_API_KEY`)

## 꼭 지킬 것
1. MeGo 테이블(`mego_user_state`, `ai_usage_daily`)과 함수 `parse-daily-flow`는 건드리지 말 것.
2. 비밀값을 페이지에 두지 말 것. 개발용 "내 키" 칸은 설정 안 접힌 메뉴에만.
3. 룰 요약은 "틀릴 수 있음" 표시 유지. 판매처 주소를 지어내지 말고 검색 링크 또는 소유자이 준 제휴 링크만.
4. localStorage 키 `gamers_secret_v1` 유지(비로그인·미리보기 저장).
5. RLS 규칙: 세션은 만든 사람·참가자로 연결된 사람만 읽기, 점수 수정은 만든 사람만, 메모는 본인만, 클랜 통계는 멤버만.

## 일하는 방식
- 작업 전 `git status`, `git diff --stat`. 구현 전 3줄 정리.
- main 직접 커밋 금지, 브랜치 → 소유자 확인 → 병합.
- SQL 실행·함수 배포·Secrets·인증 설정은 소유자에게 요청.
- 수익 기능(제휴, 구독)은 소유자가 확인한 뒤에.

## 다음 작업
1. 배포 주소에서 로그인 → AI 게임 검색 1회 확인(실패 시 콘솔 문구 기록).
2. 친구 초대(친구 코드 요청·수락, 같은 판 공유, 클랜 초대 코드) 실제 두 계정 테스트.
3. 실제 게임 기록 후 필드 조정. 다음 후보: 앱 전체 사용자 순위(서버 집계 함수), 점수표 사진 읽기, 게임별 맞춤 필드, 확장판 구분.
4. 홍보 시작 전: Daily flow에서 별도 Supabase 프로젝트로 옮길지 검토(무료 플랜 활성 2개 제한).
