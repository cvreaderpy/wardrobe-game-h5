'use strict';

// ---------- 全局状态 ----------
let terrain = new Float32Array(W);
let state = null;
let clouds = [];
let time = 0;

// ---------- DOM ----------
const UI = {
  battleHud: document.getElementById('battleHud'),
  team0: document.getElementById('team0'),
  team1: document.getElementById('team1'),
  p1Name: document.getElementById('p1Name'),
  p2Name: document.getElementById('p2Name'),
  p1Pct: document.getElementById('p1Pct'),
  p2Pct: document.getElementById('p2Pct'),
  p1Bar: document.getElementById('p1Bar'),
  p2Bar: document.getElementById('p2Bar'),
  roundInfo: document.getElementById('roundInfo'),
  turnInfo: document.getElementById('turnInfo'),
  buildPanel: document.getElementById('buildPanel'),
  buildTitle: document.getElementById('buildTitle'),
  buildHint: document.getElementById('buildHint'),
  palette: document.getElementById('palette'),
  heroPalette: document.getElementById('heroPalette'),
  btnAuto: document.getElementById('btnAuto'),
  btnClear: document.getElementById('btnClear'),
  btnMenu: document.getElementById('btnMenu'),
  btnSound: document.getElementById('btnSound'),
  btnBuildNext: document.getElementById('btnBuildNext'),
  battlePanel: document.getElementById('battlePanel'),
  turnTitle: document.getElementById('turnTitle'),
  heroCards: document.getElementById('heroCards'),
  overBar: document.getElementById('overBar'),
  overText: document.getElementById('overText'),
  btnRematch: document.getElementById('btnRematch'),
  btnRebuild: document.getElementById('btnRebuild'),
  menu: document.getElementById('menu'),
  modeChips: document.getElementById('modeChips'),
  themeChips: document.getElementById('themeChips'),
  themeDesc: document.getElementById('themeDesc'),
  startBtn: document.getElementById('startBtn'),
};

const MODE_OPTIONS = [
  { id: 'pvp', name: '双人同屏' },
  { id: 'ai', name: '人机对战' },
];
const THEME_OPTIONS = [{ id: 'random', name: '随机战场' }].concat(
  THEME_IDS.map(id => ({ id, name: THEMES[id].name }))
);
const setupSel = { mode: 'pvp', themeId: 'random' };

// ---------- 音效（WebAudio 合成，无需素材） ----------
let audioCtx = null;
let soundOn = true;
let lastBreakSfx = 0;

function ensureAudio() {
  if (!soundOn) return null;
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = AC ? new AC() : null;
    } catch (e) {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    try { audioCtx.resume(); } catch (e) {}
  }
  return audioCtx;
}

function playTone(freq, dur, type, vol, slideTo) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.15, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur + 0.02);
  } catch (e) {}
}

function playNoise(dur, vol, cutoff) {
  const ac = ensureAudio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff || 800, ac.currentTime);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.25, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch (e) {}
}

function sfxFire() {
  playNoise(0.16, 0.22, 1600);
  playTone(200, 0.16, 'triangle', 0.14, 80);
}

function sfxBoom(R) {
  const v = Math.min(0.5, 0.28 + R / 400);
  playNoise(0.5, v, 420);
  playTone(85, 0.42, 'sine', v, 38);
}

function sfxBreak() {
  const now = performance.now();
  if (now - lastBreakSfx < 60) return;
  lastBreakSfx = now;
  playTone(150 + Math.random() * 90, 0.09, 'square', 0.06, 70);
}

function sfxWin() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((f, i) => {
    setTimeout(() => playTone(f, 0.2, 'triangle', 0.16), i * 120);
  });
}

// ---------- 基础工具 ----------
function terrainAt(x) {
  if (x <= 0) return terrain[0];
  if (x >= W - 1) return terrain[W - 1];
  return terrain[Math.round(x)];
}

function addFloater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, age: 0, life: 1.1 });
}

function distToRect(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}

function generateTerrain() {
  const phase = Math.random() * Math.PI * 2;
  for (let x = 0; x < W; x++) {
    terrain[x] = CFG.groundY + Math.sin(x * 0.008 + phase) * 9 + Math.sin(x * 0.021 + phase * 2) * 4;
  }
  // 城堡脚下压平
  for (const cx of CASTLE_X) {
    const x0 = cx - 10, x1 = cx + CASTLE_W + 10;
    const feather = 70;
    for (let x = Math.max(0, x0 - feather); x <= Math.min(W - 1, x1 + feather); x++) {
      let w = 1;
      if (x < x0) w = 1 - (x0 - x) / feather;
      else if (x > x1) w = 1 - (x - x1) / feather;
      const s = clamp(w, 0, 1);
      const sm = s * s * (3 - 2 * s);
      terrain[x] = terrain[x] * (1 - sm) + CFG.groundY * sm;
    }
  }
}

// ---------- 城堡数据 ----------
function createCastle(side, data) {
  const originX = CASTLE_X[side];
  const originY = ORIGIN_Y;
  const blocks = [];
  let totalMax = 0;
  for (const [key, type] of data.layout) {
    const parts = key.split(',');
    const c = +parts[0], r = +parts[1];
    const def = BLOCK_TYPES[type];
    if (!def) continue;
    blocks.push({
      side, col: c, row: r, type,
      x: originX + c * CELL, y: originY + r * CELL, w: CELL, h: CELL,
      hp: def.hp, maxHp: def.hp,
      state: 'static',
      vx: 0, vy: 0, rot: 0, vrot: 0,
    });
    totalMax += def.hp;
  }
  const chassis = {
    side,
    x: originX - CFG.chassisOverhang,
    y: originY + CFG.rows * CELL,
    w: CASTLE_W + CFG.chassisOverhang * 2,
    h: CFG.chassisH,
    hp: CFG.chassisHp, maxHp: CFG.chassisHp,
  };
  totalMax += chassis.maxHp;
  const heroes = [];
  for (const hp of data.heroes) {
    const def = HERO_MAP[hp.id];
    if (!def) continue;
    heroes.push({
      id: hp.id, def, side,
      col: hp.c, row: hp.r,
      x: originX + hp.c * CELL + CELL / 2,
      y: originY + (hp.r + 1) * CELL,
      hp: CFG.heroHp, maxHp: CFG.heroHp,
      ammo: def.startAmmo,
      alive: true, falling: false, vx: 0, vy: 0,
    });
  }
  return { side, blocks, heroes, chassis, totalMax };
}

function castlePct(c) {
  let hp = Math.max(0, c.chassis.hp);
  for (const b of c.blocks) {
    if (b.state !== 'dead') hp += Math.max(0, b.hp);
  }
  return c.totalMax > 0 ? clamp(hp / c.totalMax, 0, 1) : 0;
}

function buildPreview(side, layout, heroes) {
  const originX = CASTLE_X[side];
  const originY = ORIGIN_Y;
  const blocks = [];
  for (const [key, type] of layout) {
    const parts = key.split(',');
    const c = +parts[0], r = +parts[1];
    blocks.push({
      side, col: c, row: r, type,
      x: originX + c * CELL, y: originY + r * CELL, w: CELL, h: CELL,
      hp: 1, maxHp: 1, state: 'static', rot: 0,
    });
  }
  const chassis = {
    side,
    x: originX - CFG.chassisOverhang,
    y: originY + CFG.rows * CELL,
    w: CASTLE_W + CFG.chassisOverhang * 2,
    h: CFG.chassisH,
    hp: 1, maxHp: 1,
  };
  const hs = heroes.map(hp => ({
    id: hp.id, def: HERO_MAP[hp.id], side,
    x: originX + hp.c * CELL + CELL / 2,
    y: originY + (hp.r + 1) * CELL,
    hp: 1, maxHp: 1, alive: true, falling: false,
  }));
  return { side, blocks, heroes: hs, chassis, isPreview: true };
}

function defaultBuildData() {
  const layout = new Map();
  DEFAULT_LAYOUT.forEach((row, r) => {
    for (let c = 0; c < CFG.cols; c++) {
      const ch = row[c];
      if (ch === 'S') layout.set(c + ',' + r, 'stone');
      else if (ch === 'W') layout.set(c + ',' + r, 'wood');
      else if (ch === 'R') layout.set(c + ',' + r, 'roof');
    }
  });
  const heroes = DEFAULT_HEROES.map(h => ({ id: h.id, c: h.c, r: h.r }));
  return { layout, heroes };
}

// ---------- 会话与建造 ----------
function newSession(config) {
  const themeId = config.themeId === 'random'
    ? THEME_IDS[Math.floor(Math.random() * THEME_IDS.length)]
    : (THEMES[config.themeId] ? config.themeId : 'volcano');
  const theme = THEMES[themeId];
  state = {
    screen: 'build',
    phase: 'build',
    config: { mode: config.mode, themeId: config.themeId },
    theme,
    build: null,
    castles: [],
    p1Data: null,
    p2Data: null,
    turn: 0,
    round: 1,
    shots: [],
    particles: [],
    effects: [],
    floaters: [],
    weather: [],
    shake: 0,
    drag: null,
    previewPts: null,
    activeHeroIds: [null, null],
    aimHero: null,
    aimMuzzle: null,
    aimAngle: 45,
    aimPower: 65,
    aimFacing: 1,
    winner: null,
    settleTimer: 0,
    aiPlanned: false,
    aiTimer: 0,
    uiDirty: false,
  };
  generateTerrain();
  clouds = [];
  for (let i = 0; i < 4; i++) {
    clouds.push({
      x: Math.random() * (W + 200) - 100,
      y: 40 + Math.random() * 120,
      s: 0.7 + Math.random() * 0.7,
      v: 4 + Math.random() * 8,
    });
  }
  initWeather();
  beginBuild(0, null);
}

function beginBuild(side, opts) {
  const data = defaultBuildData();
  state.screen = 'build';
  state.phase = 'build';
  state.drag = null;
  state.previewPts = null;
  state.build = {
    side,
    layout: data.layout,
    heroes: data.heroes,
    selected: { kind: 'block', id: 'stone' },
    hover: null,
    hoverValid: false,
    preview: null,
    otherPreview: null,
    p1Data: opts && opts.p1Data ? opts.p1Data : null,
  };
  if (side === 1 && state.build.p1Data) {
    state.build.otherPreview = buildPreview(0, state.build.p1Data.layout, state.build.p1Data.heroes);
  }
  refreshBuildPreview();
  UI.buildPanel.style.display = '';
  UI.battlePanel.style.display = 'none';
  UI.battleHud.style.display = 'none';
  UI.overBar.style.display = 'none';
  setBuildHint('选择下方方块/英雄，点击网格放置；再点已有的方块可覆盖；橡皮擦可删除');
  updateBuildUI();
}

function refreshBuildPreview() {
  const B = state.build;
  if (!B) return;
  B.preview = buildPreview(B.side, B.layout, B.heroes);
}

function setBuildHint(text) {
  UI.buildHint.textContent = text;
}

function buildPalettes() {
  UI.palette.innerHTML = '<span class="label">建筑</span>';
  for (const id of BLOCK_ORDER) {
    const def = BLOCK_TYPES[id];
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.dataset.kind = 'block';
    btn.dataset.id = id;
    btn.textContent = `${def.name} ${def.hp}`;
    btn.title = def.desc;
    btn.addEventListener('click', () => {
      if (state.screen !== 'build') return;
      state.build.selected = { kind: 'block', id };
      updateBuildUI();
    });
    UI.palette.appendChild(btn);
  }
  const er = document.createElement('button');
  er.className = 'chip';
  er.dataset.kind = 'erase';
  er.textContent = '橡皮擦';
  er.title = '点击已放置的方块或英雄将其移除';
  er.addEventListener('click', () => {
    if (state.screen !== 'build') return;
    state.build.selected = { kind: 'erase' };
    updateBuildUI();
  });
  UI.palette.appendChild(er);

  UI.heroPalette.innerHTML = '<span class="label">英雄</span>';
  for (const h of HEROES) {
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.dataset.kind = 'hero';
    btn.dataset.id = h.id;
    btn.textContent = `${h.name} · ${h.weapon}`;
    btn.title = h.desc;
    btn.addEventListener('click', () => {
      if (state.screen !== 'build') return;
      state.build.selected = { kind: 'hero', id: h.id };
      updateBuildUI();
    });
    UI.heroPalette.appendChild(btn);
  }
}

function updateBuildUI() {
  if (!state || state.screen !== 'build' || !state.build) return;
  const B = state.build;
  const isAI = state.config.mode === 'ai' && B.side === 1;
  UI.buildTitle.textContent = B.side === 0
    ? `${TEAMS[0].name}（玩家 1）建造你的城堡`
    : `${TEAMS[1].name}${isAI ? '（AI）' : '（玩家 2）'} 建造你的城堡`;

  for (const btn of UI.palette.querySelectorAll('.chip')) {
    const kind = btn.dataset.kind;
    const id = btn.dataset.id;
    const active = B.selected && B.selected.kind === kind && (kind === 'erase' || B.selected.id === id);
    btn.classList.toggle('active', !!active);
  }
  for (const btn of UI.heroPalette.querySelectorAll('.chip')) {
    const id = btn.dataset.id;
    const h = HERO_MAP[id];
    const placed = B.heroes.some(x => x.id === id);
    const active = B.selected && B.selected.kind === 'hero' && B.selected.id === id;
    btn.classList.toggle('active', !!active);
    btn.classList.toggle('placed', placed);
    btn.textContent = `${h.name} · ${h.weapon}${placed ? ' ✓' : ''}`;
  }
  UI.btnBuildNext.textContent = (B.side === 0 && state.config.mode === 'pvp')
    ? '完成建造（轮到红队）→'
    : '开始战斗 →';
}

function cellHeroAt(c, r) {
  return state.build.heroes.find(h => h.c === c && h.r === r) || null;
}

function validateBuildCell(c, r) {
  const B = state.build;
  if (!B) return false;
  if (c < 0 || c >= CFG.cols || r < 0 || r >= CFG.rows) return false;
  const sel = B.selected;
  if (!sel) return false;
  const key = c + ',' + r;
  if (sel.kind === 'erase') return B.layout.has(key) || !!cellHeroAt(c, r);
  if (sel.kind === 'block') return !cellHeroAt(c, r);
  if (sel.kind === 'hero') {
    if (B.layout.has(key)) return false;
    const occ = cellHeroAt(c, r);
    if (occ && occ.id !== sel.id) return false;
    const below = r === CFG.rows - 1 || B.layout.has(c + ',' + (r + 1));
    return below;
  }
  return false;
}

function clickBuildCell(c, r) {
  if (!validateBuildCell(c, r)) return;
  const B = state.build;
  const sel = B.selected;
  const key = c + ',' + r;
  if (sel.kind === 'erase') {
    const h = cellHeroAt(c, r);
    if (h) {
      B.heroes = B.heroes.filter(x => x !== h);
    } else {
      B.layout.delete(key);
      // 支撑被移除的英雄一并移除
      const above = cellHeroAt(c, r - 1);
      if (above) {
        const still = (r - 1 === CFG.rows - 1) || B.layout.has(c + ',' + r);
        if (!still) B.heroes = B.heroes.filter(x => x !== above);
      }
    }
  } else if (sel.kind === 'block') {
    B.layout.set(key, sel.id);
  } else if (sel.kind === 'hero') {
    const occ = cellHeroAt(c, r);
    if (occ) {
      occ.c = c; occ.r = r;
    } else {
      const existing = B.heroes.find(h => h.id === sel.id);
      if (existing) {
        existing.c = c; existing.r = r;
      } else {
        B.heroes.push({ id: sel.id, c, r });
      }
    }
  }
  refreshBuildPreview();
  updateBuildUI();
  setBuildHint(`已放置：${B.layout.size} 块建筑，${B.heroes.length} 名英雄`);
}

function finishBuild() {
  const B = state.build;
  if (!B) return;
  if (B.heroes.length === 0) {
    setBuildHint('至少需要放置 1 名英雄才能开战！');
    return;
  }
  if (B.layout.size === 0) {
    setBuildHint('至少需要放置 1 块建筑方块！');
    return;
  }
  const snapshot = {
    layout: new Map(B.layout),
    heroes: B.heroes.map(h => ({ id: h.id, c: h.c, r: h.r })),
  };
  if (state.config.mode === 'ai' && B.side === 0) {
    startBattle(snapshot, defaultBuildData());
  } else if (B.side === 0) {
    beginBuild(1, { p1Data: snapshot });
  } else {
    startBattle(B.p1Data, snapshot);
  }
}

// ---------- 战斗初始化 ----------
function startBattle(p1Data, p2Data) {
  state.p1Data = {
    layout: new Map(p1Data.layout),
    heroes: p1Data.heroes.map(h => ({ id: h.id, c: h.c, r: h.r })),
  };
  state.p2Data = {
    layout: new Map(p2Data.layout),
    heroes: p2Data.heroes.map(h => ({ id: h.id, c: h.c, r: h.r })),
  };
  state.castles = [createCastle(0, state.p1Data), createCastle(1, state.p2Data)];
  state.screen = 'battle';
  state.phase = 'aim';
  state.turn = 0;
  state.round = 1;
  state.shots = [];
  state.particles = [];
  state.effects = [];
  state.floaters = [];
  state.previewPts = null;
  state.drag = null;
  state.shake = 0;
  state.winner = null;
  state.settleTimer = 0;
  state.aiPlanned = false;
  state.aiTimer = 0;
  state.activeHeroIds = [null, null];
  state.uiDirty = false;
  UI.buildPanel.style.display = 'none';
  UI.battlePanel.style.display = '';
  UI.battleHud.style.display = '';
  UI.overBar.style.display = 'none';
  beginTurn(0, true);
}

function beginTurn(side, first) {
  state.turn = side;
  state.phase = 'aim';
  state.shots = [];
  state.drag = null;
  state.previewPts = null;
  state.aiPlanned = false;
  state.aiTimer = 0;
  const castle = state.castles[side];
  let hero = castle.heroes.find(h => h.alive && h.id === state.activeHeroIds[side] && h.ammo > 0);
  if (!hero) hero = castle.heroes.find(h => h.alive && h.ammo > 0);
  if (!hero) {
    for (const h of castle.heroes) {
      if (h.alive) h.ammo = Math.min(h.def.ammoMax, h.ammo + 1);
    }
    hero = castle.heroes.find(h => h.alive && h.ammo > 0) || null;
  }
  state.activeHeroIds[side] = hero ? hero.id : null;
  updateAimFromHero();
  syncBattleUI();
}

function nextTurn() {
  const next = 1 - state.turn;
  if (next === 0) {
    state.round++;
    for (const castle of state.castles) {
      for (const h of castle.heroes) {
        if (h.alive) h.ammo = Math.min(h.def.ammoMax, h.ammo + 1);
      }
    }
  }
  beginTurn(next, false);
}

function getActiveHero() {
  if (!state || !state.castles || !state.castles[state.turn]) return null;
  const castle = state.castles[state.turn];
  const id = state.activeHeroIds[state.turn];
  return castle.heroes.find(h => h.id === id && h.alive) || null;
}

function updateAimFromHero() {
  const hero = getActiveHero();
  state.aimHero = hero;
  if (!hero) {
    state.aimMuzzle = null;
    return;
  }
  const dir = state.turn === 0 ? 1 : -1;
  state.aimFacing = dir;
  state.aimAngle = 45;
  state.aimPower = 65;
  state.aimMuzzle = { x: hero.x + dir * 8, y: hero.y - 26 };
}

// ---------- 碰撞查询 ----------
function hitBlockAt(x, y, shot) {
  for (const castle of state.castles) {
    for (const b of castle.blocks) {
      if (b.state === 'dead' || b.state === 'falling') continue;
      if (shot && b.side === shot.owner && shot.age < 0.4) continue;
      if (shot && shot.ignore && b === shot.ignore) continue;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
  }
  return null;
}

function hitChassisAt(x, y, shot) {
  for (const castle of state.castles) {
    const ch = castle.chassis;
    if (ch.hp <= 0) continue;
    if (shot && ch.side === shot.owner && shot.age < 0.4) continue;
    if (x >= ch.x && x <= ch.x + ch.w && y >= ch.y && y <= ch.y + ch.h) return ch;
  }
  return null;
}

// ---------- 发射 ----------
function fireActive() {
  if (state.phase !== 'aim') return;
  const hero = getActiveHero();
  if (!hero || !state.aimMuzzle) return;
  if (hero.ammo <= 0) return;
  hero.ammo--;
  const def = hero.def;
  const rad = state.aimAngle * Math.PI / 180;
  const dir = state.aimFacing;
  const speed = (state.aimPower / 100) * CFG.maxSpeed;
  const muzzle = state.aimMuzzle;
  const n = def.shots || 1;
  const shots = [];
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * ((def.spread || 0) * Math.PI / 180);
    const a = rad + off;
    shots.push({
      x: muzzle.x, y: muzzle.y,
      vx: dir * Math.cos(a) * speed,
      vy: -Math.sin(a) * speed,
      owner: state.turn,
      def,
      r: def.shotR || 6,
      pierce: def.pierce || 0,
      ignore: null,
      age: 0,
      emitT: 0,
      color: '#ffe082',
      color2: '#f9a825',
      trail: [{ x: muzzle.x, y: muzzle.y }],
    });
  }
  state.shots = shots;
  state.drag = null;
  state.previewPts = null;
  state.phase = 'flying';
  sfxFire();
  for (const s of shots) spawnMuzzle(s);
  syncBattleUI();
}

function updateShots(dt) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let step = 0; step < steps; step++) {
    if (state.phase !== 'flying') return;
    for (let i = state.shots.length - 1; i >= 0; i--) {
      const s = state.shots[i];
      s.vy += CFG.gravity * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.age += h;

      const last = s.trail[s.trail.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 5) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 160) s.trail.shift();
      }

      s.emitT += h;
      if (s.emitT > 0.04) {
        s.emitT = 0;
        state.particles.push({
          type: 'smoke', x: s.x, y: s.y,
          vx: -s.vx * 0.05, vy: -s.vy * 0.05 - 6,
          life: 0.32, age: 0, size: 2.5 + Math.random() * 2, color: '#d8d2c2',
        });
      }

      if (s.x < -80 || s.x > W + 80 || s.y > H + 120) {
        state.shots.splice(i, 1);
        continue;
      }

      // 地面
      if (s.x >= 0 && s.x <= W - 1 && s.y >= terrainAt(s.x)) {
        state.shots.splice(i, 1);
        explode(s.x, terrainAt(s.x), s);
        if (state.phase !== 'flying') return;
        continue;
      }

      // 方块
      const blk = hitBlockAt(s.x, s.y, s);
      if (blk) {
        if (s.pierce > 0) {
          s.pierce--;
          s.ignore = blk;
          const half = s.def.dmg * 0.5;
          damageBlock(blk, Math.round(half));
          state.particles.push({ type: 'debris', x: s.x, y: s.y, vx: (Math.random() - 0.5) * 80, vy: -40, life: 0.4, age: 0, size: 2, rot: 0, vrot: 6, color: '#c9bfa8' });
          continue;
        }
        state.shots.splice(i, 1);
        explode(s.x, s.y, s);
        if (state.phase !== 'flying') return;
        continue;
      }

      // 底座
      const ch = hitChassisAt(s.x, s.y, s);
      if (ch) {
        if (s.pierce > 0) {
          s.pierce--;
          ch.hp = Math.max(0, ch.hp - Math.round(s.def.dmg * 0.4));
          state.uiDirty = true;
          s.ignore = ch;
          continue;
        }
        state.shots.splice(i, 1);
        explode(s.x, s.y, s);
        if (state.phase !== 'flying') return;
        continue;
      }
    }
  }
  if (state.phase === 'flying' && state.shots.length === 0) {
    state.phase = 'settling';
    state.settleTimer = CFG.settleTime;
  }
}

// ---------- 伤害与爆炸 ----------
function damageBlock(b, dmg) {
  if (!b || b.state === 'dead' || dmg <= 0) return;
  b.hp -= dmg;
  if (b.hp <= 0) {
    b.hp = 0;
    b.state = 'dead';
    spawnBlockDebris(b);
  }
}

function spawnBlockDebris(b) {
  sfxBreak();
  const team = TEAMS[b.side];
  let col = '#c9bfa8';
  if (b.type === 'wood') col = '#a06a3c';
  else if (b.type === 'roof') col = team.roof;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 80 + Math.random() * 200;
    state.particles.push({
      type: 'debris', x: cx + (Math.random() - 0.5) * 16, y: cy + (Math.random() - 0.5) * 16,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
      life: 0.6 + Math.random() * 0.4, age: 0,
      size: 2 + Math.random() * 2.5, rot: Math.random() * 6, vrot: (Math.random() - 0.5) * 12,
      color: col,
    });
  }
  for (let i = 0; i < 4; i++) {
    state.particles.push({
      type: 'smoke', x: cx + (Math.random() - 0.5) * 18, y: cy + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30,
      life: 0.6 + Math.random() * 0.4, age: 0, size: 8 + Math.random() * 8, color: '#cfc7b4',
    });
  }
}

function spawnDust(x, y) {
  for (let i = 0; i < 5; i++) {
    state.particles.push({
      type: 'smoke', x: x + (Math.random() - 0.5) * 24, y: y - 4,
      vx: (Math.random() - 0.5) * 60, vy: -12 - Math.random() * 20,
      life: 0.45 + Math.random() * 0.3, age: 0, size: 5 + Math.random() * 5, color: '#c9bfa8',
    });
  }
}

function spawnMuzzle(s) {
  const len = Math.hypot(s.vx, s.vy) || 1;
  const dx = s.vx / len, dy = s.vy / len;
  for (let i = 0; i < 5; i++) {
    const sp = 60 + Math.random() * 130;
    const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.2;
    state.particles.push({
      type: 'spark', x: s.x, y: s.y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.16 + Math.random() * 0.14, age: 0,
      size: 1.6 + Math.random() * 1.5, color: Math.random() < 0.5 ? '#ffe082' : '#ffb74d',
    });
  }
  state.particles.push({
    type: 'smoke', x: s.x, y: s.y, vx: dx * 28, vy: dy * 28 - 10,
    life: 0.38, age: 0, size: 5, color: '#e0d4bc',
  });
}

function spawnBurst(x, y, R) {
  const n = Math.min(26, Math.round(10 + R * 0.22));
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
      type: 'smoke', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 40,
      life: 0.7 + Math.random() * 0.5, age: 0, size: 8 + Math.random() * 10, color: '#9aa3b2',
    });
  }
}

function killHero(h) {
  if (!h.alive) return;
  h.alive = false;
  h.falling = false;
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 140;
    state.particles.push({ type: 'spark', x: h.x, y: h.y - 24, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.4, age: 0, size: 2, color: '#ffd54f' });
  }
  for (let i = 0; i < 4; i++) {
    state.particles.push({ type: 'smoke', x: h.x + (Math.random() - 0.5) * 12, y: h.y - 20, vx: (Math.random() - 0.5) * 30, vy: -20, life: 0.6, age: 0, size: 7, color: '#b0b8c8' });
  }
  addFloater(h.x, h.y - 46, '阵亡', '#ff5252');
  const castle = state.castles[h.side];
  if (state.activeHeroIds[h.side] === h.id) {
    const nxt = castle.heroes.find(x => x.alive && x.ammo > 0) || castle.heroes.find(x => x.alive);
    state.activeHeroIds[h.side] = nxt ? nxt.id : null;
    if (state.turn === h.side) updateAimFromHero();
  }
  state.uiDirty = true;
}

function explode(x, y, s) {
  const def = s.def;
  const R = def.radius;
  state.effects.push({ x, y, r: 4, max: R * 1.7, age: 0, life: 0.42 });
  spawnBurst(x, y, R);
  sfxBoom(R);
  state.shake = Math.max(state.shake, 0.14 + R / 420);

  for (const castle of state.castles) {
    for (const b of castle.blocks) {
      if (b.state === 'dead') continue;
      const d = distToRect(x, y, b);
      if (d < R) {
        const dmg = Math.round(def.dmg * (1 - 0.65 * (d / R)));
        if (dmg > 0) damageBlock(b, dmg);
      }
    }
    const ch = castle.chassis;
    if (ch.hp > 0) {
      const d = distToRect(x, y, ch);
      if (d < R) {
        const dmg = Math.round(def.dmg * 0.8 * (1 - 0.65 * (d / R)));
        if (dmg > 0) {
          ch.hp = Math.max(0, ch.hp - dmg);
          addFloater(ch.x + ch.w / 2, ch.y - 14, `-${dmg}`, '#ffd54f');
        }
      }
    }
    for (const h of castle.heroes) {
      if (!h.alive) continue;
      const hx = h.x, hy = h.y - 20;
      const d = Math.hypot(hx - x, hy - y);
      if (d < R) {
        const dmg = Math.round(def.dmg * 1.1 * (1 - 0.65 * (d / R)));
        if (dmg > 0) {
          h.hp = Math.max(0, h.hp - dmg);
          addFloater(h.x, h.y - 46, `-${dmg}`, '#ff8a65');
          const kd = Math.max(0.25, 1 - d / R);
          const dir = h.x >= x ? 1 : -1;
          h.vx = (h.vx || 0) + dir * 170 * kd;
          h.vy = -150 * kd;
          h.falling = true;
          if (h.hp <= 0) killHero(h);
        }
      }
    }
  }

  // 底座被毁：整座城堡失去支撑散落
  for (const castle of state.castles) {
    if (castle.chassis.hp <= 0) {
      for (const b of castle.blocks) {
        if (b.state === 'static') {
          b.state = 'falling';
          b.vx = (Math.random() - 0.5) * 40;
          b.vy = 0;
          b.vrot = (Math.random() - 0.5) * 4;
        }
      }
    }
    checkCollapse(castle);
  }
  state.uiDirty = true;
  syncBattleUI();
}

function checkCollapse(castle) {
  const grid = new Map();
  for (const b of castle.blocks) {
    if (b.state === 'static') grid.set(b.col + ',' + b.row, b);
  }
  const visited = new Set();
  const queue = [];
  for (const b of grid.values()) {
    if (b.row === CFG.rows - 1) {
      const k = b.col + ',' + b.row;
      if (!visited.has(k)) {
        visited.add(k);
        queue.push(b);
      }
    }
  }
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    const b = queue.shift();
    for (const [dc, dr] of dirs) {
      const k = (b.col + dc) + ',' + (b.row + dr);
      if (visited.has(k)) continue;
      const n = grid.get(k);
      if (n) {
        visited.add(k);
        queue.push(n);
      }
    }
  }
  for (const b of grid.values()) {
    const k = b.col + ',' + b.row;
    if (!visited.has(k)) {
      b.state = 'falling';
      b.vx = (Math.random() - 0.5) * 26;
      b.vy = 0;
      b.vrot = (Math.random() - 0.5) * 3;
    }
  }
}

function heroSupportSurface(h) {
  let best = terrainAt(h.x);
  for (const castle of state.castles) {
    for (const b of castle.blocks) {
      if (b.state === 'dead' || b.state === 'falling') continue;
      if (h.x >= b.x + 2 && h.x <= b.x + b.w - 2) {
        if (b.y >= h.y - 4 && b.y < best) best = b.y;
      }
    }
    const ch = castle.chassis;
    if (ch.hp > 0 && h.x >= ch.x + 2 && h.x <= ch.x + ch.w - 2) {
      if (ch.y >= h.y - 4 && ch.y < best) best = ch.y;
    }
  }
  return best;
}

function landSurfaceForHero(h, prevY) {
  let best = null;
  const terr = terrainAt(h.x);
  if (h.y >= terr) best = terr;
  for (const castle of state.castles) {
    for (const b of castle.blocks) {
      if (b.state === 'dead' || b.state === 'falling') continue;
      if (h.x >= b.x + 2 && h.x <= b.x + b.w - 2) {
        if (h.y >= b.y && prevY <= b.y + 10) {
          if (best === null || b.y < best) best = b.y;
        }
      }
    }
    const ch = castle.chassis;
    if (ch.hp > 0 && h.x >= ch.x + 2 && h.x <= ch.x + ch.w - 2) {
      if (h.y >= ch.y && prevY <= ch.y + 10) {
        if (best === null || ch.y < best) best = ch.y;
      }
    }
  }
  return best;
}

function damageUnderBlock(b, dmg) {
  if (dmg <= 0) return;
  const cx = b.x + b.w / 2;
  for (const castle of state.castles) {
    for (const ob of castle.blocks) {
      if (ob === b || ob.state === 'dead' || ob.state === 'falling') continue;
      if (cx >= ob.x && cx <= ob.x + ob.w && Math.abs(ob.y - (b.y + b.h)) < 6) {
        damageBlock(ob, dmg);
      }
    }
    const ch = castle.chassis;
    if (ch.hp > 0 && cx >= ch.x && cx <= ch.x + ch.w && Math.abs(ch.y - (b.y + b.h)) < 6) {
      ch.hp = Math.max(0, ch.hp - Math.round(dmg * 0.5));
    }
  }
}

function updateFalling(dt) {
  // 下落方块
  for (const castle of state.castles) {
    for (const b of castle.blocks) {
      if (b.state !== 'falling') continue;
      const prevBottom = b.y + b.h;
      b.vy += CFG.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;
      if (b.x < 10) { b.x = 10; b.vx = 0; }
      if (b.x + b.w > W - 10) { b.x = W - 10 - b.w; b.vx = 0; }

      const bottom = b.y + b.h;
      let land = null;
      const terr = terrainAt(b.x + b.w / 2);
      if (bottom >= terr) land = terr - b.h;
      for (const c2 of state.castles) {
        for (const ob of c2.blocks) {
          if (ob === b || ob.state === 'dead' || ob.state === 'falling') continue;
          if (b.x + b.w > ob.x + 4 && b.x < ob.x + ob.w - 4) {
            if (bottom >= ob.y && prevBottom <= ob.y + 10) {
              const cand = ob.y - b.h;
              if (land === null || cand < land) land = cand;
            }
          }
        }
        const ch = c2.chassis;
        if (ch.hp > 0 && b.x + b.w > ch.x + 4 && b.x < ch.x + ch.w - 4) {
          if (bottom >= ch.y && prevBottom <= ch.y + 10) {
            const cand = ch.y - b.h;
            if (land === null || cand < land) land = cand;
          }
        }
      }
      if (land !== null) {
        const speed = b.vy;
        b.y = land;
        b.rot = 0;
        b.vx = 0;
        b.vy = 0;
        b.state = 'rubble';
        if (speed > 240) {
          const dmg = Math.round(clamp((speed - 240) / 9, 4, 80));
          b.hp -= dmg;
          spawnDust(b.x + b.w / 2, b.y + b.h);
          state.shake = Math.max(state.shake, Math.min(0.25, dmg / 220));
          damageUnderBlock(b, Math.round(dmg * 0.6));
          state.uiDirty = true;
          if (b.hp <= 0) {
            b.hp = 0;
            b.state = 'dead';
            spawnBlockDebris(b);
          }
        }
      }
    }
  }

  // 下落英雄
  for (const castle of state.castles) {
    for (const h of castle.heroes) {
      if (!h.alive || !h.falling) continue;
      const prevY = h.y;
      h.vy += CFG.gravity * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.x < 8) { h.x = 8; h.vx = 0; }
      if (h.x > W - 8) { h.x = W - 8; h.vx = 0; }
      const surf = landSurfaceForHero(h, prevY);
      if (surf !== null && h.y >= surf) {
        const speed = h.vy;
        h.y = surf;
        h.falling = false;
        h.vx = 0;
        h.vy = 0;
        h.col = undefined;
        if (speed > 160) {
          const dmg = Math.round(clamp((speed - 160) / 13, 1, 50));
          h.hp = Math.max(0, h.hp - dmg);
          addFloater(h.x, h.y - 46, `坠落 -${dmg}`, '#ffd54f');
          state.uiDirty = true;
          if (h.hp <= 0) killHero(h);
        }
      } else if (h.y > H + 50) {
        h.hp = 0;
        killHero(h);
      }
    }
  }

  for (const castle of state.castles) checkCollapse(castle);
}

// ---------- 胜负 ----------
function checkWin() {
  const alive = [0, 1].map(i => {
    const c = state.castles[i];
    return c.chassis.hp > 0 && c.heroes.some(h => h.alive);
  });
  if (alive[0] && alive[1]) return false;
  state.winner = alive[0] ? 0 : alive[1] ? 1 : -1;
  state.phase = 'over';
  state.drag = null;
  state.previewPts = null;
  sfxWin();
  showOverUI();
  syncBattleUI();
  return true;
}

function showOverUI() {
  const w = state.winner;
  let text = '平局！';
  if (w >= 0) {
    const isAIWin = w === 1 && state.config.mode === 'ai';
    text = isAIWin ? 'AI 获胜！' : `${TEAMS[w].name}（玩家 ${w + 1}）获胜！`;
  }
  UI.overText.textContent = text;
  UI.overBar.style.display = '';
}

// ---------- AI ----------
function simShot(muzzle, facing, angle, power, def) {
  const rad = angle * Math.PI / 180;
  const speed = (power / 100) * CFG.maxSpeed;
  let x = muzzle.x, y = muzzle.y;
  let vx = facing * Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  const h = 1 / 90;
  let age = 0;
  let pierce = def.pierce || 0;
  let ignore = null;
  for (let i = 0; i < 900; i++) {
    vy += CFG.gravity * h;
    x += vx * h;
    y += vy * h;
    age += h;
    if (x < -60 || x > W + 60 || y > H + 60) return { x, y, hit: null };
    if (x >= 0 && x <= W - 1 && y >= terrainAt(x)) return { x, y, hit: 'ground' };
    const blk = hitBlockAt(x, y, { owner: 1, age, ignore });
    if (blk) {
      if (pierce > 0) { pierce--; ignore = blk; continue; }
      return { x, y, hit: 'block', block: blk };
    }
    const ch = hitChassisAt(x, y, { owner: 1, age });
    if (ch) {
      if (pierce > 0) { pierce--; continue; }
      return { x, y, hit: 'chassis' };
    }
  }
  return { x, y, hit: null };
}

function aiTakeTurn() {
  if (state.screen !== 'battle' || state.phase !== 'aim' || state.turn !== 1) return;
  const castle = state.castles[1];
  const avail = castle.heroes.filter(h => h.alive && h.ammo > 0);
  if (!avail.length) return;
  const hero = avail[Math.floor(Math.random() * avail.length)];
  state.activeHeroIds[1] = hero.id;
  state.aimHero = hero;
  state.aimFacing = -1;
  const def = hero.def;
  const muzzle = { x: hero.x - 8, y: hero.y - 26 };

  const enemy = state.castles[0];
  const aliveHeroes = enemy.heroes.filter(h => h.alive);
  let tx, ty;
  if (aliveHeroes.length) {
    const th = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
    tx = th.x; ty = th.y - 20;
  } else {
    tx = enemy.chassis.x + enemy.chassis.w / 2;
    ty = enemy.chassis.y + enemy.chassis.h / 2;
  }

  let best = { score: Infinity, angle: 45, power: 65 };
  for (let a = 15; a <= 80; a += 5) {
    for (let pw = 25; pw <= 100; pw += 5) {
      const res = simShot(muzzle, -1, a, pw, def);
      let score = Math.hypot(res.x - tx, res.y - ty);
      if (res.hit === 'chassis' && !aliveHeroes.length) score -= 30;
      if (score < best.score) best = { score, angle: a, power: pw };
    }
  }
  state.aimAngle = clamp(Math.round(best.angle + (Math.random() * 2 - 1) * 3.5), 0, 90);
  state.aimPower = clamp(Math.round(best.power + (Math.random() * 2 - 1) * 6), 15, 100);
  state.aimMuzzle = muzzle;
  fireActive();
}

// ---------- 粒子更新 ----------
function updateParticles(dt) {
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
  if (state.particles.length > 450) state.particles.splice(0, state.particles.length - 450);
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
}

// ---------- UI 同步 ----------
function renderHeroCards() {
  const castle = state.castles[state.turn];
  const human = !(state.config.mode === 'ai' && state.turn === 1);
  const canAct = state.phase === 'aim' && human;
  let html = '';
  for (const h of castle.heroes) {
    const active = state.activeHeroIds[state.turn] === h.id;
    const dis = !canAct || !h.alive || h.ammo <= 0;
    const status = h.alive ? `弹药 ${h.ammo}/${h.def.ammoMax}` : '阵亡';
    const hpTxt = h.alive && h.hp < h.maxHp ? ` · 生命 ${h.hp}/${h.maxHp}` : '';
    html += `<button class="hcard${active ? ' active' : ''}${!h.alive ? ' dead' : ''}" data-hero="${h.id}" ${dis ? 'disabled' : ''}>
      <div class="hname"><span>${h.def.name}</span><span class="ammo">${status}</span></div>
      <div class="hwpn">${h.def.weapon}${hpTxt}</div>
      <div class="hdesc">${h.def.desc}</div>
    </button>`;
  }
  UI.heroCards.innerHTML = html;
  for (const btn of UI.heroCards.querySelectorAll('.hcard')) {
    btn.addEventListener('click', () => {
      if (state.screen !== 'battle' || state.phase !== 'aim') return;
      if (state.config.mode === 'ai' && state.turn === 1) return;
      const hid = btn.dataset.hero;
      const castle2 = state.castles[state.turn];
      const hero = castle2.heroes.find(h => h.id === hid);
      if (!hero || !hero.alive || hero.ammo <= 0) return;
      state.activeHeroIds[state.turn] = hid;
      updateAimFromHero();
      syncBattleUI();
    });
  }
  const ai = state.config.mode === 'ai' && state.turn === 1;
  UI.turnTitle.textContent = state.phase === 'over'
    ? '对局结束'
    : `${TEAMS[state.turn].name}${ai ? '（AI）' : ''}回合：选择英雄后拖拽瞄准`;
}

function syncBattleUI() {
  if (!state || state.screen !== 'battle') return;
  const c0 = state.castles[0], c1 = state.castles[1];
  const f0 = castlePct(c0), f1 = castlePct(c1);
  UI.p1Pct.textContent = Math.round(f0 * 100) + '%';
  UI.p2Pct.textContent = Math.round(f1 * 100) + '%';
  UI.p1Bar.style.width = (f0 * 100) + '%';
  UI.p2Bar.style.width = (f1 * 100) + '%';
  UI.p1Name.textContent = TEAMS[0].name + '（玩家 1）';
  UI.p2Name.textContent = TEAMS[1].name + (state.config.mode === 'ai' ? '（AI）' : '（玩家 2）');
  UI.roundInfo.textContent = `第 ${state.round} 回合`;
  const ai = state.config.mode === 'ai' && state.turn === 1;
  UI.turnInfo.textContent = state.phase === 'over' ? '结束' : `${TEAMS[state.turn].name}${ai ? '（AI）' : ''}回合`;
  UI.team0.classList.toggle('active', state.phase !== 'over' && state.turn === 0);
  UI.team1.classList.toggle('active', state.phase !== 'over' && state.turn === 1);
  renderHeroCards();
  state.uiDirty = false;
}

// ---------- 主更新 ----------
function update(dt) {
  if (UI.menu.classList.contains('show')) return;
  time += dt;
  updateWeather(dt);

  if (state.screen === 'build') return;

  updateParticles(dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

  if (state.phase === 'over') return;

  if (state.phase === 'aim') {
    const human = !(state.config.mode === 'ai' && state.turn === 1);
    if (!human) {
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
    }
  }

  if (state.phase !== 'over') {
    updateFalling(dt);
  }

  // 站立英雄失去支撑则下落
  if (state.phase === 'aim' || state.phase === 'flying' || state.phase === 'settling') {
    for (const castle of state.castles) {
      for (const h of castle.heroes) {
        if (!h.alive || h.falling) continue;
        const surf = heroSupportSurface(h);
        if (surf > h.y + 5) {
          h.falling = true;
          h.vx = (Math.random() - 0.5) * 24;
          h.vy = 0;
        }
      }
    }
  }

  if (state.phase === 'flying') {
    updateShots(dt);
  } else if (state.phase === 'settling') {
    state.settleTimer -= dt;
    const anyFalling = state.castles.some(c =>
      c.blocks.some(b => b.state === 'falling') ||
      c.heroes.some(h => h.alive && h.falling)
    );
    if (state.settleTimer <= 0 && !anyFalling) {
      if (checkWin()) return;
      nextTurn();
    }
  }

  if (state.uiDirty && state.screen === 'battle') syncBattleUI();
}

// ---------- 输入：建造点击 / 战斗拖拽 ----------
function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

function buildCellAt(pos) {
  const B = state.build;
  if (!B) return null;
  const ox = CASTLE_X[B.side], oy = ORIGIN_Y;
  const c = Math.floor((pos.x - ox) / CELL);
  const r = Math.floor((pos.y - oy) / CELL);
  if (c < 0 || c >= CFG.cols || r < 0 || r >= CFG.rows) return null;
  return { c, r };
}

function updateBuildHover(pos) {
  const B = state.build;
  if (!B) return;
  const cell = pos ? buildCellAt(pos) : null;
  if (!cell) {
    B.hover = null;
    B.hoverValid = false;
    return;
  }
  B.hover = cell;
  B.hoverValid = validateBuildCell(cell.c, cell.r);
}

function aimFromPointer(px, py) {
  const hero = state.aimHero;
  if (!hero) return;
  const dx = px - hero.x;
  const dy = py - (hero.y - 26);
  if (dx > 6) state.aimFacing = 1;
  else if (dx < -6) state.aimFacing = -1;
  state.aimMuzzle = { x: hero.x + state.aimFacing * 8, y: hero.y - 26 };
  const mdx = px - state.aimMuzzle.x;
  const mdy = py - state.aimMuzzle.y;
  const fx = Math.max(1, mdx * state.aimFacing);
  const up = -mdy;
  state.aimAngle = clamp(Math.round(Math.atan2(up, fx) * 180 / Math.PI), 0, 90);
  const dist = Math.hypot(mdx, mdy);
  state.aimPower = clamp(Math.round(dist / 2.4), 15, 100);
  state.previewPts = computePreview();
}

function computePreview() {
  const hero = state.aimHero;
  if (!hero || !state.aimMuzzle) return null;
  const def = hero.def;
  const rad = state.aimAngle * Math.PI / 180;
  const speed = (state.aimPower / 100) * CFG.maxSpeed;
  let x = state.aimMuzzle.x, y = state.aimMuzzle.y;
  let vx = state.aimFacing * Math.cos(rad) * speed;
  let vy = -Math.sin(rad) * speed;
  const h = 1 / 60;
  const pts = [{ x, y }];
  let age = 0;
  let pierce = def.pierce || 0;
  let ignore = null;
  for (let i = 0; i < 120; i++) {
    vy += CFG.gravity * h;
    x += vx * h;
    y += vy * h;
    age += h;
    if (i % 2 === 0) pts.push({ x, y });
    if (x < -30 || x > W + 30 || y > H + 30) break;
    if (x >= 0 && x <= W - 1 && y >= terrainAt(x)) { pts.push({ x, y }); break; }
    const blk = hitBlockAt(x, y, { owner: state.turn, age, ignore });
    if (blk) {
      if (pierce > 0) { pierce--; ignore = blk; continue; }
      pts.push({ x, y });
      break;
    }
    const ch = hitChassisAt(x, y, { owner: state.turn, age });
    if (ch) {
      if (pierce > 0) { pierce--; continue; }
      pts.push({ x, y });
      break;
    }
  }
  return pts;
}

function canHumanAct() {
  if (!state || state.screen !== 'battle' || state.phase !== 'aim') return false;
  if (state.config.mode === 'ai' && state.turn === 1) return false;
  const hero = getActiveHero();
  return !!hero && hero.ammo > 0;
}

canvas.addEventListener('pointerdown', (e) => {
  if (UI.menu.classList.contains('show')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const pos = canvasPos(e);
  if (state.screen === 'build') {
    e.preventDefault();
    const cell = buildCellAt(pos);
    updateBuildHover(pos);
    if (cell) clickBuildCell(cell.c, cell.r);
    return;
  }
  if (!canHumanAct()) return;
  if (state.drag && state.drag.active) return;
  e.preventDefault();
  state.drag = {
    active: true, moved: false,
    startX: pos.x, startY: pos.y,
    x: pos.x, y: pos.y,
    pointerId: e.pointerId,
  };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});

canvas.addEventListener('pointermove', (e) => {
  if (UI.menu.classList.contains('show')) return;
  if (state.screen === 'build') {
    updateBuildHover(canvasPos(e));
    return;
  }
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
  if (fireIt && moved && canHumanAct()) {
    fireActive();
  } else {
    state.previewPts = null;
  }
}

canvas.addEventListener('pointerup', (e) => {
  if (!state.drag || !state.drag.active) return;
  if (state.drag.pointerId !== e.pointerId) return;
  e.preventDefault();
  endDrag(true);
});

canvas.addEventListener('pointercancel', () => endDrag(false));

canvas.addEventListener('pointerleave', () => {
  if (state.screen === 'build' && state.build) {
    state.build.hover = null;
    state.build.hoverValid = false;
  }
});

// ---------- 菜单 ----------
function renderChips(container, options, selKey) {
  container.innerHTML = '';
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.className = 'chip small' + (setupSel[selKey] === opt.id ? ' active' : '');
    btn.textContent = opt.name;
    btn.addEventListener('click', () => {
      setupSel[selKey] = opt.id;
      refreshMenuUI();
    });
    container.appendChild(btn);
  }
}

function refreshMenuUI() {
  renderChips(UI.modeChips, MODE_OPTIONS, 'mode');
  renderChips(UI.themeChips, THEME_OPTIONS, 'themeId');
  if (setupSel.themeId === 'random') {
    UI.themeDesc.textContent = '每局随机选择战场。';
  } else {
    const th = THEMES[setupSel.themeId];
    UI.themeDesc.textContent = th ? `${th.name}：${th.desc}` : '';
  }
}

function showMenu() {
  setupSel.themeId = 'random';
  refreshMenuUI();
  UI.menu.classList.add('show');
}

function hideMenu() {
  UI.menu.classList.remove('show');
}

// ---------- 按钮事件 ----------
UI.startBtn.addEventListener('click', () => {
  hideMenu();
  newSession({ mode: setupSel.mode, themeId: setupSel.themeId });
});

UI.btnMenu.addEventListener('click', showMenu);

UI.btnSound.addEventListener('click', () => {
  soundOn = !soundOn;
  UI.btnSound.textContent = `音效：${soundOn ? '开' : '关'}`;
  if (soundOn) playTone(660, 0.12, 'triangle', 0.15);
});

window.addEventListener('pointerdown', () => { ensureAudio(); }, { passive: true });

UI.btnBuildNext.addEventListener('click', finishBuild);

UI.btnAuto.addEventListener('click', () => {
  if (state.screen !== 'build') return;
  const data = defaultBuildData();
  state.build.layout = data.layout;
  state.build.heroes = data.heroes;
  refreshBuildPreview();
  updateBuildUI();
  setBuildHint('已恢复默认示例布局，可继续修改');
});

UI.btnClear.addEventListener('click', () => {
  if (state.screen !== 'build') return;
  state.build.layout.clear();
  state.build.heroes = [];
  refreshBuildPreview();
  updateBuildUI();
  setBuildHint('已清空，点击网格重新搭建');
});

UI.btnRematch.addEventListener('click', () => {
  if (!state.p1Data || !state.p2Data) return;
  startBattle(state.p1Data, state.p2Data);
});

UI.btnRebuild.addEventListener('click', () => {
  beginBuild(0, null);
});

// ---------- 主循环 ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

buildPalettes();
newSession({ mode: 'pvp', themeId: 'random' });
showMenu();
requestAnimationFrame(loop);
