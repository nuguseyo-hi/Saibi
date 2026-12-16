import { useEffect, useRef } from 'react';
import { chapter1 as c } from './content';
import { Imprint } from './library/Direction';
import { directions } from './library/directions';
import { availableEndings, finaleView } from './finale';
import type { Chapter1Store } from './store';
import './finale.css';

interface Props {
  game: Chapter1Store;
  reduced: boolean;
  onTitle: () => void;
  openLog: () => void;
}

export function FinaleScreen({ game, reduced, onTitle, openLog }: Props) {
  const p = game.progress!;
  const cursor = p.finale!;
  const { ending, line } = finaleView(c, p);
  const name = c.scenario.characters.find(character => character.id === c.characterId)!.name;
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [cursor.lineId, cursor.endingId]);

  const inVault=cursor.lineId?.startsWith('vault_');
  return <section className="c1-finale"  data-reduced={reduced} data-ending={!!ending}
    onKeyDown={e => { if (e.repeat && ['Enter', ' '].includes(e.key)) e.preventDefault(); }}>
    <img className="finale-scene" key={ending?.id ?? 'night'} src={inVault?c.library.vault.background:ending?.image ?? c.finale.background} alt="" />
    {cursor.lineId==='vault_0' && <Imprint text={cursor.mark===undefined?c.library.vault.closing:directions.marks[cursor.mark]}/>}
    {!ending && !inVault && <img className="finale-theodor" src={c.nightArt.prayer} alt={name} />}
    <div className="finale-copy" ref={panel}>
      <div className="finale-caption">{c.title}　✦　{c.finale.title}</div>
      {line ? <button className="finale-line" aria-live="polite" onClick={() => game.advanceFinale(line.id)}>
        <b>{line.speaker === c.characterId ? name : '나레이터'}</b>
        <span key={line.id}>{line.text}</span>
        <small>다음　◇</small>
      </button> : !ending ? <>
        <p className="finale-question">{c.finale.lines.at(-1)!.text}</p>
        <div className="finale-choices">
          {availableEndings(c, p).map(e => <button key={e.id} onClick={() => game.answerFinale(e.id)}>
            <span>{cursor.seenEndingIds.includes(e.id) ? '◆' : '◇'}</span> {e.choice}
          </button>)}
        </div>
      </> : <>
        <h2>{ending.title}</h2>
        <p className="finale-summary">{ending.lines.at(-1)!.text}</p>
        <small>제1장 마침　·　열람한 결말</small>
        <ul>{c.finale.endings.filter(e => cursor.seenEndingIds.includes(e.id)
          || !c.gallery.masks.find(m => m.id === e.id)?.hidden).map(e => <li key={e.id} aria-current={ending.id === e.id}>
          {cursor.seenEndingIds.includes(e.id) ? e.title : '···'}
        </li>)}</ul>
        <div className="finale-actions">
          <button onClick={() => game.changeStage('gallery')}>{c.gallery.title}</button>
          <button onClick={game.revisit}>다른 대답 보기</button>
          <button onClick={onTitle}>타이틀로</button>
        </div>
      </>}
    </div>
    <button className="finale-log" onClick={openLog}>대화 기록</button>
  </section>;
}
