import {useEffect,useRef,useState} from 'react';
import {forest as f,ForestWalk,memory,memoryView,atGate,atMemory,platforms,slots,inRange,answers,type ForestPhase} from './forest';
import {Guide} from './BackstageScreen';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import {keywords} from './content';
import {corridor} from './corridor';
import type {PrologueStore} from './store';
import './forest.css';

const assets='/assets/prologue/dungeon-v2/';
const companions=['gren','kyle'];
function Beast({index}:{index:number}){
 return <g transform={`translate(${1030+index*103} 560) scale(${index===1?1.16:.91})`}>
  <g className={'beast b'+index}>
   <path fill="#16131d" stroke="#76624f" strokeWidth="2" d="M-29 -80L-10 -97 -19 -132 6 -110 20 -142 28 -110 60 -119 43 -106 87 -94 71 -91Q110 -79 127 -120Q143 -73 90 -54L104 -5 76 -3 87 -15 58 -50 35 -43 13 -4 -12 -4 5 -15 6 -55 -16 -42 -8 -65 -40 -55 -54 -68Z"/>
   <path fill="#43333a" d="M3 -102L65 -102 38 -91 73 -82 31 -75 40 -63 11 -74 17 -89Z"/>
   <path fill="#ff5140" d="M-26 -79L-5 -89Q-8 -76 -26 -79"/>
   <path fill="#eed3a4" d="M-43 -60l6 10 2-13 5 8 2-11z"/>
  </g>
 </g>
}

export function ForestScreen({phase,store,reduced,onTitle,toggleEffects}:DungeonSettings&{phase:ForestPhase;store:PrologueStore}){
 const [r]=useState(()=>new ForestWalk(phase));
 const host=useRef<HTMLDivElement>(null);
 const [paused,pause]=useState(false),[open,show]=useState(false),[word,select]=useState('');
 const [target,aim]=useState(2);
 const [wrong,warn]=useState(0);
 const [elapsed,time]=useState(0);
 const [battle,setBattle]=useState(false);
 const climb=phase==='climb',pair=!['call','attack','climb'].includes(phase);
 const opened=phase==='opened';
 const gate=phase==='gate'||opened;
 const title=f.titles[gate?3:pair?2:climb?1:0];
 const lines=gate?[4]:pair?[2,3]:[phase==='call'?0:1];
 const delay=climb&&battle?(reduced?300:1750):0;
 const waiting=climb&&elapsed<delay;
 const memoryActors=pair&&!gate;
 const trusted=phase==='trust'||phase==='exit';
 const claimed=phase==='desire'||phase==='exit';
 const current=slots(phase);
 const index=current.includes(target)?target:current[0];
 const close=inRange(index,r.x,r.y);
 const collect=climb&&atMemory(r.x,r.y);
 const leave=(phase==='exit'||opened)&&atGate(r.x,r.y);
 const words=[...keywords.filter(k=>k.id!=='merit'&&store.getState().progress.keywords.includes(k.id)),...(pair?[{id:'merit',label:f.collected}]:[])];
 const focus=()=>host.current?.focus();
 function toggle(){show(!open);select('');focus()}
 function action(i:number,value:string){
  if(paused||waiting||wrong)return;
  if(current.length&&!words.some(w=>w.id===value))return;
  focus();
  if(current.length){
   if(!open||!current.includes(i)||!inRange(i,r.x,r.y)||!value)return;
   if(answers[i]!==value){
    if(pair){warn(gate?3:value==='sun'?1:2);r.keys.clear();show(false)}
    select('');return;
   }
  }else if(!collect&&!leave)return;
  r.keys.clear();setBattle(phase==='attack');
  time(0);show(false);select('');
  const command=opened?'enter':collect?'collect':leave?'leave':value;
  store.getState().forestAct(i,command,{x:r.x,y:r.y});
 }
 useEffect(()=>{
  if(paused){r.keys.clear();return}
  focus();
  let id=0,last=performance.now();
  const update=(now:number)=>{
   const dt=Math.max(0,Math.min(100,now-last));last=now;
   if(!wrong){
    if(!waiting)r.tick(dt,phase);
    time(t=>t+dt);
   }
   id=requestAnimationFrame(update);
  };
  const blur=()=>{r.keys.clear();pause(true)};
  window.addEventListener('blur',blur);id=requestAnimationFrame(update);
  return ()=>{window.removeEventListener('blur',blur);cancelAnimationFrame(id)};
 },[phase,paused,wrong,waiting,r]);
 const cam=r.camera;
 // Follow the painted trees' parallax so the cords stay attached as the camera moves.
 const signAnchor=gate?{x:698,camera:2030}:pair?{x:793,camera:1940}:phase==='attack'?{x:805,camera:210}:{x:780,camera:0};
 const signX=(signAnchor.x+(signAnchor.camera-cam)*.43)/12.8+'%';
 const {player,scale}=climb?memoryView(r.x,elapsed-delay,reduced):{player:r.x-cam,scale:1};
 const projectY=(y:number)=>560+(y-560)*scale;
 const wordX=player+(memory.x-r.x)*scale;
 const speech=opened&&leave?corridor.exit[0]:wrong===3?f.refused:wrong?f.wrong[wrong-1]:climb&&elapsed>delay+1500?elapsed<delay+4100?f.guidance[0]:elapsed<delay+7800?f.guidance[1]:undefined:undefined;
 function next(){warn(wrong===1?2:0);focus()}
 return <section className="side-dungeon bk-room">
 <div className={'bk-host woods '+(climb&&wordX<750?'ascending ':'')+(gate?'forest-gate ':'')+(wrong?'retry ':'')+(reduced?'quiet ':'')+(waiting?'battle ':'')+(paused?'stopped':'')} ref={host} tabIndex={0} role="application" aria-label={title}
  data-x={Math.round(r.x)} data-y={Math.round(r.y)} data-phase={phase}
  onKeyDown={e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||paused)return;
   if(e.code==='Escape'){pause(true);return}
   if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();
   if(e.repeat)return;
   if(opened&&e.code==='Enter'){e.preventDefault();action(-1,'');return}
   if(waiting){r.keys.add(e.code);return}
   if(wrong){if(['Enter','KeyE','Space'].includes(e.code)){e.preventDefault();next()}return}
   r.keys.add(e.code);
   if(e.code==='Space')r.jump();
   if(e.code==='KeyW'&&current.length)toggle();
   if(e.code==='KeyE')action(index,word);
   if(open&&e.code==='KeyR')select('');
   if(open&&words[+e.key-1])select(words[+e.key-1].id);
   if(current.length===2&&['ArrowUp','ArrowDown','KeyS'].includes(e.code))aim(index===2?3:2);
  }} onKeyUp={e=>r.keys.delete(e.code)}>
  <svg className="bk-view" viewBox="0 0 1280 720" aria-hidden="true">
   <image href={assets+'forest.png'} x={-cam*.43} width="2160" height="720" preserveAspectRatio="none"/>
   <g transform={`translate(${player} 560) scale(${scale}) translate(${-r.x} -560)`}>
    <rect y="560" width="3310" height="480" fill="#101417"/>
    <path stroke="#c9a166" strokeWidth="3" d="M0 560H3310"/>
    {pair&&<g transform="translate(2990 280)" className={opened?'arch unlocked':'arch'}>
      <ellipse className="arch-light" cx="94" cy="176" rx="79" ry="104" fill="#ffdf94"/>
      <image href="/assets/dungeon/door-collage.png" width="188" height="280"/>
      <g className="arch-seal">
       <path d="M42 125L149 205M147 115L39 209M42 157L149 163" stroke="#7c1e29" strokeWidth="6"/>
       <path d="M94 135L116 161L94 187L72 161Z" fill="#5a1524" stroke="#edd191" strokeWidth="2"/>
       <path d="M94 146L97 158L108 161L97 164L94 176L91 164L80 161L91 158Z" fill="#ffe6ad"/>
      </g>
    </g>}
    {platforms.map(p=><g key={p.x} transform={`translate(${p.x} ${p.y})`}>
     <rect width="180" height="24" rx="5" fill="#431e26" stroke="#efce8b" strokeWidth="3"/>
     <path stroke="#e5c989" strokeWidth="4" d="M16 2v20m8-20v20m132-20v20m8-20v20M70 12h40"/>
     <path fill="#f3cf85" d="M80 12l10-8 10 8-10 8Z"/>
    </g>)}
    {(!climb&&!pair||waiting)&&[0,1,2].map(i=><Beast key={i} index={i}/>)}
    {(phase==='attack'||waiting)&&companions.map((name,i)=><g key={name} transform={`translate(${r.x-85-i*70} 560)`}>
     <g className={'ally a'+i} style={{'--rush':(1050+i*125-r.x+85+i*70)+'px'} as React.CSSProperties}>
      <path d="M0 -620V-120" stroke="#8a2930" strokeWidth="2"/>
      <image href={'/assets/chapter1/standing/'+name+'.webp'} x="-44" y="-130" width="88" height="130" preserveAspectRatio="xMidYMax meet" style={{filter:'sepia(.9) brightness(.62)'}}/>
      {waiting&&!reduced&&<path className="cut" d="M-45 -157Q110 -128 105 -8Q88 -100 -45 -157" fill="#ffefb7"/>}
     </g>
    </g>)}
    {memoryActors&&companions.map((name,i)=><g key={name} transform={`translate(${2480+i*104} 560)`}>
     <g className={'forest-remembrance '+(i?'witness':'confidant')} data-trusted={trusted} data-claimed={claimed}>
      <path className="memory-cord" d="M0 -560V-122" stroke="#79363c" strokeWidth="1.6" fill="none"/>
      <g className="memory-figure">
       <image href={'/assets/chapter1/standing/'+name+'.webp'} x="-44" y="-130" width="88" height="130" preserveAspectRatio="xMidYMax meet"/>
       {i===1&&claimed&&<g className="memory-merit" transform="translate(23 -62)">
        <path fill="#7b3637" d="M-7 3L-11 15 0 10 9 15 6 3Z"/>
        <circle r="8" fill="#785038" stroke="#d1aa6d" strokeWidth="1.4"/>
        <path fill="#edc788" d="M0 -5L1 -1 5 0 1 1 0 5 -1 1 -5 0 -1 -1Z"/>
       </g>}
      </g>
     </g>
    </g>)}
    <g transform={`translate(${r.x} ${r.y}) scale(${r.face} 1) rotate(${!reduced&&r.walking?3*Math.sin(elapsed/65):0})`}>
      <image href={assets+'robe-side.webp'} x="-32" y="-142" width="64" height="143"/>
    </g>
   </g>
  </svg>
  {climb&&(reduced||elapsed>=delay+700)&&<div className="revelation" style={{top:projectY(memory.y)/7.2+'%',left:wordX/12.8+'%'}}>
   {f.reveal.map((s,i)=><span key={i} style={{animationDelay:i*.18+'s'}}>{s}</span>)}
   {f.echoes.map((s,i)=><small key={i} style={{animationDelay:1+i*.32+'s'}}>{s}</small>)}
  </div>}
  {!climb&&<div className="forest-lines" style={{left:signX}} data-inserting={open}>
   <span className="forest-sign-ropes" aria-hidden="true"/>
   <div className="forest-inscription">
   {lines.map(i=><div key={i}>{f.steps[i][0]} <button disabled={!current.includes(i)}
    className={i===index?'aim':''} onClick={()=>{aim(i);if(!open)toggle();else action(i,word)}}
    onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();action(i,e.dataTransfer.getData('text/plain'))}}>
     {current.includes(i)?i===index?words.find(w=>w.id===word)?.label??'···':'···':f.steps[i][1]}
   </button>{f.steps[i][2]}</div>)}
   </div>
  </div>}
  <Guide reduced={reduced} run={{x:player,y:projectY(r.y),camera:0,prompt:'',line:null,intro:0,exitTime:0}} message={speech}/>
  {!waiting&&<div className={'bk-controls forest-keys'+(collect?' pickup':'')}>
   {wrong?<button onClick={next}>Enter　다음</button>:climb?<><kbd>Space</kbd> 점프　<kbd>E</kbd> 공적 수집</>:(phase==='exit'||opened)?leave?<button onClick={()=>action(-1,'')}>E　{opened?f.enter:f.return}</button>:'D　→':!close?'A · D　문장 가까이 이동':<>
    <button onClick={toggle}>W　{open?'닫기':'삽입'}</button>{open&&<>　1–{words.length} 선택　{current.length===2?'↑↓ 빈칸　':''}E 삽입</>}
   </>}
  </div>}
  {open&&<div className="word-tray">{words.map((w,i)=><button key={w.id} draggable aria-pressed={word===w.id}
    onClick={()=>{select(w.id);focus()}} onDragStart={e=>{select(w.id);e.dataTransfer.setData('text/plain',w.id)}}>{i+1} {w.label}</button>)}</div>}
 </div>
 <DungeonHud title={title} life={store.getState().progress.dungeon.stability} progress={store.getState().progress}
   paused={paused} pause={()=>pause(true)} resume={()=>pause(false)} reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}>
   <p>{corridor.ui.keyboard}</p>
 </DungeonHud>
 </section>
}
