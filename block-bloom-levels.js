/* Block Bloom (方塊大滿足) — 30 Handcrafted & Solver-Verified Levels (Spec Section 3) */
const BlockBloomLevels = (() => {
    const LEVELS = [
        // === 1–3: 看懂數字（直線延伸＋教學關）===
        {
            id: 'tutorial-01',
            index: 1,
            title: '花園初綻・教學關',
            stageLabel: '看懂數字',
            tutorial: true,
            tip: '按住方塊拖曳覆蓋剛好格數！先將 B(↓3) 往下拉滿，清出 A(→4) 的通道吧。',
            rows: 3,
            cols: 4,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 3, area: 3, direction: 'down' },
                { id: 'C', row: 3, col: 1, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-02',
            index: 2,
            title: '嫩芽伸展',
            stageLabel: '看懂數字',
            tip: '直線拉出對應格數，起始格本身也算 1 格喔！',
            rows: 3,
            cols: 4,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 3, direction: 'right' },
                { id: 'B', row: 2, col: 4, area: 4, direction: 'left' },
                { id: 'C', row: 3, col: 1, area: 4, direction: 'right' }
            ]
        },
        {
            id: 'lv-03',
            index: 3,
            title: '直橫交織',
            stageLabel: '看懂數字',
            rows: 4,
            cols: 4,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 4, direction: 'down' },
                { id: 'B', row: 2, col: 1, area: 4, direction: 'right' },
                { id: 'C', row: 4, col: 4, area: 3, direction: 'up' },
                { id: 'D', row: 1, col: 4, area: 2, direction: 'left' }
            ]
        },

        // === 4–6: 掌握面積（4 與 6 的矩形組合）===
        {
            id: 'lv-04',
            index: 4,
            title: '四格花圃',
            stageLabel: '掌握面積',
            tip: '普通方塊沒有箭頭，數字 4 可拉成 2×2 正方形或 1×4 長條！',
            rows: 4,
            cols: 4,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'any' },
                { id: 'B', row: 1, col: 4, area: 4, direction: 'any' },
                { id: 'C', row: 4, col: 1, area: 4, direction: 'any' },
                { id: 'D', row: 4, col: 4, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-05',
            index: 5,
            title: '六格矩形',
            stageLabel: '掌握面積',
            tip: '數字 6 可以拉出 2×3 或 3×2 矩形，先清出角落再延伸！',
            rows: 4,
            cols: 5,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 6, direction: 'any' },
                { id: 'B', row: 1, col: 5, area: 4, direction: 'any' },
                { id: 'C', row: 4, col: 2, area: 6, direction: 'any' },
                { id: 'D', row: 4, col: 5, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-06',
            index: 6,
            title: '花田拼圖',
            stageLabel: '掌握面積',
            rows: 4,
            cols: 5,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 6, direction: 'any' },
                { id: 'B', row: 2, col: 3, area: 4, direction: 'any' },
                { id: 'C', row: 4, col: 1, area: 4, direction: 'any' },
                { id: 'D', row: 1, col: 5, area: 6, direction: 'any' },
                { id: 'E', row: 4, col: 5, area: 3, direction: 'any' }
            ]
        },

        // === 7–10: 理解箭頭（單向與相反方向組合）===
        {
            id: 'lv-07',
            index: 7,
            title: '單行花道',
            stageLabel: '理解箭頭',
            tip: '箭頭方塊需往箭頭方向延伸（例如 ← 可往左、左上或左下拉出矩形）！',
            rows: 4,
            cols: 4,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 4, col: 2, area: 4, direction: 'up' },
                { id: 'C', row: 3, col: 4, area: 3, direction: 'left' },
                { id: 'D', row: 1, col: 4, area: 2, direction: 'down' }
            ]
        },
        {
            id: 'lv-08',
            index: 8,
            title: '雙向錯車',
            stageLabel: '理解箭頭',
            rows: 4,
            cols: 5,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 5, area: 4, direction: 'down' },
                { id: 'C', row: 4, col: 5, area: 5, direction: 'left' },
                { id: 'D', row: 3, col: 3, area: 3, direction: 'up' },
                { id: 'E', row: 2, col: 1, area: 3, direction: 'down' }
            ]
        },
        {
            id: 'lv-09',
            index: 9,
            title: '風車花徑',
            stageLabel: '理解箭頭',
            rows: 5,
            cols: 5,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 5, area: 4, direction: 'down' },
                { id: 'C', row: 5, col: 5, area: 4, direction: 'left' },
                { id: 'D', row: 5, col: 1, area: 4, direction: 'up' },
                { id: 'E', row: 3, col: 3, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-10',
            index: 10,
            title: '逆向解鎖',
            stageLabel: '理解箭頭',
            rows: 5,
            cols: 5,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 2, col: 1, area: 5, direction: 'right' },
                { id: 'B', row: 2, col: 4, area: 4, direction: 'down' },
                { id: 'C', row: 5, col: 4, area: 4, direction: 'left' },
                { id: 'D', row: 4, col: 2, area: 3, direction: 'up' },
                { id: 'E', row: 1, col: 5, area: 4, direction: 'left' },
                { id: 'F', row: 4, col: 5, area: 3, direction: 'up' }
            ]
        },

        // === 11–15: 找出阻擋關係（石頭、缺角與不規則邊界）===
        {
            id: 'lv-11',
            index: 11,
            title: '庭園磐石',
            stageLabel: '找出阻擋關係',
            tip: '深色石頭無法跨越，拖曳矩形時要繞開石頭！',
            rows: 4,
            cols: 5,
            holes: [],
            rocks: [[2, 3]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 5, area: 4, direction: 'down' },
                { id: 'C', row: 4, col: 1, area: 6, direction: 'any' },
                { id: 'D', row: 4, col: 4, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-12',
            index: 12,
            title: '缺角花窗',
            stageLabel: '找出阻擋關係',
            tip: '棋盤缺角處不是有效格子，不能包含在矩形內喔。',
            rows: 5,
            cols: 5,
            holes: [[1, 1], [1, 5], [5, 1], [5, 5]],
            rocks: [[3, 3]],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 3, direction: 'right' },
                { id: 'B', row: 2, col: 1, area: 3, direction: 'down' },
                { id: 'C', row: 2, col: 5, area: 3, direction: 'down' },
                { id: 'D', row: 5, col: 4, area: 3, direction: 'left' },
                { id: 'E', row: 2, col: 2, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-13',
            index: 13,
            title: '石階小徑',
            stageLabel: '找出阻擋關係',
            rows: 5,
            cols: 5,
            holes: [[1, 5], [5, 1]],
            rocks: [[2, 2], [4, 4]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 3, area: 4, direction: 'down' },
                { id: 'C', row: 3, col: 1, area: 4, direction: 'right' },
                { id: 'D', row: 3, col: 5, area: 3, direction: 'down' },
                { id: 'E', row: 5, col: 5, area: 4, direction: 'left' }
            ]
        },
        {
            id: 'lv-14',
            index: 14,
            title: '雙石迴廊',
            stageLabel: '找出阻擋關係',
            rows: 5,
            cols: 6,
            holes: [[1, 1], [5, 6]],
            rocks: [[2, 3], [4, 4]],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 5, direction: 'right' },
                { id: 'B', row: 1, col: 6, area: 4, direction: 'down' },
                { id: 'C', row: 3, col: 1, area: 6, direction: 'right' },
                { id: 'D', row: 5, col: 1, area: 4, direction: 'right' },
                { id: 'E', row: 2, col: 2, area: 4, direction: 'any' },
                { id: 'F', row: 3, col: 5, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-15',
            index: 15,
            title: '十字花園',
            stageLabel: '找出阻擋關係',
            rows: 5,
            cols: 5,
            holes: [[1, 1], [1, 5], [5, 1], [5, 5]],
            rocks: [[2, 4], [4, 2]],
            blocks: [
                { id: 'A', row: 1, col: 3, area: 5, direction: 'down' },
                { id: 'B', row: 3, col: 1, area: 5, direction: 'right' },
                { id: 'C', row: 2, col: 2, area: 4, direction: 'any' },
                { id: 'D', row: 4, col: 4, area: 4, direction: 'any' },
                { id: 'E', row: 5, col: 2, area: 3, direction: 'right' }
            ]
        },

        // === 16–20: 安排先後順序（多層依賴鏈）===
        {
            id: 'lv-16',
            index: 16,
            title: '骨牌花序',
            stageLabel: '安排先後順序',
            tip: '觀察哪一塊目前沒被擋住，先清掉它就能解開下一塊！',
            rows: 5,
            cols: 5,
            holes: [],
            rocks: [[3, 3]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 5, direction: 'right' },
                { id: 'B', row: 1, col: 4, area: 4, direction: 'down' },
                { id: 'C', row: 4, col: 4, area: 4, direction: 'left' },
                { id: 'D', row: 4, col: 1, area: 3, direction: 'up' },
                { id: 'E', row: 2, col: 2, area: 3, direction: 'right' },
                { id: 'F', row: 5, col: 5, area: 5, direction: 'up' }
            ]
        },
        {
            id: 'lv-17',
            index: 17,
            title: '螺旋藤蔓',
            stageLabel: '安排先後順序',
            rows: 5,
            cols: 5,
            holes: [],
            rocks: [],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 5, direction: 'right' },
                { id: 'B', row: 1, col: 5, area: 5, direction: 'down' },
                { id: 'C', row: 5, col: 5, area: 5, direction: 'left' },
                { id: 'D', row: 5, col: 1, area: 4, direction: 'up' },
                { id: 'E', row: 2, col: 2, area: 3, direction: 'right' },
                { id: 'F', row: 2, col: 4, area: 3, direction: 'down' },
                { id: 'G', row: 4, col: 3, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-18',
            index: 18,
            title: '層層綻放',
            stageLabel: '安排先後順序',
            rows: 5,
            cols: 6,
            holes: [[1, 6], [5, 1]],
            rocks: [[3, 3]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 5, direction: 'right' },
                { id: 'B', row: 1, col: 4, area: 4, direction: 'down' },
                { id: 'C', row: 4, col: 6, area: 5, direction: 'left' },
                { id: 'D', row: 4, col: 2, area: 4, direction: 'up' },
                { id: 'E', row: 2, col: 1, area: 4, direction: 'right' },
                { id: 'F', row: 5, col: 2, area: 5, direction: 'right' },
                { id: 'G', row: 2, col: 6, area: 3, direction: 'down' }
            ]
        },
        {
            id: 'lv-19',
            index: 19,
            title: '鎖鏈溫室',
            stageLabel: '安排先後順序',
            rows: 6,
            cols: 5,
            holes: [[1, 1], [6, 5]],
            rocks: [[3, 2], [4, 4]],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 5, area: 5, direction: 'down' },
                { id: 'C', row: 5, col: 5, area: 5, direction: 'left' },
                { id: 'D', row: 5, col: 1, area: 4, direction: 'up' },
                { id: 'E', row: 2, col: 1, area: 4, direction: 'right' },
                { id: 'F', row: 3, col: 3, area: 3, direction: 'right' },
                { id: 'G', row: 6, col: 1, area: 4, direction: 'right' }
            ]
        },
        {
            id: 'lv-20',
            index: 20,
            title: '秘境通道',
            stageLabel: '安排先後順序',
            rows: 6,
            cols: 6,
            holes: [[1, 1], [1, 6], [6, 1], [6, 6]],
            rocks: [[3, 3], [4, 4]],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 4, direction: 'right' },
                { id: 'B', row: 2, col: 6, area: 4, direction: 'down' },
                { id: 'C', row: 6, col: 5, area: 4, direction: 'left' },
                { id: 'D', row: 5, col: 1, area: 4, direction: 'up' },
                { id: 'E', row: 2, col: 2, area: 4, direction: 'right' },
                { id: 'F', row: 2, col: 5, area: 4, direction: 'down' },
                { id: 'G', row: 5, col: 5, area: 4, direction: 'left' },
                { id: 'H', row: 5, col: 2, area: 3, direction: 'up' }
            ]
        },

        // === 21–25: 辨識可用空間（混合直線與矩形，多種起手式）===
        {
            id: 'lv-21',
            index: 21,
            title: '方圓之間',
            stageLabel: '辨識可用空間',
            rows: 5,
            cols: 6,
            holes: [],
            rocks: [[3, 3], [3, 4]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 6, direction: 'any' },
                { id: 'B', row: 1, col: 6, area: 6, direction: 'any' },
                { id: 'C', row: 5, col: 1, area: 6, direction: 'any' },
                { id: 'D', row: 5, col: 6, area: 6, direction: 'any' },
                { id: 'E', row: 2, col: 3, area: 3, direction: 'left' },
                { id: 'F', row: 4, col: 4, area: 3, direction: 'right' }
            ]
        },
        {
            id: 'lv-22',
            index: 22,
            title: '陽光花壇',
            stageLabel: '辨識可用空間',
            rows: 6,
            cols: 5,
            holes: [[1, 3], [6, 3]],
            rocks: [[3, 1], [4, 5]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'any' },
                { id: 'B', row: 1, col: 5, area: 4, direction: 'any' },
                { id: 'C', row: 3, col: 2, area: 4, direction: 'right' },
                { id: 'D', row: 4, col: 4, area: 4, direction: 'left' },
                { id: 'E', row: 6, col: 1, area: 6, direction: 'any' },
                { id: 'F', row: 6, col: 5, area: 4, direction: 'any' },
                { id: 'G', row: 2, col: 3, area: 4, direction: 'down' }
            ]
        },
        {
            id: 'lv-23',
            index: 23,
            title: '雙層花架',
            stageLabel: '辨識可用空間',
            rows: 6,
            cols: 6,
            holes: [[3, 1], [3, 6]],
            rocks: [[2, 3], [5, 4]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 6, direction: 'right' },
                { id: 'B', row: 1, col: 4, area: 6, direction: 'any' },
                { id: 'C', row: 4, col: 1, area: 6, direction: 'any' },
                { id: 'D', row: 4, col: 6, area: 6, direction: 'left' },
                { id: 'E', row: 6, col: 2, area: 4, direction: 'up' },
                { id: 'F', row: 6, col: 6, area: 4, direction: 'left' },
                { id: 'G', row: 2, col: 5, area: 4, direction: 'down' }
            ]
        },
        {
            id: 'lv-24',
            index: 24,
            title: '九宮花庭',
            stageLabel: '辨識可用空間',
            rows: 6,
            cols: 6,
            holes: [],
            rocks: [[2, 2], [2, 5], [5, 2], [5, 5]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 6, direction: 'right' },
                { id: 'B', row: 1, col: 4, area: 6, direction: 'down' },
                { id: 'C', row: 6, col: 6, area: 6, direction: 'left' },
                { id: 'D', row: 6, col: 3, area: 6, direction: 'up' },
                { id: 'E', row: 3, col: 1, area: 6, direction: 'any' },
                { id: 'F', row: 4, col: 6, area: 6, direction: 'any' },
                { id: 'G', row: 3, col: 3, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-25',
            index: 25,
            title: '微風迷宮',
            stageLabel: '辨識可用空間',
            rows: 6,
            cols: 6,
            holes: [[1, 6], [6, 1]],
            rocks: [[2, 4], [4, 2], [5, 5]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 5, direction: 'right' },
                { id: 'B', row: 1, col: 3, area: 6, direction: 'down' },
                { id: 'C', row: 3, col: 6, area: 6, direction: 'left' },
                { id: 'D', row: 2, col: 1, area: 6, direction: 'any' },
                { id: 'E', row: 6, col: 2, area: 6, direction: 'any' },
                { id: 'F', row: 4, col: 6, area: 4, direction: 'left' },
                { id: 'G', row: 6, col: 6, area: 4, direction: 'left' },
                { id: 'H', row: 3, col: 5, area: 4, direction: 'any' }
            ]
        },

        // === 26–30: 綜合挑戰（穿插短關，最後一關整合全部規則）===
        {
            id: 'lv-26',
            index: 26,
            title: '快閃小品',
            stageLabel: '綜合挑戰',
            rows: 4,
            cols: 5,
            holes: [[1, 5], [4, 1]],
            rocks: [[2, 3]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'right' },
                { id: 'B', row: 1, col: 4, area: 4, direction: 'down' },
                { id: 'C', row: 4, col: 5, area: 4, direction: 'left' },
                { id: 'D', row: 3, col: 2, area: 3, direction: 'up' },
                { id: 'E', row: 3, col: 5, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-27',
            index: 27,
            title: '繁花迴旋',
            stageLabel: '綜合挑戰',
            rows: 6,
            cols: 6,
            holes: [[1, 1], [6, 6]],
            rocks: [[3, 3], [4, 4]],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 5, direction: 'right' },
                { id: 'B', row: 1, col: 6, area: 5, direction: 'down' },
                { id: 'C', row: 5, col: 6, area: 6, direction: 'left' },
                { id: 'D', row: 6, col: 1, area: 5, direction: 'up' },
                { id: 'E', row: 2, col: 1, area: 6, direction: 'any' },
                { id: 'F', row: 2, col: 5, area: 4, direction: 'down' },
                { id: 'G', row: 6, col: 5, area: 4, direction: 'left' },
                { id: 'H', row: 4, col: 2, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-28',
            index: 28,
            title: '露珠快解',
            stageLabel: '綜合挑戰',
            rows: 5,
            cols: 5,
            holes: [[3, 3]],
            rocks: [[1, 3], [5, 3]],
            blocks: [
                { id: 'A', row: 1, col: 1, area: 4, direction: 'any' },
                { id: 'B', row: 1, col: 5, area: 4, direction: 'any' },
                { id: 'C', row: 2, col: 1, area: 5, direction: 'right' },
                { id: 'D', row: 4, col: 5, area: 5, direction: 'left' },
                { id: 'E', row: 5, col: 1, area: 4, direction: 'any' },
                { id: 'F', row: 5, col: 5, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-29',
            index: 29,
            title: '千層花影',
            stageLabel: '綜合挑戰',
            rows: 6,
            cols: 6,
            holes: [[1, 3], [6, 4]],
            rocks: [[2, 2], [4, 5], [5, 2]],
            blocks: [
                { id: 'A', row: 1, col: 4, area: 3, direction: 'right' },
                { id: 'B', row: 1, col: 6, area: 6, direction: 'down' },
                { id: 'C', row: 3, col: 6, area: 6, direction: 'left' },
                { id: 'D', row: 1, col: 1, area: 6, direction: 'down' },
                { id: 'E', row: 6, col: 1, area: 3, direction: 'right' },
                { id: 'F', row: 2, col: 4, area: 4, direction: 'down' },
                { id: 'G', row: 5, col: 3, area: 4, direction: 'right' },
                { id: 'H', row: 3, col: 3, area: 6, direction: 'any' },
                { id: 'I', row: 6, col: 5, area: 4, direction: 'any' }
            ]
        },
        {
            id: 'lv-30',
            index: 30,
            title: '終章・滿園盛放',
            stageLabel: '綜合挑戰',
            tip: '最終挑戰！整合箭頭、矩形、石頭與缺角，讓整座花園盛放吧！',
            rows: 6,
            cols: 6,
            holes: [[1, 1], [1, 6], [6, 1], [6, 6]],
            rocks: [[2, 3], [4, 2], [4, 5]],
            blocks: [
                { id: 'A', row: 1, col: 2, area: 4, direction: 'right' },
                { id: 'B', row: 2, col: 6, area: 4, direction: 'down' },
                { id: 'C', row: 6, col: 5, area: 4, direction: 'left' },
                { id: 'D', row: 5, col: 1, area: 4, direction: 'up' },
                { id: 'E', row: 2, col: 4, area: 4, direction: 'down' },
                { id: 'F', row: 3, col: 1, area: 6, direction: 'right' },
                { id: 'G', row: 5, col: 6, area: 6, direction: 'left' },
                { id: 'H', row: 2, col: 2, area: 4, direction: 'any' },
                { id: 'I', row: 3, col: 5, area: 4, direction: 'any' },
                { id: 'J', row: 5, col: 3, area: 4, direction: 'any' }
            ]
        }
    ];

    return { LEVELS };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = BlockBloomLevels;
