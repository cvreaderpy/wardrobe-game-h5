'use strict';

const gameConfig = {
  type: Phaser.AUTO,
  parent: 'game-wrap',
  width: W,
  height: H,
  backgroundColor: '#0d1420',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: W,
    height: H,
  },
  physics: {
    default: 'matter',
    matter: {
      gravity: { x: 0, y: CFG.gravityY },
      enableSleeping: true,
      debug: false,
    },
  },
  scene: [BootScene, MainScene],
};

window.__game = new Phaser.Game(gameConfig);
