const TidyHouseEngine = (() => {
    const TRAY_CAPACITY = 7;
    const ACTIVE_BOX_COUNT = 3;
    const FEVER_COMBO_THRESHOLD = 5;

    const ROOMS = [
        {
            id: 'living_room',
            name: '溫馨客廳',
            enName: 'Living Room',
            icon: '🎄',
            sealedCount: 1,
            bagCount: 1,
            subtitle: '節慶派對後的暖冬客廳，把散落的水晶球、聖誕襪與禮物收整齊吧！',
            categories: [
                { id: 'snow_globe', name: '水晶球', count: 5, radius: 0.062 },
                { id: 'stocking', name: '聖誕襪', count: 5, radius: 0.060 },
                { id: 'gift_box', name: '禮物盒', count: 5, radius: 0.062 },
                { id: 'teddy', name: '泰迪熊', count: 4, radius: 0.066 },
                { id: 'mug', name: '熱可可杯', count: 4, radius: 0.056 },
                { id: 'yarn', name: '毛線球', count: 4, radius: 0.056 }
            ]
        },
        {
            id: 'poolside',
            name: '夏日泳池',
            enName: 'Poolside',
            icon: '🏖️',
            sealedCount: 2,
            bagCount: 1,
            subtitle: '陽光滿滿的泳池畔！把泳圈、泳裝、蛙鏡與熱帶水果通通歸位。',
            categories: [
                { id: 'swim_ring', name: '泳圈', count: 5, radius: 0.068 },
                { id: 'swimwear', name: '泳裝', count: 4, radius: 0.064 },
                { id: 'goggles', name: '蛙鏡', count: 5, radius: 0.058 },
                { id: 'beach_ball', name: '沙灘球', count: 5, radius: 0.060 },
                { id: 'fruit', name: '熱帶水果', count: 5, radius: 0.058 },
                { id: 'cold_drink', name: '清涼冷飲', count: 4, radius: 0.056 }
            ]
        },
        {
            id: 'bedroom',
            name: '雜亂房間',
            enName: 'Messy Room',
            icon: '🏠',
            sealedCount: 3,
            bagCount: 2,
            subtitle: '地板堆滿球類、手套、玩偶與飲料瓶，善用 7 格暫存槽清出空間！',
            categories: [
                { id: 'bottle', name: '飲料瓶', count: 5, radius: 0.058 },
                { id: 'glove', name: '手套', count: 5, radius: 0.060 },
                { id: 'sport_ball', name: '運動球', count: 5, radius: 0.062 },
                { id: 'cap', name: '棒球帽', count: 4, radius: 0.060 },
                { id: 'bunny', name: '兔兔玩偶', count: 5, radius: 0.064 },
                { id: 'handbag', name: '手提包', count: 4, radius: 0.064 },
                { id: 'sneaker', name: '球鞋', count: 4, radius: 0.062 }
            ]
        },
        {
            id: 'picnic',
            name: '野餐派對',
            enName: 'Picnic Party',
            icon: '🍱',
            sealedCount: 4,
            bagCount: 2,
            subtitle: '派對結束後的野餐墊大整理！把便當、零食、餐具與保溫壺收乾淨。',
            categories: [
                { id: 'bento', name: '野餐便當', count: 5, radius: 0.064 },
                { id: 'chips', name: '洋芋片', count: 5, radius: 0.060 },
                { id: 'tableware', name: '餐具組', count: 5, radius: 0.058 },
                { id: 'thermos', name: '保溫壺', count: 5, radius: 0.058 },
                { id: 'fruit_slice', name: '水果切盤', count: 5, radius: 0.060 },
                { id: 'jacket', name: '外套', count: 5, radius: 0.066 },
                { id: 'juice', name: '果汁瓶', count: 4, radius: 0.056 }
            ]
        },
        {
            id: 'kitchen',
            name: '料理廚房',
            enName: 'Cozy Kitchen',
            icon: '🍳',
            sealedCount: 3,
            bagCount: 2,
            subtitle: '大廚下廚後的 40 件廚具與點心大整理！可雙指縮放看細節。',
            categories: [
                { id: 'frying_pan', name: '平底鍋', count: 5, radius: 0.062 },
                { id: 'spice_jar', name: '調味罐', count: 6, radius: 0.054 },
                { id: 'toaster', name: '烤吐司', count: 5, radius: 0.058 },
                { id: 'veggie', name: '新鮮蔬果', count: 6, radius: 0.056 },
                { id: 'cupcake', name: '杯子蛋糕', count: 6, radius: 0.056 },
                { id: 'teapot', name: '琺瑯茶壺', count: 6, radius: 0.060 },
                { id: 'bowl', name: '瓷碗', count: 6, radius: 0.056 }
            ]
        },
        {
            id: 'convenience',
            name: '便利商店',
            enName: 'Mini Mart',
            icon: '🛒',
            sealedCount: 3,
            bagCount: 2,
            subtitle: '補貨中的 42 件超商貨架商品！飯糰、泡麵、冰棒與甜甜圈等你歸位。',
            categories: [
                { id: 'onigiri', name: '三角飯糰', count: 6, radius: 0.056 },
                { id: 'ramen_cup', name: '泡麵杯', count: 6, radius: 0.058 },
                { id: 'popsicle', name: '水果冰棒', count: 6, radius: 0.054 },
                { id: 'milk_carton', name: '鮮奶盒', count: 6, radius: 0.056 },
                { id: 'soda_can', name: '汽水罐', count: 6, radius: 0.054 },
                { id: 'donut', name: '甜甜圈', count: 6, radius: 0.056 },
                { id: 'candy', name: '糖果袋', count: 6, radius: 0.056 }
            ]
        },
        {
            id: 'playroom',
            name: '遊戲間',
            enName: 'Playroom',
            icon: '🧸',
            sealedCount: 4,
            bagCount: 2,
            subtitle: '44 件滿地玩具大作戰！積木、小火車、恐龍與黃色小鴨排排站。',
            categories: [
                { id: 'blocks', name: '積木', count: 7, radius: 0.056 },
                { id: 'toy_train', name: '小火車', count: 6, radius: 0.060 },
                { id: 'dino', name: '小恐龍', count: 6, radius: 0.060 },
                { id: 'gamepad', name: '遊戲手把', count: 6, radius: 0.058 },
                { id: 'crayon', name: '蠟筆盒', count: 6, radius: 0.056 },
                { id: 'rubber_duck', name: '黃色小鴨', count: 6, radius: 0.056 },
                { id: 'storybook', name: '繪本', count: 7, radius: 0.058 }
            ]
        },
        {
            id: 'camping',
            name: '露營帳篷',
            enName: 'Camping',
            icon: '🏕️',
            sealedCount: 4,
            bagCount: 3,
            subtitle: '終極 46 件豪華露營大收納！善用縮放、洗牌與磁鐵清空營地。',
            categories: [
                { id: 'lantern', name: '露營燈', count: 7, radius: 0.056 },
                { id: 'sleeping_bag', name: '睡袋', count: 6, radius: 0.060 },
                { id: 'campfire_log', name: '木柴堆', count: 7, radius: 0.058 },
                { id: 'coffee_pot', name: '手沖壺', count: 6, radius: 0.056 },
                { id: 'skewer', name: '烤肉串', count: 7, radius: 0.056 },
                { id: 'compass', name: '指南針', count: 6, radius: 0.054 },
                { id: 'backpack', name: '登山包', count: 7, radius: 0.062 }
            ]
        },
        {
            id: 'bookstore',
            name: '復古書店',
            enName: 'Vintage Bookstore',
            icon: '📚',
            sealedCount: 2,
            bagCount: 2,
            subtitle: '滿地書香的木質書房，把精裝書、鋼筆、地球儀與郵票歸位吧！',
            categories: [
                { id: 'fountain_pen', name: '鋼筆', count: 5, radius: 0.056 },
                { id: 'hardcover', name: '精裝書', count: 6, radius: 0.060 },
                { id: 'globe', name: '地球儀', count: 5, radius: 0.058 },
                { id: 'magnifier', name: '放大鏡', count: 5, radius: 0.056 },
                { id: 'stamp', name: '復古郵票', count: 6, radius: 0.054 },
                { id: 'ink_bottle', name: '墨水瓶', count: 5, radius: 0.055 },
                { id: 'bookmark', name: '流蘇書籤', count: 5, radius: 0.054 }
            ]
        },
        {
            id: 'florist',
            name: '療癒花店',
            enName: 'Botanical Florist',
            icon: '🌸',
            sealedCount: 3,
            bagCount: 2,
            subtitle: '陽光灑落的玻璃花房，將盆栽、乾燥花束與園藝工具排整齊！',
            categories: [
                { id: 'potted_plant', name: '小盆栽', count: 6, radius: 0.058 },
                { id: 'watering_can', name: '澆花壺', count: 5, radius: 0.060 },
                { id: 'bouquet', name: '乾燥花束', count: 6, radius: 0.060 },
                { id: 'shears', name: '園藝剪', count: 5, radius: 0.056 },
                { id: 'ribbon_bow', name: '蝴蝶結', count: 6, radius: 0.055 },
                { id: 'ceramic_vase', name: '陶瓷花瓶', count: 5, radius: 0.058 },
                { id: 'seed_packet', name: '種子包', count: 6, radius: 0.055 }
            ]
        },
        {
            id: 'sushi_bar',
            name: '深夜壽司吧',
            enName: 'Midnight Sushi Bar',
            icon: '🍣',
            sealedCount: 3,
            bagCount: 3,
            subtitle: '暖簾後的深夜板前，把鮭魚握壽司、玉子燒與抹茶杯收好吧！',
            categories: [
                { id: 'salmon_nigiri', name: '鮭魚壽司', count: 6, radius: 0.058 },
                { id: 'tamago', name: '玉子燒', count: 6, radius: 0.056 },
                { id: 'matcha_cup', name: '抹茶杯', count: 6, radius: 0.056 },
                { id: 'soy_dish', name: '醬油碟', count: 6, radius: 0.054 },
                { id: 'maki_roll', name: '海苔捲', count: 6, radius: 0.056 },
                { id: 'chopsticks', name: '木筷架', count: 5, radius: 0.055 },
                { id: 'sake_flask', name: '清酒壺', count: 5, radius: 0.058 }
            ]
        },
        {
            id: 'suitcase',
            name: '出國行李箱',
            enName: 'Travel Suitcase',
            icon: '🧳',
            sealedCount: 4,
            bagCount: 3,
            subtitle: '出發前夜的打開行李箱！把護照、相機、太陽眼鏡與紀念品收整齊。',
            categories: [
                { id: 'passport', name: '護照本', count: 6, radius: 0.058 },
                { id: 'camera', name: '復古相機', count: 6, radius: 0.058 },
                { id: 'sunglasses', name: '太陽眼鏡', count: 6, radius: 0.056 },
                { id: 'neck_pillow', name: '護頸枕', count: 6, radius: 0.060 },
                { id: 'adapter', name: '轉接頭', count: 6, radius: 0.055 },
                { id: 'luggage_tag', name: '行李吊牌', count: 6, radius: 0.055 },
                { id: 'souvenir_magnet', name: '紀念磁鐵', count: 6, radius: 0.056 }
            ]
        }
    ];

    const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));

    function createRng(seed) {
        let state = (Number(seed) >>> 0) || 1;
        return () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function hashSeed(str) {
        let h = 2166136261;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    function shuffleInPlace(arr, rng) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function getRoom(roomId) {
        return ROOM_MAP.get(roomId) || ROOMS[0];
    }

    const TRAY_LOCK_UNLOCK_BOXES = 2;

    const ROOM_MASCOTS = {
        living_room: { id: 'sofa_cat', emoji: '🐱', name: '沙發小橘貓', x: 0.91, y: 0.24, r: 0.044 },
        poolside: { id: 'pool_crab', emoji: '🦀', name: '泳池小螃蟹', x: 0.13, y: 0.76, r: 0.044 },
        bedroom: { id: 'bed_hamster', emoji: '🐹', name: '躲藏小倉鼠', x: 0.90, y: 0.84, r: 0.044 },
        picnic: { id: 'picnic_squirrel', emoji: '🐿️', name: '偷吃小松鼠', x: 0.09, y: 0.16, r: 0.044 },
        kitchen: { id: 'kitchen_duck', emoji: '🐤', name: '廚房小黃鴨', x: 0.90, y: 0.10, r: 0.044 },
        convenience: { id: 'mart_cat', emoji: '🐈', name: '店長招財貓', x: 0.91, y: 0.87, r: 0.044 },
        playroom: { id: 'play_dino', emoji: '🦖', name: '迷你小恐龍', x: 0.09, y: 0.86, r: 0.044 },
        camping: { id: 'camp_owl', emoji: '🦉', name: '營地貓頭鷹', x: 0.91, y: 0.14, r: 0.044 },
        bookstore: { id: 'book_fox', emoji: '🦊', name: '書房小狐狸', x: 0.91, y: 0.16, r: 0.044 },
        florist: { id: 'flower_bee', emoji: '🐝', name: '花房小蜜蜂', x: 0.09, y: 0.16, r: 0.044 },
        sushi_bar: { id: 'sushi_octo', emoji: '🐙', name: '壽司小章魚', x: 0.09, y: 0.22, r: 0.044 },
        suitcase: { id: 'trip_penguin', emoji: '🐧', name: '旅人小企鵝', x: 0.09, y: 0.85, r: 0.044 }
    };

    function getTrayLimit(state) {
        if (!state || typeof state.trayCapacity !== 'number') return TRAY_CAPACITY;
        return Math.max(1, Math.min(TRAY_CAPACITY, state.trayCapacity));
    }

    function cloneBox(b) {
        if (!b) return null;
        if (b.kind === 'combo' && Array.isArray(b.pair)) {
            return { ...b, pair: b.pair.map((p) => ({ ...p })) };
        }
        return { ...b };
    }

    function makeComboBox(boxA, boxB) {
        return {
            kind: 'combo',
            categoryId: `${boxA.categoryId}+${boxB.categoryId}`,
            name: `${boxA.name}＋${boxB.name}`,
            collected: 0,
            target: boxA.target + boxB.target,
            pair: [
                { categoryId: boxA.categoryId, name: boxA.name, collected: 0, target: boxA.target },
                { categoryId: boxB.categoryId, name: boxB.name, collected: 0, target: boxB.target }
            ]
        };
    }

    function getBoxCategoryIds(box) {
        if (!box) return [];
        if (box.kind === 'combo' && Array.isArray(box.pair)) {
            return box.pair.map((p) => p.categoryId);
        }
        return [box.categoryId];
    }

    function boxAcceptsCategory(box, categoryId) {
        if (!box || box.collected >= box.target) return false;
        if (box.kind === 'combo' && Array.isArray(box.pair)) {
            return box.pair.some((p) => p.categoryId === categoryId && p.collected < p.target);
        }
        return box.categoryId === categoryId;
    }

    function incrementBox(box, categoryId) {
        if (!box) return false;
        if (box.kind === 'combo' && Array.isArray(box.pair)) {
            const sub = box.pair.find((p) => p.categoryId === categoryId && p.collected < p.target);
            if (!sub) return false;
            sub.collected++;
            box.collected = box.pair.reduce((sum, p) => sum + p.collected, 0);
            return true;
        }
        if (box.categoryId !== categoryId || box.collected >= box.target) return false;
        box.collected++;
        return true;
    }

    function getNextQueuedBox(state) {
        if (!state || !Array.isArray(state.boxQueue) || state.boxQueue.length === 0) return null;
        return state.boxQueue[0];
    }

    function cloneState(state) {
        return {
            roomId: state.roomId,
            seed: state.seed,
            mode: state.mode || 'free',
            dateKey: state.dateKey || null,
            endlessWave: state.endlessWave || 0,
            nextUid: state.nextUid || 1000,
            items: state.items.map((it) => ({ ...it })),
            bags: (state.bags || []).map((bg) => ({ ...bg, itemUids: [...bg.itemUids] })),
            activeBoxes: state.activeBoxes.map(cloneBox),
            boxQueue: state.boxQueue.map(cloneBox),
            tray: state.tray.map((t) => ({ ...t })),
            trayCapacity: getTrayLimit(state),
            trayUnlockAtBoxes: state.trayUnlockAtBoxes || 0,
            usedTray: Boolean(state.usedTray),
            mascot: state.mascot ? { ...state.mascot } : null,
            moves: state.moves,
            score: state.score,
            combo: state.combo,
            maxCombo: state.maxCombo || 0,
            completedCount: state.completedCount,
            totalBoxes: state.totalBoxes,
            magnetsLeft: state.magnetsLeft,
            shufflesLeft: state.shufflesLeft !== undefined ? state.shufflesLeft : 2,
            hintsUsed: state.hintsUsed,
            status: state.status
        };
    }

    /**
     * Checks if a board item is buried under a higher-zIndex item.
     * Light edge overlap is still clickable; covering close to the center blocks pickup.
     */
    function isItemBlocked(items, uid) {
        const target = items.find((it) => it.uid === uid);
        if (!target || target.removed || target.hiddenInBagId) return false;
        for (const other of items) {
            if (other.removed || other.hiddenInBagId || other.uid === target.uid) continue;
            if (other.zIndex <= target.zIndex) continue;
            const dx = other.x - target.x;
            const dy = other.y - target.y;
            const dist = Math.hypot(dx, dy);
            if (dist < other.r * 0.72) {
                return true;
            }
        }
        return false;
    }

    function getBlockingItems(items, uid) {
        const target = items.find((it) => it.uid === uid);
        if (!target || target.removed || target.hiddenInBagId) return [];
        return items
            .filter((other) => {
                if (other.removed || other.hiddenInBagId || other.uid === target.uid || other.zIndex <= target.zIndex) return false;
                const dist = Math.hypot(other.x - target.x, other.y - target.y);
                return dist < other.r * 0.72;
            })
            .sort((a, b) => b.zIndex - a.zIndex);
    }

    function pickItemAt(items, nx, ny) {
        let best = null;
        for (const it of items) {
            if (it.removed || it.hiddenInBagId) continue;
            const dist = Math.hypot(it.x - nx, it.y - ny);
            if (dist <= it.r * 1.15) {
                if (!best || it.zIndex > best.zIndex) {
                    best = it;
                }
            }
        }
        return best;
    }

    function pickBagAt(bags, nx, ny) {
        if (!Array.isArray(bags)) return null;
        let best = null;
        for (const bg of bags) {
            if (bg.opened) continue;
            const dist = Math.hypot(bg.x - nx, bg.y - ny);
            if (dist <= bg.r * 1.18) {
                if (!best || bg.zIndex > best.zIndex) {
                    best = bg;
                }
            }
        }
        return best;
    }

    function createLevel(roomId = 'living_room', options = {}) {
        const room = getRoom(roomId);
        const seed = options.seed !== undefined && options.seed !== null
            ? Number(options.seed)
            : hashSeed(`tidy-house:${room.id}:${options.round || 1}`);
        const rng = createRng(seed);

        const rawBoxes = room.categories.map((cat) => ({
            categoryId: cat.id,
            name: cat.name,
            collected: 0,
            target: cat.count
        }));

        // On 7+ category rooms, pair 2 mid-queue categories into an exciting dual-item Combo Box!
        let allBoxes = rawBoxes;
        if (rawBoxes.length >= 7) {
            allBoxes = [
                ...rawBoxes.slice(0, 3),
                makeComboBox(rawBoxes[3], rawBoxes[4]),
                ...rawBoxes.slice(5)
            ];
        }

        const activeBoxes = allBoxes.slice(0, ACTIVE_BOX_COUNT);
        const boxQueue = allBoxes.slice(ACTIVE_BOX_COUNT);
        const activeIds = new Set(activeBoxes.flatMap(getBoxCategoryIds));

        // Build all item instances
        const rawItems = [];
        let uidCounter = 1;
        for (const cat of room.categories) {
            for (let k = 0; k < cat.count; k++) {
                rawItems.push({
                    uid: uidCounter++,
                    categoryId: cat.id,
                    name: cat.name,
                    variant: k % 3,
                    r: cat.radius,
                    rot: (rng() - 0.5) * 0.65,
                    removed: false
                });
            }
        }
        shuffleInPlace(rawItems, rng);

        // Assign z-layers so a healthy mix of active-box items sit near the top (immediately clickable)
        // while later-queue items and some active items create fun layered piles underneath.
        const topLayer = [];
        const midLayer = [];
        const baseLayer = [];
        const activePromoted = new Map();

        for (const item of rawItems) {
            const isActive = activeIds.has(item.categoryId);
            const promotedCount = activePromoted.get(item.categoryId) || 0;
            if (isActive && promotedCount < 2) {
                topLayer.push(item);
                activePromoted.set(item.categoryId, promotedCount + 1);
            } else {
                const roll = rng();
                if (roll < 0.36) baseLayer.push(item);
                else if (roll < 0.72) midLayer.push(item);
                else topLayer.push(item);
            }
        }

        const ordered = [...baseLayer, ...midLayer, ...topLayer];

        // Distribute positions across cozy clutter zones (0.12..0.88 x 0.14..0.87)
        // Base layer spreads wide; mid/top layers partially overlap base items for realistic messiness.
        const placed = [];
        const total = ordered.length;
        const cols = 6;
        const rows = Math.ceil(total / cols);

        for (let i = 0; i < total; i++) {
            const item = ordered[i];
            const isUpper = i >= baseLayer.length;
            let x = 0.5;
            let y = 0.5;

            if (!isUpper || placed.length === 0) {
                // Spread base layer across soft grid cells with organic jitter
                const cellIdx = i;
                const c = cellIdx % cols;
                const r = Math.floor(cellIdx / cols) % Math.max(1, rows);
                const cellW = 0.74 / cols;
                const cellH = 0.70 / Math.max(3, Math.ceil(baseLayer.length / cols));
                x = 0.13 + (c + 0.5) * cellW + (rng() - 0.5) * cellW * 0.75;
                y = 0.16 + (r + 0.5) * cellH + (rng() - 0.5) * cellH * 0.72;
            } else {
                // Upper layers: either cozy-overlap an earlier item (45%) or scatter freely (55%)
                // while avoiding exact center-on-center stacking so items stay recognizable.
                let bestX = 0.13 + rng() * 0.74;
                let bestY = 0.15 + rng() * 0.72;
                let bestScore = -Infinity;

                for (let attempt = 0; attempt < 12; attempt++) {
                    let cx;
                    let cy;
                    if (attempt < 5 && placed.length > 0) {
                        const anchor = placed[Math.floor(rng() * placed.length)];
                        const angle = rng() * Math.PI * 2;
                        const dist = anchor.r * (0.52 + rng() * 0.55);
                        cx = anchor.x + Math.cos(angle) * dist;
                        cy = anchor.y + Math.sin(angle) * dist;
                    } else {
                        cx = 0.13 + rng() * 0.74;
                        cy = 0.15 + rng() * 0.72;
                    }
                    cx = Math.max(0.11, Math.min(0.89, cx));
                    cy = Math.max(0.14, Math.min(0.87, cy));

                    // Penalize exact center collisions with same-layer or very close items
                    let minDist = Infinity;
                    for (const p of placed) {
                        const d = Math.hypot(p.x - cx, p.y - cy);
                        if (d < minDist) minDist = d;
                    }
                    // Ideal distance: close enough to look piled, far enough to stay distinct
                    const score = minDist < 0.042 ? -100 + minDist * 100 : (minDist > 0.16 ? 0.16 - minDist : minDist);
                    if (score > bestScore) {
                        bestScore = score;
                        bestX = cx;
                        bestY = cy;
                    }
                }
                x = bestX;
                y = bestY;
            }

            placed.push({
                ...item,
                x: Math.max(0.10, Math.min(0.90, x)),
                y: Math.max(0.13, Math.min(0.88, y)),
                zIndex: i + 1,
                sealed: false,
                sealRemaining: 0,
                hiddenInBagId: null
            });
        }

        // Seal a subset of mid/later-category items into taped cardboard cartons (unlock by collecting target items)
        const targetSealCount = Math.max(0, Number(room.sealedCount) || 0);
        if (targetSealCount > 0) {
            const sealCandidates = placed.filter((it) => !activeIds.has(it.categoryId));
            shuffleInPlace(sealCandidates, rng);
            const chosenToSeal = sealCandidates.slice(0, targetSealCount);
            chosenToSeal.forEach((it, idx) => {
                it.sealed = true;
                it.sealRemaining = idx >= 2 ? 3 : 2;
            });
        }

        // Pack pairs of unsealed mid/later-category items into zippered Mystery Bags (tap to unzip & reveal 2 items!)
        const bags = [];
        const targetBagCount = Math.max(0, Number(room.bagCount) || 0);
        if (targetBagCount > 0) {
            const bagCandidates = placed.filter((it) => !activeIds.has(it.categoryId) && !it.sealed);
            shuffleInPlace(bagCandidates, rng);
            let maxZ = placed.length + 1;
            for (let b = 0; b < targetBagCount && bagCandidates.length >= 2; b++) {
                const itA = bagCandidates.pop();
                const itB = bagCandidates.pop();
                const bagId = b + 1;
                itA.hiddenInBagId = bagId;
                itB.hiddenInBagId = bagId;
                bags.push({
                    id: bagId,
                    x: Math.max(0.18, Math.min(0.82, (itA.x + itB.x) / 2)),
                    y: Math.max(0.20, Math.min(0.82, (itA.y + itB.y) / 2)),
                    r: 0.068,
                    rot: (rng() - 0.5) * 0.32,
                    zIndex: maxZ++,
                    opened: false,
                    itemUids: [itA.uid, itB.uid]
                });
            }
        }

        const hasLockedSlot = targetSealCount >= 2 || targetBagCount >= 2;
        const mascotTemplate = ROOM_MASCOTS[room.id] || ROOM_MASCOTS.living_room;
        const state = {
            roomId: room.id,
            seed,
            mode: 'free',
            endlessWave: 0,
            nextUid: uidCounter,
            items: placed,
            bags,
            activeBoxes,
            boxQueue,
            tray: [],
            trayCapacity: hasLockedSlot ? TRAY_CAPACITY - 1 : TRAY_CAPACITY,
            trayUnlockAtBoxes: hasLockedSlot ? TRAY_LOCK_UNLOCK_BOXES : 0,
            usedTray: false,
            mascot: { ...mascotTemplate, found: false },
            moves: 0,
            score: 0,
            combo: 0,
            maxCombo: 0,
            completedCount: 0,
            totalBoxes: allBoxes.length,
            magnetsLeft: 2,
            shufflesLeft: 2,
            hintsUsed: 0,
            status: 'playing',
            undoStack: []
        };

        return state;
    }

    function spawnEndlessWave(state) {
        const room = getRoom(state.roomId);
        state.endlessWave = (state.endlessWave || 1) + 1;
        const wave = state.endlessWave;
        const rng = createRng(hashSeed(`endless:${state.seed}:wave:${wave}`));
        const cats = [...room.categories];
        shuffleInPlace(cats, rng);

        // Pick 3 categories for this wave (or 4 if we form a Combo Box on even waves)
        const makeCombo = wave % 2 === 0 && cats.length >= 4;
        const chosen = cats.slice(0, makeCombo ? 4 : 3);
        const newBoxes = [];

        if (makeCombo) {
            const bA = { categoryId: chosen[0].id, name: chosen[0].name, collected: 0, target: Math.min(3, chosen[0].count) };
            const bB = { categoryId: chosen[1].id, name: chosen[1].name, collected: 0, target: Math.min(3, chosen[1].count) };
            newBoxes.push(makeComboBox(bA, bB));
            for (const c of chosen.slice(2)) {
                newBoxes.push({ categoryId: c.id, name: c.name, collected: 0, target: Math.min(4, c.count) });
            }
        } else {
            for (const c of chosen) {
                newBoxes.push({ categoryId: c.id, name: c.name, collected: 0, target: Math.min(4, c.count) });
            }
        }

        let maxZ = state.items.reduce((m, it) => Math.max(m, it.zIndex || 0), 0) + 1;
        let nextUid = state.nextUid || (state.items.reduce((m, it) => Math.max(m, it.uid || 0), 0) + 1);
        const spawnedItems = [];

        for (const box of newBoxes) {
            const entries = box.kind === 'combo' ? box.pair : [box];
            for (const entry of entries) {
                const catDef = room.categories.find((c) => c.id === entry.categoryId) || room.categories[0];
                for (let k = 0; k < entry.target; k++) {
                    const it = {
                        uid: nextUid++,
                        categoryId: entry.categoryId,
                        name: entry.name,
                        variant: (k + wave) % 3,
                        r: catDef.radius,
                        rot: (rng() - 0.5) * 0.65,
                        x: 0.14 + rng() * 0.72,
                        y: 0.16 + rng() * 0.68,
                        zIndex: maxZ++,
                        removed: false,
                        sealed: false,
                        sealRemaining: 0,
                        hiddenInBagId: null
                    };
                    state.items.push(it);
                    spawnedItems.push(it);
                }
            }
        }

        // Add 1 sealed carton on wave 3+ for escalating challenge
        if (wave >= 3 && spawnedItems.length > 2) {
            const target = spawnedItems[Math.floor(rng() * spawnedItems.length)];
            target.sealed = true;
            target.sealRemaining = 2;
        }

        state.nextUid = nextUid;
        state.boxQueue.push(...newBoxes);
        state.totalBoxes += newBoxes.length;
        return { wave, addedBoxes: newBoxes.length, addedItems: spawnedItems.length };
    }

    function createEndlessLevel(roomId = 'living_room', options = {}) {
        const state = createLevel(roomId, options);
        state.mode = 'endless';
        state.endlessWave = 1;
        state.trayCapacity = TRAY_CAPACITY;
        state.trayUnlockAtBoxes = 0;
        return state;
    }

    function decrementSeals(state, amount = 1) {
        const unsealed = [];
        if (amount <= 0) return unsealed;
        for (const it of state.items) {
            if (it.removed || !it.sealed || it.hiddenInBagId) continue;
            it.sealRemaining = Math.max(0, (it.sealRemaining || 1) - amount);
            if (it.sealRemaining <= 0) {
                it.sealed = false;
                it.sealRemaining = 0;
                unsealed.push({ ...it });
            }
        }
        return unsealed;
    }

    function findMatchingBoxIndex(activeBoxes, categoryId) {
        return activeBoxes.findIndex((b) => boxAcceptsCategory(b, categoryId));
    }

    function resolveCompletedBoxesAndVacuum(state) {
        const completedBoxes = [];
        const vacuumed = [];
        let trayUnlocked = false;
        let waveSpawned = null;

        let changed = true;
        while (changed) {
            changed = false;

            // 1) Check any completed active boxes and slide in the next box from queue
            for (let i = 0; i < state.activeBoxes.length; i++) {
                const box = state.activeBoxes[i];
                if (box && box.collected >= box.target) {
                    const isCombo = box.kind === 'combo';
                    completedBoxes.push({ boxIndex: i, categoryId: box.categoryId, name: box.name, isCombo });
                    state.completedCount++;
                    state.score += isCombo ? 180 : 120;
                    if (state.mode === 'endless' && state.boxQueue.length <= 1) {
                        waveSpawned = spawnEndlessWave(state);
                    }
                    state.activeBoxes[i] = state.boxQueue.length > 0 ? state.boxQueue.shift() : null;
                    changed = true;
                }
            }

            if (
                typeof state.trayCapacity === 'number' &&
                state.trayCapacity < TRAY_CAPACITY &&
                state.trayUnlockAtBoxes > 0 &&
                state.completedCount >= state.trayUnlockAtBoxes
            ) {
                state.trayCapacity = TRAY_CAPACITY;
                trayUnlocked = true;
            }

            // 2) Auto-vacuum matching items from the holding tray into active boxes
            for (let t = 0; t < state.tray.length; t++) {
                const trayItem = state.tray[t];
                const matchIdx = findMatchingBoxIndex(state.activeBoxes, trayItem.categoryId);
                if (matchIdx >= 0) {
                    state.tray.splice(t, 1);
                    incrementBox(state.activeBoxes[matchIdx], trayItem.categoryId);
                    state.score += 30;
                    vacuumed.push({
                        item: { ...trayItem },
                        fromTrayIndex: t,
                        toBoxIndex: matchIdx
                    });
                    t--; // re-check shifted slot
                    changed = true;
                }
            }
        }

        return { completedBoxes, vacuumed, trayUnlocked, waveSpawned };
    }

    function evaluateGameStatus(state) {
        const allBoxesCleared = state.boxQueue.length === 0 && state.activeBoxes.every((b) => b === null);
        const remainingItems = state.items.filter((it) => !it.removed);
        if (state.mode !== 'endless' && allBoxesCleared && remainingItems.length === 0 && state.tray.length === 0) {
            state.status = 'won';
            return state.status;
        }

        if (state.tray.length >= getTrayLimit(state)) {
            const hasDirectMatch = remainingItems.some((it) => {
                if (it.sealed || it.hiddenInBagId || isItemBlocked(state.items, it.uid)) return false;
                return findMatchingBoxIndex(state.activeBoxes, it.categoryId) >= 0;
            });
            const hasOpenableBag = (state.bags || []).some((bg) => !bg.opened);
            if (!hasDirectMatch && !hasOpenableBag) {
                state.status = 'lost';
                return state.status;
            }
        }

        state.status = 'playing';
        return state.status;
    }

    function pushUndoSnapshot(state) {
        if (!Array.isArray(state.undoStack)) state.undoStack = [];
        state.undoStack.push(cloneState(state));
        if (state.undoStack.length > 40) state.undoStack.shift();
    }

    function collectItem(state, uid) {
        if (state.status !== 'playing') {
            return { ok: false, reason: 'not_playing' };
        }
        const item = state.items.find((it) => it.uid === uid && !it.removed && !it.hiddenInBagId);
        if (!item) {
            return { ok: false, reason: 'not_found' };
        }
        if (item.sealed) {
            return { ok: false, reason: 'sealed', item, sealRemaining: item.sealRemaining };
        }
        if (isItemBlocked(state.items, uid)) {
            return { ok: false, reason: 'blocked', item };
        }

        const boxIndex = findMatchingBoxIndex(state.activeBoxes, item.categoryId);
        if (boxIndex < 0 && state.tray.length >= getTrayLimit(state)) {
            return { ok: false, reason: 'tray_full', item };
        }

        pushUndoSnapshot(state);
        item.removed = true;
        state.moves++;

        if (boxIndex >= 0) {
            incrementBox(state.activeBoxes[boxIndex], item.categoryId);
            state.combo++;
            if (state.combo > (state.maxCombo || 0)) state.maxCombo = state.combo;
            const inFever = state.combo >= FEVER_COMBO_THRESHOLD;
            const basePoints = 25 + Math.min(25, (state.combo - 1) * 5);
            const pointsEarned = inFever ? basePoints * 2 : basePoints;
            state.score += pointsEarned;
            const unsealedItems = decrementSeals(state, 1);
            const { completedBoxes, vacuumed, trayUnlocked, waveSpawned } = resolveCompletedBoxesAndVacuum(state);
            const status = evaluateGameStatus(state);
            return {
                ok: true,
                action: 'to_box',
                item: { ...item },
                boxIndex,
                pointsEarned,
                inFever,
                feverTriggered: state.combo === FEVER_COMBO_THRESHOLD,
                completedBoxes,
                vacuumed,
                unsealedItems,
                trayUnlocked,
                waveSpawned,
                status
            };
        }

        // Move blocking / non-matching item to the temporary tray
        state.combo = 0;
        state.usedTray = true;
        const trayEntry = {
            uid: item.uid,
            categoryId: item.categoryId,
            variant: item.variant,
            name: item.name
        };
        state.tray.push(trayEntry);
        const trayIndex = state.tray.length - 1;
        const status = evaluateGameStatus(state);
        return {
            ok: true,
            action: 'to_tray',
            item: { ...item },
            trayIndex,
            pointsEarned: 0,
            inFever: false,
            feverTriggered: false,
            completedBoxes: [],
            vacuumed: [],
            unsealedItems: [],
            trayUnlocked: false,
            waveSpawned: null,
            status
        };
    }

    function openBag(state, bagId) {
        if (state.status !== 'playing') {
            return { ok: false, reason: 'not_playing' };
        }
        const bag = (state.bags || []).find((b) => b.id === bagId && !b.opened);
        if (!bag) {
            return { ok: false, reason: 'not_found' };
        }

        pushUndoSnapshot(state);
        bag.opened = true;
        state.moves++;

        let maxZ = state.items.reduce((m, it) => Math.max(m, it.zIndex || 0), 0) + 1;
        const revealedItems = [];
        const offsets = [-0.068, 0.068];

        bag.itemUids.forEach((uid, idx) => {
            const it = state.items.find((x) => x.uid === uid);
            if (!it) return;
            it.hiddenInBagId = null;
            it.x = Math.max(0.11, Math.min(0.89, bag.x + (offsets[idx] || 0)));
            it.y = Math.max(0.14, Math.min(0.87, bag.y + (idx === 0 ? -0.015 : 0.015)));
            it.zIndex = maxZ++;
            revealedItems.push({ ...it });
        });

        const status = evaluateGameStatus(state);
        return {
            ok: true,
            bag: { ...bag },
            revealedItems,
            status
        };
    }

    function useShuffle(state) {
        if (state.status !== 'playing' && state.status !== 'lost') {
            return { ok: false, reason: 'not_playing' };
        }
        if ((state.shufflesLeft || 0) <= 0) {
            return { ok: false, reason: 'no_shuffles' };
        }

        const visibleItems = state.items.filter((it) => !it.removed && !it.hiddenInBagId);
        const openBags = (state.bags || []).filter((bg) => !bg.opened);
        if (visibleItems.length + openBags.length <= 1) {
            return { ok: false, reason: 'nothing_to_shuffle' };
        }

        pushUndoSnapshot(state);
        state.shufflesLeft--;
        state.moves++;

        const rng = createRng(hashSeed(`shuffle:${state.seed}:${state.moves}:${state.shufflesLeft}`));
        const activeIds = new Set(state.activeBoxes.filter(Boolean).flatMap(getBoxCategoryIds));

        // Sort so non-active items sit at the base and active-box items float cleanly to the top!
        const nonActive = visibleItems.filter((it) => !activeIds.has(it.categoryId) || it.sealed);
        const active = visibleItems.filter((it) => activeIds.has(it.categoryId) && !it.sealed);
        shuffleInPlace(nonActive, rng);
        shuffleInPlace(active, rng);
        const ordered = [...nonActive, ...active];

        const totalSlots = ordered.length + openBags.length;
        const cols = Math.min(7, Math.max(4, Math.ceil(Math.sqrt(totalSlots * 1.35))));
        const rows = Math.max(2, Math.ceil(totalSlots / cols));
        const cellW = 0.76 / cols;
        const cellH = 0.72 / rows;

        const gridPoints = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                gridPoints.push({
                    x: Math.max(0.11, Math.min(0.89, 0.12 + (c + 0.5) * cellW + (rng() - 0.5) * cellW * 0.35)),
                    y: Math.max(0.14, Math.min(0.87, 0.14 + (r + 0.5) * cellH + (rng() - 0.5) * cellH * 0.35))
                });
            }
        }
        shuffleInPlace(gridPoints, rng);

        const moves = [];
        let z = 1;
        ordered.forEach((it, idx) => {
            const pt = gridPoints[idx % gridPoints.length];
            moves.push({ uid: it.uid, oldX: it.x, oldY: it.y, newX: pt.x, newY: pt.y });
            it.x = pt.x;
            it.y = pt.y;
            it.zIndex = z++;
        });

        const bagMoves = [];
        openBags.forEach((bg, idx) => {
            const pt = gridPoints[(ordered.length + idx) % gridPoints.length];
            bagMoves.push({ id: bg.id, oldX: bg.x, oldY: bg.y, newX: pt.x, newY: pt.y });
            bg.x = pt.x;
            bg.y = pt.y;
            bg.zIndex = z++;
        });

        const status = evaluateGameStatus(state);
        return {
            ok: true,
            moves,
            bagMoves,
            status
        };
    }

    function undo(state) {
        if (!state.undoStack || state.undoStack.length === 0) {
            return { ok: false, reason: 'empty_undo' };
        }
        const prev = state.undoStack.pop();
        Object.assign(state, prev);
        return { ok: true, state };
    }

    function findHint(state) {
        if (state.status !== 'playing') return null;
        const remaining = state.items.filter((it) => !it.removed && !it.hiddenInBagId);

        // 1) Prefer an unblocked, unsealed item matching one of the 3 active boxes (including Combo Boxes)
        const boxPriority = state.activeBoxes
            .map((b, idx) => (b ? { idx, box: b, remainingNeed: b.target - b.collected } : null))
            .filter(Boolean)
            .sort((a, b) => a.remainingNeed - b.remainingNeed);

        for (const bp of boxPriority) {
            const match = remaining
                .filter((it) => !it.sealed && boxAcceptsCategory(bp.box, it.categoryId) && !isItemBlocked(state.items, it.uid))
                .sort((a, b) => b.zIndex - a.zIndex)[0];
            if (match) {
                return {
                    uid: match.uid,
                    kind: 'collect',
                    boxIndex: bp.idx,
                    categoryName: match.name
                };
            }
        }

        // 2) If an unopened Mystery Bag contains an active-box item, suggest unzipping it!
        const activeIds = new Set(boxPriority.flatMap((bp) => getBoxCategoryIds(bp.box)));
        for (const bg of (state.bags || [])) {
            if (bg.opened) continue;
            const containsMatch = bg.itemUids.some((uid) => {
                const it = state.items.find((x) => x.uid === uid);
                return it && activeIds.has(it.categoryId);
            });
            if (containsMatch) {
                return {
                    bagId: bg.id,
                    kind: 'open_bag',
                    categoryName: '摺疊雜物袋'
                };
            }
        }

        // 3) If all active-box items are buried, highlight the topmost unblocked & unsealed blocker
        for (const bp of boxPriority) {
            const buried = remaining.find((it) => !it.sealed && boxAcceptsCategory(bp.box, it.categoryId));
            if (!buried) continue;
            let current = buried;
            for (let depth = 0; depth < 8; depth++) {
                const blockers = getBlockingItems(state.items, current.uid);
                if (blockers.length === 0) break;
                const unblockedBlocker = blockers.find((b) => !b.sealed && !isItemBlocked(state.items, b.uid));
                if (unblockedBlocker) {
                    return {
                        uid: unblockedBlocker.uid,
                        kind: 'uncover',
                        boxIndex: bp.idx,
                        categoryName: unblockedBlocker.name,
                        uncoversName: buried.name
                    };
                }
                current = blockers[0];
            }
        }

        return null;
    }

    function useMagnet(state, maxPull = 3) {
        if (state.status !== 'playing' && state.status !== 'lost') {
            return { ok: false, reason: 'not_playing' };
        }
        if (state.magnetsLeft <= 0) {
            return { ok: false, reason: 'no_magnets' };
        }

        const pulled = [];
        const remaining = state.items.filter((it) => !it.removed && !it.sealed && !it.hiddenInBagId);
        const candidates = [];

        // Prioritize active boxes closest to completion
        const sortedBoxes = state.activeBoxes
            .map((b, idx) => (b ? { idx, box: b } : null))
            .filter(Boolean)
            .sort((a, b) => (a.box.target - a.box.collected) - (b.box.target - b.box.collected));

        for (const entry of sortedBoxes) {
            const subTargets = entry.box.kind === 'combo' ? entry.box.pair : [entry.box];
            for (const sub of subTargets) {
                const need = sub.target - sub.collected;
                if (need <= 0) continue;
                const matches = remaining
                    .filter((it) => it.categoryId === sub.categoryId && !candidates.some((c) => c.item.uid === it.uid))
                    .sort((a, b) => b.zIndex - a.zIndex);
                let takenForSub = 0;
                for (const m of matches) {
                    if (candidates.length < maxPull && takenForSub < need) {
                        candidates.push({ item: m, boxIndex: entry.idx });
                        takenForSub++;
                    }
                }
            }
        }

        if (candidates.length === 0) {
            return { ok: false, reason: 'no_targets' };
        }

        pushUndoSnapshot(state);
        state.magnetsLeft--;
        state.moves++;

        for (const c of candidates) {
            const realItem = state.items.find((it) => it.uid === c.item.uid);
            if (!realItem || realItem.removed) continue;
            realItem.removed = true;
            incrementBox(state.activeBoxes[c.boxIndex], realItem.categoryId);
            state.score += 20;
            pulled.push({ item: { ...realItem }, boxIndex: c.boxIndex });
        }

        const unsealedItems = decrementSeals(state, pulled.length);
        const { completedBoxes, vacuumed, trayUnlocked, waveSpawned } = resolveCompletedBoxesAndVacuum(state);
        const status = evaluateGameStatus(state);

        return {
            ok: true,
            pulled,
            completedBoxes,
            vacuumed,
            unsealedItems,
            trayUnlocked,
            waveSpawned,
            status
        };
    }

    function pickMascotAt(state, nx, ny) {
        if (!state || !state.mascot || state.mascot.found) return null;
        const m = state.mascot;
        const dist = Math.hypot(m.x - nx, m.y - ny);
        return dist <= (m.r || 0.044) * 1.35 ? m : null;
    }

    function claimMascot(state) {
        if (!state || state.status !== 'playing' || !state.mascot || state.mascot.found) {
            return { ok: false, reason: 'unavailable' };
        }
        state.mascot.found = true;
        state.score += 120;
        let bonusTool = null;
        if (state.magnetsLeft < 3) {
            state.magnetsLeft++;
            bonusTool = 'magnet';
        } else if (state.shufflesLeft < 3) {
            state.shufflesLeft++;
            bonusTool = 'shuffle';
        }
        return {
            ok: true,
            mascot: { ...state.mascot },
            pointsEarned: 120,
            bonusTool
        };
    }

    function getCategoryClue(state, categoryId) {
        if (!state || !categoryId) return null;
        const matching = state.items.filter((it) => !it.removed && it.categoryId === categoryId);
        let exposedCount = 0;
        let blockedCount = 0;
        let sealedCount = 0;
        let inBagCount = 0;

        for (const it of matching) {
            if (it.hiddenInBagId) {
                inBagCount++;
            } else if (it.sealed) {
                sealedCount++;
            } else if (isItemBlocked(state.items, it.uid)) {
                blockedCount++;
            } else {
                exposedCount++;
            }
        }
        const inTrayCount = (state.tray || []).filter((t) => t.categoryId === categoryId).length;
        return {
            categoryId,
            totalRemaining: matching.length,
            exposedCount,
            blockedCount,
            sealedCount,
            inBagCount,
            inTrayCount
        };
    }

    const TIME_ATTACK_START_SEC = 90;
    const TIME_ATTACK_BOX_BONUS_SEC = 8;

    function getTaiwanDateKey(now = new Date()) {
        const d = now instanceof Date ? now : new Date(now);
        const utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
        const tw = new Date(utcMs + 8 * 3600000);
        const y = tw.getFullYear();
        const m = String(tw.getMonth() + 1).padStart(2, '0');
        const day = String(tw.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function getPreviousDateKey(dateKey) {
        const parts = String(dateKey || '').split('-').map(Number);
        if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
        const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1));
        const y = dt.getUTCFullYear();
        const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
        const d = String(dt.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function computeDailyStreak(dailyRecords, todayKey = getTaiwanDateKey()) {
        if (!dailyRecords || typeof dailyRecords !== 'object') return 0;
        let cursor = dailyRecords[todayKey] ? todayKey : getPreviousDateKey(todayKey);
        let streak = 0;
        while (cursor && dailyRecords[cursor]) {
            streak++;
            cursor = getPreviousDateKey(cursor);
            if (streak > 3650) break;
        }
        return streak;
    }

    const ACHIEVEMENTS = [
        { id: 'first_clear', icon: '🧹', title: '初次大掃除', desc: '完成任意 1 間房間整理' },
        { id: 'all_rooms', icon: '🏡', title: '全屋收納師', desc: '通關全部 12 間主題房間' },
        { id: 'star_master', icon: '⭐', title: '滿星完美主義', desc: '累積獲得全部 36 顆整理星等' },
        { id: 'combo_10', icon: '🔥', title: '十連順手王', desc: '單局達成 10 次以上連續收納' },
        { id: 'combo_15', icon: '⚡', title: '整理狂熱大師', desc: '單局達成 15 次以上連續收納' },
        { id: 'zero_tray', icon: '💎', title: '零暫存神手', desc: '完全不使用暫存槽完成整間房間' },
        { id: 'daily_first', icon: '📅', title: '每日打卡族', desc: '完成 1 次每日整理挑戰' },
        { id: 'daily_streak_3', icon: '🔥', title: '三日連勝達人', desc: '連續 3 天完成每日整理挑戰' },
        { id: 'timed_1500', icon: '⏱️', title: '閃電快手王', desc: '限時快手模式單局突破 1,500 分' },
        { id: 'mascot_hunter', icon: '🐾', title: '房間彩蛋獵人', desc: '累積發現 3 隻隱藏房間小精靈' }
    ];

    function evaluateAchievements(progress, runStats = {}) {
        const unlocked = new Set(Array.isArray(progress?.achievements) ? progress.achievements : []);
        const newlyUnlocked = [];
        const grant = (id) => {
            if (!unlocked.has(id)) {
                unlocked.add(id);
                newlyUnlocked.push(id);
            }
        };

        const clearedCount = Array.isArray(progress?.clearedRooms) ? progress.clearedRooms.length : 0;
        const totalStars = Object.values(progress?.roomStars || {}).reduce((s, n) => s + (Number(n) || 0), 0);
        const dailyCount = Object.keys(progress?.dailyRecords || {}).length;
        const streak = computeDailyStreak(progress?.dailyRecords || {}, runStats.todayKey || getTaiwanDateKey());
        const mascotsFoundCount = Array.isArray(progress?.mascotsFound) ? progress.mascotsFound.length : 0;

        if (clearedCount >= 1 || runStats.won) grant('first_clear');
        if (clearedCount >= ROOMS.length) grant('all_rooms');
        if (totalStars >= ROOMS.length * 3) grant('star_master');
        if ((runStats.maxCombo || 0) >= 10) grant('combo_10');
        if ((runStats.maxCombo || 0) >= 15) grant('combo_15');
        if (runStats.won && runStats.usedTray === false) grant('zero_tray');
        if (dailyCount >= 1) grant('daily_first');
        if (streak >= 3) grant('daily_streak_3');
        if ((progress?.timedBestScore || 0) >= 1500 || (runStats.mode === 'timed' && (runStats.score || 0) >= 1500)) {
            grant('timed_1500');
        }
        if (mascotsFoundCount >= 3) grant('mascot_hunter');

        return {
            unlocked: Array.from(unlocked),
            newlyUnlocked
        };
    }

    function getDailySpec(dateKey = getTaiwanDateKey()) {
        const key = String(dateKey || getTaiwanDateKey());
        const roomIdx = hashSeed(`tidy-daily-room:${key}`) % ROOMS.length;
        const room = ROOMS[roomIdx];
        const seed = hashSeed(`tidy-daily-seed:${key}`);
        return { dateKey: key, roomId: room.id, room, seed };
    }

    function createDailyLevel(dateKey = getTaiwanDateKey()) {
        const spec = getDailySpec(dateKey);
        const state = createLevel(spec.roomId, { seed: spec.seed });
        state.mode = 'daily';
        state.dateKey = spec.dateKey;
        return state;
    }

    function formatClock(seconds) {
        const clamped = Math.max(0, Math.ceil(Number(seconds) || 0));
        const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
        const ss = String(clamped % 60).padStart(2, '0');
        return `${mm}:${ss}`;
    }

    function formatDurationLabel(seconds) {
        const s = Math.max(0, Number(seconds) || 0);
        if (s < 60) return `${s.toFixed(1)} 秒`;
        const mins = Math.floor(s / 60);
        const rem = (s - mins * 60).toFixed(1);
        return `${mins} 分 ${rem} 秒`;
    }

    function getCleanlinessPercent(state) {
        const total = state.items.length;
        if (total === 0) return 100;
        const collectedOnBoard = state.items.filter((it) => it.removed).length;
        const cleared = Math.max(0, collectedOnBoard - state.tray.length);
        return Math.min(100, Math.round((cleared / total) * 100));
    }

    const LIGHTING_MODES = [
        { id: 'day', icon: '☀️', label: '暖陽早晨' },
        { id: 'sunset', icon: '🌇', label: '黃昏夕陽' },
        { id: 'night', icon: '🌙', label: '星空夜燈' }
    ];

    const COZY_DECORATIONS = [
        { id: 'deco_tree', emoji: '🎄', name: '迷你聖誕樹', unlockHint: '通關「客廳」解鎖', rule: { type: 'room', roomId: 'living_room' }, defaultX: 0.16, defaultY: 0.34 },
        { id: 'deco_umbrella', emoji: '🏖️', name: '條紋遮陽傘', unlockHint: '通關「泳池」解鎖', rule: { type: 'room', roomId: 'poolside' }, defaultX: 0.84, defaultY: 0.32 },
        { id: 'deco_pillow', emoji: '🛋️', name: '奶油懶骨頭', unlockHint: '通關「房間」解鎖', rule: { type: 'room', roomId: 'bedroom' }, defaultX: 0.50, defaultY: 0.42 },
        { id: 'deco_basket', emoji: '🧺', name: '格紋野餐籃', unlockHint: '通關「野餐」解鎖', rule: { type: 'room', roomId: 'picnic' }, defaultX: 0.28, defaultY: 0.72 },
        { id: 'deco_coffee', emoji: '☕', name: '精品咖啡吧', unlockHint: '通關「廚房」解鎖', rule: { type: 'room', roomId: 'kitchen' }, defaultX: 0.72, defaultY: 0.68 },
        { id: 'deco_luckycat', emoji: '🐱', name: '開運招財貓', unlockHint: '通關「超商」解鎖', rule: { type: 'room', roomId: 'convenience' }, defaultX: 0.35, defaultY: 0.30 },
        { id: 'deco_dino', emoji: '🦖', name: '積木小恐龍', unlockHint: '通關「遊戲間」解鎖', rule: { type: 'room', roomId: 'playroom' }, defaultX: 0.64, defaultY: 0.76 },
        { id: 'deco_lantern', emoji: '🏮', name: '營地暖光燈', unlockHint: '通關「露營」解鎖', rule: { type: 'room', roomId: 'camping' }, defaultX: 0.66, defaultY: 0.28 },
        { id: 'deco_bookshelf', emoji: '📚', name: '復古小書架', unlockHint: '通關「書店」解鎖', rule: { type: 'room', roomId: 'bookstore' }, defaultX: 0.22, defaultY: 0.54 },
        { id: 'deco_flowers', emoji: '🌸', name: '玻璃花瓶組', unlockHint: '通關「花店」解鎖', rule: { type: 'room', roomId: 'florist' }, defaultX: 0.78, defaultY: 0.52 },
        { id: 'deco_sushi', emoji: '🍣', name: '暖簾壽司盤', unlockHint: '通關「壽司吧」解鎖', rule: { type: 'room', roomId: 'sushi_bar' }, defaultX: 0.38, defaultY: 0.76 },
        { id: 'deco_luggage', emoji: '🧳', name: '環遊行李箱', unlockHint: '通關「行李箱」解鎖', rule: { type: 'room', roomId: 'suitcase' }, defaultX: 0.84, defaultY: 0.76 },
        { id: 'deco_trophy', emoji: '🏆', name: '黃金收納獎盃', unlockHint: '累積 12 顆星等解鎖', rule: { type: 'stars', min: 12 }, defaultX: 0.50, defaultY: 0.24 },
        { id: 'deco_globe', emoji: '🔮', name: '星空許願球', unlockHint: '解鎖 3 項成就解鎖', rule: { type: 'achievements', min: 3 }, defaultX: 0.50, defaultY: 0.74 }
    ];

    function getUnlockedDecorations(progress) {
        const cleared = new Set(Array.isArray(progress?.clearedRooms) ? progress.clearedRooms : []);
        const totalStars = Object.values(progress?.roomStars || {}).reduce((s, n) => s + (Number(n) || 0), 0);
        const achCount = Array.isArray(progress?.achievements) ? progress.achievements.length : 0;

        return COZY_DECORATIONS.filter((d) => {
            if (d.rule.type === 'room') return cleared.has(d.rule.roomId);
            if (d.rule.type === 'stars') return totalStars >= d.rule.min;
            if (d.rule.type === 'achievements') return achCount >= d.rule.min;
            return false;
        }).map((d) => d.id);
    }

    function buildChallengeQuery({ roomId, seed, targetSec = 0, targetScore = 0 }) {
        const room = getRoom(roomId);
        const cleanSeed = (Number(seed) >>> 0) || 1;
        const params = new URLSearchParams();
        params.set('room', room.id);
        params.set('seed', String(cleanSeed));
        if (Number(targetSec) > 0) params.set('target', Number(targetSec).toFixed(1));
        if (Number(targetScore) > 0) params.set('score', String(Math.round(Number(targetScore))));
        return `?${params.toString()}`;
    }

    function parseChallengeQuery(searchString) {
        if (!searchString || typeof searchString !== 'string') return null;
        try {
            const params = new URLSearchParams(searchString.startsWith('?') ? searchString : `?${searchString}`);
            const roomId = params.get('room');
            const seedRaw = params.get('seed');
            if (!roomId || !ROOM_MAP.has(roomId) || !seedRaw) return null;
            const seed = Number(seedRaw) >>> 0;
            if (!seed) return null;
            const targetSec = Math.max(0, Number(params.get('target')) || 0);
            const targetScore = Math.max(0, Math.round(Number(params.get('score')) || 0));
            return { roomId, seed, targetSec, targetScore };
        } catch (_) {
            return null;
        }
    }

    function evaluateChallengeOutcome(challenge, elapsedSec, score) {
        if (!challenge) return null;
        const cleanSec = Math.max(0.1, Number(elapsedSec) || 0);
        const cleanScore = Math.max(0, Number(score) || 0);
        if (challenge.targetSec > 0) {
            const diff = Number((challenge.targetSec - cleanSec).toFixed(1));
            return {
                won: cleanSec <= challenge.targetSec,
                fasterBySec: diff,
                scoreDiff: cleanScore - (challenge.targetScore || 0)
            };
        }
        return {
            won: cleanScore >= (challenge.targetScore || 0),
            fasterBySec: 0,
            scoreDiff: cleanScore - (challenge.targetScore || 0)
        };
    }

    function getRecentDailyCalendar(dailyRecords = {}, todayKey = getTaiwanDateKey(), days = 7) {
        const result = [];
        let cursor = String(todayKey || getTaiwanDateKey());
        for (let i = 0; i < days; i++) {
            const rec = dailyRecords && dailyRecords[cursor] ? dailyRecords[cursor] : null;
            const parts = cursor.split('-');
            const shortLabel = parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : cursor;
            result.unshift({
                dateKey: cursor,
                shortLabel,
                cleared: Boolean(rec),
                bestSec: rec ? rec.bestSec : null
            });
            cursor = getPreviousDateKey(cursor);
        }
        return result;
    }

    function computeCareerStats(progress = {}, todayKey = getTaiwanDateKey()) {
        const st = progress.stats || {};
        const clearedRoomCount = Array.isArray(progress.clearedRooms) ? progress.clearedRooms.length : 0;
        const totalStars = Object.values(progress.roomStars || {}).reduce((s, n) => s + (Number(n) || 0), 0);
        const dailyStreak = computeDailyStreak(progress.dailyRecords || {}, todayKey);
        const dailyClearedCount = Object.keys(progress.dailyRecords || {}).length;
        return {
            itemsCleared: Math.max(0, Number(st.itemsCleared) || 0),
            boxesCleared: Math.max(0, Number(st.boxesCleared) || 0),
            runsWon: Math.max(0, Number(st.runsWon) || 0),
            bestCombo: Math.max(0, Number(st.bestCombo) || 0),
            fastestSec: Number(st.fastestSec) > 0 ? Number(st.fastestSec) : null,
            endlessBestBoxes: Math.max(0, Number(progress.endlessBestBoxes) || 0),
            timedBestScore: Math.max(0, Number(progress.timedBestScore) || 0),
            clearedRoomCount,
            totalRooms: ROOMS.length,
            totalStars,
            maxStars: ROOMS.length * 3,
            dailyStreak,
            dailyClearedCount
        };
    }

    return {
        TRAY_CAPACITY,
        TRAY_LOCK_UNLOCK_BOXES,
        ACTIVE_BOX_COUNT,
        FEVER_COMBO_THRESHOLD,
        TIME_ATTACK_START_SEC,
        TIME_ATTACK_BOX_BONUS_SEC,
        ROOMS,
        ROOM_MAP,
        ROOM_MASCOTS,
        ACHIEVEMENTS,
        LIGHTING_MODES,
        COZY_DECORATIONS,
        getRoom,
        getTrayLimit,
        getUnlockedDecorations,
        buildChallengeQuery,
        parseChallengeQuery,
        evaluateChallengeOutcome,
        getRecentDailyCalendar,
        computeCareerStats,
        makeComboBox,
        getBoxCategoryIds,
        boxAcceptsCategory,
        getNextQueuedBox,
        createRng,
        createLevel,
        createEndlessLevel,
        spawnEndlessWave,
        getTaiwanDateKey,
        getPreviousDateKey,
        computeDailyStreak,
        evaluateAchievements,
        getDailySpec,
        createDailyLevel,
        formatClock,
        formatDurationLabel,
        cloneState,
        isItemBlocked,
        getBlockingItems,
        pickItemAt,
        pickBagAt,
        pickMascotAt,
        claimMascot,
        getCategoryClue,
        collectItem,
        openBag,
        useShuffle,
        undo,
        findHint,
        useMagnet,
        getCleanlinessPercent
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TidyHouseEngine;
