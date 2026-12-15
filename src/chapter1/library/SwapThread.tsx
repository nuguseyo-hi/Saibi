import { useRef, useState } from 'react';
import { proof } from './proof';

export function SwapThread({ commit, cancel }: { commit: () => void; cancel: () => void }) {
  const [first, choose] = useState<number | null>(null);
  const [line, draw] = useState<number[]>([]);
  const start = useRef<number | null>(null);
  const [subject, object, ...verb] = proof.podium.swap.from.split(' ');
  return <div className="swap-thread" role="group" aria-label="치환할 두 단어"
    onKeyDown={e => { if (e.key === 'Escape') cancel(); }}>
    {[subject,object].map((text,i) => <button key={i} autoFocus={!i} aria-pressed={first === i}
      data-end={i} onClick={e => {
        if (!e.detail) {
          if (first !== null && first !== i) commit();
          else choose(first === i ? null : i);
        }
      }}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        const b = e.currentTarget.getBoundingClientRect();
        const x = b.left + b.width/2, y = b.top + b.height/2;
        start.current = i;
        e.currentTarget.setPointerCapture(e.pointerId);
        const box = e.currentTarget.parentElement!.getBoundingClientRect();
        draw([x,y,x,y,x-box.left,y-box.top]);
      }}
      onPointerMove={e=>{
        if (e.currentTarget.hasPointerCapture(e.pointerId)) draw(l=>[l[0],l[1],e.clientX,e.clientY,l[4],l[5]]);
      }}
      onPointerUp={e=>{
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const target = document.elementFromPoint(e.clientX,e.clientY);
        const other = e.currentTarget.parentElement?.querySelector('[data-end="'+(1-i)+'"]');
        const same = target === e.currentTarget;
        draw([]);
        if (start.current === i && (target === other || (same && first === 1-i))) commit();
        else choose(same && first !== i ? i : null);
      }}
      onLostPointerCapture={()=>{start.current=null;draw([]);}}>{text}</button>)}
    {verb.join(' ')}
    {line.length > 0 && <svg className="swap-line" aria-hidden="true" style={{left:line[4], top:line[5]}}><line x1="0" y1="0" x2={line[2]-line[0]} y2={line[3]-line[1]}/></svg>}
  </div>;
}
