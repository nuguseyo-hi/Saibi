import {useCallback,useEffect,useRef,useState,type CSSProperties,type DragEvent,type ReactNode} from 'react';
import {useStore} from 'zustand';
import type Phaser from 'phaser';
import {PowerAward} from './PowerAward';
import {HouseCurtainTransition} from './HouseCurtain';
import {DungeonHud,type DungeonSettings} from './DungeonHud';
import {Guide} from './BackstageScreen';
import {ChapelSound} from './lastChapelSound';
import {stageInput} from './stageInput';
import {puppetArt} from './sideScroll';
import {altarBoss,altarStart} from './altarBoss';
import {awardedRite,brokenRite,cutRite,insertWords,riteInteraction,riteSlotNear,riteSlotOpen,riteText,riteWordNear} from './altarRite';
import type {AltarRite,InsertWord,RiteAction,RiteSlot,RiteWord} from './altarRite';
import type {AltarScene} from './AltarScene';
import type {PrologueStore} from './store';
import {keywords} from './content';
import type {Point} from '../dungeon/model';
import './altarRite.css';

const asset='/assets/prologue/';
const puppet=asset+'dungeon-v2/';
const companions=['/assets/chapter1/standing/gren.webp','/assets/chapter1/standing/kyle.webp'];
const fragments=['33% 19%, 46% 6%, 43% 28%, 38% 38%','46% 6%, 58% 2%, 60% 26%, 43% 28%',
 '58% 2%, 70% 15%, 65% 38%, 60% 26%','38% 38%, 43% 28%, 49% 32%, 47% 62%',
 '43% 28%, 60% 26%, 57% 50%, 47% 62%','60% 26%, 65% 38%, 68% 47%, 57% 50%',
 '44% 61%, 57% 50%, 63% 68%, 51% 73%'];
const trayWords=insertWords.map(id=>({id,label:keywords.find(w=>w.id===id)!.label}));
const label=(word:InsertWord)=>trayWords.find(w=>w.id===word)!.label;
const lines=(parts:string[][],breakAt:number,render:(part:string[],index:number)=>ReactNode)=>
 [parts.slice(0,breakAt),parts.slice(breakAt)].map((row,i)=><div key={i}>{row.map((part,j)=>render(part,i*breakAt+j))}</div>);
type EditMode='walk'|'deny'|'insert'|'stamp';

function MemoryPicture({side,seen,revealed,cut,word}:{
 side:'left'|'right';seen:boolean;revealed:boolean;cut:boolean;word:InsertWord|null;
}){
 const left=side==='left',selected=cut?'solved':word??'',paper=left?'left':'right';
 return <div className={'ar-picture '+paper+(seen?' seen':'')+(revealed?' torn':'')+(cut?' solved':'')} data-inserted={selected} aria-hidden="true">
  <img className="ar-memory-apostle" src={puppet+'blond-side.webp'} alt=""/>
  {left?<><img className="ar-companion one" src={companions[0]} alt=""/><img className="ar-companion two" src={companions[1]} alt=""/>
   <span className="ar-memory-beast"/><span className="ar-medal">✦</span></>:
   <><img className="ar-book-sun" src={asset+'theatre-v2/sun.webp'} alt=""/>
    <img className="ar-book-hand" src={asset+'hand.svg'} alt=""/></>}
  {word&&!cut&&<b className="ar-echo" key={word}>{word==='merit'?'✦':word==='sun'?'☼':word==='companion'?'♟':word==='betrayal'?'⌑':word==='attack'?'✷':word==='apostle'?'♱':'☾'}</b>}
 </div>;
}

function PaperStage({room,mode,actor,deny,put}:{room:AltarRite;mode:EditMode;actor:Point;deny:(word:RiteWord)=>void;put:(slot:RiteSlot,word?:InsertWord)=>void}){
 const cuts=cutRite(room),broken=brokenRite(room);
 const wordButton=(active:boolean,locked:boolean)=>(part:string[],i:number)=>{
  const [text,id]=part;
  if(!id)return <span key={i}>{text}</span>;
  return <button key={id} type="button" aria-pressed={room.erased.includes(id as RiteWord)} data-rite-word={id}
   disabled={!active||locked||!riteWordNear(id as RiteWord,actor)} onClick={()=>deny(id as RiteWord)}>{text}</button>;
 };
 const editable=mode==='deny'&&room.phase==='fight'&&!room.cue;
 const blank=(slot:RiteSlot)=>{
  const word=room[slot],active=mode==='insert'&&!room.cue&&riteSlotOpen(room,slot)&&riteSlotNear(slot,actor);
  return <button type="button" className="ar-blank" data-rite-slot={slot} disabled={!active} aria-label={word?label(word):'기억의 빈칸'}
   onDragOver={e=>{if(active)e.preventDefault();}} onDrop={(e:DragEvent<HTMLButtonElement>)=>{
    e.preventDefault();
    const id=e.dataTransfer.getData('text/saibi-word') as InsertWord;
    if(active&&insertWords.includes(id))put(slot,id);
   }} onClick={()=>put(slot)}>{word?label(word):'　　　　'}</button>;
 };
 const subject=['approach','mission','stamped'].includes(room.phase);
 return <div className="ar-papers">
  {room.phase==='entrance'&&<svg className="ar-lids" viewBox="0 0 1280 720" aria-hidden="true">
   <path d="M700 100Q710 100 723 109Q712 115 700 100Z M748 120Q757 123 762 130Q754 135 748 120Z"/>
  </svg>}
  {!broken&&<div className="ar-bound-oath" aria-hidden="true">{riteText.prior.map(line=><p key={line}>{line}</p>)}</div>}
  {room.phase==='collapse'&&<div className="ar-fragments" aria-hidden="true">
   {fragments.map((shape,i)=><i key={shape} style={{clipPath:'polygon('+shape+')','--piece':i,'--sway':(i-3)*1.65+'cqw'} as CSSProperties}/>)}
  </div>}
  <div className="ar-faint-wings" aria-hidden="true"><i/><i/></div>
  <svg className="ar-strings" viewBox="0 0 1280 720" aria-hidden="true">
   {([['left',468,380,359,344],['right',816,390,923,348]] as const).map(([side,x,y,tipX,tipY])=>
     <path key={side} className={cuts[side]?'cut':''} d={cuts[side]?`M${x} ${y}q-21 45 -6 93 M${tipX} ${tipY}q-16 53 3 92`:`M${x} ${y}Q${(x+tipX)/2} ${y-41} ${tipX} ${tipY}`}/>)}
  </svg>
  {!broken&&!cuts.left&&room.erased.includes('judge')&&!room.erased.includes('hand')&&<img className="ar-still-hand" src={puppet+'angel-hand.webp'} alt=""/>}
  {!broken&&riteText.banners.map((banner,i)=><div key={i} className={'ar-banner '+(i?'right':'left')}>
   {lines(banner,i?4:3,wordButton(editable,false))}
  </div>)}
  {room.phase!=='entrance'&&room.phase!=='returned'&&riteText.claims.map((claim,i)=>{
   const side=i?'right':'left',revealed=room.erased.includes(i?'sunClaim':'betrayalClaim');
   return <article className={'ar-book '+side+(cuts[side]?' cut':'')+(revealed?' torn':'')} key={side}>
    <MemoryPicture side={side} seen={room.seen.includes(i?'rightVisit':'leftVisit')} revealed={revealed} cut={cuts[side]} word={room[side]}/>
    <div className="ar-claim">{lines(claim,1,wordButton(editable,cuts[side]))}</div>
    {revealed&&<p className="ar-page-tear"><span>{riteText.blanks[i][0]}</span>{blank(side)}{riteText.blanks[i][1]}</p>}
   </article>;
  })}
  {subject&&<img className="ar-subject" src={puppet+'blond-side.webp'} alt=""/>}
  {(room.phase==='mission'||room.phase==='stamped')&&<div className={'ar-mission '+(room.phase==='stamped'?' stamped':'')}>
   <div className="ar-old-oath" aria-hidden="true">{riteText.prior.map(line=><p key={line}>{line}</p>)}</div>
   <p>{riteText.blanks[2][0]} {blank('mission')}{riteText.blanks[2][1]}</p><p>{riteText.purpose}</p>
   {room.mission==='apostle'&&<span className="ar-impression" aria-hidden="true">✥</span>}
  </div>}
  {room.phase==='possessed'&&<div className="ar-door" aria-hidden="true"/>}
  {room.phase==='stamped'&&!room.cue&&<img className="ar-offered" src={asset+'hand.svg'} alt=""/>}
 </div>;
}

export function AltarDungeon({store,reduced,onTitle,toggleEffects}:DungeonSettings & {store:PrologueStore}){
 const p=useStore(store,s=>s.progress),error=useStore(store,s=>s.error);
 const room=p.altarRite;
 const sound=useRef<ChapelSound|null>(null);
 const canvas=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null),scene=useRef<AltarScene|null>(null);
 const actorSprite=useRef<HTMLDivElement>(null);
 const [actor,locate]=useState<Point>(altarStart),[mode,edit]=useState<EditMode>('walk');
 const [paused,pause]=useState(false),[ready,loaded]=useState(false),[failed,fail]=useState(false);
 const [entranceOpened,setEntranceOpened]=useState(false);
 const [selected,select]=useState<InsertWord|null>(null);
 const [transition,setTransition]=useState<{type:'handoff'|'exit';position:Point}|null>(null);
 const [imprint,showImprint]=useState(false);
 const joining=transition?.type==='handoff',leaving=transition?.type==='exit';
 const opening=(!room||room.phase==='entrance')&&!entranceOpened&&!failed;
 const entranceBlocked=opening&&!reduced;
 const finishOpening=useCallback(()=>setEntranceOpened(true),[]);
 const finishExit=useCallback(()=>{
  if(transition?.type!=='exit')return;
  store.getState().riteAct({type:'exit'},transition.position);
  setTransition(null);
 },[store,transition]);
 const latest=useRef({paused,mode,reduced,leaving,joining,entranceBlocked});
 latest.current={paused,mode,reduced,leaving,joining,entranceBlocked};
 const focus=()=>stage.current?.focus();
 const point=()=>scene.current?.position()??actor;
 const act=(action:RiteAction)=>store.getState().riteAct(action,point());
 const tray=trayWords.filter(w=>p.keywords.includes(w.id));
 const disabled=!ready||!room||paused||entranceBlocked||leaving||joining||p.dungeon.stability===0;
 const changeMode=(next:EditMode)=>{scene.current?.clearInput();edit(next);focus();};
 const currentSlot=room?(['left','right','mission'] as const).find(id=>riteSlotOpen(room,id)&&riteSlotNear(id,actor)):undefined;
 const setWord=(slot:RiteSlot,word?:InsertWord)=>{
  const value=word??selected;
  if(mode==='insert'&&!disabled&&value){
   act({type:'insert',slot,word:value});
   const updated=store.getState().progress.altarRite;
   if(updated&&slot!=='mission'&&cutRite(updated)[slot])changeMode('walk');
  }
  focus();
 };
 useEffect(()=>{
  const sync=()=>{
   const audio=sound.current;
   if(!audio)return;
   if(document.hidden||paused||mode!=='walk')audio.suspend();
   else{
    const active=room?.phase==='entrance'||room?.phase==='fight'&&!(cutRite(room).left&&cutRite(room).right);
    audio.resume();audio.mix(active?2:0,Boolean(active),!active,false);
   }
  };
  sync();
  document.addEventListener('visibilitychange',sync);
  return ()=>document.removeEventListener('visibilitychange',sync);
 },[paused,mode,room]);
 useEffect(()=>()=>sound.current?.close(),[]);
 const unlockAudio=()=>{
  if(sound.current)return;
  try{
   sound.current=new ChapelSound();
   if(room?.phase==='entrance'||room?.phase==='fight'){sound.current.resume();sound.current.mix(2,true,false,false);}
  }catch{/* Audio is optional on browsers that disable Web Audio. */}
 };
 const award=room?.phase==='award'&&!room.cue;
 const stampReady=room?.phase==='mission'&&room.mission==='apostle'&&!room.cue&&riteSlotNear('mission',actor);
 const context=room&&mode==='walk'&&!disabled?riteInteraction(room,actor):null;
 useEffect(()=>{
  const element=canvas.current!,root=stage.current!;
  let disposed=false,game:Phaser.Game|undefined;
  store.getState().enterRite();
  void Promise.all([import('phaser'),import('./AltarScene')]).then(([{default:Phaser},{AltarScene}])=>{
   if(disposed||!store.getState().progress.altarRite)return;
   const instance=new AltarScene({
    read:()=>store.getState().progress,
     paused:()=>latest.current.paused||latest.current.mode!=='walk'||latest.current.entranceBlocked||latest.current.leaving||latest.current.joining||
      document.hidden||!root.contains(document.activeElement),
    reduced:()=>latest.current.reduced,
    act:(action,position)=>store.getState().riteAct(action,position),
    hit:(position,frame,now)=>store.getState().riteHit(position,frame,now),
    checkpoint:position=>store.getState().checkpoint(position),
    locate:position=>{if(!disposed)locate(position);},
    drawActor:(x,foot,direction)=>{
     const sprite=actorSprite.current;
     if(!sprite)return;
     sprite.style.left=x/12.8+'%';sprite.style.top=foot/7.2+'%';sprite.style.scale=direction+' 1';
    },
    ready:()=>{if(!disposed){loaded(true);root.focus();}},
   });
   scene.current=instance;
   game=new Phaser.Game({type:Phaser.AUTO,parent:element,width:1280,height:720,backgroundColor:'#18131b',
    input:stageInput(root),scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
    physics:{default:'arcade',arcade:{gravity:{x:0,y:0},debug:false}},audio:{noAudio:true},scene:[instance]});
  }).catch(()=>{if(!disposed)fail(true);});
  const save=()=>{scene.current?.clearInput();if(scene.current)store.getState().checkpoint(scene.current.position());};
  window.addEventListener('pagehide',save);window.addEventListener('blur',save);
  return ()=>{
   disposed=true;window.removeEventListener('pagehide',save);window.removeEventListener('blur',save);
   scene.current=null;game?.destroy(true);element.replaceChildren();
  };
 },[store]);
 useEffect(()=>{
  if((!joining&&!imprint)||paused)return;
  const timer=setTimeout(()=>{
   if(transition?.type==='handoff'){
    store.getState().riteAct({type:'handoff'},transition.position);
    setTransition(null);
   }
   if(imprint)showImprint(false);
   },reduced?50:joining?850:750);
  return ()=>clearTimeout(timer);
  },[transition,joining,imprint,reduced,paused,store]);
 function confirm(){
  if(mode!=='stamp'||!stampReady||disabled)return;
  act({type:'stamp'});
  if(store.getState().progress.altarRite?.phase!=='stamped')return;
  changeMode('walk');showImprint(true);
  try{
   const context=new AudioContext(),osc=context.createOscillator(),amp=context.createGain(),now=context.currentTime;
   osc.type='triangle';osc.frequency.setValueAtTime(93,now);osc.frequency.exponentialRampToValueAtTime(33,now+.16);
   amp.gain.setValueAtTime(.24,now);amp.gain.exponentialRampToValueAtTime(.001,now+.24);
   osc.connect(amp).connect(context.destination);osc.start();osc.stop(now+.26);osc.onended=()=>void context.close();
  }catch{/* The visual seal also plays without sound. */}
 }
 function interact(){
  if(disabled||mode!=='walk')return;
  const live=store.getState().progress.altarRite,position=point();
  const action=live?riteInteraction(live,position):null;
  if(action==='mission')store.getState().riteAct({type:action},position);
  else if(action){
   scene.current?.clearInput();
   setTransition({type:action,position});
  }
  focus();
 }
 const cue=room?.cue,spoken=cue?riteText.dialogue[cue.id][cue.index]:null;
 return <section className="side-dungeon ar-room">
  <div ref={stage} tabIndex={0} className={'ar-stage'+(joining?' joining':'')+(imprint?' imprinting':'')}
   role="application" aria-label="이름 없는 제단" data-mode={mode} data-phase={room?.phase} data-x={Math.round(actor.x)} data-y={Math.round(actor.y)}
   data-cut-left={room&&cutRite(room).left} data-cut-right={room&&cutRite(room).right} data-paused={paused}
   onPointerDown={e=>{unlockAudio();if(e.target===canvas.current||e.target instanceof HTMLCanvasElement)focus();}}
   onKeyDown={e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||paused)return;
    unlockAudio();
    if(e.code==='Escape'){
     e.preventDefault();
     if(mode!=='walk')changeMode('walk');
     else if(!leaving&&!joining)pause(true);
     return;
    }
    if(disabled||!room||imprint)return;
    if(award){if(e.code==='Enter'||e.code==='Space'){e.preventDefault();act({type:'award'});focus();}return;}
    if(e.code==='KeyQ'&&(mode==='deny'||room.phase==='fight'&&(!cue||mode==='insert'))){changeMode(mode==='deny'?'walk':'deny');return;}
    if(e.code==='KeyW'&&(mode==='insert'||['fight','mission'].includes(room.phase)&&(!cue||mode==='deny'))){changeMode(mode==='insert'?'walk':'insert');return;}
    if(cue){if(['Enter','Space','KeyE'].includes(e.code)){e.preventDefault();act({type:'next'});focus();}return;}
    if(e.code==='KeyC'&&stampReady){changeMode('stamp');return;}
    if(e.code==='KeyE'&&mode==='insert'&&currentSlot){setWord(currentSlot);return;}
    if(e.code==='KeyE'&&mode==='walk'){interact();return;}
    if(e.code==='KeyR'&&currentSlot&&(mode==='insert'||mode==='walk')){
     act({type:'insert',slot:currentSlot,word:null});focus();return;
    }
    if(mode==='insert'&&/^[1-7]$/.test(e.key)){select(tray[Number(e.key)-1]?.id??null);return;}
    if(e.code==='Space'&&!(e.target instanceof Element&&e.target.closest('button'))){
     e.preventDefault();
     if(mode==='walk')scene.current?.queueJump();
    }
    if(e.code.startsWith('Arrow'))e.preventDefault();
   }}>
   <div className="ar-canvas" ref={canvas}/>
   <div className="ar-actor" ref={actorSprite} style={{width:puppetArt.width/12.8+'%',height:puppetArt.height/7.2+'%',
    translate:'-50% -'+puppetArt.footY/puppetArt.sourceHeight*100+'%'}} aria-hidden="true">
    {ready&&!joining&&<img src={puppet+(room?.phase==='possessed'?'blond-side.webp':'robe-side.webp')} alt=""/>}
   </div>
   {!ready&&<p className="ar-controls ar-loading">{failed?'무대를 불러오지 못했습니다.':'천사의 무대를 펼치는 중…'}</p>}
   {opening&&<HouseCurtainTransition direction="open" paused={paused||!ready} reduced={reduced} onFinish={finishOpening}/>}
   {ready&&room&&<>
    <PaperStage room={room} actor={actor} mode={mode} deny={word=>{act({type:'deny',word});focus();}} put={setWord}/>
    <Guide reduced={reduced||paused||mode!=='walk'||!!cue} run={{x:actor.x,y:actor.y,camera:0,line:null,prompt:'',intro:0,exitTime:leaving?160:0}}
     message={spoken?.[0]==='guide'&&!imprint?spoken[1]:undefined}/>
    {spoken&&spoken[0]!=='guide'&&!imprint&&<div className={'ar-voice '+spoken[0]} role="status">{spoken[1]}</div>}
    {cue?.id==='intro'&&cue.index<2&&<div className="ar-name">{altarBoss.title}</div>}
    {joining&&<div className="ar-joining" style={{left:actor.x/12.8+'%',top:actor.y/7.2+'%'}} aria-hidden="true">
     <img src={puppet+'blond-side.webp'} alt=""/><img src={puppet+'robe-side.webp'} alt=""/>
    </div>}
    {leaving&&<HouseCurtainTransition direction="close" paused={paused} reduced={reduced} onFinish={finishExit}/>}
    {award&&<PowerAward kind="seal" close={()=>{act({type:'award'});focus();}}/>}
    {mode==='insert'&&!cue&&<div className="word-tray ar-tray" aria-label="단어 보관함">
     {tray.map((w,i)=><button key={w.id} type="button" draggable data-rite-insert={w.id} aria-pressed={selected===w.id}
      onClick={()=>{select(w.id);focus();}} onDragStart={e=>{e.dataTransfer.setData('text/saibi-word',w.id);select(w.id);}}>
      <kbd>{i+1}</kbd> {w.label}</button>)}
    </div>}
    {mode==='stamp'&&stampReady&&<div className="ar-stamp" role="dialog" aria-label="사명 각인">
     <img src={asset+'theatre-v2/hand-r.webp'} alt=""/><button onClick={confirm} aria-label="인장 찍기"><span>✥</span></button>
     <small>Esc 취소</small>
    </div>}
    {!award&&!leaving&&!joining&&!imprint&&p.dungeon.stability>0&&mode!=='stamp'&&<div className="ar-controls">
     {cue?<button onClick={()=>{act({type:'next'});focus();}}><kbd>Enter</kbd> 다음 ◇</button>:
      mode==='deny'?'클릭 부정 · 해제　 Q 돌아가기':
      mode==='insert'?'숫자 선택　 E 삽입　 R 회수　 W 닫기':
      context?<button onClick={interact}><kbd>E</kbd> {context==='exit'?'문 열기':context==='handoff'?'손을 잡는다':'사도에게 다가가기'}</button>:
      stampReady?<button onClick={()=>changeMode('stamp')}><kbd>C</kbd> 사명 각인</button>:
      room.phase==='fight'?'Q 부정　 W 삽입':room.phase==='mission'?'W 삽입':null}
    </div>}
    {p.dungeon.stability===0&&!paused&&<div className="ar-retry"><button onClick={()=>{store.getState().retry();changeMode('walk');}}>제단에서 다시 시작</button></div>}
    {error&&<button className="ar-error" onClick={()=>store.getState().retrySave()}>{error} 저장 재시도</button>}
   </>}
   <div className="ar-hud">
    <DungeonHud progress={p} title="이름 없는 제단" life={p.dungeon.stability} reduced={reduced} toggleEffects={toggleEffects}
     paused={paused} pause={()=>pause(true)} resume={()=>{pause(false);requestAnimationFrame(focus);}} onTitle={onTitle}>
     <p>A · D 이동　Space 점프　Q 부정　W 삽입</p><p>클릭 부정 또는 해제　드래그 또는 숫자·E로 삽입　R 회수　E 상호작용</p>
     {room&&awardedRite(room)&&<p>C 사명 각인　Esc 취소</p>}
    </DungeonHud>
   </div>
  </div>
 </section>;
}
