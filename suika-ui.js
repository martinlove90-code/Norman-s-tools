/* SuikaGame (合成大西瓜) — Interactive Controller, One-Hand Touch/Mouse & Web Audio Synth */
(() => {
    const STORAGE_KEY = 'suikaGameProgress';

    const THEME_ORDER = ['classic', 'bakery', 'neon'];

    function vibrate(pattern) {
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(pattern);
            }
        } catch {
            // ignore unsupported haptics
        }
    }

    function loadProgress() {
        try {
            const raw = typeof toolStorage !== 'undefined' ? toolStorage.get(STORAGE_KEY) : localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultProgress();
            const parsed = JSON.parse(raw);
            return {
                bestClassic: Number(parsed.bestClassic) || 0,
                bestDailyMap: parsed.bestDailyMap && typeof parsed.bestDailyMap === 'object' ? parsed.bestDailyMap : {},
                maxTierEver: Number(parsed.maxTierEver) || 0,
                watermelonsEver: Number(parsed.watermelonsEver) || 0,
                gamesPlayed: Number(parsed.gamesPlayed) || 0,
                soundOn: parsed.soundOn !== false,
                theme: THEME_ORDER.includes(parsed.theme) ? parsed.theme : 'classic'
            };
        } catch {
            return defaultProgress();
        }
    }

    function defaultProgress() {
        return {
            bestClassic: 0,
            bestDailyMap: {},
            maxTierEver: 0,
            watermelonsEver: 0,
            gamesPlayed: 0,
            soundOn: true,
            theme: 'classic'
        };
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

    // Musical Fruit-Pop Web Audio Synthesizer (lazy AudioContext, ascending pentatonic scale)
    const SuikaAudio = (() => {
        let ctx = null;
        let enabled = true;
        const SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

        function ensure() {
            if (!enabled) return null;
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            return ctx;
        }

        function setEnabled(flag) {
            enabled = !!flag;
        }

        function playDrop() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(310, now);
            osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
            gain.gain.setValueAtTime(0.11, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            osc.connect(gain);
            gain.connect(c.destination);
            osc.start(now);
            osc.stop(now + 0.1);
        }

        function playMerge(tier, combo = 1) {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            const baseHz = SCALE_HZ[Math.min(SCALE_HZ.length - 1, Math.max(0, tier))] * (1 + Math.min(4, combo - 1) * 0.04);

            // Juicy bubble-pop body
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseHz * 0.72, now);
            osc.frequency.exponentialRampToValueAtTime(baseHz, now + 0.055);
            osc.frequency.exponentialRampToValueAtTime(baseHz * 1.06, now + 0.16);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            osc.connect(gain);
            gain.connect(c.destination);
            osc.start(now);
            osc.stop(now + 0.24);

            // Sparkle harmonic on combo >= 2 or high tier
            if (combo >= 2 || tier >= 6) {
                const osc2 = c.createOscillator();
                const g2 = c.createGain();
                osc2.type = 'sine';
                osc2.frequency.setValueAtTime(baseHz * 1.5, now + 0.04);
                g2.gain.setValueAtTime(0.11, now + 0.04);
                g2.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
                osc2.connect(g2);
                g2.connect(c.destination);
                osc2.start(now + 0.04);
                osc2.stop(now + 0.28);
            }
        }

        function playWatermelonFanfare() {
            const c = ensure();
            if (!c) return;
            const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
            const now = c.currentTime;
            notes.forEach((hz, idx) => {
                const osc = c.createOscillator();
                const g = c.createGain();
                osc.type = 'triangle';
                const t = now + idx * 0.07;
                osc.frequency.setValueAtTime(hz, t);
                g.gain.setValueAtTime(0.15, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
                osc.connect(g);
                g.connect(c.destination);
                osc.start(t);
                osc.stop(t + 0.36);
            });
        }

        function playPowerup() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            const osc = c.createOscillator();
            const g = c.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
            g.gain.setValueAtTime(0.13, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(g);
            g.connect(c.destination);
            osc.start(now);
            osc.stop(now + 0.18);
        }

        let lastImpactMs = 0;

        function playImpact(speed, tier = 0) {
            const nowMs = performance.now();
            if (nowMs - lastImpactMs < 75) return;
            const c = ensure();
            if (!c) return;
            lastImpactMs = nowMs;
            const now = c.currentTime;
            const intensity = Math.min(1, Math.max(0.15, (speed - 140) / 420));
            const baseHz = Math.max(95, 220 - tier * 11);
            const osc = c.createOscillator();
            const g = c.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(baseHz * 1.15, now);
            osc.frequency.exponentialRampToValueAtTime(baseHz * 0.65, now + 0.055);
            g.gain.setValueAtTime(0.085 * intensity, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
            osc.connect(g);
            g.connect(c.destination);
            osc.start(now);
            osc.stop(now + 0.07);
        }

        function playGameOver() {
            const c = ensure();
            if (!c) return;
            const now = c.currentTime;
            [392, 349.23, 311.13, 261.63].forEach((hz, idx) => {
                const osc = c.createOscillator();
                const g = c.createGain();
                osc.type = 'sine';
                const t = now + idx * 0.11;
                osc.frequency.setValueAtTime(hz, t);
                g.gain.setValueAtTime(0.12, t);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
                osc.connect(g);
                g.connect(c.destination);
                osc.start(t);
                osc.stop(t + 0.24);
            });
        }

        return { setEnabled, playDrop, playImpact, playMerge, playWatermelonFanfare, playPowerup, playGameOver };
    })();

    document.addEventListener('DOMContentLoaded', () => {
        const stageShell = document.getElementById('stageShell');
        const canvas = document.getElementById('suikaCanvas');
        const nextCanvas = document.getElementById('nextFruitCanvas');
        const scoreVal = document.getElementById('scoreVal');
        const bestVal = document.getElementById('bestVal');
        const comboPill = document.getElementById('comboPill');
        const statusMsg = document.getElementById('suikaStatusMsg');
        const themeToggleBtn = document.getElementById('themeToggleBtn');
        const soundToggleBtn = document.getElementById('soundToggleBtn');
        const modeClassicBtn = document.getElementById('modeClassicBtn');
        const modeDailyBtn = document.getElementById('modeDailyBtn');
        const dailyBadge = document.getElementById('dailyBadge');
        const evoStrip = document.getElementById('evoStrip');

        const shakeBtn = document.getElementById('shakeBtn');
        const shakeBadge = document.getElementById('shakeBadge');
        const popBtn = document.getElementById('popBtn');
        const popBadge = document.getElementById('popBadge');
        const swapBtn = document.getElementById('swapBtn');
        const swapBadge = document.getElementById('swapBadge');
        const restartBtn = document.getElementById('restartBtn');

        const overModal = document.getElementById('overModal');
        const overTitle = document.getElementById('overTitle');
        const overScore = document.getElementById('overScore');
        const overTopFruit = document.getElementById('overTopFruit');
        const overBestNote = document.getElementById('overBestNote');
        const overRestartBtn = document.getElementById('overRestartBtn');
        const overShareBtn = document.getElementById('overShareBtn');

        const ctx = canvas.getContext('2d');
        const progress = loadProgress();
        SuikaAudio.setEnabled(progress.soundOn);

        let currentTheme = progress.theme || 'classic';
        let currentMode = 'classic';
        let state = SuikaEngine.createGameState({ mode: currentMode });
        let isDragging = false;
        let lastFrameMs = performance.now();

        const vfx = {
            particles: [],
            rings: [],
            popups: [],
            confetti: [],
            hitShake: 0,
            hitStop: 0,
            flashAlpha: 0,
            flashX: 180,
            flashY: 260
        };

        // Configure crisp HiDPI canvas matching logical 360x520 board
        function resizeCanvas() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(SuikaEngine.BOARD_W * dpr);
            canvas.height = Math.round(SuikaEngine.BOARD_H * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        function buildEvolutionStrip() {
            evoStrip.innerHTML = '';
            SuikaEngine.FRUITS.forEach((f) => {
                const themed = SuikaEngine.getThemeItem(currentTheme, f.tier);
                const chip = document.createElement('span');
                chip.className = 'evo-chip';
                chip.dataset.tier = String(f.tier);
                chip.title = `${themed.name} (+${f.score}分)`;
                chip.textContent = themed.emoji;
                evoStrip.appendChild(chip);
            });
        }
        buildEvolutionStrip();

        function getCurrentBest() {
            if (state.mode === 'daily') {
                return Number(progress.bestDailyMap[state.dateKey]) || 0;
            }
            return progress.bestClassic;
        }

        function syncHud() {
            if (stageShell) stageShell.dataset.theme = currentTheme;
            const themeObj = SuikaEngine.THEMES[currentTheme] || SuikaEngine.THEMES.classic;
            themeToggleBtn.textContent = themeObj.icon;
            themeToggleBtn.title = `目前主題：${themeObj.name}（點擊切換）`;

            scoreVal.textContent = state.score.toLocaleString();
            const best = Math.max(state.score, getCurrentBest());
            bestVal.textContent = best.toLocaleString();

            SuikaArt.renderFruitBadge(nextCanvas, state.nextTier, currentTheme);
            const nextDef = SuikaEngine.getThemeItem(currentTheme, state.nextTier);
            nextCanvas.setAttribute('aria-label', `下一顆：${nextDef.name}`);

            shakeBadge.textContent = String(state.powerups.shake);
            shakeBtn.disabled = state.gameOver || state.powerups.shake <= 0 || state.fruits.length === 0;

            popBadge.textContent = String(state.powerups.pop);
            popBtn.disabled = state.gameOver || state.powerups.pop <= 0 || state.fruits.length === 0;
            popBtn.classList.toggle('is-armed', state.popMode);

            swapBadge.textContent = String(state.powerups.swap);
            swapBtn.disabled = state.gameOver || state.powerups.swap <= 0 || state.currentTier === state.nextTier;

            if (state.comboCount >= 2 && state.comboTimer > 0) {
                comboPill.hidden = false;
                comboPill.textContent = `🔥 COMBO ×${state.comboCount}`;
            } else {
                comboPill.hidden = true;
            }

            const chips = evoStrip.children;
            for (let i = 0; i < chips.length; i++) {
                chips[i].classList.toggle('unlocked', i <= state.maxTierReached);
                chips[i].classList.toggle('current-max', i === state.maxTierReached);
            }

            soundToggleBtn.textContent = progress.soundOn ? '🔊' : '🔇';
            soundToggleBtn.setAttribute('aria-pressed', String(progress.soundOn));

            modeClassicBtn.classList.toggle('active', state.mode === 'classic');
            modeClassicBtn.setAttribute('aria-pressed', String(state.mode === 'classic'));
            modeDailyBtn.classList.toggle('active', state.mode === 'daily');
            modeDailyBtn.setAttribute('aria-pressed', String(state.mode === 'daily'));

            if (state.mode === 'daily') {
                dailyBadge.hidden = false;
                dailyBadge.textContent = `📅 ${state.dateKey} 每日同序列挑戰`;
            } else {
                dailyBadge.hidden = true;
            }
        }

        function spawnConfetti(count = 48) {
            const palette = ['#f43f5e', '#fbbf24', '#34d399', '#38bdf8', '#c084fc', '#fb923c', '#ffffff'];
            for (let i = 0; i < count; i++) {
                vfx.confetti.push({
                    x: 20 + Math.random() * (SuikaEngine.BOARD_W - 40),
                    y: -10 - Math.random() * 90,
                    vx: (Math.random() - 0.5) * 90,
                    vy: 85 + Math.random() * 140,
                    w: 6 + Math.random() * 5,
                    h: 4 + Math.random() * 3,
                    rot: Math.random() * Math.PI * 2,
                    vrot: (Math.random() - 0.5) * 9,
                    flip: Math.random() * Math.PI * 2,
                    vflip: 6 + Math.random() * 8,
                    color: palette[i % palette.length],
                    alpha: 1,
                    life: 1.7 + Math.random() * 1.1
                });
            }
        }

        function spawnMergeVfx(ev) {
            const baseDef = SuikaEngine.FRUITS[ev.tier] || SuikaEngine.FRUITS[0];
            const themed = SuikaEngine.getThemeItem(currentTheme, ev.tier);
            const count = ev.type === 'supernova' ? 42 : (12 + ev.tier * 2);
            for (let i = 0; i < count; i++) {
                const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
                const spd = (ev.type === 'supernova' ? 150 : 70) + Math.random() * 155;
                vfx.particles.push({
                    x: ev.x,
                    y: ev.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 45,
                    size: 3 + Math.random() * (ev.type === 'supernova' ? 5.5 : 3.5),
                    color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? themed.juice : themed.color),
                    alpha: 1,
                    life: 0.48 + Math.random() * 0.35
                });
            }
            vfx.rings.push({
                x: ev.x,
                y: ev.y,
                r: baseDef.radius * 0.45,
                maxR: baseDef.radius * (ev.type === 'supernova' ? 2.8 : 1.85),
                color: ev.type === 'supernova' ? '#facc15' : themed.juice,
                width: ev.type === 'supernova' ? 6 : 3.8,
                alpha: 0.92
            });
            const label = ev.type === 'supernova'
                ? `${themed.emoji} 終極爆破 +${ev.points}!`
                : (ev.combo >= 2 ? `+${ev.points} (${ev.combo}連!)` : `+${ev.points}`);
            vfx.popups.push({
                x: Math.max(46, Math.min(SuikaEngine.BOARD_W - 46, ev.x)),
                y: Math.max(30, ev.y - 12),
                vy: -52,
                text: label,
                color: ev.type === 'supernova' || ev.isWatermelon ? '#dc2626' : (currentTheme === 'neon' ? '#fde047' : '#b45309'),
                size: ev.type === 'supernova' || ev.isWatermelon ? 19 : (ev.combo >= 2 ? 16 : 14),
                alpha: 1
            });

            // High-tier Hit-Stop, Full-Jar Confetti, Golden Radial Flash & Haptics!
            if (ev.type === 'supernova' || ev.isWatermelon) {
                vfx.hitShake = 8.5;
                vfx.hitStop = 0.13;
                vfx.flashAlpha = 0.9;
                vfx.flashX = ev.x;
                vfx.flashY = ev.y;
                spawnConfetti(58);
                vibrate([25, 35, 25, 35, 45]);
            } else if (ev.tier >= 8) {
                vfx.hitShake = 5.5;
                vfx.hitStop = 0.08;
                vfx.flashAlpha = 0.55;
                vfx.flashX = ev.x;
                vfx.flashY = ev.y;
                if (ev.tier >= 9) spawnConfetti(32);
                vibrate([18, 28, 24]);
            } else if (ev.combo >= 3) {
                vfx.hitShake = 4;
                vibrate([14, 24, 18]);
            } else if (ev.tier >= 6) {
                vfx.hitShake = 3.5;
                vibrate(16);
            } else {
                vibrate(11);
            }
        }

        function spawnPopVfx(fruit) {
            const themed = SuikaEngine.getThemeItem(currentTheme, fruit.tier);
            for (let i = 0; i < 16; i++) {
                const a = (Math.PI * 2 * i) / 16;
                const spd = 70 + Math.random() * 110;
                vfx.particles.push({
                    x: fruit.x,
                    y: fruit.y,
                    vx: Math.cos(a) * spd,
                    vy: Math.sin(a) * spd - 30,
                    size: 3.5 + Math.random() * 3,
                    color: i % 2 === 0 ? themed.color : themed.juice,
                    alpha: 1,
                    life: 0.45
                });
            }
            vfx.popups.push({
                x: fruit.x,
                y: fruit.y - 10,
                vy: -42,
                text: `🔨 敲碎 ${themed.name}`,
                color: '#dc2626',
                size: 14,
                alpha: 1
            });
        }

        function updateVfx(dt) {
            if (vfx.hitShake > 0) vfx.hitShake = Math.max(0, vfx.hitShake - dt * 22);
            if (vfx.flashAlpha > 0) vfx.flashAlpha = Math.max(0, vfx.flashAlpha - dt * 2.6);
            for (let i = vfx.particles.length - 1; i >= 0; i--) {
                const p = vfx.particles[i];
                p.vy += 420 * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.life -= dt;
                p.alpha = Math.max(0, p.life * 2);
                if (p.life <= 0) vfx.particles.splice(i, 1);
            }
            for (let i = vfx.rings.length - 1; i >= 0; i--) {
                const r = vfx.rings[i];
                r.r += (r.maxR - r.r) * Math.min(1, dt * 11);
                r.alpha -= dt * 2.4;
                if (r.alpha <= 0) vfx.rings.splice(i, 1);
            }
            for (let i = vfx.confetti.length - 1; i >= 0; i--) {
                const c = vfx.confetti[i];
                c.vy += 155 * dt;
                c.vx *= Math.exp(-0.6 * dt);
                c.x += (c.vx + Math.sin(c.flip * 0.7) * 28) * dt;
                c.y += c.vy * dt;
                c.rot += c.vrot * dt;
                c.flip += c.vflip * dt;
                c.life -= dt;
                c.alpha = Math.min(1, Math.max(0, c.life * 1.4));
                if (c.life <= 0 || c.y > SuikaEngine.BOARD_H + 20) vfx.confetti.splice(i, 1);
            }
            for (let i = vfx.popups.length - 1; i >= 0; i--) {
                const pop = vfx.popups[i];
                pop.y += pop.vy * dt;
                pop.alpha -= dt * 1.15;
                if (pop.alpha <= 0) vfx.popups.splice(i, 1);
            }
        }

        function handleGameOver() {
            SuikaAudio.playGameOver();
            const prevBest = getCurrentBest();
            const isNewRecord = state.score > prevBest;
            if (state.mode === 'daily') {
                if (isNewRecord) progress.bestDailyMap[state.dateKey] = state.score;
            } else if (isNewRecord) {
                progress.bestClassic = state.score;
            }
            if (state.maxTierReached > progress.maxTierEver) progress.maxTierEver = state.maxTierReached;
            progress.watermelonsEver += state.watermelonsCrafted;
            progress.gamesPlayed += 1;
            saveProgress(progress);

            const topDef = SuikaEngine.FRUITS[state.maxTierReached] || SuikaEngine.FRUITS[0];
            overTitle.textContent = state.watermelonsCrafted > 0 ? '🍉 太強啦！合成大西瓜！' : '果籃滿出來囉！';
            overScore.textContent = `${state.score.toLocaleString()} 分`;
            overTopFruit.textContent = `本局最高：${topDef.emoji} ${topDef.name}${state.watermelonsCrafted > 0 ? `（大西瓜 ×${state.watermelonsCrafted}）` : ''}`;
            overBestNote.textContent = isNewRecord ? '🎉 刷新個人最高紀錄！' : `歷史最高：${Math.max(state.score, prevBest).toLocaleString()} 分`;
            overModal.hidden = false;
            syncHud();
        }

        function startNewGame(mode = currentMode) {
            currentMode = mode;
            state = SuikaEngine.createGameState({ mode: currentMode });
            vfx.particles.length = 0;
            vfx.rings.length = 0;
            vfx.popups.length = 0;
            vfx.hitShake = 0;
            overModal.hidden = true;
            statusMsg.textContent = currentMode === 'daily'
                ? '📅 每日挑戰：今天所有人抽到的水果順序完全相同，滑動瞄準放手落下！'
                : '單指左右滑動瞄準、放手落下，相同水果碰撞就能合成升級大西瓜！';
            syncHud();
        }

        function getBoardCoords(ev) {
            const rect = canvas.getBoundingClientRect();
            const scaleX = SuikaEngine.BOARD_W / Math.max(1, rect.width);
            const scaleY = SuikaEngine.BOARD_H / Math.max(1, rect.height);
            return {
                x: (ev.clientX - rect.left) * scaleX,
                y: (ev.clientY - rect.top) * scaleY
            };
        }

        canvas.addEventListener('pointerdown', (ev) => {
            if (state.gameOver) return;
            ev.preventDefault();
            const pt = getBoardCoords(ev);
            if (state.popMode) {
                const removed = SuikaEngine.popFruitAt(state, pt.x, pt.y);
                if (removed) {
                    SuikaAudio.playPowerup();
                    spawnPopVfx(removed);
                    statusMsg.textContent = `🔨 已敲碎 ${SuikaEngine.FRUITS[removed.tier].name}，騰出空間囉！`;
                    syncHud();
                } else {
                    statusMsg.textContent = '請直接點擊罐子裡想敲碎的水果（再點一次「🔨 敲一顆」可取消）。';
                }
                return;
            }
            isDragging = true;
            try { canvas.setPointerCapture(ev.pointerId); } catch {}
            SuikaEngine.setAimX(state, pt.x);
        });

        canvas.addEventListener('pointermove', (ev) => {
            if (state.gameOver || state.popMode) return;
            if (isDragging || ev.pointerType === 'mouse') {
                const pt = getBoardCoords(ev);
                SuikaEngine.setAimX(state, pt.x);
            }
        });

        function finishDrop(ev) {
            if (!isDragging) return;
            isDragging = false;
            try { canvas.releasePointerCapture(ev.pointerId); } catch {}
            if (state.gameOver || state.popMode) return;
            const pt = getBoardCoords(ev);
            SuikaEngine.setAimX(state, pt.x);
            const dropped = SuikaEngine.dropCurrentFruit(state);
            if (dropped) {
                SuikaAudio.playDrop();
                syncHud();
            }
        }
        canvas.addEventListener('pointerup', finishDrop);
        canvas.addEventListener('pointercancel', () => { isDragging = false; });

        // Keyboard support for desktop accessibility
        window.addEventListener('keydown', (ev) => {
            if (state.gameOver || !overModal.hidden) return;
            const tag = ev.target && ev.target.tagName;
            if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return;
            if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
                SuikaEngine.setAimX(state, state.aimX - 18);
            } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
                SuikaEngine.setAimX(state, state.aimX + 18);
            } else if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowDown') {
                ev.preventDefault();
                const dropped = SuikaEngine.dropCurrentFruit(state);
                if (dropped) {
                    SuikaAudio.playDrop();
                    syncHud();
                }
            }
        });

        shakeBtn.addEventListener('click', () => {
            if (SuikaEngine.triggerShake(state)) {
                SuikaAudio.playPowerup();
                statusMsg.textContent = '🥤 搖晃罐子！讓卡住的水果滾動合成！';
                syncHud();
            }
        });

        popBtn.addEventListener('click', () => {
            if (state.gameOver || state.powerups.pop <= 0 || state.fruits.length === 0) return;
            state.popMode = !state.popMode;
            statusMsg.textContent = state.popMode
                ? '🔨 敲碎模式已開啟：點擊罐內任一顆擋路水果即可消除！'
                : '已取消敲碎模式，繼續滑動投放水果。';
            syncHud();
        });

        swapBtn.addEventListener('click', () => {
            if (SuikaEngine.swapNextFruit(state)) {
                SuikaAudio.playPowerup();
                const cur = SuikaEngine.FRUITS[state.currentTier];
                statusMsg.textContent = `🔄 已切換為 ${cur.emoji} ${cur.name}！`;
                syncHud();
            }
        });

        restartBtn.addEventListener('click', () => startNewGame(currentMode));
        overRestartBtn.addEventListener('click', () => startNewGame(currentMode));

        modeClassicBtn.addEventListener('click', () => {
            if (currentMode !== 'classic') startNewGame('classic');
        });
        modeDailyBtn.addEventListener('click', () => {
            if (currentMode !== 'daily') startNewGame('daily');
        });

        themeToggleBtn.addEventListener('click', () => {
            const idx = THEME_ORDER.indexOf(currentTheme);
            currentTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
            progress.theme = currentTheme;
            saveProgress(progress);
            buildEvolutionStrip();
            const themeObj = SuikaEngine.THEMES[currentTheme];
            statusMsg.textContent = `${themeObj.icon} 已切換為「${themeObj.name}」主題！`;
            vibrate(10);
            syncHud();
        });

        soundToggleBtn.addEventListener('click', () => {
            progress.soundOn = !progress.soundOn;
            SuikaAudio.setEnabled(progress.soundOn);
            saveProgress(progress);
            syncHud();
        });

        overShareBtn.addEventListener('click', async () => {
            const text = SuikaEngine.formatShareReport(state, getCurrentBest(), currentTheme);
            try {
                await navigator.clipboard.writeText(text);
                overShareBtn.textContent = '✅ 已複製戰績！';
                setTimeout(() => { overShareBtn.textContent = '📋 複製戰績分享'; }, 1800);
            } catch {
                statusMsg.textContent = text;
            }
        });

        const FIXED_DT = SuikaEngine.FIXED_DT || (1 / 60);
        let accumulator = 0;

        function processEvents(events) {
            if (!events || events.length === 0) return;
            let needSync = false;
            for (const ev of events) {
                if (ev.type === 'merge') {
                    needSync = true;
                    spawnMergeVfx(ev);
                    if (ev.isWatermelon) {
                        const topDef = SuikaEngine.getThemeItem(currentTheme, 10);
                        SuikaAudio.playWatermelonFanfare();
                        statusMsg.textContent = `${topDef.emoji} 恭喜合成終極「${topDef.name}」！！再合一個觸發終極爆破！`;
                    } else {
                        SuikaAudio.playMerge(ev.tier, ev.combo);
                        if (ev.combo >= 3) {
                            statusMsg.textContent = `🔥 超爽 ${ev.combo} 連擊合成！獲得 +${ev.points} 分！`;
                        }
                    }
                } else if (ev.type === 'supernova') {
                    needSync = true;
                    spawnMergeVfx(ev);
                    SuikaAudio.playWatermelonFanfare();
                    statusMsg.textContent = `💥 雙頂階終極爆破！狂賺 +${ev.points} 分並騰出超大空間！`;
                } else if (ev.type === 'impact') {
                    SuikaAudio.playImpact(ev.speed, ev.tier);
                } else if (ev.type === 'gameover') {
                    handleGameOver();
                }
            }
            if (needSync && !state.gameOver) syncHud();
        }

        function tick(nowMs) {
            const frameDt = Math.min(0.066, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
            lastFrameMs = nowMs;

            // Brief dramatic Hit-Stop freeze-frame on monumental merges (tier >= 8 / Watermelon)
            if (vfx.hitStop > 0) {
                vfx.hitStop = Math.max(0, vfx.hitStop - frameDt);
                updateVfx(frameDt * 0.45);
                SuikaArt.drawScene(ctx, state, vfx, nowMs, currentTheme);
                requestAnimationFrame(tick);
                return;
            }

            accumulator += frameDt;
            let steps = 0;
            while (accumulator >= FIXED_DT && steps < 4) {
                const events = SuikaEngine.stepPhysics(state, FIXED_DT);
                processEvents(events);
                accumulator -= FIXED_DT;
                steps += 1;
            }
            if (steps === 4) accumulator = 0;

            updateVfx(frameDt);
            SuikaArt.drawScene(ctx, state, vfx, nowMs, currentTheme);
            requestAnimationFrame(tick);
        }

        syncHud();
        requestAnimationFrame(tick);
    });
})();
