import {powerCount} from './powers';
import type {PrologueState} from './store';
import {useEffect, useRef, type ReactNode} from 'react';
import './dungeonHud.css';

export interface DungeonSettings {
  reduced: boolean;
  toggleEffects: () => void;
  onTitle: () => void;
}

export const powers=[
 ['삽입','M6 4H20V10M6 4V20H13M11 12H23M17 7L23 12L17 17'],
 ['부정','M3 22L17 7M7 16Q8 4 22 3Q21 16 9 17M12 21H22'],
 ['치환','M4 8H20L15 3M20 16H4L9 21'],
 ['각인','M2 12Q12 -1 22 12Q12 25 2 12ZM9 12A3 3 0 1 0 15 12A3 3 0 1 0 9 12M12 1V4M12 20V23']
];
export function DungeonHud({progress,title, life, rehearsal, onlyDenial, pause, resume, paused, onTitle, reduced, toggleEffects, children}: DungeonSettings & {
  rehearsal?:boolean; onlyDenial?:boolean; progress: PrologueState; title: string; life: number; pause: () => void; resume: () => void;
  paused: boolean; children: ReactNode;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = menu.current!;
    if (paused) dialog.showModal();
    else dialog.close();
  }, [paused]);
  return <>
    {!rehearsal&&<>
    <aside className="power-seals" aria-label="습득한 권능" aria-live="polite">
      {(onlyDenial?[powers[1]]:powers.slice(0,powerCount(progress))).map(([name,path])=><span key={name}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path}/></svg>{name}
      </span>)}
    </aside>
    <header className="dungeon-heading-ink">
      <h1>{title}</h1>
      <span role="img" aria-label={`생명력 ${life} / 3`} aria-live="polite">{'♥'.repeat(life)}{'♡'.repeat(3-life)}</span>
    </header></>}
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
