// UI 제어 — 로직은 game-logic.js (ScoreManager, GameTimer, pickQuestions, buildResults)
//            기록·순위·통계는 records.js (LocalDataManager, buildLeaderboard, computeStats)

const scoreManager = new ScoreManager();
const timer = new GameTimer();
const dataManager = new LocalDataManager();
let settings = dataManager.getSettings();

const REVEAL_DELAY_MS = 1000; // 정답 표시 후 피드백 모달까지 대기
const TICK_MS = 100;

let activeQuestions = [];
let gameState = null;
let tickHandle = null;
let revealHandle = null;
let lastRecord = null;   // 방금 끝난 게임의 저장 기록 (공유·순위 화면용)
let lastRank = null;

// DOM 요소들
const $ = id => document.getElementById(id);
const app = $('app');
const startScreen = $('startScreen');
const quizScreen = $('quizScreen');
const resultScreen = $('resultScreen');
const leaderboardScreen = $('leaderboardScreen');
const dashboardScreen = $('dashboardScreen');
const SCREENS = [startScreen, quizScreen, resultScreen, leaderboardScreen, dashboardScreen];
const categoryPicker = $('categoryPicker');
const feedbackModal = $('feedbackModal');
const pauseOverlay = $('pauseOverlay');
const hintBtn = $('hintBtn');
const pauseBtn = $('pauseBtn');

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ===== 공통 유틸 =====

function currentPlayer() {
    return normalizeName(settings.playerName);
}

function modeTitle(mode, category) {
    const label = gameModes[mode].label;
    return category ? `${label} · ${category}` : label;
}

function formatDateTime(iso) {
    const d = new Date(iso);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

let toastHandle = null;
function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastHandle);
    toastHandle = setTimeout(() => toast.classList.remove('show'), 2400);
}

function announce(message) {
    const sr = $('srStatus');
    sr.textContent = '';
    // 같은 문장도 다시 읽히도록 비운 뒤 채움
    requestAnimationFrame(() => { sr.textContent = message; });
}

// 화면 전환 + 포커스 이동 (키보드·화면 낭독기 사용자를 위해 새 화면 제목으로)
function showScreen(screen) {
    SCREENS.forEach(s => s.classList.toggle('active', s === screen));
    app.classList.toggle('in-quiz', screen === quizScreen);
    const heading = screen.querySelector('[tabindex="-1"]');
    if (heading && screen !== quizScreen && screen !== startScreen) heading.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

// ===== 효과음 (Web Audio, 기본 꺼짐) =====

const sound = (() => {
    let ctx = null;
    const tones = {
        correct: [[660, 0, 0.09], [880, 0.09, 0.14]],
        incorrect: [[220, 0, 0.18], [180, 0.12, 0.22]],
        timeout: [[300, 0, 0.12], [300, 0.18, 0.12]],
        finish: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.22]],
        click: [[520, 0, 0.04]]
    };
    function play(name) {
        if (!settings.sound) return;
        try {
            ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
            if (ctx.state === 'suspended') ctx.resume();
            const now = ctx.currentTime;
            for (const [freq, start, dur] of tones[name] || []) {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = name === 'incorrect' ? 'sawtooth' : 'sine';
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.0001, now + start);
                gain.gain.exponentialRampToValueAtTime(0.12, now + start + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
                osc.connect(gain).connect(ctx.destination);
                osc.start(now + start);
                osc.stop(now + start + dur + 0.02);
            }
        } catch (e) { /* 오디오를 지원하지 않으면 조용히 무시 */ }
    }
    return { play };
})();

// ===== 설정: 닉네임 · 난이도 · 테마 · 소리 =====

function effectiveTheme() {
    if (settings.theme) return settings.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme() {
    if (settings.theme) document.documentElement.dataset.theme = settings.theme;
    else delete document.documentElement.dataset.theme;
    const dark = effectiveTheme() === 'dark';
    const btn = $('themeToggle');
    btn.setAttribute('aria-pressed', String(dark));
    btn.firstChild.textContent = dark ? '☀️' : '🌙';
    btn.title = dark ? '라이트 모드로 전환' : '다크모드로 전환';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#1c1e2b' : '#667eea';
    // 차트 색이 테마를 따르므로 보이는 대시보드는 다시 그림
    if (dashboardScreen.classList.contains('active')) renderDashboard();
}

function applySound() {
    const btn = $('soundToggle');
    btn.setAttribute('aria-pressed', String(settings.sound));
    btn.firstChild.textContent = settings.sound ? '🔊' : '🔇';
    btn.title = settings.sound ? '효과음 끄기' : '효과음 켜기';
}

function updateSettings(patch) {
    settings = dataManager.saveSettings(patch);
}

function initSettings() {
    $('playerName').value = settings.playerName;
    const radio = document.querySelector(`input[name="difficulty"][value="${settings.difficulty}"]`);
    if (radio) radio.checked = true;
    applyTheme();
    applySound();
    updatePlayerSummary();
    if (!dataManager.persistent) {
        $('storageNote').textContent = '⚠️ 이 브라우저에서는 저장소를 사용할 수 없어 새로고침하면 기록이 사라집니다.';
    }
}

function updatePlayerSummary() {
    const name = currentPlayer();
    const stats = computeStats(dataManager.getGameHistory(), { playerName: name });
    $('playerSummary').textContent = stats.plays
        ? `${name} 님 · ${stats.plays}판 플레이 · 최고 ${stats.bestScore}점 · 누적 정답률 ${stats.accuracy}%`
        : `${name} 님, 첫 게임을 시작해 보세요!`;
}

// ===== 게임 진행 =====

function newGameState(mode, category) {
    return {
        mode,
        category,
        difficulty: settings.difficulty,
        playerName: currentPlayer(),
        timeLimit: gameModes[mode].timeLimit,
        currentQuestionIndex: 0,
        score: 0,
        streak: 0,
        hintsLeft: HINTS_PER_GAME,
        hintUsedThisQuestion: false,
        removedOptions: [],
        answers: [],
        phase: 'question', // question | revealing | feedback
        paused: false
    };
}

// 게임 시작
function startGame(mode, category = null) {
    activeQuestions = pickQuestions(quizQuestions, mode, category, Math.random, settings.difficulty);
    gameState = newGameState(mode, category);

    closeDialog(feedbackModal);
    closeDialog(pauseOverlay);
    $('timeBar').classList.toggle('hidden', !gameState.timeLimit);
    $('progressBar').setAttribute('aria-valuemax', String(activeQuestions.length));
    showScreen(quizScreen);
    loadQuestion();
}

// 문제 로드 및 표시
function loadQuestion() {
    const question = activeQuestions[gameState.currentQuestionIndex];

    gameState.phase = 'question';
    gameState.hintUsedThisQuestion = false;
    gameState.removedOptions = [];

    updateProgress();
    $('categoryBadge').textContent = question.category;
    const diffBadge = $('difficultyBadge');
    diffBadge.textContent = DIFFICULTY_LABELS[question.difficulty];
    diffBadge.dataset.level = question.difficulty;
    const questionText = $('questionText');
    questionText.textContent = question.question;

    const optionsContainer = $('optionsContainer');
    optionsContainer.innerHTML = '';
    question.options.forEach((option, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'option-btn';
        button.style.setProperty('--i', index);
        button.setAttribute('aria-keyshortcuts', String(index + 1));
        const key = el('span', 'option-key', String(index + 1));
        key.setAttribute('aria-hidden', 'true');
        button.appendChild(key);
        button.appendChild(el('span', 'option-text', option));
        button.onclick = () => handleAnswer(index);
        optionsContainer.appendChild(button);
    });

    updateToolbar();
    // 새 문제로 포커스 이동 → 화면 낭독기가 문제를 읽고, 방향키로 보기 이동
    questionText.focus({ preventScroll: true });
    timer.start();
    startTicker();
}

// 타이머 표시 갱신 & 스피드 모드 시간 초과 처리
function startTicker() {
    stopTicker();
    updateTimerUI();
    tickHandle = setInterval(() => {
        updateTimerUI();
        if (gameState.timeLimit && gameState.phase === 'question' &&
            timer.elapsedSeconds() >= gameState.timeLimit) {
            handleAnswer(null, true);
        }
    }, TICK_MS);
}

function stopTicker() {
    if (tickHandle) clearInterval(tickHandle);
    tickHandle = null;
}

let lastAnnouncedSecond = null;
function updateTimerUI() {
    const elapsed = timer.elapsedSeconds();
    const display = $('timerDisplay');
    const limit = gameState.timeLimit;

    if (limit) {
        const remaining = Math.max(0, limit - elapsed);
        display.textContent = `⏱ ${remaining.toFixed(1)}초`;
        display.classList.toggle('urgent', remaining <= 5);
        $('timeBarFill').style.width = `${(remaining / limit) * 100}%`;
        $('timeBarFill').classList.toggle('urgent', remaining <= 5);
        // 화면 낭독기에는 5초 남았을 때 한 번만 알림
        const sec = Math.ceil(remaining);
        if (sec === 5 && lastAnnouncedSecond !== 5 && gameState.phase === 'question') announce('5초 남았습니다');
        lastAnnouncedSecond = sec;
    } else {
        display.textContent = `⏱ ${elapsed.toFixed(1)}초`;
        display.classList.remove('urgent');
    }
}

// 답변 처리 (selectedIndex === null 이면 시간 초과)
function handleAnswer(selectedIndex, timedOut = false) {
    if (!gameState || gameState.phase !== 'question' || gameState.paused) return;
    const question = activeQuestions[gameState.currentQuestionIndex];
    if (selectedIndex !== null &&
        (selectedIndex >= question.options.length || gameState.removedOptions.includes(selectedIndex))) return;

    const timeSpent = timedOut ? gameState.timeLimit : timer.stop();
    timer.pause();
    stopTicker();
    updateTimerUI();
    gameState.phase = 'revealing';

    const isCorrect = selectedIndex === question.correctAnswer;
    const hintUsed = gameState.hintUsedThisQuestion;

    gameState.streak = isCorrect ? gameState.streak + 1 : 0;
    const breakdown = scoreManager.getBreakdown(isCorrect, timeSpent, gameState.streak, hintUsed);
    const score = scoreManager.calculateScore(isCorrect, timeSpent, gameState.streak, hintUsed);
    gameState.score += score;

    gameState.answers.push({
        questionId: question.id,
        category: question.category,
        selected: selectedIndex,
        correct: question.correctAnswer,
        isCorrect,
        timeSpent: Math.round(timeSpent * 10) / 10,
        hintUsed,
        timedOut,
        score,
        breakdown
    });

    updateProgress();
    updateToolbar();
    showAnswerFeedback(selectedIndex, question.correctAnswer, isCorrect);
    sound.play(isCorrect ? 'correct' : timedOut ? 'timeout' : 'incorrect');

    revealHandle = setTimeout(() => {
        revealHandle = null;
        showFeedback(isCorrect, timedOut, question.explanation, breakdown, score);
    }, REVEAL_DELAY_MS);
}

// 답변 피드백 UI (색 + 문구로 표시 — 색만으로 구분하지 않음)
function showAnswerFeedback(selectedIndex, correctIndex, isCorrect) {
    const buttons = document.querySelectorAll('.option-btn');
    buttons.forEach(btn => {
        btn.classList.add('disabled');
        btn.disabled = true;
    });

    const mark = (btn, text) => {
        const tag = el('span', 'option-mark', text);
        btn.appendChild(tag);
    };
    if (selectedIndex !== null && !isCorrect) {
        buttons[selectedIndex].classList.add('incorrect');
        mark(buttons[selectedIndex], '내 선택');
    }
    buttons[correctIndex].classList.add('correct');
    mark(buttons[correctIndex], '정답');
}

// 피드백 모달 표시
function showFeedback(isCorrect, timedOut, explanation, breakdown, score) {
    gameState.phase = 'feedback';

    $('feedbackIcon').className = `feedback-icon ${isCorrect ? 'correct' : timedOut ? 'timeout' : 'incorrect'}`;
    $('feedbackTitle').textContent = isCorrect ? '정답입니다!' : timedOut ? '시간 초과!' : '틀렸습니다';
    $('feedbackExplanation').textContent = explanation;

    const parts = [];
    if (breakdown.base) parts.push(`기본 +${breakdown.base}`);
    if (breakdown.time) parts.push(`시간 +${breakdown.time}`);
    if (breakdown.noHint) parts.push(`노힌트 +${breakdown.noHint}`);
    if (breakdown.combo) parts.push(`🔥${gameState.streak}콤보 +${breakdown.combo}`);
    const scoreBox = $('feedbackScore');
    scoreBox.innerHTML = '';
    scoreBox.appendChild(el('strong', '', `+${isCorrect ? score : 0}점`));
    scoreBox.appendChild(el('span', '', isCorrect ? parts.join(' · ') : '콤보가 끊겼습니다'));

    const isLast = gameState.currentQuestionIndex === activeQuestions.length - 1;
    $('nextBtn').textContent = isLast ? '결과 보기' : '다음 문제';
    openDialog(feedbackModal, $('nextBtn'));
}

// 다음 문제로 이동
function nextQuestion() {
    if (!gameState || gameState.phase !== 'feedback') return;
    closeDialog(feedbackModal, false);
    gameState.currentQuestionIndex++;

    if (gameState.currentQuestionIndex < activeQuestions.length) {
        loadQuestion();
    } else {
        endGame();
    }
}

// 힌트: 오답 2개 제거 (게임당 3회, 문제당 1회)
function useHint() {
    if (!gameState || gameState.phase !== 'question' || gameState.paused) return;
    if (gameState.hintsLeft <= 0 || gameState.hintUsedThisQuestion) return;

    const question = activeQuestions[gameState.currentQuestionIndex];
    const removed = pickHintRemovals(question);
    gameState.hintsLeft--;
    gameState.hintUsedThisQuestion = true;
    gameState.removedOptions = removed;

    const buttons = document.querySelectorAll('.option-btn');
    removed.forEach(i => {
        buttons[i].classList.add('removed');
        buttons[i].disabled = true;
    });
    // 제거된 보기에 포커스가 있었다면 남은 보기로 옮김
    if (document.activeElement && document.activeElement.disabled) {
        const first = [...buttons].find(b => !b.disabled);
        if (first) first.focus();
    }
    announce(`힌트 사용: ${removed.map(i => i + 1).join('번, ')}번 보기가 제거되었습니다`);
    updateToolbar();
}

// 일시정지 / 재개
function pauseGame() {
    if (!gameState || gameState.phase !== 'question' || gameState.paused) return;
    gameState.paused = true;
    timer.pause();
    stopTicker();
    updateTimerUI();
    quizScreen.classList.add('is-paused');
    openDialog(pauseOverlay, $('resumeBtn'));
}

function resumeGame() {
    if (!gameState || !gameState.paused) return;
    gameState.paused = false;
    closeDialog(pauseOverlay);
    quizScreen.classList.remove('is-paused');
    timer.resume();
    startTicker();
}

function quitGame() {
    stopTicker();
    timer.reset();
    if (revealHandle) clearTimeout(revealHandle);
    revealHandle = null;
    closeDialog(pauseOverlay, false);
    closeDialog(feedbackModal, false);
    quizScreen.classList.remove('is-paused');
    gameState = null;
    goStart();
}

function updateToolbar() {
    const s = gameState;
    $('hintCount').textContent = s.hintsLeft;
    hintBtn.disabled = s.phase !== 'question' || s.hintsLeft <= 0 || s.hintUsedThisQuestion;
    hintBtn.setAttribute('aria-label', `힌트, ${s.hintsLeft}회 남음`);
    pauseBtn.disabled = s.phase !== 'question';

    const combo = $('comboBadge');
    combo.classList.toggle('hidden', s.streak < 2);
    combo.textContent = `🔥 ${s.streak} 콤보`;
    combo.classList.toggle('hot', s.streak >= SCORE_RULES.comboStart);
}

// 진행률 업데이트
function updateProgress() {
    const current = gameState.currentQuestionIndex + 1;
    const total = activeQuestions.length;
    $('currentQuestion').textContent = current;
    $('totalQuestions').textContent = total;
    $('currentScore').textContent = gameState.score;
    $('progressFill').style.width = `${(current / total) * 100}%`;
    $('progressBar').setAttribute('aria-valuenow', String(current));
}

// ===== 모달 (포커스 가두기 · 복귀) =====

let dialogReturnFocus = null;
function openDialog(dialog, focusTarget) {
    dialogReturnFocus = document.activeElement;
    dialog.classList.add('show');
    (focusTarget || dialog.querySelector('button')).focus();
}

function closeDialog(dialog, restoreFocus = true) {
    if (!dialog.classList.contains('show')) return;
    dialog.classList.remove('show');
    if (restoreFocus && dialogReturnFocus && document.contains(dialogReturnFocus)) {
        dialogReturnFocus.focus({ preventScroll: true });
    }
    dialogReturnFocus = null;
}

function trapFocus(e) {
    const dialog = [feedbackModal, pauseOverlay].find(d => d.classList.contains('show'));
    if (!dialog || e.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button:not(:disabled)')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
    } else if (!dialog.contains(document.activeElement)) {
        e.preventDefault(); first.focus();
    }
}

// ===== 게임 종료 · 저장 =====

function endGame() {
    stopTicker();
    const results = buildResults(gameState.answers, activeQuestions.length);
    const { playerName, mode, category, difficulty } = gameState;
    const filter = { playerName, mode, category, difficulty };

    const prevBest = dataManager.getBestScore(filter);
    const { record, saved } = dataManager.saveGameResult({ ...results, playerName, mode, category, difficulty });
    const history = dataManager.getGameHistory();
    lastRecord = record;
    lastRank = saved ? findRank(history, record, { mode, category, difficulty, period: 'allTime' }) : null;

    showScreen(resultScreen);
    displayResults(results);
    displayRecordInfo(record, prevBest, saved);
    updatePlayerSummary();
    sound.play('finish');
}

function displayRecordInfo(record, prevBest, saved) {
    const banner = $('bestBanner');
    const rankInfo = $('rankInfo');
    banner.classList.remove('hidden', 'celebrate');

    if (!saved) {
        banner.textContent = '⚠️ 저장 공간이 부족해 이번 기록을 저장하지 못했습니다.';
        rankInfo.textContent = '';
        return;
    }
    if (prevBest === null) {
        banner.textContent = `🎉 이 모드·난이도의 첫 기록입니다! (${record.totalScore}점)`;
        banner.classList.add('celebrate');
    } else if (record.totalScore > prevBest) {
        banner.textContent = `🎉 새 개인 최고 기록! ${prevBest}점 → ${record.totalScore}점`;
        banner.classList.add('celebrate');
    } else {
        banner.textContent = `개인 최고 기록 ${prevBest}점 · 이번 ${record.totalScore}점`;
    }

    const difficultyLabel = DIFFICULTY_LABELS[record.difficulty];
    rankInfo.textContent = lastRank
        ? `🏅 ${modeTitle(record.mode, record.category)} · ${difficultyLabel} 전체 기간 ${lastRank.rank}위 (${lastRank.total}명 중)`
        : '';
}

// 결과 표시
function displayResults(results) {
    const difficultyLabel = DIFFICULTY_LABELS[gameState.difficulty];
    $('resultMode').textContent = `${modeTitle(gameState.mode, gameState.category)} · ${difficultyLabel} · ${gameState.playerName}`;

    $('finalScore').textContent = results.totalScore;
    $('correctCount').textContent = `${results.correctAnswers} / ${results.totalQuestions}`;
    $('accuracyRate').textContent = `${results.accuracy}%`;
    $('avgTime').textContent = `${results.averageResponseTime}초`;
    $('longestStreak').textContent = results.longestStreak;
    $('hintsUsed').textContent = `${results.hintsUsed} / ${HINTS_PER_GAME}`;

    const b = results.scoreBreakdown;
    const rows = [
        ['기본 점수', b.base], ['시간 보너스', b.time], ['노힌트 보너스', b.noHint], ['콤보 보너스', b.combo]
    ];
    const breakdownBox = $('scoreBreakdown');
    breakdownBox.innerHTML = '';
    const addItem = (label, value, extra = '') => {
        const item = el('div', `breakdown-item ${extra}`);
        item.appendChild(el('span', '', label));
        item.appendChild(el('b', '', value));
        breakdownBox.appendChild(item);
    };
    rows.forEach(([label, value]) => addItem(label, String(value)));
    if (results.timeouts) addItem('시간 초과', `${results.timeouts}문제`, 'muted');

    const categoryResults = $('categoryResults');
    categoryResults.innerHTML = '';
    for (const category of CATEGORIES) {
        const stats = results.categoryStats[category];
        if (!stats) continue;
        const pct = Math.round((stats.correct / stats.total) * 100);

        const row = el('div', 'category-result');
        const head = el('div', 'category-row');
        head.appendChild(el('span', 'category-name', category));
        head.appendChild(el('span', 'category-score', `${stats.correct} / ${stats.total} (${pct}%)`));
        const bar = el('div', 'category-bar');
        bar.setAttribute('aria-hidden', 'true');
        const fill = el('div', 'category-bar-fill');
        fill.style.width = `${pct}%`;
        bar.appendChild(fill);
        row.appendChild(head);
        row.appendChild(bar);
        categoryResults.appendChild(row);
    }
}

// ===== 결과 공유 (클립보드 복사) =====

async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (e) { /* 권한 거부 시 아래 방식으로 재시도 */ }
    }
    // file:// 이나 구형 브라우저용 대체 방식
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
}

async function shareResult() {
    if (!lastRecord) return;
    const text = formatShareText(lastRecord, {
        modeLabel: gameModes[lastRecord.mode].label,
        difficultyLabel: DIFFICULTY_LABELS[lastRecord.difficulty],
        rank: lastRank
    });
    const ok = await copyText(text);
    showToast(ok ? '📋 결과를 클립보드에 복사했습니다' : '복사하지 못했습니다. 브라우저 권한을 확인하세요');
}

// ===== 리더보드 =====

const lbState = { mode: 'full', category: CATEGORIES[0], difficulty: 'any', period: 'allTime' };

function initLeaderboardControls() {
    const catSelect = $('lbCategory');
    CATEGORIES.forEach(c => catSelect.appendChild(new Option(c, c)));

    $('lbMode').addEventListener('change', e => { lbState.mode = e.target.value; renderLeaderboard(); });
    catSelect.addEventListener('change', e => { lbState.category = e.target.value; renderLeaderboard(); });
    $('lbDifficulty').addEventListener('change', e => { lbState.difficulty = e.target.value; renderLeaderboard(); });
    document.querySelectorAll('#lbPeriods button').forEach(btn => {
        btn.addEventListener('click', () => { lbState.period = btn.dataset.period; renderLeaderboard(); });
    });
}

function openLeaderboard(preset) {
    if (preset) Object.assign(lbState, preset);
    showScreen(leaderboardScreen);
    renderLeaderboard();
}

function renderLeaderboard() {
    $('lbMode').value = lbState.mode;
    $('lbCategory').value = lbState.category;
    $('lbDifficulty').value = lbState.difficulty;
    $('lbCategoryField').classList.toggle('hidden', lbState.mode !== 'category');
    document.querySelectorAll('#lbPeriods button').forEach(btn =>
        btn.setAttribute('aria-pressed', String(btn.dataset.period === lbState.period)));

    const board = buildLeaderboard(dataManager.getGameHistory(), {
        mode: lbState.mode,
        category: lbState.mode === 'category' ? lbState.category : null,
        difficulty: lbState.difficulty,
        period: lbState.period
    });

    $('lbCaption').textContent =
        `${modeTitle(lbState.mode, lbState.mode === 'category' ? lbState.category : null)} ${PERIOD_LABELS[lbState.period]} 순위`;
    const body = $('leaderboardBody');
    body.innerHTML = '';
    const me = currentPlayer();
    const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };

    for (const r of board) {
        const tr = document.createElement('tr');
        if (r.playerName === me) tr.className = 'is-me';
        if (lastRecord && r.id === lastRecord.id) tr.classList.add('is-latest');
        const rankCell = el('td', 'rank', medals[r.rank] ? `${medals[r.rank]} ${r.rank}` : String(r.rank));
        const nameCell = el('td', 'name', r.playerName);
        if (r.playerName === me) nameCell.appendChild(el('span', 'me-tag', '나'));
        tr.append(
            rankCell,
            nameCell,
            el('td', 'num score', `${r.totalScore}점`),
            el('td', 'num', `${r.accuracy}%`),
            el('td', 'hide-sm', DIFFICULTY_LABELS[r.difficulty] || '-'),
            el('td', 'hide-sm muted', formatDateTime(r.timestamp))
        );
        body.appendChild(tr);
    }
    $('leaderboardTable').classList.toggle('hidden', board.length === 0);
    $('leaderboardEmpty').classList.toggle('hidden', board.length > 0);
}

// ===== 내 기록 (대시보드) =====

let growthMode = null; // 사용자가 고른 성장 그래프 모드 (null 이면 가장 많이 한 모드)

function renderDashboard() {
    const name = currentPlayer();
    const stats = computeStats(dataManager.getGameHistory(), { playerName: name, categories: CATEGORIES });
    $('dashboardSubtitle').textContent = `${name} 님의 기록 · 닉네임별로 따로 집계됩니다`;

    const empty = stats.plays === 0;
    $('dashboardEmpty').classList.toggle('hidden', !empty);
    $('dashboardBody').classList.toggle('hidden', empty);
    $('clearDataBtn').classList.toggle('hidden', dataManager.getGameHistory().length === 0);
    if (empty) return;

    $('kpiPlays').textContent = stats.plays;
    $('kpiBest').textContent = `${stats.bestScore}점`;
    $('kpiAccuracy').textContent = `${stats.accuracy}%`;
    $('kpiStreak').textContent = stats.longestStreak;

    // 성장 그래프
    const mode = growthMode && stats.playsByMode[growthMode] ? growthMode : mostPlayedMode(stats);
    $('growthMode').value = mode;
    [...$('growthMode').options].forEach(o => {
        const n = stats.playsByMode[o.value] || 0;
        o.textContent = `${gameModes[o.value].label} (${n}판)`;
        o.disabled = n === 0;
    });
    const points = stats.timeline.filter(t => t.mode === mode).map((t, i) => ({ ...t, n: i + 1 }));
    $('growthTitle').textContent = `성장 그래프 · ${gameModes[mode].label} 회차별 점수`;
    renderLineChart($('growthChart'), points);
    renderGrowthTable($('growthTable'), points);

    // 카테고리별 정답률
    const list = $('categoryAccuracy');
    list.innerHTML = '';
    for (const category of CATEGORIES) {
        const s = stats.categoryAccuracy[category];
        const row = el('div', 'hbar-row');
        row.appendChild(el('span', 'hbar-label', category));
        const track = el('div', 'hbar-track');
        track.setAttribute('aria-hidden', 'true');
        const fill = el('div', 'hbar-fill');
        fill.style.width = `${s.accuracy ?? 0}%`;
        track.appendChild(fill);
        row.appendChild(track);
        row.appendChild(el('span', 'hbar-value', s.total ? `${s.accuracy}% (${s.correct}/${s.total})` : '기록 없음'));
        list.appendChild(row);
    }

    // 모드별 최고 점수
    const bests = $('modeBests');
    bests.innerHTML = '';
    for (const m of Object.keys(gameModes)) {
        const card = el('div', 'mode-best');
        card.appendChild(el('span', 'mode-best-label', gameModes[m].label));
        card.appendChild(el('strong', '', stats.bestByMode[m] !== undefined ? `${stats.bestByMode[m]}점` : '-'));
        card.appendChild(el('span', 'mode-best-sub', `${stats.playsByMode[m] || 0}판`));
        bests.appendChild(card);
    }

    // 최근 기록
    const recent = $('recentList');
    recent.innerHTML = '';
    for (const r of stats.recent) {
        const li = el('li', 'recent-item');
        li.appendChild(el('span', 'recent-date', formatDateTime(r.timestamp)));
        li.appendChild(el('span', 'recent-mode', `${modeTitle(r.mode, r.category)} · ${DIFFICULTY_LABELS[r.difficulty] || '-'}`));
        li.appendChild(el('strong', 'recent-score', `${r.totalScore}점`));
        li.appendChild(el('span', 'recent-acc', `${r.correctAnswers}/${r.totalQuestions}`));
        recent.appendChild(li);
    }
}

function renderGrowthTable(container, points) {
    container.innerHTML = '';
    const table = el('table', 'data-table');
    const head = table.createTHead().insertRow();
    ['회차', '날짜', '점수', '정답률'].forEach(h => {
        const th = el('th', '', h);
        th.scope = 'col';
        head.appendChild(th);
    });
    const body = table.createTBody();
    for (const p of points) {
        const tr = body.insertRow();
        tr.append(el('td', '', `${p.n}회`), el('td', '', formatDateTime(p.timestamp)),
            el('td', 'num', `${p.score}점`), el('td', 'num', `${p.accuracy}%`));
    }
    container.appendChild(table);
}

// 깔끔한 축 눈금 (1, 2, 5 × 10ⁿ)
function niceStep(max, targetTicks = 4) {
    const raw = Math.max(max, 1) / targetTicks;
    const pow = 10 ** Math.floor(Math.log10(raw));
    const n = raw / pow;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

// 단일 계열 꺾은선 그래프 (SVG) — 십자선 + 툴팁, 방향키 탐색
function renderLineChart(container, points) {
    container.innerHTML = '';
    if (!points.length) {
        container.appendChild(el('p', 'empty-state', '이 모드의 기록이 없습니다.'));
        return;
    }

    const NS = 'http://www.w3.org/2000/svg';
    const width = Math.max(container.clientWidth || 600, 280);
    const height = 220;
    const m = { top: 16, right: 20, bottom: 30, left: 44 };
    const innerW = width - m.left - m.right;
    const innerH = height - m.top - m.bottom;

    const maxScore = Math.max(...points.map(p => p.score));
    const step = niceStep(maxScore);
    const yMax = Math.ceil(Math.max(maxScore, 1) / step) * step;
    const x = i => m.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
    const y = v => m.top + innerH - (v / yMax) * innerH;

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', String(height));
    svg.setAttribute('class', 'line-chart');
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label',
        `회차별 점수 그래프, ${points.length}개 기록, 최고 ${maxScore}점. 좌우 방향키로 회차를 이동합니다. 전체 값은 표로 보기에 있습니다.`);
    const node = (tag, attrs, parent = svg) => {
        const n = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
        parent.appendChild(n);
        return n;
    };

    // 눈금선 · 축 라벨 (차분하게)
    for (let v = 0; v <= yMax; v += step) {
        node('line', { x1: m.left, x2: width - m.right, y1: y(v), y2: y(v), class: v === 0 ? 'axis-line' : 'grid-line' });
        const t = node('text', { x: m.left - 8, y: y(v), class: 'tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' });
        t.textContent = v;
    }
    const xTicks = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
    for (const i of xTicks) {
        const t = node('text', { x: x(i), y: height - 8, class: 'tick', 'text-anchor': points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle' });
        t.textContent = `${points[i].n}회`;
    }

    // 선 · 점
    if (points.length > 1) {
        node('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.score)}`).join(' '), class: 'series-line' });
    }
    points.forEach((p, i) => node('circle', { cx: x(i), cy: y(p.score), r: 4, class: 'series-dot' }));

    // 직접 라벨: 마지막 기록만
    const last = points.length - 1;
    const lastLabel = node('text', {
        x: x(last), y: y(points[last].score) - 10, class: 'direct-label',
        'text-anchor': points.length === 1 ? 'middle' : 'end'
    });
    lastLabel.textContent = `최근 ${points[last].score}점`;

    // 십자선 · 강조 점
    const crosshair = node('line', { y1: m.top, y2: m.top + innerH, class: 'crosshair', visibility: 'hidden' });
    const focusDot = node('circle', { r: 6, class: 'focus-dot', visibility: 'hidden' });
    const hit = node('rect', { x: m.left - 10, y: 0, width: innerW + 20, height, fill: 'transparent' });

    const tooltip = el('div', 'chart-tooltip');
    tooltip.setAttribute('role', 'status');
    container.appendChild(svg);
    container.appendChild(tooltip);

    let active = null;
    function show(i) {
        active = i;
        const p = points[i];
        crosshair.setAttribute('x1', x(i));
        crosshair.setAttribute('x2', x(i));
        crosshair.setAttribute('visibility', 'visible');
        focusDot.setAttribute('cx', x(i));
        focusDot.setAttribute('cy', y(p.score));
        focusDot.setAttribute('visibility', 'visible');

        tooltip.innerHTML = '';
        tooltip.appendChild(el('strong', '', `${p.score}점`));
        tooltip.appendChild(el('span', '', `${p.n}회차 · ${formatDateTime(p.timestamp)}`));
        tooltip.appendChild(el('span', '', `정답률 ${p.accuracy}%${p.category ? ` · ${p.category}` : ''}`));
        tooltip.classList.add('show');
        // 툴팁이 그래프 밖으로 나가지 않게 위치 조정
        const scale = container.clientWidth / width;
        const px = x(i) * scale;
        const tw = tooltip.offsetWidth;
        tooltip.style.left = `${Math.min(Math.max(px - tw / 2, 0), container.clientWidth - tw)}px`;
        tooltip.style.top = `${Math.max(y(p.score) * scale - tooltip.offsetHeight - 14, 0)}px`;
    }
    function hide() {
        active = null;
        crosshair.setAttribute('visibility', 'hidden');
        focusDot.setAttribute('visibility', 'hidden');
        tooltip.classList.remove('show');
    }
    function nearest(clientX) {
        const rect = svg.getBoundingClientRect();
        const sx = (clientX - rect.left) * (width / rect.width);
        let best = 0;
        points.forEach((_, i) => { if (Math.abs(x(i) - sx) < Math.abs(x(best) - sx)) best = i; });
        return best;
    }
    hit.addEventListener('pointermove', e => show(nearest(e.clientX)));
    hit.addEventListener('pointerdown', e => show(nearest(e.clientX)));
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('focus', () => show(active ?? last));
    svg.addEventListener('blur', hide);
    svg.addEventListener('keydown', e => {
        const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
        if (!(e.key in moves)) return;
        e.preventDefault();
        const cur = active ?? last;
        show(Math.min(Math.max(cur + moves[e.key], 0), last));
    });
}

// 창 크기가 바뀌면 그래프 다시 그림
let resizeHandle = null;
window.addEventListener('resize', () => {
    clearTimeout(resizeHandle);
    resizeHandle = setTimeout(() => {
        if (dashboardScreen.classList.contains('active')) renderDashboard();
    }, 150);
});

function openDashboard() {
    showScreen(dashboardScreen);
    renderDashboard();
}

// 기록 삭제: 두 번 눌러야 삭제 (브라우저 확인창 대신)
let clearArmed = null;
function handleClearData() {
    const btn = $('clearDataBtn');
    if (!clearArmed) {
        btn.textContent = '⚠️ 정말 삭제할까요? 한 번 더 누르면 삭제됩니다';
        btn.classList.add('armed');
        clearArmed = setTimeout(resetClearButton, 4000);
        return;
    }
    resetClearButton();
    dataManager.clearHistory();
    lastRecord = null;
    lastRank = null;
    renderDashboard();
    updatePlayerSummary();
    showToast('🗑 기록을 모두 삭제했습니다');
    $('dashboardTitle').focus();
}

function resetClearButton() {
    clearTimeout(clearArmed);
    clearArmed = null;
    const btn = $('clearDataBtn');
    btn.textContent = '🗑 이 브라우저의 기록 모두 삭제';
    btn.classList.remove('armed');
}

function goStart() {
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
    hideCategoryPicker();
    updatePlayerSummary();
    showScreen(startScreen);
}

function hideCategoryPicker() {
    categoryPicker.classList.add('hidden');
    document.querySelector('.mode-card[data-mode="category"]').setAttribute('aria-expanded', 'false');
}

// ===== 이벤트 리스너 =====

document.querySelectorAll('.mode-card').forEach(card => {
    card.addEventListener('click', () => {
        const mode = card.dataset.mode;
        sound.play('click');
        document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('selected', c === card));
        if (mode === 'category') {
            categoryPicker.classList.remove('hidden');
            card.setAttribute('aria-expanded', 'true');
            categoryPicker.querySelector('.category-chip').focus();
        } else {
            hideCategoryPicker();
            startGame(mode);
        }
    });
});

document.querySelectorAll('.category-chip[data-category]').forEach(btn => {
    btn.addEventListener('click', () => startGame('category', btn.dataset.category));
});

$('playerName').addEventListener('input', e => {
    updateSettings({ playerName: e.target.value.trim().slice(0, MAX_NAME_LENGTH) });
    updatePlayerSummary();
});
$('playerName').addEventListener('keydown', e => {
    if (e.key === 'Enter') e.target.blur();
});
document.querySelectorAll('input[name="difficulty"]').forEach(radio => {
    radio.addEventListener('change', () => updateSettings({ difficulty: radio.value }));
});

$('themeToggle').addEventListener('click', () => {
    updateSettings({ theme: effectiveTheme() === 'dark' ? 'light' : 'dark' });
    applyTheme();
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!settings.theme) applyTheme();
});
$('soundToggle').addEventListener('click', () => {
    updateSettings({ sound: !settings.sound });
    applySound();
    sound.play('click');
});

$('homeBtn').addEventListener('click', goStart);
$('navLeaderboard').addEventListener('click', () => openLeaderboard());
$('navDashboard').addEventListener('click', openDashboard);
document.querySelectorAll('[data-nav="start"]').forEach(b => b.addEventListener('click', goStart));
$('growthMode').addEventListener('change', e => { growthMode = e.target.value; renderDashboard(); });
$('clearDataBtn').addEventListener('click', handleClearData);

$('nextBtn').addEventListener('click', nextQuestion);
hintBtn.addEventListener('click', useHint);
pauseBtn.addEventListener('click', pauseGame);
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', quitGame);
$('retryBtn').addEventListener('click', () => startGame(gameState.mode, gameState.category));
$('shareBtn').addEventListener('click', shareResult);
$('resultLeaderboardBtn').addEventListener('click', () => openLeaderboard(lastRecord ? {
    mode: lastRecord.mode,
    category: lastRecord.category || lbState.category,
    difficulty: lastRecord.difficulty,
    period: 'allTime'
} : undefined));
$('restartBtn').addEventListener('click', goStart);

// 다른 탭에서 기록이 바뀌면 보이는 화면 갱신
window.addEventListener('storage', e => {
    if (e.key === STORAGE_KEYS.history) {
        if (leaderboardScreen.classList.contains('active')) renderLeaderboard();
        if (dashboardScreen.classList.contains('active')) renderDashboard();
        updatePlayerSummary();
    }
});

// 다른 탭으로 이동하면 자동 일시정지
document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
});

// 보기 사이 방향키 이동
function moveOptionFocus(delta) {
    const buttons = [...document.querySelectorAll('.option-btn:not(:disabled)')];
    if (!buttons.length) return;
    const idx = buttons.indexOf(document.activeElement);
    const next = idx === -1 ? (delta > 0 ? 0 : buttons.length - 1) : (idx + delta + buttons.length) % buttons.length;
    buttons[next].focus();
}

// 키보드 단축키: 1–4 답 선택, ↑↓ 보기 이동, H 힌트, P/Esc 일시정지·재개, Enter 다음 문제
document.addEventListener('keydown', (e) => {
    trapFocus(e);
    if (!gameState || !quizScreen.classList.contains('active')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();

    if (gameState.paused) {
        if (key === 'p' || key === 'ㅔ' || key === 'escape') resumeGame();
        return;
    }
    if (gameState.phase === 'question') {
        if (key >= '1' && key <= '4') handleAnswer(parseInt(key, 10) - 1);
        else if (key === 'arrowdown' || key === 'arrowright') { e.preventDefault(); moveOptionFocus(1); }
        else if (key === 'arrowup' || key === 'arrowleft') { e.preventDefault(); moveOptionFocus(-1); }
        else if (key === 'h' || key === 'ㅗ') useHint();
        else if (key === 'p' || key === 'ㅔ' || key === 'escape') pauseGame();
    } else if (gameState.phase === 'feedback' && key === 'enter') {
        e.preventDefault();
        nextQuestion();
    }
});

initLeaderboardControls();
initSettings();
