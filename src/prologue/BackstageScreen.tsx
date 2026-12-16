import {memo,useEffect,useRef,useState,useReducer} from 'react';
import {Rehearsal,stage} from './backstage';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import type {PrologueStore} from './store';
import './backstage.css';

const theatre='/assets/prologue/theatre-v2/';
const art='/assets/prologue/dungeon-v2/';
const ease=(n:number)=>{const t=Math.min(1,Math.max(0,n));return t*t*(3-2*t)};
type Platform=typeof stage.platforms[number];

function Prop({p}:{p:Platform}){
  const w=p.right-p.left;
  const books=['folio','atlas','ledger'].includes(p.id);
  const lift=p.id==='lift';
  return <g transform={`translate(${p.left} ${p.top})`} stroke="#27110b" strokeWidth="2">
    {books?Array.from({length:Math.round((578-p.top)/16)},(_,i)=>
      <g key={i} transform={`translate(${(i%3-1)*5} ${16*i})`}>
        <rect width={w} height="18" rx="4" fill={['#6d2920','#77502e','#373832'][(i+Math.round(p.top/64))%3]}/>
        {i%3===1?<path d={`M8 5H${w-8}v8H8Z`} fill="url(#bk-paper)" strokeWidth="1"/>:
          <path d={`M13 2v13m6-13v13M${w-19} 2v13m6-13v13M${w/2} 4l8 5-8 4-8-4Z`} fill="#ad8140" stroke="#d59e53"/>}
      </g>):p.id==='crate'?<>
        <rect width={w} height="66" fill="url(#bk-planks)"/>
        <path d="M4 60L125 7M4 7L125 60" stroke="#2e150d" strokeWidth="14"/>
        <path d="M4 60L125 7M4 7L125 60" stroke="#9c6334" strokeWidth="9"/>
        {[0,w-15].map(x=><g key={x}><rect x={x} width="15" height="66" fill="#b47539"/>
          <circle cx={x+8} cy="8" r="2"/><circle cx={x+8} cy="56" r="2"/></g>)}
      </>:<>
        {lift? [15,w-15].map(x=><g key={x}>
          <path d={`M${x} 0V-620`} stroke="#190b08" strokeWidth="7"/>
          <path d={`M${x} 0V-620`} stroke="#c79656" strokeDasharray="4 1" strokeWidth="3"/>
          <circle cx={x} r="9" fill="#a4712f"/></g>):
          <rect width={w} height="330" fill="url(#bk-skirt)"/>}
        <rect width={w} height="27" rx="3" fill="url(#bk-planks)"/>
        <path d={`M0 24H${w}`} stroke="#bc8a4c"/>
        {Array.from({length:Math.floor(w/58)},(_,i)=><circle key={i} cx={26+58*i} cy="14" r="3" fill="#ba9055"/>)}
      </>}
    <path d={`M0 0H${w}`} stroke={lift?'#ffdf90':'#e1b371'} strokeWidth="4"/>
  </g>;
}

const Scenery=memo(function Scenery(){
  return <>
    <defs>
      <pattern id="bk-planks" width="120" height="16" patternUnits="userSpaceOnUse">
        <rect width="120" height="16" fill="#784023" stroke="#3b1a0c"/>
        <path d="M0 2H120M4 10Q40 6 57 10T118 9M34 13h25" stroke="#b6753d" strokeWidth="1" fill="none"/>
      </pattern>
      <pattern id="bk-skirt" width="64" height="330" patternUnits="userSpaceOnUse">
        <rect width="64" height="330" fill="url(#bk-fold)"/>
        <path d="M-1 27Q32 106 65 27M-1 36Q32 115 65 36" stroke="#a47238" strokeWidth="2" fill="none"/>
      </pattern>
      <linearGradient id="bk-fold"><stop stopColor="#160908"/><stop offset=".65" stopColor="#60231b"/><stop offset="1" stopColor="#160908"/></linearGradient>
      <linearGradient id="bk-paper"><stop stopColor="#bb8a51"/><stop offset=".45" stopColor="#ffe4aa"/><stop offset="1" stopColor="#b48b55"/></linearGradient>
      <radialGradient id="bk-shade"><stop offset=".52" stopColor="#120808" stopOpacity="0"/><stop offset="1" stopColor="#100609" stopOpacity=".55"/></radialGradient>
      <linearGradient id="bk-pit" x2="0" y2="1"><stop stopColor="#130606" stopOpacity="0"/><stop offset="1" stopColor="#0e0508"/></linearGradient>
    </defs>
    {stage.platforms.filter(p=>p.id!=='lift').map(p=><Prop key={p.id} p={p}/>)}
  </>;
});

function Marionette({run:r,reduced}:{run:Rehearsal;reduced:boolean}){
  const t=ease((r.rescue?1500-r.rescue:0)/1500);
  const dest=stage.checkpoints[r.stop];
  const height=stage.platforms.find(p=>p.id===dest.id)!.top;
  const x=r.x+(dest.x-r.x)*t;
  const y=r.y+(height-r.y)*t-270*Math.sin(t*Math.PI);
  const raising=reduced?0:ease((r.intro-180)/1680);
  const stride=!reduced&&r.walking?Math.sin(r.time/62):0;
  const tilt=raising*84+r.direction*(stride*3+(r.ground?0:5));
  const hand=r.rescue?Math.sin(t*Math.PI):r.intro?ease((3500-r.intro)/1100)*ease(r.intro/750):0;
  const barY=-80+hand*198;
  return <>
    <ellipse cx={x} cy={y} rx="34" ry="5" fill="#200a04" opacity={r.ground?.55:0}/>
    <g stroke="#b32124" strokeWidth="1.9" opacity={r.intro||r.rescue?1:.53}>
      {[-1,1].map(sign=><line key={sign} x1={x+sign*92} y1={barY}
        x2={x+sign*17+97*raising} y2={y-97+78*raising}/>)}
    </g>
    <g transform={`translate(${x} ${y-Math.abs(stride)*4}) rotate(${tilt}) scale(${r.direction} 1)`}>
      <image href={art+'robe-side.webp'} x="-32" y="-142" width="64" height="143"/>
    </g>
    {hand>0&&<g transform={`translate(${x} ${barY})`}>
      <image href={theatre+'crossbar.webp'} x="-130" y="-47" width="260" height="94"/>
      <image href={theatre+'hand-r.webp'} x="-32" y="-165" width="380" height="190"/>
    </g>}
  </>;
}

function SetPiece({run:r,reduced}:{run:Rehearsal;reduced:boolean}){
  const lift=stage.platforms[7];
  const slide=ease(r.exitTime/850);
  const cam=r.camera, ratio=cam/(stage.width-1280);
  const opening=ease(r.opening/1550),zoom=reduced?1:1+.13*opening+.035*ease(r.intro/1500);
  const exit=stage.exit-cam;
  const bg=-(2320-1280)*ratio;
  return <svg viewBox="0 0 1280 720" aria-hidden="true" className="bk-view">
    <g transform={`translate(${reduced?0:-1280*slide} 0)`}>
    <image href={art+'corridor-stage.webp'} x="1280" width="1280" height="720"/>
    <svg width="1280" height="720" overflow="hidden">
    <g transform={`translate(${(1-zoom)*(r.opening?exit:300)} ${(1-zoom)*360}) scale(${zoom})`}>
      <image href={art+'backstage.png'} x={bg} width="2320" height="720" preserveAspectRatio="none"/>
      {opening>0&&<g transform={`translate(${exit} 0) scale(1 1)`}>
        <clipPath id="open-stage"><path transform={`scale(${opening} 1)`} d="M-205 548 Q-74 370 -70 170 L0 130 70 170 Q74 370 205 548Z"/></clipPath>
        <g clipPath="url(#open-stage)">
          <image href={art+'corridor-stage.webp'} x="-320" y="130" width="750" height="422"/>
          <rect x="-220" width="440" height="560" fill="#ffdb8c" opacity={.68-.52*opening}/>
        </g>
        {[-1,1].map(side=><path key={side} transform={`scale(${side*opening} 1)`} d="M205 542Q74 370 70 170" fill="none" stroke="#d49c52" strokeWidth="6"/>)}
      </g>}
      <rect width="1280" height="720" fill="#13070b" opacity=".21"/>
      <g transform={`translate(${-cam} 0)`}>
        <Scenery/>
        <g transform={`translate(${r.lift} 0)`}><Prop p={lift}/></g>
        <Marionette run={r} reduced={reduced}/>
      </g>
      {[0,1,2,3].map(i=><image key={i} href={theatre+'tassel-l.webp'} x={30+1080*i-cam*1.25} y={-80-i%2*55} width="114" height="270"/>)}
      <rect width="1280" height="720" fill="url(#bk-shade)"/>
      <rect y="575" width="1280" height="145" fill="url(#bk-pit)"/>
    </g>
    </svg></g>
    <rect width="1280" height="720" fill="#0c0606" opacity={Math.max(ease((r.intro-2800)/700),ease((r.exitTime-600)/300))}/>
  </svg>;
}

export function Backstage({initialStop,store,reduced,onTitle,toggleEffects}:DungeonSettings&{initialStop:string;store:PrologueStore}){
  const [run]=useState(()=>new Rehearsal(initialStop));
  const [paused,setPause]=useState(false);
  const host=useRef<HTMLDivElement>(null);
  const [,render]=useReducer(n=>n+1,0);
  function pause(){run.release();setPause(true)}
  useEffect(()=>{
    if(paused)return;
    host.current?.focus();
    let frame=0,previous=performance.now();
    function update(now:number){
      const old=run.stop;
      run.tick(now-previous);previous=now;
      if(old!==run.stop)store.getState().markLanding(stage.checkpoints[run.stop].id);
      if(run.exitTime>920){store.getState().openCurtain();return}
      render();frame=requestAnimationFrame(update);
    }
    frame=requestAnimationFrame(update);
    const suspend=()=>{run.release();setPause(true)};
    window.addEventListener('blur',suspend);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('blur',suspend)};
  },[run,store,paused]);
  return <section className="side-dungeon bk-room">
    <div className="bk-host" data-x={Math.round(run.x)} data-ground={run.ground} data-lift={Math.round(run.lift)} ref={host} tabIndex={0} role="application" aria-label={stage.title}
      onPointerDown={()=>host.current?.focus()} onBlur={()=>run.release()}
      onKeyDown={e=>{
        if(run.speech&&['Enter','Space','KeyE'].includes(e.code)){
          e.preventDefault();if(!e.repeat)run.advanceSpeech();return
        }
        if(e.key==='Escape'){pause();return}
        if(e.altKey||e.metaKey||e.ctrlKey||!['KeyA','KeyD','ArrowLeft','ArrowRight','Space','KeyE'].includes(e.code))return;
        e.preventDefault();if(!e.repeat)run.press(e.code);
      }} onKeyUp={e=>run.keys.delete(e.code)}>
      <SetPiece run={run} reduced={reduced}/>
      <Guide run={run} reduced={reduced||!!run.speech}/>
      {!!run.speech&&<button className="bk-controls bk-next" onClick={()=>{run.advanceSpeech();host.current?.focus()}}><kbd>Enter</kbd> 다음</button>}
    </div>
    <DungeonHud rehearsal progress={store.getState().progress} life={3} title={stage.title}
      pause={pause} paused={paused} resume={()=>setPause(false)} reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}>
      <p>{stage.help}</p>
    </DungeonHud>
  </section>
}
export function Guide({run:r,reduced,message}:{run:Pick<Rehearsal,'x'|'camera'|'y'|'prompt'|'intro'|'exitTime'|'line'>;reduced:boolean;message?:string}){
  const player=r.x-r.camera;
  const left=Math.min(1030,Math.max(245,player+(player>355?-112:110)));
  const top=Math.min(366,Math.max(204,r.y-157));
  const key=r.prompt;
  return <>
    <div className="bk-guide" style={{left:left/12.8+'%',top:top/7.2+'%',opacity:r.intro>2950||r.exitTime>100?0:1,transition:reduced?'none':undefined}}>
      {(message||r.line)&&<div className="bk-speech" aria-live="polite">{message??(r.line&&stage.lines[r.line])}</div>}
      <svg aria-hidden="true" viewBox="0 0 110 80" style={{animation:reduced?'none':undefined}}>
        <defs>
          <radialGradient id="ivory" cx=".42" cy=".38" r=".62">
            <stop stopColor="#fffef3"/><stop offset=".72" stopColor="#fff3dd"/><stop offset="1" stopColor="#c49872"/>
          </radialGradient>
        </defs>
        <path d="M6 32C5 -6 63 -6 62 31Q61 60 34 74Q9 68 6 32" fill="url(#ivory)" stroke="#613818" strokeWidth="1.6"/>
        <path fill="#452518" d="M14 40q7-15 14 0q-7-6-14 0M40 40q7-15 14 0q-7-6-14 0"/>
        <path stroke="#452518" strokeWidth="2" fill="none" strokeLinecap="round" d="M30 52q4 4 9 0"/>
        <path fill="#c7892c" d="M34 9q1 8 7 8-6 1-7 8-1-7-7-8 6 0 7-8"/>
        <path fill="none" stroke="#b12222" strokeWidth="2.2" d="M61 24C46 9 48 31 61 24C76 5 78 28 61 24Q72 48 87 43T108 53M61 24Q72 54 94 49"/>
      </svg>
    </div>
    <div className="bk-controls" style={{opacity:key?1:0,transition:reduced?'none':undefined}}>
      {!key?null:key==="A · D"?<><kbd>A</kbd><kbd>D</kbd> 이동</>:key==='D'?<><kbd>D</kbd> 배신의 회랑으로</>:key==='E'?<><kbd>E</kbd> 커튼 열기</>:<><kbd>Space</kbd> 점프</>}
    </div>
  </>;
}
