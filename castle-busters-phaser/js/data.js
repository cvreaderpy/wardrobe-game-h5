'use strict';

const W = 960;
const H = 540;

const CFG = {
  // Matter 重力：gravity.y = 0.9 → 每 tick 加速度约 0.25 px/tick²（≈ 900 px/s²）
  gravityY: 0.9,
  gravityPerTick: 0.25,
  maxSpeed: 15.4,       // 力度 100 时的初速度（px/tick）
  cell: 24,             // 小方格：城堡更精致，给地形留出大片舞台
  cols: 7,
  rows: 7,
  chassisH: 16,
  chassisOverhang: 10,
  groundY: 472,
  heroHp: 55,
  chassisHp: 220,
  settleTime: 0.95,     // 弹道结束后切回合的等待秒数
  impactThreshold: 4.2, // 碰撞速度超过该值开始造成坠落/砸伤
  impactDmg: 7.5,
  maxRounds: 10,        // 每方最多 10 回合（共 20 回），打满按城堡完整度判胜
  crewBonusPerHero: 0.04, // 每名存活英雄为己方全体伤害 +4%
  pickupInterval: 2,    // 每 2 回合空投一个补给
};
const CELL = CFG.cell;
const CASTLE_W = CFG.cols * CELL;
// 城堡站位与地形剖面由 js/field.js 按每局随机生成

const TEAMS = [
  { name: '蓝队', color: 0x4fc3f7, colorHex: '#4fc3f7', dark: 0x1f6f96, darkHex: '#1f6f96', roof: '#3f9ad6', roofDark: '#1b5f8a' },
  { name: '红队', color: 0xff8a65, colorHex: '#ff8a65', dark: 0xa4472f, darkHex: '#a4472f', roof: '#d9534f', roofDark: '#8e2a26' },
];

const BLOCK_TYPES = {
  stone: { id: 'stone', name: '石墙', hp: 60, desc: '坚固墙体 · 血量 60' },
  wood: { id: 'wood', name: '木梁', hp: 36, desc: '轻便木梁 · 血量 36' },
  roof: { id: 'roof', name: '屋顶', hp: 44, desc: '彩色塔顶 · 血量 44' },
};
const BLOCK_ORDER = ['stone', 'wood', 'roof'];

const HEROES = [
  {
    id: 'knight', name: '骑士', weapon: '加农炮',
    desc: '标准炮弹：伤害 36，爆炸范围 42，弹坑 28（贴脸命中可拆木梁/屋顶）',
    dmg: 36, radius: 42, dig: 28, knock: 4, ammoMax: 4, startAmmo: 4,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_ball', shotRadius: 6,
  },
  {
    id: 'bomber', name: '爆破手', weapon: '大炸弹',
    desc: '大范围爆破：伤害 60，爆炸范围 60，弹坑 42（中心可直接炸碎石墙并掀飞周围方块）',
    dmg: 60, radius: 60, dig: 42, knock: 6, ammoMax: 2, startAmmo: 2,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_bomb', shotRadius: 8,
  },
  {
    id: 'gunner', name: '散弹手', weapon: '三连散弹',
    desc: '一次三发扇形：单发伤害 16，爆炸范围 30，弹坑 18',
    dmg: 16, radius: 30, dig: 18, knock: 2.8, ammoMax: 2, startAmmo: 2,
    shots: 3, spread: 7, pierce: 0, shotTex: 'shot_pellet', shotRadius: 5.5,
  },
  {
    id: 'lancer', name: '钻地手', weapon: '穿甲弹',
    desc: '穿透 1 个方块后爆炸：伤害 46，爆炸范围 34，弹坑 30',
    dmg: 46, radius: 34, dig: 30, knock: 4, ammoMax: 1, startAmmo: 1,
    shots: 1, spread: 0, pierce: 1, shotTex: 'shot_drill', shotRadius: 7,
  },
  {
    id: 'medic', name: '牧师', weapon: '圣光弹',
    desc: '支援：伤害 20 / 范围 44，爆炸治疗范围内友军 +24 生命，并修复友方方块 +22',
    dmg: 20, radius: 44, dig: 12, knock: 2.5, heal: 24, repair: 22, ammoMax: 2, startAmmo: 2,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_holy', shotRadius: 6,
  },
  {
    id: 'drummer', name: '鼓手', weapon: '战鼓炮',
    desc: '士气：伤害 32 / 范围 42 / 弹坑 26；只要鼓手存活，己方全体英雄伤害 +15%',
    dmg: 32, radius: 42, dig: 26, knock: 4, auraDmg: 0.15, ammoMax: 3, startAmmo: 3,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_ball', shotRadius: 6,
  },
];
const HERO_MAP = {};
for (const h of HEROES) HERO_MAP[h.id] = h;

const DEFAULT_LAYOUT = [
  'R.....R',
  'SS...SS',
  'SW...WS',
  'SW...WS',
  'SWWSWWS',
  'SW.S.WS',
  'SSSSSSS',
];
const DEFAULT_HEROES = [
  { id: 'knight', c: 2, r: 5 },
  { id: 'bomber', c: 4, r: 5 },
  { id: 'gunner', c: 2, r: 3 },
  { id: 'lancer', c: 4, r: 3 },
];

const THEMES = {
  volcano: { id: 'volcano', name: '熔岩战场', desc: '火山脚下，火星飞舞', weather: 'ember' },
  jungle: { id: 'jungle', name: '热带丛林', desc: '瀑布与丛林深处', weather: 'leaves' },
  desert: { id: 'desert', name: '沙漠遗迹', desc: '风沙漫天的黄沙战场', weather: 'sand' },
  snow: { id: 'snow', name: '冰雪王国', desc: '雪花飘落的雪原', weather: 'snow' },
  crystal: { id: 'crystal', name: '水晶洞穴', desc: '发光水晶与萤火', weather: 'firefly' },
};
const THEME_IDS = Object.keys(THEMES);

const PICKUPS = {
  ammo: { id: 'ammo', name: '弹药补给', short: '弹', color: '#ffd54f', tex: 'pickup_ammo' },
  repair: { id: 'repair', name: '维修补给', short: '修', color: '#81c784', tex: 'pickup_repair' },
  power: { id: 'power', name: '强化补给', short: '×2', color: '#ff8a65', tex: 'pickup_power' },
};
const PICKUP_IDS = Object.keys(PICKUPS);
