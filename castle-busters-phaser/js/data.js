'use strict';

const W = 960;
const H = 540;

const CFG = {
  // Matter 重力：gravity.y = 0.9 → 每 tick 加速度约 0.25 px/tick²（≈ 900 px/s²）
  gravityY: 0.9,
  gravityPerTick: 0.25,
  maxSpeed: 14.7,       // 力度 100 时的初速度（px/tick）
  cell: 36,
  cols: 7,
  rows: 7,
  chassisH: 26,
  chassisOverhang: 14,
  groundY: 472,
  heroHp: 62,
  chassisHp: 280,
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
  stone: { id: 'stone', name: '石墙', hp: 75, desc: '坚固墙体 · 血量 75' },
  wood: { id: 'wood', name: '木梁', hp: 45, desc: '轻便木梁 · 血量 45' },
  roof: { id: 'roof', name: '屋顶', hp: 55, desc: '彩色塔顶 · 血量 55' },
};
const BLOCK_ORDER = ['stone', 'wood', 'roof'];

const HEROES = [
  {
    id: 'knight', name: '骑士', weapon: '加农炮',
    desc: '标准炮弹：伤害 40，爆炸范围 62，弹坑 40（贴脸命中可拆木梁/屋顶）',
    dmg: 40, radius: 62, dig: 40, knock: 5.5, ammoMax: 4, startAmmo: 4,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_ball', shotScale: 0.85, shotRadius: 9,
  },
  {
    id: 'bomber', name: '爆破手', weapon: '大炸弹',
    desc: '大范围爆破：伤害 66，爆炸范围 88，弹坑 60（中心可直接炸碎石墙并掀飞周围方块）',
    dmg: 66, radius: 88, dig: 60, knock: 8, ammoMax: 2, startAmmo: 2,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_bomb', shotScale: 0.8, shotRadius: 11,
  },
  {
    id: 'gunner', name: '散弹手', weapon: '三连散弹',
    desc: '一次三发扇形：单发伤害 18，爆炸范围 44，弹坑 26',
    dmg: 18, radius: 44, dig: 26, knock: 3.8, ammoMax: 2, startAmmo: 2,
    shots: 3, spread: 7, pierce: 0, shotTex: 'shot_pellet', shotScale: 0.8, shotRadius: 8,
  },
  {
    id: 'lancer', name: '钻地手', weapon: '穿甲弹',
    desc: '穿透 1 个方块后爆炸：伤害 50，爆炸范围 50，弹坑 42',
    dmg: 50, radius: 50, dig: 42, knock: 5.5, ammoMax: 1, startAmmo: 1,
    shots: 1, spread: 0, pierce: 1, shotTex: 'shot_drill', shotScale: 0.8, shotRadius: 10,
  },
  {
    id: 'medic', name: '牧师', weapon: '圣光弹',
    desc: '支援：伤害 22 / 范围 64，爆炸治疗范围内友军 +26 生命，并修复友方方块 +30',
    dmg: 22, radius: 64, dig: 18, knock: 3.5, heal: 26, repair: 30, ammoMax: 2, startAmmo: 2,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_holy', shotScale: 0.85, shotRadius: 9,
  },
  {
    id: 'drummer', name: '鼓手', weapon: '战鼓炮',
    desc: '士气：伤害 36 / 范围 62 / 弹坑 36；只要鼓手存活，己方全体英雄伤害 +15%',
    dmg: 36, radius: 62, dig: 36, knock: 5.5, auraDmg: 0.15, ammoMax: 3, startAmmo: 3,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_ball', shotScale: 0.85, shotRadius: 9,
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
