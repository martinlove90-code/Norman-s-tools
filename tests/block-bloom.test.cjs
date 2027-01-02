const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BlockBloomEngine = require('../block-bloom-engine.js');
const BlockBloomLevels = require('../block-bloom-levels.js');

test('BlockBloom spec checklist 1 & 2: tutorial-01 blocking order (A blocked by B until B clears) and C 2x2 valid while 3 or 6 bounce back', () => {
    const tutorial = BlockBloomLevels.LEVELS[0];
    assert.equal(tutorial.id, 'tutorial-01');
    const state = BlockBloomEngine.createLevelState(tutorial);

    // A (1,1 right 4) cannot pass through B (1,3) before B is cleared
    const aBlocked = BlockBloomEngine.evaluateDrag(state, 'A', 1, 4);
    assert.equal(aBlocked.valid, false);
    assert.equal(aBlocked.status, 'blocked');
    assert.deepEqual(aBlocked.conflictCells, [[1, 3]]);

    // C (3,1 any 4) 2x2 to (2,2) is valid, while 3 cells (3,3) or 6 cells (2,3) bounce back
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'C', 2, 2).valid, true);
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'C', 3, 3).valid, false);
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'C', 3, 3).status, 'short');
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'C', 2, 3).valid, false);
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'C', 2, 3).status, 'over');

    // Clear B (1,3 down 3 -> 3,3), then A (1,1 -> 1,4) succeeds!
    const clearB = BlockBloomEngine.commitDrag(state, 'B', 3, 3);
    assert.equal(clearB.cleared, true);
    assert.equal(clearB.completed, false);

    const aNow = BlockBloomEngine.commitDrag(state, 'A', 1, 4);
    assert.equal(aNow.cleared, true);

    // Clear C (2x2 -> 2,2) completes level and records completion exactly once
    const clearC = BlockBloomEngine.commitDrag(state, 'C', 2, 2);
    assert.equal(clearC.cleared, true);
    assert.equal(clearC.completed, true);
    assert.equal(clearC.newlyCompleted, true);

    // Repeat commit on already-completed state never double-completes
    const repeat = BlockBloomEngine.commitDrag(state, 'C', 2, 2);
    assert.equal(repeat.cleared, false);
    assert.equal(repeat.newlyCompleted, false);
});

test('BlockBloom spec checklist 3 & 4: wrong arrow direction rejected even with matching area, and interior rock inside legal corners rejected', () => {
    const customLevel = {
        id: 'test-obstacles',
        rows: 4,
        cols: 4,
        holes: [[1, 4]],
        rocks: [[2, 2]],
        blocks: [
            { id: 'R', row: 1, col: 3, area: 3, direction: 'left' },
            { id: 'P', row: 1, col: 1, area: 9, direction: 'any' }
        ]
    };
    const state = BlockBloomEngine.createLevelState(customLevel);

    // R is 'left' 3 at (1,3). Dragging down to (3,3) has area 3 but wrong direction!
    const wrongDir = BlockBloomEngine.evaluateDrag(state, 'R', 3, 3);
    assert.equal(wrongDir.valid, false);
    assert.equal(wrongDir.status, 'wrong_dir');
    assert.equal(wrongDir.area, 3);

    // P is 'any' 9 at (1,1). Dragging to (3,3) has both corners valid and area 9,
    // but rock at (2,2) sits strictly inside the rectangle -> MUST be rejected!
    const rockHit = BlockBloomEngine.evaluateDrag(state, 'P', 3, 3);
    assert.equal(rockHit.valid, false);
    assert.equal(rockHit.status, 'blocked');
    assert.ok(rockHit.conflictCells.some(([r, c]) => r === 2 && c === 2));

    // Out-of-bounds drag rejected cleanly
    const oob = BlockBloomEngine.evaluateDrag(state, 'R', 1, 0);
    assert.equal(oob.valid, false);
    assert.equal(oob.status, 'out_of_bounds');
});

test('BlockBloom spec checklist 5 & 6: all 30 levels are 100% solver-verified, every 2-step hint is playable, and DOM IDs match HTML', () => {
    assert.equal(BlockBloomLevels.LEVELS.length, 30);
    const seenIds = new Set();

    for (const lv of BlockBloomLevels.LEVELS) {
        assert.ok(!seenIds.has(lv.id), `Duplicate level id ${lv.id}`);
        seenIds.add(lv.id);
        const solved = BlockBloomEngine.solveLevel(lv);
        assert.equal(solved.solvable, true, `Level ${lv.index} (${lv.id}) failed solver: ${solved.error}`);
        assert.ok(solved.steps.length === lv.blocks.length);

        // Verify 2-step hint always yields a directly executable legal move
        const st = BlockBloomEngine.createLevelState(lv);
        const h1 = BlockBloomEngine.requestHint(st);
        assert.ok(h1 && h1.level === 1);
        const h2 = BlockBloomEngine.requestHint(st);
        assert.ok(h2 && h2.level === 2 && h2.blockId === h1.blockId);
        const exec = BlockBloomEngine.commitDrag(st, h2.blockId, h2.move.endRow, h2.move.endCol);
        assert.equal(exec.cleared, true, `Hint on level ${lv.id} must be playable`);
        assert.equal(st.hint, null, 'Hint must clear after board changes');
    }

    // Verify DOM ID parity between BlockBloom.html and block-bloom-ui.js
    const html = fs.readFileSync(path.join(__dirname, '..', 'BlockBloom.html'), 'utf8');
    const ui = fs.readFileSync(path.join(__dirname, '..', 'block-bloom-ui.js'), 'utf8');
    const idRefs = [...ui.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
    assert.ok(idRefs.length > 15);
    for (const id of idRefs) {
        assert.ok(html.includes(`id="${id}"`), `Missing DOM id="${id}" in BlockBloom.html`);
    }
});

test('BlockBloom arrow blocks allow directional half-plane 2D rectangles (e.g. left allows left, top-left, bottom-left) while rejecting opposite or orthogonal-only drags', () => {
    const lv = {
        id: 'test-halfplane',
        rows: 5,
        cols: 5,
        holes: [],
        rocks: [],
        blocks: [
            { id: 'L', row: 3, col: 4, area: 4, direction: 'left' }
        ]
    };
    const state = BlockBloomEngine.createLevelState(lv);

    // Straight left (1x4 -> 3,1), top-left (2x2 -> 2,3), bottom-left (2x2 -> 4,3) are ALL valid!
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'L', 3, 1).valid, true);
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'L', 2, 3).valid, true);
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'L', 4, 3).valid, true);

    // Opposite right (2x2 -> 4,5) and pure vertical (2x1 / 4x1 on col 4) are rejected!
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'L', 4, 5).status, 'wrong_dir');
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'L', 1, 4).status, 'wrong_dir');
    assert.equal(BlockBloomEngine.evaluateDrag(state, 'L', 5, 4).status, 'wrong_dir');
});
