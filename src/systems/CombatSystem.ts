import Phaser from 'phaser';

type Enemy = {
  sprite: Phaser.Physics.Arcade.Sprite;
  health: number;
  nextHitAt: number;
};

export class CombatSystem {
  private enemies: Enemy[] = [];
  private nextAttackAt = 0;
  private health = 100;
  private gold = 0;
  private weaponDamage = 34;

  constructor(
    private scene: Phaser.Scene,
    private player: Phaser.Physics.Arcade.Sprite,
    private seed: number,
    private onChange: (health: number, gold: number, enemies: number) => void,
    private onMessage: (message: string) => void,
    private onBanditDefeated: () => void = () => {},
  ) {}

  create(): void {
    const art = this.scene.make.graphics({ x: 0, y: 0 });
    art.fillStyle(0x29251f);
    art.fillRect(3, 16, 10, 3);
    art.fillStyle(0x9b744c);
    art.fillRect(4, 4, 8, 7);
    art.fillStyle(0x713f32);
    art.fillRect(2, 11, 12, 6);
    art.fillStyle(0x45352b);
    art.fillRect(3, 1, 10, 4);
    art.fillStyle(0xe0c28b);
    art.fillRect(6, 6, 1, 1);
    art.fillRect(10, 6, 1, 1);
    art.generateTexture('bandit-sprite', 16, 20);
    art.destroy();

    let spawned = 0;
    for (let i = 0; i < 90 && spawned < 7; i += 1) {
      const angle = i * 2.399 + (this.seed % 97) * 0.01;
      const radius = 210 + (i % 5) * 34;
      const x = this.player.x + Math.cos(angle) * radius;
      const y = this.player.y + Math.sin(angle) * radius;
      const sprite = this.scene.physics.add.sprite(x, y, 'bandit-sprite');
      sprite.setDepth(5);
      sprite.setCollideWorldBounds(true);
      sprite.setTint(0xffffff);
      this.enemies.push({ sprite, health: 60, nextHitAt: 0 });
      spawned += 1;
    }
    this.onChange(this.health, this.gold, this.enemies.length);
  }

  update(time: number): void {
    for (const enemy of this.enemies) {
      const dx = this.player.x - enemy.sprite.x;
      const dy = this.player.y - enemy.sprite.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 270 && distance > 23) {
        enemy.sprite.setVelocity((dx / distance) * 58, (dy / distance) * 58);
      } else {
        enemy.sprite.setVelocity(0, 0);
      }
      if (distance <= 23 && time >= enemy.nextHitAt) {
        enemy.nextHitAt = time + 950;
        this.health = Math.max(0, this.health - 7);
        this.onMessage('A bandit struck you! Create some distance.');
        this.onChange(this.health, this.gold, this.enemies.length);
        if (this.health <= 0) this.onMessage('You were defeated. Press R to recover at the roadside.');
      }
    }
  }

  attack(time: number, facingX: number, facingY: number): void {
    if (time < this.nextAttackAt || this.health <= 0) return;
    this.nextAttackAt = time + 360;
    const target = this.enemies
      .map((enemy) => {
        const dx = enemy.sprite.x - this.player.x;
        const dy = enemy.sprite.y - this.player.y;
        const distance = Math.hypot(dx, dy);
        const dot = distance ? (dx * facingX + dy * facingY) / distance : 1;
        return { enemy, distance, dot };
      })
      .filter((entry) => entry.distance <= 43 && entry.dot > 0.15)
      .sort((a, b) => a.distance - b.distance)[0];

    if (!target) {
      this.onMessage('Your swing missed.');
      return;
    }
    target.enemy.health -= this.weaponDamage;
    this.onMessage('You hit a bandit.');
    if (target.enemy.health <= 0) {
      target.enemy.sprite.destroy();
      this.enemies = this.enemies.filter((enemy) => enemy !== target.enemy);
      this.gold += 5 + (this.seed % 7);
      this.onBanditDefeated();
      this.onMessage('Bandit defeated. You collected coins.');
    }
    this.onChange(this.health, this.gold, this.enemies.length);
  }

  recover(): void {
    this.health = 100;
    this.onChange(this.health, this.gold, this.enemies.length);
    this.onMessage('You are back on your feet.');
  }

  pause(): void {
    for (const enemy of this.enemies) enemy.sprite.setVelocity(0, 0);
  }

  get coins(): number {
    return this.gold;
  }

  spendCoins(amount: number): boolean {
    if (amount < 0 || this.gold < amount) return false;
    this.gold -= amount;
    this.onChange(this.health, this.gold, this.enemies.length);
    return true;
  }

  addCoins(amount: number): void {
    this.gold += Math.max(0, amount);
    this.onChange(this.health, this.gold, this.enemies.length);
  }

  setWeaponDamage(damage: number): void {
    this.weaponDamage = Math.max(1, damage);
  }

  heal(amount: number): void {
    this.health = Math.min(100, this.health + Math.max(0, amount));
    this.onChange(this.health, this.gold, this.enemies.length);
  }

  get isDefeated(): boolean {
    return this.health <= 0;
  }

  get currentHealth(): number {
    return this.health;
  }
}
