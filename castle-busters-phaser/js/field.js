'use strict';

// ---------- 每局随机地形与城堡站位（夸张崎岖地形） ----------
const FIELD_TEMPLATES = {
  wall: { name: '挡路大山' },
  twin_ridge: { name: '双峰山脊' },
  jagged: { name: '锯齿群峰' },
  canyon: { name: '大裂谷' },
  steps: { name: '阶梯台地' },
  bend: { name: '拐弯山丘' },
  spire: { name: '孤峰石柱' },
  left_high: { name: '左高右低' },
  right_high: { name: '右高左低' },
};
const FIELD_TEMPLATE_IDS = Object.keys(FIELD_TEMPLATES);

function generateField(themeId) {
  const rnd = Math.random;
  const tmpl = FIELD_TEMPLATE_IDS[Math.floor(rnd() * FIELD_TEMPLATE_IDS.length)];
  const smooth = t => t * t * (3 - 2 * t);
  const gauss = (u, c, s) => Math.exp(-((u - c) / s) * ((u - c) / s));
  const tent = (u, c, w, p) => { const t = 1 - Math.abs(u - c) / w; return t > 0 ? Math.pow(t, p || 1) : 0; };

  // 小城堡靠两侧，中间留出大片可玩的夸张地形
  const cxL = 24 + Math.round(rnd() * 26);
  const cxR = W - 24 - CASTLE_W - Math.round(rnd() * 26);
  const L0 = cxL - 12, L1 = cxL + CASTLE_W + 12;
  const R0 = cxR - 12, R1 = cxR + CASTLE_W + 12;
  const gap = Math.max(1, R0 - L1);

  // 各模板的基础高度与特征参数（y 越大越低；返回值 yDelta：负=山，正=谷）
  let baseL, baseR, feature, dipBase = 0;
  if (tmpl === 'wall') {
    baseL = 438 + rnd() * 16; baseR = 438 + rnd() * 16;
    const uc = 0.5 + (rnd() - 0.5) * 0.06;
    const s = 0.15 + rnd() * 0.05;
    const amp = 225 + rnd() * 40;
    const off = (rnd() < 0.5 ? -1 : 1) * (0.06 + rnd() * 0.04);
    const amp2 = 70 + rnd() * 40;
    feature = u => -amp * gauss(u, uc, s) - amp2 * tent(u, uc + off, 0.11, 1.4) - 22 * gauss(u, uc - off, 0.05);
  } else if (tmpl === 'twin_ridge') {
    baseL = 396 + rnd() * 22; baseR = 396 + rnd() * 22;
    const u1 = 0.28 + rnd() * 0.07, u2 = 0.66 + rnd() * 0.08;
    const a1 = 150 + rnd() * 55, a2 = 130 + rnd() * 55;
    const s1 = 0.07 + rnd() * 0.035, s2 = 0.07 + rnd() * 0.035;
    feature = u => -a1 * gauss(u, u1, s1) - a2 * gauss(u, u2, s2)
      - 26 * tent(u, (u1 + u2) / 2, 0.08, 1.3);
  } else if (tmpl === 'jagged') {
    baseL = 402 + rnd() * 16; baseR = 402 + rnd() * 16;
    const n = 4 + Math.floor(rnd() * 2);
    const peaks = [];
    for (let i = 0; i < n; i++) {
      const c = 0.12 + (i + rnd() * 0.7) / n * 0.78;
      peaks.push({ c, w: 0.075 + rnd() * 0.05, a: 75 + rnd() * 95 });
    }
    feature = u => { let m = 0; for (const p of peaks) m = Math.max(m, p.a * tent(u, p.c, p.w, 1.25)); return -m; };
  } else if (tmpl === 'canyon') {
    baseL = 392 + rnd() * 18; baseR = 392 + rnd() * 18;
    const uc = 0.5 + (rnd() - 0.5) * 0.08;
    const w = 0.12 + rnd() * 0.05;
    const depth = 118 + rnd() * 26;
    feature = u => {
      const du = Math.abs(u - uc);
      const rim = -28 * gauss(du, w * 1.12, 0.045);
      return depth * tent(u, uc, w, 0.42) + rim;
    };
  } else if (tmpl === 'steps') {
    const leftHigh = rnd() < 0.5;
    const hi = 348 + rnd() * 18, lo = 448 + rnd() * 14;
    baseL = leftHigh ? hi : lo; baseR = leftHigh ? lo : hi;
    const bs = [0.27, 0.5, 0.73];
    feature = u => {
      let s = 0;
      for (const b of bs) s += smooth(clamp((u - b) / 0.03 + 0.5, 0, 1));
      const stair = baseL + (baseR - baseL) * (s / bs.length);
      const lin = baseL + (baseR - baseL) * smooth(u);
      return stair - lin;
    };
  } else if (tmpl === 'bend') {
    baseL = 410 + rnd() * 20; baseR = 410 + rnd() * 20;
    const a1 = 135 + rnd() * 45, a3 = 105 + rnd() * 45;
    const d2 = 62 + rnd() * 34;
    const s1 = 0.085 + rnd() * 0.025, s3 = 0.065 + rnd() * 0.025;
    feature = u => -a1 * gauss(u, 0.23, s1) + d2 * gauss(u, 0.5, 0.07) - a3 * gauss(u, 0.74, s3)
      - 24 * tent(u, 0.36, 0.08, 1.2);
  } else if (tmpl === 'spire') {
    baseL = 446 + rnd() * 14; baseR = 446 + rnd() * 14;
    const c1 = 0.3 + rnd() * 0.14, c2 = 0.62 + rnd() * 0.14;
    const w1 = 0.024 + rnd() * 0.014, w2 = 0.022 + rnd() * 0.012;
    const a1 = 200 + rnd() * 50, a2 = 110 + rnd() * 60;
    feature = u => -a1 * tent(u, c1, w1, 0.72) - a2 * tent(u, c2, w2, 0.8)
      - 18 * gauss(u, (c1 + c2) / 2, 0.14);
  } else if (tmpl === 'left_high') {
    baseL = 348 + rnd() * 18; baseR = 448 + rnd() * 16;
    dipBase = 26 + rnd() * 20;
    feature = u => -42 * gauss(u, 0.66, 0.09) - 30 * gauss(u, 0.42, 0.06) + dipBase * Math.sin(Math.PI * u);
  } else {
    baseL = 448 + rnd() * 16; baseR = 348 + rnd() * 18;
    dipBase = 26 + rnd() * 20;
    feature = u => -42 * gauss(u, 0.34, 0.09) - 30 * gauss(u, 0.58, 0.06) + dipBase * Math.sin(Math.PI * u);
  }
  baseL = Math.round(baseL);
  baseR = Math.round(baseR);

  // 崎岖噪声：3 组随机正弦，中间强、靠近平台淡出
  const n1 = { a: 6 + rnd() * 5, k: 1.2 + rnd() * 2.2, p: rnd() * 6.28 };
  const n2 = { a: 3.5 + rnd() * 4, k: 2.8 + rnd() * 3.4, p: rnd() * 6.28 };
  const n3 = { a: 2 + rnd() * 2.5, k: 5.5 + rnd() * 4, p: rnd() * 6.28 };
  const edgeL = Math.round(baseL + 16 + rnd() * 24);
  const edgeR = Math.round(baseR + 16 + rnd() * 24);

  const ys = new Float32Array(W + 1);
  const OUT = 34;
  for (let x = 0; x <= W; x++) {
    let y;
    if (x <= L0 - OUT) {
      const t = smooth(clamp((x - 0) / (L0 - OUT), 0, 1));
      y = edgeL + Math.sin(x * 0.11 + n1.p) * 5 * (1 - t) + Math.sin(x * 0.27 + n2.p) * 3 * (1 - t);
    } else if (x <= L0) {
      const t = smooth((x - (L0 - OUT)) / OUT);
      y = (edgeL + Math.sin(x * 0.11 + n1.p) * 5) * (1 - t) + baseL * t;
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
      y = baseR * (1 - t) + (edgeR + Math.sin(x * 0.11 + n2.p) * 5) * t;
    } else {
      const t = smooth(clamp((W - x) / Math.max(1, W - R1 - OUT), 0, 1));
      y = edgeR + Math.sin(x * 0.11 + n2.p) * 5 * (1 - t) + Math.sin(x * 0.27 + n3.p) * 3 * (1 - t);
    }
    ys[x] = Math.round(clamp(y, 150, 524));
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
    guard.push({ x0: f.castleX[s] - 10, x1: f.castleX[s] + CASTLE_W + 10, baseY: f.baseY[s] });
  }
  for (let x = x0; x <= x1; x++) {
    const dx = x - cx;
    const inside = R * R - dx * dx;
    if (inside <= 0) continue;
    const ny = Math.min(522, Math.round(cy + Math.sqrt(inside)));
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
  const x0 = f.castleX[side] - 10, x1 = f.castleX[side] + CASTLE_W + 10;
  const y0 = f.originY[side] - 10, y1 = f.baseY[side] + 12;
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
