import {memo,useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {useStore} from 'zustand';
import {Guide} from './BackstageScreen';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import type {PrologueStore} from './store';
import {
 BELL, EXIT, GATE, GROUND, MEMORY, VIEW, WIDTH, awake, memoryLength, phrases,
 stepTower, strikeChanges, towerFrame, towerRules, towerScript, worshippers
} from './bellTower';
import type {TowerCue,TowerFrame,TowerSave,TowerWord} from './bellTower';
import './bellTower.css';

const art='/assets/prologue/dungeon-v2/';
const px=(x:number)=>x/VIEW*100+'%';
const ypx=(y:number)=>y/720*100+'%';
const motion=(keys:Set<string>)=>Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));

function Bell({frame,save,reduced}:{frame:TowerFrame;save:TowerSave;reduced:boolean}){
 const rule=towerRules(save);
 const warning=rule.ringing&&frame.bellTime>(frame.fired||save.seen.includes('intro')?rule.period:1.15)-.65;
 const angle=rule.ringing&&!reduced?Math.sin(frame.bellTime*(warning?5:2))* (warning?17:4):0;
 return <svg className="tower-bell" viewBox="0 0 350 430" style={{left:px(BELL),opacity:rule.bell?1:0,transform:'translateX(-50%) scale('+rule.size+') rotate('+angle+'deg)'}} aria-hidden="true">
  <defs>
   <linearGradient id="tower-bronze"><stop stopColor="#172e32"/><stop offset=".32" stopColor="#7e9b82"/><stop offset=".56" stopColor="#365b56"/><stop offset=".82" stopColor="#a38551"/><stop offset="1" stopColor="#182d28"/></linearGradient>
   <linearGradient id="tower-rim" x2="0" y2="1"><stop stopColor="#aa986d"/><stop offset="1" stopColor="#332721"/></linearGradient>
   <pattern id="tower-etch" width="7" height="8" patternUnits="userSpaceOnUse"><path d="M-3 9L6 0m0 9L15 0" stroke="#161a19" strokeOpacity=".38"/></pattern>
  </defs>
  <path d="M169 0c8 30-7 55 0 103m13-103c-7 43 8 62 0 103" stroke="#93534a" strokeWidth="8" fill="none"/>
  <ellipse cx="175" cy="111" rx="31" ry="27" fill="none" stroke="#8b744a" strokeWidth="12"/>
  <g transform={'rotate('+(-angle*.9)+' 175 244)'}><path d="M175 244v136" stroke="#634c3a" strokeWidth="13"/><circle cx="175" cy="380" r="19" fill="#a48a54" stroke="#382a21" strokeWidth="4"/></g>
  <path id="tower-body" d="M36 330c64-39 48-115 69-160 11-27 34-43 70-44 36 1 59 17 70 44 21 45 5 121 69 160Q178 385 36 330Z" fill="url(#tower-bronze)" stroke="#2b2b23" strokeWidth="5"/>
  <use href="#tower-body" fill="url(#tower-etch)" opacity=".5"/>
  <path d="M93 223Q175 262 257 223m-173 24q91 43 182 0M69 295q105 45 212 0" fill="none" stroke={warning?'#f8d77a':'#a9905a'} strokeWidth={warning?5:3}/>
  <path d="M178 182l12 25 26 8-26 9-12 25-12-25-26-9 26-8z" fill={warning?'#ffdf8a':'#9d8751'} stroke="#4d3e27"/>
  <ellipse cx="175" cy="337" rx="140" ry="29" fill="url(#tower-rim)" stroke="#202522" strokeWidth="5"/>
  <ellipse cx="175" cy="338" rx="122" ry="18" fill="#17201d"/>
  <path d="M157 338q17-12 35 0v18q-15 10-35-2z" fill="#8f7952" transform={'translate('+(-angle*1.1)+' 0)'}/>
 </svg>;
}

function Worshipper({x,pose,raised,looking,hostile,confused=false,guard=false}:{x:number;pose:number;raised:boolean;looking:number;hostile:boolean;confused?:boolean;guard?:boolean}){
 return <div aria-hidden="true" className={'tower-worshipper'+(raised?' awake':'')+(hostile?' hostile':'')+(guard?' guard':'')+(confused?' confused':'')} style={{left:px(x),'--face':looking, '--pose':pose} as CSSProperties}>
  {!guard&&<div className="tower-pew"/>}<div className="tower-effigy"><div className="tower-hood"><b/></div><div className="tower-robe"/><div className="tower-hands"/></div>
 </div>;
}

const Architecture=memo(function Architecture(){
 return <>
  <div className="tower-architecture"/>
  {[250,760,1690,2220,2760,3320,4050,4550,5370].map((x,i)=><div key={x} className={'tower-window window-'+i%3} style={{left:px(x)}} aria-hidden="true"><i/><b>✦</b></div>)}
  {[460,1080,1770,2330,3130,3620,4390,5070,5730].map((x,i)=><div key={x} className="tower-beam" style={{left:px(x),opacity:i%2?.72:.95}}/>)}
  {[740,2090,2490,2820,3220,3540,4240,4650,5230,5510].map((x,i)=><div key={x} className="tower-candle" style={{left:px(x),bottom:ypx(165+i%3*12)}}><i/></div>)}
  <div className="tower-velvet" style={{left:px(2140)}}/><div className="tower-velvet" style={{left:px(4490)}}/>
  <div className="tower-floor"/>
 </>;
});

function World({frame,save,reduced,gray,locked,onWord}:{frame:TowerFrame;save:TowerSave;reduced:boolean;gray:boolean;locked:boolean;onWord:(word:TowerWord)=>void}){
 const rule=towerRules(save);
 const bias=rule.guard?0:84;
 const memory=save.memory;
 const weathering=!rule.exit;
 return <div className={'tower-view'+(gray?' is-gray':'')} style={{'--camera':px(-frame.camera)} as CSSProperties}>
  <div className="tower-scenery">
   <Architecture/>
   <Bell frame={frame} save={save} reduced={reduced}/>
   {worshippers.map((w,i)=><Worshipper key={w.x} x={w.x} pose={w.pose} raised={awake(frame,i)&&rule.watch}
    looking={frame.x<w.x?-1:1} hostile={awake(frame,i)&&rule.watch&&rule.hostile&&Math.abs(frame.x-w.x)<285}
    confused={i>=4&&awake(frame,i)&&rule.confused}/>)}
   <div className={'tower-gateway'+(weathering?' walled':'')+(rule.pass?' free':'')} style={{left:px(GATE)}} aria-hidden="true"><b>☀</b></div>
   {[-1,1].map((side,i)=><div key={side}>
    {rule.guards?<Worshipper x={GATE+side*(56+bias)} pose={i+1} raised={rule.guard} looking={-side} hostile={rule.guard} guard/>:
     <div className="tower-confetti" style={{left:px(GATE+side*56)}} aria-hidden="true">{Array.from({length:11},(_,n)=><i key={n} style={{'--i':n} as CSSProperties}/>)}</div>}
   </div>)}
   {frame.waves.map((wave,i)=><div key={i} className="tower-wave" style={{left:px(wave.x),height:wave.power===60?'4cqw':'7cqw'}} aria-hidden="true"/>)}
   {frame.windup>0&&<svg className="tower-aim" viewBox="0 0 1280 720" aria-hidden="true">
    <line x1={worshippers[frame.caster].x-frame.camera} y1={GROUND-98} x2={frame.targetX-frame.camera} y2={frame.targetY}/>
    <text x={worshippers[frame.caster].x-frame.camera} y={GROUND-104}>侵　者</text>
   </svg>}
   {frame.shards.map((shard,i)=><div key={i} className={'tower-shard'+(shard.fading?' scattering':'')} style={{left:px(shard.x),top:ypx(shard.y)}} aria-hidden="true">{shard.fading?'◌ ⋰':'侵'}</div>)}
   <img alt="" className={'tower-actor'+(frame.invulnerable>0&&!reduced?' struck':'')} src={art+'robe-side.webp'}
    style={{left:px(frame.x),top:ypx(frame.y),scale:frame.facing+' 1'}}/>
   <div className={'tower-apostle'+(memory>=towerScript.apostle.length?' dissolving':'')} style={{left:px(MEMORY+240)}} aria-hidden="true">
    <img alt="" src={art+'blond-side.webp'}/>
   </div>
   <div className="tower-end" style={{left:px(EXIT)}} aria-hidden="true">✦</div>
  </div>
  <div className="tower-words">
   {phrases.map(p=><div key={p.kind} className={'tower-prayer '+p.kind} style={{left:px(p.x)}}>
    {p.rows.map((row,i)=><div key={i}>{row.map(([label,id],j)=>id?<button key={id} tabIndex={gray&&Math.abs(frame.x-p.x)<=p.reach?0:-1}
     aria-pressed={save.erased.includes(id)} disabled={!gray||locked||Math.abs(frame.x-p.x)>p.reach}
     onClick={()=>onWord(id)}>{label}</button>:<span key={j}>{label}</span>)}</div>)}
   </div>)}
  </div>
 </div>;
}

function chime(audio:AudioContext|null,small:boolean,voices:Set<OscillatorNode>){
 if(!audio||audio.state!=='running')return;
 const now=audio.currentTime;
 [1,2.05,2.79,4.13].forEach((partial,i)=>{
  const wave=audio.createOscillator(),gain=audio.createGain(),decay=(small?.65:1.6)/(1+i*.23);
  wave.frequency.value=(small?330:170)*partial;wave.type='sine';
  gain.gain.setValueAtTime(.05/(i+1),now);gain.gain.exponentialRampToValueAtTime(.0002,now+decay);
  wave.connect(gain).connect(audio.destination);voices.add(wave);
  wave.onended=()=>{voices.delete(wave);wave.disconnect();gain.disconnect();};
  wave.start(now);wave.stop(now+decay);
 });
}

export function BellTower({store,reduced,onTitle,toggleEffects}:DungeonSettings&{store:PrologueStore}){
 const progress=useStore(store,s=>s.progress),save=progress.tower!;
 const host=useRef<HTMLDivElement>(null),held=useRef(new Set<string>()),jump=useRef(false),audio=useRef<AudioContext|null>(null);
 const voices=useRef(new Set<OscillatorNode>());
 const quiet=()=>{for(const voice of voices.current)voice.stop();voices.current.clear();};
 const run=useRef<TowerFrame|null>(null);if(!run.current)run.current=towerFrame(save);
 const [frame,show]=useState(()=>({...run.current!}));
 const [gray,setGray]=useState(false),[paused,pause]=useState(false),[talk,say]=useState<string[]>([]),[memoryReady,setMemoryReady]=useState(false);
 const remembering=save.memory>=0&&save.memory<memoryLength;
 const stopped=gray||paused||talk.length>0||remembering||progress.dungeon.stability===0;
 const focus=()=>host.current?.focus();
 const paint=()=>show({...run.current!});
 const clearKeys=()=>{held.current.clear();jump.current=false;};
 const unlockSound=()=>{try{audio.current??=new AudioContext();if(!stopped&&audio.current.state==='suspended')void audio.current.resume().catch(()=>{});}catch{/* Playable with sound disabled. */}};
 function speak(id:TowerCue){
  const action=store.getState();
  if(action.progress.tower!.seen.includes(id))return;
  action.towerEvent(id);clearKeys();say(towerScript[id]);
 }
 useEffect(()=>{
  focus();
  const blur=()=>{clearKeys();pause(true);};
  const hidden=()=>{if(document.hidden)blur();};
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',hidden);
  return ()=>{window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hidden);void audio.current?.close();};
 },[]);
 useEffect(()=>{
  if(audio.current){if(stopped)void audio.current.suspend().catch(()=>{});else void audio.current.resume().catch(()=>{});}
  if(stopped)clearKeys();
 },[stopped]);
 useEffect(()=>{
  if(paused||!remembering)return;
  setMemoryReady(false);
  const timer=window.setTimeout(()=>setMemoryReady(true),save.memory===towerScript.apostle.length-1?1350:380);
  return ()=>window.clearTimeout(timer);
 },[paused,remembering,save.memory]);
 useEffect(()=>{
  let id=0,last=performance.now();
  function tick(now:number){
   const action=store.getState(),state=action.progress.tower,r=run.current!;
   if(!state)return;
   const dt=(now-last)/1000;last=now;
   if(remembering&&!paused&&!gray){
    const target=Math.min(WIDTH-VIEW,MEMORY-310);
    r.camera+=(target-r.camera)*Math.min(.11,dt*1.8);
    paint();
   }
   if(!stopped&&action.progress.dungeon.stability>0){
    const result=stepTower(r,state,{direction:motion(held.current),jump:jump.current},dt);
    jump.current=false;
    if(result.bell)chime(audio.current,towerRules(state).size<1,voices.current);
    if(result.missed)action.towerEvent('missed');
    if(result.hit)action.towerEvent('hit');
    if(result.checkpoint!==undefined)action.towerEvent('checkpoint',result.checkpoint);
    if(result.cue&&store.getState().progress.dungeon.stability>0)speak(result.cue);
    if(result.memory){quiet();action.towerEvent('memory');}
    if(result.exit){action.learn('finish');return;}
    paint();
   }
   id=requestAnimationFrame(tick);
  }
  id=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(id);
 },[store,stopped,remembering,paused,gray]);
 function word(id:TowerWord){
  if(!gray||paused||talk.length||remembering||progress.dungeon.stability===0)return;
  const action=store.getState(),previous=action.progress.tower!;
  action.towerEdit(id,run.current!.x);
  const next=store.getState().progress.tower!;
  if(next===previous)return;
  strikeChanges(run.current!,previous,next);
  if(!towerRules(next).ringing)quiet();
  paint();focus();
  if(next.erased.includes(id)){
   if(id==='bell')speak('bellGone');
   if(id==='exit')speak('exitGone');
  }
 }
 function advance(){
  if(talk.length)say(talk.slice(1));
  else if(remembering&&memoryReady){setMemoryReady(false);store.getState().towerEvent('memory');}
  focus();
 }
 function retry(){
  store.getState().towerEvent('retry');run.current=towerFrame(store.getState().progress.tower!);paint();
  clearKeys();setGray(false);say([]);focus();
 }
 const memoryIndex=save.memory;
 const apostle=remembering&&memoryIndex<towerScript.apostle.length?towerScript.apostle[memoryIndex]:undefined;
 const guideLine=talk[0]??(remembering?towerScript.answer[memoryIndex-towerScript.apostle.length-1]:undefined);
 return <section className="side-dungeon bk-room tower-room">
  <div className={'bk-host tower-host'+(reduced?' reduced':'')} ref={host} tabIndex={0} role="application" aria-label={towerScript.title}
   data-x={Math.round(frame.x)} data-ground={frame.y===GROUND} data-gray={gray}
   onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))clearKeys();}}
   onKeyDown={e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||paused)return;
    if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
    if(e.repeat)return;
    unlockSound();
    if(e.code==='Escape'){if(gray)setGray(false);else pause(true);clearKeys();return;}
    if(talk.length||remembering){if(e.code==='Enter'||e.code==='Space')advance();return;}
    if(progress.dungeon.stability===0)return;
    if(e.code==='KeyQ'){clearKeys();setGray(!gray);focus();return;}
    if(!gray){if(e.code==='Space')jump.current=true;else held.current.add(e.code);}
   }} onKeyUp={e=>held.current.delete(e.code)}>
   <World frame={frame} save={save} gray={gray} reduced={reduced} locked={paused||!!talk.length||remembering||progress.dungeon.stability===0} onWord={word}/>
   {(!remembering||guideLine)&&<Guide reduced={reduced||stopped} run={{x:frame.x,y:frame.y,camera:frame.camera,prompt:'',line:null,intro:0,exitTime:0}} message={guideLine}/>}
   {apostle&&<p className="tower-monologue" aria-live="polite">{apostle}</p>}
   <div className="bk-controls tower-controls">
    {progress.dungeon.stability===0?<button onClick={retry}>이 구간에서 다시 시작</button>:
     talk.length||remembering?<button disabled={!talk.length&&!memoryReady} onClick={advance}>Enter　다음 ◇</button>:
     gray?'클릭　부정 · 해제　　Q　돌아가기':'A · D　이동　　Space　점프　　Q　회색세계'}
   </div>
  </div>
  <DungeonHud title={towerScript.title} life={progress.dungeon.stability} progress={progress} paused={paused} pause={()=>{clearKeys();pause(true);}}
   resume={()=>{pause(false);requestAnimationFrame(focus);}} reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}>
   <p>A · D 이동　Space 점프　Q 회색세계　단어를 클릭해 부정하거나 되돌립니다.</p>
  </DungeonHud>
 </section>;
}
