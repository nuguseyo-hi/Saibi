import { Fragment, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { chapter1 } from '../content';
import type { Chapter1State } from '../rules';
import { proof, sourceRecord } from './proof';
import { stairs, wordText } from './stairs';

interface Props {
  blank:boolean; assisted:boolean;
  progress: Chapter1State;
  link: (step: string, source: string) => boolean;
  close: () => void;
}

const steps = stairs.steps;
const sources = proof.board.sources;
const rowY = (i: number, n: number) => 23 + i * (59 / Math.max(1, n - 1));
const L = 38, R = 62;

/** "웅크린 [[여우]] 한 마리." with the marked word in bold. */
function Echo({ text }: { text: string }) {
  return <>{text.split(/(\[\[[^\]]+\]\])/).map((part, i) => part.startsWith('[[')
    ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>)}</>;
}

/**
 * The empty board: tie each stair answer to where it was learned. A correct thread stays gold and
 * echoes the day line (only if that word was picked up); a wrong one snaps and can be tried again.
 * Linking saves the link and nothing else.
 */
export function ProofBoard({ blank, assisted, progress, link, close }: Props) {
  const links = progress.proof?.links ?? [];
  const [picked, pick] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; x: number; y: number } | null>(null);
  const [snap, setSnap] = useState<{ from: number; to: number } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => { board.current?.querySelector<HTMLButtonElement>('.board-answer:not([data-linked=true])')?.focus(); }, []);
  // Esc must close the board wherever focus is (a clicked disabled card leaves it on the page body).
  const latest = useRef({ picked, close });
  latest.current = { picked, close };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (latest.current.picked !== null) pick(null); else latest.current.close();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  useEffect(() => {
    if (!snap) return;
    const t = setTimeout(() => setSnap(null), 650);
    return () => clearTimeout(t);
  }, [snap]);

  const sourceOf = (step: string) => sources.findIndex(s => s.word === steps.find(x => x.id === step)!.word);
  function attempt(from: number, to: number) {
    pick(null);
    if (blank || links.includes(steps[from].id)) return;
    if (!link(steps[from].id, sources[to].id)) setSnap({ from, to });
    board.current?.querySelector<HTMLButtonElement>('.board-answer:not([data-linked=true])')?.focus();
  }
  function local(e: { clientX: number; clientY: number }) {
    const r = board.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 };
  }
  function down(e: ReactPointerEvent<HTMLButtonElement>, i: number) {
    if (blank || e.button !== 0 || !e.isPrimary || links.includes(steps[i].id)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: i, ...local(e) });
  }
  function up(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const card = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-source]');
    const moved = Math.hypot(local(e).x - L, 0) > 4;
    setDrag(null);
    if (card) attempt(drag.from, Number(card.dataset.source));
    else if (!moved || e.currentTarget.contains(document.elementFromPoint(e.clientX, e.clientY))) pick(picked === drag.from ? null : drag.from);
  }

  return <div className="proof-board-panel" role="dialog" aria-label={proof.board.name} ref={board}
    onKeyDown={e => e.stopPropagation()}>
    <header><strong>{proof.board.name}</strong><small>{proof.board.blank}</small></header>
    <svg className="board-threads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {links.map(id => {
        const i = steps.findIndex(s => s.id === id), j = sourceOf(id);
        return <line key={id} className="gold" x1={L} y1={rowY(i, steps.length)} x2={R} y2={rowY(j, sources.length)} />;
      })}
      {snap && <g className="snapped">
        <line x1={L} y1={rowY(snap.from, steps.length)} x2={(L + R) / 2 - 2} y2={(rowY(snap.from, steps.length) + rowY(snap.to, sources.length)) / 2 + 3} />
        <line x1={(L + R) / 2 + 2} y1={(rowY(snap.from, steps.length) + rowY(snap.to, sources.length)) / 2 - 3} x2={R} y2={rowY(snap.to, sources.length)} />
      </g>}
      {drag && <line className="live" x1={L} y1={rowY(drag.from, steps.length)} x2={drag.x} y2={drag.y} />}
    </svg>
    {steps.map((step, i) => {
      const linked = links.includes(step.id);
      return <button key={step.id} className="board-answer" disabled={blank} data-linked={linked} aria-pressed={picked === i}
        style={{ top: rowY(i, steps.length) + '%' }}
        onPointerDown={e => down(e, i)} onPointerMove={e => { if (drag && e.currentTarget.hasPointerCapture(e.pointerId)) setDrag({ ...drag, ...local(e) }); }}
        onPointerUp={up} onLostPointerCapture={() => setDrag(null)}
        onClick={e => { if (!e.detail && !linked) pick(picked === i ? null : i); }}
        aria-label={`${step.question} ${blank?'◇':wordText(step.word)}${linked ? ', 출처 확인됨' : ''}`}>
        <small>{step.question}</small>{blank?'◇':wordText(step.word)}
      </button>;
    })}
    {sources.map((source, j) => {
      const record = sourceRecord(chapter1, progress, source.id);
      const tied = links.some(id => sourceOf(id) === j);
      return <button key={source.id} className="board-source" data-source={j} data-record={!!record.echo} data-tied={tied}
        style={{ top: rowY(j, sources.length) + '%' }} disabled={picked === null && !drag}
        onClick={() => { if (picked !== null) attempt(picked, j); }}>
        <span>{record.echo ? source.place : proof.board.faint}</span>
        {!record.echo && <small>{source.place}</small>}
        {record.echo && tied && <q><Echo text={record.echo} /></q>}
      </button>;
    })}
    <footer>{assisted&&!blank && links.length<steps.length && <button onClick={()=>{
      const i=steps.findIndex(s=>!links.includes(s.id));
      if(i>=0)attempt(i,sourceOf(steps[i].id));
    }}>✦　{proof.evidence.find(e=>e.id==='book')?.name}</button>}
    <button onClick={close}>닫기</button></footer>
  </div>;
}
