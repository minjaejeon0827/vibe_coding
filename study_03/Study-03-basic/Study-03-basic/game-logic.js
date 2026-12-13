// 게임 로직 (DOM 비의존) — 브라우저와 Node 테스트에서 함께 사용

const CATEGORIES = ["한국사", "세계지리", "과학", "예술과 문화"];

// 게임 모드 설정
const gameModes = {
    full:     { questions: 40, timeLimit: null, label: "전체 도전" },
    category: { questions: 10, timeLimit: null, label: "카테고리 도전" },
    speed:    { questions: 20, timeLimit: 15,   label: "스피드 퀴즈" } // 문제당 15초
};

// 난이도 옵션 — all 이면 난이도 구분 없이 출제
const DIFFICULTIES = ["all", "easy", "medium", "hard"];
const DIFFICULTY_LABELS = { all: "전체 난이도", easy: "쉬움", medium: "보통", hard: "어려움" };
// 선택한 난이도의 문제가 모자랄 때 채워 넣을 순서 (가까운 난이도부터)
const DIFFICULTY_FALLBACK = {
    easy:   ["easy", "medium", "hard"],
    medium: ["medium", "easy", "hard"],
    hard:   ["hard", "medium", "easy"]
};

const HINTS_PER_GAME = 3;
const HINT_REMOVE_COUNT = 2;

const SCORE_RULES = {
    base: 10,               // 기본 점수
    timeBonus: 3,           // 시간 보너스
    timeBonusThreshold: 10, // 이 시간(초) 미만이면 시간 보너스
    noHintBonus: 2,         // 노힌트 보너스
    comboStart: 3,          // 3연속 정답부터 콤보 보너스
    comboStep: 2,           // 콤보 1단계당 +2
    comboMax: 10            // 콤보 보너스 상한
};

// 점수 계산
class ScoreManager {
    constructor(rules = SCORE_RULES) {
        this.rules = rules;
    }

    // consecutiveCorrect: 이번 문제를 포함한 연속 정답 수
    // 3연속 +2, 4연속 +4, 5연속 +6 ... 최대 +10
    getConsecutiveBonus(consecutiveCorrect) {
        const { comboStart, comboStep, comboMax } = this.rules;
        if (consecutiveCorrect < comboStart) return 0;
        return Math.min((consecutiveCorrect - comboStart + 1) * comboStep, comboMax);
    }

    getBreakdown(isCorrect, timeSpent, consecutiveCorrect, hintUsed) {
        const breakdown = { base: 0, time: 0, noHint: 0, combo: 0 };
        if (!isCorrect) return breakdown;
        breakdown.base = this.rules.base;
        if (timeSpent < this.rules.timeBonusThreshold) breakdown.time = this.rules.timeBonus;
        if (!hintUsed) breakdown.noHint = this.rules.noHintBonus;
        breakdown.combo = this.getConsecutiveBonus(consecutiveCorrect);
        return breakdown;
    }

    calculateScore(isCorrect, timeSpent, consecutiveCorrect, hintUsed) {
        const b = this.getBreakdown(isCorrect, timeSpent, consecutiveCorrect, hintUsed);
        return b.base + b.time + b.noHint + b.combo;
    }
}

// Fisher–Yates 셔플 (원본 배열은 건드리지 않음)
function shuffle(array, rng = Math.random) {
    const a = [...array];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// 한 카테고리 안에서 n문제 추출
// difficulty 가 all 이 아니면 그 난이도부터 뽑고, 모자라면 가까운 난이도로 채운 뒤 섞음
function pickByDifficulty(questions, n, difficulty = "all", rng = Math.random) {
    if (difficulty === "all") return shuffle(questions, rng).slice(0, n);
    const order = DIFFICULTY_FALLBACK[difficulty];
    const ranked = order.flatMap(d => shuffle(questions.filter(q => q.difficulty === d), rng));
    return shuffle(ranked.slice(0, n), rng);
}

// 모드에 맞게 문제 추출
// - category: 선택한 카테고리에서 10문제
// - full / speed: 카테고리마다 같은 수(40→10개씩, 20→5개씩)를 뽑아 섞음
// - difficulty: all | easy | medium | hard
function pickQuestions(pool, mode, category = null, rng = Math.random, difficulty = "all") {
    const config = gameModes[mode];
    if (!config) throw new Error(`알 수 없는 게임 모드: ${mode}`);
    if (!DIFFICULTIES.includes(difficulty)) throw new Error(`알 수 없는 난이도: ${difficulty}`);

    if (mode === "category") {
        const inCategory = pool.filter(q => q.category === category);
        const picked = pickByDifficulty(inCategory, config.questions, difficulty, rng);

        // 세계지리는 "가장 긴 강" 문제(id: 12)를 항상 첫 문제로 고정
        // (난이도를 골랐다면 그 난이도의 문제일 때만)
        if (category === "세계지리") {
            const pinned = inCategory.find(q => q.id === 12);
            if (pinned && (difficulty === "all" || pinned.difficulty === difficulty)) {
                const rest = picked.filter(q => q.id !== pinned.id);
                return [pinned, ...rest].slice(0, config.questions);
            }
        }
        return picked;
    }

    const perCategory = Math.floor(config.questions / CATEGORIES.length);
    const picked = CATEGORIES.flatMap(cat =>
        pickByDifficulty(pool.filter(q => q.category === cat), perCategory, difficulty, rng)
    );
    return shuffle(picked, rng);
}

// 힌트: 오답 중 2개를 무작위로 골라 인덱스 반환
function pickHintRemovals(question, rng = Math.random) {
    const wrong = question.options
        .map((_, i) => i)
        .filter(i => i !== question.correctAnswer);
    return shuffle(wrong, rng).slice(0, HINT_REMOVE_COUNT).sort((a, b) => a - b);
}

// 일시정지를 지원하는 문제별 타이머 (일시정지 시간은 경과 시간에서 제외)
class GameTimer {
    constructor(clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now())) {
        this.clock = clock;
        this.reset();
    }

    reset() {
        this.accumulated = 0;  // ms
        this.startedAt = null; // 실행 중일 때만 값이 있음
    }

    start() {
        this.reset();
        this.startedAt = this.clock();
    }

    pause() {
        if (this.startedAt === null) return;
        this.accumulated += this.clock() - this.startedAt;
        this.startedAt = null;
    }

    resume() {
        if (this.startedAt !== null) return;
        this.startedAt = this.clock();
    }

    stop() {
        this.pause();
        return this.elapsedSeconds();
    }

    isRunning() {
        return this.startedAt !== null;
    }

    elapsedSeconds() {
        const running = this.startedAt === null ? 0 : this.clock() - this.startedAt;
        return (this.accumulated + running) / 1000;
    }
}

// 결과 분석
// answers: [{ questionId, category, isCorrect, timeSpent, hintUsed, timedOut, score, breakdown }]
function buildResults(answers, totalQuestions = answers.length) {
    const correctAnswers = answers.filter(a => a.isCorrect).length;

    const categoryStats = {};
    for (const a of answers) {
        if (!categoryStats[a.category]) categoryStats[a.category] = { correct: 0, total: 0 };
        categoryStats[a.category].total++;
        if (a.isCorrect) categoryStats[a.category].correct++;
    }

    let streak = 0;
    let longestStreak = 0;
    for (const a of answers) {
        streak = a.isCorrect ? streak + 1 : 0;
        longestStreak = Math.max(longestStreak, streak);
    }

    const scoreBreakdown = { base: 0, time: 0, noHint: 0, combo: 0 };
    for (const a of answers) {
        for (const key of Object.keys(scoreBreakdown)) {
            scoreBreakdown[key] += (a.breakdown && a.breakdown[key]) || 0;
        }
    }

    const totalTime = answers.reduce((sum, a) => sum + a.timeSpent, 0);
    const round1 = n => Math.round(n * 10) / 10;

    return {
        totalScore: answers.reduce((sum, a) => sum + a.score, 0),
        correctAnswers,
        totalQuestions,
        accuracy: totalQuestions ? Math.round((correctAnswers / totalQuestions) * 100) : 0,
        categoryStats,
        averageResponseTime: answers.length ? round1(totalTime / answers.length) : 0,
        totalTime: round1(totalTime),
        longestStreak,
        hintsUsed: answers.filter(a => a.hintUsed).length,
        timeouts: answers.filter(a => a.timedOut).length,
        scoreBreakdown
    };
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        CATEGORIES, DIFFICULTIES, DIFFICULTY_LABELS, gameModes, HINTS_PER_GAME, HINT_REMOVE_COUNT, SCORE_RULES,
        ScoreManager, GameTimer, shuffle, pickQuestions, pickHintRemovals, buildResults
    };
}
