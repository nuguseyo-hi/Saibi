import {altarBoss, altarStart, FLOOR_Y} from './altarBoss.ts';
import type {AltarBossState, AttackFrame} from './altarBoss.ts';
import {record} from '../domain/validation.ts';
import type {Point} from '../dungeon/model.ts';

export const riteText=altarBoss.rite;
export const riteWords=['hand','lies','judge','radiant','light','shadow','purify','never','betrayalClaim','sunClaim'] as const;
export type RiteWord=typeof riteWords[number];
export const insertWords=['companion','betrayal','sun','merit','darkness','attack','apostle'] as const;
export type InsertWord=typeof insertWords[number];
export type RiteSlot='left'|'right'|'mission';
type Cue=keyof typeof riteText.dialogue;
export type RiteAction={type:'awaken'|'collapse'|'award'|'mission'|'stamp'|'handoff'|'exit'|'next'}
 |{type:'inspect';side:'left'|'right'}
 |{type:'deny';word:RiteWord}
 |{type:'insert';slot:RiteSlot;word:InsertWord|null};

export interface AltarRite {
 phase:'entrance'|'fight'|'collapse'|'award'|'approach'|'mission'|'stamped'|'possessed'|'returned';
 erased:RiteWord[];
 left:InsertWord|null;
 right:InsertWord|null;
 mission:InsertWord|null;
 cue:{id:Cue;index:number}|null;
 seen:Cue[];
}
export const anchors={left:{x:331,y:528},right:{x:944,y:528},mission:{x:704,y:418},exit:{x:1164,y:528}};
const phases=['entrance','fight','collapse','award','approach','mission','stamped','possessed','returned'];
const member=<T extends string>(values:readonly T[],value:unknown):value is T=>(values as readonly unknown[]).includes(value);
const near=(p:Point,x:number,y:number,rx:number,ry:number)=>Math.abs(p.x-x)<=rx&&Math.abs(p.y-y)<=ry;
export const cutRite=(r:AltarRite)=>({left:r.left==='merit',right:r.right==='darkness'});
export const brokenRite=(r:AltarRite)=>r.phase!=='entrance'&&r.phase!=='fight';
export const engravedRite=(r:AltarRite)=>['stamped','possessed','returned'].includes(r.phase);
export const awardedRite=(r:AltarRite)=>['award','approach','mission','stamped','possessed','returned'].includes(r.phase);

export function migrateRite(old:AltarBossState):AltarRite {
 const r:AltarRite={phase:'entrance',erased:[],left:old.reason1?'merit':null,right:old.reason2?'darkness':null,
  mission:old.inserted?'apostle':null,cue:null,seen:[]};
 if(old.light1Off)r.erased.push('hand');
 if(old.light2Off)r.erased.push('light');
 if(old.reason1)r.erased.push('betrayalClaim');
 if(old.reason2)r.erased.push('sunClaim');
 if(old.possessed)return {...r,phase:'possessed'};
 if(old.torn)return {...r,phase:'award'};
 if(old.reason2)return narrate({...r,phase:'collapse'},'fall');
 return r;
}

export function validRite(value:unknown):value is AltarRite {
 if(!record(value)||!member(phases,value.phase))return false;
 const {erased,left,right,mission,cue,seen}=value;
 if(!Array.isArray(erased)||new Set(erased).size!==erased.length||!erased.every(w=>member(riteWords,w)))return false;
 if(![left,right,mission].every(word=>word===null||member(insertWords,word)))return false;
 if(!Array.isArray(seen)||new Set(seen).size!==seen.length||!seen.every(id=>typeof id==='string'&&Object.hasOwn(riteText.dialogue,id)))return false;
 if(cue!==null&&(!record(cue)||!seen.includes(cue.id)||typeof cue.index!=='number'||!Number.isInteger(cue.index)||
  cue.index<0||cue.index>=riteText.dialogue[cue.id as Cue].length))return false;
 const r=value as unknown as AltarRite,cuts=cutRite(r);
 return (!brokenRite(r)||cuts.left&&cuts.right)&&(!(cuts.left&&cuts.right)||brokenRite(r)||r.cue?.id==='leftCut'||r.cue?.id==='rightCut')&&(!cuts.left||erased.includes('betrayalClaim'))&&
  (!cuts.right||erased.includes('sunClaim'))&&(!engravedRite(r)||mission==='apostle');
}

function narrate(r:AltarRite,id:Cue):AltarRite {
 return r.seen.includes(id)?r:{...r,seen:[...r.seen,id],cue:{id,index:0}};
}

export function riteAttacks(r:AltarRite){
 const cut=cutRite(r),words=r.erased;
 const hand=!cut.left&&!words.includes('hand'),light=!cut.right&&!words.includes('light');
 return {hand,light,slam:hand&&!words.includes('judge'),burn:light&&!words.includes('purify'),
  tracksHand:!words.includes('lies'),tracksLight:!words.includes('shadow'),narrow:words.includes('radiant')};
}
export const riteSlotNear=(slot:RiteSlot,p:Point)=>near(p,anchors[slot].x,anchors[slot].y,slot==='mission'?137:202,slot==='mission'?55:140);
export function riteInteraction(r:AltarRite,p:Point):'mission'|'handoff'|'exit'|null{
 if(r.cue)return null;
 if(r.phase==='possessed'&&near(p,anchors.exit.x,anchors.exit.y,107,100))return 'exit';
 if(!riteSlotNear('mission',p))return null;
 if(r.phase==='approach')return 'mission';
 if(r.phase==='stamped')return 'handoff';
 return null;
}
export function riteWordNear(word:RiteWord,p:Point){
 if(word==='never'||word==='betrayalClaim')return riteSlotNear('left',p);
 if(word==='sunClaim')return riteSlotNear('right',p);
 return (['hand','lies','judge'] as RiteWord[]).includes(word)?p.x<=483:p.x>=797;
}
export function riteSlotOpen(r:AltarRite,id:RiteSlot){
 if(id==='mission')return r.phase==='mission';
 return r.phase==='fight'&&!cutRite(r)[id]&&r.erased.includes(id==='left'?'betrayalClaim':'sunClaim');
}
export function riteSafe(p:Point,r:AltarRite):Point{
 const x=Math.max(80,Math.min(1200,Number.isFinite(p.x)?p.x:altarStart.x));
 const surfaces=[...altarBoss.platforms,...(brokenRite(r)?altarBoss.wings:[])];
 const y=surfaces.filter(f=>x>=f.x&&x<=f.x+f.w&&f.y>=p.y+32).reduce((top,f)=>Math.min(top,f.y),FLOOR_Y);
 return {x,y:y-44};
}
export function riteChange(r:AltarRite,action:RiteAction,p:Point):AltarRite{
 if(action.type==='next'){
  const cue=r.cue;
  if(!cue)return r;
  if(cue.index+1<riteText.dialogue[cue.id].length)return {...r,cue:{...cue,index:cue.index+1}};
  const next={...r,cue:null};
  return r.phase==='fight'&&cutRite(r).left&&cutRite(r).right?narrate({...next,phase:'collapse'},'fall'):next;
 }
 if(r.cue||!Number.isFinite(p.x)||!Number.isFinite(p.y))return r;
 switch(action.type){
 case 'awaken':return r.phase==='entrance'&&p.x>=377?narrate({...r,phase:'fight'},'intro'):r;
 case 'inspect':return r.phase==='fight'&&riteSlotNear(action.side,p)?narrate(r,action.side==='left'?'leftVisit':'rightVisit'):r;
 case 'collapse':return r.phase==='collapse'?narrate({...r,phase:'award'},'gift'):r;
 case 'award':return r.phase==='award'?{...r,phase:'approach'}:r;
 case 'mission':return riteInteraction(r,p)==='mission'?narrate({...r,phase:'mission'},'mission'):r;
 case 'stamp':return r.phase==='mission'&&r.mission==='apostle'&&riteSlotNear('mission',p)?narrate({...r,phase:'stamped'},'stamp'):r;
 case 'handoff':return riteInteraction(r,p)==='handoff'?narrate({...r,phase:'possessed'},'handoff'):r;
 case 'exit':return riteInteraction(r,p)==='exit'?{...r,phase:'returned'}:r;
 case 'deny':{
  const {word}=action,cuts=cutRite(r);
  if(r.phase!=='fight'||!member(riteWords,word)||!riteWordNear(word,p)||
   cuts.left&&(word==='betrayalClaim'||word==='never')||cuts.right&&word==='sunClaim')return r;
  const erase=!r.erased.includes(word);
  const next={...r,erased:erase?[...r.erased,word]:r.erased.filter(w=>w!==word)};
  if(word==='betrayalClaim'&&!erase)next.left=null;
  if(word==='sunClaim'&&!erase)next.right=null;
  const attack=riteAttacks(next);
  return !attack.slam&&!attack.burn?narrate(next,'quiet'):next;
 }
 case 'insert':{
  const {slot,word}=action;
  if(!Object.hasOwn(anchors,slot)||!riteSlotOpen(r,slot)||!riteSlotNear(slot,p)||r[slot]===word||
   (word!==null&&!member(insertWords,word)))return r;
  const next={...r,[slot]:word};
  if(slot==='left'&&word==='merit')return narrate(next,'leftCut');
  if(slot==='right'&&word==='darkness')return narrate(next,'rightCut');
  return next;
 }
 }
}

export interface RiteFrame extends AttackFrame {column:boolean;harmless:boolean;age:number;active:number}
const silent: RiteFrame={phase:'off',rect:null,progress:0,column:false,harmless:true,age:0,active:0};
const timing={warning:1280,rest:850,hand:340,light:1240,warmup:1650};
export interface RiteClock {remaining:number;elapsed:number;turn:number;aim:number;direction:number}
export const riteClock=():RiteClock=>({remaining:timing.warmup,elapsed:0,turn:0,aim:625,direction:1});
export function riteFrame(r:AltarRite,c:RiteClock,dt:number,player:Point):RiteFrame{
 if(r.phase!=='fight'||c.remaining>0){
  if(r.phase==='fight')c.remaining=Math.max(0,c.remaining-dt);
  return silent;
 }
 const a=riteAttacks(r);
 if(!a.slam&&!a.light)return silent;
 const column=a.light&&(!a.slam||c.turn%2===1);
 const active=column?timing.light:timing.hand;
 const age=c.elapsed-timing.warning;
 if(c.elapsed===0){
  const tracking=column?a.tracksLight:a.tracksHand;
  c.aim=tracking?player.x:[420,628,840][c.turn%3];
  c.direction=c.aim>638?-1:1;
 }
 c.elapsed+=dt;
 if(c.elapsed>=timing.warning+active+timing.rest){
  c.elapsed=0;
  c.turn++;
 }
 const width=column?(a.narrow?82:163):183;
 const center=Math.max(80+width/2,Math.min(1200-width/2,c.aim+(column?c.direction*Math.min(active,Math.max(0,age))*.146:0)));
 return {column,harmless:column?!a.burn:!a.slam,age,active,
  rect:{x:center-width/2,y:column?0:FLOOR_Y-115,w:width,h:column?FLOOR_Y:115},
  phase:age<0?'warning':age<active?'strike':'rest',
  progress:Math.min(1,(age+timing.warning)/timing.warning)};
}
export function riteDamage(frame:RiteFrame,p:Point){
 const r=frame.rect;
 return frame.phase==='strike'&&!frame.harmless&&!!r&&p.x+15>r.x&&p.x-15<r.x+r.w&&p.y+44>r.y&&
  !altarBoss.cover.some(c=>frame.column&&p.x-15>=c.x&&p.x+15<=c.x+c.w);
}
