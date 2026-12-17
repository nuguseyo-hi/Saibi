import Phaser from 'phaser';
import {AngelGaze} from './AngelGaze';
import {AngelAttack} from './AngelAttack';
import {altarBoss,canLandOnAltarPlatform,FLOOR_Y,altarStart} from './altarBoss';
import {anchors,brokenRite,cutRite,riteAttacks,riteClock,riteFrame,riteSafe,riteSlotNear} from './altarRite';
import type {RiteAction,RiteFrame} from './altarRite';
import type {PrologueState} from './store';
import type {Point} from '../dungeon/model';
import {physics as movement,puppetArt} from './sideScroll';

export interface AltarBridge{
 read:()=>PrologueState;
 paused:()=>boolean;
 reduced:()=>boolean;
 hit:(position:Point,frame:RiteFrame,now:number)=>void;
 act:(action:RiteAction,position:Point)=>void;
 checkpoint:(position:Point)=>void;
 locate:(point:Point)=>void;
 ready:()=>void;
}
const asset='/assets/prologue/dungeon-v2/';
export class AltarScene extends Phaser.Scene {
 private player!:Phaser.GameObjects.Rectangle;
 private puppet!:Phaser.GameObjects.Image;
 private floors!:Phaser.Physics.Arcade.StaticGroup;
 private scenery!:Phaser.GameObjects.Graphics;
 private veil!:Phaser.GameObjects.Graphics;
 private lamps!:Phaser.GameObjects.Graphics;
 private keys!:Record<string,Phaser.Input.Keyboard.Key>;
 private gaze!:AngelGaze;
 private attacks!:AngelAttack;
 private clock=riteClock();
 private frame:RiteFrame|null=null;
 private posed='';
 private flags='';
 private geometry='';
 private activeMs=0;
 private groundedAt=-1000;
 private jumpAt=-1000;
 private checkpointAt=0;
 private reportedAt=0;
 private finishedAt=0;
 private pausedLast=true;
 private life=3;
 constructor(private readonly bridge:AltarBridge){super('AltarBoss');}
 preload(){
  this.load.image('altar-bg',asset+'altar.webp');
  this.load.image('judgment-hand',asset+'angel-hand.webp');
  this.load.image('altar-vessel',asset+'robe-side.webp');
  this.load.image('altar-person',asset+'blond-side.webp');
 }
 create(){
  const p=this.bridge.read(),r=p.altarRite!;
  this.life=p.dungeon.stability;
  this.add.image(640,360,'altar-bg').setDisplaySize(1280,720);
  this.add.rectangle(640,360,1280,720,0x120d19,.15);
  this.lamps=this.add.graphics().setDepth(2);
  this.veil=this.add.graphics().setDepth(3);
  this.scenery=this.add.graphics().setDepth(5);
  this.floors=this.physics.add.staticGroup();
  this.gaze=new AngelGaze(this);
  this.attacks=new AngelAttack(this);
  this.player=this.add.rectangle(altarStart.x,altarStart.y,34,88,0xffffff,0);
  this.physics.add.existing(this.player);
  this.body.setGravityY(movement.gravity).setMaxVelocity(310,775).setCollideWorldBounds(true);
  this.physics.world.setBounds(62,16,1156,820);
  this.physics.add.collider(this.player,this.floors,undefined,(_actor,platform)=>{
   const floor=(platform as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody;
   return canLandOnAltarPlatform(this.body.prev.y+this.body.height,this.body.velocity.y,floor.top);
  });
  this.puppet=this.add.image(altarStart.x,FLOOR_Y,'altar-vessel').setDepth(13)
   .setOrigin(.5,puppetArt.footY/puppetArt.sourceHeight).setDisplaySize(puppetArt.width,puppetArt.height);
  this.keys=this.input.keyboard!.addKeys('A,D,LEFT,RIGHT,SPACE') as Record<string,Phaser.Input.Keyboard.Key>;
  const start=riteSafe(p.dungeon.position,r);
  this.body.reset(start.x,start.y);
  this.bridge.locate(start);
  this.bridge.ready();
 }
 private get body(){return this.player.body as Phaser.Physics.Arcade.Body;}
 position():Point{return {x:this.player.x,y:this.player.y};}
 clearInput(){if(this.keys)Object.values(this.keys).forEach(key=>key.reset());this.jumpAt=-1000;}
 private refreshGeometry(broken:boolean){
  const mark=String(broken);
  if(this.geometry===mark)return;
  this.geometry=mark;
  this.scenery.clear();this.floors.clear(true,true);
  const surfaces=[...altarBoss.platforms,...(broken?altarBoss.wings:[])];
  for(const r of surfaces){
   const platform=this.add.rectangle(r.x+r.w/2,r.y+r.h/2,r.w,r.h,0,0);
   this.floors.add(platform);
   if(r.y>=FLOOR_Y)continue;
   const c=(platform.body as Phaser.Physics.Arcade.StaticBody).checkCollision;
   c.left=false;c.right=false;c.down=false;
   const wing=broken&&altarBoss.wings.includes(r);
   this.scenery.fillStyle(wing?0xae8252:0x49363d,.95).fillPoints([
    {x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w-12,y:r.y+r.h},{x:r.x+12,y:r.y+r.h-2}
   ],true);
   this.scenery.lineStyle(2,wing?0xf1d3a0:0xaf9363,.92).lineBetween(r.x,r.y,r.x+r.w,r.y);
   if(wing)for(let i=9;i<r.w-16;i+=12)this.scenery.lineStyle(1,0x82512e,.8)
    .lineBetween(r.x+i,r.y+3,r.x+i+8,r.y+r.h-3);
  }
  for(const c of altarBoss.cover){
   this.scenery.fillStyle(0x211a28,.93).fillPoints([
    {x:c.x-10,y:FLOOR_Y},{x:c.x-5,y:FLOOR_Y-47},{x:c.x+c.w*.52,y:FLOOR_Y-74},
    {x:c.x+c.w+5,y:FLOOR_Y-48},{x:c.x+c.w+10,y:FLOOR_Y}
   ],true);
   this.scenery.lineStyle(2,0xa58d66,.9).lineBetween(c.x-5,FLOOR_Y-47,c.x+c.w*.52,FLOOR_Y-74)
    .lineBetween(c.x+c.w*.52,FLOOR_Y-74,c.x+c.w+5,FLOOR_Y-48);
  }
 }
 update(_now:number,delta:number){
  if(!this.player)return;
  const p=this.bridge.read(),r=p.altarRite!;
  const dt=Math.min(44,delta),position=this.position(),a=riteAttacks(r),cuts=cutRite(r);
  const paused=this.bridge.paused()||!!r.cue||!p.dungeon.stability;
  this.refreshGeometry(brokenRite(r));
  if(!this.life&&p.dungeon.stability){
   this.clock=riteClock();this.frame=null;const safe=riteSafe(p.dungeon.position,r);
   this.body.reset(safe.x,safe.y);this.bridge.locate(safe);
  }
  if(this.life>p.dungeon.stability&&!this.bridge.reduced())this.cameras.main.flash(150,108,29,40);
  this.life=p.dungeon.stability;
  const mark=[r.phase,a.hand,a.light,a.slam,a.burn,a.tracksHand,a.tracksLight,a.narrow].join(':');
  if(mark!==this.flags){this.flags=mark;this.clock=riteClock();this.frame=null;}
  this.puppet.setTexture(r.phase==='possessed'?'altar-person':'altar-vessel')
   .setDisplaySize(puppetArt.width,puppetArt.height).setPosition(this.player.x,this.body.bottom);
  const pose=[r.phase,cuts.left,cuts.right,a.light,a.slam,a.burn].join(':');
  if(pose!==this.posed){
   this.posed=pose;this.lamps.clear();this.veil.clear();
   const beams=r.phase==='entrance'?[true,true]:[!cuts.left,a.light];
   for(const [i,on] of beams.entries()){
    const lamp=altarBoss.lights[i],x=lamp.lampX,y=lamp.lampY;
    if(on){
     this.lamps.fillStyle(0xf9cb78,i&&a.burn?.15:.084).fillTriangle(x,y+8,x-190,FLOOR_Y,x+165,FLOOR_Y);
     this.lamps.lineStyle(2,0xb99a5b,.75).lineBetween(x,y-45,x,y);
     this.lamps.fillStyle(0xffdf91,.9).fillEllipse(x,y,36,19);
    }else{
     for(let n=1;n<11;n++){
      this.veil.fillStyle(0x100d19,.13).fillEllipse(x,y,27+n*6,20+n*5);
      this.veil.fillStyle(0x100d19,.037).fillEllipse(x,y+130,72+n*18,235+n*8);
     }
    }
   }
  }
  if(this.frame){
   if(paused)this.gaze.update(this.frame,position,0,this.bridge.reduced());
   this.attacks.draw(this.frame,0,this.frame.column,this.bridge.reduced(),this.frame);
  }else{
   const inert=riteFrame(r,this.clock,0,position);
   this.attacks.draw({...inert,rect:null},0,false,this.bridge.reduced());
   this.gaze.update(brokenRite(r)||r.phase==='entrance'?inert:{...inert,phase:'warmup'},position,paused?0:dt,this.bridge.reduced());
  }
  if(paused){
   if(!this.pausedLast)this.clearInput();
   this.pausedLast=true;this.physics.world.pause();return;
  }
  this.pausedLast=false;this.physics.world.resume();this.activeMs+=dt;
  const axis=Number(this.keys.D.isDown||this.keys.RIGHT.isDown)-Number(this.keys.A.isDown||this.keys.LEFT.isDown);
  const still=r.phase==='collapse'||r.phase==='award';
  this.body.setVelocityX(still?0:axis*movement.speed);
  if(axis&&!still)this.puppet.setFlipX(axis<0);
  if(this.body.onFloor())this.groundedAt=this.activeMs;
  if(!still&&Phaser.Input.Keyboard.JustDown(this.keys.SPACE))this.jumpAt=this.activeMs;
  if(this.activeMs-this.jumpAt<120&&this.activeMs-this.groundedAt<105){
   this.body.setVelocityY(-movement.jumpSpeed);this.jumpAt=-1000;this.groundedAt=-1000;
  }
  if(this.activeMs-this.reportedAt>38){this.reportedAt=this.activeMs;this.bridge.locate(position);}
  if(this.activeMs-this.checkpointAt>2000&&this.body.onFloor()){
   this.checkpointAt=this.activeMs;this.bridge.checkpoint(position);
  }
  if(r.phase==='entrance'&&position.x>=377)this.bridge.act({type:'awaken'},position);
  if(r.phase==='fight'){
   for(const side of ['left','right'] as const){
    if(!r.seen.includes(side==='left'?'leftVisit':'rightVisit')&&Math.abs(position.x-anchors[side].x)<73&&riteSlotNear(side,position)){
     this.bridge.act({type:'inspect',side},position);return;
    }
   }
   this.frame=riteFrame(r,this.clock,dt,position);
   const gaze=this.frame.phase==='off'?{...this.frame,phase:'warmup' as const}:this.frame;
   this.gaze.update(gaze,position,dt,this.bridge.reduced());
   if(this.frame.phase==='strike'&&!this.frame.harmless)this.bridge.hit(position,this.frame,Date.now());
  }
  if(r.phase==='collapse'){
   this.finishedAt+=dt;
   if(this.finishedAt>1550||this.bridge.reduced())this.bridge.act({type:'collapse'},position);
  }
 }
}
