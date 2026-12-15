import {useEffect, useRef, type ReactNode} from 'react';
import './dungeonHud.css';

export interface DungeonSettings {
  reduced: boolean;
  toggleEffects: () => void;
  onTitle: () => void;
}

export function DungeonHud({title, life, pause, resume, paused, onTitle, reduced, toggleEffects, children}: DungeonSettings & {
  title: string; life: number; pause: () => void; resume: () => void;
  paused: boolean; children: ReactNode;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = menu.current!;
    if (paused) dialog.showModal();
    else dialog.close();
  }, [paused]);
  return <>
    <header className="dungeon-heading-ink">
      <h1>{title}</h1>
      <span role="img" aria-label={`생명력 ${life} / 3`} aria-live="polite">{'♥'.repeat(life)}{'♡'.repeat(3-life)}</span>
    </header>
    <button className="stage-bookmark" aria-haspopup="dialog" aria-label="잠시 멈춤 · 조작법" onClick={pause}><span/></button>
    <dialog className="stage-menu dungeon-break" aria-label="일시정지" ref={menu}
      onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();resume();}}>
      <nav>
        <h2>{title}</h2>
        <button autoFocus onClick={resume}>계속 탐험하기</button>
        <details><summary>조작법과 도움말</summary>{children}</details>
        <button aria-pressed={reduced} onClick={toggleEffects}>연출 {reduced?'약하게':'보통'}</button>
        <button onClick={onTitle}>타이틀로</button>
      </nav>
    </dialog>
  </>;
}
