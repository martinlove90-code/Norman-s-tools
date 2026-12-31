/* SuikaGame (合成大西瓜) — Upgraded 2D Rigid-Body Sequential-Impulse Physics Engine */
const SuikaEngine = (() => {
    const BOARD_W = 360;
    const BOARD_H = 520;
    const WALL_PAD = 8;
    const DANGER_Y = 92;
    const DROP_Y = 44;
    const GRAVITY = 1280;
    const SUBSTEPS = 6;
    const SOLVER_ITERS = 8;
    const FIXED_DT = 1 / 60;
    const DROP_COOLDOWN = 0.42;
    const OVERFLOW_LIMIT = 2.2;
    const COMBO_WINDOW = 1.45;
    const MAX_DROP_TIER = 4; // Drops are tiers 0..4 (cherry .. persimmon)

    // Rigid-body material & stability constants
    const SKIN_FRICTION = 0.28;      // Fruit-to-fruit Coulomb friction
    const WALL_FRICTION = 0.22;      // Fruit-to-wood wall friction
    const FLOOR_FRICTION = 0.36;     // Fruit-to-floor rolling friction
    const RESTITUTION_FRUIT = 0.16;  // Subtle bouncy fruit skin on fast impact
    const RESTITUTION_WALL = 0.20;
    const RESTITUTION_FLOOR = 0.14;
    const RESTITUTION_VEL_THRESH = 85;
    const PENETRATION_SLOP = 0.22;   // Prevents micro-jitter in resting stacks
    const POS_CORRECTION = 0.78;     // Baumgarte positional relaxation factor
    const MAX_SPEED = 880;           // Caps violent merge-pinch launches
    const MAX_OMEGA = 14;
    const LINEAR_DAMP_RATE = 0.32;   // Framerate-independent air damping (1/s)
    const ANGULAR_DAMP_RATE = 1.15;  // Framerate-independent rotational damping (1/s)
    const SLEEP_LIN_SPEED = 5.5;
    const SLEEP_ANG_SPEED = 0.08;

    const FRUITS = [
        { tier: 0, id: 'cherry',     name: '櫻桃',     emoji: '🍒', radius: 14,  score: 1,   color: '#e11d48', juice: '#fb7185' },
        { tier: 1, id: 'strawberry', name: '草莓',     emoji: '🍓', radius: 20,  score: 3,   color: '#f43f5e', juice: '#fda4af' },
        { tier: 2, id: 'grape',      name: '葡萄',     emoji: '🍇', radius: 27,  score: 6,   color: '#8b5cf6', juice: '#c4b5fd' },
        { tier: 3, id: 'orange',     name: '砂糖橘',   emoji: '🍊', radius: 34,  score: 10,  color: '#f97316', juice: '#fdba74' },
        { tier: 4, id: 'persimmon',  name: '紅柿子',   emoji: '🍅', radius: 42,  score: 15,  color: '#ea580c', juice: '#fb923c' },
        { tier: 5, id: 'apple',      name: '蜜蘋果',   emoji: '🍎', radius: 51,  score: 21,  color: '#dc2626', juice: '#fca5a5' },
        { tier: 6, id: 'pear',       name: '黃金梨',   emoji: '🍐', radius: 60,  score: 28,  color: '#eab308', juice: '#fde047' },
        { tier: 7, id: 'peach',      name: '水蜜桃',   emoji: '🍑', radius: 71,  score: 36,  color: '#fb7185', juice: '#fecdd3' },
        { tier: 8, id: 'pineapple',  name: '金鑽鳳梨', emoji: '🍍', radius: 82,  score: 45,  color: '#f59e0b', juice: '#fcd34d' },
        { tier: 9, id: 'melon',      name: '哈密瓜',   emoji: '🍈', radius: 94,  score: 55,  color: '#84cc16', juice: '#bef264' },
        { tier: 10, id: 'watermelon', name: '大西瓜',  emoji: '🍉', radius: 108, score: 100, color: '#16a34a', juice: '#ef4444' }
    ];

    const THEMES = {
        classic: {
            id: 'classic',
            name: '經典果鋪',
            icon: '🍉',
            items: FRUITS.map((f) => ({ name: f.name, emoji: f.emoji, color: f.color, juice: f.juice }))
        },
        bakery: {
            id: 'bakery',
            name: '夢幻甜點屋',
            icon: '🍰',
            items: [
                { name: '糖果球',     emoji: '🍬', color: '#f472b6', juice: '#fbcfe8' },
                { name: '草莓大福',   emoji: '🍡', color: '#fb7185', juice: '#ffe4e6' },
                { name: '巧克餅乾',   emoji: '🍪', color: '#b45309', juice: '#fde68a' },
                { name: '奶油馬卡龍', emoji: '🧁', color: '#c084fc', juice: '#f3e8ff' },
                { name: '草莓甜甜圈', emoji: '🍩', color: '#ec4899', juice: '#f9a8d4' },
                { name: '焦糖布丁',   emoji: '🍮', color: '#f59e0b', juice: '#fef08a' },
                { name: '藍莓杯子糕', emoji: '🫐', color: '#6366f1', juice: '#c7d2fe' },
                { name: '蜂蜜鬆餅',   emoji: '🧇', color: '#d97706', juice: '#fde68a' },
                { name: '提拉米蘇',   emoji: '🍰', color: '#92400e', juice: '#fed7aa' },
                { name: '抹茶聖代塔', emoji: '🍵', color: '#65a30d', juice: '#d9f99d' },
                { name: '草莓千層糕', emoji: '🎂', color: '#e11d48', juice: '#fda4af' }
            ]
        },
        neon: {
            id: 'neon',
            name: '霓虹星際球',
            icon: '🌌',
            items: [
                { name: '紅矮微星',   emoji: '🔴', color: '#ff2a85', juice: '#ff85b3' },
                { name: '電漿粉星',   emoji: '🩷', color: '#f43f5e', juice: '#fda4af' },
                { name: '紫晶衛星',   emoji: '🟣', color: '#a855f7', juice: '#e9d5ff' },
                { name: '橘光火星',   emoji: '🟠', color: '#fb923c', juice: '#fed7aa' },
                { name: '熔岩行星',   emoji: '🔥', color: '#f97316', juice: '#fdba74' },
                { name: '赤紅脈衝星', emoji: '🌟', color: '#ef4444', juice: '#fecaca' },
                { name: '雷電金星',   emoji: '⚡', color: '#facc15', juice: '#fef08a' },
                { name: '櫻花星雲',   emoji: '🌸', color: '#f472b6', juice: '#fbcfe8' },
                { name: '光環土星',   emoji: '🪐', color: '#38bdf8', juice: '#bae6fd' },
                { name: '翡翠海王星', emoji: '🟢', color: '#34d399', juice: '#a7f3d0' },
                { name: '超新星母體', emoji: '🌌', color: '#22d3ee', juice: '#67e8f9' }
            ]
        }
    };

    function getThemeItem(themeId, tier) {
        const theme = THEMES[themeId] || THEMES.classic;
        return theme.items[tier] || THEMES.classic.items[tier] || FRUITS[0];
    }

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

    function ensureBodyProps(f) {
        if (!f.mass || f.mass <= 0) f.mass = f.r * f.r;
        if (!f.invMass) f.invMass = 1 / f.mass;
        if (!f.invInertia) {
            const inertia = 0.5 * f.mass * f.r * f.r;
            f.invInertia = 1 / Math.max(1, inertia);
        }
        if (typeof f.squash !== 'number') f.squash = 0;
        if (typeof f.squashVel !== 'number') f.squashVel = 0;
        if (typeof f.squashAngle !== 'number') f.squashAngle = 0;
        if (typeof f.happyTimer !== 'number') f.happyTimer = 0;
        return f;
    }

    function applySquashImpulse(f, impactSpeed, nx, ny) {
        if (impactSpeed < 75) return;
        const amt = Math.min(0.24, (impactSpeed - 55) / 1450);
        if (amt > Math.abs(f.squash) * 0.75) {
            f.squash = -amt;
            f.squashVel = -amt * 4.5;
            f.squashAngle = Math.atan2(ny, nx);
        }
    }

    function createFruitBody(id, tier, x, y, vx = 0, vy = 0, isMerge = false) {
        const def = FRUITS[tier];
        const r = def.radius;
        const mass = r * r;
        const inertia = 0.5 * mass * r * r;
        return {
            id,
            tier,
            x,
            y,
            vx,
            vy,
            r,
            mass,
            invMass: 1 / mass,
            invInertia: 1 / inertia,
            angle: Math.sin(id * 1.7) * 0.22,
            omega: 0,
            age: 0,
            scaleAnim: isMerge ? 0.52 : 0.92,
            squash: isMerge ? 0.22 : 0,
            squashVel: isMerge ? 1.8 : 0,
            squashAngle: 0,
            happyTimer: isMerge ? 1.15 : 0,
            blinkPhase: (id * 1.37) % 6.28,
            resting: false,
            merged: false
        };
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

    function setAimX(state, x) {
        if (state.gameOver) return state.aimX;
        state.aimX = clampDropX(x, state.currentTier);
        return state.aimX;
    }

    /**
     * Circle-sweep predictor from (aimX, dropY) straight down to first contact
     * with either an existing fruit or the container floor.
     */
    function computeDropPreview(state) {
        const tier = state.currentTier;
        const r = FRUITS[tier].radius;
        const ax = clampDropX(state.aimX, tier);
        const floorCenterY = BOARD_H - WALL_PAD - r;
        let landY = floorCenterY;
        let hitFruit = false;

        for (let i = 0; i < state.fruits.length; i++) {
            const f = state.fruits[i];
            if (f.y < DROP_Y) continue;
            const dx = ax - f.x;
            const sumR = r + f.r;
            if (Math.abs(dx) < sumR) {
                const dy = Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
                const contactY = f.y - dy;
                if (contactY >= DROP_Y && contactY < landY) {
                    landY = contactY;
                    hitFruit = true;
                }
            }
        }
        return { x: ax, y: landY, r, hitFruit };
    }

    function dropCurrentFruit(state) {
        if (state.gameOver || state.dropCooldown > 0 || state.popMode) return null;
        const tier = state.currentTier;
        const x = clampDropX(state.aimX, tier);
        const jitter = (state.rng() - 0.5) * 0.5;
        const fruit = createFruitBody(state.nextId++, tier, x + jitter, DROP_Y, jitter * 10, 35, false);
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
            f.resting = false;
            const boost = 145 + (1 - f.tier / 12) * 115;
            f.vx += dir * boost * (0.78 + state.rng() * 0.44);
            f.vy -= (100 + state.rng() * 80);
            f.omega += dir * (2.6 + state.rng() * 2.8);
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
        // Wake neighboring fruits so they naturally collapse into the cleared gap
        for (const f of state.fruits) {
            f.resting = false;
        }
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

    function clampBodyVelocities(f) {
        const spdSq = f.vx * f.vx + f.vy * f.vy;
        if (spdSq > MAX_SPEED * MAX_SPEED) {
            const scale = MAX_SPEED / Math.sqrt(spdSq);
            f.vx *= scale;
            f.vy *= scale;
        }
        if (f.omega > MAX_OMEGA) f.omega = MAX_OMEGA;
        else if (f.omega < -MAX_OMEGA) f.omega = -MAX_OMEGA;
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
        const linDamp = Math.exp(-LINEAR_DAMP_RATE * subDt);
        const angDamp = Math.exp(-ANGULAR_DAMP_RATE * subDt);
        const minXWall = WALL_PAD;
        const maxXWall = BOARD_W - WALL_PAD;
        const floorY = BOARD_H - WALL_PAD;
        let strongestImpact = null;

        for (let s = 0; s < SUBSTEPS; s++) {
            const fruits = state.fruits;

            // 1. Semi-implicit Euler integration with framerate-independent damping
            for (let i = 0; i < fruits.length; i++) {
                const f = ensureBodyProps(fruits[i]);
                f.vy += GRAVITY * subDt;
                f.vx *= linDamp;
                f.vy *= linDamp;
                f.omega *= angDamp;
                clampBodyVelocities(f);

                f.x += f.vx * subDt;
                f.y += f.vy * subDt;
                f.angle += f.omega * subDt;
                f.age += subDt;
                f.inContact = false;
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
                    const minDist = a.r + b.r + 0.9;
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
                            for (let k = 0; k < fruits.length; k++) {
                                const other = fruits[k];
                                if (other.merged) continue;
                                const odx = other.x - mx;
                                const ody = other.y - my;
                                const od = Math.hypot(odx, ody) || 1;
                                if (od < 240) {
                                    const push = (1 - od / 240) * 260;
                                    other.vx += (odx / od) * push;
                                    other.vy += (ody / od) * push - 85;
                                    other.resting = false;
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
                                (a.vx + b.vx) * 0.3,
                                Math.min((a.vy + b.vy) * 0.3, -48),
                                true
                            );
                            mergedBody.age = 0.6;
                            newFruits.push(mergedBody);

                            // Controlled radial expansion nudge on immediately overlapping neighbors
                            // so newly grown fruits pop outward smoothly without violent pinch launches
                            for (let k = 0; k < fruits.length; k++) {
                                const other = fruits[k];
                                if (other.merged) continue;
                                const odx = other.x - clampedX;
                                const ody = other.y - clampedY;
                                const od = Math.hypot(odx, ody) || 0.001;
                                const need = nextDef.radius + other.r;
                                if (od < need + 6) {
                                    const overlapFrac = Math.min(1, (need + 6 - od) / Math.max(18, nextDef.radius));
                                    const impulse = 55 + overlapFrac * 95;
                                    other.vx += (odx / od) * impulse;
                                    other.vy += (ody / od) * impulse - 24;
                                    other.resting = false;
                                }
                            }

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

            // 3. Sequential-Impulse Rigid-Body Solver (velocity + rotation + positional relaxation)
            const active = state.fruits;
            for (let iter = 0; iter < SOLVER_ITERS; iter++) {
                // 3a. Circle-circle contacts with true angular-coupled Coulomb friction
                for (let i = 0; i < active.length; i++) {
                    const a = ensureBodyProps(active[i]);
                    for (let j = i + 1; j < active.length; j++) {
                        const b = ensureBodyProps(active[j]);
                        const dx = b.x - a.x;
                        const dy = b.y - a.y;
                        const minDist = a.r + b.r;
                        const distSq = dx * dx + dy * dy;
                        if (distSq >= minDist * minDist) continue;

                        const dist = Math.sqrt(distSq) || 0.0001;
                        const nx = dx / dist;
                        const ny = dy / dist;
                        const overlap = minDist - dist;
                        a.inContact = true;
                        b.inContact = true;

                        const invMassSum = a.invMass + b.invMass;

                        // Positional relaxation with tiny slop for rock-steady stacks
                        if (overlap > PENETRATION_SLOP) {
                            const corr = (overlap - PENETRATION_SLOP) * POS_CORRECTION;
                            const moveA = corr * (a.invMass / invMassSum);
                            const moveB = corr * (b.invMass / invMassSum);
                            a.x -= nx * moveA;
                            a.y -= ny * moveA;
                            b.x += nx * moveB;
                            b.y += ny * moveB;
                        }

                        // Normal impulse (solved across every iteration for stiff multi-layer stacks!)
                        const rvx = b.vx - a.vx;
                        const rvy = b.vy - a.vy;
                        const velAlongNormal = rvx * nx + rvy * ny;
                        if (velAlongNormal < 0) {
                            const impactSpd = -velAlongNormal;
                            if (iter === 0) {
                                applySquashImpulse(a, impactSpd, nx, ny);
                                applySquashImpulse(b, impactSpd, -nx, -ny);
                                if (impactSpd > 145 && (!strongestImpact || impactSpd > strongestImpact.speed)) {
                                    strongestImpact = {
                                        type: 'impact',
                                        speed: impactSpd,
                                        tier: Math.max(a.tier, b.tier),
                                        x: a.x + nx * a.r,
                                        y: a.y + ny * a.r
                                    };
                                }
                            }
                            const e = (iter === 0 && impactSpd > RESTITUTION_VEL_THRESH) ? RESTITUTION_FRUIT : 0;
                            const jn = (-(1 + e) * velAlongNormal) / invMassSum;
                            const ix = jn * nx;
                            const iy = jn * ny;
                            a.vx -= ix * a.invMass;
                            a.vy -= iy * a.invMass;
                            b.vx += ix * b.invMass;
                            b.vy += iy * b.invMass;

                            // Tangential contact velocity including angular surface velocity (omega x r)
                            // Tangent vector t = (-ny, nx)
                            const tx = -ny;
                            const ty = nx;
                            const vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty - (a.omega * a.r + b.omega * b.r);
                            const effTangentialInvMass = invMassSum
                                + (a.r * a.r) * a.invInertia
                                + (b.r * b.r) * b.invInertia;
                            let jt = -vt / effTangentialInvMass;
                            const maxJt = jn * SKIN_FRICTION;
                            if (jt > maxJt) jt = maxJt;
                            else if (jt < -maxJt) jt = -maxJt;

                            const ftx = jt * tx;
                            const fty = jt * ty;
                            a.vx -= ftx * a.invMass;
                            a.vy -= fty * a.invMass;
                            b.vx += ftx * b.invMass;
                            b.vy += fty * b.invMass;

                            // Coupled rolling torque on both circles
                            a.omega += (a.r * jt) * a.invInertia;
                            b.omega += (b.r * jt) * b.invInertia;
                        }
                    }
                }

                // 3b. Container walls & floor with angular-coupled rolling friction
                for (let i = 0; i < active.length; i++) {
                    const f = active[i];
                    // Left wall (normal = +1, 0; tangent = 0, +1)
                    if (f.x - f.r < minXWall) {
                        f.x = minXWall + f.r;
                        f.inContact = true;
                        if (f.vx < 0) {
                            const imp = -f.vx;
                            const e = (iter === 0 && imp > RESTITUTION_VEL_THRESH) ? RESTITUTION_WALL : 0;
                            const jn = (1 + e) * imp * f.mass;
                            f.vx = e * imp;
                            // Tangential friction along left wall
                            const vt = f.vy - f.omega * f.r;
                            const effInv = f.invMass + (f.r * f.r) * f.invInertia;
                            let jt = -vt / effInv;
                            const maxJt = jn * WALL_FRICTION;
                            jt = Math.max(-maxJt, Math.min(maxJt, jt));
                            f.vy += jt * f.invMass;
                            f.omega -= (f.r * jt) * f.invInertia;
                        }
                    } else if (f.x + f.r > maxXWall) {
                        // Right wall
                        f.x = maxXWall - f.r;
                        f.inContact = true;
                        if (f.vx > 0) {
                            const imp = f.vx;
                            const e = (iter === 0 && imp > RESTITUTION_VEL_THRESH) ? RESTITUTION_WALL : 0;
                            const jn = (1 + e) * imp * f.mass;
                            f.vx = -e * imp;
                            const vt = f.vy + f.omega * f.r;
                            const effInv = f.invMass + (f.r * f.r) * f.invInertia;
                            let jt = -vt / effInv;
                            const maxJt = jn * WALL_FRICTION;
                            jt = Math.max(-maxJt, Math.min(maxJt, jt));
                            f.vy += jt * f.invMass;
                            f.omega += (f.r * jt) * f.invInertia;
                        }
                    }

                    // Floor
                    if (f.y + f.r > floorY) {
                        f.y = floorY - f.r;
                        f.inContact = true;
                        if (f.vy > 0) {
                            const imp = f.vy;
                            if (iter === 0) {
                                applySquashImpulse(f, imp, 0, 1);
                                if (imp > 155 && (!strongestImpact || imp > strongestImpact.speed)) {
                                    strongestImpact = {
                                        type: 'impact',
                                        speed: imp,
                                        tier: f.tier,
                                        x: f.x,
                                        y: floorY
                                    };
                                }
                            }
                            const e = (iter === 0 && imp > RESTITUTION_VEL_THRESH) ? RESTITUTION_FLOOR : 0;
                            const jn = (1 + e) * imp * f.mass;
                            f.vy = -e * imp;

                            // True rolling contact against floor: contact point vel = vx - omega * r
                            const vt = f.vx - f.omega * f.r;
                            const effInv = f.invMass + (f.r * f.r) * f.invInertia;
                            let jt = -vt / effInv;
                            const maxJt = jn * FLOOR_FRICTION;
                            jt = Math.max(-maxJt, Math.min(maxJt, jt));
                            f.vx += jt * f.invMass;
                            f.omega -= (f.r * jt) * f.invInertia;
                        }
                        // Gentle rolling resistance on floor so fruits settle naturally
                        f.vx *= Math.exp(-0.9 * subDt);
                    }
                }
            }

            // 4. Micro-velocity sleep stabilization + jelly squash spring oscillator
            for (let i = 0; i < active.length; i++) {
                const f = active[i];
                clampBodyVelocities(f);
                // Damped harmonic spring for squash-and-stretch jelly bounce
                if (Math.abs(f.squash) > 0.0008 || Math.abs(f.squashVel) > 0.005) {
                    const springAcc = -240 * f.squash - 15 * f.squashVel;
                    f.squashVel += springAcc * subDt;
                    f.squash += f.squashVel * subDt;
                    f.squash = Math.max(-0.28, Math.min(0.28, f.squash));
                } else {
                    f.squash = 0;
                    f.squashVel = 0;
                }
                if (f.happyTimer > 0) {
                    f.happyTimer = Math.max(0, f.happyTimer - subDt);
                }

                if (f.inContact) {
                    const spd = Math.hypot(f.vx, f.vy);
                    if (spd < SLEEP_LIN_SPEED && Math.abs(f.omega) < SLEEP_ANG_SPEED) {
                        f.vx *= 0.8;
                        f.vy *= 0.8;
                        f.omega *= 0.75;
                        f.resting = true;
                    } else {
                        f.resting = false;
                    }
                } else {
                    f.resting = false;
                }
            }
        }

        if (strongestImpact) {
            events.push(strongestImpact);
        }

        // 5. Danger-line overflow check (only settled fruits with age > 1.05s)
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

    function formatShareReport(state, bestScore = 0, themeId = 'classic') {
        const theme = THEMES[themeId] || THEMES.classic;
        const topItem = getThemeItem(theme.id, state.maxTierReached);
        const topLabel = theme.items[10].name;
        const modeLabel = state.mode === 'daily' ? `📅 每日種子 (${state.dateKey})` : `${theme.icon} ${theme.name}`;
        const lines = [
            `🍉 合成大西瓜｜${modeLabel}`,
            `🏆 本局分數：${state.score.toLocaleString()} 分（最高紀錄：${Math.max(state.score, bestScore).toLocaleString()}）`,
            `✨ 最高合成：${topItem.emoji} ${topItem.name}${state.watermelonsCrafted > 0 ? `（${topLabel} ×${state.watermelonsCrafted}）` : ''}`,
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
        FIXED_DT,
        OVERFLOW_LIMIT,
        FRUITS,
        THEMES,
        getThemeItem,
        getTaiwanDateKey,
        createRng,
        clampDropX,
        computeDropPreview,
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
