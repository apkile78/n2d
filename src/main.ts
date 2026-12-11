import Phaser from 'phaser';
import { MenuScene } from './scenes/MenuScene';
import { CampaignScene } from './scenes/CampaignScene';
import { BattleScene } from './scenes/BattleScene';
import './style.css';
const config:Phaser.Types.Core.GameConfig={type:Phaser.AUTO,parent:'game',backgroundColor:'#171b19',pixelArt:true,antialias:false,roundPixels:true,scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH,width:960,height:600},physics:{default:'arcade',arcade:{debug:false}},scene:[MenuScene,CampaignScene,BattleScene]};
new Phaser.Game(config);