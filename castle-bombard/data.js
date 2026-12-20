'use strict';

// ---------- 画布与基础配置 ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const CFG = {
  gravity: 900,          // 默认重力 px/s^2（场景可覆盖）
  maxSpeed: 800,         // 力度 100 时的初速度 px/s
  windAccel: 16,         // 每单位风力的水平加速度 px/s^2
  windMax: 8,
  explosionRadius: 40,   // 默认伤害半径
  craterRadius: 30,      // 默认挖坑半径
  baseDamage: 22,        // 爆炸中心伤害
  hpMax: 100,
  turnTime: 30,          // 回合限时（秒）
  castleW: 86,
  castleH: 76,
};

const P_COLORS = ['#4fc3f7', '#ff8a65', '#81c784', '#ba68c8'];
const P_DARKS = ['#1f6f96', '#a4472f', '#2e7d32', '#6a1b9a'];
const P_NAMES = ['玩家 1', '玩家 2', '玩家 3', '玩家 4'];

// 2 / 3 / 4 人时的城堡横坐标
const POSITIONS = {
  2: [130, 830],
  3: [140, 480, 820],
  4: [110, 360, 600, 850],
};

const HAZARD_LAVA = H - 28;    // 岩浆线
const HAZARD_WATER = H - 36;   // 水面线

// ---------- 场景（主题）定义 ----------
const THEMES = {
  plains: {
    id: 'plains', name: '经典平原',
    sky: ['#4f8fd6', '#a9d6f5', '#e9f6ff'],
    ground: ['#8a6a4a', '#4b3423'],
    grass: '#63b85a', grassDark: 'rgba(46, 110, 52, 0.55)',
    gravity: 900, craterMul: 1, weather: 'none',
    gen: 'plains',
    desc: '标准战场，起伏丘陵，适合熟悉操作',
  },
  canyon: {
    id: 'canyon', name: '落日峡谷',
    sky: ['#2b2f6b', '#d9774f', '#ffd28a'],
    ground: ['#7a5a45', '#3d2a20'],
    grass: '#c98a4b', grassDark: 'rgba(120, 70, 30, 0.6)',
    gravity: 900, craterMul: 1, weather: 'none',
    gen: 'canyon', hazardY: null,
    desc: '城堡之间有深谷，击退和坠落更容易致命',
  },
  ice: {
    id: 'ice', name: '冰雪之巅',
    sky: ['#7fb2e5', '#cfe8fb', '#ffffff'],
    ground: ['#9fc4e0', '#5b7d9c'],
    grass: '#ffffff', grassDark: 'rgba(140, 180, 215, 0.7)',
    gravity: 900, craterMul: 1, weather: 'snow', slide: true,
    gen: 'ice', hazardY: null,
    desc: '地面结冰：被爆炸波及的城堡会沿坡面下滑一段',
  },
  lava: {
    id: 'lava', name: '火山熔岩',
    sky: ['#1b1220', '#5b1f1f', '#b8462a'],
    ground: ['#4a3b36', '#241b19'],
    grass: '#6b5147', grassDark: 'rgba(40, 25, 20, 0.8)',
    gravity: 900, craterMul: 1, weather: 'ember', lava: true,
    gen: 'lava', hazardY: HAZARD_LAVA,
    desc: '底部是岩浆：地基被炸入岩浆层的城堡每回合灼烧 10 血',
  },
  desert: {
    id: 'desert', name: '沙漠遗迹',
    sky: ['#e8b25e', '#f6d79a', '#fdf1d6'],
    ground: ['#d9b26a', '#a47a3c'],
    grass: '#f0d089', grassDark: 'rgba(150, 110, 50, 0.6)',
    gravity: 900, craterMul: 1.5, weather: 'sand', windChange: 'turn',
    gen: 'desert', hazardY: null,
    desc: '沙地爆炸坑更大；沙尘暴让风力每回合重新随机',
  },
  bay: {
    id: 'bay', name: '海盗海湾',
    sky: ['#3f8fd0', '#9fd2f0', '#e6f7ff'],
    ground: ['#cdb07a', '#8a6f45'],
    grass: '#e0c384', grassDark: 'rgba(140, 110, 60, 0.6)',
    gravity: 900, craterMul: 1, weather: 'none', water: true,
    gen: 'bay', hazardY: HAZARD_WATER,
    desc: '城堡之间有水域：掉入水中直接判负',
  },
  night: {
    id: 'night', name: '夜空浮岛',
    sky: ['#0b1030', '#23306b', '#5a6bb5'],
    ground: ['#3b4666', '#1c2238'],
    grass: '#7f97e8', grassDark: 'rgba(60, 80, 150, 0.7)',
    gravity: 620, craterMul: 1, weather: 'firefly',
    gen: 'night', hazardY: null,
    desc: '低重力：炮弹飞得更慢更远，需要重新适应手感',
  },
  forest: {
    id: 'forest', name: '森林遗迹',
    sky: ['#4e8a6e', '#a8d5b5', '#e7f5e2'],
    ground: ['#6b5a40', '#3a2f20'],
    grass: '#5cb85a', grassDark: 'rgba(40, 100, 45, 0.7)',
    gravity: 900, craterMul: 1, weather: 'leaves', pillars: true,
    gen: 'forest', hazardY: null,
    desc: '场上有可破坏的石柱掩体，能挡下炮弹',
  },
};
const THEME_IDS = Object.keys(THEMES);

// ---------- 道具定义 ----------
const ITEMS = [
  {
    id: 'x2', name: '×2 弹', short: '×2', desc: '本发伤害翻倍', kind: 'attack', uses: 2,
    profile: { mult: 2 },
  },
  {
    id: 'x3', name: '×3 弹', short: '×3', desc: '本发伤害三倍，射程缩短 15%', kind: 'attack', uses: 1,
    profile: { mult: 3, speedMul: 0.85 },
  },
  {
    id: 'trident', name: '三叉戟', short: '三叉戟', desc: '一次三发扇形，单发 60% 伤害', kind: 'attack', uses: 1,
    profile: { mult: 0.6, shots: 3, spread: 8 },
  },
  {
    id: 'nuke', name: '核弹', short: '核弹', desc: '爆炸范围与坑洞更大', kind: 'attack', uses: 1,
    profile: { mult: 1, blastMul: 1.75, craterMul: 1.8 },
  },
  {
    id: 'drill', name: '钻头', short: '钻头', desc: '穿透地形，命中伤害 1.4 倍', kind: 'attack', uses: 1,
    profile: { mult: 1.4, pierce: true, craterMul: 1.2 },
  },
  {
    id: 'scatter', name: '散弹', short: '散弹', desc: '一次 5 发小弹，单发 35% 伤害', kind: 'attack', uses: 2,
    profile: { mult: 0.35, shots: 5, spread: 10, blastMul: 0.7, craterMul: 0.6 },
  },
  {
    id: 'airburst', name: '空爆弹', short: '空爆', desc: '飞到轨迹最高点自动引爆', kind: 'attack', uses: 1,
    profile: { mult: 1.15, blastMul: 1.35, airburst: true },
  },
  {
    id: 'aim', name: '瞄准镜', short: '瞄准', desc: '显示本回合的弹道预测虚线', kind: 'support', uses: 2,
  },
  {
    id: 'shield', name: '护盾', short: '护盾', desc: '到下次自己回合前受到的伤害减半', kind: 'support', uses: 1,
  },
  {
    id: 'heal', name: '医疗包', short: '医疗', desc: '立即回复 20 点血量', kind: 'support', uses: 1,
  },
  {
    id: 'teleport', name: '传送', short: '传送', desc: '随机传送到一个安全位置', kind: 'support', uses: 1,
  },
  {
    id: 'freeze', name: '急冻', short: '急冻', desc: '所有对手下一回合力度锁定为 40', kind: 'support', uses: 1,
  },
];
const ITEM_MAP = {};
for (const it of ITEMS) ITEM_MAP[it.id] = it;

// ---------- AI 难度 ----------
const AI_DIFF = {
  easy: { angErr: 6, powErr: 10, itemChance: 0.2 },
  normal: { angErr: 3, powErr: 5, itemChance: 0.45 },
  hard: { angErr: 1.2, powErr: 2.5, itemChance: 0.7 },
};

// ---------- 设置面板选项 ----------
const SCENE_OPTIONS = [{ id: 'random', name: '随机场景' }].concat(
  THEME_IDS.map(id => ({ id, name: THEMES[id].name }))
);
const MODE_OPTIONS = [
  { id: 'pvp', name: '双人同屏' },
  { id: 'ai', name: '人机对战' },
  { id: 'ffa3', name: '三人乱斗' },
  { id: 'ffa4', name: '四人乱斗' },
];
const AI_OPTIONS = [
  { id: 'easy', name: '简单' },
  { id: 'normal', name: '普通' },
  { id: 'hard', name: '困难' },
];
