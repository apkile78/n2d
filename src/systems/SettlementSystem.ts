import Phaser from 'phaser';

export type SettlementInfo = {
  x: number;
  y: number;
  kind: 'village' | 'town';
  name: string;
};

type QuestState = 'available' | 'active' | 'completed';

export class SettlementSystem {
  private panel: Phaser.GameObjects.Rectangle;
  private title: Phaser.GameObjects.Text;
  private body: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private interactKey: Phaser.Input.Keyboard.Key;
  private rationKey: Phaser.Input.Keyboard.Key;
  private one: Phaser.Input.Keyboard.Key;
  private two: Phaser.Input.Keyboard.Key;
  private three: Phaser.Input.Keyboard.Key;
  private four: Phaser.Input.Keyboard.Key;
  private escape: Phaser.Input.Keyboard.Key;
  private open = false;
  private rations = 0;
  private weapon = 'Hunting knife';
  private quest: QuestState = 'available';
  private questKills = 0;
  private nearby: SettlementInfo | null = null;

  constructor(
    private scene: Phaser.Scene,
    private player: Phaser.Physics.Arcade.Sprite,
    private settlements: SettlementInfo[],
    private getCoins: () => number,
    private spendCoins: (amount: number) => boolean,
    private addCoins: (amount: number) => void,
    private setWeaponDamage: (damage: number) => void,
    private heal: (amount: number) => void,
    private onMessage: (message: string) => void,
  ) {
    const keyboard = scene.input.keyboard!;
    this.interactKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.rationKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
    this.one = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE);
    this.two = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO);
    this.three = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE);
    this.four = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR);
    this.escape = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    const { width, height } = scene.scale;
    this.panel = scene.add.rectangle(width / 2, height / 2, 440, 248, 0x17221d, 0.96)
      .setScrollFactor(0).setDepth(30).setStrokeStyle(3, 0x9a8051).setVisible(false);
    this.title = scene.add.text(width / 2 - 190, height / 2 - 104, '', {
      fontFamily: 'monospace', fontSize: '18px', color: '#f0dfb4',
    }).setScrollFactor(0).setDepth(31).setVisible(false);
    this.body = scene.add.text(width / 2 - 190, height / 2 - 68, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#e4d8b8', lineSpacing: 7,
      wordWrap: { width: 380 },
    }).setScrollFactor(0).setDepth(31).setVisible(false);
    this.hint = scene.add.text(width / 2 - 190, height / 2 + 83, '', {
      fontFamily: 'monospace', fontSize: '11px', color: '#c7ad76',
    }).setScrollFactor(0).setDepth(31).setVisible(false);
  }

  update(): void {
    this.nearby = this.findNearbySettlement();
    if (this.open) {
      if (Phaser.Input.Keyboard.JustDown(this.escape) || Phaser.Input.Keyboard.JustDown(this.interactKey)) {
        this.close();
        return;
      }
      if (Phaser.Input.Keyboard.JustDown(this.one)) this.buyRation();
      if (Phaser.Input.Keyboard.JustDown(this.two)) this.buySword();
      if (Phaser.Input.Keyboard.JustDown(this.three)) this.acceptBounty();
      if (Phaser.Input.Keyboard.JustDown(this.four)) this.turnInBounty();
      return;
    }

    if (this.nearby && Phaser.Input.Keyboard.JustDown(this.interactKey)) this.showSettlement();
    if (Phaser.Input.Keyboard.JustDown(this.rationKey)) this.useRation();
  }

  get isOpen(): boolean {
    return this.open;
  }

  get interactionPrompt(): string {
    return this.nearby && !this.open
      ? `Press E to enter ${this.nearby.name}`
      : '';
  }

  get inventorySummary(): string {
    return `WEAPON ${this.weapon}   RATIONS ${this.rations}`;
  }

  onBanditDefeated(): void {
    if (this.quest === 'active') {
      this.questKills += 1;
      if (this.questKills >= 3) this.onMessage('Bounty complete! Return to any settlement and press E.');
      else this.onMessage(`Bounty progress: ${this.questKills}/3 bandits.`);
    }
  }

  private findNearbySettlement(): SettlementInfo | null {
    let closest: SettlementInfo | null = null;
    let best = 104;
    for (const settlement of this.settlements) {
      const distance = Phaser.Math.Distance.Between(
        this.player.x, this.player.y,
        (settlement.x + 0.5) * 16, (settlement.y + 0.5) * 16,
      );
      if (distance < best) {
        best = distance;
        closest = settlement;
      }
    }
    return closest;
  }

  private showSettlement(): void {
    if (!this.nearby) return;
    this.open = true;
    this.title.setText(`${this.nearby.name.toUpperCase()} — ${this.nearby.kind.toUpperCase()}`);
    this.refreshBody();
    this.panel.setVisible(true);
    this.title.setVisible(true);
    this.body.setVisible(true);
    this.hint.setVisible(true);
  }

  private refreshBody(): void {
    const questLine = this.quest === 'available'
      ? '3  Accept bounty: defeat 3 bandits (reward 30 coins)'
      : this.quest === 'active'
        ? `Bounty: defeat 3 bandits (${this.questKills}/3)`
        : 'Bounty: completed';
    this.body.setText(
      `Coins: ${this.getCoins()}\n\n1  Buy ration — 5 coins (${this.rations} carried)\n2  Buy arming sword — 20 coins\n${questLine}\n4  Claim bounty reward (when complete)\n\nEquipment: ${this.weapon}`,
    );
    this.hint.setText('E / ESC  Close     Q  Use ration outside');
  }

  private buyRation(): void {
    if (!this.spendCoins(5)) {
      this.onMessage('Not enough coins for a ration.');
      return;
    }
    this.rations += 1;
    this.onMessage('Ration purchased.');
    this.refreshBody();
  }

  private buySword(): void {
    if (this.weapon === 'Arming sword') {
      this.onMessage('You already carry an arming sword.');
    } else if (!this.spendCoins(20)) {
      this.onMessage('An arming sword costs 20 coins.');
    } else {
      this.weapon = 'Arming sword';
      this.setWeaponDamage(50);
      this.onMessage('Arming sword equipped. Your attacks are stronger.');
    }
    this.refreshBody();
  }

  private acceptBounty(): void {
    if (this.quest === 'available') {
      this.quest = 'active';
      this.questKills = 0;
      this.onMessage('Bounty accepted: defeat 3 bandits.');
    } else if (this.quest === 'active') {
      this.onMessage(`Bounty in progress: ${this.questKills}/3 bandits.`);
    } else {
      this.onMessage('You have already completed this bounty.');
    }
    this.refreshBody();
  }

  private turnInBounty(): void {
    if (this.quest === 'active' && this.questKills >= 3) {
      this.quest = 'completed';
      this.addCoins(30);
      this.onMessage('Bounty claimed: 30 coins added.');
    } else {
      this.onMessage('There is no completed bounty to claim.');
    }
    this.refreshBody();
  }

  private useRation(): void {
    if (this.rations <= 0) {
      this.onMessage('You have no rations. Buy some at a settlement.');
      return;
    }
    this.rations -= 1;
    this.heal(35);
    this.onMessage('You ate a ration and restored up to 35 health.');
  }

  private close(): void {
    this.open = false;
    this.panel.setVisible(false);
    this.title.setVisible(false);
    this.body.setVisible(false);
    this.hint.setVisible(false);
  }
}
