const TidyHouseArt = (() => {
    const INK = '#3b241a';
    const iconCache = new Map();
    const backdropCache = { key: '', canvas: null };

    const ASSET_VERSION = '2';
    const RASTER_ROOMS = new Set([
        'living_room', 'poolside', 'bedroom', 'picnic', 'kitchen', 'convenience',
        'playroom', 'camping', 'bookstore', 'florist', 'sushi_bar', 'suitcase'
    ]);
    const RASTER_ITEMS = new Set([
        'snow_globe', 'stocking', 'gift_box', 'teddy', 'mug', 'yarn',
        'swim_ring', 'swimwear', 'goggles', 'beach_ball', 'fruit', 'cold_drink',
        'bottle', 'glove', 'sport_ball', 'cap', 'bunny', 'handbag', 'sneaker',
        'bento', 'chips', 'tableware', 'thermos', 'fruit_slice', 'jacket', 'juice',
        'frying_pan', 'spice_jar', 'toaster', 'veggie', 'cupcake', 'teapot', 'bowl',
        'onigiri', 'ramen_cup', 'popsicle', 'milk_carton', 'soda_can', 'donut', 'candy',
        'blocks', 'toy_train', 'dino', 'gamepad', 'crayon', 'rubber_duck', 'storybook',
        'lantern', 'sleeping_bag', 'campfire_log', 'coffee_pot', 'skewer', 'compass', 'backpack',
        'fountain_pen', 'hardcover', 'globe', 'magnifier', 'stamp', 'ink_bottle', 'bookmark',
        'potted_plant', 'watering_can', 'bouquet', 'shears', 'ribbon_bow', 'ceramic_vase', 'seed_packet',
        'salmon_nigiri', 'tamago', 'matcha_cup', 'soy_dish', 'maki_roll', 'chopsticks', 'sake_flask',
        'passport', 'camera', 'sunglasses', 'neck_pillow', 'adapter', 'luggage_tag', 'souvenir_magnet',
        'sealed_carton', 'mystery_bag'
    ]);
    const rasterImages = new Map();

    function getRasterImage(key, src) {
        if (typeof Image === 'undefined') return null;
        let entry = rasterImages.get(key);
        if (!entry) {
            const img = new Image();
            img.decoding = 'async';
            entry = { img, status: 'loading' };
            rasterImages.set(key, entry);
            img.onload = () => {
                entry.status = 'loaded';
                backdropCache.key = '';
            };
            img.onerror = () => {
                entry.status = 'error';
            };
            img.src = src;
        }
        return entry.status === 'loaded' && entry.img.naturalWidth > 0 ? entry.img : null;
    }

    function getRoomRaster(roomId) {
        if (!RASTER_ROOMS.has(roomId)) return null;
        return getRasterImage(`room:${roomId}`, `./assets/tidy-house/rooms/${roomId}.webp?v=${ASSET_VERSION}`);
    }

    function getItemRaster(itemId) {
        if (!RASTER_ITEMS.has(itemId)) return null;
        return getRasterImage(`item:${itemId}`, `./assets/tidy-house/items/${itemId}.webp?v=${ASSET_VERSION}`);
    }

    function drawImageCover(ctx, img, w, h) {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        if (!iw || !ih) return;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        const dx = (w - dw) * 0.5;
        const dy = (h - dh) * 0.5;
        ctx.drawImage(img, dx, dy, dw, dh);
    }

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

    function drawSpecularPill(ctx, x, y, rx, ry, rot = -0.45, alpha = 0.62) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    function drawWoodPlanks(ctx, w, h, baseColor, seamColor, plankCount = 14) {
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, w, h);
        const plankH = h / plankCount;
        // Subtle alternating plank warmth
        for (let r = 0; r < plankCount; r++) {
            const y = r * plankH;
            if (r % 2 === 0) {
                ctx.fillStyle = 'rgba(255, 248, 232, 0.22)';
                ctx.fillRect(0, y, w, plankH);
            } else if (r % 3 === 0) {
                ctx.fillStyle = 'rgba(133, 77, 39, 0.05)';
                ctx.fillRect(0, y, w, plankH);
            }
            ctx.strokeStyle = seamColor;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();

            // Staggered vertical plank joints
            const jointX = ((r * 137 + 60) % Math.max(80, Math.floor(w * 0.75))) + w * 0.1;
            ctx.beginPath();
            ctx.moveTo(jointX, y);
            ctx.lineTo(jointX, y + plankH);
            ctx.stroke();
        }
    }

    function renderStaticRoomBackdrop(ctx, roomId, w, h) {
        ctx.save();

        if (roomId === 'bookstore') {
            // Warm mahogany library floorboards + vintage emerald study rug + oak reading desk
            drawWoodPlanks(ctx, w, h, '#e8cfa9', 'rgba(120, 74, 42, 0.24)', 14);
            roundRect(ctx, w * 0.08, h * 0.10, w * 0.84, h * 0.80, 20);
            ctx.fillStyle = 'rgba(20, 83, 45, 0.18)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(180, 83, 9, 0.42)';
            ctx.lineWidth = 3;
            ctx.stroke();
            // Wooden bookshelf edge along top
            ctx.fillStyle = '#a47148';
            ctx.fillRect(0, 0, w, h * 0.10);
            ctx.strokeStyle = 'rgba(67, 36, 18, 0.45)';
            ctx.lineWidth = 2;
            ctx.strokeRect(0, 0, w, h * 0.10);
            // Center leather-inlaid desk blotter
            roundRect(ctx, w * 0.18, h * 0.24, w * 0.64, h * 0.52, 16);
            ctx.fillStyle = 'rgba(254, 243, 199, 0.68)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(120, 53, 15, 0.36)';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.restore();
            return;
        }

        if (roomId === 'florist') {
            // Sunlit terracotta conservatory tiles + botanical potting bench
            ctx.fillStyle = '#fdf4e7';
            ctx.fillRect(0, 0, w, h);
            const tile = Math.max(32, Math.round(w / 10));
            for (let gx = 0, ci = 0; gx < w; gx += tile, ci++) {
                for (let gy = 0, ri = 0; gy < h; gy += tile, ri++) {
                    if ((ci + ri) % 2 === 0) {
                        ctx.fillStyle = 'rgba(251, 207, 232, 0.24)';
                        ctx.fillRect(gx, gy, tile, tile);
                    }
                }
            }
            // Glasshouse window arch rays from top
            const ray = ctx.createLinearGradient(0, 0, 0, h * 0.55);
            ray.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
            ray.addColorStop(1, 'rgba(254, 249, 195, 0)');
            ctx.fillStyle = ray;
            ctx.fillRect(0, 0, w, h * 0.55);
            // Cedar florist workbench
            roundRect(ctx, w * 0.10, h * 0.16, w * 0.80, h * 0.68, 22);
            ctx.fillStyle = 'rgba(236, 253, 245, 0.78)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.38)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
            return;
        }

        if (roomId === 'sushi_bar') {
            // Hinoki cypress counter planks + indigo noren strip + bamboo sushi mat
            drawWoodPlanks(ctx, w, h, '#f6e3be', 'rgba(161, 114, 65, 0.22)', 12);
            // Indigo noren valance along top
            ctx.fillStyle = '#1e3a8a';
            for (let i = 0; i < 4; i++) {
                roundRect(ctx, w * (0.04 + i * 0.24), 0, w * 0.20, h * 0.11, 6);
                ctx.fill();
            }
            // Bamboo makisu mat in center
            roundRect(ctx, w * 0.12, h * 0.18, w * 0.76, h * 0.66, 16);
            ctx.fillStyle = 'rgba(220, 252, 231, 0.45)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(21, 128, 61, 0.38)';
            ctx.lineWidth = 2.6;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(120, 82, 48, 0.16)';
            ctx.lineWidth = 1.2;
            for (let y = h * 0.22; y < h * 0.82; y += 12) {
                ctx.beginPath();
                ctx.moveTo(w * 0.14, y);
                ctx.lineTo(w * 0.86, y);
                ctx.stroke();
            }
            ctx.restore();
            return;
        }

        if (roomId === 'suitcase') {
            // Open hardshell travel suitcase resting on cozy hotel carpet
            ctx.fillStyle = '#dbeafe';
            ctx.fillRect(0, 0, w, h);
            // Suitcase outer hardshell frame
            roundRect(ctx, w * 0.06, h * 0.08, w * 0.88, h * 0.84, 24);
            ctx.fillStyle = '#f97316';
            ctx.fill();
            ctx.strokeStyle = '#9a3412';
            ctx.lineWidth = 3.5;
            ctx.stroke();
            // Inner cream fabric lining
            roundRect(ctx, w * 0.10, h * 0.12, w * 0.80, h * 0.76, 18);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            // Cross elastic packing straps
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.28)';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(w * 0.12, h * 0.14);
            ctx.lineTo(w * 0.88, h * 0.86);
            ctx.moveTo(w * 0.88, h * 0.14);
            ctx.lineTo(w * 0.12, h * 0.86);
            ctx.stroke();
            ctx.restore();
            return;
        }

        if (roomId === 'kitchen') {
            // Warm cream & sage checkerboard kitchen floor tiles
            const tile = Math.max(30, Math.round(w / 10));
            for (let gx = 0, ci = 0; gx < w; gx += tile, ci++) {
                for (let gy = 0, ri = 0; gy < h; gy += tile, ri++) {
                    ctx.fillStyle = (ci + ri) % 2 === 0 ? '#fef9ec' : '#e6f4ea';
                    ctx.fillRect(gx, gy, tile, tile);
                }
            }
            // Kitchen counter strip along top
            ctx.fillStyle = '#e7d5bc';
            ctx.fillRect(0, 0, w, h * 0.14);
            ctx.strokeStyle = 'rgba(120, 82, 48, 0.35)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(0, h * 0.14);
            ctx.lineTo(w, h * 0.14);
            ctx.stroke();

            // Wooden kitchen island / butcher block in center
            roundRect(ctx, w * 0.15 + 5, h * 0.24 + 6, w * 0.70, h * 0.56, 18);
            ctx.fillStyle = 'rgba(92, 58, 34, 0.14)';
            ctx.fill();
            roundRect(ctx, w * 0.15, h * 0.24, w * 0.70, h * 0.56, 18);
            ctx.fillStyle = '#efd2ac';
            ctx.fill();
            ctx.strokeStyle = 'rgba(133, 77, 39, 0.42)';
            ctx.lineWidth = 2.6;
            ctx.stroke();
            // Cutting board detail on island
            roundRect(ctx, w * 0.22, h * 0.32, w * 0.26, h * 0.22, 10);
            ctx.fillStyle = 'rgba(217, 165, 108, 0.55)';
            ctx.fill();
            ctx.restore();
            return;
        }

        if (roomId === 'convenience') {
            // Bright pastel convenience-store floor tiles
            ctx.fillStyle = '#f1f5f9';
            ctx.fillRect(0, 0, w, h);
            const tile = Math.max(34, Math.round(w / 10));
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
            ctx.lineWidth = 1.2;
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
            // Shelf aisle bands (top, middle, bottom)
            const shelfYs = [0.16, 0.46, 0.76];
            for (const sy of shelfYs) {
                roundRect(ctx, w * 0.06, h * sy - 10, w * 0.88, h * 0.18, 12);
                ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(245, 158, 11, 0.36)';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            // Signature mint & coral store welcome stripe at top
            ctx.fillStyle = '#34d399';
            ctx.fillRect(0, 0, w, 6);
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(0, 6, w, 4);
            ctx.restore();
            return;
        }

        if (roomId === 'playroom') {
            // Soft pastel puzzle foam playmat tiles
            const cols = 6;
            const rows = 4;
            const cw = w / cols;
            const ch = h / rows;
            const matColors = ['#fef3c7', '#e0f2fe', '#fce7f3', '#dcfce7'];
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    ctx.fillStyle = matColors[(r * 2 + c) % matColors.length];
                    ctx.fillRect(c * cw, r * ch, cw, ch);
                }
            }
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
            ctx.lineWidth = 1.8;
            for (let c = 1; c < cols; c++) {
                ctx.beginPath();
                ctx.moveTo(c * cw, 0);
                ctx.lineTo(c * cw, h);
                ctx.stroke();
            }
            for (let r = 1; r < rows; r++) {
                ctx.beginPath();
                ctx.moveTo(0, r * ch);
                ctx.lineTo(w, r * ch);
                ctx.stroke();
            }
            // Cozy round star rug in center
            ctx.beginPath();
            ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(244, 114, 182, 0.35)';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 6]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
            return;
        }

        if (roomId === 'camping') {
            // Cozy sunset-warm forest clearing
            const clearing = ctx.createRadialGradient(w * 0.5, h * 0.55, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
            clearing.addColorStop(0, '#d9f99d');
            clearing.addColorStop(0.6, '#86efac');
            clearing.addColorStop(1, '#4ade80');
            ctx.fillStyle = clearing;
            ctx.fillRect(0, 0, w, h);

            // Pine tree canopies in corners
            const pines = [[0.03, 0.06], [0.97, 0.06], [0.03, 0.94], [0.97, 0.94]];
            for (const [px, py] of pines) {
                ctx.fillStyle = 'rgba(21, 128, 61, 0.38)';
                ctx.beginPath();
                ctx.arc(w * px, h * py, Math.min(w, h) * 0.16, 0, Math.PI * 2);
                ctx.fill();
            }

            // Cream canvas glamping ground mat
            roundRect(ctx, w * 0.10, h * 0.12, w * 0.80, h * 0.76, 22);
            ctx.fillStyle = 'rgba(254, 243, 199, 0.74)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(180, 83, 9, 0.38)';
            ctx.lineWidth = 3;
            ctx.stroke();

            // Static stone firepit ring at bottom center (animated glow drawn per-frame)
            ctx.fillStyle = 'rgba(120, 82, 48, 0.35)';
            ctx.beginPath();
            ctx.arc(w * 0.5, h * 0.84, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            return;
        }

        if (roomId === 'poolside') {
            // Warm travertine stone deck pavers with subtle tonal variation
            ctx.fillStyle = '#f2e6d3';
            ctx.fillRect(0, 0, w, h);
            const tile = Math.max(38, Math.round(w / 9));
            for (let gx = 0, ci = 0; gx < w; gx += tile, ci++) {
                for (let gy = 0, ri = 0; gy < h; gy += tile, ri++) {
                    if ((ci + ri) % 3 === 0) {
                        ctx.fillStyle = 'rgba(214, 190, 156, 0.22)';
                        ctx.fillRect(gx + 1, gy + 1, tile - 2, tile - 2);
                    } else if ((ci * 3 + ri) % 5 === 0) {
                        ctx.fillStyle = 'rgba(255, 252, 245, 0.35)';
                        ctx.fillRect(gx + 1, gy + 1, tile - 2, tile - 2);
                    }
                }
            }
            ctx.strokeStyle = 'rgba(139, 114, 88, 0.22)';
            ctx.lineWidth = 1.4;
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

            // Sparkling turquoise swimming pool (bottom-left) with stone coping & water caustics
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0, h * 0.62);
            ctx.lineTo(w * 0.36, h * 0.74);
            ctx.lineTo(w * 0.48, h);
            ctx.lineTo(0, h);
            ctx.closePath();
            const poolGrad = ctx.createLinearGradient(0, h * 0.62, w * 0.45, h);
            poolGrad.addColorStop(0, '#67e8f9');
            poolGrad.addColorStop(0.55, '#22d3ee');
            poolGrad.addColorStop(1, '#0d9488');
            ctx.fillStyle = poolGrad;
            ctx.fill();

            // Pool coping stone edge
            ctx.strokeStyle = '#e7dac6';
            ctx.lineWidth = 12;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(92, 68, 48, 0.38)';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Chrome pool ladder rails peeking into water (animated caustics drawn per-frame)
            ctx.clip();
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(w * 0.26, h * 0.72);
            ctx.lineTo(w * 0.21, h * 0.85);
            ctx.moveTo(w * 0.31, h * 0.74);
            ctx.lineTo(w * 0.26, h * 0.87);
            ctx.stroke();
            ctx.restore();

            // Wooden slatted sun lounger with striped beach towel & pillow
            ctx.save();
            ctx.translate(w * 0.54, h * 0.50);
            ctx.rotate(-0.14);
            // Soft cast shadow
            roundRect(ctx, -w * 0.24 + 5, -h * 0.14 + 7, w * 0.48, h * 0.28, 14);
            ctx.fillStyle = 'rgba(92, 68, 48, 0.18)';
            ctx.fill();
            // Frame
            roundRect(ctx, -w * 0.24, -h * 0.14, w * 0.48, h * 0.28, 14);
            ctx.fillStyle = '#e5be91';
            ctx.fill();
            ctx.strokeStyle = 'rgba(92, 61, 38, 0.55)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            // Wood slats
            ctx.strokeStyle = 'rgba(120, 82, 48, 0.22)';
            ctx.lineWidth = 1.4;
            for (let s = -3; s <= 3; s++) {
                ctx.beginPath();
                ctx.moveTo(s * w * 0.062, -h * 0.13);
                ctx.lineTo(s * w * 0.062, h * 0.13);
                ctx.stroke();
            }
            // Folded beach towel
            roundRect(ctx, -w * 0.18, -h * 0.10, w * 0.34, h * 0.20, 10);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
            ctx.fillRect(-w * 0.18, -h * 0.05, w * 0.34, h * 0.045);
            ctx.fillRect(-w * 0.18, h * 0.02, w * 0.34, h * 0.045);
            // Headrest cushion
            roundRect(ctx, w * 0.13, -h * 0.08, w * 0.075, h * 0.16, 8);
            ctx.fillStyle = '#fde68a';
            ctx.fill();
            ctx.strokeStyle = 'rgba(146, 86, 36, 0.4)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();

            // Big coral & cream striped beach umbrella (top-right) with soft patio shade
            ctx.save();
            ctx.translate(w * 0.90, h * 0.08);
            const ur = Math.min(w, h) * 0.26;
            // Umbrella cast shadow
            ctx.beginPath();
            ctx.arc(-8, 10, ur * 1.02, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(92, 68, 48, 0.13)';
            ctx.fill();
            for (let seg = 0; seg < 10; seg++) {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.arc(0, 0, ur, (seg * Math.PI * 2) / 10, ((seg + 1) * Math.PI * 2) / 10);
                ctx.closePath();
                ctx.fillStyle = seg % 2 === 0 ? '#fef3c7' : '#fb7185';
                ctx.fill();
                ctx.strokeStyle = 'rgba(120, 68, 48, 0.28)';
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(0, 0, ur, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(92, 54, 38, 0.45)';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            // Wooden finial
            ctx.beginPath();
            ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = '#b45309';
            ctx.fill();
            ctx.restore();

            // Potted palm leaves peeking from top-left
            ctx.save();
            ctx.translate(w * 0.04, h * 0.05);
            for (let f = 0; f < 5; f++) {
                ctx.save();
                ctx.rotate(-0.3 + f * 0.36);
                ctx.fillStyle = f % 2 === 0 ? 'rgba(34, 197, 94, 0.42)' : 'rgba(22, 163, 74, 0.34)';
                ctx.beginPath();
                ctx.ellipse(22, 0, 24, 7, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
            ctx.restore();

            ctx.restore();
            return;
        }

        if (roomId === 'bedroom') {
            // Warm birch floorboards with staggered seams
            drawWoodPlanks(ctx, w, h, '#f3e3c9', 'rgba(156, 118, 80, 0.22)', 14);

            // Diagonal sunlit window beams (top-left) with subtle windowpane muntin shadow
            ctx.save();
            const sunGrad = ctx.createLinearGradient(0, 0, w * 0.72, h * 0.62);
            sunGrad.addColorStop(0, 'rgba(255, 252, 235, 0.72)');
            sunGrad.addColorStop(0.6, 'rgba(255, 251, 235, 0.25)');
            sunGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
            ctx.fillStyle = sunGrad;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(w * 0.48, 0);
            ctx.lineTo(w * 0.78, h * 0.58);
            ctx.lineTo(0, h * 0.46);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Cozy woven mint & cream bedroom rug with fringe tassels
            const rx = w * 0.13;
            const ry = h * 0.18;
            const rw = w * 0.72;
            const rh = h * 0.62;
            // Fringe ticks on left & right
            ctx.strokeStyle = 'rgba(255, 251, 235, 0.75)';
            ctx.lineWidth = 2;
            for (let fy = ry + 14; fy < ry + rh - 10; fy += 10) {
                ctx.beginPath();
                ctx.moveTo(rx - 7, fy);
                ctx.lineTo(rx, fy);
                ctx.moveTo(rx + rw, fy);
                ctx.lineTo(rx + rw + 7, fy);
                ctx.stroke();
            }
            roundRect(ctx, rx, ry, rw, rh, 22);
            ctx.fillStyle = 'rgba(167, 243, 208, 0.42)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
            ctx.lineWidth = 2.6;
            ctx.stroke();
            roundRect(ctx, rx + 9, ry + 9, rw - 18, rh - 18, 16);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([7, 5]);
            ctx.stroke();
            ctx.setLineDash([]);

            // Cozy quilted bed corner + plush pillows (bottom-right)
            ctx.save();
            roundRect(ctx, w * 0.68 + 4, h * 0.70 + 4, w * 0.36, h * 0.34, 16);
            ctx.fillStyle = 'rgba(59, 42, 34, 0.14)';
            ctx.fill();
            roundRect(ctx, w * 0.68, h * 0.70, w * 0.36, h * 0.34, 16);
            ctx.fillStyle = '#bfdbfe';
            ctx.fill();
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.42)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            // Folded quilt band
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.fillRect(w * 0.69, h * 0.85, w * 0.34, h * 0.05);
            // Plush pillow
            roundRect(ctx, w * 0.74, h * 0.74, w * 0.18, h * 0.12, 10);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();

            // Wooden nightstand corner + warm glowing lamp (top-right)
            ctx.save();
            roundRect(ctx, w * 0.82, -h * 0.02, w * 0.20, h * 0.19, 10);
            ctx.fillStyle = '#d4a373';
            ctx.fill();
            ctx.strokeStyle = 'rgba(92, 58, 34, 0.42)';
            ctx.lineWidth = 2;
            ctx.stroke();
            const lampGlow = ctx.createRadialGradient(w * 0.90, h * 0.08, 4, w * 0.90, h * 0.08, 40);
            lampGlow.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
            lampGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = lampGlow;
            ctx.beginPath();
            ctx.arc(w * 0.90, h * 0.08, 40, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore();
            return;
        }

        if (roomId === 'picnic') {
            // Sunlit pastel meadow with dappled warmth
            const grassGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.1, w * 0.5, h * 0.5, w * 0.72);
            grassGrad.addColorStop(0, '#bef264');
            grassGrad.addColorStop(1, '#86efac');
            ctx.fillStyle = grassGrad;
            ctx.fillRect(0, 0, w, h);

            // Grass tufts & wildflowers
            ctx.strokeStyle = 'rgba(22, 163, 74, 0.34)';
            ctx.lineWidth = 2;
            for (let i = 0; i < 28; i++) {
                const gx = ((i * 97 + 13) % 100) / 100 * w;
                const gy = ((i * 53 + 7) % 100) / 100 * h;
                ctx.beginPath();
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx - 3.5, gy - 8);
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx + 3.5, gy - 7);
                ctx.stroke();
            }
            const flowers = [
                [0.04, 0.18, '#ffffff'], [0.95, 0.22, '#fbcfe8'],
                [0.05, 0.80, '#fde68a'], [0.94, 0.76, '#ffffff'],
                [0.14, 0.04, '#ffffff'], [0.84, 0.95, '#fbcfe8']
            ];
            for (const [fx, fy, petal] of flowers) {
                const px = w * fx;
                const py = h * fy;
                ctx.fillStyle = petal;
                for (let p = 0; p < 5; p++) {
                    const a = (p * Math.PI * 2) / 5;
                    ctx.beginPath();
                    ctx.arc(px + Math.cos(a) * 4, py + Math.sin(a) * 4, 2.8, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.fillStyle = '#facc15';
                ctx.beginPath();
                ctx.arc(px, py, 2.4, 0, Math.PI * 2);
                ctx.fill();
            }

            // Gingham picnic blanket with soft grass shadow & stitched hem
            const bx = w * 0.08;
            const by = h * 0.09;
            const bw = w * 0.84;
            const bh = h * 0.82;
            roundRect(ctx, bx + 5, by + 6, bw, bh, 18);
            ctx.fillStyle = 'rgba(21, 128, 61, 0.18)';
            ctx.fill();

            ctx.save();
            roundRect(ctx, bx, by, bw, bh, 18);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            ctx.clip();

            const cell = Math.max(24, Math.round(bw / 11));
            ctx.fillStyle = 'rgba(251, 146, 60, 0.20)';
            for (let x = bx; x < bx + bw; x += cell * 2) {
                ctx.fillRect(x, by, cell, bh);
            }
            for (let y = by; y < by + bh; y += cell * 2) {
                ctx.fillRect(bx, y, bw, cell);
            }
            // Deeper intersections
            ctx.fillStyle = 'rgba(234, 88, 12, 0.10)';
            for (let x = bx; x < bx + bw; x += cell * 2) {
                for (let y = by; y < by + bh; y += cell * 2) {
                    ctx.fillRect(x, y, cell, cell);
                }
            }
            ctx.restore();

            roundRect(ctx, bx, by, bw, bh, 18);
            ctx.strokeStyle = 'rgba(194, 65, 12, 0.42)';
            ctx.lineWidth = 3;
            ctx.stroke();

            // Woven rattan picnic basket corner (top-left)
            ctx.save();
            roundRect(ctx, w * 0.03, h * 0.03, w * 0.16, h * 0.13, 10);
            ctx.fillStyle = '#d4a373';
            ctx.fill();
            ctx.strokeStyle = 'rgba(92, 58, 34, 0.5)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();

            ctx.restore();
            return;
        }

        // Default: Living Room (warm honey oak + plush sofa + winter window + patterned holiday rug + coffee table + glowing Christmas tree)
        drawWoodPlanks(ctx, w, h, '#f4dfc0', 'rgba(146, 98, 56, 0.20)', 14);

        // Plush cream-gold sofa corner with cushion & armrest (top-left)
        ctx.save();
        roundRect(ctx, -w * 0.04, -h * 0.04, w * 0.40, h * 0.24, 18);
        ctx.fillStyle = '#fde68a';
        ctx.fill();
        ctx.strokeStyle = 'rgba(146, 86, 36, 0.42)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Red festive throw pillow on sofa
        ctx.save();
        ctx.translate(w * 0.24, h * 0.10);
        ctx.rotate(0.18);
        roundRect(ctx, -18, -14, 36, 28, 7);
        ctx.fillStyle = '#f87171';
        ctx.fill();
        ctx.strokeStyle = 'rgba(127, 29, 29, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
        ctx.restore();

        // Woven holiday rug with inner border & soft fringe
        const rgX = w * 0.10;
        const rgY = h * 0.15;
        const rgW = w * 0.80;
        const rgH = h * 0.70;
        roundRect(ctx, rgX, rgY, rgW, rgH, 22);
        ctx.fillStyle = 'rgba(254, 215, 170, 0.62)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(194, 65, 12, 0.32)';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        roundRect(ctx, rgX + 10, rgY + 10, rgW - 20, rgH - 20, 15);
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.24)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Low oak coffee table with bevelled edge, cast shadow & checkered runner
        const tbX = w * 0.24;
        const tbY = h * 0.30;
        const tbW = w * 0.52;
        const tbH = h * 0.36;
        roundRect(ctx, tbX + 5, tbY + 6, tbW, tbH, 16);
        ctx.fillStyle = 'rgba(92, 58, 34, 0.14)';
        ctx.fill();
        roundRect(ctx, tbX, tbY, tbW, tbH, 16);
        ctx.fillStyle = 'rgba(222, 178, 130, 0.62)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 68, 32, 0.42)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Table runner
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fillRect(tbX + tbW * 0.36, tbY + 2, tbW * 0.28, tbH - 4);

        // Lush Christmas tree corner with garland & twinkling fairy lights (top-right)
        const tr = Math.min(w, h) * 0.19;
        ctx.save();
        ctx.fillStyle = 'rgba(22, 163, 74, 0.48)';
        ctx.beginPath();
        ctx.arc(w * 0.94, h * 0.08, tr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(34, 197, 94, 0.45)';
        ctx.beginPath();
        ctx.arc(w * 0.90, h * 0.12, tr * 0.72, 0, Math.PI * 2);
        ctx.fill();
        // Tinsel arc
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(w * 0.94, h * 0.08, tr * 0.68, Math.PI * 0.55, Math.PI * 1.12);
        ctx.stroke();

        ctx.restore();
        ctx.restore();
    }

    function drawRoomDynamicOverlay(ctx, roomId, w, h, now = 0) {
        if (roomId === 'camping') {
            ctx.save();
            const glow = 0.45 + Math.sin(now * 0.006) * 0.15;
            const fireGrad = ctx.createRadialGradient(w * 0.5, h * 0.84, 4, w * 0.5, h * 0.84, 52);
            fireGrad.addColorStop(0, `rgba(251, 146, 60, ${glow})`);
            fireGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
            ctx.fillStyle = fireGrad;
            ctx.beginPath();
            ctx.arc(w * 0.5, h * 0.84, 52, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            return;
        }
        if (roomId === 'poolside') {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0, h * 0.62);
            ctx.lineTo(w * 0.36, h * 0.74);
            ctx.lineTo(w * 0.48, h);
            ctx.lineTo(0, h);
            ctx.closePath();
            ctx.clip();
            const waveShift = Math.sin(now * 0.0024) * 5;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
            ctx.lineWidth = 2.6;
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.arc(w * (0.06 + i * 0.095) + waveShift, h * (0.82 + (i % 2) * 0.07), 18, 0.25, 1.9);
                ctx.stroke();
            }
            ctx.restore();
            return;
        }
        if (roomId === 'living_room') {
            const twinkle = 0.62 + Math.sin(now * 0.005) * 0.38;
            const ornaments = [
                { x: w * 0.84, y: h * 0.07, col: '#ef4444' },
                { x: w * 0.90, y: h * 0.17, col: '#facc15' },
                { x: w * 0.95, y: h * 0.04, col: '#38bdf8' },
                { x: w * 0.87, y: h * 0.13, col: '#f472b6' }
            ];
            ctx.save();
            for (const o of ornaments) {
                ctx.globalAlpha = twinkle;
                ctx.fillStyle = o.col;
                ctx.beginPath();
                ctx.arc(o.x, o.y, 4.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(o.x - 1.4, o.y - 1.4, 1.5, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }

    function drawRoomBackground(ctx, roomId, w, h, now = 0) {
        const roomImg = getRoomRaster(roomId);
        if (roomImg) {
            const key = `raster:${roomId}:${Math.round(w)}x${Math.round(h)}`;
            if (typeof document !== 'undefined' && w > 0 && h > 0) {
                if (backdropCache.key !== key || !backdropCache.canvas) {
                    const off = backdropCache.canvas || document.createElement('canvas');
                    off.width = Math.max(1, Math.round(w));
                    off.height = Math.max(1, Math.round(h));
                    const offCtx = off.getContext('2d');
                    offCtx.clearRect(0, 0, off.width, off.height);
                    drawImageCover(offCtx, roomImg, off.width, off.height);
                    backdropCache.key = key;
                    backdropCache.canvas = off;
                }
                ctx.drawImage(backdropCache.canvas, 0, 0, w, h);
            } else {
                drawImageCover(ctx, roomImg, w, h);
            }
            return;
        }

        const key = `${roomId}:${Math.round(w)}x${Math.round(h)}`;
        if (typeof document !== 'undefined' && w > 0 && h > 0) {
            if (backdropCache.key !== key || !backdropCache.canvas) {
                const off = backdropCache.canvas || document.createElement('canvas');
                off.width = Math.max(1, Math.round(w));
                off.height = Math.max(1, Math.round(h));
                const offCtx = off.getContext('2d');
                offCtx.clearRect(0, 0, off.width, off.height);
                renderStaticRoomBackdrop(offCtx, roomId, off.width, off.height);
                backdropCache.key = key;
                backdropCache.canvas = off;
            }
            ctx.drawImage(backdropCache.canvas, 0, 0, w, h);
        } else {
            renderStaticRoomBackdrop(ctx, roomId, w, h);
        }
        drawRoomDynamicOverlay(ctx, roomId, w, h, now);
    }

    function drawCategoryGlyph(ctx, categoryId, variant, r) {
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.8, r * 0.095);

        switch (categoryId) {
            case 'snow_globe': {
                const baseColors = ['#b45309', '#be123c', '#1d4ed8'];
                // Pedestal base with bevel + gold plaque
                roundRect(ctx, -r * 0.56, r * 0.34, r * 1.12, r * 0.44, r * 0.14);
                ctx.fillStyle = baseColors[variant % 3];
                ctx.fill();
                ctx.fillStyle = 'rgba(0,0,0,0.16)';
                ctx.fillRect(-r * 0.52, r * 0.58, r * 1.04, r * 0.18);
                ctx.stroke();
                roundRect(ctx, -r * 0.22, r * 0.45, r * 0.44, r * 0.18, r * 0.06);
                ctx.fillStyle = '#fde047';
                ctx.fill();

                // Glass dome
                ctx.beginPath();
                ctx.arc(0, -r * 0.08, r * 0.68, 0, Math.PI * 2);
                const grad = ctx.createRadialGradient(-r * 0.24, -r * 0.32, r * 0.06, 0, 0, r * 0.72);
                grad.addColorStop(0, '#f0f9ff');
                grad.addColorStop(0.55, '#bae6fd');
                grad.addColorStop(1, '#38bdf8');
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.stroke();

                // Snowy ground inside
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.ellipse(0, r * 0.26, r * 0.48, r * 0.14, 0, 0, Math.PI * 2);
                ctx.fill();

                // Cozy mini pine tree or tiny cottage inside
                if (variant % 2 === 0) {
                    ctx.fillStyle = '#16a34a';
                    ctx.beginPath();
                    ctx.moveTo(0, -r * 0.46);
                    ctx.lineTo(r * 0.28, r * 0.20);
                    ctx.lineTo(-r * 0.28, r * 0.20);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = '#facc15';
                    ctx.beginPath();
                    ctx.arc(0, -r * 0.46, r * 0.09, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    roundRect(ctx, -r * 0.22, -r * 0.08, r * 0.44, r * 0.30, r * 0.05);
                    ctx.fillStyle = '#fef3c7';
                    ctx.fill();
                    ctx.fillStyle = '#ef4444';
                    ctx.beginPath();
                    ctx.moveTo(-r * 0.28, -r * 0.06);
                    ctx.lineTo(0, -r * 0.34);
                    ctx.lineTo(r * 0.28, -r * 0.06);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = '#facc15';
                    ctx.fillRect(-r * 0.07, 0, r * 0.14, r * 0.14);
                }

                // Curved glass specular arc + snow dots
                drawSpecularPill(ctx, -r * 0.28, -r * 0.32, r * 0.16, r * 0.08, -0.65, 0.82);
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(r * 0.26, -r * 0.22, r * 0.055, 0, Math.PI * 2);
                ctx.arc(-r * 0.18, 0, r * 0.045, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'stocking': {
                const bodyColors = ['#ef4444', '#16a34a', '#e11d48'];
                const toeColors = ['#fef3c7', '#fde047', '#fbcfe8'];
                // Hanging loop
                ctx.beginPath();
                ctx.arc(-r * 0.34, -r * 0.74, r * 0.13, Math.PI * 0.6, Math.PI * 2.1);
                ctx.stroke();
                // Sock silhouette
                ctx.fillStyle = bodyColors[variant % 3];
                ctx.beginPath();
                ctx.moveTo(-r * 0.32, -r * 0.62);
                ctx.lineTo(r * 0.30, -r * 0.62);
                ctx.lineTo(r * 0.30, r * 0.14);
                ctx.quadraticCurveTo(r * 0.72, r * 0.30, r * 0.58, r * 0.68);
                ctx.quadraticCurveTo(r * 0.12, r * 0.88, -r * 0.34, r * 0.62);
                ctx.quadraticCurveTo(-r * 0.46, r * 0.34, -r * 0.32, r * 0.08);
                ctx.closePath();
                ctx.fill();
                // Toe & heel patch
                ctx.save();
                ctx.clip();
                ctx.fillStyle = toeColors[variant % 3];
                ctx.beginPath();
                ctx.arc(r * 0.52, r * 0.56, r * 0.26, 0, Math.PI * 2);
                ctx.arc(-r * 0.34, r * 0.38, r * 0.22, 0, Math.PI * 2);
                ctx.fill();
                // Decorative stripe
                ctx.fillStyle = 'rgba(255,255,255,0.35)';
                ctx.fillRect(-r * 0.4, -r * 0.18, r * 0.8, r * 0.14);
                ctx.restore();
                ctx.stroke();

                // Fluffy scalloped white cuff
                roundRect(ctx, -r * 0.42, -r * 0.76, r * 0.84, r * 0.30, r * 0.14);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.14, -r * 0.65, r * 0.16, r * 0.05, 0, 0.7);
                break;
            }
            case 'gift_box': {
                const boxColors = ['#f43f5e', '#38bdf8', '#a855f7'];
                const ribbonColors = ['#fde047', '#fb7185', '#34d399'];
                // Main box
                roundRect(ctx, -r * 0.62, -r * 0.24, r * 1.24, r * 0.94, r * 0.12);
                ctx.fillStyle = boxColors[variant % 3];
                ctx.fill();
                // Bottom cel shadow
                ctx.fillStyle = 'rgba(0,0,0,0.12)';
                ctx.fillRect(-r * 0.60, r * 0.46, r * 1.20, r * 0.22);
                ctx.stroke();
                // Overhanging lid
                roundRect(ctx, -r * 0.68, -r * 0.44, r * 1.36, r * 0.28, r * 0.10);
                ctx.fillStyle = boxColors[variant % 3];
                ctx.fill();
                ctx.stroke();
                // Ribbon vertical & horizontal
                ctx.fillStyle = ribbonColors[variant % 3];
                ctx.fillRect(-r * 0.14, -r * 0.44, r * 0.28, r * 1.14);
                ctx.strokeRect(-r * 0.14, -r * 0.44, r * 0.28, r * 1.14);
                // Satin bow loops
                ctx.beginPath();
                ctx.ellipse(-r * 0.25, -r * 0.58, r * 0.26, r * 0.15, -0.35, 0, Math.PI * 2);
                ctx.ellipse(r * 0.25, -r * 0.58, r * 0.26, r * 0.15, 0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, -r * 0.50, r * 0.11, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.36, -r * 0.34, r * 0.16, r * 0.05, 0, 0.55);
                break;
            }
            case 'teddy': {
                const furColors = ['#d99b66', '#c68642', '#eab676'];
                const fur = furColors[variant % 3];
                ctx.fillStyle = fur;
                // Ears with inner pink
                for (const sx of [-1, 1]) {
                    ctx.beginPath();
                    ctx.arc(sx * r * 0.42, -r * 0.50, r * 0.22, 0, Math.PI * 2);
                    ctx.fillStyle = fur;
                    ctx.fill();
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.arc(sx * r * 0.42, -r * 0.50, r * 0.11, 0, Math.PI * 2);
                    ctx.fillStyle = '#fbcfe8';
                    ctx.fill();
                }
                // Body + belly patch
                ctx.fillStyle = fur;
                ctx.beginPath();
                ctx.ellipse(0, r * 0.36, r * 0.48, r * 0.42, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fef3c7';
                ctx.beginPath();
                ctx.ellipse(0, r * 0.40, r * 0.26, r * 0.24, 0, 0, Math.PI * 2);
                ctx.fill();
                // Head
                ctx.fillStyle = fur;
                ctx.beginPath();
                ctx.arc(0, -r * 0.18, r * 0.48, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Snout & rosy cheeks
                ctx.fillStyle = '#fef3c7';
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.06, r * 0.23, r * 0.16, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(244, 114, 182, 0.48)';
                ctx.beginPath();
                ctx.arc(-r * 0.28, -r * 0.10, r * 0.09, 0, Math.PI * 2);
                ctx.arc(r * 0.28, -r * 0.10, r * 0.09, 0, Math.PI * 2);
                ctx.fill();
                // Eyes with catchlights & nose
                ctx.fillStyle = INK;
                ctx.beginPath();
                ctx.arc(-r * 0.17, -r * 0.25, r * 0.065, 0, Math.PI * 2);
                ctx.arc(r * 0.17, -r * 0.25, r * 0.065, 0, Math.PI * 2);
                ctx.arc(0, -r * 0.11, r * 0.075, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(-r * 0.19, -r * 0.27, r * 0.024, 0, Math.PI * 2);
                ctx.arc(r * 0.15, -r * 0.27, r * 0.024, 0, Math.PI * 2);
                ctx.fill();
                // Red bowtie
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.ellipse(-r * 0.15, r * 0.18, r * 0.15, r * 0.10, 0.2, 0, Math.PI * 2);
                ctx.ellipse(r * 0.15, r * 0.18, r * 0.15, r * 0.10, -0.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'mug': {
                const cupColors = ['#ef4444', '#f59e0b', '#38bdf8'];
                // Handle
                ctx.beginPath();
                ctx.arc(r * 0.50, r * 0.08, r * 0.26, -Math.PI * 0.5, Math.PI * 0.5);
                ctx.lineWidth = Math.max(3.2, r * 0.16);
                ctx.stroke();
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                // Cup body with cel-shading
                roundRect(ctx, -r * 0.54, -r * 0.36, r * 1.02, r * 1.04, r * 0.20);
                ctx.fillStyle = cupColors[variant % 3];
                ctx.fill();
                ctx.save();
                ctx.clip();
                ctx.fillStyle = 'rgba(0,0,0,0.14)';
                ctx.fillRect(r * 0.18, -r * 0.36, r * 0.36, r * 1.04);
                ctx.restore();
                ctx.stroke();
                // Hot cocoa top + marshmallows
                ctx.fillStyle = '#78350f';
                ctx.beginPath();
                ctx.ellipse(-r * 0.03, -r * 0.32, r * 0.44, r * 0.14, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fffbeb';
                ctx.beginPath();
                ctx.arc(-r * 0.15, -r * 0.34, r * 0.10, 0, Math.PI * 2);
                ctx.arc(r * 0.12, -r * 0.31, r * 0.09, 0, Math.PI * 2);
                ctx.fill();
                // Heart motif + ceramic shine
                ctx.fillStyle = '#fffbeb';
                ctx.beginPath();
                ctx.arc(-r * 0.04, r * 0.18, r * 0.14, 0, Math.PI * 2);
                ctx.fill();
                drawSpecularPill(ctx, -r * 0.32, r * 0.06, r * 0.07, r * 0.22, 0, 0.55);
                break;
            }
            case 'yarn': {
                const yarnColors = ['#ec4899', '#a855f7', '#fb923c'];
                // Tiny wooden knitting needle sticking through
                ctx.strokeStyle = '#92400e';
                ctx.lineWidth = Math.max(2.6, r * 0.12);
                ctx.beginPath();
                ctx.moveTo(-r * 0.72, -r * 0.56);
                ctx.lineTo(r * 0.72, r * 0.56);
                ctx.stroke();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.8, r * 0.095);

                ctx.fillStyle = yarnColors[variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Yarn wrap texture
                ctx.strokeStyle = 'rgba(255,255,255,0.6)';
                ctx.lineWidth = Math.max(1.5, r * 0.08);
                ctx.beginPath();
                ctx.arc(-r * 0.18, -r * 0.10, r * 0.45, -0.7, 1.4);
                ctx.moveTo(-r * 0.44, r * 0.24);
                ctx.quadraticCurveTo(0, -r * 0.05, r * 0.46, -r * 0.22);
                ctx.moveTo(-r * 0.28, -r * 0.44);
                ctx.quadraticCurveTo(r * 0.10, r * 0.04, r * 0.24, r * 0.48);
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.24, -r * 0.26, r * 0.14, r * 0.07, -0.5, 0.45);
                break;
            }
            case 'swim_ring': {
                const base = ['#f87171', '#22c55e', '#f472b6'][variant % 3];
                const stripe = ['#ffffff', '#ef4444', '#fde047'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.fillStyle = base;
                ctx.fill();
                ctx.stroke();
                // Stripes or watermelon inner rind
                if (variant % 3 === 1) {
                    ctx.beginPath();
                    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
                    ctx.fillStyle = '#fef3c7';
                    ctx.fill();
                    ctx.beginPath();
                    ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
                    ctx.fillStyle = '#ef4444';
                    ctx.fill();
                } else {
                    ctx.fillStyle = stripe;
                    for (let k = 0; k < 4; k++) {
                        ctx.beginPath();
                        ctx.moveTo(0, 0);
                        ctx.arc(0, 0, r * 0.76, k * Math.PI * 0.5 - 0.22, k * Math.PI * 0.5 + 0.22);
                        ctx.closePath();
                        ctx.fill();
                    }
                }
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
                ctx.stroke();
                // Inner cutout
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.33, 0, Math.PI * 2);
                ctx.fillStyle = '#f2e6d3';
                ctx.fill();
                ctx.stroke();
                // Glossy vinyl arc highlight
                drawSpecularPill(ctx, -r * 0.38, -r * 0.36, r * 0.22, r * 0.08, -0.75, 0.72);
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
                // Waistband + cute drawstring bow
                ctx.fillStyle = 'rgba(255,255,255,0.32)';
                ctx.fillRect(-r * 0.60, -r * 0.48, r * 1.20, r * 0.16);
                ctx.strokeStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-r * 0.12, -r * 0.36);
                ctx.lineTo(-r * 0.22, -r * 0.10);
                ctx.moveTo(r * 0.12, -r * 0.36);
                ctx.lineTo(r * 0.22, -r * 0.10);
                ctx.stroke();
                break;
            }
            case 'goggles': {
                const frameColors = ['#a855f7', '#0ea5e9', '#10b981'];
                ctx.strokeStyle = INK;
                ctx.fillStyle = frameColors[variant % 3];
                // Strap arc
                ctx.beginPath();
                ctx.arc(0, -r * 0.05, r * 0.66, Math.PI * 1.05, Math.PI * 1.95);
                ctx.lineWidth = Math.max(2.6, r * 0.12);
                ctx.stroke();
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                // Nose bridge
                ctx.fillRect(-r * 0.14, -r * 0.04, r * 0.28, r * 0.12);
                // Left & right frames
                roundRect(ctx, -r * 0.76, -r * 0.22, r * 0.66, r * 0.50, r * 0.24);
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, r * 0.10, -r * 0.22, r * 0.66, r * 0.50, r * 0.24);
                ctx.fill();
                ctx.stroke();
                // Reflective teal lenses + diagonal glare
                ctx.fillStyle = '#bae6fd';
                roundRect(ctx, -r * 0.66, -r * 0.12, r * 0.46, r * 0.30, r * 0.15);
                ctx.fill();
                roundRect(ctx, r * 0.20, -r * 0.12, r * 0.46, r * 0.30, r * 0.15);
                ctx.fill();
                drawSpecularPill(ctx, -r * 0.50, -r * 0.02, r * 0.11, r * 0.045, -0.5, 0.85);
                drawSpecularPill(ctx, r * 0.36, -r * 0.02, r * 0.11, r * 0.045, -0.5, 0.85);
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
                ctx.beginPath();
                ctx.ellipse(-r * 0.46, 0, r * 0.36, r * 0.78, 0.12, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = c2;
                ctx.beginPath();
                ctx.ellipse(r * 0.46, 0, r * 0.36, r * 0.78, -0.12, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.70, 0, Math.PI * 2);
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(0, -r * 0.14, r * 0.14, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.28, -r * 0.34, r * 0.16, r * 0.07, -0.6, 0.75);
                break;
            }
            case 'fruit': {
                if (variant % 3 === 0) {
                    // Pineapple with leafy crown & crosshatch
                    ctx.fillStyle = '#16a34a';
                    for (const ang of [-0.38, 0, 0.38]) {
                        ctx.save();
                        ctx.translate(0, -r * 0.36);
                        ctx.rotate(ang);
                        ctx.beginPath();
                        ctx.moveTo(0, -r * 0.42);
                        ctx.lineTo(r * 0.16, 0);
                        ctx.lineTo(-r * 0.16, 0);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                        ctx.restore();
                    }
                    ctx.fillStyle = '#facc15';
                    ctx.beginPath();
                    ctx.ellipse(0, r * 0.14, r * 0.46, r * 0.56, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    drawSpecularPill(ctx, -r * 0.16, -r * 0.08, r * 0.11, r * 0.18, -0.25, 0.45);
                } else if (variant % 3 === 1) {
                    // Dragon fruit
                    ctx.fillStyle = '#ec4899';
                    ctx.beginPath();
                    ctx.ellipse(0, r * 0.04, r * 0.54, r * 0.64, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.ellipse(0, r * 0.04, r * 0.35, r * 0.45, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = INK;
                    for (const [sx, sy] of [[-0.14, -0.14], [0.14, -0.10], [0, 0.04], [-0.12, 0.20], [0.14, 0.18]]) {
                        ctx.beginPath();
                        ctx.arc(sx * r, sy * r, r * 0.04, 0, Math.PI * 2);
                        ctx.fill();
                    }
                } else {
                    // Glossy orange with green leaf
                    ctx.fillStyle = '#f97316';
                    ctx.beginPath();
                    ctx.arc(0, r * 0.08, r * 0.58, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#22c55e';
                    ctx.beginPath();
                    ctx.ellipse(r * 0.18, -r * 0.50, r * 0.24, r * 0.12, -0.4, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    drawSpecularPill(ctx, -r * 0.22, -r * 0.14, r * 0.15, r * 0.08, -0.5, 0.65);
                }
                break;
            }
            case 'cold_drink':
            case 'juice': {
                const col = categoryId === 'juice'
                    ? ['#fb923c', '#facc15', '#f43f5e'][variant % 3]
                    : ['#38bdf8', '#4ade80', '#fb7185'][variant % 3];
                // Striped bendy straw
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = Math.max(2.4, r * 0.12);
                ctx.beginPath();
                ctx.moveTo(r * 0.08, -r * 0.32);
                ctx.lineTo(r * 0.26, -r * 0.78);
                ctx.lineTo(r * 0.46, -r * 0.74);
                ctx.stroke();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                // Cup body
                roundRect(ctx, -r * 0.40, -r * 0.42, r * 0.80, r * 1.12, r * 0.18);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Label band + glossy edge
                ctx.fillStyle = '#fffbeb';
                ctx.fillRect(-r * 0.38, -r * 0.08, r * 0.76, r * 0.34);
                drawSpecularPill(ctx, -r * 0.22, -r * 0.18, r * 0.06, r * 0.22, 0, 0.6);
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
                drawSpecularPill(ctx, -r * 0.22, r * 0.12, r * 0.06, r * 0.28, 0, 0.62);
                break;
            }
            case 'glove': {
                const col = ['#f97316', '#60a5fa', '#facc15'][variant % 3];
                ctx.fillStyle = col;
                roundRect(ctx, -r * 0.46, -r * 0.56, r * 0.84, r * 1.18, r * 0.34);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(r * 0.46, r * 0.02, r * 0.26, r * 0.16, -0.45, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.48, r * 0.38, r * 0.88, r * 0.28, r * 0.10);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.20, -r * 0.26, r * 0.10, r * 0.18, -0.2, 0.45);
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
                    ctx.fillStyle = INK;
                    ctx.beginPath();
                    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.moveTo(-r * 0.66, 0);
                    ctx.lineTo(r * 0.66, 0);
                    ctx.moveTo(0, -r * 0.66);
                    ctx.lineTo(0, r * 0.66);
                    ctx.stroke();
                }
                drawSpecularPill(ctx, -r * 0.24, -r * 0.28, r * 0.16, r * 0.08, -0.5, 0.62);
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
                ctx.beginPath();
                ctx.ellipse(r * 0.26, r * 0.10, r * 0.52, r * 0.18, 0.1, 0, Math.PI * 2);
                ctx.fillStyle = '#1e293b';
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.22, -r * 0.22, r * 0.14, r * 0.07, -0.4, 0.55);
                break;
            }
            case 'bunny': {
                const col = ['#ffffff', '#fbcfe8', '#fef3c7'][variant % 3];
                ctx.fillStyle = col;
                for (const sx of [-1, 1]) {
                    ctx.beginPath();
                    ctx.ellipse(sx * r * 0.24, -r * 0.54, r * 0.15, r * 0.36, sx * 0.15, 0, Math.PI * 2);
                    ctx.fillStyle = col;
                    ctx.fill();
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.ellipse(sx * r * 0.24, -r * 0.52, r * 0.07, r * 0.22, sx * 0.15, 0, Math.PI * 2);
                    ctx.fillStyle = '#f9a8d4';
                    ctx.fill();
                }
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(0, r * 0.08, r * 0.50, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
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
                ctx.beginPath();
                ctx.arc(0, -r * 0.30, r * 0.30, Math.PI, 0);
                ctx.lineWidth = Math.max(2.6, r * 0.12);
                ctx.stroke();
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                roundRect(ctx, -r * 0.64, -r * 0.26, r * 1.28, r * 0.90, r * 0.18);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fde047';
                roundRect(ctx, -r * 0.16, r * 0.02, r * 0.32, r * 0.20, r * 0.06);
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.36, -r * 0.08, r * 0.14, r * 0.06, 0, 0.4);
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
                // Laces
                ctx.strokeStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-r * 0.08, -r * 0.14);
                ctx.lineTo(r * 0.10, -r * 0.14);
                ctx.moveTo(0, 0);
                ctx.lineTo(r * 0.18, 0);
                ctx.stroke();
                ctx.strokeStyle = INK;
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
                roundRect(ctx, -r * 0.54, -r * 0.34, r * 0.56, r * 0.68, r * 0.10);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                roundRect(ctx, r * 0.10, -r * 0.34, r * 0.44, r * 0.30, r * 0.08);
                ctx.fillStyle = '#4ade80';
                ctx.fill();
                roundRect(ctx, r * 0.10, r * 0.04, r * 0.44, r * 0.30, r * 0.08);
                ctx.fillStyle = '#facc15';
                ctx.fill();
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(-r * 0.26, 0, r * 0.11, 0, Math.PI * 2);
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
                drawSpecularPill(ctx, -r * 0.26, -r * 0.34, r * 0.08, r * 0.22, 0, 0.5);
                break;
            }
            case 'tableware': {
                const col = ['#f8fafc', '#fef3c7', '#e0f2fe'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(59,42,34,0.35)';
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.26, -r * 0.26, r * 0.14, r * 0.06, -0.6, 0.7);
                break;
            }
            case 'thermos': {
                const col = ['#f472b6', '#38bdf8', '#a3e635'][variant % 3];
                roundRect(ctx, -r * 0.26, -r * 0.76, r * 0.52, r * 0.26, r * 0.08);
                ctx.fillStyle = '#475569';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.36, -r * 0.50, r * 0.72, r * 1.24, r * 0.16);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.18, r * 0.04, r * 0.06, r * 0.34, 0, 0.65);
                break;
            }
            case 'fruit_slice': {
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
                ctx.strokeStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.56);
                ctx.lineTo(0, r * 0.62);
                ctx.stroke();
                break;
            }
            case 'frying_pan': {
                const col = ['#334155', '#475569', '#1e293b'][variant % 3];
                // Handle
                roundRect(ctx, r * 0.30, -r * 0.12, r * 0.56, r * 0.22, r * 0.08);
                ctx.fillStyle = '#b45309';
                ctx.fill();
                ctx.stroke();
                // Pan body
                ctx.beginPath();
                ctx.arc(-r * 0.14, 0, r * 0.56, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Sunny-side up egg inside!
                ctx.beginPath();
                ctx.ellipse(-r * 0.14, 0, r * 0.34, r * 0.28, 0.2, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(-r * 0.12, 0, r * 0.15, 0, Math.PI * 2);
                ctx.fillStyle = '#facc15';
                ctx.fill();
                break;
            }
            case 'spice_jar': {
                const col = ['#ef4444', '#f59e0b', '#22c55e'][variant % 3];
                roundRect(ctx, -r * 0.30, -r * 0.72, r * 0.60, r * 0.26, r * 0.08);
                ctx.fillStyle = '#94a3b8';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.42, -r * 0.46, r * 0.84, r * 1.12, r * 0.16);
                ctx.fillStyle = '#f8fafc';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.34, -r * 0.18, r * 0.68, r * 0.76, r * 0.10);
                ctx.fillStyle = col;
                ctx.fill();
                drawSpecularPill(ctx, -r * 0.22, -r * 0.10, r * 0.06, r * 0.24, 0, 0.65);
                break;
            }
            case 'toaster': {
                const crust = ['#d97706', '#b45309', '#ca8a04'][variant % 3];
                // Cute toast slice with pat of butter
                ctx.fillStyle = crust;
                roundRect(ctx, -r * 0.56, -r * 0.44, r * 1.12, r * 1.06, r * 0.22);
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.42, -r * 0.30, r * 0.84, r * 0.78, r * 0.14);
                ctx.fillStyle = '#fef3c7';
                ctx.fill();
                roundRect(ctx, -r * 0.18, -r * 0.14, r * 0.36, r * 0.30, r * 0.06);
                ctx.fillStyle = '#fde047';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'veggie': {
                if (variant % 3 === 0) {
                    // Carrot
                    ctx.fillStyle = '#f97316';
                    ctx.beginPath();
                    ctx.moveTo(-r * 0.34, -r * 0.30);
                    ctx.lineTo(r * 0.34, -r * 0.30);
                    ctx.lineTo(0, r * 0.72);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#22c55e';
                    ctx.beginPath();
                    ctx.arc(0, -r * 0.48, r * 0.24, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                } else if (variant % 3 === 1) {
                    // Broccoli
                    ctx.fillStyle = '#84cc16';
                    roundRect(ctx, -r * 0.18, r * 0.08, r * 0.36, r * 0.58, r * 0.10);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#16a34a';
                    ctx.beginPath();
                    ctx.arc(-r * 0.24, -r * 0.12, r * 0.28, 0, Math.PI * 2);
                    ctx.arc(r * 0.24, -r * 0.12, r * 0.28, 0, Math.PI * 2);
                    ctx.arc(0, -r * 0.30, r * 0.30, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                } else {
                    // Tomato
                    ctx.fillStyle = '#ef4444';
                    ctx.beginPath();
                    ctx.arc(0, r * 0.08, r * 0.56, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#16a34a';
                    ctx.beginPath();
                    ctx.arc(0, -r * 0.44, r * 0.18, 0, Math.PI * 2);
                    ctx.fill();
                    drawSpecularPill(ctx, -r * 0.20, -r * 0.12, r * 0.14, r * 0.08, -0.5, 0.7);
                }
                break;
            }
            case 'cupcake': {
                const icing = ['#f472b6', '#fef3c7', '#60a5fa'][variant % 3];
                // Wrapper cup
                ctx.fillStyle = '#fb923c';
                ctx.beginPath();
                ctx.moveTo(-r * 0.48, r * 0.04);
                ctx.lineTo(r * 0.48, r * 0.04);
                ctx.lineTo(r * 0.34, r * 0.66);
                ctx.lineTo(-r * 0.34, r * 0.66);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Swirled frosting
                ctx.fillStyle = icing;
                ctx.beginPath();
                ctx.arc(0, -r * 0.10, r * 0.48, Math.PI, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                // Cherry on top
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(0, -r * 0.56, r * 0.15, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'teapot': {
                const col = ['#38bdf8', '#f43f5e', '#facc15'][variant % 3];
                // Spout & handle
                ctx.beginPath();
                ctx.moveTo(-r * 0.45, 0);
                ctx.lineTo(-r * 0.76, -r * 0.24);
                ctx.lineWidth = Math.max(3, r * 0.16);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(r * 0.48, r * 0.06, r * 0.26, -Math.PI * 0.5, Math.PI * 0.5);
                ctx.stroke();
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                // Body
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.ellipse(0, r * 0.14, r * 0.54, r * 0.46, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Lid knob
                ctx.fillStyle = '#fef3c7';
                ctx.beginPath();
                ctx.arc(0, -r * 0.38, r * 0.14, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.20, -r * 0.02, r * 0.14, r * 0.08, -0.4, 0.65);
                break;
            }
            case 'bowl': {
                const col = ['#60a5fa', '#fb7185', '#4ade80'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(0, -r * 0.04, r * 0.64, 0, Math.PI);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fffbeb';
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.04, r * 0.64, r * 0.16, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'onigiri': {
                // Rounded white rice triangle + nori seaweed wrap
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.66);
                ctx.quadraticCurveTo(r * 0.74, r * 0.48, r * 0.56, r * 0.62);
                ctx.lineTo(-r * 0.56, r * 0.62);
                ctx.quadraticCurveTo(-r * 0.74, r * 0.48, 0, -r * 0.66);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.32, r * 0.16, r * 0.64, r * 0.46, r * 0.08);
                ctx.fillStyle = '#1e293b';
                ctx.fill();
                ctx.stroke();
                // Filling indicator dot
                ctx.fillStyle = ['#ef4444', '#fb923c', '#4ade80'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, -r * 0.14, r * 0.12, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'ramen_cup': {
                const col = ['#ef4444', '#f59e0b', '#38bdf8'][variant % 3];
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.moveTo(-r * 0.54, -r * 0.42);
                ctx.lineTo(r * 0.54, -r * 0.42);
                ctx.lineTo(r * 0.38, r * 0.68);
                ctx.lineTo(-r * 0.38, r * 0.68);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = col;
                ctx.fillRect(-r * 0.44, -r * 0.10, r * 0.88, r * 0.36);
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.42, r * 0.54, r * 0.14, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'popsicle': {
                const col = ['#fb7185', '#38bdf8', '#a3e635'][variant % 3];
                roundRect(ctx, -r * 0.12, r * 0.24, r * 0.24, r * 0.52, r * 0.08);
                ctx.fillStyle = '#e5be91';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.40, -r * 0.68, r * 0.80, r * 1.00, r * 0.32);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.16, -r * 0.24, r * 0.08, r * 0.26, 0, 0.62);
                break;
            }
            case 'milk_carton': {
                const col = ['#38bdf8', '#f472b6', '#4ade80'][variant % 3];
                roundRect(ctx, -r * 0.42, -r * 0.24, r * 0.84, r * 0.94, r * 0.08);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.stroke();
                // Gable roof top
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(-r * 0.42, -r * 0.24);
                ctx.lineTo(0, -r * 0.68);
                ctx.lineTo(r * 0.42, -r * 0.24);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.fillRect(-r * 0.40, r * 0.06, r * 0.80, r * 0.32);
                break;
            }
            case 'soda_can': {
                const col = ['#ef4444', '#22c55e', '#3b82f6'][variant % 3];
                roundRect(ctx, -r * 0.38, -r * 0.58, r * 0.76, r * 1.18, r * 0.16);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#e2e8f0';
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.52, r * 0.34, r * 0.10, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.20, 0, Math.PI * 2);
                ctx.fill();
                drawSpecularPill(ctx, -r * 0.20, -r * 0.10, r * 0.06, r * 0.30, 0, 0.6);
                break;
            }
            case 'donut': {
                const glaze = ['#f472b6', '#78350f', '#fde047'][variant % 3];
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
                ctx.fillStyle = '#eab676';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, -r * 0.03, r * 0.54, 0, Math.PI * 2);
                ctx.fillStyle = glaze;
                ctx.fill();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
                ctx.fillStyle = '#f1f5f9';
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.28, -r * 0.32, r * 0.14, r * 0.06, -0.6, 0.72);
                break;
            }
            case 'candy': {
                const col = ['#f43f5e', '#a855f7', '#fbbf24'][variant % 3];
                // Twisted wrapper ends
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(-r * 0.36, 0);
                ctx.lineTo(-r * 0.76, -r * 0.34);
                ctx.lineTo(-r * 0.76, r * 0.34);
                ctx.closePath();
                ctx.moveTo(r * 0.36, 0);
                ctx.lineTo(r * 0.76, -r * 0.34);
                ctx.lineTo(r * 0.76, r * 0.34);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(0, 0, r * 0.44, r * 0.36, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.14, -r * 0.14, r * 0.14, r * 0.06, -0.4, 0.72);
                break;
            }
            case 'blocks': {
                const col = ['#ef4444', '#3b82f6', '#facc15'][variant % 3];
                roundRect(ctx, -r * 0.56, -r * 0.56, r * 1.12, r * 1.12, r * 0.14);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.font = `900 ${Math.max(11, Math.round(r * 0.62))}px "Segoe UI", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(['A', 'B', 'C'][variant % 3], 0, 1);
                break;
            }
            case 'toy_train': {
                const col = ['#ef4444', '#22c55e', '#3b82f6'][variant % 3];
                // Smokestack
                roundRect(ctx, -r * 0.54, -r * 0.62, r * 0.24, r * 0.38, r * 0.06);
                ctx.fillStyle = '#facc15';
                ctx.fill();
                ctx.stroke();
                // Cabin & boiler
                roundRect(ctx, -r * 0.66, -r * 0.26, r * 1.32, r * 0.66, r * 0.14);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Wheels
                ctx.fillStyle = '#334155';
                ctx.beginPath();
                ctx.arc(-r * 0.34, r * 0.44, r * 0.20, 0, Math.PI * 2);
                ctx.arc(r * 0.34, r * 0.44, r * 0.20, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'dino': {
                const col = ['#4ade80', '#38bdf8', '#fb923c'][variant % 3];
                ctx.fillStyle = col;
                // Tail + body + cute head
                ctx.beginPath();
                ctx.ellipse(-r * 0.06, r * 0.24, r * 0.50, r * 0.36, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(r * 0.26, -r * 0.28, r * 0.32, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = INK;
                ctx.beginPath();
                ctx.arc(r * 0.36, -r * 0.32, r * 0.06, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'gamepad': {
                const col = ['#6366f1', '#ec4899', '#334155'][variant % 3];
                roundRect(ctx, -r * 0.72, -r * 0.38, r * 1.44, r * 0.78, r * 0.34);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // D-pad & action buttons
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(-r * 0.46, -r * 0.06, r * 0.28, r * 0.10);
                ctx.fillRect(-r * 0.37, -r * 0.15, r * 0.10, r * 0.28);
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(r * 0.26, -r * 0.08, r * 0.08, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#4ade80';
                ctx.beginPath();
                ctx.arc(r * 0.44, r * 0.06, r * 0.08, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'crayon': {
                const col = ['#facc15', '#38bdf8', '#fb7185'][variant % 3];
                roundRect(ctx, -r * 0.54, -r * 0.38, r * 1.08, r * 1.04, r * 0.14);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Peeking colorful crayon tips
                const tips = ['#ef4444', '#22c55e', '#3b82f6'];
                tips.forEach((tc, ti) => {
                    const tx = (ti - 1) * r * 0.30;
                    ctx.fillStyle = tc;
                    ctx.beginPath();
                    ctx.moveTo(tx - r * 0.10, -r * 0.38);
                    ctx.lineTo(tx, -r * 0.68);
                    ctx.lineTo(tx + r * 0.10, -r * 0.38);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                });
                break;
            }
            case 'rubber_duck': {
                const col = ['#facc15', '#fde047', '#fbbf24'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.ellipse(-r * 0.04, r * 0.24, r * 0.56, r * 0.38, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(r * 0.22, -r * 0.24, r * 0.32, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Orange beak
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.ellipse(r * 0.56, -r * 0.20, r * 0.18, r * 0.10, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = INK;
                ctx.beginPath();
                ctx.arc(r * 0.30, -r * 0.30, r * 0.06, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'storybook': {
                const col = ['#f43f5e', '#38bdf8', '#22c55e'][variant % 3];
                roundRect(ctx, -r * 0.58, -r * 0.56, r * 1.16, r * 1.14, r * 0.12);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fffbeb';
                ctx.fillRect(-r * 0.54, r * 0.38, r * 1.08, r * 0.16);
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(0, -r * 0.06, r * 0.22, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'lantern': {
                const col = ['#ef4444', '#16a34a', '#f59e0b'][variant % 3];
                // Top handle
                ctx.beginPath();
                ctx.arc(0, -r * 0.56, r * 0.22, Math.PI, 0);
                ctx.stroke();
                // Warm glowing glass cylinder
                roundRect(ctx, -r * 0.38, -r * 0.36, r * 0.76, r * 0.72, r * 0.10);
                ctx.fillStyle = '#fef08a';
                ctx.fill();
                ctx.stroke();
                // Cap & base
                roundRect(ctx, -r * 0.46, -r * 0.52, r * 0.92, r * 0.22, r * 0.08);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.46, r * 0.32, r * 0.92, r * 0.30, r * 0.10);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'sleeping_bag': {
                const col = ['#0ea5e9', '#f97316', '#10b981'][variant % 3];
                roundRect(ctx, -r * 0.66, -r * 0.38, r * 1.32, r * 0.76, r * 0.32);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                // Straps
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(-r * 0.36, -r * 0.38, r * 0.14, r * 0.76);
                ctx.fillRect(r * 0.22, -r * 0.38, r * 0.14, r * 0.76);
                break;
            }
            case 'campfire_log': {
                ctx.fillStyle = '#92400e';
                roundRect(ctx, -r * 0.68, -r * 0.22, r * 1.36, r * 0.42, r * 0.16);
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.54, r * 0.10, r * 1.08, r * 0.40, r * 0.16);
                ctx.fill();
                ctx.stroke();
                // Wood ring end
                ctx.fillStyle = '#fde68a';
                ctx.beginPath();
                ctx.arc(r * 0.50, -r * 0.01, r * 0.16, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'coffee_pot': {
                const col = ['#64748b', '#dc2626', '#0f766e'][variant % 3];
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(-r * 0.34, -r * 0.50);
                ctx.lineTo(r * 0.34, -r * 0.50);
                ctx.lineTo(r * 0.48, r * 0.62);
                ctx.lineTo(-r * 0.48, r * 0.62);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.18, r * 0.04, r * 0.07, r * 0.28, 0, 0.55);
                break;
            }
            case 'skewer': {
                ctx.strokeStyle = '#92400e';
                ctx.lineWidth = Math.max(2.6, r * 0.12);
                ctx.beginPath();
                ctx.moveTo(-r * 0.68, r * 0.62);
                ctx.lineTo(r * 0.68, -r * 0.62);
                ctx.stroke();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                const bits = [[-0.28, 0.26, '#b45309'], [0, 0, '#22c55e'], [0.28, -0.26, '#ef4444']];
                for (const [bx, by, bc] of bits) {
                    ctx.fillStyle = bc;
                    ctx.beginPath();
                    ctx.arc(bx * r, by * r, r * 0.22, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
                break;
            }
            case 'compass': {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
                ctx.fillStyle = '#fbbf24';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                // Red & dark needle
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.moveTo(0, -r * 0.38);
                ctx.lineTo(r * 0.12, 0);
                ctx.lineTo(-r * 0.12, 0);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#334155';
                ctx.beginPath();
                ctx.moveTo(0, r * 0.38);
                ctx.lineTo(r * 0.12, 0);
                ctx.lineTo(-r * 0.12, 0);
                ctx.closePath();
                ctx.fill();
                break;
            }
            case 'backpack': {
                const col = ['#059669', '#ea580c', '#2563eb'][variant % 3];
                roundRect(ctx, -r * 0.56, -r * 0.58, r * 1.12, r * 1.24, r * 0.28);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.38, r * 0.08, r * 0.76, r * 0.44, r * 0.12);
                ctx.fillStyle = '#fef3c7';
                ctx.fill();
                ctx.stroke();
                break;
            }
            // --- Season 2: Bookstore (7 items) ---
            case 'fountain_pen': {
                const col = ['#1e3a8a', '#7c2d12', '#065f46'][variant % 3];
                ctx.save();
                ctx.rotate(-0.6);
                roundRect(ctx, -r * 0.65, -r * 0.16, r * 1.05, r * 0.32, r * 0.14);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#facc15';
                ctx.fillRect(r * 0.24, -r * 0.16, r * 0.14, r * 0.32);
                ctx.beginPath();
                ctx.moveTo(r * 0.40, -r * 0.12);
                ctx.lineTo(r * 0.78, 0);
                ctx.lineTo(r * 0.40, r * 0.12);
                ctx.closePath();
                ctx.fillStyle = '#fde047';
                ctx.fill();
                ctx.stroke();
                ctx.restore();
                break;
            }
            case 'hardcover': {
                const col = ['#b91c1c', '#1d4ed8', '#15803d'][variant % 3];
                roundRect(ctx, -r * 0.56, -r * 0.62, r * 1.12, r * 1.24, r * 0.12);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#fef3c7';
                ctx.fillRect(r * 0.36, -r * 0.54, r * 0.16, r * 1.08);
                ctx.strokeRect(r * 0.36, -r * 0.54, r * 0.16, r * 1.08);
                roundRect(ctx, -r * 0.34, -r * 0.30, r * 0.56, r * 0.24, r * 0.06);
                ctx.fillStyle = '#fde047';
                ctx.fill();
                break;
            }
            case 'globe': {
                ctx.beginPath();
                ctx.arc(0, -r * 0.10, r * 0.50, 0, Math.PI * 2);
                ctx.fillStyle = '#38bdf8';
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#4ade80';
                ctx.beginPath();
                ctx.arc(-r * 0.16, -r * 0.18, r * 0.20, 0, Math.PI * 2);
                ctx.arc(r * 0.18, r * 0.02, r * 0.16, 0, Math.PI * 2);
                ctx.fill();
                roundRect(ctx, -r * 0.34, r * 0.44, r * 0.68, r * 0.22, r * 0.08);
                ctx.fillStyle = '#b45309';
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.18, -r * 0.32, r * 0.14, r * 0.06);
                break;
            }
            case 'magnifier': {
                ctx.save();
                ctx.rotate(-0.55);
                roundRect(ctx, r * 0.22, -r * 0.12, r * 0.56, r * 0.24, r * 0.10);
                ctx.fillStyle = '#92400e';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(-r * 0.14, 0, r * 0.44, 0, Math.PI * 2);
                ctx.fillStyle = '#bae6fd';
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.28, -r * 0.14, r * 0.14, r * 0.06);
                ctx.restore();
                break;
            }
            case 'stamp': {
                const col = ['#ec4899', '#8b5cf6', '#0ea5e9'][variant % 3];
                roundRect(ctx, -r * 0.58, -r * 0.64, r * 1.16, r * 1.28, r * 0.10);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.42, -r * 0.48, r * 0.84, r * 0.96, r * 0.06);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.beginPath();
                ctx.arc(0, -r * 0.04, r * 0.22, 0, Math.PI * 2);
                ctx.fillStyle = '#fef08a';
                ctx.fill();
                break;
            }
            case 'ink_bottle': {
                const col = ['#1d4ed8', '#7e22ce', '#be123c'][variant % 3];
                roundRect(ctx, -r * 0.48, -r * 0.18, r * 0.96, r * 0.82, r * 0.18);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.24, -r * 0.56, r * 0.48, r * 0.40, r * 0.08);
                ctx.fillStyle = '#334155';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.30, r * 0.06, r * 0.60, r * 0.34, r * 0.06);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                break;
            }
            case 'bookmark': {
                const col = ['#f43f5e', '#f59e0b', '#10b981'][variant % 3];
                ctx.beginPath();
                ctx.moveTo(-r * 0.34, -r * 0.66);
                ctx.lineTo(r * 0.34, -r * 0.66);
                ctx.lineTo(r * 0.34, r * 0.62);
                ctx.lineTo(0, r * 0.32);
                ctx.lineTo(-r * 0.34, r * 0.62);
                ctx.closePath();
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, -r * 0.40, r * 0.12, 0, Math.PI * 2);
                ctx.fillStyle = '#fef08a';
                ctx.fill();
                ctx.stroke();
                break;
            }
            // --- Season 2: Florist (7 items) ---
            case 'potted_plant': {
                ctx.beginPath();
                ctx.moveTo(-r * 0.44, r * 0.04);
                ctx.lineTo(r * 0.44, r * 0.04);
                ctx.lineTo(r * 0.32, r * 0.66);
                ctx.lineTo(-r * 0.32, r * 0.66);
                ctx.closePath();
                ctx.fillStyle = '#ea580c';
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#22c55e';
                for (const [lx, ly] of [[-0.24, -0.26], [0.24, -0.26], [0, -0.44]]) {
                    ctx.beginPath();
                    ctx.arc(r * lx, r * ly, r * 0.28, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                }
                break;
            }
            case 'watering_can': {
                const col = ['#38bdf8', '#fb7185', '#4ade80'][variant % 3];
                roundRect(ctx, -r * 0.44, -r * 0.16, r * 0.78, r * 0.72, r * 0.16);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(r * 0.32, r * 0.16);
                ctx.lineTo(r * 0.72, -r * 0.24);
                ctx.lineTo(r * 0.64, -r * 0.34);
                ctx.lineTo(r * 0.28, 0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'bouquet': {
                ctx.beginPath();
                ctx.moveTo(-r * 0.46, -r * 0.04);
                ctx.lineTo(r * 0.46, -r * 0.04);
                ctx.lineTo(0, r * 0.72);
                ctx.closePath();
                ctx.fillStyle = '#fde68a';
                ctx.fill();
                ctx.stroke();
                const petals = ['#f43f5e', '#facc15', '#c084fc'];
                for (let i = 0; i < 3; i++) {
                    ctx.beginPath();
                    ctx.arc((i - 1) * r * 0.28, -r * 0.26 - (i === 1 ? r * 0.12 : 0), r * 0.24, 0, Math.PI * 2);
                    ctx.fillStyle = petals[(i + variant) % 3];
                    ctx.fill();
                    ctx.stroke();
                }
                break;
            }
            case 'shears': {
                ctx.save();
                ctx.rotate(-0.4);
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = Math.max(3, r * 0.16);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(r * 0.56, -r * 0.24);
                ctx.moveTo(0, 0);
                ctx.lineTo(r * 0.56, r * 0.24);
                ctx.stroke();
                ctx.strokeStyle = INK;
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                for (const hy of [-0.24, 0.24]) {
                    ctx.beginPath();
                    ctx.arc(-r * 0.34, r * hy, r * 0.20, 0, Math.PI * 2);
                    ctx.fillStyle = '#10b981';
                    ctx.fill();
                    ctx.stroke();
                }
                ctx.restore();
                break;
            }
            case 'ribbon_bow': {
                const col = ['#f472b6', '#fb7185', '#a78bfa'][variant % 3];
                for (const sx of [-1, 1]) {
                    ctx.beginPath();
                    ctx.ellipse(sx * r * 0.36, 0, r * 0.34, r * 0.24, sx * 0.25, 0, Math.PI * 2);
                    ctx.fillStyle = col;
                    ctx.fill();
                    ctx.stroke();
                }
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
                ctx.fillStyle = '#fef08a';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'ceramic_vase': {
                const col = ['#f9a8d4', '#93c5fd', '#fcd34d'][variant % 3];
                ctx.beginPath();
                ctx.ellipse(0, r * 0.18, r * 0.44, r * 0.48, 0, 0, Math.PI * 2);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.22, -r * 0.58, r * 0.44, r * 0.36, r * 0.10);
                ctx.fill();
                ctx.stroke();
                drawSpecularPill(ctx, -r * 0.16, r * 0.06, r * 0.10, r * 0.18, -0.2);
                break;
            }
            case 'seed_packet': {
                roundRect(ctx, -r * 0.48, -r * 0.62, r * 0.96, r * 1.24, r * 0.12);
                ctx.fillStyle = '#fef3c7';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, -r * 0.04, r * 0.26, 0, Math.PI * 2);
                ctx.fillStyle = ['#f43f5e', '#facc15', '#38bdf8'][variant % 3];
                ctx.fill();
                ctx.stroke();
                break;
            }
            // --- Season 2: Sushi Bar (7 items) ---
            case 'salmon_nigiri': {
                roundRect(ctx, -r * 0.60, r * 0.04, r * 1.20, r * 0.42, r * 0.18);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.66, -r * 0.32, r * 1.32, r * 0.46, r * 0.20);
                ctx.fillStyle = '#fb923c';
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = '#ffedd5';
                ctx.lineWidth = 2;
                for (let x = -0.34; x <= 0.34; x += 0.24) {
                    ctx.beginPath();
                    ctx.moveTo(r * x, -r * 0.26);
                    ctx.lineTo(r * (x + 0.14), r * 0.08);
                    ctx.stroke();
                }
                ctx.strokeStyle = INK;
                break;
            }
            case 'tamago': {
                roundRect(ctx, -r * 0.58, -r * 0.36, r * 1.16, r * 0.72, r * 0.16);
                ctx.fillStyle = '#facc15';
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(-r * 0.16, -r * 0.36, r * 0.32, r * 0.72);
                ctx.strokeRect(-r * 0.16, -r * 0.36, r * 0.32, r * 0.72);
                break;
            }
            case 'matcha_cup': {
                roundRect(ctx, -r * 0.46, -r * 0.48, r * 0.92, r * 1.00, r * 0.18);
                ctx.fillStyle = '#e7e5e4';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(0, -r * 0.38, r * 0.40, r * 0.16, 0, 0, Math.PI * 2);
                ctx.fillStyle = '#4ade80';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'soy_dish': {
                roundRect(ctx, -r * 0.62, -r * 0.40, r * 1.24, r * 0.80, r * 0.20);
                ctx.fillStyle = '#f8fafc';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.44, -r * 0.24, r * 0.88, r * 0.48, r * 0.14);
                ctx.fillStyle = '#451a03';
                ctx.fill();
                break;
            }
            case 'maki_roll': {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
                ctx.fillStyle = '#1e293b';
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
                ctx.fillStyle = '#ffffff';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
                ctx.fillStyle = ['#ef4444', '#22c55e', '#fb923c'][variant % 3];
                ctx.fill();
                break;
            }
            case 'chopsticks': {
                ctx.save();
                ctx.rotate(-0.45);
                ctx.fillStyle = '#d97706';
                roundRect(ctx, -r * 0.72, -r * 0.18, r * 1.44, r * 0.12, r * 0.06);
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.72, r * 0.06, r * 1.44, r * 0.12, r * 0.06);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
                break;
            }
            case 'sake_flask': {
                ctx.beginPath();
                ctx.ellipse(0, r * 0.22, r * 0.40, r * 0.42, 0, 0, Math.PI * 2);
                ctx.fillStyle = '#f8fafc';
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.18, -r * 0.56, r * 0.36, r * 0.48, r * 0.10);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#2563eb';
                ctx.fillRect(-r * 0.34, r * 0.14, r * 0.68, r * 0.16);
                break;
            }
            // --- Season 2: Travel Suitcase (7 items) ---
            case 'passport': {
                const col = ['#065f46', '#1e3a8a', '#991b1b'][variant % 3];
                roundRect(ctx, -r * 0.48, -r * 0.62, r * 0.96, r * 1.24, r * 0.12);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, -r * 0.06, r * 0.22, 0, Math.PI * 2);
                ctx.strokeStyle = '#facc15';
                ctx.stroke();
                ctx.strokeStyle = INK;
                break;
            }
            case 'camera': {
                roundRect(ctx, -r * 0.64, -r * 0.42, r * 1.28, r * 0.88, r * 0.16);
                ctx.fillStyle = ['#334155', '#0f766e', '#b45309'][variant % 3];
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.24, -r * 0.58, r * 0.48, r * 0.20, r * 0.06);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, r * 0.04, r * 0.28, 0, Math.PI * 2);
                ctx.fillStyle = '#38bdf8';
                ctx.fill();
                ctx.stroke();
                break;
            }
            case 'sunglasses': {
                for (const sx of [-1, 1]) {
                    roundRect(ctx, sx * r * 0.34 - r * 0.28, -r * 0.24, r * 0.56, r * 0.46, r * 0.18);
                    ctx.fillStyle = '#0f172a';
                    ctx.fill();
                    ctx.stroke();
                }
                ctx.beginPath();
                ctx.moveTo(-r * 0.10, -r * 0.06);
                ctx.lineTo(r * 0.10, -r * 0.06);
                ctx.stroke();
                break;
            }
            case 'neck_pillow': {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.56, 0.25 * Math.PI, 0.75 * Math.PI, true);
                ctx.lineWidth = r * 0.34;
                ctx.strokeStyle = ['#fb7185', '#60a5fa', '#a78bfa'][variant % 3];
                ctx.stroke();
                ctx.lineWidth = Math.max(1.8, r * 0.095);
                ctx.strokeStyle = INK;
                break;
            }
            case 'adapter': {
                roundRect(ctx, -r * 0.46, -r * 0.46, r * 0.92, r * 0.92, r * 0.16);
                ctx.fillStyle = '#f8fafc';
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#334155';
                ctx.fillRect(-r * 0.22, -r * 0.16, r * 0.12, r * 0.32);
                ctx.fillRect(r * 0.10, -r * 0.16, r * 0.12, r * 0.32);
                break;
            }
            case 'luggage_tag': {
                const col = ['#f97316', '#ec4899', '#14b8a6'][variant % 3];
                roundRect(ctx, -r * 0.40, -r * 0.58, r * 0.80, r * 1.16, r * 0.16);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.stroke();
                roundRect(ctx, -r * 0.24, -r * 0.12, r * 0.48, r * 0.50, r * 0.08);
                ctx.fillStyle = '#fffbeb';
                ctx.fill();
                break;
            }
            case 'souvenir_magnet': {
                ctx.beginPath();
                ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
                ctx.fillStyle = ['#fde047', '#fda4af', '#93c5fd'][variant % 3];
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#ef4444';
                ctx.beginPath();
                ctx.arc(0, -r * 0.08, r * 0.22, 0, Math.PI * 2);
                ctx.fill();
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
        ctx.lineWidth = Math.max(1.8, r * 0.095);

        roundRect(ctx, -r * 0.68, -r * 0.56, r * 1.36, r * 1.14, r * 0.14);
        ctx.fillStyle = '#d4a373';
        ctx.fill();
        ctx.stroke();

        roundRect(ctx, -r * 0.66, r * 0.06, r * 1.32, r * 0.50, r * 0.10);
        ctx.fillStyle = 'rgba(133, 77, 39, 0.22)';
        ctx.fill();

        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(-r * 0.66, -r * 0.14, r * 1.32, r * 0.24);
        ctx.strokeRect(-r * 0.66, -r * 0.14, r * 1.32, r * 0.24);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-r * 0.16, -r * 0.54, r * 0.32, r * 1.08);
        ctx.strokeRect(-r * 0.16, -r * 0.54, r * 0.32, r * 1.08);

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
        const effectiveScale = scale * (hovered && !blocked && !item.sealed ? 1.10 : 1);
        ctx.save();
        ctx.translate(cx, cy - (hovered && !blocked && !item.sealed ? 3.5 : 0));
        ctx.scale(effectiveScale, effectiveScale);
        ctx.rotate(item.sealed ? (item.rot || 0) * 0.3 : (item.rot || 0));
        ctx.globalAlpha = alpha;

        // Highlight halo if hinted or blocker warning
        if (highlighted) {
            const pulse = 1 + Math.sin(now * 0.008) * 0.12;
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.98 * pulse, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
            ctx.fill();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.restore();
        } else if (warnBlocker) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.94, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
            ctx.fill();
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 2.6;
            ctx.setLineDash([5, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
        }

        // True silhouette drop shadow (picture-book tactile depth instead of flat grey circle!)
        ctx.save();
        ctx.shadowColor = blocked ? 'rgba(59, 36, 26, 0.22)' : 'rgba(59, 36, 26, 0.36)';
        ctx.shadowBlur = hovered && !blocked ? 11 : 5.5;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = hovered && !blocked ? 6 : 3.5;

        let drewRaster = false;
        if (item.sealed) {
            const cartonImg = getItemRaster('sealed_carton');
            if (cartonImg) {
                const sz = pixelR * 2.28;
                ctx.drawImage(cartonImg, -sz * 0.5, -sz * 0.5, sz, sz);
                ctx.restore();
                // Crisp Japanese wax-seal countdown badge on top-right
                const bx = pixelR * 0.42;
                const by = -pixelR * 0.38;
                const br = Math.max(10, pixelR * 0.34);
                ctx.save();
                ctx.beginPath();
                ctx.arc(bx, by, br, 0, Math.PI * 2);
                ctx.fillStyle = '#dc2626';
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#fffbeb';
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.font = `900 ${Math.max(10, Math.round(pixelR * 0.38))}px "Segoe UI", system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(item.sealRemaining || 1), bx, by + 0.5);
                ctx.restore();
                drewRaster = true;
            } else {
                drawSealedCarton(ctx, pixelR, item.sealRemaining);
                ctx.restore();
            }
        } else {
            const itemImg = getItemRaster(item.categoryId);
            if (itemImg) {
                const sz = pixelR * 2.42;
                if (blocked && 'filter' in ctx) {
                    ctx.filter = 'brightness(0.76) saturate(0.82)';
                }
                if ((item.variant || 0) % 2 === 1) {
                    ctx.scale(-1, 1);
                }
                ctx.drawImage(itemImg, -sz * 0.5, -sz * 0.5, sz, sz);
                if (blocked && 'filter' in ctx) {
                    ctx.filter = 'none';
                }
                ctx.restore();
                drewRaster = true;
            } else {
                drawCategoryGlyph(ctx, item.categoryId, item.variant || 0, pixelR);
                ctx.restore();
            }
        }

        // Subtle cool-shadow tint only when buried underneath another item (fallback glyphs only)
        if (blocked && !drewRaster) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 0.78, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(30, 24, 42, 0.20)';
            ctx.fill();
            ctx.restore();
        }

        ctx.restore();
    }

    function drawMysteryBag(ctx, bag, cx, cy, pixelR, opts = {}) {
        const { highlighted = false, hovered = false, now = 0 } = opts;
        const scale = hovered ? 1.10 : 1;
        ctx.save();
        ctx.translate(cx, cy - (hovered ? 3 : 0));
        ctx.scale(scale, scale);
        ctx.rotate(bag.rot || 0);

        if (highlighted) {
            const pulse = 1 + Math.sin(now * 0.008) * 0.12;
            ctx.save();
            ctx.beginPath();
            ctx.arc(0, 0, pixelR * 1.04 * pulse, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
            ctx.fill();
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.restore();
        }

        const bagImg = getItemRaster('mystery_bag');
        if (bagImg) {
            ctx.save();
            ctx.shadowColor = 'rgba(59, 36, 26, 0.36)';
            ctx.shadowBlur = hovered ? 11 : 6;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = hovered ? 6 : 4;
            const sz = pixelR * 2.38;
            ctx.drawImage(bagImg, -sz * 0.5, -sz * 0.5, sz, sz);
            ctx.restore();

            // Crisp paper tag "×2" badge
            ctx.save();
            const tw = pixelR * 0.86;
            const th = pixelR * 0.46;
            roundRect(ctx, -tw * 0.5, pixelR * 0.18, tw, th, pixelR * 0.16);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = INK;
            ctx.stroke();
            ctx.fillStyle = '#7c3aed';
            ctx.font = `900 ${Math.max(11, Math.round(pixelR * 0.38))}px "Segoe UI", system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×2', 0, pixelR * 0.18 + th * 0.52);
            ctx.restore();
            ctx.restore();
            return;
        }

        ctx.save();
        ctx.shadowColor = 'rgba(59, 36, 26, 0.34)';
        ctx.shadowBlur = hovered ? 10 : 6;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = hovered ? 6 : 4;

        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.8, pixelR * 0.095);

        // Soft fabric pouch body (cozy lavender-indigo canvas)
        roundRect(ctx, -pixelR * 0.72, -pixelR * 0.48, pixelR * 1.44, pixelR * 1.06, pixelR * 0.24);
        ctx.fillStyle = '#8b5cf6';
        ctx.fill();
        ctx.stroke();

        // Bottom shading & stitched pocket
        roundRect(ctx, -pixelR * 0.66, pixelR * 0.08, pixelR * 1.32, pixelR * 0.46, pixelR * 0.16);
        ctx.fillStyle = '#7c3aed';
        ctx.fill();

        // Gold zipper track across top
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = Math.max(2.2, pixelR * 0.11);
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(-pixelR * 0.62, -pixelR * 0.26);
        ctx.lineTo(pixelR * 0.56, -pixelR * 0.26);
        ctx.stroke();
        ctx.setLineDash([]);

        // Brass zipper pull tab on right
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, pixelR * 0.08);
        roundRect(ctx, pixelR * 0.44, -pixelR * 0.36, pixelR * 0.24, pixelR * 0.34, pixelR * 0.08);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.stroke();

        // Crisp "×2" badge in center
        roundRect(ctx, -pixelR * 0.44, -pixelR * 0.08, pixelR * 0.88, pixelR * 0.48, pixelR * 0.16);
        ctx.fillStyle = '#fef3c7';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.font = `900 ${Math.max(11, Math.round(pixelR * 0.40))}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×2', 0, pixelR * 0.17);

        ctx.restore();
        ctx.restore();
    }

    function drawMascot(ctx, mascot, x, y, pixelR, now = 0) {
        if (!mascot || mascot.found) return;
        const bob = Math.sin(now * 0.0045) * 2.4;
        const wiggle = Math.sin(now * 0.003) * 0.1;
        ctx.save();
        ctx.translate(x, y + bob);
        ctx.rotate(wiggle);

        // Soft glowing cream medallion peeking from corner
        const r = Math.max(15, Math.min(24, pixelR));
        ctx.save();
        ctx.shadowColor = 'rgba(251, 191, 36, 0.55)';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#d97706';
        ctx.stroke();
        ctx.restore();

        ctx.font = `${Math.round(r * 1.15)}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mascot.emoji, 0, 1);

        // Tiny twinkling star spark
        const sparkAlpha = 0.45 + Math.sin(now * 0.008) * 0.45;
        ctx.globalAlpha = sparkAlpha;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(r * 0.72, -r * 0.68, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function renderItemIconDataUrl(categoryId, variant = 0, size = 56) {
        if (RASTER_ITEMS.has(categoryId)) {
            return `./assets/tidy-house/items/${categoryId}.webp?v=${ASSET_VERSION}`;
        }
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

    function drawLightingOverlay(ctx, lighting, w, h, now = 0) {
        if (!lighting || lighting === 'day') return;
        ctx.save();
        if (lighting === 'sunset') {
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
            grad.addColorStop(0.55, 'rgba(244, 114, 182, 0.12)');
            grad.addColorStop(1, 'rgba(124, 45, 18, 0.22)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);

            // Soft diagonal golden sunbeam
            ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
            ctx.beginPath();
            ctx.moveTo(w * 0.65, 0);
            ctx.lineTo(w, 0);
            ctx.lineTo(w * 0.42, h);
            ctx.lineTo(w * 0.18, h);
            ctx.closePath();
            ctx.fill();
        } else if (lighting === 'night') {
            // Cozy evening indigo tint with warm central lamp spotlight
            ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
            ctx.fillRect(0, 0, w, h);

            const lamp = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.06, w * 0.5, h * 0.46, w * 0.56);
            lamp.addColorStop(0, 'rgba(253, 224, 71, 0.18)');
            lamp.addColorStop(0.6, 'rgba(251, 191, 36, 0.05)');
            lamp.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx.fillStyle = lamp;
            ctx.fillRect(0, 0, w, h);

            // Drifting warm fireflies / starlight motes
            for (let i = 0; i < 6; i++) {
                const fx = ((0.14 + i * 0.15 + Math.sin(now * 0.0008 + i * 2.1) * 0.05) * w);
                const fy = ((0.18 + (i % 3) * 0.28 + Math.cos(now * 0.001 + i * 1.7) * 0.04) * h);
                const alpha = 0.35 + Math.sin(now * 0.004 + i * 1.9) * 0.35;
                ctx.globalAlpha = Math.max(0.08, alpha);
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    return {
        drawRoomBackground,
        drawItem,
        drawMysteryBag,
        drawMascot,
        drawLightingOverlay,
        renderItemIconDataUrl
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TidyHouseArt;
