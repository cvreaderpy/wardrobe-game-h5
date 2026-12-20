'use strict';

const M = Phaser.Physics.Matter.Matter;

// ---------- 启动场景：程序化生成全部纹理 ----------
class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    createAllTextures(this);
    this.scene.start('Main');
  }
}

// ---------- 主场景：Phaser 3 + Matter.js ----------
class MainScene extends Phaser.Scene {
  constructor() { super('Main'); }

  create() {
    sceneRef = this;
    this.cameras.main.setBackgroundColor('#0d1420');
    ensureBackgroundTex(this, 'jungle', 0);
    this.bg = this.add.image(W / 2, H / 2, 'bg_jungle_0').setDepth(0);
    this.terrainImg = null;
    this.terrainTexKey = null;
    this.fieldSeq = 0;
    this.groundBodies = [];
    this.groundDirty = false;
    this.cloudImgs = [];
    this.weather = null;
    this.previewGfx = this.add.graphics().setDepth(12);
    this.aimLabel = this.add.text(0, 0, '', {
      fontFamily: '"PingFang SC","Microsoft YaHei",sans-serif',
      fontSize: '14px', fontStyle: 'bold', color: '#ffd54f',
      backgroundColor: 'rgba(10,14,22,0.82)', padding: { x: 8, y: 4 },
    }).setDepth(22).setVisible(false);
    this.banner = this.add.text(W / 2, 150, '', {
      fontFamily: '"PingFang SC","Microsoft YaHei",sans-serif',
      fontSize: '40px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#1a2233', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(30).setAlpha(0);
    this.toDestroy = [];
    this.debrisEmitters = {};

    this.setupEmitters();
    this.setupPhysics();
    this.bindInput();
    initUI();
    this.startSession({ mode: 'pvp', themeId: 'random' });
    showMenu();
  }

  setupEmitters() {
    this.pSpark = this.add.particles(0, 0, 'px_spark', {
      emitting: false, lifespan: { min: 280, max: 620 }, speed: { min: 90, max: 380 },
      angle: { min: 0, max: 360 }, gravityY: 420, scale: { start: 0.55, end: 0.05 },
      alpha: { start: 1, end: 0 }, blendMode: 'ADD',
    }).setDepth(16);
    this.pFire = this.add.particles(0, 0, 'px_glow', {
      emitting: false, lifespan: { min: 200, max: 420 }, speed: { min: 10, max: 110 },
      scale: { start: 0.5, end: 1.6, ease: 'Quad.out' }, alpha: { start: 0.9, end: 0 },
      tint: [0xfff3c4, 0xffcf6b, 0xffb347, 0xff7043, 0xff5722], blendMode: 'ADD',
    }).setDepth(15);
    this.pSmoke = this.add.particles(0, 0, 'px_smoke', {
      emitting: false, lifespan: { min: 420, max: 850 }, speed: { min: 15, max: 80 },
      angle: { min: 190, max: 350 }, scale: { start: 0.28, end: 1.15 },
      alpha: { start: 0.5, end: 0 }, tint: [0x9aa3b2, 0xd8d2c2, 0x6e7684],
    }).setDepth(14);
    this.pTrail = this.add.particles(0, 0, 'px_glow', {
      emitting: false, lifespan: { min: 160, max: 280 }, speed: { min: 4, max: 22 },
      scale: { start: 0.34, end: 0.04 }, alpha: { start: 0.95, end: 0 },
      tint: [0xfff3c4, 0xffd06b, 0xff9a3c], blendMode: 'ADD',
    }).setDepth(15);
    this.pDirt = this.add.particles(0, 0, 'debris_stone', {
      emitting: false, lifespan: { min: 420, max: 820 }, speed: { min: 70, max: 260 },
      angle: { min: 200, max: 340 }, gravityY: 660, rotate: { min: 0, max: 360 },
      scale: { min: 0.28, max: 0.62 }, alpha: { start: 1, end: 0.15 },
    }).setDepth(13);
    this.pHeal = this.add.particles(0, 0, 'px_spark', {
      emitting: false, lifespan: { min: 350, max: 700 }, speed: { min: 30, max: 130 },
      angle: { min: 0, max: 360 }, gravityY: -140, scale: { start: 0.45, end: 0.05 },
      alpha: { start: 0.95, end: 0 }, tint: [0x9dffb0, 0xffffff, 0xfff59d], blendMode: 'ADD',
    }).setDepth(15);
  }

  // ---------- 空投补给 ----------
  spawnPickup() {
    if (!state || state.phase === 'over') return null;
    if (!state.pickups) state.pickups = [];
    const kind = PICKUP_IDS[Math.floor(Math.random() * PICKUP_IDS.length)];
    const def = PICKUPS[kind];
    const left = castleX(0) + CASTLE_W + 24;
    const right = castleX(1) - 24;
    const span = Math.max(30, right - left);
    let x = left + span * (0.15 + Math.random() * 0.7);
    for (let tries = 0; tries < 20; tries++) {
      const cand = left + Math.random() * span;
      let clash = false;
      for (const p of state.pickups) if (Math.abs(p.x - cand) < 42) { clash = true; break; }
      // 避开巨型山体：补给只出现在低空/谷地，山太高就换位置
      if (terrainAt(cand) > 150 && !clash) { x = cand; break; }
      x = cand;
    }
    let y = 70 + Math.random() * 150;
    const maxY = terrainAt(x) - 46;
    if (y > maxY) y = Math.max(52, maxY);
    let col = 0xffffff;
    try { col = parseInt(def.color.slice(1), 16); } catch (e) {}
    const glow = this.add.image(x, y, 'px_glow').setDepth(10).setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0).setScale(0.95).setTint(col);
    const img = this.add.image(x, y, def.tex).setDepth(11).setScale(0.2);
    const pickup = { kind, def, x, y0: y, img, glow, phase: Math.random() * 6.28, taken: false };
    this.tweens.add({ targets: img, scale: 0.92, duration: 300, ease: 'Back.out' });
    this.tweens.add({ targets: glow, alpha: 0.6, duration: 300 });
    state.pickups.push(pickup);
    return pickup;
  }

  updatePickups(time) {
    if (!state || !state.pickups) return;
    const t = time * 0.001;
    for (const p of state.pickups) {
      if (p.taken) continue;
      const yy = p.y0 + Math.sin(t * 2.2 + p.phase) * 7;
      p.img.setPosition(p.x, yy);
      p.glow.setPosition(p.x, yy).setAlpha(0.42 + Math.sin(t * 3.4 + p.phase) * 0.16);
    }
  }

  clearPickups() {
    if (!state || !state.pickups) return;
    for (const p of state.pickups) {
      if (p.img) p.img.destroy();
      if (p.glow) p.glow.destroy();
    }
    state.pickups = [];
  }

  collectPickup(pickup, side) {
    if (!state || !pickup || pickup.taken) return;
    pickup.taken = true;
    const idx = state.pickups.indexOf(pickup);
    if (idx >= 0) state.pickups.splice(idx, 1);
    const px = pickup.x, py = pickup.img.y;
    pickup.img.destroy();
    pickup.glow.destroy();
    const castle = state.castles[side];
    sfxPickup();
    this.pSpark.explode(10, px, py);
    if (pickup.kind === 'ammo') {
      const pool = castle.heroes.filter(h => h.alive && h.ammo < h.def.ammoMax);
      if (pool.length) {
        const h = pool[Math.floor(Math.random() * pool.length)];
        h.ammo++;
        this.floater(px, py - 18, `${h.def.name} 弹药 +1`, '#ffd54f');
      } else if (castle.chassis && !castle.chassis.removed && castle.chassis.hp > 0) {
        // 全员满弹时转为整备：底座 +20 生命
        const amt = Math.min(16, castle.chassis.maxHp - castle.chassis.hp);
        castle.chassis.hp += amt;
        this.floater(px, py - 18, amt > 0 ? `弹药已满 · 底座 +${amt}` : '弹药已满', '#ffd54f');
      }
    } else if (pickup.kind === 'repair') {
      let n = 0;
      for (const b of castle.blocks) {
        if (b.alive && !b.removed && b.hp < b.maxHp) {
          b.hp = Math.min(b.maxHp, b.hp + 18);
          this.applyBlockTint(b);
          n++;
        }
      }
      if (castle.chassis && !castle.chassis.removed && castle.chassis.hp > 0) {
        castle.chassis.hp = Math.min(castle.chassis.maxHp, castle.chassis.hp + 20);
        n++;
      }
      this.pHeal.explode(12, px, py);
      this.floater(px, py - 18, `城堡修复 +${n}`, '#81c784');
    } else if (pickup.kind === 'power') {
      state.buffs[side].powerShots++;
      this.floater(px, py - 18, '下一发强化 ×1.4', '#ff8a65');
    }
    if (state.stats) state.stats.pickups[side]++;
    state.uiDirty = true;
    syncBattleUI();
  }

  // 爆炸改变地形后：重绘前景层，并在下一帧重建地面刚体
  onTerrainChanged() {
    if (!state || !state.field || !this.terrainTexKey) return;
    redrawTerrainTex(this, this.terrainTexKey, state.field, state.field.themeId);
    this.groundDirty = true;
  }

  debrisEmitter(tex) {
    if (!this.debrisEmitters[tex]) {
      this.debrisEmitters[tex] = this.add.particles(0, 0, tex, {
        emitting: false, lifespan: { min: 550, max: 1000 }, speed: { min: 80, max: 280 },
        angle: { min: 185, max: 355 }, gravityY: 620, rotate: { min: 0, max: 360 },
        scale: { min: 0.45, max: 0.95 }, alpha: { start: 1, end: 0.15 },
      }).setDepth(13);
    }
    return this.debrisEmitters[tex];
  }

  setupPhysics() {
    this.matter.world.on('collisionstart', this.onCollisionStart, this);
  }

  // ---------- 地面刚体（按地形剖面分段生成静态矩形） ----------
  buildGroundBodies(field) {
    for (const g of this.groundBodies) {
      try { this.matter.world.remove(g); } catch (e) {}
    }
    this.groundBodies = [];
    const CW = 8;
    const bottom = H + 140;
    for (let x = 0; x < W; x += CW) {
      let top = 0;
      for (let k = 0; k < CW; k++) top += field.ys[Math.min(W, x + k)];
      top = top / CW;
      const h = bottom - top;
      const body = this.matter.add.rectangle(x + CW / 2, top + h / 2, CW, h, {
        isStatic: true, friction: 1, label: 'ground',
      });
      body.kind = 'ground';
      this.groundBodies.push(body);
    }
  }

  // ---------- 应用每局战场：主题背景变体 + 地形前景 + 地面物理 + 天气 ----------
  applyField(field) {
    const theme = THEMES[field.themeId] || THEMES.jungle;
    this.themeId = theme.id;
    this.bg.setTexture(ensureBackgroundTex(this, theme.id, field.variant));

    if (this.terrainTexKey) {
      try { this.textures.remove(this.terrainTexKey); } catch (e) {}
    }
    this.terrainTexKey = 'terrain_fg_' + (this.fieldSeq++);
    createTerrainTex(this, this.terrainTexKey, field, theme.id);
    if (this.terrainImg) this.terrainImg.destroy();
    this.terrainImg = this.add.image(W / 2, H / 2, this.terrainTexKey).setDepth(2);

    this.buildGroundBodies(field);
    this.groundDirty = false;

    for (const c of this.cloudImgs) c.destroy();
    this.cloudImgs = [];
    if (theme.id === 'jungle' || theme.id === 'desert' || theme.id === 'snow') {
      for (let i = 0; i < 4; i++) {
        const cx = Math.random() * (W + 200) - 100;
        const cy = 40 + Math.random() * 120;
        const img = this.add.image(cx, cy, 'px_smoke').setDepth(1)
          .setScale(1.6 + Math.random() * 1.2, 0.5 + Math.random() * 0.25).setAlpha(0.75);
        this.tweens.add({ targets: img, x: cx + 400, duration: 30000 + Math.random() * 20000, repeat: -1 });
        this.cloudImgs.push(img);
      }
    }
    if (this.weather) { this.weather.destroy(); this.weather = null; }
    const w = theme.weather;
    if (w === 'snow') {
      this.weather = this.add.particles(0, 0, 'px_dot', {
        x: { min: 0, max: W }, y: -10, lifespan: 9000, speedY: { min: 24, max: 52 }, speedX: { min: -22, max: 22 },
        scale: { min: 0.28, max: 0.75 }, alpha: { start: 0.9, end: 0.45 }, frequency: 140, quantity: 1,
      }).setDepth(9);
    } else if (w === 'sand') {
      this.weather = this.add.particles(0, 0, 'px_dot', {
        x: -10, y: { min: 120, max: 500 }, lifespan: 6000, speedX: { min: 90, max: 200 }, speedY: { min: 2, max: 14 },
        scale: { min: 0.16, max: 0.5 }, alpha: { start: 0.55, end: 0.1 }, tint: 0xe6c88a, frequency: 90, quantity: 1,
      }).setDepth(9);
    } else if (w === 'ember') {
      this.weather = this.add.particles(0, 0, 'px_spark', {
        x: { min: 0, max: W }, y: H + 10, lifespan: 6000, speedY: { min: -70, max: -24 }, speedX: { min: -20, max: 20 },
        scale: { min: 0.12, max: 0.38 }, alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', frequency: 120, quantity: 1,
      }).setDepth(9);
    } else if (w === 'firefly') {
      this.weather = this.add.particles(0, 0, 'px_spark', {
        x: { min: 0, max: W }, y: { min: 80, max: 460 }, lifespan: 5000,
        speedX: { min: -16, max: 16 }, speedY: { min: -12, max: 12 },
        scale: { min: 0.12, max: 0.34 }, alpha: { start: 0.9, end: 0 }, tint: 0xd4ff7a, blendMode: 'ADD',
        frequency: 160, quantity: 1,
      }).setDepth(9);
    } else if (w === 'leaves') {
      this.weather = this.add.particles(0, 0, 'debris_wood', {
        x: { min: 0, max: W + 100 }, y: -10, lifespan: 7000, speedY: { min: 34, max: 70 }, speedX: { min: -50, max: -14 },
        rotate: { min: 0, max: 360 }, scale: { min: 0.16, max: 0.34 }, alpha: { start: 0.85, end: 0.5 },
        tint: 0x7ec850, frequency: 260, quantity: 1,
      }).setDepth(9);
    }
  }

  // ---------- 清理 ----------
  clearBattleObjects() {
    if (state) {
      this.clearPickups();
      for (const s of (state.shots || [])) this.destroyShot(s);
      state.shots = [];
      for (const c of (state.castles || [])) {
        for (const b of c.blocks) {
          if (!b.removed) {
            if (b.img && b.img.body) { try { this.matter.world.remove(b.img.body); } catch (e) {} }
            if (b.img) b.img.destroy();
            b.removed = true;
          }
        }
        for (const h of c.heroes) {
          if (!h.removed) {
            if (h.img && h.img.body) { try { this.matter.world.remove(h.img.body); } catch (e) {} }
            if (h.img) h.img.destroy();
            h.removed = true;
          }
        }
        if (c.chassis && !c.chassis.removed) {
          try { this.matter.world.remove(c.chassis.body); } catch (e) {}
          if (c.chassis.img) c.chassis.img.destroy();
          c.chassis.removed = true;
        }
      }
      state.castles = [];
    }
    this.toDestroy = [];
    if (this.previewGfx) this.previewGfx.clear();
    if (this.aimLabel) this.aimLabel.setVisible(false);
  }

  // ---------- 会话 ----------
  startSession(config) {
    const themeId = config.themeId === 'random'
      ? THEME_IDS[Math.floor(Math.random() * THEME_IDS.length)]
      : (THEMES[config.themeId] ? config.themeId : 'volcano');
    this.clearBattleObjects();
    const field = generateField(themeId);
    state = {
      screen: 'battle',
      phase: 'aim',
      config: { mode: config.mode, themeId: config.themeId },
      theme: THEMES[themeId],
      field,
      presetNames: ['', ''],
      castles: [],
      p1Data: null,
      p2Data: null,
      turn: 0,
      round: 1,
      shots: [],
      pickups: [],
      buffs: [{ powerShots: 0 }, { powerShots: 0 }],
      stats: freshStats(),
      overReason: null,
      _pickupSpawned: false,
      reducedMotion: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
      activeHeroIds: [null, null],
      aimHero: null,
      aimMuzzle: null,
      aimAngle: 45,
      aimPower: 65,
      aimFacing: 1,
      drag: null,
      previewPts: null,
      winner: null,
      settleTimer: 0,
      aiPlanned: false,
      aiTimer: 0,
      uiDirty: false,
    };
    this.applyField(field);
    // 双方随机分配预设小城堡（尽量不同款），直接开战
    const n = CASTLE_PRESETS.length;
    const i1 = Math.floor(Math.random() * n);
    let i2 = Math.floor(Math.random() * (n - 1));
    if (i2 >= i1) i2++;
    const p1 = presetSnapshot(CASTLE_PRESETS[i1]);
    const p2 = presetSnapshot(CASTLE_PRESETS[i2]);
    state.presetNames = [p1.name, p2.name];
    this.startBattle(p1, p2);
    this.showBanner(`地形：${field.name}`);
  }

  resetBattleCamera() {
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    cam.setZoom(1);
    cam.centerOn(W / 2, H / 2);
  }

  showBanner(text) {
    const cam = this.cameras.main;
    const z = cam.zoom || 1;
    const midX = cam.scrollX + cam.width / 2;
    const midY = cam.scrollY + cam.height / 2;
    const topY = midY - (cam.height / 2) / z;
    const wx = midX;
    const wy = topY + 46 / z;
    this.banner.setText(text).setAlpha(1).setScale(0.8 / z).setPosition(wx, wy + 24 / z);
    this.tweens.killTweensOf(this.banner);
    this.tweens.add({ targets: this.banner, scale: 1 / z, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: this.banner, alpha: 0, y: wy - 8 / z, delay: 650, duration: 350 });
  }

  // ---------- 输入 ----------
  bindInput() {
    this.input.on('pointerdown', (p) => {
      if (UI.menu.classList.contains('show')) return;
      if (!state || state.screen !== 'battle') return;
      if (!canHumanAct()) return;
      if (state.drag && state.drag.active) return;
      state.drag = { active: true, moved: false, startX: p.x, startY: p.y, x: p.x, y: p.y };
    });
    this.input.on('pointermove', (p) => {
      if (UI.menu.classList.contains('show')) return;
      if (!state || state.screen !== 'battle') return;
      if (!state.drag || !state.drag.active) return;
      state.drag.x = p.x;
      state.drag.y = p.y;
      if (!state.drag.moved) {
        if (Math.hypot(p.x - state.drag.startX, p.y - state.drag.startY) > 8) state.drag.moved = true;
        else return;
      }
      this.aimFromPointer(p.x, p.y);
    });
    const end = () => {
      if (!state || state.screen !== 'battle') return;
      if (!state.drag || !state.drag.active) return;
      const moved = state.drag.moved;
      state.drag = null;
      if (moved && canHumanAct()) {
        fireActive();
      } else {
        state.previewPts = null;
        if (this.previewGfx) this.previewGfx.clear();
        if (this.aimLabel) this.aimLabel.setVisible(false);
      }
    };
    this.input.on('pointerup', end);
    this.input.on('pointerupoutside', end);
  }
}
