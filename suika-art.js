/* SuikaGame (合成大西瓜) — Glossy Japanese Fruit-Parlor Canvas Renderer & VFX */
const SuikaArt = (() => {
    const INK = '#432818';

    function drawSpecular(ctx, x, y, rx, ry, rot = -0.5, alpha = 0.55) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawKawaiiFace(ctx, r, opts = {}) {
        const { blinking = false, surprised = false, sleepy = false } = opts;
        const eyeY = r * 0.04;
        const eyeX = r * 0.27;
        const eyeR = Math.max(1.7, r * 0.092);

        // Rosy cheeks
        ctx.fillStyle = 'rgba(255, 115, 145, 0.36)';
        ctx.beginPath();
        ctx.ellipse(-eyeX * 1.45, eyeY + r * 0.14, r * 0.13, r * 0.075, 0, 0, Math.PI * 2);
        ctx.ellipse(eyeX * 1.45, eyeY + r * 0.14, r * 0.13, r * 0.075, 0, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.strokeStyle = INK;
        ctx.fillStyle = INK;
        ctx.lineWidth = Math.max(1.3, r * 0.055);
        ctx.lineCap = 'round';

        if (blinking) {
            ctx.beginPath();
            ctx.arc(-eyeX, eyeY, eyeR * 0.9, Math.PI * 0.1, Math.PI * 0.9);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(eyeX, eyeY, eyeR * 0.9, Math.PI * 0.1, Math.PI * 0.9);
            ctx.stroke();
        } else if (sleepy) {
            ctx.beginPath();
            ctx.moveTo(-eyeX - eyeR, eyeY);
            ctx.lineTo(-eyeX + eyeR, eyeY);
            ctx.moveTo(eyeX - eyeR, eyeY);
            ctx.lineTo(eyeX + eyeR, eyeY);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2);
            ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
            ctx.fill();
            // Sparkle dot in each eye
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-eyeX - eyeR * 0.32, eyeY - eyeR * 0.32, eyeR * 0.38, 0, Math.PI * 2);
            ctx.arc(eyeX - eyeR * 0.32, eyeY - eyeR * 0.32, eyeR * 0.38, 0, Math.PI * 2);
            ctx.fill();
        }

        // Mouth
        ctx.strokeStyle = INK;
        ctx.fillStyle = '#be123c';
        if (surprised) {
            ctx.beginPath();
            ctx.arc(0, eyeY + r * 0.17, Math.max(1.8, r * 0.085), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(0, eyeY + r * 0.08, r * 0.11, 0.2 * Math.PI, 0.8 * Math.PI);
            ctx.stroke();
        }
    }

    function drawFruitGlyph(ctx, tier, r, opts = {}) {
        const { blinking = false, surprised = false } = opts;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const outlineW = Math.max(1.6, Math.min(3.4, r * 0.065));

        switch (tier) {
            case 0: { // 🍒 Cherry
                const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
                grad.addColorStop(0, '#fb7185');
                grad.addColorStop(0.55, '#e11d48');
                grad.addColorStop(1, '#881337');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                // Cute stem nub
                ctx.strokeStyle = '#65a30d';
                ctx.lineWidth = Math.max(1.8, r * 0.13);
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.72);
                ctx.quadraticCurveTo(r * 0.18, -r * 1.05, r * 0.38, -r * 0.96);
                ctx.stroke();
                drawSpecular(ctx, -r * 0.34, -r * 0.34, r * 0.22, r * 0.12, -0.6, 0.65);
                drawKawaiiFace(ctx, r * 0.9, { blinking, surprised });
                break;
            }
            case 1: { // 🍓 Strawberry
                const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.12, 0, 0, r);
                grad.addColorStop(0, '#fda4af');
                grad.addColorStop(0.5, '#f43f5e');
                grad.addColorStop(1, '#be123c');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                // Seeds
                ctx.fillStyle = '#fef08a';
                const seeds = [[-0.45, -0.15], [0.46, -0.12], [-0.36, 0.42], [0.38, 0.42], [0, 0.62]];
                for (const [sx, sy] of seeds) {
                    ctx.beginPath();
                    ctx.ellipse(sx * r, sy * r, r * 0.06, r * 0.09, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Green crown leaf
                ctx.fillStyle = '#22c55e';
                ctx.beginPath();
                ctx.ellipse(-r * 0.25, -r * 0.72, r * 0.26, r * 0.14, -0.35, 0, Math.PI * 2);
                ctx.ellipse(r * 0.25, -r * 0.72, r * 0.26, r * 0.14, 0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.2, outlineW * 0.75);
                ctx.stroke();
                drawSpecular(ctx, -r * 0.36, -r * 0.3, r * 0.2, r * 0.11, -0.6, 0.55);
                drawKawaiiFace(ctx, r * 0.92, { blinking, surprised });
                break;
            }
            case 2: { // 🍇 Grape
                const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
                grad.addColorStop(0, '#c4b5fd');
                grad.addColorStop(0.55, '#8b5cf6');
                grad.addColorStop(1, '#5b21b6');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                // Subtle grape berry bumps inside
                ctx.fillStyle = 'rgba(237, 233, 254, 0.2)';
                for (let k = 0; k < 6; k++) {
                    const a = (k / 6) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.26, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                drawSpecular(ctx, -r * 0.35, -r * 0.35, r * 0.24, r * 0.13, -0.6, 0.6);
                drawKawaiiFace(ctx, r * 0.92, { blinking, surprised });
                break;
            }
            case 3: { // 🍊 Mandarin Orange (Dekopon)
                const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.12, 0, 0, r);
                grad.addColorStop(0, '#fed7aa');
                grad.addColorStop(0.5, '#fb923c');
                grad.addColorStop(1, '#c2410c');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                // Citrus pores
                ctx.fillStyle = 'rgba(154, 52, 18, 0.22)';
                for (let k = 0; k < 8; k++) {
                    const a = k * 0.8 + 0.3;
                    ctx.beginPath();
                    ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.035, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Tiny leaf on top
                ctx.fillStyle = '#4ade80';
                ctx.beginPath();
                ctx.ellipse(r * 0.22, -r * 0.84, r * 0.22, r * 0.11, -0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.2, outlineW * 0.7);
                ctx.stroke();
                drawSpecular(ctx, -r * 0.34, -r * 0.36, r * 0.25, r * 0.13, -0.55, 0.58);
                drawKawaiiFace(ctx, r * 0.9, { blinking, surprised });
                break;
            }
            case 4: { // 🍅 Persimmon
                const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.14, 0, 0, r);
                grad.addColorStop(0, '#fdba74');
                grad.addColorStop(0.45, '#f97316');
                grad.addColorStop(1, '#9a3412');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                // 4-point green calyx at top
                ctx.fillStyle = '#15803d';
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.68);
                ctx.lineTo(-r * 0.34, -r * 0.86);
                ctx.lineTo(-r * 0.1, -r * 0.94);
                ctx.lineTo(0, -r * 0.84);
                ctx.lineTo(r * 0.1, -r * 0.94);
                ctx.lineTo(r * 0.34, -r * 0.86);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                drawSpecular(ctx, -r * 0.36, -r * 0.32, r * 0.26, r * 0.14, -0.55, 0.55);
                drawKawaiiFace(ctx, r * 0.88, { blinking, surprised });
                break;
            }
            case 5: { // 🍎 Honey Apple
                const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.12, 0, 0, r);
                grad.addColorStop(0, '#fca5a5');
                grad.addColorStop(0.45, '#ef4444');
                grad.addColorStop(1, '#991b1b');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                // Top dimple + brown stem + leaf
                ctx.strokeStyle = '#78350f';
                ctx.lineWidth = Math.max(2, r * 0.08);
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.72);
                ctx.quadraticCurveTo(-r * 0.05, -r * 0.94, r * 0.08, -r * 0.98);
                ctx.stroke();
                ctx.fillStyle = '#4ade80';
                ctx.beginPath();
                ctx.ellipse(r * 0.24, -r * 0.84, r * 0.2, r * 0.1, -0.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.3, outlineW * 0.7);
                ctx.stroke();
                drawSpecular(ctx, -r * 0.36, -r * 0.34, r * 0.28, r * 0.14, -0.6, 0.62);
                drawKawaiiFace(ctx, r * 0.86, { blinking, surprised });
                break;
            }
            case 6: { // 🍐 Golden Pear
                const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.14, 0, 0, r);
                grad.addColorStop(0, '#fef9c3');
                grad.addColorStop(0.55, '#facc15');
                grad.addColorStop(1, '#a16207');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                // Golden pear speckles
                ctx.fillStyle = 'rgba(133, 77, 14, 0.24)';
                for (let k = 0; k < 12; k++) {
                    const a = k * 0.52 + 0.15;
                    const dist = (0.58 + (k % 3) * 0.12) * r;
                    ctx.beginPath();
                    ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, r * 0.028, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                drawSpecular(ctx, -r * 0.36, -r * 0.34, r * 0.28, r * 0.14, -0.55, 0.6);
                drawKawaiiFace(ctx, r * 0.84, { blinking, surprised });
                break;
            }
            case 7: { // 🍑 Peach
                const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.12, 0, 0, r);
                grad.addColorStop(0, '#fff1f2');
                grad.addColorStop(0.45, '#fda4af');
                grad.addColorStop(0.85, '#fb7185');
                grad.addColorStop(1, '#e11d48');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                // Soft peach cleft line
                ctx.strokeStyle = 'rgba(190, 18, 60, 0.32)';
                ctx.lineWidth = Math.max(2, r * 0.05);
                ctx.beginPath();
                ctx.arc(r * 0.18, -r * 0.48, r * 0.48, Math.PI * 0.65, Math.PI * 1.15);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                drawSpecular(ctx, -r * 0.34, -r * 0.36, r * 0.28, r * 0.15, -0.5, 0.65);
                drawKawaiiFace(ctx, r * 0.82, { blinking, surprised });
                break;
            }
            case 8: { // 🍍 Pineapple
                const grad = ctx.createRadialGradient(-r * 0.26, -r * 0.28, r * 0.14, 0, 0, r);
                grad.addColorStop(0, '#fef08a');
                grad.addColorStop(0.55, '#f59e0b');
                grad.addColorStop(1, '#b45309');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                // Diamond crosshatch clipped inside circle
                ctx.save();
                ctx.beginPath();
                ctx.arc(0, 0, r - outlineW * 0.5, 0, Math.PI * 2);
                ctx.clip();
                ctx.strokeStyle = 'rgba(146, 64, 14, 0.24)';
                ctx.lineWidth = Math.max(1.4, r * 0.032);
                const step = r * 0.36;
                for (let d = -r * 2; d <= r * 2; d += step) {
                    ctx.beginPath();
                    ctx.moveTo(d, -r);
                    ctx.lineTo(d + r * 1.6, r);
                    ctx.moveTo(d + r * 1.6, -r);
                    ctx.lineTo(d, r);
                    ctx.stroke();
                }
                ctx.restore();
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                // Spiky green crown emblem at top
                ctx.fillStyle = '#22c55e';
                ctx.beginPath();
                ctx.moveTo(-r * 0.28, -r * 0.72);
                ctx.lineTo(-r * 0.2, -r * 0.96);
                ctx.lineTo(-r * 0.06, -r * 0.8);
                ctx.lineTo(0, -r * 1.0);
                ctx.lineTo(r * 0.06, -r * 0.8);
                ctx.lineTo(r * 0.2, -r * 0.96);
                ctx.lineTo(r * 0.28, -r * 0.72);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                drawSpecular(ctx, -r * 0.36, -r * 0.32, r * 0.28, r * 0.14, -0.55, 0.52);
                drawKawaiiFace(ctx, r * 0.8, { blinking, surprised });
                break;
            }
            case 9: { // 🍈 Honeydew Melon
                const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.15, 0, 0, r);
                grad.addColorStop(0, '#ecfccb');
                grad.addColorStop(0.55, '#a3e635');
                grad.addColorStop(1, '#4d7c0f');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                // Delicate cream melon netting
                ctx.save();
                ctx.beginPath();
                ctx.arc(0, 0, r - outlineW * 0.5, 0, Math.PI * 2);
                ctx.clip();
                ctx.strokeStyle = 'rgba(254, 252, 232, 0.42)';
                ctx.lineWidth = Math.max(1.6, r * 0.03);
                const step = r * 0.34;
                for (let d = -r * 2; d <= r * 2; d += step) {
                    ctx.beginPath();
                    ctx.moveTo(d, -r);
                    ctx.lineTo(d + r * 1.4, r);
                    ctx.moveTo(d + r * 1.4, -r);
                    ctx.lineTo(d, r);
                    ctx.stroke();
                }
                ctx.restore();
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                drawSpecular(ctx, -r * 0.35, -r * 0.35, r * 0.3, r * 0.15, -0.55, 0.55);
                drawKawaiiFace(ctx, r * 0.78, { blinking, surprised });
                break;
            }
            case 10:
            default: { // 🍉 Giant Watermelon
                const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.15, 0, 0, r);
                grad.addColorStop(0, '#86efac');
                grad.addColorStop(0.5, '#22c55e');
                grad.addColorStop(1, '#14532d');
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.fillStyle = grad;
                ctx.fill();
                // Classic dark-green wavy watermelon stripes
                ctx.save();
                ctx.beginPath();
                ctx.arc(0, 0, r - outlineW * 0.5, 0, Math.PI * 2);
                ctx.clip();
                ctx.strokeStyle = '#14532d';
                ctx.lineWidth = Math.max(4, r * 0.105);
                const stripeXs = [-0.62, -0.31, 0, 0.31, 0.62];
                for (const sx of stripeXs) {
                    ctx.beginPath();
                    ctx.moveTo(sx * r, -r * 1.05);
                    for (let y = -r; y <= r * 1.05; y += r * 0.28) {
                        const wave = Math.sin(y * 0.08 + sx * 5) * r * 0.07;
                        ctx.lineTo(sx * r + wave, y);
                    }
                    ctx.stroke();
                }
                ctx.restore();
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.strokeStyle = INK;
                ctx.lineWidth = outlineW;
                ctx.stroke();
                drawSpecular(ctx, -r * 0.36, -r * 0.36, r * 0.32, r * 0.16, -0.55, 0.58);
                drawKawaiiFace(ctx, r * 0.74, { blinking, surprised });
                break;
            }
        }

        ctx.restore();
    }

    function drawContainer(ctx, state, nowMs) {
        const w = state.boardW;
        const h = state.boardH;
        const pad = 8;

        // Warm honey-cream fruit parlor backdrop inside glass jar
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#fef7e4');
        bgGrad.addColorStop(0.55, '#fdf0d5');
        bgGrad.addColorStop(1, '#f7dfb8');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Soft vertical pastel stripes for tactile charm
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        for (let x = 22; x < w; x += 44) {
            ctx.fillRect(x, 0, 18, h);
        }

        // Danger zone header tint (above DANGER_Y)
        const headerGrad = ctx.createLinearGradient(0, 0, 0, state.dangerY);
        headerGrad.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
        headerGrad.addColorStop(1, 'rgba(254, 243, 199, 0.35)');
        ctx.fillStyle = headerGrad;
        ctx.fillRect(0, 0, w, state.dangerY);

        // Danger line (pulses red with countdown progress when overflowing)
        const ratio = Math.min(1, state.overflowTimer / (SuikaEngine.OVERFLOW_LIMIT || 2.2));
        const pulse = state.dangerActive ? (0.55 + Math.sin(nowMs * 0.015) * 0.45) : 0.42;
        ctx.save();
        ctx.strokeStyle = state.dangerActive
            ? `rgba(220, 38, 38, ${pulse})`
            : 'rgba(180, 83, 9, 0.35)';
        ctx.lineWidth = state.dangerActive ? 2.6 : 1.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(pad, state.dangerY);
        ctx.lineTo(w - pad, state.dangerY);
        ctx.stroke();
        ctx.setLineDash([]);

        if (ratio > 0.02) {
            // Live danger progress fill bar right on the danger line
            ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
            ctx.fillRect(pad, state.dangerY - 2, (w - pad * 2) * ratio, 4);
            const remain = Math.max(0, (SuikaEngine.OVERFLOW_LIMIT || 2.2) - state.overflowTimer);
            ctx.fillStyle = '#dc2626';
            ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(`⚠️ ${remain.toFixed(1)}s`, w - pad - 6, state.dangerY - 6);
        }
        ctx.restore();

        // Warm wooden jar side walls & bottom ledge
        ctx.save();
        const woodGrad = ctx.createLinearGradient(0, 0, pad, 0);
        woodGrad.addColorStop(0, '#b45309');
        woodGrad.addColorStop(1, '#d97706');
        ctx.fillStyle = woodGrad;
        ctx.fillRect(0, state.dangerY - 6, pad, h - state.dangerY + 6);
        ctx.fillRect(w - pad, state.dangerY - 6, pad, h - state.dangerY + 6);
        ctx.fillRect(0, h - pad, w, pad);

        // Glass specular rim gleam along left wall
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(pad + 3, state.dangerY, 4, h - state.dangerY - pad - 10);
        ctx.restore();
    }

    function drawScene(ctx, state, vfx, nowMs) {
        const w = state.boardW;
        const h = state.boardH;
        ctx.save();

        // Screen shake offset on container shake power-up or big merge
        let ox = 0;
        let oy = 0;
        if (state.shakeVisualTimer > 0) {
            const mag = state.shakeVisualTimer * 16;
            ox += Math.sin(nowMs * 0.06) * mag;
            oy += Math.cos(nowMs * 0.05) * mag * 0.35;
        }
        if (vfx && vfx.hitShake > 0) {
            ox += (Math.sin(nowMs * 0.12) * vfx.hitShake);
            oy += (Math.cos(nowMs * 0.14) * vfx.hitShake * 0.6);
        }
        ctx.translate(ox, oy);

        drawContainer(ctx, state, nowMs);

        // Aim guideline + smart landing predictor ring + hanging preview fruit
        if (!state.gameOver && !state.popMode) {
            const ax = state.aimX;
            const curDef = SuikaEngine.FRUITS[state.currentTier];
            const ready = state.dropCooldown <= 0;
            const preview = typeof SuikaEngine.computeDropPreview === 'function'
                ? SuikaEngine.computeDropPreview(state)
                : { x: ax, y: h - 10 - curDef.radius, r: curDef.radius, hitFruit: false };

            ctx.save();
            ctx.strokeStyle = ready ? 'rgba(180, 83, 9, 0.36)' : 'rgba(180, 83, 9, 0.14)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 6]);
            ctx.beginPath();
            ctx.moveTo(ax, state.dropY + curDef.radius * 0.8);
            ctx.lineTo(ax, Math.max(state.dropY + curDef.radius, preview.y));
            ctx.stroke();
            ctx.setLineDash([]);

            // Subtle translucent landing ghost ring so players see exact slope contact
            if (ready && preview.y > state.dropY + curDef.radius * 0.6) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(preview.x, preview.y, preview.r, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(217, 119, 6, 0.08)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(180, 83, 9, 0.28)';
                ctx.lineWidth = 1.6;
                ctx.setLineDash([4, 4]);
                ctx.stroke();
                ctx.restore();
            }

            // Cute little fruit-picker cloud/claw indicator at top
            ctx.fillStyle = '#fffbeb';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(ax, 14, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (ready) {
                ctx.translate(ax, state.dropY);
                ctx.globalAlpha = 0.94;
                drawFruitGlyph(ctx, state.currentTier, curDef.radius, { blinking: false, surprised: false });
            }
            ctx.restore();
        }

        // Draw all active physics fruits
        for (let i = 0; i < state.fruits.length; i++) {
            const f = state.fruits[i];
            const speed = Math.hypot(f.vx, f.vy);
            const blinking = Math.sin(nowMs * 0.002 + f.blinkPhase) > 0.96;
            const surprised = speed > 260 || (state.dangerActive && (f.y - f.r) < state.dangerY + 12);

            // Elastic spring overshoot for newly merged fruits
            let sc = 1;
            if (f.scaleAnim < 1) {
                const t = f.scaleAnim;
                sc = 0.65 + Math.sin(t * Math.PI * 0.85) * 0.48;
                if (t > 0.78) sc = 1 + (1 - t) * 0.35;
            }

            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.scale(sc, sc);
            ctx.rotate(f.angle);

            // Pop-mode targeting ring
            if (state.popMode) {
                ctx.save();
                ctx.beginPath();
                ctx.arc(0, 0, f.r + 4, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
                ctx.lineWidth = 2.4;
                ctx.setLineDash([4, 4]);
                ctx.stroke();
                ctx.restore();
            }

            // Soft drop shadow
            ctx.save();
            ctx.shadowColor = 'rgba(67, 40, 24, 0.22)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 2.5;
            drawFruitGlyph(ctx, f.tier, f.r, { blinking, surprised });
            ctx.restore();

            ctx.restore();
        }

        // Draw merge VFX (rings, juice particles, floating score popups)
        if (vfx) {
            for (const ring of vfx.rings) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, ring.alpha);
                ctx.strokeStyle = ring.color;
                ctx.lineWidth = ring.width;
                ctx.beginPath();
                ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
            for (const p of vfx.particles) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, p.alpha);
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            for (const pop of vfx.popups) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, pop.alpha);
                ctx.font = `900 ${pop.size}px "Segoe UI", system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineWidth = 3.5;
                ctx.strokeStyle = '#ffffff';
                ctx.strokeText(pop.text, pop.x, pop.y);
                ctx.fillStyle = pop.color;
                ctx.fillText(pop.text, pop.x, pop.y);
                ctx.restore();
            }
        }

        ctx.restore();
    }

    function renderFruitBadge(canvas, tier) {
        if (!canvas || typeof canvas.getContext !== 'function') return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        ctx.translate(w * 0.5, h * 0.54);
        drawFruitGlyph(ctx, tier, Math.min(w, h) * 0.37, { blinking: false, surprised: false });
        ctx.restore();
    }

    return {
        drawFruitGlyph,
        drawScene,
        renderFruitBadge
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = SuikaArt;
