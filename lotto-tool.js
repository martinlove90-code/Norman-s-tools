const LottoTool = (() => {
    const STORAGE_KEY = 'lottoToolSettings';
    const GAMES = {
        big: {
            id: 'big',
            name: '大樂透',
            subtitle: '從 01～49 隨機抽出 6 個不重複號碼',
            mainCount: 6,
            mainMin: 1,
            mainMax: 49,
            allowRepeat: false,
            sortMain: true,
            padWidth: 2,
            special: null
        },
        power: {
            id: 'power',
            name: '威力彩',
            subtitle: '第一區 01～38 抽 6 碼 ＋ 第二區 01～08 特別號 1 碼',
            mainCount: 6,
            mainMin: 1,
            mainMax: 38,
            allowRepeat: false,
            sortMain: true,
            padWidth: 2,
            special: { min: 1, max: 8, padWidth: 2, label: '第二區' }
        },
        daily539: {
            id: 'daily539',
            name: '今彩 539',
            subtitle: '從 01～39 隨機抽出 5 個不重複號碼',
            mainCount: 5,
            mainMin: 1,
            mainMax: 39,
            allowRepeat: false,
            sortMain: true,
            padWidth: 2,
            special: null
        },
        star4: {
            id: 'star4',
            name: '4 星彩',
            subtitle: '依序抽出 4 個 0～9 數字（可重複）',
            mainCount: 4,
            mainMin: 0,
            mainMax: 9,
            allowRepeat: true,
            sortMain: false,
            padWidth: 1,
            special: null
        }
    };

    function randomInt(min, max, rng) {
        const span = max - min + 1;
        if (typeof rng === 'function') {
            return min + Math.floor(rng() * span);
        }
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            const limit = Math.floor(0x100000000 / span) * span;
            const buf = new Uint32Array(1);
            let value = 0;
            do {
                crypto.getRandomValues(buf);
                value = buf[0];
            } while (value >= limit);
            return min + (value % span);
        }
        return min + Math.floor(Math.random() * span);
    }

    function formatNumber(num, padWidth) {
        return String(num).padStart(padWidth, '0');
    }

    function drawOneSet(gameId, rng) {
        const game = GAMES[gameId] || GAMES.big;
        let main = [];
        if (game.allowRepeat) {
            for (let i = 0; i < game.mainCount; i++) {
                main.push(randomInt(game.mainMin, game.mainMax, rng));
            }
        } else {
            const picked = new Set();
            while (picked.size < game.mainCount) {
                picked.add(randomInt(game.mainMin, game.mainMax, rng));
            }
            main = Array.from(picked);
            if (game.sortMain) main.sort((a, b) => a - b);
        }

        const special = game.special
            ? randomInt(game.special.min, game.special.max, rng)
            : null;

        return {
            gameId: game.id,
            main,
            special,
            mainFormatted: main.map((n) => formatNumber(n, game.padWidth)),
            specialFormatted: special !== null ? formatNumber(special, game.special.padWidth) : null
        };
    }

    function drawSets(gameId, count = 1, rng) {
        const safeCount = Math.max(1, Math.min(5, Math.floor(Number(count) || 1)));
        const sets = [];
        for (let i = 0; i < safeCount; i++) {
            sets.push(drawOneSet(gameId, rng));
        }
        return sets;
    }

    function formatCopyText(gameId, sets) {
        const game = GAMES[gameId] || GAMES.big;
        const lines = [`🎰 台灣彩券選號｜${game.name}（共 ${sets.length} 組）`];
        sets.forEach((set, idx) => {
            const prefix = sets.length > 1 ? `第 ${idx + 1} 組：` : '號碼：';
            const mainStr = game.id === 'star4'
                ? set.mainFormatted.join(' ')
                : set.mainFormatted.join('、');
            const specialStr = set.specialFormatted !== null
                ? ` ｜ 第二區：${set.specialFormatted}`
                : '';
            lines.push(`${prefix}${mainStr}${specialStr}`);
        });
        return lines.join('\n');
    }

    function init() {
        if (typeof document === 'undefined') return;
        const gameTabs = Array.from(document.querySelectorAll('.lotto-tab'));
        const setCountSelect = document.getElementById('setCountSelect');
        const subtitleEl = document.getElementById('lottoSubtitle');
        const setsContainer = document.getElementById('lottoSetsContainer');
        const generateBtn = document.getElementById('generateBtn');
        const copyBtn = document.getElementById('copyLottoBtn');
        if (!setsContainer || !generateBtn) return;

        const saved = typeof toolStorage !== 'undefined' ? toolStorage.getJSON(STORAGE_KEY) : null;
        let activeGameId = GAMES[saved?.gameId] ? saved.gameId : 'big';
        let setCount = [1, 2, 3, 5].includes(Number(saved?.setCount)) ? Number(saved.setCount) : 1;
        let lastDrawnSets = [];
        let isDrawing = false;
        let pendingTimers = [];

        if (setCountSelect) setCountSelect.value = String(setCount);

        function clearTimers() {
            pendingTimers.forEach((id) => clearTimeout(id));
            pendingTimers = [];
        }

        function persist() {
            if (typeof toolStorage !== 'undefined') {
                toolStorage.set(STORAGE_KEY, JSON.stringify({ gameId: activeGameId, setCount }));
            }
        }

        const STAR4_POS_LABELS = ['千位', '百位', '十位', '個位'];

        function createBallEl(text, variant = 'main') {
            const ball = document.createElement('div');
            ball.className = variant === 'special' ? 'ball ball-special' : 'ball';
            ball.textContent = text;
            return ball;
        }

        function renderPlaceholders() {
            clearTimers();
            const game = GAMES[activeGameId];
            if (subtitleEl) subtitleEl.textContent = game.subtitle;
            setsContainer.innerHTML = '';
            lastDrawnSets = [];
            if (copyBtn) copyBtn.hidden = true;

            for (const tab of gameTabs) {
                const isCurrent = tab.dataset.game === activeGameId;
                tab.classList.toggle('active', isCurrent);
                tab.setAttribute('aria-pressed', String(isCurrent));
            }

            for (let s = 0; s < setCount; s++) {
                const row = document.createElement('div');
                row.className = 'lotto-set-row';
                if (setCount > 1) {
                    const label = document.createElement('span');
                    label.className = 'set-label';
                    label.textContent = `第 ${s + 1} 組`;
                    row.appendChild(label);
                }
                const ballsWrap = document.createElement('div');
                ballsWrap.className = 'balls-container';
                for (let i = 0; i < game.mainCount; i++) {
                    if (game.id === 'star4') {
                        const slot = document.createElement('div');
                        slot.className = 'ball-slot';
                        slot.appendChild(createBallEl('?', 'main'));
                        const pos = document.createElement('span');
                        pos.className = 'ball-pos-label';
                        pos.textContent = STAR4_POS_LABELS[i] || '';
                        slot.appendChild(pos);
                        ballsWrap.appendChild(slot);
                    } else {
                        ballsWrap.appendChild(createBallEl('?', 'main'));
                    }
                }
                if (game.special) {
                    const sep = document.createElement('span');
                    sep.className = 'zone-sep';
                    sep.textContent = '+';
                    ballsWrap.appendChild(sep);
                    ballsWrap.appendChild(createBallEl('?', 'special'));
                }
                row.appendChild(ballsWrap);
                setsContainer.appendChild(row);
            }
        }

        function runDraw() {
            if (isDrawing) return;
            clearTimers();
            if (typeof toolAudio !== 'undefined') {
                toolAudio.unlock();
                toolAudio.start();
            }
            isDrawing = true;
            generateBtn.disabled = true;
            generateBtn.style.opacity = '0.7';
            if (copyBtn) copyBtn.hidden = true;

            renderPlaceholders();
            const sets = drawSets(activeGameId, setCount);
            lastDrawnSets = sets;

            const allBallNodes = Array.from(setsContainer.querySelectorAll('.ball'));
            const revealValues = [];
            for (const set of sets) {
                for (const val of set.mainFormatted) revealValues.push(val);
                if (set.specialFormatted !== null) revealValues.push(set.specialFormatted);
            }

            const stepDelay = setCount === 1 ? 340 : 120;
            revealValues.forEach((val, idx) => {
                const ball = allBallNodes[idx];
                const t1 = setTimeout(() => {
                    ball.style.transform = 'scale(0)';
                    ball.style.opacity = '0.45';
                    const t2 = setTimeout(() => {
                        if (typeof toolAudio !== 'undefined') toolAudio.flip();
                        ball.textContent = val;
                        ball.style.transform = 'scale(1)';
                        ball.style.opacity = '1';
                    }, 160);
                    pendingTimers.push(t2);

                    if (idx === revealValues.length - 1) {
                        const tDone = setTimeout(() => {
                            if (typeof toolAudio !== 'undefined') toolAudio.win();
                            isDrawing = false;
                            generateBtn.disabled = false;
                            generateBtn.style.opacity = '1';
                            if (copyBtn) {
                                copyBtn.textContent = '📋 複製選號結果';
                                copyBtn.hidden = false;
                            }
                        }, 180);
                        pendingTimers.push(tDone);
                    }
                }, idx * stepDelay);
                pendingTimers.push(t1);
            });
        }

        for (const tab of gameTabs) {
            tab.addEventListener('click', () => {
                if (isDrawing) return;
                activeGameId = GAMES[tab.dataset.game] ? tab.dataset.game : 'big';
                persist();
                renderPlaceholders();
            });
        }

        if (setCountSelect) {
            setCountSelect.addEventListener('change', () => {
                if (isDrawing) return;
                setCount = Math.max(1, Math.min(5, Number(setCountSelect.value) || 1));
                persist();
                renderPlaceholders();
            });
        }

        generateBtn.addEventListener('click', runDraw);

        if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
                if (lastDrawnSets.length === 0) return;
                const text = formatCopyText(activeGameId, lastDrawnSets);
                const copied = typeof ListIO !== 'undefined' ? await ListIO.copyText(text) : false;
                copyBtn.textContent = copied ? '✅ 已複製號碼！' : '❌ 複製失敗';
                setTimeout(() => {
                    copyBtn.textContent = '📋 複製選號結果';
                }, 1800);
            });
        }

        renderPlaceholders();
    }

    return {
        GAMES,
        drawOneSet,
        drawSets,
        formatCopyText,
        init
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = LottoTool;
if (typeof document !== 'undefined') LottoTool.init();
