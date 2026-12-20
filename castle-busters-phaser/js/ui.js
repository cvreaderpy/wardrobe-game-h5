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

// 预设城堡快照（布局 Map + 英雄列表）
function presetSnapshot(preset) {
  const layout = new Map();
  preset.rows.forEach((row, r) => {
    for (let c = 0; c < CFG.cols; c++) {
      const ch = row[c];
      if (ch === 'S') layout.set(c + ',' + r, 'stone');
      else if (ch === 'W') layout.set(c + ',' + r, 'wood');
      else if (ch === 'R') layout.set(c + ',' + r, 'roof');
    }
  });
  return {
    name: preset.name,
    layout,
    heroes: preset.heroes.map(h => ({ id: h.id, c: h.c, r: h.r })),
  };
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
    UI.themeDesc.textContent = '每局随机选择战场；巨型地形（挡路巨峰 / 双子巨峰 / 锯齿山脉 / 天坑裂谷 / 天梯台地 / 巨浪山丘 / 石林尖峰 / 左·右屏石壁 / 孤峰擎天 / 高台绝壁）与站位随机变化，双方随机分配迷你小城堡直接开战。';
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
  for (const b of [UI.btnBattleSound, UI.menuSound]) {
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
  refreshMenuUI();

  UI.startBtn.addEventListener('click', () => { sfxUiClick(); hideMenu(); sceneRef.startSession({ mode: setupSel.mode, themeId: setupSel.themeId }); });
  UI.btnBattleMenu.addEventListener('click', () => { sfxUiClick(); showMenu(); });
  UI.btnBattleSound.addEventListener('click', toggleSound);
  if (UI.menuSound) UI.menuSound.addEventListener('click', toggleSound);
  window.addEventListener('pointerdown', () => { ensureAudio(); }, { passive: true });

  UI.btnRematch.addEventListener('click', () => {
    if (!state.p1Data || !state.p2Data) return;
    sfxUiClick();
    sceneRef.startBattle(state.p1Data, state.p2Data);
  });

  UI.btnRebuild.addEventListener('click', () => {
    sfxUiClick();
    sceneRef.startSession(state.config || { mode: setupSel.mode, themeId: setupSel.themeId });
  });
}
