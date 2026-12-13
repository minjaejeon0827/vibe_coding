// 실행: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');

const {
    STORAGE_KEYS, MAX_HISTORY, MemoryStorage, LocalDataManager, normalizeName,
    periodStart, buildLeaderboard, buildLeaderboards, findRank,
    computeStats, mostPlayedMode, formatShareText
} = require('../records.js');

// 현지 시간 기준 날짜 (시간대와 무관하게 테스트가 재현되도록 Date(y, m, d, ...) 사용)
const local = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

function makeResult(overrides = {}) {
    return {
        playerName: '민재', mode: 'full', category: null, difficulty: 'all',
        totalScore: 100, correctAnswers: 8, totalQuestions: 10, accuracy: 80,
        averageResponseTime: 5, totalTime: 50, longestStreak: 3, hintsUsed: 0, timeouts: 0,
        categoryStats: { '한국사': { correct: 3, total: 4 }, '과학': { correct: 5, total: 6 } },
        ...overrides
    };
}

// 시각을 지정해 저장하는 헬퍼
function managerAt(storage, date) {
    return new LocalDataManager(storage, () => date);
}

test('저장: 결과가 저장되고 다시 읽힘 (timestamp, id 부여)', () => {
    const storage = new MemoryStorage();
    const dm = managerAt(storage, local(2026, 12, 6));
    const { record, saved } = dm.saveGameResult(makeResult());
    assert.equal(saved, true);
    assert.equal(record.timestamp, local(2026, 12, 6).toISOString());
    assert.ok(record.id);

    // 새 인스턴스(= 새로고침)에서도 그대로 읽힘
    const reloaded = new LocalDataManager(storage);
    assert.equal(reloaded.getGameHistory().length, 1);
    assert.deepEqual(reloaded.getGameHistory()[0], record);
});

test('저장: 최고 점수 — 기록 없으면 null, 조건별 최고 점수', () => {
    const storage = new MemoryStorage();
    const dm = managerAt(storage, local(2026, 12, 6));
    assert.equal(dm.getBestScore(), null, '빈 기록은 -Infinity 가 아니라 null');
    dm.saveGameResult(makeResult({ totalScore: 120 }));
    dm.saveGameResult(makeResult({ totalScore: 300, mode: 'speed' }));
    dm.saveGameResult(makeResult({ totalScore: 90, playerName: '지우' }));
    assert.equal(dm.getBestScore(), 300);
    assert.equal(dm.getBestScore({ mode: 'full' }), 120);
    assert.equal(dm.getBestScore({ playerName: '지우' }), 90);
    assert.equal(dm.getBestScore({ playerName: '없음' }), null);
});

test('저장: 깨진 JSON·잘못된 항목은 무시', () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.history, '{not json');
    const dm = new LocalDataManager(storage);
    assert.deepEqual(dm.getGameHistory(), []);

    storage.setItem(STORAGE_KEYS.history, JSON.stringify([
        { mode: 'full' },                                     // 필드 누락
        null,
        { ...makeResult(), timestamp: 'not a date' },
        { ...makeResult(), timestamp: local(2026, 1, 1).toISOString() }
    ]));
    assert.equal(dm.getGameHistory().length, 1);
    assert.equal(dm.saveGameResult(makeResult()).saved, true);
    assert.equal(dm.getGameHistory().length, 2);
});

test('저장: 최대 개수를 넘으면 오래된 기록부터 삭제', () => {
    const storage = new MemoryStorage();
    const old = Array.from({ length: MAX_HISTORY }, (_, i) => ({
        ...makeResult({ totalScore: i }), id: `old${i}`, timestamp: local(2026, 1, 1).toISOString()
    }));
    storage.setItem(STORAGE_KEYS.history, JSON.stringify(old));
    const dm = new LocalDataManager(storage);
    dm.saveGameResult(makeResult({ totalScore: 9999 }));
    const h = dm.getGameHistory();
    assert.equal(h.length, MAX_HISTORY);
    assert.equal(h[0].id, 'old1');
    assert.equal(h.at(-1).totalScore, 9999);
});

test('저장: 용량 초과 시 오래된 기록을 줄여서 저장', () => {
    const storage = new MemoryStorage();
    const real = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
        if (key === STORAGE_KEYS.history && JSON.parse(value).length > 3) {
            const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
        }
        real(key, value);
    };
    const dm = new LocalDataManager(storage);
    for (let i = 0; i < 6; i++) dm.saveGameResult(makeResult({ totalScore: i }));
    const h = dm.getGameHistory();
    assert.ok(h.length <= 3 && h.length >= 1);
    assert.equal(h.at(-1).totalScore, 5, '가장 최근 기록은 남음');
});

test('저장: localStorage 를 못 쓰면 메모리 저장소로 대체', () => {
    const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() {} };
    const dm = new LocalDataManager(broken);
    assert.equal(dm.persistent, false);
    assert.equal(dm.saveGameResult(makeResult()).saved, true);
    assert.equal(dm.getGameHistory().length, 1);
    assert.equal(new LocalDataManager(null).persistent, false);
});

test('저장: 이름 정리, 설정 저장/병합, 기록 초기화', () => {
    assert.equal(normalizeName('  민재  '), '민재');
    assert.equal(normalizeName(''), '플레이어');
    assert.equal(normalizeName('가나다라마바사아자차카타파하'), '가나다라마바사아자차카타');

    const storage = new MemoryStorage();
    const dm = new LocalDataManager(storage);
    assert.deepEqual(dm.getSettings(), { playerName: '', difficulty: 'all', theme: null, sound: false });
    dm.saveSettings({ playerName: '민재' });
    dm.saveSettings({ theme: 'dark' });
    assert.deepEqual(new LocalDataManager(storage).getSettings(),
        { playerName: '민재', difficulty: 'all', theme: 'dark', sound: false });

    dm.saveGameResult(makeResult());
    dm.clearHistory();
    assert.deepEqual(dm.getGameHistory(), []);
    assert.equal(dm.getSettings().playerName, '민재', '기록 초기화는 설정을 지우지 않음');
});

test('기간: 오늘 0시, 이번 주 월요일 0시', () => {
    const sunday = local(2026, 12, 6, 15);   // 2026-12-06 은 일요일
    assert.equal(periodStart('daily', sunday).getTime(), local(2026, 12, 6, 0).getTime());
    assert.equal(periodStart('weekly', sunday).getTime(), local(2026, 11, 30, 0).getTime());
    const monday = local(2026, 11, 30, 9);
    assert.equal(periodStart('weekly', monday).getTime(), local(2026, 11, 30, 0).getTime());
    assert.equal(periodStart('allTime', sunday), null);
    assert.throws(() => periodStart('yearly', sunday));
});

// 리더보드용 기록 묶음
function seedHistory() {
    const storage = new MemoryStorage();
    const add = (date, r) => managerAt(storage, date).saveGameResult(makeResult(r)).record;
    const rec = {
        a1: add(local(2026, 12, 6, 9), { playerName: 'A', totalScore: 300 }),
        a2: add(local(2026, 12, 6, 10), { playerName: 'A', totalScore: 350 }),
        b1: add(local(2026, 12, 6, 11), { playerName: 'B', totalScore: 350, accuracy: 90 }),
        c1: add(local(2026, 12, 1, 11), { playerName: 'C', totalScore: 500 }),          // 이번 주
        d1: add(local(2026, 11, 20, 11), { playerName: 'D', totalScore: 900 }),         // 지난달
        e1: add(local(2026, 12, 6, 12), { playerName: 'E', totalScore: 999, mode: 'speed' }),
        f1: add(local(2026, 12, 6, 12), { playerName: 'F', totalScore: 80, mode: 'category', category: '과학' }),
        g1: add(local(2026, 12, 5, 12), { playerName: 'G', totalScore: 95, mode: 'category', category: '과학' }),
        h1: add(local(2026, 12, 6, 12), { playerName: 'H', totalScore: 99, mode: 'category', category: '한국사' })
    };
    return { history: new LocalDataManager(storage).getGameHistory(), rec };
}

test('순위: 기간·모드별, 플레이어당 최고 기록 1개, 동점은 정답률로', () => {
    const { history } = seedHistory();
    const now = local(2026, 12, 6, 18);
    const names = board => board.map(r => `${r.rank}:${r.playerName}:${r.totalScore}`);

    assert.deepEqual(names(buildLeaderboard(history, { mode: 'full', period: 'daily', now })),
        ['1:B:350', '2:A:350']);
    assert.deepEqual(names(buildLeaderboard(history, { mode: 'full', period: 'weekly', now })),
        ['1:C:500', '2:B:350', '3:A:350']);
    assert.deepEqual(names(buildLeaderboard(history, { mode: 'full', period: 'allTime', now })),
        ['1:D:900', '2:C:500', '3:B:350', '4:A:350']);
    assert.deepEqual(names(buildLeaderboard(history, { mode: 'category', category: '과학', now })),
        ['1:G:95', '2:F:80']);
});

test('순위: 완전히 같은 기록은 같은 순위, 미래 기록은 기간에서 제외', () => {
    const storage = new MemoryStorage();
    const at = local(2026, 12, 6, 10);
    for (const p of ['X', 'Y', 'Z']) managerAt(storage, at).saveGameResult(makeResult({ playerName: p, totalScore: p === 'Z' ? 10 : 50 }));
    managerAt(storage, local(2026, 12, 7)).saveGameResult(makeResult({ playerName: 'W', totalScore: 999 }));
    const history = new LocalDataManager(storage).getGameHistory();
    const board = buildLeaderboard(history, { mode: 'full', period: 'daily', now: local(2026, 12, 6, 18) });
    assert.deepEqual(board.map(r => [r.rank, r.playerName]), [[1, 'X'], [1, 'Y'], [3, 'Z']]);
});

test('순위: 상위 10명까지만', () => {
    const storage = new MemoryStorage();
    for (let i = 0; i < 15; i++) {
        managerAt(storage, local(2026, 12, 6)).saveGameResult(makeResult({ playerName: `P${i}`, totalScore: i * 10 }));
    }
    const history = new LocalDataManager(storage).getGameHistory();
    const board = buildLeaderboard(history, { mode: 'full' });
    assert.equal(board.length, 10);
    assert.equal(board[0].playerName, 'P14');
    assert.equal(board[9].playerName, 'P5');
});

test('순위: 스펙 구조(daily/weekly/allTime/byCategory)와 내 순위 찾기', () => {
    const { history, rec } = seedHistory();
    const now = local(2026, 12, 6, 18);
    const boards = buildLeaderboards(history, { now, categories: ['한국사', '과학', '세계지리'] });
    assert.deepEqual(Object.keys(boards), ['daily', 'weekly', 'allTime', 'byCategory']);
    assert.equal(boards.allTime.length, 4);
    assert.deepEqual(boards.byCategory['세계지리'], []);
    assert.equal(boards.byCategory['한국사'][0].playerName, 'H');

    assert.deepEqual(findRank(history, rec.a2, { mode: 'full', now }), { rank: 4, total: 4 });
    assert.deepEqual(findRank(history, rec.c1, { mode: 'full', period: 'weekly', now }), { rank: 1, total: 3 });
    assert.equal(findRank(history, rec.a1, { mode: 'full', now }), null, '개인 최고가 아닌 기록은 순위 없음');
});

test('통계: 플레이 횟수, 정답률, 카테고리별 정답률, 시간순 타임라인', () => {
    const { history } = seedHistory();
    const s = computeStats(history, { playerName: 'A', categories: ['한국사', '과학', '세계지리'] });
    assert.equal(s.plays, 2);
    assert.equal(s.bestScore, 350);
    assert.equal(s.totalCorrect, 16);
    assert.equal(s.totalQuestions, 20);
    assert.equal(s.accuracy, 80);
    assert.deepEqual(s.categoryAccuracy['한국사'], { correct: 6, total: 8, accuracy: 75 });
    assert.deepEqual(s.categoryAccuracy['세계지리'], { correct: 0, total: 0, accuracy: null });
    assert.deepEqual(s.timeline.map(t => t.score), [300, 350]);
    assert.equal(s.recent[0].totalScore, 350, '최근 기록이 먼저');

    const all = computeStats(history);
    assert.equal(all.plays, 9);
    assert.deepEqual(all.playsByMode, { full: 5, speed: 1, category: 3 });
    assert.equal(mostPlayedMode(all), 'full');
    assert.equal(all.bestByMode.speed, 999);

    const empty = computeStats([], { categories: ['과학'] });
    assert.equal(empty.plays, 0);
    assert.equal(empty.bestScore, null);
    assert.equal(empty.accuracy, null);
    assert.equal(mostPlayedMode(empty), null);
});

test('공유: 결과 문구', () => {
    const text = formatShareText(makeResult({ mode: 'category', category: '과학' }),
        { modeLabel: '카테고리 도전', difficultyLabel: '보통', rank: { rank: 2, total: 7 } });
    assert.equal(text, [
        '🎯 퀴즈 게임 - 지식의 도전',
        '카테고리 도전 · 과학 (보통)',
        '점수 100점 · 정답 8/10 (80%)',
        '최장 연속 정답 3 · 평균 5초',
        '🏅 순위 2위 / 7명'
    ].join('\n'));
});
