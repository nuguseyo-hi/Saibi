import Phaser from 'phaser';
import { dungeon } from './content';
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
 private denial:Phaser.GameObjects.Text;private beam:Phaser.GameObjects.Graphics;
 private oldBridge:boolean;private highlightArt:Phaser.GameObjects.Graphics;
 private hover:CorridorSlot|null=null;
 private dragging=false;
 private folds:Phaser.GameObjects.Image[]=[];
 private lastCue='';private busyUntil=0;private rejection?:Phaser.GameObjects.Text;
 get busy(){return this.scene.time.now<this.busyUntil;}
 constructor(scene:Phaser.Scene,bridge:Bridge){
  this.scene=scene;this.b=bridge;const p=bridge.read();this.oldBridge=p.corridor.bridgeWord==='companion';
  const serif={fontFamily:'Memory Serif, serif',fontSize:'29px',color:'#ead8b2'};
  this.denial=scene.add.text(550,590,corridor.denial,{...serif,fontSize:'28px'}).setAlpha(.12).setDepth(2);
  this.ink=scene.add.container(0,0).setDepth(5);
  const {x,y,w}=corridor.bridge;
  const paper=scene.add.image(x+40,y,'side-paper').setDisplaySize(486,98);
  this.ink.add([paper,scene.add.text(x-w/2-16,y,corridor.bridge.prefix,{...serif,fontSize:'34px',color:'#27191b'}).setOrigin(1,.5)]);
  this.bridgeSuffix=scene.add.text(x+w/2+16,y,corridor.bridge.suffix,{...serif,fontSize:'34px',color:'#27191b'}).setOrigin(0,.5);
  this.ink.add(this.bridgeSuffix);
  this.highlightArt=scene.add.graphics().setDepth(8);
  for(let i=0;i<10;i++){
   const fold=scene.add.image(330+i*57,454,'side-paper').setOrigin(0,.5).setDisplaySize(63,40)
    .setTint(i%2?0xc6a47d:0xf1deb3).setDepth(2.9);
   if(!this.oldBridge)fold.scaleX=0;
   this.folds.push(fold);
  }
  const blank=(slot:CorridorSlot)=>{const s=corridor[slot];return scene.add.text(s.x,s.y,s.empty,{...serif,fontSize:'23px',color:'#44262a',backgroundColor:'#e5c99c',padding:{x:0,y:9}}).setFixedSize(s.w,s.h).setOrigin(.5).setAlign('center').setDepth(7).setInteractive({useHandCursor:true}).on('pointerdown',()=>{if(!bridge.paused()&&!this.busy)bridge.insert(slot,false,bridge.position());});};
  this.blanks={bridge:blank('bridge'),door:blank('door')};
  for(let i=0;i<15;i++){
   const x=350+i*39,y=fallenY(i),bone=scene.add.image(x,y,'side-skull').setDisplaySize(64,40).setAngle((i%3-1)*8).setDepth(3);bone.setAlpha(this.oldBridge?.58:.22);this.bones.push(bone);
   if(this.oldBridge)bone.setPosition(x,builtY(i)).setAngle((i%3-1)*3);
  }
  for(let i=0;i<7;i++)this.why.push(scene.add.text(380+i*95,330+(i%3)*42,corridor.why,{...serif,fontSize:`${22+i%3*7}px`,color:'#d3aaa8'}).setAngle(i%2?5:-5).setDepth(3).setAlpha(0));
  for(let i=0;i<3;i++){
   const x=935+i*58,y=374,g=scene.add.graphics();g.fillStyle(0x4a4145);g.fillPoints([{x:-21,y:-35},{x:20,y:-34},{x:39,y:81},{x:-40,y:78}],true);g.lineStyle(2,0xa08d7c);g.strokePoints([{x:-21,y:-35},{x:20,y:-34},{x:39,y:81},{x:-40,y:78}],true);g.fillStyle(0xb39a6b);g.fillEllipse(0,-58,48,64);g.lineStyle(2,0x50434c);for(let j=0;j<4;j++)g.lineBetween(-18+j*10,-78,-13+j*8,-33);const body=scene.add.container(x,y+14,[g]).setScale(.62).setAlpha(.9).setAngle(i%2?7:-6).setDepth(4);this.puppets.push(body);
   const string=scene.add.graphics().setDepth(2);string.lineStyle(1,0xc1aa91,.35);string.lineBetween(x,0,x,y-88);
  }
  const phrase=[...corridor.door.prefix];
  for(let i=0;i<phrase.length;i++){
   const t=i/(phrase.length-1),angle=Math.PI+t*Math.PI,x=DOOR.x+92*Math.cos(angle),y=DOOR.y+168*Math.sin(angle);
   const letter=scene.add.text(x,y,phrase[i],{...serif,fontSize:'21px',color:'#f0dfbd',stroke:'#24161c',strokeThickness:4}).setOrigin(.5).setAngle(t*180-90).setDepth(5);this.frames.push(letter);
  }
  scene.add.text(DOOR.x,392,corridor.door.suffix,{...serif,fontSize:'19px',color:'#f0dfbd',stroke:'#24161c',strokeThickness:4}).setOrigin(.5).setDepth(5);
  this.beam=scene.add.graphics().setDepth(2);this.beam.fillStyle(0xffdf92,.22);this.beam.fillTriangle(DOOR.x,250,950,432,1280,432);this.beam.setVisible(false);
  for(const puppet of this.puppets){const tear=scene.add.graphics();tear.fillStyle(0x130f1a);tear.fillPoints([{x:-17,y:-79},{x:4,y:-89},{x:18,y:-62},{x:9,y:-38},{x:-12,y:-45}],true);tear.lineStyle(2,0xb5a084);tear.strokePoints([{x:-17,y:-79},{x:4,y:-89},{x:18,y:-62},{x:9,y:-38},{x:-12,y:-45}],true);puppet.add(tear);this.tears.push(tear);}

  this.update();
 }
 drop(clientX:number,clientY:number){const rect=this.scene.game.canvas.getBoundingClientRect(),camera=this.scene.cameras.main,p=camera.getWorldPoint((clientX-rect.left)*1280/rect.width,(clientY-rect.top)*720/rect.height),slot=corridorSlotAt(p);return slot&&!this.b.paused()&&!this.busy?slot:null;}
 remove(){const x=this.b.position().x;this.b.insert(x<SPLIT?'bridge':'door',true,this.b.position());}
 highlight(slot:CorridorSlot|null,dragging:boolean){this.hover=slot;this.dragging=dragging;}
 reject(slot:CorridorSlot,word:string){
  this.rejection?.destroy();
  const {x,y}=corridor[slot];
  const blot=this.scene.add.graphics().setDepth(39).setPosition(x,y);
  blot.fillStyle(0x431523,.84);
  for(let i=0;i<12;i++)blot.fillCircle(Math.sin(i*4)*32,Math.cos(i*3)*13,5+i);
  this.scene.tweens.add({targets:blot,alpha:0,duration:this.b.reduced()?180:560,onComplete:()=>blot.destroy()});
  const label=this.scene.add.text(x,y,word,{fontFamily:'Memory Serif, serif',fontSize:'29px',color:'#e2c3b4'}).setOrigin(.5).setDepth(40);this.rejection=label;if(this.b.reduced()){label.destroy();return;}this.scene.tweens.add({targets:label,x:x-40,y:y+90,angle:-17,alpha:0,duration:600,onComplete:()=>label.destroy()});}
 update(){
  const p=this.b.read(),built=p.corridor.bridgeWord==='companion',door=!!p.corridor.doorWord,reduced=this.b.reduced();
  this.blanks.bridge.setText(p.corridor.bridgeWord==='sun'?'태양의 신':built?'동료':corridor.bridge.empty);this.blanks.door.setText(door?'배신':corridor.door.empty);
  this.bridgeSuffix.setText(p.corridor.bridgeWord==='sun'?corridor.bridge.sunSuffix:corridor.bridge.suffix);
  const art=this.highlightArt.clear();
  if(p.corridor.bridgeWord==='sun'){
   for(const h of [54,32,18,8,3])art.fillStyle(0xffdf87,3/h).fillRect(330,440-h/2,570,h);
   for(let i=0;i<36;i++){
    const t=(i*.317+(reduced?0:this.scene.time.now/2100))%1;
    art.fillStyle(0xfff7bf,1-t).fillCircle(333+i*16,440-t*54,1+i%3);
   }
  }
  for(const slot of ['bridge','door'] as const){
   const spec=corridor[slot],blank=this.blanks[slot];
   const anchor=dungeon.rooms[0].objects.find(o=>o.id===spec.id)!;
   const pos=this.b.position();
   const near=Math.hypot(pos.x-anchor.x,pos.y-anchor.y)<=dungeon.rules.interactionRadius;
   const hot=near&&(!this.dragging||this.hover===slot)&&!(slot==='bridge'?built:door);
   const lift=hot&&!reduced?3+Math.sin(this.scene.time.now/260)*1.6:0;
   blank.y=spec.y-lift;
   if(hot||near&&this.dragging){
    for(const size of [16,9,4])art.lineStyle(size,0xffba44,hot?.29:.13).strokeRect(spec.x-spec.w/2,blank.y-spec.h/2,spec.w,spec.h);
    art.lineStyle(2,0xffdf80).strokeRect(spec.x-spec.w/2,blank.y-spec.h/2,spec.w,spec.h);
   }
   art.lineStyle(1.6,0x744331,.85);
   for(const dir of [-1,1]){
    const top=blank.y+dir*(spec.h/2-4),left=spec.x+dir*(spec.w/2-4);
    for(let i=4;i<spec.w-8;i+=9)art.lineBetween(spec.x-spec.w/2+i,top,spec.x-spec.w/2+i+5,top);
    for(let i=4;i<spec.h-8;i+=9)art.lineBetween(left,blank.y-spec.h/2+i,left,blank.y-spec.h/2+i+5);
   }
  }
  const changed=built!==this.oldBridge;
  if(changed){
   this.busyUntil=this.scene.time.now+(reduced?0:1050);
   this.bones.forEach((bone,i)=>{this.scene.tweens.killTweensOf(bone);const y=built?builtY(i):fallenY(i),angle=built?(i%3-1)*3:(i%3-1)*24;bone.setAlpha(built?.58:.22);if(reduced)bone.setY(y).setAngle(angle);else this.scene.tweens.add({targets:bone,y,angle,duration:built?580:440,delay:built?i*27:i*12,ease:built?'Back.easeOut':'Cubic.easeIn'});});
   if(built&&!reduced)this.scene.tweens.add({targets:this.puppets[0],angle:10,duration:220,yoyo:true,hold:250});
   this.folds.forEach((fold,i)=>{
    this.scene.tweens.killTweensOf(fold);
    const scaleX=built?63/fold.width:0;
    if(reduced)fold.scaleX=scaleX;
    else this.scene.tweens.add({targets:fold,scaleX,delay:built?i*65:(9-i)*40,duration:225,ease:'Sine.easeOut'});
   });
  }
  this.denial.setAlpha(built?.04:.12);
  this.why.forEach((text,i)=>{if(door){text.setAlpha(0);return;}const progressed=this.b.position().x>300+i*95;text.setAlpha(built&&progressed?.18+i%3*.09:0);});
  if(p.cue?.id!=='corridor_exit')this.frames.forEach((f,i)=>f.setAlpha(door?1:i%4===0?.08:.56));
  this.tears.forEach(t=>t.setVisible(door));
  const cue=p.cue?.id??'';
  if(cue==='corridor_exit'&&this.lastCue!==cue){this.beam.setVisible(true);if(!reduced)this.frames.forEach((f,i)=>this.scene.tweens.add({targets:f,x:f.x+(i<phraseHalf?-70:70),alpha:.25,duration:800}));}
  this.oldBridge=built;this.lastCue=cue;
 }
}
const phraseHalf=[...corridor.door.prefix].length/2;
/** Layout follows the single-screen backdrop: the left ribbon frame holds the bridge blank, the door holds the door blank. */
const DOOR={x:corridor.door.x,y:400},SPLIT=(corridor.bridge.x+corridor.door.x)/2-180;
const builtY=(i:number)=>447+(i%2)*3,fallenY=(i:number)=>605+(i%3)*26;
