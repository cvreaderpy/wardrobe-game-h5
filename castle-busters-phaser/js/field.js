'use strict';

// ---------- 每局随机地形与城堡站位 ----------
const FIELD_TEMPLATES = {
  twin: { name: '双丘谷地' },
  left_high: { name: '左高右低' },
  right_high: { name: '右高左低' },
  mid_peak: { name: '中央山丘' },
  valley: { name: '深谷对峙' },
  rolling: { name: '起伏丘陵' },
};
const FIELD_TEMPLATE_IDS = Object.keys(FIELD_TEMPLATES);

function generateField(themeId) {
  const rnd = Math.random;
  const tmpl = FIELD_TEMPLATE_IDS[Math.floor(rnd() * FIELD_TEMPLATE_IDS.length)];
  let baseL, baseR, dip;
  // 地形大幅起伏：高台、深谷、中央山丘，城堡放在两侧山头上
  if (tmpl === 'twin') { baseL = 368 + rnd() * 44; baseR = 368 + rnd() * 44; dip = 38 + rnd() * 28; }
  else if (tmpl === 'left_high') { baseL = 344 + rnd() * 40; baseR = 424 + rnd() * 30; dip = 4 + rnd() * 18; }
  else if (tmpl === 'right_high') { baseL = 424 + rnd() * 30; baseR = 344 + rnd() * 40; dip = 4 + rnd() * 18; }
  else if (tmpl === 'mid_peak') { baseL = 404 + rnd() * 36; baseR = 404 + rnd() * 36; dip = -(72 + rnd() * 44); }
  else if (tmpl === 'valley') { baseL = 372 + rnd() * 40; baseR = 372 + rnd() * 40; dip = 52 + rnd() * 36; }
  else { baseL = 356 + rnd() * 84; baseR = 356 + rnd() * 84; dip = -26 + rnd() * 54; }
  baseL = Math.round(baseL);
  baseR = Math.round(baseR);
  dip = Math.round(dip);

  // 小城堡靠两侧，中间留出大片可玩地形
  const cxL = 44 + Math.round(rnd() * 36);
  const cxR = W - 44 - CASTLE_W - Math.round(rnd() * 36);
  const L0 = cxL - 24, L1 = cxL + CASTLE_W + 24;
  const R0 = cxR - 24, R1 = cxR + CASTLE_W + 24;
  const S = 56;
  const edgeL = Math.round(baseL + 8 + rnd() * 16);
  const edgeR = Math.round(baseR + 8 + rnd() * 16);

  const ys = new Float32Array(W + 1);
  const smooth = t => t * t * (3 - 2 * t);
  for (let x = 0; x <= W; x++) {
    let y;
    if (x <= L0 - S) y = edgeL;
    else if (x <= L0) { const t = smooth((x - (L0 - S)) / S); y = edgeL + (baseL - edgeL) * t; }
    else if (x <= L1) y = baseL;
    else if (x <= R0) {
      const raw = (x - L1) / (R0 - L1);
      const t = smooth(raw);
      y = baseL + (baseR - baseL) * t + dip * Math.sin(Math.PI * raw);
    }
    else if (x <= R1) y = baseR;
    else if (x <= R1 + S) { const t = smooth((x - R1) / S); y = baseR + (edgeR - baseR) * t; }
    else y = edgeR;
    ys[x] = Math.round(clamp(y, 282, 512));
  }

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
    guard.push({ x0: f.castleX[s] - 14, x1: f.castleX[s] + CASTLE_W + 14, baseY: f.baseY[s] });
  }
  for (let x = x0; x <= x1; x++) {
    const dx = x - cx;
    const inside = R * R - dx * dx;
    if (inside <= 0) continue;
    const ny = Math.min(508, Math.round(cy + Math.sqrt(inside)));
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
  const x0 = f.castleX[side] - 14, x1 = f.castleX[side] + CASTLE_W + 14;
  const y0 = f.originY[side] - 14, y1 = f.baseY[side] + 16;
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
