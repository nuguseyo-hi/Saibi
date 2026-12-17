import {AngelGaze} from './AngelGaze';
import {AngelAttack} from './AngelAttack';
import {AltarInkLayer} from './AltarInkLayer';
import type {AltarLightId} from './altarInk';
import type {InkStroke} from './strikes';
import Phaser from 'phaser';
import {altarBoss as data,altarLights,altarReleased,altarSurfaces,altarSafe,altarNear,altarAttack,canLandOnAltarPlatform,FLOOR_Y,ALTAR_WIDTH,altarStart} from './altarBoss';
import type {AltarAction} from './altarBoss';
import type {PrologueState} from './store';
import type {Point} from '../dungeon/model';
import {physics as movement,puppetArt} from './sideScroll';
export interface AltarBridge {read:()=>PrologueState;paused:()=>boolean;reduced:()=>boolean;act:(id:AltarAction,p:Point,remove?:boolean)=>void;editInk:(id:AltarLightId,stroke:InkStroke,p:Point)=>void;hit:(p:Point,elapsed:number,now:number)=>void;checkpoint:(p:Point)=>void;prompt:(id:AltarAction|null,hold:number)=>void;ready:()=>void}
/** No persistent effects run from render. Confirmed input and attack contacts cross the bridge. */
export class AltarScene extends Phaser.Scene {
 private b:AltarBridge;private inkLayer?:AltarInkLayer;private exitGate!:Phaser.GameObjects.Rectangle;private exitLabel!:Phaser.GameObjects.Text;private actor!:Phaser.GameObjects.Rectangle;private puppet!:Phaser.GameObjects.Image;private subject!:Phaser.GameObjects.Image;
 private floors!:Phaser.Physics.Arcade.StaticGroup;private floorArt!:Phaser.GameObjects.Container;private angelVeil!:Phaser.GameObjects.Graphics;
 private lampShadows:Phaser.GameObjects.Graphics[]=[];
 private gaze!:AngelGaze;
 private rays!:Phaser.GameObjects.Graphics;private attackArt!:AngelAttack;private ink!:Phaser.GameObjects.Graphics;
 private rift!:Phaser.GameObjects.Container;
 private riftArt!:Phaser.GameObjects.Graphics;
 private shownTorn=false;
 private wasInserted?:boolean;private belief!:Phaser.GameObjects.Text;private tokens:Phaser.GameObjects.Text[]=[];private strings!:Phaser.GameObjects.Graphics;
 private keys!:Record<string,Phaser.Input.Keyboard.Key>;private elapsed=0;private circuit='';private stamp='';private positionStamp='';private wasPaused=true;private lastCheckpoint=0;private lastGrounded=-1000;private jumpAt=-1000;private hold=0;private holdStarted:number|null=null;private near:AltarAction|null=null;private lastPrompt='';private lastLife=3;private handed=false;private activeMs=0;
 private drag:{kind:'reason'|'belief';id:AltarAction;start:Point;label?:Phaser.GameObjects.Text;origin?:Point;target?:Point}|null=null;
 constructor(bridge:AltarBridge){super('AltarBoss');this.b=bridge;}
 preload(){this.load.image('judgment-hand','/assets/prologue/dungeon-v2/angel-hand.webp');this.load.image('altar-bg','/assets/prologue/dungeon-v2/altar.webp');this.load.image('altar-paper','/assets/dungeon/paper.svg');this.load.image('altar-vessel','/assets/prologue/dungeon-v2/robe-side.webp');this.load.image('altar-person','/assets/prologue/dungeon-v2/blond-side.webp');}
 private text(x:number,y:number,text:string,size=24,color='#eadbb7'){return this.add.text(x,y,text,{fontFamily:'Memory Serif, Georgia, serif',fontSize:`${size}px`,color,lineSpacing:10}).setDepth(8);}
 create(){
  const p=this.b.read();this.lastLife=p.dungeon.stability;this.handed=p.altar.possessed;
  // The painted angel is the boss; code only lights, veils and annotates it.
  this.add.image(640,360,'altar-bg').setDisplaySize(1280,720).setScrollFactor(0);
  this.add.rectangle(640,360,1280,720,0x120d19,.15).setScrollFactor(0);
  this.angelVeil=this.add.graphics().setDepth(3);this.angelVeil.fillStyle(0x0d0a14,.78);this.angelVeil.fillPoints([{x:440,y:0},{x:860,y:0},{x:900,y:250},{x:1080,y:330},{x:1100,y:560},{x:180,y:560},{x:200,y:420},{x:390,y:300}],true);this.angelVeil.setAlpha(0);
  // The first beam is painted into the backdrop. Shade the lens and the spill separately.
  this.lampShadows=data.lights.map((lamp,i)=>{
   const shade=this.add.graphics({x:lamp.lampX+(i?-5:12),y:lamp.lampY+10}).setDepth(1);
   shade.setRotation(i?Math.PI/6:-Math.PI/6);
   for(let n=1;n<=20;n++){
    shade.fillStyle(0x100e1a,.11).fillEllipse(0,0,46+n*3,26+n*3);
    shade.fillStyle(0x181322,.072).fillEllipse(0,105,60+n*7,190+n*6);
   }
   return shade;
  });
  this.rays=this.add.graphics().setDepth(2);this.strings=this.add.graphics().setDepth(4);
  this.subject=this.add.image(data.subject.x,data.subject.y,'altar-person').setOrigin(.5,puppetArt.footY/puppetArt.sourceHeight).setDisplaySize(puppetArt.width*1.15,puppetArt.height*1.15).setDepth(5).setAlpha(.3);
  this.floorArt=this.add.container(0,0).setDepth(5);this.floors=this.physics.add.staticGroup();
  this.gaze=new AngelGaze(this);
  this.attackArt=new AngelAttack(this);this.ink=this.add.graphics().setDepth(10);
  const sign=data.objects.find(o=>o.id==='belief')!;
  this.shownTorn=p.altar.torn;
  this.rift=this.add.container(sign.x,sign.y-18).setDepth(7);
  this.riftArt=this.add.graphics();this.rift.add(this.riftArt);
  this.belief=this.text(sign.x,sign.y-18,data.belief,19,'#322532').setOrigin(.5).setAlign('center').setWordWrapWidth(220).setBackgroundColor('#e8d8b9').setPadding(12,8).setInteractive({useHandCursor:true});
  this.belief.on('pointerdown',(pointer:Phaser.Input.Pointer)=>{if(this.allowed('belief'))this.drag={kind:'belief',id:this.b.read().altar.torn?'identity':'belief',start:this.world(pointer)};});
  this.text(640,14,data.title,24,'#e8cd8e').setOrigin(.5,0).setStroke('#1d1420',5);
  for(const l of data.lights){
   // A dark card under each hanging plate keeps the sentence legible over the gold wings.
   const card=this.add.graphics().setDepth(7.5);card.fillStyle(0x1b1520,.86);card.fillRoundedRect(l.inkBounds.x+6,l.y-12,l.inkBounds.w-12,l.id==='light1'?112:84,6);
   this.text(l.inkBounds.x+14,l.y-40,l.id==='light1'?'I · 주 조명':'II · 보조 조명',16,'#e0c48e').setStroke('#1d1420',4);
   const [first,...rest]=l.after.split('\n');
   if(l.before)this.text(l.x-4,l.y,l.before,21).setOrigin(1,0);
   this.text(l.x,l.y,l.word,22,'#ffe7a4').setBackgroundColor('#4e3540').setPadding(4);
   this.text(l.x+38,l.y,first,20);
   if(rest.length)this.text(l.inkBounds.x+16,l.y+36,rest.join(' '),20).setWordWrapWidth(l.inkBounds.w-36);
  }
  for(const [index,r] of data.reasons.entries()){
   const paper=this.add.graphics().setDepth(7);paper.fillStyle(0x211a27,.92);paper.fillPoints([{x:r.x-172,y:r.y-40},{x:r.x+186,y:r.y-36},{x:r.x+182,y:r.y+96},{x:r.x-166,y:r.y+100}],true);paper.lineStyle(1,0x997e60,.8);paper.lineBetween(r.x-166,r.y+97,r.x+178,r.y+93);
   this.text(r.x-158,r.y-33,index?'II · 길의 기억':'I · 응답의 기억',15,'#c4b2a2');
   for(let row=0;row<2;row++){
    const word=row?'어둠':'빛',line=r.before[row],at=line.indexOf(word),prefix=line.slice(0,at),suffix=line.slice(at+word.length),x=r.x-160,y=r.y+row*52;
    const head=this.text(x,y,prefix,20);const tx=x+head.width+2;
    const token=this.text(tx,y,word,21,'#382736').setBackgroundColor('#e1cba7').setPadding(5).setFixedSize(56,0).setAlign('center').setInteractive({useHandCursor:true});this.tokens.push(token);
    this.text(tx+token.width+4,y,suffix,20);token.on('pointerdown',(pointer:Phaser.Input.Pointer)=>{if(this.allowed(r.id as AltarAction))this.drag={kind:'reason',id:r.id as AltarAction,start:this.world(pointer),label:token,origin:{x:tx,y},target:{x:tx,y:r.y+(1-row)*52}};});
   }
  }
  for(const c of data.cover){const g=this.add.graphics().setDepth(5);g.fillStyle(0x6c5351,.85);g.fillTriangle(c.x-10,FLOOR_Y,c.x+c.w+10,FLOOR_Y,c.x+c.w/2,FLOOR_Y-90);g.lineStyle(2,0xd6bd8e);g.lineBetween(c.x,FLOOR_Y-2,c.x+c.w,FLOOR_Y-2);this.text(c.x+c.w/2,FLOOR_Y-30,'紙',18).setOrigin(.5);}
  const exit=data.objects.find(o=>o.id==='exit')!;
  this.exitGate=this.add.rectangle(exit.x,FLOOR_Y-72,96,144,0x79533f,.2).setStrokeStyle(3,0xcbb798,.8).setDepth(7).setInteractive({useHandCursor:true});
  this.exitLabel=this.text(exit.x-10,FLOOR_Y+22,data.ui.exitLocked,16).setOrigin(.5).setStroke('#1d1420',4).setInteractive({useHandCursor:true});this.text(exit.x,FLOOR_Y-95,'幕',44,'#cbb798').setOrigin(.5);
  const leave=()=>{if(!this.b.paused())this.b.act('exit',this.position());};this.exitGate.on('pointerdown',leave);this.exitLabel.on('pointerdown',leave);
  this.actor=this.add.rectangle(altarStart.x,altarStart.y,34,88,0xffffff,0).setDepth(12);this.physics.add.existing(this.actor);this.body().setGravityY(movement.gravity).setMaxVelocity(300,700).setCollideWorldBounds(true);
  this.physics.world.setBounds(62,40,ALTAR_WIDTH-124,850);this.physics.add.collider(this.actor,this.floors,undefined,(_actor,platform)=>{const floor=(platform as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody,body=this.body();return canLandOnAltarPlatform(body.prev.y+body.height,body.velocity.y,floor.top);});
  this.puppet=this.add.image(altarStart.x,FLOOR_Y,p.altar.possessed?'altar-person':'altar-vessel').setOrigin(.5,puppetArt.footY/puppetArt.sourceHeight).setDisplaySize(puppetArt.width,puppetArt.height).setDepth(13);
  this.keys=this.input.keyboard!.addKeys('A,D,LEFT,RIGHT,SPACE,E,R') as Record<string,Phaser.Input.Keyboard.Key>;
  this.cameras.main.setBounds(0,0,ALTAR_WIDTH,720);
  this.input.on('pointermove',this.pointerMove);this.input.on('pointerup',this.pointerUp);this.input.on('pointerupoutside',this.cancelEdit);window.addEventListener('blur',this.cancelEdit);
  this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{window.removeEventListener('blur',this.cancelEdit);this.cancelEdit();});
  this.inkLayer=new AltarInkLayer(this,{read:this.b.read,position:()=>this.position(),paused:()=>this.b.paused()||!!this.drag,commit:(id,stroke)=>this.b.editInk(id,stroke,this.position())});
  this.refresh();const start=altarSafe(p.dungeon.position,p.altar);this.body().reset(start.x,start.y);this.positionStamp=this.savedPosition();this.b.ready();
 }
 private body(){return this.actor.body as Phaser.Physics.Arcade.Body;}
 position():Point{return {x:this.actor.x,y:this.actor.y};}
 private savedPosition(){const p=this.b.read().dungeon.position;return `${p.x}:${p.y}`;}
 private world(p:Phaser.Input.Pointer){return p.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;}
 private allowed(id:AltarAction){return !this.inkLayer?.editing&&!this.b.paused()&&altarNear(id,this.position(),this.b.read().altar);}
 private pointerMove=(p:Phaser.Input.Pointer)=>{if(!this.drag)return;if(this.b.paused()){this.cancelEdit();return;}const q=this.world(p);if(this.drag.label)this.drag.label.setPosition(q.x,q.y);this.ink.clear().lineStyle(7,0xa42f53,.95);if(this.drag.kind==='belief')this.belief.setAngle(Phaser.Math.Clamp((q.x-this.drag.start.x)/8,-15,15));};
 private pointerUp=(pointer:Phaser.Input.Pointer)=>{
  const d=this.drag;if(!d)return;const q=this.world(pointer),allowed=this.allowed(d.id);this.cancelEdit();if(!allowed)return;
  if(d.kind==='reason'&&d.target&&Math.hypot(q.x-d.target.x,q.y-d.target.y)<65)this.b.act(d.id,this.position());
  if(d.kind==='belief'&&Math.hypot(q.x-d.start.x,q.y-d.start.y)>80)this.b.act(d.id,this.position());

 };
 cancelEdit=()=>{if(this.drag?.label&&this.drag.origin)this.drag.label.setPosition(this.drag.origin.x,this.drag.origin.y);this.drag=null;this.inkLayer?.cancel();this.hold=0;this.holdStarted=null;this.belief?.setAngle(0);this.ink?.clear();};
 activate(remove=false){if(this.near&&this.allowed(this.near)){if(this.near==='light1'||this.near==='light2'){if(remove)this.inkLayer?.reset(this.near);else this.inkLayer?.begin(this.near);return;}if(this.near==='belief'&&!remove&&!this.b.read().altar.torn)return;this.b.act(this.near,this.position(),remove);}}
 private drawCosmicTear(open:boolean){
  const g=this.riftArt;g.clear();if(!open)return;
  const edge:Phaser.Geom.Point[]=[];
  for(let i=0;i<56;i++){const angle=i*Math.PI*2/56,rough=i%2===0?1:.88;edge.push(new Phaser.Geom.Point(Math.cos(angle)*330*rough,Math.sin(angle)*112*rough));}
  g.fillStyle(0x070816,.99);g.fillPoints(edge,true);
  g.fillStyle(0x4d286c,.48);g.fillEllipse(-70,12,470,145);
  g.fillStyle(0x173c6b,.45);g.fillEllipse(90,-18,365,105);
  g.fillStyle(0x9b477e,.25);g.fillEllipse(8,28,250,58);
  g.lineStyle(2,0x9483c5,.3);g.lineBetween(-210,37,175,-33);g.lineBetween(-140,-42,210,38);g.lineBetween(-35,-80,40,75);
  for(let i=0;i<76;i++){
   const x=((i*97)%560)-280,y=((i*53)%170)-85;if((x*x)/(285*285)+(y*y)/(88*88)>.78)continue;
   const radius=i%11===0?2.5:i%4===0?1.7:1;g.fillStyle(i%5===0?0xffe7c2:0xc8d5ff,.45+(i%4)*.13);g.fillCircle(x,y,radius);
  }
  g.lineStyle(17,0xe8d8bb,.98);g.strokePoints(edge,true);g.lineStyle(3,0x866974,.95);g.strokePoints(edge,true);
  for(let i=0;i<24;i++){const angle=i*Math.PI*2/24,r=120+(i%2)*8,x=Math.cos(angle)*r,y=Math.sin(angle)*r;g.lineStyle(1,0xf2dfbf,.7);g.lineBetween(x,y,x+Math.cos(angle)*10,y+Math.sin(angle)*8);}
 }
 private scatterPaper(){
  const colors=[0xe8d8bb,0xcdb994,0xf1e3c9];
  for(let i=0;i<18;i++){const angle=i*Math.PI*2/18,x=this.rift.x+Math.cos(angle)*275,y=this.rift.y+Math.sin(angle)*88;const bit=this.add.triangle(x,y,-12,-7,13,-5,1,12,colors[i%colors.length]).setDepth(9).setRotation(angle);
   this.tweens.add({targets:bit,x:x+Math.cos(angle)*(55+i%4*12),y:y+Math.sin(angle)*(38+i%3*10),rotation:angle+(i%2?1:-1)*1.4,alpha:0,duration:620+(i%4)*90,delay:i*7,ease:'Cubic.easeOut',onComplete:()=>bit.destroy()});
  }
 }
 private refresh(){
  const s=this.b.read().altar;this.stamp=JSON.stringify(s);this.floors.clear(true,true);this.floorArt.removeAll(true);
  const wings=altarReleased(s)?data.wings:[];
  for(const r of altarSurfaces(s)){const platform=this.add.rectangle(r.x+r.w/2,r.y+r.h/2,r.w,r.h,0,0);this.floors.add(platform);if(r.y<FLOOR_Y){const collision=(platform.body as Phaser.Physics.Arcade.StaticBody).checkCollision;collision.left=false;collision.right=false;collision.down=false;}if(!('paint' in r&&r.paint)&&!wings.includes(r))continue;this.floorArt.add(this.feather(r));}
  this.exitGate.setAlpha(s.possessed?1:.25);this.exitLabel.setText(s.possessed?data.ui.exitReady:data.ui.exitLocked).setColor(s.possessed?'#ffe5ae':'#8f7f75');
  if(s.inserted&&this.wasInserted===false&&!this.b.reduced()){
   this.tweens.add({targets:this.belief,scale:{from:1.32,to:1},angle:{from:-6,to:0},duration:380,ease:'Back.Out'});
  }
  this.wasInserted=s.inserted;
  const sign=data.objects.find(o=>o.id==='belief')!;
  this.subject.setAlpha(s.torn?1:.3).setVisible(!s.possessed);this.belief.setY(s.torn?212:sign.y-18).setText(s.torn?s.inserted?data.identity:'':data.belief).setFontSize(s.inserted?16:19).setVisible(!s.torn||s.inserted);
  if(this.shownTorn!==s.torn){
   this.tweens.killTweensOf(this.rift);this.rift.setAlpha(1).setScale(1);
   if(s.torn&&!this.b.reduced()){
    this.rift.setAlpha(0).setScale(.72,.2);
    this.tweens.add({targets:this.rift,alpha:1,scaleX:1,scaleY:1,duration:650,ease:'Cubic.easeOut'});
    this.scatterPaper();
   }
   this.shownTorn=s.torn;
  }
  this.drawCosmicTear(s.torn);this.rift.setVisible(s.torn);
  this.tokens.forEach((token,i)=>token.setText((i<2?s.reason1:s.reason2)?i%2?'빛':'어둠':i%2?'어둠':'빛'));
  this.strings.clear().lineStyle(3,0xc9a856,.8);
  for(const [i,r] of data.reasons.entries())if(!(i?s.reason2:s.reason1))this.strings.lineBetween(r.x+(i?-150:170),r.y+20,sign.x+(i?110:-110),sign.y-40);
  this.tweens.killTweensOf(this.angelVeil);if(this.b.reduced())this.angelVeil.setAlpha(s.torn?1:0);else this.tweens.add({targets:this.angelVeil,alpha:s.torn?1:0,duration:850});
  if(s.possessed&&!this.handed){this.handed=true;this.puppet.setTexture('altar-person');const g=this.add.graphics().setDepth(14);g.lineStyle(2,0xd7c49a,.8);g.lineBetween(this.actor.x,0,this.actor.x,this.actor.y);if(!this.b.reduced())this.tweens.add({targets:g,alpha:0,duration:900,onComplete:()=>g.destroy()});else g.destroy();}
 }
 update(_time:number,delta:number){
  if(!this.actor)return;const p=this.b.read(),s=p.altar;
  if(this.stamp!==JSON.stringify(s))this.refresh();
  if(this.savedPosition()!==this.positionStamp){this.positionStamp=this.savedPosition();const safe=altarSafe(p.dungeon.position,s);this.body().reset(safe.x,safe.y);}
  const lights=altarLights(s),circuit=JSON.stringify([lights,p.dungeon.stability===0]);if(this.circuit!==circuit){this.circuit=circuit;this.elapsed=0;}
  this.inkLayer?.draw();const paused=this.b.paused()||!!this.drag||!!this.inkLayer?.editing;if(this.b.paused())this.cancelEdit();
  this.puppet.setPosition(this.actor.x,this.body().bottom);
  if(this.inkLayer?.drawing&&!this.b.paused()){
   this.elapsed+=Math.min(delta,50)*.2;
   if(altarAttack(s,this.elapsed).phase==='strike')this.b.hit(this.position(),this.elapsed,Date.now());
  }
  if(paused){this.physics.world.pause();this.body().setVelocity(0);Object.values(this.keys).forEach(k=>k.reset());this.wasPaused=true;this.paintAttack(this.inkLayer?.drawing&&!this.b.paused()?Math.min(delta,50)*.2:0);return;}
  if(this.wasPaused){this.wasPaused=false;this.jumpAt=-1000;}
  this.physics.world.resume();this.activeMs+=Math.min(delta,50);this.elapsed+=Math.min(delta,50);
  const axis=Number(this.keys.D.isDown||this.keys.RIGHT.isDown)-Number(this.keys.A.isDown||this.keys.LEFT.isDown);this.body().setVelocityX(axis*movement.speed);if(axis)this.puppet.setFlipX(axis<0);
  if(this.body().blocked.down)this.lastGrounded=this.activeMs;if(Phaser.Input.Keyboard.JustDown(this.keys.SPACE))this.jumpAt=this.activeMs;
  if(this.activeMs-this.jumpAt<120&&this.activeMs-this.lastGrounded<100){this.body().setVelocityY(-movement.jumpSpeed);this.jumpAt=-1000;this.lastGrounded=-1000;}
  if(this.actor.y>805){this.body().reset(altarStart.x,altarStart.y);this.b.checkpoint(this.position());}
  const candidates=data.objects.filter(o=>altarNear(o.id,this.position(),s)&&(!(o.id==='light1'||o.id==='light2')||(!s.torn&&(o.id==='light1'||s.reason1)))&&(!['identity','hand'].includes(o.id)||s.torn)&&(o.id!=='belief'||!s.torn)&&(o.id!=='identity'||!s.possessed)&&(o.id!=='hand'||!s.possessed)&&(o.id!=='exit'||s.possessed));
  this.near=(candidates.sort((a,b)=>Math.abs(a.x-this.actor.x)-Math.abs(b.x-this.actor.x))[0]?.id as AltarAction)??null;
  if(this.near==='belief'&&this.keys.E.isDown){this.holdStarted??=performance.now();this.hold=performance.now()-this.holdStarted;if(this.hold>=1100){this.b.act('belief',this.position());this.hold=0;this.holdStarted=null;this.keys.E.reset();}}else{this.hold=0;this.holdStarted=null;}
  if(Phaser.Input.Keyboard.JustDown(this.keys.E)&&this.near!=='belief')this.activate();if(Phaser.Input.Keyboard.JustDown(this.keys.R)){
   if(s.torn&&!s.inserted&&altarNear('belief',this.position(),s))this.b.act('belief',this.position(),true);else this.activate(true);
  }
  const prompt=`${this.near}:${Math.floor(this.hold/100)}`;if(prompt!==this.lastPrompt){this.lastPrompt=prompt;this.b.prompt(this.near,this.hold/1100);}
  this.paintAttack(Math.min(delta,50));const frame=altarAttack(s,this.elapsed);if(frame.phase==='strike')this.b.hit(this.position(),this.elapsed,Date.now());
  if(p.dungeon.stability!==this.lastLife){this.lastLife=p.dungeon.stability;if(!this.b.reduced())this.cameras.main.flash(140,110,40,35);}
  if(this.activeMs-this.lastCheckpoint>2500&&this.body().blocked.down){this.lastCheckpoint=this.activeMs;this.b.checkpoint(this.position());}
 }
 private feather(r:{x:number;y:number;w:number;h:number}){
  const g=this.add.graphics();g.fillStyle(0xd7b35e,.95);g.fillPoints([{x:r.x-6,y:r.y+4},{x:r.x+r.w*.3,y:r.y-3},{x:r.x+r.w+8,y:r.y+2},{x:r.x+r.w-10,y:r.y+r.h},{x:r.x+r.w*.4,y:r.y+r.h-4},{x:r.x+6,y:r.y+r.h+2}],true);
  g.lineStyle(1,0x7a5a2c,.8);for(let x=r.x+8;x<r.x+r.w;x+=12)g.lineBetween(x,r.y+2,x-6,r.y+r.h-2);g.lineStyle(2,0xfbe7a8,.9);g.lineBetween(r.x,r.y+1,r.x+r.w,r.y+1);
  return g;
 }
 private paintAttack(dt:number){
  const s=this.inkLayer?.preview()??this.b.read().altar,l=altarLights(s),frame=altarAttack(s,this.elapsed);this.rays.clear();
  for(const [i,on] of [l.first,l.second].entries()){
   this.lampShadows[i].setVisible(!on);
   if(!on)continue;
   const lamp=data.lights[i],x=lamp.lampX+(i?-5:12),y=lamp.lampY+10;
   this.rays.fillStyle(0xe3c178,.16).fillTriangle(x,y,500,FLOOR_Y,800,FLOOR_Y);
   this.rays.fillStyle(0xffdf96,.58).fillEllipse(x,y,51,34);
   this.rays.fillStyle(0xfff3bf,.75).fillEllipse(x,y,32,21);
  }
  this.gaze.update(frame,this.position(),dt,this.b.reduced());
  this.attackArt.draw(frame,this.elapsed,l.second,this.b.reduced());
 }
}
