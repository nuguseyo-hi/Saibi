import {AltarInkLayer} from './AltarInkLayer';
import type {AltarLightId} from './altarInk';
import type {InkStroke} from './strikes';
import Phaser from 'phaser';
import {altarBoss as data,altarLights,altarReleased,altarSurfaces,altarSafe,altarNear,altarAttack,canLandOnAltarPlatform} from './altarBoss';
import type {AltarAction} from './altarBoss';
import type {PrologueState} from './store';
import type {Point} from '../dungeon/model';
import {physics as movement,puppetArt} from './sideScroll';
export interface AltarBridge {read:()=>PrologueState;paused:()=>boolean;reduced:()=>boolean;act:(id:AltarAction,p:Point,remove?:boolean)=>void;editInk:(id:AltarLightId,stroke:InkStroke,p:Point)=>void;hit:(p:Point,elapsed:number,now:number)=>void;checkpoint:(p:Point)=>void;prompt:(id:AltarAction|null,hold:number)=>void;ready:()=>void}
/** No persistent effects run from render. Confirmed input and attack contacts cross the bridge. */
export class AltarScene extends Phaser.Scene {
 private b:AltarBridge;private inkLayer?:AltarInkLayer;private exitGate!:Phaser.GameObjects.Rectangle;private exitLabel!:Phaser.GameObjects.Text;private actor!:Phaser.GameObjects.Rectangle;private puppet!:Phaser.GameObjects.Image;private subject!:Phaser.GameObjects.Image;
 private floors!:Phaser.Physics.Arcade.StaticGroup;private floorArt!:Phaser.GameObjects.Container;private angel!:Phaser.GameObjects.Container;
 private arms:Phaser.GameObjects.Container[]=[];private wings:Phaser.GameObjects.Container[]=[];private rays!:Phaser.GameObjects.Graphics;private attackArt!:Phaser.GameObjects.Graphics;private ink!:Phaser.GameObjects.Graphics;
 private belief!:Phaser.GameObjects.Text;private tokens:Phaser.GameObjects.Text[]=[];private strings!:Phaser.GameObjects.Graphics;private rift!:Phaser.GameObjects.Container;private riftArt!:Phaser.GameObjects.Graphics;private shownTorn=false;
 private keys!:Record<string,Phaser.Input.Keyboard.Key>;private elapsed=0;private circuit='';private stamp='';private positionStamp='';private wasPaused=true;private lastCheckpoint=0;private lastGrounded=-1000;private jumpAt=-1000;private hold=0;private holdStarted:number|null=null;private near:AltarAction|null=null;private lastPrompt='';private lastLife=3;private handed=false;private activeMs=0;
 private drag:{kind:'reason'|'belief';id:AltarAction;start:Point;label?:Phaser.GameObjects.Text;origin?:Point;target?:Point}|null=null;
 constructor(bridge:AltarBridge){super('AltarBoss');this.b=bridge;}
 preload(){this.load.image('altar-bg','/assets/prologue/altar.svg');this.load.image('altar-paper','/assets/dungeon/paper.svg');this.load.image('altar-vessel','/assets/prologue/vessel.svg');this.load.image('altar-person','/assets/prologue/inquisitor.svg');}
 private text(x:number,y:number,text:string,size=24,color='#eadbb7'){return this.add.text(x,y,text,{fontFamily:'Memory Serif, Georgia, serif',fontSize:`${size}px`,color,lineSpacing:10}).setDepth(8);}
 create(){
  const p=this.b.read();this.lastLife=p.dungeon.stability;this.handed=p.altar.possessed;this.shownTorn=p.altar.torn;
  this.add.image(640,360,'altar-bg').setDisplaySize(1280,720).setScrollFactor(0).setAlpha(.48);
  this.add.rectangle(640,360,1280,720,0x120d19,.62).setScrollFactor(0);
  // Engraved paper arch: intentionally layered materials, crisp edges and hatch marks.
  const arch=this.add.graphics().setDepth(1);arch.lineStyle(24,0x6d5545,.6);arch.strokeEllipse(1450,360,1100,900);arch.lineStyle(2,0xc2a46b,.55);arch.strokeEllipse(1450,360,1030,840);
  for(let i=0;i<32;i++){const a=i*Math.PI/16;arch.lineBetween(1450+505*Math.cos(a),360+410*Math.sin(a),1450+535*Math.cos(a),360+440*Math.sin(a));}
  this.rays=this.add.graphics().setDepth(2);this.angel=this.add.container(1450,270).setDepth(3);this.makeAngel();this.strings=this.add.graphics().setDepth(4);
  this.subject=this.add.image(1660,620,'altar-person').setOrigin(.5,1).setDisplaySize(98,168).setDepth(5).setAlpha(.3);
  this.floorArt=this.add.container(0,0).setDepth(5);this.floors=this.physics.add.staticGroup();
  this.attackArt=this.add.graphics().setDepth(6);this.rift=this.add.container(1530,260).setDepth(7).setVisible(false);this.riftArt=this.add.graphics();this.rift.add(this.riftArt);this.ink=this.add.graphics().setDepth(10);
  this.belief=this.text(1530,260,data.belief,23,'#322532').setOrigin(.5).setBackgroundColor('#e8d8b9').setPadding(18,12).setInteractive({useHandCursor:true});
  this.belief.on('pointerdown',(pointer:Phaser.Input.Pointer)=>{if(this.allowed('belief'))this.drag={kind:'belief',id:this.b.read().altar.torn?'identity':'belief',start:this.world(pointer)};});
  this.text(1450,45,data.title,29,'#c8ab71').setOrigin(.5);
  for(const l of data.lights){
   this.text(l.x-95,l.y-85,l.id==='light1'?'I · 주 조명':'II · 보조 조명',17,'#c5a675');
   this.text(l.x-95,l.y,l.before,25);this.text(l.x,l.y,l.word,26,'#ffe7a4').setBackgroundColor('#4e3540').setPadding(4);
   this.text(l.x+40,l.y,l.after,22);
  }
  for(const [index,r] of data.reasons.entries()){
   const paper=this.add.graphics().setDepth(7);paper.fillStyle(0x211a27,.94);paper.fillPoints([{x:r.x-178,y:r.y-10},{x:r.x+300,y:r.y-6},{x:r.x+295,y:r.y+100},{x:r.x-170,y:r.y+105}],true);paper.lineStyle(1,0x997e60,.8);paper.lineBetween(r.x-170,r.y+102,r.x+290,r.y+98);
   this.text(r.x-160,r.y-38,index?'II · 길의 기억':'I · 응답의 기억',17,'#ae9d91');
   for(let row=0;row<2;row++){
    const word=row?'어둠':'빛',line=r.before[row],at=line.indexOf(word),prefix=line.slice(0,at),suffix=line.slice(at+word.length),x=r.x-160,y=r.y+row*52;
    this.text(x,y,prefix,22);const tx=x+[...prefix].length*19;
    const token=this.text(tx,y,word,24,'#382736').setBackgroundColor('#e1cba7').setPadding(5).setInteractive({useHandCursor:true});this.tokens.push(token);
    this.text(tx+65,y,suffix,22);token.on('pointerdown',(pointer:Phaser.Input.Pointer)=>{if(this.allowed(r.id as AltarAction))this.drag={kind:'reason',id:r.id as AltarAction,start:this.world(pointer),label:token,origin:{x:tx,y},target:{x:tx,y:r.y+(1-row)*52}};});
   }
  }
  for(const c of data.cover){const g=this.add.graphics().setDepth(5);g.fillStyle(0x6c5351,.8);g.fillTriangle(c.x-10,570,c.x+c.w+10,570,c.x+c.w/2,475);g.lineStyle(2,0xd6bd8e);g.lineBetween(c.x,570,c.x+c.w,570);this.text(c.x+c.w/2,580,'紙',18).setOrigin(.5);}
  this.exitGate=this.add.rectangle(2640,510,140,220,0x79533f,.2).setStrokeStyle(3,0xcbb798,.8).setDepth(7).setInteractive({useHandCursor:true});
  this.exitLabel=this.text(2640,520,data.ui.exitLocked,20).setOrigin(.5).setInteractive({useHandCursor:true});this.text(2640,460,'幕',50,'#cbb798').setOrigin(.5);
  const leave=()=>{if(!this.b.paused())this.b.act('exit',this.position());};this.exitGate.on('pointerdown',leave);this.exitLabel.on('pointerdown',leave);
  this.actor=this.add.rectangle(180,576,34,88,0xffffff,0).setDepth(12);this.physics.add.existing(this.actor);this.body().setGravityY(movement.gravity).setMaxVelocity(300,700).setCollideWorldBounds(true);
  this.physics.world.setBounds(62,40,2676,850);this.physics.add.collider(this.actor,this.floors,undefined,(_actor,platform)=>{const floor=(platform as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.StaticBody,body=this.body();return canLandOnAltarPlatform(body.prev.y+body.height,body.velocity.y,floor.top);});
  this.puppet=this.add.image(180,620,p.altar.possessed?'altar-person':'altar-vessel').setOrigin(.5,puppetArt.footY/puppetArt.sourceHeight).setDisplaySize(puppetArt.width,puppetArt.height).setDepth(13);
  this.keys=this.input.keyboard!.addKeys('A,D,LEFT,RIGHT,SPACE,E,R',true) as Record<string,Phaser.Input.Keyboard.Key>;
  this.cameras.main.setBounds(0,0,2800,720).startFollow(this.actor,true,.12,.12).setDeadzone(300,720);
  this.input.on('pointermove',this.pointerMove);this.input.on('pointerup',this.pointerUp);this.input.on('pointerupoutside',this.cancelEdit);window.addEventListener('blur',this.cancelEdit);
  this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{window.removeEventListener('blur',this.cancelEdit);this.cancelEdit();});
  this.inkLayer=new AltarInkLayer(this,{read:this.b.read,position:()=>this.position(),paused:()=>this.b.paused()||!!this.drag,commit:(id,stroke)=>this.b.editInk(id,stroke,this.position())});
  this.refresh();const start=altarSafe(p.dungeon.position,p.altar);this.body().reset(start.x,start.y);this.positionStamp=this.savedPosition();this.b.ready();
 }
 private makeAngel(){
  for(const side of [-1,1]){
   const wing=this.add.container(side*95,-80);const art=this.add.graphics();
   art.fillStyle(0x221921,.8);art.fillTriangle(0,15,side*420,-165,side*315,180);
   for(let i=0;i<9;i++){art.fillStyle(i%2?0xc1a15b:0xd8c28c);art.fillPoints([{x:0,y:i*9},{x:side*(230+i*22),y:-180+i*22},{x:side*(275+i*13),y:-125+i*35},{x:side*45,y:115}],true);art.lineStyle(1,0x544233,.8);for(let j=0;j<5;j++)art.lineBetween(side*25,i*9+j*3,side*(232+i*18),-135+i*28+j*3);}
   wing.add(art);this.angel.add(wing);this.wings.push(wing);
   const arm=this.add.container(side*90,-30),g=this.add.graphics();g.lineStyle(3,0xdec89c,.8);g.lineBetween(0,-230,side*90,180);g.fillStyle(0xd6c4a9);g.fillPoints([{x:0,y:0},{x:side*28,y:0},{x:side*115,y:160},{x:side*90,y:195}],true);g.fillEllipse(side*100,190,65,105);g.lineStyle(2,0x6f5550);for(let i=0;i<5;i++)g.lineBetween(side*100-24+i*12,180,side*100-22+i*12,230);g.fillStyle(0x92544c);g.fillCircle(0,0,9);arm.add(g);this.angel.add(arm);this.arms.push(arm);
  }
  const torso=this.add.graphics();torso.fillStyle(0xd8c9b0);torso.fillPoints([{x:-80,y:-45},{x:70,y:-50},{x:155,y:265},{x:-145,y:250}],true);torso.lineStyle(2,0x7c665c,.8);for(let i=-100;i<100;i+=14)torso.lineBetween(i/2,-20,i,245);this.angel.add(torso);
  const head=this.add.graphics();head.lineStyle(9,0xc4a15c,.8);head.strokeCircle(0,-160,91);head.fillStyle(0xe0d4b9);head.fillEllipse(0,-150,115,157);head.lineStyle(2,0x382b36);for(let i=0;i<11;i++)head.lineBetween(-45+i*8,-205,-52+i*8,-184);head.lineBetween(-33,-156,-12,-153);head.lineBetween(12,-153,33,-156);head.lineBetween(1,-153,-6,-125);head.lineBetween(-6,-125,6,-123);head.lineBetween(-20,-107,20,-108);this.angel.add(head);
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
  for(let i=0;i<18;i++){const angle=i*Math.PI*2/18,x=1530+Math.cos(angle)*275,y=260+Math.sin(angle)*88;const bit=this.add.triangle(x,y,-12,-7,13,-5,1,12,colors[i%colors.length]).setDepth(9).setRotation(angle);
   this.tweens.add({targets:bit,x:x+Math.cos(angle)*(55+i%4*12),y:y+Math.sin(angle)*(38+i%3*10),rotation:angle+(i%2?1:-1)*1.4,alpha:0,duration:620+(i%4)*90,delay:i*7,ease:'Cubic.easeOut',onComplete:()=>bit.destroy()});
  }
 }
 private refresh(){
  const s=this.b.read().altar,newTear=s.torn&&!this.shownTorn;this.stamp=JSON.stringify(s);this.floors.clear(true,true);this.floorArt.removeAll(true);
  for(const r of altarSurfaces(s)){const platform=this.add.rectangle(r.x+r.w/2,r.y+r.h/2,r.w,r.h,0,0);this.floors.add(platform);if(r.y<620){const collision=(platform.body as Phaser.Physics.Arcade.StaticBody).checkCollision;collision.left=false;collision.right=false;collision.down=false;}const g=this.add.graphics();g.fillStyle(r.y<420?0xc3a269:0xc6b59a);g.fillPoints([{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w-8,y:r.y+r.h},{x:r.x+4,y:r.y+r.h-5}],true);g.lineStyle(2,0x705950);g.lineBetween(r.x,r.y+6,r.x+r.w,r.y+6);this.floorArt.add(g);this.floorArt.add(this.add.tileSprite(r.x+r.w/2,r.y+r.h/2,r.w,r.h,'altar-paper').setAlpha(.18));}
  this.exitGate.setAlpha(s.possessed?1:.25);this.exitLabel.setText(s.possessed?data.ui.exitReady:data.ui.exitLocked).setColor(s.possessed?'#ffe5ae':'#8f7f75');
  this.subject.setAlpha(s.torn?1:.3).setVisible(!s.possessed);this.belief.setText(s.torn?s.inserted?data.identity:'':data.belief).setFontSize(s.inserted?19:23).setVisible(!s.torn||s.inserted);
  this.drawCosmicTear(s.torn);this.rift.setVisible(s.torn);
  if(s.torn&&newTear){if(this.b.reduced())this.rift.setAlpha(1).setScale(1);else{this.rift.setAlpha(0).setScale(.72,.2);this.tweens.add({targets:this.rift,alpha:1,scaleX:1,scaleY:1,duration:650,ease:'Cubic.easeOut'});this.scatterPaper();}}
  else this.rift.setAlpha(s.torn?1:0).setScale(1);
  this.shownTorn=s.torn;
  this.tokens.forEach((token,i)=>token.setText((i<2?s.reason1:s.reason2)?i%2?'빛':'어둠':i%2?'어둠':'빛'));
  this.strings.clear().lineStyle(3,0xc9a856,.8);if(!s.reason1)this.strings.lineBetween(940,420,1450,260);if(!s.reason2)this.strings.lineBetween(1940,350,1510,260);
  if(s.torn){if(this.b.reduced())this.angel.setScale(1,.035).setAlpha(.2);else this.tweens.add({targets:this.angel,scaleY:.035,alpha:.2,duration:850});}else{this.tweens.killTweensOf(this.angel);this.angel.setScale(1).setAlpha(1);}
  if(s.possessed&&!this.handed){this.handed=true;this.puppet.setTexture('altar-person');const g=this.add.graphics().setDepth(14);g.lineStyle(2,0xd7c49a,.8);g.lineBetween(this.actor.x,0,this.actor.x,this.actor.y);if(!this.b.reduced())this.tweens.add({targets:g,alpha:0,duration:900,onComplete:()=>g.destroy()});else g.destroy();}
 }
 update(_time:number,delta:number){
  if(!this.actor)return;const p=this.b.read(),s=p.altar;
  if(this.stamp!==JSON.stringify(s))this.refresh();
  if(this.savedPosition()!==this.positionStamp){this.positionStamp=this.savedPosition();const safe=altarSafe(p.dungeon.position,s);this.body().reset(safe.x,safe.y);}
  const lights=altarLights(s),circuit=JSON.stringify([lights,p.dungeon.stability===0]);if(this.circuit!==circuit){this.circuit=circuit;this.elapsed=0;}
  this.inkLayer?.draw();const paused=this.b.paused()||!!this.drag||!!this.inkLayer?.editing;if(this.b.paused())this.cancelEdit();
  this.puppet.setPosition(this.actor.x,this.body().bottom);
  if(paused){this.physics.world.pause();this.body().setVelocity(0);Object.values(this.keys).forEach(k=>k.reset());this.wasPaused=true;this.paintAttack();return;}
  if(this.wasPaused){this.wasPaused=false;this.jumpAt=-1000;}
  this.physics.world.resume();this.activeMs+=Math.min(delta,50);this.elapsed+=Math.min(delta,50);
  const axis=Number(this.keys.D.isDown||this.keys.RIGHT.isDown)-Number(this.keys.A.isDown||this.keys.LEFT.isDown);this.body().setVelocityX(axis*movement.speed);if(axis)this.puppet.setFlipX(axis<0);
  if(this.body().onFloor())this.lastGrounded=this.activeMs;if(Phaser.Input.Keyboard.JustDown(this.keys.SPACE))this.jumpAt=this.activeMs;
  if(this.activeMs-this.jumpAt<120&&this.activeMs-this.lastGrounded<100){this.body().setVelocityY(-movement.jumpSpeed);this.jumpAt=-1000;this.lastGrounded=-1000;}
  if(this.actor.y>805){this.body().reset(180,576);this.b.checkpoint(this.position());}
  const candidates=data.objects.filter(o=>altarNear(o.id,this.position(),s)&&(!['identity','hand'].includes(o.id)||s.torn)&&(o.id!=='belief'||!s.torn)&&(o.id!=='identity'||!s.possessed)&&(o.id!=='hand'||!s.possessed)&&(o.id!=='exit'||s.possessed));
  this.near=(candidates.sort((a,b)=>Math.abs(a.x-this.actor.x)-Math.abs(b.x-this.actor.x))[0]?.id as AltarAction)??null;
  if(this.near==='belief'&&this.keys.E.isDown){this.holdStarted??=performance.now();this.hold=performance.now()-this.holdStarted;if(this.hold>=1100){this.b.act('belief',this.position());this.hold=0;this.holdStarted=null;this.keys.E.reset();}}else{this.hold=0;this.holdStarted=null;}
  if(Phaser.Input.Keyboard.JustDown(this.keys.E)&&this.near!=='belief')this.activate();if(Phaser.Input.Keyboard.JustDown(this.keys.R)){
   if(s.torn&&!s.inserted&&altarNear('belief',this.position(),s))this.b.act('belief',this.position(),true);else this.activate(true);
  }
  const prompt=`${this.near}:${Math.floor(this.hold/100)}`;if(prompt!==this.lastPrompt){this.lastPrompt=prompt;this.b.prompt(this.near,this.hold/1100);}
  this.paintAttack();const frame=altarAttack(s,this.elapsed);if(frame.phase==='strike')this.b.hit(this.position(),this.elapsed,Date.now());
  if(p.dungeon.stability!==this.lastLife){this.lastLife=p.dungeon.stability;if(!this.b.reduced())this.cameras.main.flash(140,110,40,35);}
  if(this.activeMs-this.lastCheckpoint>2500&&this.body().blocked.down){this.lastCheckpoint=this.activeMs;this.b.checkpoint(this.position());}
 }
 private paintAttack(){
  const s=this.inkLayer?.preview()??this.b.read().altar,l=altarLights(s),frame=altarAttack(s,this.elapsed);this.rays.clear();
  for(const [i,on] of [l.first,l.second].entries()){const lamp=data.lights[i];this.rays.fillStyle(on?0xe3c178:0x4a3c38,on?.13:.12);this.rays.fillTriangle(lamp.x,80,1230,620,1660,620);this.rays.lineStyle(2,on?0xd9bf7a:0x65544c,.6);this.rays.lineBetween(lamp.x,80,lamp.x,170);this.rays.fillStyle(on?0xf8df92:0x53474c,1);this.rays.fillCircle(lamp.x,80,20);}

  if((l.first||l.second)&&!this.b.paused()&&!this.drag&&!this.inkLayer?.editing&&!this.b.reduced()){this.arms.forEach((a,i)=>a.setAngle((frame.phase==='warning'?-32*frame.progress:frame.phase==='strike'?32:Math.sin(this.elapsed/800+i)*5)*(i?1:-1)));this.wings.forEach((w,i)=>w.setAngle(Math.sin(this.elapsed/(i?930:710))*3));}
  if(altarReleased(s))this.wings.forEach((w,i)=>w.setAngle(i?-18:18));
  this.attackArt.clear();const r=frame.rect;if(!r||frame.phase==='rest'||frame.phase==='off')return;
  if(!l.second&&(frame.phase==='warning'||frame.phase==='strike')){const x=r.x+r.w/2,y=frame.phase==='strike'?495:150+frame.progress*60;this.attackArt.lineStyle(3,0xc5b08a,.8);this.attackArt.lineBetween(x-25,0,x-25,y);this.attackArt.lineBetween(x+25,0,x+25,y);this.attackArt.fillStyle(0xd9ccb0,.95);this.attackArt.fillEllipse(x,y,150,140);for(let i=0;i<5;i++){this.attackArt.fillRoundedRect(x-65+i*27,y+20,24,95,10);this.attackArt.lineStyle(1,0x6d5551,.8);this.attackArt.lineBetween(x-57+i*27,y+30,x-57+i*27,y+95);}}
  if(frame.phase==='warning'){this.attackArt.fillStyle(0xe7bf66,.13);this.attackArt.fillRect(r.x,602,r.w,18);this.attackArt.lineStyle(3,0xf6cf78,.9);this.attackArt.strokeRect(r.x,600,r.w,20);for(let x=r.x;x<r.x+r.w;x+=22)this.attackArt.lineBetween(x,600,x+10,620);}
  if(frame.phase==='strike'){this.attackArt.fillStyle(0xffe6a3,.5);this.attackArt.fillRect(r.x,r.y,r.w,r.h);this.attackArt.lineStyle(5,0xfce8bc,.9);this.attackArt.strokeRect(r.x,r.y,r.w,r.h);}
 }
}
