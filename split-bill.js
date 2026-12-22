const SplitBill = (() => {
    const STORAGE_KEY = 'splitBillState';
    const FX_CACHE_KEY = 'currencyConverterRates';
    const FX_ENDPOINT = 'https://open.er-api.com/v6/latest/TWD';
    const CURRENCIES = [
        { code: 'TWD', name: '新台幣', decimals: 0 },
        { code: 'JPY', name: '日幣', decimals: 0 },
        { code: 'KRW', name: '韓圜', decimals: 0 },
        { code: 'CNY', name: '人民幣', decimals: 2 },
        { code: 'THB', name: '泰銖', decimals: 2 },
        { code: 'MYR', name: '馬來西亞令吉', decimals: 2 }
    ];
    const CURRENCY_MAP = new Map(CURRENCIES.map((c) => [c.code, c]));

    function roundMoney(value) {
        return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
    }

    function extractValidRates(cached) {
        const ratesObj = cached?.payload?.rates || cached?.rates;
        if (!ratesObj || ratesObj.TWD !== 1) return null;
        const valid = {};
        for (const { code } of CURRENCIES) {
            const rate = ratesObj[code];
            if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
                valid[code] = rate;
            }
        }
        return valid.TWD === 1 ? valid : null;
    }

    function convertAmount(amount, fromCurrency, toCurrency, rates) {
        if (!Number.isFinite(amount) || amount < 0) return null;
        if (fromCurrency === toCurrency) return amount;
        if (!rates || !Number.isFinite(rates[fromCurrency]) || rates[fromCurrency] <= 0
            || !Number.isFinite(rates[toCurrency]) || rates[toCurrency] <= 0) {
            return null;
        }
        return amount * (rates[toCurrency] / rates[fromCurrency]);
    }

    function simplifyDebts(perMember) {
        const debtors = [];
        const creditors = [];
        for (const item of perMember) {
            const net = roundMoney(item.net);
            if (net < -0.01) debtors.push({ name: item.name, amount: -net });
            else if (net > 0.01) creditors.push({ name: item.name, amount: net });
        }

        debtors.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
        creditors.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

        const transfers = [];
        let i = 0;
        let j = 0;
        while (i < debtors.length && j < creditors.length) {
            const debtor = debtors[i];
            const creditor = creditors[j];
            const amount = roundMoney(Math.min(debtor.amount, creditor.amount));
            if (amount > 0.01) {
                transfers.push({ from: debtor.name, to: creditor.name, amount });
            }
            debtor.amount = roundMoney(debtor.amount - amount);
            creditor.amount = roundMoney(creditor.amount - amount);
            if (debtor.amount <= 0.01) i++;
            if (creditor.amount <= 0.01) j++;
        }
        return transfers;
    }

    function calculateSettlement(members, expenses, { settleCurrency = 'TWD', rates = null } = {}) {
        const cleanMembers = Array.from(new Set(
            (Array.isArray(members) ? members : [])
                .map((m) => String(m || '').trim())
                .filter(Boolean)
        ));
        const paidMap = new Map(cleanMembers.map((m) => [m, 0]));
        const owedMap = new Map(cleanMembers.map((m) => [m, 0]));
        const missingRatesSet = new Set();
        let totalSpent = 0;
        let validExpenseCount = 0;

        for (const exp of Array.isArray(expenses) ? expenses : []) {
            const rawAmount = Number(exp?.amount);
            const feePct = Number.isFinite(Number(exp?.serviceFeePct)) ? Math.max(0, Number(exp.serviceFeePct)) : 0;
            const currency = CURRENCY_MAP.has(exp?.currency) ? exp.currency : settleCurrency;
            if (!Number.isFinite(rawAmount) || rawAmount <= 0) continue;

            const payer = paidMap.has(exp?.payer) ? exp.payer : cleanMembers[0];
            if (!payer) continue;

            const participants = Array.isArray(exp?.participants) && exp.participants.length > 0
                ? exp.participants.filter((p) => owedMap.has(p))
                : cleanMembers;
            if (participants.length === 0) continue;

            const effectiveRaw = rawAmount * (1 + feePct / 100);
            const converted = convertAmount(effectiveRaw, currency, settleCurrency, rates);
            if (converted === null) {
                missingRatesSet.add(currency);
                continue;
            }

            totalSpent += converted;
            validExpenseCount++;
            paidMap.set(payer, paidMap.get(payer) + converted);
            const share = converted / participants.length;
            for (const person of participants) {
                owedMap.set(person, owedMap.get(person) + share);
            }
        }

        const perMember = cleanMembers.map((name) => {
            const paid = roundMoney(paidMap.get(name) || 0);
            const owed = roundMoney(owedMap.get(name) || 0);
            const net = roundMoney(paid - owed);
            return { name, paid, owed, net };
        });

        return {
            settleCurrency,
            totalSpent: roundMoney(totalSpent),
            validExpenseCount,
            perMember,
            transfers: simplifyDebts(perMember),
            missingRates: Array.from(missingRatesSet)
        };
    }

    function formatCurrencyValue(amount, currencyCode) {
        const meta = CURRENCY_MAP.get(currencyCode) || { decimals: 0 };
        const decimals = meta.decimals;
        const formatter = new Intl.NumberFormat('zh-TW', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
        return formatter.format(decimals === 0 ? Math.round(amount) : roundMoney(amount));
    }

    function formatSettlementReport(tripTitle, settlement, expenses = []) {
        const title = String(tripTitle || '').trim() || '聚餐／旅遊分帳結算';
        const curr = settlement.settleCurrency || 'TWD';
        const lines = [
            `🍽️ ${title}（結算幣別：${curr}）`,
            `總花費：${formatCurrencyValue(settlement.totalSpent, curr)} ${curr}（共 ${settlement.validExpenseCount} 筆）`
        ];

        if (settlement.transfers.length > 0) {
            lines.push('', '【建議轉帳清單（最少轉帳）】');
            for (const tx of settlement.transfers) {
                lines.push(`• ${tx.from} → ${tx.to}：${formatCurrencyValue(tx.amount, curr)} ${curr}`);
            }
        } else {
            lines.push('', '【建議轉帳清單】', '• 目前已結清，無需轉帳！');
        }

        if (settlement.perMember.length > 0) {
            lines.push('', '【各人收支明細】');
            for (const m of settlement.perMember) {
                const netPrefix = m.net > 0.01 ? '應收 +' : m.net < -0.01 ? '應付 -' : '已平 ';
                const absNet = Math.abs(m.net);
                lines.push(
                    `• ${m.name}：先付 ${formatCurrencyValue(m.paid, curr)} / 應攤 ${formatCurrencyValue(m.owed, curr)}（${netPrefix}${formatCurrencyValue(absNet, curr)} ${curr}）`
                );
            }
        }

        if (Array.isArray(expenses) && expenses.length > 0) {
            lines.push('', '【消費明細】');
            for (const exp of expenses) {
                const feeNote = Number(exp.serviceFeePct) > 0 ? `（含 ${exp.serviceFeePct}% 服務費）` : '';
                lines.push(`• ${exp.title || '未命名消費'}：${exp.amount} ${exp.currency}${feeNote}（${exp.payer} 先付）`);
            }
        }

        return lines.join('\n');
    }

    function init() {
        if (typeof document === 'undefined') return;
        const tripTitleInput = document.getElementById('tripTitleInput');
        const settleCurrencySelect = document.getElementById('settleCurrencySelect');
        const fxStatusText = document.getElementById('fxStatusText');
        const fetchFxBtn = document.getElementById('fetchFxBtn');
        const memberNameInput = document.getElementById('memberNameInput');
        const addMemberBtn = document.getElementById('addMemberBtn');
        const membersChips = document.getElementById('membersChips');
        const expTitleInput = document.getElementById('expTitleInput');
        const expAmountInput = document.getElementById('expAmountInput');
        const expCurrencySelect = document.getElementById('expCurrencySelect');
        const expPayerSelect = document.getElementById('expPayerSelect');
        const expFeeInput = document.getElementById('expFeeInput');
        const feeQuickBtns = Array.from(document.querySelectorAll('.fee-quick-btn'));
        const expParticipantsBox = document.getElementById('expParticipantsBox');
        const addExpenseBtn = document.getElementById('addExpenseBtn');
        const expenseListEl = document.getElementById('expenseList');
        const totalSpentDisplay = document.getElementById('totalSpentDisplay');
        const transferListEl = document.getElementById('transferList');
        const memberSummaryEl = document.getElementById('memberSummary');
        const copyReportBtn = document.getElementById('copyReportBtn');
        const clearAllBtn = document.getElementById('clearAllBtn');

        if (!membersChips || !expenseListEl) return;

        const defaultState = {
            tripTitle: '週末聚餐分帳',
            settleCurrency: 'TWD',
            members: ['安姆', '小明', '小華'],
            expenses: []
        };

        const saved = typeof toolStorage !== 'undefined' ? toolStorage.getJSON(STORAGE_KEY) : null;
        const state = {
            tripTitle: typeof saved?.tripTitle === 'string' ? saved.tripTitle : defaultState.tripTitle,
            settleCurrency: CURRENCY_MAP.has(saved?.settleCurrency) ? saved.settleCurrency : defaultState.settleCurrency,
            members: Array.isArray(saved?.members) && saved.members.length > 0 ? saved.members : [...defaultState.members],
            expenses: Array.isArray(saved?.expenses) ? saved.expenses : []
        };

        let selectedParticipants = new Set(state.members);
        let fxRates = extractValidRates(typeof toolStorage !== 'undefined' ? toolStorage.getJSON(FX_CACHE_KEY) : null);

        tripTitleInput.value = state.tripTitle;
        settleCurrencySelect.value = state.settleCurrency;
        expCurrencySelect.value = state.settleCurrency;

        function persist() {
            if (typeof toolStorage !== 'undefined') {
                toolStorage.set(STORAGE_KEY, JSON.stringify(state));
            }
        }

        function updateFxStatus(customMessage) {
            if (!fxStatusText) return;
            if (customMessage) {
                fxStatusText.textContent = customMessage;
                return;
            }
            if (fxRates) {
                fxStatusText.textContent = '✅ 已同步六幣匯率快取（跨國消費將自動換算）';
            } else {
                fxStatusText.textContent = '💡 尚無本機匯率快取；若含外幣消費可點右側「同步匯率」';
            }
        }

        function renderMembersUI() {
            membersChips.innerHTML = '';
            for (const name of state.members) {
                const chip = document.createElement('span');
                chip.className = 'member-chip';
                const text = document.createElement('span');
                text.textContent = name;
                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.className = 'chip-remove-btn';
                removeBtn.textContent = '×';
                removeBtn.setAttribute('aria-label', `移除成員 ${name}`);
                removeBtn.addEventListener('click', () => {
                    if (state.members.length <= 2) {
                        alert('分帳至少需要 2 位成員喔！');
                        return;
                    }
                    state.members = state.members.filter((m) => m !== name);
                    selectedParticipants.delete(name);
                    if (selectedParticipants.size === 0) {
                        state.members.forEach((m) => selectedParticipants.add(m));
                    }
                    state.expenses = state.expenses
                        .filter((e) => e.payer !== name)
                        .map((e) => ({
                            ...e,
                            participants: (e.participants || []).filter((p) => p !== name)
                        }));
                    persist();
                    renderAll();
                });
                chip.append(text, removeBtn);
                membersChips.appendChild(chip);
            }

            const prevPayer = expPayerSelect.value;
            expPayerSelect.innerHTML = '';
            for (const name of state.members) {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                expPayerSelect.appendChild(opt);
            }
            if (state.members.includes(prevPayer)) {
                expPayerSelect.value = prevPayer;
            }

            expParticipantsBox.innerHTML = '';
            for (const name of state.members) {
                const label = document.createElement('label');
                label.className = 'participant-toggle';
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.checked = selectedParticipants.has(name);
                checkbox.addEventListener('change', () => {
                    if (checkbox.checked) selectedParticipants.add(name);
                    else selectedParticipants.delete(name);
                });
                const span = document.createElement('span');
                span.textContent = name;
                label.append(checkbox, span);
                expParticipantsBox.appendChild(label);
            }
        }

        function renderExpensesUI() {
            expenseListEl.innerHTML = '';
            if (state.expenses.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'empty-hint';
                empty.textContent = '尚未新增消費明細，填寫上方表單即可即時算出最少轉帳方案。';
                expenseListEl.appendChild(empty);
                return;
            }
            for (const exp of state.expenses) {
                const row = document.createElement('div');
                row.className = 'expense-row';
                const info = document.createElement('div');
                info.className = 'expense-info';
                const title = document.createElement('strong');
                title.textContent = exp.title || '未命名消費';
                const feeNote = Number(exp.serviceFeePct) > 0 ? ` + ${exp.serviceFeePct}% 服務費` : '';
                const sub = document.createElement('span');
                sub.className = 'expense-meta';
                sub.textContent = `${exp.payer} 先付 ${exp.amount} ${exp.currency}${feeNote} ｜ 分攤：${(exp.participants || []).join('、')}`;
                info.append(title, sub);

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'opt-del';
                delBtn.textContent = '刪除';
                delBtn.addEventListener('click', () => {
                    state.expenses = state.expenses.filter((item) => item.id !== exp.id);
                    persist();
                    renderAll();
                });

                row.append(info, delBtn);
                expenseListEl.appendChild(row);
            }
        }

        function renderSettlementUI() {
            const settlement = calculateSettlement(state.members, state.expenses, {
                settleCurrency: state.settleCurrency,
                rates: fxRates
            });

            totalSpentDisplay.textContent = `${formatCurrencyValue(settlement.totalSpent, settlement.settleCurrency)} ${settlement.settleCurrency}`;

            transferListEl.innerHTML = '';
            if (settlement.missingRates.length > 0) {
                const warn = document.createElement('div');
                warn.className = 'settlement-warning';
                warn.textContent = `⚠️ 缺少 ${settlement.missingRates.join('、')} 匯率快取，請點擊「同步匯率」以計入外幣消費。`;
                transferListEl.appendChild(warn);
            }

            if (settlement.transfers.length === 0) {
                const ok = document.createElement('p');
                ok.className = 'empty-hint';
                ok.textContent = state.expenses.length === 0 ? '新增消費後會自動顯示最簡轉帳清單。' : '✨ 目前收支已平衡，無需轉帳！';
                transferListEl.appendChild(ok);
            } else {
                for (const tx of settlement.transfers) {
                    const item = document.createElement('div');
                    item.className = 'transfer-card';
                    const route = document.createElement('span');
                    route.className = 'transfer-route';
                    route.textContent = `${tx.from} ➔ ${tx.to}`;
                    const amt = document.createElement('strong');
                    amt.className = 'transfer-amount';
                    amt.textContent = `${formatCurrencyValue(tx.amount, settlement.settleCurrency)} ${settlement.settleCurrency}`;
                    item.append(route, amt);
                    transferListEl.appendChild(item);
                }
            }

            memberSummaryEl.innerHTML = '';
            for (const m of settlement.perMember) {
                const card = document.createElement('div');
                card.className = 'member-balance-row';
                const name = document.createElement('span');
                name.className = 'balance-name';
                name.textContent = m.name;
                const detail = document.createElement('span');
                detail.className = 'balance-detail';
                detail.textContent = `先付 ${formatCurrencyValue(m.paid, settlement.settleCurrency)} ｜ 應攤 ${formatCurrencyValue(m.owed, settlement.settleCurrency)}`;
                const badge = document.createElement('span');
                badge.className = `balance-net ${m.net > 0.01 ? 'is-pos' : m.net < -0.01 ? 'is-neg' : 'is-zero'}`;
                badge.textContent = m.net > 0.01
                    ? `應收 +${formatCurrencyValue(m.net, settlement.settleCurrency)}`
                    : m.net < -0.01
                        ? `應付 -${formatCurrencyValue(Math.abs(m.net), settlement.settleCurrency)}`
                        : '已結清';
                card.append(name, detail, badge);
                memberSummaryEl.appendChild(card);
            }
        }

        function renderAll() {
            renderMembersUI();
            renderExpensesUI();
            renderSettlementUI();
            updateFxStatus();
        }

        tripTitleInput.addEventListener('input', () => {
            state.tripTitle = tripTitleInput.value;
            persist();
        });

        settleCurrencySelect.addEventListener('change', () => {
            state.settleCurrency = settleCurrencySelect.value;
            persist();
            renderSettlementUI();
        });

        addMemberBtn.addEventListener('click', () => {
            const name = memberNameInput.value.trim();
            if (!name) return;
            if (state.members.includes(name)) {
                alert('這位成員已經在名單中囉！');
                return;
            }
            state.members.push(name);
            selectedParticipants.add(name);
            memberNameInput.value = '';
            persist();
            renderAll();
        });

        memberNameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addMemberBtn.click();
            }
        });

        for (const btn of feeQuickBtns) {
            btn.addEventListener('click', () => {
                expFeeInput.value = btn.dataset.fee || '0';
            });
        }

        addExpenseBtn.addEventListener('click', () => {
            const amount = Number(expAmountInput.value);
            if (!Number.isFinite(amount) || amount <= 0) {
                alert('請輸入大於 0 的消費金額！');
                return;
            }
            const participants = state.members.filter((m) => selectedParticipants.has(m));
            if (participants.length === 0) {
                alert('請至少勾選 1 位分攤成員！');
                return;
            }
            const feePct = Math.max(0, Number(expFeeInput.value) || 0);
            state.expenses.unshift({
                id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                title: expTitleInput.value.trim() || `消費 #${state.expenses.length + 1}`,
                payer: expPayerSelect.value || state.members[0],
                amount,
                serviceFeePct: feePct,
                currency: expCurrencySelect.value || state.settleCurrency,
                participants
            });
            expTitleInput.value = '';
            expAmountInput.value = '';
            if (typeof toolAudio !== 'undefined') {
                toolAudio.unlock();
                toolAudio.tick();
            }
            persist();
            renderAll();
        });

        fetchFxBtn.addEventListener('click', async () => {
            fetchFxBtn.disabled = true;
            updateFxStatus('⏳ 正在取得最新匯率…');
            try {
                const response = await fetch(FX_ENDPOINT, { cache: 'no-store', headers: { Accept: 'application/json' } });
                if (!response.ok) throw new Error('FX request failed');
                const payload = await response.json();
                const parsed = extractValidRates({ payload });
                if (!parsed) throw new Error('Invalid FX payload');
                fxRates = parsed;
                if (typeof toolStorage !== 'undefined') {
                    toolStorage.set(FX_CACHE_KEY, JSON.stringify({ payload, fetchedAt: Date.now() }));
                }
                renderSettlementUI();
                updateFxStatus('✅ 已成功更新並同步最新六幣匯率！');
            } catch {
                updateFxStatus('⚠️ 無法取得線上匯率，若已有快取將繼續沿用。');
            } finally {
                fetchFxBtn.disabled = false;
            }
        });

        copyReportBtn.addEventListener('click', async () => {
            const settlement = calculateSettlement(state.members, state.expenses, {
                settleCurrency: state.settleCurrency,
                rates: fxRates
            });
            const report = formatSettlementReport(state.tripTitle, settlement, state.expenses);
            const copied = typeof ListIO !== 'undefined' ? await ListIO.copyText(report) : false;
            copyReportBtn.textContent = copied ? '✅ 已複製 LINE 分帳明細！' : '❌ 複製失敗';
            setTimeout(() => {
                copyReportBtn.textContent = '📋 複製 LINE 分帳結算';
            }, 1800);
        });

        clearAllBtn.addEventListener('click', () => {
            if (state.expenses.length === 0) return;
            if (!confirm('確定要清空所有消費明細嗎？（成員名單會保留）')) return;
            state.expenses = [];
            persist();
            renderAll();
        });

        renderAll();
    }

    return {
        CURRENCIES,
        roundMoney,
        extractValidRates,
        convertAmount,
        simplifyDebts,
        calculateSettlement,
        formatCurrencyValue,
        formatSettlementReport,
        init
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = SplitBill;
if (typeof document !== 'undefined') SplitBill.init();
