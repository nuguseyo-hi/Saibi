import {useEffect,useRef,useState} from 'react';
import {Guide} from './BackstageScreen';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import {PowerAward} from './PowerAward';
import {physics} from './sideScroll';
import {lines,gateFree,type Word} from './vestibule';
import type {PrologueStore} from './store';
import './vestibule.css';

export function Vestibule({store,reduced,onTitle,toggleEffects}:DungeonSettings&{store:PrologueStore}){
 const {progress,learn}=store.getState();
 const s=progress.lesson;
 const gate=s?.stage==='gate', passed=s?.stage==='passed';
 const [x,move]=useState(passed?2150:gate?1460:s?620:160);
 const [height,lift]=useState(0);
 const jump=useRef({height:0,velocity:0});
 const [gray,toggle]=useState(false);
 const [paused,pause]=useState(false);
 const [talk,say]=useState<string[]>(passed&&s.shortcut?lines.praise:[]);
 const [award,gift]=useState(false);
 const host=useRef<HTMLDivElement>(null);
 const keys=useRef(new Set<string>());
 const night=gate||passed||!!s?.erased.includes('sun');
 const cam=Math.min(1170,Math.max(0,x-470));
 const locked=paused||award||!!talk.length;
 const ready=!passed&&!!s&&(gate||(x>=490&&x<=1040));
 const blocked=gate&&s?!gateFree(s):!night;
 const control=gray?'클릭　부정 · 해제　　 Q　돌아가기':ready&&blocked?'Q　회색세계':'A · D　이동　　Space　점프';
 const focus=()=>host.current?.focus();
 function next(){
  if(talk.length===1&&!s)gift(true);
  say(talk.slice(1));
  focus();
 }
 function close(){
  gift(false);learn('start');focus();
 }
 useEffect(()=>{
  if(paused||award)return;
  focus();
  const blur=()=>{keys.current.clear();pause(true);};
  window.addEventListener('blur',blur);
  return ()=>window.removeEventListener('blur',blur);
 },[paused,award]);
 useEffect(()=>{
  const held=keys.current;
  if(locked||gray){held.clear();return}
  let id=0,last=performance.now(),pos=x;
  function tick(now:number){
   const dt=Math.max(0,Math.min(60,now-last));
   last=now;
   const arc=jump.current;
   if(dt&&(arc.velocity||arc.height)){
    const step=dt/1000;
    arc.height=Math.max(0,arc.height+arc.velocity*step-physics.gravity*step*step/2);
    arc.velocity=arc.height>0?arc.velocity-physics.gravity*step:0;
    lift(arc.height);
   }
   const direction=Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'));
   if(direction){
    const min=passed?2090:gate?1430:80;
    const max=gate&&s&&!gateFree(s)?1900:night?2330:620;
    pos=Math.max(min,Math.min(max,pos+direction*dt*.31));
    move(pos);
    if(!s&&pos>=610){say(lines.intro);return}
    if(s?.stage==='sun'&&pos>=1460){learn('gate');say(lines.door);return}
    if(gate&&s&&pos>=2140){learn('pass');if(s.shortcut)say(lines.praise);return}
    if(passed&&pos>=2320){learn('tower');return}
   }
   id=requestAnimationFrame(tick);
  }
  id=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(id);
 },[locked,gray,s,learn]);
 function word(id:Word){
  const active=ready&&(gate!==(id==='sun'));
  const erased=id==='sun'?night:s?.erased.includes(id);
  return <button disabled={!active||!gray||locked} aria-pressed={!!erased} onClick={()=>{
   if(!s)return;
   learn(id);focus();
   if(erased||gateFree(s))return;
   if(id==='firm')say(lines.shake);
   if(id==='forbid'&&s.erased.includes('firm'))say(lines.open);
  }}>{lines[id]}</button>;
 }
 return <section className="side-dungeon bk-room vestibule">
 <div className={'bk-host nave'+(night?' night':'')+(gray?' gray':'')} ref={host} tabIndex={0}
  data-x={Math.round(x)} data-stage={s?.stage??'intro'}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))keys.current.clear();}}
  onPointerDown={e=>{if(e.target instanceof Element&&!e.target.closest('button'))focus();}}
  onKeyDown={e=>{
   if(paused||e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
   if(e.repeat)return;
   if(e.code==='Escape'){if(gray&&!locked)toggle(false);else pause(true);return}
   if(gate&&talk.length&&e.code==='KeyQ'){
    say([]);toggle(true);focus();return;
   }
   if(locked){
    if(['Enter','Space'].includes(e.code)){e.preventDefault();if(award)close();else next()}
    return;
   }
   if(e.code==='KeyQ'&&ready){toggle(!gray);focus();return}
   if(gray)return;
   if(e.code==='Space'){
    if(!jump.current.height&&!jump.current.velocity)jump.current.velocity=physics.jumpSpeed;
    return;
   }
   keys.current.add(e.code);
  }} onKeyUp={e=>keys.current.delete(e.code)}>
  <div className="nave-world">
   <div className="nave-wall" style={{left:-cam/12.8+'%'}}>
    <div className="sun-wash"/>
    {!s?.erased.includes('faith')&&<div className={'iron-door'+(s?.erased.includes('forbid')?' ajar':'')} key={String(s?.erased.includes('firm'))}>
     <div><i>☀</i></div>
    </div>}
    <div className="moon-road"/>
   </div>
   <img className="pilgrim" src="/assets/prologue/dungeon-v2/robe-side.webp" alt="" style={{left:(x-cam)/12.8+'%',bottom:22+height/7.2+'%'}}/>
  </div>
  <div className="nave-script" style={{left:-cam/12.8+'%'}}>
   <div className="prayer sun-script">
    {word('sun')}{lines.tail}
   </div>
   <div className="prayer faith-script">
    <div>{word('firm')} {word('faith')}{lines.middle.slice(0,1)}</div>
    <div>{lines.middle.slice(1).trim()}</div>
    <div>{word('forbid')}.</div>
    <i className="cord left"/><i className="cord right"/>
   </div>
  </div>
  <Guide reduced={reduced} run={{x,y:560-height,camera:cam,prompt:'',line:null,intro:0,exitTime:0}} message={talk[0]}/>
  {award?<PowerAward kind="denial" close={close}/>:<div className="bk-controls">
   {talk.length?<button onClick={next}>Enter　다음 ◇{gate&&!gray?'　　 Q　회색세계':''}</button>:control}
  </div>}
 </div>
 <DungeonHud title={lines.title} life={progress.dungeon.stability} progress={progress} paused={paused} pause={()=>pause(true)} resume={()=>pause(false)} reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}>
  <p>A · D 이동　Space 점프　Q 회색세계　단어 클릭으로 부정하거나 해제합니다.</p>
 </DungeonHud>
 </section>
}
