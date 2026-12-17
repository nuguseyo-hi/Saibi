import {revealEase} from './stageReveal.ts';
import data from '../content/prologue/forest.json' with {type:'json'};
import {fields,fail} from '../domain/validation.ts';
import {physics} from './sideScroll.ts';

export const forest=data;
fields(data,['collected','return','enter','refused'],'forest');
for(const [rows,size] of [[data.titles,4],[data.guidance,2],[data.wrong,2],[data.reveal,4],[data.echoes,4],...data.steps.map(row=>[row,3] as const)] as const){
 if(!Array.isArray(rows)||rows.length!==size||rows.some(s=>typeof s!=='string'||!s.trim()))fail('forest.text');
}
export const answers=['companion','attack','companion','merit','betrayal'] as const;
if(data.steps.length!==answers.length)fail('forest.steps');
export const phases=['call','attack','climb','pair','trust','desire','exit','gate','opened','done'] as const;
export type ForestPhase=typeof phases[number];
export const validForest=(v:unknown):v is ForestPhase=>phases.some(id=>id===v);
export const platforms=[1420,1600,1780].map((x,i)=>({x,y:560-64*(i+1)}));
const summit=platforms[platforms.length-1];
export const memory={x:summit.x+90,y:summit.y-186};
export function atMemory(x:number,y:number){
 return Math.abs(x-memory.x)<94&&y===summit.y;
}

// Keep the summit and the player in view, easing back to the normal framing on approach.
export function memoryView(x:number,ms:number,reduced:boolean){
 const t=reduced?1:Math.min(1,Math.max(0,ms/850));
 const ease=revealEase(t);
 const distance=memory.x-Math.max(700,x);
 const normal=Math.min(460,x);
 const player=normal-ease*Math.max(0,normal-Math.max(180,940-distance));
 const scale=1-ease*(1-760/Math.max(760,distance));
 return {player,scale};
}
export function slots(s:ForestPhase){
 if(s==='gate')return [4];
 return s==='call'?[0]:s==='attack'?[1]:s==='pair'?[2,3]:s==='trust'?[3]:s==='desire'?[2]:[];
}
export function nextForest(s:ForestPhase,index:number,word:string,x:number,y:number):ForestPhase{
 if(s==='climb'&&word==='collect'&&atMemory(x,y))return 'pair';
 if(s==='exit'&&word==='leave'&&atGate(x,y))return 'gate';
 if(s==='opened'&&word==='enter'&&atGate(x,y))return 'done';
 if(!slots(s).includes(index)||word!==answers[index]||!inRange(index,x,y))return s;
 if(index===4)return 'opened';
 if(index===0)return 'attack';
 if(index===1)return 'climb';
 if(s!=='pair')return 'exit';
 return index===2?'trust':'desire';
}
export function atGate(x:number,y:number){
 return x>=2960&&x<=3110&&y===560;
}
export function inRange(index:number,x:number,y:number){
 if(index===4)return atGate(x,y);
 return Math.abs(x-(index===0?350:index===1?845:2570))<=145&&y===560;
}
export class ForestWalk{
 x:number;y=560;vy=0;face=1;walking=false;
 keys=new Set<string>();
 constructor(s:ForestPhase){
  if(s==='gate'||s==='opened'){this.x=3000;return}
  this.x=s==='call'?140:s==='attack'?670:s==='climb'?1230:s==='exit'?2740:2400;
 }
 get camera(){return Math.max(0,Math.min(2030,this.x-460))}
 jump(){if(this.grounded)this.vy=-physics.jumpSpeed}
 get grounded(){return this.vy===0&&(this.y===560||platforms.some(p=>p.y===this.y&&this.x>=p.x-12&&this.x<=p.x+192))}
 tick(ms:number,phase:ForestPhase){
  const axis=Number(this.keys.has('KeyD')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft'));
  const limit=phase==='call'?475:phase==='attack'?960:phase==='climb'?2020:['exit','gate','opened'].includes(phase)?3110:2700;
  const old=this.x;
  for(let left=Math.min(100,ms);left>0;left-=8){
   const dt=Math.min(8,left)/1000,prev=this.y;
   this.x=Math.max(60,Math.min(limit,this.x+axis*dt*physics.speed));
   this.y+=this.vy*dt+physics.gravity*dt*dt/2;
   this.vy+=physics.gravity*dt;
   if(this.vy>=0){
    for(const p of platforms)if(this.x>=p.x-12&&this.x<=p.x+192&&prev<=p.y&&this.y>=p.y){this.y=p.y;this.vy=0}
    if(this.y>=560){this.y=560;this.vy=0}
   }
  }
  if(axis)this.face=axis;
  this.walking=old!==this.x&&this.grounded;
 }
}
