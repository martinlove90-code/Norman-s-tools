const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    GAME_WIDTH,
    GAME_HEIGHT,
    MAX_LIVES,
    MAX_WEAPON_LEVEL,
    MAX_BOMBS,
    checkAABBCollision,
    clampPlayerPosition,
    getWaveConfig,
    calculateKillScore,
    applyPlayerHit,
    applyPowerUp,
    buildPlayerBullets
} = require('../shooter_game.js');

test('wave config scales enemy types, speed, and spawns a boss every 5 waves', () => {
    const w1 = getWaveConfig(1);
    assert.equal(w1.isBossWave, false);
    assert.deepEqual(w1.allowedTypes, ['scout']);

    const w4 = getWaveConfig(4);
    assert.equal(w4.isBossWave, false);
    assert.deepEqual(w4.allowedTypes, ['scout', 'zigzag', 'striker', 'tank']);
    assert.ok(w4.spawnIntervalMs < w1.spawnIntervalMs);
    assert.ok(w4.enemySpeedScale > w1.enemySpeedScale);

    const w5 = getWaveConfig(5);
    assert.equal(w5.isBossWave, true);
    assert.equal(w5.enemiesToClear, 1);
    assert.ok(w5.bossHp > 40);
});

test('combo multiplier scales every 3 kills and caps at x5', () => {
    assert.deepEqual(calculateKillScore(10, 0), { points: 10, multiplier: 1 });
    assert.deepEqual(calculateKillScore(10, 2), { points: 10, multiplier: 1 });
    assert.deepEqual(calculateKillScore(10, 3), { points: 20, multiplier: 2 });
    assert.deepEqual(calculateKillScore(25, 6), { points: 75, multiplier: 3 });
    assert.deepEqual(calculateKillScore(10, 30), { points: 50, multiplier: 5 });
});

test('player damage respects invulnerability, absorbs with shield first, and downgrades weapon on hull hit', () => {
    const state = { lives: 3, shield: 1, weaponLevel: 3, combo: 7, comboTimer: 1000, invulnTimer: 500 };
    assert.deepEqual(applyPlayerHit(state), { damaged: false, shieldBroken: false, gameOver: false });
    assert.equal(state.shield, 1);

    state.invulnTimer = 0;
    const shieldHit = applyPlayerHit(state);
    assert.deepEqual(shieldHit, { damaged: true, shieldBroken: true, gameOver: false });
    assert.equal(state.shield, 0);
    assert.equal(state.lives, 3);
    assert.equal(state.weaponLevel, 3);
    assert.ok(state.invulnTimer > 0);

    state.invulnTimer = 0;
    const hullHit = applyPlayerHit(state);
    assert.deepEqual(hullHit, { damaged: true, shieldBroken: false, gameOver: false });
    assert.equal(state.lives, 2);
    assert.equal(state.weaponLevel, 2);
    assert.equal(state.combo, 0);

    state.lives = 1;
    state.invulnTimer = 0;
    const fatalHit = applyPlayerHit(state);
    assert.equal(fatalHit.gameOver, true);
    assert.equal(state.lives, 0);
});

test('power-ups upgrade stats within bounds and award bonus points when maxed', () => {
    const state = { lives: 3, shield: 0, bombs: 1, weaponLevel: 1 };
    applyPowerUp(state, 'weapon');
    applyPowerUp(state, 'weapon');
    assert.equal(state.weaponLevel, MAX_WEAPON_LEVEL);
    const maxWeapon = applyPowerUp(state, 'weapon');
    assert.equal(state.weaponLevel, MAX_WEAPON_LEVEL);
    assert.ok(maxWeapon.bonusScore >= 80);

    applyPowerUp(state, 'shield');
    applyPowerUp(state, 'shield');
    assert.equal(state.shield, 2);

    for (let i = 0; i < 6; i++) applyPowerUp(state, 'bomb');
    assert.equal(state.bombs, MAX_BOMBS);

    for (let i = 0; i < 6; i++) applyPowerUp(state, 'life');
    assert.equal(state.lives, MAX_LIVES);
});

test('weapon levels produce 1, 2, and 3 spread bullets and player stays clamped inside arena', () => {
    const player = { x: 400, y: 460, width: 46, height: 46 };
    assert.equal(buildPlayerBullets(player, 1).length, 1);
    assert.equal(buildPlayerBullets(player, 2).length, 2);
    const spread = buildPlayerBullets(player, 3);
    assert.equal(spread.length, 3);
    assert.ok(spread[1].vx < 0 && spread[2].vx > 0);

    const clampedTopLeft = clampPlayerPosition(-50, -50, 46, 46);
    assert.ok(clampedTopLeft.x >= 0 && clampedTopLeft.y >= Math.round(GAME_HEIGHT * 0.22));
    const clampedBottomRight = clampPlayerPosition(GAME_WIDTH + 50, GAME_HEIGHT + 50, 46, 46);
    assert.ok(clampedBottomRight.x + 46 <= GAME_WIDTH && clampedBottomRight.y + 46 <= GAME_HEIGHT);

    assert.equal(checkAABBCollision({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 10, height: 10 }), true);
    assert.equal(checkAABBCollision({ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 20, width: 10, height: 10 }), false);
});
