(() => {
    const PROGRESS_KEY = 'tidy_house_progress_v1';

    function createCozyAudio() {
        let ctx = null;
        let enabled = true;

        function ensureCtx() {
            if (!enabled) return null;
            if (!ctx && typeof window !== 'undefined') {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) ctx = new AudioCtx();
            }
            if (ctx && ctx.state === 'suspended') {
                ctx.resume().catch(() => undefined);
            }
            return ctx;
        }

        function tone(freq, duration, type = 'triangle', gainVal = 0.08, delay = 0) {
            const c = ensureCtx();
            if (!c) return;
            const now = c.currentTime + delay;
            const osc = c.createOscillator();
            const g = c.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(g);
            g.connect(c.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        return {
            unlock: () => ensureCtx(),
            isEnabled: () => enabled,
            setEnabled: (v) => { enabled = Boolean(v); },
            playCollect: (combo = 1, inFever = false) => {
                const base = (inFever ? 640 : 520) + Math.min(8, combo - 1) * 45;
                tone(base, 0.11, 'sine', 0.09, 0);
                tone(base * 1.25, 0.14, 'triangle', 0.07, 0.05);
            },
            playToTray: () => {
                tone(340, 0.09, 'triangle', 0.07, 0);
            },
            playUnseal: () => {
                tone(440, 0.08, 'triangle', 0.08, 0);
                tone(660, 0.12, 'sine', 0.09, 0.05);
                tone(880, 0.14, 'triangle', 0.08, 0.10);
            },
            playUnzip: () => {
                [380, 480, 620, 780].forEach((f, idx) => tone(f, 0.07, 'sine', 0.07, idx * 0.03));
            },
            playShuffle: () => {
                [420, 520, 460, 620, 720].forEach((f, idx) => tone(f, 0.08, 'triangle', 0.06, idx * 0.035));
            },
            playFever: () => {
                [587.33, 739.99, 880, 1174.66].forEach((f, idx) => tone(f, 0.18, 'triangle', 0.09, idx * 0.05));
            },
            playBlocked: () => {
                tone(180, 0.11, 'sawtooth', 0.04, 0);
            },
            playBoxComplete: () => {
                [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                    tone(f, 0.16, 'triangle', 0.08, idx * 0.055);
                });
            },
            playWin: () => {
                [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
                    tone(f, 0.22, 'triangle', 0.09, idx * 0.075);
                });
            },
            playFail: () => {
                tone(280, 0.18, 'sawtooth', 0.05, 0);
                tone(210, 0.26, 'sawtooth', 0.05, 0.14);
            },
            playTick: () => {
                tone(880, 0.045, 'sine', 0.045, 0);
            },
            playMascot: () => {
                [659.25, 880, 1046.5, 1318.5].forEach((f, idx) => tone(f, 0.14, 'sine', 0.09, idx * 0.045));
            },
            playUnlock: () => {
                [440, 554.37, 659.25, 880].forEach((f, idx) => tone(f, 0.15, 'triangle', 0.08, idx * 0.05));
            },
            setAmbient: (() => {
                let ambNodes = null;
                let ambOn = false;
                let currentRoom = 'living_room';

                function stopAmbient() {
                    if (!ambNodes) return;
                    try {
                        ambNodes.src.stop();
                        ambNodes.src.disconnect();
                        ambNodes.filter.disconnect();
                        ambNodes.gain.disconnect();
                    } catch (_) {
                        // ignore cleanup errors
                    }
                    ambNodes = null;
                }

                function startAmbient(roomId) {
                    stopAmbient();
                    if (!ambOn || !enabled) return;
                    const c = ensureCtx();
                    if (!c) return;
                    try {
                        const len = c.sampleRate * 2;
                        const buf = c.createBuffer(1, len, c.sampleRate);
                        const data = buf.getChannelData(0);
                        let last = 0;
                        for (let i = 0; i < len; i++) {
                            const white = Math.random() * 2 - 1;
                            last = (last + 0.03 * white) / 1.03;
                            data[i] = last * 3.2;
                        }
                        const src = c.createBufferSource();
                        src.buffer = buf;
                        src.loop = true;

                        const filter = c.createBiquadFilter();
                        filter.type = roomId === 'poolside' ? 'bandpass' : 'lowpass';
                        filter.frequency.value = roomId === 'poolside'
                            ? 520
                            : roomId === 'camping'
                                ? 360
                                : roomId === 'living_room'
                                    ? 240
                                    : 310;
                        filter.Q.value = roomId === 'poolside' ? 1.1 : 0.7;

                        const gain = c.createGain();
                        gain.gain.value = 0.022;

                        src.connect(filter);
                        filter.connect(gain);
                        gain.connect(c.destination);
                        src.start();
                        ambNodes = { src, filter, gain };
                    } catch (_) {
                        ambNodes = null;
                    }
                }

                if (typeof document !== 'undefined') {
                    document.addEventListener('visibilitychange', () => {
                        if (document.hidden) stopAmbient();
                        else if (ambOn && enabled) startAmbient(currentRoom);
                    });
                }
                if (typeof window !== 'undefined') {
                    window.addEventListener('pagehide', stopAmbient);
                }

                return (on, roomId) => {
                    ambOn = Boolean(on);
                    if (roomId) currentRoom = roomId;
                    if (ambOn && enabled) startAmbient(currentRoom);
                    else stopAmbient();
                };
            })()
        };
    }

    function initTidyHouse() {
        const canvas = document.getElementById('tidyCanvas');
        const stageWrap = document.getElementById('stageWrap');
        if (!canvas || !stageWrap || typeof TidyHouseEngine === 'undefined' || typeof TidyHouseArt === 'undefined') return;

        const ctx = canvas.getContext('2d');
        const organizerHeader = document.getElementById('organizerHeader');
        const feverPill = document.getElementById('feverPill');
        const nextBoxPeek = document.getElementById('nextBoxPeek');
        const boxesRow = document.getElementById('boxesRow');
        const boxInspector = document.getElementById('boxInspector');
        const trayRow = document.getElementById('trayRow');
        const trayTooltip = document.getElementById('trayTooltip');
        const timerBadge = document.getElementById('timerBadge');
        const starsBadge = document.getElementById('starsBadge');
        const queueBadge = document.getElementById('queueBadge');
        const cleanBadge = document.getElementById('cleanBadge');
        const cleanProgressFill = document.getElementById('cleanProgressFill');
        const dailyBanner = document.getElementById('dailyBanner');
        const dailyBannerTitle = document.getElementById('dailyBannerTitle');
        const dailyBannerBest = document.getElementById('dailyBannerBest');
        const challengeBanner = document.getElementById('challengeBanner');
        const challengeBannerText = document.getElementById('challengeBannerText');
        const exitChallengeBtn = document.getElementById('exitChallengeBtn');
        const roomTabsWrap = document.getElementById('roomTabsWrap');
        const tidyStatusMsg = document.getElementById('tidyStatusMsg');
        const achieveBtn = document.getElementById('achieveBtn');
        const ambientToggleBtn = document.getElementById('ambientToggleBtn');
        const soundToggleBtn = document.getElementById('soundToggleBtn');
        const undoBtn = document.getElementById('undoBtn');
        const undoCountBadge = document.getElementById('undoCountBadge');
        const hintBtn = document.getElementById('hintBtn');
        const shuffleBtn = document.getElementById('shuffleBtn');
        const shuffleBadge = document.getElementById('shuffleBadge');
        const magnetBtn = document.getElementById('magnetBtn');
        const magnetBadge = document.getElementById('magnetBadge');
        const restartBtn = document.getElementById('restartBtn');
        const zoomOutBtn = document.getElementById('zoomOutBtn');
        const zoomResetBtn = document.getElementById('zoomResetBtn');
        const zoomInBtn = document.getElementById('zoomInBtn');
        const winModal = document.getElementById('winModal');
        const winStars = document.getElementById('winStars');
        const winTitle = document.getElementById('winTitle');
        const winStats = document.getElementById('winStats');
        const compareWrap = document.getElementById('compareWrap');
        const compareBeforeImg = document.getElementById('compareBeforeImg');
        const compareAfterImg = document.getElementById('compareAfterImg');
        const compareBeforeClip = document.getElementById('compareBeforeClip');
        const compareDivider = document.getElementById('compareDivider');
        const compareSlider = document.getElementById('compareSlider');
        const nextRoomBtn = document.getElementById('nextRoomBtn');
        const shareChallengeBtn = document.getElementById('shareChallengeBtn');
        const shareWinBtn = document.getElementById('shareWinBtn');
        const failModal = document.getElementById('failModal');
        const failTitle = document.getElementById('failTitle');
        const failDesc = document.getElementById('failDesc');
        const failUndoBtn = document.getElementById('failUndoBtn');
        const failMagnetBtn = document.getElementById('failMagnetBtn');
        const failRestartBtn = document.getElementById('failRestartBtn');
        const achieveModal = document.getElementById('achieveModal');
        const tabAchieveBtn = document.getElementById('tabAchieveBtn');
        const tabCozyBtn = document.getElementById('tabCozyBtn');
        const tabStatsBtn = document.getElementById('tabStatsBtn');
        const achievePanel = document.getElementById('achievePanel');
        const cozyHomePanel = document.getElementById('cozyHomePanel');
        const statsPanel = document.getElementById('statsPanel');
        const achieveProgress = document.getElementById('achieveProgress');
        const achieveList = document.getElementById('achieveList');
        const cozyProgress = document.getElementById('cozyProgress');
        const cozyRoomStage = document.getElementById('cozyRoomStage');
        const cozyHint = document.getElementById('cozyHint');
        const cozyDecorList = document.getElementById('cozyDecorList');
        const statsStreakPill = document.getElementById('statsStreakPill');
        const statsGrid = document.getElementById('statsGrid');
        const dailyCalendarRow = document.getElementById('dailyCalendarRow');
        const copyStatsBtn = document.getElementById('copyStatsBtn');
        const achieveCloseBtn = document.getElementById('achieveCloseBtn');
        const lightingToggleBtn = document.getElementById('lightingToggleBtn');
        const modeTabs = Array.from(document.querySelectorAll('.tidy-mode-tab'));
        const roomTabs = Array.from(document.querySelectorAll('.tidy-room-tab'));

        const audio = createCozyAudio();

        function vibrate(pattern) {
            try {
                if (audio.isEnabled() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(pattern);
                }
            } catch (_) {
                // ignore unsupported vibrate
            }
        }

        let saved = null;
        try {
            if (typeof toolStorage !== 'undefined') {
                const raw = toolStorage.get(PROGRESS_KEY);
                if (raw) saved = JSON.parse(raw);
            }
        } catch (_) {
            saved = null;
        }

        const VALID_MODES = new Set(['free', 'daily', 'timed', 'endless']);
        const VALID_LIGHTINGS = new Set(['day', 'sunset', 'night']);
        const savedStats = (saved && typeof saved.stats === 'object' && saved.stats) ? saved.stats : {};
        const progress = {
            mode: VALID_MODES.has(saved?.mode) ? saved.mode : 'free',
            lighting: VALID_LIGHTINGS.has(saved?.lighting) ? saved.lighting : 'day',
            roomId: TidyHouseEngine.ROOM_MAP.has(saved?.roomId) ? saved.roomId : 'living_room',
            clearedRooms: Array.isArray(saved?.clearedRooms) ? saved.clearedRooms : [],
            roomStars: (saved && typeof saved.roomStars === 'object' && saved.roomStars) ? { ...saved.roomStars } : {},
            dailyRecords: (saved && typeof saved.dailyRecords === 'object' && saved.dailyRecords) ? { ...saved.dailyRecords } : {},
            timedBestScore: Math.max(0, Number(saved?.timedBestScore) || 0),
            endlessBestBoxes: Math.max(0, Number(saved?.endlessBestBoxes) || 0),
            endlessBestScore: Math.max(0, Number(saved?.endlessBestScore) || 0),
            achievements: Array.isArray(saved?.achievements) ? saved.achievements : [],
            mascotsFound: Array.isArray(saved?.mascotsFound) ? saved.mascotsFound : [],
            cozyHome: Array.isArray(saved?.cozyHome) ? saved.cozyHome : [],
            stats: {
                itemsCleared: Math.max(0, Number(savedStats.itemsCleared) || 0),
                boxesCleared: Math.max(0, Number(savedStats.boxesCleared) || 0),
                runsWon: Math.max(0, Number(savedStats.runsWon) || 0),
                bestCombo: Math.max(0, Number(savedStats.bestCombo) || 0),
                fastestSec: Number(savedStats.fastestSec) > 0 ? Number(savedStats.fastestSec) : 0
            },
            ambientOn: Boolean(saved?.ambientOn),
            round: Math.max(1, Number(saved?.round) || 1)
        };
        let activeChallenge = null;

        let state = null;
        let stageW = 500;
        let stageH = 340;
        let activeHintUid = null;
        let activeHintBagId = null;
        let hoveredUid = null;
        let hoveredBagId = null;
        let shakeUid = null;
        let shakeUntil = 0;
        let warnBlockerUids = new Set();
        let warnBlockerUntil = 0;
        let flyingItems = [];
        let particles = [];
        let floatingTexts = [];
        let shuffleAnim = null;
        let tooltipTimer = null;
        let poppedBoxes = new Set();

        // Timer state for Daily Challenge (stopwatch) & Time Attack (90s countdown)
        let timerRunning = false;
        let elapsedSec = 0;
        let timeLeftSec = TidyHouseEngine.TIME_ATTACK_START_SEC;
        let lastUrgentTickSec = 11;
        let enteringBoxes = new Set();

        // Zoom & Pan Camera (1.0x .. 2.2x)
        const cam = { scale: 1, x: 0, y: 0 };
        const activePointers = new Map();
        let dragStart = null;
        let dragMoved = 0;
        let pinchStartDist = 0;
        let pinchStartScale = 1;
        let wasPinching = false;

        // Before / After snapshots & golden cleanliness sweep
        let beforeSnapshotUrl = '';
        let afterSnapshotUrl = '';
        let winSweepStart = 0;
        const WIN_SWEEP_DURATION = 880;

        function persistProgress() {
            if (typeof toolStorage !== 'undefined') {
                toolStorage.set(PROGRESS_KEY, JSON.stringify(progress));
            }
        }

        function setStatus(msg, kind = '') {
            if (!tidyStatusMsg) return;
            tidyStatusMsg.textContent = msg;
            tidyStatusMsg.dataset.kind = kind;
        }

        function updateZoomLabel() {
            if (zoomResetBtn) zoomResetBtn.textContent = `${cam.scale.toFixed(1)}×`;
            if (zoomOutBtn) zoomOutBtn.disabled = cam.scale <= 1.01;
            if (zoomInBtn) zoomInBtn.disabled = cam.scale >= 2.19;
        }

        function clampCamera() {
            cam.scale = Math.max(1, Math.min(2.2, cam.scale));
            const minX = stageW * (1 - cam.scale);
            const minY = stageH * (1 - cam.scale);
            cam.x = Math.max(minX, Math.min(0, cam.x));
            cam.y = Math.max(minY, Math.min(0, cam.y));
            updateZoomLabel();
        }

        function resetCamera() {
            cam.scale = 1;
            cam.x = 0;
            cam.y = 0;
            clampCamera();
        }

        function zoomAround(nextScale, focalX = stageW / 2, focalY = stageH / 2) {
            const clampedScale = Math.max(1, Math.min(2.2, nextScale));
            const worldX = (focalX - cam.x) / cam.scale;
            const worldY = (focalY - cam.y) / cam.scale;
            cam.scale = clampedScale;
            cam.x = focalX - worldX * cam.scale;
            cam.y = focalY - worldY * cam.scale;
            clampCamera();
        }

        function screenToWorld(px, py) {
            return {
                wx: (px - cam.x) / cam.scale,
                wy: (py - cam.y) / cam.scale
            };
        }

        function worldToScreen(wx, wy) {
            return {
                sx: cam.x + wx * cam.scale,
                sy: cam.y + wy * cam.scale
            };
        }

        function captureRoomSnapshot(includeItems) {
            if (!state) return '';
            const off = document.createElement('canvas');
            const snapW = 480;
            const snapH = 300;
            off.width = snapW;
            off.height = snapH;
            const c = off.getContext('2d');
            TidyHouseArt.drawRoomBackground(c, state.roomId, snapW, snapH, 0);
            if (includeItems) {
                const baseScale = Math.min(snapW, snapH);
                const visible = [
                    ...state.items.filter((it) => !it.removed && !it.hiddenInBagId).map((it) => ({ kind: 'item', z: it.zIndex, data: it })),
                    ...(state.bags || []).filter((bg) => !bg.opened).map((bg) => ({ kind: 'bag', z: bg.zIndex, data: bg }))
                ].sort((a, b) => a.z - b.z);
                for (const entry of visible) {
                    if (entry.kind === 'bag') {
                        const bg = entry.data;
                        const pr = Math.max(18, Math.min(34, bg.r * baseScale * 1.18));
                        TidyHouseArt.drawMysteryBag(c, bg, bg.x * snapW, bg.y * snapH, pr, { now: 0 });
                    } else {
                        const it = entry.data;
                        const blocked = TidyHouseEngine.isItemBlocked(state.items, it.uid);
                        const pr = Math.max(16, Math.min(32, it.r * baseScale * 1.18));
                        TidyHouseArt.drawItem(c, it, it.x * snapW, it.y * snapH, pr, { blocked, now: 0 });
                    }
                }
            }
            return off.toDataURL('image/png');
        }

        function updateCompareSlider(val) {
            const pct = Math.max(0, Math.min(100, Number(val)));
            if (compareBeforeClip) compareBeforeClip.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
            if (compareDivider) compareDivider.style.left = `${pct}%`;
        }

        function hideTrayTooltip() {
            if (trayTooltip) trayTooltip.hidden = true;
            if (tooltipTimer) {
                clearTimeout(tooltipTimer);
                tooltipTimer = null;
            }
        }

        function showTrayTooltip(text) {
            if (!trayTooltip) return;
            trayTooltip.textContent = text;
            trayTooltip.hidden = false;
            if (tooltipTimer) clearTimeout(tooltipTimer);
            tooltipTimer = setTimeout(() => {
                trayTooltip.hidden = true;
            }, 1800);
        }

        function spawnSparkles(x, y, color = '#fbbf24', count = 14) {
            for (let i = 0; i < count; i++) {
                const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
                const spd = 45 + Math.random() * 95;
                particles.push({
                    x,
                    y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 35,
                    size: 2.5 + Math.random() * 3.5,
                    color: i % 3 === 0 ? '#ffffff' : color,
                    life: 1,
                    decay: 1.5 + Math.random() * 0.8
                });
            }
        }

        function spawnFloatingText(x, y, text, color = '#15803d') {
            floatingTexts.push({
                x,
                y,
                text,
                color,
                life: 1,
                decay: 1.25
            });
        }

        function spawnFlyAnimation(item, targetType, targetIndex) {
            const { sx, sy } = worldToScreen(item.x * stageW, item.y * stageH);
            let endX = stageW * 0.5;
            let endY = -24;

            if (targetType === 'box') {
                endX = stageW * ((targetIndex + 0.5) / 3);
                endY = -28;
            } else if (targetType === 'tray') {
                endX = stageW * ((targetIndex + 0.5) / 7);
                endY = -12;
            }

            flyingItems.push({
                item,
                startX: sx,
                startY: sy,
                endX,
                endY,
                elapsed: 0,
                duration: 270
            });
        }

        function handleUnsealedEffects(unsealedItems) {
            if (!unsealedItems || unsealedItems.length === 0) return;
            audio.playUnseal();
            for (const u of unsealedItems) {
                const { sx, sy } = worldToScreen(u.x * stageW, u.y * stageH);
                spawnSparkles(sx, sy, '#d4a373', 14);
                spawnSparkles(sx, sy, '#fde047', 8);
                spawnFloatingText(sx, sy - 12, '📦 拆箱啦!', '#b45309');
            }
        }

        const sealingBoxes = new Set();
        let inspectedBoxCategory = null;

        function hideBoxInspector() {
            inspectedBoxCategory = null;
            if (boxInspector) boxInspector.hidden = true;
        }

        function showBoxInspector(box) {
            if (!boxInspector || !state || !box) return;
            if (inspectedBoxCategory === box.categoryId && !boxInspector.hidden) {
                hideBoxInspector();
                return;
            }
            inspectedBoxCategory = box.categoryId;
            if (box.kind === 'combo' && Array.isArray(box.pair)) {
                const summaries = box.pair.map((p) => {
                    const c = TidyHouseEngine.getCategoryClue(state, p.categoryId);
                    return `${p.name} 剩 ${c ? c.totalRemaining : 0} 件（可點 ${c ? c.exposedCount : 0}）`;
                });
                const iconA = TidyHouseArt.renderItemIconDataUrl(box.pair[0].categoryId, 0, 64);
                boxInspector.innerHTML = `
                    ${iconA ? `<img class="box-inspector-icon" src="${iconA}" alt="${box.name}">` : ''}
                    <div class="box-inspector-body">
                        <div class="box-inspector-title">🎁 組合箱：${box.name}（${box.collected}/${box.target}）</div>
                        <div class="box-inspector-clues">${summaries.join('｜')}</div>
                    </div>
                    <button type="button" class="box-inspector-close" aria-label="關閉線索">✕</button>
                `;
            } else {
                const clue = TidyHouseEngine.getCategoryClue(state, box.categoryId);
                const iconUrl = TidyHouseArt.renderItemIconDataUrl(box.categoryId, 0, 72);
                const parts = [];
                if (clue) {
                    parts.push(`場上剩餘 ${clue.totalRemaining} 件`);
                    if (clue.exposedCount > 0) parts.push(`可直接點 ${clue.exposedCount} 件`);
                    if (clue.blockedCount > 0) parts.push(`被壓住 ${clue.blockedCount} 件`);
                    if (clue.sealedCount > 0) parts.push(`封箱中 ${clue.sealedCount} 件`);
                    if (clue.inBagCount > 0) parts.push(`雜物袋內 ${clue.inBagCount} 件`);
                }
                boxInspector.innerHTML = `
                    ${iconUrl ? `<img class="box-inspector-icon" src="${iconUrl}" alt="${box.name}">` : ''}
                    <div class="box-inspector-body">
                        <div class="box-inspector-title">📦 ${box.name}（${box.collected}/${box.target}）</div>
                        <div class="box-inspector-clues">${parts.join('・') || '已全部歸位！'}</div>
                    </div>
                    <button type="button" class="box-inspector-close" aria-label="關閉線索">✕</button>
                `;
            }
            const closeBtn = boxInspector.querySelector('.box-inspector-close');
            if (closeBtn) closeBtn.addEventListener('click', hideBoxInspector);
            boxInspector.hidden = false;
        }

        function renderAchievementsModal() {
            if (!achieveList || !achieveProgress) return;
            const unlockedSet = new Set(progress.achievements || []);
            const total = TidyHouseEngine.ACHIEVEMENTS.length;
            achieveProgress.textContent = `${unlockedSet.size} / ${total}`;
            achieveList.innerHTML = '';
            for (const ach of TidyHouseEngine.ACHIEVEMENTS) {
                const isDone = unlockedSet.has(ach.id);
                const row = document.createElement('div');
                row.className = `achieve-item${isDone ? ' is-unlocked' : ''}`;
                row.innerHTML = `
                    <span class="achieve-item-icon">${ach.icon}</span>
                    <div class="achieve-item-text">
                        <div class="achieve-item-title">${ach.title}</div>
                        <div class="achieve-item-desc">${ach.desc}</div>
                    </div>
                    <span class="achieve-item-state">${isDone ? '✅' : '🔒'}</span>
                `;
                achieveList.appendChild(row);
            }
        }

        let selectedCozyDecorId = null;

        function updateLightingUI() {
            const modeObj = (TidyHouseEngine.LIGHTING_MODES || []).find((m) => m.id === progress.lighting)
                || { id: 'day', icon: '☀️', label: '暖陽早晨' };
            if (lightingToggleBtn) {
                lightingToggleBtn.textContent = modeObj.icon;
                lightingToggleBtn.title = `光影：${modeObj.label}（點擊切換）`;
                lightingToggleBtn.setAttribute('aria-label', `目前光影：${modeObj.label}，點擊切換`);
            }
            if (cozyRoomStage) {
                cozyRoomStage.dataset.lighting = progress.lighting || 'day';
            }
        }

        function switchAchieveTab(tabName) {
            const tab = tabName === 'cozy' ? 'cozy' : (tabName === 'stats' ? 'stats' : 'achieve');
            if (tabAchieveBtn) {
                tabAchieveBtn.classList.toggle('active', tab === 'achieve');
                tabAchieveBtn.setAttribute('aria-selected', String(tab === 'achieve'));
            }
            if (tabCozyBtn) {
                tabCozyBtn.classList.toggle('active', tab === 'cozy');
                tabCozyBtn.setAttribute('aria-selected', String(tab === 'cozy'));
            }
            if (tabStatsBtn) {
                tabStatsBtn.classList.toggle('active', tab === 'stats');
                tabStatsBtn.setAttribute('aria-selected', String(tab === 'stats'));
            }
            if (achievePanel) achievePanel.hidden = tab !== 'achieve';
            if (cozyHomePanel) cozyHomePanel.hidden = tab !== 'cozy';
            if (statsPanel) statsPanel.hidden = tab !== 'stats';
            if (tab === 'cozy') renderCozyHome();
            else if (tab === 'stats') renderStatsPanel();
            else renderAchievementsModal();
        }

        function renderStatsPanel() {
            if (!statsGrid || !dailyCalendarRow) return;
            const st = TidyHouseEngine.computeCareerStats(progress);
            if (statsStreakPill) statsStreakPill.textContent = `🔥 ${st.dailyStreak} 天連勝`;
            const cards = [
                { label: '🧹 累積收納物品', value: `${st.itemsCleared.toLocaleString()} 件` },
                { label: '📦 累積收滿箱數', value: `${st.boxesCleared.toLocaleString()} 箱` },
                { label: '🏡 通關房間 / 星等', value: `${st.clearedRoomCount}/${st.totalRooms}・⭐${st.totalStars}` },
                { label: '🔥 歷史最高連擊', value: `×${st.bestCombo}` },
                { label: '⏱️ 最速通關紀錄', value: st.fastestSec ? TidyHouseEngine.formatDurationLabel(st.fastestSec) : '尚無紀錄' },
                { label: '♾️ 無盡 / 限時紀錄', value: `${st.endlessBestBoxes}箱 / ${st.timedBestScore}分` }
            ];
            statsGrid.innerHTML = cards.map((c) => `
                <div class="stat-card">
                    <div class="stat-card-label">${c.label}</div>
                    <div class="stat-card-value">${c.value}</div>
                </div>
            `).join('');

            const cal = TidyHouseEngine.getRecentDailyCalendar(progress.dailyRecords, TidyHouseEngine.getTaiwanDateKey(), 7);
            dailyCalendarRow.innerHTML = cal.map((d) => `
                <div class="daily-cal-cell${d.cleared ? ' is-cleared' : ''}" title="${d.dateKey}${d.cleared ? `：最佳 ${TidyHouseEngine.formatDurationLabel(d.bestSec)}` : '：未打卡'}">
                    <span>${d.shortLabel}</span>
                    <span>${d.cleared ? '✅' : '·'}</span>
                </div>
            `).join('');
        }

        function renderCozyHome() {
            if (!cozyRoomStage || !cozyDecorList) return;
            const unlockedIds = new Set(TidyHouseEngine.getUnlockedDecorations(progress));
            const decors = TidyHouseEngine.COZY_DECORATIONS || [];
            if (cozyProgress) cozyProgress.textContent = `${unlockedIds.size} / ${decors.length}`;
            cozyRoomStage.dataset.lighting = progress.lighting || 'day';

            // Clean up any stale placed entries
            progress.cozyHome = (progress.cozyHome || []).filter((p) => unlockedIds.has(p.id));
            const placedMap = new Map(progress.cozyHome.map((p) => [p.id, p]));

            cozyRoomStage.innerHTML = '';
            for (const placed of progress.cozyHome) {
                const def = decors.find((d) => d.id === placed.id);
                if (!def) continue;
                const el = document.createElement('div');
                el.className = `cozy-placed-item${selectedCozyDecorId === placed.id ? ' is-selected' : ''}`;
                el.style.left = `${Math.round(placed.x * 100)}%`;
                el.style.top = `${Math.round(placed.y * 100)}%`;
                el.textContent = def.emoji;
                el.title = `${def.name}（點選後再點舞台移動位置）`;
                el.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    selectedCozyDecorId = selectedCozyDecorId === placed.id ? null : placed.id;
                    if (cozyHint) {
                        cozyHint.textContent = selectedCozyDecorId
                            ? `已選取「${def.emoji} ${def.name}」：點擊小屋內任一位置即可擺放！`
                            : '點選已解鎖擺飾即可放進小屋；點選擺飾後再點舞台可自由移動位置。';
                    }
                    renderCozyHome();
                });
                cozyRoomStage.appendChild(el);
            }

            cozyDecorList.innerHTML = '';
            for (const def of decors) {
                const isUnlocked = unlockedIds.has(def.id);
                const isPlaced = placedMap.has(def.id);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `cozy-decor-chip${isPlaced ? ' is-placed' : ''}`;
                btn.disabled = !isUnlocked;
                btn.title = isUnlocked ? (isPlaced ? '點擊從小屋收起' : '點擊放進小屋') : def.unlockHint;
                btn.innerHTML = `<span>${def.emoji} ${def.name}</span><span>${!isUnlocked ? '🔒' : (isPlaced ? '✓' : '＋')}</span>`;
                if (isUnlocked) {
                    btn.addEventListener('click', () => {
                        if (isPlaced) {
                            progress.cozyHome = progress.cozyHome.filter((p) => p.id !== def.id);
                            if (selectedCozyDecorId === def.id) selectedCozyDecorId = null;
                        } else {
                            progress.cozyHome.push({ id: def.id, x: def.defaultX, y: def.defaultY });
                            selectedCozyDecorId = def.id;
                        }
                        persistProgress();
                        renderCozyHome();
                    });
                }
                cozyDecorList.appendChild(btn);
            }
        }

        function checkAndAwardAchievements(runStats = {}) {
            const res = TidyHouseEngine.evaluateAchievements(progress, runStats);
            progress.achievements = res.unlocked;
            if (res.newlyUnlocked.length > 0) {
                persistProgress();
                const firstAch = TidyHouseEngine.ACHIEVEMENTS.find((a) => a.id === res.newlyUnlocked[0]);
                if (firstAch) {
                    spawnFloatingText(stageW * 0.5, stageH * 0.28, `🏆 解鎖：${firstAch.title}`, '#b45309');
                    setStatus(`🏆 恭喜解鎖新成就「${firstAch.icon} ${firstAch.title}」！`, 'success');
                }
            }
        }

        function triggerBoxPop(boxIndex, isEntering = false) {
            poppedBoxes.add(boxIndex);
            if (isEntering) {
                enteringBoxes.add(boxIndex);
                sealingBoxes.add(boxIndex);
            }
            setTimeout(() => {
                poppedBoxes.delete(boxIndex);
                enteringBoxes.delete(boxIndex);
                sealingBoxes.delete(boxIndex);
                renderBoxes();
            }, 340);
        }

        function renderNextBoxPeek() {
            if (!nextBoxPeek || !state) return;
            const nextBox = TidyHouseEngine.getNextQueuedBox(state);
            if (!nextBox) {
                nextBoxPeek.hidden = true;
                return;
            }
            nextBoxPeek.hidden = false;
            if (nextBox.kind === 'combo' && Array.isArray(nextBox.pair)) {
                const iconA = TidyHouseArt.renderItemIconDataUrl(nextBox.pair[0].categoryId, 0, 32);
                const iconB = TidyHouseArt.renderItemIconDataUrl(nextBox.pair[1].categoryId, 0, 32);
                nextBoxPeek.innerHTML = `
                    <span>👀 下一箱：🎁</span>
                    ${iconA ? `<img src="${iconA}" alt="">` : ''}
                    <span>＋</span>
                    ${iconB ? `<img src="${iconB}" alt="">` : ''}
                    <span>${nextBox.name}</span>
                `;
            } else {
                const iconUrl = TidyHouseArt.renderItemIconDataUrl(nextBox.categoryId, 0, 32);
                nextBoxPeek.innerHTML = `
                    <span>👀 下一箱：</span>
                    ${iconUrl ? `<img src="${iconUrl}" alt="">` : ''}
                    <span>${nextBox.name} ×${nextBox.target}</span>
                `;
            }
        }

        function renderBoxes() {
            if (!boxesRow || !state) return;
            boxesRow.innerHTML = '';
            state.activeBoxes.forEach((box, idx) => {
                const el = document.createElement('div');
                el.className = 'storage-box';
                if (poppedBoxes.has(idx)) el.classList.add('is-pop');
                if (enteringBoxes.has(idx)) el.classList.add('is-entering');
                if (sealingBoxes.has(idx)) el.classList.add('is-sealing');
                if (!box) {
                    el.classList.add('is-cleared');
                    el.innerHTML = `
                        <div class="storage-box-top">
                            <span class="storage-box-name">✅ 已完成</span>
                        </div>
                        <span class="storage-box-count">OK</span>
                    `;
                } else if (box.kind === 'combo' && Array.isArray(box.pair)) {
                    el.classList.add('is-combo');
                    const p0 = box.pair[0];
                    const p1 = box.pair[1];
                    const icon0 = TidyHouseArt.renderItemIconDataUrl(p0.categoryId, 0, 40);
                    const icon1 = TidyHouseArt.renderItemIconDataUrl(p1.categoryId, 0, 40);
                    el.title = `🎁 組合箱：點擊查看「${box.name}」線索`;
                    el.innerHTML = `
                        <div class="storage-box-top">
                            <span class="combo-icons">
                                ${icon0 ? `<img class="storage-box-icon" src="${icon0}" alt="${p0.name}">` : ''}
                                <span class="combo-plus">＋</span>
                                ${icon1 ? `<img class="storage-box-icon" src="${icon1}" alt="${p1.name}">` : ''}
                            </span>
                        </div>
                        <span class="combo-counts">
                            <span class="storage-box-count">${p0.collected}/${p0.target}</span>
                            <span class="storage-box-count">${p1.collected}/${p1.target}</span>
                        </span>
                    `;
                    el.addEventListener('click', () => showBoxInspector(box));
                } else {
                    const iconUrl = TidyHouseArt.renderItemIconDataUrl(box.categoryId, 0, 48);
                    el.title = `點擊查看「${box.name}」剩餘線索`;
                    el.innerHTML = `
                        <div class="storage-box-top">
                            ${iconUrl ? `<img class="storage-box-icon" src="${iconUrl}" alt="">` : ''}
                            <span class="storage-box-name">${box.name}</span>
                        </div>
                        <span class="storage-box-count">${box.collected}/${box.target}</span>
                    `;
                    el.addEventListener('click', () => showBoxInspector(box));
                }
                boxesRow.appendChild(el);
            });
            renderNextBoxPeek();
        }

        function renderTray() {
            if (!trayRow || !state) return;
            trayRow.innerHTML = '';
            const trayLimit = TidyHouseEngine.getTrayLimit(state);
            trayRow.classList.toggle('is-danger', state.tray.length >= trayLimit - 1);

            for (let i = 0; i < TidyHouseEngine.TRAY_CAPACITY; i++) {
                const slot = document.createElement('div');
                slot.className = 'tray-slot';
                slot.setAttribute('role', 'listitem');
                if (i >= trayLimit) {
                    slot.classList.add('is-locked');
                    const rem = Math.max(1, (state.trayUnlockAtBoxes || 2) - (state.completedCount || 0));
                    slot.title = `再收滿 ${rem} 箱自動解鎖第 7 格`;
                    slot.innerHTML = `<span class="tray-lock-label"><span>🔒</span><span>${rem}箱</span></span>`;
                    slot.addEventListener('click', () => {
                        showTrayTooltip(`🔒 再收滿 ${rem} 箱即可解鎖第 7 格暫存槽！`);
                    });
                } else {
                    const entry = state.tray[i];
                    if (entry) {
                        slot.classList.add('has-item');
                        slot.title = entry.name;
                        const iconUrl = TidyHouseArt.renderItemIconDataUrl(entry.categoryId, entry.variant || 0, 48);
                        const img = document.createElement('img');
                        img.src = iconUrl;
                        img.alt = entry.name;
                        slot.appendChild(img);
                        slot.addEventListener('click', () => {
                            showTrayTooltip(entry.name);
                        });
                    }
                }
                trayRow.appendChild(slot);
            }
        }

        function getTotalStars() {
            return TidyHouseEngine.ROOMS.reduce((sum, r) => sum + Math.min(3, Number(progress.roomStars[r.id]) || 0), 0);
        }

        function updateTimerBadge() {
            if (!timerBadge) return;
            if (progress.mode === 'free' && !activeChallenge) {
                timerBadge.hidden = true;
                timerBadge.classList.remove('is-urgent');
                return;
            }
            timerBadge.hidden = false;
            if (activeChallenge) {
                timerBadge.textContent = `⚔️ ${TidyHouseEngine.formatClock(elapsedSec)}`;
                timerBadge.classList.remove('is-urgent');
            } else if (progress.mode === 'timed') {
                timerBadge.textContent = `⚡ ${TidyHouseEngine.formatClock(timeLeftSec)}`;
                timerBadge.classList.toggle('is-urgent', timeLeftSec <= 10 && state && state.status === 'playing');
            } else if (progress.mode === 'endless') {
                timerBadge.textContent = `♾️ W${state?.endlessWave || 1}・${state?.completedCount || 0}箱`;
                timerBadge.classList.remove('is-urgent');
            } else {
                timerBadge.textContent = `⏱️ ${TidyHouseEngine.formatClock(elapsedSec)}`;
                timerBadge.classList.remove('is-urgent');
            }
        }

        function awardTimeBonus(completedCount) {
            if (progress.mode !== 'timed' || completedCount <= 0) return 0;
            const bonus = completedCount * TidyHouseEngine.TIME_ATTACK_BOX_BONUS_SEC;
            timeLeftSec += bonus;
            spawnFloatingText(stageW * 0.5, 52, `⚡ +${bonus}秒!`, '#0284c7');
            updateTimerBadge();
            return bonus;
        }

        function updateHUD() {
            if (!state) return;
            const pct = TidyHouseEngine.getCleanlinessPercent(state);
            const inFever = state.combo >= TidyHouseEngine.FEVER_COMBO_THRESHOLD && state.status === 'playing';

            if (organizerHeader) organizerHeader.classList.toggle('is-fever', inFever);
            if (feverPill) {
                feverPill.hidden = !inFever;
                if (inFever) feverPill.textContent = `🔥 整理狂熱 ×2（連擊 ${state.combo}）`;
            }

            updateTimerBadge();
            updateLightingUI();
            if (starsBadge) {
                starsBadge.hidden = progress.mode !== 'free' || Boolean(activeChallenge);
                starsBadge.textContent = `⭐ ${getTotalStars()}/${TidyHouseEngine.ROOMS.length * 3}`;
            }
            if (queueBadge) {
                queueBadge.textContent = progress.mode === 'endless'
                    ? `♾️ ${state.completedCount}箱`
                    : `📦 ${state.completedCount}/${state.totalBoxes}`;
            }
            if (cleanBadge) {
                cleanBadge.textContent = progress.mode === 'endless'
                    ? `🏆 ${state.score}`
                    : `✨ ${pct}%`;
            }
            if (cleanProgressFill) cleanProgressFill.style.width = `${pct}%`;

            if (undoBtn) undoBtn.disabled = state.undoStack.length === 0 || state.status !== 'playing';
            if (undoCountBadge) {
                undoCountBadge.hidden = state.undoStack.length === 0;
                undoCountBadge.textContent = String(state.undoStack.length);
            }
            if (shuffleBtn) shuffleBtn.disabled = (state.shufflesLeft || 0) <= 0 || state.status !== 'playing';
            if (shuffleBadge) shuffleBadge.textContent = String(state.shufflesLeft || 0);
            if (magnetBtn) magnetBtn.disabled = state.magnetsLeft <= 0 || state.status === 'won';
            if (magnetBadge) magnetBadge.textContent = String(state.magnetsLeft);

            if (soundToggleBtn) {
                soundToggleBtn.textContent = audio.isEnabled() ? '🔊' : '🔇';
                soundToggleBtn.setAttribute('aria-pressed', String(audio.isEnabled()));
            }
            if (ambientToggleBtn) {
                ambientToggleBtn.classList.toggle('is-active', Boolean(progress.ambientOn && audio.isEnabled()));
                ambientToggleBtn.setAttribute('aria-pressed', String(Boolean(progress.ambientOn)));
            }

            for (const mtab of modeTabs) {
                const active = !activeChallenge && mtab.dataset.mode === progress.mode;
                mtab.classList.toggle('active', active);
                mtab.setAttribute('aria-pressed', String(active));
            }

            const isDaily = !activeChallenge && progress.mode === 'daily';
            if (roomTabsWrap) roomTabsWrap.hidden = isDaily || Boolean(activeChallenge);
            if (dailyBanner) {
                dailyBanner.hidden = !isDaily;
                if (isDaily) {
                    const spec = TidyHouseEngine.getDailySpec(state.dateKey);
                    const rec = progress.dailyRecords[spec.dateKey];
                    const streak = TidyHouseEngine.computeDailyStreak(progress.dailyRecords, spec.dateKey);
                    const streakText = streak > 0 ? `🔥 連勝 ${streak} 天・` : '';
                    if (dailyBannerTitle) {
                        dailyBannerTitle.textContent = `📅 ${spec.dateKey}｜${spec.room.icon} ${spec.room.name}`;
                    }
                    if (dailyBannerBest) {
                        dailyBannerBest.textContent = rec
                            ? `${streakText}🏆 最佳 ${TidyHouseEngine.formatDurationLabel(rec.bestSec)}`
                            : `${streakText}今日尚未通關`;
                    }
                }
            }
            if (challengeBanner) {
                challengeBanner.hidden = !activeChallenge;
                if (activeChallenge && challengeBannerText) {
                    const cRoom = TidyHouseEngine.getRoom(activeChallenge.roomId);
                    const targetParts = [];
                    if (activeChallenge.targetSec > 0) targetParts.push(`目標 ${TidyHouseEngine.formatDurationLabel(activeChallenge.targetSec)}`);
                    if (activeChallenge.targetScore > 0) targetParts.push(`${activeChallenge.targetScore} 分`);
                    challengeBannerText.textContent = `⚔️ 好友PK：${cRoom.icon} ${cRoom.name}${targetParts.length ? `｜${targetParts.join(' / ')}` : ''}`;
                }
            }

            for (const tab of roomTabs) {
                const active = tab.dataset.room === progress.roomId;
                tab.classList.toggle('active', active);
                tab.classList.toggle('is-cleared', progress.clearedRooms.includes(tab.dataset.room));
                tab.setAttribute('aria-pressed', String(active));
            }

            renderBoxes();
            renderTray();
        }

        function resizeCanvas() {
            canvas.style.width = '100%';
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            stageW = Math.max(260, Math.floor(stageWrap.clientWidth || 340));
            stageH = Math.max(240, Math.min(340, Math.floor(window.innerHeight * 0.35)));
            canvas.width = Math.floor(stageW * dpr);
            canvas.height = Math.floor(stageH * dpr);
            canvas.style.width = `${stageW}px`;
            canvas.style.height = `${stageH}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            clampCamera();
        }

        function computeStarCount() {
            if (!state) return 3;
            if (state.hintsUsed === 0 && state.magnetsLeft >= 1) return 3;
            if (state.hintsUsed <= 2) return 2;
            return 1;
        }

        function computeStarRating() {
            const n = computeStarCount();
            return '⭐'.repeat(n) + '☆'.repeat(3 - n);
        }

        function triggerWinSequence() {
            timerRunning = false;
            hideBoxInspector();
            resetCamera();
            afterSnapshotUrl = captureRoomSnapshot(false);
            winSweepStart = performance.now();
            spawnSparkles(stageW * 0.25, stageH * 0.45, '#fde047', 18);
            spawnSparkles(stageW * 0.75, stageH * 0.45, '#34d399', 18);
            audio.playWin();
            vibrate([20, 40, 25]);
            setStatus('✨ 閃亮掃光！看看房間變得多乾淨！', 'success');

            setTimeout(() => {
                if (!state || state.status !== 'won') return;
                showWinOverlay();
            }, WIN_SWEEP_DURATION);
        }

        function showWinOverlay() {
            const room = TidyHouseEngine.getRoom(progress.roomId);
            const starCount = computeStarCount();
            if (!progress.clearedRooms.includes(room.id)) {
                progress.clearedRooms.push(room.id);
            }
            progress.roomStars[room.id] = Math.max(Number(progress.roomStars[room.id]) || 0, starCount);

            // Lifetime career stats
            const cleanSec = Math.max(0.1, Number(elapsedSec.toFixed(1)));
            progress.stats.runsWon = (progress.stats.runsWon || 0) + 1;
            progress.stats.bestCombo = Math.max(progress.stats.bestCombo || 0, state.maxCombo || 0);
            if (!progress.stats.fastestSec || cleanSec < progress.stats.fastestSec) {
                progress.stats.fastestSec = cleanSec;
            }

            let extraScoreNote = '';
            let pkOutcome = null;
            if (activeChallenge) {
                pkOutcome = TidyHouseEngine.evaluateChallengeOutcome(activeChallenge, cleanSec, state.score);
                extraScoreNote = pkOutcome && activeChallenge.targetSec > 0
                    ? (pkOutcome.won
                        ? `・⚔️ PK 獲勝（快 ${Math.abs(pkOutcome.fasterBySec).toFixed(1)} 秒）`
                        : `・⚔️ 差 ${Math.abs(pkOutcome.fasterBySec).toFixed(1)} 秒追平好友`)
                    : `・耗時 ${TidyHouseEngine.formatDurationLabel(cleanSec)}`;
            } else if (progress.mode === 'timed') {
                const timeBonus = Math.round(timeLeftSec) * 10;
                state.score += timeBonus;
                if (state.score > progress.timedBestScore) progress.timedBestScore = state.score;
                extraScoreNote = `・剩餘 ${Math.ceil(timeLeftSec)} 秒（+${timeBonus}分）`;
            } else if (progress.mode === 'daily') {
                const key = state.dateKey || TidyHouseEngine.getTaiwanDateKey();
                const prev = progress.dailyRecords[key];
                progress.dailyRecords[key] = {
                    bestSec: prev ? Math.min(prev.bestSec, cleanSec) : cleanSec,
                    bestScore: prev ? Math.max(prev.bestScore, state.score) : state.score,
                    stars: prev ? Math.max(prev.stars, starCount) : starCount
                };
                extraScoreNote = `・耗時 ${TidyHouseEngine.formatDurationLabel(cleanSec)}`;
            } else {
                extraScoreNote = `・耗時 ${TidyHouseEngine.formatDurationLabel(cleanSec)}`;
            }
            checkAndAwardAchievements({
                won: true,
                mode: progress.mode,
                score: state.score,
                maxCombo: state.maxCombo || 0,
                usedTray: Boolean(state.usedTray),
                todayKey: state.dateKey || TidyHouseEngine.getTaiwanDateKey()
            });
            persistProgress();

            const stars = computeStarRating();
            if (winStars) winStars.textContent = stars;
            if (winTitle) {
                winTitle.textContent = activeChallenge
                    ? (pkOutcome && pkOutcome.won ? '⚔️ 好友 PK 挑戰成功！' : '⚔️ 好友 PK 完成！')
                    : progress.mode === 'daily'
                        ? `📅 每日挑戰通關！`
                        : progress.mode === 'timed'
                            ? `⚡ 限時快手通關！`
                            : `${room.icon} ${room.name}整理完成！`;
            }
            if (winStats) {
                winStats.textContent = `${state.moves} 步・連擊 ×${state.maxCombo || 0}・${state.score} 分${extraScoreNote}`;
            }
            if (nextRoomBtn) {
                nextRoomBtn.textContent = activeChallenge
                    ? '🔄 再挑戰一次同種子'
                    : progress.mode === 'daily'
                        ? '🔄 再挑戰刷新秒數'
                        : '✨ 整理下一間房間';
            }

            if (compareWrap && compareBeforeImg && compareAfterImg && beforeSnapshotUrl && afterSnapshotUrl) {
                compareBeforeImg.src = beforeSnapshotUrl;
                compareAfterImg.src = afterSnapshotUrl;
                if (compareSlider) compareSlider.value = '50';
                updateCompareSlider(50);
                compareWrap.hidden = false;
            } else if (compareWrap) {
                compareWrap.hidden = true;
            }

            if (winModal) winModal.hidden = false;
            updateHUD();
            setStatus(`🎉 太療癒了！「${room.name}」已經 100% 收納完畢（${stars}）！`, 'success');
        }

        function showFailOverlay(isTimeout = false) {
            timerRunning = false;
            const isEndless = progress.mode === 'endless';
            if (isEndless && state) {
                if (state.completedCount > progress.endlessBestBoxes) {
                    progress.endlessBestBoxes = state.completedCount;
                }
                if (state.score > progress.endlessBestScore) {
                    progress.endlessBestScore = state.score;
                }
                persistProgress();
            }
            if (failTitle) {
                failTitle.textContent = isTimeout
                    ? '⏰ 時間到！'
                    : isEndless
                        ? '♾️ 無盡整理結算！'
                        : '暫存槽已滿！';
            }
            if (failDesc) {
                if (isTimeout) {
                    failDesc.textContent = `90 秒限時結束！本局共清空 ${state.completedCount}/${state.totalBoxes} 箱、獲得 ${state.score} 分。`;
                } else if (isEndless) {
                    failDesc.textContent = `撐到第 ${state.endlessWave || 1} 波！共清空 ${state.completedCount} 箱、獲得 ${state.score} 分（個人最高 ${progress.endlessBestBoxes} 箱 / ${progress.endlessBestScore} 分）。`;
                } else {
                    failDesc.textContent = state.magnetsLeft > 0
                        ? '暫存槽已滿！可復原上一步，或使用「🧲 磁鐵救援」自動清出一批物品。'
                        : '暫存槽已滿！建議點擊「↩️ 復原上一步」或重新整理本房間。';
                }
            }
            if (failUndoBtn) {
                failUndoBtn.hidden = isTimeout;
                failUndoBtn.disabled = isTimeout || state.undoStack.length === 0;
            }
            if (failMagnetBtn) {
                failMagnetBtn.hidden = isTimeout || state.magnetsLeft <= 0;
                failMagnetBtn.disabled = isTimeout || state.magnetsLeft <= 0;
            }
            if (failModal) failModal.hidden = false;
            audio.playFail();
            updateHUD();
            setStatus(
                isTimeout
                    ? '⏰ 時間到！再挑戰一次拼更快手速！'
                    : isEndless
                        ? `♾️ 無盡整理結束！本局清空 ${state.completedCount} 箱（第 ${state.endlessWave || 1} 波）！`
                        : '⚠️ 暫存槽已滿！可復原上一步或使用磁鐵救援。',
                'warning'
            );
        }

        function loadRoom(roomId, roundOverride = null, modeOverride = null) {
            if (modeOverride && VALID_MODES.has(modeOverride)) {
                activeChallenge = null;
                progress.mode = modeOverride;
            }
            if (activeChallenge) {
                progress.roomId = activeChallenge.roomId;
                state = TidyHouseEngine.createLevel(activeChallenge.roomId, { seed: activeChallenge.seed });
                state.mode = 'challenge';
            } else if (progress.mode === 'daily') {
                state = TidyHouseEngine.createDailyLevel(TidyHouseEngine.getTaiwanDateKey());
                progress.roomId = state.roomId;
            } else if (progress.mode === 'endless') {
                progress.roomId = TidyHouseEngine.ROOM_MAP.has(roomId) ? roomId : 'living_room';
                if (roundOverride !== null) progress.round = roundOverride;
                state = TidyHouseEngine.createEndlessLevel(progress.roomId, { round: progress.round });
            } else {
                progress.roomId = TidyHouseEngine.ROOM_MAP.has(roomId) ? roomId : 'living_room';
                if (roundOverride !== null) progress.round = roundOverride;
                state = TidyHouseEngine.createLevel(progress.roomId, { round: progress.round });
                state.mode = progress.mode;
            }
            persistProgress();

            activeHintUid = null;
            activeHintBagId = null;
            hoveredUid = null;
            hoveredBagId = null;
            shakeUid = null;
            warnBlockerUids.clear();
            flyingItems = [];
            particles = [];
            floatingTexts = [];
            shuffleAnim = null;
            winSweepStart = 0;
            timerRunning = false;
            elapsedSec = 0;
            timeLeftSec = TidyHouseEngine.TIME_ATTACK_START_SEC;
            lastUrgentTickSec = 11;
            resetCamera();
            hideTrayTooltip();
            hideBoxInspector();
            if (winModal) winModal.hidden = true;
            if (failModal) failModal.hidden = true;
            if (achieveModal) achieveModal.hidden = true;

            resizeCanvas();
            beforeSnapshotUrl = captureRoomSnapshot(true);
            afterSnapshotUrl = '';
            audio.setAmbient(progress.ambientOn, progress.roomId);
            updateHUD();
            const room = TidyHouseEngine.getRoom(progress.roomId);
            if (activeChallenge) {
                const targetNote = activeChallenge.targetSec > 0 ? `目標 ${TidyHouseEngine.formatDurationLabel(activeChallenge.targetSec)}` : '同局種子對決';
                setStatus(`⚔️ 好友種子 PK（${room.icon} ${room.name}・${targetNote}）｜點擊任一物品開始計時！`);
            } else if (progress.mode === 'daily') {
                setStatus(`📅 每日整理挑戰（${state.dateKey}）｜點擊任一物品開始計時，拼最快通關！`);
            } else if (progress.mode === 'timed') {
                setStatus(`⚡ 限時快手模式（90 秒）｜每收滿 1 箱額外 +${TidyHouseEngine.TIME_ATTACK_BOX_BONUS_SEC} 秒，點擊物品開始倒數！`);
            } else if (progress.mode === 'endless') {
                const bestNote = progress.endlessBestBoxes > 0 ? `（個人最高 ${progress.endlessBestBoxes} 箱）` : '';
                setStatus(`♾️ 無盡整理模式${bestNote}｜每清空數箱將自動空降新一波雜物，挑戰最高箱數！`);
            } else {
                const sealedCount = state.items.filter((it) => it.sealed).length;
                const bagCount = (state.bags || []).filter((bg) => !bg.opened).length;
                const extras = [];
                if (sealedCount > 0) extras.push(`${sealedCount} 封箱`);
                if (bagCount > 0) extras.push(`${bagCount} 雜物袋`);
                setStatus(`${room.icon} ${room.name}｜${room.subtitle}${extras.length ? `（含 ${extras.join('＋')}）` : ''}`);
            }
        }

        function ensureTimerStarted() {
            if (!timerRunning && state && state.status === 'playing') {
                timerRunning = true;
                updateTimerBadge();
            }
        }

        function celebrateEndlessWave(waveInfo) {
            if (!waveInfo) return;
            audio.playUnlock();
            vibrate([12, 24, 18]);
            spawnSparkles(stageW * 0.5, stageH * 0.3, '#38bdf8', 18);
            spawnFloatingText(stageW * 0.5, stageH * 0.35, `🌊 第 ${waveInfo.wave} 波空降！`, '#0284c7');
        }

        function celebrateTrayUnlock() {
            audio.playUnlock();
            vibrate([15, 25, 15]);
            spawnSparkles(stageW * 0.88, 22, '#facc15', 16);
            spawnFloatingText(stageW * 0.5, 42, '🔓 第 7 格暫存槽解鎖！', '#b45309');
        }

        function handleCanvasTap(px, py) {
            audio.unlock();
            if (!state || state.status !== 'playing') return;
            hideTrayTooltip();
            hideBoxInspector();

            const { wx, wy } = screenToWorld(px, py);
            const nx = wx / stageW;
            const ny = wy / stageH;

            // Check both topmost item and topmost unopened Mystery Bag and pick whichever has higher zIndex
            const pickedItem = TidyHouseEngine.pickItemAt(state.items, nx, ny);
            const pickedBag = TidyHouseEngine.pickBagAt(state.bags, nx, ny);

            // Check hidden room mascot easter egg when not obscured by an item/bag
            if (!pickedItem && !pickedBag) {
                const pickedMascot = TidyHouseEngine.pickMascotAt(state, nx, ny);
                if (pickedMascot) {
                    const mRes = TidyHouseEngine.claimMascot(state);
                    if (mRes.ok) {
                        const { sx, sy } = worldToScreen(mRes.mascot.x * stageW, mRes.mascot.y * stageH);
                        spawnSparkles(sx, sy, '#facc15', 18);
                        spawnSparkles(sx, sy, '#fb7185', 10);
                        const toolNote = mRes.bonusTool === 'magnet'
                            ? '＋1 磁鐵'
                            : mRes.bonusTool === 'shuffle'
                                ? '＋1 洗牌'
                                : '';
                        spawnFloatingText(sx, sy - 14, `${mRes.mascot.emoji} +120${toolNote}`, '#b45309');
                        audio.playMascot();
                        vibrate([15, 30, 15]);
                        if (!progress.mascotsFound.includes(mRes.mascot.id)) {
                            progress.mascotsFound.push(mRes.mascot.id);
                            persistProgress();
                        }
                        checkAndAwardAchievements({ maxCombo: state.maxCombo || 0 });
                        updateHUD();
                        setStatus(`🎉 發現隱藏彩蛋「${mRes.mascot.emoji} ${mRes.mascot.name}」！獲得 +120 分${toolNote ? `與 ${toolNote}` : ''}！`, 'success');
                    }
                }
                return;
            }

            if (pickedBag && (!pickedItem || pickedBag.zIndex >= pickedItem.zIndex)) {
                const bagRes = TidyHouseEngine.openBag(state, pickedBag.id);
                if (bagRes.ok) {
                    ensureTimerStarted();
                    activeHintUid = null;
                    activeHintBagId = null;
                    warnBlockerUids.clear();
                    const { sx, sy } = worldToScreen(bagRes.bag.x * stageW, bagRes.bag.y * stageH);
                    spawnSparkles(sx, sy, '#a855f7', 16);
                    spawnSparkles(sx, sy, '#fde047', 10);
                    spawnFloatingText(sx, sy - 12, '🛍️ 展開 +2 件!', '#7c3aed');
                    audio.playUnzip();
                    vibrate(12);
                    updateHUD();
                    const names = bagRes.revealedItems.map((it) => it.name).join('、');
                    setStatus(`🛍️ 拉開摺疊雜物袋，發現了「${names}」！`, 'success');
                }
                return;
            }

            const picked = pickedItem;
            const result = TidyHouseEngine.collectItem(state, picked.uid);
            if (!result.ok) {
                if (result.reason === 'sealed') {
                    shakeUid = picked.uid;
                    shakeUntil = performance.now() + 280;
                    audio.playBlocked();
                    vibrate([10, 20, 10]);
                    setStatus(`📦 封箱紙箱！再收納 ${result.sealRemaining} 件目標物即可自動拆箱！`, 'warning');
                } else if (result.reason === 'blocked') {
                    shakeUid = picked.uid;
                    shakeUntil = performance.now() + 280;
                    const blockers = TidyHouseEngine.getBlockingItems(state.items, picked.uid);
                    warnBlockerUids = new Set(blockers.map((b) => b.uid));
                    warnBlockerUntil = performance.now() + 750;
                    audio.playBlocked();
                    vibrate([10, 20, 10]);
                    const topBlockerName = blockers[0]?.sealed ? '封箱紙箱' : (blockers[0]?.name || '上方雜物');
                    setStatus(`「${picked.name}」被「${topBlockerName}」壓住了！先點開橘框標記的物品。`, 'warning');
                } else if (result.reason === 'tray_full') {
                    shakeUid = picked.uid;
                    shakeUntil = performance.now() + 280;
                    audio.playBlocked();
                    vibrate([12, 24, 12]);
                    const limit = TidyHouseEngine.getTrayLimit(state);
                    setStatus(`暫存槽已滿（${limit}/${limit}），只能收集符合上方 3 個收納箱的物品！`, 'warning');
                }
                return;
            }

            ensureTimerStarted();
            activeHintUid = null;
            activeHintBagId = null;
            warnBlockerUids.clear();
            const { sx: itemPx, sy: itemPy } = worldToScreen(result.item.x * stageW, result.item.y * stageH);

            if (result.action === 'to_box') {
                progress.stats.itemsCleared = (progress.stats.itemsCleared || 0) + 1 + (result.vacuumed?.length || 0);
                if (result.completedBoxes.length > 0) {
                    progress.stats.boxesCleared = (progress.stats.boxesCleared || 0) + result.completedBoxes.length;
                }
                if ((state.combo || 0) > (progress.stats.bestCombo || 0)) {
                    progress.stats.bestCombo = state.combo;
                }
                spawnFlyAnimation(result.item, 'box', result.boxIndex);
                spawnSparkles(itemPx, itemPy, result.inFever ? '#f97316' : '#34d399', result.inFever ? 16 : 11);
                if (result.feverTriggered) {
                    spawnFloatingText(itemPx, itemPy - 16, '🔥 整理狂熱 ×2!', '#dc2626');
                    audio.playFever();
                    vibrate([15, 25, 15]);
                } else if (result.inFever) {
                    spawnFloatingText(itemPx, itemPy - 14, `🔥 +${result.pointsEarned}`, '#ea580c');
                    vibrate(10);
                } else if (state.combo >= 2) {
                    spawnFloatingText(itemPx, itemPy - 12, `✨ ×${state.combo}`, '#ea580c');
                    vibrate(10);
                } else {
                    spawnFloatingText(itemPx, itemPy - 10, `+${result.pointsEarned}`, '#15803d');
                    vibrate(8);
                }
                handleUnsealedEffects(result.unsealedItems);
                if (result.trayUnlocked) celebrateTrayUnlock();
                if (result.waveSpawned) celebrateEndlessWave(result.waveSpawned);

                if (result.completedBoxes.length > 0) {
                    result.completedBoxes.forEach((cb) => triggerBoxPop(cb.boxIndex, true));
                    awardTimeBonus(result.completedBoxes.length);
                    audio.playBoxComplete();
                    vibrate(18);
                    const names = result.completedBoxes.map((b) => b.name).join('、');
                    const vacText = result.vacuumed.length > 0 ? `，暫存槽自動吸入 ${result.vacuumed.length} 件！` : '！';
                    if (result.vacuumed.length > 0) {
                        spawnFloatingText(stageW * 0.5, 34, `✨ 自動歸位 +${result.vacuumed.length}`, '#0f766e');
                    }
                    setStatus(`📦 「${names}」整箱收滿${vacText}`, 'success');
                } else if (result.feverTriggered) {
                    triggerBoxPop(result.boxIndex, false);
                    setStatus('🔥 連擊 ×5 觸發「整理狂熱」！連續正確收納分數全部雙倍！', 'success');
                } else if (result.unsealedItems && result.unsealedItems.length > 0) {
                    triggerBoxPop(result.boxIndex, false);
                    setStatus(`📦 拆開了 ${result.unsealedItems.length} 個封箱紙箱！裡面物品已可點選。`, 'success');
                } else {
                    triggerBoxPop(result.boxIndex, false);
                    audio.playCollect(state.combo, result.inFever);
                    setStatus(`✅ 收納了「${result.item.name}」！${state.combo >= 3 ? `（連擊 ×${state.combo}）` : ''}`);
                }
            } else {
                spawnFlyAnimation(result.item, 'tray', result.trayIndex);
                spawnFloatingText(itemPx, itemPy - 8, '暫存', '#b45309');
                audio.playToTray();
                vibrate(8);
                const limit = TidyHouseEngine.getTrayLimit(state);
                setStatus(`📥 已將「${result.item.name}」放入暫存槽（${state.tray.length}/${limit}）。`);
            }

            updateHUD();
            if (result.status === 'won') {
                setTimeout(triggerWinSequence, 240);
            } else if (result.status === 'lost') {
                setTimeout(showFailOverlay, 260);
            }
        }

        // Long-press 1.8x floating magnifier loupe state
        const loupe = { active: false, px: 0, py: 0, timer: null };
        function cancelLoupe() {
            if (loupe.timer) {
                clearTimeout(loupe.timer);
                loupe.timer = null;
            }
            loupe.active = false;
        }

        // Pointer handling: tap, long-press magnifier, 1-finger drag-pan when zoomed, 2-finger pinch-zoom
        canvas.addEventListener('pointerdown', (e) => {
            canvas.setPointerCapture(e.pointerId);
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            activePointers.set(e.pointerId, { x: px, y: py });

            if (activePointers.size === 1) {
                wasPinching = false;
                dragStart = { x: px, y: py, camX: cam.x, camY: cam.y };
                dragMoved = 0;
                cancelLoupe();
                loupe.px = px;
                loupe.py = py;
                loupe.timer = setTimeout(() => {
                    if (activePointers.size === 1 && !wasPinching && dragMoved < 9 && state && state.status === 'playing') {
                        loupe.active = true;
                    }
                }, 240);
            } else if (activePointers.size === 2) {
                cancelLoupe();
                wasPinching = true;
                const pts = Array.from(activePointers.values());
                pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
                pinchStartScale = cam.scale;
            }
        });

        canvas.addEventListener('pointermove', (e) => {
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;

            if (activePointers.has(e.pointerId)) {
                activePointers.set(e.pointerId, { x: px, y: py });
                if (activePointers.size === 2) {
                    cancelLoupe();
                    const pts = Array.from(activePointers.values());
                    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
                    const midX = (pts[0].x + pts[1].x) / 2;
                    const midY = (pts[0].y + pts[1].y) / 2;
                    zoomAround(pinchStartScale * (dist / pinchStartDist), midX, midY);
                    return;
                }
                if (activePointers.size === 1 && dragStart) {
                    const dx = px - dragStart.x;
                    const dy = py - dragStart.y;
                    dragMoved = Math.max(dragMoved, Math.hypot(dx, dy));
                    if (loupe.active) {
                        loupe.px = px;
                        loupe.py = py;
                        return;
                    }
                    if (cam.scale > 1.02 && dragMoved >= 6) {
                        cancelLoupe();
                        cam.x = dragStart.camX + dx;
                        cam.y = dragStart.camY + dy;
                        clampCamera();
                        return;
                    }
                    if (dragMoved >= 10) cancelLoupe();
                }
            }

            if (!state || state.status !== 'playing' || e.pointerType === 'touch') return;
            const { wx, wy } = screenToWorld(px, py);
            const pickedItem = TidyHouseEngine.pickItemAt(state.items, wx / stageW, wy / stageH);
            const pickedBag = TidyHouseEngine.pickBagAt(state.bags, wx / stageW, wy / stageH);
            if (pickedBag && (!pickedItem || pickedBag.zIndex >= pickedItem.zIndex)) {
                hoveredBagId = pickedBag.id;
                hoveredUid = null;
            } else {
                hoveredBagId = null;
                hoveredUid = pickedItem ? pickedItem.uid : null;
            }
        });

        function handlePointerEnd(e) {
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const wasActive = activePointers.has(e.pointerId);
            const wasLoupe = loupe.active;
            activePointers.delete(e.pointerId);
            cancelLoupe();

            if (wasActive && activePointers.size === 0) {
                if (!wasPinching && (wasLoupe || dragMoved < 9)) {
                    handleCanvasTap(px, py);
                }
                dragStart = null;
                dragMoved = 0;
                wasPinching = false;
            }
        }

        canvas.addEventListener('pointerup', handlePointerEnd);
        canvas.addEventListener('pointercancel', (e) => {
            activePointers.delete(e.pointerId);
            cancelLoupe();
            if (activePointers.size === 0) {
                dragStart = null;
                dragMoved = 0;
                wasPinching = false;
            }
        });

        canvas.addEventListener('pointerleave', () => {
            hoveredUid = null;
            hoveredBagId = null;
        });

        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const delta = e.deltaY < 0 ? 0.22 : -0.22;
            zoomAround(cam.scale + delta, px, py);
        }, { passive: false });

        if (zoomInBtn) zoomInBtn.addEventListener('click', () => zoomAround(cam.scale + 0.35));
        if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => zoomAround(cam.scale - 0.35));
        if (zoomResetBtn) zoomResetBtn.addEventListener('click', resetCamera);

        if (compareSlider) {
            compareSlider.addEventListener('input', (e) => {
                updateCompareSlider(e.target.value);
            });
        }

        for (const tab of modeTabs) {
            tab.addEventListener('click', () => {
                audio.unlock();
                loadRoom(progress.roomId, 1, tab.dataset.mode);
            });
        }

        for (const tab of roomTabs) {
            tab.addEventListener('click', () => {
                audio.unlock();
                loadRoom(tab.dataset.room, 1);
            });
        }

        if (soundToggleBtn) {
            soundToggleBtn.addEventListener('click', () => {
                audio.setEnabled(!audio.isEnabled());
                audio.setAmbient(progress.ambientOn, progress.roomId);
                updateHUD();
            });
        }

        if (ambientToggleBtn) {
            ambientToggleBtn.addEventListener('click', () => {
                audio.unlock();
                progress.ambientOn = !progress.ambientOn;
                persistProgress();
                audio.setAmbient(progress.ambientOn, progress.roomId);
                updateHUD();
                setStatus(progress.ambientOn ? '🎵 已開啟療癒房間環境白噪音。' : '🎵 已關閉房間環境音。');
            });
        }

        if (lightingToggleBtn) {
            lightingToggleBtn.addEventListener('click', () => {
                const modes = TidyHouseEngine.LIGHTING_MODES || [];
                const idx = modes.findIndex((m) => m.id === progress.lighting);
                const next = modes[(idx + 1) % modes.length] || { id: 'day', icon: '☀️', label: '暖陽早晨' };
                progress.lighting = next.id;
                persistProgress();
                updateLightingUI();
                setStatus(`${next.icon} 已切換光影氛圍為「${next.label}」！`);
            });
        }

        if (achieveBtn) {
            achieveBtn.addEventListener('click', () => {
                hideBoxInspector();
                switchAchieveTab('achieve');
                if (achieveModal) achieveModal.hidden = false;
            });
        }

        if (tabAchieveBtn) {
            tabAchieveBtn.addEventListener('click', () => switchAchieveTab('achieve'));
        }

        if (tabCozyBtn) {
            tabCozyBtn.addEventListener('click', () => switchAchieveTab('cozy'));
        }

        if (tabStatsBtn) {
            tabStatsBtn.addEventListener('click', () => switchAchieveTab('stats'));
        }

        if (copyStatsBtn) {
            copyStatsBtn.addEventListener('click', () => {
                const st = TidyHouseEngine.computeCareerStats(progress);
                const fastest = st.fastestSec ? TidyHouseEngine.formatDurationLabel(st.fastestSec) : '尚無';
                const report = `🧹 安姆工具箱《尋物收納屋》整理師生涯報告\n🏡 通關房間：${st.clearedRoomCount}/${st.totalRooms}（⭐ ${st.totalStars}/${st.maxStars}）\n📦 累積收納：${st.itemsCleared} 件 / ${st.boxesCleared} 箱\n🔥 最高連擊：×${st.bestCombo}｜最速通關：${fastest}\n📅 每日連勝：${st.dailyStreak} 天｜♾️ 無盡最高：${st.endlessBestBoxes} 箱`;
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(report).then(() => {
                        setStatus('📋 已複製整理師生涯報告！', 'success');
                    }).catch(() => setStatus(report, 'success'));
                } else {
                    setStatus(report, 'success');
                }
            });
        }

        if (exitChallengeBtn) {
            exitChallengeBtn.addEventListener('click', () => {
                activeChallenge = null;
                try {
                    if (window.history && window.history.replaceState) {
                        window.history.replaceState({}, '', window.location.pathname);
                    }
                } catch (_) {
                    // ignore history errors
                }
                loadRoom(progress.roomId, 1, 'free');
            });
        }

        if (cozyRoomStage) {
            cozyRoomStage.addEventListener('click', (ev) => {
                if (!selectedCozyDecorId) return;
                const rect = cozyRoomStage.getBoundingClientRect();
                const nx = Math.max(0.10, Math.min(0.90, (ev.clientX - rect.left) / rect.width));
                const ny = Math.max(0.24, Math.min(0.86, (ev.clientY - rect.top) / rect.height));
                const item = (progress.cozyHome || []).find((p) => p.id === selectedCozyDecorId);
                if (item) {
                    item.x = Number(nx.toFixed(3));
                    item.y = Number(ny.toFixed(3));
                    persistProgress();
                    renderCozyHome();
                }
            });
        }

        if (achieveCloseBtn) {
            achieveCloseBtn.addEventListener('click', () => {
                if (achieveModal) achieveModal.hidden = true;
            });
        }

        function performUndo() {
            audio.unlock();
            const res = TidyHouseEngine.undo(state);
            if (!res.ok) return;
            activeHintUid = null;
            activeHintBagId = null;
            warnBlockerUids.clear();
            shuffleAnim = null;
            winSweepStart = 0;
            if (failModal) failModal.hidden = true;
            if (winModal) winModal.hidden = true;
            updateHUD();
            setStatus('已復原上一步。');
        }

        function performShuffle() {
            audio.unlock();
            const res = TidyHouseEngine.useShuffle(state);
            if (!res.ok) return;
            ensureTimerStarted();
            activeHintUid = null;
            activeHintBagId = null;
            warnBlockerUids.clear();
            if (failModal) failModal.hidden = true;
            shuffleAnim = {
                start: performance.now(),
                duration: 320,
                itemMap: new Map(res.moves.map((m) => [m.uid, m])),
                bagMap: new Map(res.bagMoves.map((m) => [m.id, m]))
            };
            spawnSparkles(stageW * 0.5, stageH * 0.5, '#5eead4', 18);
            spawnFloatingText(stageW * 0.5, stageH * 0.45, '🌪️ 整理洗牌！', '#0f766e');
            audio.playShuffle();
            vibrate(14);
            updateHUD();
            setStatus('🌪️ 已重新攤平剩餘雜物，目標物品已浮到最上層！', 'success');
        }

        function performMagnet() {
            audio.unlock();
            const res = TidyHouseEngine.useMagnet(state, 3);
            if (!res.ok) return;
            ensureTimerStarted();
            progress.stats.itemsCleared = (progress.stats.itemsCleared || 0) + res.pulled.length + (res.vacuumed?.length || 0);
            if (res.completedBoxes.length > 0) {
                progress.stats.boxesCleared = (progress.stats.boxesCleared || 0) + res.completedBoxes.length;
            }
            activeHintUid = null;
            activeHintBagId = null;
            warnBlockerUids.clear();
            if (failModal) failModal.hidden = true;
            for (const p of res.pulled) {
                const { sx, sy } = worldToScreen(p.item.x * stageW, p.item.y * stageH);
                spawnFlyAnimation(p.item, 'box', p.boxIndex);
                spawnSparkles(sx, sy, '#fb7185', 10);
                spawnFloatingText(sx, sy - 10, '🧲 +20', '#be123c');
                triggerBoxPop(p.boxIndex, res.completedBoxes.some((cb) => cb.boxIndex === p.boxIndex));
            }
            if (res.completedBoxes.length > 0) {
                awardTimeBonus(res.completedBoxes.length);
            }
            if (res.trayUnlocked) celebrateTrayUnlock();
            if (res.waveSpawned) celebrateEndlessWave(res.waveSpawned);
            handleUnsealedEffects(res.unsealedItems);
            audio.playBoxComplete();
            vibrate(18);
            updateHUD();
            setStatus(`🧲 磁鐵吸取了 ${res.pulled.length} 件目標物品！${res.vacuumed.length > 0 ? `暫存槽再自動歸位 ${res.vacuumed.length} 件！` : ''}`, 'success');
            if (res.status === 'won') {
                setTimeout(triggerWinSequence, 260);
            }
        }

        function triggerHint() {
            audio.unlock();
            if (!state || state.status !== 'playing') return;
            const hint = TidyHouseEngine.findHint(state);
            if (!hint) return;
            state.hintsUsed++;
            activeHintUid = hint.uid || null;
            activeHintBagId = hint.bagId || null;
            if (hint.kind === 'collect') {
                setStatus(`🔍 提示：點選發光的「${hint.categoryName}」直接收入收納箱！`, 'success');
            } else if (hint.kind === 'open_bag') {
                setStatus('🔍 提示：點選發光的「🛍️ 摺疊雜物袋」拉開拉鍊，裡面藏著目標物！', 'success');
            } else {
                setStatus(`🔍 提示：先移開壓在上面的「${hint.categoryName}」，就能拿到底下的「${hint.uncoversName}」！`, 'warning');
            }
        }

        if (undoBtn) undoBtn.addEventListener('click', performUndo);
        if (failUndoBtn) failUndoBtn.addEventListener('click', performUndo);
        if (shuffleBtn) shuffleBtn.addEventListener('click', performShuffle);
        if (magnetBtn) magnetBtn.addEventListener('click', performMagnet);
        if (failMagnetBtn) failMagnetBtn.addEventListener('click', performMagnet);
        if (hintBtn) hintBtn.addEventListener('click', triggerHint);

        if (restartBtn) {
            restartBtn.addEventListener('click', () => {
                audio.unlock();
                loadRoom(progress.roomId, progress.round + 1);
            });
        }
        if (failRestartBtn) {
            failRestartBtn.addEventListener('click', () => {
                audio.unlock();
                loadRoom(progress.roomId, progress.round + 1);
            });
        }

        if (nextRoomBtn) {
            nextRoomBtn.addEventListener('click', () => {
                audio.unlock();
                if (activeChallenge) {
                    loadRoom(activeChallenge.roomId, 1);
                    return;
                }
                if (progress.mode === 'daily') {
                    loadRoom(progress.roomId, 1, 'daily');
                    return;
                }
                const idx = TidyHouseEngine.ROOMS.findIndex((r) => r.id === progress.roomId);
                const nextRoom = TidyHouseEngine.ROOMS[(idx + 1) % TidyHouseEngine.ROOMS.length];
                loadRoom(nextRoom.id, 1);
            });
        }

        if (shareChallengeBtn) {
            shareChallengeBtn.addEventListener('click', () => {
                if (!state) return;
                const room = TidyHouseEngine.getRoom(progress.roomId);
                const cleanSec = Math.max(0.1, Number(elapsedSec.toFixed(1)));
                const query = TidyHouseEngine.buildChallengeQuery({
                    roomId: state.roomId,
                    seed: state.seed,
                    targetSec: cleanSec,
                    targetScore: state.score
                });
                const baseUrl = `${window.location.origin}${window.location.pathname}`;
                const shareText = `⚔️ 我在《尋物收納屋》用 ${TidyHouseEngine.formatDurationLabel(cleanSec)}（${state.score} 分）清空了「${room.icon} ${room.name}」！敢來挑戰完全一樣的房間擺放嗎？\n${baseUrl}${query}`;
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(shareText).then(() => {
                        setStatus('⚔️ 已複製好友 PK 挑戰連結，快貼到 LINE 下戰帖！', 'success');
                    }).catch(() => setStatus(shareText, 'success'));
                } else {
                    setStatus(shareText, 'success');
                }
            });
        }

        if (shareWinBtn) {
            shareWinBtn.addEventListener('click', () => {
                const room = TidyHouseEngine.getRoom(progress.roomId);
                const clearLabel = TidyHouseEngine.formatDurationLabel(elapsedSec);
                let text = `🧹 我在安姆工具箱《尋物收納屋》把「${room.name}」100% 整理乾淨了！（${computeStarRating()}・最高連擊 ×${state.maxCombo || 0}・${state.score} 分）`;
                if (progress.mode === 'daily') {
                    const dk = state.dateKey || TidyHouseEngine.getTaiwanDateKey();
                    text = `📅 安姆工具箱《尋物收納屋》每日整理挑戰 ${dk}（${room.name}）通關！⏱️ ${clearLabel}・${computeStarRating()}・最高連擊 ×${state.maxCombo || 0}・${state.score} 分`;
                } else if (progress.mode === 'timed') {
                    text = `⚡ 安姆工具箱《尋物收納屋》限時快手「${room.name}」通關！剩餘 ${TidyHouseEngine.formatDurationLabel(timeLeftSec)}・${computeStarRating()}・最高連擊 ×${state.maxCombo || 0}・${state.score} 分`;
                }
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(() => {
                        setStatus('📋 已複製整理戰績，快分享給朋友！', 'success');
                    }).catch(() => {
                        setStatus(text, 'success');
                    });
                } else {
                    setStatus(text, 'success');
                }
            });
        }

        // Desktop keyboard shortcuts (Z: Undo, H: Hint, S: Shuffle, M: Magnet, R: Restart, +/-/0: Zoom)
        window.addEventListener('keydown', (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return;
            const key = e.key.toLowerCase();
            if (key === 'z') performUndo();
            else if (key === 'h') triggerHint();
            else if (key === 's') performShuffle();
            else if (key === 'm') performMagnet();
            else if (key === 'r') loadRoom(progress.roomId, progress.round + 1);
            else if (key === '=' || key === '+') zoomAround(cam.scale + 0.35);
            else if (key === '-') zoomAround(cam.scale - 0.35);
            else if (key === '0') resetCamera();
        });

        let lastTime = performance.now();
        let lastDisplayedSec = -1;
        function renderLoop(now) {
            const dt = Math.min(50, now - lastTime);
            lastTime = now;

            if (state && state.status === 'playing' && timerRunning) {
                elapsedSec += dt / 1000;
                if (!activeChallenge && progress.mode === 'timed') {
                    timeLeftSec = Math.max(0, timeLeftSec - dt / 1000);
                    const wholeLeft = Math.ceil(timeLeftSec);
                    if (wholeLeft <= 10 && wholeLeft > 0 && wholeLeft < lastUrgentTickSec) {
                        lastUrgentTickSec = wholeLeft;
                        audio.playTick();
                    }
                    if (wholeLeft !== lastDisplayedSec) {
                        lastDisplayedSec = wholeLeft;
                        updateTimerBadge();
                    }
                    if (timeLeftSec <= 0) {
                        state.status = 'lost';
                        showFailOverlay(true);
                    }
                } else if (activeChallenge || progress.mode === 'daily') {
                    const wholeElapsed = Math.floor(elapsedSec);
                    if (wholeElapsed !== lastDisplayedSec) {
                        lastDisplayedSec = wholeElapsed;
                        updateTimerBadge();
                    }
                }
            }

            if (state) {
                ctx.clearRect(0, 0, stageW, stageH);

                let shuffleEase = 1;
                if (shuffleAnim) {
                    const t = Math.min(1, (now - shuffleAnim.start) / shuffleAnim.duration);
                    shuffleEase = 1 - Math.pow(1 - t, 3);
                    if (t >= 1) shuffleAnim = null;
                }

                // World-space camera transform for zoom & pan
                ctx.save();
                ctx.translate(cam.x, cam.y);
                ctx.scale(cam.scale, cam.scale);

                TidyHouseArt.drawRoomBackground(ctx, state.roomId, stageW, stageH, now);

                const showBlockerWarn = now < warnBlockerUntil;
                const baseScale = Math.min(stageW, stageH);

                if (state.mascot && !state.mascot.found && typeof TidyHouseArt.drawMascot === 'function') {
                    TidyHouseArt.drawMascot(
                        ctx,
                        state.mascot,
                        state.mascot.x * stageW,
                        state.mascot.y * stageH,
                        Math.max(16, baseScale * 0.056),
                        now
                    );
                }

                const renderList = [
                    ...state.items.filter((it) => !it.removed && !it.hiddenInBagId).map((it) => ({ kind: 'item', z: it.zIndex, data: it })),
                    ...(state.bags || []).filter((bg) => !bg.opened).map((bg) => ({ kind: 'bag', z: bg.zIndex, data: bg }))
                ].sort((a, b) => a.z - b.z);

                for (const entry of renderList) {
                    if (entry.kind === 'bag') {
                        const bg = entry.data;
                        let bx = bg.x;
                        let by = bg.y;
                        if (shuffleAnim && shuffleAnim.bagMap.has(bg.id)) {
                            const m = shuffleAnim.bagMap.get(bg.id);
                            bx = m.oldX + (m.newX - m.oldX) * shuffleEase;
                            by = m.oldY + (m.newY - m.oldY) * shuffleEase;
                        }
                        const pixelR = Math.max(21, Math.min(38, bg.r * baseScale * 1.18));
                        TidyHouseArt.drawMysteryBag(ctx, bg, bx * stageW, by * stageH, pixelR, {
                            highlighted: activeHintBagId === bg.id,
                            hovered: hoveredBagId === bg.id,
                            now
                        });
                    } else {
                        const it = entry.data;
                        const blocked = TidyHouseEngine.isItemBlocked(state.items, it.uid);
                        const pixelR = Math.max(19, Math.min(36, it.r * baseScale * 1.18));
                        let ix = it.x;
                        let iy = it.y;
                        if (shuffleAnim && shuffleAnim.itemMap.has(it.uid)) {
                            const m = shuffleAnim.itemMap.get(it.uid);
                            ix = m.oldX + (m.newX - m.oldX) * shuffleEase;
                            iy = m.oldY + (m.newY - m.oldY) * shuffleEase;
                        }
                        let cx = ix * stageW;
                        const cy = iy * stageH;
                        if (shakeUid === it.uid && now < shakeUntil) {
                            cx += Math.sin((shakeUntil - now) * 0.06) * 5;
                        }
                        TidyHouseArt.drawItem(ctx, it, cx, cy, pixelR, {
                            blocked,
                            highlighted: activeHintUid === it.uid,
                            warnBlocker: showBlockerWarn && warnBlockerUids.has(it.uid),
                            hovered: hoveredUid === it.uid,
                            now
                        });
                    }
                }

                ctx.restore();

                // Atmospheric day / sunset / night lighting overlay
                if (typeof TidyHouseArt.drawLightingOverlay === 'function') {
                    TidyHouseArt.drawLightingOverlay(ctx, progress.lighting, stageW, stageH, now);
                }

                // Golden diagonal cleanliness sweep right before Win Modal opens
                if (winSweepStart > 0) {
                    const sweepT = (now - winSweepStart) / WIN_SWEEP_DURATION;
                    if (sweepT <= 1.05) {
                        const bandX = (sweepT * 1.5 - 0.25) * stageW;
                        ctx.save();
                        const grad = ctx.createLinearGradient(bandX - 70, 0, bandX + 70, stageH);
                        grad.addColorStop(0, 'rgba(255, 251, 235, 0)');
                        grad.addColorStop(0.5, 'rgba(255, 251, 235, 0.72)');
                        grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
                        ctx.fillStyle = grad;
                        ctx.fillRect(0, 0, stageW, stageH);
                        ctx.restore();
                    } else {
                        winSweepStart = 0;
                    }
                }

                // Screen-space flying items
                for (let i = flyingItems.length - 1; i >= 0; i--) {
                    const f = flyingItems[i];
                    f.elapsed += dt;
                    const t = Math.min(1, f.elapsed / f.duration);
                    const ease = 1 - Math.pow(1 - t, 3);
                    const cx = f.startX + (f.endX - f.startX) * ease;
                    const cy = f.startY + (f.endY - f.startY) * ease - Math.sin(t * Math.PI) * 42;
                    const pixelR = Math.max(18, Math.min(34, f.item.r * Math.min(stageW, stageH) * 1.1));
                    TidyHouseArt.drawItem(ctx, f.item, cx, cy, pixelR, {
                        scale: 1 - t * 0.35,
                        alpha: 1 - t * 0.2,
                        now
                    });
                    if (t >= 1) flyingItems.splice(i, 1);
                }

                // Screen-space sparkles
                for (let i = particles.length - 1; i >= 0; i--) {
                    const p = particles[i];
                    const sec = dt / 1000;
                    p.x += p.vx * sec;
                    p.y += p.vy * sec;
                    p.vy += 120 * sec;
                    p.life -= p.decay * sec;
                    if (p.life <= 0) {
                        particles.splice(i, 1);
                        continue;
                    }
                    ctx.save();
                    ctx.globalAlpha = p.life;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }

                // Screen-space floating score/combo popups
                for (let i = floatingTexts.length - 1; i >= 0; i--) {
                    const ft = floatingTexts[i];
                    const sec = dt / 1000;
                    ft.y -= 36 * sec;
                    ft.life -= ft.decay * sec;
                    if (ft.life <= 0) {
                        floatingTexts.splice(i, 1);
                        continue;
                    }
                    ctx.save();
                    ctx.globalAlpha = Math.min(1, ft.life * 1.4);
                    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.lineWidth = 3.5;
                    ctx.strokeStyle = '#fffbeb';
                    ctx.strokeText(ft.text, ft.x, ft.y);
                    ctx.fillStyle = ft.color;
                    ctx.fillText(ft.text, ft.x, ft.y);
                    ctx.restore();
                }

                // Long-press 1.8x circular magnifier loupe above finger/pointer
                if (loupe.active && stageW > 0 && stageH > 0) {
                    const lr = 46;
                    const zoom = 1.8;
                    const lx = Math.max(lr + 8, Math.min(stageW - lr - 8, loupe.px));
                    const ly = loupe.py > lr * 2 + 22 ? loupe.py - lr - 26 : loupe.py + lr + 26;
                    const dpr = canvas.width / stageW;
                    const srcHalf = (lr / zoom) * dpr;
                    const sx = Math.max(0, Math.min(canvas.width - srcHalf * 2, loupe.px * dpr - srcHalf));
                    const sy = Math.max(0, Math.min(canvas.height - srcHalf * 2, loupe.py * dpr - srcHalf));

                    ctx.save();
                    ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
                    ctx.shadowBlur = 14;
                    ctx.beginPath();
                    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
                    ctx.fillStyle = '#fffbeb';
                    ctx.fill();
                    ctx.restore();

                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(lx, ly, lr - 2, 0, Math.PI * 2);
                    ctx.clip();
                    ctx.drawImage(canvas, sx, sy, srcHalf * 2, srcHalf * 2, lx - lr, ly - lr, lr * 2, lr * 2);
                    // Precision crosshair dot
                    ctx.strokeStyle = 'rgba(234, 88, 12, 0.78)';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(lx, ly, 5, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();

                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
                    ctx.strokeStyle = '#3b241a';
                    ctx.lineWidth = 3.2;
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(lx, ly, lr - 3, 0, Math.PI * 2);
                    ctx.strokeStyle = '#fde68a';
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                    ctx.restore();
                }
            }

            requestAnimationFrame(renderLoop);
        }

        window.addEventListener('resize', resizeCanvas);
        const urlChallenge = typeof window !== 'undefined'
            ? TidyHouseEngine.parseChallengeQuery(window.location.search)
            : null;
        if (urlChallenge) {
            activeChallenge = urlChallenge;
            loadRoom(urlChallenge.roomId, 1);
        } else {
            loadRoom(progress.roomId);
        }
        requestAnimationFrame(renderLoop);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTidyHouse);
    } else {
        initTidyHouse();
    }
})();
