import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {useStore} from 'zustand';
import {Guide} from './BackstageScreen';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import {
 CHAPEL_WIDTH,DOOR,LOWER,MEMORY,SHAFT,UPPER,VIEW_W,chapelFloors,chapelMotion,chapelRealm,chapelRightEdge,
 chapelScript,nearChapelDoor,nearChapelMemory,nearPrayer,paperStairs,prayers,safeChapelPoint,walkChapel
} from './lastChapel';
import type {ChapelMotion,ChapelWord,LastChapelSave} from './lastChapel';
import {ChapelBackdrop,ChapelLighting,ChapelMemory,ChapelRelics,ChapelStairs,ChapelStars,worldAt,worldX,worldY} from './LastChapelArt';
import {revealEase} from './stageReveal';
import {ChapelSound} from './lastChapelSound';
import {HouseCurtain} from './HouseCurtain';
import {closingHouseCurtainAt} from './theatreMotion';
import type {PrologueStore} from './store';
import './lastChapel.css';

const puppet='/assets/prologue/dungeon-v2/';
const STEP_TIME=.20, REVEAL_TIME=2.1, APPEAR_TIME=.95;
const limit=(n:number,max:number)=>Math.min(max,Math.max(0,n));
interface Frame {
 actor:ChapelMotion;camX:number;camY:number;intro:number;reveal:number;
 construction:number;sunFall:number;loss:number;follower:ChapelMotion;hand:number;exit:number;
}
function frameFor(save:LastChapelSave):Frame{
 const realm=chapelRealm(save),p=safeChapelPoint(save,save,paperStairs.length);
 return {
  actor:chapelMotion(p),camX:limit(p.x-452,chapelRightEdge(save)-VIEW_W),camY:limit(p.y-515,LOWER-515),
  intro:save.seen.includes('arrival')?APPEAR_TIME:0,reveal:realm.dark&&save.seen.includes('darkness')?REVEAL_TIME:0,
  construction:realm.stairs?paperStairs.length*STEP_TIME:0,sunFall:realm.sun?0:1,loss:realm.mercy?0:1,
  follower:chapelMotion({x:Math.max(MEMORY.x,p.x-125),y:p.y>UPPER+100?p.y:LOWER}),hand:save.ascentSeen?1:0,exit:0
 };
}
const cloneFrame=(f:Frame):Frame=>({...f,actor:{...f.actor},follower:{...f.follower}});
export function LastChapel({store,reduced,onTitle,toggleEffects}:DungeonSettings&{store:PrologueStore}){
 const progress=useStore(store,s=>s.progress),save=progress.lastChapel!;
 const model=useRef<Frame|null>(null);if(!model.current)model.current=frameFor(save);
 const [f,draw]=useState(()=>cloneFrame(model.current!));
 const [gray,setGray]=useState(false),[paused,setPaused]=useState(false),[hover,setHover]=useState<ChapelWord|null>(null);
 const host=useRef<HTMLDivElement>(null),keys=useRef(new Set<string>()),jump=useRef(false),audio=useRef<ChapelSound|null>(null);
 const settings=useRef({gray,paused,reduced});settings.current={gray,paused,reduced};
 const scene=chapelRealm(save),built=Math.min(paperStairs.length,Math.floor(f.construction/STEP_TIME+1e-5));
 const cue=save.dialogue[0];
 const frozen=paused||gray||Boolean(cue)||f.exit>0||f.intro<APPEAR_TIME;
 const clear=()=>{keys.current.clear();jump.current=false;};
 const focus=()=>host.current?.focus();
 const paint=()=>draw(cloneFrame(model.current!));
 const savePosition=()=>{if(model.current)store.getState().lastChapelCheckpoint(model.current.actor);};
 const toggleGray=()=>{clear();setGray(v=>!v);setHover(null);focus();};
 const unlockAudio=()=>{try{audio.current??=new ChapelSound();audio.current.resume();}catch{/* The scene also plays without sound. */}};
 useEffect(()=>{
  focus();
  const blur=()=>{clear();setPaused(true);savePosition();};
  const hidden=()=>{if(document.hidden)blur();};
  window.addEventListener('blur',blur);window.addEventListener('pagehide',savePosition);
  document.addEventListener('visibilitychange',hidden);
  return ()=>{
   window.removeEventListener('blur',blur);window.removeEventListener('pagehide',savePosition);
   document.removeEventListener('visibilitychange',hidden);
   audio.current?.close();audio.current=null;
  };
 },[store]);
 useEffect(()=>{
  let id=0,last=performance.now(),checkpoint=0;
  const loop=(now:number)=>{
   const game=store.getState(),room=game.progress.lastChapel,r=model.current!;
   if(!room||room.done)return;
   const dt=Math.max(0,Math.min(.036,(now-last)/1000));last=now;
   const flags=settings.current,realm=chapelRealm(room),speech=room.dialogue.length>0;
   if(flags.paused||flags.gray)audio.current?.suspend();
   else{
    audio.current?.resume();
    audio.current?.mix(realm.mirage?3:realm.remaining,realm.prayer,!realm.prayer&&!realm.answer,realm.dark&&r.reveal<.7);
   }
   if(!flags.paused){
    if(!flags.gray){
     r.sunFall=realm.sun?0:Math.min(1,r.sunFall+dt*1.2);
     r.loss=realm.mercy?0:Math.min(1,r.loss+dt*.75);
     if(r.exit>0){
      r.exit+=dt;
      if(r.exit>=.95){game.lastChapelExit(r.actor);return;}
     }else if(r.intro<APPEAR_TIME){
      r.intro=Math.min(APPEAR_TIME,r.intro+(flags.reduced?1:dt));
      if(r.intro>=APPEAR_TIME)game.lastChapelCue('arrival',r.actor);
     }else if(!speech){
      if(realm.dark){
       r.reveal=Math.min(REVEAL_TIME,r.reveal+(flags.reduced?.09:dt));
       if(r.reveal>=REVEAL_TIME&&room.enteredCrypt)game.lastChapelCue('darkness',r.actor);
      }else r.reveal=0;
      if(realm.stairs)r.construction=Math.min(paperStairs.length*STEP_TIME,r.construction+(flags.reduced?.24:dt));
      else r.construction=0;
      const ready=Math.min(paperStairs.length,Math.floor(r.construction/STEP_TIME+1e-5));
      const floors=chapelFloors(room,ready);
      const axis=Number(keys.current.has('KeyD')||keys.current.has('ArrowRight'))-Number(keys.current.has('KeyA')||keys.current.has('ArrowLeft'));
      walkChapel(r.actor,floors,axis,jump.current,dt,chapelRightEdge(room));
      jump.current=false;
      if(realm.hole&&r.actor.y>650&&!room.enteredCrypt)game.lastChapelCue('beneath',r.actor);
      if(room.inspected){
       const seek=Math.max(MEMORY.x,r.actor.x-120);
       const dx=seek-r.follower.x;
       const behind=Math.abs(dx)>25?Math.sign(dx)*.68:0;
       walkChapel(r.follower,floors,behind,false,dt);
       if(ready===paperStairs.length&&r.actor.y<=DOOR.y+40&&r.actor.x>=DOOR.x-195){
        r.hand=Math.min(1,r.hand+dt*1.2);
        if(r.hand===1&&!room.ascentSeen)game.lastChapelCue('hand',r.actor);
       }else if(!room.ascentSeen)r.hand=0;
      }
      checkpoint+=dt;
      if(checkpoint>=2&&r.actor.grounded){checkpoint=0;game.lastChapelCheckpoint(r.actor);}
     }
     const aimX=limit(r.actor.x-452,chapelRightEdge(room)-VIEW_W),aimY=limit(r.actor.y-515,LOWER-515);
     r.camX+=(aimX-r.camX)*(flags.reduced?1:Math.min(1,dt*6));
     r.camY+=(aimY-r.camY)*(flags.reduced?1:Math.min(1,dt*5.1));
    }
    paint();
   }
   id=requestAnimationFrame(loop);
  };
  id=requestAnimationFrame(loop);
  return ()=>cancelAnimationFrame(id);
 },[store]);
 function editWord(id:ChapelWord){
  if(!gray||paused||cue)return;
  const r=model.current!,before=store.getState().progress.lastChapel!;
  store.getState().lastChapelEdit(id,r.actor);
  const next=store.getState().progress.lastChapel!;
  if(next===before)return;
  const realm=chapelRealm(next),old=chapelRealm(before);
  if(!realm.stairs||!old.stairs)r.construction=0;
  if(!realm.sun&&old.sun)r.sunFall=0;
  if(!realm.dark||!old.dark)r.reveal=0;
  if(id==='lost'&&next.erased.includes('lost')&&!before.erased.includes('lost')){
   r.actor.x=(SHAFT.left+SHAFT.right)/2;
   r.actor.y=UPPER;r.actor.grounded=false;r.actor.vy=0;
  }
  clear();focus();paint();
 }
 function act(){
  const r=model.current!,game=store.getState(),room=game.progress.lastChapel!;
  if(cue){game.lastChapelAdvance();focus();return;}
  if(frozen)return;
  if(nearChapelDoor(room,r.actor,built)){r.exit=.01;clear();paint();return;}
  if(!room.inspected&&nearChapelMemory(room,r.actor)){
   game.lastChapelInspect(r.actor);
   r.follower=chapelMotion({x:MEMORY.x-90,y:LOWER});paint();focus();
  }
 }
 const canRead=!save.inspected&&nearChapelMemory(save,f.actor)&&f.reveal>=1.8;
 const canLeave=nearChapelDoor(save,f.actor,built);
 const stairIndex=scene.stairs&&f.actor.x>paperStairs[0].x?paperStairs.reduce((n,step,i)=>f.actor.y<=step.y+4?i:n,-1):-1;
 const opening=!reduced&&f.intro<APPEAR_TIME?1-revealEase(f.intro/APPEAR_TIME):0;
 const introZoom=1-.71*opening;
 const openingPan=(CHAPEL_WIDTH-VIEW_W)*.46*opening;
 const revealZoom=!reduced&&scene.dark&&f.reveal>0&&f.reveal<REVEAL_TIME?1-.12*Math.sin(Math.PI*f.reveal/REVEAL_TIME):1;
 const transform={transform:`scale(${introZoom*revealZoom}) translate(${worldX(-f.camX-openingPan)},${worldY(-f.camY)})`};
 const style={'--remaining':scene.mirage?3:scene.remaining,'--shadow':(3-scene.remaining)/3} as CSSProperties;
 const isLeaving=f.exit>0;
 const cryptVisible=save.enteredCrypt||scene.hole&&f.actor.y>600;
 return <section className="side-dungeon bk-room lc-room">
  <div ref={host} tabIndex={0} role="application" aria-label={chapelScript.title}
   className={['bk-host','lc-host',gray&&'lc-gray',scene.dark&&'lc-dark',cryptVisible&&'lc-discovered',scene.mirage&&'lc-mirage',
    scene.remaining<=1&&'lc-torn',!scene.mercy&&!scene.sun&&'lc-bare',scene.blind&&'lc-blind',
    paused&&'lc-paused',reduced&&'lc-reduced',isLeaving&&'lc-leaving',f.hand>0&&'lc-last-hand'].filter(Boolean).join(' ')}
   style={style} data-x={Math.round(f.actor.x)} data-y={Math.round(f.actor.y)} data-gray={gray} data-dark={scene.dark} data-lights={scene.remaining}
   onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))clear();}}
   onKeyDown={e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||paused)return;
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    if(!gray&&e.code!=='KeyQ')unlockAudio();
    if(e.code==='Escape'){if(gray)toggleGray();else{clear();savePosition();setPaused(true);}return;}
    if(e.code==='KeyQ'&&f.intro>=APPEAR_TIME&&!isLeaving&&(gray||!cue)){toggleGray();return;}
    if(cue){if(e.code==='Enter'||e.code==='Space'||e.code==='KeyE')act();return;}
    if(frozen)return;
    if(e.code==='KeyE'){if(canRead||canLeave)act();return;}
    if(e.code==='Space')jump.current=true;else keys.current.add(e.code);
   }} onKeyUp={e=>keys.current.delete(e.code)}>
   <div className="lc-world" style={transform}>
    <div className="lc-scenery">
     <ChapelBackdrop/>
     <div className="lc-stars" aria-hidden="true" style={{opacity:scene.dark?Math.min(.91,gray?.42:f.reveal*.65):scene.remaining<=1&&!scene.mirage?.3:0}}><ChapelStars/></div>
     <ChapelLighting save={save} hover={hover}/>
     <ChapelRelics save={save} cryptVisible={cryptVisible} sunFall={gray&&!scene.sun?.86:f.sunFall} loss={f.loss}/>
     <div className="lc-crypt-bottom"/>
     {chapelFloors(save,0).filter(r=>r.y<LOWER).map(r=><div key={r.x+':'+r.y} className={r.y===UPPER?'lc-gallery-floor':'lc-return-step'}
      style={{...worldAt(r.x,r.y),width:worldX(r.w),height:worldY(r.h)}} aria-hidden="true"/>)}
     {!scene.hole&&scene.gildedPath&&<div className="lc-gilded-path" style={{...worldAt(SHAFT.left,UPPER),width:worldX(SHAFT.right-SHAFT.left)}} aria-hidden="true"/>}
     {cryptVisible&&<ChapelMemory save={save} clock={f.reveal}/>}
     <ChapelStairs save={save} built={built} forming={(f.construction%STEP_TIME)/STEP_TIME} gray={gray}/>
     <img src={puppet+'robe-side.webp'} alt="" className="lc-actor" style={{...worldAt(f.actor.x,f.actor.y),scale:f.actor.face+' 1'}}/>
     {save.inspected&&<div className="lc-actor lc-follower" aria-hidden="true" style={{...worldAt(f.follower.x+(isLeaving?f.exit*65:0),f.follower.y),scale:f.follower.face+' 1',opacity:isLeaving?Math.max(0,1-f.exit*2):1}}>
      <img className="lc-follower-body" src={puppet+'blond-side.webp'} alt=""/>
      {scene.blind&&<img className="lc-cover-eyes" src="/assets/prologue/theatre-v2/puppet-hand-left.webp" alt=""/>}
     </div>}
     {stairIndex>=0&&<div className="lc-ascent-thought" style={worldAt(f.actor.x-110,f.actor.y-173)}>{chapelScript.climb[Math.min(3,Math.floor(stairIndex/2))]}</div>}
     {f.hand>0&&!isLeaving&&<div className="lc-hand-memory" style={{...worldAt(DOOR.x-111,DOOR.y-265),opacity:f.hand}}>
      <img src="/assets/prologue/hand.svg" alt=""/><p>{chapelScript.hand}</p></div>}
    </div>
    <div className="lc-words">
     {prayers.map(prayer=>{
      if(prayer.id==='lost'&&!scene.revealLost||prayer.id==='last'&&!save.inspected)return null;
      const active=gray&&!paused&&!cue&&nearPrayer(prayer,f.actor,save);
      const reflow=prayer.id==='last'&&scene.stairs&&!gray;
      return <div key={prayer.id} className={'lc-prayer lc-'+prayer.id} style={{...worldAt(prayer.x,prayer.y),width:worldX(prayer.width)}} data-prayer={prayer.id}>
       {reflow?<div className="lc-reflow">나는 어둠 속의 길을 보았다.</div>:prayer.lines.map((row,i)=><div key={i}>{row.map(([word,id],j)=>id?
        <button type="button" key={id} disabled={!active} aria-pressed={save.erased.includes(id)} data-word={id}
         onMouseEnter={()=>active&&setHover(id)} onMouseLeave={()=>setHover(null)} onFocus={()=>active&&setHover(id)} onBlur={()=>setHover(null)} onClick={()=>editWord(id)}>{word}</button>
        :<span key={j}>{word}</span>)}</div>)}
      </div>;
     })}
    </div>
   </div>
   {scene.blind&&<div className="lc-veil" style={{'--sight':worldX(f.actor.x-f.camX)} as CSSProperties}/>}
   <Guide reduced={reduced||frozen} run={{x:f.actor.x,y:Math.min(560,f.actor.y-f.camY),camera:f.camX,prompt:'',line:null,intro:0,exitTime:0}} message={cue?chapelScript.guide[cue.id][cue.line]:undefined}/>
   <div className="bk-controls lc-controls">
    {cue?<button onClick={act}>Enter　다음 ◇</button>:
    gray?'클릭　부정 · 해제　　Q　돌아가기':
    canLeave?<button onClick={act}><kbd>E</kbd> 문 열기</button>:
    canRead?<button onClick={act}><kbd>E</kbd> 기억 조사</button>:'Q 부정'}
   </div>
   {isLeaving&&!reduced&&<HouseCurtain transition pose={closingHouseCurtainAt(f.exit*1000)}/>}
  </div>
  <DungeonHud title={chapelScript.title} life={progress.dungeon.stability} progress={progress} onlyDenial paused={paused}
   pause={()=>{clear();savePosition();setPaused(true);}} resume={()=>{setPaused(false);requestAnimationFrame(focus);}}
   reduced={reduced} toggleEffects={toggleEffects} onTitle={()=>{savePosition();onTitle();}}>
   <p>A · D 이동　Space 점프　Q 회색세계　클릭 부정 · 해제　E 조사</p>
  </DungeonHud>
 </section>;

}
