import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Rehearsal,stage} from '../src/prologue/backstage.ts';
import {powerCount} from '../src/prologue/powers.ts';

function until(r:Rehearsal,done:()=>unknown){
  for(let i=0;i<1000&&!done();i++)r.tick(8);
  assert.ok(done(),JSON.stringify([r.x,r.y,r.ground,r.stop]));
}

test('walk, climb the books, cross the gap and ride the travelling stage to the curtain',()=>{
  const r=new Rehearsal('wings');
  r.press('KeyE');
  assert.equal(r.opening,0);
  until(r,()=>r.moving);
  assert.equal(r.prompt,'A · D');
  r.press('KeyD');
  for(const x of [640,1120,1300,1480,1650]){
    until(r,()=>r.ground&&r.x>=x);
    r.press('Space');
  }
  until(r,()=>r.ground==='landing'&&r.x>=2250);
  r.release();
  assert.equal(r.stop,3);
  until(r,()=>r.lift>170);
  until(r,()=>r.lift<20);
  r.press('KeyD');r.press('Space');
  until(r,()=>r.ground==='lift');
  r.release();
  const offset=r.x-r.lift;
  until(r,()=>r.lift>245);
  assert.ok(Math.abs(r.x-r.lift-offset)<.01);
  r.press('KeyD');
  until(r,()=>r.x>2810);
  r.press('Space');
  until(r,()=>r.near);
  assert.equal(r.prompt,'E');
  assert.equal(r.stop,4);
  assert.equal(r.falls,0);
  r.press('KeyE');
  assert.equal(r.line,'open');
  const time=r.time;
  r.tick(100);assert.equal(r.time,time);
  r.advanceSpeech();assert.equal(r.line,'change');
  r.advanceSpeech();assert.equal(r.line,'play');
  r.advanceSpeech();assert.ok(r.opening);
  until(r,()=>r.moving);assert.ok(!r.exiting);
  r.press('KeyD');until(r,()=>r.exiting);
});

test('a missed jump returns to the last safe book with fresh input',()=>{
  const r=new Rehearsal('ledger');
  for(let i=1;i<=3;i++){
    r.press('ArrowRight');
    until(r,()=>r.rescue);
    assert.equal(r.falls,i);
    until(r,()=>r.moving);
    assert.equal(r.x,stage.checkpoints[2].x);
    assert.equal(r.ground,'ledger');
    assert.equal(r.keys.size,0);
    assert.ok(Math.abs(r.camera-r.goal)<1);
  }
});
import { createPrologueStore, decodePrologue, PROLOGUE_SAVE_KEY } from '../src/prologue/store.ts';
import { questions } from '../src/prologue/content.ts';
type Store=ReturnType<typeof createPrologueStore>;
function setup(){const values=new Map<string,string>();const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};return{values,storage,s:createPrologueStore(storage)};}
function advance(s:Store,id:string){for(let i=0;i<80&&s.getState().progress.nodeId!==id;i++)s.getState().advance(s.getState().progress.nodeId);assert.equal(s.getState().progress.nodeId,id);}
test("backstage saves advance in order and leave existing corridor saves intact",()=>{
 const {s,values}=setup();
 s.getState().start();advance(s,'rescue');s.getState().choose('rescue','yes');advance(s,'threat');s.getState().choose('threat','called');advance(s,'questions');for(const q of questions){s.getState().ask(q.id);s.getState().advance(q.nodeId);}s.getState().finishQuestions();s.getState().enter();
 const read=()=>decodePrologue(values.get(PROLOGUE_SAVE_KEY)!);
 const start=read();
 assert.equal(powerCount(start),0);
 s.getState().fall();
 s.getState().markLanding('curtain');
 s.getState().openCurtain();
 assert.deepEqual(read(),start);
 for(const point of stage.checkpoints.slice(1)){
   s.getState().markLanding(point.id);
   assert.equal(read().backstage,point.id);
 }
 const bad=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);
 bad.state.backstage='lift';
 assert.throws(()=>decodePrologue(JSON.stringify(bad)));
 s.getState().openCurtain();
 const corridor=read();
 assert.equal(corridor.backstage,undefined);
 assert.equal(powerCount(corridor),1);
 assert.deepEqual(corridor.keywords,start.keywords);
 s.getState().openCurtain();
 assert.deepEqual(read(),corridor);
});
