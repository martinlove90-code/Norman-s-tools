const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Engine = require('../tidy-house-engine.js');

test('TidyHouse generates all 12 themed rooms with valid 3-box queue, items, and unblocked starter targets', () => {
    assert.equal(Engine.ROOMS.length, 12);

    for (const room of Engine.ROOMS) {
        const state = Engine.createLevel(room.id, { seed: 42 });
        assert.equal(state.roomId, room.id);
        assert.equal(state.activeBoxes.length, Engine.ACTIVE_BOX_COUNT);
        assert.equal(state.tray.length, 0);
        assert.equal(state.status, 'playing');

        const expectedCount = room.categories.reduce((sum, c) => sum + c.count, 0);
        assert.equal(state.items.length, expectedCount, `${room.id} item count must match sum of categories`);
        const expectedBoxes = room.categories.length >= 7 ? room.categories.length - 1 : room.categories.length;
        assert.equal(state.totalBoxes, expectedBoxes);

        const hint = Engine.findHint(state);
        assert.ok(hint && hint.uid, `${room.id} should have an initial valid hint`);
    }
});

test('TidyHouse box completion slides in next category and auto-vacuums matching items from the 7-slot tray', () => {
    const state = {
        roomId: 'living_room',
        seed: 1,
        items: [
            { uid: 1, categoryId: 'snow_globe', name: '水晶球', variant: 0, x: 0.3, y: 0.3, r: 0.06, rot: 0, zIndex: 1, removed: false },
            { uid: 2, categoryId: 'teddy', name: '泰迪熊', variant: 0, x: 0.6, y: 0.3, r: 0.06, rot: 0, zIndex: 2, removed: false },
            { uid: 3, categoryId: 'teddy', name: '泰迪熊', variant: 1, x: 0.7, y: 0.6, r: 0.06, rot: 0, zIndex: 3, removed: false }
        ],
        activeBoxes: [
            { categoryId: 'snow_globe', name: '水晶球', collected: 0, target: 1 },
            { categoryId: 'stocking', name: '聖誕襪', collected: 0, target: 2 },
            null
        ],
        boxQueue: [
            { categoryId: 'teddy', name: '泰迪熊', collected: 0, target: 2 }
        ],
        tray: [],
        moves: 0,
        score: 0,
        combo: 0,
        completedCount: 0,
        totalBoxes: 3,
        magnetsLeft: 2,
        hintsUsed: 0,
        status: 'playing',
        undoStack: []
    };

    // 1) Collect two teddy bears first — they go into the 7-slot holding tray
    const r1 = Engine.collectItem(state, 2);
    assert.equal(r1.ok, true);
    assert.equal(r1.action, 'to_tray');
    const r2 = Engine.collectItem(state, 3);
    assert.equal(r2.ok, true);
    assert.equal(r2.action, 'to_tray');
    assert.equal(state.tray.length, 2);

    // 2) Complete snow_globe box -> teddy box slides in -> BOTH teddy bears auto-vacuum from tray & complete teddy box!
    const r3 = Engine.collectItem(state, 1);
    assert.equal(r3.ok, true);
    assert.equal(r3.action, 'to_box');
    assert.equal(r3.vacuumed.length, 2, 'both tray teddy bears should auto-vacuum into the new teddy box');
    assert.equal(state.tray.length, 0, 'tray should be empty after auto-vacuum');
    assert.equal(r3.completedBoxes.length, 2, 'snow_globe completion should chain into teddy box completion');

    // 3) Undo restores state cleanly
    const u = Engine.undo(state);
    assert.equal(u.ok, true);
    assert.equal(state.tray.length, 2);
    assert.equal(state.activeBoxes[0].categoryId, 'snow_globe');
});

test('TidyHouse detects blocked items, tray-full loss state, and magnet rescue', () => {
    const state = {
        roomId: 'poolside',
        seed: 2,
        items: [
            { uid: 1, categoryId: 'swim_ring', name: '泳圈', variant: 0, x: 0.5, y: 0.5, r: 0.06, rot: 0, zIndex: 1, removed: false },
            { uid: 2, categoryId: 'goggles', name: '蛙鏡', variant: 0, x: 0.51, y: 0.5, r: 0.06, rot: 0, zIndex: 2, removed: false }
        ],
        activeBoxes: [
            { categoryId: 'swim_ring', name: '泳圈', collected: 0, target: 1 },
            null,
            null
        ],
        boxQueue: [],
        tray: Array.from({ length: 6 }, (_, i) => ({ uid: 100 + i, categoryId: 'fruit', variant: 0, name: '熱帶水果' })),
        moves: 0,
        score: 0,
        combo: 0,
        completedCount: 0,
        totalBoxes: 1,
        magnetsLeft: 1,
        hintsUsed: 0,
        status: 'playing',
        undoStack: []
    };

    // Item 1 is buried under item 2
    assert.equal(Engine.isItemBlocked(state.items, 1), true);
    const blockedRes = Engine.collectItem(state, 1);
    assert.equal(blockedRes.ok, false);
    assert.equal(blockedRes.reason, 'blocked');

    // Smart hint tells player to uncover item 2
    const hint = Engine.findHint(state);
    assert.equal(hint.uid, 2);
    assert.equal(hint.kind, 'uncover');

    // Moving item 2 fills tray to 7/7, yet item 1 is now unblocked & matches active box -> still playing!
    const move2 = Engine.collectItem(state, 2);
    assert.equal(move2.ok, true);
    assert.equal(state.tray.length, 7);
    assert.equal(state.status, 'playing');

    // Magnet pulls item 1 cleanly
    const mag = Engine.useMagnet(state, 3);
    assert.equal(mag.ok, true);
    assert.equal(mag.pulled.length, 1);
    assert.equal(state.magnetsLeft, 0);
});

test('TidyHouse.html DOM IDs match tidy-house-ui.js getElementById references', () => {
    const root = path.resolve(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'TidyHouse.html'), 'utf8');
    const uiJs = fs.readFileSync(path.join(root, 'tidy-house-ui.js'), 'utf8');

    const ids = [...uiJs.matchAll(/getElementById\(['"]([A-Za-z0-9_-]+)['"]\)/g)].map((m) => m[1]);
    assert.ok(ids.length > 10, 'should check TidyHouse UI DOM IDs');
    for (const id of ids) {
        assert.ok(html.includes(`id="${id}"`), `TidyHouse.html is missing id="${id}"`);
    }
});

test('TidyHouse sealed cartons block direct pickup and automatically unseal after collecting target items', () => {
    const state = Engine.createLevel('poolside', { seed: 99 });
    const sealed = state.items.filter((it) => it.sealed);
    assert.equal(sealed.length, 2, 'poolside should start with 2 sealed cardboard cartons');

    // Direct pickup on a sealed carton is rejected with reason 'sealed'
    const sealedAttempt = Engine.collectItem(state, sealed[0].uid);
    assert.equal(sealedAttempt.ok, false);
    assert.equal(sealedAttempt.reason, 'sealed');
    assert.ok(sealedAttempt.sealRemaining >= 2);

    // Hint must never recommend tapping a sealed carton
    const hint = Engine.findHint(state);
    assert.ok(hint);
    const hintedItem = state.items.find((it) => it.uid === hint.uid);
    assert.equal(hintedItem.sealed, false);

    // Using magnet pulls 3 target items and automatically unseals cartons whose sealRemaining <= 3
    const mag = Engine.useMagnet(state, 3);
    assert.equal(mag.ok, true);
    assert.ok(mag.unsealedItems.length >= 2, 'magnet collecting 3 items should unseal 2-count cartons');
    assert.equal(state.items.filter((it) => it.sealed).length, 0);
});

test('TidyHouse v1.2 supports Mystery Bag unzipping, Shuffle redistribution, and Combo Fever 2x scoring', () => {
    const state = Engine.createLevel('bedroom', { seed: 77 });
    assert.equal(state.bags.length, 2, 'bedroom should start with 2 Mystery Bags');
    assert.equal(state.shufflesLeft, 2);

    // 1) Hidden items inside a bag cannot be collected until unzipped
    const firstBag = state.bags[0];
    const hiddenAttempt = Engine.collectItem(state, firstBag.itemUids[0]);
    assert.equal(hiddenAttempt.ok, false);

    // Unzipping reveals both items cleanly and undo re-packs them
    const openRes = Engine.openBag(state, firstBag.id);
    assert.equal(openRes.ok, true);
    assert.equal(openRes.revealedItems.length, 2);
    assert.equal(state.bags[0].opened, true);
    assert.equal(Engine.undo(state).ok, true);
    assert.equal(state.bags[0].opened, false);

    // 2) Shuffle spreads remaining items and decrements shufflesLeft
    const shuf = Engine.useShuffle(state);
    assert.equal(shuf.ok, true);
    assert.ok(shuf.moves.length > 10);
    assert.equal(state.shufflesLeft, 1);

    // 3) 5 consecutive matching collects trigger Combo Fever with 2x points
    const feverState = {
        roomId: 'living_room',
        seed: 5,
        items: Array.from({ length: 5 }, (_, i) => ({
            uid: i + 1,
            categoryId: 'snow_globe',
            name: '水晶球',
            variant: 0,
            x: 0.2 + i * 0.14,
            y: 0.5,
            r: 0.05,
            rot: 0,
            zIndex: i + 1,
            removed: false,
            sealed: false,
            sealRemaining: 0,
            hiddenInBagId: null
        })),
        bags: [],
        activeBoxes: [{ categoryId: 'snow_globe', name: '水晶球', collected: 0, target: 5 }, null, null],
        boxQueue: [],
        tray: [],
        moves: 0,
        score: 0,
        combo: 0,
        maxCombo: 0,
        completedCount: 0,
        totalBoxes: 1,
        magnetsLeft: 2,
        shufflesLeft: 2,
        hintsUsed: 0,
        status: 'playing',
        undoStack: []
    };

    let lastRes = null;
    for (let i = 1; i <= 5; i++) {
        lastRes = Engine.collectItem(feverState, i);
        assert.equal(lastRes.ok, true);
    }
    assert.equal(lastRes.feverTriggered, true, '5th consecutive match must trigger Combo Fever');
    assert.equal(lastRes.inFever, true);
    assert.equal(lastRes.pointsEarned, 90, '5th match base 45 points doubles to 90 in Fever');
    assert.equal(feverState.maxCombo, 5);
});

test('TidyHouse v1.4 Daily Challenge uses deterministic Taiwan-date seed and formats timers cleanly', () => {
    assert.equal(Engine.TIME_ATTACK_START_SEC, 90);
    assert.equal(Engine.TIME_ATTACK_BOX_BONUS_SEC, 8);

    // Taiwan UTC+8 date formatting (2026-12-27T17:30:00Z -> 2026-12-28 in UTC+8)
    const utcDate = new Date(Date.UTC(2026, 11, 27, 17, 30, 0));
    assert.equal(Engine.getTaiwanDateKey(utcDate), '2026-12-28');

    // Deterministic daily room & layout for the same dateKey
    const specA = Engine.getDailySpec('2026-12-28');
    const specB = Engine.getDailySpec('2026-12-28');
    assert.deepEqual(specA, specB);
    assert.ok(Engine.ROOM_MAP.has(specA.roomId));

    const levelA = Engine.createDailyLevel('2026-12-28');
    const levelB = Engine.createDailyLevel('2026-12-28');
    assert.equal(levelA.mode, 'daily');
    assert.equal(levelA.dateKey, '2026-12-28');
    assert.equal(levelA.roomId, specA.roomId);
    assert.equal(levelA.items.length, levelB.items.length);
    assert.equal(levelA.items[0].categoryId, levelB.items[0].categoryId);
    assert.equal(levelA.items[0].x, levelB.items[0].x);
    assert.equal(levelA.items[0].y, levelB.items[0].y);

    // Clock & duration labels
    assert.equal(Engine.formatClock(0), '00:00');
    assert.equal(Engine.formatClock(90), '01:30');
    assert.equal(Engine.formatDurationLabel(45), '45.0 秒');
    assert.equal(Engine.formatDurationLabel(125), '2 分 5.0 秒');
});

test('TidyHouse v1.5 supports locked 7th tray slot unlock, room mascot easter egg, category clues, daily streak, and achievements', () => {
    // 1) Starter room keeps 7 open slots; mid/advanced room starts with 6 slots and unlocks 7th after 2 boxes
    const starter = Engine.createLevel('living_room', { seed: 11 });
    assert.equal(Engine.getTrayLimit(starter), 7);

    const advanced = Engine.createLevel('poolside', { seed: 12 });
    assert.equal(Engine.getTrayLimit(advanced), 6);
    assert.equal(advanced.trayUnlockAtBoxes, 2);

    // 2) Hidden room mascot can be picked and claimed once for +120 pts and +1 bonus magnet
    assert.ok(advanced.mascot && !advanced.mascot.found);
    const hitMascot = Engine.pickMascotAt(advanced, advanced.mascot.x, advanced.mascot.y);
    assert.ok(hitMascot);
    const claim = Engine.claimMascot(advanced);
    assert.equal(claim.ok, true);
    assert.equal(claim.pointsEarned, 120);
    assert.equal(advanced.mascot.found, true);
    assert.equal(advanced.magnetsLeft, 3);
    assert.equal(Engine.claimMascot(advanced).ok, false);

    // 3) Category clue accurately breaks down remaining exposed/blocked/sealed/in-bag items
    const boxCat = advanced.activeBoxes[0].categoryId;
    const clue = Engine.getCategoryClue(advanced, boxCat);
    assert.ok(clue && clue.totalRemaining > 0);
    assert.equal(
        clue.exposedCount + clue.blockedCount + clue.sealedCount + clue.inBagCount,
        clue.totalRemaining
    );

    // 4) Daily streak counts consecutive cleared Taiwan dates accurately
    const records = {
        '2026-12-26': { bestSec: 50, bestScore: 1200, stars: 3 },
        '2026-12-27': { bestSec: 44, bestScore: 1300, stars: 3 },
        '2026-12-28': { bestSec: 41, bestScore: 1400, stars: 3 }
    };
    assert.equal(Engine.getPreviousDateKey('2026-12-28'), '2026-12-27');
    assert.equal(Engine.computeDailyStreak(records, '2026-12-28'), 3);
    assert.equal(Engine.computeDailyStreak(records, '2026-12-29'), 3, 'streak remains active until end of next day');

    // 5) Achievements evaluate cleanly without duplicates
    const evalRes = Engine.evaluateAchievements(
        {
            clearedRooms: ['living_room'],
            roomStars: { living_room: 3 },
            dailyRecords: records,
            timedBestScore: 1620,
            mascotsFound: ['sofa_cat', 'pool_crab', 'bed_hamster'],
            achievements: []
        },
        { won: true, maxCombo: 15, usedTray: false, todayKey: '2026-12-28' }
    );
    assert.ok(evalRes.unlocked.includes('first_clear'));
    assert.ok(evalRes.unlocked.includes('combo_15'));
    assert.ok(evalRes.unlocked.includes('zero_tray'));
    assert.ok(evalRes.unlocked.includes('daily_streak_3'));
    assert.ok(evalRes.unlocked.includes('timed_1500'));
    assert.ok(evalRes.unlocked.includes('mascot_hunter'));
});

test('TidyHouse v1.6 supports Combo Boxes, Next Box Peek, and Endless Mode wave spawning', () => {
    // 1) 7+ category room (kitchen) automatically forms a Combo Box as the first queued box
    const kitchen = Engine.createLevel('kitchen', { seed: 21 });
    const nextBox = Engine.getNextQueuedBox(kitchen);
    assert.ok(nextBox && nextBox.kind === 'combo', 'kitchen next queued box should be a dual-item Combo Box');
    assert.equal(nextBox.pair.length, 2);

    // 2) Collecting both paired items completes a Combo Box cleanly
    const comboBox = Engine.makeComboBox(
        { categoryId: 'pan', name: '平底鍋', collected: 0, target: 1 },
        { categoryId: 'mug', name: '馬克杯', collected: 0, target: 1 }
    );
    const comboState = {
        roomId: 'kitchen',
        seed: 7,
        mode: 'free',
        items: [
            { uid: 1, categoryId: 'pan', name: '平底鍋', variant: 0, x: 0.3, y: 0.4, r: 0.05, rot: 0, zIndex: 1, removed: false, sealed: false, sealRemaining: 0, hiddenInBagId: null },
            { uid: 2, categoryId: 'mug', name: '馬克杯', variant: 0, x: 0.6, y: 0.4, r: 0.05, rot: 0, zIndex: 2, removed: false, sealed: false, sealRemaining: 0, hiddenInBagId: null }
        ],
        bags: [],
        activeBoxes: [comboBox, null, null],
        boxQueue: [],
        tray: [],
        trayCapacity: 7,
        moves: 0,
        score: 0,
        combo: 0,
        maxCombo: 0,
        completedCount: 0,
        totalBoxes: 1,
        magnetsLeft: 2,
        shufflesLeft: 2,
        hintsUsed: 0,
        status: 'playing',
        undoStack: []
    };

    assert.equal(Engine.boxAcceptsCategory(comboBox, 'pan'), true);
    assert.equal(Engine.boxAcceptsCategory(comboBox, 'mug'), true);
    const r1 = Engine.collectItem(comboState, 1);
    assert.equal(r1.ok, true);
    assert.equal(r1.completedBoxes.length, 0);
    const r2 = Engine.collectItem(comboState, 2);
    assert.equal(r2.ok, true);
    assert.equal(r2.completedBoxes.length, 1);
    assert.equal(r2.completedBoxes[0].isCombo, true);
    assert.equal(comboState.status, 'won');

    // 3) Endless mode starts at Wave 1 with 7 open slots and spawns Wave 2 with new items & boxes
    const endless = Engine.createEndlessLevel('poolside', { seed: 33 });
    assert.equal(endless.mode, 'endless');
    assert.equal(endless.endlessWave, 1);
    assert.equal(Engine.getTrayLimit(endless), 7);
    const prevItems = endless.items.length;
    const prevBoxes = endless.boxQueue.length;
    const wave2 = Engine.spawnEndlessWave(endless);
    assert.equal(wave2.wave, 2);
    assert.ok(endless.items.length > prevItems);
    assert.ok(endless.boxQueue.length > prevBoxes);
});

test('TidyHouse v1.7+v1.8 provides 3 lighting modes, 12 rooms, and 14 Cozy Home decorations unlocked by rooms, stars, and achievements', () => {
    assert.equal(Engine.LIGHTING_MODES.length, 3);
    assert.equal(Engine.COZY_DECORATIONS.length, 14);

    for (const s2Id of ['bookstore', 'florist', 'sushi_bar', 'suitcase']) {
        assert.ok(Engine.ROOM_MAP.has(s2Id), `missing Season 2 room ${s2Id}`);
        assert.ok(Engine.ROOM_MASCOTS[s2Id], `missing mascot for ${s2Id}`);
    }

    const empty = Engine.getUnlockedDecorations({ clearedRooms: [], roomStars: {}, achievements: [] });
    assert.equal(empty.length, 0);

    const mid = Engine.getUnlockedDecorations({
        clearedRooms: ['living_room', 'kitchen', 'sushi_bar'],
        roomStars: { living_room: 3, kitchen: 3, poolside: 3, bedroom: 3 },
        achievements: ['first_clear', 'combo_10', 'daily_first']
    });
    assert.ok(mid.includes('deco_tree'), 'clearing living_room unlocks mini Christmas tree');
    assert.ok(mid.includes('deco_coffee'), 'clearing kitchen unlocks coffee bar');
    assert.ok(mid.includes('deco_sushi'), 'clearing sushi_bar unlocks sushi platter');
    assert.ok(mid.includes('deco_trophy'), '12 total stars unlocks golden trophy');
    assert.ok(mid.includes('deco_globe'), '3 achievements unlocks starlight globe');
    assert.equal(mid.includes('deco_umbrella'), false);
});

test('TidyHouse v2.0 supports Friend Seed PK query links, outcome evaluation, 7-day calendar, and career stats', () => {
    // 1) Round-trip challenge query building & parsing
    const query = Engine.buildChallengeQuery({
        roomId: 'sushi_bar',
        seed: 987654,
        targetSec: 42.5,
        targetScore: 1580
    });
    const parsed = Engine.parseChallengeQuery(query);
    assert.deepEqual(parsed, {
        roomId: 'sushi_bar',
        seed: 987654,
        targetSec: 42.5,
        targetScore: 1580
    });
    assert.equal(Engine.parseChallengeQuery('?room=nonexistent&seed=123'), null);

    // 2) PK outcome comparison
    const winRes = Engine.evaluateChallengeOutcome(parsed, 39.2, 1620);
    assert.equal(winRes.won, true);
    assert.equal(winRes.fasterBySec, 3.3);
    const loseRes = Engine.evaluateChallengeOutcome(parsed, 46.0, 1500);
    assert.equal(loseRes.won, false);
    assert.equal(loseRes.fasterBySec, -3.5);

    // 3) 7-day daily calendar & career stats
    const records = {
        '2026-12-28': { bestSec: 52.4, bestScore: 1300, stars: 3 },
        '2026-12-29': { bestSec: 45.1, bestScore: 1420, stars: 3 }
    };
    const cal = Engine.getRecentDailyCalendar(records, '2026-12-29', 7);
    assert.equal(cal.length, 7);
    assert.equal(cal[6].dateKey, '2026-12-29');
    assert.equal(cal[6].cleared, true);
    assert.equal(cal[5].cleared, true);
    assert.equal(cal[4].cleared, false);

    const stats = Engine.computeCareerStats({
        clearedRooms: ['living_room', 'sushi_bar'],
        roomStars: { living_room: 3, sushi_bar: 2 },
        dailyRecords: records,
        endlessBestBoxes: 14,
        timedBestScore: 1750,
        stats: { itemsCleared: 210, boxesCleared: 36, runsWon: 6, bestCombo: 14, fastestSec: 38.4 }
    }, '2026-12-29');
    assert.equal(stats.itemsCleared, 210);
    assert.equal(stats.boxesCleared, 36);
    assert.equal(stats.totalStars, 5);
    assert.equal(stats.maxStars, 36);
    assert.equal(stats.dailyStreak, 2);
    assert.equal(stats.endlessBestBoxes, 14);
});







