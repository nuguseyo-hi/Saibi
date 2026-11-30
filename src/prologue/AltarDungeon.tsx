import {useEffect,useRef,useState} from 'react';
import {useStore} from 'zustand';
import type Phaser from 'phaser';
import type {PrologueStore} from './store';
import type {AltarScene} from './AltarScene';
import {altarBoss as data} from './altarBoss';
import type {AltarAction} from './altarBoss';
import {stageInput} from './stageInput';
export function AltarDungeon({store,reduced,onTitle}:{store:PrologueStore;reduced:boolean;onTitle:()=>void}){
 const p=useStore(store,s=>s.progress),saveError=useStore(store,s=>s.error);
 const host=useRef<HTMLDivElement>(null),scene=useRef<AltarScene|null>(null);
 const [paused,setPaused]=useState(false),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[notice,setNotice]=useState(''),[near,setNear]=useState<AltarAction|null>(null),[hold,setHold]=useState(0);
 const latest=useRef({p,paused,reduced});latest.current={p,paused,reduced};
 const focus=()=>host.current?.focus();
 useEffect(()=>{let disposed=false,game:Phaser.Game|undefined;const element=host.current!;
  void Promise.all([import('phaser'),import('./AltarScene'),document.fonts.load('400 24px "Memory Serif"').catch(()=>[])]).then(([{default:Phaser},{AltarScene}])=>{
   if(disposed)return;
   const instance=new AltarScene({read:()=>store.getState().progress,reduced:()=>latest.current.reduced,paused:()=>latest.current.paused||!!latest.current.p.altarCue||!!latest.current.p.cue||latest.current.p.dungeon.stability===0||document.hidden||!element.contains(document.activeElement),act:(id,pos,remove)=>setNotice(store.getState().altarAct(id,pos,remove)??''),editInk:(id,stroke,pos)=>setNotice(store.getState().altarEditInk(id,stroke,pos)??''),hit:(pos,t,now)=>store.getState().altarHit(pos,t,now),checkpoint:pos=>store.getState().checkpoint(pos),prompt:(id,value)=>{if(!disposed){setNear(id);setHold(value);}},ready:()=>{if(!disposed){setReady(true);element.focus();}}});scene.current=instance;
   game=new Phaser.Game({type:Phaser.AUTO,parent:element,width:1280,height:720,backgroundColor:'#18131b',input:stageInput(element),scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},physics:{default:'arcade',arcade:{gravity:{x:0,y:0},debug:false}},audio:{noAudio:true},scene:[instance]});
  }).catch(()=>{if(!disposed)setFailed(true);});
  const save=()=>{scene.current?.cancelEdit();if(scene.current)store.getState().checkpoint(scene.current.position());};window.addEventListener('pagehide',save);window.addEventListener('blur',save);
  return()=>{disposed=true;window.removeEventListener('pagehide',save);window.removeEventListener('blur',save);scene.current=null;game?.destroy(true);element.replaceChildren();};
 },[store]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),5000);return()=>clearTimeout(t);},[notice]);
 const stop=()=>{scene.current?.cancelEdit();if(scene.current)store.getState().checkpoint(scene.current.position());setPaused(true);};
 const label=near==='identity'&&p.altar.inserted?'새 정체성 뽑기':data.objects.find(o=>o.id===near)?.label;
 return <section className="pro-dungeon side-dungeon altar-boss" onKeyDown={e=>{if(e.key==='Escape'&&!p.altarCue){e.preventDefault();if(paused){setPaused(false);requestAnimationFrame(focus);}else stop();}}}>
  <div className="pro-dungeon-head"><div><small>III · 텍스트는 정체성이다</small><h1>이름 없는 제단</h1></div><button onClick={stop}>잠시 멈춤</button></div>
  <div className="dungeon-frame side-frame"><div ref={host} tabIndex={0} role="application" aria-label="이름 없는 제단. 좌우 이동, Space 점프. 취소선을 드래그하거나 Q로 집고 방향키로 이동. E 단어 교환. 신념은 E를 길게 눌러 뜯기. R 복원." className="phaser-host" onPointerDownCapture={focus}/>
   {!ready&&<div className="dungeon-loading">{failed?'무대를 불러오지 못했습니다. 새로고침해 주세요.':'천사의 무대를 펼치는 중…'}</div>}
   {ready&&!paused&&!p.altarCue&&p.dungeon.stability>0&&near&&<div className="side-context">{near==='belief'?<p>{data.ui.hold} <progress value={hold} max={1}/></p>:<button onClick={()=>{focus();scene.current?.activate();}}><kbd>E</kbd> {label}</button>}{p.altar.torn&&!p.altar.inserted&&near==='identity'&&<button onClick={()=>{focus();if(scene.current)setNotice(store.getState().altarAct('belief',scene.current.position(),true)??'');}}>기존 신념 되붙이기</button>}</div>}
   {notice&&!p.altarCue&&!paused&&<p className="side-notice" role="status">{notice}</p>}
   {p.altarCue&&!paused&&<div className="side-narration"><small>이야기</small><p>{data.narration[p.altarCue.id][p.altarCue.index]}</p><button onClick={()=>{store.getState().altarNext();requestAnimationFrame(focus);}}>계속 듣기</button></div>}
   {paused&&<div className="pro-overlay"><article className="pro-paper" role="dialog" aria-modal="true" aria-label="제단 일시정지"><h2>{data.ui.paused}</h2><p>{data.ui.hint}</p><p>{data.ui.inkHint}</p><p>{data.ui.inkKeyboard}</p><button autoFocus onClick={()=>{setPaused(false);requestAnimationFrame(focus);}}>계속하기</button><button onClick={onTitle}>타이틀로</button></article></div>}
   {p.dungeon.stability===0&&!paused&&<div className="pro-overlay"><article className="pro-paper"><h2>접힌 무대 펼치기</h2><p>{data.ui.retry}</p><button onClick={()=>{store.getState().retry();focus();}}>편집을 유지하고 재도전</button></article></div>}
  </div>
  <div className="ink-controls"><p>{p.altar.possessed?data.ui.locked:p.altar.inserted?data.ui.takeHand:p.altar.torn?data.ui.needIdentity:data.ui.goal}</p><small>{data.ui.hint}</small><p>{data.ui.inkHint}</p><small>{data.ui.inkKeyboard}</small><p aria-live="polite">생명력 {'♥'.repeat(p.dungeon.stability)}{'♡'.repeat(3-p.dungeon.stability)} · 끊어진 근거 {Number(p.altar.reason1)+Number(p.altar.reason2)} / 2</p>{saveError&&<p role="alert">{saveError}<button onClick={()=>store.getState().retrySave()}>저장 재시도</button></p>}</div>
 </section>;
}
