import script from '../content/prologue/bellTower.json' with {type:'json'};
import {record} from '../domain/validation.ts';
import {physics} from './sideScroll.ts';

export const towerScript=script;
export const WIDTH=5760, VIEW=1280, GROUND=558, BELL=1360, GATE=5050, MEMORY=5310, EXIT=5670;
export const ATTACK_WINDUP=.92, ATTACK_COOLDOWN=1.5, SCATTER_TIME=.5;
export const SPAWNS=[170,2190,3440] as const;
export const phrases=[
 {x:BELL,reach:410,kind:'parchment',rows:[[['그날, '],['거대한','large'],[' '],['종','bell'],['이']],[['끊임없이','often'],[' '],['울렸다','ring'],['.']]]},
 {x:2910,reach:420,kind:'banner',rows:[[['우리는 '],['이방인','stranger'],['을']],[['주시한다','watch'],['.']]]},
 {x:3860,reach:440,kind:'book',rows:[[['우리는 '],['침입자','intruder'],['를']],[['공격한다','attack'],['.']]]},
 {x:GATE-120,reach:390,kind:'votive',rows:[[['신도들','guards'],['은 '],['출구','exit'],['를']],[['지킨다','guard'],['.']]]}
] as const;
export type TowerWord='large'|'bell'|'often'|'ring'|'stranger'|'watch'|'intruder'|'attack'|'guards'|'exit'|'guard';
export const cueIds=['intro','bellGone','nimble','spotted','exitGone'] as const;
export type TowerCue=typeof cueIds[number];
const wordIds=new Set(phrases.flatMap(p=>p.rows.flatMap(row=>row.map(([,id])=>id).filter(Boolean))));
export const memoryLength=script.apostle.length+1+script.answer.length;
export interface TowerSave {
 erased:TowerWord[];
 seen:TowerCue[];
 checkpoint:number;
 memory:number;
 avoided:boolean;
 completed?:true;
}
export const newTower=():TowerSave=>({erased:[],seen:[],checkpoint:0,memory:-1,avoided:true});
export function validTower(value:unknown):value is TowerSave{
 if(!record(value))return false;
 const {erased,seen,checkpoint,memory,avoided}=value;
 return Array.isArray(erased)&&new Set(erased).size===erased.length&&erased.every(w=>wordIds.has(w))&&
  Array.isArray(seen)&&new Set(seen).size===seen.length&&seen.every(c=>cueIds.includes(c))&&
  typeof checkpoint==='number'&&Number.isInteger(checkpoint)&&checkpoint>=0&&checkpoint<SPAWNS.length&&
  typeof memory==='number'&&Number.isInteger(memory)&&memory>=-1&&memory<=memoryLength&&
  (Number(memory)<0||checkpoint===2)&&typeof avoided==='boolean'&&
  (value.completed===undefined||value.completed===true&&memory===memoryLength);
}
export function editTower(save:TowerSave,word:TowerWord,x:number):TowerSave {
 if(!phrases.some(p=>Math.abs(p.x-x)<=p.reach&&p.rows.some(row=>row.some(([,id])=>id===word))))return save;
 return {...save,avoided:save.avoided&&!['large','bell','often','ring'].includes(word),erased:save.erased.includes(word)?save.erased.filter(w=>w!==word):[...save.erased,word]};
}
export function towerRules(save:TowerSave){
 const off=new Set(save.erased);
 return {
  size:off.has('large')?.45:1, period:off.has('often')?8:3,
  power:off.has('large')?60:220, speed:off.has('large')?180:320,
  bell:!off.has('bell'), ringing:!off.has('bell')&&!off.has('ring'),
  watch:!off.has('watch'), hostile:!off.has('stranger'),
  attack:!off.has('intruder')&&!off.has('attack'), confused:off.has('intruder')&&!off.has('attack'),
  guards:!off.has('guards'), guard:!off.has('guard'), exit:!off.has('exit'),
  pass:!off.has('exit')&&(off.has('guards')||off.has('guard'))
 };
}
export const worshippers=[
 {x:2390,pose:0},{x:2620,pose:2},{x:3050,pose:1},{x:3300,pose:3},{x:3650,pose:2},{x:4050,pose:0}
] as const;
type Wave={x:number; direction:number; speed:number; power:number; first:boolean};
type Shard={x:number;y:number;from:number;vx:number;vy:number;age:number;fading:boolean};
export interface TowerFrame {
 x:number;y:number;vy:number;facing:number;camera:number;time:number;bellTime:number;
 fired:number;wake:number;wakeNear:boolean;waves:Wave[];shards:Shard[];windup:number;caster:number;
 targetX:number;targetY:number;nextAttack:number;invulnerable:number;push:number;
}
export function towerFrame(save:TowerSave):TowerFrame{
 const x=save.memory>=0?MEMORY:SPAWNS[save.checkpoint];
 return {x,y:GROUND,vy:0,facing:1,camera:Math.max(0,x-480),time:0,bellTime:0,fired:0,
  wake:0,wakeNear:false,waves:[],shards:[],windup:0,caster:0,targetX:0,targetY:0,nextAttack:0,invulnerable:0,push:0};
}
export const awake=(r:TowerFrame,i:number)=>r.wake>0&&(!r.wakeNear||i<2);
const SCRIBE_RANGE=440, SCRIBE_MIN_DISTANCE=88;
export const scribeInRange=(x:number,i:number)=>i>=4&&Math.abs(x-worshippers[i].x)<=SCRIBE_RANGE;
export const attackOrigin=(i:number)=>({x:worshippers[i].x,y:GROUND-98});
export const alert=(r:TowerFrame,i:number)=>awake(r,i)&&Math.abs(r.x-worshippers[i].x)<285;
export interface TowerInput {direction:number;jump:boolean}
export interface TowerEffects {hit:boolean;bell:boolean;cue?:TowerCue;checkpoint?:number;memory:boolean;exit:boolean;missed:boolean}
const clamp=(x:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,x));

export function strikeChanges(frame:TowerFrame,previous:TowerSave,next:TowerSave){
 const before=towerRules(previous),after=towerRules(next);
 if(!after.ringing){frame.waves=[];frame.wake=0;frame.bellTime=0;frame.push=0;}
 else if(!before.ringing)frame.bellTime=0;
 if(!after.attack){frame.shards=frame.shards.map(shard=>({...shard,age:shard.fading?shard.age:0,fading:true}));frame.windup=0;}
 if(!after.pass&&before.pass&&Math.abs(frame.x-GATE)<38)frame.x=GATE+(frame.x<GATE?-38:38);
}

export function stepTower(frame:TowerFrame,save:TowerSave,input:TowerInput,seconds:number):TowerEffects{
 const out:TowerEffects={hit:false,bell:false,memory:false,exit:false,missed:false};
 const dt=clamp(seconds,0,.04),r=frame,rules=towerRules(save);
 r.time+=dt;r.invulnerable=Math.max(0,r.invulnerable-dt);
 r.wake=Math.max(0,r.wake-dt);
 const cue=(id:TowerCue)=>{if(!save.seen.includes(id)&&!out.cue)out.cue=id;};
 const hit=()=>{if(r.invulnerable===0){out.hit=true;r.invulnerable=1;}};
 if(input.jump&&r.y===GROUND)r.vy=-physics.jumpSpeed;
 if(r.y<GROUND||r.vy<0){r.vy+=physics.gravity*dt;r.y=Math.min(GROUND,r.y+r.vy*dt);if(r.y===GROUND)r.vy=0;}
 if(input.direction)r.facing=input.direction;
 const previousX=r.x;
 const impulse=Math.min(Math.abs(r.push),560*dt)*Math.sign(r.push);r.push-=impulse;
 r.x=clamp(r.x+input.direction*physics.speed*dt+impulse,70,EXIT);
 if(!rules.pass)r.x=previousX<GATE?Math.min(r.x,GATE-38):Math.max(r.x,GATE+38);
 const target=clamp(r.x-470+(save.memory>=0&&save.memory<memoryLength?160:0),0,WIDTH-VIEW);
 r.camera+=(target-r.camera)*Math.min(1,dt*6);

 if(rules.ringing&&r.x>=470){
  const first=!r.fired&&!save.seen.includes('intro');
  // The first swing begins as the bell comes into view. Subsequent rings share a clock with the nave.
  r.bellTime+=dt;
  const period=first?1.15:rules.period;
  if(r.bellTime>=period){
   r.bellTime=0;r.fired++;out.bell=true;r.wake=rules.period===8?2.7:2.35;r.wakeNear=rules.size<1;
   if(first)cue('intro');
   if(r.x<BELL+850){
    for(const direction of [-1,1])r.waves.push({x:BELL,direction,speed:rules.speed,power:rules.power,first});
   }
  }
 }
 r.waves=r.waves.filter(w=>{
  const old=w.x;w.x+=w.speed*w.direction*dt;
  const intersects=Math.min(old,w.x)-29<=Math.max(previousX,r.x)&&Math.max(old,w.x)+29>=Math.min(previousX,r.x);
  if(intersects&&r.y>GROUND-39){
   r.push=w.direction*w.power;
   out.missed=true;
   if(!w.first)hit();
   return false;
  }
  return w.x>=70&&Math.abs(w.x-BELL)<1000;
 });
 if(!save.seen.includes('intro')&&r.x>BELL+180)cue('intro');
 if(r.x>=SPAWNS[1]&&save.checkpoint<1){
  out.checkpoint=1;
  if(save.avoided&&!out.missed)cue('nimble');
 }

 const watcher=worshippers.findIndex((_,i)=>i<4&&alert(r,i));
 if(watcher>=0&&rules.watch&&rules.hostile)cue('spotted');
 const caster=worshippers.reduce((closest,w,i)=>{
  const distance=Math.abs(r.x-w.x);
  if(!scribeInRange(r.x,i)||distance<SCRIBE_MIN_DISTANCE)return closest;
  return closest<0||distance<Math.abs(r.x-worshippers[closest].x)?i:closest;
 },-1);
 if(r.windup>0){
  r.windup-=dt;
  if(r.windup<=0){
   const {x,y}=attackOrigin(r.caster);
   const dx=r.targetX-x,dy=r.targetY-y,length=Math.hypot(dx,dy)||1;
   r.shards.push({x,y,from:r.caster,vx:dx/length*385,vy:dy/length*385,age:0,fading:false});
   r.nextAttack=r.time+ATTACK_COOLDOWN;
  }
 }else if(caster>=0&&r.time>=r.nextAttack&&rules.attack){
  r.windup=ATTACK_WINDUP;r.caster=caster;r.targetX=r.x;r.targetY=r.y-56;
 }
 r.shards=r.shards.filter(p=>{
  p.age+=dt;
  if(p.fading)return p.age<SCATTER_TIME;
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(Math.abs(p.x-r.x)<26&&p.y>=r.y-113&&p.y<=r.y+8){hit();return false;}
  return p.age<2.2&&p.y<GROUND+32;
 });
 if(r.x>=SPAWNS[2]&&save.checkpoint<2)out.checkpoint=2;
 out.memory=r.x>=MEMORY&&save.memory<0&&rules.pass;
 out.exit=r.x>=EXIT&&save.memory===memoryLength&&rules.pass;
 return out;
}
