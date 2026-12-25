const MagicSortUI = (() => {
    const PROGRESS_KEY = 'magicSortProgress';
    const SOUND_KEY = 'tool_sound_enabled';

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function easeOutBack(t) {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }

    function createPotionAudio() {
        let ctx = null;
        let enabled = typeof toolStorage !== 'undefined'
            ? toolStorage.get(SOUND_KEY) !== 'false'
            : true;

        function ensureContext() {
            if (!enabled || typeof window === 'undefined') return null;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;
            if (!ctx) ctx = new AudioCtx();
            if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
            return ctx;
        }

        function tone(freqStart, freqEnd, duration, gainPeak = 0.12, type = 'sine', delay = 0) {
            const ac = ensureContext();
            if (!ac) return;
            const now = ac.currentTime + delay;
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        return {
            isEnabled: () => enabled,
            setEnabled(next) {
                enabled = Boolean(next);
                if (typeof toolStorage !== 'undefined') {
                    toolStorage.set(SOUND_KEY, String(enabled));
                }
            },
            unlock: () => { ensureContext(); },
            playSelect() {
                tone(980, 1340, 0.08, 0.09, 'sine', 0);
                tone(1960, 2150, 0.05, 0.03, 'triangle', 0.01);
            },
            playDeselect() {
                tone(760, 520, 0.07, 0.06, 'sine', 0);
            },
            playInvalid() {
                tone(185, 110, 0.11, 0.1, 'triangle', 0);
            },
            playPour(layerCount, fillRatio) {
                const drops = Math.min(5, Math.max(2, layerCount + 1));
                const base = 360 + fillRatio * 240;
                for (let i = 0; i < drops; i++) {
                    const f = base + i * 75;
                    tone(f * 0.85, f * 1.18, 0.075, 0.085, 'sine', i * 0.068);
                }
            },
            playCork() {
                // Crisp cork "POP!" followed by tiny magic sparkle chime
                tone(220, 680, 0.075, 0.16, 'sine', 0);
                tone(1046.5, 1046.5, 0.18, 0.08, 'triangle', 0.06);
                tone(1318.5, 1318.5, 0.22, 0.08, 'triangle', 0.11);
                tone(1568, 1568, 0.28, 0.09, 'sine', 0.16);
            },
            playWin() {
                const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5, 1567.98];
                notes.forEach((n, idx) => {
                    tone(n, n, 0.26, 0.09, idx % 2 === 0 ? 'sine' : 'triangle', idx * 0.07);
                });
            },
            playDeadlock() {
                tone(330, 260, 0.16, 0.1, 'triangle', 0);
                tone(240, 175, 0.24, 0.11, 'triangle', 0.15);
            }
        };
    }

    /**
     * Computes responsive bottle slot rectangles (x, y = top-left of bottle box; cx, cy = center).
     */
    function computeLayout(bottles, mode, width, height) {
        const slots = [];
        const padX = Math.max(14, width * 0.04);
        const padTop = Math.max(36, height * 0.09);
        const padBottom = Math.max(20, height * 0.05);
        const usableW = Math.max(120, width - padX * 2);
        const usableH = Math.max(160, height - padTop - padBottom);

        if (mode === 'mega' && bottles.length > 0 && bottles[0].kind === 'mega') {
            const megaPadX = Math.max(10, width * 0.025);
            const megaPadTop = Math.max(30, height * 0.058);
            const megaPadBottom = Math.max(14, height * 0.03);
            const megaUsableW = Math.max(160, width - megaPadX * 2);
            const megaUsableH = Math.max(260, height - megaPadTop - megaPadBottom);

            const leftRatio = width < 460 ? 0.17 : 0.155;
            const gapMid = Math.max(10, Math.min(24, width * 0.032));
            const megaAreaW = megaUsableW * leftRatio;
            const gridAreaX = megaPadX + megaAreaW + gapMid;
            const gridAreaW = Math.max(140, megaUsableW - megaAreaW - gapMid);

            const stdCount = bottles.length - 1;
            const rows = 5;
            const maxCols = Math.max(6, Math.ceil(stdCount / rows));
            const gapX = Math.max(5, Math.min(14, gridAreaW * 0.024));
            const gapY = Math.max(11, Math.min(18, megaUsableH * 0.028));

            const cellW = (gridAreaW - gapX * (maxCols - 1)) / maxCols;
            const cellH = (megaUsableH - gapY * (rows - 1)) / rows;
            const bottleH = Math.min(cellH * 0.96, cellW * 2.55, 108);
            const bottleW = Math.min(cellW * 0.92, bottleH * 0.44);

            const totalGridH = rows * bottleH + (rows - 1) * gapY;
            const startY = megaPadTop + (megaUsableH - totalGridH) / 2;

            // Left super-tall collector column aligned from row 1 top to row 5 bottom
            const megaH = totalGridH;
            const megaW = Math.min(megaAreaW * 0.92, bottleW * 1.48, 62);
            const megaX = megaPadX + (megaAreaW - megaW) / 2;
            const megaY = startY;

            slots.push({
                index: 0,
                x: megaX,
                y: megaY,
                w: megaW,
                h: megaH,
                cx: megaX + megaW / 2,
                cy: megaY + megaH / 2
            });

            let idx = 1;
            for (let r = 0; r < rows; r++) {
                const remaining = stdCount - (idx - 1);
                const rowsLeft = rows - r;
                const colsInRow = Math.ceil(remaining / rowsLeft);
                const rowW = colsInRow * bottleW + (colsInRow - 1) * gapX;
                const rowStartX = gridAreaX + (gridAreaW - rowW) / 2;
                const y = startY + r * (bottleH + gapY);

                for (let c = 0; c < colsInRow && idx < bottles.length; c++, idx++) {
                    const x = rowStartX + c * (bottleW + gapX);
                    slots.push({
                        index: idx,
                        x,
                        y,
                        w: bottleW,
                        h: bottleH,
                        cx: x + bottleW / 2,
                        cy: y + bottleH / 2
                    });
                }
            }
            return slots;
        }

        if (mode === 'giant' && bottles.length > 0 && bottles[0].kind === 'giant') {
            const leftRatio = width < 480 ? 0.26 : 0.24;
            const gapMid = Math.max(12, width * 0.03);
            const giantAreaW = usableW * leftRatio;
            const gridAreaX = padX + giantAreaW + gapMid;
            const gridAreaW = Math.max(120, usableW - giantAreaW - gapMid);

            const giantH = Math.min(usableH * 0.94, giantAreaW * 4.4);
            const giantW = Math.min(giantAreaW * 0.92, giantH * 0.29);
            const giantX = padX + (giantAreaW - giantW) / 2;
            const giantY = padTop + (usableH - giantH) / 2 + 8;

            slots.push({
                index: 0,
                x: giantX,
                y: giantY,
                w: giantW,
                h: giantH,
                cx: giantX + giantW / 2,
                cy: giantY + giantH / 2
            });

            const stdCount = bottles.length - 1;
            const rows = stdCount <= 6 ? 2 : stdCount <= 12 ? 3 : 4;
            const maxCols = Math.ceil(stdCount / rows);
            const gapX = Math.max(8, Math.min(18, gridAreaW * 0.035));
            const gapY = Math.max(24, Math.min(34, usableH * 0.055));

            const cellW = (gridAreaW - gapX * (maxCols - 1)) / maxCols;
            const cellH = (usableH - gapY * (rows - 1)) / rows;
            const bottleH = Math.min(cellH * 0.92, cellW * 2.55, 138);
            const bottleW = Math.min(cellW * 0.88, bottleH * 0.41);

            const totalGridH = rows * bottleH + (rows - 1) * gapY;
            const startY = padTop + (usableH - totalGridH) / 2 + 8;

            let idx = 1;
            for (let r = 0; r < rows; r++) {
                const remaining = stdCount - (idx - 1);
                const rowsLeft = rows - r;
                const colsInRow = Math.ceil(remaining / rowsLeft);
                const rowW = colsInRow * bottleW + (colsInRow - 1) * gapX;
                const rowStartX = gridAreaX + (gridAreaW - rowW) / 2;
                const y = startY + r * (bottleH + gapY);

                for (let c = 0; c < colsInRow && idx < bottles.length; c++, idx++) {
                    const x = rowStartX + c * (bottleW + gapX);
                    slots.push({
                        index: idx,
                        x,
                        y,
                        w: bottleW,
                        h: bottleH,
                        cx: x + bottleW / 2,
                        cy: y + bottleH / 2
                    });
                }
            }
            return slots;
        }

        if (mode === 'tall') {
            const count = bottles.length;
            const rows = count > 8 ? 2 : 1;
            const maxCols = Math.ceil(count / rows);
            const gapX = Math.max(10, Math.min(24, usableW * 0.032));
            const gapY = Math.max(28, usableH * 0.06);
            const cellW = (usableW - gapX * (maxCols - 1)) / maxCols;
            const cellH = (usableH - gapY * (rows - 1)) / rows;

            const bottleH = Math.min(cellH * 0.92, rows === 1 ? 370 : 195);
            const bottleW = Math.min(cellW * 0.86, bottleH * 0.215, 58);

            const totalH = rows * bottleH + (rows - 1) * gapY;
            const startY = padTop + (usableH - totalH) / 2 + 10;

            let idx = 0;
            for (let r = 0; r < rows; r++) {
                const colsInRow = Math.ceil((count - idx) / (rows - r));
                const rowW = colsInRow * bottleW + (colsInRow - 1) * gapX;
                const rowStartX = padX + (usableW - rowW) / 2;
                const y = startY + r * (bottleH + gapY);

                for (let c = 0; c < colsInRow && idx < count; c++, idx++) {
                    const x = rowStartX + c * (bottleW + gapX);
                    slots.push({
                        index: idx,
                        x,
                        y,
                        w: bottleW,
                        h: bottleH,
                        cx: x + bottleW / 2,
                        cy: y + bottleH / 2
                    });
                }
            }
            return slots;
        }

        // Classic mode
        const count = bottles.length;
        let rows = 1;
        if (count > 5 && count <= 12) rows = 2;
        else if (count > 12) rows = 3;
        if (width < 420 && count === 5) rows = 2;

        const maxCols = Math.ceil(count / rows);
        const gapX = Math.max(10, Math.min(26, usableW * 0.04));
        const gapY = Math.max(28, Math.min(44, usableH * 0.08));
        const cellW = (usableW - gapX * (maxCols - 1)) / maxCols;
        const cellH = (usableH - gapY * (rows - 1)) / rows;

        const bottleH = Math.min(cellH * 0.9, cellW * 2.55, rows === 1 ? 220 : 172);
        const bottleW = Math.min(cellW * 0.86, bottleH * 0.41, 74);

        const totalH = rows * bottleH + (rows - 1) * gapY;
        const startY = padTop + (usableH - totalH) / 2 + 8;

        let idx = 0;
        for (let r = 0; r < rows; r++) {
            const colsInRow = Math.ceil((count - idx) / (rows - r));
            const rowW = colsInRow * bottleW + (colsInRow - 1) * gapX;
            const rowStartX = padX + (usableW - rowW) / 2;
            const y = startY + r * (bottleH + gapY);

            for (let c = 0; c < colsInRow && idx < count; c++, idx++) {
                const x = rowStartX + c * (bottleW + gapX);
                slots.push({
                    index: idx,
                    x,
                    y,
                    w: bottleW,
                    h: bottleH,
                    cx: x + bottleW / 2,
                    cy: y + bottleH / 2
                });
            }
        }
        return slots;
    }

    /**
     * Defines bottle outer silhouette path centered horizontally at x=0, spanning y=0..h.
     */
    function traceBottlePath(ctx, w, h, kind) {
        const hw = w / 2;
        const neckH = kind === 'mega' ? h * 0.022 : kind === 'giant' ? h * 0.055 : kind === 'tall' ? h * 0.055 : h * 0.115;
        const shoulderH = kind === 'mega' ? h * 0.018 : kind === 'giant' ? h * 0.035 : kind === 'tall' ? h * 0.035 : h * 0.085;
        const neckHW = kind === 'mega' ? hw * 0.66 : kind === 'giant' ? hw * 0.30 : kind === 'tall' ? hw * 0.66 : hw * 0.44;
        const baseR = Math.min(hw * 0.45, 16);

        ctx.beginPath();
        if (kind === 'giant') {
            // Tapered conical giant flask matching screenshot #1
            const topY = neckH;
            const shY = neckH + shoulderH;
            ctx.moveTo(-neckHW, 0);
            ctx.lineTo(neckHW, 0);
            ctx.lineTo(neckHW, topY);
            ctx.quadraticCurveTo(neckHW * 1.15, shY, neckHW * 1.24, shY + 6);
            ctx.lineTo(hw, h - baseR);
            ctx.quadraticCurveTo(hw, h, hw - baseR * 1.1, h);
            ctx.lineTo(-hw + baseR * 1.1, h);
            ctx.quadraticCurveTo(-hw, h, -hw, h - baseR);
            ctx.lineTo(-neckHW * 1.24, shY + 6);
            ctx.quadraticCurveTo(-neckHW * 1.15, shY, -neckHW, topY);
            ctx.closePath();
            return { neckH, shoulderY: shY + 6, liquidTopY: shY + 10, liquidBottomY: h - 3, neckHW };
        }

        const shY = neckH + shoulderH;
        ctx.moveTo(-neckHW, 0);
        ctx.lineTo(neckHW, 0);
        ctx.lineTo(neckHW, neckH);
        ctx.bezierCurveTo(neckHW, neckH + shoulderH * 0.5, hw, neckH + shoulderH * 0.4, hw, shY);
        ctx.lineTo(hw, h - baseR);
        ctx.quadraticCurveTo(hw, h, hw - baseR, h);
        ctx.lineTo(-hw + baseR, h);
        ctx.quadraticCurveTo(-hw, h, -hw, h - baseR);
        ctx.lineTo(-hw, shY);
        ctx.bezierCurveTo(-hw, neckH + shoulderH * 0.4, -neckHW, neckH + shoulderH * 0.5, -neckHW, neckH);
        ctx.closePath();
        return { neckH, shoulderY: shY, liquidTopY: shY + 4, liquidBottomY: h - 3, neckHW };
    }

    function traceInnerLiquidPath(ctx, w, h, kind) {
        const wall = Math.max(2.2, Math.min(4.2, w * 0.052));
        const basePad = Math.max(4, Math.min(7, h * 0.032));
        const hw = Math.max(4, w / 2 - wall);
        const neckH = kind === 'mega' ? h * 0.022 : kind === 'giant' ? h * 0.055 : kind === 'tall' ? h * 0.055 : h * 0.115;
        const shoulderH = kind === 'mega' ? h * 0.018 : kind === 'giant' ? h * 0.035 : kind === 'tall' ? h * 0.035 : h * 0.085;
        const neckHW = Math.max(3, (kind === 'mega' ? (w / 2) * 0.66 : kind === 'giant' ? (w / 2) * 0.30 : kind === 'tall' ? (w / 2) * 0.66 : (w / 2) * 0.44) - wall * 0.7);
        const baseR = Math.min(hw * 0.45, 13);
        const innerBottom = h - basePad;

        ctx.beginPath();
        if (kind === 'giant') {
            const topY = neckH;
            const shY = neckH + shoulderH;
            ctx.moveTo(-neckHW, topY);
            ctx.lineTo(neckHW, topY);
            ctx.quadraticCurveTo(neckHW * 1.15, shY, neckHW * 1.24, shY + 6);
            ctx.lineTo(hw, innerBottom - baseR);
            ctx.quadraticCurveTo(hw, innerBottom, hw - baseR * 1.1, innerBottom);
            ctx.lineTo(-hw + baseR * 1.1, innerBottom);
            ctx.quadraticCurveTo(-hw, innerBottom, -hw, innerBottom - baseR);
            ctx.lineTo(-neckHW * 1.24, shY + 6);
            ctx.quadraticCurveTo(-neckHW * 1.15, shY, -neckHW, topY);
            ctx.closePath();
            return { liquidTopY: shY + 12, liquidBottomY: innerBottom };
        }

        const shY = neckH + shoulderH;
        ctx.moveTo(-neckHW, neckH);
        ctx.lineTo(neckHW, neckH);
        ctx.bezierCurveTo(neckHW, neckH + shoulderH * 0.5, hw, neckH + shoulderH * 0.4, hw, shY);
        ctx.lineTo(hw, innerBottom - baseR);
        ctx.quadraticCurveTo(hw, innerBottom, hw - baseR, innerBottom);
        ctx.lineTo(-hw + baseR, innerBottom);
        ctx.quadraticCurveTo(-hw, innerBottom, -hw, innerBottom - baseR);
        ctx.lineTo(-hw, shY);
        ctx.bezierCurveTo(-hw, neckH + shoulderH * 0.4, -neckHW, neckH + shoulderH * 0.5, -neckHW, neckH);
        ctx.closePath();
        return { liquidTopY: shY + 5, liquidBottomY: innerBottom };
    }

    function getBottleHalfWidthAtY(w, h, kind, y) {
        const wall = Math.max(2.2, Math.min(4.2, w * 0.052));
        const hw = w / 2 - wall;
        if (kind !== 'giant') return Math.max(4, hw);
        const neckH = h * 0.055;
        const shY = neckH + h * 0.035 + 6;
        const neckHW = (w / 2) * 0.30 * 1.24 - wall * 0.7;
        const t = Math.max(0, Math.min(1, (y - shY) / Math.max(1, h - shY - 8)));
        return Math.max(4, neckHW + (hw - neckHW) * t);
    }

    function drawStarSparkle(ctx, x, y, r, color, alpha) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(x, y);
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? r : r * 0.34;
            const a = (Math.PI / 4) * i;
            if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function drawBottle(ctx, x, y, w, h, bottle, opts) {
        const {
            rotation = 0,
            liftY = 0,
            shakeX = 0,
            selected = false,
            hintRole = null, // 'from' | 'to' | null
            visualLayers = bottle.layers,
            fillFraction = null, // float layer count during smooth pouring
            ripplePhase = 0,
            rippleAmp = 0,
            corkProgress = bottle.corked ? 1 : 0,
            showSymbols = false,
            now = 0
        } = opts;

        const cx = x + w / 2 + shakeX;
        const topY = y + liftY;
        const totalLayersFloat = fillFraction !== null ? Math.max(0, fillFraction) : visualLayers.length;

        // Ground contact shadow + subtle colored caustic reflection under stationary bottles
        if (Math.abs(rotation) < 0.05) {
            const liftFactor = Math.max(0.42, 1 - Math.abs(liftY) / 42);
            const baseColorId = visualLayers.length > 0 ? visualLayers[0] : null;
            const baseMeta = baseColorId ? MagicSortEngine.COLOR_MAP.get(baseColorId) : null;
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(cx, y + h + 5, w * 0.44 * liftFactor, Math.max(4, w * 0.11 * liftFactor), 0, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(2, 6, 23, ${0.5 * liftFactor})`;
            ctx.fill();

            if (baseMeta && baseColorId !== 'dark' && (bottle.hiddenCount || 0) === 0) {
                const causticGrad = ctx.createRadialGradient(cx, y + h + 3, 2, cx, y + h + 3, w * 0.56 * liftFactor);
                causticGrad.addColorStop(0, `${baseMeta.hex}55`);
                causticGrad.addColorStop(1, `${baseMeta.hex}00`);
                ctx.fillStyle = causticGrad;
                ctx.beginPath();
                ctx.ellipse(cx, y + h + 3, w * 0.56 * liftFactor, Math.max(5, w * 0.14 * liftFactor), 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        ctx.save();
        ctx.translate(cx, topY + h / 2);
        ctx.rotate(rotation);
        ctx.translate(0, -h / 2);

        // Soft ambient glow for selected, corked, or hinted bottles
        if (selected || hintRole || bottle.corked) {
            ctx.save();
            const topMeta = visualLayers.length > 0 ? MagicSortEngine.COLOR_MAP.get(visualLayers[0]) : null;
            ctx.shadowColor = hintRole === 'from'
                ? 'rgba(251, 191, 36, 0.92)'
                : hintRole === 'to'
                    ? 'rgba(52, 211, 153, 0.92)'
                    : selected
                        ? 'rgba(56, 189, 248, 0.85)'
                        : (topMeta && visualLayers[0] !== 'dark' ? `${topMeta.top}66` : 'rgba(251, 191, 36, 0.45)');
            ctx.shadowBlur = selected ? 24 : hintRole ? 20 + Math.sin(now * 0.008) * 6 : 14;
            traceBottlePath(ctx, w, h, bottle.kind);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
            ctx.fill();
            ctx.restore();
        }

        // Crystal glass dark translucent interior backdrop
        const geom = traceBottlePath(ctx, w, h, bottle.kind);
        const glassBackGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        glassBackGrad.addColorStop(0, 'rgba(226, 232, 240, 0.18)');
        glassBackGrad.addColorStop(0.14, 'rgba(15, 23, 42, 0.34)');
        glassBackGrad.addColorStop(0.84, 'rgba(15, 23, 42, 0.46)');
        glassBackGrad.addColorStop(1, 'rgba(226, 232, 240, 0.16)');
        ctx.fillStyle = glassBackGrad;
        ctx.fill();

        // Draw clipped liquid inside inner glass cavity (leaving crisp crystal glass wall thickness!)
        if (totalLayersFloat > 0.005) {
            ctx.save();
            const innerGeom = traceInnerLiquidPath(ctx, w, h, bottle.kind);
            ctx.clip();

            const liquidH = innerGeom.liquidBottomY - innerGeom.liquidTopY;
            const unitH = liquidH / bottle.capacity;
            const fullCount = Math.floor(totalLayersFloat);
            const partialFrac = totalLayersFloat - fullCount;
            const drawCount = partialFrac > 0.005 ? fullCount + 1 : fullCount;

            // Merge contiguous visible same-color layers into ONE seamless liquid volume!
            const segments = [];
            for (let i = 0; i < drawCount; i++) {
                const colorId = visualLayers[Math.min(i, visualLayers.length - 1)];
                const isHidden = i < (bottle.hiddenCount || 0);
                const endUnit = i < fullCount ? i + 1 : fullCount + partialFrac;
                const prev = segments[segments.length - 1];
                if (prev && !prev.isHidden && !isHidden && prev.colorId === colorId) {
                    prev.endUnit = endUnit;
                } else {
                    segments.push({ colorId, isHidden, startUnit: i, endUnit });
                }
            }

            // Render each merged liquid body bottom-to-top with 3D curved inter-color boundaries
            for (let sIdx = 0; sIdx < segments.length; sIdx++) {
                const seg = segments[sIdx];
                const colorMeta = MagicSortEngine.COLOR_MAP.get(seg.colorId) || MagicSortEngine.COLORS[0];
                const segBottomY = innerGeom.liquidBottomY - seg.startUnit * unitH;
                const segTopY = innerGeom.liquidBottomY - seg.endUnit * unitH;
                const segHeight = segBottomY - segTopY;
                const bottomHW = getBottleHalfWidthAtY(w, h, bottle.kind, segBottomY);
                const curveRY = Math.max(2.6, Math.min(6.2, bottomHW * 0.2));

                // Build seamless 3D cylindrical liquid silhouette (curved bottom when sitting on another color)
                ctx.beginPath();
                ctx.moveTo(-w / 2 - 2, segTopY);
                ctx.lineTo(w / 2 + 2, segTopY);
                ctx.lineTo(w / 2 + 2, segBottomY);
                if (seg.startUnit > 0) {
                    ctx.ellipse(0, segBottomY, bottomHW + 2, curveRY, 0, 0, Math.PI, false);
                } else {
                    ctx.lineTo(-w / 2 - 2, segBottomY + 4);
                }
                ctx.closePath();

                // Rich 5-stop cylindrical 3D horizontal shading
                const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
                if (seg.isHidden) {
                    grad.addColorStop(0, '#1e1b4b');
                    grad.addColorStop(0.22, '#3730a3');
                    grad.addColorStop(0.55, '#4338ca');
                    grad.addColorStop(0.84, '#312e81');
                    grad.addColorStop(1, '#1e1b4b');
                } else {
                    grad.addColorStop(0, colorMeta.dark);
                    grad.addColorStop(0.18, colorMeta.hex);
                    grad.addColorStop(0.36, seg.colorId === 'dark' ? '#171f2e' : colorMeta.hex);
                    grad.addColorStop(0.74, colorMeta.hex);
                    grad.addColorStop(1, colorMeta.dark);
                }
                ctx.fillStyle = grad;
                ctx.fill();

                // Single continuous vertical depth glaze across the entire merged block (zero internal seams!)
                const depthGrad = ctx.createLinearGradient(0, segTopY, 0, segBottomY + curveRY);
                depthGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
                depthGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
                depthGrad.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
                ctx.fillStyle = depthGrad;
                ctx.fill();

                // Soft 3D curved refraction line ONLY between different colors (or mystery layers)
                if (seg.startUnit > 0) {
                    ctx.beginPath();
                    ctx.ellipse(0, segBottomY, bottomHW + 1, curveRY, 0, 0, Math.PI, false);
                    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
                    ctx.lineWidth = 1.2;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.ellipse(0, segBottomY - 0.8, bottomHW * 0.92, curveRY * 0.88, 0, 0.15, Math.PI - 0.15, false);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
                    ctx.lineWidth = 0.8;
                    ctx.stroke();
                }

                // Mystery '?' or single centered Colorblind symbol per merged volume
                if (segHeight > unitH * 0.52) {
                    const midY = (segTopY + segBottomY) / 2;
                    if (seg.isHidden) {
                        ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
                        ctx.font = `700 ${Math.max(11, Math.min(18, unitH * 0.55))}px 'Segoe UI', sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText('?', 0, midY + 1);
                    } else if (showSymbols) {
                        const isLight = seg.colorId === 'white' || seg.colorId === 'yellow';
                        ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.84)' : 'rgba(255, 255, 255, 0.92)';
                        ctx.font = `700 ${Math.max(11, Math.min(17, unitH * 0.5))}px 'Segoe UI', sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(colorMeta.symbol, 0, midY + 0.5);
                    }
                }
            }

            // Gentle rising potion micro-bubbles inside filled liquid
            const topSurfaceY = innerGeom.liquidBottomY - totalLayersFloat * unitH;
            const fillH = innerGeom.liquidBottomY - topSurfaceY;
            if (fillH > 18) {
                const bubbleCount = bottle.kind === 'mega' ? 8 : bottle.kind === 'giant' ? 6 : 3;
                for (let bIdx = 0; bIdx < bubbleCount; bIdx++) {
                    const seed = (bottle.id + 1) * 17.3 + bIdx * 31.7;
                    const cycle = ((now * 0.00022 + (seed % 1)) % 1);
                    const by = innerGeom.liquidBottomY - 6 - cycle * (fillH - 12);
                    const bHW = getBottleHalfWidthAtY(w, h, bottle.kind, by) * 0.65;
                    const bx = Math.sin(seed + now * 0.0014) * bHW;
                    const br = Math.max(1.2, Math.min(2.8, w * 0.036)) * (0.7 + (bIdx % 2) * 0.4);
                    ctx.beginPath();
                    ctx.arc(bx, by, br, 0, Math.PI * 2);
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.22 * Math.sin(cycle * Math.PI)})`;
                    ctx.fill();
                }
            }

            // Glossy 3D top meniscus ellipse on the liquid surface
            const topSeg = segments[segments.length - 1];
            const topColorMeta = MagicSortEngine.COLOR_MAP.get(topSeg.colorId) || MagicSortEngine.COLORS[0];
            const surfHW = getBottleHalfWidthAtY(w, h, bottle.kind, topSurfaceY);
            const menRY = Math.max(3, Math.min(8.5, surfHW * 0.25)) + Math.sin(ripplePhase) * rippleAmp;

            ctx.beginPath();
            ctx.ellipse(0, topSurfaceY, Math.max(4, surfHW + 1.5), Math.max(2, menRY), 0, 0, Math.PI * 2);
            ctx.fillStyle = topSeg.isHidden ? '#4f46e5' : topColorMeta.top;
            ctx.fill();

            // Meniscus bright rim sheen
            ctx.beginPath();
            ctx.ellipse(0, topSurfaceY, Math.max(4, surfHW), Math.max(2, menRY), 0, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
            ctx.lineWidth = 0.9;
            ctx.stroke();

            // Primary curved highlight spot on meniscus
            ctx.beginPath();
            ctx.ellipse(-surfHW * 0.26, topSurfaceY - menRY * 0.14, Math.max(2, surfHW * 0.34), Math.max(1.2, menRY * 0.34), -0.1, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.fill();

            ctx.restore();
        }

        // Crystal glass specular highlights & thick glass base refraction
        ctx.save();
        traceBottlePath(ctx, w, h, bottle.kind);
        ctx.clip();

        // Left soft vertical Fresnel reflection
        const shineGrad = ctx.createLinearGradient(-w / 2, 0, -w * 0.16, 0);
        shineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        shineGrad.addColorStop(0.42, 'rgba(255, 255, 255, 0.06)');
        shineGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = shineGrad;
        ctx.fillRect(-w / 2, geom.shoulderY - 8, w * 0.32, h);

        // Crisp slender white specular streak along left side
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, geom.shoulderY + 6);
        ctx.lineTo(-w * 0.35, h - 14);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = Math.max(1.4, w * 0.042);
        ctx.lineCap = 'round';
        ctx.stroke();

        // Shoulder curved specular highlight arc
        if (bottle.kind !== 'giant') {
            ctx.beginPath();
            ctx.moveTo(-geom.neckHW * 0.85, geom.neckH + 2);
            ctx.quadraticCurveTo(-w * 0.38, geom.neckH + (geom.shoulderY - geom.neckH) * 0.45, -w * 0.35, geom.shoulderY + 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
            ctx.lineWidth = Math.max(1.4, w * 0.038);
            ctx.lineCap = 'round';
            ctx.stroke();
        }

        // Right thin rim reflection
        const rightShine = ctx.createLinearGradient(w * 0.28, 0, w / 2, 0);
        rightShine.addColorStop(0, 'rgba(255, 255, 255, 0)');
        rightShine.addColorStop(0.68, 'rgba(255, 255, 255, 0.12)');
        rightShine.addColorStop(1, 'rgba(255, 255, 255, 0.24)');
        ctx.fillStyle = rightShine;
        ctx.fillRect(w * 0.28, geom.shoulderY, w * 0.22, h);

        // Thick crystal glass bottom dome refraction
        ctx.beginPath();
        ctx.ellipse(0, h - 4.5, w * 0.43, 4.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // Outer glass contour stroke (translucent 3D gradient rather than flat solid gray)
        traceBottlePath(ctx, w, h, bottle.kind);
        if (selected || hintRole) {
            ctx.strokeStyle = selected
                ? 'rgba(125, 211, 252, 0.98)'
                : hintRole === 'from'
                    ? 'rgba(251, 191, 36, 0.98)'
                    : 'rgba(52, 211, 153, 0.98)';
            ctx.lineWidth = 2.6;
        } else {
            const contourGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, h);
            contourGrad.addColorStop(0, 'rgba(248, 250, 252, 0.72)');
            contourGrad.addColorStop(0.5, 'rgba(203, 213, 225, 0.36)');
            contourGrad.addColorStop(1, 'rgba(241, 245, 249, 0.62)');
            ctx.strokeStyle = contourGrad;
            ctx.lineWidth = 1.5;
        }
        ctx.stroke();

        // Double-ring crystal lip collar at neck opening
        const lipHW = geom.neckHW * 1.15;
        const lipRY = Math.max(2.6, Math.min(5.2, lipHW * 0.3));
        ctx.beginPath();
        ctx.ellipse(0, 3.2, lipHW * 0.96, lipRY * 0.88, 0, 0, Math.PI);
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, 1, lipHW, lipRY, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // 3D Textured Wooden Cork when solved & corked!
        if (corkProgress > 0.01) {
            const p = easeOutBack(Math.min(1, corkProgress));
            const corkWTop = geom.neckHW * 2.02;
            const corkWBot = geom.neckHW * 1.54;
            const corkH = Math.max(12, Math.min(20, geom.neckH * 1.2));
            const corkY = -corkH * 0.62 - (1 - p) * 28;

            ctx.save();
            // Cork body trapezoid
            ctx.beginPath();
            ctx.moveTo(-corkWTop / 2, corkY);
            ctx.lineTo(corkWTop / 2, corkY);
            ctx.lineTo(corkWBot / 2, corkY + corkH);
            ctx.lineTo(-corkWBot / 2, corkY + corkH);
            ctx.closePath();

            const corkGrad = ctx.createLinearGradient(-corkWTop / 2, 0, corkWTop / 2, 0);
            corkGrad.addColorStop(0, '#92400e');
            corkGrad.addColorStop(0.26, '#f59e0b');
            corkGrad.addColorStop(0.58, '#d97706');
            corkGrad.addColorStop(0.86, '#b45309');
            corkGrad.addColorStop(1, '#78350f');
            ctx.fillStyle = corkGrad;
            ctx.fill();

            // Subtle cork wood grain speckles
            ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
            ctx.fillRect(-corkWBot * 0.28, corkY + corkH * 0.35, 2.5, 1.5);
            ctx.fillRect(corkWBot * 0.14, corkY + corkH * 0.62, 3, 1.5);
            ctx.fillRect(-corkWBot * 0.05, corkY + corkH * 0.52, 2, 1.5);

            ctx.strokeStyle = 'rgba(254, 243, 199, 0.55)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Cork beveled top cap
            ctx.beginPath();
            ctx.ellipse(0, corkY, corkWTop / 2, Math.max(2.6, corkWTop * 0.17), 0, 0, Math.PI * 2);
            const capGrad = ctx.createRadialGradient(-corkWTop * 0.15, corkY - 1, 1, 0, corkY, corkWTop * 0.55);
            capGrad.addColorStop(0, '#fde68a');
            capGrad.addColorStop(0.65, '#f59e0b');
            capGrad.addColorStop(1, '#b45309');
            ctx.fillStyle = capGrad;
            ctx.fill();
            ctx.strokeStyle = 'rgba(254, 243, 199, 0.72)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Twinkling golden magic star floating beside corked bottle
            if (p >= 0.98) {
                const twinkle = 0.45 + 0.55 * Math.sin(now * 0.005 + bottle.id * 1.9);
                drawStarSparkle(ctx, corkWTop * 0.62, corkY + 2, 4.5, '#fde047', twinkle);
            }
            ctx.restore();
        }

        ctx.restore();
    }

    function init() {
        if (typeof document === 'undefined' || typeof MagicSortEngine === 'undefined') return;
        const canvas = document.getElementById('sortCanvas');
        const stageWrap = document.getElementById('stageWrap');
        if (!canvas || !stageWrap) return;
        const ctx = canvas.getContext('2d');

        const modeTabs = Array.from(document.querySelectorAll('.sort-mode-tab'));
        const diffBtns = Array.from(document.querySelectorAll('.sort-diff-btn'));
        const levelBadge = document.getElementById('levelBadge');
        const difficultyBadge = document.getElementById('difficultyBadge');
        const progressBadge = document.getElementById('progressBadge');
        const progressFill = document.getElementById('progressFill');
        const movesBadge = document.getElementById('movesBadge');
        const levelStatusMsg = document.getElementById('levelStatusMsg');
        const undoBtn = document.getElementById('undoBtn');
        const undoCountBadge = document.getElementById('undoCountBadge');
        const hintBtn = document.getElementById('hintBtn');
        const addBottleBtn = document.getElementById('addBottleBtn');
        const addBottleBadge = document.getElementById('addBottleBadge');
        const restartBtn = document.getElementById('restartBtn');
        const soundBtn = document.getElementById('soundToggleBtn');
        const symbolBtn = document.getElementById('symbolToggleBtn');
        const deadlockBanner = document.getElementById('deadlockBanner');
        const deadlockTitle = document.getElementById('deadlockTitle');
        const deadlockDesc = document.getElementById('deadlockDesc');
        const deadlockUndoBtn = document.getElementById('deadlockUndoBtn');
        const deadlockAddBtn = document.getElementById('deadlockAddBtn');
        const deadlockRestartBtn = document.getElementById('deadlockRestartBtn');
        const deadlockCloseBtn = document.getElementById('deadlockCloseBtn');
        const winModal = document.getElementById('winModal');
        const winTitle = document.getElementById('winTitle');
        const winStats = document.getElementById('winStats');
        const nextLevelBtn = document.getElementById('nextLevelBtn');
        const shareWinBtn = document.getElementById('shareWinBtn');
        const prevLevelBtn = document.getElementById('prevLevelBtn');
        const skipLevelBtn = document.getElementById('skipLevelBtn');

        const audio = createPotionAudio();

        const savedProgress = typeof toolStorage !== 'undefined' ? toolStorage.getJSON(PROGRESS_KEY) : null;
        const validDiffPrefs = new Set(['auto', 'easy', 'normal', 'hard']);
        const progress = {
            mode: MagicSortEngine.MODES[savedProgress?.mode] ? savedProgress.mode : 'classic',
            difficultyPref: validDiffPrefs.has(savedProgress?.difficultyPref) ? savedProgress.difficultyPref : 'auto',
            levels: {
                classic: Math.max(1, Number(savedProgress?.levels?.classic) || 1),
                giant: Math.max(1, Number(savedProgress?.levels?.giant) || 1),
                tall: Math.max(1, Number(savedProgress?.levels?.tall) || 1),
                mega: Math.max(1, Number(savedProgress?.levels?.mega) || 1)
            },
            totalClears: Math.max(0, Number(savedProgress?.totalClears) || 0),
            showSymbols: Boolean(savedProgress?.showSymbols)
        };

        let currentLevelData = null;
        let initialBottles = [];
        let bottles = [];
        let slots = [];
        let undoStack = [];
        let moves = 0;
        let selectedIdx = -1;
        let extraBottleUsed = false;
        let activeHint = null;
        let isDeadlocked = false;
        let pourAnim = null;
        let shakeState = null;
        let corkAnims = new Map();
        let particles = [];
        let stageW = 600;
        let stageH = 480;
        let liftProgress = [];
        let lastFrameTime = performance.now();

        function persistProgress() {
            if (typeof toolStorage !== 'undefined') {
                toolStorage.set(PROGRESS_KEY, JSON.stringify(progress));
            }
        }

        function setStatus(msg, kind = '') {
            if (!levelStatusMsg) return;
            levelStatusMsg.textContent = msg;
            levelStatusMsg.dataset.kind = kind;
        }

        function hideDeadlockAlert() {
            isDeadlocked = false;
            if (deadlockBanner) deadlockBanner.hidden = true;
            if (undoBtn) undoBtn.classList.remove('is-pulse');
            if (addBottleBtn) addBottleBtn.classList.remove('is-pulse');
        }

        function showDeadlockAlert(reason) {
            isDeadlocked = true;
            if (deadlockTitle) {
                deadlockTitle.textContent = reason === 'no_moves'
                    ? '⚠️ 死局提示：已無任何可倒的步數！'
                    : '⚠️ 死局提示：目前盤面已無法過關！';
            }
            if (deadlockDesc) {
                deadlockDesc.textContent = extraBottleUsed
                    ? '已使用過臨時空瓶，建議點擊「復原一步」回到關鍵步驟或重新本關。'
                    : '後續沒有任何組合能完成分類；可點擊「復原一步」或「+1 空瓶解圍」。';
            }
            if (deadlockUndoBtn) deadlockUndoBtn.disabled = undoStack.length === 0;
            if (deadlockAddBtn) {
                deadlockAddBtn.disabled = extraBottleUsed;
                deadlockAddBtn.hidden = extraBottleUsed;
            }
            if (deadlockBanner) deadlockBanner.hidden = false;
            if (undoBtn && undoStack.length > 0) undoBtn.classList.add('is-pulse');
            if (addBottleBtn && !extraBottleUsed) addBottleBtn.classList.add('is-pulse');
            setStatus('⚠️ 偵測到死局！建議「↩️ 復原」或使用「🧪 +1 空瓶」解圍。', 'warning');
            audio.playDeadlock();
        }

        function checkDeadlockAfterChange() {
            if (MagicSortEngine.isWinState(bottles)) {
                hideDeadlockAlert();
                return;
            }
            const status = MagicSortEngine.detectDeadlock(bottles);
            if (status.deadlocked) {
                showDeadlockAlert(status.reason);
            } else {
                hideDeadlockAlert();
            }
        }

        function spawnSparkles(cx, cy, colorHex, count = 20) {
            for (let i = 0; i < count; i++) {
                const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
                const speed = 70 + Math.random() * 140;
                particles.push({
                    x: cx,
                    y: cy,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed - 45,
                    size: 2.5 + Math.random() * 4,
                    color: i % 3 === 0 ? '#fde047' : colorHex,
                    life: 1,
                    decay: 1.15 + Math.random() * 0.7
                });
            }
        }

        function spawnSplash(cx, cy, colorHex) {
            for (let i = 0; i < 2; i++) {
                particles.push({
                    x: cx + (Math.random() - 0.5) * 10,
                    y: cy,
                    vx: (Math.random() - 0.5) * 55,
                    vy: -45 - Math.random() * 55,
                    size: 2 + Math.random() * 2.5,
                    color: colorHex,
                    life: 0.75,
                    decay: 2.2
                });
            }
        }

        function resizeCanvas() {
            canvas.style.width = '100%';
            const rect = stageWrap.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            stageW = Math.max(260, Math.floor(stageWrap.clientWidth || rect.width));
            const desiredH = progress.mode === 'mega'
                ? Math.max(460, Math.min(580, Math.floor(window.innerHeight * 0.62)))
                : progress.mode === 'giant'
                    ? Math.max(300, Math.min(440, Math.floor(window.innerHeight * 0.44)))
                    : progress.mode === 'tall'
                        ? Math.max(290, Math.min(420, Math.floor(window.innerHeight * 0.42)))
                        : Math.max(270, Math.min(400, Math.floor(window.innerHeight * 0.4)));
            stageH = desiredH;
            canvas.width = Math.floor(stageW * dpr);
            canvas.height = Math.floor(stageH * dpr);
            canvas.style.width = `${stageW}px`;
            canvas.style.height = `${stageH}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            slots = computeLayout(bottles, progress.mode, stageW, stageH);
        }

        function updateHUD() {
            const lv = progress.levels[progress.mode];
            const diffId = currentLevelData?.difficulty || 'easy';
            const diffMeta = MagicSortEngine.DIFFICULTIES[diffId] || MagicSortEngine.DIFFICULTIES.easy;
            const totalTargetColors = progress.mode === 'mega'
                ? (currentLevelData?.solvedStdCount || 25) + 1
                : progress.mode === 'giant'
                    ? (currentLevelData?.stdColors || 3) + 1
                    : (currentLevelData?.colorCount || 4);
            const solvedCount = bottles.filter((b) => MagicSortEngine.isBottleSolved(b) && (b.hiddenCount || 0) === 0).length;
            const pct = totalTargetColors > 0 ? Math.min(100, Math.round((solvedCount / totalTargetColors) * 100)) : 0;

            if (levelBadge) levelBadge.textContent = `Lv.${lv}`;
            if (difficultyBadge) {
                difficultyBadge.textContent = `${diffMeta.icon} ${diffMeta.name}`;
                difficultyBadge.className = `diff-badge diff-${diffMeta.id}`;
            }
            if (progressBadge) progressBadge.textContent = `🍾 ${solvedCount}/${totalTargetColors}`;
            if (progressFill) progressFill.style.width = `${pct}%`;
            if (movesBadge) movesBadge.textContent = `${moves} 步`;

            if (undoBtn) {
                undoBtn.disabled = undoStack.length === 0 || Boolean(pourAnim);
            }
            if (undoCountBadge) {
                undoCountBadge.hidden = undoStack.length === 0;
                undoCountBadge.textContent = String(undoStack.length);
            }
            if (addBottleBtn) {
                addBottleBtn.disabled = extraBottleUsed || Boolean(pourAnim);
            }
            if (addBottleBadge) {
                addBottleBadge.textContent = extraBottleUsed ? '✓' : '+1';
            }
            if (prevLevelBtn) prevLevelBtn.disabled = lv <= 1;
            if (soundBtn) {
                soundBtn.textContent = audio.isEnabled() ? '🔊' : '🔇';
                soundBtn.setAttribute('aria-pressed', String(audio.isEnabled()));
            }
            if (symbolBtn) {
                symbolBtn.classList.toggle('is-active', progress.showSymbols);
                symbolBtn.setAttribute('aria-pressed', String(progress.showSymbols));
            }
            for (const tab of modeTabs) {
                const active = tab.dataset.mode === progress.mode;
                tab.classList.toggle('active', active);
                tab.setAttribute('aria-pressed', String(active));
            }
            for (const btn of diffBtns) {
                const active = btn.dataset.difficulty === progress.difficultyPref;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-pressed', String(active));
            }
        }

        function loadLevel(mode, level) {
            progress.mode = MagicSortEngine.MODES[mode] ? mode : 'classic';
            progress.levels[progress.mode] = Math.max(1, Number(level) || 1);
            persistProgress();

            currentLevelData = MagicSortEngine.generateLevel(progress.mode, progress.levels[progress.mode], {
                difficulty: progress.difficultyPref
            });
            initialBottles = MagicSortEngine.cloneBottles(currentLevelData.bottles);
            bottles = MagicSortEngine.cloneBottles(currentLevelData.bottles);
            undoStack = [];
            moves = 0;
            selectedIdx = -1;
            extraBottleUsed = false;
            activeHint = null;
            pourAnim = null;
            shakeState = null;
            corkAnims.clear();
            particles = [];
            liftProgress = bottles.map(() => 0);

            hideDeadlockAlert();
            if (winModal) winModal.hidden = true;
            resizeCanvas();
            updateHUD();

            const diffMeta = MagicSortEngine.DIFFICULTIES[currentLevelData.difficulty] || MagicSortEngine.DIFFICULTIES.easy;
            if (currentLevelData.mysteryMode) {
                setStatus(`${diffMeta.icon} ${diffMeta.name}關卡｜含「？」隱藏盲層，倒出上方液體即可揭曉底層顏色！`);
            } else if (progress.mode === 'mega') {
                const megaColorMeta = MagicSortEngine.COLOR_MAP.get(currentLevelData.giantColor);
                setStatus(`${diffMeta.icon} ${diffMeta.name}巨陣｜左側超巨柱＋右側 30 瓶，將全部「${megaColorMeta?.name || '主色'}」匯集到左側巨柱！`);
            } else if (progress.mode === 'giant') {
                const giantColorMeta = MagicSortEngine.COLOR_MAP.get(currentLevelData.giantColor);
                setStatus(`${diffMeta.icon} ${diffMeta.name}關卡｜目標：將全部「${giantColorMeta?.name || '主色'}」匯集到左側巨瓶！`);
            } else if (progress.mode === 'tall') {
                setStatus(`${diffMeta.icon} ${diffMeta.name}關卡｜超高 ${currentLevelData.capacity} 層試管挑戰，善用空試管規劃步數！`);
            } else {
                setStatus(`${diffMeta.icon} ${diffMeta.name}關卡｜點擊任一瓶子拿起，再點擊同色或空瓶即可倒水。`);
            }
        }

        function finishPourImmediately() {
            if (!pourAnim) return;
            const result = pourAnim.result;
            const dstSlot = slots[pourAnim.toIdx];
            const colorMeta = MagicSortEngine.COLOR_MAP.get(pourAnim.color) || MagicSortEngine.COLORS[0];

            bottles = result.bottles;
            moves++;
            selectedIdx = -1;
            activeHint = null;
            pourAnim = null;

            if (result.revealed && slots[result.fromIdx]) {
                const s = slots[result.fromIdx];
                spawnSparkles(s.cx, s.cy, '#a5b4fc', 12);
            }
            if (result.justCorked && dstSlot) {
                corkAnims.set(result.toIdx, 0);
                audio.playCork();
                spawnSparkles(dstSlot.cx, dstSlot.y + 8, colorMeta.top, 26);
            }

            updateHUD();

            if (MagicSortEngine.isWinState(bottles)) {
                hideDeadlockAlert();
                progress.totalClears++;
                persistProgress();
                audio.playWin();
                spawnSparkles(stageW * 0.3, stageH * 0.35, '#fbbf24', 28);
                spawnSparkles(stageW * 0.7, stageH * 0.35, '#38bdf8', 28);
                if (winModal) {
                    const modeMeta = MagicSortEngine.MODES[progress.mode];
                    const diffMeta = MagicSortEngine.DIFFICULTIES[currentLevelData?.difficulty] || MagicSortEngine.DIFFICULTIES.easy;
                    const lv = progress.levels[progress.mode];
                    winTitle.textContent = `🎉 恭喜通過 ${modeMeta.name} Lv.${lv}（${diffMeta.name}）！`;
                    const parNote = currentLevelData?.parMoves
                        ? `（AI 參考步數：${currentLevelData.parMoves} 步）`
                        : '';
                    winStats.textContent = `本關共使用 ${moves} 步${parNote}｜累積通關 ${progress.totalClears} 關`;
                    winModal.hidden = false;
                }
            } else {
                checkDeadlockAfterChange();
            }
        }

        function startPour(fromIdx, toIdx) {
            const result = MagicSortEngine.applyPour(bottles, fromIdx, toIdx);
            if (!result) return false;
            undoStack.push(MagicSortEngine.cloneBottles(bottles));
            const srcSlot = slots[fromIdx];
            const dstSlot = slots[toIdx];
            const dir = srcSlot.cx <= dstSlot.cx ? 1 : -1;

            pourAnim = {
                fromIdx,
                toIdx,
                color: result.color,
                count: result.count,
                srcStartLen: bottles[fromIdx].layers.length,
                dstStartLen: bottles[toIdx].layers.length,
                dir,
                elapsed: 0,
                duration: 540,
                pourSoundPlayed: false,
                result
            };
            selectedIdx = -1;
            activeHint = null;
            hideDeadlockAlert();
            updateHUD();
            return true;
        }

        function findBottleAt(px, py) {
            const pad = progress.mode === 'mega' ? 2 : 8;
            const topPad = progress.mode === 'mega' ? 6 : 24;
            for (let i = 0; i < slots.length; i++) {
                const s = slots[i];
                if (px >= s.x - pad && px <= s.x + s.w + pad && py >= s.y - topPad && py <= s.y + s.h + pad) {
                    return i;
                }
            }
            return -1;
        }

        function handleCanvasTap(px, py) {
            audio.unlock();
            if (winModal && !winModal.hidden) return;
            if (pourAnim) {
                if (pourAnim.elapsed / pourAnim.duration >= 0.72) {
                    finishPourImmediately();
                } else {
                    return;
                }
            }

            const hit = findBottleAt(px, py);
            if (hit < 0) {
                if (selectedIdx >= 0) {
                    selectedIdx = -1;
                    audio.playDeselect();
                }
                return;
            }

            if (selectedIdx < 0) {
                const b = bottles[hit];
                if (b.layers.length === 0 || b.corked) {
                    shakeState = { index: hit, elapsed: 0, duration: 280 };
                    audio.playInvalid();
                    return;
                }
                selectedIdx = hit;
                audio.playSelect();
                return;
            }

            if (selectedIdx === hit) {
                selectedIdx = -1;
                audio.playDeselect();
                return;
            }

            if (MagicSortEngine.canPour(bottles, selectedIdx, hit)) {
                startPour(selectedIdx, hit);
            } else {
                const target = bottles[hit];
                shakeState = { index: hit, elapsed: 0, duration: 280 };
                audio.playInvalid();
                if (target.layers.length > 0 && !target.corked) {
                    selectedIdx = hit;
                } else {
                    selectedIdx = -1;
                }
            }
        }

        canvas.addEventListener('pointerdown', (event) => {
            const rect = canvas.getBoundingClientRect();
            const px = event.clientX - rect.left;
            const py = event.clientY - rect.top;
            handleCanvasTap(px, py);
        });

        for (const tab of modeTabs) {
            tab.addEventListener('click', () => {
                const nextMode = tab.dataset.mode;
                if (!nextMode || nextMode === progress.mode) return;
                loadLevel(nextMode, progress.levels[nextMode] || 1);
            });
        }

        for (const btn of diffBtns) {
            btn.addEventListener('click', () => {
                const nextDiff = btn.dataset.difficulty;
                if (!nextDiff || nextDiff === progress.difficultyPref) return;
                progress.difficultyPref = nextDiff;
                loadLevel(progress.mode, progress.levels[progress.mode] || 1);
            });
        }

        function performUndo() {
            if (pourAnim || undoStack.length === 0) return;
            audio.unlock();
            bottles = undoStack.pop();
            moves = Math.max(0, moves - 1);
            selectedIdx = -1;
            activeHint = null;
            slots = computeLayout(bottles, progress.mode, stageW, stageH);
            liftProgress = bottles.map(() => 0);
            audio.playDeselect();
            updateHUD();
            checkDeadlockAfterChange();
            if (!isDeadlocked) setStatus('已復原上一步。');
        }

        function performAddBottle() {
            if (pourAnim || extraBottleUsed) return;
            audio.unlock();
            undoStack.push(MagicSortEngine.cloneBottles(bottles));
            bottles = MagicSortEngine.addExtraBottle(bottles, progress.mode);
            extraBottleUsed = true;
            activeHint = null;
            selectedIdx = -1;
            slots = computeLayout(bottles, progress.mode, stageW, stageH);
            liftProgress = bottles.map(() => 0);
            hideDeadlockAlert();
            audio.playCork();
            updateHUD();
            setStatus('🧪 已新增 1 支臨時空瓶支援！');
        }

        function performRestart() {
            if (pourAnim) return;
            audio.unlock();
            bottles = MagicSortEngine.cloneBottles(initialBottles);
            undoStack = [];
            moves = 0;
            selectedIdx = -1;
            extraBottleUsed = false;
            activeHint = null;
            corkAnims.clear();
            hideDeadlockAlert();
            slots = computeLayout(bottles, progress.mode, stageW, stageH);
            liftProgress = bottles.map(() => 0);
            if (winModal) winModal.hidden = true;
            updateHUD();
            setStatus('🔄 已重新開始本關！');
        }

        undoBtn.addEventListener('click', performUndo);
        addBottleBtn.addEventListener('click', performAddBottle);
        restartBtn.addEventListener('click', performRestart);

        if (deadlockUndoBtn) deadlockUndoBtn.addEventListener('click', performUndo);
        if (deadlockAddBtn) deadlockAddBtn.addEventListener('click', performAddBottle);
        if (deadlockRestartBtn) deadlockRestartBtn.addEventListener('click', performRestart);
        if (deadlockCloseBtn) {
            deadlockCloseBtn.addEventListener('click', () => {
                if (deadlockBanner) deadlockBanner.hidden = true;
            });
        }

        hintBtn.addEventListener('click', () => {
            if (pourAnim) return;
            audio.unlock();
            const hint = MagicSortEngine.findHint(bottles);
            if (hint.move) {
                hideDeadlockAlert();
                activeHint = hint.move;
                selectedIdx = hint.move.from;
                audio.playSelect();
                const stepsNote = hint.remainingSteps ? `（約剩 ${hint.remainingSteps} 步通關）` : '';
                setStatus(`💡 建議把金色標記瓶倒入綠色標記瓶！${stepsNote}`);
            } else {
                showDeadlockAlert('unsolvable');
            }
        });

        if (prevLevelBtn) {
            prevLevelBtn.addEventListener('click', () => {
                const lv = progress.levels[progress.mode];
                if (lv > 1) loadLevel(progress.mode, lv - 1);
            });
        }
        if (skipLevelBtn) {
            skipLevelBtn.addEventListener('click', () => {
                const lv = progress.levels[progress.mode];
                loadLevel(progress.mode, lv + 1);
            });
        }

        soundBtn.addEventListener('click', () => {
            audio.setEnabled(!audio.isEnabled());
            if (audio.isEnabled()) audio.playSelect();
            updateHUD();
        });

        symbolBtn.addEventListener('click', () => {
            progress.showSymbols = !progress.showSymbols;
            persistProgress();
            updateHUD();
        });

        nextLevelBtn.addEventListener('click', () => {
            loadLevel(progress.mode, progress.levels[progress.mode] + 1);
        });

        shareWinBtn.addEventListener('click', async () => {
            const modeMeta = MagicSortEngine.MODES[progress.mode];
            const lv = progress.levels[progress.mode];
            const text = `🧪 魔法倒水分類｜${modeMeta.name} Lv.${lv} 通關！\n使用步數：${moves} 步｜累積過關：${progress.totalClears} 關`;
            const ok = typeof ListIO !== 'undefined' ? await ListIO.copyText(text) : false;
            shareWinBtn.textContent = ok ? '✅ 已複製戰績！' : '❌ 複製失敗';
            setTimeout(() => {
                shareWinBtn.textContent = '📋 複製通關戰績';
            }, 1800);
        });

        window.addEventListener('resize', resizeCanvas);

        function drawHintArrow(now) {
            if (!activeHint) return;
            const s = slots[activeHint.from];
            const d = slots[activeHint.to];
            if (!s || !d) return;
            const x1 = s.cx;
            const y1 = s.y - 16;
            const x2 = d.cx;
            const y2 = d.y - 16;
            const midX = (x1 + x2) / 2;
            const midY = Math.min(y1, y2) - Math.max(24, Math.abs(x2 - x1) * 0.18);

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.quadraticCurveTo(midX, midY, x2, y2);
            ctx.setLineDash([7, 6]);
            ctx.lineDashOffset = -(now * 0.035);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.setLineDash([]);

            // Arrowhead at destination lip
            ctx.beginPath();
            ctx.arc(x2, y2, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#34d399';
            ctx.fill();
            ctx.restore();
        }

        function renderFrame(now) {
            const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
            lastFrameTime = now;

            // Update smooth lift selection spring
            for (let i = 0; i < bottles.length; i++) {
                const target = i === selectedIdx ? 1 : 0;
                liftProgress[i] = (liftProgress[i] || 0) + (target - (liftProgress[i] || 0)) * Math.min(1, dt * 15);
            }

            // Update shake
            if (shakeState) {
                shakeState.elapsed += dt * 1000;
                if (shakeState.elapsed >= shakeState.duration) shakeState = null;
            }

            // Update cork animations
            for (const [idx, val] of corkAnims.entries()) {
                const next = Math.min(1, val + dt * 3.4);
                corkAnims.set(idx, next);
            }

            // Update particles
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vy += 280 * dt;
                p.life -= p.decay * dt;
                if (p.life <= 0) particles.splice(i, 1);
            }

            // Update pour animation
            let activePourDraw = null;
            if (pourAnim) {
                pourAnim.elapsed += dt * 1000;
                const t = Math.min(1, pourAnim.elapsed / pourAnim.duration);
                const srcSlot = slots[pourAnim.fromIdx];
                const dstSlot = slots[pourAnim.toIdx];

                const moveEnd = 0.28;
                const pourEnd = 0.78;
                const targetX = dstSlot.cx - pourAnim.dir * (dstSlot.w * 0.48 + srcSlot.h * 0.32) - srcSlot.w / 2;
                const targetY = dstSlot.y - srcSlot.h * 0.56;
                const tiltAngle = pourAnim.dir * 1.16; // ~66.5 deg

                let curX = srcSlot.x;
                let curY = srcSlot.y;
                let curRot = 0;
                let srcFill = pourAnim.srcStartLen;
                let dstFill = pourAnim.dstStartLen;
                let isPouring = false;

                if (t < moveEnd) {
                    const p = easeInOutCubic(t / moveEnd);
                    curX = srcSlot.x + (targetX - srcSlot.x) * p;
                    curY = srcSlot.y + (targetY - srcSlot.y) * p - Math.sin(p * Math.PI) * 24;
                    curRot = tiltAngle * p;
                } else if (t < pourEnd) {
                    const p = (t - moveEnd) / (pourEnd - moveEnd);
                    curX = targetX;
                    curY = targetY;
                    curRot = tiltAngle;
                    srcFill = pourAnim.srcStartLen - pourAnim.count * p;
                    dstFill = pourAnim.dstStartLen + pourAnim.count * p;
                    isPouring = true;

                    if (!pourAnim.pourSoundPlayed) {
                        pourAnim.pourSoundPlayed = true;
                        const fillRatio = (pourAnim.dstStartLen + pourAnim.count) / bottles[pourAnim.toIdx].capacity;
                        audio.playPour(pourAnim.count, fillRatio);
                    }
                    if (Math.random() < 0.35) {
                        const colorMeta = MagicSortEngine.COLOR_MAP.get(pourAnim.color) || MagicSortEngine.COLORS[0];
                        const dstLiquidH = dstSlot.h * 0.78;
                        const surfY = dstSlot.y + dstSlot.h - 4 - (dstFill / bottles[pourAnim.toIdx].capacity) * dstLiquidH;
                        spawnSplash(dstSlot.cx, surfY, colorMeta.top);
                    }
                } else {
                    const p = easeOutCubic((t - pourEnd) / (1 - pourEnd));
                    curX = targetX + (srcSlot.x - targetX) * p;
                    curY = targetY + (srcSlot.y - targetY) * p;
                    curRot = tiltAngle * (1 - p);
                    srcFill = pourAnim.srcStartLen - pourAnim.count;
                    dstFill = pourAnim.dstStartLen + pourAnim.count;
                }

                activePourDraw = { curX, curY, curRot, srcFill, dstFill, isPouring };
                if (t >= 1) {
                    finishPourImmediately();
                    activePourDraw = null;
                }
            }

            // Clear & lush alchemy studio backdrop with floating bokeh motes
            ctx.clearRect(0, 0, stageW, stageH);
            const bgGrad = ctx.createRadialGradient(stageW * 0.5, stageH * 0.28, 24, stageW * 0.5, stageH * 0.52, stageW * 0.82);
            bgGrad.addColorStop(0, 'rgba(139, 92, 246, 0.2)');
            bgGrad.addColorStop(0.48, 'rgba(49, 46, 129, 0.28)');
            bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.62)');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, stageW, stageH);

            // Secondary warm alchemy floor glow
            const floorGrad = ctx.createRadialGradient(stageW * 0.5, stageH * 1.05, 10, stageW * 0.5, stageH * 0.95, stageW * 0.65);
            floorGrad.addColorStop(0, 'rgba(56, 189, 248, 0.12)');
            floorGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = floorGrad;
            ctx.fillRect(0, 0, stageW, stageH);

            // Floating ambient magic dust motes (deterministic, zero allocation)
            for (let m = 0; m < 18; m++) {
                const seed = m * 37.9 + 11.3;
                const mx = ((seed * 23.7 + now * (0.004 + (m % 3) * 0.002)) % (stageW + 20)) - 10;
                const my = ((seed * 41.1 - now * (0.007 + (m % 4) * 0.0025)) % (stageH + 20) + (stageH + 20)) % (stageH + 20) - 10;
                const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.0022 + seed));
                const r = 1.2 + (m % 3) * 1.1;
                if (m % 5 === 0) {
                    drawStarSparkle(ctx, mx, my, r * 1.6, '#fde68a', pulse * 0.55);
                } else {
                    ctx.beginPath();
                    ctx.arc(mx, my, r, 0, Math.PI * 2);
                    ctx.fillStyle = m % 2 === 0
                        ? `rgba(196, 181, 253, ${pulse * 0.34})`
                        : `rgba(125, 211, 252, ${pulse * 0.28})`;
                    ctx.fill();
                }
            }

            // Draw all stationary bottles first (deferring the moving pouring bottle to top layer)
            for (let i = 0; i < bottles.length; i++) {
                if (pourAnim && activePourDraw && i === pourAnim.fromIdx) continue;
                const s = slots[i];
                if (!s) continue;
                const b = bottles[i];
                const isDest = pourAnim && activePourDraw && i === pourAnim.toIdx;
                const shakeX = shakeState && shakeState.index === i
                    ? Math.sin((shakeState.elapsed / shakeState.duration) * Math.PI * 6) * (1 - shakeState.elapsed / shakeState.duration) * 7
                    : 0;
                const hintRole = activeHint
                    ? (activeHint.from === i ? 'from' : activeHint.to === i ? 'to' : null)
                    : null;

                let visualLayers = b.layers;
                let fillFraction = null;
                if (isDest) {
                    visualLayers = [...b.layers, ...Array(pourAnim.count).fill(pourAnim.color)];
                    fillFraction = activePourDraw.dstFill;
                }

                drawBottle(ctx, s.x, s.y, s.w, s.h, b, {
                    liftY: -(liftProgress[i] || 0) * 18,
                    shakeX,
                    selected: i === selectedIdx,
                    hintRole,
                    visualLayers,
                    fillFraction,
                    ripplePhase: now * 0.025,
                    rippleAmp: isDest && activePourDraw.isPouring ? 2.4 : 0,
                    corkProgress: b.corked ? (corkAnims.has(i) ? corkAnims.get(i) : 1) : 0,
                    showSymbols: progress.showSymbols,
                    now
                });
            }

            // Draw pouring liquid stream & moving source bottle on top
            if (pourAnim && activePourDraw) {
                const srcSlot = slots[pourAnim.fromIdx];
                const dstSlot = slots[pourAnim.toIdx];
                const srcBottle = bottles[pourAnim.fromIdx];

                if (activePourDraw.isPouring) {
                    const colorMeta = MagicSortEngine.COLOR_MAP.get(pourAnim.color) || MagicSortEngine.COLORS[0];
                    // Compute tilted spout tip in canvas space
                    const bcx = activePourDraw.curX + srcSlot.w / 2;
                    const bcy = activePourDraw.curY + srcSlot.h / 2;
                    const localSpoutX = pourAnim.dir * (srcSlot.w * 0.18);
                    const localSpoutY = -srcSlot.h / 2;
                    const cosR = Math.cos(activePourDraw.curRot);
                    const sinR = Math.sin(activePourDraw.curRot);
                    const spoutX = bcx + localSpoutX * cosR - localSpoutY * sinR;
                    const spoutY = bcy + localSpoutX * sinR + localSpoutY * cosR;

                    const dstLiquidH = dstSlot.h * 0.80;
                    const targetSurfY = dstSlot.y + dstSlot.h - 4 - (activePourDraw.dstFill / bottles[pourAnim.toIdx].capacity) * dstLiquidH;

                    ctx.save();
                    ctx.shadowColor = colorMeta.hex;
                    ctx.shadowBlur = 12;
                    ctx.beginPath();
                    ctx.moveTo(spoutX, spoutY);
                    ctx.quadraticCurveTo(dstSlot.cx, spoutY + 12, dstSlot.cx, targetSurfY);
                    ctx.strokeStyle = colorMeta.hex;
                    ctx.lineWidth = Math.max(5.5, Math.min(10.5, srcSlot.w * 0.17));
                    ctx.lineCap = 'round';
                    ctx.stroke();

                    // Glossy highlight core inside stream
                    ctx.shadowBlur = 0;
                    ctx.beginPath();
                    ctx.moveTo(spoutX, spoutY);
                    ctx.quadraticCurveTo(dstSlot.cx, spoutY + 12, dstSlot.cx, targetSurfY);
                    ctx.strokeStyle = colorMeta.top;
                    ctx.lineWidth = Math.max(2, Math.min(4.2, srcSlot.w * 0.065));
                    ctx.stroke();
                    ctx.restore();
                }

                drawBottle(ctx, activePourDraw.curX, activePourDraw.curY, srcSlot.w, srcSlot.h, srcBottle, {
                    rotation: activePourDraw.curRot,
                    visualLayers: srcBottle.layers,
                    fillFraction: activePourDraw.srcFill,
                    corkProgress: 0,
                    showSymbols: progress.showSymbols,
                    now
                });
            }

            // Draw AI hint arc arrow if active
            drawHintArrow(now);

            // Draw splash droplets & 4-point star sparkles
            for (const p of particles) {
                if (p.size >= 3.2) {
                    drawStarSparkle(ctx, p.x, p.y, p.size * 1.45, p.color, p.life);
                } else {
                    ctx.save();
                    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            }

            requestAnimationFrame(renderFrame);
        }

        loadLevel(progress.mode, progress.levels[progress.mode]);
        requestAnimationFrame(renderFrame);
    }

    return {
        computeLayout,
        init
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = MagicSortUI;
if (typeof document !== 'undefined') MagicSortUI.init();
