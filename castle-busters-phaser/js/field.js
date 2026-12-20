'use strict';

// ---------- 每局随机地形与城堡站位（巨型夸张地形） ----------
const FIELD_TEMPLATES = {
  wall: { name: '挡路巨峰' },
  twin_giant: { name: '双子巨峰' },
  jagged_range: { name: '锯齿山脉' },
  canyon: { name: '天坑裂谷' },
  steps: { name: '天梯台地' },
  bend: { name: '巨浪山丘' },
  spire: { name: '石林尖峰' },
  wall_left: { name: '左屏石壁' },
  wall_right: { name: '右屏石壁' },
  mesa: { name: '孤峰擎天' },
  left_high: { name: '左高台绝壁' },
  right_high: { name: '右高台绝壁' },
};
const FIELD_TEMPLATE_IDS = Object.keys(FIELD_TEMPLATES);

function generateField(themeId) {
  const rnd = Math.random;
  const tmpl = FIELD_TEMPLATE_IDS[Math.floor(rnd() * FIELD_TEMPLATE_IDS.length)];
  const smooth = t => t * t * (3 - 2 * t);
  const gauss = (u, c, s) => Math.exp(-((u - c) / s) * ((u - c) / s));
  const tent = (u, c, w, p) => { const t = 1 - Math.abs(u - c) / w; return t > 0 ? Math.pow(t, p || 1) : 0; };
  // 平顶台地：u 在 [a,b] 为 1，两侧宽 w 内平滑过渡
  const plateau = (u, a, b, w) => smooth(clamp((u - a) / w + 0.5, 0, 1)) - smooth(clamp((u - b) / w + 0.5, 0, 1));

  // 迷你小城堡靠两侧，中间留出约 600px 的巨型地形舞台
  const cxL = 22 + Math.round(rnd() * 22);
  const cxR = W - 22 - CASTLE_W - Math.round(rnd() * 22);
  const L0 = cxL - 10, L1 = cxL + CASTLE_W + 10;
  const R0 = cxR - 10, R1 = cxR + CASTLE_W + 10;
  const gap = Math.max(1, R0 - L1);

  // 各模板返回 { baseL, baseR, feature(u) }：yDelta 负=山，正=谷
  let baseL, baseR, feature;
  if (tmpl === 'wall') {
    // 挡路巨峰：中央大山直冲屏幕上部，必须高抛越顶或逐炮炸穿
    baseL = 436 + rnd() * 22; baseR = 436 + rnd() * 22;
    const uc = 0.5 + (rnd() - 0.5) * 0.06;
    const s = 0.17 + rnd() * 0.05;
    const amp = 325 + rnd() * 55;
    const d = (rnd() < 0.5 ? -1 : 1);
    const p1 = { c: uc + d * (0.08 + rnd() * 0.04), w: 0.08 + rnd() * 0.03, a: 45 + rnd() * 45 };
    const p2 = { c: uc - d * (0.09 + rnd() * 0.04), w: 0.07 + rnd() * 0.03, a: 40 + rnd() * 40 };
    const p3 = { c: uc + d * 0.02, w: 0.05, a: 30 + rnd() * 25 };
    feature = u => -amp * gauss(u, uc, s)
      - p1.a * tent(u, p1.c, p1.w, 1.3) - p2.a * tent(u, p2.c, p2.w, 1.3) - p3.a * tent(u, p3.c, p3.w, 1.1);
  } else if (tmpl === 'twin_giant') {
    // 双子巨峰：两座通天巨峰之间夹一条 V 形深缝
    baseL = 440 + rnd() * 22; baseR = 440 + rnd() * 22;
    const u1 = 0.27 + rnd() * 0.06, u2 = 0.69 + rnd() * 0.06;
    const a1 = 290 + rnd() * 60, a2 = 270 + rnd() * 60;
    const s1 = 0.095 + rnd() * 0.035, s2 = 0.095 + rnd() * 0.035;
    feature = u => -a1 * gauss(u, u1, s1) - a2 * gauss(u, u2, s2)
      - 34 * tent(u, (u1 + u2) / 2, 0.085, 1.2);
  } else if (tmpl === 'jagged_range') {
    // 锯齿山脉：5–7 座尖峰组成的高墙
    baseL = 444 + rnd() * 20; baseR = 444 + rnd() * 20;
    const n = 5 + Math.floor(rnd() * 3);
    const peaks = [];
    for (let i = 0; i < n; i++) {
      const c = 0.08 + (i + 0.2 + rnd() * 0.6) / n * 0.84;
      peaks.push({ c, w: 0.07 + rnd() * 0.05, a: 160 + rnd() * 175 });
    }
    feature = u => { let m = 0; for (const p of peaks) m = Math.max(m, p.a * tent(u, p.c, p.w, 1.25)); return -m; };
  } else if (tmpl === 'canyon') {
    // 天坑裂谷：两座高崖之间是深不见底的大裂谷
    baseL = 330 + rnd() * 28; baseR = 330 + rnd() * 28;
    const uc = 0.5 + (rnd() - 0.5) * 0.08;
    const w = 0.15 + rnd() * 0.06;
    const depth = 170 + rnd() * 30;
    feature = u => {
      const du = Math.abs(u - uc);
      const rim = -30 * gauss(du, w * 1.1, 0.05);
      return depth * tent(u, uc, w, 0.38) + rim;
    };
  } else if (tmpl === 'steps') {
    // 天梯台地：4 级大台阶从 300 米高台逐级降到底部
    const leftHigh = rnd() < 0.5;
    const hi = 298 + rnd() * 24, lo = 462 + rnd() * 16;
    baseL = leftHigh ? hi : lo; baseR = leftHigh ? lo : hi;
    const bs = [0.22, 0.41, 0.6, 0.78];
    feature = u => {
      let s = 0;
      for (const b of bs) s += smooth(clamp((u - b) / 0.022 + 0.5, 0, 1));
      const stair = baseL + (baseR - baseL) * (s / bs.length);
      const lin = baseL + (baseR - baseL) * smooth(u);
      return stair - lin;
    };
  } else if (tmpl === 'bend') {
    // 巨浪山丘：一座冲天巨峰 + 深谷 + 再一座高峰的 S 形
    baseL = 420 + rnd() * 26; baseR = 420 + rnd() * 26;
    const a1 = 315 + rnd() * 50, a3 = 225 + rnd() * 55;
    const d2 = 95 + rnd() * 40;
    const s1 = 0.085 + rnd() * 0.02, s3 = 0.06 + rnd() * 0.02;
    feature = u => -a1 * gauss(u, 0.22, s1) + d2 * gauss(u, 0.5, 0.07) - a3 * gauss(u, 0.74, s3)
      - 28 * tent(u, 0.36, 0.08, 1.2);
  } else if (tmpl === 'spire') {
    // 石林尖峰：平地拔起 4 根细高石柱，最高的直插云端
    baseL = 454 + rnd() * 18; baseR = 454 + rnd() * 18;
    const c1 = 0.28 + rnd() * 0.15, c2 = 0.6 + rnd() * 0.16;
    const w1 = 0.018 + rnd() * 0.012, w2 = 0.018 + rnd() * 0.012;
    const a1 = 335 + rnd() * 55, a2 = 195 + rnd() * 85;
    const c3 = 0.12 + rnd() * 0.1, c4 = 0.82 + rnd() * 0.08;
    const w3 = 0.015 + rnd() * 0.01, w4 = 0.015 + rnd() * 0.01;
    const a3 = 85 + rnd() * 75, a4 = 80 + rnd() * 70;
    feature = u => -a1 * tent(u, c1, w1, 0.68) - a2 * tent(u, c2, w2, 0.72)
      - a3 * tent(u, c3, w3, 0.8) - a4 * tent(u, c4, w4, 0.8) - 22 * gauss(u, 0.5, 0.16);
  } else if (tmpl === 'wall_left' || tmpl === 'wall_right') {
    // 护城石壁：一侧城堡前竖起一道通天石墙，不炸开就只能极高抛
    baseL = 448 + rnd() * 18; baseR = 448 + rnd() * 18;
    const mirror = tmpl === 'wall_right';
    const a = 0.085, b = a + 0.11 + rnd() * 0.04, w = 0.03;
    const wallY = 44 + rnd() * 20;
    const topRough = { k: 9 + rnd() * 7, p: rnd() * 6.28 };
    const mid = (a + b) / 2;
    const notch = { c: mid + (rnd() - 0.5) * 0.05, w: 0.06 + rnd() * 0.03, a: 22 + rnd() * 26 };
    feature = u => {
      const uu = mirror ? 1 - u : u;
      const p = plateau(uu, a, b, w);
      const lin = baseL + (baseR - baseL) * smooth(u);
      const wallH = wallY + Math.sin(uu * 30 + topRough.p) * 4 * topRough.k / 9
        - notch.a * tent(uu, notch.c, notch.w, 1.2);
      return (wallH - lin) * p;
    };
  } else if (tmpl === 'mesa') {
    // 孤峰擎天：中央一座陡壁平顶巨石，两侧是低谷
    baseL = 452 + rnd() * 18; baseR = 452 + rnd() * 18;
    const c = 0.5 + (rnd() - 0.5) * 0.08;
    const hw = 0.09 + rnd() * 0.04, w = 0.024;
    const top = 62 + rnd() * 30;
    const p = rnd() * 6.28;
    feature = u => {
      const pl = plateau(u, c - hw, c + hw, w);
      const lin = baseL + (baseR - baseL) * smooth(u);
      const topY = top + Math.sin(u * 42 + p) * 6 - 16 * gauss(u, c - hw * 0.4, hw * 0.5);
      return (topY - lin) * pl;
    };
  } else {
    // 高台绝壁：一侧 300 米高台，中间断崖式跌落 100px+ 到低地
    const leftHigh = tmpl === 'left_high';
    const hi = 300 + rnd() * 26, lo = 462 + rnd() * 16;
    baseL = leftHigh ? hi : lo; baseR = leftHigh ? lo : hi;
    const cu = 0.4 + rnd() * 0.18, w = 0.03;
    const lowY = 432 + rnd() * 18;
    const hiBase = leftHigh ? baseL : baseR, loBase = leftHigh ? baseR : baseL;
    feature = u => {
      const uu = leftHigh ? u : 1 - u;
      const cliff = smooth(clamp((uu - cu) / w + 0.5, 0, 1));
      const lowTarget = lowY + (loBase - lowY) * smooth(clamp((uu - (cu + 0.08)) / Math.max(0.1, 0.95 - cu), 0, 1));
      const stair = hiBase + (lowTarget - hiBase) * cliff;
      const lin = baseL + (baseR - baseL) * smooth(u);
      return stair - lin;
    };
  }
  baseL = Math.round(baseL);
  baseR = Math.round(baseR);

  // 崎岖噪声：3 组随机正弦，中间强、靠近平台淡出
  const n1 = { a: 5 + rnd() * 5, k: 1.2 + rnd() * 2.2, p: rnd() * 6.28 };
  const n2 = { a: 3 + rnd() * 4, k: 2.8 + rnd() * 3.4, p: rnd() * 6.28 };
  const n3 = { a: 1.8 + rnd() * 2.5, k: 5.5 + rnd() * 4.5, p: rnd() * 6.28 };
  const edgeL = Math.round(baseL + 16 + rnd() * 24);
  const edgeR = Math.round(baseR + 16 + rnd() * 24);

  const ys = new Float32Array(W + 1);
  const OUT = 28;
  for (let x = 0; x <= W; x++) {
    let y;
    if (x <= L0 - OUT) {
      const t = smooth(clamp(x / (L0 - OUT), 0, 1));
      y = edgeL + Math.sin(x * 0.11 + n1.p) * 4 * (1 - t) + Math.sin(x * 0.27 + n2.p) * 2.5 * (1 - t);
    } else if (x <= L0) {
      const t = smooth((x - (L0 - OUT)) / OUT);
      y = (edgeL + Math.sin(x * 0.11 + n1.p) * 4) * (1 - t) + baseL * t;
    } else if (x <= L1) {
      y = baseL;
    } else if (x <= R0) {
      const u = (x - L1) / gap;
      const env = smooth(clamp(u / 0.055, 0, 1)) * smooth(clamp((1 - u) / 0.055, 0, 1));
      const noise = (n1.a * Math.sin(u * n1.k * 6.283 + n1.p)
        + n2.a * Math.sin(u * n2.k * 6.283 + n2.p)
        + n3.a * Math.sin(u * n3.k * 6.283 + n3.p)) * env;
      y = baseL + (baseR - baseL) * smooth(u) + feature(u) + noise;
    } else if (x <= R1) {
      y = baseR;
    } else if (x <= R1 + OUT) {
      const t = smooth((x - R1) / OUT);
      y = baseR * (1 - t) + (edgeR + Math.sin(x * 0.11 + n2.p) * 4) * t;
    } else {
      const t = smooth(clamp((W - x) / Math.max(1, W - R1 - OUT), 0, 1));
      y = edgeR + Math.sin(x * 0.11 + n2.p) * 4 * (1 - t) + Math.sin(x * 0.27 + n3.p) * 2.5 * (1 - t);
    }
    ys[x] = Math.round(clamp(y, 40, 528));
  }
  // 平台绝对平整
  for (let x = Math.max(0, L0); x <= Math.min(W, L1); x++) ys[x] = baseL;
  for (let x = Math.max(0, R0); x <= Math.min(W, R1); x++) ys[x] = baseR;

  const originY = [
    baseL - CFG.chassisH - CFG.rows * CELL,
    baseR - CFG.chassisH - CFG.rows * CELL,
  ];
  return {
    template: tmpl,
    name: FIELD_TEMPLATES[tmpl].name,
    themeId,
    castleX: [cxL, cxR],
    baseY: [baseL, baseR],
    originY,
    ys,
    variant: Math.floor(rnd() * 3),
  };
}

// 爆炸挖出弹坑：修改地形剖面（调用方负责重绘前景并重建地面刚体）
function carveTerrain(cx, cy, R) {
  const f = state && state.field;
  if (!f || R <= 0) return false;
  let changed = false;
  const x0 = Math.max(0, Math.floor(cx - R));
  const x1 = Math.min(W, Math.ceil(cx + R));
  const guard = [];
  for (let s = 0; s < 2; s++) {
    guard.push({ x0: f.castleX[s] - 8, x1: f.castleX[s] + CASTLE_W + 8, baseY: f.baseY[s] });
  }
  for (let x = x0; x <= x1; x++) {
    const dx = x - cx;
    const inside = R * R - dx * dx;
    if (inside <= 0) continue;
    const ny = Math.min(526, Math.round(cy + Math.sqrt(inside)));
    if (ny <= f.ys[x] + 1) continue;
    let blocked = false;
    for (const g of guard) {
      if (x >= g.x0 && x <= g.x1 && ny > g.baseY) { blocked = true; break; }
    }
    if (blocked) continue;
    f.ys[x] = ny;
    changed = true;
  }
  if (changed) {
    // 轻度平滑坑缘，避免锯齿（不破坏城堡平台保护带）
    const copy = f.ys.slice();
    for (let x = 1; x < W; x++) {
      const avg = (copy[x - 1] + copy[x] + copy[x + 1]) / 3;
      if (avg > f.ys[x]) {
        let blocked = false;
        for (const g of guard) {
          if (x >= g.x0 - 4 && x <= g.x1 + 4 && avg > g.baseY) { blocked = true; break; }
        }
        if (!blocked) f.ys[x] = Math.round(avg);
      }
    }
  }
  return changed;
}

// 炮弹刚出膛时位于己方城堡范围内：离开该范围前不伤害自家城堡
function inOwnCastleZone(side, x, y) {
  const f = state && state.field;
  if (!f) return false;
  const x0 = f.castleX[side] - 8, x1 = f.castleX[side] + CASTLE_W + 8;
  const y0 = f.originY[side] - 8, y1 = f.baseY[side] + 10;
  return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

// 当前场景的地形/站位查询
function terrainAt(x) {
  const f = state && state.field;
  if (!f) return CFG.groundY;
  const xi = Math.round(clamp(x, 0, W));
  return f.ys[xi];
}

function groundHitAt(x, y) {
  if (x < 0 || x > W) return true;
  return y >= terrainAt(x);
}

function castleX(side) {
  return state.field.castleX[side];
}

function originYOf(side) {
  return state.field.originY[side];
}
