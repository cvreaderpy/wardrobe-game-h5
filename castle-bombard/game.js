'use strict';

// ---------- 全局状态 ----------
let terrain = new Float32Array(W);
let state = null;
let clouds = [];
let time = 0;
let lastTimerText = '';
const setupSel = { themeId: 'random', mode: 'pvp', ai: 'normal' };

// ---------- DOM ----------
const UI = {
  players: document.getElementById('players'),
  wind: document.getElementById('wind'),
  round: document.getElementById('round'),
  timer: document.getElementById('timer'),
  itembar: document.getElementById('itembar'),
  itemDesc: document.getElementById('itemDesc'),
  angle: document.getElementById('angle'),
  power: document.getElementById('power'),
  angleVal: document.getElementById('angleVal'),
  powerVal: document.getElementById('powerVal'),
  flipBtn: document.getElementById('flipBtn'),
  fireBtn: document.getElementById('fireBtn'),
  restartBtn: document.getElementById('restartBtn'),
  setupBtn: document.getElementById('setupBtn'),
  setup: document.getElementById('setup'),
  sceneChips: document.getElementById('sceneChips'),
  modeChips: document.getElementById('modeChips'),
  aiChips: document.getElementById('aiChips'),
  aiRow: document.getElementById('aiRow'),
  themeDesc: document.getElementById('themeDesc'),
  startBtn: document.getElementById('startBtn'),
  backBtn: document.getElementById('backBtn'),
};

// ---------- 基础工具 ----------
function terrainAt(x) {
  if (x <= 0) return terrain[0];
  if (x >= W - 1) return terrain[W - 1];
  return terrain[Math.round(x)];
}

function randWind(max) {
  const m = max != null ? max : CFG.windMax;
  return Math.floor(Math.random() * (m * 2 + 1)) - m;
}

function curPlayer() {
  return state.players[state.turn];
}

function addFloater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, age: 0, life: 1.15 });
}

function gapMids(positions) {
  const mids = [];
  for (let i = 0; i < positions.length - 1; i++) {
    mids.push((positions[i] + positions[i + 1]) / 2);
  }
  return mids;
}

// ---------- 地形生成 ----------
function generateTerrain(theme, positions) {
  const cap = theme.hazardY != null ? theme.hazardY : H;
  const phase = Math.random() * Math.PI * 2;
  const phase2 = Math.random() * Math.PI * 2;
  const base = 430;
  const gaps = gapMids(positions);
  const gapW = Math.max(70, Math.min(110, (positions[1] - positions[0]) * 0.28));
  const plainsT = Math.floor(Math.random() * 4);

  for (let x = 0; x < W; x++) {
    let y = base;
    switch (theme.gen) {
      case 'plains':
        if (plainsT === 0) {
          y += Math.sin(x * 0.008 + phase) * 24;
        } else if (plainsT === 1) {
          y += Math.sin(x * 0.010 + phase) * 28;
          y -= Math.exp(-Math.pow((x - W * 0.5) / 90, 2)) * 55;
        } else if (plainsT === 2) {
          y += (x / W - 0.5) * 70 + Math.sin(x * 0.02 + phase) * 8;
        } else {
          y += Math.sin(x * 0.013 + phase) * 24 + Math.sin(x * 0.031 + phase2) * 10;
        }
        break;
      case 'canyon':
        y += Math.sin(x * 0.009 + phase) * 14;
        for (const m of gaps) y += Math.exp(-Math.pow((x - m) / gapW, 2)) * 150;
        break;
      case 'ice':
        y += Math.sin(x * 0.006 + phase) * 16 + Math.sin(x * 0.015 + phase2) * 6;
        break;
      case 'lava':
        y += Math.sin(x * 0.007 + phase) * 26 + Math.sin(x * 0.02 + phase2) * 8;
        y -= Math.exp(-Math.pow((x - W * 0.5) / 80, 2)) * 60;
        break;
      case 'desert':
        y += Math.sin(x * 0.005 + phase) * 30 + Math.sin(x * 0.011 + phase2) * 12;
        break;
      case 'bay':
        y += Math.sin(x * 0.008 + phase) * 16;
        for (const m of gaps) y += Math.exp(-Math.pow((x - m) / gapW, 2)) * 240;
        break;
      case 'night':
        y += Math.sin(x * 0.006 + phase) * 30 + Math.sin(x * 0.017 + phase2) * 10;
        break;
      case 'forest':
        y += Math.sin(x * 0.009 + phase) * 20 + Math.sin(x * 0.02 + phase2) * 8;
        break;
    }
    terrain[x] = clamp(y, 330, cap);
  }

  // 削平城堡脚下
  for (const cx of positions) {
    const target = terrain[Math.round(cx)];
    const half = 70, feather = 60;
    const x0 = Math.max(0, cx - half - feather);
    const x1 = Math.min(W - 1, cx + half + feather);
    for (let x = x0; x <= x1; x++) {
      const d = Math.abs(x - cx);
      if (d <= half) {
        terrain[x] = target;
      } else {
        const k = 1 - (d - half) / feather;
        const s = k * k * (3 - 2 * k);
        terrain[x] = terrain[x] * (1 - s) + target * s;
      }
    }
  }

  // 平滑
  const copy = terrain.slice();
  for (let x = 1; x < W - 1; x++) {
    terrain[x] = (copy[x - 1] + copy[x] * 2 + copy[x + 1]) / 4;
  }
  for (let x = 0; x < W; x++) terrain[x] = clamp(terrain[x], 330, cap);
}

function carveCrater(cx, cy, r) {
  const cap = state.theme.hazardY != null ? state.theme.hazardY : H;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(W - 1, Math.ceil(cx + r));
  for (let x = x0; x <= x1; x++) {
    const dx = x - cx;
    const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
    const bottom = Math.min(cap, cy + dy);
    if (bottom > terrain[x]) terrain[x] = bottom;
  }
}

// ---------- 对局初始化 ----------
function makePlayer(idx, x, isAI) {
  const cap = state.theme.hazardY != null ? state.theme.hazardY : H;
  const items = {};
  for (const it of ITEMS) items[it.id] = it.uses;
  return {
    idx,
    x,
    baseY: Math.min(cap, terrainAt(x)),
    hp: CFG.hpMax,
    angle: 45,
    power: 65,
    facing: 1,
    isAI: !!isAI,
    items,
    selectedItem: null,
    shieldTurns: 0,
    frozenNext: false,
    aimActive: false,
    color: P_COLORS[idx % P_COLORS.length],
    dark: P_DARKS[idx % P_DARKS.length],
    _panel: null,
    _hpFill: null,
    _hpNum: null,
  };
}

function makePillars(positions) {
  const list = [];
  let tries = 0;
  while (list.length < 5 && tries < 300) {
    tries++;
    const x = 110 + Math.random() * (W - 220);
    if (positions.some(px => Math.abs(px - x) < 120)) continue;
    if (list.some(pl => Math.abs(pl.x - x) < 90)) continue;
    list.push({ x, w: 26, h: 96, baseY: terrainAt(x), hp: 70, maxHp: 70 });
  }
  return list;
}

function newGame(config) {
  const cfg = Object.assign({ themeId: 'random', mode: 'pvp', ai: 'normal' }, config);
  const themeId = cfg.themeId === 'random'
    ? THEME_IDS[Math.floor(Math.random() * THEME_IDS.length)]
    : (THEMES[cfg.themeId] ? cfg.themeId : 'plains');
  const theme = THEMES[themeId];
  const n = cfg.mode === 'ffa3' ? 3 : cfg.mode === 'ffa4' ? 4 : 2;
  const positions = POSITIONS[n];

  generateTerrain(theme, positions);

  state = {
    config: cfg,
    theme,
    players: [],
    pillars: [],
    turn: 0,
    round: 1,
    wind: 0,
    phase: 'aim',
    shots: [],
    doneTrails: [],
    effects: [],
    floaters: [],
    trajectoryPreview: null,
    turnTimeLeft: CFG.turnTime,
    resolveTimer: 0,
    winner: null,
    frozenTurn: false,
    aiPlanned: false,
    aiTimer: 0,
    weather: [],
    stars: [],
    particles: [],
    shake: 0,
    drag: null,
  };

  for (let i = 0; i < n; i++) {
    state.players.push(makePlayer(i, positions[i], cfg.mode === 'ai' && i === 1));
  }
  // 初始朝向：面向最近的对手
  for (const p of state.players) {
    const others = state.players.filter(q => q !== p);
    const near = others.reduce((a, b) => Math.abs(a.x - p.x) <= Math.abs(b.x - p.x) ? a : b);
    p.facing = near.x >= p.x ? 1 : -1;
  }
  if (theme.pillars) state.pillars = makePillars(positions);

  clouds = [];
  for (let i = 0; i < 4; i++) {
    clouds.push({
      x: Math.random() * (W + 200) - 100,
      y: 45 + Math.random() * 130,
      s: 0.7 + Math.random() * 0.7,
      v: 4 + Math.random() * 8,
    });
  }

  if (theme.id === 'night') {
    for (let i = 0; i < 70; i++) {
      state.stars.push({
        x: Math.random() * W,
        y: Math.random() * H * 0.55,
        r: 0.7 + Math.random() * 1.5,
        ph: Math.random() * Math.PI * 2,
      });
    }
  }

  initWeather();
  buildPanels();
  lastTimerText = '';

  state.turn = Math.floor(Math.random() * n);
  state.round = 1;
  state.wind = randWind(theme.windMax != null ? theme.windMax : CFG.windMax);
  startTurn(state.turn, false);
  syncUI();
}

function buildPanels() {
  UI.players.innerHTML = '';
  for (const p of state.players) {
    const div = document.createElement('div');
    div.className = 'player';
    div.style.setProperty('--c', p.color);
    const name = p.isAI ? `${P_NAMES[p.idx]} <span class="aiTag">AI</span>` : P_NAMES[p.idx];
    div.innerHTML = `<div class="name">${name}</div>` +
      `<div class="hpbar"><div class="hpfill"></div></div>` +
      `<div class="hpnum"></div>`;
    p._panel = div;
    p._hpFill = div.querySelector('.hpfill');
    p._hpNum = div.querySelector('.hpnum');
    UI.players.appendChild(div);
  }
}

// ---------- 回合流程 ----------
function startTurn(idx, wrap) {
  const p = state.players[idx];
  state.turn = idx;
  if (wrap) state.round++;
  // 每回合风力都重新随机，避免上一发的角度/力度直接复读
  state.wind = randWind(state.theme.windMax != null ? state.theme.windMax : CFG.windMax);

  state.phase = 'aim';
  state.turnTimeLeft = CFG.turnTime;
  state.trajectoryPreview = null;
  state.aiPlanned = false;
  state.aiTimer = 0;
  state.frozenTurn = false;
  state.shots = [];
  state.doneTrails = [];
  state.drag = null;

  p.selectedItem = null;
  p.aimActive = false;
  if (p.shieldTurns > 0) p.shieldTurns--;
  if (p.frozenNext) {
    p.frozenNext = false;
    p.power = Math.min(p.power, 40);
    state.frozenTurn = true;
    addFloater(p.x, castleRect(p).y - 16, '急冻：力度 40', '#b3e5fc');
  }

  // 岩浆灼烧
  if (state.theme.lava && p.baseY >= state.theme.hazardY - 2) {
    p.hp = Math.max(0, p.hp - 10);
    addFloater(p.x, castleRect(p).y - 16, '岩浆 -10', '#ff7043');
    if (p.hp <= 0) {
      const alive = state.players.filter(pl => pl.hp > 0);
      if (alive.length <= 1) {
        state.winner = alive.length === 1 ? alive[0].idx : -1;
        state.phase = 'over';
        syncUI();
        return;
      }
      advanceTurn();
      return;
    }
  }

  syncUI();
}

function advanceTurn() {
  const n = state.players.length;
  let t = state.turn;
  let wrap = false;
  for (let k = 0; k < n; k++) {
    t++;
    if (t >= n) {
      t = 0;
      wrap = true;
    }
    if (state.players[t].hp > 0) break;
  }
  startTurn(t, wrap);
}

// ---------- 道具 ----------
function shotProfile(it) {
  const prof = {
    mult: 1, blastMul: 1, craterMul: 1, speedMul: 1,
    shots: 1, spread: 0, pierce: false, airburst: false,
  };
  if (it && it.profile) Object.assign(prof, it.profile);
  return prof;
}

function buildItemBar() {
  UI.itembar.innerHTML = '<span class="label">道具</span>';
  for (const it of ITEMS) {
    const btn = document.createElement('button');
    btn.className = 'item' + (it.kind === 'support' ? ' support' : '');
    btn.dataset.id = it.id;
    btn.title = `${it.name}：${it.desc}`;
    btn.addEventListener('click', () => onItemClick(it.id));
    btn.addEventListener('mouseenter', () => showItemDesc(it.id));
    btn.addEventListener('focus', () => showItemDesc(it.id));
    it._btn = btn;
    UI.itembar.appendChild(btn);
  }
}

function showItemDesc(id) {
  const it = ITEM_MAP[id];
  if (!it) return;
  UI.itemDesc.textContent = `${it.name}：${it.desc}（${it.kind === 'attack' ? '攻击类，发射前选用' : '功能类，点击立即生效'}）`;
}

function onItemClick(id) {
  if (!canPlayerAct()) return;
  const p = curPlayer();
  const it = ITEM_MAP[id];
  if (!it) return;
  if ((p.items[id] || 0) <= 0) return;
  showItemDesc(id);
  if (it.kind === 'attack') {
    p.selectedItem = p.selectedItem === id ? null : id;
    syncUI();
    return;
  }
  if (useSupport(p, id)) syncUI();
}

function useSupport(p, id) {
  if ((p.items[id] || 0) <= 0) return false;

  if (id === 'heal') {
    if (p.hp >= CFG.hpMax) return false;
    p.items.heal--;
    p.hp = Math.min(CFG.hpMax, p.hp + 20);
    addFloater(p.x, castleRect(p).y - 16, '+20', '#81c784');
    return true;
  }
  if (id === 'aim') {
    p.items.aim--;
    p.aimActive = true;
    return true;
  }
  if (id === 'shield') {
    if (p.shieldTurns > 0) return false;
    p.items.shield--;
    p.shieldTurns = 1;
    addFloater(p.x, castleRect(p).y - 16, '护盾', '#ffd54f');
    return true;
  }
  if (id === 'teleport') {
    p.items.teleport--;
    teleportPlayer(p);
    return true;
  }
  if (id === 'freeze') {
    p.items.freeze--;
    for (const q of state.players) {
      if (q !== p && q.hp > 0) q.frozenNext = true;
    }
    addFloater(p.x, castleRect(p).y - 16, '急冻！', '#b3e5fc');
    return true;
  }
  return false;
}

function teleportPlayer(p) {
  const cap = state.theme.hazardY != null ? state.theme.hazardY : H;
  let best = null;
  for (let i = 0; i < 50; i++) {
    const x = 100 + Math.random() * (W - 200);
    if (state.players.some(q => q !== p && Math.abs(q.x - x) < 130)) continue;
    if (state.theme.hazardY != null && terrainAt(x) >= cap - 15) continue;
    best = x;
    break;
  }
  if (best != null) p.x = best;
  p.baseY = Math.min(cap, terrainAt(p.x));
  const others = state.players.filter(q => q !== p && q.hp > 0);
  if (others.length) {
    const near = others.reduce((a, b) => Math.abs(a.x - p.x) <= Math.abs(b.x - p.x) ? a : b);
    p.facing = near.x >= p.x ? 1 : -1;
  }
  state.effects.push({ x: p.x, y: p.baseY - 40, r: 4, max: 50, age: 0, life: 0.4 });
}

// ---------- 发射与弹道 ----------
function spawnShot(p, angleRad, speed, prof) {
  const dir = p.facing;
  const pivot = cannonPivot(p);
  const mx = pivot.x + dir * Math.cos(angleRad) * 26;
  const my = pivot.y - Math.sin(angleRad) * 26;
  state.shots.push({
    x: mx,
    y: my,
    vx: dir * Math.cos(angleRad) * speed,
    vy: -Math.sin(angleRad) * speed,
    mult: prof.mult,
    blastR: CFG.explosionRadius * prof.blastMul,
    craterR: CFG.craterRadius * prof.craterMul,
    pierce: !!prof.pierce,
    airburst: !!prof.airburst,
    age: 0,
    owner: p.idx,
    trail: [{ x: mx, y: my }],
    emitT: 0,
  });
}

function spawnMuzzle(s) {
  const len = Math.hypot(s.vx, s.vy) || 1;
  const dx = s.vx / len;
  const dy = s.vy / len;
  for (let i = 0; i < 5; i++) {
    const sp = 60 + Math.random() * 140;
    const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.2;
    state.particles.push({
      type: 'spark', x: s.x, y: s.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.18 + Math.random() * 0.16, age: 0,
      size: 1.6 + Math.random() * 1.6, color: Math.random() < 0.5 ? '#ffe082' : '#ffb74d',
    });
  }
  state.particles.push({
    type: 'smoke', x: s.x, y: s.y, vx: dx * 30, vy: dy * 30 - 10,
    life: 0.4, age: 0, size: 5, color: '#e0d4bc',
  });
}

function spawnBurst(x, y, R) {
  const n = Math.min(26, Math.round(10 + R * 0.25));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 80 + Math.random() * 240;
    state.particles.push({
      type: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.35 + Math.random() * 0.35, age: 0,
      size: 2 + Math.random() * 2, color: Math.random() < 0.5 ? '#ffd54f' : '#ff7043',
    });
  }
  for (let i = 0; i < 8; i++) {
    state.particles.push({
      type: 'smoke',
      x: x + (Math.random() - 0.5) * 20,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 40,
      vy: -20 - Math.random() * 40,
      life: 0.7 + Math.random() * 0.5, age: 0,
      size: 8 + Math.random() * 10, color: '#9aa3b2',
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const sp = 120 + Math.random() * 180;
    state.particles.push({
      type: 'debris', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.6 + Math.random() * 0.4, age: 0,
      size: 2 + Math.random() * 2.5, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 12,
      color: state.theme.ground[0],
    });
  }
}

function fire() {
  if (state.phase !== 'aim') return;
  const p = curPlayer();
  let chosen = null;
  if (p.selectedItem) {
    const it = ITEM_MAP[p.selectedItem];
    if (it && (p.items[it.id] || 0) > 0) chosen = it;
  }
  if (chosen) p.items[chosen.id]--;
  const prof = shotProfile(chosen);
  const rad = p.angle * Math.PI / 180;
  const speed = (p.power / 100) * CFG.maxSpeed * prof.speedMul;

  state.shots = [];
  state.doneTrails = [];
  if (prof.shots === 1) {
    spawnShot(p, rad, speed, prof);
  } else {
    for (let i = 0; i < prof.shots; i++) {
      const off = (i - (prof.shots - 1) / 2) * (prof.spread * Math.PI / 180);
      spawnShot(p, rad + off, speed, prof);
    }
  }
  for (const s of state.shots) spawnMuzzle(s);
  p.aimActive = false;
  p.selectedItem = null;
  state.trajectoryPreview = null;
  state.drag = null;
  state.phase = 'flying';
  syncUI();
}

function hitEnemyCastle(px, py, owner) {
  for (const c of state.players) {
    if (c.idx === owner || c.hp <= 0) continue;
    const r = castleRect(c);
    if (px >= r.x - 2 && px <= r.x + r.w + 2 && py >= r.y - 2 && py <= r.y + r.h + 2) return c;
  }
  return null;
}

function hitPillar(px, py) {
  for (const pl of state.pillars) {
    const r = pillarRect(pl);
    if (px >= r.x - 1 && px <= r.x + r.w + 1 && py >= r.y - 1 && py <= r.y + r.h + 1) return pl;
  }
  return null;
}

function updateShots(dt) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;

  for (let step = 0; step < steps; step++) {
    if (state.phase !== 'flying') return;
    for (let i = state.shots.length - 1; i >= 0; i--) {
      if (i >= state.shots.length) continue;
      const s = state.shots[i];
      s.vx += state.wind * CFG.windAccel * h;
      s.vy += state.theme.gravity * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.age += h;

      // 飞行拖尾烟雾
      s.emitT += h;
      if (s.emitT > 0.035) {
        s.emitT = 0;
        state.particles.push({
          type: 'smoke', x: s.x, y: s.y,
          vx: -s.vx * 0.06, vy: -s.vy * 0.06 - 8,
          life: 0.35, age: 0, size: 3 + Math.random() * 2, color: '#d8d2c2',
        });
      }

      const lastPt = s.trail[s.trail.length - 1];
      if (!lastPt || Math.hypot(s.x - lastPt.x, s.y - lastPt.y) > 5) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 260) s.trail.shift();
      }

      // 空爆弹：到达最高点自动引爆
      if (s.airburst && s.age > 0.05 && s.vy >= 0) {
        state.doneTrails.push(s.trail);
        state.shots.splice(i, 1);
        explode(s.x, s.y, s);
        if (state.phase !== 'flying') return;
        continue;
      }

      // 出界
      if (s.x < -60 || s.x > W + 60 || s.y > H + 80) {
        state.doneTrails.push(s.trail);
        state.shots.splice(i, 1);
        continue;
      }

      // 命中城堡
      if (hitEnemyCastle(s.x, s.y, s.owner)) {
        state.doneTrails.push(s.trail);
        state.shots.splice(i, 1);
        explode(s.x, s.y, s);
        if (state.phase !== 'flying') return;
        continue;
      }

      // 命中石柱
      if (hitPillar(s.x, s.y)) {
        state.doneTrails.push(s.trail);
        state.shots.splice(i, 1);
        explode(s.x, s.y, s);
        if (state.phase !== 'flying') return;
        continue;
      }

      // 命中地形（钻头可穿透）
      if (!s.pierce && s.x >= 0 && s.x <= W - 1 && s.y >= terrainAt(s.x)) {
        state.doneTrails.push(s.trail);
        state.shots.splice(i, 1);
        explode(s.x, terrainAt(s.x), s);
        if (state.phase !== 'flying') return;
        continue;
      }
    }
  }

  if (state.phase === 'flying' && state.shots.length === 0) {
    finishShot();
  }
}

function finishShot() {
  state.phase = 'resolved';
  state.resolveTimer = 0.85;
  updateTimerUI();
  syncUI();
}

function explode(x, y, s) {
  const R = s.blastR;
  const CR = s.craterR * (state.theme.craterMul || 1);

  state.effects.push({ x, y, r: 4, max: R * 1.7, age: 0, life: 0.45 });
  spawnBurst(x, y, R);
  state.shake = Math.max(state.shake, 0.14 + R / 450);
  carveCrater(x, y, CR);

  const hitCastles = [];
  for (const c of state.players) {
    if (c.hp <= 0) continue;
    const d = distToRect(x, y, castleRect(c));
    if (d < R) {
      let dmg = Math.round(CFG.baseDamage * (1 - d / R) * s.mult);
      if (dmg < 1 && d < R * 0.9) dmg = 1;
      if (dmg > 0 && c.shieldTurns > 0) dmg = Math.max(1, Math.round(dmg * 0.5));
      if (dmg > 0) {
        c.hp = Math.max(0, c.hp - dmg);
        hitCastles.push({ c, d });
        const suffix = s.mult >= 2 ? ` ×${s.mult}` : '';
        addFloater(c.x, castleRect(c).y - 16, `-${dmg}${suffix}`, s.mult >= 2 ? '#ff5252' : '#ffffff');
      }
    }
  }

  for (let i = state.pillars.length - 1; i >= 0; i--) {
    const pl = state.pillars[i];
    const d = distToRect(x, y, pillarRect(pl));
    if (d < R) {
      pl.hp -= Math.round(10 + 30 * (1 - d / R));
      if (pl.hp <= 0) {
        state.pillars.splice(i, 1);
        state.effects.push({ x: pl.x, y: pl.baseY - pl.h / 2, r: 6, max: 50, age: 0, life: 0.4 });
      }
    }
  }

  // 爆炸击退：把被命中的城堡沿水平方向推开，使同一套角度/力度无法稳定复读
  for (const h of hitCastles) {
    const c = h.c;
    if (c.hp <= 0) continue;
    const dx = c.x - x;
    const dir = Math.abs(dx) > 6 ? Math.sign(dx) : (s.vx >= 0 ? 1 : -1);
    let push = Math.min(50, 14 + 16 * s.mult) * (1 - h.d / R) + 4;
    if (c.shieldTurns > 0) push *= 0.5;
    push = Math.round(push);
    if (push > 0) {
      c.x = clamp(c.x + dir * push, 64, W - 64);
    }
  }

  for (const c of state.players) settleCastle(c);

  if (state.theme.slide) {
    for (const h of hitCastles) {
      const c = h.c;
      if (c.hp <= 0) continue;
      const g = terrainAt(c.x + 10) - terrainAt(c.x - 10);
      if (Math.abs(g) > 4) {
        const dir = g > 0 ? 1 : -1;
        c.x = clamp(c.x + dir * 28, 70, W - 70);
        settleCastle(c);
      }
    }
  }

  const alive = state.players.filter(pl => pl.hp > 0);
  if (alive.length <= 1) {
    state.winner = alive.length === 1 ? alive[0].idx : -1;
    state.phase = 'over';
    state.shots = [];
    syncUI();
  }
}

function settleCastle(c) {
  const cap = state.theme.hazardY != null ? state.theme.hazardY : H;
  const support = Math.min(cap, terrainAt(c.x));
  if (support > c.baseY + 1) {
    const drop = support - c.baseY;
    c.baseY = support;
    const dmg = Math.min(40, Math.floor(drop / 30) * 5);
    if (dmg > 0) {
      c.hp = Math.max(0, c.hp - dmg);
      addFloater(c.x, castleRect(c).y - 16, `坠落 -${dmg}`, '#ffd54f');
    }
  }
  if (state.theme.water && c.hp > 0 && c.baseY >= state.theme.hazardY - 2) {
    c.hp = 0;
    addFloater(c.x, castleRect(c).y - 16, '落水！', '#4fc3f7');
  }
}

// ---------- 弹道预测（瞄准镜） ----------
function computePreview() {
  if (state.phase !== 'aim') return null;
  const p = curPlayer();
  if (p.isAI || !p.aimActive) return null;
  const it = p.selectedItem ? ITEM_MAP[p.selectedItem] : null;
  const prof = shotProfile(it);
  const rad = p.angle * Math.PI / 180;
  const dir = p.facing;
  const speed = (p.power / 100) * CFG.maxSpeed * prof.speedMul;
  const pivot = cannonPivot(p);
  let x = pivot.x + dir * Math.cos(rad) * 26;
  let y = pivot.y - Math.sin(rad) * 26;
  let vx = dir * Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  const h = 1 / 60;
  const pts = [{ x, y }];
  for (let i = 0; i < 700; i++) {
    vx += state.wind * CFG.windAccel * h;
    vy += state.theme.gravity * h;
    x += vx * h;
    y += vy * h;
    if (i % 2 === 0) pts.push({ x, y });
    if (x < -40 || x > W + 40 || y > H + 40) break;
    if (prof.airburst && i > 2 && vy >= 0) { pts.push({ x, y }); break; }
    if (!prof.pierce && x >= 0 && x <= W - 1 && y >= terrainAt(x)) { pts.push({ x, y }); break; }
    if (hitEnemyCastle(x, y, p.idx) || hitPillar(x, y)) { pts.push({ x, y }); break; }
  }
  return pts;
}

// ---------- AI ----------
function simImpact(p, angle, power, prof) {
  const rad = angle * Math.PI / 180;
  const dir = p.facing;
  const speed = (power / 100) * CFG.maxSpeed * prof.speedMul;
  const pivot = cannonPivot(p);
  let x = pivot.x + dir * Math.cos(rad) * 26;
  let y = pivot.y - Math.sin(rad) * 26;
  let vx = dir * Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  const h = 1 / 120;
  for (let i = 0; i < 1800; i++) {
    vx += state.wind * CFG.windAccel * h;
    vy += state.theme.gravity * h;
    x += vx * h;
    y += vy * h;
    if (x < -60 || x > W + 60 || y > H + 80) return { x, y, hit: null };
    for (const c of state.players) {
      if (c === p || c.hp <= 0) continue;
      const r = castleRect(c);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { x, y, hit: c.idx };
    }
    if (hitPillar(x, y)) return { x, y, hit: null, pillar: true };
    if (!prof.pierce && x >= 0 && x <= W - 1 && y >= terrainAt(x)) return { x, y, hit: null };
    if (prof.airburst && i > 6 && vy >= 0) return { x, y, hit: null };
  }
  return { x, y, hit: null };
}

function aiTakeTurn() {
  if (state.phase !== 'aim') return;
  const p = curPlayer();
  if (!p.isAI) return;
  const diff = AI_DIFF[state.config.ai] || AI_DIFF.normal;
  const enemies = state.players.filter(e => e !== p && e.hp > 0);
  if (!enemies.length) return;

  if (p.hp <= 55 && p.items.heal > 0 && Math.random() < 0.8) useSupport(p, 'heal');
  if (p.hp <= 75 && p.items.shield > 0 && Math.random() < 0.6) useSupport(p, 'shield');

  const target = enemies.reduce((a, b) => Math.abs(a.x - p.x) <= Math.abs(b.x - p.x) ? a : b);
  p.facing = target.x >= p.x ? 1 : -1;

  let atk = null;
  const pool = ['x2', 'x3', 'nuke', 'trident', 'scatter', 'airburst', 'drill']
    .filter(id => p.items[id] > 0);
  if (pool.length && Math.random() < diff.itemChance) {
    atk = pool[Math.floor(Math.random() * pool.length)];
  }
  const prof = shotProfile(atk ? ITEM_MAP[atk] : null);

  let best = { score: Infinity, angle: p.angle, power: p.power };
  for (let a = 15; a <= 80; a += 4) {
    for (let pw = 20; pw <= 100; pw += 4) {
      const res = simImpact(p, a, pw, prof);
      let score;
      if (res.hit === target.idx) {
        score = -1;
      } else if (res.hit != null) {
        score = 200 + distToRect(res.x, res.y, castleRect(state.players[res.hit]));
      } else if (res.pillar) {
        score = 80 + distToRect(res.x, res.y, castleRect(target));
      } else {
        score = distToRect(res.x, res.y, castleRect(target));
      }
      if (score < best.score) best = { score, angle: a, power: pw };
    }
  }

  p.angle = clamp(Math.round(best.angle + (Math.random() * 2 - 1) * diff.angErr), 0, 90);
  if (state.frozenTurn) {
    p.power = 40;
  } else {
    p.power = clamp(Math.round(best.power + (Math.random() * 2 - 1) * diff.powErr), 10, 100);
  }
  if (atk) p.selectedItem = atk;
  syncUI();
  fire();
}

// ---------- 更新 ----------
function updateTimerUI() {
  let text;
  if (state.phase === 'aim') text = Math.max(0, Math.ceil(state.turnTimeLeft)) + 's';
  else if (state.phase === 'over') text = '结束';
  else text = '…';
  if (text !== lastTimerText) {
    UI.timer.textContent = text;
    lastTimerText = text;
  }
}

function update(dt) {
  if (UI.setup.classList.contains('show')) return;

  time += dt;
  updateWeather(dt);

  if (state.phase === 'flying') {
    updateShots(dt);
  } else if (state.phase === 'resolved') {
    state.resolveTimer -= dt;
    if (state.resolveTimer <= 0) {
      if (state.winner !== null) {
        state.phase = 'over';
        syncUI();
      } else {
        advanceTurn();
      }
    }
  } else if (state.phase === 'aim') {
    const p = curPlayer();
    if (p.isAI) {
      if (!state.aiPlanned) {
        state.aiPlanned = true;
        state.aiTimer = 0.9;
      } else if (state.aiTimer > 0) {
        state.aiTimer -= dt;
        if (state.aiTimer <= 0) {
          state.aiTimer = 0;
          aiTakeTurn();
        }
      }
    } else {
      state.turnTimeLeft -= dt;
      if (state.turnTimeLeft <= 0) {
        const pp = curPlayer();
        pp.power = 30;
        pp.selectedItem = null;
        pp.aimActive = false;
        fire();
      }
    }
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    const e = state.effects[i];
    e.age += dt;
    if (e.age >= e.life) state.effects.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.age += dt;
    f.y -= 26 * dt;
    if (f.age >= f.life) state.floaters.splice(i, 1);
  }

  // 粒子
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.age += dt;
    if (p.age >= p.life) { state.particles.splice(i, 1); continue; }
    if (p.type === 'spark') { p.vy += 520 * dt; p.vx *= 0.985; }
    else if (p.type === 'debris') { p.vy += 760 * dt; p.rot += p.vrot * dt; }
    else if (p.type === 'smoke') { p.vx *= 0.97; p.vy -= 8 * dt; p.size += 14 * dt; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);

  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

  // 重伤城堡冒烟
  if (state.phase !== 'over') {
    for (const c of state.players) {
      if (c.hp > 0 && c.hp < CFG.hpMax * 0.35 && Math.random() < dt * 5) {
        state.particles.push({
          type: 'smoke',
          x: c.x + (Math.random() - 0.5) * 40,
          y: c.baseY - 50 - Math.random() * 30,
          vx: (Math.random() - 0.5) * 14,
          vy: -22 - Math.random() * 16,
          life: 0.8 + Math.random() * 0.4, age: 0,
          size: 4 + Math.random() * 4, color: '#6e7684',
        });
      }
    }
  }

  updateTimerUI();
}

// ---------- UI 同步 ----------
function canPlayerAct() {
  if (!state || state.phase !== 'aim') return false;
  return !curPlayer().isAI;
}

function updateItemBar() {
  const p = curPlayer();
  const canAct = canPlayerAct();
  for (const it of ITEMS) {
    const btn = it._btn;
    if (!btn) continue;
    const cnt = p.items[it.id] || 0;
    btn.textContent = `${it.short || it.name} ${cnt}`;
    btn.disabled = !canAct || cnt <= 0 ||
      (it.id === 'heal' && p.hp >= CFG.hpMax) ||
      (it.id === 'shield' && p.shieldTurns > 0);
    btn.classList.toggle('active', p.selectedItem === it.id);
  }
}

function syncUI() {
  const p = curPlayer();
  for (const pl of state.players) {
    const pct = Math.max(0, pl.hp) / CFG.hpMax * 100;
    if (pl._hpFill) pl._hpFill.style.width = pct + '%';
    if (pl._hpNum) pl._hpNum.textContent = `${Math.max(0, Math.round(pl.hp))} / ${CFG.hpMax}`;
    if (pl._panel) {
      pl._panel.classList.toggle('active', state.phase === 'aim' && state.turn === pl.idx && pl.hp > 0);
      pl._panel.classList.toggle('dead', pl.hp <= 0);
    }
  }

  const w = state.wind;
  const arrow = w > 0 ? '→' : w < 0 ? '←' : '·';
  UI.wind.textContent = `风力 ${arrow} ${Math.abs(w)}`;
  UI.round.textContent = `第 ${state.round} 回合`;

  const canAct = canPlayerAct();
  UI.angle.value = p.angle;
  UI.power.value = p.power;
  UI.angleVal.textContent = p.angle + '°';
  UI.powerVal.textContent = p.power;
  UI.angle.disabled = !canAct;
  UI.power.disabled = !canAct || state.frozenTurn;
  UI.flipBtn.disabled = !canAct;
  UI.fireBtn.disabled = !canAct;
  UI.flipBtn.textContent = p.facing === 1 ? '朝向 →' : '朝向 ←';
  UI.restartBtn.textContent = state.phase === 'over' ? '再来一局' : '重开';

  updateItemBar();
  state.trajectoryPreview = computePreview();

  if (state.phase === 'over') UI.timer.textContent = '结束';
  else if (state.phase !== 'aim') UI.timer.textContent = '…';
  lastTimerText = UI.timer.textContent;
}

// ---------- 设置面板 ----------
function renderChips(container, options, selKey) {
  container.innerHTML = '';
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.className = 'chip' + (setupSel[selKey] === opt.id ? ' active' : '');
    btn.textContent = opt.name;
    btn.dataset.id = opt.id;
    btn.addEventListener('click', () => {
      setupSel[selKey] = opt.id;
      refreshSetupUI();
    });
    container.appendChild(btn);
  }
}

function refreshSetupUI() {
  renderChips(UI.sceneChips, SCENE_OPTIONS, 'themeId');
  renderChips(UI.modeChips, MODE_OPTIONS, 'mode');
  renderChips(UI.aiChips, AI_OPTIONS, 'ai');
  UI.aiRow.style.display = setupSel.mode === 'ai' ? '' : 'none';
  if (setupSel.themeId === 'random') {
    UI.themeDesc.textContent = '每局从全部场景中随机选择。';
  } else {
    const th = THEMES[setupSel.themeId];
    UI.themeDesc.textContent = th ? `${th.name}：${th.desc}` : '';
  }
}

function showSetup() {
  // 每次打开设置面板默认回到随机场景，避免沿用上一次手选的场景
  setupSel.themeId = 'random';
  refreshSetupUI();
  UI.setup.classList.add('show');
}

function hideSetup() {
  UI.setup.classList.remove('show');
}

// ---------- 事件 ----------
UI.angle.addEventListener('input', () => {
  if (!canPlayerAct()) return;
  curPlayer().angle = +UI.angle.value;
  syncUI();
});

UI.power.addEventListener('input', () => {
  if (!canPlayerAct()) return;
  curPlayer().power = +UI.power.value;
  syncUI();
});

UI.flipBtn.addEventListener('click', () => {
  if (!canPlayerAct()) return;
  const p = curPlayer();
  p.facing = -p.facing;
  syncUI();
});

UI.fireBtn.addEventListener('click', fire);
UI.restartBtn.addEventListener('click', () => newGame(state.config));
UI.setupBtn.addEventListener('click', showSetup);
UI.startBtn.addEventListener('click', () => {
  hideSetup();
  newGame(Object.assign({}, setupSel));
});
UI.backBtn.addEventListener('click', hideSetup);

window.addEventListener('keydown', (e) => {
  if (UI.setup.classList.contains('show')) return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON')) return;

  if (e.code === 'KeyR') {
    newGame(state.config);
    return;
  }
  if (!canPlayerAct()) return;
  const p = curPlayer();
  let handled = true;
  switch (e.code) {
    case 'ArrowUp':
      p.angle = clamp(p.angle + 1, 0, 90);
      break;
    case 'ArrowDown':
      p.angle = clamp(p.angle - 1, 0, 90);
      break;
    case 'ArrowLeft':
      if (state.frozenTurn) { handled = false; break; }
      p.power = clamp(p.power - 2, 10, 100);
      break;
    case 'ArrowRight':
      if (state.frozenTurn) { handled = false; break; }
      p.power = clamp(p.power + 2, 10, 100);
      break;
    case 'Space':
      fire();
      break;
    case 'KeyQ':
      p.facing = -p.facing;
      break;
    default:
      handled = false;
  }
  if (handled) {
    e.preventDefault();
    if (state.phase === 'aim') syncUI();
  }
});

// ---------- 鼠标 / 触摸拖拽瞄准 ----------
function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

function aimFromPointer(px, py) {
  if (!canPlayerAct()) return;
  const p = curPlayer();
  const pivot = cannonPivot(p);
  const dx = px - pivot.x;
  const dy = py - pivot.y;
  if (dx > 8) p.facing = 1;
  else if (dx < -8) p.facing = -1;
  const fx = Math.max(1, dx * p.facing);
  const up = -dy;
  p.angle = clamp(Math.round(Math.atan2(up, fx) * 180 / Math.PI), 0, 90);
  const dist = Math.hypot(dx, dy);
  p.power = clamp(Math.round(dist / 2.6), 10, 100);
  syncUI();
}

canvas.addEventListener('pointerdown', (e) => {
  if (!canPlayerAct()) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (state.drag && state.drag.active) return;
  e.preventDefault();
  const pos = canvasPos(e);
  state.drag = {
    active: true,
    moved: false,
    startX: pos.x,
    startY: pos.y,
    x: pos.x,
    y: pos.y,
    pointerId: e.pointerId,
  };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.drag || !state.drag.active) return;
  if (state.drag.pointerId !== e.pointerId) return;
  const pos = canvasPos(e);
  state.drag.x = pos.x;
  state.drag.y = pos.y;
  if (!state.drag.moved) {
    if (Math.hypot(pos.x - state.drag.startX, pos.y - state.drag.startY) > 8) {
      state.drag.moved = true;
    } else {
      return;
    }
  }
  e.preventDefault();
  aimFromPointer(pos.x, pos.y);
});

function endDrag(fireIt) {
  if (!state.drag || !state.drag.active) return;
  const moved = state.drag.moved;
  state.drag = null;
  if (fireIt && moved && canPlayerAct()) fire();
  else syncUI();
}

canvas.addEventListener('pointerup', (e) => {
  if (!state.drag || !state.drag.active) return;
  if (state.drag.pointerId !== e.pointerId) return;
  e.preventDefault();
  endDrag(true);
});

canvas.addEventListener('pointercancel', () => endDrag(false));

// ---------- 主循环 ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

buildItemBar();
newGame({ themeId: 'random', mode: 'pvp', ai: 'normal' });
showSetup();
requestAnimationFrame(loop);
