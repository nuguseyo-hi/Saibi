import Phaser from 'phaser';
import { corridor, corridorSlotAt } from './corridor';
import type { CorridorSlot } from './corridor';
import type { Point } from '../dungeon/model';
import type { PrologueState } from './store';
interface Bridge {read:()=>PrologueState;position:()=>Point;paused:()=>boolean;reduced:()=>boolean;insert:(slot:CorridorSlot,remove:boolean,position:Point)=>void}
/** Paper scenery and temporal feedback; the store alone resolves words and costs. */
export class CorridorLayer {
 private scene:Phaser.Scene;private b:Bridge;private ink:Phaser.GameObjects.Container;
 private blanks:Record<CorridorSlot,Phaser.GameObjects.Text>;private frames:Phaser.GameObjects.Text[]=[];
 private bridgeSuffix:Phaser.GameObjects.Text;
 private bones:Phaser.GameObjects.Image[]=[];private why:Phaser.GameObjects.Text[]=[];private puppets:Phaser.GameObjects.Container[]=[];private tears:Phaser.GameObjects.Graphics[]=[];
 private denial:Phaser.GameObjects.Text;private beam:Phaser.GameObjects.Graphics;private sun:Phaser.GameObjects.Container;
 private oldBridge:boolean;private gap:Phaser.GameObjects.Graphics;private lastCue='';private busyUntil=0;private rejection?:Phaser.GameObjects.Text;
 get busy(){return this.scene.time.now<this.busyUntil;}
 constructor(scene:Phaser.Scene,bridge:Bridge){
  this.scene=scene;this.b=bridge;const p=bridge.read();this.oldBridge=!!p.corridor.bridgeWord;
  const serif={fontFamily:'Memory Serif, serif',fontSize:'29px',color:'#ead8b2'};
  scene.add.text(935,126,corridor.record,{...serif,fontSize:'16px',color:'#3e2b34',align:'center',wordWrap:{width:200},lineSpacing:2}).setOrigin(.5).setAlpha(.85).setDepth(3);
  this.denial=scene.add.text(330,250,corridor.denial,{...serif,fontSize:'24px',color:'#5a3140'}).setOrigin(.5).setAngle(-4).setAlpha(.3).setDepth(1.5);
  scene.add.text(560,610,corridor.denial,{...serif,fontSize:'34px'}).setAngle(5).setAlpha(.14).setDepth(1.5);
  this.ink=scene.add.container(0,0).setDepth(5);
  // The sentence is written on the backdrop's torn ribbon; the blank sits in its empty frame.
  this.ink.add(scene.add.text(630,293,corridor.bridge.prefix,{...serif,fontSize:'26px',color:'#3e2b34'}).setOrigin(1,.5));
  this.bridgeSuffix=scene.add.text(758,293,corridor.bridge.suffix,{...serif,fontSize:'26px',color:'#3e2b34'}).setOrigin(0,.5);this.ink.add(this.bridgeSuffix);
  this.gap=scene.add.graphics().setDepth(2.5);
  // Unbuilt trust is a torn-out stretch of the paper ledge: the backdrop's floor shows through as void.
  const tear=[{x:333,y:428},{x:380,y:436},{x:430,y:426},{x:500,y:437},{x:560,y:427},{x:640,y:438},{x:700,y:428},{x:770,y:437},{x:840,y:427},{x:897,y:434},{x:897,y:486},{x:830,y:494},{x:760,y:480},{x:690,y:497},{x:610,y:482},{x:530,y:496},{x:450,y:481},{x:380,y:495},{x:333,y:484}];
  this.gap.fillStyle(0x0b0912,.4);this.gap.fillRect(333,480,564,70);this.gap.fillStyle(0x0b0912,.9);this.gap.fillPoints(tear,true);this.gap.lineStyle(2,0xe2cfaa,.55);this.gap.strokePoints(tear,true);
  const blank=(slot:CorridorSlot)=>{const s=corridor[slot];return scene.add.text(s.x,s.y,s.empty,{...serif,color:'#612f40',backgroundColor:'#ead7b3',padding:{x:14,y:7}}).setFixedSize(s.w,s.h).setOrigin(.5).setAlign('center').setDepth(7).setInteractive({useHandCursor:true}).on('pointerdown',()=>{if(!bridge.paused()&&!this.busy)bridge.insert(slot,false,bridge.position());});};
  this.blanks={bridge:blank('bridge'),door:blank('door')};
  for(let i=0;i<15;i++){
   const x=350+i*39,y=fallenY(i),bone=scene.add.image(x,y,'side-skull').setDisplaySize(64,40).setAngle((i%3-1)*8).setDepth(3);this.bones.push(bone);
   if(this.oldBridge)bone.setPosition(x,builtY(i)).setAngle((i%3-1)*3);
  }
  for(let i=0;i<7;i++)this.why.push(scene.add.text(380+i*95,330+(i%3)*42,corridor.why,{...serif,fontSize:`${22+i%3*7}px`,color:'#d3aaa8'}).setAngle(i%2?5:-5).setDepth(3).setAlpha(0));
  for(let i=0;i<3;i++){
   const x=935+i*58,y=362,g=scene.add.graphics();g.fillStyle(0x4a4145);g.fillPoints([{x:-21,y:-35},{x:20,y:-34},{x:39,y:81},{x:-40,y:78}],true);g.lineStyle(2,0xa08d7c);g.strokePoints([{x:-21,y:-35},{x:20,y:-34},{x:39,y:81},{x:-40,y:78}],true);g.fillStyle(0xb39a6b);g.fillEllipse(0,-58,48,64);g.lineStyle(2,0x50434c);for(let j=0;j<4;j++)g.lineBetween(-18+j*10,-78,-13+j*8,-33);const body=scene.add.container(x,y+14,[g]).setScale(.62).setAlpha(.9).setAngle(i%2?7:-6).setDepth(4);this.puppets.push(body);
   const string=scene.add.graphics().setDepth(2);string.lineStyle(1,0xc1aa91,.35);string.lineBetween(x,0,x,y-88);
  }
  const phrase=[...corridor.door.prefix];
  for(let i=0;i<phrase.length;i++){
   const t=i/(phrase.length-1),angle=Math.PI+t*Math.PI,x=DOOR.x+92*Math.cos(angle),y=DOOR.y+168*Math.sin(angle);
   const letter=scene.add.text(x,y,phrase[i],{...serif,fontSize:'21px',color:'#f0dfbd',stroke:'#24161c',strokeThickness:4}).setOrigin(.5).setAngle(t*180-90).setDepth(5);this.frames.push(letter);
  }
  scene.add.text(DOOR.x,392,corridor.door.suffix,{...serif,fontSize:'19px',color:'#f0dfbd',stroke:'#24161c',strokeThickness:4}).setOrigin(.5).setDepth(5);
  this.beam=scene.add.graphics().setDepth(2);this.beam.fillStyle(0xffdf92,.22);this.beam.fillTriangle(DOOR.x,250,950,432,1280,432);this.beam.setVisible(false);
  this.sun=scene.add.container(640,790).setScrollFactor(0).setDepth(42).setVisible(false);
  const rays=scene.add.graphics();rays.fillStyle(0xe9ba55,.9);for(let i=0;i<16;i++){const a=i*Math.PI/8;rays.fillTriangle(Math.cos(a)*83,Math.sin(a)*83,Math.cos(a+.07)*109,Math.sin(a+.07)*109,Math.cos(a+.17)*83,Math.sin(a+.17)*83);}rays.fillStyle(0xf9df9a);rays.fillCircle(0,0,82);rays.lineStyle(3,0x946f47);rays.strokeCircle(0,0,76);rays.lineBetween(-26,-12,-8,-16);rays.lineBetween(12,-16,30,-12);rays.beginPath();rays.arc(0,15,24,0,Math.PI);rays.strokePath();this.sun.add(rays);
  for(const puppet of this.puppets){const tear=scene.add.graphics();tear.fillStyle(0x130f1a);tear.fillPoints([{x:-17,y:-79},{x:4,y:-89},{x:18,y:-62},{x:9,y:-38},{x:-12,y:-45}],true);tear.lineStyle(2,0xb5a084);tear.strokePoints([{x:-17,y:-79},{x:4,y:-89},{x:18,y:-62},{x:9,y:-38},{x:-12,y:-45}],true);puppet.add(tear);this.tears.push(tear);}
  this.gap.setAlpha(this.oldBridge?0:1);
  this.update();
 }
 drop(clientX:number,clientY:number){const rect=this.scene.game.canvas.getBoundingClientRect(),camera=this.scene.cameras.main,p=camera.getWorldPoint((clientX-rect.left)*1280/rect.width,(clientY-rect.top)*720/rect.height),slot=corridorSlotAt(p);return slot&&!this.b.paused()&&!this.busy?slot:null;}
 remove(){const x=this.b.position().x;this.b.insert(x<SPLIT?'bridge':'door',true,this.b.position());}
 reject(word:string){this.rejection?.destroy();const s=this.b.position().x<SPLIT?corridor.bridge:corridor.door,x=s.x,y=s.y;const label=this.scene.add.text(x,y,word,{fontFamily:'Memory Serif, serif',fontSize:'29px',color:'#e2c3b4'}).setOrigin(.5).setDepth(40);this.rejection=label;if(this.b.reduced()){label.destroy();return;}this.scene.tweens.add({targets:label,x:x-40,y:y+90,angle:-17,alpha:0,duration:600,onComplete:()=>label.destroy()});}
 update(){
  const p=this.b.read(),built=!!p.corridor.bridgeWord,door=!!p.corridor.doorWord,reduced=this.b.reduced();
  this.blanks.bridge.setText(p.cue?.id==='corridor_sun'?'태양의 신':built?'동료':corridor.bridge.empty);this.blanks.door.setText(door?'배신':corridor.door.empty);
  this.bridgeSuffix.setText(p.cue?.id==='corridor_sun'?corridor.bridge.sunSuffix:corridor.bridge.suffix);
  const changed=built!==this.oldBridge;
  if(changed){
   this.busyUntil=this.scene.time.now+(reduced?0:1050);
   this.bones.forEach((bone,i)=>{this.scene.tweens.killTweensOf(bone);const y=built?builtY(i):fallenY(i),angle=built?(i%3-1)*3:(i%3-1)*24;if(reduced)bone.setY(y).setAngle(angle);else this.scene.tweens.add({targets:bone,y,angle,duration:built?580:440,delay:built?i*27:i*12,ease:built?'Back.easeOut':'Cubic.easeIn'});});
   if(built&&!reduced)this.scene.tweens.add({targets:this.puppets[0],angle:10,duration:220,yoyo:true,hold:250});
   this.scene.tweens.killTweensOf(this.gap);if(reduced)this.gap.setAlpha(built?0:1);else this.scene.tweens.add({targets:this.gap,alpha:built?0:1,duration:built?700:300,delay:built?250:0});
  }
  this.denial.setAlpha(built?.12:.3);
  this.why.forEach((text,i)=>{if(door){text.setAlpha(0);return;}const progressed=this.b.position().x>300+i*95;text.setAlpha(built&&progressed?.18+i%3*.09:0);});
  if(p.cue?.id!=='corridor_exit')this.frames.forEach((f,i)=>f.setAlpha(door?1:i%4===0?.08:.56));
  this.tears.forEach(t=>t.setVisible(door));
  const cue=p.cue?.id??'';
  if(cue==='corridor_sun'&&this.lastCue!==cue){
   const duration=reduced?0:p.events.includes('corridor_sun')?380:850;this.busyUntil=this.scene.time.now+duration*2+700;this.sun.setVisible(true).setPosition(640,reduced?210:790).setScale(1).setAlpha(1);
   const flash=this.scene.add.rectangle(640,360,1280,720,0xf8d988,.34).setScrollFactor(0).setDepth(41);const hand=this.scene.add.image(900,-260,'side-hand').setDisplaySize(430,470).setScrollFactor(0).setDepth(44).setAngle(-25);
   if(reduced){hand.setPosition(690,140);this.scene.time.delayedCall(700,()=>{hand.destroy();flash.destroy();this.sun.setVisible(false);});}
   else{
    this.scene.tweens.add({targets:this.sun,y:210,duration,ease:'Cubic.easeOut'});
    this.scene.tweens.add({targets:hand,x:675,y:145,delay:duration,duration:420,ease:'Cubic.easeInOut',onComplete:()=>{this.scene.tweens.add({targets:this.sun,scaleX:.12,scaleY:.07,angle:22,alpha:0,duration:330});this.scene.tweens.add({targets:flash,alpha:0,duration:350,onComplete:()=>flash.destroy()});this.scene.tweens.add({targets:hand,y:-280,delay:360,duration:420,onComplete:()=>hand.destroy()});}});
   }
  }
  if(cue==='corridor_exit'&&this.lastCue!==cue){this.beam.setVisible(true);if(!reduced)this.frames.forEach((f,i)=>this.scene.tweens.add({targets:f,x:f.x+(i<phraseHalf?-70:70),alpha:.25,duration:800}));}
  this.oldBridge=built;this.lastCue=cue;
 }
}
const phraseHalf=[...corridor.door.prefix].length/2;
/** Layout follows the single-screen backdrop: the left ribbon frame holds the bridge blank, the door holds the door blank. */
const DOOR={x:corridor.door.x,y:400},SPLIT=(corridor.bridge.x+corridor.door.x)/2-180;
const builtY=(i:number)=>447+(i%2)*3,fallenY=(i:number)=>640+(i%3)*24;
