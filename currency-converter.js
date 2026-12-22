const CurrencyConverter = (() => {
    const currencies = [
        { code: 'TWD', name: '新台幣' },
        { code: 'JPY', name: '日幣' },
        { code: 'KRW', name: '韓圜' },
        { code: 'CNY', name: '人民幣' },
        { code: 'THB', name: '泰銖' },
        { code: 'MYR', name: '馬來西亞令吉' }
    ];
    const endpoint = 'https://open.er-api.com/v6/latest/TWD';
    const maxAmount = 1e12;
    const hour = 60 * 60 * 1000;
    const supports = code => currencies.some(currency => currency.code === code);

    function parseAmount(value) {
        if (typeof value !== 'string' || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) return null;
        const amount = Number(value);
        return Number.isFinite(amount) && amount >= 0 && amount <= maxAmount ? amount : null;
    }

    function parseRates(payload, now = Date.now()) {
        if (payload?.result !== 'success' || payload.base_code !== 'TWD') return null;
        const updatedAt = payload.time_last_update_unix * 1000;
        const nextUpdateAt = payload.time_next_update_unix * 1000;
        if (!Number.isSafeInteger(payload.time_last_update_unix) || !Number.isSafeInteger(payload.time_next_update_unix)
            || updatedAt <= 0 || updatedAt > now + 5 * 60 * 1000 || nextUpdateAt <= updatedAt
            || nextUpdateAt - updatedAt > 2 * 24 * hour || payload.rates?.TWD !== 1) return null;
        const rates = {};
        for (const { code } of currencies) {
            const value = payload.rates?.[code];
            if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
            rates[code] = value;
        }
        return { rates, updatedAt, nextUpdateAt };
    }

    function convert(amount, from, to, rates) {
        if (!supports(from) || !supports(to) || !Number.isFinite(amount) || amount < 0 || amount > maxAmount
            || !Number.isFinite(rates?.[from]) || rates[from] <= 0
            || !Number.isFinite(rates?.[to]) || rates[to] <= 0) return null;
        const result = from === to ? amount : amount * (rates[to] / rates[from]);
        return Number.isFinite(result) ? result : null;
    }

    const PRESET_AMOUNTS = ['100', '500', '1000', '5000', '10000'];

    function togglePinnedCurrency(pinnedList, code) {
        const list = Array.isArray(pinnedList) ? pinnedList.filter(supports) : [];
        if (!supports(code)) return [...list];
        if (list.includes(code)) return list.filter(item => item !== code);
        return [...list, code];
    }

    function computeCurrencyOrder(code, source, pinnedList) {
        if (code === source) return '-2';
        if (Array.isArray(pinnedList) && pinnedList.includes(code)) return '-1';
        return '0';
    }

    function init() {
        const amountInput = document.getElementById('currencyAmount');
        const sourceInput = document.getElementById('sourceCurrency');
        const amountError = document.getElementById('amountError');
        const results = document.getElementById('currencyResults');
        const status = document.getElementById('rateStatus');
        const refreshButton = document.getElementById('refreshRates');
        const updatedTime = document.getElementById('rateUpdated');
        const nextTime = document.getElementById('rateNextUpdate');
        const presetsContainer = document.getElementById('currencyPresets');
        const settingsKey = 'currencyConverterSettings';
        const cacheKey = 'currencyConverterRates';
        const pinnedKey = 'currencyConverterPinned';
        const settings = toolStorage.getJSON(settingsKey);
        const cached = toolStorage.getJSON(cacheKey);
        const rawPinned = toolStorage.getJSON(pinnedKey);
        let pinnedCurrencies = Array.isArray(rawPinned) ? rawPinned.filter(supports) : [];
        let snapshot = parseRates(cached?.payload);
        let inFlight = false;
        let lastAttempt = Number.isFinite(cached?.fetchedAt) && cached.fetchedAt <= Date.now() ? cached.fetchedAt : 0;
        let manualAvailableAt = 0;
        let failed = false;
        if (parseAmount(settings?.amount) !== null) amountInput.value = settings.amount;
        if (supports(settings?.source)) sourceInput.value = settings.source;

        const formatter = new Intl.NumberFormat('zh-TW', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const rateFormatter = new Intl.NumberFormat('zh-TW', { maximumSignificantDigits: 8 });
        const timeFormatter = new Intl.DateTimeFormat('zh-TW', {
            timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: false
        });
        const cards = new Map();
        for (const currency of currencies) {
            const card = document.createElement('div');
            card.className = 'currency-result';
            const label = document.createElement('dt');
            const name = document.createElement('span');
            name.textContent = currency.name;
            const codeGroup = document.createElement('span');
            codeGroup.className = 'currency-code-group';
            const code = document.createElement('span');
            code.className = 'currency-code';
            code.textContent = currency.code;
            const pinButton = document.createElement('button');
            pinButton.type = 'button';
            pinButton.className = 'currency-pin-btn';
            pinButton.textContent = '☆';
            pinButton.setAttribute('aria-label', `釘選 ${currency.name}`);
            pinButton.setAttribute('aria-pressed', 'false');
            pinButton.addEventListener('click', () => {
                pinnedCurrencies = togglePinnedCurrency(pinnedCurrencies, currency.code);
                toolStorage.set(pinnedKey, JSON.stringify(pinnedCurrencies));
                render();
            });
            codeGroup.append(code, pinButton);
            label.append(name, codeGroup);
            const detail = document.createElement('dd');
            const output = document.createElement('output');
            output.id = `result${currency.code}`;
            output.setAttribute('for', 'currencyAmount sourceCurrency');
            const rate = document.createElement('small');
            detail.append(output, rate);
            card.append(label, detail);
            results.append(card);
            cards.set(currency.code, { card, output, rate, pinButton, name: currency.name });
        }

        const presetButtons = presetsContainer && typeof presetsContainer.querySelectorAll === 'function'
            ? Array.from(presetsContainer.querySelectorAll('.currency-preset-btn'))
            : [];

        function render() {
            const amount = parseAmount(amountInput.value);
            const source = sourceInput.value;
            const trimmedAmount = String(amountInput.value || '').trim();
            amountError.textContent = amount === null ? '請輸入 0～1,000,000,000,000 的金額，可包含小數。' : '';
            amountInput.setAttribute('aria-invalid', String(amount === null));
            for (const btn of presetButtons) {
                btn.classList.toggle('is-active', btn.dataset.amount === trimmedAmount);
            }
            for (const { code } of currencies) {
                const row = cards.get(code);
                const isPinned = pinnedCurrencies.includes(code);
                row.card.classList.toggle('is-base', code === source);
                row.card.classList.toggle('is-pinned', isPinned);
                row.card.style.order = computeCurrencyOrder(code, source, pinnedCurrencies);
                row.pinButton.classList.toggle('is-pinned', isPinned);
                row.pinButton.textContent = isPinned ? '★' : '☆';
                row.pinButton.setAttribute('aria-pressed', String(isPinned));
                row.pinButton.setAttribute('title', isPinned ? `取消釘選 ${row.name}` : `釘選 ${row.name}`);
                const value = amount === null ? null : code === source ? amount
                    : snapshot ? convert(amount, source, code, snapshot.rates) : null;
                row.output.textContent = value === null ? '—' : formatter.format(value);
                row.rate.textContent = code === source ? '原始金額' : snapshot
                    ? `1 ${source} ≈ ${rateFormatter.format(convert(1, source, code, snapshot.rates))} ${code}`
                    : '等待匯率資料';
            }
            for (const [element, timestamp] of [[updatedTime, snapshot?.updatedAt], [nextTime, snapshot?.nextUpdateAt]]) {
                element.textContent = timestamp ? timeFormatter.format(timestamp) : '尚未取得';
                if (timestamp) element.dateTime = new Date(timestamp).toISOString();
            }
        }

        function showStatus(message, kind = '') {
            status.textContent = message;
            status.dataset.kind = kind;
        }

        function showSnapshotStatus() {
            if (!snapshot) return;
            const overdue = Date.now() >= snapshot.nextUpdateAt;
            showStatus(failed ? '更新失敗，沿用已儲存匯率；請留意資料更新時間。'
                : overdue ? '匯率已過預計更新時間，暫用已儲存資料。'
                : '匯率已就緒，輸入金額即可自動換算。', failed || overdue ? 'warning' : '');
        }

        function updateButton() {
            refreshButton.disabled = inFlight || Date.now() < manualAvailableAt;
            refreshButton.textContent = inFlight ? '更新中…' : Date.now() < manualAvailableAt ? '稍後可再更新' : '更新匯率';
        }

        async function refresh() {
            if (inFlight) return;
            inFlight = true;
            lastAttempt = Date.now();
            manualAvailableAt = lastAttempt + 60000;
            updateButton();
            showStatus(snapshot ? '正在更新匯率，暫用已儲存資料…' : '正在取得匯率…');
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 10000);
            try {
                const response = await fetch(endpoint, {
                    signal: controller.signal, cache: 'no-store', headers: { Accept: 'application/json' }
                });
                if (!response.ok) throw new Error('Rate request failed');
                const payload = await response.json();
                const next = parseRates(payload);
                if (!next || (snapshot && next.updatedAt < snapshot.updatedAt)) throw new Error('Invalid rate data');
                snapshot = next;
                failed = false;
                toolStorage.set(cacheKey, JSON.stringify({ payload, fetchedAt: Date.now() }));
                showSnapshotStatus();
            } catch {
                failed = true;
                if (snapshot) showSnapshotStatus();
                else showStatus('無法取得匯率，請確認網路後按「更新匯率」重試。', 'error');
            } finally {
                clearTimeout(timer);
                inFlight = false;
                render();
                updateButton();
            }
        }

        function saveAndRender() {
            const savedAmount = toolStorage.getJSON(settingsKey)?.amount;
            const amount = parseAmount(amountInput.value) !== null ? amountInput.value
                : parseAmount(savedAmount) !== null ? savedAmount : '1000';
            toolStorage.set(settingsKey, JSON.stringify({ amount, source: sourceInput.value }));
            render();
        }

        function checkForUpdate() {
            updateButton();
            if (document.hidden || inFlight) return;
            if ((!snapshot || Date.now() >= snapshot.nextUpdateAt) && Date.now() - lastAttempt >= hour) void refresh();
            else if (snapshot) showSnapshotStatus();
        }

        amountInput.addEventListener('input', saveAndRender);
        sourceInput.addEventListener('change', saveAndRender);
        for (const btn of presetButtons) {
            btn.addEventListener('click', () => {
                if (!btn.dataset.amount) return;
                amountInput.value = btn.dataset.amount;
                saveAndRender();
            });
        }
        refreshButton.addEventListener('click', () => { if (Date.now() >= manualAvailableAt) void refresh(); });
        document.addEventListener('visibilitychange', checkForUpdate);
        window.addEventListener('online', checkForUpdate);
        render();
        if (snapshot) showSnapshotStatus();
        if (!snapshot || (Date.now() >= snapshot.nextUpdateAt && Date.now() - lastAttempt >= hour)) void refresh();
        // Inspect expiry locally; request only when due, with at most one automatic attempt per hour.
        setInterval(checkForUpdate, 60000);
    }

    return { currencies, PRESET_AMOUNTS, parseAmount, parseRates, convert, togglePinnedCurrency, computeCurrencyOrder, init };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CurrencyConverter;
if (typeof document !== 'undefined') CurrencyConverter.init();
