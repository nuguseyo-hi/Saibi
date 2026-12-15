import { useEffect, useRef } from 'react';
import { chapter1 } from '../content';
import type { Destination } from './memories';
import './bookmarks.css';

const library = chapter1.library;
const titles: Record<Destination,string> = {
  entrance: library.entrance, stairs: library.next, proof: library.stairs.next,
  recital: library.recital.title, vault: library.vault.title, door: '고해의 봉인',
};

interface Props {
  current: Destination;
  destinations: Destination[];
  visit: (place: Destination) => void;
}

export function ArchiveBookmarks({current, destinations, visit}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = destinations[destinations.length - 1];
  function show() {
    if (document.querySelector('dialog[open],.pro-ledger-overlay,.seal-preview,.archive-intro')) return;
    dialog.current?.showModal();
  }
  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (event.code !== 'KeyB' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (dialog.current?.open) dialog.current.close();
      else show();
    };
    window.addEventListener('keydown',toggle);
    return () => window.removeEventListener('keydown',toggle);
  }, []);
  return <>
    <button className="archive-index" onClick={show} aria-haspopup="dialog" aria-keyshortcuts="B">
      <kbd>B</kbd> 책갈피
    </button>
    <dialog className="archive-bookmarks" ref={dialog} aria-labelledby="archive-book-title"
      onClose={() => document.querySelector<HTMLElement>('.memory-door, .archive-world')?.focus()}>
      <div className="archive-binding">
        <header>
          <small>{library.title}</small>
          <h2 id="archive-book-title">서고의 책갈피</h2>
          <p>다음 침투는 <b>{titles[latest]}</b>에서 시작합니다.</p>
          <p>방을 옮기면 풀던 퍼즐은 초기화됩니다. 각인과 봉인 해제 기록은 남습니다.</p>
        </header>
        <nav aria-label="방 선택">
          {destinations.map((place,index) =>
            <button key={place} aria-current={place === current ? 'location' : undefined}
              onClick={() => { dialog.current?.close(); visit(place); }}>
              <span>{String(index+1).padStart(2,'0')}</span>
              {titles[place]}
              <small>{place === current ? '현재 위치' : place === latest ? '이어가기' : '다시 가기'}</small>
            </button>
          )}
        </nav>
        <button className="archive-index-close" onClick={()=>dialog.current?.close()}>닫기　Esc</button>
      </div>
    </dialog>
  </>;
}
