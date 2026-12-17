import {engravedRite,migrateRite,riteAttacks,riteChange,riteDamage,riteSafe,validRite,type AltarRite,type RiteAction,type RiteFrame} from './altarRite.ts';
import {advanceChapel,chapelRealm,DOOR,freshLastChapel,nearChapelDoor,nearChapelMemory,paperStairs,queueChapel,safeChapelPoint,toggleChapel,validLastChapel,type ChapelCue,type ChapelWord,type LastChapelSave} from './lastChapel.ts';
import {editTower,memoryLength,newTower,validTower,type TowerCue,type TowerSave,type TowerWord} from './bellTower.ts';
import {firstLesson,validLesson,editLesson,gateFree,type Lesson,type Word} from './vestibule.ts';
import {nextForest,validForest,type ForestPhase} from './forest.ts';
import {atLightGate,knowsDenial} from './powers.ts';
import {initialAltarInk,validAltarInk,validAltarStroke,altarInkOff,altarInkAcross,altarInkPark} from './altarInk.ts';
import type {AltarInk,AltarLightId} from './altarInk.ts';
import {altarBoss,emptyAltar,validAltar,altarNear,altarSafe,changeAltar,altarDamage} from './altarBoss.ts';
import type {AltarBossState,AltarAction} from './altarBoss.ts';
import { chapel, emptyChapel, validChapel } from './chapel.ts';
import type { ChapelState } from './chapel.ts';
import { createStore } from 'zustand/vanilla';
import { getDialogue, getNextNode } from '../domain/scenario.ts';
import { commitDraft } from '../domain/mind/editing.ts';
import type { EditDraft, EditResult } from '../domain/mind/editing.ts';
import { initialDungeon, validPosition, safePosition } from '../dungeon/model.ts';
import type { DungeonProgress, Point } from '../dungeon/model.ts';
import type { StorageLike } from '../services/storage.ts';
import { record } from '../domain/validation.ts';
import { scenario, meta, dungeon, keywords, questions, rules, identityEvent, altarIdentityEvent, STATE_VALUES, narration } from './content.ts';
import { applyRule, initialEnvironment, exitAvailable } from './environment.ts';
import type { EnvironmentState } from './environment.ts';
import { safeSidePosition, surfaces, physics, slots, stageObject } from './sideScroll.ts';
import { emptyInk, validInk, validStroke, projectInk, roomEnvironment, readRealm, canReachInk, migrateInk, migrateLegacyInk, inkUI, strikeRoom } from './strikes.ts';
import type { InkState, InkStroke, InkRoom } from './strikes.ts';
import { corridor, emptyCorridor, validCorridor } from './corridor.ts';
import type { CorridorState, CorridorSlot } from './corridor.ts';
import { checkpointIndex,firstStop,lastStop } from './backstage.ts';
export const PROLOGUE_SAVE_KEY='saibi.prologue.v1';
export interface PrologueState {
 altarRite?:AltarRite; lastChapel?:LastChapelSave; tower?:TowerSave; lesson?:Lesson; backstage?:string; forest?:ForestPhase;
 phase:'story'|'dungeon'|'core'|'village'|'church';nodeId:string;guard:number;questions:string[];keywords:string[];
 altarStrokes:AltarInk;altar:AltarBossState;altarCue:{id:keyof typeof altarBoss.narration;index:number}|null;chapel:ChapelState;corridor:CorridorState;ink:InkState;environment:EnvironmentState;dungeon:DungeonProgress;events:string[];editResult:EditResult|null;resistance:number;
 name:string;
 /** One id per performance (new game). Chapter 1 progress belongs to the run that reached it. */
 runId:string;playableId:'vessel'|'inquisitor';completed:boolean;rejectedNode:string|null;doorOpensAt:number|null;
 cue:{id:keyof typeof narration;index:number}|null;sealFlipped:boolean;sealAttempted:boolean;
 log:{speaker:string;text:string}[];visited:string[];revision:number;
}
/** Saves from before run ids share this one, so an existing prologue and its chapter 1 stay paired. */
export const LEGACY_RUN_ID='legacy';
const newRunId=()=>globalThis.crypto?.randomUUID?.()??`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const validRunId=(v:unknown):v is string=>typeof v==='string'&&/^[\w-]{1,64}$/.test(v);
const initial=():PrologueState=>({runId:newRunId(),phase:'story',nodeId:scenario.startNodeId,guard:90,questions:[],keywords:[],altarStrokes:initialAltarInk(),altar:emptyAltar(),altarCue:{id:'intro',index:0},chapel:emptyChapel(),corridor:emptyCorridor(),ink:emptyInk(),environment:projectInk(emptyInk(),initialEnvironment(),emptyCorridor()),dungeon:initialDungeon(dungeon),events:[],editResult:null,resistance:0,name:'',playableId:'vessel',completed:false,rejectedNode:null,doorOpensAt:null,cue:null,sealFlipped:false,sealAttempted:false,log:[{speaker:'narrator',text:getDialogue(scenario,scenario.startNodeId).text}],visited:[],revision:1});
const unique=(v:unknown,allowed:string[]):v is string[]=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(x=>typeof x==='string'&&allowed.includes(x));
const validName=(name:unknown):name is string=>typeof name==='string'&&[...name.trim()].length>=1&&[...name.trim()].length<=20&&!/[\u0000-\u001f\u007f]/u.test(name);
export function decodePrologue(raw:string):PrologueState {
 const e:unknown=JSON.parse(raw);if(!record(e)||e.version!==1||!['first-act-1','first-act-side-2','first-act-strike-3','first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))||!record(e.state))throw new Error('호환되지 않는 프롤로그 저장입니다.');
 const s=e.state;
 // first-act-altar-8 moved every dungeon room onto a single 1280px screen. Older positions and stroke
 // coordinates are translated (ink) or reset to the room start (position): a known, lossless-for-progress migration.
 const legacyGeometry=e.contentVersion!=='first-act-altar-8';
 if(legacyGeometry&&record(s.ink)&&['first-act-strike-3','first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7'].includes(String(e.contentVersion)))s.ink=migrateLegacyInk(s.ink);
 const inkCurrent=['first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion));
 const bossCurrent=inkCurrent||e.contentVersion==='first-act-altar-6';
 if(inkCurrent&&!legacyGeometry&&!validAltarInk(s.altarStrokes))throw new Error('잘못된 제단 취소선 저장');
 const current=bossCurrent||e.contentVersion==='first-act-chapel-5';
 if(bossCurrent&&(!validAltar(s.altar)||(s.altarCue!==null&&(!record(s.altarCue)||!Object.hasOwn(altarBoss.narration,String(s.altarCue.id))||!Number.isInteger(s.altarCue.index)||Number(s.altarCue.index)<0||Number(s.altarCue.index)>=altarBoss.narration[s.altarCue.id as keyof typeof altarBoss.narration].length))))throw new Error('잘못된 제단 보스 저장');
 if(!current&&record(s.environment))s.environment.chapelPath='light';
 if(current&&!validChapel(s.chapel))throw new Error('잘못된 예배당 저장');
 if(!['story','dungeon','core','village','church'].includes(String(s.phase))||!scenario.nodes.some(n=>n.id===s.nodeId)||![0,90,100].includes(Number(s.guard))||typeof s.guard!=='number')throw new Error('잘못된 진행');
 if(!unique(s.questions,questions.map(q=>q.id))||!unique(s.keywords,keywords.map(k=>k.id))||!unique(s.visited,['church','square','road']))throw new Error('잘못된 기억');
 if(!record(s.environment)||Object.keys(s.environment).length!==Object.keys(STATE_VALUES).length)throw new Error('잘못된 환경');
 for(const [key,values]of Object.entries(STATE_VALUES))if(!values.includes(String(s.environment[key])))throw new Error('잘못된 환경 상태');
 const d=s.dungeon;if(!record(d)||d.id!==dungeon.id||!record(d.position)||!dungeon.rooms.some(r=>r.id===d.roomId&&(legacyGeometry?Number.isFinite((d.position as Point).x)&&Number.isFinite((d.position as Point).y):validPosition(d.position as unknown as Point,r)))||!Number.isInteger(d.stability)||Number(d.stability)<0||Number(d.stability)>3||!Number.isFinite(d.lastHitAt))throw new Error('잘못된 던전');
 if(d.status!=='exploring'||d.outcomeId!==null||!Array.isArray(d.fragments)||d.fragments.length||!Array.isArray(d.inspected)||d.inspected.length||!record(d.puzzles)||Object.keys(d.puzzles).length)throw new Error('잘못된 던전 체크포인트');
 const allowedEvents=['insert_award','insert_demo','chapel_denial','engraving','guard_max','guard_zero','transfer','seal_broken','identity_unsealed','memory_seen','identity_committed','corridor_intro','corridor_hint','corridor_door','corridor_sun','corridor_exit','chapel_intro','chapel_dark','chapel_sun','chapel_stairs','chapel_exit',...rules.flatMap(r=>r.options.map(o=>o.resultId))];
 if(!unique(s.events,allowedEvents)||typeof s.name!=='string'||(s.name!==''&&!validName(s.name))||!['vessel','inquisitor'].includes(String(s.playableId))||typeof s.completed!=='boolean'||![0,1].includes(Number(s.resistance))||typeof s.resistance!=='number'||typeof s.sealFlipped!=='boolean'||typeof s.sealAttempted!=='boolean')throw new Error('잘못된 인물 상태');
 if(s.rejectedNode!==null&&!['reject_a','reject_b'].includes(String(s.rejectedNode)))throw new Error('잘못된 응답');
 if(s.doorOpensAt!==null&&!(typeof s.doorOpensAt==='number'&&Number.isFinite(s.doorOpensAt)&&s.doorOpensAt>0))throw new Error('잘못된 시간');
 if((s.environment.door==='waiting')!==(s.doorOpensAt!==null))throw new Error('문 시간 불일치');
 if(s.cue!==null&&(!record(s.cue)||!Object.hasOwn(narration,String(s.cue.id))||!Number.isInteger(s.cue.index)||Number(s.cue.index)<0||Number(s.cue.index)>=narration[s.cue.id as keyof typeof narration].length))throw new Error('잘못된 연출');
 if(!Array.isArray(s.log)||!s.log.length||!s.log.every(l=>record(l)&&['narrator','player','inquisitor'].includes(String(l.speaker))&&typeof l.text==='string')||!Number.isSafeInteger(s.revision)||Number(s.revision)<1)throw new Error('잘못된 로그');
 if(s.editResult!==null){if(!record(s.editResult)||s.editResult.sessionId!=='first-identity'||![identityEvent.id,altarIdentityEvent.id].includes(String(s.editResult.eventId)))throw new Error('잘못된 편집');const expected=commitDraft(s.editResult.eventId===altarIdentityEvent.id?altarIdentityEvent:identityEvent,s.editResult.selections,'first-identity').result;if(JSON.stringify(expected)!==JSON.stringify(s.editResult)||expected.selections.identity!=='apostle')throw new Error('편집 불일치');}
 if((s.environment.identity==='rewritten')!==(s.editResult!==null)||(s.completed||bossCurrent&&(s.altar as AltarBossState).possessed)!==(s.playableId==='inquisitor')||(s.completed&&(!s.editResult||!validName(s.name)))||(s.phase==='core'&&!['unsealed','placed'].includes(String(s.environment.identity)))||(['dungeon','core'].includes(String(s.phase))&&s.guard!==0)||(['village','church'].includes(String(s.phase))&&!s.completed)||(s.nodeId==='prologue_end'&&(s.phase!=='story'||!s.completed)))throw new Error('인과관계 불일치');
 if(['first-act-strike-3','first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))&&!validInk(s.ink))throw new Error('잘못된 취소선 저장');
 if(['first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))&&(!validCorridor(s.corridor)||(s.ink as InkState).betrayal!==null))throw new Error('잘못된 회랑 저장');
 if(s.runId===undefined)s.runId=LEGACY_RUN_ID;
 if(!validRunId(s.runId))throw new Error('잘못된 공연 번호 저장');
 if(Object.hasOwn(s,'lesson')&&(!validLesson(s.lesson)||s.phase!=='dungeon'||!record(s.dungeon)||s.dungeon.roomId!=='chapel'||s.cue))throw new Error('잘못된 예배당 기억');
 if(Object.hasOwn(s,'tower')&&(!validTower(s.tower)||(s.tower.completed?!!s.lesson:!record(s.lesson)||s.lesson.stage!=='passed')))throw new Error('잘못된 종탑 저장');
 if(s.lastChapel!==undefined&&(!validLastChapel(s.lastChapel)||!s.lastChapel.done&&(s.phase!=='dungeon'||d.roomId!=='chapel'||s.lesson||s.cue)))throw new Error('잘못된 예배당 심층 저장');
 if(s.altarRite!==undefined&&(!validRite(s.altarRite)||d.roomId!=='altar'||
  (s.altarRite.phase!=='returned'&&s.phase!=='dungeon')||
  engravedRite(s.altarRite)!==(s.editResult!==null)||
  ['possessed','returned'].includes(s.altarRite.phase)!==(s.playableId==='inquisitor')))throw new Error('잘못된 제단 각인 저장');
 const decoded=s as unknown as PrologueState;
 if(!decoded.lastChapel&&decoded.tower?.completed&&decoded.phase==='dungeon'&&decoded.dungeon.roomId==='chapel'&&!decoded.cue)decoded.lastChapel=freshLastChapel();
 if(!['first-act-strike-3','first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))){
  decoded.ink=migrateInk(decoded.environment,decoded.dungeon.roomId);
  decoded.environment=projectInk(decoded.ink,decoded.environment,['first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))?decoded.corridor:undefined,current?decoded.chapel:undefined);decoded.doorOpensAt=null;
  if(e.contentVersion==='first-act-1')decoded.dungeon.position={...dungeon.rooms.find(r=>r.id===decoded.dungeon.roomId)!.start};
 }else{
  const projected=projectInk(decoded.ink,decoded.environment,['first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))?decoded.corridor:undefined,current?decoded.chapel:undefined);
  if((current?['wall','bridge','door','punctuation','negation','chapelPath']:['wall','bridge','punctuation','negation']).some(key=>projected[key as keyof EnvironmentState]!==decoded.environment[key as keyof EnvironmentState]))throw new Error('취소선과 환경 상태 불일치');
 }
 if(['first-act-corridor-4','first-act-chapel-5','first-act-altar-6','first-act-altar-7','first-act-altar-8'].includes(String(e.contentVersion))){
  if(!validCorridor(decoded.corridor))throw new Error('잘못된 회랑 저장');
 }else{
  const past=decoded.dungeon.roomId!=='betrayal'||decoded.environment.memory==='seen';
  decoded.corridor={bridgeWord:past||decoded.environment.bridge==='open'&&decoded.environment.wall==='crossed'?'companion':null,doorWord:past?'betrayal':null};
  decoded.ink.betrayal=null;
  if(decoded.guard===0){decoded.keywords=[...new Set([...decoded.keywords,'companion','betrayal'])];decoded.events=[...new Set([...decoded.events,'corridor_intro','corridor_hint'])];}
  decoded.environment=projectInk(decoded.ink,decoded.environment,decoded.corridor);
 }
 if(!current){const past=decoded.dungeon.roomId==='altar'||decoded.completed;decoded.chapel={collected:past,inserted:past};decoded.ink.chapel=null;decoded.environment=projectInk(decoded.ink,decoded.environment,decoded.corridor,decoded.chapel);if(decoded.dungeon.roomId==='chapel')decoded.dungeon.position={...dungeon.rooms.find(r=>r.id===decoded.dungeon.roomId)!.start};if(decoded.cue?.id==='seal')decoded.cue={id:'chapel_intro',index:0};}
 if(!bossCurrent){const done=!!decoded.editResult;decoded.altar=done?{light1Off:true,light2Off:true,reason1:true,reason2:true,torn:true,inserted:true,possessed:true}:emptyAltar();decoded.altarCue=done?null:{id:'intro',index:0};if(done)decoded.playableId='inquisitor';if(!done&&decoded.dungeon.roomId==='altar'){decoded.phase='dungeon';decoded.cue=null;decoded.environment.identity='sealed';decoded.resistance=0;decoded.ink.altar=null;decoded.dungeon.position={...dungeon.rooms.find(r=>r.id===decoded.dungeon.roomId)!.start};}}
 if(bossCurrent&&!decoded.altarRite&&(decoded.altar.possessed!==(decoded.editResult!==null)||decoded.environment.identity!==(decoded.altar.possessed?'rewritten':decoded.altar.inserted?'placed':decoded.altar.torn?'unsealed':'sealed')))throw new Error('제단 정체성 불일치');
 if(!inkCurrent||legacyGeometry)decoded.altarStrokes={light1:decoded.altar.light1Off?altarInkAcross('light1'):altarInkPark('light1'),light2:decoded.altar.light2Off?altarInkAcross('light2'):altarInkPark('light2')};
 if(decoded.altar.light1Off!==altarInkOff('light1',decoded.altarStrokes.light1)||decoded.altar.light2Off!==altarInkOff('light2',decoded.altarStrokes.light2))throw new Error('제단 취소선과 조명 불일치');
 if(legacyGeometry)decoded.dungeon.position={...dungeon.rooms.find(r=>r.id===decoded.dungeon.roomId)!.start};
 decoded.dungeon.position=safeRealmPosition(decoded,decoded.dungeon.position,decoded.dungeon.roomId);
 // The corridor tutorial now lives in the bookmark, including on older saves.
 if(decoded.cue?.id==='corridor_intro'||decoded.cue?.id==='corridor_hint'){
  decoded.events=[...new Set([...decoded.events,decoded.cue.id])];
  decoded.cue=null;
 }
 if(Object.hasOwn(s,'forest')&&(!validForest(s.forest)||s.backstage||
    (s.forest!=='done'&&(decoded.phase!=='dungeon'||decoded.dungeon.roomId!=='betrayal'||decoded.corridor.bridgeWord!=='companion'||decoded.corridor.doorWord||decoded.cue))))throw new Error('잘못된 숲 기억');
 if(Object.hasOwn(s,'backstage')&&(checkpointIndex(s.backstage)<0||decoded.phase!=='dungeon'||
    decoded.nodeId!=='infiltrate'||decoded.dungeon.roomId!=='betrayal'||decoded.cue||
    decoded.events.includes('corridor_intro')||decoded.corridor.bridgeWord||decoded.corridor.doorWord))
    throw new Error('잘못된 무대 뒤편 체크포인트');
 // Older saves may already be beyond the prologue. Keep their separate Chapter 1 save intact.
 // Earlier builds provided 공격 in the tray without recording it as a keyword.
 if(!decoded.keywords.includes('attack')&&(decoded.forest||decoded.dungeon.roomId==='altar'||
  decoded.questions.includes('incident')&&decoded.nodeId!=='answer_incident')){
  decoded.keywords=[...decoded.keywords,'attack'];
 }
 if(decoded.completed&&(decoded.phase==='village'||decoded.phase==='church'||meta[decoded.nodeId].scene==='village')){
  decoded.phase='story';decoded.nodeId='prologue_end';decoded.cue=null;
 }
 return decoded;
}
/** Removing a floor returns the observer to the nearest surviving edge, not a distant spawn. */
export function safeRealmPosition(p:Pick<PrologueState,'ink'|'environment'|'corridor'|'chapel'|'altar'|'altarRite'>,point:Point,roomId:string):Point {
 if(roomId==='altar')return p.altarRite?riteSafe(point,p.altarRite):altarSafe(point,p.altar);
 const env=roomEnvironment(roomId,p.ink,p.environment,p.corridor,p.chapel),safe=safeSidePosition(point,roomId,env);
 if(Math.abs(safe.x-point.x)<1)return safe;
 const choices=surfaces(roomId,env).map(r=>({x:Math.max(r.x+physics.bodyWidth/2+4,Math.min(r.x+r.w-physics.bodyWidth/2-4,point.x)),y:r.y-physics.bodyHeight/2})).sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y));
 for(const candidate of choices){const checked=safeSidePosition(candidate,roomId,env);if(Math.abs(candidate.x-checked.x)<1)return checked;}
 return safe;
}
export function createPrologueStore(storage?:StorageLike) {
 let loaded:PrologueState|null=null,error:string|null=null;
 try{const raw=storage?.getItem(PROLOGUE_SAVE_KEY);if(raw)loaded=decodePrologue(raw);}catch{error='프롤로그 저장을 읽지 못했습니다. 기존 저장은 보존됩니다. 새 공연 시작 시에만 교체됩니다.';}
 return createStore<{
  progress:PrologueState;hasSave:boolean;error:string|null;actionError:string|null;
  start:()=>void;advance:(nodeId:string)=>void;choose:(nodeId:string,choiceId:string)=>void;ask:(id:string)=>void;collect:(id:string)=>void;finishQuestions:()=>void;enter:()=>void;name:(value:string)=>void;
  enterForest:(pos:Point)=>void;
  learn:(action:Word|'start'|'gate'|'pass'|'tower'|'finish')=>void;
  towerEdit:(word:TowerWord,x:number)=>void;
  lastChapelEdit:(word:ChapelWord,p:Point)=>void;
  lastChapelCue:(cue:ChapelCue,p:Point)=>void;
  lastChapelAdvance:()=>void;
  lastChapelCheckpoint:(p:Point)=>void;
  lastChapelInspect:(p:Point)=>void;
  lastChapelExit:(p:Point)=>void;
  towerEvent:(kind:TowerCue|'checkpoint'|'memory'|'hit'|'missed'|'retry',value?:number)=>void;
  forestAct:(slot:number,word:string,pos:Point)=>void;
  acceptInsert:()=>void; finishDemo:()=>void; markLanding:(id:string)=>void; openCurtain:()=>void;
  learnDenial:(position:Point)=>void;
  enterRite:()=>void; riteAct:(action:RiteAction,position:Point)=>void; riteHit:(position:Point,frame:RiteFrame,now:number)=>void;
  altarEditInk:(id:AltarLightId,stroke:InkStroke,position:Point)=>string|null;
  altarAct:(id:AltarAction,position:Point,remove?:boolean)=>string|null;altarNext:()=>void;altarHit:(position:Point,elapsed:number,now:number)=>void;
  editCorridor:(slot:CorridorSlot,word:string|null,position:Point)=>string|null;
  editStroke:(roomId:string,stroke:InkStroke|null,position:Point)=>string|null;
  touch:(id:string,word:string|null,remove:boolean,p:Point)=>string|null;fall:()=>void;checkpoint:(p:Point)=>void;travel:(id:string,p:Point)=>void;inspect:(id:string,p:Point)=>boolean;commitRule:(id:string,option:string)=>void;settle:()=>void;hit:(id:string,p:Point,now:number)=>void;retry:()=>void;
  beginResistance:(keyword:string)=>void;beginSeal:()=>void;flip:()=>void;help:()=>void;cueNext:()=>void;core:()=>void;confirmCore:(draft:EditDraft)=>void;cancelCore:()=>void;visit:(id:string)=>void;church:()=>void;village:()=>void;retrySave:()=>void;
 }>()((set,get)=>{
  const persist=(p:PrologueState)=>{let error:string|null=null;try{storage?.setItem(PROLOGUE_SAVE_KEY,JSON.stringify({version:1,contentVersion:'first-act-altar-8',state:p}));}catch{error='자동 저장에 실패했습니다. 새로고침 전에 저장을 재시도하세요.';}set({progress:p,hasSave:true,error,actionError:null});};
  const change=(p:PrologueState)=>persist({...p,revision:get().progress.revision+1});
  const move=(p:PrologueState,id:string)=>{
   const m=meta[id],n=getDialogue(scenario,id),next={...p,phase:'story' as PrologueState['phase'],nodeId:id,cue:null,log:[...p.log,{speaker:n.speaker,text:n.text}]};
   if(m.event==='guard_max'){next.guard=100;next.rejectedNode=id;}
   if(m.event==='guard_zero')next.guard=0;
   if(m.event==='transfer'){next.playableId='inquisitor';next.completed=true;}
   if(m.event&&!next.events.includes(m.event))next.events=[...next.events,m.event];
   if(m.mode==='village')next.phase='village';
   return next;
  };
  function enterChapel(p:PrologueState):PrologueState{
   const chapelRoom=dungeon.rooms.find(room=>room.id==='chapel')!;
   return {
    ...p,
    dungeon:{...p.dungeon,roomId:'chapel',position:{...chapelRoom.start}},
    environment:{...p.environment,memory:'seen'},
    cue:p.events.includes('chapel_intro')?null:{id:'chapel_intro',index:0}
   };
  }
  const near=(id:string,point:Point)=>{const p=get().progress,r=dungeon.rooms.find(r=>r.id===p.dungeon.roomId)!;const source=r.objects.find(o=>o.id===id),o=source?stageObject(source,p.environment):null;return (!p.forest||p.forest==='done')&&!p.backstage&&['dungeon','core'].includes(p.phase)&&!p.cue&&p.dungeon.stability>0&&validPosition(point,r)&&o&&Math.hypot(point.x-o.x,point.y-o.y)<=dungeon.rules.interactionRadius+8?o:null;};
  const event=(events:string[],id:string)=>events.includes(id)?events:[...events,id];
  return {progress:loaded??initial(),hasSave:!!loaded,error,actionError:null,
   start:()=>persist(initial()),
   advance:id=>{const p=get().progress;if(p.phase!=='story'||p.nodeId!==id||!['dialogue','rewrite','transfer'].includes(meta[id].mode))return;const next=getNextNode(scenario,id);if(next){const gained=(meta[id].segments??[]).flatMap(s=>s.keywordId?[s.keywordId]:[]);change(move({...p,keywords:[...new Set([...p.keywords,...gained])]},next));}},
   choose:(id,choiceId)=>{const p=get().progress;if(p.phase!=='story'||p.nodeId!==id)return;const n=getDialogue(scenario,id),c=n.choices?.find(c=>c.id===choiceId);if(c)change(move({...p,log:[...p.log,{speaker:'player',text:c.text}]},c.next));},
   ask:id=>{const p=get().progress,q=questions.find(q=>q.id===id);if(p.phase!=='story'||p.nodeId!=='questions'||!q)return;change(move({...p,questions:p.questions.includes(id)?p.questions:[...p.questions,id],log:[...p.log,{speaker:'player',text:q.text}]},q.nodeId));},
   collect:id=>{const p=get().progress;if(p.phase!=='story'||!meta[p.nodeId].segments?.some(s=>s.keywordId===id)||p.keywords.includes(id))return;change({...p,keywords:[...p.keywords,id]});},
   finishQuestions:()=>{const p=get().progress;if(p.phase==='story'&&p.nodeId==='questions'&&questions.every(q=>p.questions.includes(q.id)))change(move(p,'infiltrate'));},
   enter:()=>{const p=get().progress;if(p.phase!=='story'||p.nodeId!=='infiltrate'||p.guard!==0)return;change({...p,phase:'dungeon',backstage:firstStop,cue:null});},
   enterForest:pos=>{
    const p=get().progress;
    if(p.phase==='dungeon'&&!p.backstage&&!p.cue&&!p.forest&&p.dungeon.roomId==='betrayal'&&p.corridor.bridgeWord==='companion'&&!p.corridor.doorWord&&!p.events.includes('corridor_door')&&pos.x>=915&&pos.x<=1218&&Math.abs(pos.y-396)<5)
      change({...p,forest:'call',dungeon:{...p.dungeon,position:pos}});
   },
   learn:action=>{
    const p=get().progress;
    if(p.phase!=='dungeon'||p.dungeon.roomId!=='chapel')return;
    if(action==='start'){
     if(p.cue?.id!=='chapel_intro')return;
     change({...p,cue:null,lesson:firstLesson,events:event(event(p.events,'chapel_intro'),'chapel_denial')});
     return;
    }
    const lesson=p.lesson;
    if(!lesson)return;
    if(action==='finish'){
     if(lesson.stage==='passed'&&p.tower?.memory===memoryLength)change({...p,lesson:undefined,tower:{...p.tower,completed:true},lastChapel:freshLastChapel()});
    }else if(action==='tower'){
     if(lesson.stage==='passed'&&!p.tower)change({...p,tower:newTower()});
    }else if(action==='gate'){
     if(lesson.stage==='sun'&&lesson.erased.includes('sun'))change({...p,lesson:{stage:'gate',erased:[],shortcut:false}});
    }else if(action==='pass'){
     if(lesson.stage==='gate'&&gateFree(lesson))change({...p,lesson:{...lesson,stage:'passed'}});
    }else change({...p,lesson:editLesson(lesson,action)});
   },
   towerEdit:(word,x)=>{
    const p=get().progress;
    if(!p.tower||p.tower.completed||p.dungeon.stability===0||!Number.isFinite(x)||p.tower.memory>=0&&p.tower.memory<memoryLength)return;
    const tower=editTower(p.tower,word,x);
    if(tower!==p.tower)change({...p,tower});
   },
   towerEvent:(kind,value)=>{
    const p=get().progress,tower=p.tower;
    if(!tower||tower.completed)return;
    if(kind==='retry'){
     if(p.dungeon.stability===0)change({...p,dungeon:{...p.dungeon,stability:3,lastHitAt:Date.now()}});
    }else if(p.dungeon.stability>0){
     if(kind==='hit')change({...p,dungeon:{...p.dungeon,stability:p.dungeon.stability-1,lastHitAt:Date.now()}});
     else if(kind==='missed'){if(tower.avoided)change({...p,tower:{...tower,avoided:false}});}
     else if(kind==='checkpoint'){
      if((value===1||value===2)&&value>tower.checkpoint)change({...p,tower:{...tower,checkpoint:value}});
     }else if(kind==='memory'){if(tower.checkpoint===2&&tower.memory<memoryLength)change({...p,tower:{...tower,memory:tower.memory+1}});}
     else if(!tower.seen.includes(kind))change({...p,tower:{...tower,seen:[...tower.seen,kind]}});
    }
   },
   lastChapelEdit:(id,point)=>{
    const p=get().progress,room=p.lastChapel;
    if(!room||room.done||room.dialogue.length||!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
    const next=toggleChapel(room,id,point);
    if(next===room)return;
    change({...p,lastChapel:{...next,...safeChapelPoint(next,point,paperStairs.length)}});
   },
   lastChapelCheckpoint:point=>{
    const p=get().progress,room=p.lastChapel;
    if(!room||room.done)return;
    const safe=safeChapelPoint(room,point,paperStairs.length);
    if(Math.hypot(room.x-safe.x,room.y-safe.y)<14)return;
    change({...p,lastChapel:{...room,...safe}});
   },
   lastChapelCue:(id,point)=>{
    const p=get().progress,room=p.lastChapel;
    if(!room||room.done||room.seen.includes(id))return;
    if(id==='beneath'&&(point.y<650||!chapelRealm(room).hole)||id==='darkness'&&(!room.enteredCrypt||!chapelRealm(room).dark)||
     id==='hand'&&(!chapelRealm(room).stairs||point.x<DOOR.x-200||point.y>DOOR.y+42))return;
    if(!['arrival','beneath','darkness','hand'].includes(id))return;
    const safe=safeChapelPoint(room,point,paperStairs.length);
    change({...p,lastChapel:queueChapel({...room,...safe,
     enteredCrypt:room.enteredCrypt||id==='beneath',ascentSeen:room.ascentSeen||id==='hand'},id)});
   },
   lastChapelAdvance:()=>{
    const p=get().progress,room=p.lastChapel;
    if(room&&!room.done&&room.dialogue.length)change({...p,lastChapel:advanceChapel(room)});
   },
   lastChapelInspect:point=>{
    const p=get().progress,room=p.lastChapel;
    if(!room||room.done||room.inspected||room.dialogue.length||!nearChapelMemory(room,point))return;
    change({...p,keywords:event(p.keywords,'darkness'),lastChapel:{...room,...safeChapelPoint(room,point,paperStairs.length),inspected:true}});
   },
   lastChapelExit:point=>{
    const p=get().progress,room=p.lastChapel;
    if(!room||room.done||room.dialogue.length||!nearChapelDoor(room,point,paperStairs.length))return;
    const altarRoom=dungeon.rooms.find(room=>room.id==='altar')!;
    change({...p,lastChapel:{...room,done:true},cue:null,
     events:event(p.events,'chapel_exit'),environment:{...p.environment,seal:'broken'},
     dungeon:{...p.dungeon,roomId:'altar',position:{...altarRoom.start}}});
   },
   forestAct:(slot,word,pos)=>{
    const p=get().progress;if(!p.forest||p.forest==='done')return;
    const forest=nextForest(p.forest,slot,word,pos.x,pos.y);
    if(forest===p.forest)return;
    if(forest==='done'){
     const corridor:CorridorState={...p.corridor,doorWord:'betrayal'};
     change(enterChapel({
      ...p,forest,corridor,
      environment:projectInk(p.ink,p.environment,corridor,p.chapel),
      events:event(event(p.events,'corridor_door'),'corridor_exit')
     }));
     return;
    }
    change({...p,forest,keywords:forest==='pair'?[...new Set([...p.keywords,'merit'])]:p.keywords});
   },
   acceptInsert:()=>{const p=get().progress;if(!p.backstage&&p.phase==='dungeon'&&p.dungeon.roomId==='betrayal'&&!p.events.includes('insert_award'))change({...p,events:event(p.events,'insert_award')});},
   finishDemo:()=>{const p=get().progress;if(!p.backstage&&p.phase==='dungeon'&&p.dungeon.roomId==='betrayal'&&!p.events.includes('insert_demo'))change({...p,events:event(p.events,'insert_demo')});},
   markLanding:id=>{
    const p=get().progress;
    if(p.backstage&&checkpointIndex(id)===checkpointIndex(p.backstage)+1)change({...p,backstage:id});
   },
   openCurtain:()=>{
    const {backstage,...p}=get().progress;
    if(backstage===lastStop)change({...p,events:event(p.events,'corridor_intro')});
   },
   name:value=>{const p=get().progress;if(p.phase!=='story'||meta[p.nodeId].mode!=='name')return;if(!validName(value)){set({actionError:'이름은 공백을 제외하고 1~20자로 입력해 주세요.'});return;}change(move({...p,name:value.trim()},getDialogue(scenario,p.nodeId).next!));},
   fall:()=>{const p=get().progress;if((p.forest&&p.forest!=='done')||p.backstage||!['dungeon','core'].includes(p.phase)||p.cue)return;const room=dungeon.rooms.find(r=>r.id===p.dungeon.roomId)!;const light=p.dungeon.roomId==='betrayal'&&p.corridor.bridgeWord==='sun';
    change({...p,...(light?{corridor:{...p.corridor,bridgeWord:null},cue:{id:'corridor_sun' as const,index:0}}:{}),dungeon:{...p.dungeon,position:safeRealmPosition(p,room.start,room.id)}});},
   learnDenial:position=>{
    const p=get().progress;
    if(p.phase!=='dungeon'||p.dungeon.roomId!=='chapel'||p.cue||!p.dungeon.stability||knowsDenial(p)||!atLightGate(position))return;
    change({...p,cue:{id:'chapel_denial',index:0},dungeon:{...p.dungeon,position:safeRealmPosition(p,position,'chapel')}});
   },
   enterRite:()=>{
    const p=get().progress;
    if(p.altarRite||p.dungeon.roomId!=='altar'||p.phase!=='dungeon'||p.cue)return;
    const altarRite=migrateRite(p.altar);
    const position=p.altar.reason1||p.altar.possessed?riteSafe(p.dungeon.position,altarRite):riteSafe({x:240,y:528},altarRite);
    // These are recollections the observer has already crossed. Ready them for older saves as well.
    const held=['merit','darkness','apostle','attack'].reduce(event,p.keywords);
    change({...p,keywords:held,altarCue:null,altarRite,dungeon:{...p.dungeon,position}});
   },
   riteAct:(action,position)=>{
    const p=get().progress,r=p.altarRite;
    if(!r||p.phase!=='dungeon'||p.dungeon.roomId!=='altar'||p.cue||p.dungeon.stability===0)return;
    if(action.type==='insert'&&action.word!==null&&!p.keywords.includes(action.word))return;
    const altarRite=riteChange(r,action,position);
    if(altarRite===r)return;
    const next={...p,altarRite};
    if(action.type==='collapse')next.events=event(p.events,'engraving');
    if(action.type==='stamp'){
     next.editResult=commitDraft(altarIdentityEvent,{identity:'apostle'},'first-identity').result;
     next.environment={...p.environment,identity:'rewritten'};
     next.events=event(p.events,'identity_committed');
    }
    if(action.type==='handoff'){
     next.altar={...p.altar,reason1:true,reason2:true,torn:true,inserted:true,possessed:true};
     next.playableId='inquisitor';
    }
    if(action.type==='exit'){change(move(next,'return_awake'));return;}
    change(next);
   },
   riteHit:(position,frame,now)=>{
    const p=get().progress,r=p.altarRite;
    if(!r||p.phase!=='dungeon'||p.dungeon.roomId!=='altar'||p.cue||r.phase!=='fight'||r.cue||
     p.dungeon.stability===0||!Number.isFinite(now)||now-p.dungeon.lastHitAt<1000||!riteDamage(frame,position))return;
    const attacks=riteAttacks(r);
    if(frame.column?!attacks.burn:!attacks.slam)return;
    change({...p,dungeon:{...p.dungeon,stability:p.dungeon.stability-1,lastHitAt:now}});
   },
   altarEditInk:(id,stroke,position)=>{
    const p=get().progress;if(p.phase!=='dungeon'||p.dungeon.roomId!=='altar'||p.altarRite||p.cue||p.altarCue||p.dungeon.stability===0)return null;
    if(!['light1','light2'].includes(id)||!altarNear(id,position,p.altar))return altarBoss.ui.tooFar;
    if(p.altar.possessed)return altarBoss.ui.locked;if(p.altar.torn)return altarBoss.ui.restoreBelief;if(id==='light2'&&!p.altar.reason1)return altarBoss.ui.firstReason;
    if(!validAltarStroke(stroke,id))return altarBoss.ui.inkInvalid;
    if(JSON.stringify(p.altarStrokes[id])===JSON.stringify(stroke))return null;
    const altar={...p.altar,[id==='light1'?'light1Off':'light2Off']:altarInkOff(id,stroke)};
    change({...p,altar,altarStrokes:{...p.altarStrokes,[id]:structuredClone(stroke)},dungeon:{...p.dungeon,position:altarSafe(position,altar)}});return null;
   },
   altarAct:(id,position,remove=false)=>{
    const p=get().progress;if(p.phase!=='dungeon'||p.dungeon.roomId!=='altar'||p.altarRite||p.cue||p.altarCue||p.dungeon.stability===0)return null;
    if(!altarNear(id,position,p.altar))return altarBoss.ui.tooFar;
    if(id==='light1'||id==='light2')return altarBoss.ui.inkHint;
    if(id==='exit'){if(!p.altar.possessed)return p.altar.inserted?altarBoss.ui.takeHand:altarBoss.ui.needIdentity;change(move(p,'return_0'));return null;}
    const result=changeAltar(p.altar,id,remove);if(result.message)return result.message;
    if(JSON.stringify(p.altar)===JSON.stringify(result.state)&&!result.cue)return null;
    const next={...p,altar:result.state,altarCue:result.cue?{id:result.cue,index:0}:null,environment:{...p.environment,identity:result.state.possessed?'rewritten':result.state.inserted?'placed':result.state.torn?'unsealed':'sealed'},dungeon:{...p.dungeon,position:altarSafe(position,result.state)}};
    if(!p.altar.torn&&result.state.torn)next.events=event(p.events,'engraving');
    if(!p.altar.possessed&&result.state.possessed){next.editResult=commitDraft(altarIdentityEvent,{identity:'apostle'},'first-identity').result;next.playableId='inquisitor';next.events=event(p.events,'identity_committed');}
    change(next);return null;
   },
   altarNext:()=>{const p=get().progress,c=p.altarCue;if(p.phase!=='dungeon'||p.dungeon.roomId!=='altar'||!c)return;change({...p,altarCue:c.index+1<altarBoss.narration[c.id].length?{...c,index:c.index+1}:null});},
   altarHit:(position,elapsed,now)=>{const p=get().progress;if(p.phase!=='dungeon'||p.dungeon.roomId!=='altar'||p.altarRite||p.cue||p.altarCue||p.dungeon.stability===0||!Number.isFinite(now)||!Number.isFinite(elapsed)||elapsed<0||now-p.dungeon.lastHitAt<1000||!altarDamage(p.altar,position,elapsed))return;change({...p,dungeon:{...p.dungeon,stability:Math.max(0,p.dungeon.stability-1),lastHitAt:now}});},
   editCorridor:(slot,word,position)=>{
    const p=get().progress,id=slot==='bridge'?'trust_bridge':'betrayal_door';
    const reachBack=word===null&&slot==='bridge'&&(!!near('betrayal_memory',position)||!!near('betrayal_door',position));
    if(!['bridge','door'].includes(slot)||p.dungeon.roomId!=='betrayal'||!near(id,position)&&!reachBack)return corridor.ui.near;
    if(word!==null&&!p.keywords.includes(word))return corridor.ui.missing;
    const key=slot==='bridge'?'bridgeWord':'doorWord',expected=slot==='bridge'?'companion':'betrayal';
    if(word===p.corridor[key])return corridor.ui.already;
    if(word!==null&&word!==expected&&!(slot==='bridge'&&word==='sun')){
     return corridor.ui.wrong;
    }
    const updated:CorridorState=slot==='bridge'?{...p.corridor,bridgeWord:word==='companion'||word==='sun'?word:null}:{...p.corridor,doorWord:word==='betrayal'?'betrayal':null};
    const next={...p,corridor:updated,environment:projectInk(p.ink,p.environment,updated,p.chapel)};
    if(slot==='door'&&word==='betrayal'&&!p.events.includes('corridor_door')){next.cue={id:'corridor_door',index:0};}
    const safe=safeRealmPosition(next,position,'betrayal');next.dungeon={...p.dungeon,position:safe};change(next);
    if(Math.abs(safe.x-position.x)>10)return corridor.ui.safe;
    if(word==='sun')return null;
    return slot==='bridge'?word===null?corridor.ui.removeBridge:corridor.ui.bridge:word===null?corridor.ui.removeDoor:corridor.ui.door;
   },
   editStroke:(roomId,stroke,position)=>{
    const p=get().progress;
    if(roomId==='altar'||roomId==='betrayal'||!['dungeon','core'].includes(p.phase)||p.cue||p.dungeon.stability===0||roomId!==p.dungeon.roomId||!canReachInk(roomId,position))return inkUI.near;
    if(roomId==='chapel'&&p.chapel.inserted&&stroke===null)return chapel.ui.restore;
    if(stroke!==null&&!validStroke(stroke,roomId))return inkUI.invalid;
    if(JSON.stringify(p.ink[roomId as InkRoom])===JSON.stringify(stroke))return inkUI.same;
    const ink={...p.ink,[roomId]:stroke?{a:{...stroke.a},b:{...stroke.b}}:null},environment=projectInk(ink,p.environment,p.corridor,p.chapel);
    const next={...p,ink,environment,doorOpensAt:null};
    if(roomId==='chapel'){
     const realm=readRealm(roomId,stroke,'sealed',p.chapel);
     if(realm.canceled.includes('c_sun'))next.cue={id:'chapel_sun',index:0};
     else if(!realm.lightOn&&!p.events.includes('chapel_dark'))next.cue={id:'chapel_dark',index:0};
     else if(environment.chapelPath==='stairs'&&!p.events.includes('chapel_stairs'))next.cue={id:'chapel_stairs',index:0};
    }
    if(roomId==='altar'&&p.environment.identity!=='rewritten'){
     const mind=readRealm(roomId,stroke);
     if(!mind.faithIntact&&mind.selfPresent){
      if(p.events.includes('identity_unsealed')){next.phase='core';environment.identity='placed';}
      else{next.phase='dungeon';environment.identity='resisting';next.resistance=1;next.cue={id:'resistance',index:0};}
     }else if(['placed','unsealed','resisting'].includes(p.environment.identity)){environment.identity='unsealed';next.phase='core';next.resistance=0;}
    }
    const safe=safeRealmPosition(next,position,roomId);next.dungeon={...p.dungeon,position:safe};
    change(next);
    if(Math.abs(safe.x-position.x)>10)return inkUI.safe;
    return stroke===null?inkUI.reset:roomId==='altar'&&environment.identity==='placed'?inkUI.ready:inkUI.saved;
   },
   touch:(id,word,remove,position)=>{
    const p=get().progress;
    if(p.dungeon.roomId==='altar')return null;
    if(p.dungeon.roomId==='betrayal'&&remove&&id==='trust_bridge')return get().editCorridor('bridge',null,position);
    const o=near(id,position);if(!o)return null;
    if(p.dungeon.roomId==='betrayal'&&['trust_bridge','betrayal_door'].includes(id)){
     if(!remove&&word===null&&!p.events.includes('corridor_hint')&&id==='trust_bridge'){change({...p,events:event(p.events,'corridor_hint')});return corridor.ui.missing;}
     return get().editCorridor(id==='trust_bridge'?'bridge':'door',remove?null:word,position);
    }
    if(p.dungeon.roomId==='chapel'){
     const realm=readRealm('chapel',p.ink.chapel,'sealed',p.chapel);
     if(id==='chapel_memory'){
      if(realm.lightOn)return chapel.ui.needDark;
      if(p.chapel.collected)return chapel.ui.collect;
      change({...p,chapel:{...p.chapel,collected:true},dungeon:{...p.dungeon,position}});return chapel.ui.collect;
     }
     if(id==='chapel_slot'){
      if(remove){if(!p.chapel.inserted)return chapel.ui.remove;const c={...p.chapel,inserted:false},next={...p,chapel:c,environment:projectInk(p.ink,p.environment,p.corridor,c)};change({...next,dungeon:{...p.dungeon,position:safeRealmPosition(next,position,'chapel')}});return chapel.ui.remove;}
      if(!p.chapel.collected)return chapel.ui.needWord;
      if(realm.lightOn)return chapel.ui.needStrike;
      if(p.chapel.inserted)return chapel.ui.insert;
      const c={...p.chapel,inserted:true},environment=projectInk(p.ink,p.environment,p.corridor,c),next={...p,chapel:c,environment,cue:environment.chapelPath!=='stairs'||p.events.includes('chapel_stairs')?null:{id:'chapel_stairs' as const,index:0}};
      change({...next,dungeon:{...p.dungeon,position:safeRealmPosition(next,position,'chapel')}});return environment.chapelPath==='stairs'?chapel.ui.insert:chapel.ui.missingPath;
     }
    }
    if(remove)return null;
    if(slots.some(slot=>slot.objectId===id)||id==='identity_belief')return inkUI.hint;
    if(o.kind==='door'){get().travel(id,position);return null;}
    if(!get().inspect(id,position))return get().actionError;
    if(id==='keyword_cache')return inkUI.memory;
    if(id==='altar_seal'){
     if(p.environment.seal==='broken')return o.text;
     if(!readRealm('chapel',p.ink.chapel).bridgeSolid)return inkUI.finalNeed;
     change({...get().progress,sealAttempted:true,cue:{id:'seal',index:0}});return null;
    }
    if(id==='final_threshold'){
     if(p.environment.identity!=='placed')return inkUI.finalNeed;
     change({...get().progress,phase:'core'});get().confirmCore({identity:'apostle'});return null;
    }
    return o.text;
   },
   checkpoint:position=>{const p=get().progress;if((p.forest&&p.forest!=='done')||p.backstage||!['dungeon','core'].includes(p.phase))return;const safe=safeRealmPosition(p,position,p.dungeon.roomId);if(Math.hypot(safe.x-p.dungeon.position.x,safe.y-p.dungeon.position.y)<1)return;change({...p,dungeon:{...p.dungeon,position:safe}});},
   travel:(id,position)=>{const p=get().progress,o=near(id,position);if(!o||o.kind!=='door')return;if(id==='to_chapel'){if(!p.corridor.doorWord){set({actionError:!p.corridor.bridgeWord?corridor.ui.needBridge:corridor.ui.needDoor});return;}change({...p,cue:{id:'corridor_exit',index:0}});return;}if(id==='to_altar'){if(p.environment.chapelPath!=='stairs'){set({actionError:chapel.ui.blocked});return;}change({...p,cue:{id:'chapel_exit',index:0}});return;}if(!exitAvailable(id,p.environment)){set({actionError:id==='to_chapel'?'다리를 펼치고 건너편 인형의 기억을 확인하세요.':'봉인 뒤의 무대를 먼저 펼치세요.'});return;}change({...p,phase:'dungeon',dungeon:{...p.dungeon,roomId:o.targetRoom!,position:safeRealmPosition(p,o.spawn!,o.targetRoom!)}});},
   inspect:(id,position)=>{const p=get().progress,o=near(id,position);if(!o)return false;
    if(id==='altar_seal'&&(p.environment.negation!=='detached'||p.environment.door!=='open')){set({actionError:'빛이 지탱하는 길을 유지하며 문을 통과해 오세요.'});return false;}
    if(id==='keyword_cache')return true;
    if(id==='betrayal_memory'){if(p.corridor.bridgeWord!=='companion')return false;change({...p,dungeon:{...p.dungeon,position},environment:{...p.environment,memory:'seen'}});return true;}
    change({...p,dungeon:{...p.dungeon,position}});return true;
   },
   commitRule:(id,optionId)=>{const p=get().progress;if(p.dungeon.roomId==='altar')return;const r=rules.find(r=>r.id===id);if(!r||!near(r.objectId,p.dungeon.position))return;
    try{const environment=applyRule(p.environment,r,optionId,p.keywords),option=r.options.find(o=>o.id===optionId)!;if(environment[r.stateKey]===p.environment[r.stateKey])return;
     const position=safeSidePosition(p.dungeon.position,p.dungeon.roomId,environment);
     change({...p,environment,events:event(p.events,option.resultId),doorOpensAt:r.stateKey==='door'?(option.value==='waiting'?Date.now()+(option.delayMs??4000):null):p.doorOpensAt,dungeon:{...p.dungeon,position}});
    }catch(e){set({actionError:e instanceof Error?e.message:'편집 실패'});}
   },
   settle:()=>{const p=get().progress;if(p.environment.door==='waiting'&&p.doorOpensAt!==null&&Date.now()>=p.doorOpensAt)change({...p,environment:{...p.environment,door:'open'},doorOpensAt:null});},
   hit:(id,position,now)=>{const p=get().progress,r=dungeon.rooms.find(r=>r.id===p.dungeon.roomId)!;if((p.forest&&p.forest!=='done')||p.backstage||p.phase!=='dungeon'||p.cue||p.dungeon.stability===0||!Number.isFinite(now)||now-p.dungeon.lastHitAt<1000||!(r.enemies.some(e=>e.id===id)||id==='resistance_enemy')||(id==='refusal_charger'&&p.environment.punctuation==='question'))return;change({...p,dungeon:{...p.dungeon,position:safePosition(position,r),stability:Math.max(0,p.dungeon.stability-1),lastHitAt:now}});},
   retry:()=>{const p=get().progress;if(p.phase!=='dungeon'||p.dungeon.stability!==0)return;const room=dungeon.rooms.find(r=>r.id===p.dungeon.roomId)!;change({...p,dungeon:{...p.dungeon,position:safeRealmPosition(p,room.start,room.id),stability:3,lastHitAt:Date.now()}});},
   beginResistance:keyword=>{const p=get().progress;if(p.dungeon.roomId==='altar')return;if(!near('identity_belief',p.dungeon.position)||!p.keywords.includes(keyword)||!['sun','apostle','betrayal'].includes(keyword)||p.environment.identity!=='sealed')return;if(p.environment.order!=='swapped'){set({actionError:inkUI.finalNeed});return;}change({...p,environment:{...p.environment,identity:'resisting'},resistance:1,cue:{id:'resistance',index:0}});},
   beginSeal:()=>{const p=get().progress;if(!near('altar_seal',p.dungeon.position)||p.environment.negation!=='detached'||p.environment.door!=='open')return;change({...p,sealAttempted:true});},
   flip:()=>{const p=get().progress;if(p.phase==='dungeon'&&p.sealAttempted&&p.dungeon.roomId==='chapel')change({...p,sealFlipped:!p.sealFlipped});},
   help:()=>{const p=get().progress;if(p.phase!=='dungeon')return;if(p.dungeon.roomId==='chapel'&&p.sealAttempted&&p.environment.seal==='locked')change({...p,cue:{id:'seal',index:0}});else if(p.environment.identity==='resisting')change({...p,cue:{id:'resistance',index:0}});},
   cueNext:()=>{const p=get().progress,c=p.cue;if(!c||p.phase!=='dungeon')return;if(c.index<narration[c.id].length-1){change({...p,cue:{...c,index:c.index+1}});return;}
    if(c.id.startsWith('chapel_')){
     const next:PrologueState={...p,cue:null,events:event(p.events,c.id)};
     if(c.id==='chapel_sun'){next.ink={...p.ink,chapel:structuredClone(strikeRoom('chapel').park)};next.environment=projectInk(next.ink,p.environment,p.corridor,p.chapel);next.dungeon={...p.dungeon,position:safeRealmPosition(next,p.dungeon.position,'chapel')};}
     if(c.id==='chapel_exit'){next.environment={...p.environment,seal:'broken'};next.dungeon={...p.dungeon,roomId:'altar',position:{...dungeon.rooms.find(r=>r.id==='altar')!.start}};}
     change(next);return;
    }
    if(c.id.startsWith('corridor_')){
     const next:PrologueState={...p,cue:null,events:event(p.events,c.id)};
     change(c.id==='corridor_exit'?enterChapel(next):next);
     return;
    }
    if(c.id==='memory')change({...p,cue:null,environment:{...p.environment,memory:'seen'},events:event(p.events,'memory_seen')});
    if(c.id==='seal')change({...p,cue:null,environment:{...p.environment,seal:'broken'},sealFlipped:false,events:event(p.events,'seal_broken')});
    if(c.id==='resistance')change({...p,cue:null,phase:'core',environment:{...p.environment,identity:readRealm('altar',p.ink.altar).selfPresent&&!readRealm('altar',p.ink.altar).faithIntact?'placed':'unsealed'},resistance:0,events:event(p.events,'identity_unsealed')});
   },
   core:()=>{const p=get().progress;if(p.dungeon.roomId==='altar')return;if(near('identity_belief',p.dungeon.position)&&['unsealed','placed'].includes(p.environment.identity))change({...p,phase:'core'});},
   confirmCore:draft=>{const p=get().progress;if(p.dungeon.roomId==='altar')return;if(p.phase!=='core'||p.editResult)return;const mind=readRealm('altar',p.ink.altar);if(p.environment.identity!=='placed'||mind.faithIntact||!mind.selfPresent){set({actionError:inkUI.finalNeed});return;}try{const {result}=commitDraft(identityEvent,draft,'first-identity');if(draft.identity!=='apostle'){set({actionError:'공연은 아직 끝나지 않았습니다. 가려진 이름의 사도를 선택하세요.'});return;}change(move({...p,editResult:result,environment:{...p.environment,identity:'rewritten'},events:event(p.events,'identity_committed')},'return_0'));}catch{set({actionError:'허용되지 않은 사고 편집입니다.'});}},
   cancelCore:()=>{const p=get().progress;if(p.phase==='core')change({...p,phase:'dungeon'});},
   visit:id=>{const p=get().progress;if(p.phase==='village'&&['church','square','road'].includes(id)&&!p.visited.includes(id))change({...p,visited:[...p.visited,id]});},
   church:()=>{const p=get().progress;if(p.phase==='village'&&p.completed)change({...p,phase:'church'});},
   village:()=>{const p=get().progress;if(p.phase==='church')change({...p,phase:'village'});},
   retrySave:()=>{if(get().hasSave)persist(get().progress);},
  };
 });
}
export type PrologueStore=ReturnType<typeof createPrologueStore>;
