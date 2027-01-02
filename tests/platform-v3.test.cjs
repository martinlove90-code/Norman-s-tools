const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const DashboardApp = require('../dashboard.js');
const ListIO = require('../list-io.js');
const CurrencyConverter = require('../currency-converter.js');

const root = path.join(__dirname, '..');

test('DashboardApp filters by category, multi-token query, and orders pinned tools first', () => {
    const tools = [
        { id: 'lucky-wheel', title: '好運抽獎轉盤', description: '選項決定', category: 'draw', keywords: '轉盤 csv', href: 'Randomtool01.html' },
        { id: 'shooter-game', title: '飛空戰鬥機射擊遊戲', description: '星際射擊', category: 'game', keywords: 'roguelite boss', href: 'shooter_game.html' },
        { id: 'currency-converter', title: '六幣匯率換算', description: '日幣泰銖馬幣', category: 'utility', keywords: 'twd jpy myr', href: 'CurrencyConverter.html' },
        { id: 'ladder-game', title: '命運爬梯子', description: '阿彌陀籤', category: 'draw', keywords: '盲抽 csv', href: 'LadderGame.html' }
    ];

    const games = DashboardApp.filterAndOrderTools(tools, { category: 'game' });
    assert.deepEqual(games.map((t) => t.id), ['shooter-game']);

    const csvTools = DashboardApp.filterAndOrderTools(tools, { query: 'csv 決定' });
    assert.deepEqual(csvTools.map((t) => t.id), ['lucky-wheel']);

    const ordered = DashboardApp.filterAndOrderTools(tools, { pinnedIds: ['currency-converter', 'ladder-game'] });
    assert.deepEqual(ordered.map((t) => t.id), ['currency-converter', 'ladder-game', 'lucky-wheel', 'shooter-game']);

    const onlyPinned = DashboardApp.filterAndOrderTools(tools, { category: 'pinned', pinnedIds: ['shooter-game'] });
    assert.deepEqual(onlyPinned.map((t) => t.id), ['shooter-game']);
});

test('DashboardApp togglePinnedTool and recordRecentTool maintain deduped bounded order', () => {
    let pins = DashboardApp.togglePinnedTool([], 'shooter-game');
    pins = DashboardApp.togglePinnedTool(pins, 'currency-converter');
    assert.deepEqual(pins, ['currency-converter', 'shooter-game']);
    pins = DashboardApp.togglePinnedTool(pins, 'shooter-game');
    assert.deepEqual(pins, ['currency-converter']);

    let recent = [];
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
        recent = DashboardApp.recordRecentTool(recent, id);
    }
    assert.deepEqual(recent, ['e', 'd', 'c', 'b']);
    recent = DashboardApp.recordRecentTool(recent, 'c');
    assert.deepEqual(recent, ['c', 'e', 'd', 'b']);
});

test('CurrencyConverter supports quick amount presets and pinned currency ordering', () => {
    assert.deepEqual(CurrencyConverter.PRESET_AMOUNTS, ['100', '500', '1000', '5000', '10000']);

    let pinned = CurrencyConverter.togglePinnedCurrency([], 'JPY');
    pinned = CurrencyConverter.togglePinnedCurrency(pinned, 'MYR');
    pinned = CurrencyConverter.togglePinnedCurrency(pinned, 'USD');
    assert.deepEqual(pinned, ['JPY', 'MYR']);
    pinned = CurrencyConverter.togglePinnedCurrency(pinned, 'JPY');
    assert.deepEqual(pinned, ['MYR']);

    assert.equal(CurrencyConverter.computeCurrencyOrder('TWD', 'TWD', ['MYR']), '-2');
    assert.equal(CurrencyConverter.computeCurrencyOrder('MYR', 'TWD', ['MYR']), '-1');
    assert.equal(CurrencyConverter.computeCurrencyOrder('JPY', 'TWD', ['MYR']), '0');
});

test('ListIO imports and exports simple lists and weighted CSV lists cleanly', () => {
    const simpleImported = ListIO.parseImportedList('\uFEFF選項\n高雄半日遊\n"拉麵, 壽司"\n買貓罐頭\n');
    assert.deepEqual(simpleImported, ['高雄半日遊', '拉麵, 壽司', '買貓罐頭']);

    const inlineImported = ListIO.parseImportedList('牛肉麵、咖哩飯、義大利麵');
    assert.deepEqual(inlineImported, ['牛肉麵', '咖哩飯', '義大利麵']);

    const simpleCsv = ListIO.formatExportCsv(['選項A', '含,逗號', '含"引號']);
    assert.deepEqual(ListIO.parseImportedList(simpleCsv), ['選項A', '含,逗號', '含"引號']);

    const weightedImported = ListIO.parseImportedList('名稱,權重\nSSR 大獎,5\n"SR, 限定",150\n普通獎勵,\n', { weighted: true });
    assert.deepEqual(weightedImported, [
        { name: 'SSR 大獎', weight: 5 },
        { name: 'SR, 限定', weight: 100 },
        { name: '普通獎勵', weight: 10 }
    ]);

    const weightedCsv = ListIO.formatExportCsv(weightedImported, { weighted: true });
    assert.deepEqual(ListIO.parseImportedList(weightedCsv, { weighted: true }), weightedImported);
});

test('PWA manifest, icons, and Service Worker precache asset list are valid on disk', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './index.html');
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

    for (const icon of manifest.icons) {
        const iconPath = path.join(root, icon.src);
        assert.ok(fs.existsSync(iconPath), `Missing manifest icon: ${icon.src}`);
        const bytes = fs.readFileSync(iconPath);
        if (icon.type === 'image/png') {
            assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${icon.src} should be a valid PNG`);
        }
    }

    const swSource = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const assetsBlock = swSource.match(/const CORE_ASSETS = \[([\s\S]*?)\];/);
    assert.ok(assetsBlock, 'CORE_ASSETS array should exist in sw.js');
    const urls = [...assetsBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.ok(urls.length >= 20, 'CORE_ASSETS should include core app shell and tools');

    for (const url of urls) {
        if (url === './') continue;
        const clean = url.replace(/^\.\//, '');
        assert.ok(fs.existsSync(path.join(root, clean)), `SW precache asset missing on disk: ${url}`);
    }
});

test('index.html tool cards have unique data-tool IDs and all primary pages enable PWA', () => {
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const cardMatches = [...indexHtml.matchAll(/<a\b[^>]*class="card"[^>]*>/g)].map((m) => m[0]);
    assert.equal(cardMatches.length, 19);

    const ids = new Set();
    const validCategories = new Set(['game', 'draw', 'utility']);
    for (const tag of cardMatches) {
        const id = tag.match(/data-tool="([^"]+)"/)?.[1];
        const category = tag.match(/data-category="([^"]+)"/)?.[1];
        assert.ok(id, `Card missing data-tool: ${tag}`);
        assert.ok(!ids.has(id), `Duplicate data-tool: ${id}`);
        assert.ok(validCategories.has(category), `Invalid data-category "${category}" on ${id}`);
        ids.add(id);
    }

    const pwaPages = [
        'index.html', 'shooter_game.html', 'MagicSort.html', 'TidyHouse.html', 'SuikaGame.html', 'BlockBloom.html', 'CurrencyConverter.html',
        'SplitBill.html', 'TeamMaker.html',
        'Randomtool01.html', 'WeightedWheel.html', 'LadderGame.html',
        'CoinFlip.html', 'Jiaobei.html', 'LottoTool.html',
        'RandomNumber.html', 'RandomNumberBatch.html',
        'PunchBoard.html', 'PunchBoardLucky.html', 'PunchBoardClick.html'
    ];
    for (const page of pwaPages) {
        const html = fs.readFileSync(path.join(root, page), 'utf8');
        assert.ok(html.includes('rel="manifest"'), `${page} should link manifest.json`);
        assert.ok(html.includes('pwa-register.js'), `${page} should load pwa-register.js`);
    }
});
