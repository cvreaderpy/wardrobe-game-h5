'use strict';

// ---------- 全局引用 ----------
let sceneRef = null;
let state = null;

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
  p1Ghost: document.getElementById('p1Ghost'),
  p2Ghost: document.getElementById('p2Ghost'),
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
  crewBonus: document.getElementById('crewBonus'),
  heroCards: document.getElementById('heroCards'),
  btnBattleSound: document.getElementById('btnBattleSound'),
  btnBattleMenu: document.getElementById('btnBattleMenu'),
  tutHint: document.getElementById('tutHint'),
  overBar: document.getElementById('overBar'),
  overText: document.getElementById('overText'),
  overStats: document.getElementById('overStats'),
  menuSound: document.getElementById('menuSound'),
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

// ---------- 本地存储（隐私模式/写满时静默降级） ----------
const Store = {
  get(key, def) {
    try {
      const raw = localStorage.getItem('cbp_' + key);
      return raw == null ? def : JSON.parse(raw);
    } catch (e) { return def; }
  },
  set(key, val) {
    try { localStorage.setItem('cbp_' + key, JSON.stringify(val)); } catch (e) {}
  },
};

function freshStats() {
  return { shots: [0, 0], dmg: [0, 0], destroyed: [0, 0], pickups: [0, 0], bestHit: 0 };
}

// 阵容加成：每名存活英雄 +4%，鼓手光环额外 +15%
function sideDamageMult(side) {
  if (!state || !state.castles || !state.castles[side]) return 1;
  const c = state.castles[side];
  const alive = c.heroes.filter(h => h.alive).length;
  let m = 1 + alive * CFG.crewBonusPerHero;
  for (const h of c.heroes) {
    if (h.alive && h.def.auraDmg) m += h.def.auraDmg;
  }
  return m;
}

// ---------- 小工具 ----------
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function distToRect(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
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

// ---------- 建造界面 ----------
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
      if (!state || state.screen !== 'build') return;
      state.build.selected = { kind: 'block', id };
      sfxUiClick();
      updateBuildUI();
      sceneRef.refreshBuildGhost();
    });
    UI.palette.appendChild(btn);
  }
  const er = document.createElement('button');
  er.className = 'chip';
  er.dataset.kind = 'erase';
  er.textContent = '橡皮擦';
  er.title = '点击已放置的方块或英雄将其移除';
  er.addEventListener('click', () => {
    if (!state || state.screen !== 'build') return;
    state.build.selected = { kind: 'erase' };
    sfxUiClick();
    updateBuildUI();
    sceneRef.refreshBuildGhost();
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
      if (!state || state.screen !== 'build') return;
      state.build.selected = { kind: 'hero', id: h.id };
      sfxUiClick();
      updateBuildUI();
      sceneRef.refreshBuildGhost();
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
  if (!state || state.screen !== 'build') return;
  if (!validateBuildCell(c, r)) { sfxDenied(); return; }
  const B = state.build;
  const sel = B.selected;
  const key = c + ',' + r;
  if (sel.kind === 'erase') sfxRemove(); else sfxPlace();
  if (sel.kind === 'erase') {
    const h = cellHeroAt(c, r);
    if (h) {
      B.heroes = B.heroes.filter(x => x !== h);
    } else {
      B.layout.delete(key);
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
  sceneRef.renderBuildPreview();
  updateBuildUI();
  setBuildHint(`已放置：${B.layout.size} 块建筑，${B.heroes.length} 名英雄`);
}

function finishBuild() {
  if (!state || state.screen !== 'build' || !state.build) return;
  const B = state.build;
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
    sceneRef.startBattle(snapshot, defaultBuildData());
  } else if (B.side === 0) {
    sceneRef.startBuild(1, { p1Data: snapshot });
  } else {
    sceneRef.startBattle(B.p1Data, snapshot);
  }
}

// ---------- 战斗 HUD ----------
function castlePct(c) {
  let hp = 0;
  if (c.chassis && !c.chassis.removed && c.chassis.hp > 0) hp += c.chassis.hp;
  for (const b of c.blocks) {
    if (b.alive) hp += Math.max(0, b.hp);
  }
  return c.totalMax > 0 ? clamp(hp / c.totalMax, 0, 1) : 0;
}

function renderHeroCards() {
  const castle = state.castles[state.turn];
  const human = !(state.config.mode === 'ai' && state.turn === 1);
  const canAct = state.phase === 'aim' && human;
  let html = '';
  for (const h of castle.heroes) {
    const active = state.activeHeroIds[state.turn] === h.id;
    const dis = !canAct || !h.alive || h.ammo <= 0;
    const status = h.alive ? `弹药 ${h.ammo}/${h.def.ammoMax}` : '阵亡';
    const hpPct = Math.max(0, Math.round((h.hp / h.maxHp) * 100));
    const hpTxt = h.alive && h.hp < h.maxHp ? ` · 生命 ${h.hp}/${h.maxHp}` : '';
    const pip = h.def.auraDmg ? '★ ' : (h.def.heal ? '✚ ' : '');
    html += `<button class="hcard${active ? ' active' : ''}${!h.alive ? ' dead' : ''}" data-hero="${h.id}" ${dis ? 'disabled' : ''}>
      <div class="hname"><span>${pip}${h.def.name}</span><span class="ammo">${status}</span></div>
      <div class="hwpn">${h.def.weapon}${hpTxt}</div>
      <div class="hdesc">${h.def.desc}</div>
      <div class="hhp"><i style="width:${hpPct}%"></i></div>
    </button>`;
  }
  UI.heroCards.innerHTML = html;
  for (const btn of UI.heroCards.querySelectorAll('.hcard')) {
    btn.addEventListener('click', () => {
      if (!state || state.screen !== 'battle' || state.phase !== 'aim') return;
      if (state.config.mode === 'ai' && state.turn === 1) return;
      const hid = btn.dataset.hero;
      const castle2 = state.castles[state.turn];
      const hero = castle2.heroes.find(h => h.id === hid);
      if (!hero || !hero.alive || hero.ammo <= 0) return;
      state.activeHeroIds[state.turn] = hid;
      sfxUiClick();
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
  if (!c0 || !c1) return;
  const f0 = castlePct(c0), f1 = castlePct(c1);
  UI.p1Pct.textContent = Math.round(f0 * 100) + '%';
  UI.p2Pct.textContent = Math.round(f1 * 100) + '%';
  UI.p1Bar.style.width = (f0 * 100) + '%';
  UI.p2Bar.style.width = (f1 * 100) + '%';
  UI.p1Ghost.style.width = (f0 * 100) + '%';
  UI.p2Ghost.style.width = (f1 * 100) + '%';
  UI.team0.classList.toggle('low', f0 > 0 && f0 < 0.3);
  UI.team1.classList.toggle('low', f1 > 0 && f1 < 0.3);
  UI.p1Name.textContent = TEAMS[0].name + '（玩家 1）';
  UI.p2Name.textContent = TEAMS[1].name + (state.config.mode === 'ai' ? '（AI）' : '（玩家 2）');
  UI.roundInfo.textContent = `第 ${state.round}/${CFG.maxRounds} 回合`;
  if (UI.crewBonus) {
    const m0 = Math.round((sideDamageMult(0) - 1) * 100);
    const m1 = Math.round((sideDamageMult(1) - 1) * 100);
    UI.crewBonus.textContent = `阵容加成 蓝 +${m0}% · 红 +${m1}%`;
  }
  const ai = state.config.mode === 'ai' && state.turn === 1;
  UI.turnInfo.textContent = state.phase === 'over' ? '结束' : `${TEAMS[state.turn].name}${ai ? '（AI）' : ''}回合`;
  UI.team0.classList.toggle('active', state.phase !== 'over' && state.turn === 0);
  UI.team1.classList.toggle('active', state.phase !== 'over' && state.turn === 1);
  renderHeroCards();
  state.uiDirty = false;
}

function showOverUI() {
  const w = state.winner;
  let text = '平局！';
  if (w >= 0) {
    const isAIWin = w === 1 && state.config.mode === 'ai';
    text = isAIWin ? 'AI 获胜！' : `${TEAMS[w].name}（玩家 ${w + 1}）获胜！`;
  }
  if (state.overReason === 'rounds') text = `回合耗尽！${text}`;
  UI.overText.textContent = text;
  if (UI.overStats) {
    const st = state.stats || freshStats();
    const line = (i) => `${TEAMS[i].name}：出炮 ${st.shots[i]} 次 · 摧毁方块 ${st.destroyed[i]} 块 · 造成伤害 ${Math.round(st.dmg[i])} · 拾取补给 ${st.pickups[i]}`;
    UI.overStats.innerHTML = line(0) + '<br>' + line(1) + (st.bestHit > 0 ? `<br>最高单发伤害：${Math.round(st.bestHit)}` : '');
  }
  UI.overBar.style.display = '';
}

// ---------- 菜单 ----------
function renderChips(container, options, selKey) {
  container.innerHTML = '';
  for (const opt of options) {
    const btn = document.createElement('button');
    btn.className = 'chip small' + (setupSel[selKey] === opt.id ? ' active' : '');
    btn.textContent = opt.name;
    btn.addEventListener('click', () => {
      setupSel[selKey] = opt.id;
      sfxUiClick();
      refreshMenuUI();
    });
    container.appendChild(btn);
  }
}

function refreshMenuUI() {
  renderChips(UI.modeChips, MODE_OPTIONS, 'mode');
  renderChips(UI.themeChips, THEME_OPTIONS, 'themeId');
  if (setupSel.themeId === 'random') {
    UI.themeDesc.textContent = '每局随机选择战场；山景构图、地形剖面（双丘 / 高台 / 中央山丘 / 深谷等）与城堡站位都会随机变化。';
  } else {
    const th = THEMES[setupSel.themeId];
    UI.themeDesc.textContent = th ? `${th.name}：${th.desc}；每局随机山景构图、地形与城堡站位。` : '';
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
let uiInited = false;
function showTutorial() {
  if (UI.tutHint) UI.tutHint.classList.add('show');
}
function hideTutorial() {
  if (UI.tutHint) UI.tutHint.classList.remove('show');
}

function syncSoundButtons() {
  const label = `音效：${soundOn ? '开' : '关'}`;
  for (const b of [UI.btnSound, UI.btnBattleSound, UI.menuSound]) {
    if (b) b.textContent = label;
  }
}

function toggleSound() {
  soundOn = !soundOn;
  Store.set('sound', soundOn);
  syncSoundButtons();
  if (soundOn) playTone(660, 0.12, 'triangle', 0.15);
}

function initUI() {
  if (uiInited) return;
  uiInited = true;
  soundOn = Store.get('sound', true) !== false;
  syncSoundButtons();
  buildPalettes();
  refreshMenuUI();

  UI.startBtn.addEventListener('click', () => { sfxUiClick(); hideMenu(); sceneRef.startSession({ mode: setupSel.mode, themeId: setupSel.themeId }); });
  UI.btnMenu.addEventListener('click', () => { sfxUiClick(); showMenu(); });
  UI.btnBattleMenu.addEventListener('click', () => { sfxUiClick(); showMenu(); });
  UI.btnSound.addEventListener('click', toggleSound);
  UI.btnBattleSound.addEventListener('click', toggleSound);
  if (UI.menuSound) UI.menuSound.addEventListener('click', toggleSound);
  window.addEventListener('pointerdown', () => { ensureAudio(); }, { passive: true });
  UI.btnBuildNext.addEventListener('click', () => { sfxUiClick(); finishBuild(); });

  UI.btnAuto.addEventListener('click', () => {
    if (!state || state.screen !== 'build') return;
    sfxUiClick();
    const data = defaultBuildData();
    state.build.layout = data.layout;
    state.build.heroes = data.heroes;
    sceneRef.renderBuildPreview();
    updateBuildUI();
    setBuildHint('已恢复默认示例布局，可继续修改');
  });

  UI.btnClear.addEventListener('click', () => {
    if (!state || state.screen !== 'build') return;
    sfxUiClick();
    state.build.layout.clear();
    state.build.heroes = [];
    sceneRef.renderBuildPreview();
    updateBuildUI();
    setBuildHint('已清空，点击网格重新搭建');
  });

  UI.btnRematch.addEventListener('click', () => {
    if (!state.p1Data || !state.p2Data) return;
    sfxUiClick();
    sceneRef.startBattle(state.p1Data, state.p2Data);
  });

  UI.btnRebuild.addEventListener('click', () => {
    sfxUiClick();
    sceneRef.startBuild(0, null);
  });
}
