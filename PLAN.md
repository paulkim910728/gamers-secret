# Gamer's secret 기획 (v0.1, 2027-01-01)

보드게임을 진지하게 하는 사람이 판마다 복기를 남기고, 쌓인 기록에서 승률과 잘 통한 전략을 보는 앱.
게임 이름을 검색하면 AI가 게임 정보·룰 요약·추천 전략을 정리해 준다.

## 1. 첫 버전 핵심 기능
1. **AI 게임 검색**: 게임 이름 → 한 줄 소개, 인원·시간·난이도, 목표, 한 턴에 하는 일, 게임 끝 조건, 점수 계산, 추천 전략 3~5개, 자주 하는 실수. 결과를 내 라이브러리에 저장(한 번 저장하면 다시 AI를 부르지 않음).
2. **복기 기록**: 게임, 날짜, 플레이 시간, 참가자별 점수·승자, 내가 쓴 전략(태그), 승부처, 잘한 점, 아쉬운 점, 다음에 해볼 것, 만족도.
3. **승률·전략 통계**: 전체 승률, 최근 10판, 게임별 승률, 전략 태그별 승률, 상대별 전적.
4. **AI 코칭**: 한 게임의 내 기록(전략 태그·결과·메모, 상대 이름은 빼고)을 AI에 보내 강점·약점·다음 판에 해볼 것을 받음.
5. **백업**: 전체 기록을 JSON으로 복사하고 붙여넣어 복원.

나중에: 사진으로 점수표 읽기, 친구와 기록 공유, 게임별 맞춤 필드(예: 카탄 최장 교역로), 확장판 구분, BGG 연동.

## 2. 화면
| 화면 | 내용 |
|---|---|
| 홈 | 전체 승률, 최근 10판 승패 점, 게임별 승률 막대, 최근 기록, "기록 남기기" 버튼 |
| 게임 | 게임 이름 검색(AI) + 내 라이브러리 목록(판 수·승률) |
| 게임 상세 | 탭: 개요 / 룰 요약 / 추천 전략 / 내 기록. 이 게임 승률, 잘 통한 전략, AI 코칭 |
| 기록 남기기 | 게임 선택 → 참가자·점수·승자 → 전략 태그 → 복기 메모 |
| 통계 | 게임별·전략별 승률, 상대별 전적, 월별 판 수 |
| 설정 | 내 이름, AI 연결, 백업·복원 |

## 3. 데이터 구조
```js
game = {
  id, name, nameEn, oneLiner, players, playTime, weight /*1~5*/, categories: [],
  goal, turn: [], endGame, scoring: [], strategies: [{ title, desc }], mistakes: [],
  source: 'catalog' | 'ai' | 'manual', sources: [url], addedAt
}
session = {
  id, gameId, gameName, date /*YYYY-MM-DD*/, minutes,
  players: [{ name, score, isMe, winner }],
  result: 'win' | 'lose' | 'draw',   // 저장할 때 players에서 계산
  tags: [],                          // 내가 쓴 전략 (게임 추천 전략 제목 + 직접 입력)
  turning, good, bad, next, rating /*1~5*/, createdAt, updatedAt
}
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

## 6. 다음 단계
1. 시제품으로 실제 게임 몇 판 기록해 보고 필드 더하기/빼기
2. GitHub 저장소 만들기(예: paulkim910728/gamers-secret) → GitHub Pages
3. Supabase 테이블 + Edge Function(Gemini 프록시)
4. PWA(홈 화면 추가, 오프라인)
