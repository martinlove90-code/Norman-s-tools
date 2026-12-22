const DashboardApp = (() => {
    const PIN_STORAGE_KEY = 'dashboard_pinned_tools';
    const RECENT_STORAGE_KEY = 'dashboard_recent_tools';
    const MAX_RECENT_TOOLS = 4;

    function normalizeQuery(query) {
        return typeof query === 'string' ? query.trim().toLowerCase() : '';
    }

    function matchesTool(tool, query, category, pinnedSet) {
        if (!tool) return false;
        const cat = category || 'all';
        if (cat === 'pinned') {
            if (!pinnedSet || !pinnedSet.has(tool.id)) return false;
        } else if (cat !== 'all' && tool.category !== cat) {
            return false;
        }
        const normalized = normalizeQuery(query);
        if (!normalized) return true;
        const haystack = [tool.title, tool.description, tool.keywords, tool.href, tool.id]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        return normalized.split(/\s+/).every((token) => haystack.includes(token));
    }

    function togglePinnedTool(pinnedList, toolId) {
        const list = Array.isArray(pinnedList) ? pinnedList.filter((id) => typeof id === 'string' && id) : [];
        if (!toolId) return [...list];
        if (list.includes(toolId)) {
            return list.filter((id) => id !== toolId);
        }
        return [toolId, ...list];
    }

    function recordRecentTool(recentList, toolId, maxItems = MAX_RECENT_TOOLS) {
        const list = Array.isArray(recentList) ? recentList.filter((id) => typeof id === 'string' && id) : [];
        if (!toolId) return list.slice(0, maxItems);
        return [toolId, ...list.filter((id) => id !== toolId)].slice(0, Math.max(1, maxItems));
    }

    function filterAndOrderTools(tools, { query = '', category = 'all', pinnedIds = [] } = {}) {
        const pinnedSet = new Set(Array.isArray(pinnedIds) ? pinnedIds : []);
        const pinRank = new Map();
        (Array.isArray(pinnedIds) ? pinnedIds : []).forEach((id, idx) => pinRank.set(id, idx));

        return (Array.isArray(tools) ? tools : [])
            .map((tool, index) => ({ tool, index }))
            .filter(({ tool }) => matchesTool(tool, query, category, pinnedSet))
            .sort((a, b) => {
                const aPinned = pinnedSet.has(a.tool.id);
                const bPinned = pinnedSet.has(b.tool.id);
                if (aPinned && !bPinned) return -1;
                if (!aPinned && bPinned) return 1;
                if (aPinned && bPinned) return pinRank.get(a.tool.id) - pinRank.get(b.tool.id);
                return a.index - b.index;
            })
            .map(({ tool }) => tool);
    }

    function init() {
        if (typeof document === 'undefined') return;
        const grid = document.getElementById('toolGrid');
        if (!grid) return;

        const searchInput = document.getElementById('toolSearch');
        const clearSearchBtn = document.getElementById('clearSearchBtn');
        const categoryTabs = Array.from(document.querySelectorAll('.category-tab'));
        const quickAccessBar = document.getElementById('quickAccessBar');
        const quickAccessList = document.getElementById('quickAccessList');
        const toolCountLabel = document.getElementById('toolCountLabel');
        const emptyState = document.getElementById('emptyToolsState');
        const resetFilterBtn = document.getElementById('resetFilterBtn');

        const cards = Array.from(grid.querySelectorAll('.card[data-tool]'));
        const tools = cards.map((el, index) => {
            const titleEl = el.querySelector('h2');
            const descEl = el.querySelector('p');
            const iconEl = el.querySelector('.icon');
            return {
                id: el.dataset.tool,
                href: el.getAttribute('href') || '',
                category: el.dataset.category || 'utility',
                keywords: el.dataset.keywords || '',
                title: titleEl ? titleEl.textContent.trim() : el.dataset.tool,
                description: descEl ? descEl.textContent.trim() : '',
                icon: iconEl ? iconEl.textContent.trim() : '✦',
                el,
                index
            };
        });
        const toolMap = new Map(tools.map((t) => [t.id, t]));

        const readStoredIds = (key) => {
            const raw = typeof toolStorage !== 'undefined' ? toolStorage.getJSON(key) : null;
            if (!Array.isArray(raw)) return [];
            return raw.filter((id) => typeof id === 'string' && toolMap.has(id));
        };

        let pinnedIds = readStoredIds(PIN_STORAGE_KEY);
        let recentIds = readStoredIds(RECENT_STORAGE_KEY).slice(0, MAX_RECENT_TOOLS);
        let activeCategory = 'all';
        let currentQuery = '';

        function persistState() {
            if (typeof toolStorage === 'undefined') return;
            toolStorage.set(PIN_STORAGE_KEY, JSON.stringify(pinnedIds));
            toolStorage.set(RECENT_STORAGE_KEY, JSON.stringify(recentIds));
        }

        function renderQuickAccess() {
            if (!quickAccessBar || !quickAccessList) return;
            quickAccessList.innerHTML = '';

            const entries = [];
            const seen = new Set();
            for (const id of pinnedIds) {
                if (toolMap.has(id) && !seen.has(id)) {
                    seen.add(id);
                    entries.push({ tool: toolMap.get(id), kind: 'pin' });
                }
            }
            for (const id of recentIds) {
                if (toolMap.has(id) && !seen.has(id)) {
                    seen.add(id);
                    entries.push({ tool: toolMap.get(id), kind: 'recent' });
                }
            }

            if (entries.length === 0) {
                quickAccessBar.hidden = true;
                return;
            }

            quickAccessBar.hidden = false;
            for (const { tool, kind } of entries) {
                const chip = document.createElement('a');
                chip.className = `quick-chip quick-chip-${kind}`;
                chip.href = tool.href;
                chip.dataset.tool = tool.id;
                chip.textContent = `${kind === 'pin' ? '📌' : '🕒'} ${tool.icon} ${tool.title}`;
                chip.addEventListener('click', () => {
                    recentIds = recordRecentTool(recentIds, tool.id);
                    persistState();
                });
                quickAccessList.appendChild(chip);
            }
        }

        function render() {
            const pinnedSet = new Set(pinnedIds);
            const visibleTools = filterAndOrderTools(tools, {
                query: currentQuery,
                category: activeCategory,
                pinnedIds
            });
            const visibleOrder = new Map(visibleTools.map((t, i) => [t.id, i]));

            for (const tool of tools) {
                const isVisible = visibleOrder.has(tool.id);
                const isPinned = pinnedSet.has(tool.id);
                tool.el.hidden = !isVisible;
                tool.el.style.order = isVisible ? String(visibleOrder.get(tool.id)) : String(tools.length + tool.index);
                tool.el.classList.toggle('is-pinned', isPinned);

                const pinBtn = tool.el.querySelector('.pin-btn');
                if (pinBtn) {
                    pinBtn.setAttribute('aria-pressed', String(isPinned));
                    pinBtn.setAttribute('title', isPinned ? '取消釘選' : '釘選到最前面');
                    pinBtn.setAttribute('aria-label', isPinned ? `取消釘選 ${tool.title}` : `釘選 ${tool.title}`);
                    pinBtn.classList.toggle('is-pinned', isPinned);
                }
            }

            for (const tab of categoryTabs) {
                const isCurrent = tab.dataset.category === activeCategory;
                tab.classList.toggle('active', isCurrent);
                tab.setAttribute('aria-pressed', String(isCurrent));
                if (tab.dataset.category === 'pinned') {
                    tab.textContent = `📌 已釘選 (${pinnedIds.length})`;
                }
            }

            if (clearSearchBtn) {
                clearSearchBtn.hidden = currentQuery.length === 0;
            }

            if (toolCountLabel) {
                toolCountLabel.textContent = visibleTools.length === tools.length
                    ? `共 ${tools.length} 個模組`
                    : `顯示 ${visibleTools.length} / ${tools.length} 個模組`;
            }

            if (emptyState) {
                emptyState.hidden = visibleTools.length > 0;
            }

            renderQuickAccess();
        }

        for (const tool of tools) {
            let pinBtn = tool.el.querySelector('.pin-btn');
            if (!pinBtn) {
                pinBtn = document.createElement('button');
                pinBtn.type = 'button';
                pinBtn.className = 'pin-btn';
                pinBtn.textContent = '📌';
                tool.el.appendChild(pinBtn);
            }
            pinBtn.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                pinnedIds = togglePinnedTool(pinnedIds, tool.id);
                persistState();
                render();
            });

            tool.el.addEventListener('click', () => {
                recentIds = recordRecentTool(recentIds, tool.id);
                persistState();
            });
        }

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                currentQuery = searchInput.value;
                render();
            });
        }

        if (clearSearchBtn && searchInput) {
            clearSearchBtn.addEventListener('click', () => {
                searchInput.value = '';
                currentQuery = '';
                searchInput.focus();
                render();
            });
        }

        for (const tab of categoryTabs) {
            tab.addEventListener('click', () => {
                activeCategory = tab.dataset.category || 'all';
                render();
            });
        }

        if (resetFilterBtn) {
            resetFilterBtn.addEventListener('click', () => {
                activeCategory = 'all';
                currentQuery = '';
                if (searchInput) searchInput.value = '';
                render();
            });
        }

        render();
    }

    return {
        PIN_STORAGE_KEY,
        RECENT_STORAGE_KEY,
        MAX_RECENT_TOOLS,
        normalizeQuery,
        matchesTool,
        togglePinnedTool,
        recordRecentTool,
        filterAndOrderTools,
        init
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = DashboardApp;
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => DashboardApp.init());
    } else {
        DashboardApp.init();
    }
}
