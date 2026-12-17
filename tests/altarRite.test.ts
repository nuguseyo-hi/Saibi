import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyAltar} from '../src/prologue/altarBoss.ts';
import {anchors,cutRite,migrateRite,riteAttacks,riteChange,riteClock,riteDamage,riteFrame,riteInteraction,validRite} from '../src/prologue/altarRite.ts';
import type {AltarRite,RiteAction} from '../src/prologue/altarRite.ts';

const entrance={x:395,y:528};
const drain=(state:AltarRite)=>{
 while(state.cue)state=riteChange(state,{type:'next'},entrance);
 return state;
};
const start=()=>drain(riteChange(migrateRite(emptyAltar()),{type:'awaken'},entrance));
const edit=(r:AltarRite,a:RiteAction,side:'left'|'right'|'mission')=>riteChange(r,a,anchors[side]);
const solve=(r:AltarRite,side:'left'|'right')=>edit(edit(r,{type:'deny',word:side==='left'?'betrayalClaim':'sunClaim'},side),
 {type:'insert',slot:side,word:side==='left'?'merit':'darkness'},side);

test('either book cuts an independent, irreversible thread and survives reload during the final memory',()=>{
 for(const order of [['left','right'],['right','left']] as const){
  let r=drain(solve(start(),order[0]));
  assert.equal(cutRite(r)[order[0]],true);
  assert.equal(cutRite(r)[order[1]],false);
  assert.equal(riteAttacks(r)[order[0]==='left'?'slam':'burn'],false);
  assert.equal(edit(r,{type:'insert',slot:order[0],word:null},order[0]),r);
  r=solve(r,order[1]);
  assert.equal(validRite(JSON.parse(JSON.stringify(r))),true);
  assert.equal(drain(r).phase,'collapse');
 }
});

test('wrong words can be replaced or returned and the claim can be restored',()=>{
 let r=edit(start(),{type:'deny',word:'betrayalClaim'},'left');
 r=edit(r,{type:'insert',slot:'left',word:'companion'},'left');
 assert.equal(r.left,'companion');
 assert.equal(cutRite(r).left,false);
 r=edit(r,{type:'insert',slot:'left',word:null},'left');
 assert.equal(r.left,null);
 r=edit(r,{type:'deny',word:'betrayalClaim'},'left');
 assert.equal(edit(r,{type:'insert',slot:'left',word:'merit'},'left'),r);
});

test('attack flags, tracking and damage remain independent',()=>{
 const r=start();
 let quiet=edit(r,{type:'deny',word:'judge'},'left');
 quiet=edit(quiet,{type:'deny',word:'purify'},'right');
 assert.equal(quiet.cue?.id,'quiet');
 assert.equal(riteAttacks(quiet).hand,true);
 assert.equal(riteAttacks(quiet).slam,false);
 assert.equal(riteAttacks(quiet).burn,false);
 const n=edit(edit(r,{type:'deny',word:'radiant'},'right'),{type:'deny',word:'shadow'},'right');
 const t={...riteClock(),remaining:0,turn:1};
 const frame=riteFrame(n,t,1281,{x:1110,y:528});
 assert.equal(frame.rect?.w,82);
 assert.ok((frame.rect?.x??0)<800);
 const active=riteFrame(n,t,20,{x:1110,y:528});
 assert.equal(riteDamage(active,{x:628,y:528}),true);
 assert.equal(riteDamage({...active,harmless:true},{x:628,y:528}),false);
});

test('only a valid stamp fixes the mission and transfer is a separate action',()=>{
 let r=drain(solve(drain(solve(start(),'right')),'left'));
 r=drain(edit(r,{type:'collapse'},'mission'));
 assert.equal(r.phase,'award');
 r=edit(r,{type:'award'},'mission');
 r=drain(edit(r,{type:'mission'},'mission'));
 r=edit(r,{type:'insert',slot:'mission',word:'apostle'},'mission');
 r=edit(r,{type:'insert',slot:'mission',word:null},'mission');
 assert.equal(edit(r,{type:'stamp'},'mission'),r);
 r=edit(r,{type:'insert',slot:'mission',word:'apostle'},'mission');
 r=edit(r,{type:'stamp'},'mission');
 assert.equal(r.phase,'stamped');
 assert.equal(edit(r,{type:'stamp'},'mission'),r);
 assert.equal(edit(drain(r),{type:'handoff'},'mission').phase,'possessed');
});

test('legacy in-progress fights keep cut threads and old completed fights go straight to the exit',()=>{
 const old={...emptyAltar(),reason1:true,light1Off:true};
 const recovered=migrateRite(old);
 assert.equal(cutRite(recovered).left,true);
 assert.equal(recovered.erased.includes('hand'),true);
 assert.equal(validRite(recovered),true);
 const finished=migrateRite({...old,reason2:true,torn:true,inserted:true,possessed:true});
 assert.equal(validRite(finished),true);
 assert.equal(riteChange(finished,{type:'exit'},anchors.exit).phase,'returned');
});

test('saved rite keeps a cut thread through damage, retry, and the stamped-before-handoff state',async()=>{
 const {createPrologueStore}=await import('../src/prologue/store.ts');
 const {enterBoss}=await import('./altarHelpers.ts');
 const values=new Map<string,string>();
 const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 let store=createPrologueStore(storage);
 enterBoss(store);
 store.getState().enterRite();
 const act=(action:RiteAction,p=entrance)=>store.getState().riteAct(action,p);
 const skip=()=>{while(store.getState().progress.altarRite?.cue)act({type:'next'});};
 act({type:'awaken'});skip();
 act({type:'deny',word:'sunClaim'},anchors.right);
 act({type:'insert',slot:'right',word:'darkness'},anchors.right);skip();
 const frame={phase:'strike' as const,rect:{x:350,y:450,w:160,h:122},progress:1,column:false,harmless:false,age:10,active:300};
 for(const time of [10000,10100,11100,12100])store.getState().riteHit(entrance,frame,time);
 assert.equal(store.getState().progress.dungeon.stability,0);
 store=createPrologueStore(storage);assert.equal(store.getState().error,null);
 store.getState().retry();
 assert.equal(store.getState().progress.dungeon.stability,3);
 assert.equal(cutRite(store.getState().progress.altarRite!).right,true);
 act({type:'deny',word:'betrayalClaim'},anchors.left);
 act({type:'insert',slot:'left',word:'merit'},anchors.left);skip();
 act({type:'collapse'});skip();act({type:'award'});
 act({type:'mission'},anchors.mission);skip();
 act({type:'insert',slot:'mission',word:'apostle'},anchors.mission);
 act({type:'stamp'},anchors.mission);
 const stamped=store.getState().progress.editResult;
 assert.ok(stamped);
 store=createPrologueStore(storage);assert.equal(store.getState().error,null);
 assert.equal(store.getState().progress.playableId,'vessel');
 assert.deepEqual(store.getState().progress.editResult,stamped);
 skip();act({type:'handoff'},anchors.mission);skip();act({type:'exit'},anchors.exit);
 assert.equal(store.getState().progress.nodeId,'return_awake');
 assert.equal(store.getState().progress.events.filter(e=>e==='identity_committed').length,1);
});

test('exit and handoff prompts use the same distance as the corresponding action',()=>{
 const r={...migrateRite(emptyAltar()),phase:'possessed' as const,mission:'apostle' as const};
 const edge={x:anchors.exit.x-107,y:anchors.exit.y};
 assert.equal(riteInteraction(r,edge),'exit');
 assert.equal(riteChange(r,{type:'exit'},edge).phase,'returned');
 assert.equal(riteInteraction(r,{...edge,x:edge.x-1}),null);
 assert.equal(riteChange(r,{type:'exit'},{...edge,x:edge.x-1}),r);
 const stamped={...r,phase:'stamped' as const};
 assert.equal(riteInteraction(stamped,anchors.mission),'handoff');
 assert.equal(riteChange(stamped,{type:'handoff'},anchors.mission).phase,'possessed');
});
