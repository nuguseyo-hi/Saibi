import strikeData from '../src/content/prologue/strikes.json' with {type:'json'};
import {altarInkAcross,altarInkPark} from '../src/prologue/altarInk.ts';
import {createPrologueStore} from '../src/prologue/store.ts';
import {altarBoss,altarReleased} from '../src/prologue/altarBoss.ts';
import type {AltarAction} from '../src/prologue/altarBoss.ts';
import {questions,dungeon} from '../src/prologue/content.ts';
import {strokeAcross,strikeRoom} from '../src/prologue/strikes.ts';
export type Store=ReturnType<typeof createPrologueStore>;
export function finishBossCue(s:Store){for(let i=0;i<6&&s.getState().progress.altarCue;i++)s.getState().altarNext();}
export function bossAct(s:Store,id:AltarAction,remove=false){const o=altarBoss.objects.find(o=>o.id===id)!;const point={x:o.x,y:id==='belief'&&!altarReleased(s.getState().progress.altar)?altarBoss.floorY-44:o.y};if(id==='light1'||id==='light2'){const off=s.getState().progress.altar[id==='light1'?'light1Off':'light2Off'];return s.getState().altarEditInk(id,remove||off?altarInkPark(id):altarInkAcross(id),point);}return s.getState().altarAct(id,point,remove);}
export function solveBoss(s:Store){finishBossCue(s);for(const id of ['light1','reason1','light2','reason2','belief','identity'] as const){bossAct(s,id);finishBossCue(s);}}
export function enterBoss(s:Store){
 s.getState().start();const advance=(id:string)=>{for(let i=0;i<80&&s.getState().progress.nodeId!==id;i++)s.getState().advance(s.getState().progress.nodeId);};const cue=()=>{for(let i=0;i<10&&s.getState().progress.cue;i++)s.getState().cueNext();};
 advance('rescue');s.getState().choose('rescue','yes');advance('threat');s.getState().choose('threat','called');advance('questions');for(const q of questions){s.getState().ask(q.id);s.getState().advance(q.nodeId);}s.getState().finishQuestions();s.getState().enter();
 for(const id of ['aisle','ledger','landing','curtain'])s.getState().markLanding(id);
 s.getState().openCurtain();cue();
 const object=(id:string)=>dungeon.rooms.find(r=>r.id===s.getState().progress.dungeon.roomId)!.objects.find(o=>o.id===id)!;
 s.getState().editCorridor('bridge','companion',object('trust_bridge'));s.getState().editCorridor('door','betrayal',object('betrayal_door'));cue();s.getState().travel('to_chapel',object('to_chapel'));cue();
 s.getState().editStroke('chapel',strokeAcross('chapel','c_light1'),strikeRoom('chapel').anchor);cue();for(const id of ['chapel_memory','chapel_slot'])s.getState().touch(id,null,false,object(id));cue();s.getState().travel('to_altar',object('to_altar'));cue();finishBossCue(s);
}
/** Saves from before first-act-altar-8 stored chapel ink in the old 2800px room coordinates. */
export function asLegacyGeometry<T extends {state:{ink?:Record<string,unknown>}}>(raw:T):T{
 const offsets:Record<string,{x:number;y:number}>=strikeData.legacyOffsets;
 for(const [id,o] of Object.entries(offsets)){const s=raw.state.ink?.[id] as {a:{x:number;y:number};b:{x:number;y:number}}|null|undefined;if(s)raw.state.ink![id]={a:{x:s.a.x-o.x,y:s.a.y-o.y},b:{x:s.b.x-o.x,y:s.b.y-o.y}};}
 return raw;
}
