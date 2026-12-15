import { useRef, type ReactNode } from 'react';

export function StageMenu({ children, reduced, toggleEffects, onTitle }: {
  children?: ReactNode; reduced: boolean; toggleEffects: () => void; onTitle?: () => void;
}) {
  const menu = useRef<HTMLDialogElement>(null);
  return <>
    <button className="stage-bookmark" aria-label="메뉴" aria-haspopup="dialog"
      onClick={() => menu.current?.showModal()}><span /></button>
    <dialog ref={menu} className="stage-menu" aria-label="메뉴"
      onClickCapture={e => {
        if ((e.target as Element).closest('button:not([aria-pressed])') || e.target === menu.current) menu.current?.close();
      }}>
      <nav>
        {children}
        <button aria-pressed={reduced} onClick={toggleEffects}>연출 {reduced ? '약하게' : '보통'}</button>
        {onTitle && <button onClick={onTitle}>타이틀</button>}
        <button>닫기</button>
      </nav>
    </dialog>
  </>;
}
