const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SuikaEngine = require('../suika-engine.js');

test('SuikaGame defines 11 fruit tiers with strictly increasing radii and scores', () => {
    assert.equal(SuikaEngine.FRUITS.length, 11);
    for (let i = 1; i < SuikaEngine.FRUITS.length; i++) {
        assert.ok(SuikaEngine.FRUITS[i].radius > SuikaEngine.FRUITS[i - 1].radius);
        assert.ok(SuikaEngine.FRUITS[i].score > SuikaEngine.FRUITS[i - 1].score);
    }
    assert.equal(SuikaEngine.FRUITS[0].id, 'cherry');
    assert.equal(SuikaEngine.FRUITS[10].id, 'watermelon');
});

test('SuikaGame drops fruits under gravity, clamps inside container walls, and settles on floor', () => {
    const state = SuikaEngine.createGameState({ seed: 42 });
    SuikaEngine.setAimX(state, -500);
    assert.ok(state.aimX >= SuikaEngine.WALL_PAD + SuikaEngine.FRUITS[state.currentTier].radius);

    const dropped = SuikaEngine.dropCurrentFruit(state);
    assert.ok(dropped);
    assert.equal(state.fruits.length, 1);
    assert.equal(state.dropCount, 1);

    // Cooldown prevents immediate double-drop
    assert.equal(SuikaEngine.dropCurrentFruit(state), null);

    // Simulate 1.8 seconds of physics
    for (let i = 0; i < 108; i++) {
        SuikaEngine.stepPhysics(state, 1 / 60);
    }
    const f = state.fruits[0];
    const floorY = SuikaEngine.BOARD_H - SuikaEngine.WALL_PAD - f.r;
    assert.ok(Math.abs(f.y - floorY) < 1.5, `Expected fruit near floor ${floorY}, got ${f.y}`);
    assert.ok(f.x - f.r >= SuikaEngine.WALL_PAD - 0.1);
    assert.ok(f.x + f.r <= SuikaEngine.BOARD_W - SuikaEngine.WALL_PAD + 0.1);
});

test('SuikaGame merges identical fruits into next tier with combo scoring and double-watermelon supernova', () => {
    const state = SuikaEngine.createGameState({ seed: 99 });
    // Place two overlapping tier-1 strawberries
    state.fruits.push(
        { id: 1, tier: 1, x: 170, y: 400, vx: 0, vy: 0, r: 20, mass: 400, angle: 0, omega: 0, age: 1, scaleAnim: 1, blinkPhase: 0, merged: false },
        { id: 2, tier: 1, x: 195, y: 400, vx: 0, vy: 0, r: 20, mass: 400, angle: 0, omega: 0, age: 1, scaleAnim: 1, blinkPhase: 0, merged: false }
    );
    const events = SuikaEngine.stepPhysics(state, 1 / 60);
    const mergeEv = events.find((e) => e.type === 'merge');
    assert.ok(mergeEv, 'Expected merge event');
    assert.equal(mergeEv.tier, 2);
    assert.equal(state.fruits.length, 1);
    assert.equal(state.fruits[0].tier, 2);
    assert.equal(state.score, SuikaEngine.FRUITS[2].score);
    assert.equal(state.comboCount, 1);

    // Double-watermelon supernova burst
    state.fruits = [
        { id: 10, tier: 10, x: 150, y: 380, vx: 0, vy: 0, r: 108, mass: 11664, angle: 0, omega: 0, age: 2, scaleAnim: 1, blinkPhase: 0, merged: false },
        { id: 11, tier: 10, x: 220, y: 380, vx: 0, vy: 0, r: 108, mass: 11664, angle: 0, omega: 0, age: 2, scaleAnim: 1, blinkPhase: 0, merged: false }
    ];
    const superEvents = SuikaEngine.stepPhysics(state, 1 / 60);
    const nova = superEvents.find((e) => e.type === 'supernova');
    assert.ok(nova, 'Expected supernova event');
    assert.equal(state.fruits.length, 0);
    assert.ok(nova.points >= 300);
    assert.equal(state.watermelonsCrafted, 1);
});

test('SuikaGame power-ups (swap, shake, pop) and overflow danger-line game over work cleanly', () => {
    const state = SuikaEngine.createGameState({ seed: 7 });
    state.currentTier = 0;
    state.nextTier = 3;
    assert.equal(SuikaEngine.swapNextFruit(state), true);
    assert.equal(state.currentTier, 3);
    assert.equal(state.nextTier, 0);
    assert.equal(state.powerups.swap, 2);

    // Drop a fruit, test shake & pop
    const f = SuikaEngine.dropCurrentFruit(state);
    assert.ok(f);
    assert.equal(SuikaEngine.triggerShake(state), true);
    assert.equal(state.powerups.shake, 1);
    assert.ok(state.shakeVisualTimer > 0);

    const popped = SuikaEngine.popFruitAt(state, f.x, f.y);
    assert.ok(popped);
    assert.equal(state.fruits.length, 0);
    assert.equal(state.powerups.pop, 0);

    // Overflow danger-line timer triggers game over after OVERFLOW_LIMIT seconds
    state.fruits.push({
        id: 50, tier: 6, x: 180, y: 60, vx: 0, vy: 0, r: 60, mass: 3600,
        angle: 0, omega: 0, age: 2.0, scaleAnim: 1, blinkPhase: 0, merged: false
    });
    // Pin it above danger line by stepping small dt while keeping y high
    let gotOver = false;
    for (let i = 0; i < 150; i++) {
        state.fruits[0].y = 70;
        state.fruits[0].vy = 0;
        const evs = SuikaEngine.stepPhysics(state, 1 / 60);
        if (evs.some((e) => e.type === 'gameover')) {
            gotOver = true;
            break;
        }
    }
    assert.equal(gotOver, true);
    assert.equal(state.gameOver, true);
});

test('SuikaGame daily mode uses deterministic seed per Taiwan date and HTML DOM IDs match suika-ui.js', () => {
    const a = SuikaEngine.createGameState({ mode: 'daily', dateKey: '2026-12-30' });
    const b = SuikaEngine.createGameState({ mode: 'daily', dateKey: '2026-12-30' });
    const c = SuikaEngine.createGameState({ mode: 'daily', dateKey: '2026-12-31' });
    assert.equal(a.seed, b.seed);
    assert.equal(a.currentTier, b.currentTier);
    assert.equal(a.nextTier, b.nextTier);
    assert.notEqual(a.seed, c.seed);

    const report = SuikaEngine.formatShareReport(a, 1234);
    assert.ok(report.includes('2026-12-30'));
    assert.ok(report.includes('1,234'));

    const html = fs.readFileSync(path.join(__dirname, '..', 'SuikaGame.html'), 'utf8');
    const ui = fs.readFileSync(path.join(__dirname, '..', 'suika-ui.js'), 'utf8');
    const idRefs = [...ui.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
    assert.ok(idRefs.length > 10);
    for (const id of idRefs) {
        assert.ok(html.includes(`id="${id}"`), `Missing DOM id="${id}" in SuikaGame.html`);
    }
});

test('SuikaGame upgraded solver delivers angular-coupled rolling torque and calm multi-layer stack stability', () => {
    const state = SuikaEngine.createGameState({ seed: 2026 });
    // Place a large stationary fruit on the floor and drop a smaller fruit off-center onto its right shoulder
    state.fruits.push({
        id: 1, tier: 4, x: 180, y: SuikaEngine.BOARD_H - SuikaEngine.WALL_PAD - 42,
        vx: 0, vy: 0, r: 42, mass: 1764, angle: 0, omega: 0, age: 2, scaleAnim: 1, blinkPhase: 0, merged: false
    });
    state.currentTier = 1; // strawberry (r=20)
    SuikaEngine.setAimX(state, 204); // off-center right shoulder
    const preview = SuikaEngine.computeDropPreview(state);
    assert.equal(preview.hitFruit, true);
    assert.ok(preview.y < SuikaEngine.BOARD_H - SuikaEngine.WALL_PAD - 20);

    const dropped = SuikaEngine.dropCurrentFruit(state);
    assert.ok(dropped);
    let sawImpact = false;
    let maxAbsOmega = 0;
    for (let i = 0; i < 120; i++) {
        const evs = SuikaEngine.stepPhysics(state, SuikaEngine.FIXED_DT);
        if (evs.some((e) => e.type === 'impact')) sawImpact = true;
        maxAbsOmega = Math.max(maxAbsOmega, Math.abs(dropped.omega));
    }
    assert.equal(sawImpact, true, 'Expected impact event on landing');
    assert.ok(maxAbsOmega > 0.5, `Expected angular rolling spin, got maxAbsOmega=${maxAbsOmega}`);
    assert.ok(dropped.x > 215, `Expected fruit to roll down right shoulder, got x=${dropped.x}`);

    // Drop 8 more varied fruits and verify stack stays strictly inside walls and settles calmly
    const xs = [90, 140, 220, 270, 110, 180, 250, 160];
    for (let k = 0; k < xs.length; k++) {
        state.dropCooldown = 0;
        SuikaEngine.setAimX(state, xs[k]);
        SuikaEngine.dropCurrentFruit(state);
        for (let step = 0; step < 30; step++) {
            SuikaEngine.stepPhysics(state, SuikaEngine.FIXED_DT);
        }
    }
    for (let step = 0; step < 180; step++) {
        SuikaEngine.stepPhysics(state, SuikaEngine.FIXED_DT);
    }
    for (const f of state.fruits) {
        assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y));
        assert.ok(f.x - f.r >= SuikaEngine.WALL_PAD - 0.5);
        assert.ok(f.x + f.r <= SuikaEngine.BOARD_W - SuikaEngine.WALL_PAD + 0.5);
        assert.ok(f.y + f.r <= SuikaEngine.BOARD_H - SuikaEngine.WALL_PAD + 0.5);
        assert.ok(Math.hypot(f.vx, f.vy) < 40, `Expected settled stack, got speed=${Math.hypot(f.vx, f.vy)}`);
    }
});

test('SuikaGame provides 3 visual themes (classic, bakery, neon) and jelly squash-and-stretch spring physics', () => {
    for (const tid of ['classic', 'bakery', 'neon']) {
        assert.ok(SuikaEngine.THEMES[tid], `Missing theme ${tid}`);
        assert.equal(SuikaEngine.THEMES[tid].items.length, 11);
        const top = SuikaEngine.getThemeItem(tid, 10);
        assert.ok(top.name && top.emoji);
    }
    const state = SuikaEngine.createGameState({ seed: 303 });
    const f = SuikaEngine.dropCurrentFruit(state);
    let sawSquash = false;
    for (let i = 0; i < 90; i++) {
        SuikaEngine.stepPhysics(state, SuikaEngine.FIXED_DT);
        if (Math.abs(f.squash) > 0.03) sawSquash = true;
    }
    assert.equal(sawSquash, true, 'Expected jelly squash deformation upon landing impact');
    // After settling, spring returns cleanly near 0
    for (let i = 0; i < 90; i++) {
        SuikaEngine.stepPhysics(state, SuikaEngine.FIXED_DT);
    }
    assert.ok(Math.abs(f.squash) < 0.01, `Expected squash spring to damp to ~0, got ${f.squash}`);

    const bakeryReport = SuikaEngine.formatShareReport(state, 888, 'bakery');
    assert.ok(bakeryReport.includes('夢幻甜點屋'));
});
