const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Engine = require('../magic-sort-engine.js');
const UI = require('../magic-sort-ui.js');

const root = path.join(__dirname, '..');

test('MagicSortEngine validates pours, transfers contiguous top runs, corks solved bottles, and reveals mystery layers', () => {
    const bottles = [
        { id: 0, capacity: 4, kind: 'standard', layers: ['red', 'blue', 'pink', 'pink'], hiddenCount: 2, corked: false },
        { id: 1, capacity: 4, kind: 'standard', layers: ['pink', 'pink'], hiddenCount: 0, corked: false },
        { id: 2, capacity: 4, kind: 'standard', layers: ['green'], hiddenCount: 0, corked: false }
    ];

    assert.equal(Engine.canPour(bottles, 0, 1), true);
    assert.equal(Engine.canPour(bottles, 0, 2), false);
    assert.equal(Engine.computePourCount(bottles, 0, 1), 2);

    const res = Engine.applyPour(bottles, 0, 1);
    assert.ok(res);
    assert.equal(res.count, 2);
    assert.equal(res.color, 'pink');
    assert.equal(res.justCorked, true);
    assert.equal(res.revealed, true);
    assert.equal(res.bottles[1].corked, true);
    assert.equal(res.bottles[0].hiddenCount, 1);
    assert.equal(Engine.canPour(res.bottles, 1, 2), false, 'corked bottles cannot pour');
});

test('MagicSortEngine generates solver-verified levels across Classic, Giant, and Tall modes', () => {
    for (const [mode, lv] of [['classic', 1], ['classic', 5], ['giant', 1], ['giant', 4], ['tall', 1], ['tall', 4]]) {
        const level = Engine.generateLevel(mode, lv);
        assert.equal(level.verifiedSolvable, true, `${mode} Lv.${lv} should be verified solvable`);
        assert.ok(level.parMoves >= 3, `${mode} Lv.${lv} should require real moves`);
        assert.equal(Engine.isWinState(level.bottles), false, 'generated level must not start already solved');

        if (mode === 'giant') {
            assert.equal(level.bottles[0].kind, 'giant');
            assert.ok(level.bottles[0].capacity === 8 || level.bottles[0].capacity === 12);
        }

        // Verify the solver's solution actually reaches isWinState step by step (including '?' reveals)!
        const solution = Engine.solvePuzzle(level.bottles, { maxExpansions: 2500 });
        assert.ok(Array.isArray(solution) && solution.length > 0, `solver must produce solution for ${mode} Lv.${lv}`);
        let state = Engine.cloneBottles(level.bottles);
        for (const step of solution) {
            const applied = Engine.applyPour(state, step.from, step.to);
            assert.ok(applied, `every move in solution must be legal (${mode} Lv.${lv})`);
            state = applied.bottles;
        }
        assert.equal(Engine.isWinState(state), true, `applying solution must reach win state (${mode} Lv.${lv})`);
    }
});

test('MagicSortEngine findHint and addExtraBottle work reliably', () => {
    const level = Engine.generateLevel('classic', 2);
    const hint = Engine.findHint(level.bottles);
    assert.ok(hint.move, 'hint should suggest a legal move');
    assert.equal(Engine.canPour(level.bottles, hint.move.from, hint.move.to), true);

    const expanded = Engine.addExtraBottle(level.bottles, 'classic');
    assert.equal(expanded.length, level.bottles.length + 1);
    assert.deepEqual(expanded[expanded.length - 1].layers, []);
    assert.equal(expanded[expanded.length - 1].capacity, 4);
});

test('MagicSortUI computeLayout produces non-overlapping in-bounds slots across all modes and viewports', () => {
    for (const mode of ['classic', 'giant', 'tall']) {
        const level = Engine.generateLevel(mode, 4);
        for (const [w, h] of [[360, 440], [760, 500]]) {
            const slots = UI.computeLayout(level.bottles, mode, w, h);
            assert.equal(slots.length, level.bottles.length);
            for (const s of slots) {
                assert.ok(s.w > 10 && s.h > 30, `slot size valid in ${mode} ${w}x${h}`);
                assert.ok(s.x >= 0 && s.x + s.w <= w + 1, `slot X within bounds in ${mode} ${w}x${h}`);
                assert.ok(s.y >= 0 && s.y + s.h <= h + 1, `slot Y within bounds in ${mode} ${w}x${h}`);
            }
        }
    }
});

test('MagicSort.html DOM IDs match magic-sort-ui.js getElementById references', () => {
    const html = fs.readFileSync(path.join(root, 'MagicSort.html'), 'utf8');
    const uiJs = fs.readFileSync(path.join(root, 'magic-sort-ui.js'), 'utf8');
    const ids = [...new Set([...uiJs.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]))];
    assert.ok(ids.length >= 16);
    for (const id of ids) {
        assert.ok(html.includes(`id="${id}"`), `MagicSort.html missing id="${id}"`);
    }
});

test('MagicSortEngine rollDifficulty follows 50% easy, 30% normal, 20% hard distribution', () => {
    assert.deepEqual(Engine.DIFFICULTY_WEIGHTS, { easy: 0.5, normal: 0.3, hard: 0.2 });
    assert.equal(Engine.rollDifficulty(() => 0.0), 'easy');
    assert.equal(Engine.rollDifficulty(() => 0.499), 'easy');
    assert.equal(Engine.rollDifficulty(() => 0.5), 'normal');
    assert.equal(Engine.rollDifficulty(() => 0.799), 'normal');
    assert.equal(Engine.rollDifficulty(() => 0.8), 'hard');
    assert.equal(Engine.rollDifficulty(() => 0.999), 'hard');

    const rng = Engine.createRng(20261224);
    const counts = { easy: 0, normal: 0, hard: 0 };
    const samples = 10000;
    for (let i = 0; i < samples; i++) {
        counts[Engine.rollDifficulty(rng)]++;
    }
    assert.ok(Math.abs(counts.easy / samples - 0.5) < 0.02, `easy ratio=${counts.easy / samples}`);
    assert.ok(Math.abs(counts.normal / samples - 0.3) < 0.02, `normal ratio=${counts.normal / samples}`);
    assert.ok(Math.abs(counts.hard / samples - 0.2) < 0.02, `hard ratio=${counts.hard / samples}`);
});

test('MagicSortEngine generates distinct easy, normal, and hard levels across modes', () => {
    const easy = Engine.generateLevel('classic', 1, { difficulty: 'easy' });
    const normal = Engine.generateLevel('classic', 1, { difficulty: 'normal' });
    const hard = Engine.generateLevel('classic', 1, { difficulty: 'hard' });

    assert.equal(easy.difficulty, 'easy');
    assert.equal(normal.difficulty, 'normal');
    assert.equal(hard.difficulty, 'hard');
    assert.ok(easy.colorCount < normal.colorCount && normal.colorCount < hard.colorCount);
    assert.equal(easy.mysteryMode, false);
    assert.equal(hard.mysteryMode, true);
    assert.equal(easy.verifiedSolvable, true);
    assert.equal(normal.verifiedSolvable, true);
    assert.equal(hard.verifiedSolvable, true);
});

test('MagicSortEngine detectDeadlock flags no-move and unsolvable boards without false positives', () => {
    // 1) Zero legal pours remaining
    const noMoves = [
        { id: 0, capacity: 4, kind: 'standard', layers: ['red', 'blue', 'red', 'blue'], hiddenCount: 0, corked: false },
        { id: 1, capacity: 4, kind: 'standard', layers: ['blue', 'red', 'blue', 'red'], hiddenCount: 0, corked: false }
    ];
    const r1 = Engine.detectDeadlock(noMoves);
    assert.equal(r1.deadlocked, true);
    assert.equal(r1.reason, 'no_moves');

    // 2) Legal pours still exist, yet all reachable states dead-end (proven unsolvable)
    const unsolvable = [
        { id: 0, capacity: 4, kind: 'standard', layers: ['red', 'blue', 'green', 'red'], hiddenCount: 0, corked: false },
        { id: 1, capacity: 4, kind: 'standard', layers: ['blue', 'green', 'red'], hiddenCount: 0, corked: false },
        { id: 2, capacity: 4, kind: 'standard', layers: ['green', 'red', 'blue', 'green'], hiddenCount: 0, corked: false },
        { id: 3, capacity: 4, kind: 'standard', layers: ['blue', 'green'], hiddenCount: 0, corked: false }
    ];
    assert.ok(Engine.getValidMoves(unsolvable).length > 0, 'should still have legal moves');
    const r2 = Engine.detectDeadlock(unsolvable);
    assert.equal(r2.deadlocked, true);
    assert.equal(r2.reason, 'unsolvable');

    // 3) Solvable board must not trigger deadlock
    const solvable = Engine.generateLevel('classic', 1, { difficulty: 'easy' }).bottles;
    const r3 = Engine.detectDeadlock(solvable);
    assert.equal(r3.deadlocked, false);
    assert.equal(r3.reason, 'solvable');

    // 4) Regression: bottle with hidden '?' layer underneath same-colored top + empty bottle next to it is NOT a deadlock!
    const hiddenWithEmpty = [
        { id: 0, capacity: 4, kind: 'standard', layers: ['pink', 'pink', 'pink', 'pink'], hiddenCount: 2, corked: false },
        { id: 1, capacity: 4, kind: 'standard', layers: [], hiddenCount: 0, corked: false }
    ];
    const r4 = Engine.detectDeadlock(hiddenWithEmpty);
    assert.equal(r4.deadlocked, false, 'bottle with hidden ? layers + empty bottle must NOT be flagged as deadlock');
    assert.equal(r4.reason, 'solvable');
});

test('MagicSort mega mode generates 1 mega collector + 30 standard bottles with verified solvability and unit conservation', () => {
    assert.ok(Engine.MODES.mega, 'mega mode should be registered in MODES');

    for (const diff of ['easy', 'normal', 'hard']) {
        const lv = Engine.generateLevel('mega', 1, { difficulty: diff });
        assert.equal(lv.mode, 'mega');
        assert.equal(lv.difficulty, diff);
        assert.equal(lv.bottles.length, 31, `${diff} mega mode must have 1 mega + 30 standard bottles`);
        assert.equal(lv.bottles[0].kind, 'mega');
        assert.equal(lv.bottles[0].layers.length, lv.megaSeedLayers);
        assert.equal(lv.verifiedSolvable, true, `${diff} mega mode must be verified solvable by forward replay`);
        assert.equal(lv.bottles.some((b) => Engine.isBottleSolved(b)), false, `${diff} mega mode must have zero pre-solved bottles`);

        const totalUnits = lv.bottles.reduce((sum, b) => sum + b.layers.length, 0);
        assert.equal(totalUnits, 120, `${diff} mega mode must conserve exactly 120 liquid units`);

        const hint = Engine.findHint(lv.bottles);
        assert.ok(hint.move && Engine.canPour(lv.bottles, hint.move.from, hint.move.to), `${diff} mega hint must be a legal pour`);

        const dl = Engine.detectDeadlock(lv.bottles);
        assert.equal(dl.deadlocked, false, `${diff} mega opening board must not be flagged as deadlock`);
    }
});


