import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { chapter1 } from '../content';
import { accepts, left, stairs, top, width } from './stairs';
import './stairs.css';

const words = [2, 0, 3, 1].map(i => stairs.steps[i]);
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
  count: number;
  /** Clue ids the apostle holds: day knowledge shows in the record beside the current step. */
  known: readonly string[];
  finished: boolean;
  disabled: boolean;
  reduced: boolean;
  advance: () => void;
}

export function BorrowedStairs({ count, known, finished, reduced, disabled, advance }: Props) {
  const [selected, select] = useState('');
  const [wrong, setWrong] = useState(false);
  const [copy, setCopy] = useState<{ x: number; y: number } | null>(null);
  const slot = useRef<HTMLButtonElement>(null);
  const current = stairs.steps[count];
  const record = current && known.includes(current.clue) ? chapter1.clues.find(c => c.id === current.clue) : undefined;

  function place(id: string) {
    if (disabled || !current || !id) return;
    select('');
    if (!accepts(count, id)) { setWrong(true); return; }
    setWrong(false);
    advance();
    if (!reduced && window.AudioContext) chime(count);
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rect = e.currentTarget.closest('.archive-stage')!.getBoundingClientRect();
    setCopy({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }

  return <div className="borrowed" data-reduced={reduced} inert={disabled}>
    {!finished && <>
      <div className="borrow-book" style={{ backgroundImage: `url(${chapter1.nightArt.apokrisis})` }}>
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
      <div className="borrow-tread" key={step.id} style={{ left: left(i)/12.8+'%', top: top(i)/7.2+'%', width: width/12.8+'%' }}>
        {!finished && step.answer}
      </div>)}
    {current && <div className="borrow-question" style={{ left: left(count)/12.8+'%', top: top(count)/7.2+'%' }}>
      <span aria-live="polite">{wrong ? '다른 답을 옮겨 보세요.' : current.question}</span>
      <button ref={slot} aria-disabled={!selected} aria-label={current.question + ' 빈칸'} onClick={() => place(selected)}>〔　　 〕</button>
    </div>}
    {current && <aside className="borrow-record" key={current.id} data-known={!!record} aria-live="polite">
      <small>✦　낮의 기록</small>
      {record
        ? <><h3>{current.source}</h3><p>{record.text.replace(/^[^:]{1,24}:\s*/, '')}</p></>
        : <><h3>아직 모르는 기록</h3><p>{current.hint}</p></>}
    </aside>}
    {copy && <span className="borrow-copy" style={{ left: copy.x, top: copy.y }}>{words.find(w => w.id === selected)?.answer}</span>}
    {finished && <strong className="borrow-stamp">{stairs.stamp}</strong>}
  </div>;
}
