const ListIO = (() => {
    const SIMPLE_HEADERS = new Set(['選項', '名稱', '項目', '名單', 'item', 'items', 'name', 'option', 'options']);
    const WEIGHTED_HEADERS = new Set(['名稱', '選項', '項目', 'name', 'item', 'option']);

    function parseCsvLine(line) {
        const cols = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (inQuotes) {
                if (ch === '"' && line[i + 1] === '"') {
                    current += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    current += ch;
                }
            } else if (ch === '"') {
                inQuotes = true;
            } else if (ch === ',') {
                cols.push(current.trim());
                current = '';
            } else {
                current += ch;
            }
        }
        cols.push(current.trim());
        return cols;
    }

    function escapeCsvField(value) {
        const str = String(value ?? '');
        if (/[",\r\n]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    }

    function parseImportedList(rawText, { weighted = false } = {}) {
        if (typeof rawText !== 'string') return [];
        const cleaned = rawText.replace(/^\uFEFF/, '').trim();
        if (!cleaned) return [];

        const lines = cleaned.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (lines.length === 0) return [];

        if (weighted) {
            const rows = [];
            lines.forEach((line, index) => {
                const cols = parseCsvLine(line);
                const name = (cols[0] || '').trim();
                const rawWeight = (cols[1] || '').trim();
                if (!name) return;
                if (index === 0 && lines.length > 1 && WEIGHTED_HEADERS.has(name.toLowerCase())
                    && (rawWeight === '權重' || rawWeight === '機率' || rawWeight.toLowerCase() === 'weight')) {
                    return;
                }
                const parsedWeight = Number(rawWeight);
                const weight = Number.isFinite(parsedWeight) && parsedWeight >= 1
                    ? Math.min(100, Math.round(parsedWeight))
                    : 10;
                rows.push({ name, weight });
            });
            return rows;
        }

        // Single-line comma/Chinese-comma separated list (e.g. "蘋果, 香蕉, 橘子")
        if (lines.length === 1 && /[,，、]/.test(lines[0])) {
            const parts = lines[0].includes(',')
                ? parseCsvLine(lines[0])
                : lines[0].split(/[，、]/).map((s) => s.trim());
            return parts.filter(Boolean);
        }

        const items = [];
        lines.forEach((line, index) => {
            const cols = parseCsvLine(line);
            const item = (cols[0] || '').trim();
            if (!item) return;
            if (index === 0 && lines.length > 1 && SIMPLE_HEADERS.has(item.toLowerCase())) {
                return;
            }
            items.push(item);
        });
        return items;
    }

    function formatExportCsv(items, { weighted = false } = {}) {
        const list = Array.isArray(items) ? items : [];
        if (weighted) {
            const rows = ['名稱,權重'];
            for (const entry of list) {
                const name = String(entry?.name ?? '').trim();
                if (!name) continue;
                const weight = Number.isFinite(Number(entry?.weight))
                    ? Math.max(1, Math.min(100, Math.round(Number(entry.weight))))
                    : 10;
                rows.push(`${escapeCsvField(name)},${weight}`);
            }
            return `\uFEFF${rows.join('\n')}\n`;
        }
        const rows = ['選項'];
        for (const item of list) {
            const text = String(item ?? '').trim();
            if (!text) continue;
            rows.push(escapeCsvField(text));
        }
        return `\uFEFF${rows.join('\n')}\n`;
    }

    function downloadCsv(filename, csvContent) {
        if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return true;
    }

    async function copyText(text) {
        const content = String(text ?? '').trim();
        if (!content) return false;
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            try {
                await navigator.clipboard.writeText(content);
                return true;
            } catch {
                // Fall back to execCommand below.
            }
        }
        if (typeof document === 'undefined') return false;
        const helper = document.createElement('textarea');
        helper.value = content;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch {
            ok = false;
        }
        helper.remove();
        return ok;
    }

    function readTextFile(file) {
        if (!file) return Promise.resolve('');
        if (typeof file.text === 'function') {
            return file.text();
        }
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
            reader.readAsText(file, 'utf-8');
        });
    }

    return {
        parseCsvLine,
        escapeCsvField,
        parseImportedList,
        formatExportCsv,
        downloadCsv,
        copyText,
        readTextFile
    };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = ListIO;
