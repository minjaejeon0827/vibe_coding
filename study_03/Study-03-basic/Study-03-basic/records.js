// 기록 저장 · 순위 · 통계 (DOM 비의존) — 브라우저와 Node 테스트에서 함께 사용

const STORAGE_KEYS = {
    history: "gameHistory",
    settings: "quizSettings"
};
const MAX_HISTORY = 500;        // 저장할 최대 게임 수 (넘으면 오래된 것부터 삭제)
const LEADERBOARD_SIZE = 10;    // 순위 표시 인원
const MAX_NAME_LENGTH = 12;
const DEFAULT_PLAYER = "플레이어";

const PERIODS = ["daily", "weekly", "allTime"];
const PERIOD_LABELS = { daily: "오늘", weekly: "이번 주", allTime: "전체 기간" };

const DEFAULT_SETTINGS = {
    playerName: "",
    difficulty: "all",
    theme: null,   // null 이면 시스템 설정을 따름 | "light" | "dark"
    sound: false
};

// localStorage 를 쓸 수 없는 환경(사생활 보호 모드, 차단 등)을 위한 메모리 저장소
class MemoryStorage {
    constructor() { this.data = new Map(); }
    getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
    setItem(key, value) { this.data.set(key, String(value)); }
    removeItem(key) { this.data.delete(key); }
}

// 실제로 읽고 쓸 수 있는 저장소인지 확인
function isUsableStorage(storage) {
    if (!storage) return false;
    try {
        const probe = "__quiz_probe__";
        storage.setItem(probe, "1");
        storage.removeItem(probe);
        return true;
    } catch (e) {
        return false;
    }
}

function defaultStorage() {
    try {
        return typeof localStorage !== "undefined" ? localStorage : null;
    } catch (e) {
        return null; // 일부 브라우저는 접근 자체가 예외
    }
}

function normalizeName(name) {
    const trimmed = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
    return trimmed || DEFAULT_PLAYER;
}

const isFiniteNumber = v => typeof v === "number" && Number.isFinite(v);

// 손상되었거나 형식이 다른 기록은 읽을 때 걸러냄
function isValidRecord(r) {
    return r && typeof r === "object" &&
        typeof r.mode === "string" &&
        isFiniteNumber(r.totalScore) &&
        isFiniteNumber(r.correctAnswers) &&
        isFiniteNumber(r.totalQuestions) && r.totalQuestions > 0 &&
        typeof r.timestamp === "string" && !Number.isNaN(Date.parse(r.timestamp));
}

class LocalDataManager {
    constructor(storage = defaultStorage(), now = () => new Date()) {
        this.persistent = isUsableStorage(storage);
        this.storage = this.persistent ? storage : new MemoryStorage();
        this.now = now;
        this.lastError = null;
    }

    readJSON(key, fallback) {
        try {
            const raw = this.storage.getItem(key);
            return raw === null ? fallback : JSON.parse(raw);
        } catch (e) {
            return fallback; // 깨진 JSON 은 없는 것으로 취급
        }
    }

    writeJSON(key, value) {
        try {
            this.storage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            this.lastError = e;
            return false;
        }
    }

    getGameHistory() {
        const history = this.readJSON(STORAGE_KEYS.history, []);
        return Array.isArray(history) ? history.filter(isValidRecord) : [];
    }

    // result: buildResults() 결과 + { playerName, mode, category, difficulty }
    // 저장된 기록을 반환 (저장 실패 시 saved: false)
    saveGameResult(result) {
        const record = {
            ...result,
            id: `${this.now().getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
            playerName: normalizeName(result.playerName),
            category: result.category ?? null,
            difficulty: result.difficulty ?? "all",
            timestamp: this.now().toISOString()
        };

        let history = [...this.getGameHistory(), record];
        if (history.length > MAX_HISTORY) history = history.slice(-MAX_HISTORY);

        // 용량 초과 시 오래된 기록을 절반씩 줄여 가며 다시 시도
        let saved = this.writeJSON(STORAGE_KEYS.history, history);
        while (!saved && history.length > 1) {
            history = history.slice(Math.floor(history.length / 2));
            saved = this.writeJSON(STORAGE_KEYS.history, history);
        }
        return { record, saved };
    }

    // filter: { playerName, mode, category, difficulty } 중 원하는 것만
    // 기록이 없으면 null (Math.max() 의 -Infinity 대신)
    getBestScore(filter = {}) {
        const scores = filterRecords(this.getGameHistory(), filter).map(h => h.totalScore);
        return scores.length ? Math.max(...scores) : null;
    }

    clearHistory() {
        try {
            this.storage.removeItem(STORAGE_KEYS.history);
            return true;
        } catch (e) {
            this.lastError = e;
            return false;
        }
    }

    getSettings() {
        const saved = this.readJSON(STORAGE_KEYS.settings, {});
        return { ...DEFAULT_SETTINGS, ...(saved && typeof saved === "object" ? saved : {}) };
    }

    saveSettings(patch) {
        const next = { ...this.getSettings(), ...patch };
        this.writeJSON(STORAGE_KEYS.settings, next);
        return next;
    }
}

// ----- 필터 / 기간 -----

// 값이 undefined 인 조건은 무시. category 는 null 도 조건으로 취급(카테고리 없는 모드).
function filterRecords(history, { playerName, mode, category, difficulty } = {}) {
    return history.filter(r =>
        (playerName === undefined || r.playerName === playerName) &&
        (mode === undefined || r.mode === mode) &&
        (category === undefined || (r.category ?? null) === category) &&
        (difficulty === undefined || difficulty === "any" || (r.difficulty ?? "all") === difficulty)
    );
}

// 기간 시작 시각 (현지 시간 기준). daily: 오늘 0시, weekly: 이번 주 월요일 0시
function periodStart(period, now = new Date()) {
    if (period === "allTime") return null;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === "weekly") {
        const daysSinceMonday = (start.getDay() + 6) % 7;
        start.setDate(start.getDate() - daysSinceMonday);
    } else if (period !== "daily") {
        throw new Error(`알 수 없는 기간: ${period}`);
    }
    return start;
}

function inPeriod(record, period, now = new Date()) {
    const start = periodStart(period, now);
    if (!start) return true;
    const t = new Date(record.timestamp);
    return t >= start && t <= now;
}

// ----- 순위 -----

const totalTimeOf = r => isFiniteNumber(r.totalTime) ? r.totalTime
    : (r.averageResponseTime || 0) * (r.totalQuestions || 0);
const accuracyOf = r => isFiniteNumber(r.accuracy) ? r.accuracy
    : Math.round((r.correctAnswers / r.totalQuestions) * 100);

// 정렬 기준: 점수 ↓ → 정답률 ↓ → 걸린 시간 ↑ → 먼저 세운 기록 우선
function compareRecords(a, b) {
    return (b.totalScore - a.totalScore) ||
        (accuracyOf(b) - accuracyOf(a)) ||
        (totalTimeOf(a) - totalTimeOf(b)) ||
        (Date.parse(a.timestamp) - Date.parse(b.timestamp));
}

// 점수·정답률·시간이 모두 같으면 같은 순위 (1, 2, 2, 4 방식)
const sameStanding = (a, b) =>
    a.totalScore === b.totalScore && accuracyOf(a) === accuracyOf(b) && totalTimeOf(a) === totalTimeOf(b);

function rankRecords(sorted) {
    const ranked = [];
    sorted.forEach((r, i) => {
        const tied = i > 0 && sameStanding(r, sorted[i - 1]);
        ranked.push({ ...r, rank: tied ? ranked[i - 1].rank : i + 1 });
    });
    return ranked;
}

// 한 리더보드: 플레이어마다 최고 기록 1개만 남기고 상위 limit 명
// options: { mode, category, difficulty, period, now, limit }
function buildLeaderboard(history, options = {}) {
    const { period = "allTime", now = new Date(), limit = LEADERBOARD_SIZE, ...filter } = options;
    const candidates = filterRecords(history, filter).filter(r => inPeriod(r, period, now));

    const bestByPlayer = new Map();
    for (const r of candidates) {
        const prev = bestByPlayer.get(r.playerName);
        if (!prev || compareRecords(r, prev) < 0) bestByPlayer.set(r.playerName, r);
    }
    return rankRecords([...bestByPlayer.values()].sort(compareRecords)).slice(0, limit);
}

// 스펙의 leaderboard 구조: { daily, weekly, allTime, byCategory }
// daily/weekly/allTime 은 mode 기준(기본: 전체 도전), byCategory 는 카테고리 도전 기록의 전체 기간 순위
function buildLeaderboards(history, { mode = "full", difficulty, now = new Date(), categories = [] } = {}) {
    const boards = {};
    for (const period of PERIODS) boards[period] = buildLeaderboard(history, { mode, difficulty, period, now });
    boards.byCategory = {};
    for (const category of categories) {
        boards.byCategory[category] = buildLeaderboard(history, { mode: "category", category, difficulty, now });
    }
    return boards;
}

// 방금 저장한 기록의 순위 (리더보드 밖이어도 계산). 같은 조건·기간 기준.
function findRank(history, record, options = {}) {
    const board = buildLeaderboard(history, { ...options, limit: Infinity });
    const entry = board.find(r => r.playerName === record.playerName);
    if (!entry) return null;
    // 이 기록이 플레이어 최고 기록이 아니면 순위표에 오르지 않음
    return entry.id === record.id ? { rank: entry.rank, total: board.length } : null;
}

// ----- 통계 -----

// 플레이어 개인 통계 (playerName 을 빼면 이 브라우저의 모든 기록)
function computeStats(history, { playerName, categories = [] } = {}) {
    const records = filterRecords(history, { playerName })
        .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

    const categoryTotals = Object.fromEntries(categories.map(c => [c, { correct: 0, total: 0 }]));
    let correct = 0;
    let total = 0;
    for (const r of records) {
        correct += r.correctAnswers;
        total += r.totalQuestions;
        for (const [cat, s] of Object.entries(r.categoryStats || {})) {
            if (!categoryTotals[cat]) categoryTotals[cat] = { correct: 0, total: 0 };
            categoryTotals[cat].correct += s.correct || 0;
            categoryTotals[cat].total += s.total || 0;
        }
    }

    const categoryAccuracy = Object.fromEntries(Object.entries(categoryTotals).map(([cat, s]) => [cat, {
        ...s,
        accuracy: s.total ? Math.round((s.correct / s.total) * 100) : null
    }]));

    const playsByMode = {};
    const bestByMode = {};
    for (const r of records) {
        playsByMode[r.mode] = (playsByMode[r.mode] || 0) + 1;
        bestByMode[r.mode] = Math.max(bestByMode[r.mode] ?? -Infinity, r.totalScore);
    }

    return {
        plays: records.length,
        playsByMode,
        bestByMode,
        bestScore: records.length ? Math.max(...records.map(r => r.totalScore)) : null,
        totalCorrect: correct,
        totalQuestions: total,
        accuracy: total ? Math.round((correct / total) * 100) : null,
        longestStreak: records.reduce((m, r) => Math.max(m, r.longestStreak || 0), 0),
        categoryAccuracy,
        // 성장 그래프용: 시간순
        timeline: records.map(r => ({
            id: r.id,
            timestamp: r.timestamp,
            mode: r.mode,
            category: r.category ?? null,
            score: r.totalScore,
            accuracy: accuracyOf(r)
        })),
        recent: records.slice(-5).reverse()
    };
}

// 가장 많이 플레이한 모드 (성장 그래프 기본 선택용)
function mostPlayedMode(stats) {
    const entries = Object.entries(stats.playsByMode);
    if (!entries.length) return null;
    return entries.sort((a, b) => b[1] - a[1])[0][0];
}

// ----- 공유 -----

// labels: { mode, difficulty } 표시용 문자열
function formatShareText(record, { modeLabel, difficultyLabel, rank } = {}) {
    const title = record.category ? `${modeLabel} · ${record.category}` : modeLabel;
    const lines = [
        "🎯 퀴즈 게임 - 지식의 도전",
        `${title}${difficultyLabel ? ` (${difficultyLabel})` : ""}`,
        `점수 ${record.totalScore}점 · 정답 ${record.correctAnswers}/${record.totalQuestions} (${accuracyOf(record)}%)`,
        `최장 연속 정답 ${record.longestStreak || 0} · 평균 ${record.averageResponseTime ?? 0}초`
    ];
    if (rank) lines.push(`🏅 순위 ${rank.rank}위 / ${rank.total}명`);
    return lines.join("\n");
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        STORAGE_KEYS, MAX_HISTORY, LEADERBOARD_SIZE, MAX_NAME_LENGTH, DEFAULT_PLAYER,
        PERIODS, PERIOD_LABELS, DEFAULT_SETTINGS,
        MemoryStorage, LocalDataManager, normalizeName, isValidRecord,
        filterRecords, periodStart, inPeriod, compareRecords,
        buildLeaderboard, buildLeaderboards, findRank,
        computeStats, mostPlayedMode, formatShareText
    };
}
