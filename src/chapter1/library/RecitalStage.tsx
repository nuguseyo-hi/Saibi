import { useState, type KeyboardEvent } from 'react';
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
  function move(action: Parameters<typeof perform>[1]) {
    const next = perform(state, action, near, fragments.map(f => f.id));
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
    if (e.currentTarget.classList.contains('denying')) {
      if (e.key === 'Enter') move('strike');
      return true;
    }
    if (e.code === 'KeyR') { move('undo'); return true; }
    if (ready && e.code === 'Key'+ready) { open(ready); return true; }
    return false;
  }
  return { state, tool, miss, fragments, key, move, close, near };
}

export function RecitalStage({ play, busy }: { play: ReturnType<typeof useRecital>; busy: boolean }) {
  const { state, tool, near, move, close, fragments, miss } = play;
  const text = recital.edit;
  const swapped = state === 'swapped' || state === 'sealed';
  const filled = swapped || state === 'recalled';
  const answer = chapter1.memories.fragments.find(f => f.id === recital.fragment)!;
  const help = tool === 'F' ? '두 대상을 끌어 잇거나 차례로 선택　·　Esc 취소'
    : near === 0 && state === 'applause' ? 'Q 유지 + 박수에 긋기　·　Q + Enter'
    : state === 'applause' ? '객석 현수막 앞으로　·　Space 칭찬 뛰어넘기'
    : state === 'sealed' ? '오른쪽 봉인문으로　→'
    : near !== lectern ? '오른쪽 연단으로　·　Space 칭찬 뛰어넘기'
    : state === 'struck' ? 'E　침묵 줍기'
    : (state === 'held' ? 'W　고해의 파편' : state === 'recalled' ? 'F　갈채와 침묵의 대상 바꾸기' : 'C　각인 미리 보기') + '　·　R 되돌리기';
  return <div className="recital passage" data-step={state} data-near={near} inert={busy}>
    <div className="passage-pages">
      <div className="recital-banner" style={{top:bannerInk.y/7.2+'%'}}>
        <small>{text.prefix}</small>
        <strong data-struck={!swapped && state !== 'applause'}>{swapped ? text.word : text.original}</strong>
        <small>{swapped || state === 'applause' ? text.suffix : '◇'}</small>
      </div>
      <article className="recital-script">
        <small>{recital.heading}</small>
        {state === 'applause' ? <p>{recital.echo}</p>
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
        <small aria-live="polite">{miss ? recital.miss : '둘째 밤의 고해　·　Esc 취소'}</small>
        {fragments.map((f,i) => <button key={f.id} onClick={() => move({insert:f.id})}>{i+1}　{f.word}</button>)}
        <button onClick={close}>취소</button>
      </div>}
      {tool === 'C' && <div className="seal-preview" role="dialog" aria-label="낭독 각인" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
        <p>{recital.seal}</p><div><button onClick={close}>취소 · Esc</button>
        <button autoFocus onClick={() => move('seal')}>각인 · Enter</button></div>
      </div>}
      {(!tool || tool === 'F') && near !== 'gate' && near !== 'back' && <div className="archive-help">{help}</div>}
    </>}
  </div>;
}
