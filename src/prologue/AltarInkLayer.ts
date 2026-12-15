import {DenialPen,paintInk,parked} from './DenialPen';
import Phaser from 'phaser';
import type {Point} from '../dungeon/model';
import type {PrologueState} from './store';
import type {AltarBossState} from './altarBoss';
import {altarNear} from './altarBoss';
import {altarLightIds,altarInkPark,altarInkOff,altarLightWord} from './altarInk';
import type {AltarLightId} from './altarInk';
import {wordCoverage} from './strikes';
import type {InkStroke} from './strikes';
interface Bridge {read:()=>PrologueState;position:()=>Point;paused:()=>boolean;commit:(id:AltarLightId,stroke:InkStroke)=>void}
/** Independent physical ink strips. Local drafts never mutate saved circuit state. */
export class AltarInkLayer {
 private pen:DenialPen;private bridge:Bridge;private art:Phaser.GameObjects.Graphics;
 private edit:{id:AltarLightId;handle:'body'|'a'|'b';draft:InkStroke}|null=null;
 private stamp='';
 get drawing(){return this.pen.held;}
 get editing(){return !!this.edit||this.pen.held;}
 constructor(scene:Phaser.Scene,bridge:Bridge){
  this.bridge=bridge;this.art=scene.add.graphics().setDepth(20);
  this.pen=new DenialPen(scene,()=>{
   const id=this.nearest();
   return id&&!this.edit?{words:[altarLightWord(id)],commit:line=>bridge.commit(id,line)}:undefined;
  });
  const host=scene.game.canvas.parentElement!;
  host.addEventListener('keydown',this.key,true);
  window.addEventListener('blur',this.cancel);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
   host.removeEventListener('keydown',this.key,true);
   window.removeEventListener('blur',this.cancel);
  });
  this.draw();
 }
 private allowed(id:AltarLightId){const s=this.bridge.read().altar;return !this.bridge.paused()&&!s.torn&&!s.possessed&&(id==='light1'||s.reason1)&&altarNear(id,this.bridge.position(),s);}

 private nearest(){return altarLightIds.find(id=>this.allowed(id));}
 private current(id:AltarLightId){return this.edit?.id===id?this.edit.draft:this.bridge.read().altarStrokes[id];}
 preview():AltarBossState {const s=this.bridge.read().altar;return this.edit?{...s,[this.edit.id==='light1'?'light1Off':'light2Off']:altarInkOff(this.edit.id,this.edit.draft)}:s;}
 private finish(){const e=this.edit;const allowed=e&&this.allowed(e.id);this.edit=null;if(e&&allowed)this.bridge.commit(e.id,e.draft);this.draw();}
 cancel=()=>{this.pen.cancel();this.edit=null;this.draw();};
 begin(id?:AltarLightId){id??=this.nearest();if(!id||!this.allowed(id))return;const stroke=this.current(id);this.edit={id,handle:'body',draft:structuredClone(stroke)};this.draw();}
 reset(id?:AltarLightId){id??=this.nearest();if(!id||!this.allowed(id))return;this.cancel();this.bridge.commit(id,altarInkPark(id));this.draw();}
 private key=(event:KeyboardEvent)=>{
  const id=this.edit?.id??this.nearest();if(!id)return;
  if(this.pen.held)return;
  if(event.code==='KeyF'&&!event.repeat){event.preventDefault();event.stopImmediatePropagation();if(this.edit)this.cancel();else this.begin(id);return;}
  const e=this.edit;if(!e)return;
  if(!this.allowed(e.id)){this.cancel();return;}
  if(!['1','2','3','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Escape','r','R'].includes(event.key))return;
  event.preventDefault();event.stopImmediatePropagation();if(event.key==='Escape'){this.cancel();return;}if(event.key==='Enter'){this.finish();return;}if(event.key.toLowerCase()==='r'){this.reset(e.id);return;}
  if(['1','2','3'].includes(event.key)){e.handle=event.key==='1'?'body':event.key==='2'?'a':'b';this.draw();return;}
  const amount=event.shiftKey?1:10,dx=event.key==='ArrowLeft'?-amount:event.key==='ArrowRight'?amount:0,dy=event.key==='ArrowUp'?-amount:event.key==='ArrowDown'?amount:0;
  for(const end of ['a','b'] as const)if(e.handle==='body'||e.handle===end){e.draft[end].x+=dx;e.draft[end].y+=dy;}this.draw();
 };
 draw(){
  const s=this.bridge.read(),key=JSON.stringify([s.altarStrokes,s.altar,this.edit]);if(key===this.stamp)return;this.stamp=key;this.art.clear();
  for(const id of altarLightIds){const stroke=this.current(id),active=this.edit?.id===id,locked=s.altar.torn||s.altar.possessed||id==='light2'&&!s.altar.reason1;
   if(!active){if(!parked(stroke,altarInkPark(id)))paintInk(this.art,stroke);continue;}
   const coverage=wordCoverage(altarLightWord(id),stroke);this.art.lineStyle(12,coverage==='partial'?0xdbac58:0xad3f60,locked?.35:1);this.art.lineBetween(stroke.a.x,stroke.a.y,stroke.b.x,stroke.b.y);
   this.art.lineStyle(2,0xf0b7ac,.8);this.art.lineBetween(stroke.a.x,stroke.a.y-2,stroke.b.x,stroke.b.y-2);
   for(const end of ['a','b'] as const){this.art.fillStyle(active&&this.edit?.handle===end?0xffd77c:0xe6c9a7,locked?.4:1);this.art.fillCircle(stroke[end].x,stroke[end].y,9);this.art.lineStyle(2,0x8e344d);this.art.strokeCircle(stroke[end].x,stroke[end].y,9);}
  }
 }
}
