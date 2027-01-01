# Gamer's secret 기획 (v0.4, 2027-01-01)

보드게임을 진지하게 하는 사람이 판마다 복기를 남기고, 쌓인 기록에서 승률과 잘 통한 전략을 보는 앱.
게임 이름을 검색하면 AI가 게임 정보·룰 요약·추천 전략을 정리해 준다.

## 1. 첫 버전 핵심 기능
1. **AI 게임 검색**: 게임 이름 → 한 줄 소개, 인원·시간·난이도, 목표, 한 턴에 하는 일, 게임 끝 조건, 점수 계산, 추천 전략 3~5개, 자주 하는 실수. 결과를 내 라이브러리에 저장(한 번 저장하면 다시 AI를 부르지 않음).
2. **복기 기록**: 게임, 날짜, 플레이 시간, 참가자별 점수·승자, 내가 쓴 전략(태그), 승부처, 잘한 점, 아쉬운 점, 다음에 해볼 것, 만족도.
3. **승률·전략 통계**: 전체 승률, 최근 10판, 게임별 승률, 전략 태그별 승률, 상대별 전적.
4. **AI 코칭**: 한 게임의 내 기록(전략 태그·결과·메모, 상대 이름은 빼고)을 AI에 보내 강점·약점·다음 판에 해볼 것을 받음.
5. **백업**: 전체 기록을 JSON으로 복사하고 붙여넣어 복원.
6. **친구 (v0.2)**: 친구 추가(이름·다른 이름·메모). 기록의 참가자 이름이 친구 이름과 같으면 함께한 판으로 묶음. 친구별 맞대결(같은 판에서 누가 더 높은 순위였나), 게임별 맞대결, 함께한 판 목록. 홈에 친구 맞대결 요약.
7. **클랜·길드 (v0.2)**: 클랜 이름·한 줄 소개·엠블럼 색·멤버(친구). 멤버가 2명 이상 함께한 판만 모아 클랜 순위, 게임별 최강자, 최근 클랜 게임.
8. **친구와 연동 (v0.2, 서버 없이)**: 기록을 "친구에게 보내기"로 코드 복사 → 친구가 붙여넣고 자기가 누구였는지 고르면 같은 판이 친구 앱에도 저장(점수·승자만, 메모는 각자). 클랜 초대 코드도 같은 방식. 같은 코드를 두 번 넣으면 막음.
9. **점수 세부 항목 (v0.3)**: 게임마다 점수표 항목(기본 게임은 내장, AI 검색 시 함께 받음, 직접 바꾸기 가능). 기록할 때 내 점수를 항목별로 적으면 합계가 내 점수로 들어가고, 게임 상세에서 이긴 판과 진 판의 항목별 평균을 비교.
10. **차례 순서·인원수별 승률 (v0.3)**: 기록에 내 차례 순서(선, 2번째…)를 남기고, 전체·게임별로 순서별·인원수별 승률.
11. **점수 추세·전체 기록 찾기 (v0.3)**: 게임 상세에 최근 15판 내 점수 막대. 홈 "전체 기록"에서 메모·전략·이름 검색, 게임·승패·함께한 사람으로 거르기와 그 조건의 승률.
12. **계정 연동 (v0.4)**: 직접 배포한 주소에서 구글 로그인(MeGo와 같은 Daily flow 로그인). 로그인하면 프로필과 친구 코드가 생기고, 친구 코드로 요청·수락, 기록 저장 때 서버에 자동으로 올라감(계정 친구는 참가자로 연결돼 그 친구 앱에도 뜸, 복기 메모는 각자), 다른 기기·친구 기록을 받아 옴, 클랜을 계정에 올리고 초대 코드로 가입. 미리보기 링크에서는 지금처럼 기기 저장만.
13. **이달의 게임 순위 (v0.4)**: 그 달에 내가 기록한 판 수(친구가 계정으로 공유한 판 포함)로 게임 순위, 지난달 대비 오르내림, 이달의 플레이어(나와 친구) 순위. 앱 전체 사용자 순위는 서버 집계 함수가 있어야 함(다음 후보).
14. **게임 소개·구매 링크 (v0.4)**: 게임 개요와 이달의 1위에 BGG 소개 검색, 쿠팡·네이버 검색 링크. 판매처 주소를 지어내지 않고 검색 결과로 연결.

나중에: 사진으로 점수표 읽기, 친구와 기록 공유, 게임별 맞춤 필드(예: 카탄 최장 교역로), 확장판 구분, BGG 연동.

## 2. 화면
| 화면 | 내용 |
|---|---|
| 홈 | 전체 승률, 최근 10판 승패 점, 게임별 승률 막대, 최근 기록, "기록 남기기" 버튼 |
| 게임 | 게임 이름 검색(AI) + 내 라이브러리 목록(판 수·승률) |
| 게임 상세 | 탭: 개요 / 룰 요약 / 추천 전략 / 내 기록. 이 게임 승률, 잘 통한 전략, AI 코칭 |
| 기록 남기기 | 게임 선택 → 참가자·점수·승자 → 전략 태그 → 복기 메모 |
| 통계 | 게임별·전략별 승률, 상대별 전적, 월별 판 수 |
| 친구 | 내 클랜 목록, 친구 목록(맞대결), 받은 코드 붙여넣기 |
| 친구 상세 | 나 vs 친구 맞대결, 게임별 맞대결, 함께한 판 |
| 클랜 상세 | 클랜 순위, 게임별 최강자, 최근 클랜 게임, 초대 코드 |
| 설정 (머리글 톱니) | 내 이름, AI 연결, 백업·복원 |

## 3. 데이터 구조
```js
game = {
  id, name, nameEn, oneLiner, players, playTime, weight /*1~5*/, categories: [],
  goal, turn: [], endGame, scoring: [], strategies: [{ title, desc }], mistakes: [],
  scoreFields: [], source: 'catalog' | 'ai' | 'manual', sources: [url], addedAt
}
session = {
  id, gameId, gameName, date /*YYYY-MM-DD*/, minutes,
  players: [{ name, score, isMe, winner }],
  seat /*내 차례 순서, 1=선*/, breakdown: { '항목': 점수 },
  result: 'win' | 'lose' | 'draw',   // 저장할 때 players에서 계산
  tags: [],                          // 내가 쓴 전략 (게임 추천 전략 제목 + 직접 입력)
  turning, good, bad, next, rating /*1~5*/, createdAt, updatedAt
}
friend = { id, name, aliases: [], memo, addedAt }
clan = { id, name, motto, color, members: [friendId], createdAt }
settings = { myName, geminiModel }
```
- 승리 판정: 내 행에 승자 체크 → 승, 승자가 여럿이고 나도 포함 → 무, 아니면 패.
- 전략 태그 승률 = 그 태그를 쓴 판 중 이긴 판 비율(3판 미만이면 "표본 적음" 표시).

## 4. 저장 방식
- 시제품(Claude 링크): Claude 페이지 저장소에 본인만 보이는 기록으로 저장(`data/users/<내 id>/lists/games`, `.../sessions`).
- 직접 배포할 때(GitHub Pages 등): 같은 파일이 자동으로 브라우저 저장(localStorage `gamers_secret_v1`)으로 동작.
- 정식 버전: MeGo·서재처럼 Supabase 로그인 + 테이블 `games`, `sessions`(user_id, RLS로 본인만). localStorage 자료는 첫 로그인 때 올리기.

## 5. AI 연동
- 시제품(Claude 링크 안): Claude가 웹 검색을 곁들여 답함(별도 키·비용 없음, 본인 Claude 사용량 사용).
- 직접 배포할 때: 설정에 본인 Gemini API 키를 넣으면 그 기기 브라우저에만 저장되고 Gemini(`gemini-2.5-flash`, 설정에서 변경)로 바로 호출. 본인 혼자 쓰는 동안만 권장.
- 정식 버전: 키를 페이지에 두지 않고 Supabase Edge Function이 Gemini를 대신 호출(키는 서버 비밀값). 사용자별 하루 검색 횟수 제한, 같은 게임 결과는 `game_catalog` 테이블에 캐시해 재사용.
- 응답은 JSON 한 가지 모양으로 받아 화면에 그대로 씀. 룰은 "요약"이고 틀릴 수 있다고 항상 표시, 출처 링크가 있으면 같이 보여 줌.
- AI 없이도 되도록 인기 게임 6개(카탄, 스플렌더, 윙스팬, 테라포밍 마스, 티켓 투 라이드, 아그리콜라)는 앱에 기본 정보가 들어 있음.

## 6. 친구·클랜 정식 버전 (계정 + 서버)
지금 시제품의 친구·클랜은 각자 기기에만 있고, 친구와는 코드로 기록을 주고받습니다. 자동 연동은 Supabase로 합니다.
- **계정**: Supabase Auth(구글 로그인). `profiles(id, nickname, friend_code, avatar_color)` — friend_code는 `GS-7K2Q` 같은 짧은 코드.
- **친구**: `friendships(requester, addressee, status: pending|accepted)`. 친구 코드나 초대 링크로 요청 → 수락하면 친구. 지금의 "이름으로 만든 친구"는 계정 친구와 연결(link)하는 버튼 제공.
- **같이 한 판 자동 공유**: `sessions(id, game_id, date, minutes, created_by)` + `session_players(session_id, seat, name, score, winner, user_id null 가능)`. 참가자에 친구 계정을 고르면 그 친구 기록에도 바로 뜸. 복기 메모·전략 태그는 `session_notes(session_id, user_id, tags, turning, good, bad, next, rating)`로 각자 따로, 본인만 읽기.
- **클랜**: `clans(id, name, motto, color, owner)`, `clan_members(clan_id, user_id, role: owner|admin|member, joined_at)`, 초대 코드 `clan_invites(code, clan_id, expires_at)`. 클랜 순위·게임별 최강자는 DB 뷰로 계산.
- **권한(RLS)**: 세션은 만든 사람과 참가자로 연결된 사람만 읽기, 점수 수정은 만든 사람만(참가자는 "이의 제기"). 클랜 통계는 멤버만. 메모는 본인만.
- **옮기기**: 첫 로그인 때 이 기기 기록·친구·클랜을 올리고, 이름으로 만든 친구는 나중에 계정과 연결.
- **준비된 SQL**: `supabase/001_gamers_secret.sql` (테이블 10개 gs_*, 권한 확인 함수는 API에 안 드러나는 gs_private 스키마, 친구 코드 찾기 `gs_find_by_code`, 초대 코드 가입 `gs_join_clan`). 로컬 Postgres에서 권한 테스트 통과: 친구는 같이 한 판을 보지만 고칠 수 없음, 남의 메모는 안 보임, 친구가 아닌 사람은 참가자로 연결 불가, 모르는 사람에게는 아무것도 안 보임, 초대 코드로만 클랜 가입.
- **만들 곳**: Supabase 무료 요금제는 활성 프로젝트 2개까지이고 이미 SeoJae, Daily flow 2개가 있음. 그래서 새 프로젝트 대신 Daily flow(MeGo) 프로젝트에 gs_ 테이블을 더하는 안을 추천(로그인 공유, MeGo 테이블은 건드리지 않음). 2027-01-01 명규님 확인 후 Daily flow에 적용 완료(마이그레이션 gamers_secret_init). v0.4에서 앱에 로그인·동기화를 붙임. 배포 주소가 정해지면 Supabase 로그인 설정의 Redirect URLs에 그 주소를 더해야 구글 로그인 후 이 앱으로 돌아옴(명규님 확인 후).

## 7. 배포 준비 (2027-01-01)
- MeGo는 공개 저장소 + GitHub Pages(https://paulkim910728.github.io/TODO/)로 배포 중이고, 같은 Daily flow 로그인을 씀.
- 안 1) 저장소를 공개로 바꾸고 GitHub Pages(무료): 주소 https://paulkim910728.github.io/gamers-secret/ . 저장소에는 공개용 Supabase 키만 있고 비밀값 없음(확인함). 비공개 저장소의 Pages는 GitHub 유료 플랜이 필요.
- 안 2) 저장소는 비공개로 두고 Vercel 무료 플랜: Vercel 계정 연결이 필요하고 주소는 Vercel이 정함.
- 어느 쪽이든 명규님이 Supabase 대시보드 > Authentication > URL Configuration > Redirect URLs에 배포 주소를 추가해야 구글 로그인 후 이 앱으로 돌아옴(연결된 도구로는 이 설정을 바꿀 수 없음).
- 배포할 때 홈 화면 추가용 manifest·아이콘도 함께 넣기.

## 8. 다음 단계
1. 시제품으로 실제 게임 몇 판 기록해 보고 필드 더하기/빼기
2. GitHub 저장소 만들기(예: paulkim910728/gamers-secret) → GitHub Pages
3. Supabase 테이블 + Edge Function(Gemini 프록시)
4. PWA(홈 화면 추가, 오프라인)
