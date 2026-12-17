import type {PrologueState} from './store.ts';
import {distanceToInk, inkWidth, wordCoverage, type InkWord, type InkStroke} from './strikes.ts';
import type {Point} from '../dungeon/model.ts';

import {sideRoom} from './sideScroll.ts';

export function atLightGate(position:Point){
 const gate=sideRoom('chapel').gates[0];
 return position.x>=gate.x-44 && position.x<=gate.x && position.y>=gate.y && position.y<=gate.y+gate.h;
}

export function nearChapelScript(position:Point){
 const gate=sideRoom('chapel').gates[0];
 return Math.hypot(position.x-gate.x,position.y-gate.y-gate.h+44)<=255;
}

export function knowsDenial(p: PrologueState){
 return p.events.includes('chapel_denial') || p.events.includes('chapel_dark') ||
  !!p.ink.chapel || p.chapel.collected || p.dungeon.roomId==='altar';
}

export function powerCount(p:PrologueState){
 if(p.backstage)return 0;
 if(p.altarRite?['award','approach','mission','stamped','possessed','returned'].includes(p.altarRite.phase):p.altar.possessed||p.events.includes('engraving'))return 3;
 return knowsDenial(p)?2:1;
}

// Trace the actual pen path, then settle a successful stroke on the printed baseline.
// Keep the existing two-endpoint save format, including multi-word cancellations.
export function settleInk(points:Point[],words:InkWord[]):InkStroke|null{
 if(points.length<2 || points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
 const first=points[0],last=points[points.length-1];
 if(Math.abs(first.x-last.x)<24)return null;
 const lo=Math.min(first.x,last.x),hi=Math.max(first.x,last.x);
 const hit=words.filter(w=>lo<=w.x+w.w*.2 && hi>=w.x+w.w*.8 &&
  [5,w.w/2,w.w-5].every(dx=>points.some((b,i)=>i>0&&distanceToInk({x:w.x+dx,y:w.y},{a:points[i-1],b})<=inkWidth)));
 if(!hit.length)return null;
 const line={a:first,b:last};
 if(hit.every(w=>wordCoverage(w,line)==='full') &&
    words.every(w=>hit.includes(w)||wordCoverage(w,line)!=='full') && hi-lo>=35)return line;
 if(hit.some(w=>w.y!==hit[0].y))return null;
 const y=hit[0].y;
 const snapped={a:{x:Math.min(...hit.map(w=>w.x))-6,y},b:{x:Math.max(...hit.map(w=>w.x+w.w))+6,y}};
 return words.some(w=>!hit.includes(w)&&wordCoverage(w,snapped)==='full')?null:snapped;
}
