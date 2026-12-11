import Phaser from 'phaser';

const TILE = 16;
const MAP_TILES = 160;

type Terrain = 'deep-water' | 'water' | 'shore' | 'grass' | 'forest' | 'hill' | 'mountain';

function hash(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const gx = Math.floor(x / scale);
  const gy = Math.floor(y / scale);
  const tx = (x / scale) - gx;
  const ty = (y / scale) - gy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = Phaser.Math.Linear(hash(gx, gy, seed), hash(gx + 1, gy, seed), sx);
  const b = Phaser.Math.Linear(hash(gx, gy + 1, seed), hash(gx + 1, gy + 1, seed), sx);
  return Phaser.Math.Linear(a, b, sy);
}

function terrainAt(x: number, y: number, seed: number): Terrain {
  const nx = (x - MAP_TILES / 2) / (MAP_TILES * 0.49);
  const ny = (y - MAP_TILES / 2) / (MAP_TILES * 0.43);
  const distance = Math.sqrt(nx * nx + ny * ny);
  const broad = smoothNoise(x, y, 42, seed) * 0.42;
  const detail = smoothNoise(x, y, 17, seed + 11) * 0.24;
  const fine = smoothNoise(x, y, 7, seed + 29) * 0.12;
  const elevation = 0.68 - distance * 0.54 + broad + detail + fine;

  if (elevation < 0.30) return 'deep-water';
  if (elevation < 0.36) return 'water';
  if (elevation < 0.40) return 'shore';
  if (elevation > 0.78) return 'mountain';
  if (elevation > 0.69) return 'hill';
  if (smoothNoise(x, y, 5, seed + 71) > 0.57) return 'forest';
  return 'grass';
}

const COLORS: Record<Terrain, number> = {
  'deep-water': 0x263f50,
  water: 0x315b68,
  shore: 0xb5a16b,
  grass: 0x66834c,
  forest: 0x385b3d,
  hill: 0x8a8952,
  mountain: 0x77766c,
};

export class WorldScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private seed = 0;

  constructor() {
    super('WorldScene');
  }

  init(data: { seed?: number }): void {
    this.seed = data.seed ?? 1;
  }

  create(): void {
    const worldSize = MAP_TILES * TILE;
    this.physics.world.setBounds(0, 0, worldSize, worldSize);
    this.cameras.main.setBounds(0, 0, worldSize, worldSize);

    const map = this.make.graphics({ x: 0, y: 0 });
    for (let y = 0; y < MAP_TILES; y += 1) {
      for (let x = 0; x < MAP_TILES; x += 1) {
        const terrain = terrainAt(x, y, this.seed);
        map.fillStyle(COLORS[terrain]);
        map.fillRect(x * TILE, y * TILE, TILE, TILE);
        if (terrain === 'grass' && hash(x, y, this.seed + 101) > 0.91) {
          map.fillStyle(0x82975a);
          map.fillRect(x * TILE + 4, y * TILE + 5, 2, 2);
        }
        if (terrain === 'forest' && hash(x, y, this.seed + 202) > 0.84) {
          map.fillStyle(0x233e2d);
          map.fillRect(x * TILE + 3, y * TILE + 2, 10, 10);
          map.fillStyle(0x71804a);
          map.fillRect(x * TILE + 6, y * TILE + 4, 3, 3);
        }
      }
    }
    this.drawRiver(map, 74, 42, 0.34);
    this.drawRiver(map, 105, 55, -0.28);

    map.generateTexture('procedural-world', worldSize, worldSize);
    map.destroy();
    this.add.image(0, 0, 'procedural-world').setOrigin(0);

    this.createPlayer();
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setZoom(2);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
    }

    const panel = this.add.rectangle(12, 12, 224, 48, 0x17221d, 0.88)
      .setOrigin(0).setScrollFactor(0).setDepth(10);
    const label = this.add.text(22, 20, `WORLD SEED: ${this.seed}\nWASD / ARROWS — MOVE`, {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#e8d7a8',
      lineSpacing: 4,
    }).setScrollFactor(0).setDepth(11);
    panel.setStrokeStyle(2, 0x8c7950);
    label.setResolution(2);

    this.add.text(12, 70, 'ESC — MAIN MENU', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#e8d7a8',
      backgroundColor: '#17221d',
      padding: { x: 6, y: 4 },
    }).setScrollFactor(0).setDepth(11);

    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('MenuScene'));
  }

  update(): void {
    if (!this.player || !this.cursors || !this.wasd) return;
    const speed = 145;
    const left = this.cursors.left.isDown || this.wasd.A.isDown;
    const right = this.cursors.right.isDown || this.wasd.D.isDown;
    const up = this.cursors.up.isDown || this.wasd.W.isDown;
    const down = this.cursors.down.isDown || this.wasd.S.isDown;

    let vx = Number(right) - Number(left);
    let vy = Number(down) - Number(up);
    if (vx !== 0 && vy !== 0) {
      vx *= Math.SQRT1_2;
      vy *= Math.SQRT1_2;
    }
    this.player.setVelocity(vx * speed, vy * speed);
  }

  private drawRiver(graphics: Phaser.GameObjects.Graphics, startX: number, startY: number, bend: number): void {
    const points: Phaser.Math.Vector2[] = [];
    const endY = 132;
    for (let y = startY; y <= endY; y += 2) {
      const progress = (y - startY) / (endY - startY);
      const x = startX + Math.sin(progress * Math.PI * 1.7) * 13 * bend
        + Math.sin(progress * Math.PI * 4.2) * 3;
      points.push(new Phaser.Math.Vector2(x * TILE + TILE / 2, y * TILE + TILE / 2));
    }
    graphics.lineStyle(5, 0x263f50, 1);
    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) graphics.lineTo(points[i].x, points[i].y);
    graphics.strokePath();
    graphics.lineStyle(2, 0x477f91, 1);
    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) graphics.lineTo(points[i].x, points[i].y);
    graphics.strokePath();
  }

  private createPlayer(): void {
    const art = this.make.graphics({ x: 0, y: 0 });
    art.fillStyle(0x29251f);
    art.fillRect(4, 18, 8, 3);
    art.fillStyle(0x9b744c);
    art.fillRect(4, 5, 8, 7);
    art.fillStyle(0x405d72);
    art.fillRect(3, 12, 10, 8);
    art.fillStyle(0xb9a16c);
    art.fillRect(2, 11, 12, 3);
    art.fillStyle(0x5c4030);
    art.fillRect(5, 1, 6, 5);
    art.fillStyle(0xd2b28a);
    art.fillRect(6, 6, 1, 1);
    art.fillRect(10, 6, 1, 1);
    art.generateTexture('player-sprite', 16, 24);
    art.destroy();

    this.player = this.physics.add.sprite(MAP_TILES * TILE / 2, MAP_TILES * TILE / 2, 'player-sprite');
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(5);
    this.player.setScale(1);
  }
}