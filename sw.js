/* Service Worker for 安姆的專屬控制台 (Norman's Tools) v4.6 */
const CACHE_VERSION = 'norman-tools-v4.6';
const CORE_ASSETS = [
    './',
    './index.html',
    './theme.css',
    './storage.js',
    './tool-audio.js',
    './dashboard.js',
    './pwa-register.js',
    './list-io.js',
    './manifest.json',
    './icon.svg',
    './icon-192.png',
    './icon-512.png',
    './shooter_game.html',
    './shooter_game.css',
    './shooter/config.js',
    './shooter/simulation.js',
    './shooter/renderer.js',
    './shooter/main.js',
    './MagicSort.html',
    './magic-sort.css',
    './magic-sort-engine.js',
    './magic-sort-ui.js',
    './TidyHouse.html',
    './tidy-house.css',
    './tidy-house-engine.js',
    './tidy-house-art.js',
    './tidy-house-ui.js',
    './SuikaGame.html',
    './suika-game.css',
    './suika-engine.js',
    './suika-art.js',
    './suika-ui.js',
    './BlockBloom.html',
    './block-bloom.css',
    './block-bloom-engine.js',
    './block-bloom-levels.js',
    './block-bloom-ui.js',
    './CurrencyConverter.html',
    './currency-converter.js',
    './SplitBill.html',
    './split-bill.js',
    './TeamMaker.html',
    './team-maker.js',
    './Randomtool01.html',
    './WeightedWheel.html',
    './LadderGame.html',
    './CoinFlip.html',
    './coin-flip.js',
    './Jiaobei.html',
    './jiaobei.js',
    './LottoTool.html',
    './lotto-tool.js',
    './RandomNumber.html',
    './RandomNumberBatch.html',
    './random-number.js',
    './PunchBoard.html',
    './PunchBoardLucky.html',
    './PunchBoardClick.html'
];

const IMAGE_EXT_RE = /\.(?:webp|png|svg|jpe?g|ico|gif)$/i;

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_VERSION)
            .then((cache) => cache.addAll(CORE_ASSETS))
            .catch(() => undefined)
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

async function networkFirst(request) {
    const cache = await caches.open(CACHE_VERSION);
    try {
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone()).catch(() => undefined);
        }
        return response;
    } catch {
        const exact = await cache.match(request);
        if (exact) return exact;
        const loose = await cache.match(request, { ignoreSearch: true });
        if (loose) return loose;
        if (request.mode === 'navigate') {
            const fallback = await cache.match('./index.html');
            if (fallback) return fallback;
        }
        throw new Error('Offline and not cached');
    }
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE_VERSION);
    const cached = (await cache.match(request)) || (await cache.match(request, { ignoreSearch: true }));
    const fetchPromise = fetch(request)
        .then((response) => {
            if (response && response.ok && response.type === 'basic') {
                cache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
        })
        .catch(() => cached);
    return cached || fetchPromise;
}

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith('/api/')) return;

    if (IMAGE_EXT_RE.test(url.pathname)) {
        event.respondWith(staleWhileRevalidate(request));
        return;
    }

    event.respondWith(networkFirst(request));
});
