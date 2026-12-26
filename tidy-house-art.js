const TidyHouseArt = (() => {
    const INK = '#3b2a22';
    const iconCache = new Map();

    function roundRect(ctx, x, y, w, h, r) {
        const rad = Math.min(r, w / 2, h / 2);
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

    function drawRoomBackground(ctx, roomId, w, h, now = 0) {
        ctx.save();
        if (roomId === 'poolside') {
            // Stone pool deck tiles
            ctx.fillStyle = '#efe5d2';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = 'rgba(139, 114, 88, 0.2)';
            ctx.lineWidth = 1.5;
            const tile = Math.max(36, Math.round(w / 9));
            for (let x = 0; x <= w; x += tile) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }
            for (let y = 0; y <= h; y += tile) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }

            // Sparkling turquoise pool corner (bottom-left)
            ctx.beginPath();
            ctx.moveTo(0, h * 0.65);
            ctx.lineTo(w * 0.35, h * 0.77);
            ctx.lineTo(w * 0.46, h);
            ctx.lineTo(0, h);
            ctx.closePath();
            const poolGrad = ctx.createLinearGradient(0, h * 0.65, w * 0.45, h);
            poolGrad.addColorStop(0, '#67e8f9');
            poolGrad.addColorStop(1, '#2dd4bf');
            ctx.fillStyle = poolGrad;
            ctx.fill();
            ctx.strokeStyle = '#d6c6ad';
            ctx.lineWidth = 10;
            ctx.stroke();

            // Animated gentle pool ripples
            const waveShift = Math.sin(now * 0.0022) * 3;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
            ctx.lineWidth = 2.4;
            for (let i = 0; i < 3; i++) {
                ctx.beginPath();
                ctx.arc(w * (0.09 + i * 0.09) + waveShift, h * (0.85 + (i % 2) * 0.06), 15, 0.2, 1.85);
                ctx.stroke();
            }

            // Wooden sun lounger in center with slats & striped towel
            ctx.save();
            ctx.translate(w * 0.54, h * 0.49);
            ctx.rotate(-0.15);
            roundRect(ctx, -w * 0.25, -h * 0.14, w * 0.50, h * 0.28, 14);
            ctx.fillStyle = '#e6c59c';
            ctx.fill();
            ctx.strokeStyle = 'rgba(120, 86, 52, 0.48)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            // Slats
            ctx.strokeStyle = 'rgba(120, 86, 52, 0.2)';
            ctx.lineWidth = 1.4;
            for (let s = -3; s <= 3; s++) {
                ctx.beginPath();
                ctx.moveTo(s * w * 0.065, -h * 0.13);
                ctx.lineTo(s * w * 0.065, h * 0.13);
                ctx.stroke();
            }
            // Towel on lounger
            roundRect(ctx, -w * 0.18, -h * 0.10, w * 0.36, h * 0.20, 10);
            ctx.fillStyle = '#fef3c7';
            ctx.fill();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
            ctx.fillRect(-w * 0.18, -h * 0.03, w * 0.36, h * 0.06);
            ctx.restore();

            // Striped beach umbrella corner (top-right)
            ctx.save();
            ctx.translate(w * 0.90, h * 0.08);
            const ur = Math.min(w, h) * 0.23;
            for (let seg = 0; seg < 8; seg++) {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.arc(0, 0, ur, (seg * Math.PI) / 4, ((seg + 1) * Math.PI) / 4);
                ctx.closePath();
                ctx.fillStyle = seg % 2 === 0 ? '#fde68a' : '#fca5a5';
                ctx.fill();
            }
            ctx.beginPath();
            ctx.arc(0, 0, ur, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(180, 118, 48, 0.42)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
            ctx.restore();
            return;
        }

        if (roomId === 'bedroom') {
            // Warm birch floorboards
            ctx.fillStyle = '#f3e5cf';
            ctx.fillRect(0, 0, w, h);
            const plankH = Math.max(24, Math.round(h / 16));
            ctx.strokeStyle = 'rgba(156, 122, 86, 0.2)';
            ctx.lineWidth = 1.4;
            for (let y = 0; y <= h; y += plankH) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }

            // Soft window sunlight beams (top-left)
            const sunGrad = ctx.createLinearGradient(0, 0, w * 0.65, h * 0.55);
            sunGrad.addColorStop(0, 'rgba(255, 251, 235, 0.68)');
            sunGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
            ctx.fillStyle = sunGrad;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(w * 0.46, 0);
            ctx.lineTo(w * 0.74, h * 0.55);
            ctx.lineTo(0, h * 0.45);
            ctx.closePath();
            ctx.fill();

            // Cozy woven mint rug
            roundRect(ctx, w * 0.14, h * 0.20, w * 0.72, h * 0.62, 24);
            ctx.fillStyle = 'rgba(167, 243, 208, 0.36)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.38)';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 6]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Cozy bed corner + pillow (bottom-right)
            roundRect(ctx, w * 0.70, h * 0.72, w * 0.34, h * 0.32, 16);
            ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.35)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            roundRect(ctx, w * 0.75, h * 0.77, w * 0.16, h * 0.11, 10);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.fill();
            ctx.restore();
            return;
        }

        if (roomId === 'picnic') {
            // Soft sunny meadow grass
            ctx.fillStyle = '#bbf7d0';
            ctx.fillRect(0, 0, w, h);
            // Grass blades & tiny daisies around perimeter
            ctx.strokeStyle = 'rgba(34, 197, 94, 0.28)';
            ctx.lineWidth = 2;
            for (let i = 0; i < 24; i++) {
                const gx = ((i * 97) % 100) / 100 * w;
                const gy = ((i * 53) % 100) / 100 * h;
                ctx.beginPath();
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx - 3, gy - 8);
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx + 3, gy - 7);
                ctx.stroke();
            }
            const daisies = [[0.04, 0.18], [0.95, 0.22], [0.05, 0.82], [0.94, 0.78]];
            for (const [dx, dy] of daisies) {
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(w * dx, h * dy, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.arc(w * dx, h * dy, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }

            // Big warm cream & coral gingham picnic blanket
            const bx = w * 0.08;
            const by = h * 0.09;
            const bw = w * 0.84;
            const bh = h * 0.82;
            ctx.save();
            roundRect(ctx, bx, by, bw, bh, 18);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            ctx.clip();

            const cell = Math.max(26, Math.round(bw / 10));
            ctx.fillStyle = 'rgba(251, 146, 60, 0.18)';
            for (let x = bx; x < bx + bw; x += cell * 2) {
                ctx.fillRect(x, by, cell, bh);
            }
            for (let y = by; y < by + bh; y += cell * 2) {
                ctx.fillRect(bx, y, bw, cell);
            }
            ctx.restore();

            roundRect(ctx, bx, by, bw, bh, 18);
            ctx.strokeStyle = 'rgba(234, 88, 12, 0.36)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
            return;
        }

        // Default: Living Room (warm honey wood + cozy sofa + holiday rug + coffee table + glowing Christmas tree)
        ctx.fillStyle = '#f5e1c0';
        ctx.fillRect(0, 0, w, h);
        const plankH = Math.max(24, Math.round(h / 15));
        ctx.strokeStyle = 'rgba(146, 98, 56, 0.2)';
        ctx.lineWidth = 1.4;
        for (let y = 0; y <= h; y += plankH) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Cozy sofa edge (top-left)
        roundRect(ctx, -w * 0.04, -h * 0.04, w * 0.36, h * 0.22, 18);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.28)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Cozy warm crimson-cream rug in center
        roundRect(ctx, w * 0.10, h * 0.14, w * 0.80, h * 0.72, 22);
        ctx.fillStyle = 'rgba(254, 215, 170, 0.56)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.34)';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Low wooden coffee table silhouette
        roundRect(ctx, w * 0.24, h * 0.30, w * 0.52, h * 0.36, 16);
        ctx.fillStyle = 'rgba(214, 167, 118, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(133, 77, 39, 0.32)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Holiday pine bough corner with twinkling fairy ornaments (top-right)
        const tr = Math.min(w, h) * 0.17;
        ctx.fillStyle = 'rgba(34, 197, 94, 0.42)';
        ctx.beginPath();
        ctx.arc(w * 0.94, h * 0.08, tr, 0, Math.PI * 2);
        ctx.fill();
        const twinkle = 0.65 + Math.sin(now * 0.005) * 0.35;
        const ornaments = [
            { x: w * 0.86, y: h * 0.07, col: '#ef4444' },
            { x: w * 0.91, y: h * 0.15, col: '#facc15' },
            { x: w * 0.95, y: h * 0.04, col: '#38bdf8' }
        ];
        for (const o of ornaments) {
            ctx.save();
            ctx.globalAlpha = twinkle;
            ctx.fillStyle = o.col;
            ctx.beginPath();
            ctx.arc(o.x, o.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();
    }

    function drawCategoryGlyph(ctx, categoryId, variant, r) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.6, r * 0.09);

        switch (categoryId) {
            case 'snow_globe': {
                // Wooden base
                const baseColors = ['#b45309', '#991b1b', '#1e40af'];
                roundRect(ctx, -r * 0.56, r * 0.38, r * 1.12, r * 0.42, r * 0.14);
                ctx.fillStyle = baseColors[variant % 3];
                ctx.fill();
                ctx.stroke();
                // Glass dome
                ctx.beginPath();
                ctx.arc(0, -r * 0.06, r * 0.68, 0, Math.PI * 2);
                const grad = ctx.createRadialGradient(-r * 0.22, -r * 0.28, r * 0.08, 0, 0, r * 0.72);
                grad.addColorStop(0, '#e0f2fe');
                grad.addColorStop(1, '#7dd3fc');
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.stroke();
                // Mini pine tree inside
                ctx.fillStyle = '#16a34a';
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.42);
                ctx.lineTo(r * 0.26, r * 0.18);
                ctx.lineTo(-r * 0.26, r * 0.18);
                ctx.closePath();
                ctx.fill();
                // Snow dots & specular
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(-r * 0.26, -r * 0.28, r * 0.11, 0, Math.PI * 2);
                ctx.arc(r * 0.22, -r * 0.18, r * 0.06, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'stocking': {
                const bodyColors = ['#ef4444', '#16a34a', '#e11d48'];
                ctx.fillStyle = bodyColors[variant % 3];
                ctx.beginPath();
                ctx.moveTo(-r * 0.32, -r * 0.66);
                ctx.lineTo(r * 0.30, -r * 0.66);
                ctx.lineTo(r * 0.30, r * 0.16);
                ctx.quadraticCurveTo(r * 0.68, r * 0.32, r * 0.56, r * 0.68);
                ctx.quadraticCurveTo(r * 0.12, r * 0.86, -r * 0.34, r * 0.62);
                ctx.quadraticCurveTo(-r * 0.46, r * 0.35, -r * 0.32, r * 0.10);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Fluffy white cuff
                roundRect(ctx, -r * 0.42, -r * 0.78, r * 0.82, r * 0.30, r * 0.12);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                ctx.stroke();
                // Heel dot
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(0, r * 0.22, r * 0.11, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'gift_box': {
                const boxColors = ['#f43f5e', '#38bdf8', '#a855f7'];
                const ribbonColors = ['#fde047', '#fb7185', '#34d399'];
                roundRect(ctx, -r * 0.64, -r * 0.38, r * 1.28, r * 1.08, r * 0.14);
                ctx.fillStyle = boxColors[variant % 3];
                ctx.fill();
                ctx.stroke();
                // Ribbon vertical & horizontal
                ctx.fillStyle = ribbonColors[variant % 3];
                ctx.fillRect(-r * 0.14, -r * 0.38, r * 0.28, r * 1.08);
                ctx.fillRect(-r * 0.64, r * 0.02, r * 1.28, r * 0.24);
                ctx.strokeRect(-r * 0.14, -r * 0.38, r * 0.28, r * 1.08);
                // Bow loops
                ctx.beginPath();
                ctx.ellipse(-r * 0.24, -r * 0.52, r * 0.24, r * 0.15, -0.35, 0, Math.PI * 2);
                ctx.ellipse(r * 0.24, -r * 0.52, r * 0.24, r * 0.15, 0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'teddy': {
                const furColors = ['#d99b66', '#c68642', '#e6b88a'];
                const fur = furColors[variant % 3];
                ctx.fillStyle = fur;
                // Ears
                ctx.beginPath();
                ctx.arc(-r * 0.42, -r * 0.50, r * 0.22, 0, Math.PI * 2);
                ctx.arc(r * 0.42, -r * 0.50, r * 0.22, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Body
                ctx.beginPath();
                ctx.ellipse(0, r * 0.36, r * 0.48, r * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Head
                ctx.beginPath();
                ctx.arc(0, -r * 0.18, r * 0.48, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Snout
                ctx.fillStyle = '#fef3c7';
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.08, r * 0.22, r * 0.16, 0, 0, Math.PI * 2);
                ctx.fill();
                // Eyes & nose
                ctx.fillStyle = INK;
                ctx.beginPath();
                ctx.arc(-r * 0.17, -r * 0.25, r * 0.06, 0, Math.PI * 2);
                ctx.arc(r * 0.17, -r * 0.25, r * 0.06, 0, Math.PI * 2);
                ctx.arc(0, -r * 0.11, r * 0.07, 0, Math.PI * 2);
                ctx.fill();
                // Red bowtie
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.ellipse(-r * 0.14, r * 0.18, r * 0.14, r * 0.09, 0.2, 0, Math.PI * 2);
                ctx.ellipse(r * 0.14, r * 0.18, r * 0.14, r * 0.09, -0.2, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'mug': {
                const cupColors = ['#ef4444', '#f59e0b', '#38bdf8'];
                // Handle
                ctx.beginPath();
                ctx.arc(r * 0.52, r * 0.08, r * 0.26, -Math.PI * 0.5, Math.PI * 0.5);
                ctx.lineWidth = Math.max(3, r * 0.16);
                ctx.stroke();
                ctx.lineWidth = Math.max(1.6, r * 0.09);
                // Cup body
                roundRect(ctx, -r * 0.54, -r * 0.42, r * 1.02, r * 1.08, r * 0.18);
                ctx.fillStyle = cupColors[variant % 3];
                ctx.fill();
                ctx.stroke();
                // Hot cocoa top & marshmallow
                ctx.fillStyle = '#78350f';
                ctx.beginPath();
                ctx.ellipse(-r * 0.03, -r * 0.38, r * 0.44, r * 0.14, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#fffbeb';
                ctx.beginPath();
                ctx.arc(-r * 0.14, -r * 0.40, r * 0.10, 0, Math.PI * 2);
                ctx.arc(r * 0.12, -r * 0.37, r * 0.09, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'yarn': {
                const yarnColors = ['#ec4899', '#a855f7', '#fb923c'];
                ctx.fillStyle = yarnColors[variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Yarn wrap arcs
                ctx.strokeStyle = 'rgba(255,255,255,0.55)';
                ctx.lineWidth = Math.max(1.4, r * 0.08);
                ctx.beginPath();
                ctx.arc(-r * 0.18, -r * 0.1, r * 0.48, -0.7, 1.3);
                ctx.moveTo(-r * 0.45, r * 0.25);
                ctx.quadraticCurveTo(0, -r * 0.05, r * 0.48, -r * 0.2);
                ctx.stroke();
                break;
            }
            case 'swim_ring': {
                const base = ['#f87171', '#4ade80', '#f472b6'][variant % 3];
                const stripe = ['#ffffff', '#ffffff', '#fde047'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.fillStyle = base;
                ctx.fill();
                ctx.stroke();
                // 4 stripes
                ctx.fillStyle = stripe;
                for (let k = 0; k < 4; k++) {
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.arc(0, 0, r * 0.76, k * Math.PI * 0.5 - 0.2, k * Math.PI * 0.5 + 0.2);
                    ctx.closePath();
                    ctx.fill();
                }
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.stroke();
                // Inner hole
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
                ctx.fillStyle = '#efe5d2';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'swimwear': {
                const colors = ['#38bdf8', '#c084fc', '#fb7185'];
                ctx.fillStyle = colors[variant % 3];
                ctx.beginPath();
                ctx.moveTo(-r * 0.62, -r * 0.50);
                ctx.lineTo(r * 0.62, -r * 0.50);
                ctx.lineTo(r * 0.72, r * 0.56);
                ctx.lineTo(r * 0.14, r * 0.56);
                ctx.lineTo(0, r * 0.18);
                ctx.lineTo(-r * 0.14, r * 0.56);
                ctx.lineTo(-r * 0.72, r * 0.56);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Drawstring
                ctx.strokeStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-r * 0.12, -r * 0.38);
                ctx.lineTo(-r * 0.20, -r * 0.12);
                ctx.moveTo(r * 0.12, -r * 0.38);
                ctx.lineTo(r * 0.20, -r * 0.12);
                ctx.stroke();
                break;
            }
            case 'goggles': {
                const frameColors = ['#a855f7', '#0ea5e9', '#10b981'];
                ctx.strokeStyle = INK;
                ctx.fillStyle = frameColors[variant % 3];
                // Strap arc
                ctx.beginPath();
                ctx.arc(0, -r * 0.05, r * 0.64, Math.PI * 1.05, Math.PI * 1.95);
                ctx.stroke();
                // Left & right frames
                roundRect(ctx, -r * 0.76, -r * 0.22, r * 0.66, r * 0.48, r * 0.22);
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, r * 0.10, -r * 0.22, r * 0.66, r * 0.48, r * 0.22);
                ctx.fill();
                ctx.stroke();
                // Lenses
                ctx.fillStyle = '#bae6fd';
                roundRect(ctx, -r * 0.66, -r * 0.12, r * 0.46, r * 0.28, r * 0.14);
                ctx.fill();
                roundRect(ctx, r * 0.20, -r * 0.12, r * 0.46, r * 0.28, r * 0.14);
                ctx.fill();
                break;
            }
            case 'beach_ball': {
                const c1 = ['#ef4444', '#38bdf8', '#facc15'][variant % 3];
                const c2 = ['#facc15', '#fb7185', '#4ade80'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.70, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.save();
                ctx.clip();
                ctx.fillStyle = c1;
                ctx.fillRect(-r * 0.75, -r * 0.75, r * 0.55, r * 1.5);
                ctx.fillStyle = c2;
                ctx.fillRect(r * 0.22, -r * 0.75, r * 0.55, r * 1.5);
                ctx.restore();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.70, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(0, -r * 0.12, r * 0.14, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'fruit': {
                if (variant % 3 === 0) {
                    // Pineapple
                    ctx.fillStyle = '#16a34a';
                    ctx.beginPath();
                    ctx.moveTo(0, -r * 0.78);
                    ctx.lineTo(r * 0.24, -r * 0.34);
                    ctx.lineTo(-r * 0.24, -r * 0.34);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#facc15';
                    ctx.beginPath();
                    ctx.ellipse(0, r * 0.14, r * 0.46, r * 0.56, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                } else if (variant % 3 === 1) {
                    // Dragon fruit
                    ctx.fillStyle = '#ec4899';
                    ctx.beginPath();
                    ctx.ellipse(0, r * 0.04, r * 0.52, r * 0.64, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.ellipse(0, r * 0.04, r * 0.34, r * 0.44, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = INK;
                    for (let k = -1; k <= 1; k++) {
                        ctx.beginPath();
                        ctx.arc(k * r * 0.14, k * r * 0.12, r * 0.04, 0, Math.PI * 2);
                        ctx.fill();
                    }
                } else {
                    // Juicy orange
                    ctx.fillStyle = '#f97316';
                    ctx.beginPath();
                    ctx.arc(0, r * 0.08, r * 0.58, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#22c55e';
                    ctx.beginPath();
                    ctx.ellipse(r * 0.16, -r * 0.52, r * 0.22, r * 0.11, -0.4, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
                break;
            }
            case 'cold_drink':
            case 'juice': {
                const col = categoryId === 'juice'
                    ? ['#fb923c', '#facc15', '#f43f5e'][variant % 3]
                    : ['#38bdf8', '#4ade80', '#fb7185'][variant % 3];
                // Straw
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = Math.max(2.2, r * 0.12);
                ctx.beginPath();
                ctx.moveTo(r * 0.10, -r * 0.32);
                ctx.lineTo(r * 0.28, -r * 0.78);
                ctx.lineTo(r * 0.46, -r * 0.74);
                ctx.stroke();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.6, r * 0.09);
                // Can/cup
                roundRect(ctx, -r * 0.40, -r * 0.42, r * 0.80, r * 1.12, r * 0.18);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Label band
                ctx.fillStyle = '#fffbeb';
                ctx.fillRect(-r * 0.38, -r * 0.08, r * 0.76, r * 0.34);
                break;
            }
            case 'bottle': {
                const col = ['#84cc16', '#38bdf8', '#f59e0b'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(-r * 0.16, -r * 0.78);
                ctx.lineTo(r * 0.16, -r * 0.78);
                ctx.lineTo(r * 0.18, -r * 0.32);
                ctx.quadraticCurveTo(r * 0.42, -r * 0.16, r * 0.40, r * 0.10);
                ctx.lineTo(r * 0.40, r * 0.68);
                ctx.quadraticCurveTo(r * 0.40, r * 0.78, r * 0.24, r * 0.78);
                ctx.lineTo(-r * 0.24, r * 0.78);
                ctx.quadraticCurveTo(-r * 0.40, r * 0.78, -r * 0.40, r * 0.68);
                ctx.lineTo(-r * 0.40, r * 0.10);
                ctx.quadraticCurveTo(-r * 0.42, -r * 0.16, -r * 0.18, -r * 0.32);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fef3c7';
                ctx.fillRect(-r * 0.34, r * 0.08, r * 0.68, r * 0.32);
                break;
            }
            case 'glove': {
                const col = ['#f97316', '#60a5fa', '#facc15'][variant % 3];
                ctx.fillStyle = col;
                roundRect(ctx, -r * 0.46, -r * 0.56, r * 0.84, r * 1.18, r * 0.34);
                ctx.fill();
                ctx.stroke();
                // Thumb
                ctx.beginPath();
                ctx.ellipse(r * 0.46, r * 0.02, r * 0.26, r * 0.16, -0.45, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Cuff
                roundRect(ctx, -r * 0.48, r * 0.38, r * 0.88, r * 0.28, r * 0.10);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'sport_ball': {
                const col = ['#ffffff', '#f97316', '#facc15'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                if (variant % 3 === 0) {
                    // Soccer pentagon
                    ctx.fillStyle = INK;
                    ctx.beginPath();
                    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    // Basketball / volleyball seams
                    ctx.beginPath();
                    ctx.moveTo(-r * 0.66, 0);
                    ctx.lineTo(r * 0.66, 0);
                    ctx.moveTo(0, -r * 0.66);
                    ctx.lineTo(0, r * 0.66);
                    ctx.stroke();
                }
                break;
            }
            case 'cap': {
                const col = ['#4ade80', '#38bdf8', '#f43f5e'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(-r * 0.08, r * 0.06, r * 0.56, Math.PI, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Brim
                ctx.beginPath();
                ctx.ellipse(r * 0.26, r * 0.10, r * 0.52, r * 0.18, 0.1, 0, Math.PI * 2);
                ctx.fillStyle = '#1e293b';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'bunny': {
                const col = ['#ffffff', '#fbcfe8', '#fef3c7'][variant % 3];
                ctx.fillStyle = col;
                // Tall bunny ears
                ctx.beginPath();
                ctx.ellipse(-r * 0.24, -r * 0.54, r * 0.15, r * 0.36, -0.15, 0, Math.PI * 2);
                ctx.ellipse(r * 0.24, -r * 0.54, r * 0.15, r * 0.36, 0.15, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Head
                ctx.beginPath();
                ctx.arc(0, r * 0.08, r * 0.50, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Pink cheeks & eyes
                ctx.fillStyle = '#f472b6';
                ctx.beginPath();
                ctx.arc(-r * 0.24, r * 0.16, r * 0.09, 0, Math.PI * 2);
                ctx.arc(r * 0.24, r * 0.16, r * 0.09, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = INK;
                ctx.beginPath();
                ctx.arc(-r * 0.15, r * 0.02, r * 0.06, 0, Math.PI * 2);
                ctx.arc(r * 0.15, r * 0.02, r * 0.06, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'handbag': {
                const col = ['#0f766e', '#db2777', '#b45309'][variant % 3];
                // Handle
                ctx.beginPath();
                ctx.arc(0, -r * 0.30, r * 0.30, Math.PI, 0);
                ctx.lineWidth = Math.max(2.6, r * 0.12);
                ctx.stroke();
                ctx.lineWidth = Math.max(1.6, r * 0.09);
                roundRect(ctx, -r * 0.64, -r * 0.26, r * 1.28, r * 0.90, r * 0.18);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Gold clasp
                ctx.fillStyle = '#fde047';
                roundRect(ctx, -r * 0.16, r * 0.02, r * 0.32, r * 0.20, r * 0.06);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'sneaker': {
                const col = ['#3b82f6', '#ef4444', '#10b981'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(-r * 0.66, r * 0.36);
                ctx.lineTo(-r * 0.54, -r * 0.32);
                ctx.lineTo(-r * 0.08, -r * 0.32);
                ctx.lineTo(r * 0.24, r * 0.04);
                ctx.quadraticCurveTo(r * 0.72, r * 0.06, r * 0.70, r * 0.36);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // White sole
                roundRect(ctx, -r * 0.68, r * 0.32, r * 1.40, r * 0.22, r * 0.08);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'bento': {
                const col = ['#fb923c', '#f43f5e', '#22c55e'][variant % 3];
                roundRect(ctx, -r * 0.68, -r * 0.48, r * 1.36, r * 0.96, r * 0.18);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Rice & side compartments
                roundRect(ctx, -r * 0.54, -r * 0.34, r * 0.56, r * 0.68, r * 0.10);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                roundRect(ctx, r * 0.10, -r * 0.34, r * 0.44, r * 0.30, r * 0.08);
                ctx.fillStyle = '#4ade80';
                ctx.fill();
                roundRect(ctx, r * 0.10, r * 0.04, r * 0.44, r * 0.30, r * 0.08);
                ctx.fillStyle = '#facc15';
                ctx.fill();
                // Plum dot in rice
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(-r * 0.26, 0, r * 0.10, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'chips': {
                const col = ['#facc15', '#ef4444', '#38bdf8'][variant % 3];
                roundRect(ctx, -r * 0.50, -r * 0.66, r * 1.00, r * 1.32, r * 0.16);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fffbeb';
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'tableware': {
                const col = ['#e2e8f0', '#fde68a', '#bae6fd'][variant % 3];
                // Plate
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(59,42,34,0.35)';
                ctx.stroke();
                break;
            }
            case 'thermos': {
                const col = ['#f472b6', '#38bdf8', '#a3e635'][variant % 3];
                // Cap
                roundRect(ctx, -r * 0.26, -r * 0.76, r * 0.52, r * 0.26, r * 0.08);
                ctx.fillStyle = '#475569';
                ctx.fill();
                ctx.stroke();
                // Body
                roundRect(ctx, -r * 0.36, -r * 0.50, r * 0.72, r * 1.24, r * 0.16);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'fruit_slice': {
                // Watermelon wedge
                ctx.beginPath();
                ctx.arc(0, -r * 0.10, r * 0.72, 0.15, Math.PI - 0.15);
                ctx.closePath();
                ctx.fillStyle = '#16a34a';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, -r * 0.10, r * 0.58, 0.2, Math.PI - 0.2);
                ctx.closePath();
                ctx.fillStyle = variant % 2 === 0 ? '#ef4444' : '#facc15';
                ctx.fill();
                // Seeds
                ctx.fillStyle = INK;
                for (let k = -1; k <= 1; k++) {
                    ctx.beginPath();
                    ctx.arc(k * r * 0.20, r * 0.20, r * 0.045, 0, Math.PI * 2);
                    ctx.fill();
                }
                break;
            }
            case 'jacket': {
                const col = ['#1d4ed8', '#dc2626', '#059669'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(-r * 0.42, -r * 0.58);
                ctx.lineTo(r * 0.42, -r * 0.58);
                ctx.lineTo(r * 0.76, r * 0.12);
                ctx.lineTo(r * 0.48, r * 0.24);
                ctx.lineTo(r * 0.42, r * 0.64);
                ctx.lineTo(-r * 0.42, r * 0.64);
                ctx.lineTo(-r * 0.48, r * 0.24);
                ctx.lineTo(-r * 0.76, r * 0.12);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Center zipper
                ctx.strokeStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.56);
                ctx.lineTo(0, r * 0.62);
                ctx.stroke();
                break;
            }
            default: {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
                ctx.fillStyle = '#fbbf24';
                ctx.fill();
                ctx.stroke();
                break;
            }
        }
    }

    function drawSealedCarton(ctx, r, sealRemaining) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.8, r * 0.09);

        // Kraft cardboard box body
        roundRect(ctx, -r * 0.68, -r * 0.56, r * 1.36, r * 1.14, r * 0.14);
        ctx.fillStyle = '#d4a373';
        ctx.fill();
        ctx.stroke();

        // Subtle side shading
        roundRect(ctx, -r * 0.66, r * 0.06, r * 1.32, r * 0.50, r * 0.10);
        ctx.fillStyle = 'rgba(133, 77, 39, 0.22)';
        ctx.fill();

        // Top box flap crease + packing tape
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(-r * 0.66, -r * 0.14, r * 1.32, r * 0.24);
        ctx.strokeRect(-r * 0.66, -r * 0.14, r * 1.32, r * 0.24);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-r * 0.16, -r * 0.54, r * 0.32, r * 1.08);
        ctx.strokeRect(-r * 0.16, -r * 0.54, r * 0.32, r * 1.08);

        // Crisp circular countdown lock badge
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(10, Math.round(r * 0.42))}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(sealRemaining || 1), 0, 1);
    }

    function drawItem(ctx, item, cx, cy, pixelR, opts = {}) {
        const { blocked = false, highlighted = false, warnBlocker = false, hovered = false, scale = 1, alpha = 1, now = 0 } = opts;
        const effectiveScale = scale * (hovered && !blocked && !item.sealed ? 1.09 : 1);
        ctx.save();
        ctx.translate(cx, cy - (hovered && !blocked && !item.sealed ? 3 : 0));
        ctx.scale(effectiveScale, effectiveScale);
        ctx.rotate(item.sealed ? (item.rot || 0) * 0.3 : (item.rot || 0));
        ctx.globalAlpha = alpha;

        // Soft warm contact shadow (deeper when lifted on hover)
        ctx.save();
        ctx.translate(2, hovered && !blocked && !item.sealed ? 7 : 4);
        ctx.fillStyle = blocked ? 'rgba(59, 42, 34, 0.14)' : 'rgba(59, 42, 34, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, pixelR * 0.18, pixelR * 0.74, pixelR * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Soft cozy white sticker aura on clickable (unblocked, unsealed) items
        if (!blocked && !item.sealed) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.80, 0, Math.PI * 2);
            ctx.fillStyle = hovered ? 'rgba(255, 255, 255, 0.58)' : 'rgba(255, 251, 235, 0.30)';
            ctx.fill();
            ctx.restore();
        }

        // Highlight halo if hinted
        if (highlighted) {
            const pulse = 1 + Math.sin(now * 0.008) * 0.12;
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.96 * pulse, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.36)';
            ctx.fill();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
        } else if (warnBlocker) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.92, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(251, 146, 60, 0.26)';
            ctx.fill();
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([5, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
        }

        if (item.sealed) {
            drawSealedCarton(ctx, pixelR, item.sealRemaining);
        } else {
            drawCategoryGlyph(ctx, item.categoryId, item.variant || 0, pixelR);
        }

        // Subtle cool-shadow glaze when buried underneath another item
        if (blocked) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.80, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(30, 27, 40, 0.24)';
            ctx.fill();
            ctx.restore();
        }

        ctx.restore();
    }

    function renderItemIconDataUrl(categoryId, variant = 0, size = 56) {
        const key = `${categoryId}:${variant}:${size}`;
        if (iconCache.has(key)) return iconCache.get(key);
        if (typeof document === 'undefined') return '';
        const off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        const c = off.getContext('2d');
        c.translate(size / 2, size / 2);
        drawCategoryGlyph(c, categoryId, variant, size * 0.42);
        const url = off.toDataURL('image/png');
        iconCache.set(key, url);
        return url;
    }

    return {
        drawRoomBackground,
        drawItem,
        renderItemIconDataUrl
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TidyHouseArt;
