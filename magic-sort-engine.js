const MagicSortEngine = (() => {
    const COLORS = [
        { id: 'pink',   name: '霓虹粉', hex: '#ec4899', top: '#fbcfe8', dark: '#be185d', symbol: '●' },
        { id: 'green',  name: '萊姆綠', hex: '#84cc16', top: '#d9f99d', dark: '#4d7c0f', symbol: '▲' },
        { id: 'blue',   name: '天空藍', hex: '#38bdf8', top: '#bae6fd', dark: '#0284c7', symbol: '■' },
        { id: 'dark',   name: '曜石黑', hex: '#0d1117', top: '#283244', dark: '#020408', symbol: '◆' },
        { id: 'white',  name: '珍珠白', hex: '#f1f5f9', top: '#ffffff', dark: '#cbd5e1', symbol: '★' },
        { id: 'yellow', name: '檸檬黃', hex: '#facc15', top: '#fef08a', dark: '#ca8a04', symbol: '✦' },
        { id: 'red',    name: '寶石紅', hex: '#dc2626', top: '#f87171', dark: '#991b1b', symbol: '♥' },
        { id: 'purple', name: '魔幻紫', hex: '#a855f7', top: '#e9d5ff', dark: '#6b21a8', symbol: '✚' },
        { id: 'orange', name: '烈焰橘', hex: '#f97316', top: '#fdba74', dark: '#c2410c', symbol: '⬟' },
        { id: 'teal',   name: '翡翠綠', hex: '#059669', top: '#34d399', dark: '#065f46', symbol: '♣' },
        { id: 'brown',  name: '焦糖棕', hex: '#854d27', top: '#c48a5a', dark: '#451a03', symbol: '♠' },
        { id: 'indigo', name: '皇家藍', hex: '#2563eb', top: '#60a5fa', dark: '#1e3a8a', symbol: '◉' }
    ];
    const COLOR_MAP = new Map(COLORS.map((c) => [c.id, c]));

    const MODES = {
        classic: {
            id: 'classic',
            name: '經典關卡',
            icon: '🧪',
            description: '經典 4 層玻璃瓶分類，隨關卡解鎖更多色系與問號盲層'
        },
        giant: {
            id: 'giant',
            name: '巨瓶模式',
            icon: '🍾',
            description: '左側配置巨型收集瓶，將主色全數匯聚並完成所有分色'
        },
        tall: {
            id: 'tall',
            name: '超高試管',
            icon: '📏',
            description: '8～10 層超高玻璃試管深度排色挑戰'
        },
        mega: {
            id: 'mega',
            name: '巨陣挑戰',
            icon: '👑',
            description: '左側超巨型收集柱＋右側 5×6 共 30 支玻璃瓶的超大型策略關卡'
        }
    };

    const DIFFICULTIES = {
        easy: { id: 'easy', name: '簡單', icon: '🟢', weight: 0.5 },
        normal: { id: 'normal', name: '普通', icon: '🟡', weight: 0.3 },
        hard: { id: 'hard', name: '困難', icon: '🔴', weight: 0.2 }
    };

    const DIFFICULTY_WEIGHTS = {
        easy: DIFFICULTIES.easy.weight,
        normal: DIFFICULTIES.normal.weight,
        hard: DIFFICULTIES.hard.weight
    };

    function rollDifficulty(rng = Math.random) {
        const r = typeof rng === 'function' ? rng() : Math.random();
        if (r < DIFFICULTY_WEIGHTS.easy) return 'easy';
        if (r < DIFFICULTY_WEIGHTS.easy + DIFFICULTY_WEIGHTS.normal) return 'normal';
        return 'hard';
    }

    function createRng(seed) {
        let state = (Number(seed) >>> 0) || 1;
        return () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function hashSeed(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function cloneBottles(bottles) {
        return bottles.map((b) => ({
            id: b.id,
            capacity: b.capacity,
            kind: b.kind,
            layers: [...b.layers],
            hiddenCount: b.hiddenCount || 0,
            corked: Boolean(b.corked)
        }));
    }

    function isBottleSolved(bottle) {
        if (!bottle || bottle.layers.length !== bottle.capacity || bottle.capacity <= 0) return false;
        const first = bottle.layers[0];
        for (let i = 1; i < bottle.layers.length; i++) {
            if (bottle.layers[i] !== first) return false;
        }
        return true;
    }

    function isBottleUniform(bottle) {
        if (!bottle || bottle.layers.length === 0) return true;
        const first = bottle.layers[0];
        for (let i = 1; i < bottle.layers.length; i++) {
            if (bottle.layers[i] !== first) return false;
        }
        return true;
    }

    function getTopRun(bottle) {
        const len = bottle.layers.length;
        if (len === 0) return { color: null, count: 0 };
        const topColor = bottle.layers[len - 1];
        const minVisibleIndex = Math.min(len - 1, Math.max(0, bottle.hiddenCount || 0));
        let count = 1;
        for (let i = len - 2; i >= minVisibleIndex; i--) {
            if (bottle.layers[i] === topColor) count++;
            else break;
        }
        return { color: topColor, count };
    }

    function canPour(bottles, fromIdx, toIdx) {
        if (fromIdx === toIdx) return false;
        const src = bottles[fromIdx];
        const dst = bottles[toIdx];
        if (!src || !dst) return false;
        if (src.corked || dst.corked) return false;
        if (src.layers.length === 0) return false;
        if (dst.layers.length >= dst.capacity) return false;

        const srcTop = src.layers[src.layers.length - 1];
        if (dst.layers.length === 0) return true;
        const dstTop = dst.layers[dst.layers.length - 1];
        return srcTop === dstTop;
    }

    function computePourCount(bottles, fromIdx, toIdx) {
        if (!canPour(bottles, fromIdx, toIdx)) return 0;
        const src = bottles[fromIdx];
        const dst = bottles[toIdx];
        const { count } = getTopRun(src);
        const space = dst.capacity - dst.layers.length;
        return Math.min(count, space);
    }

    function applyPour(bottles, fromIdx, toIdx) {
        const count = computePourCount(bottles, fromIdx, toIdx);
        if (count <= 0) return null;
        const next = cloneBottles(bottles);
        const src = next[fromIdx];
        const dst = next[toIdx];
        const color = src.layers[src.layers.length - 1];

        for (let i = 0; i < count; i++) {
            dst.layers.push(src.layers.pop());
        }

        // Reveal top hidden layer if all visible layers above it were poured away.
        let revealed = false;
        if (src.hiddenCount > 0 && src.layers.length <= src.hiddenCount) {
            src.hiddenCount = Math.max(0, src.layers.length - 1);
            revealed = true;
        }

        let justCorked = false;
        if (isBottleSolved(dst) && dst.hiddenCount === 0) {
            dst.corked = true;
            justCorked = true;
        }

        return {
            bottles: next,
            fromIdx,
            toIdx,
            color,
            count,
            revealed,
            justCorked
        };
    }

    function isWinState(bottles) {
        return bottles.every((b) => b.layers.length === 0 || (isBottleSolved(b) && (b.hiddenCount || 0) === 0));
    }

    function getValidMoves(bottles) {
        const moves = [];
        for (let i = 0; i < bottles.length; i++) {
            for (let j = 0; j < bottles.length; j++) {
                if (canPour(bottles, i, j)) {
                    moves.push({ from: i, to: j });
                }
            }
        }
        return moves;
    }

    function stateSignature(bottles) {
        // Canonical order-independent key grouped by capacity and hiddenCount so symmetric empty bottles dedupe.
        const parts = bottles.map((b) => `${b.capacity}:${b.hiddenCount || 0}:${b.layers.join(',')}`);
        parts.sort();
        return parts.join('|');
    }

    function evaluateState(bottles) {
        let score = 0;
        for (const b of bottles) {
            const len = b.layers.length;
            const hidden = b.hiddenCount || 0;
            score -= hidden * 10;
            if (len === 0) {
                score += 18;
                continue;
            }
            if (isBottleSolved(b) && hidden === 0) {
                score += b.capacity * 32;
                continue;
            }
            let sameAdjacent = 0;
            let transitions = 0;
            let bottomRun = 1;
            let inBottomRun = true;
            for (let i = 1; i < len; i++) {
                if (b.layers[i] === b.layers[i - 1]) {
                    sameAdjacent++;
                    if (inBottomRun) bottomRun++;
                } else {
                    transitions++;
                    inBottomRun = false;
                }
            }
            score += sameAdjacent * 10 + bottomRun * 8 - transitions * 14;
            if ((b.kind === 'giant' || b.kind === 'mega') && hidden === 0 && isBottleUniform(b)) {
                score += len * 12;
            }
        }
        return score;
    }

    function getPrunedMoves(bottles) {
        const rawMoves = [];
        const seenSrcSig = new Set();
        const seenDstSig = new Set();

        for (let i = 0; i < bottles.length; i++) {
            const src = bottles[i];
            if (src.corked || src.layers.length === 0) continue;
            const srcHidden = src.hiddenCount || 0;
            const srcUniform = srcHidden === 0 && isBottleUniform(src);
            const srcSolved = srcHidden === 0 && isBottleSolved(src);
            if (srcSolved) continue;

            // Lossless canonical symmetry pruning: skip duplicate source bottles with identical state.
            const srcSig = `${src.capacity}:${src.kind}:${srcHidden}:${src.layers.join(',')}`;
            if (seenSrcSig.has(srcSig)) continue;
            seenSrcSig.add(srcSig);

            seenDstSig.clear();
            const topRun = getTopRun(src);

            for (let j = 0; j < bottles.length; j++) {
                if (i === j) continue;
                const dst = bottles[j];
                if (!canPour(bottles, i, j)) continue;

                // Never pour a fully-visible uniform bottle into an empty bottle of the same or smaller capacity.
                // Note: if srcHidden > 0, pouring into an empty bottle IS meaningful because it reveals '?' layers!
                if (dst.layers.length === 0) {
                    if (srcUniform && dst.capacity <= src.capacity) continue;
                }

                // Lossless canonical symmetry pruning: skip duplicate destination bottles with identical state.
                const dstHidden = dst.hiddenCount || 0;
                const dstSig = `${dst.capacity}:${dst.kind}:${dstHidden}:${dst.layers.join(',')}`;
                if (seenDstSig.has(dstSig)) continue;
                seenDstSig.add(dstSig);

                const space = dst.capacity - dst.layers.length;
                const pourCount = Math.min(topRun.count, space);
                const dstUniform = dstHidden === 0 && isBottleUniform(dst);
                let moveScore = 0;
                if (dst.layers.length > 0 && dstUniform) {
                    moveScore += 35 + dst.layers.length * 6;
                    if (dst.layers.length + pourCount === dst.capacity) moveScore += 90;
                } else if (dst.layers.length > 0) {
                    moveScore += 18;
                } else {
                    moveScore += 4;
                }
                if (pourCount === topRun.count) moveScore += 20;
                if (srcHidden > 0 && src.layers.length - pourCount <= srcHidden) moveScore += 24; // reveals '?'
                if (src.layers.length === pourCount) moveScore += 16; // frees an empty bottle
                if ((dst.kind === 'giant' || dst.kind === 'mega') && dst.layers.length > 0 && dstUniform) moveScore += 32;

                rawMoves.push({ from: i, to: j, moveScore });
            }
        }

        rawMoves.sort((a, b) => b.moveScore - a.moveScore);
        return rawMoves;
    }

    function solvePuzzleWithStatus(initialBottles, { maxExpansions = 2200, maxDepth = 90 } = {}) {
        const start = initialBottles.map((b) => {
            const hidden = b.hiddenCount || 0;
            return {
                ...b,
                layers: [...b.layers],
                hiddenCount: hidden,
                corked: Boolean(b.corked) || (hidden === 0 && isBottleSolved(b))
            };
        });
        if (isWinState(start)) return { status: 'solved', path: [], expansions: 0 };

        const visited = new Set([stateSignature(start)]);
        const heap = [];
        const pushNode = (node) => {
            heap.push(node);
            let idx = heap.length - 1;
            while (idx > 0) {
                const parent = (idx - 1) >> 1;
                if (heap[parent].priority >= heap[idx].priority) break;
                [heap[parent], heap[idx]] = [heap[idx], heap[parent]];
                idx = parent;
            }
        };
        const popNode = () => {
            const top = heap[0];
            const last = heap.pop();
            if (heap.length > 0) {
                heap[0] = last;
                let idx = 0;
                while (true) {
                    let best = idx;
                    const left = idx * 2 + 1;
                    const right = left + 1;
                    if (left < heap.length && heap[left].priority > heap[best].priority) best = left;
                    if (right < heap.length && heap[right].priority > heap[best].priority) best = right;
                    if (best === idx) break;
                    [heap[idx], heap[best]] = [heap[best], heap[idx]];
                    idx = best;
                }
            }
            return top;
        };

        pushNode({ bottles: start, path: [], priority: evaluateState(start) });

        let expansions = 0;
        let hitDepthLimit = false;
        while (heap.length > 0 && expansions < maxExpansions) {
            const current = popNode();
            expansions++;
            if (current.path.length >= maxDepth) {
                hitDepthLimit = true;
                continue;
            }

            const moves = getPrunedMoves(current.bottles);
            for (const move of moves) {
                const res = applyPour(current.bottles, move.from, move.to);
                if (!res) continue;
                const nextPath = [...current.path, { from: move.from, to: move.to }];
                if (isWinState(res.bottles)) {
                    return { status: 'solved', path: nextPath, expansions };
                }
                const sig = stateSignature(res.bottles);
                if (visited.has(sig)) continue;
                visited.add(sig);
                const priority = evaluateState(res.bottles) - nextPath.length * 2.5 + move.moveScore * 0.25;
                pushNode({ bottles: res.bottles, path: nextPath, priority });
            }
        }
        return {
            status: heap.length === 0 && !hitDepthLimit ? 'exhausted' : 'limit',
            path: null,
            expansions
        };
    }

    /**
     * Fast best-first / greedy-beam solver used both to verify generated puzzles
     * and to provide live AI hints when the player clicks "Hint".
     */
    function solvePuzzle(initialBottles, options = {}) {
        const res = solvePuzzleWithStatus(initialBottles, options);
        return res.status === 'solved' ? res.path : null;
    }

    /**
     * Proven deadlock detector (zero false positives):
     * Returns deadlocked: true when no legal pours remain, only trivial no-op moves remain,
     * or the reachable state space is completely exhausted with no winning path.
     */
    function detectDeadlock(bottles, options = {}) {
        if (isWinState(bottles)) {
            return { deadlocked: false, reason: 'won' };
        }
        if (getValidMoves(bottles).length === 0) {
            return { deadlocked: true, reason: 'no_moves' };
        }
        if (getPrunedMoves(bottles).length === 0) {
            return { deadlocked: true, reason: 'no_useful_moves' };
        }
        const isLargeBoard = bottles.length > 16;
        const search = solvePuzzleWithStatus(bottles, {
            maxExpansions: options.maxExpansions || (isLargeBoard ? 160 : 1800),
            maxDepth: options.maxDepth || (isLargeBoard ? 140 : 95)
        });
        if (search.status === 'solved') {
            return { deadlocked: false, reason: 'solvable', remainingSteps: search.path.length };
        }
        if (search.status === 'exhausted') {
            return { deadlocked: true, reason: 'unsolvable' };
        }
        return { deadlocked: false, reason: 'unknown' };
    }

    function findHint(bottles, options = {}) {
        const isLargeBoard = bottles.length > 16;
        const search = solvePuzzleWithStatus(bottles, {
            maxExpansions: options.maxExpansions || (isLargeBoard ? 650 : 3200),
            maxDepth: options.maxDepth || (isLargeBoard ? 160 : 100)
        });
        if (search.status === 'solved' && search.path.length > 0) {
            return { move: search.path[0], solvable: true, remainingSteps: search.path.length };
        }
        if (search.status === 'exhausted') {
            return { move: null, solvable: false, remainingSteps: 0 };
        }
        const fallbackMoves = getPrunedMoves(bottles);
        if (fallbackMoves.length > 0) {
            return { move: { from: fallbackMoves[0].from, to: fallbackMoves[0].to }, solvable: null, remainingSteps: null };
        }
        return { move: null, solvable: false, remainingSteps: 0 };
    }

    function shuffleInPlace(arr, rng) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function getLevelSpec(mode, level, difficultyPref = 'auto', diffRng = null) {
        const lv = Math.max(1, Math.floor(Number(level) || 1));
        const difficulty = DIFFICULTIES[difficultyPref]
            ? difficultyPref
            : rollDifficulty(diffRng || createRng(hashSeed(`magic-sort-diff:${mode}:${lv}`)));
        const variant = lv % 2;

        if (mode === 'mega') {
            if (difficulty === 'easy') {
                return {
                    mode: 'mega',
                    level: lv,
                    difficulty,
                    megaCap: 20,
                    megaSeedLayers: 4,
                    colorCount: 5,
                    stdBottles: 30,
                    solvedStdCount: 25,
                    emptyStdCount: 5,
                    stdCap: 4,
                    shuffleSteps: 115,
                    mysteryMode: false
                };
            }
            if (difficulty === 'normal') {
                return {
                    mode: 'mega',
                    level: lv,
                    difficulty,
                    megaCap: 20,
                    megaSeedLayers: 2,
                    colorCount: 5,
                    stdBottles: 30,
                    solvedStdCount: 25,
                    emptyStdCount: 5,
                    stdCap: 4,
                    shuffleSteps: 165,
                    mysteryMode: false
                };
            }
            return {
                mode: 'mega',
                level: lv,
                difficulty: 'hard',
                megaCap: 24,
                megaSeedLayers: 2,
                colorCount: 6,
                stdBottles: 30,
                solvedStdCount: 24,
                emptyStdCount: 6,
                stdCap: 4,
                shuffleSteps: 210,
                mysteryMode: false
            };
        }

        if (mode === 'giant') {
            if (difficulty === 'easy') {
                return {
                    mode: 'giant',
                    level: lv,
                    difficulty,
                    giantCap: 8,
                    giantSeedLayers: 2,
                    stdColors: variant === 0 ? 4 : 3,
                    stdCap: 4,
                    emptyBottles: 2,
                    mysteryMode: false
                };
            }
            if (difficulty === 'normal') {
                return {
                    mode: 'giant',
                    level: lv,
                    difficulty,
                    giantCap: variant === 0 ? 12 : 8,
                    giantSeedLayers: variant === 0 ? 3 : 2,
                    stdColors: variant === 0 ? 6 : 5,
                    stdCap: 4,
                    emptyBottles: 2,
                    mysteryMode: false
                };
            }
            return {
                mode: 'giant',
                level: lv,
                difficulty: 'hard',
                giantCap: 12,
                giantSeedLayers: 3,
                stdColors: Math.min(9, 7 + (lv % 3)),
                stdCap: 4,
                emptyBottles: 2,
                mysteryMode: true
            };
        }

        if (mode === 'tall') {
            if (difficulty === 'easy') {
                return {
                    mode: 'tall',
                    level: lv,
                    difficulty,
                    capacity: 8,
                    colorCount: variant === 0 ? 4 : 3,
                    emptyBottles: 2,
                    mysteryMode: false
                };
            }
            if (difficulty === 'normal') {
                return {
                    mode: 'tall',
                    level: lv,
                    difficulty,
                    capacity: variant === 0 ? 10 : 8,
                    colorCount: variant === 0 ? 5 : 4,
                    emptyBottles: 2,
                    mysteryMode: false
                };
            }
            return {
                mode: 'tall',
                level: lv,
                difficulty: 'hard',
                capacity: 10,
                colorCount: variant === 0 ? 6 : 5,
                emptyBottles: 2,
                mysteryMode: true
            };
        }

        // Classic mode
        if (difficulty === 'easy') {
            return {
                mode: 'classic',
                level: lv,
                difficulty,
                capacity: 4,
                colorCount: variant === 0 ? 5 : 4,
                emptyBottles: 2,
                mysteryMode: false
            };
        }
        if (difficulty === 'normal') {
            return {
                mode: 'classic',
                level: lv,
                difficulty,
                capacity: 4,
                colorCount: 6 + (lv % 3),
                emptyBottles: 2,
                mysteryMode: false
            };
        }
        return {
            mode: 'classic',
            level: lv,
            difficulty: 'hard',
            capacity: 4,
            colorCount: 9 + (lv % 3),
            emptyBottles: 2,
            mysteryMode: true
        };
    }

    function buildCandidateBottles(spec, rng) {
        const palette = shuffleInPlace(COLORS.map((c) => c.id), rng);
        const bottles = [];

        if (spec.mode === 'giant') {
            const giantColor = palette[0];
            const stdPalette = palette.slice(1, 1 + spec.stdColors);

            // Giant flask at index 0 with a small starter base of giantColor
            bottles.push({
                id: 0,
                capacity: spec.giantCap,
                kind: 'giant',
                layers: Array(spec.giantSeedLayers).fill(giantColor),
                hiddenCount: 0,
                corked: false
            });

            // Pool remaining giantColor + all standard 4-layer colors
            const pool = [];
            const remainingGiant = spec.giantCap - spec.giantSeedLayers;
            for (let i = 0; i < remainingGiant; i++) pool.push(giantColor);
            for (const color of stdPalette) {
                for (let k = 0; k < spec.stdCap; k++) pool.push(color);
            }
            shuffleInPlace(pool, rng);

            const fullStdCount = Math.floor(pool.length / spec.stdCap);
            const remainder = pool.length % spec.stdCap;
            let cursor = 0;
            let nextId = 1;

            for (let b = 0; b < fullStdCount; b++) {
                const layers = pool.slice(cursor, cursor + spec.stdCap);
                cursor += spec.stdCap;
                bottles.push({
                    id: nextId++,
                    capacity: spec.stdCap,
                    kind: 'standard',
                    layers,
                    hiddenCount: spec.mysteryMode ? 2 : 0,
                    corked: false
                });
            }
            if (remainder > 0) {
                const layers = pool.slice(cursor, cursor + remainder);
                bottles.push({
                    id: nextId++,
                    capacity: spec.stdCap,
                    kind: 'standard',
                    layers,
                    hiddenCount: 0,
                    corked: false
                });
            }
            for (let e = 0; e < spec.emptyBottles; e++) {
                bottles.push({
                    id: nextId++,
                    capacity: spec.stdCap,
                    kind: 'standard',
                    layers: [],
                    hiddenCount: 0,
                    corked: false
                });
            }
            return { bottles, giantColor };
        }

        // Classic or Tall mode
        const usedColors = palette.slice(0, spec.colorCount);
        const pool = [];
        for (const color of usedColors) {
            for (let k = 0; k < spec.capacity; k++) pool.push(color);
        }
        shuffleInPlace(pool, rng);

        const kind = spec.mode === 'tall' ? 'tall' : 'standard';
        const hiddenLayers = spec.mysteryMode ? (spec.mode === 'tall' ? 3 : 2) : 0;
        let nextId = 0;
        for (let b = 0; b < spec.colorCount; b++) {
            const layers = pool.slice(b * spec.capacity, (b + 1) * spec.capacity);
            bottles.push({
                id: nextId++,
                capacity: spec.capacity,
                kind,
                layers,
                hiddenCount: Math.min(hiddenLayers, spec.capacity - 1),
                corked: false
            });
        }
        for (let e = 0; e < spec.emptyBottles; e++) {
            bottles.push({
                id: nextId++,
                capacity: spec.capacity,
                kind,
                layers: [],
                hiddenCount: 0,
                corked: false
            });
        }
        return { bottles, giantColor: null };
    }

    function hasPreSolvedBottle(bottles) {
        return bottles.some((b) => isBottleSolved(b));
    }

    function canReversePour(bottles, srcIdx, dstIdx, k) {
        if (srcIdx === dstIdx || k < 1) return false;
        const src = bottles[srcIdx];
        const dst = bottles[dstIdx];
        if (!src || !dst) return false;
        if (src.layers.length < k) return false;
        if (dst.capacity - dst.layers.length < k) return false;

        const color = src.layers[src.layers.length - 1];
        for (let t = 1; t < k; t++) {
            if (src.layers[src.layers.length - 1 - t] !== color) return false;
        }
        // In forward direction (dst -> src), src must either be empty or still have `color` on top.
        const remaining = src.layers.length - k;
        if (remaining > 0 && src.layers[remaining - 1] !== color) return false;
        // Ensure forward topRun(dst) equals exactly k so applyPour(dst, src) is an exact inverse.
        if (dst.layers.length > 0 && dst.layers[dst.layers.length - 1] === color) return false;
        return true;
    }

    function applyReversePour(bottles, srcIdx, dstIdx, k) {
        const src = bottles[srcIdx];
        const dst = bottles[dstIdx];
        for (let t = 0; t < k; t++) {
            dst.layers.push(src.layers.pop());
        }
    }

    function buildMegaLevel(spec, rng) {
        // High-contrast 5-color signature palette (orange, green, dark, blue, white) + extra vibrant colors for hard/rotation
        const signature = ['orange', 'green', 'dark', 'blue', 'white', 'pink', 'yellow', 'purple', 'red', 'teal'];
        let usedColors;
        if (spec.level === 1) {
            usedColors = signature.slice(0, spec.colorCount);
        } else {
            const pool = [...signature];
            shuffleInPlace(pool, rng);
            usedColors = pool.slice(0, spec.colorCount);
        }
        const megaColor = usedColors[0];

        // Start from the exact solved state S_win:
        // bottles[0]: full mega collector (megaCap units of megaColor)
        // bottles[1..emptyStdCount]: empty standard bottles
        // bottles[emptyStdCount+1..30]: solvedStdCount full standard bottles
        const bottles = [{
            id: 0,
            capacity: spec.megaCap,
            kind: 'mega',
            layers: Array(spec.megaCap).fill(megaColor),
            hiddenCount: 0,
            corked: false
        }];

        let nextId = 1;
        for (let e = 0; e < spec.emptyStdCount; e++) {
            bottles.push({
                id: nextId++,
                capacity: spec.stdCap,
                kind: 'standard',
                layers: [],
                hiddenCount: 0,
                corked: false
            });
        }
        for (let b = 0; b < spec.solvedStdCount; b++) {
            const color = usedColors[b % usedColors.length];
            bottles.push({
                id: nextId++,
                capacity: spec.stdCap,
                kind: 'standard',
                layers: Array(spec.stdCap).fill(color),
                hiddenCount: 0,
                corked: false
            });
        }

        // Recorded in reverse order; reversing gives a 100% legal forward solution.
        const forwardMovesReversed = [];
        let lastSrc = -1;
        let lastDst = -1;

        const pickStdReverseMove = (preferSolvedSrc) => {
            const candidates = [];
            for (let s = 1; s < bottles.length; s++) {
                const src = bottles[s];
                if (src.layers.length === 0) continue;
                const srcSolved = isBottleSolved(src);
                if (preferSolvedSrc && !srcSolved) continue;
                const topRun = getTopRun(src);
                const maxK = Math.min(2, topRun.count);
                for (let d = 1; d < bottles.length; d++) {
                    if (s === d) continue;
                    if (s === lastDst && d === lastSrc) continue;
                    const dst = bottles[d];
                    const space = dst.capacity - dst.layers.length;
                    if (space <= 0) continue;
                    for (let k = Math.min(maxK, space); k >= 1; k--) {
                        if (canReversePour(bottles, s, d, k)) {
                            candidates.push({ s, d, k, weight: (srcSolved ? 5 : 1) + (dst.layers.length > 0 ? 2 : 1) });
                            break;
                        }
                    }
                }
            }
            if (candidates.length === 0) return false;
            const totalW = candidates.reduce((acc, c) => acc + c.weight, 0);
            let roll = rng() * totalW;
            let chosen = candidates[candidates.length - 1];
            for (const c of candidates) {
                roll -= c.weight;
                if (roll <= 0) {
                    chosen = c;
                    break;
                }
            }
            applyReversePour(bottles, chosen.s, chosen.d, chosen.k);
            forwardMovesReversed.push({ from: chosen.d, to: chosen.s });
            lastSrc = chosen.s;
            lastDst = chosen.d;
            return true;
        };

        // Phase 1: Drain mega tube down to megaSeedLayers, interleaved with standard mixing
        // so megaColor settles near the bottoms of many bottles across the grid.
        let guard = 0;
        while (bottles[0].layers.length > spec.megaSeedLayers && guard < 500) {
            guard++;
            const needDrain = bottles[0].layers.length - spec.megaSeedLayers;
            const drainTargets = [];
            for (let d = 1; d < bottles.length; d++) {
                const dst = bottles[d];
                const space = dst.capacity - dst.layers.length;
                if (space <= 0) continue;
                const maxK = Math.min(2, needDrain, space);
                for (let k = maxK; k >= 1; k--) {
                    if (canReversePour(bottles, 0, d, k)) {
                        // Strongly prefer empty bottles first so megaColor anchors at the bottom
                        drainTargets.push({ d, k, weight: dst.layers.length === 0 ? 8 : 2 });
                        break;
                    }
                }
            }
            if (drainTargets.length > 0 && (guard % 3 !== 0 || drainTargets.some((t) => bottles[t.d].layers.length === 0))) {
                const totalW = drainTargets.reduce((acc, c) => acc + c.weight, 0);
                let roll = rng() * totalW;
                let chosen = drainTargets[drainTargets.length - 1];
                for (const c of drainTargets) {
                    roll -= c.weight;
                    if (roll <= 0) {
                        chosen = c;
                        break;
                    }
                }
                applyReversePour(bottles, 0, chosen.d, chosen.k);
                forwardMovesReversed.push({ from: chosen.d, to: 0 });
                lastSrc = 0;
                lastDst = chosen.d;
            } else {
                if (!pickStdReverseMove(true)) {
                    if (!pickStdReverseMove(false)) break;
                }
            }
        }

        // Phase 2: Break up all remaining solved standard bottles and mix deeply.
        let stepsDone = 0;
        while (stepsDone < spec.shuffleSteps) {
            const hasSolvedStd = bottles.slice(1).some((b) => isBottleSolved(b));
            if (hasSolvedStd) {
                if (!pickStdReverseMove(true) && !pickStdReverseMove(false)) break;
            } else {
                if (!pickStdReverseMove(false)) break;
            }
            stepsDone++;
        }

        // Extra pass if any standard bottle is still pre-solved
        let cleanupGuard = 0;
        while (bottles.slice(1).some((b) => isBottleSolved(b)) && cleanupGuard < 80) {
            cleanupGuard++;
            if (!pickStdReverseMove(true) && !pickStdReverseMove(false)) break;
        }

        // Phase 3: Visually arrange standard bottles 1..30 (pure slot permutation, preserves solvability):
        // - Place the least-filled bottle (starter breathing room) at slot 1 (top-left)
        // - Bias bottles with megaColor at the bottom toward the lower rows (rows 4 & 5)
        const stdEntries = bottles.slice(1).map((bottle, idx) => ({
            oldIndex: idx + 1,
            bottle,
            fill: bottle.layers.length,
            hasMegaBottom: bottle.layers.length > 0 && bottle.layers[0] === megaColor ? 1 : 0,
            tie: rng()
        }));

        // Pick the single least-filled bottle for top-left slot 1
        stdEntries.sort((a, b) => (a.fill - b.fill) || (a.tie - b.tie));
        const starterEntry = stdEntries.shift();
        // Sort the remaining 29 so non-mega-bottom appear in upper rows and mega-bottom anchor lower rows
        stdEntries.sort((a, b) => (a.hasMegaBottom - b.hasMegaBottom) || (a.tie - b.tie));
        const orderedEntries = [starterEntry, ...stdEntries];

        const indexMap = new Map([[0, 0]]);
        const finalBottles = [bottles[0]];
        orderedEntries.forEach((entry, idx) => {
            const newIdx = idx + 1;
            indexMap.set(entry.oldIndex, newIdx);
            finalBottles.push({
                ...entry.bottle,
                id: newIdx,
                corked: false
            });
        });

        // Build & replay the exact forward solution to mathematically verify 100% solvability
        const forwardSolution = [];
        for (let i = forwardMovesReversed.length - 1; i >= 0; i--) {
            const mv = forwardMovesReversed[i];
            forwardSolution.push({
                from: indexMap.get(mv.from),
                to: indexMap.get(mv.to)
            });
        }

        let sim = cloneBottles(finalBottles);
        let replayValid = true;
        for (const mv of forwardSolution) {
            const res = applyPour(sim, mv.from, mv.to);
            if (!res) {
                replayValid = false;
                break;
            }
            sim = res.bottles;
        }
        const verifiedSolvable = replayValid && isWinState(sim);

        return {
            bottles: finalBottles,
            giantColor: megaColor,
            verifiedSolvable,
            parMoves: verifiedSolvable ? forwardSolution.length : null
        };
    }

    function generateLevel(mode = 'classic', level = 1, optionsOrSeed = null) {
        let customSeed = null;
        let difficultyPref = 'auto';
        if (typeof optionsOrSeed === 'number') {
            customSeed = optionsOrSeed;
        } else if (optionsOrSeed && typeof optionsOrSeed === 'object') {
            if (optionsOrSeed.seed !== undefined && optionsOrSeed.seed !== null) customSeed = Number(optionsOrSeed.seed);
            if (optionsOrSeed.difficulty) difficultyPref = optionsOrSeed.difficulty;
        }

        const spec = getLevelSpec(mode, level, difficultyPref);
        const baseSeed = customSeed !== null
            ? Number(customSeed)
            : hashSeed(`magic-sort:${spec.mode}:${spec.level}:${spec.difficulty}`);

        if (spec.mode === 'mega') {
            let best = null;
            for (let attempt = 0; attempt < 8; attempt++) {
                const rng = createRng(baseSeed + attempt * 7919);
                const built = buildMegaLevel(spec, rng);
                if (!best) best = built;
                if (built.verifiedSolvable && !hasPreSolvedBottle(built.bottles)) {
                    return {
                        ...spec,
                        bottles: built.bottles,
                        giantColor: built.giantColor,
                        verifiedSolvable: true,
                        parMoves: built.parMoves
                    };
                }
            }
            return {
                ...spec,
                bottles: best.bottles,
                giantColor: best.giantColor,
                verifiedSolvable: best.verifiedSolvable,
                parMoves: best.parMoves
            };
        }

        let fallback = null;
        for (let attempt = 0; attempt < 28; attempt++) {
            const rng = createRng(baseSeed + attempt * 7919);
            const candidate = buildCandidateBottles(spec, rng);
            if (hasPreSolvedBottle(candidate.bottles)) continue;
            if (!fallback) fallback = candidate;

            const solution = solvePuzzle(candidate.bottles, { maxExpansions: 1800, maxDepth: 95 });
            if (solution && solution.length >= Math.min(4, spec.mode === 'giant' ? 4 : 3)) {
                return {
                    ...spec,
                    bottles: candidate.bottles,
                    giantColor: candidate.giantColor,
                    verifiedSolvable: true,
                    parMoves: solution.length
                };
            }
        }

        // Guaranteed safe fallback if random attempts ever miss
        const safe = fallback || buildCandidateBottles(spec, createRng(baseSeed + 99991));
        return {
            ...spec,
            bottles: safe.bottles,
            giantColor: safe.giantColor,
            verifiedSolvable: false,
            parMoves: null
        };
    }

    function addExtraBottle(bottles, mode = 'classic') {
        const next = cloneBottles(bottles);
        const cap = mode === 'tall' ? (next[0]?.capacity || 8) : 4;
        const kind = mode === 'tall' ? 'tall' : 'standard';
        next.push({
            id: next.length,
            capacity: cap,
            kind,
            layers: [],
            hiddenCount: 0,
            corked: false
        });
        return next;
    }

    return {
        COLORS,
        COLOR_MAP,
        MODES,
        DIFFICULTIES,
        DIFFICULTY_WEIGHTS,
        rollDifficulty,
        createRng,
        cloneBottles,
        isBottleSolved,
        isBottleUniform,
        getTopRun,
        canPour,
        computePourCount,
        applyPour,
        isWinState,
        getValidMoves,
        solvePuzzleWithStatus,
        solvePuzzle,
        detectDeadlock,
        findHint,
        getLevelSpec,
        generateLevel,
        addExtraBottle
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MagicSortEngine;
