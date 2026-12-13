/**
 * 2단계: 점수 시스템 · 문제별 타이머 · 결과 분석
 *
 * 브라우저에서는 전역(class/function)으로, Node(테스트)에서는 module.exports로 사용한다.
 */

// ───────── 점수 규칙 ─────────
const SCORE_RULES = {
  base: 10,          // 정답 기본 점수
  timeBonus: 3,      // 빠른 정답 보너스
  timeBonusLimit: 10, // 이 시간(초) 미만에 맞히면 시간 보너스
  noHintBonus: 2,    // 힌트 없이 맞히면 보너스
};

/** 연속 정답 콤보 보너스 (높은 단계부터 검사) */
const COMBO_TIERS = [
  { min: 10, bonus: 10 },
  { min: 5, bonus: 5 },
  { min: 3, bonus: 2 },
];

class ScoreManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.totalScore = 0;
    this.streak = 0;        // 현재 연속 정답 수
    this.longestStreak = 0; // 최장 연속 정답 수
  }

  /**
   * 연속 정답 수에 따른 보너스
   * @param {number} consecutiveCorrect - 이번 문제를 포함한 연속 정답 수
   */
  getConsecutiveBonus(consecutiveCorrect) {
    const tier = COMBO_TIERS.find((t) => consecutiveCorrect >= t.min);
    return tier ? tier.bonus : 0;
  }

  /** 점수 항목별 내역 (피드백 표시용) */
  getBreakdown(isCorrect, timeSpent, consecutiveCorrect, hintUsed) {
    const b = { base: 0, time: 0, noHint: 0, combo: 0, total: 0 };
    if (isCorrect) {
      b.base = SCORE_RULES.base;
      if (timeSpent < SCORE_RULES.timeBonusLimit) b.time = SCORE_RULES.timeBonus;
      if (!hintUsed) b.noHint = SCORE_RULES.noHintBonus;
      b.combo = this.getConsecutiveBonus(consecutiveCorrect);
    }
    b.total = b.base + b.time + b.noHint + b.combo;
    return b;
  }

  /**
   * 한 문제의 점수 계산 (상태 변경 없음)
   * @param {boolean} isCorrect
   * @param {number} timeSpent - 응답 시간(초)
   * @param {number} consecutiveCorrect - 이번 문제를 포함한 연속 정답 수
   * @param {boolean} hintUsed
   */
  calculateScore(isCorrect, timeSpent, consecutiveCorrect, hintUsed) {
    return this.getBreakdown(isCorrect, timeSpent, consecutiveCorrect, hintUsed).total;
  }

  /** 답변을 기록하고 연속 정답·총점을 갱신. 이번 문제 점수 내역을 반환 */
  record(isCorrect, timeSpent, hintUsed) {
    this.streak = isCorrect ? this.streak + 1 : 0;
    this.longestStreak = Math.max(this.longestStreak, this.streak);

    const breakdown = this.getBreakdown(isCorrect, timeSpent, this.streak, hintUsed);
    this.totalScore += breakdown.total;
    return { ...breakdown, streak: this.streak };
  }
}

// ───────── 문제별 타이머 ─────────

/**
 * 일시정지 시간을 제외하고 경과 시간을 재는 타이머.
 * limit(초)이 있으면 시간이 다 됐을 때 onExpire를 호출한다.
 * now / setIntervalFn / clearIntervalFn은 테스트에서 주입할 수 있다.
 */
class QuestionTimer {
  constructor({
    limit = null,
    onTick = () => {},
    onExpire = () => {},
    tickMs = 100,
    now = () => Date.now(),
    setIntervalFn = (fn, ms) => setInterval(fn, ms),
    clearIntervalFn = (id) => clearInterval(id),
  } = {}) {
    Object.assign(this, { limit, onTick, onExpire, tickMs, now, setIntervalFn, clearIntervalFn });
    this.accumulated = 0; // 일시정지 전까지 누적된 ms
    this.startedAt = 0;
    this.running = false;
    this.paused = false;
    this.intervalId = null;
  }

  start() {
    this.stop();
    this.accumulated = 0;
    this.startedAt = this.now();
    this.running = true;
    this.paused = false;
    this._schedule();
    this.onTick(this);
  }

  pause() {
    if (!this.running || this.paused) return;
    this.accumulated += this.now() - this.startedAt;
    this.paused = true;
    this._unschedule();
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.startedAt = this.now();
    this.paused = false;
    this._schedule();
  }

  /** 타이머를 멈추고 최종 경과 시간(초)을 반환 */
  stop() {
    if (this.running && !this.paused) {
      this.accumulated += this.now() - this.startedAt;
    }
    this.running = false;
    this.paused = false;
    this._unschedule();
    return this.accumulated / 1000;
  }

  /** 경과 시간(초) */
  elapsed() {
    const live = this.running && !this.paused ? this.now() - this.startedAt : 0;
    return (this.accumulated + live) / 1000;
  }

  /** 남은 시간(초). 제한 시간이 없으면 null */
  remaining() {
    return this.limit == null ? null : Math.max(0, this.limit - this.elapsed());
  }

  tick() {
    if (!this.running || this.paused) return;
    if (this.limit != null && this.elapsed() >= this.limit) {
      this.stop();
      this.accumulated = this.limit * 1000; // 제한 시간으로 고정
      this.onTick(this);
      this.onExpire(this);
      return;
    }
    this.onTick(this);
  }

  _schedule() {
    this._unschedule();
    this.intervalId = this.setIntervalFn(() => this.tick(), this.tickMs);
  }

  _unschedule() {
    if (this.intervalId != null) {
      this.clearIntervalFn(this.intervalId);
      this.intervalId = null;
    }
  }
}

// ───────── 결과 분석 ─────────

/**
 * 답변 기록으로 상세 결과를 만든다.
 * @param {{category: string, isCorrect: boolean, timeSpent: number, hintUsed: boolean, points: number}[]} records
 * @param {string[]} categoryOrder - 카테고리 표시 순서
 */
function buildResult(records, categoryOrder = []) {
  const totalQuestions = records.length;
  const correctAnswers = records.filter((r) => r.isCorrect).length;
  const totalScore = records.reduce((sum, r) => sum + (r.points || 0), 0);
  const totalTime = records.reduce((sum, r) => sum + r.timeSpent, 0);

  const categoryStats = {};
  categoryOrder.forEach((c) => {
    if (records.some((r) => r.category === c)) categoryStats[c] = { correct: 0, total: 0 };
  });
  records.forEach((r) => {
    const s = (categoryStats[r.category] ||= { correct: 0, total: 0 });
    s.total++;
    if (r.isCorrect) s.correct++;
  });

  let streak = 0;
  let longestStreak = 0;
  records.forEach((r) => {
    streak = r.isCorrect ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  });

  return {
    totalScore,
    correctAnswers,
    totalQuestions,
    accuracy: totalQuestions ? Math.round((correctAnswers / totalQuestions) * 100) : 0,
    categoryStats,
    averageResponseTime: totalQuestions ? Math.round((totalTime / totalQuestions) * 10) / 10 : 0,
    longestStreak,
    hintsUsed: records.filter((r) => r.hintUsed).length,
    timeouts: records.filter((r) => r.timedOut).length,
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { SCORE_RULES, COMBO_TIERS, ScoreManager, QuestionTimer, buildResult };
}
