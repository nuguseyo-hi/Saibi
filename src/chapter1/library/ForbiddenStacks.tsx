import { Fragment, useState } from 'react';
import type { Landmark } from './LibraryScene';
import { complete, vault, type PageAction, type Page } from './vault';
import './vault.css';

interface Props {
  page: Page;
  near: Landmark;
  disabled: boolean;
  reduced: boolean;
  alter: (action: PageAction) => void;
  interact: () => void;
}

export function ForbiddenStacks({ page, near, disabled, reduced, alter, interact }: Props) {
  const [picked, pick] = useState<number | null>(null);
  const [drag, move] = useState<{ x: number; y: number } | null>(null);
  const [notice, tell] = useState('');
  const done = complete(page);
  const tools = [-1, ...page.fields.flatMap((field, i) => field.word === 'held' ? [i] : [])];
  const label = (i: number) => i < 0 ? '취소선' : vault.slots[i].word;
  const available = page.fields.some(field => field.word === 'held' && field.crossed);
  const memory = typeof near === 'number' && page.fields[near].crossed ? vault.slots[near].memory : null;

  function place(i: number, tool: number | null) {
    const field = page.fields[i];
    if (tool === null) { tell('먼저 취소선이나 수집한 단어를 선택하세요.'); return; }
    if (tool < 0 && !field.crossed) alter({ type: 'strike', index: i });
    else if (field.crossed && field.word === 'held' && tool === i)
      alter({ type: 'insert', index: i, wordId: vault.slots[tool].id });
    else { tell('다른 자리에 놓아 보세요.'); return; }
    pick(null);
    tell('');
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
              data-filled={filled} onClick={() => place(i, picked)}>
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
              tell('');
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
            onClick={e => { if (!e.detail) { pick(i); tell(''); } }}>{label(i)}</button>;
        })}
        {page.history.length > 0 && <button className="proof-undo" onClick={() => {
          pick(null); tell(''); alter({ type: 'restore' });
        }}>R　되돌리기</button>}
      </div>}
    </div>
    {drag && picked !== null && <span className={picked < 0 ? 'proof-ink' : 'proof-copy'}
      style={{ left: drag.x, top: drag.y }}>{picked >= 0 && label(picked)}</span>}
    {vault.slots.map((slot, i) => {
      const field = page.fields[i];
      if (field.word === 'placed') return <strong className="vault-print" data-index={i} key={slot.id}>{slot.word}</strong>;
      if (!field.crossed || field.word !== 'hidden') return null;
      return <button key={slot.id} className="proof-desk vault-source" style={{ left: slot.x / 12.8 + '%' }}
        disabled={near !== i} onClick={() => { pick(null); tell(''); interact(); }}>
        {near === i ? 'E　' : '◇ '}{slot.source} · {slot.word}
      </button>;
    })}
    {!disabled && <div className="archive-help" aria-live="polite">
      {done ? '중앙의 ' + vault.book + ' 앞에서 E로 확정　·　R 되돌리기'
        : notice || (picked !== null ? label(picked) + " · 놓을 칸을 선택하세요"
        : available ? '단어를 지운 자리에 드래그　·　1 / 2 삽입　·　R 되돌리기'
        : page.fields.some(f => f.crossed && f.word === 'hidden') ? '← → 이동　·　종이 앞에서 E로 단어 수집　·　R 되돌리기'
        : '두 단어 위로 취소선을 드래그　·　Q / W 취소선　·　← → 이동')}
    </div>}
  </div>;
}
