import Phaser from 'phaser';
import { CombatSystem } from '../systems/CombatSystem';
import { SettlementSystem } from '../systems/SettlementSystem';

const TILE = 16;
const MAP_TILES = 160;

type Terrain = 'deep-water' | 'water' | 'shore' | 'grass' | 'forest' | 'hill' | 'mountain';
type Settlement = { x: number; y: number; kind: 'village' | 'town'; name: string };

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
  private terrainGrid: Terrain[][] = [];
  private combat!: CombatSystem;
  private attackKey!: Phaser.Input.Keyboard.Key;
  private recoverKey!: Phaser.Input.Keyboard.Key;
  private facing = new Phaser.Math.Vector2(1, 0);
  private statusText!: Phaser.GameObjects.Text;
  private healthText!: Phaser.GameObjects.Text;
  private inventoryText!: Phaser.GameObjects.Text;
  private interactionText!: Phaser.GameObjects.Text;
  private sandbox!: SettlementSystem;
  private settlements: Settlement[] = [];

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
    this.terrainGrid = Array.from({ length: MAP_TILES }, () => Array<Terrain>(MAP_TILES));
    for (let y = 0; y < MAP_TILES; y += 1) {
      for (let x = 0; x < MAP_TILES; x += 1) {
        const terrain = terrainAt(x, y, this.seed);
        this.terrainGrid[y][x] = terrain;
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
    this.drawSettlementsAndRoads(map);

    map.generateTexture('procedural-world', worldSize, worldSize);
    map.destroy();
    this.add.image(0, 0, 'procedural-world').setOrigin(0);

    this.createPlayer();
    this.createSettlementPeople();
    this.combat = new CombatSystem(
      this, this.player, this.seed,
      (health, gold, enemies) => this.healthText?.setText(`HEALTH ${health}/100   COINS ${gold}   BANDITS ${enemies}`),
      (message) => this.statusText?.setText(message),
      () => this.sandbox?.onBanditDefeated(),
    );
    this.combat.create();
    this.sandbox = new SettlementSystem(
      this, this.player, this.settlements,
      () => this.combat.coins,
      (amount) => this.combat.spendCoins(amount),
      (amount) => this.combat.addCoins(amount),
      (damage) => this.combat.setWeaponDamage(damage),
      (amount) => this.combat.heal(amount),
      (message) => this.statusText?.setText(message),
    );
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setZoom(2);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
      this.attackKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.recoverKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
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
    this.healthText = this.add.text(250, 20, 'HEALTH 100/100   COINS 0   BANDITS 7', {
      fontFamily: 'monospace', fontSize: '11px', color: '#f0dfb4',
      backgroundColor: '#17221d', padding: { x: 7, y: 6 },
    }).setScrollFactor(0).setDepth(11);
    this.inventoryText = this.add.text(250, 47, 'WEAPON Hunting knife   RATIONS 0', {
      fontFamily: 'monospace', fontSize: '10px', color: '#d9c89e',
      backgroundColor: '#17221d', padding: { x: 7, y: 5 },
    }).setScrollFactor(0).setDepth(11);
    this.statusText = this.add.text(12, 94, 'Find the bandits. Face them and press SPACE to attack.', {
      fontFamily: 'monospace', fontSize: '10px', color: '#f0dfb4',
      backgroundColor: '#17221d', padding: { x: 7, y: 5 },
    }).setScrollFactor(0).setDepth(11);

    this.add.text(12, 70, 'WASD MOVE  •  SPACE ATTACK  •  R RECOVER  •  ESC MENU', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#e8d7a8',
      backgroundColor: '#17221d',
      padding: { x: 6, y: 4 },
    }).setScrollFactor(0).setDepth(11);

    this.interactionText = this.add.text(12, 116, '', {
      fontFamily: 'monospace', fontSize: '10px', color: '#f0dfb4',
      backgroundColor: '#17221d', padding: { x: 7, y: 5 },
    }).setScrollFactor(0).setDepth(11);

    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.sandbox.isOpen) this.scene.start('MenuScene');
    });
  }

  update(): void {
    if (!this.player || !this.cursors || !this.wasd || !this.combat || !this.sandbox) return;
    this.sandbox.update();
    this.inventoryText?.setText(this.sandbox.inventorySummary);
    this.interactionText?.setText(this.sandbox.interactionPrompt);
    if (this.sandbox.isOpen) {
      this.player.setVelocity(0, 0);
      this.combat.pause();
      return;
    }
    if (this.combat.isDefeated) {
      this.player.setVelocity(0, 0);
      if (Phaser.Input.Keyboard.JustDown(this.recoverKey)) this.combat.recover();
      return;
    }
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
    if (vx !== 0 || vy !== 0) this.facing.set(vx, vy).normalize();
    const nextX = this.player.x + vx * speed * 0.06;
    const nextY = this.player.y + vy * speed * 0.06;
    const tileX = Phaser.Math.Clamp(Math.floor(nextX / TILE), 0, MAP_TILES - 1);
    const tileY = Phaser.Math.Clamp(Math.floor(nextY / TILE), 0, MAP_TILES - 1);
    const terrain = this.terrainGrid[tileY][tileX];
    if (terrain === 'deep-water' || terrain === 'water' || terrain === 'mountain') {
      if (vx !== 0) vx = 0;
      if (vy !== 0) vy = 0;
    }
    this.player.setVelocity(vx * speed, vy * speed);
    if (Phaser.Input.Keyboard.JustDown(this.attackKey)) this.combat.attack(this.time.now, this.facing.x, this.facing.y);
    this.combat.update(this.time.now);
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


  private settlementName(index: number): string {
    const starts = ['Ash', 'Briar', 'Dun', 'Elder', 'Fen', 'Grey', 'High', 'Kings', 'Mere', 'Oak', 'Raven', 'Stone', 'West', 'Wick'];
    const endings = ['bridge', 'bury', 'combe', 'ford', 'ham', 'mere', 'stead', 'ton', 'wick', 'worth'];
    const a = Math.floor(hash(index, 3, this.seed + 501) * starts.length);
    const b = Math.floor(hash(index, 7, this.seed + 809) * endings.length);
    return starts[a] + endings[b];
  }

  private drawSettlementsAndRoads(graphics: Phaser.GameObjects.Graphics): void {
    const candidates: { x: number; y: number; score: number }[] = [];
    for (let y = 8; y < MAP_TILES - 8; y += 2) {
      for (let x = 8; x < MAP_TILES - 8; x += 2) {
        if (this.terrainGrid[y][x] !== 'grass') continue;
        let coastNearby = false;
        for (let oy = -5; oy <= 5 && !coastNearby; oy += 1) {
          for (let ox = -5; ox <= 5; ox += 1) {
            const terrain = this.terrainGrid[y + oy]?.[x + ox];
            if (terrain === 'shore') { coastNearby = true; break; }
          }
        }
        if (!coastNearby || hash(x, y, this.seed + 313) < 0.72) continue;
        candidates.push({ x, y, score: hash(x, y, this.seed + 919) });
      }
    }
    candidates.sort((a, b) => a.score - b.score);

    this.settlements = [];
    for (const candidate of candidates) {
      if (this.settlements.some(s => Phaser.Math.Distance.Between(s.x, s.y, candidate.x, candidate.y) < 19)) continue;
      const index = this.settlements.length;
      this.settlements.push({
        x: candidate.x,
        y: candidate.y,
        kind: index === 0 || index === 3 ? 'town' : 'village',
        name: this.settlementName(index),
      });
      if (this.settlements.length >= 9) break;
    }

    // Connect each new settlement to its nearest earlier neighbour, forming a road network.
    for (let i = 1; i < this.settlements.length; i += 1) {
      let nearest = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let j = 0; j < i; j += 1) {
        const distance = Phaser.Math.Distance.Between(
          this.settlements[i].x, this.settlements[i].y, this.settlements[j].x, this.settlements[j].y,
        );
        if (distance < bestDistance) { bestDistance = distance; nearest = j; }
      }
      const route = this.findRoadRoute(this.settlements[nearest], this.settlements[i]);
      if (route.length < 2) continue;
      graphics.lineStyle(5, 0x554936, 1);
      graphics.beginPath();
      graphics.moveTo((route[0].x + 0.5) * TILE, (route[0].y + 0.5) * TILE);
      for (let p = 1; p < route.length; p += 1) {
        graphics.lineTo((route[p].x + 0.5) * TILE, (route[p].y + 0.5) * TILE);
      }
      graphics.strokePath();
      graphics.lineStyle(2, 0xb49a68, 1);
      graphics.beginPath();
      graphics.moveTo((route[0].x + 0.5) * TILE, (route[0].y + 0.5) * TILE);
      for (let p = 1; p < route.length; p += 1) {
        graphics.lineTo((route[p].x + 0.5) * TILE, (route[p].y + 0.5) * TILE);
      }
      graphics.strokePath();
    }

    this.settlements.forEach((settlement, index) => this.drawSettlement(graphics, settlement, index));
  }

  private findRoadRoute(start: Settlement, goal: Settlement): Phaser.Math.Vector2[] {
    const total = MAP_TILES * MAP_TILES;
    const startId = start.y * MAP_TILES + start.x;
    const goalId = goal.y * MAP_TILES + goal.x;
    const costs = new Float32Array(total).fill(Number.POSITIVE_INFINITY);
    const previous = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const open: { id: number; priority: number }[] = [{ id: startId, priority: 0 }];
    costs[startId] = 0;
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    while (open.length > 0) {
      open.sort((a, b) => a.priority - b.priority);
      const current = open.shift()!.id;
      if (closed[current]) continue;
      if (current === goalId) break;
      closed[current] = 1;
      const x = current % MAP_TILES;
      const y = Math.floor(current / MAP_TILES);

      for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 1 || ny < 1 || nx >= MAP_TILES - 1 || ny >= MAP_TILES - 1) continue;
        const terrain = this.terrainGrid[ny][nx];
        if (terrain === 'deep-water' || terrain === 'water' || terrain === 'mountain') continue;
        const next = ny * MAP_TILES + nx;
        if (closed[next]) continue;
        const terrainCost = terrain === 'forest' ? 2.8 : terrain === 'hill' ? 1.9 : 1;
        const nextCost = costs[current] + terrainCost;
        if (nextCost >= costs[next]) continue;
        costs[next] = nextCost;
        previous[next] = current;
        const heuristic = Math.abs(goal.x - nx) + Math.abs(goal.y - ny);
        open.push({ id: next, priority: nextCost + heuristic });
      }
    }

    if (previous[goalId] === -1) return [];
    const path: Phaser.Math.Vector2[] = [];
    let cursor = goalId;
    while (cursor !== startId) {
      path.push(new Phaser.Math.Vector2(cursor % MAP_TILES, Math.floor(cursor / MAP_TILES)));
      cursor = previous[cursor];
      if (cursor < 0) return [];
    }
    path.push(new Phaser.Math.Vector2(start.x, start.y));
    path.reverse();
    return path;
  }

  private drawSettlement(graphics: Phaser.GameObjects.Graphics, settlement: Settlement, index: number): void {
    const px = settlement.x * TILE + TILE / 2;
    const py = settlement.y * TILE + TILE / 2;
    const town = settlement.kind === 'town';
    const half = town ? 7 : 5;
    const wall = town ? 0x88765a : 0x604d36;

    // Ground clearing and a compact timber or stone enclosure.
    graphics.fillStyle(0x8c8057, 1);
    graphics.fillRect(px - half * 2, py - half * 2, half * 4, half * 4);
    graphics.lineStyle(town ? 3 : 2, wall, 1);
    graphics.strokeRect(px - half * 2, py - half * 2, half * 4, half * 4);

    const houseCount = town ? 7 : 4;
    for (let h = 0; h < houseCount; h += 1) {
      const hx = px + (hash(index, h, this.seed + 1201) - 0.5) * half * 3;
      const hy = py + (hash(index, h, this.seed + 1409) - 0.5) * half * 3;
      graphics.fillStyle(0x5b4632, 1);
      graphics.fillRect(hx - 3, hy - 2, 7, 6);
      graphics.fillStyle(h % 3 === 0 ? 0x8c4936 : 0x6e3930, 1);
      graphics.fillTriangle(hx - 4, hy - 2, hx + 0.5, hy - 6, hx + 4, hy - 2);
      graphics.fillStyle(0x302a24, 1);
      graphics.fillRect(hx - 1, hy + 1, 2, 3);
    }

    // A larger hall marks towns; a well marks villages.
    if (town) {
      graphics.fillStyle(0xd0bd8b, 1);
      graphics.fillRect(px - 3, py - 3, 7, 6);
      graphics.fillStyle(0x704237, 1);
      graphics.fillTriangle(px - 4, py - 3, px + 0.5, py - 8, px + 4, py - 3);
    } else {
      graphics.fillStyle(0x514b3d, 1);
      graphics.fillCircle(px, py, 3);
      graphics.fillStyle(0x9b8a63, 1);
      graphics.fillCircle(px, py, 1);
    }
  }


  private createSettlementPeople(): void {
    const art = this.make.graphics({ x: 0, y: 0 });
    art.fillStyle(0x33291f);
    art.fillRect(4, 16, 8, 3);
    art.fillStyle(0xb9875e);
    art.fillRect(4, 4, 8, 7);
    art.fillStyle(0x59704a);
    art.fillRect(3, 11, 10, 6);
    art.fillStyle(0x51402d);
    art.fillRect(3, 1, 10, 4);
    art.fillStyle(0xe1c69a);
    art.fillRect(6, 6, 1, 1);
    art.fillRect(10, 6, 1, 1);
    art.generateTexture('settlement-villager', 16, 20);
    art.destroy();

    for (const settlement of this.settlements) {
      const x = (settlement.x + 0.5) * TILE + 12;
      const y = (settlement.y + 0.5) * TILE;
      this.add.image(x, y, 'settlement-villager').setDepth(6);
    }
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