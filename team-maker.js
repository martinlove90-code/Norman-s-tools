const TeamMaker = (() => {
    const STORAGE_KEY = 'teamMakerSettings';
    const DEFAULT_NAMES = ['安姆', '小明', '小華', '小美', '阿傑', '凱文', '佳佳', '大雄'];

    function defaultRandom() {
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            const buf = new Uint32Array(1);
            crypto.getRandomValues(buf);
            return buf[0] / 0x100000000;
        }
        return Math.random();
    }

    function shuffleArray(items, rng = defaultRandom) {
        const arr = [...items];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function parseMemberNames(rawText) {
        if (typeof ListIO !== 'undefined' && typeof ListIO.parseImportedList === 'function') {
            return ListIO.parseImportedList(rawText);
        }
        if (typeof rawText !== 'string') return [];
        return rawText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    }

    function createTeams(rawNames, { mode = 'byCount', value = 2, pickCaptain = false, rng = defaultRandom } = {}) {
        const names = (Array.isArray(rawNames) ? rawNames : [])
            .map((s) => String(s || '').trim())
            .filter(Boolean);
        if (names.length === 0) return [];

        const numericVal = Math.max(1, Math.floor(Number(value) || 1));
        const teamCount = mode === 'bySize'
            ? Math.max(1, Math.ceil(names.length / numericVal))
            : Math.max(1, Math.min(names.length, numericVal));

        const shuffled = shuffleArray(names, rng);
        const teams = Array.from({ length: teamCount }, (_, i) => ({
            index: i + 1,
            name: `第 ${i + 1} 組`,
            members: [],
            captain: null
        }));

        shuffled.forEach((member, idx) => {
            teams[idx % teamCount].members.push(member);
        });

        if (pickCaptain) {
            for (const team of teams) {
                if (team.members.length > 0) {
                    team.captain = team.members[0];
                }
            }
        }

        return teams;
    }

    function formatTeamsReport(teams, title = '隨機分組結果') {
        const list = Array.isArray(teams) ? teams : [];
        const total = list.reduce((sum, t) => sum + t.members.length, 0);
        const lines = [`👥 ${String(title || '隨機分組結果').trim()}（共 ${total} 人，分成 ${list.length} 組）`];
        for (const team of list) {
            const membersText = team.members
                .map((m) => (team.captain === m ? `👑${m}` : m))
                .join('、');
            lines.push(`【${team.name}（${team.members.length} 人）】${membersText}`);
        }
        return lines.join('\n');
    }

    function init() {
        if (typeof document === 'undefined') return;
        const titleInput = document.getElementById('teamTitleInput');
        const namesInput = document.getElementById('namesInput');
        const memberCountBadge = document.getElementById('memberCountBadge');
        const modeSelect = document.getElementById('groupModeSelect');
        const groupValueInput = document.getElementById('groupValueInput');
        const groupValueLabel = document.getElementById('groupValueLabel');
        const captainToggle = document.getElementById('pickCaptainToggle');
        const quickPresetBtns = Array.from(document.querySelectorAll('.team-preset-btn'));
        const shuffleBtn = document.getElementById('shuffleTeamsBtn');
        const copyBtn = document.getElementById('copyTeamsBtn');
        const teamsGrid = document.getElementById('teamsGrid');
        const importBtn = document.getElementById('importNamesBtn');
        const exportBtn = document.getElementById('exportNamesBtn');
        const importFile = document.getElementById('importNamesFile');

        if (!namesInput || !teamsGrid) return;

        const saved = typeof toolStorage !== 'undefined' ? toolStorage.getJSON(STORAGE_KEY) : null;
        titleInput.value = typeof saved?.title === 'string' ? saved.title : '隨機分組結果';
        namesInput.value = typeof saved?.namesText === 'string' ? saved.namesText : DEFAULT_NAMES.join('\n');
        modeSelect.value = saved?.mode === 'bySize' ? 'bySize' : 'byCount';
        groupValueInput.value = Number.isFinite(Number(saved?.value)) && Number(saved.value) >= 1 ? String(saved.value) : '2';
        captainToggle.checked = Boolean(saved?.pickCaptain);

        let lastTeams = [];

        function saveSettings() {
            if (typeof toolStorage === 'undefined') return;
            toolStorage.set(STORAGE_KEY, JSON.stringify({
                title: titleInput.value,
                namesText: namesInput.value,
                mode: modeSelect.value,
                value: Number(groupValueInput.value) || 2,
                pickCaptain: captainToggle.checked
            }));
        }

        function updateMeta() {
            const names = parseMemberNames(namesInput.value);
            memberCountBadge.textContent = `目前共 ${names.length} 人`;
            groupValueLabel.textContent = modeSelect.value === 'bySize' ? '每組人數上限' : '要分成幾組';
        }

        function renderTeams(teams) {
            lastTeams = teams;
            teamsGrid.innerHTML = '';
            if (teams.length === 0) {
                copyBtn.hidden = true;
                const empty = document.createElement('p');
                empty.className = 'empty-hint';
                empty.textContent = '請在左側輸入成員名單（每行一位），點擊「開始隨機分組」。';
                teamsGrid.appendChild(empty);
                return;
            }
            copyBtn.hidden = false;
            copyBtn.textContent = '📋 複製分組名單';
            for (const team of teams) {
                const card = document.createElement('article');
                card.className = 'team-card';

                const header = document.createElement('header');
                header.className = 'team-card-header';
                const h3 = document.createElement('h3');
                h3.textContent = team.name;
                const badge = document.createElement('span');
                badge.className = 'team-size-pill';
                badge.textContent = `${team.members.length} 人`;
                header.append(h3, badge);

                const ul = document.createElement('ul');
                ul.className = 'team-member-list';
                for (const member of team.members) {
                    const li = document.createElement('li');
                    li.textContent = team.captain === member ? `👑 ${member}` : member;
                    if (team.captain === member) li.classList.add('is-captain');
                    ul.appendChild(li);
                }

                card.append(header, ul);
                teamsGrid.appendChild(card);
            }
        }

        function runShuffle(playSound = true) {
            const names = parseMemberNames(namesInput.value);
            if (names.length < 2) {
                alert('至少需要輸入 2 位成員才能分組喔！');
                return;
            }
            if (playSound && typeof toolAudio !== 'undefined') {
                toolAudio.unlock();
                toolAudio.win();
            }
            const teams = createTeams(names, {
                mode: modeSelect.value,
                value: Number(groupValueInput.value) || 2,
                pickCaptain: captainToggle.checked
            });
            saveSettings();
            renderTeams(teams);
        }

        namesInput.addEventListener('input', () => {
            updateMeta();
            saveSettings();
        });
        titleInput.addEventListener('input', saveSettings);
        modeSelect.addEventListener('change', () => {
            updateMeta();
            saveSettings();
        });
        groupValueInput.addEventListener('input', saveSettings);
        captainToggle.addEventListener('change', saveSettings);

        for (const btn of quickPresetBtns) {
            btn.addEventListener('click', () => {
                groupValueInput.value = btn.dataset.value || '2';
                saveSettings();
                runShuffle(true);
            });
        }

        shuffleBtn.addEventListener('click', () => runShuffle(true));

        copyBtn.addEventListener('click', async () => {
            if (lastTeams.length === 0) return;
            const report = formatTeamsReport(lastTeams, titleInput.value.trim() || '隨機分組結果');
            const copied = typeof ListIO !== 'undefined' ? await ListIO.copyText(report) : false;
            copyBtn.textContent = copied ? '✅ 已複製分組名單！' : '❌ 複製失敗';
            setTimeout(() => {
                copyBtn.textContent = '📋 複製分組名單';
            }, 1800);
        });

        importBtn.addEventListener('click', () => importFile.click());
        importFile.addEventListener('change', async (event) => {
            const file = event.target.files && event.target.files[0];
            event.target.value = '';
            if (!file) return;
            try {
                const text = await ListIO.readTextFile(file);
                const imported = ListIO.parseImportedList(text);
                if (imported.length === 0) {
                    alert('檔案中沒有有效的名單資料喔！');
                    return;
                }
                namesInput.value = imported.join('\n');
                updateMeta();
                saveSettings();
                runShuffle(true);
            } catch {
                alert('無法讀取檔案，請確認格式為 UTF-8 的 .csv 或 .txt 檔。');
            }
        });

        exportBtn.addEventListener('click', () => {
            const names = parseMemberNames(namesInput.value);
            if (names.length === 0) {
                alert('目前沒有可匯出的名單喔！');
                return;
            }
            const csv = ListIO.formatExportCsv(names);
            ListIO.downloadCsv('team-maker-roster.csv', csv);
        });

        updateMeta();
        runShuffle(false);
    }

    return {
        DEFAULT_NAMES,
        shuffleArray,
        parseMemberNames,
        createTeams,
        formatTeamsReport,
        init
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = TeamMaker;
if (typeof document !== 'undefined') TeamMaker.init();
