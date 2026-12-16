import { Fragment, useState, useRef } from 'react';
import type { Landmark } from './LibraryScene';
import { complete, vault, type PageAction, type Page } from './vault';
import './vault.css';

interface Props {
  page: Page; aiming:boolean;
  near: Landmark;
  disabled: boolean;
  reduced: boolean;
  alter: (action: PageAction) => void;
  interact: () => void;
}

export function ForbiddenStacks({ page, aiming, near, disabled, reduced, alter, interact }: Props) {
  const [picked, pick] = useState<number | null>(null);
  const [drag, move] = useState<{ x: number; y: number } | null>(null);

  const start=useRef<number|null>(null);
  const done = complete(page);
  const tools = [-1, ...page.fields.flatMap((field, i) => field.word === 'held' ? [i] : [])];
  const label = (i: number) => i < 0 ? '취소선' : vault.slots[i].word;
  const memory = typeof near === 'number' && page.fields[near].crossed ? vault.slots[near].memory : null;

  function place(i: number, tool: number | null) {
    const field = page.fields[i];
    if (tool === null) { return; }
    if (tool < 0 && !field.crossed) alter({ type: 'strike', index: i });
    else if (field.crossed && field.word === 'held' && tool === i)
      alter({ type: 'insert', index: i, wordId: vault.slots[tool].id });
    else { return; }
    pick(null);

  }

  return <div className="proof vault" inert={disabled} data-done={done} data-reduced={reduced}>
    <div className="vault-script">
      <small aria-live="polite">{done ? vault.closing : memory ?? vault.opening}</small>
      <div className="vault-verse" aria-live="polite">{vault.prefix}
        {vault.slots.map((slot, i) => {
          const field = page.fields[i];
          const filled = field.word === 'placed';
          return <Fragment key={slot.id}>
            <button className="vault-slot" data-index={i} data-cut={field.crossed && !filled}
              data-filled={filled} data-aim={aiming&&!field.crossed}
              onPointerDown={e=>{
                if(!aiming||field.crossed||e.button!==0)return;
                e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);start.current=e.clientX;
              }}
              onLostPointerCapture={()=>{start.current=null;}}
              onPointerUp={e=>{
                const r=e.currentTarget.getBoundingClientRect();
                if(aiming&&start.current!==null&&e.clientY>=r.top&&e.clientY<=r.bottom
                  &&Math.min(start.current,e.clientX)<r.left+r.width*.3&&Math.max(start.current,e.clientX)>r.left+r.width*.7)
                  alter({type:'strike',index:i});
              }} onClick={() => {if(!aiming)place(i,picked);}}>
              {filled ? slot.word : slot.original}
            </button>{filled ? slot.replacementSuffix : slot.suffix}
          </Fragment>;
        })}
      </div>
      {!disabled && <div className="vault-tools">
        {tools.map(i => {
          if (i < 0 ? page.fields.every(f => f.crossed) : !page.fields[i].crossed) return null;
          return <button key={i} className="vault-tool" data-ink={i < 0} aria-pressed={picked === i}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0) return;

              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              pick(i);
              move({ x: e.clientX, y: e.clientY });
            }}
            onPointerUp={e => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.vault-slot');
              move(null);
              if (target) place(Number(target.dataset.index), i);
              else pick(i);
            }}
            onLostPointerCapture={() => move(null)}
            onClick={e => { if (!e.detail) { pick(i);  } }}>{label(i)}</button>;
        })}
        {page.history.length > 0 && <button className="proof-undo" onClick={() => {
          pick(null);  alter({ type: 'restore' });
        }}>R　되돌리기</button>}
      </div>}
    </div>
    {drag && picked !== null && <span className={picked < 0 ? 'proof-ink' : 'proof-copy'}
      style={{ left: drag.x, top: drag.y }}>{picked >= 0 && label(picked)}</span>}
    {vault.slots.map((slot, i) => {
      const field = page.fields[i];
      if (field.word === 'placed') return <span className="vault-print" data-index={i} key={slot.id}>{slot.word}</span>;
      if (!field.crossed || field.word !== 'hidden') return null;
      return <button key={slot.id} className="proof-desk vault-source" style={{ left: slot.x / 12.8 + '%' }}
        disabled={near !== i} onClick={() => { pick(null);  interact(); }}>
        {near === i ? 'E　' : '◇ '}{slot.source} · {slot.word}
      </button>;
    })}
  </div>;
}
