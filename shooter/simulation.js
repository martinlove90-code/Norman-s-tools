const ShooterSimulation = (() => {
    const Cfg = (typeof module !== "undefined" && module.exports)
        ? require("./config.js")
        : globalThis.ShooterConfig;
    const {
        GAME_WIDTH,
        GAME_HEIGHT,
        MAX_LIVES,
        MAX_WEAPON_LEVEL,
        MAX_BOMBS,
        MAX_WINGMEN,
        MAGNET_DURATION_MS,
        MAGNET_PULL_RADIUS,
        HOMING_MAX_TURN_RATE,
        LASER_BURST_COUNT,
        LASER_SEGMENT_HEIGHT,
        LASER_SEGMENT_STEP,
        PLAYER_INVULN_MS,
        BOSS_RUSH_CLEAR_TARGET,
        TOUCH_FINGER_OFFSET_PX,
        MAX_ULT_ENERGY,
        GRAZE_ULT_GAIN,
        GRAZE_FEVER_GAIN,
        FEVER_MAX_GAUGE,
        FEVER_DURATION_MS,
        SHIP_SPECS,
        BOSS_PATTERNS,
        WAVE_MODIFIERS,
        SPACE_THEMES,
        SKIN_CATALOG,
        PERK_CATALOG,
        PERK_SYNERGIES,
        ACHIEVEMENTS
    } = Cfg;

    function formatDuration(ms) {
        if (!ms || ms <= 0) return "--";
        const totalSec = Math.floor(ms / 1000);
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        const tenths = Math.floor((ms % 1000) / 100);
        return mins > 0 ? `${mins}:${String(secs).padStart(2, "0")}.${tenths}` : `${secs}.${tenths}s`;
    }

    function getTaiwanDateString(date = new Date()) {
        const ms = (date instanceof Date ? date.getTime() : Number(date)) + 8 * 60 * 60 * 1000;
        const tw = new Date(ms);
        const y = tw.getUTCFullYear();
        const m = String(tw.getUTCMonth() + 1).padStart(2, '0');
        const d = String(tw.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function hashSeedString(seedStr) {
        const str = String(seedStr || 'daily');
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function createSeededRng(seedStr) {
        let a = hashSeedString(seedStr) || 1;
        return function next() {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function getWaveModifier(wave, mode = 'standard', rng = Math.random) {
        const safeWave = Math.max(1, Math.floor(wave));
        if (mode === 'boss_rush' || safeWave < 2 || safeWave % 5 === 0) return null;
        if (safeWave % 2 !== 0) return null;
        const idx = Math.floor(rng() * WAVE_MODIFIERS.length) % WAVE_MODIFIERS.length;
        return WAVE_MODIFIERS[idx];
    }

    function getSpaceTheme(wave) {
        const safeWave = Math.max(1, Math.floor(wave));
        const idx = Math.floor((safeWave - 1) / 3) % SPACE_THEMES.length;
        return SPACE_THEMES[idx];
    }

    function isSkinUnlocked(skin, unlockedCount = 0) {
        if (!skin) return false;
        return unlockedCount >= (skin.reqAchievements || 0);
    }

    function getSkinSpec(skinId, unlockedCount = 0) {
        const found = SKIN_CATALOG.find(s => s.id === skinId);
        if (found && isSkinUnlocked(found, unlockedCount)) return found;
        return SKIN_CATALOG[0];
    }

    function formatBattleReport(runStats, dateStr = getTaiwanDateString()) {
        const modeLabel = runStats.mode === 'daily'
            ? `📅 每日挑戰 (${runStats.dailyDate || dateStr})`
            : runStats.mode === 'boss_rush'
                ? '💀 Boss Rush 頭目連戰'
                : '🌌 標準無盡';
        const ship = getShipSpec(runStats.shipId);
        const title = getAceTitle(runStats);
        const syns = getActiveSynergies(runStats.perks || {});
        const synLine = syns.length > 0 ? syns.map(s => `${s.icon}${s.name}`).join('・') : '無';
        const scoreStr = (runStats.score || 0).toLocaleString('zh-TW');
        const waveLine = runStats.mode === 'boss_rush'
            ? `擊破頭目：${runStats.bossesDefeated || 0} 隻`
            : `抵達波次：Wave ${runStats.wave || 1}（擊破 ${runStats.bossesDefeated || 0} 頭目）`;
        return [
            `🚀 飛空戰鬥機戰報｜${modeLabel}`,
            `機體：${ship.name}｜稱號：${title}`,
            `分數：${scoreStr}｜${waveLine}`,
            `連擊：${runStats.maxCombo || 0}｜擦彈：${runStats.grazeCount || 0}｜協同：${synLine}`
        ].join('\n');
    }

    function checkAABBCollision(a, b) {
        return (
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y
        );
    }

    function clampPlayerPosition(x, y, width, height, boundsWidth = GAME_WIDTH, boundsHeight = GAME_HEIGHT) {
        const minY = Math.round(boundsHeight * 0.22);
        return {
            x: Math.max(8, Math.min(x, boundsWidth - width - 8)),
            y: Math.max(minY, Math.min(y, boundsHeight - height - 10))
        };
    }

    function getBossPattern(bossOrder) {
        const idx = Math.max(0, Math.floor(bossOrder) - 1) % BOSS_PATTERNS.length;
        return BOSS_PATTERNS[idx];
    }

    function getWaveConfig(wave) {
        const safeWave = Math.max(1, Math.floor(wave));
        const isBossWave = safeWave % 5 === 0;
        const lateWaves = Math.max(0, safeWave - 7);
        const allowedTypes = ['scout'];
        if (safeWave >= 2) allowedTypes.push('zigzag');
        if (safeWave >= 3) allowedTypes.push('striker', 'splitter');
        if (safeWave >= 4) allowedTypes.push('tank', 'shielded');
        const enemySpeedScale = safeWave <= 7
            ? Number((1 + (safeWave - 1) * 0.08).toFixed(4))
            : Number((1.48 + lateWaves * 0.06).toFixed(4));
        const enemyHpScale = Number((1 + lateWaves * 0.15).toFixed(4));
        const bossSpeedScale = Number((1 + lateWaves * 0.04).toFixed(4));
        const bossOrder = Math.max(1, Math.floor(safeWave / 5));
        const baseBossHp = 38 + bossOrder * 24;
        return {
            wave: safeWave,
            isBossWave,
            bossOrder,
            bossPattern: getBossPattern(bossOrder),
            spawnIntervalMs: Math.max(460, 1280 - (safeWave - 1) * 75),
            maxEnemies: isBossWave ? 4 : Math.min(12, 5 + Math.floor(safeWave * 0.9)),
            enemiesToClear: isBossWave ? 1 : 8 + safeWave * 3,
            enemySpeedScale,
            enemyHpScale,
            bossSpeedScale,
            bossHp: Math.round(baseBossHp * (1 + lateWaves * 0.12)),
            allowedTypes
        };
    }

    function getBossRushConfig(stage) {
        const safeStage = Math.max(1, Math.floor(stage));
        const bossPattern = getBossPattern(safeStage);
        return {
            wave: safeStage,
            isBossWave: true,
            bossOrder: safeStage,
            bossPattern,
            spawnIntervalMs: Math.max(1400, 2600 - safeStage * 160),
            maxEnemies: Math.min(5, 2 + Math.floor(safeStage / 2)),
            enemiesToClear: 1,
            enemySpeedScale: Number((1.15 + (safeStage - 1) * 0.1).toFixed(4)),
            enemyHpScale: Number((1 + (safeStage - 1) * 0.18).toFixed(4)),
            bossSpeedScale: Number((1.05 + (safeStage - 1) * 0.09).toFixed(4)),
            bossHp: Math.round(68 + (safeStage - 1) * 34),
            allowedTypes: ['scout', 'zigzag', 'splitter']
        };
    }

    function rollPerkChoices(activePerks = {}, count = 3, rng = Math.random) {
        const eligible = PERK_CATALOG.filter(perk => (activePerks[perk.id] || 0) < perk.maxStacks);
        const pool = [...eligible];
        const picked = [];
        while (picked.length < count && pool.length > 0) {
            const idx = Math.floor(rng() * pool.length);
            picked.push(pool.splice(idx, 1)[0]);
        }
        return picked;
    }

    function computeTouchOffset(pointerType, fingerOffsetEnabled = true) {
        return pointerType === 'touch' && fingerOffsetEnabled ? TOUCH_FINGER_OFFSET_PX : 0;
    }

    function getActiveSynergies(perks = {}) {
        return PERK_SYNERGIES.filter(syn => syn.requires.every(req => (perks[req] || 0) >= 1));
    }

    function findPotentialSynergy(perks = {}, candidatePerkId) {
        if (!candidatePerkId) return null;
        const alreadyActive = new Set(getActiveSynergies(perks).map(s => s.id));
        const simulated = { ...perks, [candidatePerkId]: (perks[candidatePerkId] || 0) + 1 };
        return getActiveSynergies(simulated).find(s => !alreadyActive.has(s.id)) || null;
    }

    function applyPerk(state, perkId) {
        const perk = PERK_CATALOG.find(item => item.id === perkId);
        if (!perk) return { applied: false, text: '', unlockedSynergies: [] };
        if (!state.perks) state.perks = {};
        const current = state.perks[perkId] || 0;
        if (current >= perk.maxStacks) return { applied: false, text: '', unlockedSynergies: [] };

        const beforeSynergies = new Set(getActiveSynergies(state.perks).map(s => s.id));
        state.perks[perkId] = current + 1;

        if (perkId === 'armor_kit') {
            state.lives = Math.min(MAX_LIVES, (state.lives || 0) + 1);
            state.bombs = Math.min(MAX_BOMBS, (state.bombs || 0) + 1);
        } else if (perkId === 'wing_laser') {
            state.wingmen = Math.min(MAX_WINGMEN, (state.wingmen || 0) + 1);
        }

        const afterSynergies = getActiveSynergies(state.perks);
        const unlockedSynergies = afterSynergies.filter(s => !beforeSynergies.has(s.id));
        if (typeof state.synergyCount === 'number') {
            state.synergyCount = afterSynergies.length;
        }
        return {
            applied: true,
            perk,
            stacks: state.perks[perkId],
            text: `${perk.icon} ${perk.name} Lv.${state.perks[perkId]}`,
            unlockedSynergies
        };
    }

    function activateUltimate(state) {
        const spec = getShipSpec(state.shipId);
        if (!spec.ultimate) return { activated: false, ultimate: null };
        if ((state.ultEnergy || 0) < MAX_ULT_ENERGY || (state.ultimateTimer || 0) > 0) {
            return { activated: false, ultimate: null };
        }
        state.ultEnergy = 0;
        state.ultimateActive = spec.ultimate.id;
        state.ultimateTimer = spec.ultimate.durationMs;
        state.ultimatesUsed = (state.ultimatesUsed || 0) + 1;
        return { activated: true, ultimate: spec.ultimate };
    }

    function applyGraze(state) {
        state.grazeCount = (state.grazeCount || 0) + 1;
        const feverActive = (state.feverTimer || 0) > 0;
        state.ultEnergy = Math.min(MAX_ULT_ENERGY, (state.ultEnergy || 0) + GRAZE_ULT_GAIN);
        let feverTriggered = false;
        if (!feverActive) {
            state.feverGauge = Math.min(FEVER_MAX_GAUGE, (state.feverGauge || 0) + GRAZE_FEVER_GAIN);
            if (state.feverGauge >= FEVER_MAX_GAUGE) {
                state.feverGauge = 0;
                state.feverTimer = FEVER_DURATION_MS;
                state.feverCount = (state.feverCount || 0) + 1;
                feverTriggered = true;
            }
        }
        const bonusScore = feverActive || feverTriggered ? 30 : 15;
        state.score = (state.score || 0) + bonusScore;
        return { bonusScore, feverTriggered, ultEnergy: state.ultEnergy, grazeCount: state.grazeCount };
    }

    function reflectEnemyBullet(bullet, originX, originY) {
        const bx = bullet.x + bullet.width / 2;
        const by = bullet.y + bullet.height / 2;
        const dx = bx - originX;
        const dy = by - originY;
        const len = Math.hypot(dx, dy) || 1;
        const speed = 560;
        return {
            x: bx - 4,
            y: by - 8,
            width: 8,
            height: 16,
            vx: (dx / len) * speed * 0.45,
            vy: -Math.abs((dy / len) * speed * 0.65) - speed * 0.55,
            damage: 2.4,
            pierce: 0,
            kind: 'homing',
            color: '#fbbf24',
            maxTurnRate: HOMING_MAX_TURN_RATE * 1.35,
            trail: []
        };
    }

    function applyDamageToEnemy(enemy, damage) {
        let remaining = enemy.generatorsAlive > 0 ? damage * 0.25 : damage;
        let shieldAbsorbed = 0;
        if (enemy.shieldHp && enemy.shieldHp > 0) {
            shieldAbsorbed = Math.min(enemy.shieldHp, remaining);
            enemy.shieldHp = Math.max(0, Number((enemy.shieldHp - shieldAbsorbed).toFixed(3)));
            remaining = Math.max(0, remaining - shieldAbsorbed);
        }
        if (remaining > 0) {
            enemy.hp -= remaining;
        }
        return {
            shieldAbsorbed,
            hullDamage: remaining,
            shieldBroken: shieldAbsorbed > 0 && enemy.shieldHp <= 0,
            generatorProtected: Boolean(enemy.generatorsAlive > 0)
        };
    }

    function evaluateAchievements(runStats, unlockedSet = new Set()) {
        const newlyUnlocked = [];
        const checks = {
            first_boss: (runStats.bossesDefeated || 0) >= 1,
            ufo_hunter: (runStats.ufoKills || 0) >= 1,
            combo_30: (runStats.maxCombo || 0) >= 30,
            max_weapon: (runStats.maxWeaponLevel || 1) >= MAX_WEAPON_LEVEL,
            wave_10: (runStats.mode === 'standard' || runStats.mode === 'daily') && (runStats.wave || 1) >= 10,
            perk_collector: (runStats.perkCount || 0) >= 3,
            no_hit_boss: Boolean(runStats.noHitBoss),
            boss_rush_clear: runStats.mode === 'boss_rush' && (runStats.bossesDefeated || 0) >= BOSS_RUSH_CLEAR_TARGET,
            graze_master: (runStats.grazeCount || 0) >= 25,
            synergy_awakened: (runStats.synergyCount || 0) >= 1
        };
        for (const ach of ACHIEVEMENTS) {
            if (!unlockedSet.has(ach.id) && checks[ach.id]) {
                unlockedSet.add(ach.id);
                newlyUnlocked.push(ach);
            }
        }
        return newlyUnlocked;
    }

    function getAceTitle(runStats) {
        if (runStats.mode === 'boss_rush' && (runStats.bossesDefeated || 0) >= BOSS_RUSH_CLEAR_TARGET) return '💀 頭目連戰霸主';
        if (runStats.noHitBoss) return '🛡️ 無傷王牌';
        if ((runStats.maxWeaponLevel || 1) >= MAX_WEAPON_LEVEL) return '⚡ 光束主宰';
        if ((runStats.grazeCount || 0) >= 25) return '✨ 彈幕舞者';
        if ((runStats.maxCombo || 0) >= 30) return '🔥 彈幕連擊王';
        if ((runStats.ufoKills || 0) >= 1) return '🛸 黃金獵人';
        if ((runStats.bossesDefeated || 0) >= 2) return '👑 星海破陣者';
        if ((runStats.wave || 1) >= 8) return '🌌 深空先鋒';
        return '🚀 星際飛官';
    }

    function calculateKillScore(basePoints, combo, feverActive = false) {
        const safeCombo = Math.max(0, Math.floor(combo));
        const baseMult = Math.min(5, 1 + Math.floor(safeCombo / 3));
        const multiplier = feverActive ? baseMult * 2 : baseMult;
        return {
            points: basePoints * multiplier,
            multiplier
        };
    }

    function getShipSpec(shipId) {
        return SHIP_SPECS[shipId] || SHIP_SPECS.falcon;
    }

    function applyPlayerHit(state) {
        if (state.invulnTimer > 0) {
            return { damaged: false, shieldBroken: false, gameOver: false };
        }
        if (state.shield > 0) {
            state.shield = Math.max(0, state.shield - 1);
            state.invulnTimer = 950;
            return { damaged: true, shieldBroken: true, gameOver: false };
        }
        state.lives = Math.max(0, state.lives - 1);
        state.weaponLevel = Math.max(1, state.weaponLevel - 1);
        if (typeof state.wingmen === 'number') {
            state.wingmen = Math.max(0, state.wingmen - 1);
        }
        state.combo = 0;
        state.comboTimer = 0;
        state.invulnTimer = PLAYER_INVULN_MS;
        return { damaged: true, shieldBroken: false, gameOver: state.lives <= 0 };
    }

    function applyPowerUp(state, type) {
        if (type === 'weapon') {
            if (state.weaponLevel < MAX_WEAPON_LEVEL) {
                state.weaponLevel += 1;
                return { text: `火力升級 Lv.${state.weaponLevel}！`, bonusScore: 20 };
            }
            return { text: '滿級火力 +80', bonusScore: 80 };
        }
        if (type === 'shield') {
            state.shield = Math.min(2, state.shield + 1);
            return { text: state.shield > 1 ? '雙層護盾！' : '能量護盾啟動！', bonusScore: 25 };
        }
        if (type === 'bomb') {
            if (state.bombs < MAX_BOMBS) {
                state.bombs += 1;
                return { text: 'EMP 炸彈 +1', bonusScore: 20 };
            }
            return { text: '炸彈已滿 +60', bonusScore: 60 };
        }
        if (type === 'life') {
            if (state.lives < MAX_LIVES) {
                state.lives += 1;
                return { text: '生命修復 +1', bonusScore: 20 };
            }
            return { text: '生命已滿 +80', bonusScore: 80 };
        }
        if (type === 'wingman') {
            const current = state.wingmen || 0;
            if (current < MAX_WINGMEN) {
                state.wingmen = current + 1;
                return { text: state.wingmen === 1 ? '🛸 伴飛僚機部署！' : '🛸 雙僚機編隊！', bonusScore: 30 };
            }
            return { text: '僚機滿編 +80', bonusScore: 80 };
        }
        if (type === 'magnet') {
            const coreStacks = state.perks?.magnet_core || 0;
            const bonusMs = MAGNET_DURATION_MS * (1 + coreStacks * 0.5);
            state.magnetTimer = Math.min(bonusMs * 1.5, (state.magnetTimer || 0) + bonusMs);
            return { text: '🧲 磁力吸取啟動！', bonusScore: 25 };
        }
        return { text: '+20', bonusScore: 20 };
    }

    function buildLaserBurst(x, topY, width, damage, color) {
        const segments = [];
        for (let i = 0; i < LASER_BURST_COUNT; i++) {
            segments.push({
                x,
                y: topY - i * LASER_SEGMENT_STEP - LASER_SEGMENT_HEIGHT,
                width,
                height: LASER_SEGMENT_HEIGHT,
                vx: 0,
                vy: -1020,
                damage,
                pierce: 2,
                kind: 'laser',
                color,
                hitIds: new Set()
            });
        }
        return segments;
    }

    function buildPlayerBullets(player, weaponLevel) {
        const cx = player.x + player.width / 2;
        const topY = player.y - 8;
        if (weaponLevel <= 1) {
            return [{ x: cx - 3, y: topY, width: 6, height: 18, vx: 0, vy: -640, damage: 1, pierce: 0, kind: 'bolt', color: '#38bdf8' }];
        }
        if (weaponLevel === 2) {
            return [
                { x: cx - 14, y: topY + 4, width: 5, height: 18, vx: -15, vy: -660, damage: 1, pierce: 0, kind: 'bolt', color: '#38bdf8' },
                { x: cx + 9, y: topY + 4, width: 5, height: 18, vx: 15, vy: -660, damage: 1, pierce: 0, kind: 'bolt', color: '#38bdf8' }
            ];
        }
        if (weaponLevel === 3) {
            return [
                { x: cx - 3, y: topY - 4, width: 6, height: 20, vx: 0, vy: -700, damage: 1.2, pierce: 0, kind: 'bolt', color: '#7dd3fc' },
                { x: cx - 16, y: topY + 6, width: 5, height: 17, vx: -105, vy: -650, damage: 1, pierce: 0, kind: 'bolt', color: '#38bdf8' },
                { x: cx + 11, y: topY + 6, width: 5, height: 17, vx: 105, vy: -650, damage: 1, pierce: 0, kind: 'bolt', color: '#38bdf8' }
            ];
        }
        if (weaponLevel === 4) {
            // Level 4: 10 short overlapping piercing laser segments forming a continuous beam
            return buildLaserBurst(cx - 4, topY, 8, 0.24, '#22d3ee');
        }
        if (weaponLevel === 5) {
            // Level 5: Twin continuous beams (10 short segments per beam)
            return [
                ...buildLaserBurst(cx - 15, topY, 7, 0.2, '#38bdf8'),
                ...buildLaserBurst(cx + 8, topY, 7, 0.2, '#38bdf8')
            ];
        }
        if (weaponLevel === 6) {
            // Level 6: Twin continuous laser beams + 1 curved auto-homing bolt
            return [
                ...buildLaserBurst(cx - 14, topY, 7, 0.2, '#38bdf8'),
                ...buildLaserBurst(cx + 7, topY, 7, 0.2, '#38bdf8'),
                { x: cx - 4, y: topY - 4, width: 8, height: 16, vx: 0, vy: -520, damage: 1.6, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] }
            ];
        }
        if (weaponLevel === 7) {
            // Level 7: Twin continuous laser beams + 2 curved auto-homing bolts
            return [
                ...buildLaserBurst(cx - 14, topY, 7, 0.2, '#38bdf8'),
                ...buildLaserBurst(cx + 7, topY, 7, 0.2, '#38bdf8'),
                { x: cx - 22, y: topY + 4, width: 8, height: 16, vx: -135, vy: -520, damage: 1.5, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] },
                { x: cx + 14, y: topY + 4, width: 8, height: 16, vx: 135, vy: -520, damage: 1.5, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] }
            ];
        }
        // Level 8: Twin lasers merged into 1 wide auto-homing mega beam + 2 curved auto-homing bolts
        return [
            { x: cx - 9, y: -30, width: 18, height: topY + 30, vx: 0, vy: 0, damage: 4.0, pierce: 4, kind: 'mega-laser', color: '#22d3ee', homing: true },
            { x: cx - 22, y: topY + 4, width: 8, height: 16, vx: -135, vy: -520, damage: 1.5, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] },
            { x: cx + 14, y: topY + 4, width: 8, height: 16, vx: 135, vy: -520, damage: 1.5, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] }
        ];
    }

    function findNearestEnemyTarget(originX, originY, enemies) {
        if (!enemies || enemies.length === 0) return null;
        let best = null;
        let bestScore = Infinity;
        for (const enemy of enemies) {
            const ex = enemy.x + enemy.width / 2;
            const ey = enemy.y + enemy.height / 2;
            if (ey < -10 || ey > GAME_HEIGHT + 10) continue;
            const distSq = (ex - originX) ** 2 + (ey - originY) ** 2;
            // Slightly prefer enemies ahead of the ship
            const score = ey <= originY + 24 ? distSq : distSq * 2.2;
            if (score < bestScore) {
                bestScore = score;
                best = { x: ex, y: ey, id: enemy.id, radius: Math.max(enemy.width, enemy.height) * 0.62 };
            }
        }
        return best;
    }

    function computeHomingBeamPoints(muzzleX, muzzleY, target, segments = 20) {
        const points = [];
        const steps = Math.max(2, Math.floor(segments));
        if (!target) {
            for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                points.push({ x: muzzleX, y: muzzleY + (-30 - muzzleY) * t });
            }
            return points;
        }
        const tx = target.x;
        const ty = target.y;
        // Quadratic Bezier launching upward from muzzle and curving smoothly into the locked target
        const controlX = muzzleX;
        const controlY = Math.min(muzzleY - 40, (muzzleY + ty) * 0.5);
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const inv = 1 - t;
            const x = inv * inv * muzzleX + 2 * inv * t * controlX + t * t * tx;
            const y = inv * inv * muzzleY + 2 * inv * t * controlY + t * t * ty;
            points.push({ x, y });
        }
        // Extend slightly past the locked target along the tangent for piercing feel
        const end = points[points.length - 1];
        const prev = points[points.length - 2];
        const dx = end.x - prev.x;
        const dy = end.y - prev.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.001) {
            const ext = 28;
            points.push({ x: end.x + (dx / len) * ext, y: end.y + (dy / len) * ext });
        }
        return points;
    }

    function steerHomingBullet(bullet, enemies, dtSec, maxTurnRate = bullet.maxTurnRate || HOMING_MAX_TURN_RATE) {
        if (!enemies || enemies.length === 0 || dtSec <= 0) return bullet;
        const bx = bullet.x + bullet.width / 2;
        const by = bullet.y + bullet.height / 2;
        let nearest = null;
        let nearestDistSq = Infinity;
        for (const enemy of enemies) {
            const ex = enemy.x + enemy.width / 2;
            const ey = enemy.y + enemy.height / 2;
            const distSq = (ex - bx) ** 2 + (ey - by) ** 2;
            if (distSq < nearestDistSq) {
                nearestDistSq = distSq;
                nearest = { x: ex, y: ey };
            }
        }
        if (!nearest) return bullet;

        const speed = Math.hypot(bullet.vx, bullet.vy);
        if (speed <= 0) return bullet;
        const currentAngle = Math.atan2(bullet.vy, bullet.vx);
        const targetAngle = Math.atan2(nearest.y - by, nearest.x - bx);
        let diff = targetAngle - currentAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        const maxStep = maxTurnRate * dtSec;
        const clampedStep = Math.max(-maxStep, Math.min(maxStep, diff));
        const nextAngle = currentAngle + clampedStep;
        bullet.vx = Math.cos(nextAngle) * speed;
        bullet.vy = Math.sin(nextAngle) * speed;
        return bullet;
    }

    function applyMagnetPull(powerUp, targetX, targetY, dtSec, magnetActive, pullRadius = MAGNET_PULL_RADIUS) {
        if (!magnetActive || dtSec <= 0) return false;
        const px = powerUp.x + powerUp.width / 2;
        const py = powerUp.y + powerUp.height / 2;
        const dx = targetX - px;
        const dy = targetY - py;
        const dist = Math.hypot(dx, dy);
        if (dist <= 1 || dist > pullRadius) return false;
        const pullSpeed = 420 + (1 - dist / pullRadius) * 260;
        const step = Math.min(dist, pullSpeed * dtSec);
        powerUp.x += (dx / dist) * step;
        powerUp.y += (dy / dist) * step;
        return true;
    }

    function choosePowerUpType(state, rng = Math.random) {
        const roll = rng();
        // EMP bomb drop probability: 6%
        if (roll < 0.06) return 'bomb';
        // Weapon upgrade drop probability: 19% (0.06..0.25)
        if (state.weaponLevel < MAX_WEAPON_LEVEL && roll < 0.25) return 'weapon';
        if ((state.wingmen || 0) < MAX_WINGMEN && roll < 0.41) return 'wingman';
        if (roll < 0.55) return 'magnet';
        if (state.lives <= 2 && roll < 0.78) return 'life';
        if (state.shield === 0 && roll < 0.92) return 'shield';
        return state.lives < MAX_LIVES ? 'life' : (state.shield < 2 ? 'shield' : 'wingman');
    }

    return {
        formatDuration,
        getTaiwanDateString,
        hashSeedString,
        createSeededRng,
        getWaveModifier,
        getSpaceTheme,
        isSkinUnlocked,
        getSkinSpec,
        formatBattleReport,
        checkAABBCollision,
        clampPlayerPosition,
        getBossPattern,
        getWaveConfig,
        getBossRushConfig,
        rollPerkChoices,
        computeTouchOffset,
        getActiveSynergies,
        findPotentialSynergy,
        applyPerk,
        activateUltimate,
        applyGraze,
        reflectEnemyBullet,
        applyDamageToEnemy,
        evaluateAchievements,
        getAceTitle,
        calculateKillScore,
        getShipSpec,
        applyPlayerHit,
        applyPowerUp,
        buildLaserBurst,
        buildPlayerBullets,
        findNearestEnemyTarget,
        computeHomingBeamPoints,
        steerHomingBullet,
        applyMagnetPull,
        choosePowerUpType
    };
})();

if (typeof globalThis !== "undefined") globalThis.ShooterSimulation = ShooterSimulation;
if (typeof module !== "undefined" && module.exports) module.exports = ShooterSimulation;
