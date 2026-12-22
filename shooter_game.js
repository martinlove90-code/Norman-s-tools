const ShooterGame = (() => {
    const GAME_WIDTH = 800;
    const GAME_HEIGHT = 540;
    const MAX_LIVES = 5;
    const MAX_WEAPON_LEVEL = 8;
    const MAX_BOMBS = 5;
    const MAX_WINGMEN = 2;
    const MAGNET_DURATION_MS = 12000;
    const MAGNET_PULL_RADIUS = 380;
    const HOMING_MAX_TURN_RATE = 2.4; // rad/s cap on homing turn curvature
    const LASER_BURST_COUNT = 10;
    const LASER_SEGMENT_HEIGHT = 16;
    const LASER_SEGMENT_STEP = 12.5; // 10 * 12.5 = 125px > 122.4px per 120ms at 1020px/s
    const COMBO_WINDOW_MS = 2600;
    const PLAYER_INVULN_MS = 1600;
    const HIGH_SCORE_KEY = 'shooter_high_score';
    const BEST_WAVE_KEY = 'shooter_best_wave';
    const SELECTED_SHIP_KEY = 'shooter_selected_ship';
    const SELECTED_MODE_KEY = 'shooter_selected_mode';
    const ACHIEVEMENTS_KEY = 'shooter_achievements';
    const BOSS_RUSH_BEST_STAGE_KEY = 'shooter_boss_rush_best_stage';
    const BOSS_RUSH_BEST_TIME_KEY = 'shooter_boss_rush_best_time_ms';
    const FINGER_OFFSET_KEY = 'shooter_finger_offset';
    const HAPTICS_KEY = 'shooter_haptics';
    const BOSS_RUSH_CLEAR_TARGET = 5;
    const TOUCH_FINGER_OFFSET_PX = 44;
    const MAX_ULT_ENERGY = 100;
    const GRAZE_PADDING = 22;
    const GRAZE_ULT_GAIN = 6;
    const GRAZE_FEVER_GAIN = 12;
    const FEVER_MAX_GAUGE = 100;
    const FEVER_DURATION_MS = 8000;

    const SHIP_SPECS = {
        falcon: {
            id: 'falcon', name: '蒼鷹號', role: '均衡型',
            speed: 370, lives: 3, shield: 0, bombs: 1,
            comboWindowMs: 2600, fireRateScale: 1, dpsScale: 1,
            wingColor: '#0284c7', bodyColor: '#e2e8f0', cockpitColor: '#38bdf8', flameColor: '#38bdf8',
            ultimate: {
                id: 'barrage', name: '超載齊射', icon: '🚀', durationMs: 5000,
                desc: '5秒全火力超頻＋持續齊發追蹤飛彈'
            }
        },
        lightning: {
            id: 'lightning', name: '閃電號', role: '高速型',
            speed: 465, lives: 3, shield: 0, bombs: 1,
            comboWindowMs: 3800, fireRateScale: 0.9, dpsScale: 1.1,
            wingColor: '#059669', bodyColor: '#ecfdf5', cockpitColor: '#34d399', flameColor: '#34d399',
            ultimate: {
                id: 'chrono', name: '時空緩速', icon: '⏱️', durationMs: 6000,
                desc: '6秒敵機與敵彈減速65%，自機全速穿梭'
            }
        },
        titan: {
            id: 'titan', name: '泰坦號', role: '重裝型',
            speed: 315, lives: 4, shield: 1, bombs: 2,
            comboWindowMs: 2600, fireRateScale: 1.05, dpsScale: 1,
            wingColor: '#b45309', bodyColor: '#fef3c7', cockpitColor: '#f59e0b', flameColor: '#fbbf24',
            ultimate: {
                id: 'aegis', name: '絕對力場', icon: '🛡️', durationMs: 4500,
                desc: '4.5秒無敵反射力場，將敵彈反彈為追蹤彈'
            }
        }
    };

    const ENEMY_SPECS = {
        scout: {
            width: 34, height: 34, hp: 1, speed: 155, points: 10,
            color: '#f43f5e', accent: '#fda4af', dropChance: 0.14
        },
        zigzag: {
            width: 40, height: 36, hp: 2, speed: 125, points: 25,
            color: '#f59e0b', accent: '#fde68a', dropChance: 0.22
        },
        striker: {
            width: 38, height: 38, hp: 2, speed: 105, points: 40,
            color: '#14b8a6', accent: '#99f6e4', dropChance: 0.28, shootInterval: 1750
        },
        splitter: {
            width: 42, height: 38, hp: 3, speed: 112, points: 45,
            color: '#84cc16', accent: '#d9f99d', dropChance: 0.26
        },
        mini: {
            width: 22, height: 22, hp: 1, speed: 205, points: 15,
            color: '#a3e635', accent: '#ecfccb', dropChance: 0.08
        },
        tank: {
            width: 54, height: 46, hp: 5, speed: 70, points: 60,
            color: '#a855f7', accent: '#e9d5ff', dropChance: 0.42, shootInterval: 1950
        },
        shielded: {
            width: 48, height: 44, hp: 3, shieldHp: 3, speed: 84, points: 55,
            color: '#3b82f6', accent: '#bfdbfe', dropChance: 0.36, shootInterval: 1850
        },
        ufo: {
            width: 58, height: 28, hp: 6, speed: 145, points: 250,
            color: '#f59e0b', accent: '#fef08a', dropChance: 1.0
        },
        boss: {
            width: 148, height: 86, hp: 42, speed: 95, points: 350,
            color: '#ef4444', accent: '#fbbf24', dropChance: 1.0, shootInterval: 1050
        }
    };

    const BOSS_PATTERNS = [
        { id: 'fan', name: '烈焰驅逐艦', color: '#ef4444', accent: '#fbbf24', laserIntervalMs: 4400, laserCount: 1 },
        { id: 'spiral', name: '旋渦星艦', color: '#8b5cf6', accent: '#38bdf8', laserIntervalMs: 4100, laserCount: 1 },
        { id: 'summoner', name: '母艦司令', color: '#ec4899', accent: '#fde047', laserIntervalMs: 4700, laserCount: 2 }
    ];

    const PERK_CATALOG = [
        { id: 'crit', icon: '💥', name: '暴擊核心', desc: '全攻擊 +20% 暴擊率（雙倍傷害）', maxStacks: 3 },
        { id: 'vampire', icon: '🛡️', name: '擊殺充能', desc: '每擊毀 18 敵機自動回 1 護盾', maxStacks: 3 },
        { id: 'blast', icon: '🔥', name: '爆裂彈頭', desc: '敵機擊破產生範圍濺射爆炸', maxStacks: 3 },
        { id: 'wing_laser', icon: '🛸', name: '僚機超頻', desc: '立即獲得 1 僚機，僚機火力 +40%', maxStacks: 3 },
        { id: 'magnet_core', icon: '🧲', name: '永續磁場', desc: '永久小範圍吸寶，磁力時間 +50%', maxStacks: 2 },
        { id: 'overclock', icon: '⚙️', name: '射控超頻', desc: '全武器射速與雷射傷害 +15%', maxStacks: 3 },
        { id: 'bounty', icon: '💎', name: '賞金獵人', desc: '得分 +25%，道具掉落率提升', maxStacks: 3 },
        { id: 'armor_kit', icon: '❤️', name: '緊急整備', desc: '立即回復 1 生命與 1 EMP 炸彈', maxStacks: 3 }
    ];

    const PERK_SYNERGIES = [
        {
            id: 'crit_blast', icon: '⚡', name: '爆裂電漿',
            requires: ['crit', 'blast'],
            desc: '暴擊時額外引爆範圍電漿衝擊波'
        },
        {
            id: 'vampire_bounty', icon: '💠', name: '黃金壁壘',
            requires: ['vampire', 'bounty'],
            desc: '滿護盾時擊殺充能轉化為 +25 大招能量與加分'
        },
        {
            id: 'wing_overclock', icon: '🌪️', name: '聯動光陣',
            requires: ['wing_laser', 'overclock'],
            desc: '僚機升級為雙發穿透光束且傷害 +30%'
        },
        {
            id: 'magnet_armor', icon: '🔋', name: '磁能回收',
            requires: ['magnet_core', 'armor_kit'],
            desc: '拾取道具 +10 大招能量，每 3 個修復空護盾'
        }
    ];

    const ACHIEVEMENTS = [
        { id: 'first_boss', icon: '👑', name: '頭目獵手', desc: '擊敗第 1 隻關卡頭目' },
        { id: 'ufo_hunter', icon: '🛸', name: '黃金狙擊手', desc: '擊落 1 架黃金運輸機' },
        { id: 'combo_30', icon: '🔥', name: '連擊大師', desc: '單局達成 30 連擊' },
        { id: 'max_weapon', icon: '⚡', name: '光束主宰', desc: '將火力升至滿級 Lv.8' },
        { id: 'wave_10', icon: '🌌', name: '深空老兵', desc: '標準模式抵達第 10 波' },
        { id: 'perk_collector', icon: '🃏', name: '流派構築師', desc: '單局裝備 3 張強化卡' },
        { id: 'no_hit_boss', icon: '🛡️', name: '無傷王牌', desc: '無損血擊敗 1 隻頭目' },
        { id: 'boss_rush_clear', icon: '💀', name: '頭目連戰霸主', desc: 'Boss Rush 連續擊破 5 隻頭目' },
        { id: 'graze_master', icon: '✨', name: '擦彈舞者', desc: '單局達成 25 次擦彈蓄能' },
        { id: 'synergy_awakened', icon: '🌟', name: '流派覺醒', desc: '單局觸發 1 個強化流派協同' }
    ];

    const POWERUP_SPECS = {
        weapon: { label: '⚡', title: '火力升級！', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.5)' },
        shield: { label: '🛡️', title: '能量護盾！', color: '#22d3ee', glow: 'rgba(34, 211, 238, 0.5)' },
        bomb: { label: '💣', title: 'EMP 炸彈 +1', color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.5)' },
        life: { label: '❤️', title: '生命修復 +1', color: '#fb7185', glow: 'rgba(251, 113, 133, 0.5)' },
        wingman: { label: '🛸', title: '伴飛僚機部署！', color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.5)' },
        magnet: { label: '🧲', title: '磁力吸取啟動！', color: '#f472b6', glow: 'rgba(244, 114, 182, 0.5)' }
    };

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
        let remaining = damage;
        let shieldAbsorbed = 0;
        if (enemy.shieldHp && enemy.shieldHp > 0) {
            shieldAbsorbed = Math.min(enemy.shieldHp, remaining);
            enemy.shieldHp = Math.max(0, Number((enemy.shieldHp - shieldAbsorbed).toFixed(3)));
            remaining = Math.max(0, remaining - shieldAbsorbed);
        }
        if (remaining > 0) {
            enemy.hp -= remaining;
        }
        return { shieldAbsorbed, hullDamage: remaining, shieldBroken: shieldAbsorbed > 0 && enemy.shieldHp <= 0 };
    }

    function evaluateAchievements(runStats, unlockedSet = new Set()) {
        const newlyUnlocked = [];
        const checks = {
            first_boss: (runStats.bossesDefeated || 0) >= 1,
            ufo_hunter: (runStats.ufoKills || 0) >= 1,
            combo_30: (runStats.maxCombo || 0) >= 30,
            max_weapon: (runStats.maxWeaponLevel || 1) >= MAX_WEAPON_LEVEL,
            wave_10: runStats.mode === 'standard' && (runStats.wave || 1) >= 10,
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

    function initBrowserGame() {
        const canvas = document.getElementById('gameCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = GAME_WIDTH;
        canvas.height = GAME_HEIGHT;

        const startScreen = document.getElementById('start-screen');
        const overlayTitle = document.getElementById('overlay-title');
        const overlaySummary = document.getElementById('overlay-summary');
        const overlayStats = document.getElementById('overlay-stats');
        const perkScreen = document.getElementById('perk-screen');
        const perkCardsEl = document.getElementById('perk-cards');
        const perkSubtitleEl = document.getElementById('perk-subtitle');
        const trophyScreen = document.getElementById('trophy-screen');
        const trophyListEl = document.getElementById('trophy-list');
        const trophyMetaEl = document.getElementById('trophy-meta');
        const trophyBtn = document.getElementById('trophy-button');
        const closeTrophyBtn = document.getElementById('close-trophy-button');
        const startBtn = document.getElementById('start-button');
        const pauseBtn = document.getElementById('pause-button');
        const bombBtn = document.getElementById('bomb-button');
        const ultBtn = document.getElementById('ult-button');
        const ultTouchBtn = document.getElementById('ult-touch-button');
        const fingerOffsetBtn = document.getElementById('finger-offset-toggle');
        const hapticsBtn = document.getElementById('haptics-toggle');
        const bombCountEl = document.getElementById('bomb-count');
        const fireButton = document.getElementById('fire-button');
        const scoreEl = document.getElementById('score-display');
        const highScoreEl = document.getElementById('high-score-display');
        const waveEl = document.getElementById('wave-display');
        const weaponEl = document.getElementById('weapon-display');
        const livesEl = document.getElementById('lives-display');

        // Lightweight synthesized SFX extending toolAudio for v2.1/v2.2 feedback
        const shooterFx = (() => {
            let audioCtx = null;
            let outGain = null;
            const activeVoices = new Set();
            let lastGrazeAt = 0;

            function isAudioAllowed() {
                if (typeof document !== 'undefined' && document.hidden) return false;
                const soundCheckbox = document.getElementById('soundEnabled');
                return !soundCheckbox || soundCheckbox.checked;
            }

            function ensureCtx() {
                if (!isAudioAllowed()) return null;
                try {
                    const AudioCtor = window.AudioContext || window.webkitAudioContext;
                    if (!AudioCtor) return null;
                    if (!audioCtx) {
                        audioCtx = new AudioCtor();
                        outGain = audioCtx.createGain();
                        outGain.gain.value = 0.14;
                        outGain.connect(audioCtx.destination);
                    }
                    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
                    return audioCtx.state === 'running' ? audioCtx : null;
                } catch {
                    return null;
                }
            }

            function sweep(fStart, fEnd, delay, duration, type = 'sine', gainPeak = 0.65) {
                const c = ensureCtx();
                if (!c || !outGain) return;
                try {
                    const start = c.currentTime + delay;
                    const osc = c.createOscillator();
                    const env = c.createGain();
                    osc.type = type;
                    osc.frequency.setValueAtTime(fStart, start);
                    osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), start + duration);
                    env.gain.setValueAtTime(0.001, start);
                    env.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
                    env.gain.exponentialRampToValueAtTime(0.001, start + duration);
                    osc.connect(env);
                    env.connect(outGain);
                    activeVoices.add(osc);
                    osc.onended = () => {
                        activeVoices.delete(osc);
                        osc.disconnect();
                        env.disconnect();
                    };
                    osc.start(start);
                    osc.stop(start + duration + 0.02);
                } catch { /* Ignore unsupported audio */ }
            }

            function stopAll() {
                for (const v of activeVoices) {
                    try { v.stop(); } catch { /* Already stopped */ }
                }
                activeVoices.clear();
            }

            document.addEventListener('visibilitychange', () => {
                if (document.hidden) stopAll();
            });
            window.addEventListener('pagehide', stopAll);

            return {
                unlock: ensureCtx,
                stop: stopAll,
                shieldBreak() {
                    sweep(1320, 320, 0, 0.16, 'triangle', 0.7);
                    sweep(920, 210, 0.04, 0.18, 'sawtooth', 0.35);
                },
                ufoAlert() {
                    sweep(640, 920, 0, 0.11, 'sine', 0.5);
                    sweep(920, 640, 0.12, 0.11, 'sine', 0.5);
                    sweep(640, 980, 0.24, 0.13, 'sine', 0.5);
                },
                laserCharge() {
                    sweep(210, 740, 0, 0.45, 'sawtooth', 0.35);
                },
                graze() {
                    const now = performance.now();
                    if (now - lastGrazeAt < 65) return;
                    lastGrazeAt = now;
                    sweep(1950, 2550, 0, 0.045, 'sine', 0.38);
                },
                ultimate() {
                    sweep(220, 660, 0, 0.28, 'sawtooth', 0.55);
                    sweep(330, 880, 0.06, 0.32, 'triangle', 0.6);
                    sweep(440, 1180, 0.14, 0.34, 'sine', 0.65);
                },
                synergy() {
                    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
                        sweep(freq, freq * 1.02, i * 0.08, 0.22, 'triangle', 0.55);
                    });
                },
                fever() {
                    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
                        sweep(freq, freq * 1.03, i * 0.06, 0.18, 'sine', 0.5);
                    });
                }
            };
        })();

        let fingerOffsetEnabled = window.toolStorage?.get(FINGER_OFFSET_KEY) !== 'false';
        let hapticsEnabled = window.toolStorage?.get(HAPTICS_KEY) !== 'false';
        let lastHapticGrazeAt = 0;

        function triggerHaptic(pattern, isGraze = false) {
            if (!hapticsEnabled) return;
            if (isGraze) {
                const now = performance.now();
                if (now - lastHapticGrazeAt < 90) return;
                lastHapticGrazeAt = now;
            }
            try {
                if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(pattern);
                }
            } catch { /* Ignore unsupported vibration */ }
        }

        function updateToggleButtons() {
            if (fingerOffsetBtn) {
                fingerOffsetBtn.setAttribute('aria-pressed', String(fingerOffsetEnabled));
                fingerOffsetBtn.classList.toggle('is-active', fingerOffsetEnabled);
                fingerOffsetBtn.textContent = `👆 防遮指：${fingerOffsetEnabled ? '開' : '關'}`;
            }
            if (hapticsBtn) {
                hapticsBtn.setAttribute('aria-pressed', String(hapticsEnabled));
                hapticsBtn.classList.toggle('is-active', hapticsEnabled);
                hapticsBtn.textContent = `📳 震動：${hapticsEnabled ? '開' : '關'}`;
            }
        }

        if (fingerOffsetBtn) {
            fingerOffsetBtn.addEventListener('click', () => {
                fingerOffsetEnabled = !fingerOffsetEnabled;
                window.toolStorage?.set(FINGER_OFFSET_KEY, String(fingerOffsetEnabled));
                updateToggleButtons();
            });
        }
        if (hapticsBtn) {
            hapticsBtn.addEventListener('click', () => {
                hapticsEnabled = !hapticsEnabled;
                window.toolStorage?.set(HAPTICS_KEY, String(hapticsEnabled));
                updateToggleButtons();
                if (hapticsEnabled) triggerHaptic(18);
            });
        }

        const stars = Array.from({ length: 85 }, (_, idx) => {
            const layer = idx % 3;
            return {
                x: Math.random() * GAME_WIDTH,
                y: Math.random() * GAME_HEIGHT,
                size: layer === 2 ? 2.4 : layer === 1 ? 1.6 : 1.1,
                speed: layer === 2 ? 125 : layer === 1 ? 65 : 28,
                alpha: layer === 2 ? 0.9 : layer === 1 ? 0.55 : 0.3
            };
        });

        let highScore = Number(window.toolStorage?.get(HIGH_SCORE_KEY)) || 0;
        let bestWave = Number(window.toolStorage?.get(BEST_WAVE_KEY)) || 1;
        let bossRushBestStage = Number(window.toolStorage?.get(BOSS_RUSH_BEST_STAGE_KEY)) || 0;
        let bossRushBestTimeMs = Number(window.toolStorage?.get(BOSS_RUSH_BEST_TIME_KEY)) || 0;
        if (!Number.isFinite(highScore) || highScore < 0) highScore = 0;
        if (!Number.isFinite(bestWave) || bestWave < 1) bestWave = 1;
        if (!Number.isFinite(bossRushBestStage) || bossRushBestStage < 0) bossRushBestStage = 0;
        if (!Number.isFinite(bossRushBestTimeMs) || bossRushBestTimeMs < 0) bossRushBestTimeMs = 0;

        const savedShip = window.toolStorage?.get(SELECTED_SHIP_KEY);
        let selectedShipId = SHIP_SPECS[savedShip] ? savedShip : 'falcon';
        const savedMode = window.toolStorage?.get(SELECTED_MODE_KEY);
        let selectedMode = savedMode === 'boss_rush' ? 'boss_rush' : 'standard';

        const savedAchRaw = window.toolStorage?.getJSON(ACHIEVEMENTS_KEY);
        const unlockedAchievements = new Set(Array.isArray(savedAchRaw) ? savedAchRaw : []);

        const state = {
            shipId: selectedShipId,
            mode: selectedMode,
            score: 0,
            lives: getShipSpec(selectedShipId).lives,
            shield: getShipSpec(selectedShipId).shield,
            bombs: getShipSpec(selectedShipId).bombs,
            wingmen: 0,
            magnetTimer: 0,
            weaponLevel: 1,
            maxWeaponLevel: 1,
            wave: 1,
            waveKills: 0,
            totalKills: 0,
            vampireCounter: 0,
            pickupCount: 0,
            ultEnergy: 0,
            ultimateTimer: 0,
            ultimateActive: null,
            ultimatesUsed: 0,
            grazeCount: 0,
            feverGauge: 0,
            feverTimer: 0,
            feverCount: 0,
            synergyCount: 0,
            bossSpawned: false,
            bossesDefeated: 0,
            bossDamagedThisFight: false,
            noHitBoss: false,
            ufoKills: 0,
            perks: {},
            perkCount: 0,
            runElapsedMs: 0,
            bossRushCleared: false,
            combo: 0,
            maxCombo: 0,
            comboTimer: 0,
            invulnTimer: 0,
            isRunning: false,
            isPaused: false,
            isChoosingPerk: false,
            isGameOver: false,
            shakeTimer: 0,
            shakeIntensity: 0,
            bannerText: '',
            bannerSub: '',
            bannerTimer: 0,
            toastText: '',
            toastTimer: 0,
            fireCooldown: 0,
            spawnTimer: 0,
            ufoTimer: 22000
        };

        const player = {
            x: (GAME_WIDTH - 46) / 2,
            y: GAME_HEIGHT - 74,
            width: 46,
            height: 46,
            speed: getShipSpec(selectedShipId).speed,
            tilt: 0
        };

        const wingmanPos = [
            { x: player.x - 20, y: player.y + 18 },
            { x: player.x + player.width + 20, y: player.y + 18 }
        ];
        let wingmanCooldown = 0;
        let barrageCooldown = 0;
        let bullets = [];
        let activeBeams = new Map();
        let fadingBeams = [];
        let bossLasers = [];
        let laserSoundCooldown = 0;
        let homingCooldown = 0;
        let megaAim = null;
        let enemyBullets = [];
        let enemies = [];
        let powerUps = [];
        let particles = [];
        let rings = [];
        let floatingTexts = [];
        let keys = {};
        let fireLatched = false;
        let pointerActive = false;
        let pointerTarget = { x: player.x + player.width / 2, y: player.y + player.height / 2 };
        let lastFrameTime = performance.now();

        function formatDuration(ms) {
            if (!ms || ms <= 0) return '--';
            const totalSec = Math.floor(ms / 1000);
            const mins = Math.floor(totalSec / 60);
            const secs = totalSec % 60;
            const tenths = Math.floor((ms % 1000) / 100);
            return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}.${tenths}` : `${secs}.${tenths}s`;
        }

        function getCurrentWaveCfg() {
            return state.mode === 'boss_rush' ? getBossRushConfig(state.wave) : getWaveConfig(state.wave);
        }

        function checkRunAchievements() {
            const newly = evaluateAchievements(state, unlockedAchievements);
            if (newly.length > 0) {
                window.toolStorage?.set(ACHIEVEMENTS_KEY, JSON.stringify([...unlockedAchievements]));
                const first = newly[0];
                state.toastText = `🏆 成就解鎖：${first.icon} ${first.name}`;
                state.toastTimer = 3200;
                window.toolAudio?.win();
                updateTrophyBadge();
            }
        }

        function updateTrophyBadge() {
            if (trophyBtn) {
                trophyBtn.textContent = `🏆 圖鑑 (${unlockedAchievements.size}/${ACHIEVEMENTS.length})`;
            }
        }

        function renderTrophyScreen() {
            if (!trophyListEl || !trophyMetaEl) return;
            const rushRecord = bossRushBestTimeMs > 0
                ? `Boss Rush 5 連戰最快：${formatDuration(bossRushBestTimeMs)}`
                : bossRushBestStage > 0
                    ? `Boss Rush 最高擊破：${bossRushBestStage} 隻頭目`
                    : 'Boss Rush：尚未挑戰';
            trophyMetaEl.textContent = `標準最高第 ${bestWave} 波・${rushRecord}`;
            trophyListEl.innerHTML = '';
            for (const ach of ACHIEVEMENTS) {
                const unlocked = unlockedAchievements.has(ach.id);
                const item = document.createElement('div');
                item.className = `trophy-item${unlocked ? ' is-unlocked' : ''}`;
                const icon = document.createElement('span');
                icon.className = 'trophy-icon';
                icon.textContent = unlocked ? ach.icon : '🔒';
                const textWrap = document.createElement('div');
                const title = document.createElement('strong');
                title.textContent = ach.name;
                const desc = document.createElement('small');
                desc.textContent = ach.desc;
                textWrap.append(title, desc);
                item.append(icon, textWrap);
                trophyListEl.append(item);
            }
        }

        function openPerkDraft(reasonText) {
            const choices = rollPerkChoices(state.perks, 3);
            if (choices.length === 0 || !perkScreen || !perkCardsEl) {
                startNextWave();
                return;
            }
            state.isChoosingPerk = true;
            pointerActive = false;
            keys = {};
            enemyBullets = [];
            bossLasers = [];
            if (perkSubtitleEl) perkSubtitleEl.textContent = reasonText || '選擇 1 張本局永久強化卡，構築你的戰機流派！';
            perkCardsEl.innerHTML = '';
            for (const perk of choices) {
                const nextLv = (state.perks[perk.id] || 0) + 1;
                const potentialSynergy = findPotentialSynergy(state.perks, perk.id);
                const card = document.createElement('button');
                card.type = 'button';
                card.className = `perk-card${potentialSynergy ? ' is-synergy' : ''}`;
                const badge = document.createElement('span');
                badge.className = 'perk-icon';
                badge.textContent = perk.icon;
                const body = document.createElement('div');
                body.className = 'perk-body';
                const title = document.createElement('strong');
                title.textContent = `${perk.name} Lv.${nextLv}`;
                const desc = document.createElement('small');
                desc.textContent = perk.desc;
                body.append(title, desc);
                if (potentialSynergy) {
                    const synTag = document.createElement('span');
                    synTag.className = 'perk-synergy-tag';
                    synTag.textContent = `✨ 觸發協同：${potentialSynergy.icon} ${potentialSynergy.name}`;
                    body.append(synTag);
                }
                card.append(badge, body);
                card.addEventListener('click', () => {
                    const res = applyPerk(state, perk.id);
                    if (res.applied) {
                        state.perkCount += 1;
                        addFloatingText(player.x + player.width / 2, player.y - 14, res.text, '#fde047');
                        if (res.unlockedSynergies && res.unlockedSynergies.length > 0) {
                            const syn = res.unlockedSynergies[0];
                            state.toastText = `🌟 流派協同覺醒：${syn.icon} ${syn.name}！`;
                            state.toastTimer = 3600;
                            shooterFx.synergy();
                            triggerHaptic([20, 20, 35]);
                        } else {
                            window.toolAudio?.win();
                        }
                        checkRunAchievements();
                    }
                    state.isChoosingPerk = false;
                    perkScreen.hidden = true;
                    startNextWave();
                });
                perkCardsEl.append(card);
            }
            perkScreen.hidden = false;
            updateHud();
        }

        const modeButtons = [...document.querySelectorAll('.mode-option')];
        function selectMode(modeId) {
            selectedMode = modeId === 'boss_rush' ? 'boss_rush' : 'standard';
            state.mode = selectedMode;
            window.toolStorage?.set(SELECTED_MODE_KEY, selectedMode);
            for (const btn of modeButtons) {
                const active = btn.dataset.mode === selectedMode;
                btn.classList.toggle('is-selected', active);
                btn.setAttribute('aria-pressed', String(active));
            }
            if (!state.isRunning) {
                const spec = getShipSpec(selectedShipId);
                state.weaponLevel = selectedMode === 'boss_rush' ? 5 : 1;
                state.shield = selectedMode === 'boss_rush' ? Math.max(1, spec.shield) : spec.shield;
                state.bombs = selectedMode === 'boss_rush' ? Math.max(2, spec.bombs) : spec.bombs;
            }
            updateHud();
        }
        for (const btn of modeButtons) {
            btn.addEventListener('click', () => selectMode(btn.dataset.mode));
        }

        const shipButtons = [...document.querySelectorAll('.ship-option')];
        function selectShip(shipId) {
            if (!SHIP_SPECS[shipId]) return;
            selectedShipId = shipId;
            state.shipId = shipId;
            window.toolStorage?.set(SELECTED_SHIP_KEY, shipId);
            if (!state.isRunning) {
                const spec = getShipSpec(shipId);
                player.speed = spec.speed;
                state.lives = spec.lives;
                state.shield = selectedMode === 'boss_rush' ? Math.max(1, spec.shield) : spec.shield;
                state.bombs = selectedMode === 'boss_rush' ? Math.max(2, spec.bombs) : spec.bombs;
            }
            for (const btn of shipButtons) {
                const active = btn.dataset.ship === shipId;
                btn.classList.toggle('is-selected', active);
                btn.setAttribute('aria-pressed', String(active));
            }
            updateHud();
        }
        for (const btn of shipButtons) {
            btn.addEventListener('click', () => selectShip(btn.dataset.ship));
        }

        if (trophyBtn && trophyScreen && closeTrophyBtn) {
            trophyBtn.addEventListener('click', () => {
                renderTrophyScreen();
                trophyScreen.hidden = false;
                if (state.isRunning && !state.isPaused && !state.isChoosingPerk) togglePause();
            });
            closeTrophyBtn.addEventListener('click', () => {
                trophyScreen.hidden = true;
            });
        }

        function updateHud() {
            scoreEl.innerHTML = `分數 <strong>${state.score.toLocaleString('zh-TW')}</strong>`;
            highScoreEl.innerHTML = `最高 <strong>${highScore.toLocaleString('zh-TW')}</strong>`;
            waveEl.innerHTML = state.mode === 'boss_rush'
                ? `頭目 <strong>#${state.wave}</strong>`
                : `波次 <strong>${state.wave}</strong>`;
            const badges = [];
            if (state.shield > 0) badges.push(`🛡️${state.shield > 1 ? '×' + state.shield : ''}`);
            if (state.wingmen > 0) badges.push(`🛸×${state.wingmen}`);
            if (state.magnetTimer > 0) badges.push(`🧲${Math.ceil(state.magnetTimer / 1000)}s`);
            if (state.perkCount > 0) badges.push(`🃏×${state.perkCount}`);
            const extra = badges.length > 0 ? ` ${badges.join(' ')}` : '';
            weaponEl.innerHTML = `火力 <strong>Lv.${state.weaponLevel}${extra}</strong>`;
            const hearts = state.lives > 0 ? '❤️'.repeat(state.lives) : '💀';
            livesEl.innerHTML = `生命 <strong>${hearts}</strong>`;
            bombCountEl.textContent = String(state.bombs);
            const controlsLocked = !state.isRunning || state.isPaused || state.isChoosingPerk || state.isGameOver;
            bombBtn.disabled = controlsLocked || state.bombs <= 0;

            const ultSpec = getShipSpec(state.shipId).ultimate;
            const ultReady = !controlsLocked && state.ultEnergy >= MAX_ULT_ENERGY && state.ultimateTimer <= 0;
            const pct = Math.min(100, Math.floor((state.ultEnergy / MAX_ULT_ENERGY) * 100));
            const ultLabel = state.ultimateTimer > 0
                ? `${ultSpec.icon} ${ultSpec.name} ${(state.ultimateTimer / 1000).toFixed(1)}s`
                : ultReady
                    ? `${ultSpec.icon} 施放：${ultSpec.name}！`
                    : `${ultSpec.icon} 大招 (${pct}%)`;
            for (const btn of [ultBtn, ultTouchBtn]) {
                if (!btn) continue;
                btn.textContent = ultLabel;
                btn.disabled = !ultReady;
                btn.classList.toggle('is-ready', ultReady);
                btn.classList.toggle('is-active', state.ultimateTimer > 0);
            }
        }

        function setBanner(text, sub = '', duration = 2000) {
            state.bannerText = text;
            state.bannerSub = sub;
            state.bannerTimer = duration;
        }

        function addShake(intensity, durationMs = 220) {
            state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
            state.shakeTimer = Math.max(state.shakeTimer, durationMs);
        }

        function spawnParticles(x, y, color, count = 14, speedScale = 1) {
            for (let i = 0; i < count; i++) {
                const angle = Math.random() * Math.PI * 2;
                const speed = (55 + Math.random() * 195) * speedScale;
                particles.push({
                    x, y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    life: 320 + Math.random() * 340,
                    maxLife: 660,
                    size: 2 + Math.random() * 3.5,
                    color
                });
            }
        }

        function spawnRing(x, y, maxRadius, color, duration = 360) {
            rings.push({ x, y, radius: 8, maxRadius, color, life: duration, maxLife: duration });
        }

        function addFloatingText(x, y, text, color = '#f8fafc') {
            floatingTexts.push({ x, y, text, color, life: 950, maxLife: 950 });
        }

        let pendingEnemies = [];

        function queuePowerUpDrop(x, y, type) {
            powerUps.push({
                x: Math.max(16, Math.min(GAME_WIDTH - 46, x - 15)),
                y: Math.max(16, y - 15),
                width: 30,
                height: 30,
                vy: 105,
                type,
                phase: Math.random() * Math.PI * 2
            });
        }

        function triggerUltimate() {
            if (!state.isRunning || state.isPaused || state.isChoosingPerk || state.isGameOver) return;
            const res = activateUltimate(state);
            if (!res.activated || !res.ultimate) return;
            const cx = player.x + player.width / 2;
            const cy = player.y + player.height / 2;
            const ultColor = res.ultimate.id === 'chrono' ? '#34d399' : res.ultimate.id === 'aegis' ? '#fbbf24' : '#38bdf8';
            spawnRing(cx, cy, 240, ultColor, 460);
            spawnParticles(cx, cy, ultColor, 26, 1.4);
            addShake(7, 240);
            shooterFx.ultimate();
            triggerHaptic([25, 20, 45]);
            barrageCooldown = 0;
            addFloatingText(cx, cy - 28, `${res.ultimate.icon} ${res.ultimate.name}啟動！`, ultColor);
            updateHud();
        }

        function triggerEmpBomb() {
            if (!state.isRunning || state.isPaused || state.isChoosingPerk || state.isGameOver || state.bombs <= 0) return;
            state.bombs -= 1;
            const cx = player.x + player.width / 2;
            const cy = player.y + player.height / 2;
            spawnRing(cx, cy, GAME_WIDTH * 0.9, '#fbbf24', 520);
            spawnParticles(cx, cy, '#fbbf24', 28, 1.5);
            addShake(11, 340);
            enemyBullets = [];
            bossLasers = [];
            window.toolAudio?.win();
            triggerHaptic([25, 20, 45]);

            const survivors = [];
            for (const enemy of enemies) {
                const dmg = enemy.type === 'boss' ? 18 : 99;
                applyDamageToEnemy(enemy, dmg);
                enemy.hitFlash = 140;
                if (enemy.hp <= 0) {
                    handleEnemyDestroyed(enemy);
                } else {
                    survivors.push(enemy);
                }
            }
            enemies = survivors.concat(pendingEnemies);
            pendingEnemies = [];
            addFloatingText(cx, cy - 30, '⚡ EMP 清屏！', '#fde047');
            updateHud();
        }

        function handleEnemyDestroyed(enemy) {
            const cx = enemy.x + enemy.width / 2;
            const cy = enemy.y + enemy.height / 2;
            state.combo += 1;
            state.totalKills += 1;
            state.maxCombo = Math.max(state.maxCombo, state.combo);
            state.comboTimer = getShipSpec(state.shipId).comboWindowMs;

            const isBoss = enemy.type === 'boss';
            const isUfo = enemy.type === 'ufo';
            const isHeavy = enemy.type === 'tank' || enemy.type === 'shielded' || isUfo;

            // Charge ultimate & fever gauge on kills
            if (state.ultimateTimer <= 0) {
                const energyGain = isBoss ? 25 : isHeavy ? 10 : 4;
                const prevEnergy = state.ultEnergy;
                state.ultEnergy = Math.min(MAX_ULT_ENERGY, state.ultEnergy + energyGain);
                if (prevEnergy < MAX_ULT_ENERGY && state.ultEnergy >= MAX_ULT_ENERGY) {
                    addFloatingText(player.x + player.width / 2, player.y - 26, '⚡ 大招就緒！(按 E 施放)', '#fde047');
                }
            }
            if (state.feverTimer <= 0) {
                const feverGain = isBoss ? 20 : isHeavy ? 6 : 3;
                state.feverGauge = Math.min(FEVER_MAX_GAUGE, state.feverGauge + feverGain);
                if (state.feverGauge >= FEVER_MAX_GAUGE) {
                    state.feverGauge = 0;
                    state.feverTimer = FEVER_DURATION_MS;
                    state.feverCount += 1;
                    shooterFx.fever();
                    addFloatingText(player.x + player.width / 2, player.y - 42, '🔥 FEVER 狂熱 x2！', '#f472b6');
                }
            }

            const bountyStacks = state.perks.bounty || 0;
            const feverActive = state.feverTimer > 0;
            const { points: rawPoints, multiplier } = calculateKillScore(enemy.points, state.combo - 1, feverActive);
            const points = Math.round(rawPoints * (1 + bountyStacks * 0.25));
            state.score += points;
            if (state.score > highScore) {
                highScore = state.score;
                window.toolStorage?.set(HIGH_SCORE_KEY, String(highScore));
            }

            // Vampire shield perk (+ vampire_bounty synergy overflow conversion)
            const vampStacks = state.perks.vampire || 0;
            if (vampStacks > 0) {
                state.vampireCounter += 1;
                const threshold = Math.max(8, 18 - (vampStacks - 1) * 4);
                if (state.vampireCounter >= threshold) {
                    state.vampireCounter = 0;
                    if (state.shield < 2) {
                        state.shield += 1;
                        addFloatingText(player.x + player.width / 2, player.y - 16, '🛡️ 擊殺充能！', '#22d3ee');
                    } else if (bountyStacks > 0) {
                        // Synergy: vampire_bounty converts overflow shield into ult energy + score
                        state.ultEnergy = Math.min(MAX_ULT_ENERGY, state.ultEnergy + 25);
                        state.score += 150;
                        addFloatingText(player.x + player.width / 2, player.y - 16, '💠 黃金壁壘 +25能量', '#fde047');
                    }
                }
            }

            // Blast perk: splash explosion damages nearby enemies
            const blastStacks = state.perks.blast || 0;
            if (blastStacks > 0 && enemy.type !== 'mini') {
                const blastRadius = 72 + blastStacks * 22;
                const blastDmg = 1.4 * blastStacks;
                spawnRing(cx, cy, blastRadius, '#fb923c', 260);
                for (const other of enemies) {
                    if (other === enemy || other.hp <= 0) continue;
                    const ox = other.x + other.width / 2;
                    const oy = other.y + other.height / 2;
                    if (Math.hypot(ox - cx, oy - cy) <= blastRadius) {
                        applyDamageToEnemy(other, blastDmg);
                        other.hitFlash = 80;
                    }
                }
            }

            spawnParticles(cx, cy, enemy.color, isBoss ? 48 : isUfo ? 30 : 16, isBoss ? 1.6 : 1);
            spawnParticles(cx, cy, enemy.accent, isBoss ? 24 : 8, isBoss ? 1.3 : 0.8);
            spawnRing(cx, cy, isBoss ? 150 : isUfo ? 80 : 42, enemy.accent, isBoss ? 520 : 280);

            if (isBoss) {
                bossLasers = [];
                state.bossesDefeated += 1;
                if (!state.bossDamagedThisFight) state.noHitBoss = true;
                if (state.mode === 'boss_rush') {
                    if (state.bossesDefeated > bossRushBestStage) {
                        bossRushBestStage = state.bossesDefeated;
                        window.toolStorage?.set(BOSS_RUSH_BEST_STAGE_KEY, String(bossRushBestStage));
                    }
                    if (state.bossesDefeated === BOSS_RUSH_CLEAR_TARGET && !state.bossRushCleared) {
                        state.bossRushCleared = true;
                        if (bossRushBestTimeMs === 0 || state.runElapsedMs < bossRushBestTimeMs) {
                            bossRushBestTimeMs = Math.round(state.runElapsedMs);
                            window.toolStorage?.set(BOSS_RUSH_BEST_TIME_KEY, String(bossRushBestTimeMs));
                        }
                        setBanner('🏆 BOSS RUSH 5 連戰制霸！', `耗時 ${formatDuration(state.runElapsedMs)}，繼續挑戰無盡頭目！`, 3000);
                    }
                }
                addShake(12, 420);
                window.toolAudio?.win();
                triggerHaptic([30, 30, 60]);
                addFloatingText(cx, cy - 10, `BOSS 擊破！+${points}`, '#fbbf24');
            } else if (isUfo) {
                state.ufoKills += 1;
                addShake(7, 240);
                window.toolAudio?.win();
                triggerHaptic([20, 20, 35]);
                addFloatingText(cx, cy - 8, `🛸 黃金運輸機擊破！+${points}`, '#fde047');
                queuePowerUpDrop(cx - 20, cy, state.weaponLevel < MAX_WEAPON_LEVEL ? 'weapon' : 'wingman');
                queuePowerUpDrop(cx + 20, cy, state.shield < 2 ? 'shield' : 'magnet');
            } else {
                const comboSuffix = multiplier > 1 ? ` (x${multiplier})` : '';
                addFloatingText(cx, cy, `+${points}${comboSuffix}`, feverActive ? '#f472b6' : (multiplier > 1 ? '#fde047' : '#f8fafc'));
            }

            // Splitter spawns 2 fast mini-drones upon destruction
            if (enemy.type === 'splitter') {
                const miniSpec = ENEMY_SPECS.mini;
                const cfg = getCurrentWaveCfg();
                for (const vx of [-115, 115]) {
                    pendingEnemies.push({
                        id: nextEnemyId++,
                        type: 'mini',
                        x: cx - miniSpec.width / 2,
                        originX: cx - miniSpec.width / 2,
                        y: cy - miniSpec.height / 2,
                        width: miniSpec.width,
                        height: miniSpec.height,
                        hp: Number((miniSpec.hp * cfg.enemyHpScale).toFixed(2)),
                        maxHp: Number((miniSpec.hp * cfg.enemyHpScale).toFixed(2)),
                        vx,
                        speed: miniSpec.speed * cfg.enemySpeedScale,
                        points: miniSpec.points,
                        color: miniSpec.color,
                        accent: miniSpec.accent,
                        dropChance: miniSpec.dropChance,
                        shootTimer: Infinity,
                        shootInterval: Infinity,
                        phase: Math.random() * Math.PI * 2,
                        hitFlash: 0
                    });
                }
            }

            const effectiveDropChance = Math.min(1, enemy.dropChance + bountyStacks * 0.08);
            if (!isUfo && Math.random() < effectiveDropChance) {
                queuePowerUpDrop(cx, cy, choosePowerUpType(state));
            }

            checkRunAchievements();

            if (!isUfo) {
                state.waveKills += 1;
                const cfg = getCurrentWaveCfg();
                if ((cfg.isBossWave && isBoss) || (!cfg.isBossWave && state.waveKills >= cfg.enemiesToClear)) {
                    advanceWave();
                }
            }
        }

        function startNextWave() {
            state.wave += 1;
            state.waveKills = 0;
            state.bossSpawned = false;
            state.bossDamagedThisFight = false;
            if (state.mode === 'standard' && state.wave > bestWave) {
                bestWave = state.wave;
                window.toolStorage?.set(BEST_WAVE_KEY, String(bestWave));
            }
            checkRunAchievements();
            const nextCfg = getCurrentWaveCfg();
            if (nextCfg.isBossWave) {
                const bName = nextCfg.bossPattern.name;
                const label = state.mode === 'boss_rush'
                    ? `💀 BOSS #${state.wave}・${bName}`
                    : `⚠️ WAVE ${state.wave}・${bName}來襲！`;
                setBanner(label, '留心紅線預警雷射與多型態彈幕！', 2600);
                window.toolAudio?.start();
            } else {
                setBanner(`WAVE ${state.wave}`, '敵軍編隊加速逼近！', 1800);
            }
            updateHud();
        }

        function advanceWave() {
            const completedWave = state.wave;
            const shouldDraftPerk = state.mode === 'boss_rush'
                || completedWave === 3
                || completedWave % 5 === 0;
            if (shouldDraftPerk) {
                const reason = state.mode === 'boss_rush'
                    ? `擊破頭目 #${completedWave}！挑 1 張強化卡迎戰下一位頭目`
                    : `突破第 ${completedWave} 波！挑 1 張本局永久強化卡`;
                openPerkDraft(reason);
                return;
            }
            startNextWave();
        }

        let nextEnemyId = 1;

        function spawnBonusUfo() {
            const spec = ENEMY_SPECS.ufo;
            const cfg = getCurrentWaveCfg();
            const fromLeft = Math.random() < 0.5;
            const scaledHp = Number((spec.hp * Math.max(1, cfg.enemyHpScale * 0.85)).toFixed(1));
            enemies.push({
                id: nextEnemyId++,
                type: 'ufo',
                x: fromLeft ? -spec.width - 10 : GAME_WIDTH + 10,
                originX: 0,
                y: 66 + Math.random() * 52,
                width: spec.width,
                height: spec.height,
                hp: scaledHp,
                maxHp: scaledHp,
                vx: fromLeft ? spec.speed : -spec.speed,
                speed: 0,
                points: spec.points + state.wave * 25,
                color: spec.color,
                accent: spec.accent,
                dropChance: spec.dropChance,
                shootTimer: Infinity,
                shootInterval: Infinity,
                phase: 0,
                hitFlash: 0
            });
            shooterFx.ufoAlert();
            addFloatingText(GAME_WIDTH / 2, 92, '🛸 黃金運輸機出現！快擊落！', '#fde047');
        }

        function spawnEnemy(cfg) {
            if (cfg.isBossWave) {
                if (!state.bossSpawned) {
                    const spec = ENEMY_SPECS.boss;
                    const pattern = cfg.bossPattern || getBossPattern(cfg.bossOrder || 1);
                    state.bossDamagedThisFight = false;
                    enemies.push({
                        id: nextEnemyId++,
                        type: 'boss',
                        pattern: pattern.id,
                        bossName: pattern.name,
                        x: (GAME_WIDTH - spec.width) / 2,
                        y: -spec.height - 10,
                        targetY: 54,
                        width: spec.width,
                        height: spec.height,
                        hp: cfg.bossHp,
                        maxHp: cfg.bossHp,
                        speed: spec.speed * cfg.bossSpeedScale,
                        dir: 1,
                        points: spec.points + state.wave * 25,
                        color: pattern.color,
                        accent: pattern.accent,
                        dropChance: spec.dropChance,
                        shootTimer: 1100,
                        shootInterval: Math.max(680, spec.shootInterval - state.wave * 20),
                        laserTimer: pattern.laserIntervalMs,
                        laserInterval: pattern.laserIntervalMs,
                        laserCount: pattern.laserCount,
                        spiralAngle: 0,
                        enragedAnnounced: false,
                        phase: 0,
                        hitFlash: 0
                    });
                    state.bossSpawned = true;
                    return;
                }
                if (enemies.length >= cfg.maxEnemies) return;
            }

            if (enemies.length >= cfg.maxEnemies) return;
            const pool = cfg.isBossWave ? ['scout', 'zigzag'] : cfg.allowedTypes;
            const type = pool[Math.floor(Math.random() * pool.length)];
            const spec = ENEMY_SPECS[type];
            const margin = 24;
            const x = margin + Math.random() * (GAME_WIDTH - spec.width - margin * 2);
            const scaledHp = Number((spec.hp * cfg.enemyHpScale).toFixed(2));
            const scaledShield = spec.shieldHp ? Number((spec.shieldHp * cfg.enemyHpScale).toFixed(2)) : 0;
            enemies.push({
                id: nextEnemyId++,
                type,
                x,
                originX: x,
                y: -spec.height - 8,
                width: spec.width,
                height: spec.height,
                hp: scaledHp,
                maxHp: scaledHp,
                shieldHp: scaledShield,
                maxShieldHp: scaledShield,
                speed: spec.speed * cfg.enemySpeedScale * (0.9 + Math.random() * 0.25),
                points: spec.points,
                color: spec.color,
                accent: spec.accent,
                dropChance: spec.dropChance,
                shootTimer: spec.shootInterval ? 650 + Math.random() * 700 : Infinity,
                shootInterval: spec.shootInterval || Infinity,
                phase: Math.random() * Math.PI * 2,
                hitFlash: 0
            });
        }

        function fireBossLaser(boss) {
            const count = boss.hp < boss.maxHp * 0.5 ? Math.min(2, (boss.laserCount || 1) + 1) : (boss.laserCount || 1);
            const offsets = count === 1 ? [0] : [-44, 44];
            const bx = boss.x + boss.width / 2;
            const by = boss.y + boss.height - 6;
            for (const ox of offsets) {
                bossLasers.push({
                    bossId: boss.id,
                    ox,
                    x: bx + ox,
                    y: by,
                    width: 24,
                    phase: 'charge',
                    timer: 1100,
                    maxCharge: 1100,
                    fireDuration: 720,
                    locked: false
                });
            }
            shooterFx.laserCharge();
        }

        function fireEnemyWeapon(enemy) {
            const cx = enemy.x + enemy.width / 2;
            const cy = enemy.y + enemy.height;
            const px = player.x + player.width / 2;
            const py = player.y + player.height / 2;

            if (enemy.type === 'boss') {
                const enraged = enemy.hp < enemy.maxHp * 0.5;
                if (enemy.pattern === 'spiral') {
                    const arms = enraged ? 8 : 6;
                    enemy.spiralAngle = (enemy.spiralAngle || 0) + 0.34;
                    const speed = enraged ? 235 : 205;
                    for (let i = 0; i < arms; i++) {
                        const angle = enemy.spiralAngle + (i * Math.PI * 2) / arms;
                        enemyBullets.push({
                            x: cx - 5, y: cy - 12, width: 10, height: 10,
                            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                            color: '#a78bfa'
                        });
                    }
                    return;
                }
                if (enemy.pattern === 'summoner') {
                    const baseAngle = Math.atan2(py - cy, px - cx);
                    const spread = enraged ? [-0.3, -0.1, 0.1, 0.3] : [-0.16, 0.16];
                    for (const off of spread) {
                        enemyBullets.push({
                            x: cx - 5, y: cy - 8, width: 10, height: 10,
                            vx: Math.cos(baseAngle + off) * 265, vy: Math.sin(baseAngle + off) * 265,
                            color: '#f472b6'
                        });
                    }
                    if (enemies.length < 5) {
                        const miniSpec = ENEMY_SPECS.mini;
                        const cfg = getCurrentWaveCfg();
                        for (const side of [-48, 48]) {
                            pendingEnemies.push({
                                id: nextEnemyId++,
                                type: 'mini',
                                x: cx + side - miniSpec.width / 2,
                                originX: cx + side - miniSpec.width / 2,
                                y: cy - 10,
                                width: miniSpec.width,
                                height: miniSpec.height,
                                hp: Number((miniSpec.hp * cfg.enemyHpScale).toFixed(2)),
                                maxHp: Number((miniSpec.hp * cfg.enemyHpScale).toFixed(2)),
                                vx: side * 1.1,
                                speed: miniSpec.speed * 0.9,
                                points: miniSpec.points,
                                color: '#f472b6',
                                accent: '#fbcfe8',
                                dropChance: 0.08,
                                shootTimer: Infinity,
                                shootInterval: Infinity,
                                phase: 0,
                                hitFlash: 0
                            });
                        }
                    }
                    return;
                }
                // Default 'fan' pattern
                const volley = enraged ? 5 : 3;
                const spread = 0.22;
                const baseAngle = Math.atan2(py - cy, px - cx);
                for (let i = 0; i < volley; i++) {
                    const offset = (i - (volley - 1) / 2) * spread;
                    const angle = baseAngle + offset;
                    const speed = 250;
                    enemyBullets.push({
                        x: cx - 5, y: cy - 8, width: 10, height: 10,
                        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                        color: '#fb7185'
                    });
                }
                return;
            }

            if (enemy.type === 'striker') {
                const angle = Math.atan2(py - cy, px - cx);
                const speed = 275;
                enemyBullets.push({
                    x: cx - 4, y: cy - 4, width: 8, height: 8,
                    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                    color: '#2dd4bf'
                });
                return;
            }

            if (enemy.type === 'shielded') {
                for (const ox of [-12, 12]) {
                    enemyBullets.push({
                        x: cx + ox - 4, y: cy - 4, width: 8, height: 8,
                        vx: 0, vy: 255, color: '#60a5fa'
                    });
                }
                return;
            }

            if (enemy.type === 'tank') {
                for (const vx of [-70, 0, 70]) {
                    enemyBullets.push({
                        x: cx - 4, y: cy - 4, width: 8, height: 8,
                        vx, vy: 220, color: '#c084fc'
                    });
                }
            }
        }

        function updateStars(dtSec) {
            const starSpeedScale = state.ultimateActive === 'chrono' && state.ultimateTimer > 0
                ? 0.4
                : (state.isRunning && !state.isPaused ? 1.35 : 0.55);
            for (const star of stars) {
                star.y += star.speed * dtSec * starSpeedScale;
                if (star.y > GAME_HEIGHT) {
                    star.y = -4;
                    star.x = Math.random() * GAME_WIDTH;
                }
            }
        }

        function update(dtMs) {
            const dtSec = dtMs / 1000;
            updateStars(dtSec);

            if (state.toastTimer > 0) state.toastTimer = Math.max(0, state.toastTimer - dtMs);
            if (!state.isRunning || state.isPaused || state.isChoosingPerk || state.isGameOver) return;

            state.runElapsedMs += dtMs;
            if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dtMs);
            if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dtMs);
            if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dtMs);
            if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dtMs);
            if (state.feverTimer > 0) state.feverTimer = Math.max(0, state.feverTimer - dtMs);
            if (state.ultimateTimer > 0) {
                state.ultimateTimer = Math.max(0, state.ultimateTimer - dtMs);
                if (state.ultimateTimer === 0) state.ultimateActive = null;
            }
            if (state.comboTimer > 0) {
                const comboDecay = state.feverTimer > 0 ? dtMs * 0.5 : dtMs;
                state.comboTimer = Math.max(0, state.comboTimer - comboDecay);
                if (state.comboTimer === 0) state.combo = 0;
            }

            // Passive ultimate charge trickle during boss fights
            if (state.ultimateTimer <= 0 && enemies.some(e => e.type === 'boss')) {
                state.ultEnergy = Math.min(MAX_ULT_ENERGY, state.ultEnergy + 1.5 * dtSec);
            }

            const isBarrage = state.ultimateTimer > 0 && state.ultimateActive === 'barrage';
            const isChrono = state.ultimateTimer > 0 && state.ultimateActive === 'chrono';
            const isAegis = state.ultimateTimer > 0 && state.ultimateActive === 'aegis';
            const enemyTimeScale = isChrono ? 0.35 : 1;
            const enemyDtMs = dtMs * enemyTimeScale;
            const enemyDtSec = dtSec * enemyTimeScale;

            const shipSpec = getShipSpec(state.shipId);
            const overclockStacks = state.perks.overclock || 0;
            const critChance = Math.min(0.6, (state.perks.crit || 0) * 0.2);
            const blastStacks = state.perks.blast || 0;
            const wingStacks = state.perks.wing_laser || 0;
            const magnetCoreStacks = state.perks.magnet_core || 0;
            const armorKitStacks = state.perks.armor_kit || 0;
            const hasCritBlastSynergy = critChance > 0 && blastStacks > 0;
            const hasWingOverclockSynergy = wingStacks > 0 && overclockStacks > 0;
            const hasMagnetArmorSynergy = magnetCoreStacks > 0 && armorKitStacks > 0;

            const fireRateMult = shipSpec.fireRateScale
                * Math.max(0.55, 1 - overclockStacks * 0.13)
                * (isBarrage ? 0.62 : 1);
            const dpsMult = shipSpec.dpsScale
                * (1 + overclockStacks * 0.15)
                * (1 + critChance)
                * (isBarrage ? 1.45 : 1);

            // Player movement (keyboard + pointer)
            let dx = 0;
            let dy = 0;
            if (keys.ArrowLeft || keys.KeyA) dx -= 1;
            if (keys.ArrowRight || keys.KeyD) dx += 1;
            if (keys.ArrowUp || keys.KeyW) dy -= 1;
            if (keys.ArrowDown || keys.KeyS) dy += 1;
            const moveSpeed = player.speed * (isChrono ? 1.15 : 1);

            if (dx !== 0 || dy !== 0) {
                const len = Math.hypot(dx, dy);
                player.x += (dx / len) * moveSpeed * dtSec;
                player.y += (dy / len) * moveSpeed * dtSec;
                player.tilt += ((dx * 0.24) - player.tilt) * Math.min(1, dtSec * 14);
            } else if (pointerActive) {
                const desiredX = pointerTarget.x - player.width / 2;
                const desiredY = pointerTarget.y - player.height / 2;
                const diffX = desiredX - player.x;
                const diffY = desiredY - player.y;
                const step = Math.min(1, dtSec * 16);
                player.x += diffX * step;
                player.y += diffY * step;
                const targetTilt = Math.max(-0.26, Math.min(0.26, diffX * 0.01));
                player.tilt += (targetTilt - player.tilt) * Math.min(1, dtSec * 14);
            } else {
                player.tilt *= Math.max(0, 1 - dtSec * 12);
            }

            const clamped = clampPlayerPosition(player.x, player.y, player.width, player.height);
            player.x = clamped.x;
            player.y = clamped.y;

            const playerCx = player.x + player.width / 2;
            const playerCy = player.y + player.height / 2;

            // Smooth spring follow for wingman drones
            const wingmanFollow = Math.min(1, dtSec * 11);
            const wingOffsets = [-42, 42];
            for (let i = 0; i < MAX_WINGMEN; i++) {
                const targetX = playerCx + wingOffsets[i];
                const targetY = playerCy + 10;
                wingmanPos[i].x += (targetX - wingmanPos[i].x) * wingmanFollow;
                wingmanPos[i].y += (targetY - wingmanPos[i].y) * wingmanFollow;
            }

            // Player shooting
            state.fireCooldown = Math.max(0, state.fireCooldown - dtMs);
            laserSoundCooldown = Math.max(0, laserSoundCooldown - dtMs);
            homingCooldown = Math.max(0, homingCooldown - dtMs);
            wingmanCooldown = Math.max(0, wingmanCooldown - dtMs);
            barrageCooldown = Math.max(0, barrageCooldown - dtMs);
            const wantsToFire = Boolean(keys.Space || fireLatched || pointerActive || isBarrage);
            const widthBonus = isBarrage ? 4 : 0;
            const beamChannels = (wantsToFire && state.weaponLevel >= 4)
                ? (state.weaponLevel >= 8
                    ? [{ key: 'mega', ox: 0, width: 18 + widthBonus, color: isBarrage ? '#fbbf24' : '#22d3ee', aura: isBarrage ? 'rgba(251, 191, 36, 0.42)' : 'rgba(192, 132, 252, 0.36)', dps: 40 * dpsMult, maxHit: 4, homing: true }]
                    : state.weaponLevel === 4
                        ? [{ key: 'center', ox: 0, width: 8 + widthBonus, color: isBarrage ? '#fbbf24' : '#22d3ee', aura: 'rgba(34, 211, 238, 0.28)', dps: 22 * dpsMult, maxHit: 3, homing: false }]
                        : [
                            { key: 'left', ox: -11, width: 7 + widthBonus, color: isBarrage ? '#fbbf24' : '#38bdf8', aura: 'rgba(56, 189, 248, 0.28)', dps: 17 * dpsMult, maxHit: 3, homing: false },
                            { key: 'right', ox: 11, width: 7 + widthBonus, color: isBarrage ? '#fbbf24' : '#38bdf8', aura: 'rgba(56, 189, 248, 0.28)', dps: 17 * dpsMult, maxHit: 3, homing: false }
                        ])
                : [];
            const activeKeys = new Set(beamChannels.map(ch => ch.key));

            // Detach any beam channels that stopped firing so they flow cleanly off-screen
            for (const [key, beam] of activeBeams.entries()) {
                if (!activeKeys.has(key)) {
                    beam.alive = false;
                    beam.target = null;
                    fadingBeams.push(beam);
                    activeBeams.delete(key);
                }
            }

            // Move and extend active continuous laser ribbons anchored to the ship muzzle
            const laserSpeed = 1120;
            const muzzleY = player.y - 6;
            for (const ch of beamChannels) {
                let beam = activeBeams.get(ch.key);
                if (!beam) {
                    beam = { points: [], width: ch.width, color: ch.color, aura: ch.aura, dps: ch.dps, maxHit: ch.maxHit, homing: ch.homing, alive: true, target: null };
                    activeBeams.set(ch.key, beam);
                }
                beam.width = ch.width;
                beam.color = ch.color;
                beam.aura = ch.aura;
                beam.dps = ch.dps;
                beam.maxHit = ch.maxHit;
                beam.homing = ch.homing;
                beam.alive = true;

                const mx = playerCx + ch.ox;
                if (ch.homing) {
                    const target = findNearestEnemyTarget(mx, muzzleY, enemies);
                    beam.target = target;
                    if (target) {
                        if (!megaAim) megaAim = { x: target.x, y: target.y };
                        else {
                            const lerp = Math.min(1, dtSec * 14);
                            megaAim.x += (target.x - megaAim.x) * lerp;
                            megaAim.y += (target.y - megaAim.y) * lerp;
                        }
                        beam.points = computeHomingBeamPoints(mx, muzzleY, megaAim, 20);
                    } else {
                        megaAim = null;
                        beam.points = computeHomingBeamPoints(mx, muzzleY, null, 12);
                    }
                } else {
                    beam.target = null;
                    for (const pt of beam.points) {
                        pt.y -= laserSpeed * dtSec;
                    }
                    beam.points.unshift({ x: mx, y: muzzleY });
                    while (beam.points.length > 2 && beam.points[beam.points.length - 2].y < -40) {
                        beam.points.pop();
                    }
                    if (beam.points.length > 320) beam.points.pop();
                }
            }
            if (!activeKeys.has('mega')) megaAim = null;
            if (beamChannels.length > 0 && laserSoundCooldown <= 0) {
                window.toolAudio?.shoot();
                laserSoundCooldown = 120;
            }

            // Advance detached/fading laser ribbons off the top of the screen
            fadingBeams = fadingBeams.filter(beam => {
                for (const pt of beam.points) {
                    pt.y -= laserSpeed * dtSec;
                }
                while (beam.points.length > 2 && beam.points[beam.points.length - 2].y < -40) {
                    beam.points.pop();
                }
                return beam.points.length >= 2 && beam.points[0].y > -40;
            });

            // Falcon Ultimate (barrage): continuous twin golden homing missiles
            if (isBarrage && barrageCooldown <= 0) {
                const topY = player.y - 6;
                bullets.push(
                    { x: playerCx - 26, y: topY + 6, width: 8, height: 16, vx: -175, vy: -540, damage: 2.2, pierce: 0, kind: 'homing', color: '#fbbf24', maxTurnRate: HOMING_MAX_TURN_RATE * 1.35, trail: [] },
                    { x: playerCx + 18, y: topY + 6, width: 8, height: 16, vx: 175, vy: -540, damage: 2.2, pierce: 0, kind: 'homing', color: '#fbbf24', maxTurnRate: HOMING_MAX_TURN_RATE * 1.35, trail: [] }
                );
                barrageCooldown = 220;
            }

            // Discrete bolts (Lv.1-3) and homing bolts (Lv.6-8)
            if (wantsToFire && state.weaponLevel < 4 && state.fireCooldown <= 0) {
                bullets.push(...buildPlayerBullets(player, state.weaponLevel));
                window.toolAudio?.shoot();
                state.fireCooldown = Math.round((state.weaponLevel === 3 ? 135 : 150) * fireRateMult);
            } else if (wantsToFire && state.weaponLevel >= 6 && homingCooldown <= 0) {
                const topY = player.y - 8;
                if (state.weaponLevel === 6) {
                    bullets.push({ x: playerCx - 4, y: topY - 4, width: 8, height: 16, vx: 0, vy: -520, damage: 1.6, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] });
                } else {
                    bullets.push(
                        { x: playerCx - 22, y: topY + 4, width: 8, height: 16, vx: -135, vy: -520, damage: 1.5, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] },
                        { x: playerCx + 14, y: topY + 4, width: 8, height: 16, vx: 135, vy: -520, damage: 1.5, pierce: 0, kind: 'homing', color: '#c084fc', maxTurnRate: HOMING_MAX_TURN_RATE, trail: [] }
                    );
                }
                homingCooldown = Math.round(160 * fireRateMult);
            }

            // Wingman drone synchronized support fire (+ wing_overclock synergy dual piercing bolts)
            if (wantsToFire && state.wingmen > 0 && wingmanCooldown <= 0) {
                const wingDmg = 0.9 * (1 + wingStacks * 0.4) * (hasWingOverclockSynergy ? 1.3 : 1);
                const wingColor = hasWingOverclockSynergy ? '#fde047' : (wingStacks > 0 ? '#38bdf8' : '#a78bfa');
                for (let i = 0; i < state.wingmen; i++) {
                    const wm = wingmanPos[i];
                    if (hasWingOverclockSynergy) {
                        for (const ox of [-5, 5]) {
                            bullets.push({
                                x: wm.x + ox - 2.5, y: wm.y - 16, width: 6, height: 22,
                                vx: ox * 5, vy: -880, damage: wingDmg, pierce: 2, kind: 'bolt', color: wingColor, hitIds: new Set()
                            });
                        }
                    } else {
                        bullets.push({
                            x: wm.x - 2.5, y: wm.y - 14, width: wingStacks > 0 ? 6 : 5, height: wingStacks > 0 ? 20 : 14,
                            vx: 0, vy: wingStacks > 0 ? -820 : -680, damage: wingDmg, pierce: wingStacks > 0 ? 1 : 0, kind: 'bolt', color: wingColor, hitIds: new Set()
                        });
                    }
                }
                wingmanCooldown = Math.round(300 * fireRateMult * Math.max(0.6, 1 - wingStacks * 0.14));
            }

            // Update player bullets
            bullets = bullets.filter(b => {
                if (b.kind === 'homing') {
                    steerHomingBullet(b, enemies, dtSec);
                    b.trail.push({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
                    if (b.trail.length > 7) b.trail.shift();
                }
                b.x += b.vx * dtSec;
                b.y += b.vy * dtSec;
                return b.y + b.height > -20 && b.y < GAME_HEIGHT + 20 && b.x > -30 && b.x < GAME_WIDTH + 30;
            });

            // Update enemy bullets (slowed during Chrono ultimate)
            enemyBullets = enemyBullets.filter(b => {
                b.x += b.vx * enemyDtSec;
                b.y += b.vy * enemyDtSec;
                return b.y < GAME_HEIGHT + 20 && b.y > -20 && b.x > -20 && b.x < GAME_WIDTH + 20;
            });

            // Spawn enemies & periodic Bonus UFO
            const waveCfg = getCurrentWaveCfg();
            state.spawnTimer -= enemyDtMs;
            if (state.spawnTimer <= 0) {
                spawnEnemy(waveCfg);
                state.spawnTimer = waveCfg.spawnIntervalMs * (0.75 + Math.random() * 0.45);
            }
            if (state.mode === 'standard' && state.wave >= 2) {
                state.ufoTimer -= dtMs;
                if (state.ufoTimer <= 0 && !enemies.some(e => e.type === 'ufo')) {
                    spawnBonusUfo();
                    state.ufoTimer = 24000 + Math.random() * 10000;
                }
            }

            // Update enemies (slowed during Chrono ultimate)
            const keptEnemies = [];
            for (const e of enemies) {
                if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dtMs);
                e.phase += enemyDtSec * 3.2;

                if (e.type === 'boss') {
                    if (!e.enragedAnnounced && e.hp < e.maxHp * 0.5 && e.hp > 0) {
                        e.enragedAnnounced = true;
                        spawnRing(e.x + e.width / 2, e.y + e.height / 2, 130, '#fb7185', 420);
                        addShake(6, 220);
                        setBanner(`⚠️ ${e.bossName || 'BOSS'} 進入暴走階段！`, '彈幕密度與雷射數量強化！', 1900);
                        shooterFx.laserCharge();
                    }
                    if (e.y < e.targetY) {
                        e.y += 95 * enemyDtSec;
                    } else {
                        e.x += e.dir * e.speed * enemyDtSec;
                        if (e.x <= 24) { e.x = 24; e.dir = 1; }
                        if (e.x + e.width >= GAME_WIDTH - 24) { e.x = GAME_WIDTH - 24 - e.width; e.dir = -1; }
                        if (Number.isFinite(e.laserTimer)) {
                            e.laserTimer -= enemyDtMs;
                            if (e.laserTimer <= 0) {
                                fireBossLaser(e);
                                e.laserTimer = Math.max(2900, e.laserInterval - state.wave * 40);
                            }
                        }
                    }
                } else if (e.type === 'ufo') {
                    e.x += e.vx * enemyDtSec;
                    e.y += Math.sin(e.phase * 1.3) * 18 * enemyDtSec;
                    if (e.x > -e.width - 30 && e.x < GAME_WIDTH + 30) keptEnemies.push(e);
                    continue;
                } else if (e.type === 'mini') {
                    e.x += (e.vx || 0) * enemyDtSec;
                    e.vx = (e.vx || 0) * Math.max(0, 1 - enemyDtSec * 2.4);
                    e.y += e.speed * enemyDtSec;
                    e.x = Math.max(8, Math.min(GAME_WIDTH - e.width - 8, e.x));
                } else if (e.type === 'zigzag') {
                    e.y += e.speed * enemyDtSec;
                    e.x = e.originX + Math.sin(e.phase) * 70;
                    e.x = Math.max(12, Math.min(GAME_WIDTH - e.width - 12, e.x));
                } else {
                    e.y += e.speed * enemyDtSec;
                }

                if (Number.isFinite(e.shootTimer) && e.y > 16 && e.y < GAME_HEIGHT * 0.72) {
                    e.shootTimer -= enemyDtMs;
                    if (e.shootTimer <= 0) {
                        fireEnemyWeapon(e);
                        e.shootTimer = e.shootInterval;
                    }
                }

                if (e.y < GAME_HEIGHT + 50) keptEnemies.push(e);
            }
            enemies = keptEnemies;

            // Update Boss red-line warning / firing lasers (slowed during Chrono)
            bossLasers = bossLasers.filter(laser => {
                const owner = enemies.find(e => e.id === laser.bossId);
                if (!owner) return false;
                laser.y = owner.y + owner.height - 6;
                laser.timer -= enemyDtMs;
                if (laser.phase === 'charge') {
                    // Track boss position during first half of charge, then lock X so player can dodge fairly
                    if (laser.timer > laser.maxCharge * 0.45) {
                        laser.x = owner.x + owner.width / 2 + laser.ox;
                    } else {
                        laser.locked = true;
                    }
                    if (laser.timer <= 0) {
                        laser.phase = 'fire';
                        laser.timer = laser.fireDuration;
                        addShake(4, 160);
                        window.toolAudio?.damage();
                    }
                    return true;
                }
                return laser.timer > 0;
            });

            // Update power-ups (with magnet pull when active or permanent magnet_core perk)
            const magnetActive = state.magnetTimer > 0 || magnetCoreStacks > 0;
            const pullRadius = state.magnetTimer > 0
                ? MAGNET_PULL_RADIUS + magnetCoreStacks * 80
                : 155 + magnetCoreStacks * 55;
            powerUps = powerUps.filter(p => {
                p.y += p.vy * dtSec;
                p.phase += dtSec * 5;
                applyMagnetPull(p, playerCx, playerCy, dtSec, magnetActive, pullRadius);
                return p.y < GAME_HEIGHT + 30;
            });

            // Collisions: player bullets vs enemies
            const bulletsUsed = new Set();
            const deadEnemies = new Set();
            for (let bi = 0; bi < bullets.length; bi++) {
                const bullet = bullets[bi];
                for (let ei = 0; ei < enemies.length; ei++) {
                    if (deadEnemies.has(ei)) continue;
                    const enemy = enemies[ei];
                    if (bullet.hitIds && bullet.hitIds.has(enemy.id)) continue;
                    if (checkAABBCollision(bullet, enemy)) {
                        const isCrit = critChance > 0 && Math.random() < critChance;
                        const dmg = isCrit ? bullet.damage * 2 : bullet.damage;
                        const hitRes = applyDamageToEnemy(enemy, dmg);
                        enemy.hitFlash = 90;
                        if (hitRes.shieldBroken) {
                            shooterFx.shieldBreak();
                            spawnRing(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 46, '#38bdf8', 240);
                        }
                        if (particles.length < 180) {
                            const sparkColor = hitRes.shieldAbsorbed > 0 ? '#38bdf8' : isCrit ? '#fde047' : (bullet.color || '#7dd3fc');
                            spawnParticles(bullet.x + bullet.width / 2, bullet.y, sparkColor, bullet.kind === 'laser' ? 1 : 4, 0.45);
                        }
                        if (isCrit) {
                            if (enemy.hp > 0) addFloatingText(enemy.x + enemy.width / 2, enemy.y, 'CRIT!', '#fde047');
                            // Synergy: crit_blast triggers plasma shockwave on critical hits
                            if (hasCritBlastSynergy) {
                                const ex = enemy.x + enemy.width / 2;
                                const ey = enemy.y + enemy.height / 2;
                                spawnRing(ex, ey, 68, '#fde047', 220);
                                for (const other of enemies) {
                                    if (other === enemy || other.hp <= 0) continue;
                                    const ox = other.x + other.width / 2;
                                    const oy = other.y + other.height / 2;
                                    if (Math.hypot(ox - ex, oy - ey) <= 68) {
                                        applyDamageToEnemy(other, 1.8);
                                        other.hitFlash = 70;
                                    }
                                }
                            }
                        }
                        if (enemy.hp <= 0) {
                            deadEnemies.add(ei);
                            window.toolAudio?.hit();
                            handleEnemyDestroyed(enemy);
                        } else {
                            window.toolAudio?.tick();
                        }
                        if (bullet.pierce > 0) {
                            bullet.pierce -= 1;
                            if (bullet.hitIds) bullet.hitIds.add(enemy.id);
                        } else {
                            bulletsUsed.add(bi);
                            break;
                        }
                    }
                }
            }
            if (bulletsUsed.size > 0) bullets = bullets.filter((_, idx) => !bulletsUsed.has(idx));

            // Collisions: continuous laser ribbons vs enemies
            const allBeams = [...activeBeams.values(), ...fadingBeams];
            for (const beam of allBeams) {
                if (beam.points.length < 2) continue;
                const halfW = beam.width * 0.5 + 3;
                const hitThisBeam = new Set();
                for (let pi = 0; pi < beam.points.length - 1; pi++) {
                    const p1 = beam.points[pi];
                    const p2 = beam.points[pi + 1];
                    const segBox = {
                        x: Math.min(p1.x, p2.x) - halfW,
                        y: Math.min(p1.y, p2.y),
                        width: Math.abs(p2.x - p1.x) + halfW * 2,
                        height: Math.max(1, Math.abs(p2.y - p1.y))
                    };
                    for (let ei = 0; ei < enemies.length; ei++) {
                        if (deadEnemies.has(ei) || hitThisBeam.has(ei)) continue;
                        if (hitThisBeam.size >= (beam.maxHit || 3)) break;
                        const enemy = enemies[ei];
                        if (checkAABBCollision(segBox, enemy)) {
                            hitThisBeam.add(ei);
                            const hitRes = applyDamageToEnemy(enemy, beam.dps * dtSec);
                            enemy.hitFlash = 65;
                            if (hitRes.shieldBroken) {
                                shooterFx.shieldBreak();
                                spawnRing(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 46, '#38bdf8', 240);
                            }
                            if (particles.length < 150 && Math.random() < 0.45) {
                                const hitX = Math.max(enemy.x, Math.min(enemy.x + enemy.width, (p1.x + p2.x) * 0.5));
                                const hitY = enemy.y + enemy.height * 0.7;
                                spawnParticles(hitX, hitY, hitRes.shieldAbsorbed > 0 ? '#38bdf8' : beam.color, 1, 0.45);
                            }
                            if (enemy.hp <= 0) {
                                deadEnemies.add(ei);
                                window.toolAudio?.hit();
                                handleEnemyDestroyed(enemy);
                            }
                        }
                    }
                }
            }

            // Sweep any enemies killed by blast/crit_blast splash damage
            for (let ei = 0; ei < enemies.length; ei++) {
                if (!deadEnemies.has(ei) && enemies[ei].hp <= 0) {
                    deadEnemies.add(ei);
                    window.toolAudio?.hit();
                    handleEnemyDestroyed(enemies[ei]);
                }
            }

            if (deadEnemies.size > 0) enemies = enemies.filter((_, idx) => !deadEnemies.has(idx));
            if (pendingEnemies.length > 0) {
                enemies.push(...pendingEnemies);
                pendingEnemies = [];
            }

            // Player hitbox (tight inner core) & graze detection zone
            const playerHitbox = {
                x: player.x + 11,
                y: player.y + 11,
                width: player.width - 22,
                height: player.height - 20
            };
            const grazeBox = {
                x: playerHitbox.x - GRAZE_PADDING,
                y: playerHitbox.y - GRAZE_PADDING,
                width: playerHitbox.width + GRAZE_PADDING * 2,
                height: playerHitbox.height + GRAZE_PADDING * 2
            };

            // Collisions: Boss active lasers vs player (blocked by Titan Aegis)
            for (const laser of bossLasers) {
                if (laser.phase !== 'fire') continue;
                const beamBox = { x: laser.x - laser.width / 2, y: laser.y, width: laser.width, height: GAME_HEIGHT - laser.y };
                if (checkAABBCollision(playerHitbox, beamBox)) {
                    if (isAegis) {
                        if (particles.length < 180) spawnParticles(playerCx, playerCy - 18, '#fbbf24', 2, 0.9);
                    } else {
                        handlePlayerDamage();
                    }
                }
            }

            // Collisions: power-ups vs player (+ magnet_armor synergy)
            powerUps = powerUps.filter(p => {
                if (checkAABBCollision(player, p)) {
                    const result = applyPowerUp(state, p.type);
                    state.pickupCount += 1;
                    state.maxWeaponLevel = Math.max(state.maxWeaponLevel, state.weaponLevel);
                    state.score += result.bonusScore;
                    if (hasMagnetArmorSynergy) {
                        if (state.ultimateTimer <= 0) {
                            state.ultEnergy = Math.min(MAX_ULT_ENERGY, state.ultEnergy + 10);
                        }
                        if (state.pickupCount % 3 === 0 && state.shield === 0) {
                            state.shield = 1;
                            addFloatingText(playerCx, player.y - 26, '🔋 磁能修復護盾！', '#38bdf8');
                        }
                    }
                    if (state.score > highScore) {
                        highScore = state.score;
                        window.toolStorage?.set(HIGH_SCORE_KEY, String(highScore));
                    }
                    window.toolAudio?.flip();
                    spawnRing(p.x + p.width / 2, p.y + p.height / 2, 46, POWERUP_SPECS[p.type].color, 300);
                    addFloatingText(playerCx, player.y - 10, result.text, POWERUP_SPECS[p.type].color);
                    checkRunAchievements();
                    return false;
                }
                return true;
            });

            // Collisions: enemy bullets vs Titan Aegis / player / Graze zone
            enemyBullets = enemyBullets.filter(b => {
                const bx = b.x + b.width / 2;
                const by = b.y + b.height / 2;
                if (isAegis && Math.hypot(bx - playerCx, by - playerCy) <= 56) {
                    bullets.push(reflectEnemyBullet(b, playerCx, playerCy));
                    spawnParticles(bx, by, '#fbbf24', 5, 0.7);
                    shooterFx.graze();
                    return false;
                }
                if (checkAABBCollision(playerHitbox, b)) {
                    handlePlayerDamage();
                    return false;
                }
                if (!b.grazed && state.invulnTimer <= 0 && checkAABBCollision(grazeBox, b)) {
                    b.grazed = true;
                    const gRes = applyGraze(state);
                    if (state.score > highScore) {
                        highScore = state.score;
                        window.toolStorage?.set(HIGH_SCORE_KEY, String(highScore));
                    }
                    spawnParticles(bx, by, '#fde047', 4, 0.6);
                    shooterFx.graze();
                    triggerHaptic(8, true);
                    if (gRes.feverTriggered) {
                        shooterFx.fever();
                        spawnRing(playerCx, playerCy, 120, '#f472b6', 380);
                        addFloatingText(playerCx, player.y - 30, '🔥 FEVER 狂熱 x2！', '#f472b6');
                    } else if (state.grazeCount % 3 === 1) {
                        addFloatingText(playerCx, player.y - 16, `✨ 擦彈 +${gRes.bonusScore}`, '#fde047');
                    }
                    checkRunAchievements();
                }
                return true;
            });

            // Collisions: enemies vs player
            enemies = enemies.filter(e => {
                if (checkAABBCollision(playerHitbox, e)) {
                    if (!isAegis) handlePlayerDamage();
                    if (e.type !== 'boss') {
                        spawnParticles(e.x + e.width / 2, e.y + e.height / 2, e.color, 12, 0.9);
                        return false;
                    }
                }
                return true;
            });

            // Particles, rings & floating texts
            particles = particles.filter(p => {
                p.x += p.vx * dtSec;
                p.y += p.vy * dtSec;
                p.vx *= 0.96;
                p.vy *= 0.96;
                p.life -= dtMs;
                return p.life > 0;
            });

            rings = rings.filter(r => {
                r.life -= dtMs;
                const progress = 1 - r.life / r.maxLife;
                r.radius = 8 + (r.maxRadius - 8) * progress;
                return r.life > 0;
            });

            floatingTexts = floatingTexts.filter(t => {
                t.y -= 36 * dtSec;
                t.life -= dtMs;
                return t.life > 0;
            });

            updateHud();
        }

        function handlePlayerDamage() {
            const outcome = applyPlayerHit(state);
            if (!outcome.damaged) return;
            if (enemies.some(e => e.type === 'boss')) {
                state.bossDamagedThisFight = true;
            }
            const cx = player.x + player.width / 2;
            const cy = player.y + player.height / 2;
            if (outcome.shieldBroken) {
                shooterFx.shieldBreak();
                triggerHaptic([18, 25, 18]);
                spawnRing(cx, cy, 64, '#22d3ee', 320);
                addShake(5, 180);
                addFloatingText(cx, cy - 16, '護盾抵擋！', '#22d3ee');
            } else {
                window.toolAudio?.damage();
                triggerHaptic(45);
                spawnParticles(cx, cy, '#fb7185', 22, 1.2);
                spawnRing(cx, cy, 72, '#fb7185', 360);
                addShake(9, 280);
                addFloatingText(cx, cy - 16, '機體受損！', '#fb7185');
            }
            if (outcome.gameOver) endGame();
        }

        function drawBackground() {
            const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
            grad.addColorStop(0, '#050816');
            grad.addColorStop(0.55, '#0b1228');
            grad.addColorStop(1, '#111b3a');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

            // Subtle nebula glow
            const nebula = ctx.createRadialGradient(GAME_WIDTH * 0.75, GAME_HEIGHT * 0.25, 20, GAME_WIDTH * 0.75, GAME_HEIGHT * 0.25, 260);
            nebula.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
            nebula.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = nebula;
            ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

            for (const star of stars) {
                ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha})`;
                ctx.fillRect(star.x, star.y, star.size, star.size);
            }
        }

        function drawPlayerShip(now) {
            if (state.invulnTimer > 0 && Math.floor(state.invulnTimer / 80) % 2 === 0) return;

            const cx = player.x + player.width / 2;
            const cy = player.y + player.height / 2;
            const spec = getShipSpec(state.shipId);

            // Magnet field aura when active
            if (state.magnetTimer > 0) {
                ctx.save();
                ctx.strokeStyle = 'rgba(244, 114, 182, 0.55)';
                ctx.lineWidth = 2;
                ctx.setLineDash([7, 7]);
                ctx.lineDashOffset = -(now * 0.06);
                ctx.beginPath();
                ctx.arc(cx, cy, 44 + Math.sin(now * 0.01) * 3, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Flanking wingman drones
            for (let i = 0; i < state.wingmen; i++) {
                const wm = wingmanPos[i];
                const bob = Math.sin(now * 0.008 + i * Math.PI) * 3;
                ctx.save();
                ctx.translate(wm.x, wm.y + bob);
                // Drone thruster
                ctx.fillStyle = '#c4b5fd';
                ctx.beginPath();
                ctx.moveTo(-3, 7);
                ctx.lineTo(0, 13 + Math.sin(now * 0.04 + i) * 2.5);
                ctx.lineTo(3, 7);
                ctx.fill();
                // Hexagonal drone hull
                ctx.fillStyle = '#7c3aed';
                ctx.beginPath();
                ctx.moveTo(0, -10);
                ctx.lineTo(9, -2);
                ctx.lineTo(7, 8);
                ctx.lineTo(-7, 8);
                ctx.lineTo(-9, -2);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#e0e7ff';
                ctx.beginPath();
                ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(player.tilt);

            // Animated thruster flames
            const flameLen = 11 + Math.sin(now * 0.04) * 4;
            ctx.fillStyle = spec.flameColor;
            ctx.beginPath();
            ctx.moveTo(-10, 16);
            ctx.lineTo(-5, 16 + flameLen);
            ctx.lineTo(-1, 16);
            ctx.moveTo(1, 16);
            ctx.lineTo(5, 16 + flameLen);
            ctx.lineTo(10, 16);
            ctx.fill();

            if (spec.id === 'lightning') {
                // Sleek forward-swept high-speed interceptor
                ctx.fillStyle = spec.wingColor;
                ctx.beginPath();
                ctx.moveTo(0, -18);
                ctx.lineTo(24, 4);
                ctx.lineTo(15, 16);
                ctx.lineTo(6, 10);
                ctx.lineTo(-6, 10);
                ctx.lineTo(-15, 16);
                ctx.lineTo(-24, 4);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = spec.bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -25);
                ctx.lineTo(7, 12);
                ctx.lineTo(0, 18);
                ctx.lineTo(-7, 12);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = spec.cockpitColor;
                ctx.beginPath();
                ctx.ellipse(0, -6, 3.2, 9, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (spec.id === 'titan') {
                // Broad twin-hull heavy armored gunship
                ctx.fillStyle = spec.wingColor;
                ctx.beginPath();
                ctx.moveTo(-18, -12);
                ctx.lineTo(18, -12);
                ctx.lineTo(25, 12);
                ctx.lineTo(14, 18);
                ctx.lineTo(-14, 18);
                ctx.lineTo(-25, 12);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = spec.bodyColor;
                ctx.beginPath();
                ctx.roundRect(-13, -18, 26, 34, 6);
                ctx.fill();
                ctx.fillStyle = spec.wingColor;
                ctx.fillRect(-19, -15, 5, 22);
                ctx.fillRect(14, -15, 5, 22);

                ctx.fillStyle = spec.cockpitColor;
                ctx.beginPath();
                ctx.roundRect(-6, -10, 12, 12, 4);
                ctx.fill();
            } else {
                // Falcon: classic swept-wing starfighter
                ctx.fillStyle = spec.wingColor;
                ctx.beginPath();
                ctx.moveTo(0, -14);
                ctx.lineTo(23, 14);
                ctx.lineTo(10, 16);
                ctx.lineTo(-10, 16);
                ctx.lineTo(-23, 14);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = spec.bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -23);
                ctx.lineTo(9, 10);
                ctx.lineTo(5, 18);
                ctx.lineTo(-5, 18);
                ctx.lineTo(-9, 10);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = spec.cockpitColor;
                ctx.beginPath();
                ctx.ellipse(0, -4, 4, 8, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();

            // Falcon Overdrive aura when barrage ultimate is active
            if (state.ultimateTimer > 0 && state.ultimateActive === 'barrage') {
                ctx.save();
                ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(cx, cy, 35 + Math.sin(now * 0.03) * 4, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Titan Aegis hexagonal reflection barrier
            if (state.ultimateTimer > 0 && state.ultimateActive === 'aegis') {
                const hexR = 54 + Math.sin(now * 0.018) * 2.5;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(now * 0.0012);
                ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 3;
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = (i * Math.PI) / 3;
                    const hx = Math.cos(a) * hexR;
                    const hy = Math.sin(a) * hexR;
                    if (i === 0) ctx.moveTo(hx, hy);
                    else ctx.lineTo(hx, hy);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }

            // Shield ring
            if (state.shield > 0) {
                const pulse = 30 + Math.sin(now * 0.008) * 2.5;
                ctx.save();
                ctx.strokeStyle = state.shield > 1 ? '#fde047' : '#22d3ee';
                ctx.lineWidth = state.shield > 1 ? 3 : 2;
                ctx.beginPath();
                ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Subtle inner core hitbox dot when enemy bullets are on screen (helps precise grazing)
            if (state.isRunning && enemyBullets.length > 0) {
                ctx.save();
                ctx.fillStyle = state.feverTimer > 0 ? '#f472b6' : '#fb7185';
                ctx.beginPath();
                ctx.arc(cx, cy + 1, 4.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(cx, cy + 1, 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        function drawEnemyShip(e, now) {
            const cx = e.x + e.width / 2;
            const cy = e.y + e.height / 2;
            const fill = e.hitFlash > 0 ? '#ffffff' : e.color;
            const accent = e.hitFlash > 0 ? '#ffffff' : e.accent;

            ctx.save();
            ctx.translate(cx, cy);

            if (e.type === 'boss') {
                // Dreadnought wings
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(-72, -16);
                ctx.lineTo(-42, -38);
                ctx.lineTo(42, -38);
                ctx.lineTo(72, -16);
                ctx.lineTo(56, 26);
                ctx.lineTo(24, 40);
                ctx.lineTo(-24, 40);
                ctx.lineTo(-56, 26);
                ctx.closePath();
                ctx.fill();

                // Armor core & cannons
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(-34, -20, 68, 36);
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(0, -2, 13, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillRect(-52, 20, 12, 18);
                ctx.fillRect(40, 20, 12, 18);
            } else if (e.type === 'ufo') {
                // Golden Bonus UFO saucer
                ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
                ctx.beginPath();
                ctx.ellipse(0, 0, 34, 17, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.ellipse(0, 2, 28, 10, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.ellipse(0, -5, 14, 8, 0, Math.PI, Math.PI * 2);
                ctx.fill();
                // Blinking rim lights
                const blink = Math.floor(now / 140) % 2 === 0;
                ctx.fillStyle = blink ? '#ffffff' : '#fde047';
                for (const lx of [-18, -6, 6, 18]) {
                    ctx.beginPath();
                    ctx.arc(lx, 3, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (e.type === 'shielded') {
                // Heavy armored blue cruiser
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.roundRect(-22, -18, 44, 34, 8);
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.fillRect(-12, -8, 24, 14);
                ctx.fillRect(-16, 14, 7, 8);
                ctx.fillRect(9, 14, 7, 8);
                // Glowing cyan front energy barrier if shieldHp > 0
                if (e.shieldHp > 0) {
                    ctx.strokeStyle = '#38bdf8';
                    ctx.lineWidth = 3.5;
                    ctx.beginPath();
                    ctx.arc(0, 2, 28, 0.12 * Math.PI, 0.88 * Math.PI);
                    ctx.stroke();
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
                    ctx.lineWidth = 8;
                    ctx.stroke();
                }
            } else if (e.type === 'splitter') {
                // Emerald diamond twin-core ship
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(0, 19);
                ctx.lineTo(20, 0);
                ctx.lineTo(10, -18);
                ctx.lineTo(-10, -18);
                ctx.lineTo(-20, 0);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(-6, -2, 4, 0, Math.PI * 2);
                ctx.arc(6, -2, 4, 0, Math.PI * 2);
                ctx.fill();
            } else if (e.type === 'mini') {
                // Fast split mini-drone
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(0, 11);
                ctx.lineTo(10, -9);
                ctx.lineTo(-10, -9);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(0, -1, 3, 0, Math.PI * 2);
                ctx.fill();
            } else if (e.type === 'tank') {
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.roundRect(-26, -20, 52, 36, 8);
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.fillRect(-14, -10, 28, 16);
                ctx.fillRect(-20, 14, 10, 8);
                ctx.fillRect(10, 14, 10, 8);
            } else if (e.type === 'striker') {
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(0, 19);
                ctx.lineTo(19, -8);
                ctx.lineTo(8, -18);
                ctx.lineTo(-8, -18);
                ctx.lineTo(-19, -8);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(0, 0, 5, 0, Math.PI * 2);
                ctx.fill();
            } else if (e.type === 'zigzag') {
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(0, 18);
                ctx.lineTo(20, -14);
                ctx.lineTo(0, -4);
                ctx.lineTo(-20, -14);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.fillRect(-4, -8, 8, 14);
            } else {
                // Scout dart
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(0, 17);
                ctx.lineTo(16, -15);
                ctx.lineTo(0, -9);
                ctx.lineTo(-16, -15);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(0, -1, 4, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.restore();

            // Shield bar for shielded cruisers
            if (e.type !== 'boss' && e.maxShieldHp > 0 && e.shieldHp > 0) {
                const barW = e.width;
                const ratio = Math.max(0, e.shieldHp / e.maxShieldHp);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                ctx.fillRect(e.x, e.y - 13, barW, 3.5);
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(e.x, e.y - 13, barW * ratio, 3.5);
            }

            // Mini HP bar for damaged multi-HP enemies
            if (e.type !== 'boss' && e.maxHp > 1 && e.hp < e.maxHp) {
                const barW = e.width;
                const ratio = Math.max(0, e.hp / e.maxHp);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                ctx.fillRect(e.x, e.y - 8, barW, 4);
                ctx.fillStyle = e.type === 'ufo' ? '#fbbf24' : '#fb7185';
                ctx.fillRect(e.x, e.y - 8, barW * ratio, 4);
            }
        }

        function drawBossLasers(now) {
            for (const laser of bossLasers) {
                ctx.save();
                if (laser.phase === 'charge') {
                    const progress = 1 - Math.max(0, laser.timer / laser.maxCharge);
                    const flash = Math.sin(now * 0.045) > 0;
                    // Pulsing red warning line
                    ctx.strokeStyle = laser.locked
                        ? (flash ? 'rgba(248, 113, 113, 0.95)' : 'rgba(239, 68, 68, 0.45)')
                        : 'rgba(248, 113, 113, 0.65)';
                    ctx.lineWidth = laser.locked ? 3 : 2;
                    ctx.setLineDash([10, 8]);
                    ctx.lineDashOffset = -(now * 0.08);
                    ctx.beginPath();
                    ctx.moveTo(laser.x, laser.y);
                    ctx.lineTo(laser.x, GAME_HEIGHT);
                    ctx.stroke();

                    // Faint danger zone preview when locked
                    if (laser.locked) {
                        ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
                        ctx.fillRect(laser.x - laser.width / 2, laser.y, laser.width, GAME_HEIGHT - laser.y);
                    }

                    // Charging orb at Boss cannon
                    const orbR = 6 + progress * 12;
                    ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
                    ctx.beginPath();
                    ctx.arc(laser.x, laser.y, orbR + 5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#fef2f2';
                    ctx.beginPath();
                    ctx.arc(laser.x, laser.y, Math.max(3, orbR * 0.55), 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    // Active scorching crimson beam
                    const pulse = 1 + Math.sin(now * 0.06) * 0.12;
                    const w = laser.width * pulse;
                    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
                    ctx.fillRect(laser.x - (w + 14) / 2, laser.y, w + 14, GAME_HEIGHT - laser.y);
                    ctx.fillStyle = '#ef4444';
                    ctx.fillRect(laser.x - w / 2, laser.y, w, GAME_HEIGHT - laser.y);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(laser.x - w * 0.28, laser.y, w * 0.56, GAME_HEIGHT - laser.y);
                }
                ctx.restore();
            }
        }

        function drawBossBar() {
            const boss = enemies.find(e => e.type === 'boss');
            if (!boss) return;
            const barW = 360;
            const barH = 12;
            const x = (GAME_WIDTH - barW) / 2;
            const y = 16;
            const ratio = Math.max(0, boss.hp / boss.maxHp);

            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.beginPath();
            ctx.roundRect(x - 4, y - 4, barW + 8, barH + 8, 8);
            ctx.fill();

            ctx.fillStyle = boss.color || '#ef4444';
            ctx.beginPath();
            ctx.roundRect(x, y, barW * ratio, barH, 5);
            ctx.fill();

            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 12px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            const title = boss.bossName || 'BOSS';
            ctx.fillText(`${title} 裝甲 ${Math.ceil(boss.hp)} / ${boss.maxHp}`, GAME_WIDTH / 2, y + 26);
        }

        function draw(now) {
            ctx.save();
            if (state.shakeTimer > 0) {
                const power = state.shakeIntensity * (state.shakeTimer / 340);
                ctx.translate((Math.random() - 0.5) * power * 2, (Math.random() - 0.5) * power * 2);
            }

            drawBackground();
            drawBossLasers(now);

            // Shockwave rings
            for (const r of rings) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
                ctx.strokeStyle = r.color;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            // Power-ups
            for (const p of powerUps) {
                const spec = POWERUP_SPECS[p.type];
                const cx = p.x + p.width / 2;
                const cy = p.y + p.height / 2;
                const bob = Math.sin(p.phase) * 2;
                ctx.save();
                ctx.fillStyle = spec.glow;
                ctx.beginPath();
                ctx.arc(cx, cy + bob, 18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#0f172a';
                ctx.strokeStyle = spec.color;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(cx, cy + bob, 14, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.font = '16px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(spec.label, cx, cy + bob + 1);
                ctx.restore();
            }

            // Continuous smooth laser ribbons (no shadowBlur for silky 60fps on mobile)
            const renderBeams = [...fadingBeams, ...activeBeams.values()];
            for (const beam of renderBeams) {
                if (beam.points.length < 2) continue;
                ctx.save();
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(beam.points[0].x, beam.points[0].y);
                for (let i = 1; i < beam.points.length; i++) {
                    ctx.lineTo(beam.points[i].x, beam.points[i].y);
                }
                ctx.strokeStyle = beam.aura;
                ctx.lineWidth = beam.width + 10;
                ctx.stroke();
                ctx.strokeStyle = beam.color;
                ctx.lineWidth = beam.width + 1;
                ctx.stroke();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = Math.max(2, beam.width - 3);
                ctx.stroke();
                if (beam.alive) {
                    const muzzle = beam.points[0];
                    const pulse = 1 + Math.sin(now * 0.03) * 0.18;
                    ctx.fillStyle = beam.aura;
                    ctx.beginPath();
                    ctx.arc(muzzle.x, muzzle.y, (beam.width + 5) * pulse, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(muzzle.x, muzzle.y, (beam.width * 0.55) * pulse, 0, Math.PI * 2);
                    ctx.fill();

                    if (beam.homing && beam.target) {
                        const r = (beam.target.radius || 22) + Math.sin(now * 0.02) * 3;
                        ctx.strokeStyle = '#e879f9';
                        ctx.lineWidth = 2.5;
                        ctx.beginPath();
                        ctx.arc(beam.target.x, beam.target.y, r, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                }
                ctx.restore();
            }

            // Player bullets
            for (const b of bullets) {
                if (b.kind === 'laser') {
                    ctx.save();
                    ctx.shadowColor = b.color;
                    ctx.shadowBlur = 16;
                    ctx.fillStyle = b.color;
                    ctx.fillRect(b.x, b.y, b.width, b.height);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(b.x + 2, b.y, Math.max(2, b.width - 4), b.height);
                    ctx.restore();
                } else if (b.kind === 'homing') {
                    // Curved trajectory trail
                    if (b.trail && b.trail.length > 1) {
                        ctx.save();
                        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
                        ctx.lineWidth = 3;
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        ctx.moveTo(b.trail[0].x, b.trail[0].y);
                        for (let i = 1; i < b.trail.length; i++) {
                            ctx.lineTo(b.trail[i].x, b.trail[i].y);
                        }
                        ctx.lineTo(b.x + b.width / 2, b.y + b.height / 2);
                        ctx.stroke();
                        ctx.restore();
                    }
                    const cx = b.x + b.width / 2;
                    const cy = b.y + b.height / 2;
                    const angle = Math.atan2(b.vy, b.vx) + Math.PI / 2;
                    ctx.save();
                    ctx.translate(cx, cy);
                    ctx.rotate(angle);
                    ctx.shadowColor = '#e879f9';
                    ctx.shadowBlur = 10;
                    ctx.fillStyle = b.color;
                    ctx.beginPath();
                    ctx.moveTo(0, -9);
                    ctx.lineTo(5, 4);
                    ctx.lineTo(0, 8);
                    ctx.lineTo(-5, 4);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(0, -1, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                } else {
                    ctx.fillStyle = b.color;
                    ctx.beginPath();
                    ctx.roundRect(b.x, b.y, b.width, b.height, 3);
                    ctx.fill();
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(b.x + 1.5, b.y + 2, Math.max(1, b.width - 3), b.height * 0.5);
                }
            }

            // Enemy bullets
            for (const b of enemyBullets) {
                ctx.fillStyle = b.color;
                ctx.beginPath();
                ctx.arc(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(b.x + b.width / 2, b.y + b.height / 2, b.width / 4, 0, Math.PI * 2);
                ctx.fill();
            }

            // Enemies
            for (const e of enemies) drawEnemyShip(e, now);

            // Player
            if (state.isRunning || !state.isGameOver) drawPlayerShip(now);

            // Particles
            for (const p of particles) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
                ctx.fillStyle = p.color;
                ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
                ctx.restore();
            }

            // Floating score/status texts
            for (const t of floatingTexts) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
                ctx.font = 'bold 15px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = t.color;
                ctx.fillText(t.text, t.x, t.y);
                ctx.restore();
            }

            // Chrono time-warp screen tint
            if (state.isRunning && state.ultimateTimer > 0 && state.ultimateActive === 'chrono') {
                ctx.save();
                ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
                ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
                ctx.lineWidth = 4;
                ctx.strokeRect(2, 2, GAME_WIDTH - 4, GAME_HEIGHT - 4);
                ctx.restore();
            }

            // Fever x2 pulsing screen border
            if (state.isRunning && state.feverTimer > 0) {
                const pulseAlpha = 0.45 + Math.sin(now * 0.02) * 0.25;
                ctx.save();
                ctx.strokeStyle = `rgba(244, 114, 182, ${pulseAlpha})`;
                ctx.lineWidth = 5;
                ctx.strokeRect(2.5, 2.5, GAME_WIDTH - 5, GAME_HEIGHT - 5);
                ctx.restore();
            }

            // Boss Rush timer & in-canvas active Perk / Synergy strip (top-left)
            if (state.isRunning) {
                let leftY = 26;
                if (state.mode === 'boss_rush') {
                    ctx.save();
                    ctx.font = 'bold 15px "Segoe UI", sans-serif';
                    ctx.textAlign = 'left';
                    ctx.fillStyle = '#f472b6';
                    ctx.fillText(`⏱️ ${formatDuration(state.runElapsedMs)}`, 14, leftY);
                    ctx.restore();
                    leftY += 20;
                }

                const ownedPerks = PERK_CATALOG.filter(p => (state.perks[p.id] || 0) > 0);
                if (ownedPerks.length > 0) {
                    ctx.save();
                    ctx.font = 'bold 12px "Segoe UI", sans-serif';
                    ctx.textAlign = 'left';
                    const perkText = ownedPerks.map(p => `${p.icon}${state.perks[p.id]}`).join(' ');
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
                    const w = Math.min(240, ctx.measureText(perkText).width + 16);
                    ctx.beginPath();
                    ctx.roundRect(12, leftY - 12, w, 20, 10);
                    ctx.fill();
                    ctx.fillStyle = '#e2e8f0';
                    ctx.fillText(perkText, 20, leftY + 2);
                    ctx.restore();
                    leftY += 23;
                }

                const activeSyns = getActiveSynergies(state.perks);
                if (activeSyns.length > 0) {
                    ctx.save();
                    ctx.font = 'bold 11px "Segoe UI", sans-serif';
                    ctx.textAlign = 'left';
                    const synText = activeSyns.map(s => `${s.icon}${s.name}`).join(' ');
                    const w = Math.min(260, ctx.measureText(synText).width + 16);
                    ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
                    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.roundRect(12, leftY - 11, w, 19, 9);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#fde047';
                    ctx.fillText(synText, 20, leftY + 2);
                    ctx.restore();
                }

                // Bottom-left Ultimate Energy & Fever Gauge compact bars
                const barX = 14;
                const ultBarY = GAME_HEIGHT - 36;
                const barW = 148;
                const ultSpec = getShipSpec(state.shipId).ultimate;
                const ultRatio = state.ultimateTimer > 0
                    ? state.ultimateTimer / ultSpec.durationMs
                    : Math.min(1, state.ultEnergy / MAX_ULT_ENERGY);
                ctx.save();
                ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
                ctx.beginPath();
                ctx.roundRect(barX, ultBarY, barW, 12, 6);
                ctx.fill();
                ctx.fillStyle = state.ultimateTimer > 0
                    ? '#34d399'
                    : (state.ultEnergy >= MAX_ULT_ENERGY ? '#fbbf24' : '#38bdf8');
                if (ultRatio > 0) {
                    ctx.beginPath();
                    ctx.roundRect(barX, ultBarY, Math.max(6, barW * ultRatio), 12, 6);
                    ctx.fill();
                }
                ctx.font = 'bold 10px "Segoe UI", sans-serif';
                ctx.textAlign = 'left';
                ctx.fillStyle = '#f8fafc';
                const ultText = state.ultimateTimer > 0
                    ? `${ultSpec.icon} ${ultSpec.name} ${(state.ultimateTimer / 1000).toFixed(1)}s`
                    : (state.ultEnergy >= MAX_ULT_ENERGY ? `${ultSpec.icon} 大招就緒 [E]` : `${ultSpec.icon} 能量 ${Math.floor(state.ultEnergy)}%`);
                ctx.fillText(ultText, barX + 6, ultBarY + 9.5);

                // Fever gauge bar below Ult bar
                const feverBarY = GAME_HEIGHT - 19;
                const feverRatio = state.feverTimer > 0
                    ? state.feverTimer / FEVER_DURATION_MS
                    : Math.min(1, state.feverGauge / FEVER_MAX_GAUGE);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
                ctx.beginPath();
                ctx.roundRect(barX, feverBarY, barW, 10, 5);
                ctx.fill();
                ctx.fillStyle = state.feverTimer > 0 ? '#f472b6' : '#c084fc';
                if (feverRatio > 0) {
                    ctx.beginPath();
                    ctx.roundRect(barX, feverBarY, Math.max(5, barW * feverRatio), 10, 5);
                    ctx.fill();
                }
                ctx.font = 'bold 9.5px "Segoe UI", sans-serif';
                ctx.fillStyle = '#fdf4ff';
                const feverLabel = state.feverTimer > 0
                    ? `🔥 FEVER x2 ${(state.feverTimer / 1000).toFixed(1)}s`
                    : `✨ 擦彈 ${state.grazeCount}・狂熱 ${Math.floor(state.feverGauge)}%`;
                ctx.fillText(feverLabel, barX + 6, feverBarY + 8.5);
                ctx.restore();
            }

            // Active combo & Fever indicator (top-right)
            if (state.isRunning && (state.combo >= 3 || state.feverTimer > 0)) {
                const { multiplier } = calculateKillScore(10, Math.max(0, state.combo - 1), state.feverTimer > 0);
                ctx.save();
                ctx.font = 'bold 16px "Segoe UI", sans-serif';
                ctx.textAlign = 'right';
                let rightY = 28;
                if (state.combo >= 3) {
                    ctx.fillStyle = state.feverTimer > 0 ? '#f472b6' : '#fde047';
                    ctx.fillText(`🔥 ${state.combo} 連擊 (x${multiplier})`, GAME_WIDTH - 16, rightY);
                    rightY += 20;
                }
                if (state.feverTimer > 0) {
                    ctx.font = 'bold 13px "Segoe UI", sans-serif';
                    ctx.fillStyle = '#f472b6';
                    ctx.fillText(`⚡ FEVER 雙倍得分 ${(state.feverTimer / 1000).toFixed(1)}s`, GAME_WIDTH - 16, rightY);
                }
                ctx.restore();
            }

            drawBossBar();

            // Achievement / Synergy unlock toast
            if (state.toastTimer > 0 && state.toastText) {
                ctx.save();
                ctx.globalAlpha = Math.min(1, state.toastTimer / 450);
                const toastW = 330;
                const toastX = (GAME_WIDTH - toastW) / 2;
                const toastY = 54;
                ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(toastX, toastY, toastW, 34, 17);
                ctx.fill();
                ctx.stroke();
                ctx.font = 'bold 14px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#fde047';
                ctx.fillText(state.toastText, GAME_WIDTH / 2, toastY + 22);
                ctx.restore();
            }

            // Wave / Boss announcement banner
            if (state.bannerTimer > 0 && state.isRunning) {
                ctx.save();
                ctx.globalAlpha = Math.min(1, state.bannerTimer / 400);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
                ctx.fillRect(0, GAME_HEIGHT * 0.36, GAME_WIDTH, 84);
                ctx.font = 'bold 30px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#38bdf8';
                ctx.fillText(state.bannerText, GAME_WIDTH / 2, GAME_HEIGHT * 0.36 + 38);
                if (state.bannerSub) {
                    ctx.font = '15px "Segoe UI", sans-serif';
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillText(state.bannerSub, GAME_WIDTH / 2, GAME_HEIGHT * 0.36 + 66);
                }
                ctx.restore();
            }

            // Pause dim layer
            if (state.isPaused && state.isRunning) {
                ctx.fillStyle = 'rgba(6, 11, 29, 0.65)';
                ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
                ctx.font = 'bold 34px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#f8fafc';
                ctx.fillText('遊戲暫停', GAME_WIDTH / 2, GAME_HEIGHT / 2 - 6);
                ctx.font = '16px "Segoe UI", sans-serif';
                ctx.fillStyle = '#94a3b8';
                ctx.fillText('按 P 或點擊「繼續」回到戰鬥', GAME_WIDTH / 2, GAME_HEIGHT / 2 + 26);
            }

            ctx.restore();
        }

        function loop(now) {
            const dtMs = Math.max(0, Math.min(now - lastFrameTime, 50));
            lastFrameTime = now;
            update(dtMs);
            draw(now);
            requestAnimationFrame(loop);
        }

        function initializeGame() {
            window.toolAudio?.unlock();
            shooterFx.unlock();
            window.toolAudio?.start();
            keys = {};
            fireLatched = false;
            pointerActive = false;

            const shipSpec = getShipSpec(selectedShipId);
            const isRush = selectedMode === 'boss_rush';
            state.shipId = shipSpec.id;
            state.mode = selectedMode;
            state.score = 0;
            state.lives = shipSpec.lives;
            state.shield = isRush ? Math.max(1, shipSpec.shield) : shipSpec.shield;
            state.bombs = isRush ? Math.max(2, shipSpec.bombs) : shipSpec.bombs;
            state.wingmen = 0;
            state.magnetTimer = 0;
            state.weaponLevel = isRush ? 5 : 1;
            state.maxWeaponLevel = state.weaponLevel;
            state.wave = 1;
            state.waveKills = 0;
            state.totalKills = 0;
            state.vampireCounter = 0;
            state.pickupCount = 0;
            state.ultEnergy = isRush ? 35 : 0;
            state.ultimateTimer = 0;
            state.ultimateActive = null;
            state.ultimatesUsed = 0;
            state.grazeCount = 0;
            state.feverGauge = 0;
            state.feverTimer = 0;
            state.feverCount = 0;
            state.synergyCount = 0;
            state.bossSpawned = false;
            state.bossesDefeated = 0;
            state.bossDamagedThisFight = false;
            state.noHitBoss = false;
            state.ufoKills = 0;
            state.perks = {};
            state.perkCount = 0;
            state.runElapsedMs = 0;
            state.bossRushCleared = false;
            state.combo = 0;
            state.maxCombo = 0;
            state.comboTimer = 0;
            state.invulnTimer = 800;
            state.isRunning = true;
            state.isPaused = false;
            state.isChoosingPerk = false;
            state.isGameOver = false;
            state.shakeTimer = 0;
            state.fireCooldown = 0;
            state.spawnTimer = 350;
            state.ufoTimer = 20000 + Math.random() * 6000;

            player.x = (GAME_WIDTH - player.width) / 2;
            player.y = GAME_HEIGHT - 74;
            player.speed = shipSpec.speed;
            player.tilt = 0;

            wingmanPos[0].x = player.x - 20;
            wingmanPos[0].y = player.y + 18;
            wingmanPos[1].x = player.x + player.width + 20;
            wingmanPos[1].y = player.y + 18;
            wingmanCooldown = 0;
            barrageCooldown = 0;

            bullets = [];
            activeBeams.clear();
            fadingBeams = [];
            bossLasers = [];
            pendingEnemies = [];
            laserSoundCooldown = 0;
            homingCooldown = 0;
            megaAim = null;
            enemyBullets = [];
            enemies = [];
            powerUps = [];
            particles = [];
            rings = [];
            floatingTexts = [];

            startScreen.style.display = 'none';
            if (perkScreen) perkScreen.hidden = true;
            if (trophyScreen) trophyScreen.hidden = true;
            startBtn.disabled = true;
            pauseBtn.disabled = false;
            pauseBtn.textContent = '暫停';
            fireButton.textContent = '自動射擊';
            fireButton.setAttribute('aria-pressed', 'false');

            if (isRush) {
                const firstBoss = getBossPattern(1).name;
                setBanner(`💀 BOSS RUSH #1・${firstBoss}`, `${shipSpec.name} Lv.5 雙連雷射＋專屬大招【${shipSpec.ultimate.name}】出擊！`, 2200);
            } else {
                setBanner('WAVE 1', `${shipSpec.name}（${shipSpec.role}）大招：${shipSpec.ultimate.icon} ${shipSpec.ultimate.name}`, 1800);
            }
            updateHud();
        }

        function togglePause() {
            if (!state.isRunning || state.isGameOver || state.isChoosingPerk) return;
            state.isPaused = !state.isPaused;
            pauseBtn.textContent = state.isPaused ? '繼續' : '暫停';
            if (state.isPaused) {
                window.toolAudio?.stop();
                shooterFx.stop();
                pointerActive = false;
            }
            updateHud();
        }

        function endGame() {
            if (state.isGameOver) return;
            state.isGameOver = true;
            state.isRunning = false;
            state.isPaused = false;
            state.isChoosingPerk = false;
            keys = {};
            fireLatched = false;
            pointerActive = false;
            bossLasers = [];
            if (perkScreen) perkScreen.hidden = true;

            checkRunAchievements();
            const isNewRecord = state.score > 0 && state.score >= highScore;
            const aceTitle = getAceTitle(state);
            shooterFx.stop();
            window.toolAudio?.end();

            fireButton.textContent = '自動射擊';
            fireButton.setAttribute('aria-pressed', 'false');
            pauseBtn.disabled = true;
            pauseBtn.textContent = '暫停';
            startBtn.disabled = false;
            startBtn.textContent = '再玩一次';

            overlayTitle.textContent = isNewRecord ? `🏆 刷新紀錄・${aceTitle}` : `💥 任務結束・${aceTitle}`;
            overlaySummary.textContent = state.mode === 'boss_rush'
                ? `Boss Rush 共擊破 ${state.bossesDefeated} 隻頭目（耗時 ${formatDuration(state.runElapsedMs)}），擦彈 ${state.grazeCount} 次，裝備 ${state.perkCount} 張強化卡！`
                : `抵禦至第 ${state.wave} 波，最高 ${state.maxCombo} 連擊，擦彈 ${state.grazeCount} 次，擊破 ${state.bossesDefeated} 隻頭目！`;
            overlayStats.hidden = false;
            overlayStats.innerHTML = '';
            const items = state.mode === 'boss_rush'
                ? [
                    { label: '本次分數', value: state.score.toLocaleString('zh-TW'), record: isNewRecord },
                    { label: '擊破頭目', value: `${state.bossesDefeated} 隻`, record: state.bossesDefeated >= BOSS_RUSH_CLEAR_TARGET },
                    { label: '作戰時間', value: formatDuration(state.runElapsedMs), record: false },
                    { label: '獲得稱號', value: aceTitle, record: false }
                ]
                : [
                    { label: '本次分數', value: state.score.toLocaleString('zh-TW'), record: isNewRecord },
                    { label: '歷史最高', value: highScore.toLocaleString('zh-TW'), record: false },
                    { label: '抵達波次', value: `Wave ${state.wave}`, record: false },
                    { label: '獲得稱號', value: aceTitle, record: false }
                ];
            for (const item of items) {
                const box = document.createElement('div');
                box.className = `overlay-stat${item.record ? ' record' : ''}`;
                const s = document.createElement('span');
                s.textContent = item.label;
                const v = document.createElement('strong');
                v.textContent = item.value;
                box.append(s, v);
                overlayStats.append(box);
            }

            startScreen.style.display = 'flex';
            updateHud();
        }

        // Pointer drag directly on canvas (mobile + desktop, respects fingerOffset toggle)
        function updatePointerFromEvent(event) {
            const rect = canvas.getBoundingClientRect();
            const scaleX = GAME_WIDTH / rect.width;
            const scaleY = GAME_HEIGHT / rect.height;
            const touchOffset = computeTouchOffset(event.pointerType, fingerOffsetEnabled);
            pointerTarget.x = (event.clientX - rect.left) * scaleX;
            pointerTarget.y = (event.clientY - rect.top) * scaleY - touchOffset;
        }

        canvas.addEventListener('pointerdown', event => {
            if (!state.isRunning || state.isPaused || state.isChoosingPerk || state.isGameOver) return;
            event.preventDefault();
            shooterFx.unlock();
            canvas.setPointerCapture(event.pointerId);
            pointerActive = true;
            updatePointerFromEvent(event);
        });
        canvas.addEventListener('pointermove', event => {
            if (!pointerActive) return;
            updatePointerFromEvent(event);
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            canvas.addEventListener(type, () => { pointerActive = false; });
        }

        // Buttons
        startBtn.addEventListener('click', initializeGame);
        pauseBtn.addEventListener('click', togglePause);
        bombBtn.addEventListener('click', triggerEmpBomb);
        if (ultBtn) ultBtn.addEventListener('click', triggerUltimate);
        if (ultTouchBtn) ultTouchBtn.addEventListener('click', triggerUltimate);

        fireButton.setAttribute('aria-pressed', 'false');
        fireButton.addEventListener('click', event => {
            event.preventDefault();
            if (!state.isRunning || state.isPaused || state.isChoosingPerk) return;
            fireLatched = !fireLatched;
            fireButton.textContent = fireLatched ? '停止射擊' : '自動射擊';
            fireButton.setAttribute('aria-pressed', String(fireLatched));
        });

        for (const [id, code] of [['btn-left', 'ArrowLeft'], ['btn-right', 'ArrowRight']]) {
            const button = document.getElementById(id);
            button.addEventListener('pointerdown', event => {
                event.preventDefault();
                button.setPointerCapture(event.pointerId);
                if (state.isRunning && !state.isChoosingPerk) keys[code] = true;
            });
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
                button.addEventListener(type, () => { keys[code] = false; });
            }
        }

        const gameKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space']);
        window.addEventListener('keydown', event => {
            if (event.code === 'KeyP' || event.code === 'Escape') {
                if (trophyScreen && !trophyScreen.hidden) {
                    trophyScreen.hidden = true;
                    return;
                }
                if (state.isRunning && !state.isGameOver && !state.isChoosingPerk) {
                    event.preventDefault();
                    togglePause();
                }
                return;
            }
            if (event.code === 'KeyE' || event.code === 'KeyQ' || event.code === 'KeyX') {
                if (state.isRunning && !state.isPaused && !state.isChoosingPerk && !state.isGameOver) {
                    event.preventDefault();
                    triggerUltimate();
                }
                return;
            }
            if (event.code === 'KeyB' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
                if (state.isRunning && !state.isPaused && !state.isChoosingPerk && !state.isGameOver) {
                    event.preventDefault();
                    triggerEmpBomb();
                }
                return;
            }
            if (!gameKeys.has(event.code) || !state.isRunning || state.isChoosingPerk) return;
            event.preventDefault();
            keys[event.code] = true;
        });
        window.addEventListener('keyup', event => {
            if (gameKeys.has(event.code)) keys[event.code] = false;
        });
        window.addEventListener('blur', () => {
            keys = {};
            pointerActive = false;
            if (state.isRunning && !state.isPaused && !state.isChoosingPerk) togglePause();
        });

        updateToggleButtons();
        selectMode(selectedMode);
        selectShip(selectedShipId);
        updateTrophyBadge();
        requestAnimationFrame(loop);
    }

    return {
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
        GRAZE_PADDING,
        GRAZE_ULT_GAIN,
        GRAZE_FEVER_GAIN,
        FEVER_MAX_GAUGE,
        FEVER_DURATION_MS,
        SHIP_SPECS,
        ENEMY_SPECS,
        BOSS_PATTERNS,
        PERK_CATALOG,
        PERK_SYNERGIES,
        ACHIEVEMENTS,
        getShipSpec,
        getBossPattern,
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
        choosePowerUpType,
        initBrowserGame
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ShooterGame;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ShooterGame.initBrowserGame);
    else ShooterGame.initBrowserGame();
}
