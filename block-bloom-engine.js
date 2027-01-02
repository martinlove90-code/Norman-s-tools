/* Block Bloom (方塊大滿足) — Core Rules, Collision, Hint & Wave-Solver Engine */
const BlockBloomEngine = (() => {
    const DIRECTIONS = ['any', 'up', 'down', 'left', 'right'];

    function cellKey(r, c) {
        return `${r},${c}`;
    }

    function createLevelState(level) {
        const holes = new Set((level.holes || []).map(([r, c]) => cellKey(r, c)));
        const rocks = new Set((level.rocks || []).map(([r, c]) => cellKey(r, c)));
        const blocks = (level.blocks || []).map((b) => ({
            id: String(b.id),
            row: b.row,
            col: b.col,
            area: b.area,
            direction: DIRECTIONS.includes(b.direction) ? b.direction : 'any'
        }));

        return {
            id: level.id,
            index: level.index || 1,
            title: level.title || `第 ${level.index || 1} 關`,
            stageLabel: level.stageLabel || '',
            rows: level.rows,
            cols: level.cols,
            holes,
            rocks,
            blocks,
            totalBlocks: blocks.length,
            clearedCount: 0,
            completed: blocks.length === 0,
            completionRecorded: false,
            deadlocked: false,
            hint: null // { level: 1|2, blockId, move }
        };
    }

    function getBlockById(state, blockId) {
        return state.blocks.find((b) => b.id === blockId) || null;
    }

    function getBlockAt(state, row, col) {
        return state.blocks.find((b) => b.row === row && b.col === col) || null;
    }

    function isCellInBounds(state, r, c) {
        return r >= 1 && r <= state.rows && c >= 1 && c <= state.cols;
    }

    function evaluateDrag(state, blockId, endRow, endCol) {
        const block = getBlockById(state, blockId);
        if (!block) {
            return {
                valid: false,
                status: 'invalid',
                area: 0,
                targetArea: 0,
                rect: null,
                cells: [],
                conflictCells: [],
                directionError: false,
                outOfBounds: false
            };
        }

        if (!isCellInBounds(state, endRow, endCol)) {
            return {
                valid: false,
                status: 'out_of_bounds',
                area: 0,
                targetArea: block.area,
                rect: null,
                cells: [],
                conflictCells: [],
                directionError: false,
                outOfBounds: true
            };
        }

        const startR = block.row;
        const startC = block.col;
        const minR = Math.min(startR, endRow);
        const maxR = Math.max(startR, endRow);
        const minC = Math.min(startC, endCol);
        const maxC = Math.max(startC, endCol);
        const height = maxR - minR + 1;
        const width = maxC - minC + 1;
        const area = height * width;

        // Check arrow direction constraint
        let directionError = false;
        if (block.direction === 'right') {
            if (endRow !== startR || endCol < startC) directionError = true;
        } else if (block.direction === 'left') {
            if (endRow !== startR || endCol > startC) directionError = true;
        } else if (block.direction === 'down') {
            if (endCol !== startC || endRow < startR) directionError = true;
        } else if (block.direction === 'up') {
            if (endCol !== startC || endRow > startR) directionError = true;
        }

        // Build occupied map of other remaining blocks
        const otherBlocks = new Set();
        for (let i = 0; i < state.blocks.length; i++) {
            const ob = state.blocks[i];
            if (ob.id !== block.id) otherBlocks.add(cellKey(ob.row, ob.col));
        }

        const cells = [];
        const conflictCells = [];
        for (let r = minR; r <= maxR; r++) {
            for (let c = minC; c <= maxC; c++) {
                cells.push([r, c]);
                const k = cellKey(r, c);
                if (state.holes.has(k) || state.rocks.has(k) || otherBlocks.has(k)) {
                    conflictCells.push([r, c]);
                }
            }
        }

        let status = 'short';
        let valid = false;
        if (directionError) {
            status = 'wrong_dir';
        } else if (conflictCells.length > 0) {
            status = 'blocked';
        } else if (area > block.area) {
            status = 'over';
        } else if (area === block.area) {
            status = 'exact';
            valid = true;
        } else {
            status = 'short';
        }

        return {
            valid,
            status,
            area,
            targetArea: block.area,
            rect: { minR, maxR, minC, maxC, width, height },
            cells,
            conflictCells,
            directionError,
            outOfBounds: false
        };
    }

    function findValidMovesForBlock(state, block) {
        const moves = [];
        const area = block.area;
        const dirs = block.direction;

        if (dirs === 'right') {
            const endC = block.col + area - 1;
            const ev = evaluateDrag(state, block.id, block.row, endC);
            if (ev.valid) moves.push({ blockId: block.id, endRow: block.row, endCol: endC, eval: ev });
            return moves;
        }
        if (dirs === 'left') {
            const endC = block.col - area + 1;
            const ev = evaluateDrag(state, block.id, block.row, endC);
            if (ev.valid) moves.push({ blockId: block.id, endRow: block.row, endCol: endC, eval: ev });
            return moves;
        }
        if (dirs === 'down') {
            const endR = block.row + area - 1;
            const ev = evaluateDrag(state, block.id, endR, block.col);
            if (ev.valid) moves.push({ blockId: block.id, endRow: endR, endCol: block.col, eval: ev });
            return moves;
        }
        if (dirs === 'up') {
            const endR = block.row - area + 1;
            const ev = evaluateDrag(state, block.id, endR, block.col);
            if (ev.valid) moves.push({ blockId: block.id, endRow: endR, endCol: block.col, eval: ev });
            return moves;
        }

        // 'any': enumerate all factor pairs (h, w) where h * w === area across all 4 quadrants
        const seen = new Set();
        for (let h = 1; h <= area; h++) {
            if (area % h !== 0) continue;
            const w = area / h;
            const drs = h === 1 ? [0] : [-(h - 1), h - 1];
            const dcs = w === 1 ? [0] : [-(w - 1), w - 1];
            for (const dr of drs) {
                for (const dc of dcs) {
                    const endR = block.row + dr;
                    const endC = block.col + dc;
                    const key = `${endR},${endC}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const ev = evaluateDrag(state, block.id, endR, endC);
                    if (ev.valid) {
                        moves.push({ blockId: block.id, endRow: endR, endCol: endC, eval: ev });
                    }
                }
            }
        }
        return moves;
    }

    function findAllValidMoves(state) {
        const all = [];
        for (let i = 0; i < state.blocks.length; i++) {
            const moves = findValidMovesForBlock(state, state.blocks[i]);
            for (let j = 0; j < moves.length; j++) all.push(moves[j]);
        }
        return all;
    }

    function commitDrag(state, blockId, endRow, endCol) {
        if (state.completed) {
            return { cleared: false, completed: true, newlyCompleted: false, eval: null, removedBlock: null };
        }
        const ev = evaluateDrag(state, blockId, endRow, endCol);
        if (!ev.valid) {
            return { cleared: false, completed: false, newlyCompleted: false, eval: ev, removedBlock: null };
        }

        const idx = state.blocks.findIndex((b) => b.id === blockId);
        if (idx === -1) {
            return { cleared: false, completed: false, newlyCompleted: false, eval: ev, removedBlock: null };
        }

        const [removedBlock] = state.blocks.splice(idx, 1);
        state.clearedCount += 1;
        state.hint = null;

        let newlyCompleted = false;
        if (state.blocks.length === 0) {
            state.completed = true;
            if (!state.completionRecorded) {
                state.completionRecorded = true;
                newlyCompleted = true;
            }
            state.deadlocked = false;
        } else {
            state.deadlocked = findAllValidMoves(state).length === 0;
        }

        return {
            cleared: true,
            completed: state.completed,
            newlyCompleted,
            eval: ev,
            removedBlock
        };
    }

    function requestHint(state) {
        if (state.completed || state.blocks.length === 0) return null;

        // If level 1 hint is already active and still valid, escalate to level 2 (full drag range)
        if (state.hint && state.hint.level === 1) {
            const blk = getBlockById(state, state.hint.blockId);
            if (blk) {
                const moves = findValidMovesForBlock(state, blk);
                if (moves.length > 0) {
                    state.hint = { level: 2, blockId: blk.id, move: moves[0] };
                    return state.hint;
                }
            }
        }

        // If level 2 hint is already active and still valid, keep returning it
        if (state.hint && state.hint.level === 2) {
            const blk = getBlockById(state, state.hint.blockId);
            if (blk && evaluateDrag(state, blk.id, state.hint.move.endRow, state.hint.move.endCol).valid) {
                return state.hint;
            }
        }

        // Pick a currently solvable block (prefer arrow blocks or smaller area for intuitive teaching)
        const allMoves = findAllValidMoves(state);
        if (allMoves.length === 0) {
            state.deadlocked = true;
            state.hint = null;
            return null;
        }
        const chosen = allMoves[0];
        state.hint = { level: 1, blockId: chosen.blockId, move: chosen };
        return state.hint;
    }

    /**
     * Wave-peeling verifier (Spec Section 5):
     * Each wave finds all currently solvable blocks and removes them together,
     * measuring dependency depth (waves) and verifying 100% solvability.
     */
    function solveLevel(level) {
        // Basic structural validation: no overlapping start blocks, no block on hole/rock/OOB
        const holes = new Set((level.holes || []).map(([r, c]) => cellKey(r, c)));
        const rocks = new Set((level.rocks || []).map(([r, c]) => cellKey(r, c)));
        const starts = new Set();
        for (const b of (level.blocks || [])) {
            if (b.row < 1 || b.row > level.rows || b.col < 1 || b.col > level.cols) {
                return { solvable: false, error: `Block ${b.id} out of bounds`, waves: 0, firstWaveCount: 0, steps: [] };
            }
            const k = cellKey(b.row, b.col);
            if (holes.has(k) || rocks.has(k)) {
                return { solvable: false, error: `Block ${b.id} on obstacle`, waves: 0, firstWaveCount: 0, steps: [] };
            }
            if (starts.has(k)) {
                return { solvable: false, error: `Duplicate block start at ${k}`, waves: 0, firstWaveCount: 0, steps: [] };
            }
            starts.add(k);
        }

        const sim = createLevelState(level);
        const steps = [];
        let waves = 0;
        let firstWaveCount = 0;

        while (sim.blocks.length > 0) {
            const waveMoves = [];
            for (const b of sim.blocks) {
                const moves = findValidMovesForBlock(sim, b);
                if (moves.length > 0) waveMoves.push(moves[0]);
            }
            if (waveMoves.length === 0) {
                return { solvable: false, error: 'Deadlock reached', waves, firstWaveCount, steps };
            }
            waves += 1;
            if (waves === 1) firstWaveCount = waveMoves.length;
            for (const m of waveMoves) {
                commitDrag(sim, m.blockId, m.endRow, m.endCol);
                steps.push({ blockId: m.blockId, endRow: m.endRow, endCol: m.endCol, wave: waves });
            }
        }

        return { solvable: true, error: null, waves, firstWaveCount, steps };
    }

    return {
        DIRECTIONS,
        cellKey,
        createLevelState,
        getBlockById,
        getBlockAt,
        isCellInBounds,
        evaluateDrag,
        findValidMovesForBlock,
        findAllValidMoves,
        commitDrag,
        requestHint,
        solveLevel
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = BlockBloomEngine;
