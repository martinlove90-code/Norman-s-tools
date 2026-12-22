const ShooterGame = (() => {
    const Cfg = (typeof module !== "undefined" && module.exports)
        ? require("./config.js")
        : globalThis.ShooterConfig;
    const Sim = (typeof module !== "undefined" && module.exports)
        ? require("./simulation.js")
        : globalThis.ShooterSimulation;
    const Renderer = (typeof module !== "undefined" && module.exports)
        ? require("./renderer.js")
        : globalThis.ShooterRenderer;

    const {
        GAME_WIDTH,
        GAME_HEIGHT,
        MAX_WEAPON_LEVEL,
        MAX_WINGMEN,
        MAGNET_PULL_RADIUS,
        HOMING_MAX_TURN_RATE,
        HIGH_SCORE_KEY,
        BEST_WAVE_KEY,
        SELECTED_SHIP_KEY,
        SELECTED_MODE_KEY,
        ACHIEVEMENTS_KEY,
        BOSS_RUSH_BEST_STAGE_KEY,
        BOSS_RUSH_BEST_TIME_KEY,
        DAILY_RECORD_KEY,
        SELECTED_SKIN_KEY,
        FINGER_OFFSET_KEY,
        HAPTICS_KEY,
        BOSS_RUSH_CLEAR_TARGET,
        MAX_ULT_ENERGY,
        GRAZE_PADDING,
        FEVER_MAX_GAUGE,
        FEVER_DURATION_MS,
        SHIP_SPECS,
        ENEMY_SPECS,
        SKIN_CATALOG,
        PERK_CATALOG,
        ACHIEVEMENTS,
        POWERUP_SPECS
    } = Cfg;

    const {
        formatDuration,
        getTaiwanDateString,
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
        buildPlayerBullets,
        findNearestEnemyTarget,
        computeHomingBeamPoints,
        steerHomingBullet,
        applyMagnetPull,
        choosePowerUpType
    } = Sim;

    function initBrowserGame() {
        const canvas = document.getElementById('gameCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const renderer = Renderer.createRenderer(ctx);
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
        const skinSelectorEl = document.getElementById('skin-selector');
        const copyReportBtn = document.getElementById('copy-report-button');
        const dailyDateLabelEl = document.getElementById('daily-date-label');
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

        const todayTw = getTaiwanDateString();
        const savedDailyRaw = window.toolStorage?.getJSON(DAILY_RECORD_KEY);
        let dailyRecord = (savedDailyRaw && savedDailyRaw.date === todayTw)
            ? {
                date: todayTw,
                bestScore: Number(savedDailyRaw.bestScore) || 0,
                bestWave: Number(savedDailyRaw.bestWave) || 1
            }
            : { date: todayTw, bestScore: 0, bestWave: 1 };

        const savedShip = window.toolStorage?.get(SELECTED_SHIP_KEY);
        let selectedShipId = SHIP_SPECS[savedShip] ? savedShip : 'falcon';
        const savedMode = window.toolStorage?.get(SELECTED_MODE_KEY);
        let selectedMode = (savedMode === 'boss_rush' || savedMode === 'daily') ? savedMode : 'standard';

        const savedAchRaw = window.toolStorage?.getJSON(ACHIEVEMENTS_KEY);
        const unlockedAchievements = new Set(Array.isArray(savedAchRaw) ? savedAchRaw : []);
        const savedSkin = window.toolStorage?.get(SELECTED_SKIN_KEY);
        let selectedSkinId = getSkinSpec(savedSkin, unlockedAchievements.size).id;
        let runRng = Math.random;

        if (dailyDateLabelEl) {
            dailyDateLabelEl.textContent = `${todayTw.slice(5)} 固定種子・全球同盤`;
        }

        const state = {
            shipId: selectedShipId,
            skinId: selectedSkinId,
            mode: selectedMode,
            dailyDate: todayTw,
            waveModifier: null,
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


        function getCurrentWaveCfg() {
            return state.mode === 'boss_rush' ? getBossRushConfig(state.wave) : getWaveConfig(state.wave);
        }

        function saveDailyBestIfBetter() {
            if (state.mode !== 'daily') return;
            const currentDate = state.dailyDate || getTaiwanDateString();
            if (dailyRecord.date !== currentDate) {
                dailyRecord = { date: currentDate, bestScore: 0, bestWave: 1 };
            }
            let updated = false;
            if (state.score > dailyRecord.bestScore) {
                dailyRecord.bestScore = state.score;
                updated = true;
            }
            if (state.wave > dailyRecord.bestWave) {
                dailyRecord.bestWave = state.wave;
                updated = true;
            }
            if (updated) {
                window.toolStorage?.set(DAILY_RECORD_KEY, JSON.stringify(dailyRecord));
            }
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

        function selectSkin(skinId) {
            const resolved = getSkinSpec(skinId, unlockedAchievements.size);
            selectedSkinId = resolved.id;
            state.skinId = selectedSkinId;
            window.toolStorage?.set(SELECTED_SKIN_KEY, selectedSkinId);
            renderSkinSelector();
        }

        function renderSkinSelector() {
            if (!skinSelectorEl) return;
            skinSelectorEl.innerHTML = '';
            const count = unlockedAchievements.size;
            for (const skin of SKIN_CATALOG) {
                const unlocked = isSkinUnlocked(skin, count);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `skin-option${selectedSkinId === skin.id ? ' is-selected' : ''}${unlocked ? '' : ' is-locked'}`;
                btn.disabled = !unlocked;
                btn.setAttribute('aria-pressed', String(selectedSkinId === skin.id));
                const title = document.createElement('strong');
                title.textContent = `${unlocked ? skin.icon : '🔒'} ${skin.name}`;
                const sub = document.createElement('span');
                sub.textContent = unlocked ? skin.desc : `需解鎖 ${skin.reqAchievements} 項成就 (${count}/${skin.reqAchievements})`;
                btn.append(title, sub);
                if (unlocked) {
                    btn.addEventListener('click', () => selectSkin(skin.id));
                }
                skinSelectorEl.append(btn);
            }
        }

        function renderTrophyScreen() {
            if (!trophyListEl || !trophyMetaEl) return;
            const rushRecord = bossRushBestTimeMs > 0
                ? `Boss Rush 5 連戰最快：${formatDuration(bossRushBestTimeMs)}`
                : bossRushBestStage > 0
                    ? `Boss Rush 最高擊破：${bossRushBestStage} 隻頭目`
                    : 'Boss Rush：尚未挑戰';
            const dailyText = dailyRecord.bestScore > 0
                ? `今日挑戰最高：${dailyRecord.bestScore.toLocaleString('zh-TW')} 分 (W${dailyRecord.bestWave})`
                : `今日挑戰 (${dailyRecord.date})：尚未出擊`;
            trophyMetaEl.textContent = `標準最高第 ${bestWave} 波・${rushRecord}・${dailyText}`;
            renderSkinSelector();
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
            const choices = rollPerkChoices(state.perks, 3, runRng);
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
            selectedMode = (modeId === 'boss_rush' || modeId === 'daily') ? modeId : 'standard';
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
            const isGenerator = enemy.type === 'generator';
            const isMeteor = enemy.type === 'meteor';
            const isHeavy = enemy.type === 'tank' || enemy.type === 'shielded' || isUfo || isGenerator || isMeteor;
            const mod = state.waveModifier;

            // Charge ultimate & fever gauge on kills
            if (state.ultimateTimer <= 0) {
                const baseGain = isBoss ? 25 : isHeavy ? 10 : 4;
                const energyGain = Math.round(baseGain * (mod?.ultGainMult || 1));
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
            const points = Math.round(rawPoints * (1 + bountyStacks * 0.25) * (mod?.scoreMult || 1));
            state.score += points;
            if (state.score > highScore) {
                highScore = state.score;
                window.toolStorage?.set(HIGH_SCORE_KEY, String(highScore));
            }
            saveDailyBestIfBetter();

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

            if (isGenerator) {
                const parentBoss = enemies.find(e => e.id === enemy.parentBossId && e.hp > 0);
                if (parentBoss) {
                    parentBoss.generatorsAlive = Math.max(0, (parentBoss.generatorsAlive || 0) - 1);
                    shooterFx.shieldBreak();
                    if (parentBoss.generatorsAlive === 0) {
                        spawnRing(parentBoss.x + parentBoss.width / 2, parentBoss.y + parentBoss.height / 2, 120, '#38bdf8', 420);
                        addShake(7, 240);
                        addFloatingText(parentBoss.x + parentBoss.width / 2, parentBoss.y + 12, '💥 雙核全毀！要塞護盾崩潰！', '#fde047');
                    } else {
                        addFloatingText(cx, cy - 8, '⚡ 護盾核心擊破！', '#38bdf8');
                    }
                }
            } else if (isBoss) {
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
            } else if (isMeteor) {
                addFloatingText(cx, cy, `☄️ 粉碎 +${points}`, '#fde047');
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
                        phase: runRng() * Math.PI * 2,
                        hitFlash: 0
                    });
                }
            }

            const effectiveDropChance = Math.min(1, enemy.dropChance + bountyStacks * 0.08);
            if (!isUfo && runRng() < effectiveDropChance) {
                queuePowerUpDrop(cx, cy, choosePowerUpType(state, runRng));
            }

            checkRunAchievements();

            if (!isUfo && !isGenerator) {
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
            state.waveModifier = getWaveModifier(state.wave, state.mode, runRng);
            if (state.mode === 'standard' && state.wave > bestWave) {
                bestWave = state.wave;
                window.toolStorage?.set(BEST_WAVE_KEY, String(bestWave));
            }
            saveDailyBestIfBetter();
            checkRunAchievements();
            const nextCfg = getCurrentWaveCfg();
            const theme = getSpaceTheme(state.wave);
            if (nextCfg.isBossWave) {
                const bName = nextCfg.bossPattern.name;
                const label = state.mode === 'boss_rush'
                    ? `💀 BOSS #${state.wave}・${bName}`
                    : `⚠️ WAVE ${state.wave}・${bName}來襲！`;
                const sub = nextCfg.bossPattern.hasGenerators
                    ? '優先擊破左右護盾發電核心，瓦解要塞防護！'
                    : '留心紅線預警雷射與多型態彈幕！';
                setBanner(label, sub, 2600);
                window.toolAudio?.start();
            } else if (state.waveModifier) {
                setBanner(
                    `WAVE ${state.wave}・${state.waveModifier.icon} ${state.waveModifier.name}`,
                    state.waveModifier.desc,
                    2400
                );
            } else {
                const themeSub = (state.wave - 1) % 3 === 0 ? `進入新星域【${theme.name}】！` : '敵軍編隊加速逼近！';
                setBanner(`WAVE ${state.wave}`, themeSub, 1800);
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
            const fromLeft = runRng() < 0.5;
            const scaledHp = Number((spec.hp * Math.max(1, cfg.enemyHpScale * 0.85)).toFixed(1));
            enemies.push({
                id: nextEnemyId++,
                type: 'ufo',
                x: fromLeft ? -spec.width - 10 : GAME_WIDTH + 10,
                originX: 0,
                y: 66 + runRng() * 52,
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
                    const bossId = nextEnemyId++;
                    const bossX = (GAME_WIDTH - spec.width) / 2;
                    const bossY = -spec.height - 10;
                    const boss = {
                        id: bossId,
                        type: 'boss',
                        pattern: pattern.id,
                        bossName: pattern.name,
                        x: bossX,
                        y: bossY,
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
                        generatorsAlive: pattern.hasGenerators ? 2 : 0,
                        spiralAngle: 0,
                        enragedAnnounced: false,
                        phase: 0,
                        hitFlash: 0
                    };
                    enemies.push(boss);

                    if (pattern.hasGenerators) {
                        const genSpec = ENEMY_SPECS.generator;
                        const genHp = Math.max(8, Math.round(cfg.bossHp * 0.16));
                        for (const ox of [-64, 64]) {
                            enemies.push({
                                id: nextEnemyId++,
                                type: 'generator',
                                parentBossId: bossId,
                                offsetX: ox,
                                offsetY: 36,
                                x: bossX + spec.width / 2 + ox - genSpec.width / 2,
                                y: bossY + 36,
                                width: genSpec.width,
                                height: genSpec.height,
                                hp: genHp,
                                maxHp: genHp,
                                speed: 0,
                                points: genSpec.points,
                                color: genSpec.color,
                                accent: genSpec.accent,
                                dropChance: genSpec.dropChance,
                                shootTimer: Infinity,
                                shootInterval: Infinity,
                                phase: ox < 0 ? 0 : Math.PI,
                                hitFlash: 0
                            });
                        }
                    }

                    state.bossSpawned = true;
                    return;
                }
                if (enemies.filter(e => e.type !== 'generator').length >= cfg.maxEnemies) return;
            }

            if (enemies.filter(e => e.type !== 'generator').length >= cfg.maxEnemies) return;

            const mod = state.waveModifier;
            let type;
            if (!cfg.isBossWave && mod?.id === 'meteor_shower' && runRng() < 0.36) {
                type = 'meteor';
            } else if (!cfg.isBossWave && mod?.id === 'elite_squad' && runRng() < 0.52) {
                const elitePool = state.wave >= 4 ? ['shielded', 'splitter', 'tank'] : ['splitter', 'striker'];
                type = elitePool[Math.floor(runRng() * elitePool.length)];
            } else {
                const pool = cfg.isBossWave ? ['scout', 'zigzag'] : cfg.allowedTypes;
                type = pool[Math.floor(runRng() * pool.length)];
            }

            const spec = ENEMY_SPECS[type];
            const margin = 24;
            const x = margin + runRng() * (GAME_WIDTH - spec.width - margin * 2);
            const scaledHp = Number((spec.hp * cfg.enemyHpScale).toFixed(2));
            const scaledShield = spec.shieldHp ? Number((spec.shieldHp * cfg.enemyHpScale).toFixed(2)) : 0;
            const modSpeedMult = mod?.speedMult || 1;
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
                vx: type === 'meteor' ? (runRng() - 0.5) * 90 : 0,
                rot: runRng() * Math.PI * 2,
                rotSpeed: type === 'meteor' ? (runRng() < 0.5 ? -2.2 : 2.2) : 0,
                speed: spec.speed * cfg.enemySpeedScale * modSpeedMult * (0.9 + runRng() * 0.25),
                points: spec.points,
                color: spec.color,
                accent: spec.accent,
                dropChance: spec.dropChance,
                shootTimer: spec.shootInterval ? 650 + runRng() * 700 : Infinity,
                shootInterval: spec.shootInterval || Infinity,
                phase: runRng() * Math.PI * 2,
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
                if (enemy.pattern === 'fortress') {
                    // Twin vertical fortress cannons + aimed flank shots
                    const cols = enraged ? [-54, -22, 22, 54] : [-46, 0, 46];
                    for (const ox of cols) {
                        enemyBullets.push({
                            x: cx + ox - 5, y: cy - 8, width: 10, height: 10,
                            vx: 0, vy: enraged ? 275 : 235,
                            color: '#38bdf8'
                        });
                    }
                    const baseAngle = Math.atan2(py - cy, px - cx);
                    for (const off of [-0.18, 0.18]) {
                        enemyBullets.push({
                            x: cx - 5, y: cy - 6, width: 10, height: 10,
                            vx: Math.cos(baseAngle + off) * 255, vy: Math.sin(baseAngle + off) * 255,
                            color: '#fde047'
                        });
                    }
                    return;
                }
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
            const activeSkin = getSkinSpec(selectedSkinId, unlockedAchievements.size);
            const stdBeamColor = isBarrage ? '#fbbf24' : (activeSkin.beamColor || '#38bdf8');
            const centerBeamColor = isBarrage ? '#fbbf24' : (activeSkin.beamColor || '#22d3ee');
            const stdBeamAura = isBarrage ? 'rgba(251, 191, 36, 0.36)' : (activeSkin.beamAura || 'rgba(56, 189, 248, 0.28)');
            const megaBeamAura = isBarrage ? 'rgba(251, 191, 36, 0.42)' : (activeSkin.beamAura || 'rgba(192, 132, 252, 0.36)');
            const beamChannels = (wantsToFire && state.weaponLevel >= 4)
                ? (state.weaponLevel >= 8
                    ? [{ key: 'mega', ox: 0, width: 18 + widthBonus, color: centerBeamColor, aura: megaBeamAura, dps: 40 * dpsMult, maxHit: 4, homing: true }]
                    : state.weaponLevel === 4
                        ? [{ key: 'center', ox: 0, width: 8 + widthBonus, color: centerBeamColor, aura: stdBeamAura, dps: 22 * dpsMult, maxHit: 3, homing: false }]
                        : [
                            { key: 'left', ox: -11, width: 7 + widthBonus, color: stdBeamColor, aura: stdBeamAura, dps: 17 * dpsMult, maxHit: 3, homing: false },
                            { key: 'right', ox: 11, width: 7 + widthBonus, color: stdBeamColor, aura: stdBeamAura, dps: 17 * dpsMult, maxHit: 3, homing: false }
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

            // Update enemy bullets (slowed during Chrono ultimate, accelerated in Overdrive Field)
            const bulletSpeedMult = state.waveModifier?.speedMult || 1;
            enemyBullets = enemyBullets.filter(b => {
                b.x += b.vx * enemyDtSec * bulletSpeedMult;
                b.y += b.vy * enemyDtSec * bulletSpeedMult;
                return b.y < GAME_HEIGHT + 20 && b.y > -20 && b.x > -20 && b.x < GAME_WIDTH + 20;
            });

            // Spawn enemies & periodic Bonus UFO
            const waveCfg = getCurrentWaveCfg();
            state.spawnTimer -= enemyDtMs;
            if (state.spawnTimer <= 0) {
                spawnEnemy(waveCfg);
                state.spawnTimer = waveCfg.spawnIntervalMs * (0.75 + runRng() * 0.45);
            }
            if ((state.mode === 'standard' || state.mode === 'daily') && state.wave >= 2) {
                state.ufoTimer -= dtMs;
                if (state.ufoTimer <= 0 && !enemies.some(e => e.type === 'ufo')) {
                    spawnBonusUfo();
                    state.ufoTimer = 24000 + runRng() * 10000;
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
                } else if (e.type === 'generator') {
                    const parent = enemies.find(b => b.id === e.parentBossId && b.hp > 0);
                    if (!parent) continue;
                    e.x = parent.x + parent.width / 2 + e.offsetX - e.width / 2;
                    e.y = parent.y + e.offsetY;
                    keptEnemies.push(e);
                    continue;
                } else if (e.type === 'meteor') {
                    e.x += (e.vx || 0) * enemyDtSec;
                    e.y += e.speed * enemyDtSec;
                    e.rot = (e.rot || 0) + (e.rotSpeed || 1.8) * enemyDtSec;
                    if (e.x < -e.width || e.x > GAME_WIDTH + e.width) continue;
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

        function loop(now) {
            const dtMs = Math.max(0, Math.min(now - lastFrameTime, 50));
            lastFrameTime = now;
            update(dtMs);
            renderer.draw({
                state,
                player,
                stars,
                wingmanPos,
                selectedSkinId,
                unlockedCount: unlockedAchievements.size,
                bossLasers,
                rings,
                powerUps,
                fadingBeams,
                activeBeams,
                bullets,
                enemyBullets,
                enemies,
                particles,
                floatingTexts
            }, now);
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
            const isDaily = selectedMode === 'daily';
            const dateStr = getTaiwanDateString();
            runRng = isDaily ? createSeededRng(`daily:${dateStr}`) : Math.random;

            state.shipId = shipSpec.id;
            state.skinId = selectedSkinId;
            state.mode = selectedMode;
            state.dailyDate = dateStr;
            state.waveModifier = null;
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
            state.ufoTimer = 20000 + runRng() * 6000;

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
            if (copyReportBtn) {
                copyReportBtn.hidden = true;
                copyReportBtn.textContent = '📋 複製戰報';
            }
            startBtn.disabled = true;
            pauseBtn.disabled = false;
            pauseBtn.textContent = '暫停';
            fireButton.textContent = '自動射擊';
            fireButton.setAttribute('aria-pressed', 'false');

            if (isRush) {
                const firstBoss = getBossPattern(1).name;
                setBanner(`💀 BOSS RUSH #1・${firstBoss}`, `${shipSpec.name} Lv.5 雙連雷射＋專屬大招【${shipSpec.ultimate.name}】出擊！`, 2200);
            } else if (isDaily) {
                setBanner(`📅 每日挑戰・${dateStr}`, `今日固定種子開局！${shipSpec.name}大招：${shipSpec.ultimate.icon} ${shipSpec.ultimate.name}`, 2200);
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

            saveDailyBestIfBetter();
            checkRunAchievements();
            const isNewRecord = state.mode === 'daily'
                ? (state.score > 0 && state.score >= dailyRecord.bestScore)
                : (state.score > 0 && state.score >= highScore);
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
                : state.mode === 'daily'
                    ? `每日挑戰 (${state.dailyDate}) 抵達第 ${state.wave} 波，最高 ${state.maxCombo} 連擊，擦彈 ${state.grazeCount} 次！`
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
                : state.mode === 'daily'
                    ? [
                        { label: '本次分數', value: state.score.toLocaleString('zh-TW'), record: isNewRecord },
                        { label: '今日最高', value: dailyRecord.bestScore.toLocaleString('zh-TW'), record: false },
                        { label: '抵達波次', value: `Wave ${state.wave}`, record: false },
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

            if (copyReportBtn) {
                copyReportBtn.hidden = false;
                copyReportBtn.textContent = '📋 複製戰報';
            }

            startScreen.style.display = 'flex';
            updateHud();
        }

        if (copyReportBtn) {
            copyReportBtn.addEventListener('click', () => {
                const report = formatBattleReport(state);
                const finish = () => {
                    copyReportBtn.textContent = '✅ 已複製戰報！';
                    setTimeout(() => {
                        if (copyReportBtn) copyReportBtn.textContent = '📋 複製戰報';
                    }, 2000);
                };
                if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                    navigator.clipboard.writeText(report).then(finish).catch(() => {
                        window.prompt('複製以下戰報分享給朋友：', report);
                    });
                } else {
                    window.prompt('複製以下戰報分享給朋友：', report);
                }
            });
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
        ...Cfg,
        ...Sim,
        createRenderer: Renderer.createRenderer,
        initBrowserGame
    };
})();

if (typeof globalThis !== "undefined") globalThis.ShooterGame = ShooterGame;
if (typeof module !== "undefined" && module.exports) module.exports = ShooterGame;
if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ShooterGame.initBrowserGame);
    else ShooterGame.initBrowserGame();
}
