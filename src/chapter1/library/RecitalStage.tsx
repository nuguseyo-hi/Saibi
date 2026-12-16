import {canSpeak, directions, type Cut} from './directions';
import { useRef, useState, type KeyboardEvent } from 'react';
import { chapter1 } from '../content';
import type { Chapter1State } from '../rules';
import type { Landmark } from './LibraryScene';
import { heard } from './memories';
import { bannerInk, lectern, perform, recital, type Performance } from './recital';
import { SwapThread } from './SwapThread';
import './recital.css';

type Tool = 'W' | 'F' | 'C';
export function useRecital(progress: Chapter1State, near: Landmark, focus: () => void, seal: () => void) {
  const [draft, setDraft] = useState<Performance>('applause');
  const [tool, open] = useState<Tool | null>(null);
  const [miss, setMiss] = useState(false);
  const state = progress.door?.id === 'vault' ? 'sealed' : draft;
  const fragments = heard(chapter1, progress).filter(f => f.night === 2);
  const ready = near !== lectern ? null : state === 'held' ? 'W' : state === 'recalled' ? 'F' : state === 'swapped' ? 'C' : null;
  function close() { open(null); setMiss(false); focus(); }
  function move(action: Parameters<typeof perform>[1], cuts:Cut[]=[]) {
    const next = perform(state, action, near, fragments.map(f => f.id), cuts);
    if (typeof action === 'object' && next === state) { setMiss(true); return; }
    if (next !== state) {
      setDraft(next);
      if (next === 'sealed') seal();
    }
    close();
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    if (tool) {
      if (e.key === 'Escape') close();
      else if (tool === 'C' && e.key === 'Enter') move('seal');
      else if (tool === 'W' && fragments[Number(e.key)-1]) move({insert: fragments[Number(e.key)-1].id});
      return e.key !== 'Tab';
    }
    if (e.code === 'KeyR') { move('undo'); return true; }
    if (ready && e.code === 'Key'+ready) { open(ready); return true; }
    return false;
  }
  return { state, tool, miss, fragments, key, move, close, near };
}

export function RecitalStage({ play, busy, cuts, weight, strike }: { strike?:()=>void; cuts:Cut[]; weight:number; play: ReturnType<typeof useRecital>; busy: boolean }) {
  const { state, tool, near, move, close, fragments, miss } = play;
  const start = useRef<number|null>(null);
  const text = recital.edit;
  const answerBook=fragments.find(f=>f.id==='book')?.word??'…';
  const swapped = state === 'swapped' || state === 'sealed';
  const filled = swapped || state === 'recalled';
  const answer = chapter1.memories.fragments.find(f => f.id === recital.fragment)!;
  return <div className="recital passage" data-step={state} data-near={near} inert={busy}>
    {weight>0 && <div className="honours">{weight===3?directions.weight:'✪ '.repeat(weight)}</div>}
    <div className="passage-pages">
      {cuts.includes('crowd') && <div className="vacant-house"/>}
      <div className="recital-banner" style={{top:bannerInk.y/7.2+'%'}}>
        <small>{text.prefix}</small>
        <strong style={strike?{pointerEvents:'auto',cursor:'crosshair'}:undefined}
          onPointerDown={e=>{
            if(!strike || e.button!==0)return;
            e.preventDefault();
            start.current=e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={()=>{start.current=null;}}
          onPointerUp={e=>{
            if(!strike || start.current===null)return;
            const r=e.currentTarget.getBoundingClientRect();
            if(Math.min(start.current,e.clientX)<r.left+r.width*.25 && Math.max(start.current,e.clientX)>r.right-r.width*.25 && e.clientY>=r.top && e.clientY<=r.bottom)strike();
          }}
          data-struck={!swapped && cuts.includes('clap')}>{swapped ? text.word : text.original}</strong>
        <small>{swapped || state === 'applause' ? text.suffix : '◇'}</small>
      </div>
      <article className="recital-script">
        <small>{recital.heading}</small>
        {cuts.includes('paper') ? <p>◇</p> : state === 'applause' ? <p>{cuts.includes('proud')?directions.echo:cuts.includes('self')?answerBook:recital.echo}{canSpeak(cuts) && <><br/><b>◇ {text.word}</b></>}</p>
          : state === 'struck' ? <p>{text.memory} <b>{text.word}</b></p>
          : state === 'sealed' ? <p>{recital.quiet}</p>
          : <><p>{recital.before} <b>{filled ? answer.word : '〔　　〕'}</b>{recital.after}</p>
            {filled && <div className="recital-roles">
              {tool === 'F' ? <SwapThread words={recital.roles} cancel={close} commit={() => move('swap')} />
                : <div>{recital.roles.map((_,i) => <b key={i}>{recital.roles[swapped ? 1-i : i]}</b>)}</div>}
              <div>{recital.rewards.map(r => <span key={r}>{r}</span>)}</div>
            </div>}
          </>}
      </article>
    </div>
    {!busy && <>
      {tool === 'W' && <div className="recital-words" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
        <small aria-live="polite">{miss ? recital.miss : '둘째 밤의 고해'}</small>
        {fragments.map((f,i) => <button key={f.id} onClick={() => move({insert:f.id})}>{i+1}　{f.word}</button>)}
        <button onClick={close}>취소</button>
      </div>}
      {tool === 'C' && <div className="seal-preview" role="dialog" aria-label="낭독 각인" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
        <p>{directions.stamp}</p><small>{recital.seal}</small><div><button onClick={close}>취소 · Esc</button>
        <button autoFocus onClick={() => move('seal')}>각인 · Enter</button></div>
      </div>}
    </>}
  </div>;
}
