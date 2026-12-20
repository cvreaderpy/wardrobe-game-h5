'use strict';

// ---------- 画布 ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

// ---------- 基础配置 ----------
const CFG = {
  gravity: 900,
  maxSpeed: 880,
  cell: 36,
  cols: 7,
  rows: 7,
  chassisH: 26,
  chassisOverhang: 14,
  groundY: 472,
  heroHp: 62,
  chassisHp: 320,
  heroMaxAmmoDefault: 4,
  settleTime: 0.9,
};
const CELL = CFG.cell;
const CASTLE_W = CFG.cols * CELL;
const ORIGIN_Y = CFG.groundY - CFG.chassisH - CFG.rows * CELL;
const CASTLE_X = [92, W - 92 - CASTLE_W];

// 队伍配色：0 蓝队（玩家 1），1 红队（玩家 2 / AI）
const TEAMS = [
  { name: '蓝队', color: '#4fc3f7', dark: '#1f6f96', roof: '#3f9ad6', roofDark: '#1b5f8a' },
  { name: '红队', color: '#ff8a65', dark: '#a4472f', roof: '#d9534f', roofDark: '#8e2a26' },
];

// ---------- 方块 ----------
const BLOCK_TYPES = {
  stone: { id: 'stone', name: '石墙', hp: 100, desc: '坚固墙体 · 血量 100' },
  wood: { id: 'wood', name: '木梁', hp: 55, desc: '轻便木梁 · 血量 55' },
  roof: { id: 'roof', name: '屋顶', hp: 70, desc: '彩色塔顶 · 血量 70' },
};
const BLOCK_ORDER = ['stone', 'wood', 'roof'];

// ---------- 英雄 ----------
const HEROES = [
  {
    id: 'knight', name: '骑士', weapon: '加农炮',
    desc: '标准炮弹：伤害 34，爆炸范围 58',
    dmg: 34, radius: 58, ammoMax: 4, startAmmo: 4,
    shots: 1, spread: 0, pierce: 0, shotR: 6,
  },
  {
    id: 'bomber', name: '爆破手', weapon: '大炸弹',
    desc: '大范围爆破：伤害 52，爆炸范围 82',
    dmg: 52, radius: 82, ammoMax: 2, startAmmo: 2,
    shots: 1, spread: 0, pierce: 0, shotR: 8,
  },
  {
    id: 'gunner', name: '散弹手', weapon: '三连散弹',
    desc: '一次三发扇形：单发伤害 16，范围 40',
    dmg: 16, radius: 40, ammoMax: 2, startAmmo: 2,
    shots: 3, spread: 7, pierce: 0, shotR: 5,
  },
  {
    id: 'lancer', name: '钻地手', weapon: '穿甲弹',
    desc: '穿透 1 个方块后爆炸：伤害 44，范围 46',
    dmg: 44, radius: 46, ammoMax: 1, startAmmo: 1,
    shots: 1, spread: 0, pierce: 1, shotR: 6,
  },
];
const HERO_MAP = {};
for (const h of HEROES) HERO_MAP[h.id] = h;

// ---------- 默认城堡布局（7x7，R=屋顶 S=石墙 W=木梁 .=空） ----------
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

// ---------- 战场主题 ----------
const THEMES = {
  volcano: {
    id: 'volcano', name: '熔岩战场',
    sky: ['#1b1020', '#5b1f1f', '#c2552b'],
    far: ['#2c1515', '#4d201c'],
    ground: ['#5a4038', '#241a18'],
    grass: '#8a5a44', grassDark: 'rgba(50, 30, 20, 0.7)',
    weather: 'ember',
    desc: '火山脚下，火星飞舞',
  },
  jungle: {
    id: 'jungle', name: '热带丛林',
    sky: ['#3f8fd0', '#9fd2f0', '#e6f7ff'],
    far: ['#3f7a5e', '#5d9b78'],
    ground: ['#7a6242', '#3d3020'],
    grass: '#5cb85a', grassDark: 'rgba(40, 100, 45, 0.7)',
    weather: 'leaves',
    desc: '丛林深处，落叶纷飞',
  },
  desert: {
    id: 'desert', name: '沙漠遗迹',
    sky: ['#e8b25e', '#f6d79a', '#fdf1d6'],
    far: ['#d8a968', '#ecc98a'],
    ground: ['#d9b26a', '#a47a3c'],
    grass: '#f0d089', grassDark: 'rgba(150, 110, 50, 0.6)',
    weather: 'sand',
    desc: '风沙漫天的黄沙战场',
  },
  snow: {
    id: 'snow', name: '冰雪王国',
    sky: ['#7fb2e5', '#cfe8fb', '#ffffff'],
    far: ['#a8cbe8', '#d3e7f6'],
    ground: ['#9fc4e0', '#5b7d9c'],
    grass: '#ffffff', grassDark: 'rgba(140, 180, 215, 0.7)',
    weather: 'snow',
    desc: '雪花飘落的雪原',
  },
  crystal: {
    id: 'crystal', name: '水晶洞穴',
    sky: ['#140f2e', '#3a1f6b', '#7a3fb5'],
    far: ['#241a4a', '#3f2f7a'],
    ground: ['#3a3155', '#1b1630'],
    grass: '#9c7ff0', grassDark: 'rgba(110, 80, 190, 0.7)',
    weather: 'firefly',
    desc: '发光水晶与萤火',
  },
};
const THEME_IDS = Object.keys(THEMES);
