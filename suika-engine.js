/* SuikaGame (合成大西瓜) — Pure 2D Circle Rigid-Body Physics & Game Engine */
const SuikaEngine = (() => {
    const BOARD_W = 360;
    const BOARD_H = 520;
    const WALL_PAD = 8;
    const DANGER_Y = 92;
    const DROP_Y = 44;
    const GRAVITY = 1220;
    const SUBSTEPS = 6;
    const SOLVER_ITERS = 6;
    const DROP_COOLDOWN = 0.42;
    const OVERFLOW_LIMIT = 2.2;
    const COMBO_WINDOW = 1.45;
    const MAX_DROP_TIER = 4; // Drops are tiers 0..4 (cherry .. persimmon)

    const FRUITS = [
        { tier: 0, id: 'cherry',     name: '櫻桃',   emoji: '🍒', radius: 14, score: 1,   color: '#e11d48', juice: '#fb7185' },
        { tier: 1, id: 'strawberry', name: '草莓',   emoji: '🍓', radius: 20, score: 3,   color: '#f43f5e', juice: '#fda4af' },
        { tier: 2, id: 'grape',      name: '葡萄',   emoji: '🍇', radius: 27, score: 6,   color: '#8b5cf6', juice: '#c4b5fd' },
        { tier: 3, id: 'orange',     name: '砂糖橘', emoji: '🍊', radius: 34, score: 10,  color: '#f97316', juice: '#fdba74' },
        { tier: 4, id: 'persimmon',  name: '紅柿子', emoji: '🍅', radius: 42, score: 15,  color: '#ea580c', juice: '#fb923c' },
        { tier: 5, id: 'apple',      name: '蜜蘋果', emoji: '🍎', radius: 51, score: 21,  color: '#dc2626', juice: '#fca5a5' },
        { tier: 6, id: 'pear',       name: '黃金梨', emoji: '🍐', radius: 60, score: 28,  color: '#eab308', juice: '#fde047' },
        { tier: 7, id: 'peach',      name: '水蜜桃', emoji: '🍑', radius: 71, score: 36,  color: '#fb7185', juice: '#fecdd3' },
        { tier: 8, id: 'pineapple',  name: '金鑽鳳梨', emoji: '🍍', radius: 82, score: 45, color: '#f59e0b', juice: '#fcd34d' },
        { tier: 9, id: 'melon',      name: '哈密瓜', emoji: '🍈', radius: 94, score: 55,  color: '#84cc16', juice: '#bef264' },
        { tier: 10, id: 'watermelon', name: '大西瓜', emoji: '🍉', radius: 108, score: 100, color: '#16a34a', juice: '#ef4444' }
    ];

    // Weighted spawn distribution for tiers 0..4 (favors smaller starter fruits)
    const SPAWN_WEIGHTS = [0.28, 0.27, 0.21, 0.15, 0.09];

    function getTaiwanDateKey(now = new Date()) {
        const taiwanMs = now.getTime() + 8 * 60 * 60 * 1000;
        const d = new Date(taiwanMs);
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        const day = String(d.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function hashString(str) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h >>> 0;
    }

    function createRng(seed) {
        let a = (seed >>> 0) || 1;
        return function rand() {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function pickSpawnTier(rng, dropCount = 0) {
        // First 2 drops are always small (cherry/strawberry/grape) for a fair opening
        const maxTier = dropCount < 2 ? 2 : MAX_DROP_TIER;
        let total = 0;
        for (let i = 0; i <= maxTier; i++) total += SPAWN_WEIGHTS[i];
        let roll = rng() * total;
        for (let i = 0; i <= maxTier; i++) {
            roll -= SPAWN_WEIGHTS[i];
            if (roll <= 0) return i;
        }
        return 0;
    }

    function clampDropX(x, tier) {
        const r = FRUITS[tier].radius;
        const minX = WALL_PAD + r + 2;
        const maxX = BOARD_W - WALL_PAD - r - 2;
        return Math.max(minX, Math.min(maxX, x));
    }

    function createGameState(opts = {}) {
        const mode = opts.mode === 'daily' ? 'daily' : 'classic';
        const dateKey = opts.dateKey || getTaiwanDateKey();
        const seed = Number.isInteger(opts.seed)
            ? (opts.seed >>> 0)
            : (mode === 'daily'
                ? hashString(`suika-daily-${dateKey}`)
                : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0));
        const rng = createRng(seed);

        const currentTier = pickSpawnTier(rng, 0);
        const nextTier = pickSpawnTier(rng, 1);

        return {
            mode,
            dateKey,
            seed,
            rng,
            boardW: BOARD_W,
            boardH: BOARD_H,
            dangerY: DANGER_Y,
            dropY: DROP_Y,
            fruits: [],
            nextId: 1,
            aimX: BOARD_W / 2,
            currentTier,
            nextTier,
            dropCount: 0,
            dropCooldown: 0,
            score: 0,
            maxTierReached: currentTier,
            watermelonsCrafted: 0,
            comboCount: 0,
            comboTimer: 0,
            overflowTimer: 0,
            dangerActive: false,
            gameOver: false,
            popMode: false,
            powerups: {
                shake: 2,
                pop: 1,
                swap: 3
            },
            shakeVisualTimer: 0,
            shakeDir: 1,
            elapsed: 0
        };
    }

    function createFruitBody(id, tier, x, y, vx = 0, vy = 0, isMerge = false) {
        const def = FRUITS[tier];
        return {
            id,
            tier,
            x,
            y,
            vx,
            vy,
            r: def.radius,
            mass: def.radius * def.radius,
            angle: (Math.sin(id * 1.7) * 0.25),
            omega: 0,
            age: 0,
            scaleAnim: isMerge ? 0.55 : 0.92,
            blinkPhase: (id * 1.37) % 6.28,
            merged: false
        };
    }

    function setAimX(state, x) {
        if (state.gameOver) return state.aimX;
        state.aimX = clampDropX(x, state.currentTier);
        return state.aimX;
    }

    function dropCurrentFruit(state) {
        if (state.gameOver || state.dropCooldown > 0 || state.popMode) return null;
        const tier = state.currentTier;
        const x = clampDropX(state.aimX, tier);
        // Tiny deterministic horizontal micro-jitter (0.2px) prevents unnatural vertical stacking towers
        const jitter = (state.rng() - 0.5) * 0.6;
        const fruit = createFruitBody(state.nextId++, tier, x + jitter, DROP_Y, jitter * 12, 30, false);
        state.fruits.push(fruit);
        state.dropCount += 1;
        state.dropCooldown = DROP_COOLDOWN;
        if (tier > state.maxTierReached) state.maxTierReached = tier;

        state.currentTier = state.nextTier;
        state.nextTier = pickSpawnTier(state.rng, state.dropCount + 1);
        state.aimX = clampDropX(state.aimX, state.currentTier);
        return fruit;
    }

    function swapNextFruit(state) {
        if (state.gameOver || state.powerups.swap <= 0) return false;
        if (state.currentTier === state.nextTier) return false;
        const tmp = state.currentTier;
        state.currentTier = state.nextTier;
        state.nextTier = tmp;
        state.powerups.swap -= 1;
        state.aimX = clampDropX(state.aimX, state.currentTier);
        return true;
    }

    function triggerShake(state) {
        if (state.gameOver || state.powerups.shake <= 0 || state.fruits.length === 0) return false;
        state.powerups.shake -= 1;
        state.shakeVisualTimer = 0.45;
        state.shakeDir = -state.shakeDir;
        const dir = state.shakeDir;
        for (const f of state.fruits) {
            const boost = 145 + (1 - f.tier / 12) * 110;
            f.vx += dir * boost * (0.75 + state.rng() * 0.5);
            f.vy -= (95 + state.rng() * 85);
            f.omega += dir * (2.5 + state.rng() * 3.0);
        }
        return true;
    }

    function popFruitAt(state, x, y) {
        if (state.gameOver || state.powerups.pop <= 0) return null;
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let i = 0; i < state.fruits.length; i++) {
            const f = state.fruits[i];
            const d = Math.hypot(f.x - x, f.y - y);
            if (d <= f.r + 8 && d < bestDist) {
                bestDist = d;
                bestIdx = i;
            }
        }
        if (bestIdx === -1) return null;
        const [removed] = state.fruits.splice(bestIdx, 1);
        state.powerups.pop -= 1;
        state.popMode = false;
        return removed;
    }

    function getComboMultiplier(comboCount) {
        if (comboCount >= 4) return 2.0;
        if (comboCount === 3) return 1.5;
        if (comboCount === 2) return 1.2;
        return 1.0;
    }

    function stepPhysics(state, dtSeconds) {
        const events = [];
        if (state.gameOver) return events;

        const dt = Math.min(Math.max(dtSeconds, 0), 0.05);
        state.elapsed += dt;
        if (state.dropCooldown > 0) state.dropCooldown = Math.max(0, state.dropCooldown - dt);
        if (state.shakeVisualTimer > 0) state.shakeVisualTimer = Math.max(0, state.shakeVisualTimer - dt);
        if (state.comboTimer > 0) {
            state.comboTimer = Math.max(0, state.comboTimer - dt);
            if (state.comboTimer === 0) state.comboCount = 0;
        }

        const subDt = dt / SUBSTEPS;
        const minXWall = WALL_PAD;
        const maxXWall = BOARD_W - WALL_PAD;
        const floorY = BOARD_H - WALL_PAD;

        for (let s = 0; s < SUBSTEPS; s++) {
            const fruits = state.fruits;

            // 1. Integrate velocities and positions
            for (let i = 0; i < fruits.length; i++) {
                const f = fruits[i];
                f.vy += GRAVITY * subDt;
                // Gentle air damping keeps stacks calm & snappy
                f.vx *= 0.9985;
                f.vy *= 0.999;
                f.omega *= 0.994;

                f.x += f.vx * subDt;
                f.y += f.vy * subDt;
                f.angle += f.omega * subDt;
                f.age += subDt;
                if (f.scaleAnim < 1) {
                    f.scaleAnim = Math.min(1, f.scaleAnim + subDt * 6.5);
                }
            }

            // 2. Detect same-tier merges first (at most one merge per fruit per substep)
            const newFruits = [];
            for (let i = 0; i < fruits.length; i++) {
                const a = fruits[i];
                if (a.merged) continue;
                for (let j = i + 1; j < fruits.length; j++) {
                    const b = fruits[j];
                    if (b.merged || a.tier !== b.tier) continue;
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const minDist = a.r + b.r + 0.8;
                    if (dx * dx + dy * dy <= minDist * minDist) {
                        a.merged = true;
                        b.merged = true;

                        const mx = (a.x + b.x) * 0.5;
                        const my = (a.y + b.y) * 0.5;
                        state.comboCount += 1;
                        state.comboTimer = COMBO_WINDOW;
                        const mult = getComboMultiplier(state.comboCount);

                        if (a.tier >= FRUITS.length - 1) {
                            // Double-Watermelon Supernova Burst!
                            const pts = Math.round(300 * mult);
                            state.score += pts;
                            state.watermelonsCrafted += 1;
                            events.push({
                                type: 'supernova',
                                tier: a.tier,
                                x: mx,
                                y: my,
                                points: pts,
                                combo: state.comboCount
                            });
                            // Radial blast push to surrounding fruits
                            for (let k = 0; k < fruits.length; k++) {
                                const other = fruits[k];
                                if (other.merged) continue;
                                const odx = other.x - mx;
                                const ody = other.y - my;
                                const od = Math.hypot(odx, ody) || 1;
                                if (od < 240) {
                                    const push = (1 - od / 240) * 280;
                                    other.vx += (odx / od) * push;
                                    other.vy += (ody / od) * push - 90;
                                }
                            }
                        } else {
                            const nextTier = a.tier + 1;
                            const nextDef = FRUITS[nextTier];
                            const pts = Math.round(nextDef.score * mult);
                            state.score += pts;
                            if (nextTier > state.maxTierReached) state.maxTierReached = nextTier;
                            if (nextTier === FRUITS.length - 1) state.watermelonsCrafted += 1;

                            const clampedX = Math.max(minXWall + nextDef.radius, Math.min(maxXWall - nextDef.radius, mx));
                            const clampedY = Math.min(floorY - nextDef.radius, my);
                            const mergedBody = createFruitBody(
                                state.nextId++,
                                nextTier,
                                clampedX,
                                clampedY,
                                (a.vx + b.vx) * 0.35,
                                Math.min((a.vy + b.vy) * 0.35, -55),
                                true
                            );
                            mergedBody.age = 0.6;
                            newFruits.push(mergedBody);

                            events.push({
                                type: 'merge',
                                tier: nextTier,
                                x: clampedX,
                                y: clampedY,
                                points: pts,
                                combo: state.comboCount,
                                isWatermelon: nextTier === FRUITS.length - 1
                            });
                        }
                        break;
                    }
                }
            }

            if (newFruits.length > 0 || fruits.some((f) => f.merged)) {
                state.fruits = fruits.filter((f) => !f.merged).concat(newFruits);
            }

            // 3. Iterative rigid-body collision solver (circle-circle + container walls)
            const active = state.fruits;
            for (let iter = 0; iter < SOLVER_ITERS; iter++) {
                // Circle-circle collisions
                for (let i = 0; i < active.length; i++) {
                    const a = active[i];
                    for (let j = i + 1; j < active.length; j++) {
                        const b = active[j];
                        const dx = b.x - a.x;
                        const dy = b.y - a.y;
                        const distSq = dx * dx + dy * dy;
                        const minDist = a.r + b.r;
                        if (distSq >= minDist * minDist) continue;

                        const dist = Math.sqrt(distSq) || 0.0001;
                        const nx = dx / dist;
                        const ny = dy / dist;
                        const overlap = minDist - dist;

                        const totalMass = a.mass + b.mass;
                        const ratioA = b.mass / totalMass;
                        const ratioB = a.mass / totalMass;

                        // Positional correction (softened slightly for rock-solid stacking)
                        const corr = overlap * 0.82;
                        a.x -= nx * corr * ratioA;
                        a.y -= ny * corr * ratioA;
                        b.x += nx * corr * ratioB;
                        b.y += ny * corr * ratioB;

                        // Relative velocity along normal (only apply impulse on first solver pass)
                        if (iter === 0) {
                            const rvx = b.vx - a.vx;
                            const rvy = b.vy - a.vy;
                            const velAlongNormal = rvx * nx + rvy * ny;
                            if (velAlongNormal < 0) {
                                const restitution = Math.abs(velAlongNormal) > 85 ? 0.16 : 0.02;
                                const invMassSum = (1 / a.mass) + (1 / b.mass);
                                const jImp = (-(1 + restitution) * velAlongNormal) / invMassSum;
                                const ix = jImp * nx;
                                const iy = jImp * ny;
                                a.vx -= ix / a.mass;
                                a.vy -= iy / a.mass;
                                b.vx += ix / b.mass;
                                b.vy += iy / b.mass;

                                // Tangential rolling friction
                                const tx = -ny;
                                const ty = nx;
                                const vt = rvx * tx + rvy * ty;
                                const jt = (-vt * 0.22) / invMassSum;
                                a.vx -= (jt * tx) / a.mass;
                                a.vy -= (jt * ty) / a.mass;
                                b.vx += (jt * tx) / b.mass;
                                b.vy += (jt * ty) / b.mass;

                                a.omega -= (vt / Math.max(12, a.r)) * 0.12;
                                b.omega += (vt / Math.max(12, b.r)) * 0.12;
                            }
                        }
                    }
                }

                // Container floor and side walls
                for (let i = 0; i < active.length; i++) {
                    const f = active[i];
                    if (f.x - f.r < minXWall) {
                        f.x = minXWall + f.r;
                        if (f.vx < 0) f.vx = -f.vx * 0.24;
                        f.omega = f.vy / Math.max(12, f.r) * 0.4;
                    } else if (f.x + f.r > maxXWall) {
                        f.x = maxXWall - f.r;
                        if (f.vx > 0) f.vx = -f.vx * 0.24;
                        f.omega = -f.vy / Math.max(12, f.r) * 0.4;
                    }
                    if (f.y + f.r > floorY) {
                        f.y = floorY - f.r;
                        if (f.vy > 0) {
                            f.vy = Math.abs(f.vy) > 90 ? -f.vy * 0.18 : 0;
                        }
                        f.vx *= 0.965;
                        f.omega = f.vx / Math.max(12, f.r);
                    }
                }
            }
        }

        // 4. Danger-line overflow check (only settled fruits with age > 1.05s)
        let isOverflowing = false;
        for (let i = 0; i < state.fruits.length; i++) {
            const f = state.fruits[i];
            if (f.age > 1.05 && (f.y - f.r) < DANGER_Y) {
                isOverflowing = true;
                break;
            }
        }
        state.dangerActive = isOverflowing;
        if (isOverflowing) {
            state.overflowTimer += dt;
            if (state.overflowTimer >= OVERFLOW_LIMIT) {
                state.overflowTimer = OVERFLOW_LIMIT;
                state.gameOver = true;
                events.push({ type: 'gameover', score: state.score });
            }
        } else {
            state.overflowTimer = Math.max(0, state.overflowTimer - dt * 2.5);
        }

        return events;
    }

    function formatShareReport(state, bestScore = 0) {
        const topFruit = FRUITS[state.maxTierReached] || FRUITS[0];
        const modeLabel = state.mode === 'daily' ? `📅 每日種子 (${state.dateKey})` : '🍉 經典模式';
        const lines = [
            `🍉 合成大西瓜｜${modeLabel}`,
            `🏆 本局分數：${state.score.toLocaleString()} 分（最高紀錄：${Math.max(state.score, bestScore).toLocaleString()}）`,
            `✨ 最高合成：${topFruit.emoji} ${topFruit.name}${state.watermelonsCrafted > 0 ? `（大西瓜 ×${state.watermelonsCrafted}）` : ''}`,
            `來安姆工具箱一起挑戰合成大西瓜！`
        ];
        return lines.join('\n');
    }

    return {
        BOARD_W,
        BOARD_H,
        WALL_PAD,
        DANGER_Y,
        DROP_Y,
        OVERFLOW_LIMIT,
        FRUITS,
        getTaiwanDateKey,
        createRng,
        clampDropX,
        createGameState,
        setAimX,
        dropCurrentFruit,
        swapNextFruit,
        triggerShake,
        popFruitAt,
        getComboMultiplier,
        stepPhysics,
        formatShareReport
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = SuikaEngine;
