import {memo,useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {useStore} from 'zustand';
import {Guide} from './BackstageScreen';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import type {PrologueStore} from './store';
import {
 ATTACK_COOLDOWN, ATTACK_WINDUP, SCATTER_TIME, BELL, EXIT, GATE, GROUND, MEMORY, VIEW, WIDTH, alert, attackOrigin, awake, memoryLength, phrases, scribeInRange,
 stepTower, strikeChanges, towerFrame, towerRules, towerScript, worshippers
} from './bellTower';
import type {TowerCue,TowerFrame,TowerSave,TowerWord} from './bellTower';
import './bellTower.css';

const art='/assets/prologue/dungeon-v2/';
const towerArt='/assets/prologue/bell-tower/';
const px=(x:number)=>x/VIEW*100+'%';
const ypx=(y:number)=>y/720*100+'%';
const motion=(keys:Set<string>)=>Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));

function Bell({frame,save,reduced}:{frame:TowerFrame;save:TowerSave;reduced:boolean}){
 const rule=towerRules(save);
 const warning=rule.ringing&&frame.bellTime>(frame.fired||save.seen.includes('intro')?rule.period:1.15)-.65;
 const angle=rule.ringing&&!reduced?Math.sin(frame.bellTime*(warning?5:2))* (warning?17:4):0;
 return <div className="tower-bell-rig" style={{left:px(BELL)}} aria-hidden="true">
  {rule.bell&&<div className={'tower-bell'+(warning?' warning':'')}
   style={{transform:`translateX(-50%) rotate(${angle}deg) scale(${rule.size})`}}>
   <img src={towerArt+'bell.webp'} alt="" draggable={false}/>
  </div>}
 </div>;
}

interface WorshipperProps {
 x:number;pose:number;raised:boolean;looking:number;hostile:boolean;eyes?:boolean;gaze?:number;gazeY?:number;
 confused?:boolean;guard?:boolean;scribe?:boolean;opening?:number;recoil?:number;
}
function Worshipper({x,pose,raised,looking,hostile,eyes=false,gaze=0,gazeY=0,confused=false,guard=false,scribe=false,opening=0,recoil=0}:WorshipperProps){
 const eyeY=8+gazeY*1.7;
 const classes=['tower-worshipper',raised&&'awake',hostile&&'hostile',guard&&'guard',confused&&'confused',opening>0&&'casting',recoil>0&&'releasing'];
 const style={left:px(x),'--face':looking,'--pose':pose,'--opening':opening,'--recoil':recoil} as CSSProperties;
 return <div aria-hidden="true" className={classes.filter(Boolean).join(' ')} style={style}>
  {!guard&&<div className="tower-pew"/>}
  <div className="tower-effigy">
   <div className="tower-hood">
    <b/>
    <svg className={'tower-mask-eye'+(eyes?' open':'')} viewBox="0 0 28 16">
     {eyes?<><path d="M1 8Q7 0 14 2Q22 2 27 8Q21 15 14 14Q7 14 1 8Z" fill="#211324" stroke="#75433c" strokeWidth=".8"/>
      <circle cx={14+gaze*6} cy={eyeY} r="3.7" fill={hostile?'#df964f':'#a88257'}/>
      <circle cx={14+gaze*6} cy={eyeY} r="1.8" fill="#281623"/>
      <circle cx={15+gaze*6} cy={eyeY-1.3} r=".9" fill="#f6ddad"/></>
      :<path d="M3 6Q14 13 25 6" fill="none" stroke="#4b3132" strokeWidth="1.7" strokeLinecap="round"/>}
    </svg>
   </div>
   <div className="tower-robe"/><div className="tower-hands"/>
  </div>
  {scribe&&<img className={'tower-held-book'+(opening||recoil?' open':'')} src={towerArt+'book.webp'} alt=""/>}
 </div>;
}

const Architecture=memo(function Architecture(){
 return <>
  <div className="tower-architecture" aria-hidden="true">
   {[0,1,2,3,4].map(i=><div key={i} className={i%2?'mirrored':undefined}/>)}
  </div>
  {[740,2090,2490,2820,3220,3540,4240,4650,5230,5510].map((x,i)=>
   <img key={x} alt="" src={towerArt+'candle.webp'} className="tower-candle"
    style={{left:px(x),bottom:ypx(164+i%3*3)}}/>)}
 </>;
});

const inkLetters=['침','입','자','공','격'];
const paperShapes=[
 '-5,-4 5,-2 0,5','-6,-2 4,-5 6,1 -3,4','-5,-4 6,1 -1,6','-4,0 5,-4 4,5'
];

function Attacks({frame,reduced}:{frame:TowerFrame;reduced:boolean}){
 const windup=frame.windup>0?1-frame.windup/ATTACK_WINDUP:0;
 const origin=frame.windup>0?attackOrigin(frame.caster):null;
 return <svg className="tower-attacks" viewBox="0 0 1280 720" aria-hidden="true">
  {origin&&(()=>{
   const x=origin.x-frame.camera,y=origin.y,dx=frame.targetX-origin.x,dy=frame.targetY-y;
   const bearing=Math.atan2(dy,dx)*180/Math.PI,spread=Math.min(1,windup*2.4);
   const draw=Math.max(0,windup-.35)/.65,length=Math.min(230,Math.hypot(dx,dy));
   return <g className="tower-cast" transform={`translate(${x} ${y})`}>
    <path className="tower-ink-spill" d="M-30 1Q-53-14-23-19Q-37-39-9-30Q4-56 13-30Q42-34 29-13Q56-7 32 7Q9 25-4 11Q-21 25-30 1Z"
     transform={`scale(${.25+spread*.85} ${.2+spread*.72})`} opacity={.36+spread*.52}/>
    {inkLetters.map((letter,i)=>{
     const collect=Math.max(0,windup-.53)/.47;
     const lx=(i-2)*(15-i%2*3)*(1-collect*.87);
     const ly=-10-spread*(17+i%3*11)+collect*21;
     return <text key={letter} className="tower-ink-letter" x={lx} y={ly} opacity={Math.min(1,windup*(4-i*.37))}
      transform={`rotate(${reduced?0:(i-2)*14*(1-collect)} ${lx} ${ly})`}>{letter}</text>;
    })}
    {draw>0&&<g transform={`rotate(${bearing})`} opacity={.4+draw*.55}>
     <path className="tower-attack-trail" d={`M20 0H${Math.max(25,length*draw)}`}/>
     {length*draw>64&&<path className="tower-attack-chevron" d={`M${length*draw-12} -6l11 6-11 6`}/>}
    </g>}
   </g>;
  })()}
  {frame.shards.map((shard,i)=>{
   const bearing=Math.atan2(shard.vy,shard.vx)*180/Math.PI;
   const x=shard.x-frame.camera,y=shard.y;
   if(shard.fading){
    const t=Math.min(1,shard.age/SCATTER_TIME);
    return <g className="tower-paper-fragments" key={i} transform={`translate(${x} ${y}) rotate(${bearing})`} opacity={1-t}>
     {Array.from({length:8},(_,j)=>{
      const a=j*Math.PI/4,d=(reduced?22:17+t*49)+(j%3)*5;
      return <polygon key={j} points={paperShapes[j%paperShapes.length]}
       transform={`translate(${Math.cos(a)*d} ${Math.sin(a)*d}) rotate(${j*39+(reduced?0:t*180)})`}/>;
     })}
    </g>;
   }
   return <g className="tower-paper-dart" key={i} transform={`translate(${x} ${y}) rotate(${bearing})`}>
    <path className="tower-attack-trail" d="M-62 1L-29-3m-25 12l25-5m-15-13l17 2"/>
    <path className="tower-dart-body" d="M-29-9l17 2 10-5 32 11L3 9l-11-4-25 4 8-10z"/>
    <path className="tower-dart-fold" d="M-26-1L30-1 3 9-10 3z"/>
    <text className="tower-dart-ink" x="-7" y="5">侵　者</text>
   </g>;
  })}
 </svg>;
}

function World({frame,save,reduced,gray,locked,onWord}:{frame:TowerFrame;save:TowerSave;reduced:boolean;gray:boolean;locked:boolean;onWord:(word:TowerWord)=>void}){
 const rule=towerRules(save);
 const bias=rule.guard?0:84;
 const memory=save.memory;
 const weathering=!rule.exit;
 const nearbyWatch=worshippers.some((_,i)=>i<4&&alert(frame,i));
 return <div className={'tower-view'+(gray?' is-gray':'')} style={{'--camera':px(-frame.camera)} as CSSProperties}>
  <div className="tower-scenery">
   <Architecture/>
   <Bell frame={frame} save={save} reduced={reduced}/>
   {worshippers.map((w,i)=>{
    const scribe=i>=4,close=Math.abs(frame.x-w.x)<285;
    const watching=rule.watch&&awake(frame,i)&&nearbyWatch&&Math.abs(frame.x-w.x)<550;
    const opening=frame.caster===i&&frame.windup>0?Math.max(.06,1-frame.windup/ATTACK_WINDUP):0;
    const recoilTime=frame.nextAttack-ATTACK_COOLDOWN;
    const sinceRelease=frame.time-recoilTime;
    const recoil=frame.caster===i&&frame.nextAttack>0&&sinceRelease>=0&&sinceRelease<.32?1-sinceRelease/.32:0;
    const ready=scribe&&(scribeInRange(frame.x,i)||opening>0||recoil>0);
    const confused=ready&&rule.confused;
    const dx=frame.x-w.x;
    const gaze=scribe?(confused?Math.sin(frame.time*8):Math.max(-1,Math.min(1,dx/84))):dx/(110+Math.abs(dx));
    const gazeY=scribe?0:Math.max(-1,(frame.y-GROUND)/85)/(1+Math.abs(dx)/360);
    // The bell still determines when the congregation raises its heads and detects outsiders.
    return <Worshipper key={w.x} x={w.x} pose={w.pose} raised={scribe?ready:rule.watch&&awake(frame,i)}
     looking={dx<0?-1:1} eyes={scribe?ready:rule.watch} gaze={gaze} gazeY={gazeY}
     hostile={scribe?ready&&rule.attack:watching&&close&&rule.hostile}
     confused={confused} scribe={scribe} opening={opening} recoil={recoil}/>;
   })}
   <div className={'tower-gateway'+(weathering?' walled':'')+(rule.pass?' free':'')} style={{left:px(GATE)}} aria-hidden="true"/>
   {[-1,1].map((side,i)=><div key={side}>
    {rule.guards?<Worshipper x={GATE+side*(56+bias)} pose={i+1} raised={rule.guard} looking={-side} hostile={rule.guard} guard/>:
     <div className="tower-confetti" style={{left:px(GATE+side*56)}} aria-hidden="true">{Array.from({length:11},(_,n)=><i key={n} style={{'--i':n} as CSSProperties}/>)}</div>}
   </div>)}
   {frame.waves.map((wave,i)=><div key={i} className="tower-wave" style={{left:px(wave.x),height:wave.power===60?'4cqw':'7cqw'}} aria-hidden="true"/>)}
   <Attacks frame={frame} reduced={reduced}/>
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
 const soundPaused=gray||paused||remembering||progress.dungeon.stability===0;
 const stopped=soundPaused||talk.length>0;
 const focus=()=>host.current?.focus();
 const paint=()=>show({...run.current!});
 const clearKeys=()=>{held.current.clear();jump.current=false;};
 const unlockSound=()=>{try{audio.current??=new AudioContext();if(!soundPaused&&audio.current.state==='suspended')void audio.current.resume().catch(()=>{});}catch{/* Playable with sound disabled. */}};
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
  if(stopped)clearKeys();
 },[stopped]);
 useEffect(()=>{
  // The first strike starts the dialogue, but its chime can finish ringing.
  if(audio.current){if(soundPaused)void audio.current.suspend().catch(()=>{});else void audio.current.resume().catch(()=>{});}
 },[soundPaused]);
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
 const reply=remembering?towerScript.answer[memoryIndex-towerScript.apostle.length-1]:undefined;
 const memoryLine=apostle??reply;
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
   {(!remembering||reply)&&<Guide reduced={reduced||stopped} run={{x:frame.x,y:frame.y,camera:frame.camera,prompt:'',line:null,intro:0,exitTime:0}} message={remembering?undefined:talk[0]}/>}
   <p className="tower-monologue" aria-live="polite" aria-atomic="true" hidden={!memoryLine}
    style={{'--caption-x':px(frame.x-frame.camera),'--caption-y':ypx(frame.y)} as CSSProperties}>{memoryLine}</p>
   <div className="bk-controls tower-controls">
    {progress.dungeon.stability===0?<button onClick={retry}>이 구간에서 다시 시작</button>:
     talk.length||remembering?<button disabled={!talk.length&&!memoryReady} onClick={advance}>Enter　다음 ◇</button>:
     gray?'클릭　부정 · 해제　　Q　돌아가기':'Q 부정'}
   </div>
  </div>
  <DungeonHud title={towerScript.title} life={progress.dungeon.stability} progress={progress} paused={paused} pause={()=>{clearKeys();pause(true);}}
   resume={()=>{pause(false);requestAnimationFrame(focus);}} reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}>
   <p>A · D 이동　Space 점프　Q 회색세계　단어를 클릭해 부정하거나 되돌립니다.</p>
  </DungeonHud>
 </section>;
}
