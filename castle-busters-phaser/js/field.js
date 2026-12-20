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
  if (tmpl === 'twin') { baseL = 444 + rnd() * 18; baseR = 444 + rnd() * 18; dip = 26 + rnd() * 24; }
  else if (tmpl === 'left_high') { baseL = 414 + rnd() * 16; baseR = 462 + rnd() * 10; dip = 6 + rnd() * 16; }
  else if (tmpl === 'right_high') { baseL = 462 + rnd() * 10; baseR = 414 + rnd() * 16; dip = 6 + rnd() * 16; }
  else if (tmpl === 'mid_peak') { baseL = 456 + rnd() * 12; baseR = 456 + rnd() * 12; dip = -(48 + rnd() * 38); }
  else if (tmpl === 'valley') { baseL = 436 + rnd() * 16; baseR = 436 + rnd() * 16; dip = 34 + rnd() * 26; }
  else { baseL = 428 + rnd() * 30; baseR = 428 + rnd() * 30; dip = -16 + rnd() * 30; }
  baseL = Math.round(baseL);
  baseR = Math.round(baseR);
  dip = Math.round(dip);

  // 城堡水平站位也随机变化
  const cxL = 60 + Math.round(rnd() * 46);
  const cxR = W - 60 - CASTLE_W - Math.round(rnd() * 46);
  const L0 = cxL - 30, L1 = cxL + CASTLE_W + 30;
  const R0 = cxR - 30, R1 = cxR + CASTLE_W + 30;
  const S = 64;
  const edgeL = Math.round(baseL + 10 + rnd() * 16);
  const edgeR = Math.round(baseR + 10 + rnd() * 16);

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
    ys[x] = Math.round(clamp(y, 370, 522));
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
