import {knowsDenial,nearChapelScript} from './powers';
import {PowerAward} from './PowerAward';
import {DungeonHud, type DungeonSettings} from './DungeonHud';
import {chapel} from './chapel';
import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type Phaser from 'phaser';
import type { DungeonObject, Point } from '../dungeon/model';
import type { SideScrollScene } from './SideScrollScene';
import { corridor } from './corridor';
import type { CorridorSlot } from './corridor';
import { dungeon, narration, keywords } from './content';
import { inkUI } from './strikes';
import type { InkStroke, Realm } from './strikes';
import { stageInput } from './stageInput';
import type { PrologueStore } from './store';

export function PrologueDungeon({store,reduced,onTitle,toggleEffects}:DungeonSettings & {store:PrologueStore}) {
 const [selected,setSelected]=useState<string|null>(null);const selectedRef=useRef<string|null>(null);selectedRef.current=selected;
 const p=useStore(store,s=>s.progress),error=useStore(store,s=>s.actionError);
 const host=useRef<HTMLDivElement>(null),scene=useRef<SideScrollScene|null>(null),busy=useRef(false);
 const [pause,setPause]=useState(false),[nearby,setNearby]=useState<DungeonObject|null>(null),[loaded,setLoaded]=useState(false),[loadError,setLoadError]=useState(false);
 const [notice,setNotice]=useState(''),[performing,setPerforming]=useState(false);
 const [preview,setPreview]=useState<{room:string;realm:Realm}|null>(null);
 const [learned,learn]=useState<string[]>([]);
 const lesson=p.dungeon.roomId==='betrayal'&&!p.corridor.bridgeWord&&!p.cue?'insert':null;
 const award=lesson&&!learned.includes(lesson)?lesson:null;
 const dismiss=()=>{if(award)learn(list=>[...list,award]);requestAnimationFrame(focus);};
 const latest=useRef({p,award,pause,reduced,performing});latest.current={p,award,pause,reduced,performing};
 const focus=()=>host.current?.focus();
 const checkpoint=()=>{if(scene.current)store.getState().checkpoint(scene.current.position());};
 const interact=(o:DungeonObject,point:Point)=>{
  if(busy.current)return;
  const before=store.getState().progress;
  if(o.id==='final_threshold'&&before.environment.identity==='placed'&&scene.current){
   const instance=scene.current;busy.current=true;setPerforming(true);
   instance.collapse(()=>{if(scene.current!==instance)return;if(before.dungeon.roomId==='betrayal'&&['trust_bridge','betrayal_door'].includes(o.id)){insert(o.id==='trust_bridge'?'bridge':'door',false,point);return;}
  setNotice(store.getState().touch(o.id,null,false,point)??'');busy.current=false;setPerforming(false);});return;
  }
  if(before.dungeon.roomId==='betrayal'&&['trust_bridge','betrayal_door'].includes(o.id)){insert(o.id==='trust_bridge'?'bridge':'door',false,point);return;}
  const feedback=store.getState().touch(o.id,null,false,point);
  setNotice(feedback===chapel.ui.collect||feedback===chapel.ui.insert?'':feedback??'');
 };
 const insert=(slot:CorridorSlot,remove:boolean,point:Point,word=selectedRef.current)=>{
  if(busy.current)return;
  const message=store.getState().touch(slot==='bridge'?'trust_bridge':'betrayal_door',word,remove,point);setNotice(message===corridor.ui.near||message===corridor.ui.safe||message===corridor.ui.missing?message:'');
  if(message===corridor.ui.wrong)scene.current?.rejectWord(slot,keywords.find(k=>k.id===word)?.label??'…');
 };
 const insertRef=useRef(insert);insertRef.current=insert;
 const edit=(stroke:InkStroke|null,point:Point)=>{if(busy.current)return;setNotice(store.getState().editStroke(store.getState().progress.dungeon.roomId,stroke,point)??'');};
 const interactRef=useRef(interact),editRef=useRef(edit);interactRef.current=interact;editRef.current=edit;
 useEffect(()=>{
  let disposed=false,game:Phaser.Game|undefined;const element=host.current!;
  const paused=()=>!!latest.current.award||latest.current.performing||latest.current.pause||!!latest.current.p.cue||latest.current.p.dungeon.stability===0||document.hidden||!element.contains(document.activeElement);
  void Promise.all([import('phaser'),import('./SideScrollScene'),document.fonts.load('400 28px "Memory Serif"').catch(()=>[])]).then(([{default:Phaser},{SideScrollScene}])=>{
   if(disposed)return;
   const instance=new SideScrollScene({learnDenial:point=>store.getState().learnDenial(point),read:()=>store.getState().progress,paused,reduced:()=>latest.current.reduced,
    corridor:(slot,remove,pos)=>insertRef.current(slot,remove,pos),interact:(o,pos)=>interactRef.current(o,pos),nearby:o=>{if(!disposed)setNearby(o);},checkpoint:pos=>store.getState().checkpoint(pos),
    edit:(stroke,point)=>editRef.current(stroke,point),preview:realm=>{if(!disposed)setPreview(realm?{room:store.getState().progress.dungeon.roomId,realm}:null);},
    fall:()=>{store.getState().fall();setNotice(inkUI.safe);},ready:()=>{if(!disposed){setLoaded(true);element.focus();}}
   });scene.current=instance;
   game=new Phaser.Game({type:Phaser.AUTO,parent:element,input:stageInput(element),width:1280,height:720,backgroundColor:'#18131b',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},physics:{default:'arcade',arcade:{gravity:{x:0,y:0},debug:false}},audio:{noAudio:true},scene:[instance]});
  }).catch(()=>{if(!disposed)setLoadError(true);});
  const save=()=>{if(scene.current)store.getState().checkpoint(scene.current.position());};window.addEventListener('pagehide',save);window.addEventListener('blur',save);
  return()=>{disposed=true;window.removeEventListener('pagehide',save);window.removeEventListener('blur',save);scene.current=null;game?.destroy(true);element.replaceChildren();};
 },[store]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),2200);return()=>clearTimeout(timer);},[notice]);
 const room=dungeon.rooms.find(r=>r.id===p.dungeon.roomId)!;
 const isCorridor=room.id==='betrayal';
 const available=keywords.filter(k=>p.keywords.includes(k.id));
 const disabled=!loaded||!!p.cue||performing||pause||p.dungeon.stability===0;
 const pauseGame=()=>{scene.current?.cancelInk();checkpoint();setPause(true);};
 return <section className="pro-dungeon side-dungeon strike-dungeon" onKeyDown={e=>{
  if(award&&!pause){if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)dismiss();}return;}

  if(performing||pause)return;
  if(p.cue&&e.target===host.current&&['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();store.getState().cueNext();return;}
  if(isCorridor&&!disabled){if(/^[1-5]$/.test(e.key)){const word=available[Number(e.key)-1];if(word){setSelected(word.id);e.preventDefault();}return;}if(e.key.toLowerCase()==='r'){e.preventDefault();scene.current?.removeCorridor();return;}}
  if(room.id==='chapel'&&e.key.toLowerCase()==='r'&&p.chapel.inserted&&!disabled){e.preventDefault();if(scene.current)setNotice(store.getState().touch('chapel_slot',null,true,scene.current.position())??'');return;}
  if(e.key==='Escape'){e.stopPropagation();pauseGame();}
 }}>
  <DungeonHud progress={p} title={room.name} life={p.dungeon.stability} reduced={reduced} toggleEffects={toggleEffects}
    paused={pause} pause={pauseGame} resume={()=>{setPause(false);requestAnimationFrame(focus);}} onTitle={onTitle}>
    <p>{isCorridor?corridor.ui.keyboard:inkUI.keyboard}</p>
    <p>{isCorridor?corridor.ui.hint:inkUI.hint}</p>
    {!isCorridor&&<p>{chapel.ui.hint}</p>}
    <p>{corridor.ui.limit}</p>
    {isCorridor&&<blockquote>{corridor.record}<br/>{corridor.intro.join(' ')}</blockquote>}
  </DungeonHud>
  {award&&loaded&&!pause&&<PowerAward kind={award} close={dismiss}/>}
  <div className="dungeon-frame side-frame">
   <div ref={host} className="phaser-host" tabIndex={0} role="application" aria-label={isCorridor?'배신의 회랑. 단어를 빈칸으로 끌거나 숫자로 선택 후 E 삽입, R 회수. 좌우 이동, Space 점프.':"심상세계. 좌우 이동, Space 점프. Q 유지 후 드래그로 부정. F와 방향키로도 편집. E 조사, R 취소선 복원."} onPointerDownCapture={focus} onDragLeave={()=>scene.current?.dragWord()} onDragOver={e=>{if(!disabled){e.preventDefault();scene.current?.dragWord(e.clientX,e.clientY);}}} onDrop={e=>{e.preventDefault();scene.current?.dragWord();if(disabled)return;if(room.id==='chapel'){focus();if(e.dataTransfer.getData('text/saibi-word')==='darkness'&&scene.current?.dropChapel(e.clientX,e.clientY))setNotice(store.getState().touch('chapel_slot','darkness',false,scene.current.position())??'');return;}if(!isCorridor)return;const word=e.dataTransfer.getData('text/saibi-word');if(!available.some(k=>k.id===word))return;focus();const target=scene.current?.dropCorridor(e.clientX,e.clientY);if(target&&scene.current)insert(target,false,scene.current.position(),word);}}/>
   {!loaded&&<div className="dungeon-loading">{loadError?'무대를 불러오지 못했습니다. 새로고침해 주세요.':'기억의 문장을 펼치는 중…'}</div>}
   {!pause&&!p.cue&&loaded&&!performing&&!preview&&nearby&&
     !(nearby.id==='trust_bridge'&&p.corridor.bridgeWord)&&
     !(nearby.id==='betrayal_door'&&p.corridor.doorWord)&&
     !(nearby.id==='chapel_slot'&&!p.chapel.collected)&&<div className="side-context"><button onClick={()=>{focus();if(scene.current)interact(nearby,scene.current.position());}}><kbd>E</kbd> {nearby.title}</button></div>}
   {(notice||error)&&!p.cue&&!pause&&<p className="side-notice" role="status">{error??notice}</p>}
   {loaded&&!pause&&!p.cue&&room.id==='chapel'&&knowsDenial(p)&&nearChapelScript(p.dungeon.position)&&!p.ink.chapel&&!p.chapel.collected&&<div className="denial-tip"><kbd>Q</kbd> 부정 · 드래그</div>}
   {p.cue?.id==='chapel_denial'&&p.cue.index===3&&!pause&&<button className="power-award"
     onClick={()=>{store.getState().cueNext();requestAnimationFrame(focus);}}>
     <img alt="" src={import.meta.env.BASE_URL+'assets/prologue/hand.svg'}/>
     <img alt="" src={import.meta.env.BASE_URL+'assets/prologue/quill.svg'}/>
     <small>권능 습득</small><strong>Ⅱ. 부정</strong>
     <span>{narration.chapel_denial[3]}</span><kbd>Q 유지 + 마우스 드래그　◇</kbd>
   </button>}
   {p.cue&&!pause&&!(p.cue.id==='chapel_denial'&&p.cue.index===3)&&<button className="dungeon-caption" key={p.cue.id+p.cue.index}
    onClick={()=>{store.getState().cueNext();requestAnimationFrame(focus);}}>
    {narration[p.cue.id][p.cue.index]} <span aria-hidden="true">◇</span>
   </button>}
   {p.dungeon.stability===0&&!p.cue&&<div className="pro-overlay"><article className="pro-paper"><h2>접힌 무대 펼치기</h2><p>{isCorridor?corridor.ui.retry:''}</p><button onClick={()=>{store.getState().retry();focus();}}>이 구역에서 다시 시작</button></article></div>}
  </div>
  {!award&&!p.cue&&!pause&&loaded&&p.dungeon.stability>0&&<div className="word-tray" onDragEnd={()=>{scene.current?.dragWord();focus();}}>
    {isCorridor?available.map((k,i)=><button key={k.id} disabled={disabled} draggable={!disabled}
      aria-pressed={selected===k.id} onDragStart={e=>{setSelected(k.id);e.dataTransfer.setData('text/saibi-word',k.id);}}
      onClick={()=>{setSelected(k.id);focus();}}><kbd>{i+1}</kbd> {k.label}</button>):
      p.chapel.collected&&<button disabled={disabled} draggable={!p.chapel.inserted}
        onDragStart={e=>e.dataTransfer.setData('text/saibi-word','darkness')}
        onClick={()=>{focus();if(scene.current)setNotice(store.getState().touch('chapel_slot','darkness',p.chapel.inserted,scene.current.position())??'');}}>
        {p.chapel.inserted?'어둠 뽑기':chapel.memory.word}
      </button>}
  </div>}
 </section>;
}
