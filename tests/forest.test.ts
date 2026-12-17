import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrologueStore, decodePrologue, PROLOGUE_SAVE_KEY } from '../src/prologue/store.ts';
import { dungeon, questions } from '../src/prologue/content.ts';
type Store=ReturnType<typeof createPrologueStore>;
function setup(){const values=new Map<string,string>();const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};return{values,storage,s:createPrologueStore(storage)};}
function advance(s:Store,id:string){for(let i=0;i<80&&s.getState().progress.nodeId!==id;i++)s.getState().advance(s.getState().progress.nodeId);assert.equal(s.getState().progress.nodeId,id);}
function enter(s:Store){s.getState().start();advance(s,'rescue');s.getState().choose('rescue','yes');advance(s,'threat');s.getState().choose('threat','called');advance(s,'questions');for(const q of questions){s.getState().ask(q.id);s.getState().advance(q.nodeId);}s.getState().finishQuestions();s.getState().enter();
 for(const id of ['aisle','ledger','landing','curtain'])s.getState().markLanding(id);
 s.getState().openCurtain();assert.equal(s.getState().progress.cue,null);}
import {nextForest, ForestWalk, memoryView, memory, platforms} from '../src/prologue/forest.ts';

test('forest gates combat and collection, preserves each solved sentence on reload',()=>{
 const {s,storage,values}=setup();enter(s);
 const a=s.getState(),gate={x:925,y:396};
 a.acceptInsert();a.finishDemo();a.enterForest(gate);
 assert.equal(s.getState().progress.forest,undefined);
 a.editCorridor('bridge','companion',dungeon.rooms[0].objects.find(o=>o.id==='trust_bridge')!);
 a.enterForest(gate);
 function act(i:number,word:string,x:number,y:number,expected:string){
  a.forestAct(i,word,{x,y});
  assert.equal(createPrologueStore(storage).getState().progress.forest,expected);
 }
 act(1,'attack',845,560,'call');
 act(0,'companion',100,560,'call');
 act(0,'companion',350,560,'attack');
 act(1,'attack',845,560,'climb');
 act(-1,'collect',1870,560,'climb');
 act(-1,'collect',1870,368,'pair');
 act(3,'merit',2570,560,'desire');
 act(2,'sun',2570,560,'desire');
 act(2,'companion',2570,560,'exit');
 act(-1,'leave',3000,560,'gate');
 act(4,'merit',3000,560,'gate');
 act(4,'betrayal',2600,560,'gate');
 act(4,'betrayal',3000,560,'opened');
 act(-1,'enter',3000,560,'done');
 const restored=createPrologueStore(storage).getState().progress;
 assert.equal(restored.dungeon.roomId,'chapel');
 assert.equal(restored.corridor.doorWord,'betrayal');
 assert.equal(restored.cue?.id,'chapel_intro');
 const save=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);
 save.state.forest='invalid';
 assert.throws(()=>decodePrologue(JSON.stringify(save)));
 assert.equal(nextForest('pair',2,'companion',2570,560),'trust');
 assert.equal(nextForest('trust',3,'merit',2570,560),'exit');
});
test('three jumps reach the word',()=>{
 const r=new ForestWalk('climb');
 r.keys.add('KeyD');
 for(let i=0;i<3;i++){
  const x=1390+i*180;
  for(let t=0;r.x<x&&t<80;t++)r.tick(10,'climb');
  r.jump();
  for(let t=0;t<72;t++)r.tick(10,'climb');
  assert.equal(r.y,496-i*64);
 }
});
test('memory stays over the last book throughout the camera pullback and approach',()=>{
 const last=platforms[2];
 assert.equal(memory.x,last.x+90);
 for(const x of [700,845,960,1230,1390,1570,1870]){
  const {player,scale}=memoryView(x,1000,false);
  const target=player+(memory.x-x)*scale;
  assert.ok(target<=941&&target>=450);
  assert.ok(player+(platforms[0].x-x)*scale>=0);
  assert.deepEqual(memoryView(x,0,true),{player,scale});
 }
 assert.equal(memoryView(845,0,false).scale,1);
 assert.equal(memoryView(1870,1000,false).scale,1);
});

import {editLesson,gateFree,validLesson,type Lesson} from '../src/prologue/vestibule.ts';

test('믿음의 문은 단어별로 열리고 부정 해제 시 다시 닫힌다',()=>{
 const start:Lesson={stage:'gate',erased:[],shortcut:false};
 const shaken=editLesson(start,'firm');
 assert.equal(gateFree(shaken),false);
 const opened=editLesson(shaken,'forbid');
 assert.equal(gateFree(opened),true);
 assert.equal(opened.shortcut,false);
 assert.deepEqual(editLesson(opened,'forbid'),shaken);
 for(const word of ['faith','forbid'] as const){
  const direct=editLesson(start,word);
  assert.ok(gateFree(direct)&&direct.shortcut);
  assert.deepEqual(editLesson(direct,word),start);
 }
 assert.equal(validLesson({...start,stage:'passed'}),false);
 assert.equal(validLesson({...start,erased:['sun']}),false);
});
