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

// ---------- 天空 ----------
function drawCloud(x, y, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.beginPath();
  ctx.ellipse(x, y, 42 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 28 * s, y + 6 * s, 26 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSky() {
  const th = state.theme;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sky[0]);
  g.addColorStop(0.55, th.sky[1]);
  g.addColorStop(1, th.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (th.id === 'night') {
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
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = th.id === 'canyon' ? '#ffe2a8' : th.id === 'lava' ? '#ff7043' : '#fff3b0';
    ctx.beginPath();
    ctx.arc(W * 0.5, 92, th.id === 'canyon' ? 48 : 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (th.id !== 'night' && th.id !== 'lava') {
    for (const c of clouds) {
      const span = W + 200;
      const x = ((c.x + time * c.v) % span + span) % span - 100;
      drawCloud(x, c.y, c.s);
    }
  }
}

// ---------- 地形 / 危险区 / 石柱 ----------
function drawTerrain() {
  const th = state.theme;
  const g = ctx.createLinearGradient(0, 300, 0, H);
  g.addColorStop(0, th.ground[0]);
  g.addColorStop(1, th.ground[1]);
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, terrain[0]);
  for (let x = 1; x < W; x++) ctx.lineTo(x, terrain[x]);
  ctx.lineTo(W - 1, H);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, terrain[0]);
  for (let x = 1; x < W; x++) ctx.lineTo(x, terrain[x]);
  ctx.strokeStyle = th.grass;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = th.grassDark;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawHazardSegment(x0, x1, yLine) {
  const th = state.theme;
  if (th.water) {
    const g = ctx.createLinearGradient(0, yLine, 0, H);
    g.addColorStop(0, 'rgba(70, 170, 230, 0.85)');
    g.addColorStop(1, 'rgba(20, 80, 150, 0.95)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0, H);
    for (let x = x0; x <= x1; x++) {
      ctx.lineTo(x, yLine + Math.sin(time * 3 + x * 0.08) * 2.5);
    }
    ctx.lineTo(x1, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = x0; x <= x1; x++) {
      const y = yLine + Math.sin(time * 3 + x * 0.08) * 2.5;
      if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (th.lava) {
    const g = ctx.createLinearGradient(0, yLine, 0, H);
    g.addColorStop(0, '#ffb347');
    g.addColorStop(0.4, '#ff5722');
    g.addColorStop(1, '#b71c1c');
    ctx.fillStyle = g;
    ctx.fillRect(x0, yLine, x1 - x0 + 1, H - yLine);
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = x0; x <= x1; x++) {
      const y = yLine + Math.sin(time * 2 + x * 0.1) * 1.5;
      if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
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
    const g = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
    g.addColorStop(0, '#9a958c');
    g.addColorStop(0.5, '#c9c3b6');
    g.addColorStop(1, '#7d786f');
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#b5af9f';
    ctx.fillRect(r.x - 5, r.y, r.w + 10, 12);
    ctx.fillStyle = 'rgba(90, 150, 80, 0.7)';
    ctx.fillRect(r.x - 5, r.y, r.w + 10, 5);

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
      ctx.fillStyle = '#bdb7a8';
      ctx.fillRect(r.x - 3, r.y - 13, (r.w + 6) * pct, 3);
    }
  }
}

// ---------- 城堡 ----------
function drawCastle(c) {
  const r = castleRect(c);
  const color = c.color;
  const dark = c.dark;
  const dir = c.facing;

  // 地面阴影
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.baseY + 2, CFG.castleW * 0.55, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 护盾光环
  if (c.shieldTurns > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(c.x, c.baseY - CFG.castleH / 2, CFG.castleW * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 主体
  const bg = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  bg.addColorStop(0, '#e8dfcf');
  bg.addColorStop(1, '#bfb29c');
  ctx.fillStyle = bg;
  ctx.fillRect(r.x, r.y + 16, r.w, r.h - 16);

  // 城垛
  ctx.fillStyle = '#e8dfcf';
  const merlonW = 14, gap = 10;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(r.x + i * (merlonW + gap), r.y, merlonW, 18);
  }
  ctx.fillRect(r.x, r.y + 14, r.w, 6);

  // 城门
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(c.x - 16, c.baseY);
  ctx.lineTo(c.x - 16, c.baseY - 24);
  ctx.arc(c.x, c.baseY - 24, 16, Math.PI, 0);
  ctx.lineTo(c.x + 16, c.baseY);
  ctx.closePath();
  ctx.fill();

  // 核心
  const pulse = 0.7 + 0.3 * Math.sin(time * 4);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(c.x, c.baseY - 22, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 旗帜（外侧）
  const poleX = c.x - dir * 30;
  ctx.strokeStyle = '#5b4636';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(poleX, r.y + 14);
  ctx.lineTo(poleX, r.y - 22);
  ctx.stroke();
  const wave = Math.sin(time * 5) * 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(poleX, r.y - 22);
  ctx.quadraticCurveTo(poleX - dir * 16, r.y - 20 + wave, poleX - dir * 34, r.y - 12);
  ctx.quadraticCurveTo(poleX - dir * 16, r.y - 6 + wave, poleX, r.y - 4);
  ctx.closePath();
  ctx.fill();

  // 大炮
  const pivot = cannonPivot(c);
  const rad = c.angle * Math.PI / 180;
  const ex = pivot.x + dir * Math.cos(rad) * 34;
  const ey = pivot.y - Math.sin(rad) * 34;
  ctx.fillStyle = '#3b4252';
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2b313e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = '#6b768b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // 城堡上方小血条
  const bw = 76, bh = 7, bx = c.x - bw / 2, by = r.y - 44;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(bx - 2, by - 2, bw + 4, bh + 4, 4);
  ctx.fill();
  const pct = clamp(c.hp / CFG.hpMax, 0, 1);
  if (pct > 0) {
    ctx.fillStyle = color;
    roundRect(bx, by, Math.max(4, bw * pct), bh, 3);
    ctx.fill();
  }

  // 被急冻标记
  if (c.frozenNext) {
    ctx.save();
    ctx.font = 'bold 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b3e5fc';
    ctx.fillText('❄', c.x + 32, r.y - 28);
    ctx.restore();
  }
}

// ---------- 瞄准 / 预测 / 炮弹 ----------
function drawAim(p) {
  const pivot = cannonPivot(p);
  const rad = p.angle * Math.PI / 180;
  const dir = p.facing;
  const len = 75 + p.power * 0.65;
  const sx = pivot.x + dir * Math.cos(rad) * 36;
  const sy = pivot.y - Math.sin(rad) * 36;
  const ex = pivot.x + dir * Math.cos(rad) * len;
  const ey = pivot.y - Math.sin(rad) * len;

  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);

  const a = Math.atan2(ey - pivot.y, ex - pivot.x);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - 12 * Math.cos(a - 0.5), ey - 12 * Math.sin(a - 0.5));
  ctx.lineTo(ex - 12 * Math.cos(a + 0.5), ey - 12 * Math.sin(a + 0.5));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPreview() {
  const pts = state.trajectoryPreview;
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < pts.length; i += 2) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrailPoints(trail) {
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const n = trail.length;
  for (let i = 1; i < n; i++) {
    const a = i / n;
    ctx.strokeStyle = `rgba(255, 210, 80, ${a * 0.7})`;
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
    ctx.shadowColor = '#ffcf40';
    ctx.shadowBlur = 12;
    ctx.fillStyle = s.mult >= 2 ? '#ff5252' : '#ffd54f';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.mult >= 2 ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------- 特效 / 飘字 / 天气 / 结算 ----------
function drawEffects() {
  for (const e of state.effects) {
    const k = clamp(e.age / e.life, 0, 1);
    const r = e.r + (e.max - e.r) * k;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - k);
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
    g.addColorStop(0, '#fff7cc');
    g.addColorStop(0.4, '#ffb347');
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
    ctx.font = 'bold 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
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
  drawSky();
  drawTerrain();
  drawHazards();
  drawPillars();
  for (const c of state.players) drawCastle(c);
  if (state.phase === 'aim') drawAim(curPlayer());
  drawPreview();
  drawTrailsAndShots();
  drawEffects();
  drawFloaters();
  drawWeather();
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
