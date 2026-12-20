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
  chassisHp: 320,
  settleTime: 0.95,     // 弹道结束后切回合的等待秒数
  impactThreshold: 4.2, // 碰撞速度超过该值开始造成坠落/砸伤
  impactDmg: 7.5,
};
const CELL = CFG.cell;
const CASTLE_W = CFG.cols * CELL;
const ORIGIN_Y = CFG.groundY - CFG.chassisH - CFG.rows * CELL;
const CASTLE_X = [92, W - 92 - CASTLE_W];

const TEAMS = [
  { name: '蓝队', color: 0x4fc3f7, colorHex: '#4fc3f7', dark: 0x1f6f96, darkHex: '#1f6f96', roof: '#3f9ad6', roofDark: '#1b5f8a' },
  { name: '红队', color: 0xff8a65, colorHex: '#ff8a65', dark: 0xa4472f, darkHex: '#a4472f', roof: '#d9534f', roofDark: '#8e2a26' },
];

const BLOCK_TYPES = {
  stone: { id: 'stone', name: '石墙', hp: 100, desc: '坚固墙体 · 血量 100' },
  wood: { id: 'wood', name: '木梁', hp: 55, desc: '轻便木梁 · 血量 55' },
  roof: { id: 'roof', name: '屋顶', hp: 70, desc: '彩色塔顶 · 血量 70' },
};
const BLOCK_ORDER = ['stone', 'wood', 'roof'];

const HEROES = [
  {
    id: 'knight', name: '骑士', weapon: '加农炮',
    desc: '标准炮弹：伤害 34，爆炸范围 58',
    dmg: 34, radius: 58, ammoMax: 4, startAmmo: 4,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_ball', shotScale: 0.85, shotRadius: 9,
  },
  {
    id: 'bomber', name: '爆破手', weapon: '大炸弹',
    desc: '大范围爆破：伤害 52，爆炸范围 82',
    dmg: 52, radius: 82, ammoMax: 2, startAmmo: 2,
    shots: 1, spread: 0, pierce: 0, shotTex: 'shot_bomb', shotScale: 0.8, shotRadius: 11,
  },
  {
    id: 'gunner', name: '散弹手', weapon: '三连散弹',
    desc: '一次三发扇形：单发伤害 16，爆炸范围 40',
    dmg: 16, radius: 40, ammoMax: 2, startAmmo: 2,
    shots: 3, spread: 7, pierce: 0, shotTex: 'shot_pellet', shotScale: 0.8, shotRadius: 8,
  },
  {
    id: 'lancer', name: '钻地手', weapon: '穿甲弹',
    desc: '穿透 1 个方块后爆炸：伤害 44，爆炸范围 46',
    dmg: 44, radius: 46, ammoMax: 1, startAmmo: 1,
    shots: 1, spread: 0, pierce: 1, shotTex: 'shot_drill', shotScale: 0.8, shotRadius: 10,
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
