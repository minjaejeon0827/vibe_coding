/**
 * 2단계 테스트: node --test tests/score.test.js
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { ScoreManager, QuestionTimer, buildResult } = require("../js/score.js");
const { CATEGORIES, getQuestionsByCategory } = require("../js/questions.js");

// ───────── 점수 계산 ─────────
test("오답은 0점", () => {
  const sm = new ScoreManager();
  assert.equal(sm.calculateScore(false, 1, 0, false), 0);
});

test("정답 기본/시간/노힌트 보너스", () => {
  const sm = new ScoreManager();
  assert.equal(sm.calculateScore(true, 5, 1, false), 15);   // 10 + 3 + 2
  assert.equal(sm.calculateScore(true, 5, 1, true), 13);    // 10 + 3
  assert.equal(sm.calculateScore(true, 12, 1, false), 12);  // 10 + 2
  assert.equal(sm.calculateScore(true, 12, 1, true), 10);   // 10
  assert.equal(sm.calculateScore(true, 10, 1, true), 10);   // 정확히 10초는 보너스 없음 (< 10)
  assert.equal(sm.calculateScore(true, 9.99, 1, true), 13);
});

test("연속 정답 콤보 보너스 단계", () => {
  const sm = new ScoreManager();
  const cases = [[1, 0], [2, 0], [3, 2], [4, 2], [5, 5], [9, 5], [10, 10], [25, 10]];
  for (const [n, bonus] of cases) assert.equal(sm.getConsecutiveBonus(n), bonus, `${n}연속`);
});

test("record()가 연속 정답·총점을 누적하고 오답에서 끊김", () => {
  const sm = new ScoreManager();
  // 정답 3연속(느리게, 힌트 사용) → 10, 10, 10+2
  sm.record(true, 20, true);
  sm.record(true, 20, true);
  const third = sm.record(true, 20, true);
  assert.equal(third.combo, 2);
  assert.equal(third.streak, 3);
  assert.equal(sm.totalScore, 32);

  sm.record(false, 3, false);
  assert.equal(sm.streak, 0);
  assert.equal(sm.longestStreak, 3);

  const next = sm.record(true, 3, false); // 10 + 3 + 2, 콤보 없음
  assert.equal(next.total, 15);
  assert.equal(sm.totalScore, 47);
});

// ───────── 타이머 ─────────
function fakeClock() {
  let t = 0;
  return {
    now: () => t,
    advance: (ms) => { t += ms; },
    setIntervalFn: () => 1,
    clearIntervalFn: () => {},
  };
}

test("타이머 경과 시간과 일시정지 제외", () => {
  const c = fakeClock();
  const timer = new QuestionTimer(c);
  timer.start();
  c.advance(3000);
  timer.pause();
  c.advance(60000); // 일시정지 중 시간은 무시
  assert.equal(timer.elapsed(), 3);
  timer.resume();
  c.advance(1500);
  assert.equal(timer.stop(), 4.5);
  c.advance(5000);
  assert.equal(timer.elapsed(), 4.5); // 정지 후 변하지 않음
});

test("제한 시간 타이머: 남은 시간과 만료 콜백", () => {
  const c = fakeClock();
  let expired = 0;
  const timer = new QuestionTimer({ ...c, limit: 15, onExpire: () => expired++ });
  timer.start();
  c.advance(10000);
  timer.tick();
  assert.equal(timer.remaining(), 5);
  assert.equal(expired, 0);

  c.advance(5200);
  timer.tick();
  assert.equal(expired, 1);
  assert.equal(timer.elapsed(), 15); // 제한 시간으로 고정
  assert.equal(timer.remaining(), 0);

  timer.tick(); // 이미 멈췄으므로 다시 호출되지 않음
  assert.equal(expired, 1);
});

test("일시정지 중에는 만료되지 않음", () => {
  const c = fakeClock();
  let expired = 0;
  const timer = new QuestionTimer({ ...c, limit: 15, onExpire: () => expired++ });
  timer.start();
  c.advance(14000);
  timer.pause();
  c.advance(30000);
  timer.tick();
  assert.equal(expired, 0);
  assert.equal(timer.remaining(), 1);
});

// ───────── 결과 분석 ─────────
test("buildResult 집계", () => {
  const records = [
    { category: "한국사", isCorrect: true, timeSpent: 4, hintUsed: false, points: 15 },
    { category: "한국사", isCorrect: true, timeSpent: 6, hintUsed: true, points: 13 },
    { category: "과학", isCorrect: false, timeSpent: 15, hintUsed: false, timedOut: true, points: 0 },
    { category: "과학", isCorrect: true, timeSpent: 12, hintUsed: false, points: 12 },
    { category: "과학", isCorrect: true, timeSpent: 3, hintUsed: false, points: 15 },
    { category: "과학", isCorrect: true, timeSpent: 2, hintUsed: false, points: 17 },
  ];
  const r = buildResult(records, CATEGORIES);
  assert.equal(r.totalScore, 72);
  assert.equal(r.correctAnswers, 5);
  assert.equal(r.totalQuestions, 6);
  assert.equal(r.accuracy, 83);
  assert.deepEqual(r.categoryStats, {
    한국사: { correct: 2, total: 2 },
    과학: { correct: 3, total: 4 },
  });
  assert.deepEqual(Object.keys(r.categoryStats), ["한국사", "과학"]); // CATEGORIES 순서
  assert.equal(r.averageResponseTime, 7);
  assert.equal(r.longestStreak, 3);
  assert.equal(r.hintsUsed, 1);
  assert.equal(r.timeouts, 1);
});

test("buildResult 빈 기록", () => {
  const r = buildResult([], CATEGORIES);
  assert.equal(r.accuracy, 0);
  assert.equal(r.averageResponseTime, 0);
  assert.deepEqual(r.categoryStats, {});
});

test("ScoreManager 누적 총점 == buildResult 총점", () => {
  const sm = new ScoreManager();
  const records = [];
  const seq = [true, true, true, true, true, false, true, true, true];
  seq.forEach((ok, i) => {
    const time = i * 2;
    const hint = i % 4 === 0;
    const { total } = sm.record(ok, time, hint);
    records.push({ category: "지리", isCorrect: ok, timeSpent: time, hintUsed: hint, points: total });
  });
  const r = buildResult(records);
  assert.equal(r.totalScore, sm.totalScore);
  assert.equal(r.longestStreak, sm.longestStreak);
});

// ───────── 게임 모드 문제 수 ─────────
test("모드별 문제 풀이 충분한지", () => {
  assert.equal(getQuestionsByCategory("전체").length, 40); // 전체 도전
  for (const c of CATEGORIES) assert.equal(getQuestionsByCategory(c).length, 10); // 카테고리
  assert.ok(getQuestionsByCategory("전체").length >= 20); // 스피드
});
