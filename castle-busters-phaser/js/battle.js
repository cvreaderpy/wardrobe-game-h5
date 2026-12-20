'use strict';

// ---------- 战斗相关全局辅助 ----------
function getActiveHero() {
  if (!state || !state.castles || !state.castles[state.turn]) return null;
  const castle = state.castles[state.turn];
  const id = state.activeHeroIds[state.turn];
  return castle.heroes.find(h => h.id === id && h.alive) || null;
}

function updateAimFromHero() {
  if (!state) return;
  const hero = getActiveHero();
  state.aimHero = hero;
  if (sceneRef) {
    state.previewPts = null;
    if (sceneRef.previewGfx) sceneRef.previewGfx.clear();
    if (sceneRef.aimLabel) sceneRef.aimLabel.setVisible(false);
  }
  if (!hero) { state.aimMuzzle = null; return; }
  const dir = state.turn === 0 ? 1 : -1;
  state.aimFacing = dir;
  state.aimAngle = 45;
  state.aimPower = 65;
  state.aimMuzzle = { x: hero.img.x + dir * 5, y: hero.img.y - 6 };
}

function canHumanAct() {
  if (!state || state.screen !== 'battle' || state.phase !== 'aim') return false;
  if (state.config.mode === 'ai' && state.turn === 1) return false;
  const hero = getActiveHero();
  return !!hero && hero.ammo > 0;
}

function fireActive() {
  const S = sceneRef;
  if (!state || state.phase !== 'aim') return;
  const hero = getActiveHero();
  if (!hero || !state.aimMuzzle || hero.ammo <= 0) return;
  hero.ammo--;
  const def = hero.def;
  const mult = sideDamageMult(hero.side);
  let powerShot = false;
  if (state.buffs[hero.side].powerShots > 0) {
    state.buffs[hero.side].powerShots--;
    powerShot = true;
  }
  const rad = state.aimAngle * Math.PI / 180;
  const dir = state.aimFacing;
  const speed = (state.aimPower / 100) * CFG.maxSpeed;
  const muzzle = state.aimMuzzle;
  const n = def.shots || 1;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * ((def.spread || 0) * Math.PI / 180);
    const a = rad + off;
    const vx = dir * Math.cos(a) * speed;
    const vy = -Math.sin(a) * speed;
    const img = S.matter.add.image(muzzle.x, muzzle.y, def.shotTex, null, {
      shape: { type: 'circle', radius: def.shotRadius },
      isSensor: true, frictionAir: 0, label: 'shot',
    });
    img.setDepth(11);
    const body = img.body;
    body.kind = 'shot';
    body.side = hero.side;
    const shot = {
      img, body, owner: state.turn, def, mult, powerShot,
      pierce: def.pierce || 0, ignored: new Set(), age: 0, trailT: 0, removed: false, escaped: false,
    };
    body.ref = shot;
    M.Body.setVelocity(body, { x: vx, y: vy });
    state.shots.push(shot);
  }
  state.drag = null;
  state.previewPts = null;
  state.phase = 'flying';
  if (S.previewGfx) S.previewGfx.clear();
  if (S.aimLabel) S.aimLabel.setVisible(false);
  sfxFire();
  hideTutorial();
  Store.set('tut', true);
  if (state.stats) state.stats.shots[hero.side]++;
  for (const s of state.shots) {
    S.pSpark.explode(5, s.body.position.x, s.body.position.y);
    S.pSmoke.explode(1, s.body.position.x, s.body.position.y);
  }
  syncBattleUI();
}

// ---------- 方法挂载到主场景原型 ----------
Object.assign(MainScene.prototype, {

  blockTexture(type, side) {
    if (type === 'stone') return 'block_stone';
    if (type === 'wood') return 'block_wood';
    return side === 0 ? 'block_roof_blue' : 'block_roof_red';
  },

  startBattle(p1Data, p2Data) {
    this.clearBattleObjects();
    this.resetBattleCamera();
    state.p1Data = {
      name: p1Data.name || '',
      layout: new Map(p1Data.layout),
      heroes: p1Data.heroes.map(h => ({ id: h.id, c: h.c, r: h.r })),
    };
    state.p2Data = {
      name: p2Data.name || '',
      layout: new Map(p2Data.layout),
      heroes: p2Data.heroes.map(h => ({ id: h.id, c: h.c, r: h.r })),
    };
    state.presetNames = [state.p1Data.name, state.p2Data.name];
    state.theme = null;
    state.castles = [this.createCastle(0, state.p1Data), this.createCastle(1, state.p2Data)];
    state.screen = 'battle';
    state.phase = 'aim';
    state.turn = 0;
    state.round = 1;
    this.clearPickups();
    state.shots = [];
    state.pickups = [];
    state.buffs = [{ powerShots: 0 }, { powerShots: 0 }];
    state.stats = freshStats();
    state.overReason = null;
    state._pickupSpawned = false;
    state.activeHeroIds = [null, null];
    state.winner = null;
    state.settleTimer = 0;
    state.aiPlanned = false;
    state.aiTimer = 0;
    state.previewPts = null;
    state.drag = null;
    state.uiDirty = false;
    UI.battlePanel.style.display = '';
    UI.battleHud.style.display = '';
    UI.overBar.style.display = 'none';
    this.beginTurn(0, true);
  },

  createCastle(side, data) {
    const originX = castleX(side), originY = originYOf(side);
    const castle = { side, blocks: [], heroes: [], chassis: null, totalMax: 0 };
    let totalMax = 0;
    for (const [key, type] of data.layout) {
      const parts = key.split(',');
      const c = +parts[0], r = +parts[1];
      const def = BLOCK_TYPES[type];
      if (!def) continue;
      const x = originX + c * CELL + CELL / 2;
      const y = originY + r * CELL + CELL / 2;
      const density = type === 'stone' ? 1.1 : type === 'wood' ? 0.55 : 0.5;
      const img = this.matter.add.image(x, y, this.blockTexture(type, side), null, {
        shape: { type: 'rectangle', width: CELL - 1, height: CELL },
        friction: 0.85, frictionStatic: 1, restitution: 0.02, density, frictionAir: 0.01,
        label: 'block',
      });
      img.setDepth(5);
      const b = {
        side, col: c, row: r, type, hp: def.hp, maxHp: def.hp,
        alive: true, img, removed: false,
      };
      img.body.kind = 'block';
      img.body.ref = b;
      img.body.side = side;
      M.Sleeping.set(img.body, true);
      castle.blocks.push(b);
      totalMax += def.hp;
    }
    // 底座：静态刚体 + 外观贴图
    const chW = CASTLE_W + CFG.chassisOverhang * 2;
    const chH = CFG.chassisH;
    const chCx = originX + CASTLE_W / 2;
    const chCy = originY + CFG.rows * CELL + chH / 2;
    const chBody = this.matter.add.rectangle(chCx, chCy, chW, chH, {
      isStatic: true, friction: 1, label: 'chassis',
    });
    const chImg = this.add.image(chCx, originY + CFG.rows * CELL - 2,
      side === 0 ? 'chassis_blue' : 'chassis_red').setOrigin(0.5, 0).setDepth(4);
    const chassis = {
      side, hp: CFG.chassisHp, maxHp: CFG.chassisHp,
      cx: chCx, cy: chCy, w: chW, h: chH, body: chBody, img: chImg, removed: false,
    };
    chBody.kind = 'chassis';
    chBody.ref = chassis;
    chBody.side = side;
    castle.chassis = chassis;
    totalMax += CFG.chassisHp;
    // 英雄
    for (const hp of data.heroes) {
      const def = HERO_MAP[hp.id];
      if (!def) continue;
      const x = originX + hp.c * CELL + CELL / 2;
      const y = originY + hp.r * CELL + CELL - 6;
      const img = this.matter.add.image(x, y, `hero_${side}_${hp.id}`, null, {
        shape: { type: 'rectangle', width: 8, height: 12 },
        friction: 0.9, frictionStatic: 1, restitution: 0.05, density: 0.75, frictionAir: 0.01,
        label: 'hero',
      });
      img.setDepth(7);
      const h = {
        id: hp.id, def, side, hp: CFG.heroHp, maxHp: CFG.heroHp,
        ammo: def.startAmmo, alive: true, img, removed: false,
      };
      img.body.kind = 'hero';
      img.body.ref = h;
      img.body.side = side;
      M.Sleeping.set(img.body, true);
      castle.heroes.push(h);
    }
    castle.totalMax = totalMax;
    return castle;
  },

  beginTurn(side, first) {
    state.turn = side;
    state.phase = 'aim';
    state.drag = null;
    state.previewPts = null;
    state.aiPlanned = false;
    state.aiTimer = 0;
    if (this.previewGfx) this.previewGfx.clear();
    if (this.aimLabel) this.aimLabel.setVisible(false);
    const castle = state.castles[side];
    let hero = castle.heroes.find(h => h.alive && h.id === state.activeHeroIds[side] && h.ammo > 0);
    if (!hero) hero = castle.heroes.find(h => h.alive && h.ammo > 0);
    if (!hero) {
      for (const h of castle.heroes) {
        if (h.alive) h.ammo = Math.min(h.def.ammoMax, h.ammo + 1);
      }
      hero = castle.heroes.find(h => h.alive && h.ammo > 0) || null;
    }
    state.activeHeroIds[side] = hero ? hero.id : null;
    updateAimFromHero();
    syncBattleUI();
    const ai = state.config.mode === 'ai' && side === 1;
    let extra = '';
    if (state._pickupSpawned) { extra = ' · 空投补给！'; state._pickupSpawned = false; }
    this.showBanner(`${TEAMS[side].name}${ai ? '（AI）' : ''}回合${extra}`);
    sfxTurn();
    if (!ai && Store.get('tut', false) !== true) showTutorial();
    else hideTutorial();
  },

  nextTurn() {
    const next = 1 - state.turn;
    if (next === 0) {
      if (state.round >= CFG.maxRounds) {
        this.finishByRounds();
        return;
      }
      state.round++;
      for (const castle of state.castles) {
        for (const h of castle.heroes) {
          if (h.alive) h.ammo = Math.min(h.def.ammoMax, h.ammo + 1);
        }
      }
      if (state.round % CFG.pickupInterval === 0) {
        this.spawnPickup();
        if (state.round >= 4 && state.pickups.length < 2) this.spawnPickup();
        state._pickupSpawned = true;
      }
    }
    this.beginTurn(next, false);
  },

  finishByRounds() {
    if (state.phase === 'over') return;
    const f0 = castlePct(state.castles[0]), f1 = castlePct(state.castles[1]);
    state.winner = Math.abs(f0 - f1) < 0.005 ? -1 : (f0 > f1 ? 0 : 1);
    state.overReason = 'rounds';
    state.phase = 'over';
    state.drag = null;
    state.previewPts = null;
    if (this.previewGfx) this.previewGfx.clear();
    if (this.aimLabel) this.aimLabel.setVisible(false);
    hideTutorial();
    sfxWin();
    showOverUI();
    syncBattleUI();
  },

  // ---------- Matter 碰撞事件 ----------
  onCollisionStart(event) {
    if (!state || state.screen !== 'battle' || state.phase === 'over') return;
    for (const pair of event.pairs) {
      const a = pair.bodyA, b = pair.bodyB;
      if (!a || !b) continue;
      if (a.kind === 'shot' || b.kind === 'shot') {
        if (a.kind === 'shot' && b.kind !== 'shot' && a.ref) this.onShotCollide(a, b);
        else if (b.kind === 'shot' && a.kind !== 'shot' && b.ref) this.onShotCollide(b, a);
        continue;
      }
      const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      if (rel < CFG.impactThreshold) continue;
      const dmg = (rel - CFG.impactThreshold) * CFG.impactDmg;
      if (dmg < 1) continue;
      this.applyImpact(a, dmg * 0.65);
      this.applyImpact(b, dmg * 0.65);
    }
  },

  applyImpact(body, dmg) {
    if (!body || !body.ref || body.isStatic) return;
    if (dmg <= 0) return;
    if (body.kind === 'block') {
      const b = body.ref;
      if (b.alive) this.damageBlock(b, Math.round(dmg));
    } else if (body.kind === 'hero') {
      const h = body.ref;
      if (!h.alive) return;
      h.hp = Math.max(0, h.hp - Math.round(dmg));
      this.floater(body.position.x, body.position.y - 14, `-${Math.round(dmg)}`, '#ff8a65');
      if (h.hp <= 0) this.killHero(h);
      state.uiDirty = true;
    } else if (body.kind === 'chassis') {
      const ch = body.ref;
      if (ch.hp <= 0 || ch.removed) return;
      ch.hp = Math.max(0, ch.hp - Math.round(dmg * 0.5));
      if (ch.hp <= 0) this.toDestroy.push({ kind: 'chassis', ref: ch });
      state.uiDirty = true;
    }
  },

  onShotCollide(shotBody, other) {
    const shot = shotBody.ref;
    if (!shot || shot.removed) return;
    const p = shotBody.position;
    if (shot.owner === other.side && !shot.escaped) return;
    // 穿甲弹：击穿 1 个方块后继续飞行
    if (shot.pierce > 0 && other.kind === 'block' && other.ref && other.ref.alive) {
      const b = other.ref;
      if (!shot.ignored.has(b)) {
        shot.pierce--;
        shot.ignored.add(b);
        const dmg = Math.round(shot.def.dmg * (shot.mult || 1) * (shot.powerShot ? 1.4 : 1) * 0.6);
        this.damageBlock(b, dmg);
        this.pSpark.explode(6, p.x, p.y);
        this.pSmoke.explode(2, p.x, p.y);
        if (shot.pierce <= 0) {
          // 穿透耗尽后若已卡在方块内部则立即爆炸
          if (this.hitAtPoint(p.x, p.y, shot.owner, shot.age, shot.ignored)) {
            this.removeShot(shot);
            this.explode(p.x, p.y, shot.def, shot.mult, shot.owner, shot.powerShot);
          }
        }
        return;
      }
    }
    this.removeShot(shot);
    if (other.kind === 'ground') {
      // 地面碰撞：以真实地形表面为爆心，弹坑深度更准确
      const gy = terrainAt(p.x);
      this.explode(p.x, Math.max(gy - 2, Math.min(p.y, gy)), shot.def, shot.mult, shot.owner, shot.powerShot);
    } else {
      this.explode(p.x, p.y, shot.def, shot.mult, shot.owner, shot.powerShot);
    }
  },

  removeShot(shot) {
    if (!shot || shot.removed) return;
    shot.removed = true;
    const idx = state.shots.indexOf(shot);
    if (idx >= 0) state.shots.splice(idx, 1);
    try { this.matter.world.remove(shot.body); } catch (e) {}
    if (shot.img) shot.img.destroy();
  },

  destroyShot(shot) {
    this.removeShot(shot);
  },

  // ---------- 爆炸 ----------
  explode(x, y, def, mult, ownerSide, powerShot) {
    const eff = (mult || 1) * (powerShot ? 1.4 : 1);
    const R = def.radius * (powerShot ? 1.12 : 1);
    const baseDmg = def.dmg * eff;
    const friendlySupport = !!def.heal && ownerSide !== undefined;
    let dealt = 0;
    this.spawnRing(x, y, R);
    this.pFire.explode(Math.round(10 + R / 6), x, y);
    this.pSpark.explode(Math.round(12 + R / 4), x, y);
    this.pSmoke.explode(Math.round(6 + R / 14), x, y);
    if (!state.reducedMotion) {
      this.cameras.main.shake(180, Math.min(0.014, 0.004 + R / 13000));
      this.tweens.killTweensOf(this.cameras.main);
      this.cameras.main.zoom = 1.045;
      this.tweens.add({ targets: this.cameras.main, zoom: 1, duration: 240, ease: 'Quad.out' });
    }
    sfxBoom(R);
    // 炸出弹坑（地形可破坏）
    const digR = (def.dig || 0) * (powerShot ? 1.15 : 1);
    if (digR > 0) {
      const oldGround = terrainAt(x);
      if (carveTerrain(x, y, digR)) {
        this.onTerrainChanged();
        sfxCrater();
        const P = BG_PALETTES[state.field.themeId] || BG_PALETTES.jungle;
        try {
          this.pDirt.setParticleTint(parseInt(P.soilMid.slice(1), 16));
          this.pDirt.explode(Math.round(6 + digR / 5), x, Math.min(H - 8, oldGround - 2));
        } catch (e) {}
      }
    }
    for (const c of state.castles) {
      const enemySide = ownerSide === undefined || c.side !== ownerSide;
      const noHarm = friendlySupport && !enemySide;
      if (!noHarm) {
        for (const b of c.blocks) {
          if (!b.alive || b.removed) continue;
          const body = b.img.body;
          const bp = body.position;
          const d = distToRect(x, y, { x: bp.x - CELL / 2, y: bp.y - CELL / 2, w: CELL, h: CELL });
          if (d < R) {
            const kd = clamp(1 - d / R, 0, 1);
            const dmg = Math.round(baseDmg * clamp(1.2 - 0.8 * (d / R), 0.35, 1.2));
            if (dmg > 0) {
              this.damageBlock(b, dmg);
              if (enemySide) dealt += dmg;
            }
            // 冲击波：把方块向外掀飞，靠近爆炸中心的更容易被炸散
            const dx = bp.x - x, dy = bp.y - y;
            const len = Math.hypot(dx, dy) || 1;
            const power = (def.knock || 5) * kd;
            if (body.isSleeping) M.Sleeping.set(body, false);
            M.Body.setVelocity(body, {
              x: body.velocity.x + (dx / len) * power,
              y: body.velocity.y + (dy / len) * power - power * 0.35,
            });
          }
        }
        const ch = c.chassis;
        if (ch && !ch.removed && ch.hp > 0) {
          const d = distToRect(x, y, { x: ch.cx - ch.w / 2, y: ch.cy - ch.h / 2, w: ch.w, h: ch.h });
          if (d < R) {
            const dmg = Math.round(baseDmg * 0.8 * clamp(1.2 - 0.8 * (d / R), 0.35, 1.2));
            if (dmg > 0) {
              ch.hp = Math.max(0, ch.hp - dmg);
              if (enemySide) dealt += dmg;
              this.floater(ch.cx, ch.cy - 16, `-${dmg}`, '#ffd54f');
              if (ch.hp <= 0) this.toDestroy.push({ kind: 'chassis', ref: ch });
            }
          }
        }
        for (const h of c.heroes) {
          if (!h.alive || h.removed) continue;
          const hp = h.img.body.position;
          const d = Math.hypot(hp.x - x, hp.y - y);
          if (d < R) {
            const dmg = Math.round(baseDmg * 1.1 * clamp(1.2 - 0.8 * (d / R), 0.35, 1.2));
            if (dmg > 0) {
              h.hp = Math.max(0, h.hp - dmg);
              if (enemySide) dealt += dmg;
              this.floater(hp.x, hp.y - 14, `-${dmg}`, '#ff8a65');
              const kd = Math.max(0.25, 1 - d / R);
              const dir = hp.x >= x ? 1 : -1;
              const body = h.img.body;
              if (body.isSleeping) M.Sleeping.set(body, false);
              M.Body.setVelocity(body, {
                x: body.velocity.x + dir * 5 * kd,
                y: body.velocity.y - 3.5 * kd,
              });
              if (h.hp <= 0) this.killHero(h);
            }
          }
        }
      }
      // 牧师圣光：治疗范围内己方英雄并修复己方建筑
      if (ownerSide !== undefined && c.side === ownerSide && (def.heal || def.repair)) {
        let healed = false;
        if (def.heal) {
          for (const h of c.heroes) {
            if (!h.alive || h.removed) continue;
            const hp = h.img.body.position;
            if (Math.hypot(hp.x - x, hp.y - y) < R && h.hp < h.maxHp) {
              const amt = Math.min(def.heal, h.maxHp - h.hp);
              h.hp += amt;
              this.floater(hp.x, hp.y - 14, `+${amt}`, '#8cff9e');
              this.pHeal.explode(5, hp.x, hp.y);
              healed = true;
            }
          }
        }
        if (def.repair) {
          for (const b of c.blocks) {
            if (!b.alive || b.removed || b.hp >= b.maxHp) continue;
            const bp = b.img.body.position;
            const d = distToRect(x, y, { x: bp.x - CELL / 2, y: bp.y - CELL / 2, w: CELL, h: CELL });
            if (d < R) {
              const amt = Math.min(def.repair, b.maxHp - b.hp);
              b.hp += amt;
              this.applyBlockTint(b);
              healed = true;
            }
          }
          const ch = c.chassis;
          if (ch && !ch.removed && ch.hp > 0) {
            const d = distToRect(x, y, { x: ch.cx - ch.w / 2, y: ch.cy - ch.h / 2, w: ch.w, h: ch.h });
            if (d < R) {
              const amt = Math.min(Math.round(def.repair * 0.6), ch.maxHp - ch.hp);
              if (amt > 0) { ch.hp += amt; healed = true; }
            }
          }
        }
        if (healed) { this.pHeal.explode(14, x, y); sfxHeal(); }
      }
    }
    if (state.stats && ownerSide !== undefined) {
      state.stats.dmg[ownerSide] += dealt;
      if (dealt > state.stats.bestHit) state.stats.bestHit = dealt;
    }
    this.wakeAll();
    state.uiDirty = true;
    syncBattleUI();
  },

  spawnRing(x, y, R) {
    const ring = this.add.image(x, y, 'px_ring').setDepth(15)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9).setScale(0.15);
    this.tweens.add({
      targets: ring, scale: (R * 1.75) / 96, alpha: 0, duration: 380, ease: 'Cubic.out',
      onComplete: () => ring.destroy(),
    });
  },

  wakeAll() {
    if (!state || !state.castles) return;
    for (const c of state.castles) {
      for (const b of c.blocks) {
        if (b.alive && b.img && b.img.body && b.img.body.isSleeping) M.Sleeping.set(b.img.body, false);
      }
      for (const h of c.heroes) {
        if (h.alive && h.img && h.img.body && h.img.body.isSleeping) M.Sleeping.set(h.img.body, false);
      }
    }
  },

  damageBlock(b, dmg) {
    if (!b.alive || b.removed || dmg <= 0) return;
    b.hp -= dmg;
    if (b.img && b.img.active) {
      b.img.setTintFill(0xffffff);
      this.time.delayedCall(70, () => {
        if (b.img && b.img.active) this.applyBlockTint(b);
      });
    }
    state.uiDirty = true;
    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      this.toDestroy.push({ kind: 'block', ref: b });
    }
  },

  applyBlockTint(b) {
    if (!b.img || !b.img.active) return;
    b.img.clearTint();
    const f = b.hp / b.maxHp;
    if (f < 0.34) b.img.setTint(0x8a8a8a);
    else if (f < 0.67) b.img.setTint(0xc4c4c4);
  },

  killHero(h) {
    if (!h.alive) return;
    h.alive = false;
    const p = h.img.body.position;
    this.pSpark.explode(10, p.x, p.y);
    this.pSmoke.explode(4, p.x, p.y);
    this.floater(p.x, p.y - 14, '阵亡', '#ff5252');
    this.toDestroy.push({ kind: 'hero', ref: h });
    const c = state.castles[h.side];
    if (state.activeHeroIds[h.side] === h.id) {
      const nxt = c.heroes.find(x => x.alive && x.ammo > 0) || c.heroes.find(x => x.alive);
      state.activeHeroIds[h.side] = nxt ? nxt.id : null;
      if (state.turn === h.side) updateAimFromHero();
    }
    state.uiDirty = true;
  },

  processDestroyQueue() {
    if (!this.toDestroy.length) return;
    const q = this.toDestroy;
    this.toDestroy = [];
    let any = false;
    for (const item of q) {
      if (item.kind === 'block') { this.shatterBlock(item.ref); any = true; }
      else if (item.kind === 'hero') { this.removeHero(item.ref); any = true; }
      else if (item.kind === 'chassis') { this.removeChassis(item.ref); any = true; }
    }
    if (any) this.wakeAll();
  },

  shatterBlock(b) {
    if (b.removed) return;
    b.removed = true;
    if (state.stats) state.stats.destroyed[b.side]++;
    let tex = 'debris_stone';
    if (b.type === 'wood') tex = 'debris_wood';
    else if (b.type === 'roof') tex = b.side === 0 ? 'debris_roof_blue' : 'debris_roof_red';
    const bp = b.img.body.position;
    const x = bp.x, y = bp.y;
    this.debrisEmitter(tex).explode(7, x, y);
    this.pSmoke.explode(3, x, y);
    sfxBreak();
    try { this.matter.world.remove(b.img.body); } catch (e) {}
    b.img.destroy();
  },

  removeHero(h) {
    if (h.removed) return;
    h.removed = true;
    try { this.matter.world.remove(h.img.body); } catch (e) {}
    if (h.img) h.img.destroy();
  },

  removeChassis(ch) {
    if (ch.removed) return;
    ch.removed = true;
    try { this.matter.world.remove(ch.body); } catch (e) {}
    const x = ch.cx, y = ch.cy;
    if (ch.img) ch.img.destroy();
    this.pSmoke.explode(12, x, y);
    this.pSpark.explode(12, x, y);
    this.cameras.main.shake(280, 0.014);
  },

  floater(x, y, text, color) {
    const t = this.add.text(x, y, text, {
      fontFamily: '"PingFang SC","Microsoft YaHei",sans-serif',
      fontSize: '14px', fontStyle: 'bold', color, stroke: '#0a0e16', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(21);
    this.tweens.add({
      targets: t, y: y - 30, alpha: 0, duration: 950, ease: 'Cubic.out',
      onComplete: () => t.destroy(),
    });
  },

  // ---------- 胜负 ----------
  checkWin() {
    if (state.phase === 'over') return true;
    const alive = [0, 1].map(i => {
      const c = state.castles[i];
      return c.chassis.hp > 0 && !c.chassis.removed && c.heroes.some(h => h.alive);
    });
    if (alive[0] && alive[1]) return false;
    state.winner = alive[0] ? 0 : alive[1] ? 1 : -1;
    state.overReason = 'destroyed';
    state.phase = 'over';
    state.drag = null;
    state.previewPts = null;
    if (this.previewGfx) this.previewGfx.clear();
    if (this.aimLabel) this.aimLabel.setVisible(false);
    hideTutorial();
    sfxWin();
    showOverUI();
    syncBattleUI();
    return true;
  },

  // ---------- 瞄准与弹道预测 ----------
  hitAtPoint(x, y, owner, age, ignore, pierceMode) {
    for (const c of state.castles) {
      for (const b of c.blocks) {
        if (!b.alive || b.removed) continue;
        if (b.side === owner && inOwnCastleZone(owner, x, y)) continue;
        if (ignore && ignore.has(b)) continue;
        const bp = b.img.body.position;
        if (Math.abs(x - bp.x) <= CELL / 2 && Math.abs(y - bp.y) <= CELL / 2) {
          return { kind: 'block', ref: b };
        }
      }
      const ch = c.chassis;
      if (ch && !ch.removed && ch.hp > 0) {
        if (!(ch.side === owner && inOwnCastleZone(owner, x, y))) {
          if (x >= ch.cx - ch.w / 2 && x <= ch.cx + ch.w / 2 && y >= ch.cy - ch.h / 2 && y <= ch.cy + ch.h / 2) {
            return { kind: 'chassis', ref: ch };
          }
        }
      }
      for (const h of c.heroes) {
        if (!h.alive || h.removed) continue;
        if (h.side === owner && inOwnCastleZone(owner, x, y)) continue;
        const hp = h.img.body.position;
        if (Math.abs(x - hp.x) <= 4.5 && Math.abs(y - hp.y) <= 6.5) return { kind: 'hero', ref: h };
      }
    }
    return null;
  },

  aimFromPointer(px, py) {
    const hero = getActiveHero();
    if (!hero) return;
    const hx = hero.img.x, hy = hero.img.y;
    const dx = px - hx;
    if (dx > 6) state.aimFacing = 1;
    else if (dx < -6) state.aimFacing = -1;
    state.aimMuzzle = { x: hx + state.aimFacing * 5, y: hy - 6 };
    const mdx = px - state.aimMuzzle.x;
    const mdy = py - state.aimMuzzle.y;
    const fx = Math.max(1, mdx * state.aimFacing);
    const up = -mdy;
    state.aimAngle = clamp(Math.round(Math.atan2(up, fx) * 180 / Math.PI), 0, 90);
    state.aimPower = clamp(Math.round(Math.hypot(mdx, mdy) / 2.4), 15, 100);
    state.previewPts = this.computePreview();
  },

  computePreview() {
    const hero = state.aimHero;
    if (!hero || !state.aimMuzzle) return null;
    const def = hero.def;
    const rad = state.aimAngle * Math.PI / 180;
    const speed = (state.aimPower / 100) * CFG.maxSpeed;
    let vx = state.aimFacing * Math.cos(rad) * speed;
    let vy = -Math.sin(rad) * speed;
    let x = state.aimMuzzle.x, y = state.aimMuzzle.y;
    const pts = [{ x, y }];
    let age = 0, pierce = def.pierce || 0;
    const ignore = new Set();
    for (let i = 0; i < 160; i++) {
      vy += CFG.gravityPerTick;
      x += vx; y += vy; age += 1 / 60;
      if (i % 2 === 0) pts.push({ x, y });
      if (x < -30 || x > W + 30 || y > H + 30) break;
      if (groundHitAt(x, y)) { pts.push({ x, y: terrainAt(x) }); break; }
      const hit = this.hitAtPoint(x, y, state.turn, age, ignore, true);
      if (hit) {
        if (hit.kind === 'block' && pierce > 0) { pierce--; ignore.add(hit.ref); continue; }
        pts.push({ x, y });
        break;
      }
    }
    return pts;
  },

  drawAimOverlay() {
    if (!this.previewGfx) return;
    this.previewGfx.clear();
    if (!state) return;
    // 当前英雄指示环与箭头（瞄准阶段常驻）
    if (state.phase === 'aim') {
      const hero = getActiveHero();
      if (hero && hero.img && hero.img.active) {
        const hx = hero.img.x, hy = hero.img.y;
        const col = state.turn === 0 ? 0x4fc3f7 : 0xff8a65;
        const now = this.time.now;
        const bob = Math.sin(now * 0.006) * 3;
        this.previewGfx.lineStyle(2, col, 0.9);
        this.previewGfx.strokeCircle(hx, hy + 1, 9 + Math.sin(now * 0.005) * 0.8);
        this.previewGfx.fillStyle(col, 0.95);
        this.previewGfx.fillTriangle(hx - 3.2, hy - 19 + bob, hx + 3.2, hy - 19 + bob, hx, hy - 25 + bob);
        this.previewGfx.lineStyle(1.6, 0xffffff, 0.85);
        this.previewGfx.strokeTriangle(hx - 3.2, hy - 19 + bob, hx + 3.2, hy - 19 + bob, hx, hy - 25 + bob);
      }
    }
    if (state.phase !== 'aim' || !state.drag || !state.drag.active || !state.drag.moved) {
      if (this.aimLabel) this.aimLabel.setVisible(false);
      return;
    }
    const pts = state.previewPts;
    if (pts && pts.length > 1) {
      for (let i = 2; i < pts.length; i += 3) {
        const k = i / pts.length;
        const r = Math.max(1.8, 3.6 - k * 1.6);
        this.previewGfx.fillStyle(0x14202f, 0.55 - k * 0.25);
        this.previewGfx.fillCircle(pts[i].x, pts[i].y, r + 1.4);
      }
      for (let i = 2; i < pts.length; i += 3) {
        const k = i / pts.length;
        const r = Math.max(1.4, 2.8 - k * 1.4);
        const col = k < 0.45 ? 0xfff59d : 0xffb74d;
        this.previewGfx.fillStyle(col, 0.95 - k * 0.35);
        this.previewGfx.fillCircle(pts[i].x, pts[i].y, r);
      }
      // 落点爆炸范围预览
      if (state.aimHero) {
        const end = pts[pts.length - 1];
        let R = state.aimHero.def.radius;
        if (state.buffs[state.turn].powerShots > 0) R *= 1.12;
        this.previewGfx.lineStyle(2.5, 0x14202f, 0.3);
        this.previewGfx.strokeCircle(end.x, end.y, R);
        this.previewGfx.lineStyle(1.8, 0xffb74d, 0.9);
        for (let ang = 0; ang < Math.PI * 2 - 0.01; ang += Math.PI / 16) {
          this.previewGfx.beginPath();
          this.previewGfx.arc(end.x, end.y, R, ang, ang + Math.PI / 32);
          this.previewGfx.strokePath();
        }
      }
    }
    const d = state.drag;
    const m = state.aimMuzzle;
    if (m) {
      const dx = d.x - m.x, dy = d.y - m.y;
      const len = Math.hypot(dx, dy) || 1;
      this.previewGfx.lineStyle(3.5, 0x14202f, 0.35);
      for (let t = 0; t < len; t += 14) {
        const t2 = Math.min(len, t + 7);
        this.previewGfx.lineBetween(m.x + dx * t / len, m.y + dy * t / len, m.x + dx * t2 / len, m.y + dy * t2 / len);
      }
      this.previewGfx.lineStyle(1.8, 0xfff59d, 0.85);
      for (let t = 0; t < len; t += 14) {
        const t2 = Math.min(len, t + 7);
        this.previewGfx.lineBetween(m.x + dx * t / len, m.y + dy * t / len, m.x + dx * t2 / len, m.y + dy * t2 / len);
      }
    }
    const x = d.x, y = d.y;
    this.previewGfx.lineStyle(3, 0x14202f, 0.45);
    this.previewGfx.strokeCircle(x, y, 10);
    this.previewGfx.lineStyle(1.8, 0xfff59d, 0.95);
    this.previewGfx.strokeCircle(x, y, 10);
    this.previewGfx.lineBetween(x - 16, y, x - 6, y);
    this.previewGfx.lineBetween(x + 6, y, x + 16, y);
    this.previewGfx.lineBetween(x, y - 16, x, y - 6);
    this.previewGfx.lineBetween(x, y + 6, x, y + 16);
    const buffTxt = state.buffs[state.turn].powerShots > 0 ? ' · 强化×1.4' : '';
    this.aimLabel.setText(`${state.aimAngle}° · 力度 ${state.aimPower}${buffTxt}`).setVisible(true);
    const tw = this.aimLabel.width, th = this.aimLabel.height;
    this.aimLabel.setPosition(clamp(x - tw / 2, 8, W - tw - 8), (y - 30 < 14 ? y + 26 : y - 26 - th + 10));
  },

  // ---------- AI ----------
  aiTakeTurn() {
    if (state.screen !== 'battle' || state.phase !== 'aim' || state.turn !== 1) return;
    const castle = state.castles[1];
    const avail = castle.heroes.filter(h => h.alive && h.ammo > 0);
    if (!avail.length) return;
    const hero = avail[Math.floor(Math.random() * avail.length)];
    state.activeHeroIds[1] = hero.id;
    state.aimHero = hero;
    state.aimFacing = -1;
    const def = hero.def;
    const muzzle = { x: hero.img.x - 5, y: hero.img.y - 6 };
    const enemy = state.castles[0];
    const aliveHeroes = enemy.heroes.filter(h => h.alive);
    let tx, ty;
    if (aliveHeroes.length) {
      const th = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
      tx = th.img.x; ty = th.img.y;
    } else {
      tx = enemy.chassis.cx; ty = enemy.chassis.cy;
    }
    let best = { score: Infinity, angle: 45, power: 65 };
    let bestClear = null;
    const f = state.field;
    const baseRef = Math.min(f.baseY[0], f.baseY[1]);
    const wallL = castleX(0) + CASTLE_W + 10, wallR = castleX(1) - 10;
    const yTarget = clamp(Math.min(muzzle.y, ty) - 30, 110, baseRef - 40);
    const evalShot = (a, pw) => {
      const res = this.aiSim(muzzle, -1, a, pw, def);
      let score = Math.hypot(res.x - tx, res.y - ty);
      if (res.hit && res.hit !== 'ground') score -= 26;
      if (res.hit === 'chassis' && !aliveHeroes.length) score -= 30;
      if (score < best.score) best = { score, angle: a, power: pw };
      // 清障候选：打在明显高于地面的障碍山体/石壁上（用于先开路再打）
      if (res.hit === 'ground' && res.x > wallL && res.x < wallR) {
        const tx0 = Math.round(clamp(res.x, 0, W));
        if (f.ys[tx0] < baseRef - 35) {
          const cs = res.x - 2.2 * Math.abs(res.y - yTarget);
          if (!bestClear || cs > bestClear.score) bestClear = { score: cs, angle: a, power: pw };
        }
      }
      return res;
    };
    for (let a = 12; a <= 84; a += 4) {
      for (let pw = 20; pw <= 100; pw += 4) evalShot(a, pw);
    }
    // 若有直接命中解就用命中解（分数已被 -26 奖励压低）；否则用清障解把挡路地形炸开
    const useClear = !(best.score < 40) && !!bestClear;
    let pick = useClear ? bestClear : best;
    // 局部加密搜索（角度/力度 ±3 步长 1），提升穿缝与隧道的精度
    const b0 = { ...pick };
    for (let da = -3; da <= 3; da++) {
      for (let dp = -3; dp <= 3; dp++) {
        if (!da && !dp) continue;
        const a = clamp(b0.angle + da, 5, 89), pw = clamp(b0.power + dp, 15, 100);
        if (useClear) {
          const res = this.aiSim(muzzle, -1, a, pw, def);
          if (res.hit === 'ground' && res.x > wallL && res.x < wallR) {
            const tx0 = Math.round(clamp(res.x, 0, W));
            if (f.ys[tx0] < baseRef - 35) {
              const cs = res.x - 2.2 * Math.abs(res.y - yTarget);
              if (cs > pick.score) pick = { score: cs, angle: a, power: pw };
            }
          }
        } else {
          const before = best.score;
          evalShot(a, pw);
          if (best.score < before) pick = best;
        }
      }
    }
    state.aimAngle = clamp(Math.round(pick.angle + (Math.random() * 2 - 1) * 2.2), 0, 90);
    state.aimPower = clamp(Math.round(pick.power + (Math.random() * 2 - 1) * 4), 15, 100);
    state.aimMuzzle = muzzle;
    syncBattleUI();
    fireActive();
  },

  aiSim(muzzle, facing, angle, power, def, owner) {
    const own = owner === undefined ? (facing < 0 ? 1 : 0) : owner;
    const rad = angle * Math.PI / 180;
    const speed = (power / 100) * CFG.maxSpeed;
    let vx = facing * Math.cos(rad) * speed;
    let vy = -Math.sin(rad) * speed;
    let x = muzzle.x, y = muzzle.y;
    let age = 0, pierce = def.pierce || 0;
    const ignore = new Set();
    for (let i = 0; i < 900; i++) {
      vy += CFG.gravityPerTick;
      x += vx; y += vy; age += 1 / 60;
      if (x < -60 || x > W + 60) return { x, y, hit: null };
      if (groundHitAt(x, y)) return { x, y, hit: 'ground' };
      const hit = this.hitAtPoint(x, y, own, age, ignore, true);
      if (hit) {
        if (hit.kind === 'block' && pierce > 0) { pierce--; ignore.add(hit.ref); continue; }
        return { x, y, hit: hit.kind };
      }
    }
    return { x, y, hit: null };
  },

  // ---------- 主更新 ----------
  update(time, delta) {
    if (!state) return;
    if (UI.menu.classList.contains('show')) return;
    if (state.screen !== 'battle') return;
    const dt = Math.min(0.05, delta / 1000);

    if (this.groundDirty) {
      this.groundDirty = false;
      this.buildGroundBodies(state.field);
    }
    this.processDestroyQueue();
    this.updatePickups(time);

    // 炮弹：尾迹与出界清理
    for (let i = state.shots.length - 1; i >= 0; i--) {
      const s = state.shots[i];
      if (s.removed) { state.shots.splice(i, 1); continue; }
      s.age += dt;
      if (!s.escaped && !inOwnCastleZone(s.owner, s.body.position.x, s.body.position.y)) s.escaped = true;
      s.trailT = (s.trailT || 0) + dt;
      if (s.trailT > 0.03) {
        s.trailT = 0;
        this.pSmoke.explode(1, s.body.position.x, s.body.position.y);
        this.pTrail.explode(1, s.body.position.x, s.body.position.y);
      }
      const p = s.body.position;
      // 炮弹穿过空投补给：归开炮方所有
      if (state.pickups && state.pickups.length) {
        for (const pk of state.pickups.slice()) {
          if (pk.taken) continue;
          const py = pk.img ? pk.img.y : pk.y0;
          if (Math.hypot(p.x - pk.x, p.y - py) < 16) this.collectPickup(pk, s.owner);
        }
      }
      if (p.x < -80 || p.x > W + 80 || p.y > H + 120 || s.age > 7) {
        this.destroyShot(s);
        state.shots.splice(i, 1);
      }
    }

    // 掉出屏幕的方块与英雄
    for (const c of state.castles) {
      for (const b of c.blocks) {
        if (b.alive && !b.removed && b.img.y > H + 80) {
          b.alive = false;
          this.toDestroy.push({ kind: 'block', ref: b });
        }
      }
      for (const h of c.heroes) {
        if (h.alive && !h.removed && h.img.y > H + 70) {
          h.hp = 0;
          this.killHero(h);
        }
      }
    }

    if (state.phase === 'over') { this.drawAimOverlay(); return; }
    if (this.checkWin()) { this.drawAimOverlay(); return; }

    if (state.phase === 'aim') {
      const human = !(state.config.mode === 'ai' && state.turn === 1);
      if (!human) {
        if (!state.aiPlanned) {
          state.aiPlanned = true;
          state.aiTimer = 0.9;
        } else if (state.aiTimer > 0) {
          state.aiTimer -= dt;
          if (state.aiTimer <= 0) {
            state.aiTimer = 0;
            this.aiTakeTurn();
          }
        }
      }
    } else if (state.phase === 'flying') {
      if (state.shots.length === 0) {
        state.phase = 'settling';
        state.settleTimer = CFG.settleTime;
      }
    } else if (state.phase === 'settling') {
      state.settleTimer -= dt;
      if (state.settleTimer <= 0) {
        if (!this.checkWin()) this.nextTurn();
      }
    }

    if (state.uiDirty) syncBattleUI();
    this.drawAimOverlay();
  },
});
