const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { currencies, parseAmount, parseRates, convert } = require('../currency-converter.js');
const root = path.join(__dirname, '..');
const hour = 3600000;
const now = Date.UTC(2026, 9, 21, 3);
// Synthetic fixtures, never used as fallback rates by the application.
function payload(overrides = {}) {
    return {
        result: 'success', base_code: 'TWD',
        time_last_update_unix: (now - 3 * hour) / 1000,
        time_next_update_unix: (now + 21 * hour) / 1000,
        rates: { TWD: 1, JPY: 5, KRW: 40, CNY: 0.2, THB: 1.1, MYR: 0.14 },
        ...overrides
    };
}

test('all 36 currency pairs convert via a common base and round-trip correctly', () => {
    const rates = payload().rates;
    for (const { code: from } of currencies) for (const { code: to } of currencies) {
        const converted = convert(1234.56, from, to, rates);
        assert.ok(Math.abs(converted - 1234.56 * rates[to] / rates[from]) < 1e-8);
        assert.ok(Math.abs(convert(converted, to, from, rates) - 1234.56) < 1e-8);
        assert.equal(convert(0, from, to, rates), 0);
    }
    assert.equal(convert(1000, 'JPY', 'TWD', rates), 200);
    assert.equal(convert(1000, 'KRW', 'JPY', rates), 125);
    assert.equal(convert(1000, 'CNY', 'THB', rates), 5500);
    assert.equal(convert(1000, 'TWD', 'MYR', rates), 140);
});

test('amount validation accepts zero and decimals but rejects malformed or excessive amounts', () => {
    for (const value of ['0', '1000', ' 12.34 ', '.5', '1.', '1000000000000']) assert.equal(parseAmount(value), Number(value));
    for (const value of ['', ' ', '-1', 'Infinity', 'NaN', '1e3', '1,000', '12元', '1.2.3', '1000000000001', null, 12]) {
        assert.equal(parseAmount(value), null, String(value));
    }
    for (const [amount, from, to, rates] of [
        [-1, 'TWD', 'JPY', payload().rates], [Infinity, 'TWD', 'JPY', payload().rates],
        [1, 'USD', 'TWD', payload().rates], [1, 'TWD', 'USD', payload().rates],
        [1, 'TWD', 'JPY', { TWD: 1, JPY: 0 }], [1, 'TWD', 'JPY', {}]
    ]) assert.equal(convert(amount, from, to, rates), null);
});

test('rate validation rejects errors, missing currencies, invalid rates and timestamps', () => {
    assert.ok(parseRates(payload(), now));
    assert.ok(parseRates(payload({ time_next_update_unix: (now - hour) / 1000 }), now), 'expired valid data can be used with a warning');
    for (const data of [null, {}, payload({ result: 'error' }), payload({ base_code: 'USD' }),
        payload({ time_last_update_unix: '123' }), payload({ time_last_update_unix: (now + hour) / 1000 }),
        payload({ time_next_update_unix: 0 }), payload({ time_next_update_unix: (now + 100 * hour) / 1000 })]) {
        assert.equal(parseRates(data, now), null);
    }
    for (const code of currencies.map(currency => currency.code)) for (const value of [undefined, null, 0, -1, Infinity, '5']) {
        assert.equal(parseRates(payload({ rates: { ...payload().rates, [code]: value } }), now), null);
    }
    assert.equal(parseRates(payload({ rates: { ...payload().rates, TWD: 2 } }), now), null);
});

function element(value = '') {
    return {
        value, textContent: '', children: [], dataset: {}, style: {}, attributes: {}, events: {},
        classList: { toggle() {} },
        append(...children) { this.children.push(...children); },
        setAttribute(key, value) { this.attributes[key] = value; },
        addEventListener(type, fn) { this.events[type] = fn; }
    };
}

function load({ cache, settings, blocked = false, storedRaw, response = payload(), failure = false, pending = false } = {}) {
    let time = now;
    const elements = Object.fromEntries(['currencyAmount', 'sourceCurrency', 'amountError', 'currencyResults', 'rateStatus', 'refreshRates', 'rateUpdated', 'rateNextUpdate'].map(id => [id, element()]));
    elements.currencyAmount.value = '1000';
    elements.sourceCurrency.value = 'TWD';
    const stored = new Map();
    if (cache) stored.set('currencyConverterRates', JSON.stringify(cache));
    if (settings) stored.set('currencyConverterSettings', JSON.stringify(settings));
    if (storedRaw) stored.set('currencyConverterRates', storedRaw);
    const calls = [], timers = new Map(), intervals = [], events = {};
    let timerId = 0, resolveRequest;
    const sandbox = {
        Date: class extends Date { static now() { return time; } }, Intl, AbortController,
        document: { hidden: false, getElementById: id => elements[id], createElement: () => element(), addEventListener: (type, fn) => { events[type] = fn; } },
        localStorage: {
            getItem: key => { if (blocked) throw new Error('blocked'); return stored.get(key) ?? null; },
            setItem: (key, value) => { if (blocked) throw new Error('blocked'); stored.set(key, value); }
        },
        setTimeout: (fn, delay) => { const id = ++timerId; timers.set(id, { fn, delay }); return id; },
        clearTimeout: id => timers.delete(id),
        setInterval: fn => intervals.push(fn),
        addEventListener: (type, fn) => { events[type] = fn; },
        fetch: async (url, options) => {
            calls.push({ url, options });
            if (pending) await new Promise((resolve, reject) => {
                resolveRequest = resolve;
                options.signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true });
            });
            if (failure) throw new Error('offline');
            return { ok: true, json: async () => response };
        }
    };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    for (const filename of ['storage.js', 'currency-converter.js']) vm.runInContext(fs.readFileSync(path.join(root, filename), 'utf8'), sandbox);
    return {
        elements, stored, calls, timers, events, intervals,
        advance(ms) { time += ms; }, resolve() { resolveRequest(); },
        output(code) { return elements.currencyResults.children.flatMap(card => card.children[1].children).find(child => child.id === `result${code}`)?.textContent; }
    };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('first load fetches once, converts and saves validated data and settings', async () => {
    const app = load();
    await settle();
    assert.equal(app.calls.length, 1);
    assert.equal(app.calls[0].url, 'https://open.er-api.com/v6/latest/TWD');
    assert.equal(app.calls[0].options.cache, 'no-store');
    assert.equal(app.output('JPY'), '5,000.00');
    assert.equal(app.output('KRW'), '40,000.00');
    assert.ok(app.stored.has('currencyConverterRates'));
    assert.match(app.elements.rateUpdated.textContent, /08:00/);
    app.elements.sourceCurrency.value = 'JPY';
    app.elements.sourceCurrency.events.change();
    assert.equal(app.output('TWD'), '200.00');
    app.elements.currencyAmount.value = '0';
    app.elements.currencyAmount.events.input();
    assert.equal(app.output('THB'), '0.00');
    assert.deepEqual(JSON.parse(app.stored.get('currencyConverterSettings')), { amount: '0', source: 'JPY' });
    app.elements.currencyAmount.value = '-2';
    app.elements.currencyAmount.events.input();
    assert.equal(app.output('TWD'), '—');
    assert.equal(app.elements.currencyAmount.attributes['aria-invalid'], 'true');
    assert.equal(JSON.parse(app.stored.get('currencyConverterSettings')).amount, '0');
});

test('fresh cache restores preferences without a request and expiry triggers one automatic update', async () => {
    const app = load({ cache: { payload: payload(), fetchedAt: now }, settings: { amount: '50', source: 'CNY' } });
    assert.equal(app.calls.length, 0);
    assert.equal(app.output('TWD'), '250.00');
    app.advance(22 * hour);
    app.intervals[0]();
    app.intervals[0]();
    assert.equal(app.calls.length, 1);
    await settle();
    app.intervals[0]();
    assert.equal(app.calls.length, 1, 'no repeat before hourly retry even if upstream still returns expired data');
    assert.equal(app.elements.rateStatus.dataset.kind, 'warning');
});

test('network failure keeps expired cache with a warning and retries automatically after an hour', async () => {
    const oldPayload = payload({ time_next_update_unix: (now - hour) / 1000 });
    const app = load({ cache: { payload: oldPayload, fetchedAt: now - 2 * hour }, failure: true });
    await settle();
    assert.equal(app.output('JPY'), '5,000.00');
    assert.match(app.elements.rateStatus.textContent, /更新失敗/);
    assert.equal(app.elements.rateStatus.dataset.kind, 'warning');
    app.intervals[0]();
    assert.equal(app.calls.length, 1);
    app.advance(hour);
    app.intervals[0]();
    await settle();
    assert.equal(app.calls.length, 2);
});

test('offline first use and corrupt cache show no invented converted values', async () => {
    for (const storedRaw of [undefined, '{broken', JSON.stringify({ payload: { result: 'success' } })]) {
        const app = load({ failure: true, storedRaw });
        await settle();
        assert.equal(app.output('TWD'), '1,000.00');
        assert.equal(app.output('JPY'), '—');
        assert.equal(app.elements.rateStatus.dataset.kind, 'error');
        assert.equal(app.stored.has('currencyConverterRates'), Boolean(storedRaw));
    }
});

test('blocked storage and malformed preferences do not prevent online conversion', async () => {
    for (const options of [{ blocked: true }, { settings: { amount: '-2', source: 'USD' } }]) {
        const app = load(options);
        await settle();
        assert.equal(app.output('CNY'), '200.00');
        assert.equal(app.elements.sourceCurrency.value, 'TWD');
    }
});

test('invalid or older API responses never replace the last valid snapshot', async () => {
    const cache = { payload: payload(), fetchedAt: now };
    for (const response of [payload({ rates: { TWD: 1 } }), payload({ time_last_update_unix: (now - 4 * hour) / 1000 })]) {
        const app = load({ cache, response });
        app.elements.refreshRates.events.click();
        await settle();
        assert.equal(app.output('KRW'), '40,000.00');
        assert.match(app.elements.rateStatus.textContent, /更新失敗/);
        assert.deepEqual(JSON.parse(app.stored.get('currencyConverterRates')), cache);
    }
});

test('requests time out, prevent concurrent refreshes, and allow manual retry after cooldown', async () => {
    const app = load({ pending: true });
    app.elements.refreshRates.events.click();
    assert.equal(app.calls.length, 1);
    assert.equal(app.elements.refreshRates.disabled, true);
    const timeout = [...app.timers.values()].find(timer => timer.delay === 10000);
    timeout.fn();
    await settle();
    assert.equal(app.calls[0].options.signal.aborted, true);
    assert.equal(app.elements.rateStatus.dataset.kind, 'error');
    assert.equal(app.timers.size, 0);
    app.elements.refreshRates.events.click();
    assert.equal(app.calls.length, 1);
    app.advance(60000);
    app.intervals[0]();
    assert.equal(app.elements.refreshRates.disabled, false);
    app.elements.refreshRates.events.click();
    app.resolve();
    await settle();
    assert.equal(app.calls.length, 2);
    assert.equal(app.output('JPY'), '5,000.00');
});
