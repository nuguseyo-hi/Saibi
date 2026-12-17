import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
 advanceChapel,chapelFloors,chapelMotion,chapelRealm,chapelRightEdge,DOOR,freshLastChapel,LOWER,nearChapelDoor,nearChapelMemory,
 paperStairs,queueChapel,safeChapelPoint,toggleChapel,SHAFT,SIDE_SHAFT,UPPER,validLastChapel,walkChapel
} from '../src/prologue/lastChapel.ts';
import type {ChapelWord,LastChapelSave} from '../src/prologue/lastChapel.ts';
import {PROLOGUE_SAVE_KEY,createPrologueStore,decodePrologue} from '../src/prologue/store.ts';

const positions={
 guideLight:{x:1110,y:UPPER},answer:{x:2450,y:LOWER},mercyLight:{x:2880,y:UPPER},
 lost:{x:1380,y:UPPER},not:{x:3600,y:LOWER},path:{x:3600,y:LOWER},dark:{x:3600,y:LOWER},see:{x:3600,y:LOWER}
};
const mute=(s:LastChapelSave,id:keyof typeof positions)=>toggleChapel(s,id,positions[id]);
const darkChapel=()=>{
 let s={...freshLastChapel(),enteredCrypt:true};
 for(const word of ['guideLight','answer','mercyLight'] as const)s=mute(s,word);
 return {...s,dialogue:[],enteredCrypt:true};
};

test('세 조명은 어느 순서에서든 별도로 꺼지고 다시 복원된다',()=>{
 const orders=[
  ['mercyLight','answer','guideLight'],['guideLight','mercyLight','answer'],['answer','guideLight','mercyLight']
 ] as const;
 for(const order of orders){
  let s={...freshLastChapel(),enteredCrypt:true};
  order.forEach((id,i)=>{s=mute(s,id);assert.equal(chapelRealm(s).remaining,2-i);});
  assert.equal(chapelRealm(s).dark,true);
  s=mute(s,'answer');
  assert.deepEqual(chapelRealm(s).light,[false,true,false]);
  assert.equal(chapelRealm(s).dark,false);
 }
});

test('잃었다를 지우기 전에는 조사할 수 없고 지운 뒤 플레이어가 지하로 착지한다',()=>{
 const initial=freshLastChapel();
 assert.equal(mute(initial,'lost'),initial);
 const s=mute(mute(initial,'guideLight'),'lost');
 assert.equal(chapelRealm(s).hole,true);
 const f=chapelMotion({x:1440,y:UPPER});
 for(let i=0;i<100;i++)walkChapel(f,chapelFloors(s,0),0,false,.016);
 assert.equal(f.y,LOWER);
 const r=mute(s,'lost');
 assert.equal(chapelRealm(r).hole,false);
 const hopper=chapelMotion({x:1090,y:UPPER});
 walkChapel(hopper,chapelFloors(r,0),0,true,.016);
 assert.ok(hopper.y<UPPER);
});

test('잃었다를 부정하기 전에는 두 틈과 회랑 끝을 걷거나 뛰어도 지하로 내려가지 않는다',()=>{
 const initial=freshLastChapel();
 const guidance={x:1110,y:UPPER};
 const lightOff=mute(initial,'guideLight');
 const pathOff=toggleChapel(toggleChapel(lightOff,'guidePath',guidance),'exists',guidance);
 assert.equal(chapelRealm(pathOff).gildedPath,false);
 for(const save of [initial,lightOff,pathOff]){
  assert.equal(chapelRealm(save).hole,false);
  const floors=chapelFloors(save,0),edge=chapelRightEdge(save);
  for(const x of [SHAFT.left-20,SIDE_SHAFT.left-20,edge-120]){
   for(const jump of [false,true]){
    const player=chapelMotion({x,y:UPPER});
    for(let i=0;i<200;i++){
     walkChapel(player,floors,1,jump&&i===0,.016,edge);
     assert.ok(player.y<=UPPER);
    }
    assert.equal(player.y,UPPER);
   }
  }
  assert.equal(safeChapelPoint(save,{x:2160,y:LOWER},0).y,UPPER);
  assert.equal(mute(save,'answer'),save);
 }
 const open=mute(pathOff,'lost');
 const side=chapelMotion({x:2160,y:UPPER});
 walkChapel(side,chapelFloors(open,0),0,false,.016,chapelRightEdge(open));
 assert.equal(side.y,UPPER);
 const openedSave={...open,enteredCrypt:true,x:2160,y:LOWER};
 assert.equal(safeChapelPoint(openedSave,openedSave,0).y,LOWER);
});

test('마지막 기도문은 어둠을 복원해도 편집 가능하고 길과 못을 지우면 윤곽만 남는다',()=>{
 const s={...darkChapel(),inspected:true};
 assert.ok(nearChapelMemory(s,{x:3295,y:LOWER}));
 const built=mute(s,'not');
 assert.equal(chapelRealm(built).stairs,true);
 const ghost=mute(built,'path');
 assert.equal(chapelRealm(ghost).ghost,true);
 assert.equal(chapelRealm(ghost).stairs,false);
 const lit=mute(built,'dark');
 assert.equal(chapelRealm(lit).mirage,true);
 assert.equal(chapelRealm(lit).stairs,false);
 assert.equal(chapelRealm(mute(lit,'dark')).stairs,true);
 assert.equal(chapelRealm(mute(built,'see')).blind,true);
});

test('계단 생성이 완료된 부분에만 착지하고, 되돌리면 바닥으로 안전하게 떨어진다',()=>{
 const s=mute({...darkChapel(),inspected:true},'not');
 const floors=chapelFloors(s,0),step=paperStairs[0];
 assert.equal(chapelFloors(s,2).length,floors.length+2);
 const body=chapelMotion({x:step.x-3,y:LOWER});
 const ready=chapelFloors(s,paperStairs.length);
 for(let i=0;i<145;i++)walkChapel(body,ready,1,false,.016);
 assert.equal(body.y,DOOR.y);
 assert.ok(nearChapelDoor({...s,ascentSeen:true},body,paperStairs.length));
 assert.equal(nearChapelDoor({...s,ascentSeen:true},body,7),false);
 const undone=mute(s,'not');
 const falling=chapelMotion(body);
 for(let i=0;i<100;i++)walkChapel(falling,chapelFloors(undone,0),0,false,.016);
 assert.equal(falling.y,LOWER);
 assert.equal(safeChapelPoint(undone,body,0).y,LOWER);
});

test('특수 대사와 단어별 부정, 저장한 위치를 복원하고 기존 제단으로 진입한다',()=>{
 const map=new Map<string,string>(),storage={getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);}};
 const game=createPrologueStore(storage);
 game.getState().start();
 const base=JSON.parse(map.get(PROLOGUE_SAVE_KEY)!);
 Object.assign(base.state,{phase:'dungeon',guard:0,cue:null});
 Object.assign(base.state.dungeon,{roomId:'chapel',position:{x:180,y:570}});
 base.state.lastChapel=queueChapel(mute({...darkChapel(),inspected:true,ascentSeen:true},'not'),'hand');
 base.state.lastChapel=advanceChapel(base.state.lastChapel);
 map.set(PROLOGUE_SAVE_KEY,JSON.stringify(base));
 const testGame=createPrologueStore(storage);
 const current=testGame.getState().progress.lastChapel!;
 assert.equal(current.dialogue[0].line,1);
 assert.deepEqual(queueChapel(current,'hand'),current);
 assert.equal(validLastChapel({...current,erased:['bogus' as ChapelWord]}),false);
 testGame.getState().lastChapelExit(DOOR);
 assert.equal(testGame.getState().progress.dungeon.roomId,'chapel');
 for(let i=0;i<4;i++)testGame.getState().lastChapelAdvance();
 testGame.getState().lastChapelCheckpoint({x:4370,y:DOOR.y});
 assert.equal(decodePrologue(map.get(PROLOGUE_SAVE_KEY)!).lastChapel?.x,4370);
 testGame.getState().lastChapelExit({x:4370,y:DOOR.y});
 const next=decodePrologue(map.get(PROLOGUE_SAVE_KEY)!);
 assert.equal(next.dungeon.roomId,'altar');
 assert.equal(next.altarCue?.id,'intro');
 assert.equal(next.lastChapel?.done,true);
});
