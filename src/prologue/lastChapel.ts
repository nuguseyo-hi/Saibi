import script from '../content/prologue/lastChapel.json' with {type:'json'};
import {record} from '../domain/validation.ts';
import type {Point,Rect} from '../dungeon/model.ts';
import {chapel} from './chapel.ts';
import {physics} from './sideScroll.ts';

export const chapelScript=script;
export type ChapelCue=keyof typeof script.guide;
export type ChapelWord='guideLight'|'guidePath'|'exists'|'lost'|'sun'|'prayer'|'answer'|'mercyLight'|'mercy'|'dark'|'path'|'not'|'see';
type Segment=readonly [text:string,id?:ChapelWord];
interface Prayer {id:string;x:number;y:number;level:'gallery'|'crypt'|'both';width:number;lines:readonly (readonly Segment[])[]}
export const VIEW_W=1280,VIEW_H=720,CHAPEL_WIDTH=4608,UPPER=534,LOWER=920;
export const SHAFT={left:1320,right:1540},SIDE_SHAFT={left:2130,right:2265};
const GALLERY_END=3320;
export const chapelRightEdge=(save:LastChapelSave)=>(save.enteredCrypt?CHAPEL_WIDTH:GALLERY_END);
export const MEMORY={x:3295,y:LOWER},DOOR={x:4435,y:624};
export const initialChapelPoint:Point={x:180,y:UPPER};
export const prayers:readonly Prayer[]=[
 {id:'guidance',x:1110,y:371,level:'gallery',width:435,lines:[[['빛','guideLight'],['이 있는 곳에 '],['길','guidePath'],['이 '],['있으리','exists'],['.']]]},
 {id:'lost',x:1400,y:467,level:'gallery',width:332,lines:[[['어둠 속, 길을 '],['잃었다.','lost']]]},
 {id:'answer',x:2450,y:753,level:'crypt',width:415,lines:[[['태양의 신','sun'],['은 나의 '],['기도','prayer'],['에']],[['응답','answer'],['하셨다.']]]},
 {id:'mercy',x:2880,y:373,level:'gallery',width:410,lines:[[['나는 '],['빛','mercyLight'],[' 속에서 '],['구원','mercy'],['받았다.']]]},
 {id:'last',x:3600,y:727,level:'both',width:420,lines:[[['나는 '],['어둠','dark'],[' 속의 '],['길','path'],['을']],[['못','not'],[' '],['보았다','see'],['.']]]}
];
export const lamps=[
 {id:'guideLight',x:1080,y:143,prayer:prayers[0]},
 {id:'answer',x:2430,y:588,prayer:prayers[2]},
 {id:'mercyLight',x:2845,y:148,prayer:prayers[3]}
] as const;
const lightWords=lamps.map(l=>l.id);
const editable=new Set(prayers.flatMap(p=>p.lines.flatMap(row=>row.flatMap(([,id])=>id?[id]:[]))));
const firstPrayers:ChapelWord[]=['guideLight','guidePath','exists','sun','prayer','answer','mercyLight','mercy'];
export interface LastChapelSave{
 erased:ChapelWord[];
 x:number;y:number;
 enteredCrypt:boolean;inspected:boolean;restores:number;
 seen:ChapelCue[];
 dialogue:{id:ChapelCue;line:number}[];
 ascentSeen:boolean;
 done:boolean;
}
export function freshLastChapel():LastChapelSave{
 return {erased:[],x:initialChapelPoint.x,y:initialChapelPoint.y,enteredCrypt:false,inspected:false,restores:0,seen:[],dialogue:[],ascentSeen:false,done:false};
}
export function validLastChapel(value:unknown):value is LastChapelSave{
 if(!record(value))return false;
 const {erased,x,y,seen,dialogue,restores}=value;
 const known=(id:unknown):id is ChapelCue=>typeof id==='string'&&Object.hasOwn(script.guide,id);
 return Array.isArray(erased)&&new Set(erased).size===erased.length&&erased.every(id=>editable.has(id))&&
  typeof x==='number'&&Number.isFinite(x)&&x>=48&&x<=CHAPEL_WIDTH-40&&
  typeof y==='number'&&Number.isFinite(y)&&y>=UPPER-105&&y<=LOWER&&
  Array.isArray(seen)&&new Set(seen).size===seen.length&&seen.every(known)&&Array.isArray(dialogue)&&
  new Set(dialogue.map(item=>record(item)?item.id:null)).size===dialogue.length&&
  dialogue.every(item=>record(item)&&known(item.id)&&seen.includes(item.id)&&typeof item.line==='number'&&Number.isInteger(item.line)&&item.line>=0&&item.line<script.guide[item.id].length)&&
  typeof restores==='number'&&Number.isSafeInteger(restores)&&restores>=0&&
  typeof value.enteredCrypt==='boolean'&&typeof value.inspected==='boolean'&&typeof value.ascentSeen==='boolean'&&typeof value.done==='boolean'&&
  (!value.ascentSeen||value.inspected)&&(!value.inspected||value.enteredCrypt)&&
  (!value.done||value.ascentSeen&&value.inspected&&!dialogue.length&&chapelRealm(value as unknown as LastChapelSave).stairs);
}
export function chapelRealm(save:LastChapelSave){
 const off=new Set(save.erased);
 const light=lightWords.map(id=>!off.has(id));
 const remaining=light.filter(Boolean).length;
 const dark=remaining===0&&!off.has('dark');
 return {light,remaining,dark,mirage:off.has('dark'),sun:!off.has('sun'),prayer:!off.has('prayer'),
  answer:!off.has('answer'),mercy:!off.has('mercy'),blind:off.has('see'),
  revealLost:off.has('guideLight')||off.has('lost'),
  hole:off.has('lost'),
  gildedPath:!off.has('guidePath')&&!off.has('exists'),
  stairs:save.inspected&&dark&&off.has('not')&&!off.has('path'),
  ghost:save.inspected&&dark&&off.has('not')&&off.has('path'),
  trace:save.inspected&&dark&&!off.has('path')};
}
export function queueChapel(save:LastChapelSave,id:ChapelCue):LastChapelSave{
 if(save.seen.includes(id))return save;
 return {...save,seen:[...save.seen,id],dialogue:[...save.dialogue,{id,line:0}]};
}
export function advanceChapel(save:LastChapelSave):LastChapelSave{
 const [first,...rest]=save.dialogue;
 if(!first)return save;
 const line=first.line+1;
 return {...save,dialogue:line<script.guide[first.id].length?[{id:first.id,line},...rest]:rest};
}
export function nearPrayer(prayer:Prayer,p:Point,save:LastChapelSave){
 if(prayer.id==='last'&&!save.inspected||prayer.id==='lost'&&!chapelRealm(save).revealLost)return false;
 if(prayer.level==='gallery'&&p.y>UPPER+55||prayer.level==='crypt'&&(!save.enteredCrypt||p.y<UPPER+175))return false;
 const reach=prayer.id==='lost'?295:440;
 return Math.abs(prayer.x-p.x)<=reach&&Math.abs(prayer.y-p.y)<=240;
}
export function toggleChapel(save:LastChapelSave,id:ChapelWord,p:Point):LastChapelSave{
 if(save.done||!prayers.some(prayer=>prayer.lines.some(row=>row.some(([,word])=>word===id))&&nearPrayer(prayer,p,save)))return save;
 const restoring=save.erased.includes(id),erased=restoring?save.erased.filter(word=>word!==id):[...save.erased,id];
 let next={...save,erased,restores:save.restores+Number(restoring)};
 if(id==='guideLight'&&!restoring)next=queueChapel(next,'lost');
 if(id==='sun'&&!restoring)next=queueChapel(next,'sunGone');
 if(firstPrayers.every(word=>erased.includes(word)))next=queueChapel(next,'blank');
 if(next.restores>=4)next=queueChapel(next,'repeated');
 return next;
}
export function nearChapelMemory(save:LastChapelSave,p:Point){
 return save.enteredCrypt&&chapelRealm(save).dark&&p.y>=LOWER-155&&Math.abs(p.x-MEMORY.x)<=180;
}
export function nearChapelDoor(save:LastChapelSave,p:Point,built:number){
 return save.ascentSeen&&chapelRealm(save).stairs&&built>=paperStairs.length&&Math.abs(p.x-DOOR.x)<=100&&Math.abs(p.y-DOOR.y)<=31;
}

// The final staircase uses the existing chapel's eight paper profiles and rises.
const oldFirst=chapel.stairs[0];
export const paperStairs:Rect[]=chapel.stairs.map((r,i)=>({x:3820+(r.x-oldFirst.x)*1.38,y:LOWER-(i+1)*37,w:116,h:r.h}));
const returnStairs:Rect[]=Array.from({length:10},(_,i)=>[
 {x:605+i*55,y:LOWER-(i+1)*36,w:111,h:18},
 {x:3040-i*55,y:LOWER-(i+1)*36,w:108,h:18}
]).flat();
const slab=(x:number,end:number,y:number):Rect=>({x,y,w:end-x,h:58});
const gallery=[slab(40,SHAFT.left,UPPER),slab(SHAFT.right,SIDE_SHAFT.left,UPPER),slab(SIDE_SHAFT.right,GALLERY_END,UPPER)];
export function chapelFloors(save:LastChapelSave,built:number){
 const realm=chapelRealm(save);
 return [...gallery,slab(40,CHAPEL_WIDTH-32,LOWER),...returnStairs,
  ...(!realm.hole?[slab(SHAFT.left,SHAFT.right,UPPER)]:[]),
  ...(!save.enteredCrypt?[slab(SIDE_SHAFT.left,SIDE_SHAFT.right,UPPER)]:[]),
  ...(realm.stairs?paperStairs.slice(0,built):[]),
  ...(realm.stairs&&built>=paperStairs.length?[slab(DOOR.x-65,DOOR.x+115,DOOR.y)]:[])];
}
export function safeChapelPoint(save:LastChapelSave,p:Point,built:number):Point{
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return initialChapelPoint;
 const x=Math.max(48,Math.min(chapelRightEdge(save)-40,p.x));
 const y=!save.enteredCrypt&&!chapelRealm(save).hole?Math.min(UPPER,p.y):p.y;
 const floors=chapelFloors(save,built).filter(r=>x>=r.x&&x<=r.x+r.w&&r.y>=y-5).sort((a,b)=>a.y-b.y);
 return {x,y:floors[0]?.y??LOWER};
}
export interface ChapelMotion{x:number;y:number;vy:number;face:number;grounded:boolean}
export const chapelMotion=(p:Point):ChapelMotion=>({...p,vy:0,face:1,grounded:true});
export function walkChapel(body:ChapelMotion,floors:Rect[],axis:number,jump:boolean,dt:number,rightEdge=CHAPEL_WIDTH){
 const pastY=body.y,pastX=body.x;
 const supported=floors.some(r=>Math.abs(r.y-body.y)<1&&body.x>=r.x&&body.x<=r.x+r.w);
 if(axis)body.face=axis;
 body.x=Math.max(48,Math.min(rightEdge-40,body.x+axis*physics.speed*dt));
 const stepped=axis&&supported&&!jump?floors.filter(r=>pastY-r.y>=8&&pastY-r.y<=40&&body.x>=r.x&&body.x<=r.x+r.w&&!(pastX>=r.x&&pastX<=r.x+r.w)).sort((a,b)=>b.y-a.y)[0]:undefined;
 if(stepped){body.y=stepped.y;body.vy=0;body.grounded=true;return;}
 if(jump&&supported)body.vy=-physics.jumpSpeed;
 if(supported&&!jump&&floors.some(r=>r.y===pastY&&body.x>=r.x&&body.x<=r.x+r.w)){
  body.vy=0;body.grounded=true;return;
 }
 body.vy=Math.min(900,body.vy+physics.gravity*dt);
 const next=body.y+body.vy*dt;
 const landing=body.vy>=0?floors.filter(r=>pastY<=r.y&&next>=r.y&&body.x>=r.x&&body.x<=r.x+r.w).sort((a,b)=>a.y-b.y)[0]:undefined;
 body.y=landing?.y??Math.min(LOWER,next);
 body.grounded=Boolean(landing)||body.y===LOWER;
 if(body.grounded)body.vy=0;
}
