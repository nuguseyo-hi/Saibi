import {powerCount} from '../src/prologue/powers.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPrologueStore,decodePrologue,PROLOGUE_SAVE_KEY} from '../src/prologue/store.ts';
import {altarBoss as data,emptyAltar,changeAltar,altarLights,altarAttack,altarDamage,altarSurfaces,validAltar,canLandOnAltarPlatform,FLOOR_Y as FLOOR_TOP,altarStart} from '../src/prologue/altarBoss.ts';
import {physics} from '../src/prologue/sideScroll.ts';
const FLOOR_Y=FLOOR_TOP,FLOOR=FLOOR_TOP-44,jump=physics.jumpSpeed**2/(2*physics.gravity)-6;
import {enterBoss,bossAct,finishBossCue,solveBoss,asLegacyGeometry} from './altarHelpers.ts';
function setup(){const values=new Map<string,string>();const storage={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};const s=createPrologueStore(storage);enterBoss(s);return {s,storage,values};}
test('light circuits stop current damage immediately and only the second circuit awakens after reason one',()=>{
 let s=emptyAltar();const slam={x:data.attack.slam.x+data.attack.slam.w/2,y:FLOOR},time=data.attack.warmupMs+data.attack.warningMs+10;
 assert.equal(altarAttack(s,0).phase,'warmup');assert.equal(altarAttack(s,data.attack.warmupMs+10).phase,'warning');assert.equal(altarDamage(s,slam,time),true);assert.equal(altarDamage(s,{x:data.objects[0].x,y:FLOOR},time),false);
 s=changeAltar(s,'light1').state;assert.equal(altarAttack(s,time).phase,'off');assert.equal(altarDamage(s,slam,time),false);
 s=changeAltar(s,'reason1').state;assert.deepEqual(altarLights(s),{first:false,second:true});assert.equal(altarAttack(s,0).phase,'warmup');s=changeAltar(s,'light2').state;assert.equal(altarAttack(s,time).phase,'off');
});
test('the second pattern traverses columns and includes real cover and safe editing positions',()=>{
 const s={...emptyAltar(),light1Off:true,reason1:true};const a=data.attack,t=a.warmupMs+a.warningMs+5,cycle=a.warningMs+a.activeMs+a.restMs;
 assert.equal(altarAttack(s,t).rect?.x,a.columns[0].x);assert.equal(altarAttack(s,t+cycle).rect?.x,a.columns[1].x);const col=a.columns.findIndex(c=>data.cover.some(v=>v.x>=c.x&&v.x+v.w<=c.x+c.w));assert.ok(col>=0);const cover=data.cover.find(v=>v.x>=a.columns[col].x&&v.x+v.w<=a.columns[col].x+a.columns[col].w)!;assert.equal(altarDamage(s,{x:cover.x+cover.w/2,y:FLOOR},t+cycle*col),false);assert.equal(altarDamage(s,{x:a.columns[col].x+18,y:FLOOR},t+cycle*col),true);
 const light2=data.objects.find(o=>o.id==='light2')!;for(let i=0;i<8;i++)assert.equal(altarDamage(s,light2,t+cycle*i),false);
});
test('ordered reasons and protected belief reject shortcuts; input during narration cannot commit twice',()=>{
 const {s}=setup();const before=structuredClone(s.getState().progress);bossAct(s,'reason1');bossAct(s,'reason2');bossAct(s,'hand');assert.deepEqual(s.getState().progress,before);
 bossAct(s,'belief');assert.equal(s.getState().progress.altarCue?.id,'protected');bossAct(s,'light1');assert.equal(s.getState().progress.altar.light1Off,false);finishBossCue(s);
 bossAct(s,'light1');bossAct(s,'reason1');assert.equal(s.getState().progress.altarCue?.id,'second');const cue=structuredClone(s.getState().progress);bossAct(s,'reason1');assert.deepEqual(s.getState().progress,cue);
});
test('every boss checkpoint restores and final hand commits exactly once before physical exit',()=>{
 const {s,storage}=setup();for(const id of ['light1','reason1','light2','reason2','belief','identity','hand'] as const){bossAct(s,id);const restored=createPrologueStore(storage);assert.equal(restored.getState().error,null,id);assert.deepEqual(restored.getState().progress.altar,s.getState().progress.altar);finishBossCue(s);}
 assert.equal(s.getState().progress.playableId,'inquisitor');assert.equal(s.getState().progress.phase,'dungeon');assert.equal(s.getState().progress.editResult?.afterText,data.identity);const done=structuredClone(s.getState().progress);bossAct(s,'hand');bossAct(s,'identity',true);assert.deepEqual(s.getState().progress,done);bossAct(s,'exit');assert.equal(s.getState().progress.nodeId,'return_0');assert.equal(s.getState().progress.events.filter(e=>e==='identity_committed').length,1);
});
test('identity, belief and reasons can be restored in reverse order before final confirmation',()=>{
 const {s}=setup();solveBoss(s);bossAct(s,'reason2',true);assert.equal(s.getState().progress.altar.reason2,true);
 bossAct(s,'identity',true);bossAct(s,'belief',true);bossAct(s,'reason2',true);assert.equal(s.getState().progress.altar.reason2,false);bossAct(s,'reason1',true);assert.equal(s.getState().progress.altar.reason1,false);bossAct(s,'light1',true);assert.equal(altarLights(s.getState().progress.altar).first,true);assert.equal(s.getState().progress.editResult,null);
});
test('damage immunity, death, retry and reload preserve completed evidence',()=>{
 const {s,storage}=setup();bossAct(s,'light1');bossAct(s,'reason1');finishBossCue(s);const hit={x:data.attack.columns[0].x+20,y:FLOOR},t=data.attack.warmupMs+data.attack.warningMs+5;
 s.getState().altarHit(hit,t,10000);s.getState().altarHit(hit,t,10100);assert.equal(s.getState().progress.dungeon.stability,2);
 s.getState().altarHit(hit,t,11001);s.getState().altarHit(hit,t,12002);assert.equal(s.getState().progress.dungeon.stability,0);bossAct(s,'light2');assert.equal(s.getState().progress.altar.light2Off,false);
 const restored=createPrologueStore(storage);assert.equal(restored.getState().error,null);restored.getState().retry();assert.equal(restored.getState().progress.altar.reason1,true);assert.equal(restored.getState().progress.dungeon.stability,3);assert.deepEqual(restored.getState().progress.dungeon.position,altarStart);
});
test('remote or nonfinite inputs and tampered saves are rejected without overwriting stored data',()=>{
 const {s,storage,values}=setup();const before=structuredClone(s.getState().progress);s.getState().altarAct('light1',{x:2700,y:576});s.getState().altarAct('light1',{x:NaN,y:576});assert.deepEqual(s.getState().progress,before);
 const raw=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);raw.state.altar.torn=true;const broken=JSON.stringify(raw);values.set(PROLOGUE_SAVE_KEY,broken);const copy=createPrologueStore(storage);assert.ok(copy.getState().error);copy.getState().retrySave();assert.equal(values.get(PROLOGUE_SAVE_KEY),broken);assert.equal(validAltar({...emptyAltar(),possessed:true}),false);
});
test('chapel-5 migration preserves earlier rooms and restarts only the obsolete unfinished altar',()=>{
 const {s,values}=setup();const raw=asLegacyGeometry(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!));raw.contentVersion='first-act-chapel-5';delete raw.state.altar;delete raw.state.altarCue;raw.state.environment.identity='placed';raw.state.phase='core';
 const migrated=decodePrologue(JSON.stringify(raw));assert.deepEqual(migrated.altar,emptyAltar());assert.equal(migrated.phase,'dungeon');assert.deepEqual(migrated.chapel,s.getState().progress.chapel);assert.deepEqual(migrated.corridor,s.getState().progress.corridor);
});
test('every staircase rise fits the existing jump and the wing path appears only after both reasons',()=>{
 const s=emptyAltar(),floors=altarSurfaces(s);assert.equal(floors.length,data.platforms.length);const open=altarSurfaces({...s,reason1:true,reason2:true});assert.equal(open.length,floors.length+data.wings.length);
 for(const stairs of [data.platforms.slice(1),data.wings])for(let i=1;i<stairs.length;i++)assert.ok(stairs[i-1].y-stairs[i].y<=jump);
 const sign=data.objects.find(o=>o.id==='belief')!;assert.ok(data.wings.at(-1)!.x<=sign.x&&data.wings.at(-1)!.x+data.wings.at(-1)!.w>=sign.x);assert.equal(data.wings.at(-1)!.y,sign.y+44);
 assert.ok(data.platforms[0].y-data.platforms[1].y<=jump&&data.platforms[0].y-data.wings[0].y<=jump);
});

test('already confirmed chapel-5 identity and name survive migration with their original recorded text',async()=>{
 const {s,values}=setup();solveBoss(s);bossAct(s,'hand');finishBossCue(s);bossAct(s,'exit');
 const {identityEvent}=await import('../src/prologue/content.ts');const {commitDraft}=await import('../src/domain/mind/editing.ts');
 const old=asLegacyGeometry(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!));old.contentVersion='first-act-chapel-5';delete old.state.altar;delete old.state.altarCue;old.state.editResult=commitDraft(identityEvent,{identity:'apostle'},'first-identity').result;old.state.playableId='vessel';
 const restored=decodePrologue(JSON.stringify(old));assert.equal(restored.altar.possessed,true);assert.equal(restored.nodeId,'return_0');assert.deepEqual(restored.editResult,old.state.editResult);assert.equal(restored.playableId,'inquisitor');
});

test('raised altar platforms permit return underneath and upward jumps but catch descending feet',()=>{
 for(const r of [...data.platforms.filter(r=>r.y<FLOOR_Y),...data.wings]){
  assert.equal(canLandOnAltarPlatform(FLOOR_Y,0,r.y),false,'walking under a raised platform');
  assert.equal(canLandOnAltarPlatform(r.y-10,-100,r.y),false,'jumping through the underside');
  assert.equal(canLandOnAltarPlatform(r.y+40,100,r.y),false,'already below the top must not snap upward');
  assert.equal(canLandOnAltarPlatform(r.y-5,120,r.y),true,'landing from above');
  assert.equal(canLandOnAltarPlatform(r.y,0,r.y),true,'standing on the platform');
 }
 assert.equal(canLandOnAltarPlatform(FLOOR_Y,10,FLOOR_Y),true,'ground remains solid');
});

test('physical altar ink commits geometry and coverage together; button actions cannot toggle light',async()=>{
 const {altarInkAcross,altarInkPark}=await import('../src/prologue/altarInk.ts');
 const {s,storage}=setup(),point=data.objects.find(o=>o.id==='light1')!;
 const before=structuredClone(s.getState().progress);s.getState().altarAct('light1',point);assert.deepEqual(s.getState().progress,before);
 const line=altarInkAcross('light1');s.getState().altarEditInk('light1',line,point);assert.equal(s.getState().progress.altar.light1Off,true);const saved=structuredClone(s.getState().progress.altarStrokes);line.a.x=NaN;
 assert.deepEqual(createPrologueStore(storage).getState().progress.altarStrokes,saved);
 const partial={a:{x:340,y:220},b:{x:340,y:270}};s.getState().altarEditInk('light1',partial,point);assert.equal(s.getState().progress.altar.light1Off,false);assert.deepEqual(s.getState().progress.altarStrokes.light1,partial);
 s.getState().altarEditInk('light1',altarInkPark('light1'),point);assert.equal(s.getState().progress.altar.light1Off,false);
});
test('invalid, remote, locked and narration-time stroke commits preserve saved progress',async()=>{
 const {altarInkAcross}=await import('../src/prologue/altarInk.ts');const {s}=setup(),point=data.objects.find(o=>o.id==='light1')!;
 const original=structuredClone(s.getState().progress);s.getState().altarEditInk('light1',{a:{x:NaN,y:200},b:{x:400,y:200}},point);s.getState().altarEditInk('light1',altarInkAcross('light1'),{x:2600,y:576});s.getState().altarEditInk('light2',altarInkAcross('light2'),data.objects.find(o=>o.id==='light2')!);assert.deepEqual(s.getState().progress,original);
 bossAct(s,'light1');bossAct(s,'reason1');const cue=structuredClone(s.getState().progress);s.getState().altarEditInk('light1',altarInkAcross('light1'),point);assert.deepEqual(s.getState().progress,cue);
 finishBossCue(s);bossAct(s,'light2');bossAct(s,'reason2');finishBossCue(s);bossAct(s,'belief');finishBossCue(s);const torn=structuredClone(s.getState().progress);s.getState().altarEditInk('light1',altarInkAcross('light1'),point);assert.deepEqual(s.getState().progress,torn);
});
test('altar-6 saves acquire matching physical strokes without resetting evidence or possession',async()=>{
 const {altarInkOff}=await import('../src/prologue/altarInk.ts');const {s,values}=setup();solveBoss(s);bossAct(s,'hand');finishBossCue(s);
 const old=asLegacyGeometry(JSON.parse(values.get(PROLOGUE_SAVE_KEY)!));old.contentVersion='first-act-altar-6';delete old.state.altarStrokes;const restored=decodePrologue(JSON.stringify(old));
 assert.deepEqual(restored.altar,s.getState().progress.altar);assert.deepEqual(restored.editResult,s.getState().progress.editResult);assert.equal(altarInkOff('light1',restored.altarStrokes.light1),true);assert.equal(altarInkOff('light2',restored.altarStrokes.light2),true);
 const bad=JSON.parse(values.get(PROLOGUE_SAVE_KEY)!);bad.state.altarStrokes.light1.a.x=-999;assert.throws(()=>decodePrologue(JSON.stringify(bad)));bad.state.altarStrokes=restored.altarStrokes;bad.state.altar.light1Off=false;assert.throws(()=>decodePrologue(JSON.stringify(bad)));
});
test('exit requires possession and completed narration; successful exit cannot commit twice',()=>{
 const {s}=setup();bossAct(s,'exit');assert.equal(s.getState().progress.phase,'dungeon');solveBoss(s);bossAct(s,'hand');bossAct(s,'exit');assert.equal(s.getState().progress.phase,'dungeon');finishBossCue(s);bossAct(s,'exit');assert.equal(s.getState().progress.nodeId,'return_0');const done=structuredClone(s.getState().progress);bossAct(s,'exit');assert.deepEqual(s.getState().progress,done);
});

test('engraving survives restoring the original belief without committing identity',()=>{
 const {s,storage}=setup();
 assert.equal(powerCount(s.getState().progress),3);
 solveBoss(s);bossAct(s,'identity',true);bossAct(s,'belief',true);
 const p=createPrologueStore(storage).getState().progress;
 assert.equal(p.altar.torn,false);
 assert.equal(powerCount(p),4);
 assert.equal(p.editResult,null);
});
