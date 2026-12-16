import type { Cut } from './directions';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { chapter1 } from '../content';
import { accepts, left, stairs, top, width, wordText } from './stairs';
import './stairs.css';

const student = chapter1.npcs.find(n => n.id === chapter1.accuse.confessor);

function chime(index: number) {
  const audio = new AudioContext();
  const note = audio.createOscillator(), gain = audio.createGain();
  note.frequency.value = [523, 659, 784, 1047][index];
  gain.gain.setValueAtTime(.055, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .6);
  note.connect(gain).connect(audio.destination);
  note.onended = () => void audio.close();
  note.start();
  note.stop(audio.currentTime + .65);
}

interface Props {
  cuts: Cut[];
  count: number;
  /** The priest stands at the edge of the unfinished flight: only then does the blank take an answer. */
  near: boolean;
  /** Words the apostle picked out of day text, in the order found: the only answers the book offers. */
  known: readonly string[];
  finished: boolean;
  disabled: boolean;
  reduced: boolean;
  advance: () => void;
}

export function BorrowedStairs({ cuts, count, known, near, finished, reduced, disabled, advance }: Props) {
  const [guess, setGuess] = useState(false);
  const [selected, select] = useState('');
  const [wrong, setWrong] = useState(false);
  const [copy, setCopy] = useState<{ x: number; y: number } | null>(null);
  const slot = useRef<HTMLButtonElement>(null);
  const current = stairs.steps[count];
  const words = known.map(id => ({ id, answer: wordText(id) }));

  const [shaky,shake]=useState<Record<number,string>>({});
  const [late,expire]=useState(false);
  const timed=!cuts.includes('flight') && near && !!current && !disabled && !cuts.includes('deadline');
  useEffect(()=>{
    if(!timed){expire(false);return;}
    if(late){const reset=setTimeout(()=>expire(false),1400);return ()=>clearTimeout(reset);}
    const timer=setTimeout(()=>{select('');setGuess(false);expire(true);},12000);
    return ()=>{clearTimeout(timer);};
  },[timed,count,late]);
  function place(id: string) {
    if (disabled || late || !current || !id || !near) return;
    select('');
    if (!accepts(count, id)) {
      if(!cuts.includes('exact')){setWrong(true);return;}
      shake(list=>({...list,[count]:id}));
    }
    setWrong(false);
    setGuess(false);
    advance();
    if (!reduced && window.AudioContext) chime(count);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.closest('.archive-stage')!.getBoundingClientRect();
    setCopy({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  if(cuts.includes('flight')) return null;
  return <div className="borrowed" data-reduced={reduced} inert={disabled}>
    {!finished && <>
      <div className="borrow-book" data-count={words.length} style={{ backgroundImage: `url(${chapter1.nightArt.apokrisis})` }}>
        {near && current && cuts.includes('alone') && <button onClick={()=>place(current.word)}>✦　{wordText(current.word)}</button>}
        {!words.length && !cuts.includes('alone') && <p className="borrow-empty">아직 아무것도 적혀 있지 않다.</p>}
        {words.map(word => <button key={word.id} disabled={!current} aria-pressed={selected === word.id}
          onClick={e => { if (!e.detail) { select(word.id); setWrong(false); slot.current?.focus(); } }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            select(word.id); setWrong(false);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={move}
          onLostPointerCapture={() => setCopy(null)}
          onPointerUp={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            setCopy(null);
            if (document.elementFromPoint(e.clientX, e.clientY) === slot.current) place(word.id);
          }}>{word.answer}</button>)}
      </div>
      <div className="borrow-memory" key={count} aria-live="polite">
        {count > 0 && stairs.steps[count - 1].memory}
        <img src={student?.sprite} alt="" style={{ height: (12 - count * 2) + 'cqw' }} />
        {count < 3 && <span aria-hidden="true"><svg width="1em" height="1em" viewBox="0 0 30 30"><path fill="currentColor" d="M2 28Q5 6 27 2L23 12l-7 2 5 1-6 5-5 1-8 7M5 23L21 7 9 17Z"/></svg></span>}
      </div>
    </>}
    {stairs.steps.slice(0, count).map((step, i) =>
      <div className="borrow-tread" data-shaky={!!shaky[i]} key={step.id} style={{ left: left(i)/12.8+'%', top: top(i)/7.2+'%', width: width/12.8+'%' }}>
        {!finished && wordText(shaky[i]??step.word)}
      </div>)}
    {current && near && !known.includes(current.word) && <aside className="stair-inference">
      <button aria-expanded={guess} onClick={()=>setGuess(!guess)}>◇　{guess ? '추론 접기' : '기억의 윤곽 살피기'}</button>
      {guess && <><p>{current.riddle}</p>
        <div>{chapter1.words.filter(w=>!known.includes(w.id)).map(w=>
          <button key={w.id} onClick={()=>place(w.id)}>{w.text}</button>)}</div>
      </>}
    </aside>}
    {current && <div className="borrow-question" style={{ left: left(count)/12.8+'%', top: top(count)/7.2+'%' }}>
      <span aria-live="polite">{late?'…':wrong?'✕':current.question}</span>
      {timed&&!late&&<i key={count} className="stair-clock"/>}
      <button ref={slot} aria-disabled={!selected || !near} aria-label={current.question + ' 빈칸'} onClick={() => place(selected)}>〔　　 〕</button>
    </div>}
    {copy && <span className="borrow-copy" style={{ left: copy.x, top: copy.y }}>{words.find(w => w.id === selected)?.answer}</span>}
    {finished && <strong className="borrow-stamp">{stairs.stamp}</strong>}
  </div>;
}
