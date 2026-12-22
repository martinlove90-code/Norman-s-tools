const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    GAME_WIDTH,
    GAME_HEIGHT,
    MAX_LIVES,
    MAX_WEAPON_LEVEL,
    MAX_BOMBS,
    MAX_WINGMEN,
    MAGNET_DURATION_MS,
    HOMING_MAX_TURN_RATE,
    BOSS_RUSH_CLEAR_TARGET,
    TOUCH_FINGER_OFFSET_PX,
    MAX_ULT_ENERGY,
    GRAZE_ULT_GAIN,
    GRAZE_FEVER_GAIN,
    FEVER_MAX_GAUGE,
    FEVER_DURATION_MS,
    SHIP_SPECS,
    ENEMY_SPECS,
    BOSS_PATTERNS,
    WAVE_MODIFIERS,
    SPACE_THEMES,
    SKIN_CATALOG,
    PERK_CATALOG,
    PERK_SYNERGIES,
    ACHIEVEMENTS,
    getShipSpec,
    getBossPattern,
    getTaiwanDateString,
    hashSeedString,
    createSeededRng,
    getWaveModifier,
    getSpaceTheme,
    isSkinUnlocked,
    getSkinSpec,
    formatBattleReport,
    computeTouchOffset,
    getActiveSynergies,
    findPotentialSynergy,
    activateUltimate,
    applyGraze,
    reflectEnemyBullet,
    checkAABBCollision,
    clampPlayerPosition,
    getWaveConfig,
    getBossRushConfig,
    rollPerkChoices,
    applyPerk,
    applyDamageToEnemy,
    evaluateAchievements,
    getAceTitle,
    calculateKillScore,
    applyPlayerHit,
    applyPowerUp,
    applyMagnetPull,
    buildPlayerBullets,
    findNearestEnemyTarget,
    computeHomingBeamPoints,
    steerHomingBullet,
    choosePowerUpType
} = require('../shooter_game.js');

test('wave config scales enemy types (including splitter and shielded), speed, and spawns a boss every 5 waves', () => {
    const w1 = getWaveConfig(1);
    assert.equal(w1.isBossWave, false);
    assert.deepEqual(w1.allowedTypes, ['scout']);

    const w3 = getWaveConfig(3);
    assert.deepEqual(w3.allowedTypes, ['scout', 'zigzag', 'striker', 'splitter']);

    const w4 = getWaveConfig(4);
    assert.equal(w4.isBossWave, false);
    assert.deepEqual(w4.allowedTypes, ['scout', 'zigzag', 'striker', 'splitter', 'tank', 'shielded']);
    assert.ok(w4.spawnIntervalMs < w1.spawnIntervalMs);
    assert.ok(w4.enemySpeedScale > w1.enemySpeedScale);

    const w5 = getWaveConfig(5);
    assert.equal(w5.isBossWave, true);
    assert.equal(w5.enemiesToClear, 1);
    assert.equal(w5.bossPattern.id, 'fan');
    assert.ok(w5.bossHp > 40);

    assert.equal(getWaveConfig(10).bossPattern.id, 'spiral');
    assert.equal(getWaveConfig(15).bossPattern.id, 'summoner');
    assert.equal(getWaveConfig(20).bossPattern.id, 'fortress');
});

test('starting from Wave 8, enemy speed and HP scale linearly and smoothly without abrupt jumps', () => {
    const w7 = getWaveConfig(7);
    const w8 = getWaveConfig(8);
    const w9 = getWaveConfig(9);
    const w15 = getWaveConfig(15);
    const w20 = getWaveConfig(20);

    // Waves 1-7 stay at baseline 1.0x HP
    assert.equal(getWaveConfig(1).enemyHpScale, 1);
    assert.equal(w7.enemyHpScale, 1);

    // Smooth linear step (+0.06 speed, +0.15 HP per wave from Wave 8 onward)
    assert.ok(Math.abs((w8.enemySpeedScale - w7.enemySpeedScale) - 0.06) < 1e-6);
    assert.ok(Math.abs((w9.enemySpeedScale - w8.enemySpeedScale) - 0.06) < 1e-6);
    assert.ok(Math.abs((w8.enemyHpScale - w7.enemyHpScale) - 0.15) < 1e-6);
    assert.ok(Math.abs((w9.enemyHpScale - w8.enemyHpScale) - 0.15) < 1e-6);

    // Continues growing linearly past Wave 12 (no premature plateau)
    assert.ok(w15.enemySpeedScale > 1.85);
    assert.ok(w20.enemySpeedScale > w15.enemySpeedScale);
    assert.ok(w20.enemyHpScale > w15.enemyHpScale);
    assert.ok(w20.bossSpeedScale > w15.bossSpeedScale);
});

test('Boss Rush mode cycles 4 distinct Boss archetypes (including Fortress) and scales Boss HP/speed each stage', () => {
    assert.equal(BOSS_PATTERNS.length, 4);
    const s1 = getBossRushConfig(1);
    const s2 = getBossRushConfig(2);
    const s3 = getBossRushConfig(3);
    const s4 = getBossRushConfig(4);
    const s5 = getBossRushConfig(5);

    assert.equal(s1.isBossWave, true);
    assert.equal(s1.bossPattern.id, 'fan');
    assert.equal(s2.bossPattern.id, 'spiral');
    assert.equal(s3.bossPattern.id, 'summoner');
    assert.equal(s4.bossPattern.id, 'fortress');
    assert.equal(s4.bossPattern.hasGenerators, true);
    assert.equal(s5.bossPattern.id, 'fan');
    assert.ok(s2.bossHp > s1.bossHp && s4.bossHp > s3.bossHp);
    assert.ok(s4.bossSpeedScale > s1.bossSpeedScale);
    assert.equal(getBossPattern(1).id, 'fan');
});

test('shielded enemy absorbs damage into shieldHp before hull HP and UFO/splitter specs exist', () => {
    assert.ok(ENEMY_SPECS.ufo && ENEMY_SPECS.ufo.dropChance === 1.0);
    assert.ok(ENEMY_SPECS.splitter && ENEMY_SPECS.mini);

    const enemy = { hp: 3, shieldHp: 2.5 };
    const hit1 = applyDamageToEnemy(enemy, 1.5);
    assert.equal(hit1.shieldAbsorbed, 1.5);
    assert.equal(hit1.hullDamage, 0);
    assert.equal(hit1.shieldBroken, false);
    assert.equal(enemy.shieldHp, 1);
    assert.equal(enemy.hp, 3);

    const hit2 = applyDamageToEnemy(enemy, 2);
    assert.equal(hit2.shieldAbsorbed, 1);
    assert.equal(hit2.hullDamage, 1);
    assert.equal(hit2.shieldBroken, true);
    assert.equal(enemy.shieldHp, 0);
    assert.equal(enemy.hp, 2);
});

test('Roguelite perk draft returns 3 distinct eligible cards and applyPerk updates state and caps stacks', () => {
    assert.ok(PERK_CATALOG.length >= 8);
    const perks = {};
    const choices = rollPerkChoices(perks, 3);
    assert.equal(choices.length, 3);
    assert.equal(new Set(choices.map(p => p.id)).size, 3);

    // Maxed perks are excluded from future drafts
    const maxed = { crit: 3 };
    for (let i = 0; i < 20; i++) {
        const draft = rollPerkChoices(maxed, 3);
        assert.ok(draft.every(p => p.id !== 'crit'));
    }

    const state = { lives: 2, bombs: 1, wingmen: 0, magnetTimer: 0, perks: {} };
    const armorRes = applyPerk(state, 'armor_kit');
    assert.equal(armorRes.applied, true);
    assert.equal(state.lives, 3);
    assert.equal(state.bombs, 2);

    applyPerk(state, 'wing_laser');
    assert.equal(state.wingmen, 1);

    applyPerk(state, 'magnet_core');
    applyPowerUp(state, 'magnet');
    assert.equal(state.magnetTimer, MAGNET_DURATION_MS * 1.5);
});

test('achievements unlock cleanly without duplicates and Ace Title reflects run feats', () => {
    assert.equal(ACHIEVEMENTS.length, 10);
    const unlocked = new Set();
    const run = {
        mode: 'boss_rush',
        bossesDefeated: BOSS_RUSH_CLEAR_TARGET,
        ufoKills: 1,
        maxCombo: 35,
        maxWeaponLevel: MAX_WEAPON_LEVEL,
        wave: 5,
        perkCount: 4,
        noHitBoss: true,
        grazeCount: 30,
        synergyCount: 1
    };
    const firstBatch = evaluateAchievements(run, unlocked);
    assert.equal(firstBatch.length, 9); // all except wave_10 (standard mode only)
    assert.equal(evaluateAchievements(run, unlocked).length, 0, 'already unlocked achievements do not trigger again');

    const standardWave10 = evaluateAchievements({ mode: 'standard', wave: 10 }, unlocked);
    assert.deepEqual(standardWave10.map(a => a.id), ['wave_10']);

    assert.equal(getAceTitle(run), '💀 頭目連戰霸主');
    assert.equal(getAceTitle({ mode: 'standard', noHitBoss: true }), '🛡️ 無傷王牌');
    assert.equal(getAceTitle({ mode: 'standard', maxWeaponLevel: 8 }), '⚡ 光束主宰');
    assert.equal(getAceTitle({ mode: 'standard', grazeCount: 25 }), '✨ 彈幕舞者');
    assert.equal(getAceTitle({ mode: 'standard', wave: 1 }), '🚀 星際飛官');
});

test('combo multiplier scales every 3 kills and caps at x5', () => {
    assert.deepEqual(calculateKillScore(10, 0), { points: 10, multiplier: 1 });
    assert.deepEqual(calculateKillScore(10, 2), { points: 10, multiplier: 1 });
    assert.deepEqual(calculateKillScore(10, 3), { points: 20, multiplier: 2 });
    assert.deepEqual(calculateKillScore(25, 6), { points: 75, multiplier: 3 });
    assert.deepEqual(calculateKillScore(10, 30), { points: 50, multiplier: 5 });
});

test('player damage respects invulnerability, absorbs with shield first, and downgrades weapon on hull hit', () => {
    const state = { lives: 3, shield: 1, weaponLevel: 5, combo: 7, comboTimer: 1000, invulnTimer: 500 };
    assert.deepEqual(applyPlayerHit(state), { damaged: false, shieldBroken: false, gameOver: false });
    assert.equal(state.shield, 1);

    state.invulnTimer = 0;
    const shieldHit = applyPlayerHit(state);
    assert.deepEqual(shieldHit, { damaged: true, shieldBroken: true, gameOver: false });
    assert.equal(state.shield, 0);
    assert.equal(state.lives, 3);
    assert.equal(state.weaponLevel, 5);
    assert.ok(state.invulnTimer > 0);

    state.invulnTimer = 0;
    const hullHit = applyPlayerHit(state);
    assert.deepEqual(hullHit, { damaged: true, shieldBroken: false, gameOver: false });
    assert.equal(state.lives, 2);
    assert.equal(state.weaponLevel, 4);
    assert.equal(state.combo, 0);

    state.lives = 1;
    state.invulnTimer = 0;
    const fatalHit = applyPlayerHit(state);
    assert.equal(fatalHit.gameOver, true);
    assert.equal(state.lives, 0);
});

test('power-ups upgrade stats within bounds up to Lv.8 and award bonus points when maxed', () => {
    assert.equal(MAX_WEAPON_LEVEL, 8);
    const state = { lives: 3, shield: 0, bombs: 1, weaponLevel: 1 };
    for (let i = 0; i < 7; i++) applyPowerUp(state, 'weapon');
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

test('weapon levels 1-8 produce expected patterns including Lv.8 merged homing mega laser', () => {
    const player = { x: 400, y: 460, width: 46, height: 46 };
    assert.equal(buildPlayerBullets(player, 1).length, 1);
    assert.equal(buildPlayerBullets(player, 2).length, 2);
    const spread = buildPlayerBullets(player, 3);
    assert.equal(spread.length, 3);
    assert.ok(spread[1].vx < 0 && spread[2].vx > 0);

    const lv4 = buildPlayerBullets(player, 4);
    assert.equal(lv4.length, 10);
    assert.ok(lv4.every(b => b.kind === 'laser' && b.height <= 20 && b.pierce >= 2));
    for (let i = 1; i < lv4.length; i++) {
        const gap = lv4[i - 1].y - (lv4[i].y + lv4[i].height);
        assert.ok(gap <= 0, 'adjacent short laser segments overlap continuously without gaps');
    }

    const lv5 = buildPlayerBullets(player, 5);
    assert.equal(lv5.length, 20);
    assert.ok(lv5.every(b => b.kind === 'laser' && b.height <= 20 && b.pierce >= 2));

    const lv6 = buildPlayerBullets(player, 6);
    assert.equal(lv6.length, 21);
    assert.equal(lv6.filter(b => b.kind === 'laser').length, 20);
    const lv6Homing = lv6.filter(b => b.kind === 'homing');
    assert.equal(lv6Homing.length, 1);
    assert.equal(lv6Homing[0].maxTurnRate, HOMING_MAX_TURN_RATE);

    const lv7 = buildPlayerBullets(player, 7);
    assert.equal(lv7.length, 22);
    assert.equal(lv7.filter(b => b.kind === 'laser').length, 20);
    const lv7Homing = lv7.filter(b => b.kind === 'homing');
    assert.equal(lv7Homing.length, 2);
    assert.ok(lv7Homing.every(b => b.maxTurnRate === HOMING_MAX_TURN_RATE));

    const lv8 = buildPlayerBullets(player, 8);
    const mega = lv8.filter(b => b.kind === 'mega-laser');
    assert.equal(mega.length, 1);
    assert.ok(mega[0].width >= 16 && mega[0].homing === true && mega[0].pierce >= 4);
    assert.equal(lv8.filter(b => b.kind === 'homing').length, 2);

    const clampedTopLeft = clampPlayerPosition(-50, -50, 46, 46);
    assert.ok(clampedTopLeft.x >= 0 && clampedTopLeft.y >= Math.round(GAME_HEIGHT * 0.22));
    const clampedBottomRight = clampPlayerPosition(GAME_WIDTH + 50, GAME_HEIGHT + 50, 46, 46);
    assert.ok(clampedBottomRight.x + 46 <= GAME_WIDTH && clampedBottomRight.y + 46 <= GAME_HEIGHT);

    assert.equal(checkAABBCollision({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 10, height: 10 }), true);
    assert.equal(checkAABBCollision({ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 20, width: 10, height: 10 }), false);
});

test('Lv.8 homing mega beam targets nearest visible enemy and curves smoothly toward it', () => {
    const enemies = [
        { id: 1, x: 100, y: 120, width: 40, height: 40 },
        { id: 2, x: 500, y: 200, width: 40, height: 40 }
    ];
    const target = findNearestEnemyTarget(420, 450, enemies);
    assert.equal(target.id, 2);

    const curved = computeHomingBeamPoints(420, 450, target, 16);
    assert.equal(curved[0].x, 420);
    assert.equal(curved[0].y, 450);
    // Curve bends right toward target (x=520) and extends slightly past target
    assert.ok(curved[curved.length - 2].x === target.x && curved[curved.length - 2].y === target.y);
    assert.ok(curved[curved.length - 1].x > target.x);

    // Without enemies, beam shoots straight up vertically
    const straight = computeHomingBeamPoints(420, 450, null, 10);
    assert.ok(straight.every(p => p.x === 420));
    assert.equal(straight[straight.length - 1].y, -30);
});

test('homing bullet steers toward nearest enemy with capped turn curvature and preserves speed', () => {
    const bullet = { x: 400, y: 400, width: 8, height: 16, vx: 0, vy: -500, maxTurnRate: HOMING_MAX_TURN_RATE };
    // Enemy directly to the right (90 degrees away = pi/2 rad)
    const enemies = [{ x: 600, y: 400, width: 40, height: 40 }];
    const dtSec = 0.05; // 50ms frame
    const beforeAngle = Math.atan2(bullet.vy, bullet.vx);
    const beforeSpeed = Math.hypot(bullet.vx, bullet.vy);

    steerHomingBullet(bullet, enemies, dtSec);

    const afterAngle = Math.atan2(bullet.vy, bullet.vx);
    const afterSpeed = Math.hypot(bullet.vx, bullet.vy);
    const turned = afterAngle - beforeAngle;

    assert.ok(turned > 0, 'bullet turns clockwise toward enemy on the right');
    assert.ok(Math.abs(turned - HOMING_MAX_TURN_RATE * dtSec) < 1e-6, 'turn angle is strictly capped by maxTurnRate * dtSec');
    assert.ok(Math.abs(afterSpeed - beforeSpeed) < 1e-6, 'speed magnitude stays constant while curving');
});

test('EMP bomb drop probability is 6 percent, weapon is 19 percent, and wingman/magnet are included', () => {
    const state = { lives: 3, shield: 0, bombs: 1, weaponLevel: 1, wingmen: 0 };
    const samples = 1000;
    const counts = { bomb: 0, weapon: 0, wingman: 0, magnet: 0, shield: 0, life: 0 };
    for (let i = 0; i < samples; i++) {
        const type = choosePowerUpType(state, () => (i + 0.5) / samples);
        counts[type] = (counts[type] || 0) + 1;
    }
    assert.equal(counts.bomb, 60);
    assert.equal(counts.weapon, 190);
    assert.equal(counts.wingman, 160);
    assert.equal(counts.magnet, 140);
});

test('three selectable ships have distinct balanced, fast, and heavy profiles with safe fallback', () => {
    assert.deepEqual(Object.keys(SHIP_SPECS).sort(), ['falcon', 'lightning', 'titan']);
    const falcon = getShipSpec('falcon');
    const lightning = getShipSpec('lightning');
    const titan = getShipSpec('titan');

    assert.ok(lightning.speed > falcon.speed && falcon.speed > titan.speed);
    assert.ok(lightning.comboWindowMs > falcon.comboWindowMs);
    assert.ok(titan.lives > falcon.lives && titan.shield >= 1 && titan.bombs >= 2);
    assert.equal(getShipSpec('unknown-ship').id, 'falcon');
});

test('wingman drones stack up to 2, drop by 1 on hull hit, and magnet pulls nearby power-ups', () => {
    const state = { lives: 3, shield: 0, bombs: 1, weaponLevel: 3, wingmen: 0, magnetTimer: 0, invulnTimer: 0, combo: 0, comboTimer: 0 };
    applyPowerUp(state, 'wingman');
    assert.equal(state.wingmen, 1);
    applyPowerUp(state, 'wingman');
    assert.equal(state.wingmen, MAX_WINGMEN);
    const maxed = applyPowerUp(state, 'wingman');
    assert.equal(state.wingmen, MAX_WINGMEN);
    assert.ok(maxed.bonusScore >= 80);

    // Hull hit drops 1 wingman
    applyPlayerHit(state);
    assert.equal(state.wingmen, 1);

    // Magnet activates duration and pulls power-ups toward player
    applyPowerUp(state, 'magnet');
    assert.equal(state.magnetTimer, MAGNET_DURATION_MS);

    const drop = { x: 200, y: 200, width: 30, height: 30 };
    assert.equal(applyMagnetPull(drop, 400, 350, 0.05, false), false);
    assert.equal(drop.x, 200);
    assert.equal(applyMagnetPull(drop, 400, 350, 0.05, true), true);
    assert.ok(drop.x > 200 && drop.y > 200, 'magnet pulls power-up closer to player');
});

test('finger offset applies only to touch pointers when enabled', () => {
    assert.equal(computeTouchOffset('touch', true), TOUCH_FINGER_OFFSET_PX);
    assert.equal(computeTouchOffset('touch', false), 0);
    assert.equal(computeTouchOffset('mouse', true), 0);
    assert.equal(computeTouchOffset('pen', true), 0);
});

test('each ship defines an exclusive ultimate that activates at full energy and Titan reflects enemy bullets', () => {
    assert.equal(SHIP_SPECS.falcon.ultimate.id, 'barrage');
    assert.equal(SHIP_SPECS.lightning.ultimate.id, 'chrono');
    assert.equal(SHIP_SPECS.titan.ultimate.id, 'aegis');

    const state = { shipId: 'lightning', ultEnergy: 80, ultimateTimer: 0, ultimateActive: null, ultimatesUsed: 0 };
    assert.equal(activateUltimate(state).activated, false);

    state.ultEnergy = MAX_ULT_ENERGY;
    const activated = activateUltimate(state);
    assert.equal(activated.activated, true);
    assert.equal(activated.ultimate.id, 'chrono');
    assert.equal(state.ultEnergy, 0);
    assert.equal(state.ultimateActive, 'chrono');
    assert.equal(state.ultimateTimer, SHIP_SPECS.lightning.ultimate.durationMs);
    assert.equal(state.ultimatesUsed, 1);

    // Cannot reactivate while already active
    state.ultEnergy = MAX_ULT_ENERGY;
    assert.equal(activateUltimate(state).activated, false);

    // Titan reflection converts incoming enemy bullet into upward golden homing counter-bolt
    const reflected = reflectEnemyBullet({ x: 420, y: 390, width: 10, height: 10 }, 400, 420);
    assert.equal(reflected.kind, 'homing');
    assert.ok(reflected.vy < 0 && reflected.damage >= 2);
});

test('graze charges ultimate energy, triggers Fever mode at full gauge, and Fever doubles kill score', () => {
    const state = { score: 0, ultEnergy: 0, feverGauge: 0, feverTimer: 0, feverCount: 0, grazeCount: 0 };
    const first = applyGraze(state);
    assert.equal(first.ultEnergy, GRAZE_ULT_GAIN);
    assert.equal(first.bonusScore, 15);
    assert.equal(first.feverTriggered, false);
    assert.equal(state.feverGauge, GRAZE_FEVER_GAIN);

    // Push gauge just below threshold so next graze triggers Fever
    state.feverGauge = FEVER_MAX_GAUGE - 4;
    const triggered = applyGraze(state);
    assert.equal(triggered.feverTriggered, true);
    assert.equal(state.feverTimer, FEVER_DURATION_MS);
    assert.equal(state.feverCount, 1);
    assert.equal(triggered.bonusScore, 30);

    // Fever doubles kill score multiplier
    const normal = calculateKillScore(20, 6, false);
    const fever = calculateKillScore(20, 6, true);
    assert.equal(fever.multiplier, normal.multiplier * 2);
    assert.equal(fever.points, normal.points * 2);
});

test('perk synergies detect potential combos and unlock cleanly when paired perks are drafted', () => {
    assert.equal(PERK_SYNERGIES.length, 4);
    const state = { lives: 3, bombs: 1, wingmen: 0, perks: {}, synergyCount: 0 };

    const first = applyPerk(state, 'crit');
    assert.equal(first.unlockedSynergies.length, 0);
    assert.equal(getActiveSynergies(state.perks).length, 0);

    const preview = findPotentialSynergy(state.perks, 'blast');
    assert.equal(preview.id, 'crit_blast');
    assert.equal(findPotentialSynergy(state.perks, 'bounty'), null);

    const second = applyPerk(state, 'blast');
    assert.deepEqual(second.unlockedSynergies.map(s => s.id), ['crit_blast']);
    assert.equal(state.synergyCount, 1);
    assert.deepEqual(getActiveSynergies(state.perks).map(s => s.id), ['crit_blast']);

    // Drafting a second stack of crit does not re-unlock crit_blast
    const third = applyPerk(state, 'crit');
    assert.equal(third.unlockedSynergies.length, 0);
});

test('every static DOM element referenced by getElementById in shooter/main.js exists in shooter_game.html', () => {
    const js = fs.readFileSync(path.join(__dirname, '..', 'shooter', 'main.js'), 'utf8');
    const html = fs.readFileSync(path.join(__dirname, '..', 'shooter_game.html'), 'utf8');
    const dynamicIds = new Set(['soundEnabled']); // injected at runtime by tool-audio.js
    const referenced = [...new Set([...js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]))];
    assert.ok(referenced.length >= 20, 'shooter/main.js references expected DOM elements');
    const missing = referenced.filter(id => !dynamicIds.has(id) && !html.includes(`id="${id}"`));
    assert.deepEqual(missing, []);
});

test('modular shooter architecture loads cleanly and renderer draws a full scene without errors', () => {
    const Cfg = require('../shooter/config.js');
    const Sim = require('../shooter/simulation.js');
    const Renderer = require('../shooter/renderer.js');
    assert.equal(Cfg.GAME_WIDTH, GAME_WIDTH);
    assert.equal(Sim.formatDuration(65400), '1:05.4');
    assert.equal(Sim.formatDuration(9200), '9.2s');
    assert.equal(Sim.formatDuration(0), '--');

    const drawCalls = [];
    const stubGrad = { addColorStop() {} };
    const mockCtx = new Proxy({}, {
        get(_, prop) {
            if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => stubGrad;
            if (prop === 'measureText') return txt => ({ width: String(txt).length * 8 });
            return () => { drawCalls.push(prop); };
        },
        set() { return true; }
    });

    const renderer = Renderer.createRenderer(mockCtx);
    renderer.draw({
        state: {
            shipId: 'titan', mode: 'daily', dailyDate: '2026-12-22', wave: 5,
            waveModifier: Cfg.WAVE_MODIFIERS[0], isRunning: true, isPaused: false, isGameOver: false,
            shield: 2, wingmen: 2, magnetTimer: 5000, invulnTimer: 0, shakeTimer: 100, shakeIntensity: 4,
            ultimateTimer: 2000, ultimateActive: 'aegis', ultEnergy: 100, feverTimer: 4000, feverGauge: 50,
            grazeCount: 12, combo: 9, perks: { crit: 1, blast: 1 }, toastTimer: 1000, toastText: 'Test',
            bannerTimer: 1000, bannerText: 'WAVE 5', bannerSub: 'Boss', runElapsedMs: 12345
        },
        player: { x: 380, y: 440, width: 46, height: 46, tilt: 0.1 },
        stars: [{ x: 100, y: 100, size: 2, alpha: 0.8 }],
        wingmanPos: [{ x: 340, y: 450 }, { x: 460, y: 450 }],
        selectedSkinId: 'solar_gold',
        unlockedCount: 6,
        bossLasers: [{ x: 400, y: 140, width: 24, phase: 'charge', timer: 400, maxCharge: 1100, locked: true }],
        rings: [{ x: 400, y: 200, radius: 30, color: '#fbbf24', life: 200, maxLife: 400 }],
        powerUps: [{ x: 200, y: 200, width: 30, height: 30, type: 'weapon', phase: 1 }],
        fadingBeams: [],
        activeBeams: new Map([['mega', { points: [{ x: 400, y: 430 }, { x: 400, y: 120 }], width: 18, color: '#fbbf24', aura: 'rgba(251,191,36,0.3)', alive: true, homing: true, target: { x: 400, y: 120, radius: 30 } }]]),
        bullets: [{ x: 400, y: 300, width: 8, height: 16, vx: 0, vy: -500, kind: 'homing', color: '#c084fc', trail: [{ x: 400, y: 320 }, { x: 400, y: 310 }] }],
        enemyBullets: [{ x: 300, y: 300, width: 10, height: 10, color: '#fb7185' }],
        enemies: [
            { id: 1, type: 'boss', bossName: '雙核護盾要塞', x: 326, y: 54, width: 148, height: 86, hp: 120, maxHp: 150, color: '#0ea5e9', accent: '#fde047', generatorsAlive: 2, hitFlash: 0 },
            { id: 2, type: 'generator', x: 300, y: 90, width: 28, height: 28, hp: 10, maxHp: 10, color: '#0284c7', accent: '#7dd3fc', phase: 0, hitFlash: 0 },
            { id: 3, type: 'meteor', x: 120, y: 150, width: 44, height: 44, hp: 3, maxHp: 4, color: '#94a3b8', accent: '#fbbf24', rot: 0.5, hitFlash: 0 }
        ],
        particles: [{ x: 400, y: 200, size: 3, color: '#fde047', life: 200, maxLife: 500 }],
        floatingTexts: [{ x: 400, y: 200, text: '+50', color: '#fde047', life: 500, maxLife: 950 }]
    }, 1000);
    assert.ok(drawCalls.length > 100, 'renderer issues full scene Canvas 2D draw operations');
});

test('all local script and stylesheet references in repository HTML files exist on disk', () => {
    const rootDir = path.join(__dirname, '..');
    const htmlFiles = fs.readdirSync(rootDir).filter(f => f.endsWith('.html'));
    const missing = [];
    for (const file of htmlFiles) {
        const html = fs.readFileSync(path.join(rootDir, file), 'utf8');
        for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
            const raw = match[1];
            if (/^(https?:|mailto:|#|data:|javascript:)/i.test(raw)) continue;
            const clean = raw.split('?')[0].split('#')[0];
            if (!clean) continue;
            if (!fs.existsSync(path.join(rootDir, clean))) {
                missing.push(`${file} -> ${clean}`);
            }
        }
    }
    assert.deepEqual(missing, []);
});

test('Daily Run seeded PRNG is deterministic per Taiwan date and battle report formats cleanly', () => {
    // 2026-12-22T16:30:00Z is 2026-12-23 00:30 in Taiwan (UTC+8)
    assert.equal(getTaiwanDateString(new Date('2026-12-22T16:30:00Z')), '2026-12-23');
    assert.equal(getTaiwanDateString(new Date('2026-12-22T15:59:00Z')), '2026-12-22');

    assert.equal(hashSeedString('daily:2026-12-22'), hashSeedString('daily:2026-12-22'));
    assert.notEqual(hashSeedString('daily:2026-12-22'), hashSeedString('daily:2026-12-23'));

    const rngA = createSeededRng('daily:2026-12-22');
    const rngB = createSeededRng('daily:2026-12-22');
    const seqA = Array.from({ length: 8 }, () => rngA());
    const seqB = Array.from({ length: 8 }, () => rngB());
    assert.deepEqual(seqA, seqB);
    assert.ok(seqA.every(v => v >= 0 && v < 1));

    const draftA = rollPerkChoices({}, 3, createSeededRng('daily:2026-12-22'));
    const draftB = rollPerkChoices({}, 3, createSeededRng('daily:2026-12-22'));
    assert.deepEqual(draftA.map(p => p.id), draftB.map(p => p.id));

    const report = formatBattleReport({
        mode: 'daily',
        dailyDate: '2026-12-22',
        shipId: 'lightning',
        score: 12345,
        wave: 7,
        bossesDefeated: 1,
        maxCombo: 24,
        grazeCount: 18,
        perks: { crit: 1, blast: 1 }
    });
    assert.ok(report.includes('2026-12-22'));
    assert.ok(report.includes('閃電號'));
    assert.ok(report.includes('12,345'));
    assert.ok(report.includes('爆裂電漿'));
});

test('wave modifiers trigger on even non-boss waves and Fortress generators reduce hull damage by 75%', () => {
    assert.equal(WAVE_MODIFIERS.length, 3);
    assert.equal(getWaveModifier(1, 'standard'), null);
    assert.equal(getWaveModifier(3, 'standard'), null);
    assert.equal(getWaveModifier(5, 'standard'), null);
    assert.equal(getWaveModifier(10, 'standard'), null);
    assert.equal(getWaveModifier(2, 'boss_rush'), null);

    const mod2 = getWaveModifier(2, 'daily', createSeededRng('daily:2026-12-22'));
    assert.ok(mod2 && WAVE_MODIFIERS.some(m => m.id === mod2.id));
    assert.ok(ENEMY_SPECS.meteor && ENEMY_SPECS.generator);

    const fortress = { hp: 100, generatorsAlive: 2 };
    const protectedHit = applyDamageToEnemy(fortress, 20);
    assert.equal(protectedHit.generatorProtected, true);
    assert.equal(protectedHit.hullDamage, 5);
    assert.equal(fortress.hp, 95);

    fortress.generatorsAlive = 0;
    const exposedHit = applyDamageToEnemy(fortress, 20);
    assert.equal(exposedHit.generatorProtected, false);
    assert.equal(exposedHit.hullDamage, 20);
    assert.equal(fortress.hp, 75);
});

test('dynamic space themes cycle smoothly every 3 waves across 4 cosmic sectors', () => {
    assert.equal(SPACE_THEMES.length, 4);
    assert.equal(getSpaceTheme(1).id, 'deep_space');
    assert.equal(getSpaceTheme(3).id, 'deep_space');
    assert.equal(getSpaceTheme(4).id, 'crimson_nebula');
    assert.equal(getSpaceTheme(7).id, 'aurora_gate');
    assert.equal(getSpaceTheme(10).id, 'void_storm');
    assert.equal(getSpaceTheme(13).id, 'deep_space');
});

test('achievement-gated skins unlock at thresholds and safely fall back to classic when locked', () => {
    assert.equal(SKIN_CATALOG.length, 4);
    assert.equal(isSkinUnlocked(SKIN_CATALOG[0], 0), true);
    assert.equal(isSkinUnlocked(SKIN_CATALOG[1], 1), false);
    assert.equal(isSkinUnlocked(SKIN_CATALOG[1], 2), true);
    assert.equal(isSkinUnlocked(SKIN_CATALOG[2], 5), true);
    assert.equal(isSkinUnlocked(SKIN_CATALOG[3], 8), true);

    assert.equal(getSkinSpec('solar_gold', 2).id, 'classic');
    assert.equal(getSkinSpec('solar_gold', 5).id, 'solar_gold');
    assert.equal(getSkinSpec('nonexistent', 10).id, 'classic');
});


