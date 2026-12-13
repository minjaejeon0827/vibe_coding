---
description: 퀴즈 게임 통계 관리 — 문제 풀 통계, 플레이 기록 통계, 통계 기능 점검
argument-hint: "[문제 | 기록 <gameHistory.json> [닉네임] | 점검] (생략하면 문제)"
---

퀴즈 게임의 통계를 관리해 주세요. 입력에 따라 아래 세 작업 중 하나를 합니다.

## 0. 입력 해석

입력: `$ARGUMENTS`

| 입력 | 작업 |
|---|---|
| 비어 있음 또는 `문제` | **1. 문제 풀 통계**: `questions.js`의 구성과 균형 |
| `기록 <파일 경로> [닉네임]` | **2. 플레이 기록 통계**: 브라우저에서 내보낸 게임 기록 분석 |
| `점검` | **3. 통계 기능 점검**: 앱의 통계 계산 코드와 화면 연결 확인 |

- 첫 단어는 대소문자를 구분하지 않고, `pool`은 `문제`, `history`는 `기록`, `check`는 `점검`으로 봅니다.
- 이 셋에 해당하지 않으면 아무 작업도 하지 마세요. 대신 위 표, 사용 예(`/quiz-stats`, `/quiz-stats 기록 ./gameHistory.json 민재`, `/quiz-stats 점검`), 아래 "기록 내보내기 방법"을 보여 줍니다.
- 결과 맨 위에 수행한 작업을 한 줄로 적습니다. (예: "작업: 플레이 기록 통계 — gameHistory.json, 닉네임 민재")

### 기록 내보내기 방법

플레이 기록은 브라우저 `localStorage`의 `gameHistory` 키(`records.js`의 `STORAGE_KEYS.history`)에 있어서 CLI에서 바로 읽을 수 없습니다. 사용자에게 다음 방법을 안내합니다.

1. 퀴즈 게임 페이지에서 개발자 도구(F12)의 Console을 엽니다.
2. `copy(localStorage.getItem('gameHistory'))`를 실행합니다. 기록이 클립보드에 복사됩니다.
3. 붙여 넣어 `gameHistory.json` 같은 파일로 저장한 뒤, 그 경로로 `/quiz-stats 기록 <경로>`를 실행합니다.

## 공통: 코드 읽기

스크립트가 필요하면 스크래치패드에 작성하고, 프로젝트 안에는 파일을 만들지 마세요. 통계는 **앱과 같은 코드로** 계산해야 화면과 숫자가 일치하므로, 직접 다시 구현하지 말고 프로젝트의 함수를 불러 씁니다.

```js
const vm = require('vm'), fs = require('fs'), path = require('path');
const root = process.cwd(); // 프로젝트 루트에서 실행
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'questions.js'), 'utf8') + ';this.q = quizQuestions;', ctx);
const questions = ctx.q;
const { CATEGORIES, DIFFICULTY_LABELS, gameModes } = require(path.join(root, 'game-logic.js'));
const { isValidRecord, filterRecords, computeStats, mostPlayedMode } = require(path.join(root, 'records.js'));
```

## 1. 문제 풀 통계

1. **카테고리 × 난이도** 교차표를 만듭니다. 문제 수와 합계, 전체 문제 수를 넣습니다.
2. **정답 위치 분포**: 카테고리마다 1~4번 정답 개수를 셉니다. 같은 번호가 id 오름차순으로 **3번 이상 연속**되는 구간도 찾습니다.
3. **출제 가능 여부**: `game-logic.js`의 `gameModes`와 `pickQuestions` 규칙에 맞춰 확인합니다.
   - 카테고리 도전은 10문제, 전체 도전은 카테고리당 10문제, 스피드 퀴즈는 카테고리당 5문제를 출제합니다.
   - 이 기준으로 카테고리 × 난이도마다 **선택한 난이도만으로 채울 수 있는지**, 아니면 가까운 난이도로 채워지는지(부족한 수)를 표로 보여 줍니다.
4. **균형 기준**과 비교해 부족한 점을 찾습니다.
   - 카테고리당 20문제 이상
   - 난이도별로 카테고리 문제의 20% 이상
   - 정답 위치는 번호별 40% 미만이고, 같은 번호가 3번 연속되지 않을 것
5. 부족한 부분은 채우는 방법을 구체적으로 제안합니다. (예: "`/quiz-add 과학 hard` 3회 실행 시 과학 어려움만으로 10문제 출제 가능")

## 2. 플레이 기록 통계

1. 파일을 읽어 JSON 배열인지 확인합니다.
   - 파일이 없거나 JSON이 깨졌으면 작업을 멈추고 이유와 "기록 내보내기 방법"을 안내합니다.
   - `isValidRecord`를 통과하지 못한 항목은 개수와 이유(필드 누락, 잘못된 timestamp 등)를 따로 보고하고 통계에서 뺍니다.
2. **전체 요약**: 총 게임 수, 플레이어 수, 기간(가장 이른·늦은 `timestamp`), 모드별·난이도별 게임 수.
3. **플레이어별 표**: `닉네임 | 게임 수 | 최고 점수 | 누적 정답률 | 최장 연속 정답 | 마지막 플레이`. 이 값들은 `computeStats(history, { playerName, categories: CATEGORIES })`로 계산합니다.
4. 닉네임을 주면 그 플레이어만 자세히 봅니다. 앱의 "📊 내 기록" 화면과 같은 기준입니다.
   - KPI: 플레이 횟수, 최고 점수, 누적 정답률, 최장 연속 정답
   - 카테고리별 정답률: 가장 약한 카테고리와 강한 카테고리
   - 모드별 최고 점수와 게임 수
   - **성장 추이**: `mostPlayedMode`로 고른 모드의 회차별 점수를 표로 보여 줍니다. 처음 3판 평균과 최근 3판 평균을 비교해 상승·유지·하락을 한 줄로 적습니다. 게임이 6판 미만이면 "판단하기에 기록이 적음"이라고 적습니다.
   - 닉네임이 기록에 없으면 기록에 있는 닉네임 목록을 보여 줍니다.
5. **해석 한두 줄**: 약한 카테고리에 맞는 연습 방법을 제안합니다. (예: 카테고리 도전 모드 + 쉬움 난이도로 시작)

## 3. 통계 기능 점검

1. `node --test tests/`를 실행해 통계·기록 관련 테스트가 통과하는지 확인합니다.
2. 아래 항목을 코드에서 직접 확인합니다.
   - `buildResults`(`game-logic.js`)의 정답률, 평균 응답 시간, `totalTime`, `categoryStats` 계산이 맞는가
   - `computeStats`(`records.js`)가 빈 기록(0판)에서 `null`을 돌려주고 `-Infinity`나 `NaN`이 나오지 않는가
   - `script.js`의 `endGame`이 `saveGameResult`에 `playerName`, `mode`, `category`, `difficulty`를 모두 넘기는가
   - 대시보드(`renderDashboard`)와 시작 화면 요약(`updatePlayerSummary`)이 `computeStats`의 값을 그대로 보여 주는가
3. 테스트에 없는 경계 사례는 스크래치패드 스크립트로 확인합니다. 결과에는 기대값과 실제값을 함께 적습니다.
   - 기록 0개
   - 한 판만 있는 기록
   - `categoryStats`가 비어 있는 기록
   - 문제 수가 0인 카테고리
4. 문제를 찾으면 원인(파일:줄)과 수정안을 제시합니다.

## 출력 형식

- 맨 위: 수행한 작업 한 줄
- 각 작업의 표와 분석 (위 순서대로)
- 마지막 줄 요약
  - 문제: "전체 N문제 · 카테고리별 최소 a문제 · 부족 항목 b개"
  - 기록: "게임 N판 · 플레이어 M명 · 유효하지 않은 기록 k개"
  - 점검: "테스트 통과 a/b · 발견한 문제 c개"

## 주의

- 파일은 수정하지 마세요. 사용자가 넘겨준 기록 파일과 프로젝트 파일 모두 읽기만 합니다.
- 기록 파일의 닉네임은 개인정보일 수 있습니다. 결과는 이 대화에서만 보여 주고, 외부 서비스로 보내지 마세요.
- 점검에서 고칠 곳을 찾으면 마지막에 "수정할까요?"라고 묻습니다. 사용자가 승인한 경우에만 고치고, 고친 뒤 `node --test tests/`로 다시 확인합니다.
