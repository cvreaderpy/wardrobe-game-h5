'use strict';

// ---------- 工具 ----------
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

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function hexToRgba(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// ---------- 背景：天空 / 远景 / 地面 ----------
function drawCloud(x, y, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(x, y, 44 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 30 * s, y + 6 * s, 25 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 32 * s, y + 6 * s, 30 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 5 * s, y - 9 * s, 21 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarLayers(th) {
  const cols = th.far;

  ctx.fillStyle = cols[0];
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const y = 300 + Math.sin(x * 0.004 + 1.3) * 34 + Math.sin(x * 0.011 + 0.4) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // 主题剪影
  ctx.save();
  ctx.fillStyle = cols[0];
  if (th.id === 'volcano') {
    // 火山锥
    ctx.beginPath();
    ctx.moveTo(560, 420);
    ctx.lineTo(700, 190);
    ctx.lineTo(760, 250);
    ctx.lineTo(830, 175);
    ctx.lineTo(1000, 420);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 110, 40, 0.85)';
    ctx.beginPath();
    ctx.moveTo(690, 214);
    ctx.lineTo(716, 190);
    ctx.lineTo(736, 216);
    ctx.lineTo(742, 238);
    ctx.lineTo(700, 224);
    ctx.closePath();
    ctx.fill();
  } else if (th.id === 'desert') {
    // 金字塔
    for (const px of [120, 690]) {
      ctx.beginPath();
      ctx.moveTo(px, 420);
      ctx.lineTo(px + 110, 250);
      ctx.lineTo(px + 220, 420);
      ctx.closePath();
      ctx.fill();
    }
  } else if (th.id === 'crystal') {
    // 水晶柱
    for (const cx of [90, 250, 640, 800]) {
      const h = 120 + (cx % 70);
      ctx.beginPath();
      ctx.moveTo(cx - 20, 420);
      ctx.lineTo(cx, 420 - h);
      ctx.lineTo(cx + 20, 420);
      ctx.closePath();
      ctx.fill();
    }
  } else if (th.id === 'snow') {
    // 雪山尖
    for (const px of [140, 660]) {
      ctx.beginPath();
      ctx.moveTo(px - 90, 420);
      ctx.lineTo(px, 235);
      ctx.lineTo(px + 90, 420);
      ctx.closePath();
      ctx.fill();
    }
  } else if (th.id === 'jungle') {
    // 丛林树冠
    for (const px of [90, 260, 680, 840]) {
      ctx.beginPath();
      ctx.arc(px, 400, 46, Math.PI, 0);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.fillStyle = cols[1];
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const y = 368 + Math.sin(x * 0.006 + 3.1) * 24 + Math.sin(x * 0.017) * 8;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawBackdrop(th) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]);
  g.addColorStop(0.55, th.sky[1]);
  g.addColorStop(1, th.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(-16, -16, W + 32, H + 32);

  // 天体光晕
  const isNight = th.id === 'volcano' || th.id === 'crystal';
  const glowColor = th.id === 'volcano' ? '255, 120, 50' : th.id === 'crystal' ? '190, 140, 255' : '255, 245, 190';
  const rg = ctx.createRadialGradient(W * 0.5, 86, 10, W * 0.5, 86, 160);
  rg.addColorStop(0, `rgba(${glowColor}, 0.85)`);
  rg.addColorStop(0.3, `rgba(${glowColor}, 0.3)`);
  rg.addColorStop(1, `rgba(${glowColor}, 0)`);
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, 300);
  ctx.fillStyle = isNight ? 'rgba(255, 235, 200, 0.9)' : 'rgba(255, 248, 200, 0.95)';
  ctx.beginPath();
  ctx.arc(W * 0.5, 86, th.id === 'volcano' ? 42 : 36, 0, Math.PI * 2);
  ctx.fill();

  drawFarLayers(th);

  if (!isNight) {
    for (const c of clouds) {
      const span = W + 200;
      const x = ((c.x + time * c.v) % span + span) % span - 100;
      drawCloud(x, c.y, c.s);
    }
  }

  // 地面
  const gg = ctx.createLinearGradient(0, 380, 0, H);
  gg.addColorStop(0, th.ground[0]);
  gg.addColorStop(1, th.ground[1]);
  ctx.beginPath();
  ctx.moveTo(-16, H + 16);
  ctx.lineTo(-16, terrain[0]);
  for (let x = 1; x < W; x++) ctx.lineTo(x, terrain[x]);
  ctx.lineTo(W + 15, terrain[W - 1]);
  ctx.lineTo(W + 15, H + 16);
  ctx.closePath();
  ctx.fillStyle = gg;
  ctx.fill();

  // 土层纹理
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (const off of [22, 48]) {
    ctx.beginPath();
    for (let x = 0; x < W; x++) {
      const y = terrain[x] + off + Math.sin(x * 0.03 + off) * 3;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 草地边线
  ctx.beginPath();
  for (let x = 0; x < W; x++) {
    if (x === 0) ctx.moveTo(x, terrain[x]); else ctx.lineTo(x, terrain[x]);
  }
  ctx.strokeStyle = th.grass;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < W; x++) {
    if (x === 0) ctx.moveTo(x, terrain[x] - 2.5); else ctx.lineTo(x, terrain[x] - 2.5);
  }
  ctx.stroke();
  ctx.strokeStyle = th.grassDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < W; x++) {
    if (x === 0) ctx.moveTo(x, terrain[x] + 3); else ctx.lineTo(x, terrain[x] + 3);
  }
  ctx.stroke();

  // 草丛
  for (let x = 8; x < W - 6; x += 21) {
    const ty = terrain[x];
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

// ---------- 方块 ----------
function drawStoneBlock(x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#ddd5c2');
  g.addColorStop(1, '#b6a98f');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(96, 76, 54, 0.42)';
  ctx.lineWidth = 1.2;
  const rows = 3, rh = h / rows;
  for (let r = 0; r <= rows; r++) {
    const yy = y + r * rh;
    ctx.beginPath();
    ctx.moveTo(x + 1, yy);
    ctx.lineTo(x + w - 1, yy);
    ctx.stroke();
  }
  for (let r = 0; r < rows; r++) {
    const yy = y + r * rh;
    const off = (r % 2) ? w * 0.33 : w * 0.66;
    ctx.beginPath();
    ctx.moveTo(x + off, yy);
    ctx.lineTo(x + off, yy + rh);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x + 1, y + 1, w - 2, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(x + 1, y + h - 4, w - 2, 3);
  ctx.strokeStyle = 'rgba(70, 52, 34, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function drawWoodBlock(x, y, w, h) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#cb9259');
  g.addColorStop(1, '#96643a');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(70, 40, 15, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + w * i / 3, y + 1);
    ctx.lineTo(x + w * i / 3, y + h - 1);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(80, 45, 18, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 4);
  ctx.lineTo(x + w - 4, y + h - 4);
  ctx.moveTo(x + w - 4, y + 4);
  ctx.lineTo(x + 4, y + h - 4);
  ctx.stroke();
  ctx.fillStyle = '#3a2a18';
  for (const [nx, ny] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) {
    ctx.beginPath();
    ctx.arc(x + nx, y + ny, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70, 40, 15, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function drawRoofBlock(x, y, w, h, team) {
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, team.roof);
  g.addColorStop(0.6, team.roofDark);
  g.addColorStop(1, '#141821');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + h - 4);
  ctx.lineTo(x + w / 2, y + 3);
  ctx.lineTo(x + w - 2, y + h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    const yy = y + (h * i) / 4;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + w, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + h - 5);
  ctx.lineTo(x + w / 2 - 1, y + 6);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(x + 2, y + h - 5, w - 4, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + 2, y + h - 1, w - 4, 1);
  ctx.restore();
}

function drawBlockCracks(x, y, w, h, frac) {
  if (frac >= 0.66) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(40, 28, 18, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.25, y + h * 0.15);
  ctx.lineTo(x + w * 0.4, y + h * 0.45);
  ctx.lineTo(x + w * 0.28, y + h * 0.7);
  ctx.stroke();
  if (frac < 0.33) {
    ctx.beginPath();
    ctx.moveTo(x + w * 0.7, y + h * 0.2);
    ctx.lineTo(x + w * 0.58, y + h * 0.5);
    ctx.lineTo(x + w * 0.75, y + h * 0.8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawBlock(b, team, hpHint) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  ctx.save();
  if (b.rot) {
    ctx.translate(cx, cy);
    ctx.rotate(b.rot);
    ctx.translate(-cx, -cy);
  }
  const frac = b.maxHp > 1 ? clamp(b.hp / b.maxHp, 0, 1) : 1;
  if (b.type === 'stone') drawStoneBlock(b.x, b.y, b.w, b.h);
  else if (b.type === 'wood') drawWoodBlock(b.x, b.y, b.w, b.h);
  else drawRoofBlock(b.x, b.y, b.w, b.h, team);
  drawBlockCracks(b.x, b.y, b.w, b.h, frac);
  if (b.maxHp > 1 && frac < 0.999 && frac > 0) {
    const bw = b.w - 10, bx = b.x + 5, by = b.y - 6;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = frac > 0.5 ? '#7fd67f' : frac > 0.25 ? '#ffd54f' : '#ff6b5e';
    ctx.fillRect(bx, by, bw * frac, 3);
  }
  ctx.restore();
}

// ---------- 底座 ----------
function drawChassis(c, team) {
  const ch = c.chassis;
  const x = ch.x, y = ch.y, w = ch.w, h = ch.h;

  // 履带轮组
  for (const gx of [x + 10, x + w - 64]) {
    ctx.fillStyle = '#22262e';
    roundRect(gx, y + h - 12, 54, 22, 10);
    ctx.fill();
    ctx.strokeStyle = '#0f1218';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const wx of [gx + 14, gx + 40]) {
      const wy = y + h + 1;
      ctx.fillStyle = '#3a4252';
      ctx.beginPath();
      ctx.arc(wx, wy, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a94a8';
      ctx.beginPath();
      ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1f27';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(20,24,32,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx - 7, wy);
      ctx.lineTo(wx + 7, wy);
      ctx.moveTo(wx, wy - 7);
      ctx.lineTo(wx, wy + 7);
      ctx.stroke();
    }
  }

  // 底盘
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#9a6a3c');
  g.addColorStop(0.5, '#7b4f2a');
  g.addColorStop(1, '#4c2f18');
  ctx.fillStyle = g;
  roundRect(x, y, w, h + 4, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(40, 22, 8, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) {
    const lx = x + (w * i) / 6;
    ctx.beginPath();
    ctx.moveTo(lx, y + 3);
    ctx.lineTo(lx, y + h + 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 230, 180, 0.25)';
  ctx.fillRect(x + 6, y + 2, w - 12, 3);

  ctx.strokeStyle = team.color;
  ctx.lineWidth = 3;
  roundRect(x + 1.5, y + 1.5, w - 3, h + 1, 7);
  ctx.stroke();

  ctx.fillStyle = '#ffd54f';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(x + 18 + i * ((w - 36) / 5), y + h - 6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 中央盾牌
  const ex = x + w / 2, ey = y + h / 2 - 1;
  ctx.fillStyle = team.dark;
  ctx.beginPath();
  ctx.moveTo(ex - 10, ey - 8);
  ctx.lineTo(ex + 10, ey - 8);
  ctx.lineTo(ex + 10, ey + 2);
  ctx.quadraticCurveTo(ex, ey + 12, ex - 10, ey + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.moveTo(ex - 6, ey - 5);
  ctx.lineTo(ex + 6, ey - 5);
  ctx.lineTo(ex + 6, ey + 1);
  ctx.quadraticCurveTo(ex, ey + 8, ex - 6, ey + 1);
  ctx.closePath();
  ctx.fill();

  // 受损裂纹
  if (ch.hp < ch.maxHp * 0.6) {
    ctx.strokeStyle = 'rgba(20, 10, 5, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 40, y + 4);
    ctx.lineTo(x + 52, y + 14);
    ctx.lineTo(x + 44, y + 22);
    ctx.stroke();
  }
  if (ch.hp < ch.maxHp * 0.3) {
    ctx.beginPath();
    ctx.moveTo(x + w - 60, y + 2);
    ctx.lineTo(x + w - 46, y + 12);
    ctx.lineTo(x + w - 56, y + 22);
    ctx.stroke();
  }
}

// ---------- 英雄 ----------
const HERO_LOOKS = {
  knight: { hat: '#cfd8e3', hat2: '#8a97a8', trim: '#ffd54f' },
  bomber: { hat: '#3a3f4a', hat2: '#22262e', trim: '#ff7043' },
  gunner: { hat: '#4f8a4a', hat2: '#2f5b2c', trim: '#8bc34a' },
  lancer: { hat: '#6d4c9a', hat2: '#42286b', trim: '#ba68c8' },
};

function drawHeroHat(id, hx, hy, look, team) {
  ctx.save();
  if (id === 'knight') {
    ctx.fillStyle = look.hat;
    ctx.beginPath();
    ctx.arc(hx, hy - 2, 9, Math.PI, 0);
    ctx.lineTo(hx + 9, hy - 1);
    ctx.lineTo(hx - 9, hy - 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = look.hat2;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = look.hat2;
    ctx.fillRect(hx - 8, hy - 3, 16, 3);
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 11);
    ctx.quadraticCurveTo(hx + 10, hy - 16, hx + 12, hy - 8);
    ctx.quadraticCurveTo(hx + 5, hy - 10, hx, hy - 8);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'bomber') {
    ctx.fillStyle = look.hat;
    ctx.beginPath();
    ctx.arc(hx, hy - 1, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx - 9, hy - 2);
    ctx.lineTo(hx + 9, hy - 2);
    ctx.stroke();
    ctx.strokeStyle = '#d7ccc8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx + 2, hy - 10);
    ctx.quadraticCurveTo(hx + 8, hy - 16, hx + 5, hy - 20);
    ctx.stroke();
    ctx.fillStyle = '#ffb74d';
    ctx.beginPath();
    ctx.arc(hx + 5, hy - 20, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'gunner') {
    ctx.fillStyle = look.hat;
    ctx.beginPath();
    ctx.arc(hx, hy - 2, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = look.hat2;
    ctx.fillRect(hx - 9, hy - 3, 18, 3);
    ctx.beginPath();
    ctx.ellipse(hx + 8, hy - 2, 7, 3, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = look.trim;
    ctx.beginPath();
    ctx.arc(hx, hy - 9, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = look.hat;
    ctx.beginPath();
    ctx.moveTo(hx - 9, hy - 1);
    ctx.lineTo(hx, hy - 17);
    ctx.lineTo(hx + 9, hy - 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = look.hat2;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = look.trim;
    ctx.fillRect(hx - 9, hy - 4, 18, 3);
  }
  ctx.restore();
}

function drawHero(h, team, isActive, ghost) {
  if (!h.alive) return;
  const x = h.x, y = h.y;
  const look = HERO_LOOKS[h.def.id] || HERO_LOOKS.knight;

  if (!h.falling && !ghost) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isActive) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.save();
    ctx.strokeStyle = hexToRgba(team.color, 0.85);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 16, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const ay = y - 54 - Math.abs(Math.sin(time * 4)) * 4;
    ctx.save();
    ctx.globalAlpha = pulse * 0.6 + 0.4;
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.moveTo(x - 6, ay);
    ctx.lineTo(x + 6, ay);
    ctx.lineTo(x, ay + 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 身体
  ctx.fillStyle = team.color;
  roundRect(x - 9, y - 24, 18, 16, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(x - 9, y - 12, 18, 3);
  ctx.fillRect(x - 6, y - 9, 5, 9);
  ctx.fillRect(x + 1, y - 9, 5, 9);

  // 头
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(x, y - 32, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#2b2320';
  ctx.beginPath();
  ctx.arc(x - 3, y - 32, 1.4, 0, Math.PI * 2);
  ctx.arc(x + 3, y - 32, 1.4, 0, Math.PI * 2);
  ctx.fill();

  drawHeroHat(h.def.id, x, y - 32, look, team);

  if (!ghost && h.hp < h.maxHp) {
    const frac = clamp(h.hp / h.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 12, y - 58, 24, 5);
    ctx.fillStyle = frac > 0.5 ? '#7fd67f' : frac > 0.25 ? '#ffd54f' : '#ff6b5e';
    ctx.fillRect(x - 11, y - 57, 22 * frac, 3);
  }
}

// ---------- 整座城堡 ----------
function drawCastleVisual(castle) {
  const team = TEAMS[castle.side];
  if (castle.chassis.hp > 0) drawChassis(castle, team);
  for (const b of castle.blocks) {
    if (b.state !== 'dead') drawBlock(b, team);
  }
  const battle = state && state.screen === 'battle';
  for (const h of castle.heroes) {
    const isActive = battle && state.phase === 'aim' && state.turn === castle.side && state.activeHeroIds[castle.side] === h.id;
    drawHero(h, team, isActive, !!castle.isPreview);
  }
}

// ---------- 炮弹 / 粒子 / 特效 ----------
function drawShots() {
  for (const s of state.shots) {
    if (s.trail && s.trail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      const n = s.trail.length;
      for (let i = 1; i < n; i++) {
        const a = i / n;
        ctx.strokeStyle = `rgba(255, 220, 130, ${a * 0.5})`;
        ctx.lineWidth = 1 + a * 2.2;
        ctx.beginPath();
        ctx.moveTo(s.trail[i - 1].x, s.trail[i - 1].y);
        ctx.lineTo(s.trail[i].x, s.trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.shadowColor = s.color || '#ffd54f';
    ctx.shadowBlur = 14;
    const r = s.r || 6;
    const rg = ctx.createRadialGradient(s.x - r * 0.3, s.y - r * 0.3, 0.5, s.x, s.y, r);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.55, s.color || '#ffe082');
    rg.addColorStop(1, s.color2 || '#f9a825');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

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
      ctx.globalAlpha = Math.max(0, 0.3 * (1 - k));
      ctx.fillStyle = p.color || '#9aa3b2';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.type === 'debris') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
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
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.65 * (1 - k));
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 3 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r * 1.12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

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
    ctx.font = 'bold 21px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

// ---------- 天气 ----------
function initWeather() {
  const w = state.theme.weather;
  state.weather = [];
  if (!w || w === 'none') return;
  const counts = { snow: 70, sand: 60, ember: 46, firefly: 30, leaves: 22 };
  const n = counts[w] || 0;
  for (let i = 0; i < n; i++) {
    state.weather.push({
      x: Math.random() * W,
      y: Math.random() * H,
      s: 0.8 + Math.random() * 1.6,
      vx: 0, vy: 0,
      ph: Math.random() * Math.PI * 2,
    });
  }
}

function updateWeather(dt) {
  const th = state.theme;
  if (!th || !th.weather || th.weather === 'none') return;
  const w = th.weather;
  for (const p of state.weather) {
    if (w === 'snow') {
      p.y += (50 + p.s * 20) * dt;
      p.x += (Math.sin(time * 1.3 + p.ph) * 20 - 10) * dt;
      if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
    } else if (w === 'sand') {
      p.x += (130 + p.s * 70) * dt;
      p.y += (10 + p.s * 8) * dt;
      if (p.x > W + 20) { p.x = -20; p.y = Math.random() * 420; }
    } else if (w === 'ember') {
      p.y -= (35 + p.s * 30) * dt;
      p.x += Math.sin(time * 2 + p.ph) * 20 * dt;
      if (p.y < -5) { p.y = H + 5; p.x = Math.random() * W; }
    } else if (w === 'firefly') {
      p.x += Math.sin(time * 0.7 + p.ph) * 16 * dt;
      p.y += Math.cos(time * 0.5 + p.ph * 1.7) * 12 * dt;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
    } else if (w === 'leaves') {
      p.x += (-40 + Math.sin(time * 1.5 + p.ph) * 30) * dt;
      p.y += (35 + p.s * 12) * dt;
      if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
      if (p.x < -10) p.x = W + 10;
    }
  }
}

function drawWeather() {
  const th = state.theme;
  if (!th || !th.weather || th.weather === 'none') return;
  const w = th.weather;
  if (!state.weather) return;
  ctx.save();
  for (const p of state.weather) {
    if (w === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
    } else if (w === 'sand') {
      ctx.strokeStyle = 'rgba(230, 200, 130, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 14, p.y - 2); ctx.stroke();
    } else if (w === 'ember') {
      ctx.fillStyle = 'rgba(255, 130, 40, 0.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s * 0.9, 0, Math.PI * 2); ctx.fill();
    } else if (w === 'firefly') {
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 2 + p.ph));
      ctx.fillStyle = 'rgba(220, 255, 130, 0.9)';
      ctx.shadowColor = '#d4ff7a';
      ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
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

// ---------- 瞄准 / 预测 / 准星 ----------
function drawPreview() {
  const pts = state.previewPts;
  if (!pts || pts.length < 2) return;
  ctx.save();
  for (let i = 0; i < pts.length; i += 2) {
    const k = i / pts.length;
    ctx.fillStyle = `rgba(255,255,255,${0.85 - k * 0.35})`;
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 2.4 - k * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawReticle() {
  const d = state.drag;
  if (!d || !d.active) return;
  const hero = state.aimHero;
  const muzzle = state.aimMuzzle;
  if (!hero || !muzzle) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(muzzle.x, muzzle.y);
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

  const label = `${state.aimAngle}° · 力度 ${state.aimPower}`;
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

// ---------- 建造界面 ----------
function drawBuildScene() {
  const B = state.build;
  const side = B.side;
  // 对方已建好的城堡（半透明压暗）
  if (B.otherPreview) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    drawCastleVisual(B.otherPreview);
    ctx.restore();
  }
  const ox = CASTLE_X[side], oy = ORIGIN_Y;

  // 网格底
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 28, 0.25)';
  ctx.fillRect(ox, oy, CFG.cols * CELL, CFG.rows * CELL);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  for (let c = 0; c <= CFG.cols; c++) {
    ctx.beginPath();
    ctx.moveTo(ox + c * CELL, oy);
    ctx.lineTo(ox + c * CELL, oy + CFG.rows * CELL);
    ctx.stroke();
  }
  for (let r = 0; r <= CFG.rows; r++) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + r * CELL);
    ctx.lineTo(ox + CFG.cols * CELL, oy + r * CELL);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // 预览城堡（已放置的方块和英雄）
  if (B.preview) drawCastleVisual(B.preview);

  // 悬停格高亮 + 幽灵预览
  const hov = B.hover;
  if (hov && hov.c >= 0 && hov.c < CFG.cols && hov.r >= 0 && hov.r < CFG.rows) {
    const hx = ox + hov.c * CELL, hy = oy + hov.r * CELL;
    const valid = B.hoverValid;
    ctx.save();
    ctx.fillStyle = valid ? 'rgba(129, 199, 132, 0.35)' : 'rgba(229, 115, 115, 0.4)';
    ctx.fillRect(hx, hy, CELL, CELL);
    ctx.strokeStyle = valid ? '#81c784' : '#e57373';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(hx + 1, hy + 1, CELL - 2, CELL - 2);
    if (B.selected && valid) {
      ctx.globalAlpha = 0.7;
      if (B.selected.kind === 'block') {
        drawBlock({ x: hx, y: hy, w: CELL, h: CELL, type: B.selected.id, hp: 1, maxHp: 1, rot: 0 }, TEAMS[side]);
      } else if (B.selected.kind === 'hero') {
        drawHero({ x: hx + CELL / 2, y: hy + CELL - 2, def: HERO_MAP[B.selected.id], hp: 1, maxHp: 1, alive: true, falling: false }, TEAMS[side], false, true);
      }
    }
    ctx.restore();
  }
}

// ---------- 主渲染 ----------
function render() {
  ctx.save();
  if (state.screen === 'battle' && state.shake > 0) {
    const m = Math.min(7, state.shake * 28);
    ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
  }
  drawBackdrop(state.theme);
  if (state.screen === 'build') {
    drawBuildScene();
  } else {
    for (const c of state.castles) drawCastleVisual(c);
    if (state.phase === 'aim' && state.drag) drawPreview();
    drawShots();
    drawParticles();
    drawEffects();
    drawFloaters();
    if (state.phase === 'aim' && state.drag) drawReticle();
  }
  drawWeather();
  ctx.restore();
}
