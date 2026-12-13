/**
 * 퀴즈 게임 진행 로직 (2단계: 게임 모드 · 점수 · 힌트 · 타이머 · 일시정지)
 *
 * 상태 관리: 하나의 state 객체에 게임 상태를 모아두고,
 * 함수들은 state를 갱신한 뒤 화면(DOM)에 반영한다.
 */

// ───────── 설정 ─────────
const GAME_MODES = {
  full: { label: "전체 도전", desc: "4개 분야 40문제", questions: 40, timeLimit: null },
  category: { label: "카테고리 도전", desc: "한 분야 10문제", questions: 10, timeLimit: null },
  speed: { label: "스피드 퀴즈", desc: "랜덤 20문제 · 문제당 15초", questions: 20, timeLimit: 15 },
};
const HINTS_PER_GAME = 3;
const DIFFICULTY_LABEL = { easy: "쉬움", medium: "보통", hard: "어려움" };

// ───────── 상태 ─────────
const state = {
  mode: "full",
  selectedCategory: CATEGORIES[0],
  questions: [],
  currentIndex: 0,
  answered: false,
  paused: false,
  hintsLeft: HINTS_PER_GAME,
  hintUsedThisQuestion: false,
  eliminated: new Set(), // 힌트로 제거된 선택지 인덱스
  records: [],           // { questionId, category, selected, isCorrect, timeSpent, hintUsed, timedOut, points }
};

const scoreManager = new ScoreManager();
const timer = new QuestionTimer({
  onTick: renderTimer,
  onExpire: () => handleAnswer(null),
});

// ───────── DOM 참조 ─────────
const $ = (id) => document.getElementById(id);
const dom = {
  screens: { start: $("start-screen"), quiz: $("quiz-screen"), result: $("result-screen") },
  modeList: $("mode-list"),
  categorySelect: $("category-select"),
  categoryList: $("category-list"),
  startBtn: $("start-btn"),
  modeBadge: $("mode-badge"),
  categoryBadge: $("category-badge"),
  difficultyBadge: $("difficulty-badge"),
  progressText: $("progress-text"),
  progressFill: $("progress-fill"),
  scoreLive: $("score-live"),
  comboLive: $("combo-live"),
  timerLabel: $("timer-label"),
  timerText: $("timer-text"),
  timerBar: $("timer-bar"),
  timerFill: $("timer-fill"),
  hintBtn: $("hint-btn"),
  hintCount: $("hint-count"),
  pauseBtn: $("pause-btn"),
  pauseOverlay: $("pause-overlay"),
  resumeBtn: $("resume-btn"),
  quitBtn: $("quit-btn"),
  questionText: $("question-text"),
  options: $("options"),
  comboToast: $("combo-toast"),
  feedback: $("feedback"),
  feedbackTitle: $("feedback-title"),
  feedbackPoints: $("feedback-points"),
  feedbackExplanation: $("feedback-explanation"),
  nextBtn: $("next-btn"),
  resultMode: $("result-mode"),
  resultScore: $("result-score"),
  resultTotal: $("result-total"),
  resultCorrect: $("result-correct"),
  resultMessage: $("result-message"),
  statAccuracy: $("stat-accuracy"),
  statAvgTime: $("stat-avg-time"),
  statStreak: $("stat-streak"),
  statHints: $("stat-hints"),
  categoryStats: $("category-stats"),
  restartBtn: $("restart-btn"),
  homeBtn: $("home-btn"),
};

// ───────── 유틸 ─────────
function showScreen(name) {
  Object.entries(dom.screens).forEach(([key, el]) => el.classList.toggle("active", key === name));
}

function currentQuestion() {
  return state.questions[state.currentIndex];
}

function modeConfig() {
  return GAME_MODES[state.mode];
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 모드에 맞는 출제 문제 목록 */
function buildQuestionSet() {
  const cfg = modeConfig();
  if (state.mode === "category") {
    return getQuestionsByCategory(state.selectedCategory).slice(0, cfg.questions);
  }
  if (state.mode === "speed") {
    return shuffle(getQuestionsByCategory("전체")).slice(0, cfg.questions);
  }
  return getQuestionsByCategory("전체").slice(0, cfg.questions);
}

// ───────── 시작 화면 ─────────
function renderModeList() {
  dom.modeList.innerHTML = "";
  Object.entries(GAME_MODES).forEach(([key, cfg]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mode-btn";
    btn.classList.toggle("selected", key === state.mode);

    const title = document.createElement("strong");
    title.textContent = cfg.label;
    const desc = document.createElement("small");
    desc.textContent = cfg.desc;
    btn.append(title, desc);

    btn.addEventListener("click", () => {
      state.mode = key;
      renderStartScreen();
    });
    dom.modeList.appendChild(btn);
  });
}

function renderCategoryList() {
  dom.categoryList.innerHTML = "";
  CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "category-btn";
    btn.classList.toggle("selected", cat === state.selectedCategory);
    btn.textContent = cat;

    const small = document.createElement("small");
    small.textContent = `${getQuestionsByCategory(cat).length}문제`;
    btn.appendChild(small);

    btn.addEventListener("click", () => {
      state.selectedCategory = cat;
      renderCategoryList();
    });
    dom.categoryList.appendChild(btn);
  });
}

function renderStartScreen() {
  renderModeList();
  renderCategoryList();
  dom.categorySelect.classList.toggle("hidden", state.mode !== "category");
}

// ───────── 게임 진행 ─────────

/** 게임 초기화: 상태를 리셋하고 첫 문제를 표시 */
function initGame() {
  const cfg = modeConfig();
  state.questions = buildQuestionSet();
  state.currentIndex = 0;
  state.answered = false;
  state.paused = false;
  state.hintsLeft = HINTS_PER_GAME;
  state.records = [];
  scoreManager.reset();

  timer.limit = cfg.timeLimit;
  dom.timerLabel.textContent = cfg.timeLimit ? "남은 시간" : "시간";
  dom.timerBar.classList.toggle("hidden", !cfg.timeLimit);
  dom.modeBadge.textContent = cfg.label;
  dom.pauseOverlay.classList.add("hidden");
  renderHud();

  showScreen("quiz");
  loadQuestion();
}

/** 현재 인덱스의 문제를 화면에 표시하고 타이머 시작 */
function loadQuestion() {
  const q = currentQuestion();
  const total = state.questions.length;
  state.answered = false;
  state.hintUsedThisQuestion = false;
  state.eliminated = new Set();

  dom.progressText.textContent = `${state.currentIndex + 1} / ${total}`;
  dom.progressFill.style.width = `${(state.currentIndex / total) * 100}%`;
  dom.categoryBadge.textContent = q.category;
  dom.difficultyBadge.textContent = DIFFICULTY_LABEL[q.difficulty] || q.difficulty;

  dom.questionText.textContent = q.question;
  dom.options.innerHTML = "";
  q.options.forEach((text, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";

    const num = document.createElement("span");
    num.className = "option-num";
    num.textContent = String(i + 1);
    const label = document.createElement("span");
    label.textContent = text;

    btn.append(num, label);
    btn.addEventListener("click", () => handleAnswer(i));
    dom.options.appendChild(btn);
  });

  dom.feedback.classList.add("hidden");
  dom.feedback.classList.remove("is-correct", "is-wrong");
  renderHud();
  timer.start();
}

/**
 * 답변 처리
 * @param {number|null} selectedIndex - null이면 시간 초과
 */
function handleAnswer(selectedIndex) {
  if (state.answered || state.paused) return;
  if (selectedIndex != null && state.eliminated.has(selectedIndex)) return;
  state.answered = true;

  const timedOut = selectedIndex == null;
  const timeSpent = timer.stop();
  const q = currentQuestion();
  const isCorrect = selectedIndex === q.correctAnswer;
  const result = scoreManager.record(isCorrect, timeSpent, state.hintUsedThisQuestion);

  state.records.push({
    questionId: q.id,
    category: q.category,
    selected: selectedIndex,
    isCorrect,
    timeSpent,
    hintUsed: state.hintUsedThisQuestion,
    timedOut,
    points: result.total,
  });

  renderHud();
  showFeedback(selectedIndex, isCorrect, timedOut, timeSpent, result);
}

/** 정답/오답 피드백 표시 */
function showFeedback(selectedIndex, isCorrect, timedOut, timeSpent, result) {
  const q = currentQuestion();
  dom.options.querySelectorAll(".option-btn").forEach((btn, i) => {
    btn.disabled = true;
    if (i === q.correctAnswer) btn.classList.add("correct");
    else if (i === selectedIndex) btn.classList.add("wrong");
    else btn.classList.add("dimmed");
  });

  dom.feedback.classList.remove("hidden");
  dom.feedback.classList.add(isCorrect ? "is-correct" : "is-wrong");
  const answerText = q.options[q.correctAnswer];
  dom.feedbackTitle.textContent = isCorrect
    ? "⭕ 정답입니다!"
    : timedOut
      ? `⏰ 시간 초과! 정답: ${answerText}`
      : `❌ 오답입니다. 정답: ${answerText}`;

  if (isCorrect) {
    const parts = [`기본 +${result.base}`];
    if (result.time) parts.push(`스피드 +${result.time}`);
    if (result.noHint) parts.push(`노힌트 +${result.noHint}`);
    if (result.combo) parts.push(`${result.streak}콤보 +${result.combo}`);
    dom.feedbackPoints.textContent = `+${result.total}점 (${parts.join(" · ")}) · ${timeSpent.toFixed(1)}초`;
  } else {
    dom.feedbackPoints.textContent = `+0점 · ${timeSpent.toFixed(1)}초`;
  }
  dom.feedbackExplanation.textContent = q.explanation;

  if (result.combo) showComboToast(result.streak);

  const isLast = state.currentIndex === state.questions.length - 1;
  dom.nextBtn.textContent = isLast ? "결과 보기" : "다음 문제";
  dom.progressFill.style.width = `${((state.currentIndex + 1) / state.questions.length) * 100}%`;
  dom.nextBtn.focus();
}

function showComboToast(streak) {
  dom.comboToast.textContent = `🔥 ${streak}연속 정답!`;
  dom.comboToast.classList.remove("hidden");
  // 애니메이션 재시작
  dom.comboToast.style.animation = "none";
  void dom.comboToast.offsetWidth;
  dom.comboToast.style.animation = "";
  clearTimeout(showComboToast.t);
  showComboToast.t = setTimeout(() => dom.comboToast.classList.add("hidden"), 1600);
}

/** 다음 문제로 이동 (마지막 문제면 게임 종료) */
function nextQuestion() {
  if (!state.answered || state.paused) return;
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex++;
    loadQuestion();
  } else {
    endGame();
  }
}

// ───────── 힌트 · 일시정지 ─────────

/** 힌트: 오답 2개를 무작위로 제거 (문제당 1회, 게임당 3회) */
function useHint() {
  if (state.answered || state.paused || state.hintUsedThisQuestion || state.hintsLeft <= 0) return;
  const q = currentQuestion();
  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correctAnswer);
  shuffle(wrong).slice(0, 2).forEach((i) => state.eliminated.add(i));

  state.hintsLeft--;
  state.hintUsedThisQuestion = true;

  dom.options.querySelectorAll(".option-btn").forEach((btn, i) => {
    if (state.eliminated.has(i)) {
      btn.disabled = true;
      btn.classList.add("eliminated");
    }
  });
  renderHud();
}

function pauseGame() {
  if (state.paused || !dom.screens.quiz.classList.contains("active")) return;
  state.paused = true;
  timer.pause();
  dom.pauseOverlay.classList.remove("hidden");
  renderHud();
  dom.resumeBtn.focus();
}

function resumeGame() {
  if (!state.paused) return;
  state.paused = false;
  timer.resume();
  dom.pauseOverlay.classList.add("hidden");
  renderHud();
}

function quitGame() {
  timer.stop();
  state.paused = false;
  dom.pauseOverlay.classList.add("hidden");
  renderStartScreen();
  showScreen("start");
}

// ───────── HUD 렌더링 ─────────
function renderHud() {
  dom.scoreLive.textContent = String(scoreManager.totalScore);
  dom.comboLive.textContent = String(scoreManager.streak);
  dom.hintCount.textContent = String(state.hintsLeft);
  dom.hintBtn.disabled =
    state.answered || state.paused || state.hintUsedThisQuestion || state.hintsLeft <= 0;
  dom.pauseBtn.disabled = state.paused;
  renderTimer(timer);
}

function renderTimer(t) {
  const remaining = t.remaining();
  if (remaining == null) {
    dom.timerText.textContent = `${t.elapsed().toFixed(1)}초`;
    return;
  }
  dom.timerText.textContent = `${remaining.toFixed(1)}초`;
  const ratio = remaining / t.limit;
  dom.timerFill.style.width = `${ratio * 100}%`;
  dom.timerFill.classList.toggle("warning", ratio <= 0.34);
  dom.timerText.classList.toggle("warning", ratio <= 0.34);
}

// ───────── 결과 화면 ─────────
function endGame() {
  const result = buildResult(state.records, CATEGORIES);
  const cfg = modeConfig();

  dom.resultMode.textContent =
    state.mode === "category" ? `${cfg.label} · ${state.selectedCategory}` : cfg.label;
  dom.resultScore.textContent = String(result.totalScore);
  dom.resultTotal.textContent = String(result.totalQuestions);
  dom.resultCorrect.textContent = String(result.correctAnswers);
  dom.statAccuracy.textContent = `${result.accuracy}%`;
  dom.statAvgTime.textContent = `${result.averageResponseTime}초`;
  dom.statStreak.textContent = `${result.longestStreak}연속`;
  dom.statHints.textContent = `${result.hintsUsed}회`;

  const acc = result.accuracy;
  let message;
  if (acc === 100) message = "완벽합니다! 상식 만렙이시네요 🎉";
  else if (acc >= 80) message = "훌륭해요! 거의 다 맞혔어요 👏";
  else if (acc >= 50) message = "좋아요! 조금만 더 공부하면 완벽해요 💪";
  else message = "아쉬워요. 다시 도전해 보세요! 📚";
  if (result.timeouts) message += ` (시간 초과 ${result.timeouts}문제)`;
  dom.resultMessage.textContent = message;

  dom.categoryStats.innerHTML = "";
  Object.entries(result.categoryStats).forEach(([cat, s]) => {
    const pct = Math.round((s.correct / s.total) * 100);
    const row = document.createElement("div");
    row.className = "cat-row";

    const name = document.createElement("span");
    name.className = "cat-name";
    name.textContent = cat;
    const bar = document.createElement("div");
    bar.className = "cat-bar";
    const fill = document.createElement("div");
    fill.className = "cat-fill";
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);
    const val = document.createElement("span");
    val.className = "cat-value";
    val.textContent = `${s.correct}/${s.total} (${pct}%)`;

    row.append(name, bar, val);
    dom.categoryStats.appendChild(row);
  });

  showScreen("result");
}

// ───────── 이벤트 바인딩 ─────────
dom.startBtn.addEventListener("click", initGame);
dom.nextBtn.addEventListener("click", nextQuestion);
dom.hintBtn.addEventListener("click", useHint);
dom.pauseBtn.addEventListener("click", pauseGame);
dom.resumeBtn.addEventListener("click", resumeGame);
dom.quitBtn.addEventListener("click", quitGame);
dom.restartBtn.addEventListener("click", initGame);
dom.homeBtn.addEventListener("click", () => {
  renderStartScreen();
  showScreen("start");
});

// 탭을 벗어나면 자동 일시정지 (답하기 전일 때만)
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !state.answered) pauseGame();
});

// 키보드: 1~4 선택, H 힌트, P/Esc 일시정지 토글, Enter 다음 문제
document.addEventListener("keydown", (e) => {
  if (!dom.screens.quiz.classList.contains("active")) return;
  const key = e.key.toLowerCase();

  if (key === "p" || key === "escape") {
    state.paused ? resumeGame() : pauseGame();
    return;
  }
  if (state.paused) return;

  const n = Number(e.key);
  if (!state.answered && n >= 1 && n <= 4) {
    handleAnswer(n - 1);
  } else if (!state.answered && (key === "h" || key === "ㅗ")) {
    useHint();
  } else if (state.answered && e.key === "Enter" && document.activeElement !== dom.nextBtn) {
    nextQuestion();
  }
});

renderStartScreen();
