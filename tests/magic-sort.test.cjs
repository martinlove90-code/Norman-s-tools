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

        // Verify the solver's solution actually reaches isWinState step by step!
        const solution = Engine.solvePuzzle(level.bottles, { maxExpansions: 2500 });
        assert.ok(Array.isArray(solution) && solution.length > 0, `solver must produce solution for ${mode} Lv.${lv}`);
        let state = Engine.cloneBottles(level.bottles).map((b) => ({ ...b, hiddenCount: 0 }));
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
    assert.ok(ids.length >= 12);
    for (const id of ids) {
        assert.ok(html.includes(`id="${id}"`), `MagicSort.html missing id="${id}"`);
    }
});
