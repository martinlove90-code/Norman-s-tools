/* Block Bloom (方塊大滿足) — Garden Renderer, Single-Finger Touch Controller, Audio/Haptics & Progress */
(() => {
    const STORAGE_KEY = 'blockBloomProgress';
    const DIR_ARROWS = { up: '↑', down: '↓', left: '←', right: '→', any: '' };
    const BLOCK_THEMES = {
        any:   { fill: '#d97706', top: '#fbbf24', border: '#78350f', bloom: '#f59e0b' },
        right: { fill: '#0d9488', top: '#2dd4bf', border: '#115e59', bloom: '#14b8a6' },
        left:  { fill: '#2563eb', top: '#60a5fa', border: '#1e3a8a', bloom: '#3b82f6' },
        down:  { fill: '#db2777', top: '#f472b6', border: '#831843', bloom: '#ec4899' },
        up:    { fill: '#7c3aed', top: '#a78bfa', border: '#4c1d95', bloom: '#8b5cf6' }
    };

    function defaultProgress() {
        return {
            clearedIds: [],
            unlockedMax: 1,
            lastLevelIndex: 1,
            soundOn: true,
            hapticsOn: true
        };
    }

    function loadProgress() {
        try {
            const raw = typeof toolStorage !== 'undefined' ? toolStorage.get(STORAGE_KEY) : localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultProgress();
            const p = JSON.parse(raw);
            return {
                clearedIds: Array.isArray(p.clearedIds) ? p.clearedIds : [],
                unlockedMax: Math.max(1, Math.min(BlockBloomLevels.LEVELS.length, Number(p.unlockedMax) || 1)),
                lastLevelIndex: Math.max(1, Math.min(BlockBloomLevels.LEVELS.length, Number(p.lastLevelIndex) || 1)),
                soundOn: p.soundOn !== false,
                hapticsOn: p.hapticsOn !== false
            };
        } catch {
            return defaultProgress();
        }
    }

    function saveProgress(prog) {
        try {
            const json = JSON.stringify(prog);
            if (typeof toolStorage !== 'undefined') toolStorage.set(STORAGE_KEY, json);
            else localStorage.setItem(STORAGE_KEY, json);
        } catch {
            // ignore storage errors
        }
    }

    // Garden Marimba / Floral Chime Web Audio Synth
    const BloomAudio = (() => {
        let ctx = null;
        let enabled = true;

        function ensure() {
            if (!enabled) return null;
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            return ctx;
        }

        function setEnabled(flag) { enabled = !!flag; }

        function playTick(stepIdx = 1) {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            const osc = c.createOscillator();
            const g = c.createGain();
            osc.type = 'triangle';
            const hz = 360 + Math.min(10, stepIdx) * 34;
            osc.frequency.setValueAtTime(hz, now);
            g.gain.setValueAtTime(0.08, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
            osc.connect(g); g.connect(c.destination);
            osc.start(now); osc.stop(now + 0.06);
        }

        function playExact() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            const osc = c.createOscillator();
            const g = c.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(783.99, now);
            osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.07);
            g.gain.setValueAtTime(0.11, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.connect(g); g.connect(c.destination);
            osc.start(now); osc.stop(now + 0.13);
        }

        function playBloomClear() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            [523.25, 659.25, 783.99, 1046.5].forEach((hz, idx) => {
                const osc = c.createOscillator();
                const g = c.createGain();
                osc.type = 'triangle';
                const t = now + idx * 0.045;
                osc.frequency.setValueAtTime(hz, t);
                g.gain.setValueAtTime(0.12, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
                osc.connect(g); g.connect(c.destination);
                osc.start(t); osc.stop(t + 0.26);
            });
        }

        function playSnapBack() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            const osc = c.createOscillator();
            const g = c.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
            g.gain.setValueAtTime(0.09, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
            osc.connect(g); g.connect(c.destination);
            osc.start(now); osc.stop(now + 0.11);
        }

        function playLevelWin() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((hz, idx) => {
                const osc = c.createOscillator();
                const g = c.createGain();
                osc.type = 'triangle';
                const t = now + idx * 0.065;
                osc.frequency.setValueAtTime(hz, t);
                g.gain.setValueAtTime(0.14, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
                osc.connect(g); g.connect(c.destination);
                osc.start(t); osc.stop(t + 0.36);
            });
        }

        return { setEnabled, playTick, playExact, playBloomClear, playSnapBack, playLevelWin };
    })();

    function roundRectPath(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w * 0.5, h * 0.5);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.lineTo(x + w - rad, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
        ctx.lineTo(x + w, y + h - rad);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
        ctx.lineTo(x + rad, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
        ctx.lineTo(x, y + rad);
        ctx.quadraticCurveTo(x, y, x + rad, y);
        ctx.closePath();
    }

    document.addEventListener('DOMContentLoaded', () => {
        const homeView = document.getElementById('homeView');
        const gameView = document.getElementById('gameView');
        const homeProgressPill = document.getElementById('homeProgressPill');
        const homeContinueBtn = document.getElementById('homeContinueBtn');
        const homeLevelsBtn = document.getElementById('homeLevelsBtn');
        const homeSettingsBtn = document.getElementById('homeSettingsBtn');

        const levelBadge = document.getElementById('levelBadge');
        const stageTitle = document.getElementById('stageTitle');
        const remainBadge = document.getElementById('remainBadge');
        const pauseBtn = document.getElementById('pauseBtn');
        const stageContainer = document.getElementById('stageContainer');
        const dragPreviewPill = document.getElementById('dragPreviewPill');
        const canvas = document.getElementById('bloomCanvas');
        const statusMsg = document.getElementById('bloomStatusMsg');

        const hintBtn = document.getElementById('hintBtn');
        const hintBtnLabel = document.getElementById('hintBtnLabel');
        const restartBtn = document.getElementById('restartBtn');
        const quickLevelsBtn = document.getElementById('quickLevelsBtn');

        const winModal = document.getElementById('winModal');
        const winTitle = document.getElementById('winTitle');
        const winSub = document.getElementById('winSub');
        const nextLevelBtn = document.getElementById('nextLevelBtn');
        const winReplayBtn = document.getElementById('winReplayBtn');

        const deadlockModal = document.getElementById('deadlockModal');
        const deadlockDesc = document.getElementById('deadlockDesc');
        const deadlockRestartBtn = document.getElementById('deadlockRestartBtn');

        const pauseModal = document.getElementById('pauseModal');
        const pauseSub = document.getElementById('pauseSub');
        const resumeBtn = document.getElementById('resumeBtn');
        const pauseLevelsBtn = document.getElementById('pauseLevelsBtn');
        const pauseSettingsBtn = document.getElementById('pauseSettingsBtn');
        const pauseHomeBtn = document.getElementById('pauseHomeBtn');

        const levelModal = document.getElementById('levelModal');
        const levelModalCloseBtn = document.getElementById('levelModalCloseBtn');
        const levelGrid = document.getElementById('levelGrid');

        const settingsModal = document.getElementById('settingsModal');
        const settingsCloseBtn = document.getElementById('settingsCloseBtn');
        const soundSettingToggle = document.getElementById('soundSettingToggle');
        const hapticSettingToggle = document.getElementById('hapticSettingToggle');
        const resetProgressBtn = document.getElementById('resetProgressBtn');

        const ctx = canvas.getContext('2d');
        const progress = loadProgress();
        BloomAudio.setEnabled(progress.soundOn);
        soundSettingToggle.checked = progress.soundOn;
        hapticSettingToggle.checked = progress.hapticsOn;

        let currentLevelIndex = getNextUncompletedIndex();
        let state = null;
        let layout = { size: 360, cellSize: 60, gap: 6, offsetX: 20, offsetY: 20 };

        // Single-finger hardened drag state
        let activePointerId = null;
        let dragBlockId = null;
        let dragEndRow = 0;
        let dragEndCol = 0;
        let dragEval = null;
        let lastExactAlert = false;
        let winTimeoutId = null;

        // Garden Bloom VFX (blossoms + fluttering petals)
        const vfx = {
            blooms: [],
            petals: []
        };

        function triggerHaptic(pattern) {
            if (!progress.hapticsOn) return;
            try {
                if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                    navigator.vibrate(pattern);
                }
            } catch {
                // ignore unsupported
            }
        }

        function getNextUncompletedIndex() {
            const cleared = new Set(progress.clearedIds);
            for (const lv of BlockBloomLevels.LEVELS) {
                if (!cleared.has(lv.id)) return lv.index;
            }
            return BlockBloomLevels.LEVELS.length;
        }

        function syncHomeView() {
            const nextIdx = getNextUncompletedIndex();
            homeProgressPill.textContent = `🌱 已綻放 ${progress.clearedIds.length} / ${BlockBloomLevels.LEVELS.length} 關`;
            homeContinueBtn.textContent = progress.clearedIds.length >= BlockBloomLevels.LEVELS.length
                ? `🌸 重溫挑戰（第 ${nextIdx} 關）`
                : `▶ 繼續遊戲（第 ${nextIdx} 關）`;
        }

        function showHome() {
            cancelActiveDrag();
            pauseModal.hidden = true;
            winModal.hidden = true;
            deadlockModal.hidden = true;
            gameView.hidden = true;
            homeView.hidden = false;
            syncHomeView();
        }

        function computeLayout() {
            const rect = stageContainer.getBoundingClientRect();
            const size = Math.max(240, Math.round(rect.width || 360));
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
                canvas.width = Math.round(size * dpr);
                canvas.height = Math.round(size * dpr);
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            if (!state) return;
            const pad = Math.round(size * 0.06);
            const gap = Math.max(4, Math.round(size * 0.018));
            const availW = size - pad * 2 - gap * (state.cols - 1);
            const availH = size - pad * 2 - gap * (state.rows - 1);
            const cellSize = Math.floor(Math.min(availW / state.cols, availH / state.rows));
            const gridW = cellSize * state.cols + gap * (state.cols - 1);
            const gridH = cellSize * state.rows + gap * (state.rows - 1);
            layout = {
                size,
                cellSize,
                gap,
                offsetX: Math.round((size - gridW) * 0.5),
                offsetY: Math.round((size - gridH) * 0.5)
            };
        }

        function cellToRect(r, c) {
            return {
                x: layout.offsetX + (c - 1) * (layout.cellSize + layout.gap),
                y: layout.offsetY + (r - 1) * (layout.cellSize + layout.gap),
                w: layout.cellSize,
                h: layout.cellSize
            };
        }

        function clientToCell(clientX, clientY, clampInsideCanvas = false) {
            const rect = canvas.getBoundingClientRect();
            const x = clientX - rect.left;
            const y = clientY - rect.top;
            const inCanvas = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
            const stride = layout.cellSize + layout.gap;
            const relX = x - layout.offsetX;
            const relY = y - layout.offsetY;

            if (clampInsideCanvas && inCanvas && state) {
                const col = Math.max(1, Math.min(state.cols, Math.floor(relX / stride) + 1));
                const row = Math.max(1, Math.min(state.rows, Math.floor(relY / stride) + 1));
                return { row, col, inside: true };
            }

            if (relX < -layout.gap || relY < -layout.gap) return { row: 0, col: 0, inside: false };
            const col = Math.floor(relX / stride) + 1;
            const row = Math.floor(relY / stride) + 1;
            const inside = state && row >= 1 && row <= state.rows && col >= 1 && col <= state.cols;
            return { row, col, inside };
        }

        function syncGameHud() {
            if (!state) return;
            levelBadge.textContent = `第 ${state.index} 關`;
            stageTitle.textContent = state.title;
            remainBadge.textContent = `🌱 ${state.blocks.length}`;
            hintBtnLabel.textContent = state.hint && state.hint.level === 1 ? '顯示範圍' : '提示';
        }

        function loadLevel(index) {
            if (winTimeoutId) { clearTimeout(winTimeoutId); winTimeoutId = null; }
            const lv = BlockBloomLevels.LEVELS[index - 1] || BlockBloomLevels.LEVELS[0];
            currentLevelIndex = lv.index;
            progress.lastLevelIndex = lv.index;
            saveProgress(progress);

            state = BlockBloomEngine.createLevelState(lv);
            cancelActiveDrag();
            vfx.blooms.length = 0;
            vfx.petals.length = 0;

            homeView.hidden = true;
            gameView.hidden = false;
            winModal.hidden = true;
            deadlockModal.hidden = true;
            pauseModal.hidden = true;
            levelModal.hidden = true;

            statusMsg.textContent = lv.tip || `【${lv.stageLabel}】清空所有種子方塊讓花園盛放！`;
            computeLayout();
            syncGameHud();
        }

        function cancelActiveDrag() {
            activePointerId = null;
            dragBlockId = null;
            dragEndRow = 0;
            dragEndCol = 0;
            dragEval = null;
            lastExactAlert = false;
            dragPreviewPill.hidden = true;
        }

        function updatePreviewPill() {
            if (!dragBlockId || !dragEval) {
                dragPreviewPill.hidden = true;
                return;
            }
            dragPreviewPill.hidden = false;
            dragPreviewPill.classList.remove('is-exact', 'is-error');

            if (dragEval.status === 'exact') {
                dragPreviewPill.textContent = `✓ ${dragEval.area} / ${dragEval.targetArea}`;
                dragPreviewPill.classList.add('is-exact');
            } else if (dragEval.status === 'short') {
                dragPreviewPill.textContent = `${dragEval.area} / ${dragEval.targetArea}`;
            } else if (dragEval.status === 'over') {
                dragPreviewPill.textContent = `✕ ${dragEval.area} / ${dragEval.targetArea}`;
                dragPreviewPill.classList.add('is-error');
            } else if (dragEval.status === 'wrong_dir') {
                dragPreviewPill.textContent = '✕ 箭頭方向不符';
                dragPreviewPill.classList.add('is-error');
            } else if (dragEval.status === 'blocked') {
                dragPreviewPill.textContent = '✕ 碰到障礙';
                dragPreviewPill.classList.add('is-error');
            } else {
                dragPreviewPill.textContent = '✕ 超出棋盤';
                dragPreviewPill.classList.add('is-error');
            }

            // Position cleanly ABOVE the dragged rectangle so finger never obscures it
            if (dragEval.rect) {
                const topLeft = cellToRect(dragEval.rect.minR, dragEval.rect.minC);
                const botRight = cellToRect(dragEval.rect.maxR, dragEval.rect.maxC);
                const cx = (topLeft.x + botRight.x + botRight.w) * 0.5;
                const topY = Math.max(36, topLeft.y - 8);
                dragPreviewPill.style.left = `${Math.max(54, Math.min(layout.size - 54, cx))}px`;
                dragPreviewPill.style.top = `${topY}px`;
            }
        }

        function spawnBloomVfx(cells, direction) {
            const theme = BLOCK_THEMES[direction] || BLOCK_THEMES.any;
            const petalColors = [theme.top, theme.bloom, '#fef08a', '#fbcfe8', '#ffffff'];
            for (const [r, c] of cells) {
                const box = cellToRect(r, c);
                const cx = box.x + box.w * 0.5;
                const cy = box.y + box.h * 0.5;
                vfx.blooms.push({
                    x: cx,
                    y: cy,
                    maxR: box.w * 0.44,
                    color: theme.bloom,
                    centerColor: '#fef08a',
                    life: 0.46,
                    maxLife: 0.46
                });
                for (let k = 0; k < 5; k++) {
                    const a = (Math.PI * 2 * k) / 5 + Math.random() * 0.6;
                    const spd = 38 + Math.random() * 75;
                    vfx.petals.push({
                        x: cx,
                        y: cy,
                        vx: Math.cos(a) * spd,
                        vy: Math.sin(a) * spd - 24,
                        size: 4 + Math.random() * 3.5,
                        rot: Math.random() * Math.PI * 2,
                        vrot: (Math.random() - 0.5) * 8,
                        color: petalColors[k % petalColors.length],
                        life: 0.6 + Math.random() * 0.35,
                        maxLife: 0.95
                    });
                }
            }
        }

        function handleLevelCompleted() {
            const clearedSet = new Set(progress.clearedIds);
            clearedSet.add(state.id);
            progress.clearedIds = [...clearedSet];
            if (currentLevelIndex >= progress.unlockedMax && currentLevelIndex < BlockBloomLevels.LEVELS.length) {
                progress.unlockedMax = currentLevelIndex + 1;
            }
            saveProgress(progress);

            BloomAudio.playLevelWin();
            triggerHaptic([18, 30, 25, 30, 35]);

            const isFinal = currentLevelIndex >= BlockBloomLevels.LEVELS.length;
            winTitle.textContent = isFinal ? '🌸 30 關全部盛放！' : `🌸 第 ${state.index} 關完成！`;
            winSub.textContent = isFinal
                ? '恭喜你成為花園解謎大師，所有關卡都已通關！'
                : `${state.title} 已清空，準備迎接下一座花園！`;
            nextLevelBtn.textContent = isFinal ? '🗺️ 回到選關清單' : `下一關（第 ${currentLevelIndex + 1} 關）→`;

            winTimeoutId = setTimeout(() => {
                winModal.hidden = false;
                winTimeoutId = null;
            }, 340);
        }

        let visRect = null;

        function executeCommit(blkId, endR, endC) {
            const res = BlockBloomEngine.commitDrag(state, blkId, endR, endC);
            if (res.cleared) {
                spawnBloomVfx(res.eval.cells, res.removedBlock.direction);
                BloomAudio.playBloomClear();
                triggerHaptic([14, 24, 18]);
                syncGameHud();
                if (res.newlyCompleted) {
                    statusMsg.textContent = '🌸 花園全部盛放完成！';
                    handleLevelCompleted();
                } else if (state.deadlocked) {
                    deadlockDesc.textContent = `關卡 ${state.id} 目前已無可消除的合法操作，請重新開始本關。`;
                    deadlockModal.hidden = false;
                } else {
                    statusMsg.textContent = `🌸 綻放成功！還剩 ${state.blocks.length} 個種子方塊。`;
                }
                return true;
            }
            return false;
        }

        // Pointer Events (strictly tracks ONLY the first active finger)
        canvas.addEventListener('pointerdown', (ev) => {
            if (!state || state.completed || !winModal.hidden || !deadlockModal.hidden) return;
            if (activePointerId !== null) return; // Ignore 2nd finger!
            ev.preventDefault();

            const hit = clientToCell(ev.clientX, ev.clientY, false);
            if (!hit.inside) return;
            const blk = BlockBloomEngine.getBlockAt(state, hit.row, hit.col);
            if (!blk) return;

            activePointerId = ev.pointerId;
            dragBlockId = blk.id;
            dragEndRow = blk.row;
            dragEndCol = blk.col;
            dragEval = BlockBloomEngine.evaluateDrag(state, blk.id, blk.row, blk.col);
            const startBox = cellToRect(blk.row, blk.col);
            visRect = { x: startBox.x, y: startBox.y, w: startBox.w, h: startBox.h };
            lastExactAlert = dragEval.status === 'exact';
            try { canvas.setPointerCapture(ev.pointerId); } catch {}

            // Instant bloom if a 1-cell block is tapped
            if (dragEval.valid && dragEval.status === 'exact') {
                const id = dragBlockId;
                const r = dragEndRow;
                const c = dragEndCol;
                try { canvas.releasePointerCapture(ev.pointerId); } catch {}
                cancelActiveDrag();
                visRect = null;
                executeCommit(id, r, c);
                return;
            }

            BloomAudio.playTick(1);
            triggerHaptic(6);
            updatePreviewPill();
        });

        canvas.addEventListener('pointermove', (ev) => {
            if (activePointerId === null || ev.pointerId !== activePointerId || !dragBlockId) return;
            ev.preventDefault();

            const hit = clientToCell(ev.clientX, ev.clientY, true);
            if (!hit.inside) {
                if (dragEval && !dragEval.outOfBounds) {
                    dragEval = BlockBloomEngine.evaluateDrag(state, dragBlockId, 0, 0);
                    lastExactAlert = false;
                    updatePreviewPill();
                }
                return;
            }
            if (hit.row !== dragEndRow || hit.col !== dragEndCol || (dragEval && dragEval.outOfBounds)) {
                dragEndRow = hit.row;
                dragEndCol = hit.col;
                dragEval = BlockBloomEngine.evaluateDrag(state, dragBlockId, dragEndRow, dragEndCol);

                // Instant Auto-Bloom as soon as exact legal area is reached — effortless flow!
                if (dragEval.valid && dragEval.status === 'exact') {
                    const id = dragBlockId;
                    const r = dragEndRow;
                    const c = dragEndCol;
                    try { canvas.releasePointerCapture(ev.pointerId); } catch {}
                    cancelActiveDrag();
                    visRect = null;
                    executeCommit(id, r, c);
                    return;
                }

                lastExactAlert = false;
                BloomAudio.playTick(dragEval.area || 1);
                triggerHaptic(5);
                updatePreviewPill();
            }
        });

        function finishPointer(ev, cancelled = false) {
            if (activePointerId === null || ev.pointerId !== activePointerId) return;
            try { canvas.releasePointerCapture(ev.pointerId); } catch {}
            const blkId = dragBlockId;
            const endR = dragEndRow;
            const endC = dragEndCol;
            const evResult = dragEval;
            cancelActiveDrag();
            visRect = null;

            if (cancelled || !blkId || !evResult || evResult.outOfBounds) {
                BloomAudio.playSnapBack();
                return;
            }

            if (!executeCommit(blkId, endR, endC)) {
                BloomAudio.playSnapBack();
            }
        }

        canvas.addEventListener('pointerup', (ev) => finishPointer(ev, false));
        canvas.addEventListener('pointercancel', (ev) => finishPointer(ev, true));
        window.addEventListener('blur', () => cancelActiveDrag());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) cancelActiveDrag();
        });

        // Allow skipping celebration animation immediately on click
        stageContainer.addEventListener('pointerdown', () => {
            if (winTimeoutId && state && state.completed) {
                clearTimeout(winTimeoutId);
                winTimeoutId = null;
                winModal.hidden = false;
            }
        });

        // Buttons & Modals
        homeContinueBtn.addEventListener('click', () => loadLevel(getNextUncompletedIndex()));
        homeLevelsBtn.addEventListener('click', () => openLevelModal());
        homeSettingsBtn.addEventListener('click', () => { settingsModal.hidden = false; });

        hintBtn.addEventListener('click', () => {
            if (!state || state.completed) return;
            const hint = BlockBloomEngine.requestHint(state);
            if (!hint) {
                statusMsg.textContent = `關卡 ${state.id} 目前無可用提示，請點擊重新開始。`;
                return;
            }
            if (hint.level === 1) {
                statusMsg.textContent = '💡 提示 1/2：已標出目前可消除的種子方塊！再按一次可看完整範圍。';
            } else {
                statusMsg.textContent = '💡 提示 2/2：請依金色虛線框拖曳覆蓋完整範圍！';
            }
            BloomAudio.playTick(4);
            triggerHaptic(10);
            syncGameHud();
        });

        restartBtn.addEventListener('click', () => loadLevel(currentLevelIndex));
        quickLevelsBtn.addEventListener('click', () => openLevelModal());
        deadlockRestartBtn.addEventListener('click', () => loadLevel(currentLevelIndex));

        nextLevelBtn.addEventListener('click', () => {
            if (currentLevelIndex < BlockBloomLevels.LEVELS.length) {
                loadLevel(currentLevelIndex + 1);
            } else {
                winModal.hidden = true;
                openLevelModal();
            }
        });
        winReplayBtn.addEventListener('click', () => loadLevel(currentLevelIndex));

        pauseBtn.addEventListener('click', () => {
            if (!state) return;
            cancelActiveDrag();
            pauseSub.textContent = `第 ${state.index} 關・${state.title}`;
            pauseModal.hidden = false;
        });
        resumeBtn.addEventListener('click', () => { pauseModal.hidden = true; });
        pauseLevelsBtn.addEventListener('click', () => { pauseModal.hidden = true; openLevelModal(); });
        pauseSettingsBtn.addEventListener('click', () => { pauseModal.hidden = true; settingsModal.hidden = false; });
        pauseHomeBtn.addEventListener('click', () => showHome());

        function openLevelModal() {
            const cleared = new Set(progress.clearedIds);
            levelGrid.innerHTML = '';
            BlockBloomLevels.LEVELS.forEach((lv) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'bloom-level-tile';
                const isCleared = cleared.has(lv.id);
                const isUnlocked = lv.index <= progress.unlockedMax || isCleared;
                if (isCleared) btn.classList.add('is-cleared');
                if (lv.index === currentLevelIndex) btn.classList.add('is-current');
                btn.disabled = !isUnlocked;
                btn.title = `第 ${lv.index} 關：${lv.title}（${lv.stageLabel}）`;
                btn.innerHTML = `<span>${lv.index}</span><span>${isCleared ? '🌸' : (isUnlocked ? '🌱' : '🔒')}</span>`;
                btn.addEventListener('click', () => loadLevel(lv.index));
                levelGrid.appendChild(btn);
            });
            levelModal.hidden = false;
        }
        levelModalCloseBtn.addEventListener('click', () => { levelModal.hidden = true; });

        settingsCloseBtn.addEventListener('click', () => { settingsModal.hidden = true; });
        soundSettingToggle.addEventListener('change', () => {
            progress.soundOn = soundSettingToggle.checked;
            BloomAudio.setEnabled(progress.soundOn);
            saveProgress(progress);
        });
        hapticSettingToggle.addEventListener('change', () => {
            progress.hapticsOn = hapticSettingToggle.checked;
            saveProgress(progress);
            if (progress.hapticsOn) triggerHaptic(14);
        });
        resetProgressBtn.addEventListener('click', () => {
            const fresh = defaultProgress();
            fresh.soundOn = progress.soundOn;
            fresh.hapticsOn = progress.hapticsOn;
            Object.assign(progress, fresh);
            saveProgress(progress);
            settingsModal.hidden = true;
            showHome();
        });

        window.addEventListener('resize', () => {
            if (!gameView.hidden) computeLayout();
        });

        // === Garden Canvas Rendering ===
        function drawBoard(nowMs) {
            if (!state || gameView.hidden) return;
            const s = layout.size;
            ctx.clearRect(0, 0, s, s);

            // 1. Draw valid soil cells & garden rocks (skip holes)
            for (let r = 1; r <= state.rows; r++) {
                for (let c = 1; c <= state.cols; c++) {
                    const k = BlockBloomEngine.cellKey(r, c);
                    if (state.holes.has(k)) continue;
                    const box = cellToRect(r, c);
                    const rad = Math.max(7, box.w * 0.16);

                    if (state.rocks.has(k)) {
                        // Dark mossy garden rock
                        roundRectPath(ctx, box.x, box.y, box.w, box.h, rad);
                        const rg = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
                        rg.addColorStop(0, '#475569');
                        rg.addColorStop(1, '#1e293b');
                        ctx.fillStyle = rg;
                        ctx.fill();
                        ctx.strokeStyle = '#0f172a';
                        ctx.lineWidth = 2;
                        ctx.stroke();

                        // Rock bevel crack + tiny moss tuft
                        ctx.fillStyle = 'rgba(255,255,255,0.14)';
                        roundRectPath(ctx, box.x + 5, box.y + 4, box.w - 14, box.h * 0.25, 4);
                        ctx.fill();
                        ctx.fillStyle = '#4ade80';
                        ctx.beginPath();
                        ctx.arc(box.x + box.w * 0.72, box.y + box.h * 0.28, Math.max(3, box.w * 0.08), 0, Math.PI * 2);
                        ctx.fill();
                    } else {
                        // Soft sunlit garden soil tile
                        roundRectPath(ctx, box.x, box.y, box.w, box.h, rad);
                        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255, 251, 235, 0.86)' : 'rgba(254, 243, 199, 0.74)';
                        ctx.fill();
                        ctx.strokeStyle = 'rgba(132, 204, 22, 0.35)';
                        ctx.lineWidth = 1.4;
                        ctx.stroke();
                    }
                }
            }

            // 2. Hint Level 2 target rectangle overlay (drawn beneath blocks)
            if (state.hint && state.hint.level === 2 && state.hint.move) {
                const hr = state.hint.move.eval.rect;
                const tl = cellToRect(hr.minR, hr.minC);
                const br = cellToRect(hr.maxR, hr.maxC);
                const pulse = 0.55 + Math.sin(nowMs * 0.008) * 0.35;
                ctx.save();
                roundRectPath(ctx, tl.x - 2, tl.y - 2, (br.x + br.w) - tl.x + 4, (br.y + br.h) - tl.y + 4, 12);
                ctx.fillStyle = `rgba(250, 204, 21, ${0.22 * pulse})`;
                ctx.fill();
                ctx.strokeStyle = `rgba(234, 179, 8, ${0.95 * pulse})`;
                ctx.lineWidth = 3.5;
                ctx.setLineDash([7, 5]);
                ctx.stroke();
                ctx.restore();
            }

            // 3. Active drag selection rectangle preview (silky interpolated glide)
            if (dragBlockId && dragEval && dragEval.rect) {
                const dr = dragEval.rect;
                const tl = cellToRect(dr.minR, dr.minC);
                const br = cellToRect(dr.maxR, dr.maxC);
                const tw = (br.x + br.w) - tl.x;
                const th = (br.y + br.h) - tl.y;

                if (!visRect) {
                    visRect = { x: tl.x, y: tl.y, w: tw, h: th };
                } else {
                    const k = 0.38;
                    visRect.x += (tl.x - visRect.x) * k;
                    visRect.y += (tl.y - visRect.y) * k;
                    visRect.w += (tw - visRect.w) * k;
                    visRect.h += (th - visRect.h) * k;
                }

                ctx.save();
                roundRectPath(ctx, visRect.x - 2, visRect.y - 2, visRect.w + 4, visRect.h + 4, 12);
                if (dragEval.status === 'exact') {
                    ctx.fillStyle = 'rgba(34, 197, 94, 0.34)';
                    ctx.strokeStyle = '#16a34a';
                    ctx.lineWidth = 3.5;
                } else if (dragEval.status === 'short') {
                    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
                    ctx.strokeStyle = '#d97706';
                    ctx.lineWidth = 2.8;
                    ctx.setLineDash([6, 4]);
                } else {
                    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
                    ctx.strokeStyle = '#dc2626';
                    ctx.lineWidth = 3.2;
                }
                ctx.fill();
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.restore();
            }

            // 4. Draw Seed Blocks (number + arrow + distinct border — accessible without relying on color alone)
            for (const b of state.blocks) {
                const box = cellToRect(b.row, b.col);
                const theme = BLOCK_THEMES[b.direction] || BLOCK_THEMES.any;
                const rad = Math.max(8, box.w * 0.2);
                const isHinted = state.hint && state.hint.blockId === b.id;
                const isDraggingThis = dragBlockId === b.id;

                ctx.save();
                if (isDraggingThis) {
                    ctx.translate(box.x + box.w * 0.5, box.y + box.h * 0.5);
                    ctx.scale(1.06, 1.06);
                    ctx.translate(-(box.x + box.w * 0.5), -(box.y + box.h * 0.5));
                    ctx.shadowColor = 'rgba(15, 23, 42, 0.30)';
                    ctx.shadowBlur = 12;
                    ctx.shadowOffsetY = 4;
                } else if (isHinted) {
                    const pulse = 1 + Math.sin(nowMs * 0.009) * 0.06;
                    ctx.translate(box.x + box.w * 0.5, box.y + box.h * 0.5);
                    ctx.scale(pulse, pulse);
                    ctx.translate(-(box.x + box.w * 0.5), -(box.y + box.h * 0.5));
                    ctx.shadowColor = '#facc15';
                    ctx.shadowBlur = 16;
                } else {
                    ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
                    ctx.shadowBlur = 5;
                    ctx.shadowOffsetY = 2.5;
                }

                const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
                grad.addColorStop(0, theme.top);
                grad.addColorStop(1, theme.fill);
                roundRectPath(ctx, box.x + 1, box.y + 1, box.w - 2, box.h - 2, rad);
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = isHinted ? '#fef08a' : theme.border;
                ctx.lineWidth = isHinted ? 3.5 : 2.4;
                ctx.stroke();
                ctx.restore();

                // Distinct corner dots for 'any' (omnidirectional rectangle) vs inner rail for arrow blocks
                ctx.save();
                if (b.direction === 'any') {
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
                    const inset = Math.max(6, box.w * 0.16);
                    const dotR = Math.max(2, box.w * 0.045);
                    [[box.x + inset, box.y + inset], [box.x + box.w - inset, box.y + inset],
                     [box.x + inset, box.y + box.h - inset], [box.x + box.w - inset, box.y + box.h - inset]]
                        .forEach(([dx, dy]) => {
                            ctx.beginPath(); ctx.arc(dx, dy, dotR, 0, Math.PI * 2); ctx.fill();
                        });
                } else {
                    roundRectPath(ctx, box.x + 5, box.y + 5, box.w - 10, box.h - 10, Math.max(5, rad - 3));
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
                    ctx.lineWidth = 1.5;
                    ctx.stroke();
                }

                // Bold white number + clear directional arrow
                const arrow = DIR_ARROWS[b.direction];
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                if (arrow) {
                    const numSize = Math.round(box.w * 0.36);
                    const arrSize = Math.round(box.w * 0.28);
                    ctx.font = `900 ${numSize}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(String(b.area), box.x + box.w * 0.5, box.y + box.h * 0.38);
                    ctx.font = `900 ${arrSize}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(arrow, box.x + box.w * 0.5, box.y + box.h * 0.73);
                } else {
                    ctx.font = `900 ${Math.round(box.w * 0.44)}px "Segoe UI", system-ui, sans-serif`;
                    ctx.fillText(String(b.area), box.x + box.w * 0.5, box.y + box.h * 0.52);
                }
                ctx.restore();
            }

            // 5. Highlight conflict cells with unmistakable pulsing red X
            if (dragBlockId && dragEval && dragEval.conflictCells && dragEval.conflictCells.length > 0) {
                for (const [cr, cc] of dragEval.conflictCells) {
                    const box = cellToRect(cr, cc);
                    ctx.save();
                    roundRectPath(ctx, box.x + 2, box.y + 2, box.w - 4, box.h - 4, 8);
                    ctx.fillStyle = 'rgba(220, 38, 38, 0.45)';
                    ctx.fill();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 3;
                    ctx.lineCap = 'round';
                    const pad = box.w * 0.28;
                    ctx.beginPath();
                    ctx.moveTo(box.x + pad, box.y + pad);
                    ctx.lineTo(box.x + box.w - pad, box.y + box.h - pad);
                    ctx.moveTo(box.x + box.w - pad, box.y + pad);
                    ctx.lineTo(box.x + pad, box.y + box.h - pad);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // 6. Level 1 animated tutorial hand guiding first drag (B down to row 3)
            if (state.id === 'tutorial-01' && !dragBlockId) {
                const blockB = BlockBloomEngine.getBlockById(state, 'B');
                if (blockB) {
                    const startBox = cellToRect(1, 3);
                    const endBox = cellToRect(3, 3);
                    const t = (nowMs % 1700) / 1700;
                    const ease = t < 0.72 ? (t / 0.72) : 1;
                    const hx = startBox.x + startBox.w * 0.58;
                    const hy = (startBox.y + startBox.h * 0.55) + ((endBox.y - startBox.y) * ease);
                    ctx.save();
                    ctx.globalAlpha = t > 0.85 ? (1 - (t - 0.85) / 0.15) : 0.92;
                    ctx.font = `${Math.round(layout.cellSize * 0.44)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('👆', hx, hy);
                    ctx.restore();
                }
            }

            // 7. Garden Bloom flowers & scattering petals VFX
            for (const bl of vfx.blooms) {
                const prog = 1 - (bl.life / bl.maxLife);
                const r = bl.maxR * Math.sin(Math.min(1, prog * 1.4) * Math.PI * 0.5);
                const alpha = Math.max(0, bl.life / bl.maxLife);
                ctx.save();
                ctx.translate(bl.x, bl.y);
                ctx.globalAlpha = alpha;
                ctx.fillStyle = bl.color;
                for (let k = 0; k < 5; k++) {
                    const a = (Math.PI * 2 * k) / 5 + prog * 0.6;
                    ctx.beginPath();
                    ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.45, r * 0.28, a, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.fillStyle = bl.centerColor;
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            for (const p of vfx.petals) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        let lastMs = performance.now();
        function frame(nowMs) {
            const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
            lastMs = nowMs;

            for (let i = vfx.blooms.length - 1; i >= 0; i--) {
                vfx.blooms[i].life -= dt;
                if (vfx.blooms[i].life <= 0) vfx.blooms.splice(i, 1);
            }
            for (let i = vfx.petals.length - 1; i >= 0; i--) {
                const p = vfx.petals[i];
                p.vy += 120 * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.rot += p.vrot * dt;
                p.life -= dt;
                if (p.life <= 0) vfx.petals.splice(i, 1);
            }

            drawBoard(nowMs);
            requestAnimationFrame(frame);
        }

        syncHomeView();
        requestAnimationFrame(frame);
    });
})();
