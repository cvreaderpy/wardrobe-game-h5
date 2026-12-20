'use strict';

// ---------- 程序化生成全部美术素材（无外部图片） ----------
function makeTex(scene, key, w, h, draw, scale) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.context;
  ctx.save();
  if (scale && scale !== 1) ctx.scale(scale, scale);
  ctx.clearRect(0, 0, w / (scale || 1), h / (scale || 1));
  draw(ctx, w / (scale || 1), h / (scale || 1));
  ctx.restore();
  tex.refresh();
}

function rrPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function rrFill(ctx, x, y, w, h, r, fill, stroke, lw) {
  rrPath(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

function circleFill(ctx, cx, cy, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

function ellFill(ctx, cx, cy, rx, ry, fill, stroke, lw, rot) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
}

// ---------- 方块 ----------
function drawStoneTex(ctx) {
  rrPath(ctx, 3, 3, 66, 66, 10);
  const g = ctx.createLinearGradient(0, 3, 0, 69);
  g.addColorStop(0, '#f7efdd');
  g.addColorStop(0.5, '#e2d7bf');
  g.addColorStop(1, '#b8aa8e');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rrPath(ctx, 3, 3, 66, 66, 10);
  ctx.clip();
  const rows = [[3, 25], [25, 47], [47, 69]];
  rows.forEach(([y0, y1], ri) => {
    ctx.strokeStyle = 'rgba(104, 82, 56, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, y1);
    ctx.lineTo(72, y1);
    ctx.stroke();
    const off = ri % 2 ? 17 : 0;
    for (let x = 4 + off; x < 70; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, y0 + 1);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, y0 + 3);
    ctx.lineTo(68, y0 + 3);
    ctx.stroke();
  });
  const sg = ctx.createLinearGradient(0, 30, 0, 72);
  sg.addColorStop(0, 'rgba(0,0,0,0)');
  sg.addColorStop(1, 'rgba(40,28,16,0.28)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, 72, 72);
  for (let i = 0; i < 46; i++) {
    const x = (Math.sin(i * 12.7) * 0.5 + 0.5) * 72;
    const y = (Math.sin(i * 7.3 + 1.7) * 0.5 + 0.5) * 72;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(60,40,20,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(10, 6.5);
  ctx.lineTo(58, 6.5);
  ctx.stroke();
  ctx.restore();
  rrPath(ctx, 3, 3, 66, 66, 10);
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 4;
  ctx.stroke();
  rrPath(ctx, 5.8, 5.8, 60.4, 60.4, 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawWoodTex(ctx) {
  rrPath(ctx, 3, 3, 66, 66, 8);
  const g = ctx.createLinearGradient(0, 0, 72, 72);
  g.addColorStop(0, '#dba368');
  g.addColorStop(0.5, '#b47a45');
  g.addColorStop(1, '#8a5a30');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rrPath(ctx, 3, 3, 66, 66, 8);
  ctx.clip();
  const pw = 66 / 4;
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * pw;
    ctx.fillStyle = i % 2 ? 'rgba(255,220,160,0.10)' : 'rgba(60,30,10,0.08)';
    ctx.fillRect(x, 3, pw, 66);
    ctx.strokeStyle = 'rgba(70, 40, 16, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x, 68);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(70, 40, 16, 0.25)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(x + pw * 0.3, 10 + k * 26);
      ctx.quadraticCurveTo(x + pw * 0.6, 22 + k * 26, x + pw * 0.35, 34 + k * 26);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  const beam = (x1, y1, x2, y2, w) => {
    ctx.strokeStyle = '#4a2c12';
    ctx.lineWidth = w + 5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#c98f57';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,230,180,0.35)';
    ctx.lineWidth = w * 0.35;
    ctx.beginPath();
    ctx.moveTo(x1 - 2, y1 - 2);
    ctx.lineTo(x2 - 2, y2 - 2);
    ctx.stroke();
  };
  beam(12, 12, 60, 60, 9);
  beam(60, 12, 12, 60, 9);
  for (const [nx, ny] of [[14, 14], [58, 14], [14, 58], [58, 58]]) {
    circleFill(ctx, nx, ny, 3, '#2f2418');
    circleFill(ctx, nx - 1, ny - 1, 1.2, 'rgba(255,255,255,0.45)');
  }
  ctx.restore();
  rrPath(ctx, 3, 3, 66, 66, 8);
  ctx.strokeStyle = '#341d0c';
  ctx.lineWidth = 4;
  ctx.stroke();
  rrPath(ctx, 5.8, 5.8, 60.4, 60.4, 6);
  ctx.strokeStyle = 'rgba(255,230,180,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawRoofTex(ctx, pal) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(6, 64);
    ctx.quadraticCurveTo(22, 58, 36, 8);
    ctx.quadraticCurveTo(50, 58, 66, 64);
    ctx.closePath();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  path();
  ctx.fillStyle = pal.main;
  ctx.fill();
  ctx.restore();
  path();
  const g = ctx.createLinearGradient(8, 0, 64, 64);
  g.addColorStop(0, pal.light);
  g.addColorStop(0.55, pal.main);
  g.addColorStop(1, pal.dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  for (let row = 0; row < 5; row++) {
    const y = 18 + row * 11;
    for (let x = 10 + (row % 2 ? 0 : 7); x < 70; x += 14) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(x, y, 7, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, 7, Math.PI, 0);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(27, 48);
  ctx.lineTo(35, 16);
  ctx.stroke();
  ctx.restore();
  rrFill(ctx, 4, 60, 64, 9, 4, '#3a2a14');
  const eg = ctx.createLinearGradient(0, 60, 0, 69);
  eg.addColorStop(0, '#ffe082');
  eg.addColorStop(1, '#e6a817');
  rrFill(ctx, 6, 61, 60, 5.5, 3, eg);
  circleFill(ctx, 36, 9, 6.5, '#3a2a14');
  const bg = ctx.createRadialGradient(34, 7, 1, 36, 9, 5);
  bg.addColorStop(0, '#fff3c4');
  bg.addColorStop(1, '#f0a500');
  circleFill(ctx, 36, 9, 4.8, bg);
  path();
  ctx.strokeStyle = '#2a1a10';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// ---------- 英雄 ----------
function drawHeroTex(ctx, teamIdx, id) {
  const team = TEAMS[teamIdx];
  const O = '#241a12';
  const skin = '#ffd9b3';
  const skinDark = '#e8b88c';

  // 脚下阴影
  ellFill(ctx, 36, 87, 16, 4, 'rgba(0,0,0,0.28)');

  // 靴子
  rrFill(ctx, 22, 76, 12, 10, 4, '#4a3524', O, 2.5);
  rrFill(ctx, 38, 76, 12, 10, 4, '#4a3524', O, 2.5);
  // 裤子
  rrFill(ctx, 24, 62, 10, 16, 3, '#6b4a2f', O, 2.5);
  rrFill(ctx, 38, 62, 10, 16, 3, '#6b4a2f', O, 2.5);

  // 披风/后摆
  if (id === 'knight' || id === 'lancer') {
    ctx.beginPath();
    ctx.moveTo(20, 44);
    ctx.quadraticCurveTo(10, 58, 14, 74);
    ctx.lineTo(26, 68);
    ctx.closePath();
    ctx.fillStyle = team.colorHex;
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // 身体外衣
  const bg = ctx.createLinearGradient(0, 40, 0, 68);
  bg.addColorStop(0, team.colorHex);
  bg.addColorStop(1, team.darkHex);
  rrFill(ctx, 20, 42, 32, 26, 9, bg, O, 3);
  // 胸口高光
  ellFill(ctx, 30, 48, 6, 4, 'rgba(255,255,255,0.28)');
  // 腰带
  rrFill(ctx, 20, 60, 32, 5, 2, '#3d2a18', O, 1.5);
  rrFill(ctx, 32, 59, 8, 7, 2, '#ffd54f', O, 1.5);

  // 手臂
  rrFill(ctx, 12, 45, 10, 16, 5, team.colorHex, O, 2.5);
  rrFill(ctx, 50, 45, 10, 16, 5, team.colorHex, O, 2.5);
  circleFill(ctx, 17, 63, 5, skin, O, 2);
  circleFill(ctx, 55, 63, 5, skin, O, 2);

  // 头
  circleFill(ctx, 36, 30, 15, skin, O, 3);
  // 腮红
  ellFill(ctx, 27, 34, 3.5, 2.2, 'rgba(255,120,100,0.35)');
  ellFill(ctx, 45, 34, 3.5, 2.2, 'rgba(255,120,100,0.35)');
  // 眼睛
  for (const ex of [30, 42]) {
    ellFill(ctx, ex, 30, 4, 4.8, '#ffffff', O, 2);
    circleFill(ctx, ex + 0.6, 31, 2.2, '#2b2320');
    circleFill(ctx, ex - 0.4, 29.6, 0.9, '#ffffff');
  }
  // 眉毛
  ctx.strokeStyle = O;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(26, 23.5);
  ctx.lineTo(33, 24.5);
  ctx.moveTo(46, 23.5);
  ctx.lineTo(39, 24.5);
  ctx.stroke();

  // 头饰与武器
  if (id === 'knight') {
    // 骑士头盔
    ctx.beginPath();
    ctx.arc(36, 27, 16, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath();
    const hg = ctx.createLinearGradient(20, 10, 52, 30);
    hg.addColorStop(0, '#eef3f9');
    hg.addColorStop(0.5, '#b7c4d6');
    hg.addColorStop(1, '#7d8ca3');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 3;
    ctx.stroke();
    // 面甲线
    rrFill(ctx, 21, 20, 30, 4.5, 2, '#8a97a8', O, 2);
    // 羽饰
    ctx.beginPath();
    ctx.moveTo(36, 11);
    ctx.quadraticCurveTo(52, 4, 58, 14);
    ctx.quadraticCurveTo(48, 12, 42, 17);
    ctx.closePath();
    ctx.fillStyle = team.colorHex;
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // 盾牌
    ctx.save();
    ctx.translate(58, 58);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(10, -8);
    ctx.lineTo(10, 3);
    ctx.quadraticCurveTo(0, 13, -10, 3);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    const sg = ctx.createLinearGradient(-10, -10, 10, 10);
    sg.addColorStop(0, '#ffe082');
    sg.addColorStop(1, '#c98a12');
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    circleFill(ctx, 0, 0, 3.5, team.darkHex, O, 1.5);
    ctx.restore();
  } else if (id === 'bomber') {
    // 飞行员帽 + 护目镜
    ctx.beginPath();
    ctx.arc(36, 26, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#3a3f4a';
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 3;
    ctx.stroke();
    rrFill(ctx, 20, 22, 32, 4, 2, '#5b6472', O, 2);
    for (const gx of [29, 43]) {
      circleFill(ctx, gx, 21, 5.5, '#8fd4ff', O, 2.5);
      circleFill(ctx, gx - 1.5, 19.5, 1.6, 'rgba(255,255,255,0.8)');
    }
    // 斜挎弹带
    ctx.strokeStyle = '#5a3b1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(23, 45);
    ctx.lineTo(48, 64);
    ctx.stroke();
    ctx.strokeStyle = O;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(23, 42.5);
    ctx.lineTo(48, 61.5);
    ctx.moveTo(23, 47.5);
    ctx.lineTo(48, 66.5);
    ctx.stroke();
    // 手持炸弹
    circleFill(ctx, 57, 66, 9, '#2c2f36', O, 2.5);
    ellFill(ctx, 54, 63, 3, 2, 'rgba(255,255,255,0.35)', null, 0, -0.6);
    ctx.strokeStyle = '#d7ccc8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(59, 59);
    ctx.quadraticCurveTo(64, 53, 61, 49);
    ctx.stroke();
    circleFill(ctx, 61, 48, 2.6, '#ffb74d');
    circleFill(ctx, 61, 48, 1.2, '#fff3c4');
  } else if (id === 'gunner') {
    // 绿色猎帽 + 羽毛
    ctx.beginPath();
    ctx.arc(36, 25, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#5a9a52';
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 3;
    ctx.stroke();
    rrFill(ctx, 20, 21, 32, 4, 2, '#3b7035', O, 2);
    // 帽檐
    ctx.beginPath();
    ctx.ellipse(56, 22, 11, 4, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#4a8342';
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // 羽毛
    ctx.beginPath();
    ctx.moveTo(30, 11);
    ctx.quadraticCurveTo(22, 0, 14, 4);
    ctx.quadraticCurveTo(22, 8, 27, 15);
    ctx.closePath();
    ctx.fillStyle = '#ffd54f';
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 2;
    ctx.stroke();
    // 围巾
    rrFill(ctx, 22, 40, 28, 6, 3, '#e65c4f', O, 2);
    // 散弹枪
    ctx.save();
    ctx.translate(40, 56);
    ctx.rotate(-0.25);
    rrFill(ctx, -4, -4, 30, 7, 3, '#7b5530', O, 2.5);
    rrFill(ctx, 18, -5, 22, 8, 3, '#9aa6ba', O, 2.5);
    rrFill(ctx, 36, -7, 7, 12, 3, '#6b768b', O, 2);
    ctx.restore();
  } else {
    // 钻地手：紫尖帽 + 护目镜
    ctx.beginPath();
    ctx.moveTo(19, 22);
    ctx.lineTo(36, 0);
    ctx.lineTo(53, 22);
    ctx.closePath();
    const hg = ctx.createLinearGradient(19, 0, 53, 22);
    hg.addColorStop(0, '#b388e8');
    hg.addColorStop(1, '#5a3a94');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    rrFill(ctx, 19, 18, 34, 5, 2, '#ffd54f', O, 2);
    // 护目镜
    for (const gx of [29, 43]) circleFill(ctx, gx, 30, 0, null);
    // 钻头长矛
    ctx.save();
    ctx.translate(22, 62);
    ctx.rotate(-0.72);
    rrFill(ctx, -2, -3, 34, 6, 2, '#6b4a2f', O, 2.5);
    // 钻头
    ctx.beginPath();
    ctx.moveTo(32, -8);
    ctx.lineTo(50, 0);
    ctx.lineTo(32, 8);
    ctx.closePath();
    const dg = ctx.createLinearGradient(32, -8, 50, 8);
    dg.addColorStop(0, '#e8eef8');
    dg.addColorStop(1, '#7e8aa2');
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = O;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(35 + i * 5, -5 + i * 2);
      ctx.lineTo(38 + i * 5, 3);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ---------- 底座 ----------
function drawChassisTex(ctx, teamIdx) {
  const team = TEAMS[teamIdx];
  const O = '#1c130c';
  // 履带组（左右）
  const track = (gx) => {
    rrFill(ctx, gx, 62, 108, 36, 16, '#1d2129', O, 4);
    // 履带齿
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const tx = gx + 8 + i * 11.5;
      ctx.beginPath();
      ctx.moveTo(tx, 64);
      ctx.lineTo(tx, 96);
      ctx.stroke();
    }
    for (const wx of [gx + 28, gx + 80]) {
      const wy = 80;
      circleFill(ctx, wx, wy, 17, '#3a4252', O, 3.5);
      const rg = ctx.createRadialGradient(wx - 5, wy - 5, 2, wx, wy, 15);
      rg.addColorStop(0, '#aab4c8');
      rg.addColorStop(1, '#5b6476');
      circleFill(ctx, wx, wy, 10, rg, O, 2);
      circleFill(ctx, wx, wy, 3.6, '#2c3342', O, 1.5);
      ctx.strokeStyle = 'rgba(20,24,32,0.65)';
      ctx.lineWidth = 2.5;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(wx + Math.cos(a) * 4, wy + Math.sin(a) * 4);
        ctx.lineTo(wx + Math.cos(a) * 9, wy + Math.sin(a) * 9);
        ctx.stroke();
      }
    }
  };
  track(14);
  track(438);

  // 底盘主体
  rrPath(ctx, 6, 8, 548, 62, 14);
  const g = ctx.createLinearGradient(0, 8, 0, 70);
  g.addColorStop(0, '#a97643');
  g.addColorStop(0.45, '#7d5229');
  g.addColorStop(1, '#4a2e15');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rrPath(ctx, 6, 8, 548, 62, 14);
  ctx.clip();
  // 木板纹
  ctx.strokeStyle = 'rgba(40, 22, 8, 0.45)';
  ctx.lineWidth = 2.5;
  for (let i = 1; i < 10; i++) {
    const lx = 6 + (548 * i) / 10;
    ctx.beginPath();
    ctx.moveTo(lx, 10);
    ctx.lineTo(lx, 68);
    ctx.stroke();
  }
  // 顶部高光与底部暗部
  ctx.fillStyle = 'rgba(255, 232, 190, 0.3)';
  ctx.fillRect(10, 10, 540, 7);
  const sg = ctx.createLinearGradient(0, 44, 0, 72);
  sg.addColorStop(0, 'rgba(0,0,0,0)');
  sg.addColorStop(1, 'rgba(15, 8, 2, 0.45)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, 560, 72);
  ctx.restore();
  // 团队色金属镶边
  rrPath(ctx, 11, 13, 538, 52, 10);
  ctx.strokeStyle = team.colorHex;
  ctx.lineWidth = 5;
  ctx.stroke();
  rrPath(ctx, 11, 13, 538, 52, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 铆钉
  for (let i = 0; i < 10; i++) {
    const rx = 32 + i * 54;
    circleFill(ctx, rx, 58, 4, '#ffd54f', O, 1.5);
    circleFill(ctx, rx - 1, 57, 1.4, 'rgba(255,255,255,0.75)');
  }
  // 中央盾牌徽记
  ctx.save();
  ctx.translate(280, 38);
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(24, -20);
  ctx.lineTo(24, 4);
  ctx.quadraticCurveTo(0, 28, -24, 4);
  ctx.lineTo(-24, -20);
  ctx.closePath();
  const eg = ctx.createLinearGradient(-24, -24, 24, 24);
  eg.addColorStop(0, team.colorHex);
  eg.addColorStop(1, team.darkHex);
  ctx.fillStyle = eg;
  ctx.fill();
  ctx.strokeStyle = O;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // 徽记里的城堡塔
  ctx.fillStyle = '#fff7e0';
  ctx.fillRect(-8, -8, 16, 16);
  ctx.fillRect(-12, -14, 6, 8);
  ctx.fillRect(-3, -14, 6, 8);
  ctx.fillRect(6, -14, 6, 8);
  ctx.fillStyle = team.darkHex;
  ctx.fillRect(-3, 0, 6, 8);
  ctx.restore();
  // 主体外描边
  rrPath(ctx, 6, 8, 548, 62, 14);
  ctx.strokeStyle = O;
  ctx.lineWidth = 4;
  ctx.stroke();
}

// ---------- 炮弹 ----------
function drawBallTex(ctx, r, colA, colB, colC) {
  const s = r * 2;
  const c = s / 2;
  const g = ctx.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.15, c, c, r);
  g.addColorStop(0, colA);
  g.addColorStop(0.55, colB);
  g.addColorStop(1, colC);
  circleFill(ctx, c, c, r - 3, g, '#1a1a1f', 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(c, c, r * 0.62, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
}

function drawBombTex(ctx, w, h) {
  const c = w / 2;
  const r = 24;
  const g = ctx.createRadialGradient(c - 8, c - 8, 3, c, c, r);
  g.addColorStop(0, '#6b7280');
  g.addColorStop(0.5, '#2c2f36');
  g.addColorStop(1, '#101216');
  circleFill(ctx, c, c + 4, r, g, '#0a0c10', 4);
  // 高光
  ellFill(ctx, c - 9, c - 4, 7, 4, 'rgba(255,255,255,0.4)', null, 0, -0.6);
  // 引信座
  rrFill(ctx, c - 8, c - r - 4, 16, 12, 4, '#5b6472', '#0a0c10', 3);
  // 引信
  ctx.strokeStyle = '#e0c9a0';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(c, c - r - 4);
  ctx.quadraticCurveTo(c + 10, c - r - 14, c + 4, c - r - 20);
  ctx.stroke();
  circleFill(ctx, c + 4, c - r - 20, 5, 'rgba(255,150,40,0.55)');
  circleFill(ctx, c + 4, c - r - 20, 2.8, '#fff3c4');
}

function drawDrillShotTex(ctx, w, h) {
  const cy = h / 2;
  // 弹体
  rrFill(ctx, 8, cy - 9, 56, 18, 9, '#7c5cb8', '#1a1228', 3.5);
  rrFill(ctx, 14, cy - 6, 40, 5, 3, 'rgba(255,255,255,0.35)');
  // 尾翼
  ctx.beginPath();
  ctx.moveTo(8, cy - 4);
  ctx.lineTo(0, cy - 12);
  ctx.lineTo(8, cy);
  ctx.lineTo(0, cy + 12);
  ctx.lineTo(8, cy + 4);
  ctx.closePath();
  ctx.fillStyle = '#4a3576';
  ctx.fill();
  ctx.strokeStyle = '#1a1228';
  ctx.lineWidth = 3;
  ctx.stroke();
  // 钻头
  ctx.beginPath();
  ctx.moveTo(62, cy - 11);
  ctx.lineTo(92, cy);
  ctx.lineTo(62, cy + 11);
  ctx.closePath();
  const g = ctx.createLinearGradient(62, cy - 11, 92, cy + 11);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#b9c3d6');
  g.addColorStop(1, '#6b768b');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#1a1228';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(67 + i * 5, cy - 7 + i * 3);
    ctx.lineTo(72 + i * 5, cy + 3);
    ctx.stroke();
  }
}

// ---------- 粒子 / 杂项 ----------
function drawGlowTex(ctx, w, h, r, g, b) {
  const c = w / 2;
  const gr = ctx.createRadialGradient(c, c, 0, c, c, c);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.35, `rgba(${r},${g},${b},0.55)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, w, h);
}

function drawRingTex(ctx) {
  const c = 128;
  ctx.strokeStyle = 'rgba(255,240,190,0.95)';
  ctx.lineWidth = 10;
  ctx.shadowColor = 'rgba(255,200,90,0.9)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(c, c, 96, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStarTex(ctx) {
  const c = 20;
  ctx.translate(c, c);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.22) * 6, Math.sin(a - 0.22) * 6);
    ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.lineTo(Math.cos(a + 0.22) * 6, Math.sin(a + 0.22) * 6);
    ctx.closePath();
  }
  ctx.fill();
  circleFill(ctx, 0, 0, 5, '#fff8d6');
}

function drawDebrisTex(ctx, kind) {
  let fill = '#cfc5ae';
  let stroke = '#3a2a1a';
  let dark = '#9c907a';
  if (kind === 'wood') { fill = '#c98f57'; stroke = '#3a2010'; dark = '#8a5a30'; }
  if (kind === 'roof_blue') { fill = '#5aaee6'; stroke = '#15354f'; dark = '#256a9d'; }
  if (kind === 'roof_red') { fill = '#e06a60'; stroke = '#4f1512'; dark = '#9d322c'; }
  ctx.beginPath();
  ctx.moveTo(4, 7);
  ctx.lineTo(17, 3);
  ctx.lineTo(22, 12);
  ctx.lineTo(15, 21);
  ctx.lineTo(5, 18);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(15, 12);
  ctx.lineTo(22, 12);
  ctx.lineTo(15, 21);
  ctx.closePath();
  ctx.fill();
}

// ---------- 主题背景画 ----------
function drawBackgroundTex(ctx, themeId) {
  const P = BG_PALETTES[themeId] || BG_PALETTES.jungle;
  const W = 960, H = 540;
  // 天空
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, P.sky[0]);
  sky.addColorStop(0.55, P.sky[1]);
  sky.addColorStop(1, P.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // 星星（夜）
  if (P.stars) {
    for (let i = 0; i < 90; i++) {
      const x = hash2(i * 3.1) * W;
      const y = hash2(i * 7.7 + 2) * 300;
      const r = 0.6 + hash2(i * 1.9) * 1.6;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + hash2(i * 5.3) * 0.5})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 天体
  const sx = P.sunX || 480, sy = P.sunY || 96;
  const glow = ctx.createRadialGradient(sx, sy, 6, sx, sy, 170);
  glow.addColorStop(0, P.glowA);
  glow.addColorStop(0.35, P.glowB);
  glow.addColorStop(1, P.glowC);
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 180, sy - 180, 360, 360);
  circleFill(ctx, sx, sy, P.sunR || 42, P.sunColor);

  // 云
  if (P.clouds) {
    for (let i = 0; i < 5; i++) {
      const cx = 80 + hash2(i * 9.1) * (W - 160);
      const cy = 50 + hash2(i * 4.7 + 1) * 130;
      const s = 0.7 + hash2(i * 2.3) * 0.7;
      drawCloudBlob(ctx, cx, cy, s, P.cloudColor || 'rgba(255,255,255,0.8)');
    }
  }

  // 主题远景
  drawThemeScenery(ctx, themeId, P);

  // 地面
  drawGroundArt(ctx, P);
}

function hash2(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawCloudBlob(ctx, x, y, s, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 36 * s, y + 8 * s, 28 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 38 * s, y + 8 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 6 * s, y - 11 * s, 26 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawThemeScenery(ctx, id, P) {
  const W = 960;
  if (id === 'volcano') {
    // 远处火山
    const drawVolcano = (cx, base, w, h, glow) => {
      ctx.beginPath();
      ctx.moveTo(cx - w, base);
      ctx.quadraticCurveTo(cx - w * 0.35, base - h * 0.75, cx - w * 0.12, base - h);
      ctx.lineTo(cx + w * 0.12, base - h);
      ctx.quadraticCurveTo(cx + w * 0.35, base - h * 0.75, cx + w, base);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, base - h, 0, base);
      g.addColorStop(0, '#4a2220');
      g.addColorStop(1, '#1e1114');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#140b0c';
      ctx.lineWidth = 5;
      ctx.stroke();
      // 火山口发光
      const cg = ctx.createRadialGradient(cx, base - h, 2, cx, base - h, 90);
      cg.addColorStop(0, 'rgba(255,200,80,0.95)');
      cg.addColorStop(0.4, 'rgba(255,120,40,0.7)');
      cg.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, base - h, 80, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      // 熔岩流
      ctx.strokeStyle = 'rgba(255,130,40,0.9)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 10, base - h + 8);
      ctx.quadraticCurveTo(cx - 40, base - h * 0.5, cx - 20, base);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,120,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 10, base - h + 8);
      ctx.quadraticCurveTo(cx - 40, base - h * 0.5, cx - 20, base);
      ctx.stroke();
      // 烟柱
      for (let i = 0; i < 5; i++) {
        const px = cx + Math.sin(i * 1.3) * 26 * (i * 0.5 + 0.4);
        const py = base - h - 30 - i * 34;
        ctx.fillStyle = `rgba(90, 70, 70, ${0.4 - i * 0.06})`;
        ctx.beginPath();
        ctx.arc(px, py, 20 + i * 8, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawVolcano(690, 430, 260, 240, true);
    drawVolcano(180, 440, 190, 150, false);
    // 远山
    ctx.fillStyle = '#3a1c1c';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= W; x += 12) {
      const y = 380 + Math.sin(x * 0.006 + 2.1) * 26 + Math.sin(x * 0.014) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, 470);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'jungle') {
    // 远山
    ctx.fillStyle = '#5d9b8a';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= W; x += 10) {
      const y = 330 + Math.sin(x * 0.004 + 0.7) * 34 + Math.sin(x * 0.011) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, 470);
    ctx.closePath();
    ctx.fill();
    // 悬崖瀑布
    ctx.fillStyle = '#3f6f5c';
    ctx.beginPath();
    ctx.moveTo(120, 470);
    ctx.lineTo(120, 250);
    ctx.lineTo(260, 220);
    ctx.lineTo(420, 260);
    ctx.lineTo(420, 470);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#26443a';
    ctx.lineWidth = 4;
    ctx.stroke();
    // 瀑布
    const wf = ctx.createLinearGradient(0, 260, 0, 470);
    wf.addColorStop(0, 'rgba(180, 235, 255, 0.95)');
    wf.addColorStop(1, 'rgba(90, 180, 230, 0.75)');
    ctx.fillStyle = wf;
    ctx.fillRect(250, 232, 42, 200);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(256 + i * 8, 240, 3, 150 + (i % 2) * 30);
    }
    // 瀑布水雾
    const mist = ctx.createRadialGradient(270, 440, 10, 270, 440, 90);
    mist.addColorStop(0, 'rgba(220, 245, 255, 0.6)');
    mist.addColorStop(1, 'rgba(220, 245, 255, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(170, 360, 200, 140);
    // 棕榈树
    const palm = (px, py, h) => {
      ctx.strokeStyle = '#5b3b20';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 14, py - h * 0.5, px - 6, py - h);
      ctx.stroke();
      ctx.strokeStyle = '#3f8a4a';
      ctx.lineWidth = 10;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (Math.PI * i) / 6;
        ctx.beginPath();
        ctx.moveTo(px - 6, py - h);
        ctx.quadraticCurveTo(
          px - 6 + Math.cos(a) * 60, py - h + Math.sin(a) * 34 - 18,
          px - 6 + Math.cos(a) * 86, py - h + Math.sin(a) * 58
        );
        ctx.stroke();
      }
    };
    palm(760, 470, 150);
    palm(850, 470, 120);
    palm(90, 470, 110);
    // 中景绿丘
    ctx.fillStyle = '#4f9a68';
    ctx.beginPath();
    ctx.moveTo(0, 472);
    for (let x = 0; x <= W; x += 12) {
      const y = 400 + Math.sin(x * 0.007 + 4) * 20;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, 472);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'desert') {
    // 金字塔
    const pyr = (px, base, w, h) => {
      ctx.beginPath();
      ctx.moveTo(px - w, base);
      ctx.lineTo(px, base - h);
      ctx.lineTo(px + w, base);
      ctx.closePath();
      const g = ctx.createLinearGradient(px - w, base - h, px + w, base);
      g.addColorStop(0, '#f0c987');
      g.addColorStop(0.55, '#cf9a52');
      g.addColorStop(1, '#8f5f2c');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#5c3a18';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(px - w * (i / 5), base - h * (i / 5));
        ctx.lineTo(px + w * (i / 5), base - h * (i / 5));
        ctx.stroke();
      }
    };
    pyr(250, 430, 150, 180);
    pyr(690, 430, 190, 230);
    // 沙丘
    ctx.fillStyle = '#dcb26c';
    ctx.beginPath();
    ctx.moveTo(0, 472);
    for (let x = 0; x <= W; x += 12) {
      const y = 395 + Math.sin(x * 0.006 + 1.1) * 26 + Math.sin(x * 0.015) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, 472);
    ctx.closePath();
    ctx.fill();
    // 仙人掌
    const cactus = (px, py, s) => {
      ctx.fillStyle = '#4f8a56';
      ctx.strokeStyle = '#2c4f30';
      ctx.lineWidth = 3;
      rrFill(ctx, px - 8 * s, py - 70 * s, 16 * s, 70 * s, 8 * s, '#4f8a56', '#2c4f30', 3);
      rrFill(ctx, px - 26 * s, py - 54 * s, 14 * s, 10 * s, 5 * s, '#4f8a56', '#2c4f30', 3);
      rrFill(ctx, px - 26 * s, py - 54 * s, 10 * s, 34 * s, 5 * s, '#4f8a56', '#2c4f30', 3);
      rrFill(ctx, px + 12 * s, py - 44 * s, 14 * s, 10 * s, 5 * s, '#4f8a56', '#2c4f30', 3);
      rrFill(ctx, px + 16 * s, py - 44 * s, 10 * s, 28 * s, 5 * s, '#4f8a56', '#2c4f30', 3);
    };
    cactus(560, 460, 0.9);
    cactus(890, 468, 0.7);
  } else if (id === 'snow') {
    // 雪山
    const mount = (px, base, w, h) => {
      ctx.beginPath();
      ctx.moveTo(px - w, base);
      ctx.lineTo(px, base - h);
      ctx.lineTo(px + w, base);
      ctx.closePath();
      const g = ctx.createLinearGradient(px - w, base - h, px + w, base);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#cfe6f7');
      g.addColorStop(1, '#7fa3c4');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#4a6a86';
      ctx.lineWidth = 4;
      ctx.stroke();
      // 雪顶
      ctx.beginPath();
      ctx.moveTo(px, base - h);
      ctx.lineTo(px - w * 0.3, base - h * 0.6);
      ctx.lineTo(px - w * 0.12, base - h * 0.68);
      ctx.lineTo(px + w * 0.05, base - h * 0.56);
      ctx.lineTo(px + w * 0.2, base - h * 0.64);
      ctx.lineTo(px + w * 0.34, base - h * 0.58);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    };
    mount(200, 430, 240, 230);
    mount(700, 430, 280, 270);
    mount(480, 430, 180, 150);
    // 松树
    const pine = (px, py, s) => {
      ctx.fillStyle = '#2f5d4a';
      ctx.strokeStyle = '#1c3a2e';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(px, py - (100 - i * 22) * s);
        ctx.lineTo(px + (34 - i * 6) * s, py - (36 - i * 18) * s);
        ctx.lineTo(px - (34 - i * 6) * s, py - (36 - i * 18) * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 雪
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(px, py - 100 * s);
      ctx.lineTo(px + 12 * s, py - 78 * s);
      ctx.lineTo(px + 4 * s, py - 82 * s);
      ctx.lineTo(px - 3 * s, py - 74 * s);
      ctx.lineTo(px - 12 * s, py - 78 * s);
      ctx.closePath();
      ctx.fill();
    };
    pine(110, 468, 1.1);
    pine(870, 468, 1);
    pine(420, 468, 0.8);
  } else {
    // 水晶洞穴
    ctx.fillStyle = '#1a1333';
    ctx.beginPath();
    ctx.moveTo(0, 472);
    for (let x = 0; x <= W; x += 20) {
      const y = 300 + Math.sin(x * 0.005 + 1) * 40;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, 472);
    ctx.closePath();
    ctx.fill();
    // 水晶簇
    const crystal = (px, base, w, h, colA, colB) => {
      ctx.save();
      ctx.shadowColor = colA;
      ctx.shadowBlur = 26;
      ctx.beginPath();
      ctx.moveTo(px - w, base);
      ctx.lineTo(px - w * 0.55, base - h * 0.72);
      ctx.lineTo(px, base - h);
      ctx.lineTo(px + w * 0.55, base - h * 0.72);
      ctx.lineTo(px + w, base);
      ctx.closePath();
      const g = ctx.createLinearGradient(px - w, base - h, px + w, base);
      g.addColorStop(0, colA);
      g.addColorStop(0.5, colB);
      g.addColorStop(1, '#20133e');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#150c28';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.25, base - h * 0.2);
      ctx.lineTo(px, base - h * 0.86);
      ctx.stroke();
      ctx.restore();
    };
    crystal(120, 466, 34, 190, '#ff6ff0', '#7a2fd6');
    crystal(210, 466, 26, 130, '#5ef0ff', '#2a6fd6');
    crystal(760, 466, 30, 170, '#ff6ff0', '#7a2fd6');
    crystal(860, 466, 38, 220, '#b88cff', '#4a2ba0');
    crystal(500, 466, 22, 100, '#5ef0ff', '#2a6fd6');
    // 顶部钟乳石
    ctx.fillStyle = '#241945';
    for (let i = 0; i < 10; i++) {
      const x = i * 108 + 30;
      const h = 40 + (i % 3) * 34;
      ctx.beginPath();
      ctx.moveTo(x - 26, 0);
      ctx.lineTo(x, h);
      ctx.lineTo(x + 26, 0);
      ctx.closePath();
      ctx.fill();
    }
    // 萤光
    for (let i = 0; i < 16; i++) {
      const x = hash2(i * 11.3) * W;
      const y = 80 + hash2(i * 5.1) * 300;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
      g.addColorStop(0, 'rgba(180, 255, 150, 0.5)');
      g.addColorStop(1, 'rgba(180, 255, 150, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 26, y - 26, 52, 52);
    }
  }
}

function drawGroundArt(ctx, P, themeId) {
  const W = 960, gy = CFG.groundY;
  // 地面主体（从 y=472 到 540）
  const g = ctx.createLinearGradient(0, gy, 0, H);
  g.addColorStop(0, P.grassDark || '#3f7a45');
  g.addColorStop(1, P.soil);
  ctx.fillStyle = g;
  ctx.fillRect(0, gy, W, H - gy);
  // 土层纹理
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  for (const off of [20, 40]) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = gy + off + Math.sin(x * 0.02 + off) * 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // 石子
  for (let i = 0; i < 26; i++) {
    const x = hash2(i * 13.7) * W;
    const y = gy + 14 + hash2(i * 3.9) * 44;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + hash2(i * 2.2) * 5, 3 + hash2(i * 4.1) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 草皮
  const gg = ctx.createLinearGradient(0, gy - 5, 0, gy + 12);
  gg.addColorStop(0, P.grass);
  gg.addColorStop(1, P.grassDark || '#2c5a33');
  ctx.fillStyle = gg;
  ctx.fillRect(0, gy - 5, W, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, gy - 5, W, 2.5);
  // 草丛
  for (let x = 6; x < W; x += 16) {
    const h = 5 + hash2(x * 0.53) * 7;
    ctx.strokeStyle = P.grassDark || '#2c5a33';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, gy - 3);
    ctx.lineTo(x - 2, gy - 3 - h);
    ctx.moveTo(x + 4, gy - 3);
    ctx.lineTo(x + 6, gy - 3 - h * 0.8);
    ctx.stroke();
  }
}

const BG_PALETTES = {
  volcano: {
    sky: ['#160d1e', '#4a1a1c', '#a8432a'],
    stars: true,
    sunColor: 'rgba(255, 210, 150, 0.9)', sunR: 46, sunX: 480, sunY: 96,
    glowA: 'rgba(255, 140, 60, 0.75)', glowB: 'rgba(255, 100, 40, 0.22)', glowC: 'rgba(255, 100, 40, 0)',
    clouds: false,
    grass: '#a8603c', grassDark: '#5c2e1c', soil: '#221614',
  },
  jungle: {
    sky: ['#3f93d8', '#8fd0f2', '#e4f7ff'],
    sunColor: 'rgba(255, 250, 210, 0.95)', sunR: 40, sunX: 560, sunY: 86,
    glowA: 'rgba(255, 245, 190, 0.85)', glowB: 'rgba(255, 245, 190, 0.25)', glowC: 'rgba(255, 245, 190, 0)',
    clouds: true,
    grass: '#62c05a', grassDark: '#2f7a3c', soil: '#3a2a1a',
  },
  desert: {
    sky: ['#e2a44e', '#f6d08a', '#fdf0d0'],
    sunColor: 'rgba(255, 235, 170, 0.95)', sunR: 44, sunX: 480, sunY: 90,
    glowA: 'rgba(255, 220, 130, 0.8)', glowB: 'rgba(255, 220, 130, 0.22)', glowC: 'rgba(255, 220, 130, 0)',
    clouds: true, cloudColor: 'rgba(255,255,255,0.55)',
    grass: '#e6c57e', grassDark: '#a47c40', soil: '#7d5a2c',
  },
  snow: {
    sky: ['#5f9ad6', '#b8ddf5', '#eef9ff'],
    sunColor: 'rgba(255, 255, 245, 0.95)', sunR: 38, sunX: 480, sunY: 84,
    glowA: 'rgba(255, 255, 235, 0.8)', glowB: 'rgba(255, 255, 235, 0.2)', glowC: 'rgba(255, 255, 235, 0)',
    clouds: true,
    grass: '#ffffff', grassDark: '#9cc0dd', soil: '#6f8fae',
  },
  crystal: {
    sky: ['#0e0a24', '#2c1a63', '#5e36a8'],
    stars: true,
    sunColor: 'rgba(210, 190, 255, 0.9)', sunR: 40, sunX: 480, sunY: 90,
    glowA: 'rgba(170, 120, 255, 0.7)', glowB: 'rgba(140, 90, 255, 0.2)', glowC: 'rgba(140, 90, 255, 0)',
    clouds: false,
    grass: '#9c7ff0', grassDark: '#45327e', soil: '#1a1530',
  },
};

// ---------- 注册全部纹理 ----------
function createAllTextures(scene) {
  // 方块（36x36，按 2 倍坐标系绘制后缩小）
  makeTex(scene, 'block_stone', 36, 36, drawStoneTex, 0.5);
  makeTex(scene, 'block_wood', 36, 36, drawWoodTex, 0.5);
  makeTex(scene, 'block_roof_blue', 36, 36, ctx => drawRoofTex(ctx, { light: '#8fd4ff', main: '#3f9ad6', dark: '#17507a' }), 0.5);
  makeTex(scene, 'block_roof_red', 36, 36, ctx => drawRoofTex(ctx, { light: '#ffb3a7', main: '#d9534f', dark: '#7e1f1b' }), 0.5);

  // 英雄（两队 × 4，36x46）
  for (let t = 0; t < 2; t++) {
    for (const h of HEROES) {
      makeTex(scene, `hero_${t}_${h.id}`, 36, 46, ctx => drawHeroTex(ctx, t, h.id), 0.5);
    }
  }

  // 底座（280x52）
  makeTex(scene, 'chassis_blue', 280, 52, ctx => drawChassisTex(ctx, 0), 0.5);
  makeTex(scene, 'chassis_red', 280, 52, ctx => drawChassisTex(ctx, 1), 0.5);

  // 炮弹（按 2 倍坐标系绘制后缩小）
  makeTex(scene, 'shot_ball', 28, 28, ctx => drawBallTex(ctx, 28, '#dfe6f2', '#5c667a', '#1c202b'), 0.5);
  makeTex(scene, 'shot_pellet', 18, 18, ctx => drawBallTex(ctx, 18, '#f0e6d0', '#8a94a8', '#2c3342'), 0.5);
  makeTex(scene, 'shot_bomb', 36, 36, drawBombTex, 0.5);
  makeTex(scene, 'shot_drill', 48, 20, drawDrillShotTex, 0.5);

  // 粒子
  makeTex(scene, 'px_spark', 32, 32, ctx => drawGlowTex(ctx, 32, 32, 255, 220, 130));
  makeTex(scene, 'px_glow', 128, 128, ctx => drawGlowTex(ctx, 128, 128, 255, 255, 255));
  makeTex(scene, 'px_smoke', 96, 96, ctx => drawGlowTex(ctx, 96, 96, 200, 200, 210));
  makeTex(scene, 'px_ring', 256, 256, drawRingTex);
  makeTex(scene, 'px_star', 40, 40, drawStarTex);
  makeTex(scene, 'px_dot', 14, 14, ctx => circleFill(ctx, 7, 7, 5, 'rgba(255,255,255,0.95)'));
  makeTex(scene, 'debris_stone', 26, 26, ctx => drawDebrisTex(ctx, 'stone'));
  makeTex(scene, 'debris_wood', 26, 26, ctx => drawDebrisTex(ctx, 'wood'));
  makeTex(scene, 'debris_roof_blue', 26, 26, ctx => drawDebrisTex(ctx, 'roof_blue'));
  makeTex(scene, 'debris_roof_red', 26, 26, ctx => drawDebrisTex(ctx, 'roof_red'));

  // 背景
  for (const id of THEME_IDS) {
    makeTex(scene, 'bg_' + id, 960, 540, ctx => drawBackgroundTex(ctx, id));
  }
}
