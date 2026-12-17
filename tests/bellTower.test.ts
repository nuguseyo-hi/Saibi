import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BELL,GATE,GROUND,editTower,newTower,stepTower,strikeChanges,towerFrame,towerRules,validTower,memoryLength,EXIT} from '../src/prologue/bellTower.ts';
import {createPrologueStore,PROLOGUE_SAVE_KEY,decodePrologue} from '../src/prologue/store.ts';

test('종 부정은 독립적으로 남고 종을 되돌리면 작은 크기와 느린 주기가 복원된다',()=>{
 const initial=newTower();
 const small=editTower(initial,'large',BELL);
 const slow=editTower(small,'often',BELL);
 const muted=editTower(slow,'bell',BELL);
 assert.deepEqual(towerRules(muted),{...towerRules(slow),bell:false,ringing:false});
 assert.deepEqual(towerRules(editTower(muted,'bell',BELL)),towerRules(slow));
 assert.equal(towerRules(slow).size,.45);
 assert.equal(towerRules(slow).period,8);
 assert.equal(editTower(slow,'attack',BELL),slow);
 assert.equal(validTower({...slow,erased:['often','often']}),false);
});

test('니알라토텝의 첫 대사는 음파가 멀리 있는 첫 타종 프레임에 나온다',()=>{
 const save=newTower(),frame=towerFrame(save),input={direction:0,jump:false};
 frame.x=510;frame.bellTime=1.12;
 const event=stepTower(frame,save,input,.04);
 assert.equal(event.bell,true);
 assert.equal(event.cue,'intro');
 assert.equal(event.hit,false);
 assert.equal(frame.waves.length,2);
 assert.ok(frame.waves.every(w=>w.first&&Math.abs(w.x-frame.x)>700));
 const after={...save,seen:['intro' as const]};
 frame.bellTime=2.99;
 const next=stepTower(frame,after,input,.04);
 assert.equal(next.bell,true);
 assert.equal(next.cue,undefined);
});

test('첫 음파는 밀기만 하고 점프한 플레이어는 일반 음파를 통과한다',()=>{
 const save=newTower(),frame=towerFrame(save);
 frame.x=BELL-10;
 const wave={x:BELL,direction:-1,speed:320,power:220,first:true};
 frame.waves=[{...wave}];
 const first=stepTower(frame,save,{direction:0,jump:false},.016);
 assert.equal(first.cue,undefined);
 assert.equal(first.hit,false);
 assert.equal(frame.push,-220);
 frame.push=0;frame.y=GROUND-55;
 frame.waves=[{...wave,first:false}];
 assert.equal(stepTower(frame,save,{direction:0,jump:false},.016).hit,false);
 frame.y=GROUND;
 assert.equal(stepTower(frame,save,{direction:0,jump:false},.016).hit,true);
});

test('작은 종은 앞쪽 신도만 깨우고 종을 지우면 감시 타이머와 진행 중인 울림이 멈춘다',()=>{
 const save={...editTower(newTower(),'large',BELL),seen:['intro' as const]},frame=towerFrame(save);
 frame.x=2450;frame.bellTime=2.99;
 assert.equal(stepTower(frame,save,{direction:0,jump:false},.02).bell,true);
 assert.equal(frame.wakeNear,true);
 assert.ok(frame.wake>0);
 const removed=editTower(save,'bell',BELL);
 strikeChanges(frame,save,removed);
 assert.equal(frame.wake,0);
 assert.deepEqual(frame.waves,[]);
 assert.equal(stepTower(frame,removed,{direction:0,jump:false},.04).bell,false);
});

test('공격 부정은 투사체를 해체하고 출구를 복원하면 수호자를 지운 상태에서도 통과한다',()=>{
 const save=newTower(),frame=towerFrame(save);
 frame.shards=[{x:0,y:0,age:1,from:4,vx:1,vy:0,fading:false}];
 const disarmed=editTower(save,'attack',3860);
 strikeChanges(frame,save,disarmed);
 assert.equal(frame.shards[0].fading,true);
 const noGuards=editTower(disarmed,'guards',GATE-120);
 const noExit=editTower(noGuards,'exit',GATE-120);
 frame.x=GATE-38;
 assert.equal(towerRules(noExit).pass,false);
 stepTower(frame,noExit,{jump:false,direction:1},.04);
 assert.equal(frame.x,GATE-38);
 const open=editTower(noExit,'exit',GATE-120);
 assert.equal(towerRules(open).guards,false);
 assert.equal(towerRules(open).pass,true);
 frame.x=EXIT;
 assert.equal(stepTower(frame,{...open,memory:memoryLength},{jump:false,direction:1},.04).exit,true);
});

test('10-3 저장은 종탑으로 이어지고 부정, 특수 대사, 생명력, 사도의 기억을 저장한다',()=>{
 const values=new Map<string,string>();
 const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 const original=createPrologueStore(storage);
 original.getState().start();
 const legacy=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);
 Object.assign(legacy.state,{phase:'dungeon',guard:0,cue:null,lesson:{stage:'passed',erased:['faith'],shortcut:true}});
 Object.assign(legacy.state.dungeon,{roomId:'chapel',position:{x:180,y:570}});
 values.set(PROLOGUE_SAVE_KEY,JSON.stringify(legacy));
 const run=createPrologueStore(storage);
 assert.equal(run.getState().progress.lesson?.stage,'passed');
 const a=run.getState();
 a.learn('tower');
 a.towerEdit('bell',BELL);
 a.towerEvent('bellGone');
 a.towerEvent('bellGone');
 a.towerEvent('checkpoint',2);
 for(let i=0;i<3;i++)a.towerEvent('hit');
 assert.equal(run.getState().progress.dungeon.stability,0);
 a.towerEvent('retry');
 for(let i=0;i<=memoryLength;i++)a.towerEvent('memory');
 const restored=decodePrologue(values.get(PROLOGUE_SAVE_KEY)!);
 assert.deepEqual(restored.tower?.erased,['bell']);
 assert.deepEqual(restored.tower?.seen,['bellGone']);
 assert.equal(restored.tower?.memory,memoryLength);
 assert.equal(restored.dungeon.stability,3);
 a.learn('finish');
 assert.equal(run.getState().progress.tower?.completed,true);
 assert.deepEqual(decodePrologue(values.get(PROLOGUE_SAVE_KEY)!).tower?.erased,['bell']);
 assert.equal(run.getState().progress.lesson,undefined);
 assert.equal(run.getState().progress.dungeon.roomId,'chapel');
});

test('종과 감시가 꺼져도 경전 신도는 접근을 감지하고 공격 기도문에만 반응한다',()=>{
 let save=newTower();
 save=editTower(save,'bell',BELL);
 save=editTower(save,'watch',2910);
 save=editTower(save,'stranger',2910);
 const frame=towerFrame(save);
 frame.x=3000;
 stepTower(frame,save,{direction:0,jump:false},.016);
 assert.equal(frame.windup,0);

 frame.x=3440;
 stepTower(frame,save,{direction:0,jump:false},.016);
 assert.ok(frame.windup>0);
 assert.equal(frame.wake,0);
 assert.equal(frame.targetX,3440);
 assert.equal(frame.shards.length,0);
 for(let i=0;i<60;i++)stepTower(frame,save,{direction:0,jump:false},.016);
 assert.equal(frame.shards.length,1);
 const shard=frame.shards[0];
 assert.equal(shard.from,4);
 assert.ok(shard.vx<0&&shard.vy>0);

 const muted=editTower(save,'attack',3860);
 strikeChanges(frame,save,muted);
 assert.equal(frame.shards[0].fading,true);
 const oldX=frame.shards[0].x;
 for(let i=0;i<30;i++){
  const effects=stepTower(frame,muted,{direction:0,jump:false},.016);
  assert.equal(effects.hit,false);
 }
 assert.equal(frame.shards[0].x,oldX);
 stepTower(frame,muted,{direction:0,jump:false},.04);
 assert.equal(frame.shards.length,0);

 const blocked=towerFrame(save);
 blocked.x=3800;
 const noIntruder=editTower(save,'intruder',3860);
 stepTower(blocked,noIntruder,{direction:0,jump:false},.016);
 assert.equal(blocked.windup,0);
 stepTower(blocked,save,{direction:0,jump:false},.016);
 assert.ok(blocked.windup>0);
});

test('신도 바로 앞에서도 반대편 경전이 공격 전조를 보여 준다',()=>{
 const save=editTower(newTower(),'bell',BELL);
 const frame=towerFrame(save);
 frame.x=3650;
 stepTower(frame,save,{direction:0,jump:false},.016);
 assert.equal(frame.caster,5);
 assert.ok(frame.windup>0);
});
