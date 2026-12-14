import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { desks, proof, sourceDesk, type EditAction, type RecordState } from './proof';
import type { Landmark } from './LibraryScene';

const text = proof.edit;
const source = proof.rows[sourceDesk].source;

interface Props {
  record: RecordState;
  near: Landmark;
  edit: (action: EditAction) => void;
  interact: () => void;
  disabled: boolean;
}

export function ProofEdit({ record, near, edit, interact, disabled }: Props) {
  const { crossed, word } = record;
  const placed = word === 'placed';
  const collecting = crossed && word === 'hidden';
  const slot = useRef<HTMLButtonElement>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [miss, setMiss] = useState(false);
  const [selected, select] = useState(false);
  const operation = crossed ? 'insert' : 'strike';

  function release(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const target = document.elementFromPoint(e.clientX, e.clientY);
    setDrag(null);
    if (target === slot.current) {
      setMiss(false);
      select(false);
      edit({ type: operation });
    } else if (target === e.currentTarget && !drag) {
      select(!selected);
    } else {
      setMiss(true);
      select(false);
    }
  }

  return <>
    <div className="proof-board proof-edit" data-crossed={crossed} data-placed={placed}>
      <strong>{proof.reveal}</strong>
      <div className="proof-claim" aria-live="polite">
        {text.prefix}{' '}
        <button ref={slot} className="proof-slot" disabled={collecting || placed}
          aria-label={placed ? text.word : crossed ? '빈칸' : text.original}
          onClick={() => {
            if (selected) { edit({ type: operation }); select(false); setMiss(false); }
            else setMiss(true);
          }}>
          {placed ? text.word : text.original}
        </button>{text.suffix}
      </div>
      <div className="proof-tools">
        {collecting && <span>{text.memory} <b>{text.word}</b>…</span>}
        {!placed && !collecting && <button className="proof-tool" key={operation}
          aria-label={crossed ? text.word : '취소선'} aria-pressed={selected}
          onPointerDown={e => {
            if (e.button !== 0 || !e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setMiss(false);
          }}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) setDrag({ x: e.clientX, y: e.clientY });
          }}
          onPointerUp={release} onLostPointerCapture={() => setDrag(null)}
          onClick={e => { if (!e.detail) { select(!selected); slot.current?.focus(); } }}>
          {crossed ? text.word : '취소선'}
        </button>}
        {crossed && !disabled && <button className="proof-undo" onClick={() => {
          select(false); setMiss(false); edit({ type: 'restore' });
        }}>R　{placed ? '단어 회수' : '취소선 복원'}</button>}
      </div>
    </div>
    {drag && !disabled && <span className={crossed ? 'proof-copy' : 'proof-ink'} style={{ left: drag.x, top: drag.y }}>
      {crossed && text.word}
    </span>}
    {collecting && <button className="proof-desk proof-collect" style={{ left: desks[sourceDesk]/12.8+'%' }}
      disabled={near !== sourceDesk} onClick={interact}>{near === sourceDesk ? 'E　' : '◇ '}{source} · {text.word}</button>}
    {placed && <div className="proof-door" />}
    {!disabled && <div className="archive-help" aria-live="polite">
      {placed ? '오른쪽 문에서 E로 심사 마치기　·　R 단어 회수'
        : collecting ? `← → 이동　·　${source} 앞에서 E로 ‘${text.word}’ 수집`
        : selected ? '칠판의 밑줄 친 칸을 선택하세요'
        : (miss ? '다시 시도하세요　·　' : '') + (crossed
          ? `수집한 ‘${text.word}’를 지운 자리에 끌어 놓으세요　·　1 삽입`
          : `붉은 취소선을 ‘${text.original}’ 위로 끌어 놓으세요　·　Q 취소선`)}
    </div>}
  </>;
}
