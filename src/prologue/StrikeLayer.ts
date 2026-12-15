import {DenialPen,paintInk,parked} from './DenialPen';
import {knowsDenial,nearChapelScript} from './powers';
import Phaser from 'phaser';
import type { Point } from '../dungeon/model';
import type { PrologueState } from './store';
import { strikeRoom, readRealm, wordCoverage,  canReachInk, inkUI } from './strikes';
import type { InkStroke, InkRoom, Realm } from './strikes';
interface InkBridge {
 read:()=>PrologueState;position:()=>Point;suspended:()=>boolean;
 commit:(stroke:InkStroke|null)=>void;preview:(realm:Realm|undefined)=>void;
}
/** Freehand denial and keyboard editing share the same persistent stroke. */
export class StrikeLayer {
 private bridge:InkBridge;readonly roomId:string;
 private art:Phaser.GameObjects.Graphics;private labels=new Map<string,Phaser.GameObjects.Text>();
 private pen:DenialPen;
 private keyboard=false;private handle:'body'|'a'|'b'='body';private stamp='';
 draft:InkStroke|undefined;
 get editing(){return this.pen.held||this.keyboard;}
 constructor(scene:Phaser.Scene,roomId:string,bridge:InkBridge){
  this.roomId=roomId;this.bridge=bridge;
  const room=strikeRoom(roomId),paper=scene.add.graphics().setDepth(4);

  for(const word of room.words){
   paper.fillStyle(0xe9d9b7,.96);paper.fillPoints([{x:word.x-5,y:word.y-27},{x:word.x+word.w+6,y:word.y-23},{x:word.x+word.w+2,y:word.y+26},{x:word.x-4,y:word.y+23}],true);
   this.labels.set(word.id,scene.add.text(word.x+word.w/2,word.y,word.text,{fontFamily:'Memory Serif, serif',fontSize:'28px',color:'#392631'}).setOrigin(.5).setDepth(5));
  }
  for(const c of room.connectors)scene.add.text(c.x,c.y,c.text,{fontFamily:'Memory Serif, serif',fontSize:'25px',color:'#fff0cd',stroke:'#2a1716',strokeThickness:4}).setOrigin(0,.5).setDepth(5);
  this.art=scene.add.graphics().setDepth(35);
  this.pen=new DenialPen(scene,()=>this.allowed()&&nearChapelScript(bridge.position())&&!this.keyboard?{words:room.words,commit:bridge.commit}:undefined);
  const host=scene.game.canvas.parentElement!;
  host.addEventListener('keydown',this.key,true);
  window.addEventListener('blur',this.cancel);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
   host.removeEventListener('keydown',this.key,true);
   window.removeEventListener('blur',this.cancel);this.bridge.preview(undefined);
  });
  this.refresh();
 }
 current():InkStroke{return this.draft??this.bridge.read().ink[this.roomId as InkRoom]??strikeRoom(this.roomId).park;}
 realm():Realm {const p=this.bridge.read();return readRealm(this.roomId,this.draft??p.ink[this.roomId as InkRoom],p.environment.identity,p.chapel);}
 private allowed(){return knowsDenial(this.bridge.read())&&!this.bridge.suspended()&&!this.bridge.read().cue&&canReachInk(this.roomId,this.bridge.position());}
 private finish(){const line=this.draft;this.pen.cancel();this.keyboard=false;this.draft=undefined;if(line)this.bridge.commit(line);this.bridge.preview(undefined);this.refresh();}
 private cancel=()=>{this.pen.cancel();this.keyboard=false;this.draft=undefined;this.bridge.preview(undefined);this.refresh();};
 cancelEdit(){this.cancel();}
 beginKeyboard(){if(!this.allowed()||!nearChapelScript(this.bridge.position()))return;this.keyboard=true;this.handle='body';this.draft=structuredClone(this.current());this.paintPreview();}
 reset(){if(!this.allowed())return;this.cancel();this.bridge.commit(null);this.refresh();}
 private key=(event:KeyboardEvent)=>{
  if(this.roomId==='chapel'&&this.bridge.read().chapel.inserted&&!this.editing&&event.key.toLowerCase()==='r')return;
  if(this.pen.held)return;
  if(event.code==='KeyF'&&!event.repeat){if(!this.allowed())return;event.preventDefault();event.stopImmediatePropagation();if(this.keyboard)this.cancel();else this.beginKeyboard();return;}
  if(!this.keyboard){if(event.key.toLowerCase()==='r'&&this.allowed()){event.preventDefault();event.stopImmediatePropagation();this.reset();}return;}
  if(!this.allowed()){this.cancel();return;}
  const keys=['1','2','3','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Escape'];if(!keys.includes(event.key))return;
  event.preventDefault();event.stopImmediatePropagation();
  if(event.key==='Escape'){this.cancel();return;}if(event.key==='Enter'){this.finish();return;}
  if(['1','2','3'].includes(event.key)){this.handle=event.key==='1'?'body':event.key==='2'?'a':'b';this.refresh(true);return;}
  const amount=event.shiftKey?1:10,dx=event.key==='ArrowLeft'?-amount:event.key==='ArrowRight'?amount:0,dy=event.key==='ArrowUp'?-amount:event.key==='ArrowDown'?amount:0;
  const line=structuredClone(this.current());for(const end of ['a','b'] as const)if(this.handle==='body'||this.handle===end){line[end].x+=dx;line[end].y+=dy;}
  this.draft=line;this.paintPreview();
 };
 private paintPreview(){this.bridge.preview(this.realm());this.refresh(true);}
 refresh(force=false){
  const p=this.bridge.read(),stroke=this.current(),key=JSON.stringify([stroke,this.editing,this.handle,p.ink[this.roomId as InkRoom],p.chapel]);if(!force&&key===this.stamp)return;this.stamp=key;
  const room=strikeRoom(this.roomId),active=this.draft??p.ink[this.roomId as InkRoom],direct=room.words.filter(w=>wordCoverage(w,active)==='full');
  this.art.clear();
  for(const word of room.words){
   const coverage=wordCoverage(word,active),linked=!!word.entity&&direct.some(w=>w.entity===word.entity),erased=coverage==='full'||linked;
   const replacement=this.roomId==='chapel'&&word.id==='c_light1'&&p.chapel.inserted;
   this.labels.get(word.id)!.setDepth(replacement?36:5).setBackgroundColor(replacement?'#e9d9b7':'');
   this.labels.get(word.id)!.setText(this.roomId==='chapel'&&word.id==='c_light1'&&p.chapel.inserted?'어둠':word.text).setAlpha(this.roomId==='chapel'&&word.id==='c_light1'&&p.chapel.inserted?1:erased?.35:1).setColor(coverage==='partial'?'#9b6424':'#392631');
   if((linked||this.roomId==='chapel'&&word.entity==='light'&&p.chapel.inserted)&&coverage!=='full'&&!(this.roomId==='chapel'&&word.id==='c_light1'&&p.chapel.inserted)){this.art.lineStyle(3,0xa34762,.65);this.art.lineBetween(word.x,word.y,word.x+word.w,word.y);}
   if(coverage==='partial'){this.art.lineStyle(2,0xe0b95f,.9);this.art.lineBetween(word.x,word.y+27,word.x+word.w,word.y+27);}
  }
  if(!this.keyboard&&parked(stroke,room.park))return;
  if(!this.keyboard){paintInk(this.art,stroke);return;}
  this.art.lineStyle(this.editing?14:11,0xa42f53,.95);this.art.lineBetween(stroke.a.x,stroke.a.y,stroke.b.x,stroke.b.y);
  this.art.lineStyle(2,0xf5bbad,.8);this.art.lineBetween(stroke.a.x,stroke.a.y-2,stroke.b.x,stroke.b.y-2);
  for(const end of ['a','b'] as const){this.art.fillStyle(this.keyboard&&this.handle===end?0xffd77c:0xeccdb0);this.art.fillCircle(stroke[end].x,stroke[end].y,11);this.art.lineStyle(2,0x99374f);this.art.strokeCircle(stroke[end].x,stroke[end].y,11);}
 }
 highlightSlot(over:boolean){
  this.labels.get('c_light1')?.setShadow(0,0,'#ffb32f',over?16:0,true,over);
 }
 hint(){return this.editing?inkUI.keyboard:inkUI.hint;}
}
