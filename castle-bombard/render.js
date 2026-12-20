'use strict';

// ---------- 通用几何工具（game.js 也会用到） ----------
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

function castleRect(c) {
  return { x: c.x - CFG.castleW / 2, y: c.baseY - CFG.castleH, w: CFG.castleW, h: CFG.castleH };
}

function cannonPivot(c) {
  return { x: c.x, y: c.baseY - CFG.castleH - 10 };
}

function pillarRect(pl) {
  return { x: pl.x - pl.w / 2, y: pl.baseY - pl.h, w: pl.w, h: pl.h };
}

function distToRect(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// 石材配色
const STONE = {
  light: '#f4ecd9',
  mid: '#e0d4bc',
  dark: '#b9aa90',
  line: 'rgba(96, 76, 54, 0.32)',
  shadow: 'rgba(60, 44, 28, 0.35)',
};

// 远景山体配色
const FAR_COLORS = {
  plains: ['#6fa8d8', '#8fc0e8'],
  canyon: ['#7a4136', '#b06a44'],
  ice: ['#a8cbe8', '#d3e7f6'],
  lava: ['#2c1515', '#4d201c'],
  desert: ['#d8a968', '#ecc98a'],
  bay: ['#4b9fd4', '#7fc0e8'],
  night: ['#111636', '#1f2856'],
  forest: ['#3f7a5e', '#5d9b78'],
};

// ---------- 天空 ----------
function drawCloud(x, y, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 32 * s, y + 7 * s, 26 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 34 * s, y + 7 * s, 32 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 6 * s, y - 10 * s, 22 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarLayers() {
  const cols = FAR_COLORS[state.theme.id] || FAR_COLORS.plains;

  ctx.fillStyle = cols[0];
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const y = 336 + Math.sin(x * 0.004 + 1.3) * 34 + Math.sin(x * 0.011 + 0.4) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = cols[1];
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const y = 378 + Math.sin(x * 0.006 + 3.1) * 24 + Math.sin(x * 0.017) * 8;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawSky() {
  const th = state.theme;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]);
  g.addColorStop(0.55, th.sky[1]);
  g.addColorStop(1, th.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(-14, -14, W + 28, H + 28);

  if (th.id === 'night') {
    // 月亮光晕
    const mg = ctx.createRadialGradient(W * 0.5, 92, 12, W * 0.5, 92, 150);
    mg.addColorStop(0, 'rgba(244, 241, 208, 0.55)');
    mg.addColorStop(0.35, 'rgba(200, 210, 255, 0.18)');
    mg.addColorStop(1, 'rgba(200, 210, 255, 0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, 300);
    // 星星
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (const st of state.stars) {
      ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 1.5 + st.ph));
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // 月亮
    ctx.fillStyle = '#f4f1d0';
    ctx.beginPath();
    ctx.arc(W * 0.5, 92, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = th.sky[0];
    ctx.beginPath();
    ctx.arc(W * 0.5 + 16, 82, 30, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 太阳光晕
    const sunColor = th.id === 'canyon' ? '255, 226, 168' : th.id === 'lava' ? '255, 112, 67' : '255, 243, 176';
    const sg = ctx.createRadialGradient(W * 0.5, 92, 10, W * 0.5, 92, 160);
    sg.addColorStop(0, `rgba(${sunColor}, 0.85)`);
    sg.addColorStop(0.3, `rgba(${sunColor}, 0.32)`);
    sg.addColorStop(1, `rgba(${sunColor}, 0)`);
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, 310);
    ctx.fillStyle = `rgba(${sunColor}, 0.95)`;
    ctx.beginPath();
    ctx.arc(W * 0.5, 92, th.id === 'canyon' ? 46 : 38, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFarLayers();

  if (th.id !== 'night' && th.id !== 'lava') {
    for (const c of clouds) {
      const span = W + 200;
      const x = ((c.x + time * c.v) % span + span) % span - 100;
      drawCloud(x, c.y, c.s);
    }
  }
}

// ---------- 地形 / 危险区 / 石柱 ----------
function terrainPathLine(offset) {
  ctx.beginPath();
  for (let x = 0; x < W; x++) {
    const y = terrain[x] + offset;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function drawTerrain() {
  const th = state.theme;
  const g = ctx.createLinearGradient(0, 300, 0, H);
  g.addColorStop(0, th.ground[0]);
  g.addColorStop(1, th.ground[1]);
  ctx.beginPath();
  ctx.moveTo(-14, H + 14);
  ctx.lineTo(-14, terrain[0]);
  for (let x = 1; x < W; x++) ctx.lineTo(x, terrain[x]);
  ctx.lineTo(W + 13, terrain[W - 1]);
  ctx.lineTo(W + 13, H + 14);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();

  // 土层纹理线
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.lineWidth = 2;
  for (const off of [24, 52]) {
    ctx.beginPath();
    for (let x = 0; x < W; x++) {
      const y = terrain[x] + off + Math.sin(x * 0.03 + off) * 3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 石子点缀
  for (let x = 12; x < W; x += 46) {
    const h1 = hash(x * 0.37);
    const h2 = hash(x * 0.71 + 5);
    const ty = terrain[Math.round(x)];
    const sy = ty + 16 + h1 * 58;
    if (sy > H - 4) continue;
    ctx.fillStyle = h2 > 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.ellipse(x + (h2 - 0.5) * 20, sy, 3 + h1 * 3, 2 + h1 * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 草地主线 + 高光 + 暗边
  terrainPathLine(0);
  ctx.strokeStyle = th.grass;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  terrainPathLine(-2.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  terrainPathLine(3);
  ctx.strokeStyle = th.grassDark;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 草丛（危险线以下不长草）
  const cap = th.hazardY != null ? th.hazardY : H;
  for (let x = 8; x < W - 6; x += 19) {
    const ty = terrain[x];
    if (ty >= cap - 1) continue;
    const h = hash(x * 0.53);
    const sway = Math.sin(time * 2 + x * 0.05) * 1.5;
    ctx.strokeStyle = th.grassDark;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, ty - 2);
    ctx.lineTo(x - 2 + sway, ty - 7 - h * 4);
    ctx.moveTo(x + 2, ty - 2);
    ctx.lineTo(x + 3 + sway, ty - 9 - h * 3);
    ctx.stroke();
  }
}

function drawHazardSegment(x0, x1, yLine) {
  const th = state.theme;
  if (th.water) {
    const g = ctx.createLinearGradient(0, yLine, 0, H);
    g.addColorStop(0, 'rgba(86, 184, 240, 0.88)');
    g.addColorStop(0.5, 'rgba(40, 130, 200, 0.92)');
    g.addColorStop(1, 'rgba(16, 70, 140, 0.96)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, H);
    for (let x = x0; x <= x1; x++) {
      ctx.lineTo(x, yLine + Math.sin(time * 3 + x * 0.08) * 2.5);
    }
    ctx.lineTo(x1, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = x0; x <= x1; x++) {
      const y = yLine + Math.sin(time * 3 + x * 0.08) * 2.5;
      if (x === x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 波光
    for (let x = x0 + 10 + ((time * 26) % 36); x < x1 - 8; x += 36) {
      const y = yLine + 8 + Math.sin(x * 0.1 + time * 2) * 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 10, y);
      ctx.stroke();
    }
  } else if (th.lava) {
    const g = ctx.createLinearGradient(0, yLine, 0, H);
    g.addColorStop(0, '#ffcf6b');
    g.addColorStop(0.35, '#ff7043');
    g.addColorStop(1, '#8f1d13');
    ctx.fillStyle = g;
    ctx.fillRect(x0, yLine, x1 - x0 + 1, H - yLine);
    ctx.strokeStyle = 'rgba(255, 245, 200, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = x0; x <= x1; x++) {
      const y = yLine + Math.sin(time * 2 + x * 0.1) * 1.5;
      if (x === x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 气泡
    for (let x = x0 + 14; x < x1; x += 48) {
      const k = ((time * 0.6 + hash(x) * 10) % 1);
      const r = 2 + k * 3;
      ctx.strokeStyle = `rgba(255, 220, 150, ${0.6 * (1 - k)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + Math.sin(time + x) * 4, yLine + 16 - k * 12, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawHazards() {
  const th = state.theme;
  if (!th.water && !th.lava) return;
  const yLine = th.hazardY;
  ctx.save();
  let start = -1;
  for (let x = 0; x <= W; x++) {
    const inHaz = x < W && terrain[x] >= yLine - 0.5;
    if (inHaz && start < 0) start = x;
    if (!inHaz && start >= 0) {
      drawHazardSegment(start, x - 1, yLine);
      start = -1;
    }
  }
  ctx.restore();
}

function drawPillars() {
  for (const pl of state.pillars) {
    const r = pillarRect(pl);
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(pl.x, pl.baseY + 2, pl.w * 0.7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 柱身
    const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    g.addColorStop(0, '#8f8a80');
    g.addColorStop(0.45, '#d0cabd');
    g.addColorStop(1, '#77726a');
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // 柱身横纹
    ctx.strokeStyle = 'rgba(50, 45, 38, 0.25)';
    ctx.lineWidth = 1.5;
    for (let yy = r.y + 18; yy < r.y + r.h; yy += 20) {
      ctx.beginPath();
      ctx.moveTo(r.x + 2, yy);
      ctx.lineTo(r.x + r.w - 2, yy);
      ctx.stroke();
    }
    // 柱头与柱础
    ctx.fillStyle = '#bab4a4';
    ctx.fillRect(r.x - 5, r.y, r.w + 10, 12);
    ctx.fillRect(r.x - 4, r.y + r.h - 8, r.w + 8, 8);
    // 苔藓
    ctx.fillStyle = 'rgba(96, 158, 84, 0.8)';
    ctx.fillRect(r.x - 5, r.y, r.w + 10, 5);
    ctx.beginPath();
    ctx.ellipse(r.x - 2, r.y + 14, 5, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();

    if (pl.hp < pl.maxHp) {
      ctx.strokeStyle = 'rgba(40, 35, 30, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pl.x - 6, r.y + 20);
      ctx.lineTo(pl.x + 4, r.y + 42);
      ctx.lineTo(pl.x - 4, r.y + 64);
      ctx.stroke();
      const pct = clamp(pl.hp / pl.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(r.x - 4, r.y - 14, r.w + 8, 5);
      ctx.fillStyle = '#d8d2c2';
      ctx.fillRect(r.x - 3, r.y - 13, (r.w + 6) * pct, 3);
    }
  }
}

// ---------- 城堡 ----------
function hexToRgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function drawFlame(x, y, t, scale) {
  const f = 0.82 + 0.18 * Math.sin(t * 13 + x);
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, 16 * scale);
  g.addColorStop(0, 'rgba(255, 240, 180, 0.9)');
  g.addColorStop(0.4, 'rgba(255, 160, 60, 0.5)');
  g.addColorStop(1, 'rgba(255, 100, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 16 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb74d';
  ctx.beginPath();
  ctx.moveTo(x - 4 * scale, y);
  ctx.quadraticCurveTo(x - 5 * scale, y - 8 * scale * f, x + Math.sin(t * 9 + x) * 2, y - 14 * scale * f);
  ctx.quadraticCurveTo(x + 5 * scale, y - 8 * scale * f, x + 4 * scale, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.moveTo(x - 2 * scale, y);
  ctx.quadraticCurveTo(x - 2 * scale, y - 5 * scale * f, x, y - 9 * scale * f);
  ctx.quadraticCurveTo(x + 2 * scale, y - 5 * scale * f, x + 2 * scale, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCastleTower(cx, base, color, dark) {
  const tw = 24, th = 64;
  const ty = base - th;

  // 塔身
  const g = ctx.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
  g.addColorStop(0, '#a89a82');
  g.addColorStop(0.3, '#f4ecd9');
  g.addColorStop(0.68, '#e0d4bc');
  g.addColorStop(1, '#95866e');
  ctx.fillStyle = g;
  ctx.fillRect(cx - tw / 2, ty, tw, th);
  // 砖缝
  ctx.strokeStyle = STONE.line;
  ctx.lineWidth = 1;
  for (let yy = ty + 11; yy < base; yy += 11) {
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2 + 1, yy);
    ctx.lineTo(cx + tw / 2 - 1, yy);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const yy = ty + 11 + i * 11;
    const xx = cx + ((i % 2) ? -5 : 5);
    ctx.beginPath();
    ctx.moveTo(xx, yy - 11);
    ctx.lineTo(xx, yy);
    ctx.stroke();
  }
  // 边缘描边
  ctx.strokeStyle = 'rgba(70, 52, 34, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - tw / 2, ty, tw, th);

  // 发光窗（闪烁）
  const fl = 0.85 + 0.15 * Math.sin(time * 7 + cx * 0.3);
  ctx.save();
  ctx.shadowColor = '#ffd54f';
  ctx.shadowBlur = 12 * fl;
  ctx.fillStyle = `rgba(255, 214, 110, ${fl})`;
  ctx.beginPath();
  ctx.moveTo(cx - 4, ty + 30);
  ctx.lineTo(cx - 4, ty + 19);
  ctx.arc(cx, ty + 19, 4, Math.PI, 0);
  ctx.lineTo(cx + 4, ty + 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(90, 72, 52, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 火把
  ctx.fillStyle = '#4a3a2a';
  ctx.fillRect(cx - 1.5, ty + 37, 3, 9);
  ctx.fillRect(cx - 4, ty + 35, 8, 3);
  drawFlame(cx, ty + 34, time, 0.75);

  // 锥形屋顶
  const roofH = 26;
  const rg = ctx.createLinearGradient(cx - tw / 2, ty, cx + tw / 2, ty - roofH);
  rg.addColorStop(0, color);
  rg.addColorStop(0.55, dark);
  rg.addColorStop(1, '#151821');
  const roofPath = () => {
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2 - 4, ty + 2);
    ctx.lineTo(cx, ty - roofH);
    ctx.lineTo(cx + tw / 2 + 4, ty + 2);
    ctx.closePath();
  };
  ctx.fillStyle = rg;
  roofPath();
  ctx.fill();
  // 瓦片纹
  ctx.save();
  roofPath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    const yy = ty - roofH + (roofH * i) / 4 + 2;
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2 - 4, yy);
    ctx.lineTo(cx + tw / 2 + 4, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - tw / 2 + 2, ty);
  ctx.lineTo(cx - 1, ty - roofH + 3);
  ctx.stroke();
  ctx.restore();
  roofPath();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 金边屋檐
  ctx.save();
  ctx.fillStyle = '#ffd54f';
  ctx.shadowColor = '#ffb300';
  ctx.shadowBlur = 8;
  ctx.fillRect(cx - tw / 2 - 4, ty, tw + 8, 3.5);
  ctx.restore();
  // 顶球（带光晕）
  ctx.save();
  ctx.shadowColor = '#ffd54f';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.arc(cx, ty - roofH - 3, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(120, 80, 0, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCastle(c) {
  const x = c.x;
  const base = c.baseY;
  const color = c.color;
  const dark = c.dark;
  const dir = c.facing;
  const hpFrac = clamp(c.hp / CFG.hpMax, 0, 1);
  const top = base - CFG.castleH;
  const activeTurn = state.phase === 'aim' && state.turn === c.idx;

  // 底座魔法阵（旋转）
  ctx.save();
  ctx.translate(x, base + 2);
  ctx.scale(1, 0.26);
  ctx.rotate(time * 0.5);
  ctx.strokeStyle = hexToRgba(color, activeTurn ? 0.75 : 0.42);
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 角色光晕（当前回合更亮）
  const aura = ctx.createRadialGradient(x, base - 44, 20, x, base - 44, 92);
  aura.addColorStop(0, hexToRgba(color, activeTurn ? 0.22 : 0.08));
  aura.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = aura;
  ctx.fillRect(x - 96, base - 144, 192, 160);

  // 地面阴影
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, base + 3, 58, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 护盾能量罩
  if (c.shieldTurns > 0) {
    ctx.save();
    ctx.translate(x, base - 44);
    const sg = ctx.createRadialGradient(0, 0, 34, 0, 0, 80);
    sg.addColorStop(0, 'rgba(255, 213, 79, 0)');
    sg.addColorStop(0.8, 'rgba(255, 213, 79, 0.16)');
    sg.addColorStop(1, 'rgba(255, 213, 79, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(time * 0.6);
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 10]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 两侧塔楼
  drawCastleTower(x - 30, base, color, dark);
  drawCastleTower(x + 30, base, color, dark);

  // 中央城墙
  const wallW = 58, wallH = 48;
  const wx = x - wallW / 2, wy = base - wallH;
  const wg = ctx.createLinearGradient(0, wy, 0, base);
  wg.addColorStop(0, STONE.light);
  wg.addColorStop(1, STONE.mid);
  ctx.fillStyle = wg;
  ctx.fillRect(wx, wy, wallW, wallH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx, wy, wallW, wallH);
  ctx.clip();
  ctx.strokeStyle = STONE.line;
  ctx.lineWidth = 1;
  for (let yy = wy + 8; yy < base; yy += 12) {
    ctx.beginPath();
    ctx.moveTo(wx, yy);
    ctx.lineTo(wx + wallW, yy);
    ctx.stroke();
  }
  for (let row = 0; row < 5; row++) {
    const yy = wy + 8 + row * 12;
    for (let xx = wx + ((row % 2) ? 10 : 22); xx < wx + wallW; xx += 24) {
      ctx.beginPath();
      ctx.moveTo(xx, yy - 12);
      ctx.lineTo(xx, yy);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(wx, wy, wallW, 7);
  ctx.restore();
  ctx.strokeStyle = 'rgba(70, 52, 34, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(wx, wy, wallW, wallH);

  // 城垛（受损时少一块）
  for (let i = 0; i < 5; i++) {
    if (hpFrac < 0.4 && i === 3) continue;
    ctx.fillStyle = STONE.light;
    ctx.fillRect(wx + 2 + i * 12, wy - 7, 7, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(wx + 2 + i * 12, wy + 1, 7, 2);
  }

  // 墙面旗帜
  for (const side of [-1, 1]) {
    const bx = x + side * 22;
    const by = base - 43;
    const bw = 10, bh = 22;
    const sway = Math.sin(time * 4 + side) * 2;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, by);
    ctx.lineTo(bx + bw / 2, by);
    ctx.lineTo(bx + bw / 2 + sway * 0.4, by + bh - 4);
    ctx.lineTo(bx + sway, by + bh + 3);
    ctx.lineTo(bx - bw / 2 + sway * 0.4, by + bh - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(bx - bw / 2, by, bw, 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(bx + sway * 0.3, by + 8);
    ctx.lineTo(bx + 3, by + 12);
    ctx.lineTo(bx + sway * 0.3, by + 16);
    ctx.lineTo(bx - 3, by + 12);
    ctx.closePath();
    ctx.fill();
  }

  // 城门
  const gateW = 26, gateH = 30;
  const gx = x - gateW / 2, gy = base - gateH;
  ctx.fillStyle = '#7d6b52';
  ctx.beginPath();
  ctx.moveTo(gx - 4, base);
  ctx.lineTo(gx - 4, gy + 4);
  ctx.arc(x, gy + 4, gateW / 2 + 4, Math.PI, 0);
  ctx.lineTo(gx + gateW + 4, base);
  ctx.closePath();
  ctx.fill();
  // 拱券石缝
  ctx.strokeStyle = 'rgba(60, 45, 30, 0.5)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 5; i++) {
    const a = Math.PI + (Math.PI * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (gateW / 2), gy + 4 + Math.sin(a) * (gateW / 2));
    ctx.lineTo(x + Math.cos(a) * (gateW / 2 + 4), gy + 4 + Math.sin(a) * (gateW / 2 + 4));
    ctx.stroke();
  }
  // 木门
  const dg = ctx.createLinearGradient(gx, 0, gx + gateW, 0);
  dg.addColorStop(0, '#8a5a34');
  dg.addColorStop(0.5, '#b07645');
  dg.addColorStop(1, '#6f4526');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(gx, base);
  ctx.lineTo(gx, gy + gateW / 2);
  ctx.arc(x, gy + gateW / 2, gateW / 2, Math.PI, 0);
  ctx.lineTo(gx + gateW, base);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 25, 12, 0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 3; i++) {
    const lx = gx + gateW * i / 3;
    ctx.beginPath();
    ctx.moveTo(lx, gy + 6);
    ctx.lineTo(lx, base);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(30, 30, 35, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gx, base - 9);
  ctx.lineTo(gx + gateW, base - 9);
  ctx.stroke();
  // 门上纹章
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, gy + 11);
  ctx.lineTo(x + 4.5, gy + 15);
  ctx.lineTo(x, gy + 19);
  ctx.lineTo(x - 4.5, gy + 15);
  ctx.closePath();
  ctx.fill();

  // 中央主塔
  const kw = 34, kh = 40;
  const kx = x - kw / 2, ky = top;
  const kg = ctx.createLinearGradient(kx, 0, kx + kw, 0);
  kg.addColorStop(0, '#b9aa90');
  kg.addColorStop(0.35, '#f4ecd9');
  kg.addColorStop(0.7, '#e0d4bc');
  kg.addColorStop(1, '#a3947b');
  ctx.fillStyle = kg;
  ctx.fillRect(kx, ky, kw, kh);
  ctx.strokeStyle = STONE.line;
  ctx.lineWidth = 1;
  for (let yy = ky + 10; yy < ky + kh; yy += 11) {
    ctx.beginPath();
    ctx.moveTo(kx + 1, yy);
    ctx.lineTo(kx + kw - 1, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70, 52, 34, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(kx, ky, kw, kh);
  // 主塔城垛
  ctx.fillStyle = STONE.light;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(kx + 1 + i * 9, ky - 6, 6, 8);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(kx, ky, kw, 5);

  // 核心水晶（旋转符文环 + 光晕 + 环绕光点）
  const cy = ky + 17;
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  const cg = ctx.createRadialGradient(x, cy, 2, x, cy, 28);
  cg.addColorStop(0, hexToRgba(color, 0.55 * pulse));
  cg.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(x, cy, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, cy);
  ctx.rotate(time * 1.2);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 16 * pulse + 6;
  const dg2 = ctx.createLinearGradient(x - 8, cy - 10, x + 8, cy + 10);
  dg2.addColorStop(0, '#ffffff');
  dg2.addColorStop(0.4, color);
  dg2.addColorStop(1, dark);
  ctx.fillStyle = dg2;
  ctx.beginPath();
  ctx.moveTo(x, cy - 10);
  ctx.lineTo(x + 8, cy);
  ctx.lineTo(x, cy + 10);
  ctx.lineTo(x - 8, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 1, cy - 7);
  ctx.lineTo(x - 4, cy - 1);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = time * 2 + i * Math.PI * 2 / 3;
    const px = x + Math.cos(a) * 19;
    const py = cy + Math.sin(a) * 6;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 5 + i);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 后方塔楼上的旗帜
  const rearX = x - dir * 30;
  const poleBottom = base - 90;
  const poleTop = base - 120;
  ctx.strokeStyle = '#5b4636';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rearX, poleBottom);
  ctx.lineTo(rearX, poleTop);
  ctx.stroke();
  const wave = Math.sin(time * 5) * 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(rearX, poleTop);
  ctx.quadraticCurveTo(rearX - dir * 16, poleTop + 2 + wave, rearX - dir * 34, poleTop + 11);
  ctx.quadraticCurveTo(rearX - dir * 16, poleTop + 17 + wave, rearX, poleTop + 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // 旗上纹章
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(rearX - dir * 15, poleTop + 10, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // 大炮
  const pivot = cannonPivot(c);
  const rad = c.angle * Math.PI / 180;
  ctx.fillStyle = '#6d7588';
  ctx.beginPath();
  ctx.ellipse(pivot.x, pivot.y + 12, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const bl = 40;
  const ex = pivot.x + dir * Math.cos(rad) * bl;
  const ey = pivot.y - Math.sin(rad) * bl;
  // 炮口能量光
  if (activeTurn) {
    const mg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 22);
    mg.addColorStop(0, hexToRgba(color, 0.8));
    mg.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(ex, ey, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1d2330';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  const bg = ctx.createLinearGradient(pivot.x, pivot.y - 8, ex, ey + 8);
  bg.addColorStop(0, '#3a4358');
  bg.addColorStop(0.5, '#5b6782');
  bg.addColorStop(1, '#333c52');
  ctx.strokeStyle = bg;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(pivot.x + dir * Math.cos(rad) * 5, pivot.y - Math.sin(rad) * 5 - 3);
  ctx.lineTo(ex - dir * Math.cos(rad) * 4, ey + Math.sin(rad) * 4 - 3);
  ctx.stroke();
  // 炮口
  ctx.fillStyle = '#1b212d';
  ctx.beginPath();
  ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e131c';
  ctx.beginPath();
  ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(color, 0.85);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  // 转轴与铆钉
  ctx.fillStyle = '#3b4252';
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7b869c';
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8d2e6';
  for (let i = 0; i < 4; i++) {
    const a2 = i * Math.PI / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(pivot.x + Math.cos(a2) * 8, pivot.y + Math.sin(a2) * 8, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 受损裂纹
  if (hpFrac < 0.66) {
    ctx.strokeStyle = 'rgba(50, 38, 28, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 20, base - 40);
    ctx.lineTo(x - 14, base - 28);
    ctx.lineTo(x - 22, base - 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 5, ky + 28);
    ctx.lineTo(x + 10, ky + 34);
    ctx.lineTo(x + 4, ky + 39);
    ctx.stroke();
  }
  if (hpFrac < 0.33) {
    ctx.strokeStyle = 'rgba(50, 38, 28, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 18, base - 44);
    ctx.lineTo(x + 12, base - 30);
    ctx.lineTo(x + 20, base - 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 22, base - 56);
    ctx.lineTo(x + 28, base - 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 28, base - 60);
    ctx.lineTo(x - 24, base - 52);
    ctx.stroke();
  }

  // 城堡上方血条
  const bw = 84, bh = 8, bx = x - bw / 2, by = base - 136;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(bx - 3, by - 3, bw + 6, bh + 6, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(bx, by, bw, bh, 4);
  ctx.fill();
  if (hpFrac > 0) {
    const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    hg.addColorStop(0, dark);
    hg.addColorStop(1, color);
    ctx.fillStyle = hg;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    roundRect(bx, by, Math.max(5, bw * hpFrac), bh, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 被急冻标记
  if (c.frozenNext) {
    ctx.save();
    ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#81d4fa';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#b3e5fc';
    ctx.fillText('❄', x + 38, base - 78);
    ctx.restore();
  }
}

// ---------- 瞄准 / 预测 / 炮弹 ----------
function drawAim(p) {
  const pivot = cannonPivot(p);
  const rad = p.angle * Math.PI / 180;
  const dir = p.facing;
  const len = 80 + p.power * 0.7;
  const sx = pivot.x + dir * Math.cos(rad) * 40;
  const sy = pivot.y - Math.sin(rad) * 40;
  const ex = pivot.x + dir * Math.cos(rad) * len;
  const ey = pivot.y - Math.sin(rad) * len;

  ctx.save();
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 8;
  ctx.globalAlpha = 0.95;
  ctx.setLineDash([9, 8]);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);

  const a = Math.atan2(ey - pivot.y, ex - pivot.x);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - 14 * Math.cos(a - 0.5), ey - 14 * Math.sin(a - 0.5));
  ctx.lineTo(ex - 14 * Math.cos(a + 0.5), ey - 14 * Math.sin(a + 0.5));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPreview() {
  const pts = state.trajectoryPreview;
  if (!pts || pts.length < 2) return;
  ctx.save();
  for (let i = 0; i < pts.length; i += 2) {
    const k = i / pts.length;
    ctx.fillStyle = `rgba(255,255,255,${0.9 - k * 0.35})`;
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 2.4 - k * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrailPoints(trail) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  const n = trail.length;
  for (let i = 1; i < n; i++) {
    const a = i / n;
    ctx.strokeStyle = `rgba(255, 205, 90, ${a * 0.55})`;
    ctx.lineWidth = 1 + a * 2.5;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrailsAndShots() {
  for (const t of state.doneTrails) drawTrailPoints(t);
  for (const s of state.shots) {
    drawTrailPoints(s.trail);
    ctx.save();
    ctx.shadowColor = s.mult >= 2 ? '#ff5252' : '#ffd54f';
    ctx.shadowBlur = 16;
    const rg = ctx.createRadialGradient(s.x - 1.5, s.y - 1.5, 0.5, s.x, s.y, s.mult >= 2 ? 7 : 5);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.5, s.mult >= 2 ? '#ff8a80' : '#ffe082');
    rg.addColorStop(1, s.mult >= 2 ? '#d32f2f' : '#f9a825');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.mult >= 2 ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- 粒子 / 特效 / 飘字 / 天气 / 结算 ----------
function drawParticles() {
  for (const p of state.particles) {
    const k = p.age / p.life;
    if (p.type === 'spark') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      ctx.stroke();
      ctx.restore();
    } else if (p.type === 'smoke') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.32 * (1 - k));
      ctx.fillStyle = p.color || '#9aa3b2';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.type === 'debris') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color || '#7a6a52';
      ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2);
      ctx.restore();
    }
  }
}

function drawEffects() {
  for (const e of state.effects) {
    const k = clamp(e.age / e.life, 0, 1);
    const r = e.r + (e.max - e.r) * k;
    // 冲击波
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.65 * (1 - k));
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // 火球
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - k);
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
    g.addColorStop(0, '#fffbe6');
    g.addColorStop(0.35, '#ffcf6b');
    g.addColorStop(0.7, '#ff7043');
    g.addColorStop(1, 'rgba(255, 80, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloaters() {
  for (const f of state.floaters) {
    const k = clamp(f.age / f.life, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    ctx.font = 'bold 23px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

function drawWeather() {
  const w = state.theme.weather;
  if (!w || w === 'none') return;
  ctx.save();
  for (const p of state.weather) {
    if (w === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
      ctx.fill();
    } else if (w === 'sand') {
      ctx.strokeStyle = 'rgba(230, 200, 130, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.sign(p.vx) * 14, p.y - 2);
      ctx.stroke();
    } else if (w === 'ember') {
      ctx.fillStyle = 'rgba(255, 130, 40, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (w === 'firefly') {
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 2 + p.ph));
      ctx.fillStyle = 'rgba(220, 255, 130, 0.9)';
      ctx.shadowColor = '#d4ff7a';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    } else if (w === 'leaves') {
      ctx.fillStyle = 'rgba(120, 190, 90, 0.75)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 5, 2.5, p.ph + time * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawReticle() {
  const d = state.drag;
  if (!d || !d.active || !d.moved) return;
  const p = curPlayer();
  const pivot = cannonPivot(p);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(d.x, d.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(d.x - 19, d.y); ctx.lineTo(d.x - 7, d.y);
  ctx.moveTo(d.x + 7, d.y); ctx.lineTo(d.x + 19, d.y);
  ctx.moveTo(d.x, d.y - 19); ctx.lineTo(d.x, d.y - 7);
  ctx.moveTo(d.x, d.y + 7); ctx.lineTo(d.x, d.y + 19);
  ctx.stroke();

  const label = `${p.angle}° · 力度 ${p.power}`;
  ctx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", sans-serif';
  const tw = ctx.measureText(label).width + 18;
  const tx = clamp(d.x - tw / 2, 8, W - tw - 8);
  const ty = d.y - 34 < 12 ? d.y + 34 : d.y - 34;
  ctx.fillStyle = 'rgba(10, 14, 22, 0.8)';
  roundRect(tx, ty - 15, tw, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd54f';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tx + 9, ty - 3);
  ctx.restore();
}

function drawOverlay() {
  if (state.phase !== 'over') return;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 22, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 54px "PingFang SC", "Microsoft YaHei", sans-serif';
  let text = '平局！';
  if (state.winner >= 0) {
    const w = state.players[state.winner];
    text = w.isAI ? 'AI 获胜！' : `玩家 ${w.idx + 1} 获胜！`;
  }
  ctx.fillText(text, W / 2, H / 2 - 10);
  ctx.font = '22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('点击「再来一局」或「设置」继续', W / 2, H / 2 + 42);
  ctx.restore();
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    const m = Math.min(6, state.shake * 26);
    ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
  }
  drawSky();
  drawTerrain();
  drawHazards();
  drawPillars();
  for (const c of state.players) drawCastle(c);
  if (state.phase === 'aim') drawAim(curPlayer());
  drawPreview();
  drawTrailsAndShots();
  drawParticles();
  drawEffects();
  drawFloaters();
  drawWeather();
  if (state.phase === 'aim') drawReticle();
  ctx.restore();
  drawOverlay();
}

// ---------- 天气粒子 ----------
function initWeather() {
  const w = state.theme.weather;
  state.weather = [];
  if (!w || w === 'none') return;
  const counts = { snow: 80, sand: 70, ember: 50, firefly: 32, leaves: 24 };
  const n = counts[w] || 0;
  for (let i = 0; i < n; i++) {
    state.weather.push({
      x: Math.random() * W,
      y: Math.random() * H,
      s: 0.8 + Math.random() * 1.6,
      vx: 0,
      vy: 0,
      ph: Math.random() * Math.PI * 2,
    });
  }
}

function updateWeather(dt) {
  const w = state.theme.weather;
  if (!w || w === 'none') return;
  const windSign = state.wind >= 0 ? 1 : -1;
  for (const p of state.weather) {
    if (w === 'snow') {
      p.vy = 55 + p.s * 22;
      p.vx = Math.sin(time * 1.3 + p.ph) * 22 - 12;
      p.y += p.vy * dt;
      p.x += p.vx * dt;
      if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
      if (p.x < -10) p.x = W + 10;
      if (p.x > W + 10) p.x = -10;
    } else if (w === 'sand') {
      p.vx = windSign * (140 + p.s * 70);
      p.vy = 10 + p.s * 8;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -20) { p.x = W + 20; p.y = Math.random() * H; }
      if (p.x > W + 20) { p.x = -20; p.y = Math.random() * H; }
      if (p.y > H) p.y = 0;
    } else if (w === 'ember') {
      p.vy = -(35 + p.s * 30);
      p.vx = Math.sin(time * 2 + p.ph) * 18;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -5) { p.y = H + 5; p.x = Math.random() * W; }
    } else if (w === 'firefly') {
      p.x += Math.sin(time * 0.7 + p.ph) * 14 * dt;
      p.y += Math.cos(time * 0.5 + p.ph * 1.7) * 10 * dt;
      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;
    } else if (w === 'leaves') {
      p.vx = -40 + Math.sin(time * 1.5 + p.ph) * 30;
      p.vy = 35 + p.s * 12;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
      if (p.x < -10) p.x = W + 10;
    }
  }
}
