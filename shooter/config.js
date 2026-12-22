const ShooterConfig = (() => {
    const GAME_WIDTH = 800;
    const GAME_HEIGHT = 540;
    const MAX_LIVES = 5;
    const MAX_WEAPON_LEVEL = 8;
    const MAX_BOMBS = 5;
    const MAX_WINGMEN = 2;
    const MAGNET_DURATION_MS = 12000;
    const MAGNET_PULL_RADIUS = 380;
    const HOMING_MAX_TURN_RATE = 2.4; // rad/s cap on homing turn curvature
    const LASER_BURST_COUNT = 10;
    const LASER_SEGMENT_HEIGHT = 16;
    const LASER_SEGMENT_STEP = 12.5; // 10 * 12.5 = 125px > 122.4px per 120ms at 1020px/s
    const COMBO_WINDOW_MS = 2600;
    const PLAYER_INVULN_MS = 1600;
    const HIGH_SCORE_KEY = 'shooter_high_score';
    const BEST_WAVE_KEY = 'shooter_best_wave';
    const SELECTED_SHIP_KEY = 'shooter_selected_ship';
    const SELECTED_MODE_KEY = 'shooter_selected_mode';
    const ACHIEVEMENTS_KEY = 'shooter_achievements';
    const BOSS_RUSH_BEST_STAGE_KEY = 'shooter_boss_rush_best_stage';
    const BOSS_RUSH_BEST_TIME_KEY = 'shooter_boss_rush_best_time_ms';
    const DAILY_RECORD_KEY = 'shooter_daily_record';
    const SELECTED_SKIN_KEY = 'shooter_selected_skin';
    const FINGER_OFFSET_KEY = 'shooter_finger_offset';
    const HAPTICS_KEY = 'shooter_haptics';
    const BOSS_RUSH_CLEAR_TARGET = 5;
    const TOUCH_FINGER_OFFSET_PX = 44;
    const MAX_ULT_ENERGY = 100;
    const GRAZE_PADDING = 22;
    const GRAZE_ULT_GAIN = 6;
    const GRAZE_FEVER_GAIN = 12;
    const FEVER_MAX_GAUGE = 100;
    const FEVER_DURATION_MS = 8000;

    const SHIP_SPECS = {
        falcon: {
            id: 'falcon', name: '蒼鷹號', role: '均衡型',
            speed: 370, lives: 3, shield: 0, bombs: 1,
            comboWindowMs: 2600, fireRateScale: 1, dpsScale: 1,
            wingColor: '#0284c7', bodyColor: '#e2e8f0', cockpitColor: '#38bdf8', flameColor: '#38bdf8',
            ultimate: {
                id: 'barrage', name: '超載齊射', icon: '🚀', durationMs: 5000,
                desc: '5秒全火力超頻＋持續齊發追蹤飛彈'
            }
        },
        lightning: {
            id: 'lightning', name: '閃電號', role: '高速型',
            speed: 465, lives: 3, shield: 0, bombs: 1,
            comboWindowMs: 3800, fireRateScale: 0.9, dpsScale: 1.1,
            wingColor: '#059669', bodyColor: '#ecfdf5', cockpitColor: '#34d399', flameColor: '#34d399',
            ultimate: {
                id: 'chrono', name: '時空緩速', icon: '⏱️', durationMs: 6000,
                desc: '6秒敵機與敵彈減速65%，自機全速穿梭'
            }
        },
        titan: {
            id: 'titan', name: '泰坦號', role: '重裝型',
            speed: 315, lives: 4, shield: 1, bombs: 2,
            comboWindowMs: 2600, fireRateScale: 1.05, dpsScale: 1,
            wingColor: '#b45309', bodyColor: '#fef3c7', cockpitColor: '#f59e0b', flameColor: '#fbbf24',
            ultimate: {
                id: 'aegis', name: '絕對力場', icon: '🛡️', durationMs: 4500,
                desc: '4.5秒無敵反射力場，將敵彈反彈為追蹤彈'
            }
        }
    };

    const ENEMY_SPECS = {
        scout: {
            width: 34, height: 34, hp: 1, speed: 155, points: 10,
            color: '#f43f5e', accent: '#fda4af', dropChance: 0.14
        },
        zigzag: {
            width: 40, height: 36, hp: 2, speed: 125, points: 25,
            color: '#f59e0b', accent: '#fde68a', dropChance: 0.22
        },
        striker: {
            width: 38, height: 38, hp: 2, speed: 105, points: 40,
            color: '#14b8a6', accent: '#99f6e4', dropChance: 0.28, shootInterval: 1750
        },
        splitter: {
            width: 42, height: 38, hp: 3, speed: 112, points: 45,
            color: '#84cc16', accent: '#d9f99d', dropChance: 0.26
        },
        mini: {
            width: 22, height: 22, hp: 1, speed: 205, points: 15,
            color: '#a3e635', accent: '#ecfccb', dropChance: 0.08
        },
        tank: {
            width: 54, height: 46, hp: 5, speed: 70, points: 60,
            color: '#a855f7', accent: '#e9d5ff', dropChance: 0.42, shootInterval: 1950
        },
        shielded: {
            width: 48, height: 44, hp: 3, shieldHp: 3, speed: 84, points: 55,
            color: '#3b82f6', accent: '#bfdbfe', dropChance: 0.36, shootInterval: 1850
        },
        meteor: {
            width: 44, height: 44, hp: 4, speed: 132, points: 65,
            color: '#94a3b8', accent: '#fbbf24', dropChance: 0.55
        },
        generator: {
            width: 28, height: 28, hp: 10, speed: 0, points: 80,
            color: '#0284c7', accent: '#7dd3fc', dropChance: 0.35
        },
        ufo: {
            width: 58, height: 28, hp: 6, speed: 145, points: 250,
            color: '#f59e0b', accent: '#fef08a', dropChance: 1.0
        },
        boss: {
            width: 148, height: 86, hp: 42, speed: 95, points: 350,
            color: '#ef4444', accent: '#fbbf24', dropChance: 1.0, shootInterval: 1050
        }
    };

    const BOSS_PATTERNS = [
        { id: 'fan', name: '烈焰驅逐艦', color: '#ef4444', accent: '#fbbf24', laserIntervalMs: 4400, laserCount: 1 },
        { id: 'spiral', name: '旋渦星艦', color: '#8b5cf6', accent: '#38bdf8', laserIntervalMs: 4100, laserCount: 1 },
        { id: 'summoner', name: '母艦司令', color: '#ec4899', accent: '#fde047', laserIntervalMs: 4700, laserCount: 2 },
        { id: 'fortress', name: '雙核護盾要塞', color: '#0ea5e9', accent: '#fde047', laserIntervalMs: 4300, laserCount: 2, hasGenerators: true }
    ];

    const WAVE_MODIFIERS = [
        {
            id: 'meteor_shower', icon: '☄️', name: '隕石雨',
            desc: '太空隕石貫穿戰場，擊碎高機率掉寶與高分',
            color: '#fbbf24', speedMult: 1, scoreMult: 1.15, ultGainMult: 1
        },
        {
            id: 'elite_squad', icon: '⚔️', name: '菁英突襲',
            desc: '護盾艦與分裂機增援，擊殺得分 +40%',
            color: '#60a5fa', speedMult: 1.05, scoreMult: 1.4, ultGainMult: 1.15
        },
        {
            id: 'overdrive_field', icon: '⚡', name: '超載力場',
            desc: '敵我節奏加速 +20%，得分與大招充能 +50%',
            color: '#f472b6', speedMult: 1.2, scoreMult: 1.5, ultGainMult: 1.5
        }
    ];

    const SPACE_THEMES = [
        {
            id: 'deep_space', name: '深空星海',
            bgStops: ['#050816', '#0b1228', '#111b3a'],
            nebulaColor: 'rgba(56, 189, 248, 0.11)',
            nebulaPos: [0.75, 0.25],
            starTint: '226, 232, 240'
        },
        {
            id: 'crimson_nebula', name: '紅巨星雲',
            bgStops: ['#160612', '#260b1f', '#1c102e'],
            nebulaColor: 'rgba(244, 63, 94, 0.14)',
            nebulaPos: [0.25, 0.3],
            starTint: '254, 215, 170'
        },
        {
            id: 'aurora_gate', name: '極光星門',
            bgStops: ['#041418', '#08232c', '#0e2a36'],
            nebulaColor: 'rgba(52, 211, 153, 0.14)',
            nebulaPos: [0.68, 0.22],
            starTint: '167, 243, 208'
        },
        {
            id: 'void_storm', name: '虛空雷暴',
            bgStops: ['#0d061c', '#1c0f38', '#121232'],
            nebulaColor: 'rgba(192, 132, 252, 0.16)',
            nebulaPos: [0.35, 0.26],
            starTint: '233, 213, 255'
        }
    ];

    const SKIN_CATALOG = [
        {
            id: 'classic', icon: '🚀', name: '星際原廠', reqAchievements: 0,
            desc: '經典戰機與青藍光束配色',
            beamColor: null, beamAura: null, palette: null
        },
        {
            id: 'cyber_neon', icon: '💜', name: '賽博霓虹', reqAchievements: 2,
            desc: '霓虹紫青塗裝＋洋紅離子光束',
            beamColor: '#e879f9', beamAura: 'rgba(232, 121, 249, 0.34)',
            palette: { wingColor: '#7c3aed', bodyColor: '#f5d0fe', cockpitColor: '#22d3ee', flameColor: '#e879f9' }
        },
        {
            id: 'solar_gold', icon: '👑', name: '皇家黃金', reqAchievements: 5,
            desc: '黑金王牌烤漆＋熾金太陽雷射',
            beamColor: '#fbbf24', beamAura: 'rgba(251, 191, 36, 0.38)',
            palette: { wingColor: '#b45309', bodyColor: '#fef08a', cockpitColor: '#f59e0b', flameColor: '#fde047' }
        },
        {
            id: 'crimson_ace', icon: '🔥', name: '王牌猩紅', reqAchievements: 8,
            desc: '猩紅白紋塗裝＋烈焰電漿光束',
            beamColor: '#fb7185', beamAura: 'rgba(244, 63, 94, 0.38)',
            palette: { wingColor: '#be123c', bodyColor: '#ffe4e6', cockpitColor: '#fbbf24', flameColor: '#fb7185' }
        }
    ];

    const PERK_CATALOG = [
        { id: 'crit', icon: '💥', name: '暴擊核心', desc: '全攻擊 +20% 暴擊率（雙倍傷害）', maxStacks: 3 },
        { id: 'vampire', icon: '🛡️', name: '擊殺充能', desc: '每擊毀 18 敵機自動回 1 護盾', maxStacks: 3 },
        { id: 'blast', icon: '🔥', name: '爆裂彈頭', desc: '敵機擊破產生範圍濺射爆炸', maxStacks: 3 },
        { id: 'wing_laser', icon: '🛸', name: '僚機超頻', desc: '立即獲得 1 僚機，僚機火力 +40%', maxStacks: 3 },
        { id: 'magnet_core', icon: '🧲', name: '永續磁場', desc: '永久小範圍吸寶，磁力時間 +50%', maxStacks: 2 },
        { id: 'overclock', icon: '⚙️', name: '射控超頻', desc: '全武器射速與雷射傷害 +15%', maxStacks: 3 },
        { id: 'bounty', icon: '💎', name: '賞金獵人', desc: '得分 +25%，道具掉落率提升', maxStacks: 3 },
        { id: 'armor_kit', icon: '❤️', name: '緊急整備', desc: '立即回復 1 生命與 1 EMP 炸彈', maxStacks: 3 }
    ];

    const PERK_SYNERGIES = [
        {
            id: 'crit_blast', icon: '⚡', name: '爆裂電漿',
            requires: ['crit', 'blast'],
            desc: '暴擊時額外引爆範圍電漿衝擊波'
        },
        {
            id: 'vampire_bounty', icon: '💠', name: '黃金壁壘',
            requires: ['vampire', 'bounty'],
            desc: '滿護盾時擊殺充能轉化為 +25 大招能量與加分'
        },
        {
            id: 'wing_overclock', icon: '🌪️', name: '聯動光陣',
            requires: ['wing_laser', 'overclock'],
            desc: '僚機升級為雙發穿透光束且傷害 +30%'
        },
        {
            id: 'magnet_armor', icon: '🔋', name: '磁能回收',
            requires: ['magnet_core', 'armor_kit'],
            desc: '拾取道具 +10 大招能量，每 3 個修復空護盾'
        }
    ];

    const ACHIEVEMENTS = [
        { id: 'first_boss', icon: '👑', name: '頭目獵手', desc: '擊敗第 1 隻關卡頭目' },
        { id: 'ufo_hunter', icon: '🛸', name: '黃金狙擊手', desc: '擊落 1 架黃金運輸機' },
        { id: 'combo_30', icon: '🔥', name: '連擊大師', desc: '單局達成 30 連擊' },
        { id: 'max_weapon', icon: '⚡', name: '光束主宰', desc: '將火力升至滿級 Lv.8' },
        { id: 'wave_10', icon: '🌌', name: '深空老兵', desc: '標準模式抵達第 10 波' },
        { id: 'perk_collector', icon: '🃏', name: '流派構築師', desc: '單局裝備 3 張強化卡' },
        { id: 'no_hit_boss', icon: '🛡️', name: '無傷王牌', desc: '無損血擊敗 1 隻頭目' },
        { id: 'boss_rush_clear', icon: '💀', name: '頭目連戰霸主', desc: 'Boss Rush 連續擊破 5 隻頭目' },
        { id: 'graze_master', icon: '✨', name: '擦彈舞者', desc: '單局達成 25 次擦彈蓄能' },
        { id: 'synergy_awakened', icon: '🌟', name: '流派覺醒', desc: '單局觸發 1 個強化流派協同' }
    ];

    const POWERUP_SPECS = {
        weapon: { label: '⚡', title: '火力升級！', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.5)' },
        shield: { label: '🛡️', title: '能量護盾！', color: '#22d3ee', glow: 'rgba(34, 211, 238, 0.5)' },
        bomb: { label: '💣', title: 'EMP 炸彈 +1', color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.5)' },
        life: { label: '❤️', title: '生命修復 +1', color: '#fb7185', glow: 'rgba(251, 113, 133, 0.5)' },
        wingman: { label: '🛸', title: '伴飛僚機部署！', color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.5)' },
        magnet: { label: '🧲', title: '磁力吸取啟動！', color: '#f472b6', glow: 'rgba(244, 114, 182, 0.5)' }
    };

    return {
        GAME_WIDTH,
        GAME_HEIGHT,
        MAX_LIVES,
        MAX_WEAPON_LEVEL,
        MAX_BOMBS,
        MAX_WINGMEN,
        MAGNET_DURATION_MS,
        MAGNET_PULL_RADIUS,
        HOMING_MAX_TURN_RATE,
        LASER_BURST_COUNT,
        LASER_SEGMENT_HEIGHT,
        LASER_SEGMENT_STEP,
        COMBO_WINDOW_MS,
        PLAYER_INVULN_MS,
        HIGH_SCORE_KEY,
        BEST_WAVE_KEY,
        SELECTED_SHIP_KEY,
        SELECTED_MODE_KEY,
        ACHIEVEMENTS_KEY,
        BOSS_RUSH_BEST_STAGE_KEY,
        BOSS_RUSH_BEST_TIME_KEY,
        DAILY_RECORD_KEY,
        SELECTED_SKIN_KEY,
        FINGER_OFFSET_KEY,
        HAPTICS_KEY,
        BOSS_RUSH_CLEAR_TARGET,
        TOUCH_FINGER_OFFSET_PX,
        MAX_ULT_ENERGY,
        GRAZE_PADDING,
        GRAZE_ULT_GAIN,
        GRAZE_FEVER_GAIN,
        FEVER_MAX_GAUGE,
        FEVER_DURATION_MS,
        SHIP_SPECS,
        ENEMY_SPECS,
        BOSS_PATTERNS,
        WAVE_MODIFIERS,
        SPACE_THEMES,
        SKIN_CATALOG,
        PERK_CATALOG,
        PERK_SYNERGIES,
        ACHIEVEMENTS,
        POWERUP_SPECS
    };
})();

if (typeof globalThis !== "undefined") globalThis.ShooterConfig = ShooterConfig;
if (typeof module !== "undefined" && module.exports) module.exports = ShooterConfig;
