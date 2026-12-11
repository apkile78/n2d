import Phaser from 'phaser';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create(): void {
    const { width, height } = this.scale;
    const centerX = width / 2;
    const centerY = height / 2;

    this.add.rectangle(centerX, centerY, width, height, 0x202a25);
    this.add.rectangle(centerX, centerY + 118, width, 190, 0x29392d);
    this.add.rectangle(centerX, centerY + 198, width, 30, 0x354733);

    // Deliberately geometric pixel-art scenery; no external art assets yet.
    const skyline = this.add.graphics();
    skyline.fillStyle(0x17221d);
    for (let i = 0; i < 18; i += 1) {
      const x = (i * 83) % width;
      const h = 35 + ((i * 29) % 85);
      skyline.fillRect(x, centerY + 92 - h, 42, h);
      skyline.fillRect(x + 8, centerY + 80 - h, 8, 12);
    }

    this.add.text(centerX, centerY - 105, 'N2D', {
      fontFamily: 'monospace',
      fontSize: '76px',
      color: '#e8d7a8',
      fontStyle: 'bold',
      stroke: '#382d20',
      strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.text(centerX, centerY - 42, 'A MEDIEVAL WAR SANDBOX', {
      fontFamily: 'monospace',
      fontSize: '17px',
      color: '#d1c39d',
      letterSpacing: 4,
    }).setOrigin(0.5);

    const start = this.add.text(centerX, centerY + 65, '[ NEW WORLD ]', {
      fontFamily: 'monospace',
      fontSize: '23px',
      color: '#f0dfb4',
      backgroundColor: '#55452d',
      padding: { x: 22, y: 14 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    start.on('pointerover', () => start.setColor('#ffffff'));
    start.on('pointerout', () => start.setColor('#f0dfb4'));
    start.on('pointerdown', () => {
      const seed = Math.floor(Math.random() * 2_000_000_000);
      this.scene.start('CampaignScene', { seed });
    });

    this.add.text(centerX, height - 34, 'RAISE AN ARMY  •  FIGHT BATTLES  •  CONQUER', {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#a6a083',
    }).setOrigin(0.5);
  }
}