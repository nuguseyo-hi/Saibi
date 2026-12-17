import {BellTower} from './BellTower';
import {LastChapel} from './LastChapel';
import {Vestibule} from './Vestibule';
import {ForestScreen} from './ForestScreen';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useStore } from 'zustand';
import LegacyGame from '../App';
import { ChoiceList, DialogueBox, DialogueLog } from '../components/Dialogue';
import { getDialogue } from '../domain/scenario';
import { scenario, meta, keywords, questions } from './content';
import { createPrologueStore } from './store';
import {AltarDungeon} from './AltarDungeon';
import { Backstage } from './BackstageScreen';
import { PrologueDungeon } from './PrologueDungeon';
import { EDIT_DURATION, INTERVENTION_DURATION, INTERVENTION_REDUCED_DURATION, RewriteText, RoleHandoff } from './PrologueEditing';
import './prologue.css';
import { StageMenu } from '../components/StageMenu';
import './ruins.css';
import { TheatreStage } from './TheatreStage';
import { GuardMeter } from './GuardMeter';
import { Chapter1App } from '../chapter1/Chapter1App';
import './stage.css';
import './arrival.css';
/** Night prayer ruins: delivered background and portraits (scripts/build-night-art.py). */
const RUINS='/assets/prologue/ruins-v2/';
const store=createPrologueStore({getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)});
/** Scene change: a short fade to the dark of the house and back (the striped drop curtain was retired). */
function Curtain({id}:{id:string}) {return <div className={`pro-curtain curtain-${id}`} aria-hidden="true"/>;}
export default function PrologueApp(){
 const game=useStore(store),p=game.progress;
 const [menu,setMenu]=useState(!game.hasSave),[legacy,setLegacy]=useState(false),[confirm,setConfirm]=useState(false),[log,setLog]=useState(false),[ledger,setLedger]=useState(false),[name,setName]=useState('');
 const [reduced,setReduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 const n=getDialogue(scenario,p.nodeId),m=meta[p.nodeId];
 const [theatreOpening,setTheatreOpening]=useState(false);
 const [rewriteFinished,setRewriteFinished]=useState(''),[handoffReady,setHandoffReady]=useState(''),[curtain,setCurtain]=useState('');
 const [flight,setFlight]=useState<{text:string;x:number;y:number;dx:number;dy:number}|null>(null);
 const collect=(id:string,button:HTMLButtonElement)=>{if(p.keywords.includes(id))return;const from=button.getBoundingClientRect(),to=document.querySelector('.stage-bookmark')!.getBoundingClientRect();if(!reduced)setFlight({text:keywords.find(k=>k.id===id)!.label,x:from.left,y:from.top,dx:to.right-from.left-80,dy:to.top-from.top});game.collect(id);};
 const transitionBusy=useRef(false),transitionTimers=useRef<ReturnType<typeof setTimeout>[]>([]);
 useEffect(()=>()=>transitionTimers.current.forEach(clearTimeout),[]);
 // The refused answer keeps a short hand-and-ink rewrite even with reduced effects.
 const intervention=p.nodeId==='forced_yes'&&m.scene==='theatre';
 const edited=m.mode!=='rewrite'||(reduced&&!intervention)||rewriteFinished===p.nodeId;
 useEffect(()=>{if(m.mode!=='rewrite')return;const timer=setTimeout(()=>setRewriteFinished(p.nodeId),intervention?(reduced?INTERVENTION_REDUCED_DURATION:INTERVENTION_DURATION):EDIT_DURATION);return()=>clearTimeout(timer);},[p.nodeId,m.mode]);
 const transition=(action:()=>void)=>{
  if(transitionBusy.current)return;
  if(reduced){action();return;}
  transitionBusy.current=true;setCurtain('closing');
  transitionTimers.current.push(setTimeout(()=>{action();setCurtain('opening');transitionTimers.current.push(setTimeout(()=>{setCurtain('');transitionBusy.current=false;},550));},550));
 };
 const next=()=>{
  if(transitionBusy.current)return;
  if(!edited){setRewriteFinished(p.nodeId);return;}
  if(m.mode==='transfer'&&!p.altar.possessed&&handoffReady!==p.nodeId){document.querySelector<HTMLElement>('.role-control')?.focus();return;}
  const nextId=n.next;
  if(nextId&&meta[nextId].scene!==m.scene)transition(()=>game.advance(p.nodeId));else game.advance(p.nodeId);
 };
 const speaker=(id:string)=>id==='inquisitor'?(p.name||'???'):id==='player'?'당신':'나레이터';
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(menu||legacy||log||ledger||p.phase!=='story'||e.repeat||!['Enter',' '].includes(e.key)||(e.target as HTMLElement).closest('button,input,textarea,dialog'))return;e.preventDefault();next();};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[game,p.phase,p.nodeId,menu,legacy,log,ledger,edited,handoffReady]);
 if(legacy||p.phase==='church')return <div className="legacy-integration"><button className="back-village" onClick={()=>{if(p.phase==='church')game.village();else setMenu(true);setLegacy(false);}}> {p.phase==='church'?`${p.name} · 세루스로 돌아가기`:'프롤로그 타이틀로'}</button><LegacyGame playerName={p.completed?p.name:undefined}/></div>;
 const start=()=>{game.start();setTheatreOpening(true);setMenu(false);setConfirm(false);setName('');};
 const title=()=>{setMenu(true);setLog(false);setLedger(false);};
 const scene=['dungeon','core'].includes(p.phase)?'dungeon':m.scene;
 const arrival=m.scene==='village';
 const visual=<div className={`pro-stage scene-${m.scene} ${m.mode==='infiltrate'?'await-touch':''} ${m.mode==='transfer'?'transferring':''}`}>
   {m.scene!=='theatre'&&<img className="pro-backdrop" src={arrival?'/assets/prologue/arrival/serus.webp':`${RUINS}background.webp`} alt=""/>}
   {m.scene==='theatre'?<TheatreStage nodeId={p.nodeId} opening={theatreOpening} reduced={reduced} settle={intervention&&edited}/>:
   m.scene==='ruins'?<>{p.playableId==='vessel'&&<img className="pro-actor vessel" src={`${RUINS}hooded.webp`} alt="얼굴이 보이지 않는 검은 로브의 인물"/>}{m.mode!=='transfer'&&<button disabled={m.mode!=='infiltrate'} className={`pro-actor inquisitor ${m.mode==='infiltrate'?'can-enter':''}`} onClick={()=>transition(game.enter)} aria-label="금발 인물의 심상세계로 침투"><img src={`${RUINS}knight.webp`} alt="손상된 갑옷을 입은 금발 기사"/>{m.mode==='infiltrate'&&<span>그의 마음에 손을 대기</span>}</button>}{m.mode==='transfer'&&p.altar.possessed&&<img className="pro-actor inquisitor" src={`${RUINS}knight.webp`} alt="최초의 사도"/>}{m.mode==='transfer'&&!p.altar.possessed&&<RoleHandoff name={p.name} src={`${RUINS}knight.webp`} ready={()=>setHandoffReady(p.nodeId)}/>}{m.guardVisible&&<GuardMeter shown={m.event==='guard_zero'&&!edited?100:p.guard} rewriting={m.event==='guard_zero'}/>}</>:
   p.nodeId!=='chapter_0'&&<img className="arrival-priest" src="/assets/prologue/arrival/apostle.webp" alt={`${p.name}, 최초의 사도`}/>}
 </div>;
 return <main className={`prologue-app ${reduced?'reduced-effects':''} phase-${p.phase} scene-${scene} ${p.phase==='story'?'framed-scene':''} ${curtain?'is-transitioning':''}`} >
  {(menu || (p.phase !== 'village' && scene !== 'dungeon')) && <StageMenu reduced={reduced} toggleEffects={()=>setReduced(v=>!v)} onTitle={menu ? undefined : title}>
    {!menu && p.phase==='story' && <>
      <button onClick={()=>setLedger(true)}>키워드 {p.keywords.length}/5</button>
      <button onClick={()=>setLog(true)}>대화 기록</button>
    </>}
  </StageMenu>}
  {menu ? <section className="pro-title">
    <img src="/assets/prologue/title.webp" alt="" />
    <div>
      <p className="title-motto">당신의 자리는 아직, 객석에 있습니다.</p>
      <h1>천 개의 가면</h1>
      <p className="pro-subtitle" lang="en">A THOUSAND MASKS</p>
      {confirm ? <div className="pro-confirm">
        <p>프롤로그 저장을 교체하고 처음부터 시작할까요?<br/>제1장도 새로 시작합니다.<br/>기존 에밀리아 테스트 저장은 유지됩니다.</p>
        <button autoFocus onClick={()=>setConfirm(false)}>취소</button>
        <button onClick={()=>transition(start)}>새로 시작</button>
      </div> : <nav aria-label="시작 메뉴">
        {game.hasSave && <button onClick={()=>setMenu(false)}>이어하기</button>}
        <button onClick={()=>game.hasSave||game.error?setConfirm(true):transition(start)}>새로 시작</button>
        <button className="pro-legacy-link" onClick={()=>setLegacy(true)}>기존 에밀리아 테스트 이어하기</button>
      </nav>}
    </div>
  </section> :
   p.tower&&!p.tower.completed?<BellTower store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>: 
   p.lastChapel&&!p.lastChapel.done?<LastChapel store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>: 
   (p.lesson||p.cue?.id==='chapel_intro')?<Vestibule store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>:
   p.forest&&p.forest!=='done'?<ForestScreen phase={p.forest} store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>:
   p.backstage?<Backstage initialStop={p.backstage} store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>:
   (p.phase==='dungeon'||p.phase==='core')?(p.dungeon.roomId==='altar'?<AltarDungeon store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>:<PrologueDungeon store={store} reduced={reduced} onTitle={title} toggleEffects={()=>setReduced(v=>!v)}/>):
   p.phase==='village'?<Chapter1App onTitle={title} toggleEffects={()=>setReduced(v=>!v)} name={p.name} runId={p.runId} reduced={reduced}/>:
   <section className={`pro-story ${m.scene==='theatre'&&theatreOpening&&p.nodeId==='myth_0'?'theatre-opening':''}`} key={m.scene}>
    {visual}
    {m.mode==='transfer'&&<p className="identity-transfer">이제 당신은, {p.name}입니다.</p>}
    <div className="pro-dialogue">
     {p.nodeId==='forced_yes'&&<div className={`choices rewritten-choices ${intervention&&!edited?`theatre-intervention ${reduced?'is-reduced':''}`:''}`} aria-label="수정된 대답">{getDialogue(scenario,'rescue').choices!.map((choice,i)=><button disabled className="choice" key={choice.id}><span className="choice-index">0{i+1}</span><span className="rewrite-target">{choice.id==='no'?<RewriteText before={choice.text} after={n.text} done={edited}/>:choice.text}{choice.id==='no'&&intervention&&!edited&&<img className="intervention-hand" src="/assets/prologue/theatre-v2/hand-l.webp" alt="" aria-hidden="true"/>}</span><span aria-hidden="true">↗</span></button>)}</div>}
     {n.choices&&<ChoiceList choices={n.choices} choose={id=>game.choose(n.id,id)}/>}
     {m.mode==='questions'&&<div className="question-menu">{questions.map(q=><button key={q.id} onClick={()=>game.ask(q.id)}>{p.questions.includes(q.id)?'✓ ':''}{q.text}</button>)}<button disabled={p.questions.length!==questions.length} onClick={game.finishQuestions}>질문을 마치다 · {p.questions.length}/3</button></div>}
     {m.mode==='name'&&<form className="pro-name" onSubmit={e=>{e.preventDefault();game.name(name);}}><label htmlFor="apostle-name">새로운 이름</label><input id="apostle-name" value={name} onChange={e=>setName(e.target.value)} maxLength={20} autoComplete="off" autoFocus placeholder="1~20자"/><button type="submit">이름을 주다</button></form>}
     <DialogueBox theatre hint={m.mode==='transfer'&&!p.altar.possessed&&handoffReady!==p.nodeId?'좌우 방향키로 금발 인물을 움직여 보세요.':m.mode==='rewrite'&&!edited?'다음 또는 Enter로 편집을 완성하고, 한 번 더 누르면 진행합니다.':m.mode==='questions'?'세 질문을 모두 확인하면 다음 장면으로 진행할 수 있습니다.':m.mode==='infiltrate'?'금발 인물을 클릭해 심상세계로 들어가세요.':m.mode==='name'?'이름을 입력하고 확인하세요.':undefined} node={p.nodeId==='forced_yes'?{...n,speaker:'narrator',text:getDialogue(scenario,'rescue').text}:n} speaker={speaker(p.nodeId==='forced_yes'?'narrator':n.speaker)} disabledNext={!['dialogue','rewrite','transfer'].includes(m.mode)||(m.mode==='transfer'&&!p.altar.possessed&&handoffReady!==p.nodeId)} onNext={next} content={m.mode==='rewrite'?(p.nodeId==='forced_yes'?getDialogue(scenario,'rescue').text:<RewriteText before={m.before??(p.rejectedNode?getDialogue(scenario,p.rejectedNode).text:'')} after={n.text} done={edited} hand={m.event==='guard_zero'}/>):m.segments?<>{m.segments.map(s=>s.keywordId?<button className={`collect-word ${p.keywords.includes(s.keywordId)?'collected':''}`} key={s.id} onClick={event=>collect(s.keywordId!,event.currentTarget)} aria-label={`${s.text} ${p.keywords.includes(s.keywordId)?'수집됨':'키워드 수집'}`}>{s.text}{p.keywords.includes(s.keywordId)&&<sup>✓</sup>}</button>:<span key={s.id}>{s.text}</span>)}</>:undefined}/>
     {game.actionError&&<p role="alert">{game.actionError}</p>}

    </div>
   </section>}
  {curtain&&<Curtain id={curtain}/>}
  {flight&&<span className="keyword-flight" aria-hidden="true" onAnimationEnd={()=>setFlight(null)} style={{left:flight.x,top:flight.y,'--flight-x':`${flight.dx}px`,'--flight-y':`${flight.dy}px`} as CSSProperties}>{flight.text}</span>}
  <div className={`pro-save ${game.error?'error':''}`} role="status">{game.error?<>{game.error}{game.hasSave&&<button onClick={game.retrySave}>저장 재시도</button>}</>:game.hasSave?'진행 자동 저장됨':''}</div>
  {log&&<DialogueLog entries={p.log.map(l=>({...l,kind:'dialogue'}))} name={speaker} close={()=>setLog(false)}/>}
  {ledger&&<div className="pro-ledger-overlay" role="dialog" aria-modal="true" aria-label="키워드 목록"><article className="pro-paper"><h2>마음에 닿는 말</h2><div className="keyword-ledger">{keywords.map(k=><span key={k.id} className={p.keywords.includes(k.id)?'owned':''}>{p.keywords.includes(k.id)?k.label:'아직 모르는 말'}</span>)}</div><p>대화에서 읽은 키워드는 다음 대사로 넘어갈 때 보관됩니다. 심상세계에서는 이 말들을 문장에 넣을 수 있습니다.</p><button autoFocus onClick={()=>setLedger(false)}>닫기</button></article></div>}
 </main>;
}
