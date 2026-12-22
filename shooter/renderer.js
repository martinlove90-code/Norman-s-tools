const ShooterRenderer = (() => {
    const Cfg = (typeof module !== "undefined" && module.exports)
        ? require("./config.js")
        : globalThis.ShooterConfig;
    const Sim = (typeof module !== "undefined" && module.exports)
        ? require("./simulation.js")
        : globalThis.ShooterSimulation;
    const {
        GAME_WIDTH,
        GAME_HEIGHT,
        MAX_ULT_ENERGY,
        FEVER_MAX_GAUGE,
        FEVER_DURATION_MS,
        PERK_CATALOG,
        POWERUP_SPECS
    } = Cfg;
    const {
        formatDuration,
        getSpaceTheme,
        getShipSpec,
        getSkinSpec,
        getActiveSynergies,
        calculateKillScore
    } = Sim;

    function createRenderer(ctx) {
        let state, player, stars, wingmanPos, selectedSkinId, unlockedCount;
        let bossLasers, rings, powerUps, fadingBeams, activeBeams;
        let bullets, enemyBullets, enemies, particles, floatingTexts;

        function drawBackground() {
            const theme = getSpaceTheme(state.wave);
            const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
            grad.addColorStop(0, theme.bgStops[0]);
            grad.addColorStop(0.55, theme.bgStops[1]);
            grad.addColorStop(1, theme.bgStops[2]);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

            // Dynamic sector nebula glow
            const nx = GAME_WIDTH * theme.nebulaPos[0];
            const ny = GAME_HEIGHT * theme.nebulaPos[1];
            const nebula = ctx.createRadialGradient(nx, ny, 20, nx, ny, 290);
            nebula.addColorStop(0, theme.nebulaColor);
            nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = nebula;
            ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

            for (const star of stars) {
                ctx.fillStyle = `rgba(${theme.starTint}, ${star.alpha})`;
                ctx.fillRect(star.x, star.y, star.size, star.size);
            }
        }

        function drawPlayerShip(now) {
            if (state.invulnTimer > 0 && Math.floor(state.invulnTimer / 80) % 2 === 0) return;

            const cx = player.x + player.width / 2;
            const cy = player.y + player.height / 2;
            const baseSpec = getShipSpec(state.shipId);
            const skin = getSkinSpec(selectedSkinId, unlockedCount);
            const spec = skin.palette ? { ...baseSpec, ...skin.palette } : baseSpec;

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

                // Fortress Boss energy barrier while twin generators are alive
                if (e.generatorsAlive > 0) {
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.ellipse(0, 4, 84, 52, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
                    ctx.fill();
                }
            } else if (e.type === 'generator') {
                // Fortress twin shield generator core
                const pulse = 1 + Math.sin(now * 0.015 + e.phase) * 0.12;
                ctx.strokeStyle = 'rgba(125, 211, 252, 0.75)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(0, 0, 15 * pulse, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.arc(0, 0, 11, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
                ctx.fill();
            } else if (e.type === 'meteor') {
                // Rotating jagged space meteor with golden mineral veins
                ctx.rotate(e.rot || 0);
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.moveTo(0, -21);
                ctx.lineTo(15, -14);
                ctx.lineTo(22, 2);
                ctx.lineTo(12, 19);
                ctx.lineTo(-9, 21);
                ctx.lineTo(-21, 7);
                ctx.lineTo(-17, -12);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.arc(-5, -4, 4, 0, Math.PI * 2);
                ctx.arc(7, 5, 3, 0, Math.PI * 2);
                ctx.fill();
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

            // Mode badge, Wave Modifier & in-canvas active Perk / Synergy strip (top-left)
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
                } else if (state.mode === 'daily') {
                    ctx.save();
                    ctx.font = 'bold 13px "Segoe UI", sans-serif';
                    ctx.textAlign = 'left';
                    ctx.fillStyle = '#34d399';
                    ctx.fillText(`📅 每日挑戰 ${state.dailyDate.slice(5)}`, 14, leftY);
                    ctx.restore();
                    leftY += 20;
                }

                if (state.waveModifier) {
                    ctx.save();
                    ctx.font = 'bold 12px "Segoe UI", sans-serif';
                    ctx.textAlign = 'left';
                    const modText = `${state.waveModifier.icon} ${state.waveModifier.name}`;
                    const w = ctx.measureText(modText).width + 16;
                    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
                    ctx.strokeStyle = state.waveModifier.color;
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.roundRect(12, leftY - 12, w, 20, 10);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = state.waveModifier.color;
                    ctx.fillText(modText, 20, leftY + 2);
                    ctx.restore();
                    leftY += 23;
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

        function renderFrame(scene, now) {
            ({
                state,
                player,
                stars,
                wingmanPos,
                selectedSkinId,
                unlockedCount,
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
            } = scene);
            draw(now);
        }

        return { draw: renderFrame };
    }

    return { createRenderer };
})();

if (typeof globalThis !== "undefined") globalThis.ShooterRenderer = ShooterRenderer;
if (typeof module !== "undefined" && module.exports) module.exports = ShooterRenderer;
