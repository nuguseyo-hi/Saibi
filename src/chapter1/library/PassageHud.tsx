import { useRef, useState, type PointerEvent } from 'react';
import { powers } from '../../prologue/DungeonHud';
import type { Landmark } from './LibraryScene';
import { text, type Draft, type Edit } from './passage';
import './passage.css';

export type Tool = 'W' | 'F' | 'C' | null;
export function PassageHud({ draft, near, tool, edit, confirm, cancel }: {
  draft: Draft; near: Landmark; tool: Tool; edit: (action: Edit) => void;
  confirm: () => void; cancel: () => void;
}) {
  const enteredSealed = useRef(draft === 'sealed');
  const layer = useRef<HTMLDivElement>(null);
  const [thread,setThread] = useState<number[]>([]);
  const source = useRef('');
  function point(e: PointerEvent) {
    const rect = layer.current!.getBoundingClientRect();
    return [(e.clientX-rect.left)*1280/rect.width,(e.clientY-rect.top)*720/rect.height];
  }
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    source.current = e.currentTarget.value;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = point(e);
    setThread([...p,...p]);
  }
  function drop(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const target = document.elementFromPoint(e.clientX,e.clientY)?.closest('button');
    setThread([]);
    if (tool === 'W' && target?.value === 'slot') edit(source.current === 'stairs' ? 'stairs' : 'silence');
    if (tool === 'F' && target?.value === (source.current === 'first' ? 'second' : 'first')) edit('exchange');
  }
  const drag = { onPointerDown:start, onPointerUp:drop, onLostPointerCapture:()=>setThread([]),
    onPointerMove:(e: PointerEvent<HTMLButtonElement>)=>{
      if (e.currentTarget.hasPointerCapture(e.pointerId)) setThread(t=>[...t.slice(0,2),...point(e)]);
    } };
  const open = draft === 'sealed' || draft === 'seal';
  const hint = near === 'Q' ? 'Q 유지　·　가로선 긋기 / Enter'
    : near === 'W' ? tool ? '단어를 빈칸으로 드래그　·　1 / 2' : 'W　단어 펼치기'
    : near === 'F' ? tool ? '두 단어를 이어 긋기　·　Enter' : 'F　열림과 닫힘 치환'
    : near === 'C' ? 'C　각인 살펴보기'
    : near === 'R' ? draft === 'silent' ? 'R　침묵 거두기' : '→　계속 이동'
    : draft === 'swap' ? 'Space　책등을 밟고 뛰어오르기'
    : draft === 'book' ? 'A / D　이동　　 Space　점프　　 E　조사' : '오른쪽으로　→';
  return <div className="passage" ref={layer} data-tool={tool} data-draft={draft}>
    <div className="passage-pages">
      {draft === 'book' && <span className="passage-mark">✦</span>}
      {['insert','silent','swap'].includes(draft) && <div className="ink-page insert-page">
        {text.before} <button value="slot" disabled>{draft === 'insert' ? '　　　 ' : draft === 'silent' ? text.silence : text.stairs}</button>{text.after}
        {tool === 'W' && <div className="word-fan">
          <button {...drag} value="stairs">1　{text.stairs}</button>
          <button {...drag} value="silence">2　{text.silence}</button>
        </div>}
      </div>}
      {(draft === 'swap' || open) && <div className="ink-page swap-page">
        <div>{text.first} <button disabled={tool!=='F'} {...drag} value="first">{open?text.closed:text.open}</button></div>
        <div>{text.second} <button disabled={tool!=='F'} {...drag} value="second">{open?text.open:text.closed}</button></div>
      </div>}
      {open && <div className="ink-page oath-page">{text.oath}
        {draft === 'sealed' && <strong>{text.sealed}
          {!enteredSealed.current && <img className="seal-hand" src="/assets/prologue/theatre-v2/hand-l.webp" alt=""/>}
        </strong>}
      </div>}
    </div>
    {thread.length===4 && <svg className="red-thread" viewBox="0 0 1280 720"><line x1={thread[0]} y1={thread[1]} x2={thread[2]} y2={thread[3]} /></svg>}
    <aside className="power-seals" aria-label="권능">
      {(['Q','W','F','C'] as const).map((key,i)=>{
        const [name,path]=powers[[1,0,2,3][i]];
        return <span key={key} className={near===key?'available':''}><svg viewBox="0 0 24 24" aria-hidden><path d={path}/></svg>{key} · {name}</span>;
      })}
    </aside>
    {!tool && near !== 'back' && near !== 'book' && near !== 'gate' && <div className="archive-help">{hint}</div>}
    {tool && tool!=='C' && <div className="archive-help">{hint}　·　Esc 취소</div>}
    {near === 'R' && <span className="restore-key">R　복원</span>}
    {tool==='C' && <div className="seal-preview" role="dialog" aria-label="각인 확인" onKeyDown={e=>{if(e.key==='Escape') cancel();}}>
      <p>{text.oath}</p>
      <small>서고의 문이 영구히 열립니다. 이 편집은 복원할 수 없습니다.</small>
      <div><button onClick={cancel}>취소 · Esc</button><button onClick={confirm}>각인 · Enter</button></div>
    </div>}
  </div>;
}
