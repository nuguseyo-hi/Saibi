import raw from '../content/prologue/altarBoss.json' with {type:'json'};
import {record} from '../domain/validation.ts';
import type {Point,Rect} from '../dungeon/model.ts';
export interface AltarBossState {light1Off:boolean;light2Off:boolean;reason1:boolean;reason2:boolean;torn:boolean;inserted:boolean;possessed:boolean}
export type AltarAction='light1'|'light2'|'reason1'|'reason2'|'belief'|'identity'|'hand'|'exit';
export const emptyAltar=():AltarBossState=>({light1Off:false,light2Off:false,reason1:false,reason2:false,torn:false,inserted:false,possessed:false});
export function validAltar(v:unknown):v is AltarBossState {return !!(record(v)&&Object.keys(v).length===7&&Object.keys(emptyAltar()).every(k=>typeof v[k]==='boolean')&&(!v.reason2||v.reason1)&&(!v.torn||v.reason1&&v.reason2)&&(!v.inserted||v.torn)&&(!v.possessed||v.inserted));}
/** The altar is one 1280px screen; its main floor is the backdrop's paper ledge. */
export const ALTAR_WIDTH=1280,FLOOR_Y=raw.floorY,altarStart={x:240,y:raw.floorY-44};
for(const r of [...raw.platforms,...raw.wings])if(![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<=0||r.h<=0||r.x<0||r.x+r.w>ALTAR_WIDTH||('paint' in r&&typeof r.paint!=='boolean'))throw new Error('제단 지형 오류');
if(raw.platforms[0].y!==FLOOR_Y||raw.platforms.some(r=>r.y>FLOOR_Y)||![raw.subject.x,raw.subject.y].every(Number.isFinite))throw new Error('제단 바닥 오류');
if(new Set(raw.objects.map(o=>o.id)).size!==raw.objects.length||!Object.values(raw.narration).every(v=>v.length&&v.every(s=>typeof s==='string'&&s.length))||!Object.values(raw.ui).every(v=>typeof v==='string'&&v.length))throw new Error('제단 콘텐츠 오류');
for(const l of raw.lights)if(![l.x,l.y,l.reachX,l.reachY,l.lampX,l.lampY].every(Number.isFinite)||l.word!=='빛')throw new Error('제단 조명 오류');
for(const r of raw.reasons)if(r.before.length!==2||r.after.length!==2||![...r.before,...r.after].every(s=>typeof s==='string'&&s.length))throw new Error('제단 근거 오류');
if(!Object.values(raw.attack).filter(v=>typeof v==='number').every(v=>v>0))throw new Error('제단 공격 시간 오류');
for(const o of raw.objects)if(!['light1','light2','reason1','reason2','belief','identity','hand','exit'].includes(o.id)||![o.x,o.y].every(Number.isFinite)||!o.label)throw new Error('제단 상호작용 오류');
for(const area of [raw.attack.slam,...raw.attack.columns,...raw.cover])if(!Number.isFinite(area.x)||!Number.isFinite(area.w)||area.x<0||area.w<=0||area.x+area.w>ALTAR_WIDTH)throw new Error('제단 공격 범위 오류');
if(raw.lights.length!==2||raw.reasons.length!==2||!raw.attack.columns.length||!raw.belief||!raw.identity)throw new Error('제단 구성 오류');
export const altarBoss=raw;
export const altarReleased=(s:AltarBossState)=>s.reason1&&s.reason2;
export function altarLights(s:AltarBossState){return {first:!altarReleased(s)&&!s.light1Off,second:!altarReleased(s)&&s.reason1&&!s.light2Off};}
export function altarSurfaces(s:AltarBossState):Rect[]{return [...raw.platforms,...(altarReleased(s)?raw.wings:[])];}
export function altarSafe(p:Point,s:AltarBossState):Point {
 const floors=altarSurfaces(s).filter(r=>p.x>=r.x+17&&p.x<=r.x+r.w-17&&r.y>=p.y+44-12).sort((a,b)=>a.y-b.y);
 return floors.length?{x:p.x,y:floors[0].y-44}:{...altarStart};
}
export function altarNear(id:string,p:Point,s?:AltarBossState){const o=raw.objects.find(o=>o.id===id);return Number.isFinite(p.x)&&Number.isFinite(p.y)&&!!o&&Math.hypot(p.x-o.x,p.y-(id==='belief'&&s&&!altarReleased(s)?FLOOR_Y-44:o.y))<=118;}
export function changeAltar(s:AltarBossState,id:AltarAction,remove=false):{state:AltarBossState;cue?:keyof typeof raw.narration;message?:string} {
 const no=(message:string)=>({state:s,message});if(s.possessed)return no(raw.ui.locked);
 const next={...s};let cue:keyof typeof raw.narration|undefined;
 if(id==='light1'||id==='light2'){if(id==='light2'&&!s.reason1)return no(raw.ui.firstReason);if(s.torn)return no(raw.ui.restoreBelief);next[id==='light1'?'light1Off':'light2Off']=remove?false:!s[id==='light1'?'light1Off':'light2Off'];}
 else if(id==='reason1'||id==='reason2'){
  if(s.torn)return no(raw.ui.restoreBelief);if(id==='reason2'&&!s.reason1)return no(raw.ui.firstReason);
  const lights=altarLights(s);if(id==='reason1'?lights.first:lights.second)return no(raw.ui.darkFirst);
  if(id==='reason1'&&s.reason2)return no(raw.ui.restoreSecond);
  next[id]=remove?false:!s[id];if(!s.reason1&&next.reason1)cue='second';if(altarReleased(next)&&!altarReleased(s))cue='released';
 }else if(id==='belief'){
  if(!altarReleased(s))return {state:s,cue:'protected'};
  if(s.inserted)return no(raw.ui.removeIdentity);next.torn=remove?false:!s.torn;if(next.torn)cue='torn';
 }else if(id==='identity'){if(!s.torn)return no(raw.ui.needReasons);next.inserted=remove?false:!s.inserted;}
 else if(id==='hand'){if(!s.inserted)return no(raw.ui.needIdentity);next.possessed=true;cue='possessed';}
 return {state:next,cue};
}
export interface AttackFrame {phase:'off'|'warmup'|'warning'|'strike'|'rest';rect:Rect|null;progress:number}
/** Elapsed time advances only during active play; a circuit change starts a new warmup. */
export function altarAttack(s:AltarBossState,elapsed:number):AttackFrame {
 const l=altarLights(s),a=raw.attack;if(!l.first&&!l.second)return {phase:'off',rect:null,progress:0};
 if(elapsed<a.warmupMs)return {phase:'warmup',rect:null,progress:elapsed/a.warmupMs};
 const cycle=a.warningMs+a.activeMs+a.restMs,t=elapsed-a.warmupMs,index=Math.floor(t/cycle),local=t%cycle;
 const area=l.second?a.columns[index%a.columns.length]:a.slam;
 const rect={...area,y:l.second?0:FLOOR_Y-160,h:l.second?FLOOR_Y:160};
 return {phase:local<a.warningMs?'warning':local<a.warningMs+a.activeMs?'strike':'rest',rect,progress:Math.min(1,local/a.warningMs)};
}
export function altarDamage(s:AltarBossState,p:Point,elapsed:number){const f=altarAttack(s,elapsed);return f.phase==='strike'&&!!f.rect&&p.x+17>f.rect.x&&p.x-17<f.rect.x+f.rect.w&&p.y+44>f.rect.y&&p.y-44<f.rect.y+f.rect.h&&!raw.cover.some(c=>p.x-17>=c.x&&p.x+17<=c.x+c.w);}

/** Raised paper platforms support descending feet, never block heads or horizontal return routes. */
export function canLandOnAltarPlatform(previousBottom:number,velocityY:number,top:number):boolean {
 return top>=FLOOR_Y||velocityY>=0&&previousBottom<=top+2;
}
