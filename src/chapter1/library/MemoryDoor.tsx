import { useEffect, useRef, useState } from 'react';
import { chapter1 as c, type DoorId } from '../content';
import type { Chapter1State } from '../rules';
import { canRecall, heard } from './memories';
import './memories.css';

interface Props {
  id: DoorId;
  progress: Chapter1State;
  open: (id: DoorId, word: string) => void;
  leave: () => void;
}

export function MemoryDoor({id, progress, open, leave}: Props) {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => { stage.current?.focus(); }, []);
  const door = c.memories.doors.find(d=>d.id === id)!;
  const fragments = heard(c, progress);
  const [selected, select] = useState('');
  const [miss, setMiss] = useState(false);
  const ready = canRecall(c, progress, id);
  const picked = fragments.find(f=>f.id === selected);
  const highGuard = id === 'vault' && progress.guard > c.rules.vaultAt;
  function put(word:string) {
    if (!fragments.some(f=>f.id === word)) return;
    select(word);
    setMiss(false);
  }
  function submit() {
    if (!picked || !ready) return;
    if (picked.id !== door.answer) setMiss(true);
    else open(id, picked.id);
  }
  return <section className="memory-door" aria-label="고해의 봉인" tabIndex={-1}
    ref={stage}
    onKeyDown={e=>{
      if (e.repeat) return;
      if (e.key === 'Escape') leave();
      if (!ready || e.altKey || e.ctrlKey || e.metaKey) return;
      const index = Number(e.key)-1;
      if (fragments[index]) { e.currentTarget.focus(); put(fragments[index].id); }
      if (e.code === 'KeyW') {
        e.currentTarget.focus();
        put(fragments[(fragments.findIndex(f=>f.id===selected)+1)%fragments.length].id);
      }
      if (e.key === 'Enter' && e.target === e.currentTarget) submit();
    }}>
    <div className="memory-leaf">
      <small>✦　고해의 봉인　·　{['Ⅰ','Ⅱ','Ⅲ'][c.memories.doors.indexOf(door)]}　✦</small>
      <p>{door.before} <span className="memory-slot" onDragOver={e=>e.preventDefault()}
        onDrop={e=>{e.preventDefault();put(e.dataTransfer.getData('text/plain'));}}>
        {picked?.label ?? picked?.word ?? '　◇　'}</span>{door.after}</p>
      <div className="memory-echo" role="status">{!ready ? highGuard
        ? `경계도가 ${c.rules.vaultAt} 이하일 때 금서고가 열립니다.`
        : '“'+door.echo+'”' : miss ? '잉크가 번진다. 그가 고백한 말을 다시 떠올려 보자.' : 'W · 숫자 키 또는 드래그로 파편 넣기　／　Enter 확정'}</div>
      <div className="memory-words" aria-label="고해의 파편">
        {fragments.map((f,i)=><button key={f.id} disabled={!ready} draggable={ready}
          onDragStart={e=>e.dataTransfer.setData('text/plain',f.id)} aria-pressed={selected===f.id}
          onClick={()=>put(f.id)}><kbd>{i+1}</kbd>{f.label ?? f.word}</button>)}
      </div>
      {!ready && <div className="memory-wait">이 문에 책갈피를 꽂았다. 다음 고해를 듣고 돌아오자.</div>}
      <button className="memory-exit" onClick={leave}>고해실로 돌아가기</button>
      {ready && <button className="memory-open" disabled={!picked} onClick={submit}>봉인 풀기　◇</button>}
    </div>
  </section>;
}
