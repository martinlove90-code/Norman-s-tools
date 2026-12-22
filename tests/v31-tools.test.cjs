const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SplitBill = require('../split-bill.js');
const TeamMaker = require('../team-maker.js');
const LottoTool = require('../lotto-tool.js');

const root = path.join(__dirname, '..');

test('SplitBill computes service fees, multi-currency FX conversion, and minimum transfers', () => {
    const rates = { TWD: 1, JPY: 5, KRW: 40, CNY: 0.2, THB: 1.1, MYR: 0.14 };
    const members = ['安姆', '小明', '小華'];
    const expenses = [
        // 1000 TWD + 10% service fee = 1100 TWD paid by 安姆, shared by all 3 (366.67 each)
        { title: '聚餐', payer: '安姆', amount: 1000, serviceFeePct: 10, currency: 'TWD', participants: members },
        // 5000 JPY = 1000 TWD paid by 小明, shared by 小明 & 小華 (500 TWD each)
        { title: '拉麵', payer: '小明', amount: 5000, serviceFeePct: 0, currency: 'JPY', participants: ['小明', '小華'] }
    ];

    const result = SplitBill.calculateSettlement(members, expenses, { settleCurrency: 'TWD', rates });
    assert.equal(result.totalSpent, 2100);
    assert.equal(result.validExpenseCount, 2);
    assert.deepEqual(result.missingRates, []);

    // Total paid = 1100 + 1000 = 2100; net balances sum to ~0
    const netSum = result.perMember.reduce((s, m) => s + m.net, 0);
    assert.ok(Math.abs(netSum) <= 0.05);

    // Minimum transfers: 小華 is the only debtor (owes 866.67 total), pays 安姆 (733.33) & 小明 (133.33)
    assert.equal(result.transfers.length, 2);
    assert.equal(result.transfers[0].from, '小華');
    assert.equal(result.transfers[0].to, '安姆');
    assert.ok(Math.abs(result.transfers[0].amount - 733.33) < 0.05);
    assert.equal(result.transfers[1].from, '小華');
    assert.equal(result.transfers[1].to, '小明');
    assert.ok(Math.abs(result.transfers[1].amount - 133.33) < 0.05);

    const report = SplitBill.formatSettlementReport('東京之旅', result, expenses);
    assert.ok(report.includes('東京之旅'));
    assert.ok(report.includes('小華 → 安姆'));
});

test('SplitBill collapses multi-step chains into a single minimum transfer and flags missing FX rates', () => {
    const members = ['A', 'B', 'C'];
    // A pays 300 for B, B pays 300 for C => net: A +300, B 0, C -300 => only 1 transfer C -> A!
    const chain = SplitBill.calculateSettlement(members, [
        { title: '票1', payer: 'A', amount: 300, serviceFeePct: 0, currency: 'TWD', participants: ['B'] },
        { title: '票2', payer: 'B', amount: 300, serviceFeePct: 0, currency: 'TWD', participants: ['C'] }
    ]);
    assert.deepEqual(chain.transfers, [{ from: 'C', to: 'A', amount: 300 }]);

    // Missing rates must not invent values
    const missing = SplitBill.calculateSettlement(members, [
        { title: '海外', payer: 'A', amount: 1000, serviceFeePct: 0, currency: 'JPY', participants: members }
    ], { settleCurrency: 'TWD', rates: null });
    assert.equal(missing.totalSpent, 0);
    assert.deepEqual(missing.missingRates, ['JPY']);
});

test('TeamMaker creates balanced teams by count or size, assigns captains, and formats LINE roster', () => {
    const roster = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const fixedRng = () => 0.42;

    const byCount = TeamMaker.createTeams(roster, { mode: 'byCount', value: 3, pickCaptain: true, rng: fixedRng });
    assert.equal(byCount.length, 3);
    assert.deepEqual(byCount.map((t) => t.members.length), [3, 2, 2]);
    assert.equal(byCount.flatMap((t) => t.members).sort().join(''), 'ABCDEFG');
    assert.ok(byCount.every((t) => t.captain === t.members[0]));

    const bySize = TeamMaker.createTeams(roster, { mode: 'bySize', value: 2, rng: fixedRng });
    assert.equal(bySize.length, 4);
    assert.deepEqual(bySize.map((t) => t.members.length), [2, 2, 2, 1]);

    const report = TeamMaker.formatTeamsReport(byCount, '週六羽球');
    assert.ok(report.includes('週六羽球（共 7 人，分成 3 組）'));
    assert.ok(report.includes('👑'));
});

test('LottoTool draws valid numbers across Big Lotto, Power Lotto, Daily 539, and 4-Star Lotto', () => {
    const bigSets = LottoTool.drawSets('big', 5);
    assert.equal(bigSets.length, 5);
    for (const set of bigSets) {
        assert.equal(set.main.length, 6);
        assert.equal(new Set(set.main).size, 6);
        assert.ok(set.main.every((n) => n >= 1 && n <= 49));
        assert.deepEqual(set.main, [...set.main].sort((a, b) => a - b));
        assert.equal(set.special, null);
    }

    const power = LottoTool.drawOneSet('power');
    assert.equal(power.main.length, 6);
    assert.equal(new Set(power.main).size, 6);
    assert.ok(power.main.every((n) => n >= 1 && n <= 38));
    assert.ok(power.special >= 1 && power.special <= 8);

    const d539 = LottoTool.drawOneSet('daily539');
    assert.equal(d539.main.length, 5);
    assert.equal(new Set(d539.main).size, 5);
    assert.ok(d539.main.every((n) => n >= 1 && n <= 39));

    const star4 = LottoTool.drawOneSet('star4', () => 0.7);
    assert.deepEqual(star4.main, [7, 7, 7, 7]);
    assert.deepEqual(star4.mainFormatted, ['7', '7', '7', '7']);

    const copyText = LottoTool.formatCopyText('power', [power]);
    assert.ok(copyText.includes('威力彩'));
    assert.ok(copyText.includes('第二區'));
});

test('Lucky Wheel and Weighted Wheel include non-repeat mode and round history UI', () => {
    for (const file of ['Randomtool01.html', 'WeightedWheel.html']) {
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        assert.ok(html.includes('id="nonRepeatToggle"'), `${file} missing nonRepeatToggle`);
        assert.ok(html.includes('id="historyBox"'), `${file} missing historyBox`);
        assert.ok(html.includes('id="restorePoolBtn"'), `${file} missing restorePoolBtn`);
        assert.ok(html.includes('id="copyHistoryBtn"'), `${file} missing copyHistoryBtn`);
    }
});
