import {PowerAward} from './PowerAward';
import {DungeonHud, type DungeonSettings} from './DungeonHud';
import {useEffect,useRef,useState} from 'react';
import {useStore} from 'zustand';
import type Phaser from 'phaser';
import type {PrologueStore} from './store';
import type {AltarScene} from './AltarScene';
import {altarBoss as data} from './altarBoss';
import type {AltarAction} from './altarBoss';
import {stageInput} from './stageInput';
export function AltarDungeon({store,reduced,onTitle,toggleEffects}:DungeonSettings & {store:PrologueStore}){
 const p=useStore(store,s=>s.progress);
 const host=useRef<HTMLDivElement>(null),scene=useRef<AltarScene|null>(null);
 const [paused,setPaused]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[notice,setNotice]=useState(''),[near,setNear]=useState<AltarAction|null>(null),[hold,setHold]=useState(0);
 const [learned,learn]=useState<string[]>([]);
 const lesson=p.altarCue?.index===0 && (p.altarCue.id==='intro'?'swap':p.altarCue.id==='torn'?'seal':null);
 const award=lesson&&!learned.includes(lesson)?lesson:null;
 const dismiss=()=>{if(award)learn(list=>[...list,award]);requestAnimationFrame(focus);};
 const latest=useRef({p,award,paused,reduced});latest.current={p,award,paused,reduced};
 const focus=()=>host.current?.focus();
 useEffect(()=>{let disposed=false,game:Phaser.Game|undefined;const element=host.current!;
  void Promise.all([import('phaser'),import('./AltarScene'),document.fonts.load('400 24px "Memory Serif"').catch(()=>[])]).then(([{default:Phaser},{AltarScene}])=>{
   if(disposed)return;
   const instance=new AltarScene({read:()=>store.getState().progress,reduced:()=>latest.current.reduced,paused:()=>!!latest.current.award||latest.current.paused||!!latest.current.p.altarCue||!!latest.current.p.cue||latest.current.p.dungeon.stability===0||document.hidden||!element.contains(document.activeElement),act:(id,pos,remove)=>setNotice(store.getState().altarAct(id,pos,remove)??''),editInk:(id,stroke,pos)=>setNotice(store.getState().altarEditInk(id,stroke,pos)??''),hit:(pos,t,now)=>store.getState().altarHit(pos,t,now),checkpoint:pos=>store.getState().checkpoint(pos),prompt:(id,value)=>{if(!disposed){setNear(id);setHold(value);}},ready:()=>{if(!disposed){setReady(true);element.focus();}}});scene.current=instance;
   game=new Phaser.Game({type:Phaser.AUTO,parent:element,width:1280,height:720,backgroundColor:'#18131b',input:stageInput(element),scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},physics:{default:'arcade',arcade:{gravity:{x:0,y:0},debug:false}},audio:{noAudio:true},scene:[instance]});
  }).catch(()=>{if(!disposed)setFailed(true);});
  const save=()=>{scene.current?.cancelEdit();if(scene.current)store.getState().checkpoint(scene.current.position());};window.addEventListener('pagehide',save);window.addEventListener('blur',save);
  return()=>{disposed=true;window.removeEventListener('pagehide',save);window.removeEventListener('blur',save);scene.current=null;game?.destroy(true);element.replaceChildren();};
 },[store]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),2200);return()=>clearTimeout(t);},[notice]);
 const stop=()=>{scene.current?.cancelEdit();if(scene.current)store.getState().checkpoint(scene.current.position());setPaused(true);};
 const label=near==='identity'&&p.altar.inserted?'새 정체성 뽑기':data.objects.find(o=>o.id===near)?.label;
 return <section className="pro-dungeon side-dungeon altar-boss" onKeyDown={e=>{
  if(award&&!paused){if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)dismiss();}return;}
if(p.altarCue&&e.target===host.current&&['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();store.getState().altarNext();return;}
  if(e.key==='Escape'){e.preventDefault();if(paused){setPaused(false);requestAnimationFrame(focus);}else stop();}}}>
  <DungeonHud progress={p} title="이름 없는 제단" life={p.dungeon.stability} reduced={reduced} toggleEffects={toggleEffects}
    paused={paused} pause={stop} resume={()=>{setPaused(false);requestAnimationFrame(focus);}} onTitle={onTitle}>
    <p>{data.ui.hint}</p><p>{data.ui.inkHint}</p><p>{data.ui.inkKeyboard}</p>
    <p>{p.altar.possessed?data.ui.locked:p.altar.inserted?data.ui.takeHand:p.altar.torn?data.ui.needIdentity:data.ui.goal}</p>
    <p>끊어진 근거 {Number(p.altar.reason1)+Number(p.altar.reason2)} / 2</p>
  </DungeonHud>
  {award&&ready&&!paused&&<PowerAward kind={award} close={dismiss}/>}
  <div className="dungeon-frame side-frame"><div ref={host} tabIndex={0} role="application" aria-label="이름 없는 제단. 좌우 이동, Space 점프. Q 유지 후 드래그로 부정. F로 키보드 편집. E 단어 교환. 신념은 E를 길게 눌러 뜯기. R 복원." className="phaser-host" onPointerDownCapture={focus}/>
   {!ready&&<div className="dungeon-loading">{failed?'무대를 불러오지 못했습니다. 새로고침해 주세요.':'천사의 무대를 펼치는 중…'}</div>}
   {ready&&!paused&&!p.altarCue&&p.dungeon.stability>0&&near&&<div className="side-context">{near==='belief'?<p>{data.ui.hold} <progress value={hold} max={1}/></p>:<button onClick={()=>{focus();scene.current?.activate();}}>{near==='light1'||near==='light2'?label:<><kbd>E</kbd> {label}</>}</button>}{p.altar.torn&&!p.altar.inserted&&near==='identity'&&<button onClick={()=>{focus();if(scene.current)setNotice(store.getState().altarAct('belief',scene.current.position(),true)??'');}}>기존 신념 되붙이기</button>}</div>}
   {notice&&!p.altarCue&&!paused&&<p className="side-notice" role="status">{notice}</p>}
   {p.altarCue&&!award&&!paused&&<button className="dungeon-caption" onClick={()=>{store.getState().altarNext();requestAnimationFrame(focus);}}>
     {data.narration[p.altarCue.id][p.altarCue.index]} <span aria-hidden="true">◇</span>
   </button>}
   {p.dungeon.stability===0&&!paused&&<div className="pro-overlay"><article className="pro-paper"><h2>접힌 무대 펼치기</h2><p>{data.ui.retry}</p><button onClick={()=>{store.getState().retry();focus();}}>편집을 유지하고 재도전</button></article></div>}
  </div>
 </section>;
}
