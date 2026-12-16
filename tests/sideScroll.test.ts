import {knowsDenial,nearChapelScript,powerCount,settleInk} from '../src/prologue/powers.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrologueStore, decodePrologue, PROLOGUE_SAVE_KEY } from '../src/prologue/store.ts';
import { dungeon, questions } from '../src/prologue/content.ts';
import { sideRooms, surfaces, closedGates, physics } from '../src/prologue/sideScroll.ts';
import { emptyInk, strokeAcross, strikeRoom, readRealm, roomEnvironment, projectInk, wordCoverage, validStroke, validInk, inkUI } from '../src/prologue/strikes.ts';
import type { InkRoom } from '../src/prologue/strikes.ts';
import strikeData from '../src/content/prologue/strikes.json' with {type:'json'};
import { asLegacyGeometry } from './altarHelpers.ts';
import { initialEnvironment } from '../src/prologue/environment.ts';
type Store=ReturnType<typeof createPrologueStore>;
function setup(){const values=new Map<string,string>();const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};return{values,storage,s:createPrologueStore(storage)};}
function advance(s:Store,id:string){for(let i=0;i<80&&s.getState().progress.nodeId!==id;i++)s.getState().advance(s.getState().progress.nodeId);assert.equal(s.getState().progress.nodeId,id);}
function enter(s:Store){s.getState().start();advance(s,'rescue');s.getState().choose('rescue','yes');advance(s,'threat');s.getState().choose('threat','called');advance(s,'questions');for(const q of questions){s.getState().ask(q.id);s.getState().advance(q.nodeId);}s.getState().finishQuestions();s.getState().enter();
 for(const id of ['aisle','ledger','landing','curtain'])s.getState().markLanding(id);
 s.getState().openCurtain();assert.equal(s.getState().progress.cue,null);}
function touch(s:Store,id:string){const o=dungeon.rooms.find(r=>r.id===s.getState().progress.dungeon.roomId)!.objects.find(o=>o.id===id)!;return s.getState().touch(id,null,false,o);}
function erase(s:Store,word:string){const id=s.getState().progress.dungeon.roomId;return s.getState().editStroke(id,strokeAcross(id,word),strikeRoom(id).anchor);}
function cue(s:Store){for(let i=0;i<5&&s.getState().progress.cue;i++)s.getState().cueNext();}
function chapel(s:Store){const room=dungeon.rooms[0];s.getState().editCorridor('bridge','companion',room.objects.find(o=>o.id==='trust_bridge')!);s.getState().editCorridor('door','betrayal',room.objects.find(o=>o.id==='betrayal_door')!);cue(s);touch(s,'to_chapel');cue(s);assert.equal(s.getState().progress.dungeon.roomId,'chapel');}
function altar(s:Store){chapel(s);erase(s,'c_light1');cue(s);touch(s,'chapel_memory');touch(s,'chapel_slot');cue(s);touch(s,'to_altar');cue(s);assert.equal(s.getState().progress.dungeon.roomId,'altar');}

test('ink coverage depends on both endpoints; a partial word and a vertical line do not cancel the verb',()=>{
 const word=strikeRoom('chapel').words.find(w=>w.id==='locks')!,full=strokeAcross('chapel','locks');
 assert.equal(wordCoverage(word,full),'full');
 assert.equal(wordCoverage(word,{a:full.a,b:{x:word.x+word.w/2,y:word.y}}),'partial');
 assert.notEqual(wordCoverage(word,{a:{x:word.x+word.w/2,y:200},b:{x:word.x+word.w/2,y:380}}),'full');
 assert.equal(wordCoverage(word,{a:{x:full.a.x,y:word.y+70},b:{x:full.b.x,y:word.y+70}}),'none');
 assert.ok(validStroke(full,'chapel'));assert.ok(!validStroke({a:{x:0,y:0},b:full.b},'chapel'));assert.ok(!validStroke({a:{x:NaN,y:220},b:full.b},'chapel'));
});
test('the same light entity drives both rules; erasing the locking action preserves light and bridge',()=>{
 const dark=readRealm('chapel',strokeAcross('chapel','c_light1'));
 assert.equal(dark.lightOn,false);assert.equal(dark.bridgeSolid,false);assert.equal(dark.doorLocked,false);
 const action=readRealm('chapel',strokeAcross('chapel','locks'));
 assert.equal(action.lightOn,true);assert.equal(action.bridgeSolid,true);assert.equal(action.doorLocked,false);assert.equal(action.doorPresent,true);
 assert.notEqual(dark.reaction,action.reaction);
 const permitted=readRealm('chapel',strokeAcross('chapel','c_lie'));assert.equal(permitted.doorLocked,false);assert.equal(permitted.lightOn,true);
 const unsupported=readRealm('chapel',strokeAcross('chapel','c_support'));assert.equal(unsupported.bridgePresent,true);assert.equal(unsupported.bridgeSolid,false);assert.equal(unsupported.lightOn,true);
});
test('a long stroke can suppress several words; valid alternatives alter the observer and subject differently',()=>{
 const o=strikeData.legacyOffsets.chapel,ink={a:{x:410+o.x,y:254+o.y},b:{x:910+o.x,y:254+o.y}};assert.ok(validStroke(ink,'chapel'));assert.equal(readRealm('chapel',ink).bridgeSolid,false);
 const companion=readRealm('betrayal',strokeAcross('betrayal','companion')),action=readRealm('betrayal',strokeAcross('betrayal','blocks'));
 assert.equal(companion.wallSolid,false);assert.equal(action.wallSolid,false);assert.equal(companion.companionPresent,false);assert.equal(action.companionPresent,true);assert.notEqual(companion.reaction,action.reaction);
 const self=readRealm('altar',strokeAcross('altar','a_self1'));assert.equal(self.selfPresent,false);assert.equal(self.mood,'faded');
 const free=readRealm('altar',strokeAcross('altar','binds'));assert.equal(free.bound,false);assert.equal(free.faithIntact,true);
});
test('chapel preview is pure, commit copies geometry, reset reverses effects and unchanged drops do not write',()=>{
 const {s,storage}=setup();enter(s);chapel(s);const before=structuredClone(s.getState().progress);readRealm('chapel',strokeAcross('chapel','locks'));assert.deepEqual(s.getState().progress,before);
 const stroke=strokeAcross('chapel','locks');s.getState().editStroke('chapel',stroke,strikeRoom('chapel').anchor);stroke.a.x=0;
 assert.equal(s.getState().progress.environment.door,'open');const checkpoint=structuredClone(s.getState().progress);assert.equal(erase(s,'locks'),inkUI.same);assert.deepEqual(s.getState().progress,checkpoint);
 const restored=createPrologueStore(storage);assert.equal(restored.getState().error,null);restored.getState().editStroke('chapel',null,strikeRoom('chapel').anchor);assert.equal(restored.getState().progress.environment.door,'closed');
});
test('remote, cross-room, nonfinite and narration-time edits never change persistent progress',()=>{
 const {s}=setup();enter(s);const before=structuredClone(s.getState().progress);
 s.getState().editStroke('chapel',strokeAcross('chapel','locks'),strikeRoom('betrayal').anchor);
 s.getState().editStroke('betrayal',strokeAcross('betrayal','blocks'),{x:2600,y:570});
 s.getState().editStroke('betrayal',{a:{x:NaN,y:200},b:{x:500,y:200}},strikeRoom('betrayal').anchor);assert.deepEqual(s.getState().progress,before);
 touch(s,'trust_bridge');const cueState=structuredClone(s.getState().progress);erase(s,'memory');assert.deepEqual(s.getState().progress,cueState);
});
test('removing the chapel bridge restores the nearest safe edge and can be undone from that edge',()=>{
 const {s}=setup();enter(s);chapel(s);
 const result=s.getState().editStroke('chapel',strokeAcross('chapel','c_light1'),{x:1000,y:561});assert.equal(result,inkUI.safe);
 const x=s.getState().progress.dungeon.position.x;assert.ok(x>=552&&x<=1000);assert.ok(surfaces('chapel',roomEnvironment('chapel',s.getState().progress.ink,s.getState().progress.environment,s.getState().progress.corridor,s.getState().progress.chapel)).some(r=>x>=r.x&&x<=r.x+r.w));cue(s);assert.equal(s.getState().progress.environment.door,'open');
 s.getState().editStroke('chapel',null,s.getState().progress.dungeon.position);assert.equal(readRealm('chapel',s.getState().progress.ink.chapel).bridgeSolid,true);
});
test('retired altar strike and core routes cannot bypass the boss encounter',()=>{
 const {s}=setup();enter(s);altar(s);const before=structuredClone(s.getState().progress);
 erase(s,'sun');touch(s,'final_threshold');s.getState().confirmCore({identity:'apostle'});s.getState().beginResistance('sun');s.getState().core();assert.deepEqual(s.getState().progress,before);
});
test('known old saves translate their puzzle outcomes; invalid ink and unknown versions stay preserved',()=>{
 const {s,values,storage}=setup();enter(s);altar(s);erase(s,'sun');cue(s);
 const legacy=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);legacy.contentVersion='first-act-side-2';delete legacy.state.ink;legacy.state.environment.wall='crossed';legacy.state.environment.door='open';values.set(PROLOGUE_SAVE_KEY,JSON.stringify(legacy));values.set('nyarlathotep-vn.save.v1','separate');
 const restored=createPrologueStore(storage);assert.equal(restored.getState().error,null);assert.equal(restored.getState().progress.ink.altar,null);assert.equal(restored.getState().progress.environment.identity,'sealed');assert.equal(values.get('nyarlathotep-vn.save.v1'),'separate');
 assert.equal(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!).contentVersion,'first-act-side-2');
 legacy.contentVersion='first-act-strike-3';legacy.state.ink={...emptyInk(),altar:{a:{x:99999,y:1},b:{x:3,y:4}}};assert.throws(()=>decodePrologue(JSON.stringify(legacy)));
 legacy.contentVersion='future';values.set(PROLOGUE_SAVE_KEY,JSON.stringify(legacy));const raw=values.get(PROLOGUE_SAVE_KEY);const broken=createPrologueStore(storage);assert.ok(broken.getState().error);broken.getState().retrySave();assert.equal(values.get(PROLOGUE_SAVE_KEY),raw);
 assert.ok(!validInk({...emptyInk(),extra:null}));
});
test('the two bridges share collision heights with their artwork; solved rooms have continuous walkable ground',()=>{
 const ink=emptyInk();ink.betrayal=strokeAcross('betrayal','blocks');ink.chapel=strokeAcross('chapel','locks');const base={...projectInk(ink,initialEnvironment()),seal:'broken'};
 for(const room of sideRooms){const env=roomEnvironment(room.id,ink,base),ground=surfaces(room.id,env).filter(r=>r.y===room.groundY).sort((a,b)=>a.x-b.x);let end=ground[0].x;for(const r of ground){assert.ok(r.x<=end,room.id);end=r.x+r.w;}assert.equal(closedGates(room.id,env).length,0);if(room.bridge)assert.ok(room.bridge.w>physics.speed*2*physics.jumpSpeed/physics.gravity+physics.bodyWidth);}
 for(const id of ['betrayal','chapel','altar'] as InkRoom[])assert.equal(validStroke(strikeRoom(id).park,id),true);
});

test('corridor sun costs exactly one life per confirmed attempt, survives reload and cannot be repeated during its cue',()=>{
 const {s,storage}=setup();enter(s);const point=dungeon.rooms[0].objects.find(o=>o.id==='trust_bridge')!;
 for(let life=2;life>=0;life--){s.getState().editCorridor('bridge','sun',point);assert.equal(s.getState().progress.dungeon.stability,life);assert.equal(s.getState().progress.corridor.bridgeWord,null);assert.equal(s.getState().progress.cue?.id,'corridor_sun');s.getState().editCorridor('bridge','sun',point);assert.equal(s.getState().progress.dungeon.stability,life);const copy=createPrologueStore(storage);assert.equal(copy.getState().error,null);assert.equal(copy.getState().progress.dungeon.stability,life);cue(s);}
 s.getState().editCorridor('bridge','companion',point);assert.equal(s.getState().progress.corridor.bridgeWord,null);s.getState().retry();assert.equal(s.getState().progress.dungeon.stability,3);assert.equal(s.getState().progress.dungeon.position.x,dungeon.rooms[0].start.x);assert.ok(s.getState().progress.keywords.includes('betrayal'));
});
test('corridor wrong words, remote inputs and retired strikethrough do not mutate state; repeated valid edits consume no life',()=>{
 const {s}=setup();enter(s);const point=dungeon.rooms[0].objects.find(o=>o.id==='trust_bridge')!,before=structuredClone(s.getState().progress);
 s.getState().editCorridor('bridge','merit',point);s.getState().editCorridor('bridge','companion',{x:2450,y:570});s.getState().editStroke('betrayal',strokeAcross('betrayal','blocks'),point);assert.deepEqual(s.getState().progress,before);
 for(let i=0;i<12;i++){s.getState().editCorridor('bridge','companion',point);s.getState().editCorridor('bridge',null,point);}assert.equal(s.getState().progress.dungeon.stability,3);assert.equal(s.getState().progress.corridor.bridgeWord,null);
});
test('the text door gates travel, is reversible and remains passable after recalling the bridge from the far side',()=>{
 const {s}=setup();enter(s);const room=dungeon.rooms[0],point=room.objects.find(o=>o.id==='trust_bridge')!,door=room.objects.find(o=>o.id==='betrayal_door')!;
 touch(s,'to_chapel');assert.equal(s.getState().progress.cue,null);s.getState().editCorridor('bridge','companion',point);s.getState().touch('trust_bridge',null,true,{x:1050,y:396});const x=s.getState().progress.dungeon.position.x;assert.ok(x<330||x>900);
 s.getState().editCorridor('door','betrayal',door);cue(s);s.getState().editCorridor('door',null,door);touch(s,'to_chapel');assert.equal(s.getState().progress.cue,null);
 s.getState().editCorridor('door','betrayal',door);touch(s,'to_chapel');assert.equal(s.getState().progress.cue?.id,'corridor_exit');cue(s);assert.equal(s.getState().progress.dungeon.roomId,'chapel');
});
test('strike-3 save migration keeps solved rooms and archive saves separate; malformed corridor saves are preserved',()=>{
 const {s,values,storage}=setup();enter(s);chapel(s);const old=asLegacyGeometry(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!));old.contentVersion='first-act-strike-3';delete old.state.corridor;old.state.ink.betrayal=strokeAcross('betrayal','blocks');old.state.environment.bridge='open';old.state.environment.wall='crossed';values.set(PROLOGUE_SAVE_KEY,JSON.stringify(old));values.set('saibi.original.prologue.v1','archive');
 const loaded=createPrologueStore(storage);assert.equal(loaded.getState().error,null);assert.deepEqual(loaded.getState().progress.corridor,{bridgeWord:'companion',doorWord:'betrayal'});assert.equal(loaded.getState().progress.dungeon.roomId,'chapel');assert.equal(values.get('saibi.original.prologue.v1'),'archive');
 loaded.getState().retrySave();const broken=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);broken.state.corridor.bridgeWord='sun';values.set(PROLOGUE_SAVE_KEY,JSON.stringify(broken));const keep=values.get(PROLOGUE_SAVE_KEY);const rejected=createPrologueStore(storage);assert.ok(rejected.getState().error);rejected.getState().retrySave();assert.equal(values.get(PROLOGUE_SAVE_KEY),keep);
});

test('chapel requires darkness, collection and insertion; collected word survives restore and the new stairs gate exit',()=>{
 const {s,storage}=setup();enter(s);chapel(s);
 touch(s,'chapel_memory');touch(s,'chapel_slot');touch(s,'to_altar');assert.deepEqual(s.getState().progress.chapel,{collected:false,inserted:false});assert.equal(s.getState().progress.cue,null);
 erase(s,'c_light2');assert.equal(s.getState().progress.cue?.id,'chapel_dark');cue(s);
 touch(s,'chapel_slot');assert.equal(s.getState().progress.chapel.inserted,false);
 touch(s,'chapel_memory');const collected=structuredClone(s.getState().progress);touch(s,'chapel_memory');assert.deepEqual(s.getState().progress,collected);
 s.getState().editStroke('chapel',null,strikeRoom('chapel').anchor);assert.equal(s.getState().progress.chapel.collected,true);assert.equal(s.getState().progress.environment.chapelPath,'light');touch(s,'chapel_slot');assert.equal(s.getState().progress.chapel.inserted,false);
 erase(s,'c_light1');cue(s);touch(s,'chapel_slot');cue(s);assert.equal(s.getState().progress.environment.chapelPath,'stairs');
 const copy=createPrologueStore(storage);assert.equal(copy.getState().error,null);assert.deepEqual(copy.getState().progress.chapel,{collected:true,inserted:true});
 const point=dungeon.rooms[1].objects.find(o=>o.id==='chapel_slot')!;copy.getState().touch(point.id,null,true,point);assert.equal(copy.getState().progress.environment.chapelPath,'broken');touch(copy,'to_altar');assert.equal(copy.getState().progress.cue,null);
 touch(copy,'chapel_slot');cue(copy);touch(copy,'to_altar');assert.equal(copy.getState().progress.cue?.id,'chapel_exit');cue(copy);assert.equal(copy.getState().progress.dungeon.roomId,'altar');
});
test('sun intervention resets both endpoints exactly, survives reload and preserves collected or inserted darkness',()=>{
 for(const inserted of [false,true]){const {s,storage}=setup();enter(s);chapel(s);erase(s,'c_light1');cue(s);touch(s,'chapel_memory');if(inserted){touch(s,'chapel_slot');cue(s);}
 erase(s,'c_sun');assert.equal(s.getState().progress.cue?.id,'chapel_sun');const before=structuredClone(s.getState().progress);erase(s,'c_light1');touch(s,'chapel_slot');assert.deepEqual(s.getState().progress,before);
 const copy=createPrologueStore(storage);assert.equal(copy.getState().error,null);cue(copy);assert.deepEqual(copy.getState().progress.ink.chapel,strikeRoom('chapel').park);assert.deepEqual(copy.getState().progress.chapel,{collected:true,inserted});assert.equal(copy.getState().progress.environment.chapelPath,inserted?'stairs':'light');
 }
});
test('chapel rejects corrupt ownership and mismatched world state without overwriting saves',()=>{
 const {s,values,storage}=setup();enter(s);chapel(s);const base=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);
 for(const mutate of [(v:typeof base)=>v.state.chapel={collected:false,inserted:true},(v:typeof base)=>v.state.environment.chapelPath='stairs']){const bad=structuredClone(base);mutate(bad);const raw=JSON.stringify(bad);values.set(PROLOGUE_SAVE_KEY,raw);const copy=createPrologueStore(storage);assert.ok(copy.getState().error);copy.getState().retrySave();assert.equal(values.get(PROLOGUE_SAVE_KEY),raw);}
});
test('chapel memory platforms are reachable in darkness in both directions; stairs reach the elevated exit',()=>{
 const ink={...emptyInk(),chapel:strokeAcross('chapel','c_light1')};
 const env=roomEnvironment('chapel',ink,initialEnvironment(),undefined,{collected:false,inserted:false});
 const room=sideRooms.find(r=>r.id==='chapel')!,exit=dungeon.rooms[1].objects.find(o=>o.id==='to_altar')!,memory=dungeon.rooms[1].objects.find(o=>o.id==='chapel_memory')!;
 const books=surfaces('chapel',env).sort((a,b)=>a.y===b.y?a.x-b.x:b.y-a.y);assert.equal(closedGates('chapel',env).length,0);
 function canJump(a:typeof books[number],b:typeof books[number]){const rise=a.y-b.y,disc=physics.jumpSpeed**2-2*physics.gravity*rise;if(disc<0)return false;const travel=physics.speed*(physics.jumpSpeed+Math.sqrt(disc))/physics.gravity;const gap=Math.max(0,b.x-(a.x+a.w),a.x-(b.x+b.w));return gap+physics.bodyWidth+8<travel;}
 const reach=(from:typeof books[number],list:typeof books)=>{const seen=new Set([from]);for(let grew=true;grew;){grew=false;for(const a of [...seen])for(const b of list)if(!seen.has(b)&&(canJump(a,b)||b.y>a.y&&Math.max(0,b.x-(a.x+a.w),a.x-(b.x+b.w))<physics.speed)){seen.add(b);grew=true;}}return seen;};
 const floor=books.find(r=>r.y===room.groundY)!,on=(set:Set<typeof books[number]>,p:{x:number;y:number})=>[...set].some(r=>p.x>=r.x&&p.x<=r.x+r.w&&Math.abs(r.y-physics.bodyHeight/2-p.y)<1);
 const dark=reach(floor,books);assert.ok(on(dark,memory),'memory reachable in darkness');assert.ok(!on(dark,exit),'exit needs the stairs');
 const memoryBook=books.find(r=>on(new Set([r]),memory))!;assert.ok(reach(memoryBook,books).has(floor),'and back');
 const solved=roomEnvironment('chapel',ink,initialEnvironment(),undefined,{collected:true,inserted:true}),path=surfaces('chapel',solved);
 assert.ok(on(reach(path.find(r=>r.y===room.groundY)!,path),exit),'stairs reach the elevated exit');
});
test('corridor-4 migration preserves story and corridor while restarting only the changed chapel puzzle',()=>{
 const {s,values}=setup();enter(s);chapel(s);const old=asLegacyGeometry(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!));old.contentVersion='first-act-corridor-4';delete old.state.chapel;delete old.state.environment.chapelPath;
 const restored=decodePrologue(JSON.stringify(old));assert.deepEqual(restored.chapel,{collected:false,inserted:false});assert.deepEqual(restored.corridor,s.getState().progress.corridor);assert.deepEqual(restored.keywords,s.getState().progress.keywords);assert.equal(restored.nodeId,old.state.nodeId);assert.deepEqual(restored.dungeon.position,dungeon.rooms[1].start);
});

test('erasing the path as well as light cannot unlock exit until the path sentence works again',()=>{
 const {s}=setup();enter(s);chapel(s);const o=strikeData.legacyOffsets.chapel;s.getState().editStroke('chapel',{a:{x:410+o.x,y:240+o.y},b:{x:1040+o.x,y:240+o.y}},strikeRoom('chapel').anchor);cue(s);touch(s,'chapel_memory');touch(s,'chapel_slot');assert.equal(s.getState().progress.chapel.inserted,true);assert.equal(s.getState().progress.environment.chapelPath,'broken');assert.equal(s.getState().progress.cue,null);touch(s,'to_altar');assert.equal(s.getState().progress.cue,null);
 s.getState().editStroke('chapel',strikeRoom('chapel').park,strikeRoom('chapel').anchor);assert.equal(s.getState().progress.environment.chapelPath,'stairs');assert.equal(s.getState().progress.cue?.id,'chapel_stairs');
});
test('altar-7 saves from the scrolling rooms keep progress, move ink with its sentence and restart at the single-screen room entrance',()=>{
 const {s,values}=setup();enter(s);chapel(s);erase(s,'c_light1');cue(s);touch(s,'chapel_memory');
 const current=structuredClone(s.getState().progress),old=asLegacyGeometry(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!));old.contentVersion='first-act-altar-7';old.state.dungeon.position={x:2400,y:576};
 const restored=decodePrologue(JSON.stringify(old));
 assert.deepEqual(restored.ink,current.ink);assert.deepEqual(restored.chapel,current.chapel);assert.deepEqual(restored.environment,current.environment);assert.deepEqual(restored.keywords,current.keywords);
 const env=roomEnvironment('chapel',restored.ink,restored.environment,restored.corridor,restored.chapel);
 assert.ok(surfaces('chapel',env).some(r=>restored.dungeon.position.x>=r.x&&restored.dungeon.position.x<=r.x+r.w&&r.y-physics.bodyHeight/2===restored.dungeon.position.y));
 old.contentVersion='first-act-altar-8';assert.throws(()=>decodePrologue(JSON.stringify(old)),'new saves keep strict room bounds');
});
test('each new performance gets its own run id; saves from before run ids are the legacy run',()=>{
 const {s,values}=setup();s.getState().start();const first=s.getState().progress.runId;
 s.getState().start();const second=s.getState().progress.runId;
 assert.ok(first&&second&&first!==second,'new game, new run');
 assert.equal(decodePrologue(values.get(PROLOGUE_SAVE_KEY)!).runId,second);
 const old=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);delete old.state.runId;assert.equal(decodePrologue(JSON.stringify(old)).runId,'legacy');
 old.state.runId='';assert.throws(()=>decodePrologue(JSON.stringify(old)));
});

test('corridor controls remain available on entry and when resuming retired tutorials',()=>{
 const {s,values}=setup();enter(s);
 const original=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);
 for(const id of ['corridor_intro','corridor_hint']){
  const old=structuredClone(original);
  old.state.cue={id,index:0};
  const restored=decodePrologue(JSON.stringify(old));
  assert.equal(restored.cue,null);
  assert.equal(restored.events.filter(x=>x===id).length,1);
  assert.deepEqual(restored.corridor,original.state.corridor);
 }
 touch(s,'trust_bridge');
 assert.equal(s.getState().progress.cue,null);
 assert.equal(s.getState().progress.dungeon.stability,3);
});

test('denial lesson requires the gate, restores mid-cue and unlocks only once',()=>{
 const {s,storage}=setup();enter(s);chapel(s);
 const gate={x:270,y:561};
 assert.equal(powerCount(s.getState().progress),1);
 assert.equal(nearChapelScript({x:1000,y:561}),false);
 assert.equal(nearChapelScript(gate),true);
 s.getState().learnDenial({x:180,y:561});
 assert.equal(s.getState().progress.cue,null);
 s.getState().learnDenial(gate);s.getState().cueNext();
 const restored=createPrologueStore(storage);
 assert.deepEqual(restored.getState().progress.cue,{id:'chapel_denial',index:1});
 assert.equal(knowsDenial(restored.getState().progress),false);
 cue(restored);restored.getState().learnDenial(gate);
 assert.equal(restored.getState().progress.cue,null);
 assert.equal(powerCount(restored.getState().progress),2);
 assert.equal(powerCount(createPrologueStore(storage).getState().progress),2);
});

test('denial follows the drawn trace in either direction and rejects skipped text',()=>{
 const words=strikeRoom('chapel').words,word=words.find(w=>w.id==='c_light1')!;
 const a={x:290,y:115},b={x:352,y:115};
 for(const trace of [[a,b],[b,a],[a,{x:321,y:123},b]]){
  const line=settleInk(trace,words);
  assert.ok(line&&validStroke(line,'chapel'));
  assert.equal(wordCoverage(word,line),'full');
 }
 for(const trace of [[a],[a,{x:310,y:115}],[a,{x:321,y:50},b],[a,{x:NaN,y:115},b]]){
  assert.equal(settleInk(trace,words),null);
 }
});
