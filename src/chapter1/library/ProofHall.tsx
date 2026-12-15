import { useState } from 'react';
import { desks, proof, proven, type EditAction, type RecordState } from './proof';
import type { Landmark } from './LibraryScene';
import { ProofEdit } from './ProofEdit';
import './proof.css';

interface Props {
  knowsBook: boolean;
  record: RecordState;
  near: Landmark;
  reduced: boolean;
  disabled: boolean;
  edit: (action: EditAction) => void;
  interact: () => void;
  swap: (from: number, to: number) => void;
}

export function ProofHall({ knowsBook, record, near, reduced, disabled, interact, edit, swap }: Props) {
  const [picked, pick] = useState<number | null>(null);
  const [drag, move] = useState<{ x: number; y: number } | null>(null);
  const done = proven(record);
  const ready = record.seen.length === proof.rows.length;
  const name = (index: number) => {
    const row = proof.rows.find(row => row.id === record.order[index])!;
    return !knowsBook && row.id === 'book' ? row.source : row.name;
  };
  function choose(i: number) {
    if (picked !== null && picked !== i) swap(picked, i);
    pick(picked === null ? i : null);
  }

  return <div className="proof" data-done={done} data-reduced={reduced} inert={disabled}>
    {done ? <ProofEdit key={String(record.crossed) + record.word + disabled} record={record}
      near={near} disabled={disabled} edit={edit} interact={interact} /> : <>
    <div className="proof-board">
      <strong aria-live="polite">{proof.heading}</strong>
      {proof.rows.map((row, i) => <div className="proof-row" key={row.id}>
        <button disabled={!ready} data-position={i} aria-pressed={picked === i}
          aria-label={name(i) + ' · ' + row.role}
          onPointerDown={e => {
            if (e.button === 0 && e.isPrimary) e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (drag || e.clientY < rect.top || e.clientY > rect.bottom) {
              pick(i);
              move({ x: e.clientX, y: e.clientY });
            }
          }}
          onPointerUp={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.proof-row button');
            if (target && target !== e.currentTarget) {
              swap(i, Number(target.dataset.position));
              pick(null);
            } else if (target) choose(i);
            else pick(null);
          }}
          onLostPointerCapture={() => move(null)}
          onClick={e => { if (!e.detail) choose(i); }}>{name(i)}</button>
        <b>{row.role}</b>
        <span aria-live="polite">{record.seen.includes(i) ? row.quote : '◇　' + row.source}</span>
      </div>)}
    </div>
    {drag && picked !== null && <span className="proof-copy" style={{ left: drag.x, top: drag.y }}>{name(picked)}</span>}
    {proof.rows.map((row, i) => <button key={row.id} className="proof-desk"
      style={{ left: desks[i]/12.8 + '%' }} disabled={near !== i} onClick={interact}>
      {record.seen.includes(i) ? '✓ ' : near === i ? 'E　' : '◇ '}{row.source}
    </button>)}
    {!disabled && <div className="archive-help" aria-live="polite">
      {!ready ? '← → 이동　·　종이 앞에서 E로 증언 조사　　' + record.seen.length + ' / 3'
        : picked !== null ? '바꿀 이름표를 하나 더 선택하세요'
        : record.order.some((id, i) => id !== proof.initial[i]) ? '아직 증언과 다릅니다　·　이름표 두 장을 다시 맞바꾸세요'
        : '증언에 맞춰 이름표를 서로 드래그하거나 두 장을 차례로 선택하세요'}
    </div>}
    </>}
  </div>;
}
