import Phaser from 'phaser';
import type {Point} from '../dungeon/model';
import type {PrologueState} from './store';
import type {AltarBossState} from './altarBoss';
import {altarNear} from './altarBoss';
import {altarLightIds,altarInkPark,altarInkOff,altarLightWord} from './altarInk';
import type {AltarLightId} from './altarInk';
import {distanceToInk,wordCoverage} from './strikes';
import type {InkStroke} from './strikes';
interface Bridge {read:()=>PrologueState;position:()=>Point;paused:()=>boolean;commit:(id:AltarLightId,stroke:InkStroke)=>void}
/** Independent physical ink strips. Local drafts never mutate saved circuit state. */
export class AltarInkLayer {
 private scene:Phaser.Scene;private bridge:Bridge;private art:Phaser.GameObjects.Graphics;
 private edit:{id:AltarLightId;handle:'body'|'a'|'b';origin:InkStroke;start:Point;keyboard:boolean;draft:InkStroke}|null=null;
 private stamp='';
 get editing(){return !!this.edit;}
 constructor(scene:Phaser.Scene,bridge:Bridge){
  this.scene=scene;this.bridge=bridge;this.art=scene.add.graphics().setDepth(20);
  scene.input.on('pointerdown',this.down);scene.input.on('pointermove',this.move);scene.input.on('pointerup',this.up);scene.input.on('pointerupoutside',this.cancel);
  const host=scene.game.canvas.parentElement!;host.addEventListener('keydown',this.key,{capture:true});window.addEventListener('blur',this.cancel);window.addEventListener('pointerup',this.outside);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{scene.input.off('pointerdown',this.down);scene.input.off('pointermove',this.move);scene.input.off('pointerup',this.up);scene.input.off('pointerupoutside',this.cancel);host.removeEventListener('keydown',this.key,{capture:true});window.removeEventListener('blur',this.cancel);window.removeEventListener('pointerup',this.outside);this.edit=null;});this.draw();
 }
 private allowed(id:AltarLightId){const s=this.bridge.read().altar;return !this.bridge.paused()&&!s.torn&&!s.possessed&&(id==='light1'||s.reason1)&&altarNear(id,this.bridge.position(),s);}
 private point(p:Phaser.Input.Pointer){return p.positionToCamera(this.scene.cameras.main) as Phaser.Math.Vector2;}
 private nearest(){return altarLightIds.find(id=>this.allowed(id));}
 private current(id:AltarLightId){return this.edit?.id===id?this.edit.draft:this.bridge.read().altarStrokes[id];}
 preview():AltarBossState {const s=this.bridge.read().altar;return this.edit?{...s,[this.edit.id==='light1'?'light1Off':'light2Off']:altarInkOff(this.edit.id,this.edit.draft)}:s;}
 private down=(pointer:Phaser.Input.Pointer)=>{
  if(this.edit)return;const p=this.point(pointer);
  for(const id of altarLightIds){if(!this.allowed(id))continue;const stroke=this.current(id);let handle:'body'|'a'|'b';
   if(Math.hypot(p.x-stroke.a.x,p.y-stroke.a.y)<18)handle='a';else if(Math.hypot(p.x-stroke.b.x,p.y-stroke.b.y)<18)handle='b';else if(distanceToInk(p,stroke)<15)handle='body';else continue;
   this.edit={id,handle,start:p,origin:structuredClone(stroke),draft:structuredClone(stroke),keyboard:false};this.draw();break;
  }
 };
 private move=(pointer:Phaser.Input.Pointer)=>{const e=this.edit;if(!e||e.keyboard)return;if(!this.allowed(e.id)){this.cancel();return;}const p=this.point(pointer),dx=p.x-e.start.x,dy=p.y-e.start.y;e.draft=structuredClone(e.origin);for(const end of ['a','b'] as const)if(e.handle==='body'||e.handle===end){e.draft[end].x+=dx;e.draft[end].y+=dy;}this.draw();};
 private up=()=>{if(this.edit&&!this.edit.keyboard)this.finish();};
 private outside=(e:PointerEvent)=>{if(!this.edit||this.edit.keyboard)return;const r=this.scene.game.canvas.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.cancel();};
 private finish(){const e=this.edit;const allowed=e&&this.allowed(e.id);this.edit=null;if(e&&allowed)this.bridge.commit(e.id,e.draft);this.draw();}
 cancel=()=>{this.edit=null;this.draw();};
 begin(id?:AltarLightId){id??=this.nearest();if(!id||!this.allowed(id))return;const stroke=this.current(id);this.edit={id,handle:'body',start:{x:0,y:0},origin:structuredClone(stroke),draft:structuredClone(stroke),keyboard:true};this.draw();}
 reset(id?:AltarLightId){id??=this.nearest();if(!id||!this.allowed(id))return;this.cancel();this.bridge.commit(id,altarInkPark(id));this.draw();}
 private key=(event:KeyboardEvent)=>{
  const id=this.edit?.id??this.nearest();if(!id)return;
  if(event.key.toLowerCase()==='q'&&!event.repeat){event.preventDefault();event.stopImmediatePropagation();if(this.edit)this.cancel();else this.begin(id);return;}
  const e=this.edit;if(e&&!e.keyboard&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();this.cancel();return;}if(!e?.keyboard)return;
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
   const coverage=wordCoverage(altarLightWord(id),stroke);this.art.lineStyle(active?12:9,coverage==='partial'?0xdbac58:0xad3f60,locked?.35:1);this.art.lineBetween(stroke.a.x,stroke.a.y,stroke.b.x,stroke.b.y);
   this.art.lineStyle(2,0xf0b7ac,.8);this.art.lineBetween(stroke.a.x,stroke.a.y-2,stroke.b.x,stroke.b.y-2);
   for(const end of ['a','b'] as const){this.art.fillStyle(active&&this.edit?.handle===end?0xffd77c:0xe6c9a7,locked?.4:1);this.art.fillCircle(stroke[end].x,stroke[end].y,9);this.art.lineStyle(2,0x8e344d);this.art.strokeCircle(stroke[end].x,stroke[end].y,9);}
  }
 }
}
