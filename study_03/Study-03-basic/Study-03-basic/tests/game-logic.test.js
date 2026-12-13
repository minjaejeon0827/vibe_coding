// 실행: node --test tests/game-logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const {
    CATEGORIES, DIFFICULTIES, gameModes, HINT_REMOVE_COUNT,
    ScoreManager, GameTimer, pickQuestions, pickHintRemovals, buildResults
} = require('../game-logic.js');

// questions.js 는 브라우저용 전역 const 이므로 vm 으로 읽어옴
const quizQuestions = vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'questions.js'), 'utf8') + '\nquizQuestions;'
);

// 결정적 난수 (테스트 재현용)
function seededRng(seed = 42) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

test('점수: 기본/시간/노힌트/콤보 보너스 계산', () => {
    const sm = new ScoreManager();
    assert.equal(sm.calculateScore(false, 3, 0, false), 0, '오답은 0점');
    assert.equal(sm.calculateScore(true, 12, 1, true), 10, '기본 점수만');
    assert.equal(sm.calculateScore(true, 9.9, 1, true), 13, '10초 미만 시간 보너스');
    assert.equal(sm.calculateScore(true, 10, 1, true), 10, '정확히 10초는 보너스 없음');
    assert.equal(sm.calculateScore(true, 12, 1, false), 12, '노힌트 보너스');
    assert.equal(sm.calculateScore(true, 5, 1, false), 15, '시간+노힌트');
    assert.equal(sm.calculateScore(true, 5, 3, false), 17, '3연속 콤보 +2');
});

test('점수: 연속 정답 보너스 단계와 상한', () => {
    const sm = new ScoreManager();
    const bonuses = [0, 1, 2, 3, 4, 5, 6, 7, 8, 20].map(n => sm.getConsecutiveBonus(n));
    assert.deepEqual(bonuses, [0, 0, 0, 2, 4, 6, 8, 10, 10, 10]);
});

test('점수: breakdown 합계가 calculateScore와 같음', () => {
    const sm = new ScoreManager();
    for (const args of [[true, 2, 5, false], [true, 14, 0, true], [false, 1, 9, false]]) {
        const b = sm.getBreakdown(...args);
        assert.equal(b.base + b.time + b.noHint + b.combo, sm.calculateScore(...args));
    }
});

test('게임 모드 설정값', () => {
    assert.deepEqual(
        Object.fromEntries(Object.entries(gameModes).map(([k, v]) => [k, [v.questions, v.timeLimit]])),
        { full: [40, null], category: [10, null], speed: [20, 15] }
    );
});

test('문제 데이터: 모든 카테고리가 20문제 이상, id 중복 없음, 형식 검사', () => {
    for (const c of CATEGORIES) {
        assert.ok(quizQuestions.filter(q => q.category === c).length >= 20, c);
    }
    for (const q of quizQuestions) {
        assert.ok(CATEGORIES.includes(q.category), `id ${q.id} 카테고리`);
        assert.ok(['easy', 'medium', 'hard'].includes(q.difficulty), `id ${q.id} 난이도`);
        assert.equal(q.options.length, 4, `id ${q.id} 보기 수`);
        assert.equal(new Set(q.options).size, 4, `id ${q.id} 보기 중복`);
        assert.ok(Number.isInteger(q.correctAnswer) && q.correctAnswer >= 0 && q.correctAnswer < 4, `id ${q.id} 정답`);
        assert.ok(q.question.trim() && q.explanation.trim(), `id ${q.id} 문장`);
    }
    const ids = quizQuestions.map(q => q.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('전체 도전: 40문제, 카테고리당 10문제, 중복 없음', () => {
    for (let seed = 1; seed <= 20; seed++) {
        const qs = pickQuestions(quizQuestions, 'full', null, seededRng(seed));
        assert.equal(qs.length, 40);
        assert.equal(new Set(qs.map(q => q.id)).size, 40);
        for (const c of CATEGORIES) assert.equal(qs.filter(q => q.category === c).length, 10);
    }
});

test('스피드 퀴즈: 20문제, 카테고리당 5문제', () => {
    const qs = pickQuestions(quizQuestions, 'speed', null, seededRng(7));
    assert.equal(qs.length, 20);
    for (const c of CATEGORIES) assert.equal(qs.filter(q => q.category === c).length, 5);
});

test('카테고리 도전: 10문제, 모두 해당 카테고리, 세계지리는 id 12가 첫 문제', () => {
    for (const c of CATEGORIES) {
        for (let seed = 1; seed <= 10; seed++) {
            const qs = pickQuestions(quizQuestions, 'category', c, seededRng(seed));
            assert.equal(qs.length, 10);
            assert.ok(qs.every(q => q.category === c));
            assert.equal(new Set(qs.map(q => q.id)).size, 10);
            if (c === '세계지리') assert.equal(qs[0].id, 12);
        }
    }
});

test('힌트: 정답이 아닌 보기 2개를 제거', () => {
    for (const q of quizQuestions) {
        for (let seed = 1; seed <= 5; seed++) {
            const removed = pickHintRemovals(q, seededRng(seed));
            assert.equal(removed.length, HINT_REMOVE_COUNT);
            assert.equal(new Set(removed).size, HINT_REMOVE_COUNT);
            assert.ok(!removed.includes(q.correctAnswer), `id ${q.id}`);
            assert.ok(removed.every(i => i >= 0 && i < q.options.length));
        }
    }
});

test('타이머: 경과 시간 측정, 일시정지 시간 제외', () => {
    let now = 0;
    const t = new GameTimer(() => now);
    t.start();
    now = 4000;
    assert.equal(t.elapsedSeconds(), 4);
    t.pause();
    now = 60000; // 일시정지 중 56초 흐름
    assert.equal(t.elapsedSeconds(), 4);
    t.pause(); // 중복 호출 무해
    t.resume();
    now = 62500;
    assert.equal(t.elapsedSeconds(), 6.5);
    t.resume(); // 중복 호출 무해
    assert.equal(t.stop(), 6.5);
    now = 99999;
    assert.equal(t.elapsedSeconds(), 6.5, '정지 후 고정');
    t.start();
    assert.equal(t.elapsedSeconds(), 0, 'start는 초기화');
});

test('결과 분석: 점수/정답률/카테고리/평균시간/최장연속', () => {
    const sm = new ScoreManager();
    const plays = [
        ['한국사', true, 5, false],
        ['한국사', true, 8, false],
        ['과학', true, 12, true],
        ['과학', false, 15, false],
        ['세계지리', true, 3, false],
        ['세계지리', true, 4, false],
        ['세계지리', true, 6, false],
        ['예술과 문화', false, 9, true]
    ];
    let streak = 0;
    const answers = plays.map(([category, isCorrect, timeSpent, hintUsed], i) => {
        streak = isCorrect ? streak + 1 : 0;
        return {
            questionId: i, category, isCorrect, timeSpent, hintUsed, timedOut: timeSpent === 15,
            score: sm.calculateScore(isCorrect, timeSpent, streak, hintUsed),
            breakdown: sm.getBreakdown(isCorrect, timeSpent, streak, hintUsed)
        };
    });
    // 점수: 15, 15, 10+2(3콤보)=12, 0, 15, 15, 15+2(3콤보)=17, 0 = 89
    const r = buildResults(answers, 8);
    assert.equal(r.totalScore, 89);
    assert.equal(r.correctAnswers, 6);
    assert.equal(r.totalQuestions, 8);
    assert.equal(r.accuracy, 75);
    assert.deepEqual(r.categoryStats, {
        '한국사': { correct: 2, total: 2 },
        '과학': { correct: 1, total: 2 },
        '세계지리': { correct: 3, total: 3 },
        '예술과 문화': { correct: 0, total: 1 }
    });
    assert.equal(r.averageResponseTime, 7.8); // 62 / 8 = 7.75 → 7.8
    assert.equal(r.longestStreak, 3);
    assert.equal(r.hintsUsed, 2);
    assert.equal(r.timeouts, 1);
    assert.deepEqual(r.scoreBreakdown, { base: 60, time: 15, noHint: 10, combo: 4 });
    const b = r.scoreBreakdown;
    assert.equal(b.base + b.time + b.noHint + b.combo, r.totalScore);
});

test('결과 분석: 빈 답안', () => {
    const r = buildResults([], 0);
    assert.equal(r.accuracy, 0);
    assert.equal(r.averageResponseTime, 0);
    assert.equal(r.longestStreak, 0);
});

test('난이도: 선택한 난이도를 우선 출제하고, 모자라면 가까운 난이도로 채움', () => {
    for (const difficulty of DIFFICULTIES.filter(d => d !== 'all')) {
        for (const mode of ['full', 'speed', 'category']) {
            for (const c of (mode === 'category' ? CATEGORIES : [null])) {
                for (let seed = 1; seed <= 5; seed++) {
                    const qs = pickQuestions(quizQuestions, mode, c, seededRng(seed), difficulty);
                    assert.equal(qs.length, gameModes[mode].questions);
                    assert.equal(new Set(qs.map(q => q.id)).size, qs.length);
                    // 카테고리마다: 고른 난이도 문제는 가능한 만큼 모두 포함
                    for (const cat of (c ? [c] : CATEGORIES)) {
                        const need = mode === 'category' ? 10 : gameModes[mode].questions / CATEGORIES.length;
                        const available = quizQuestions.filter(q => q.category === cat && q.difficulty === difficulty).length;
                        const got = qs.filter(q => q.category === cat && q.difficulty === difficulty).length;
                        assert.equal(got, Math.min(need, available), `${mode} ${cat} ${difficulty}`);
                    }
                    // easy 를 골랐는데 hard 가 섞였다면 medium 이 모두 소진된 경우뿐
                    if (difficulty !== 'medium') {
                        const far = difficulty === 'easy' ? 'hard' : 'easy';
                        const near = 'medium';
                        for (const cat of (c ? [c] : CATEGORIES)) {
                            const hasFar = qs.some(q => q.category === cat && q.difficulty === far);
                            if (hasFar) {
                                const nearAll = quizQuestions.filter(q => q.category === cat && q.difficulty === near).length;
                                assert.equal(qs.filter(q => q.category === cat && q.difficulty === near).length, nearAll);
                            }
                        }
                    }
                }
            }
        }
    }
});

test('난이도: 기본값은 all, 잘못된 값은 오류', () => {
    const a = pickQuestions(quizQuestions, 'full', null, seededRng(3));
    const b = pickQuestions(quizQuestions, 'full', null, seededRng(3), 'all');
    assert.deepEqual(a.map(q => q.id), b.map(q => q.id));
    assert.throws(() => pickQuestions(quizQuestions, 'full', null, seededRng(3), 'nightmare'));
});
