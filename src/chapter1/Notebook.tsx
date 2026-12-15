import { useEffect, useRef, useState } from 'react';
import { chapter1, type NpcDef, type ClueDef } from './content';
import { metNpcs, type Chapter1State } from './rules';
import './notebook.css';

const paths: Record<string,string> = {
  notice: 'M5 5h22v22q0 5 4 4H8q-3 0-3-4z M27 12h5v16q0 3-2 3M10 10h12v6H10zM10 21h12M10 25h12',
  children: 'M4 5h23v17H14l-7 6v-6H4z M27 13h6v16h-4v4l-6-4H15v-7M9 13h3m2 0h3m2 0h3',
  primer: 'M18 9Q11 4 2 6v22q10-2 16 2 6-4 16-2V6Q24 4 18 9v21M6 11l8 2M6 16l8 2M6 21l8 2',
  tally: 'M6 6v23M13 6v23M20 6v23M27 6v23M2 26L32 9',
  people: 'M7 31Q6 22 18 22T29 31ZM18 5a7 7 0 1 0 .01 0Z',
  letter: 'M2 7h32v22H2zM2 7l16 14L34 7M2 29l11-12M34 29L23 17',
  ink: 'M18 2Q7 17 7 22a11 11 0 0 0 22 0Q29 17 18 2ZM11 21q0 6 6 7',
};

function Icon({ id }: { id: string }) {
  return <svg aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    <path d={paths[id] ?? (id.includes('ink') ? paths.ink : paths.notice)} />
  </svg>;
}

function CluePage({ clue, progress }: { clue: ClueDef; progress: Chapter1State }) {
  const shown = progress.presented.includes(clue.id);
  const notice = clue.id === 'notice';
  const portrait = chapter1.npcs.find(n => n.id === chapter1.accuse.confessor)?.portraits?.neutral;
  return <>
    <div className="hero" aria-hidden="true">
      <div className="news">
        {notice ? <>
          <h2>{clue.name}</h2>
          <div className="print"><img src={portrait} alt="" /></div>
          <p>{clue.text.split('’')[0].replace('‘', '')}</p>
          <div className="lines" />
        </> : <Icon id={clue.id} />}
        <div className="seal">{shown ? '✓' : '✧'}</div>
      </div>
    </div>
    <h2 className="title">{clue.name}</h2>
    <div className="rule">✦</div>
    <p className="desc">{clue.text}</p>
    <p className="hint">{shown ? '고해실에서 이미 제시한 단서입니다.' : clue.present
      ? '☾　밤의 고해성사에서 제시할 수 있습니다.' : '정체의 실마리 · 고해자를 지목할 때 근거가 됩니다.'}</p>
  </>;
}

function PersonPage({ npc, progress }: { npc: NpcDef; progress: Chapter1State }) {
  const value = progress.affinity[npc.id];
  const quote = progress.log.find(line => line.speaker === npc.id)?.text;
  return <>
    <div className="person"><img src={npc.townPortraits?.neutral ?? npc.portraits?.neutral} alt="" /></div>
    <h2 className="title">{npc.name}</h2>
    <p className="job">{npc.role}{progress.identified && npc.id === chapter1.accuse.confessor && ' · 고해자 ' + chapter1.scenario.characters[0].name}</p>
    <div className="meter"><span>{value} / {chapter1.rules.affinityMax}</span>♡　호감도
      <div className="bar" role="meter" aria-label={npc.name + ' 호감도'} aria-valuenow={value} aria-valuemin={0} aria-valuemax={chapter1.rules.affinityMax}>
        <div style={{width: value / chapter1.rules.affinityMax * 100 + '%'}} />
      </div>
    </div>
    <p className="quote">{quote ? '“' + quote + '”' : '대화를 이어 가면 더 깊은 이야기를 들려줍니다.'}</p>
  </>;
}

/** Words picked out of day text (stair answers come from here) and what the offering coins bought. */
function WordsPage({ progress }: { progress: Chapter1State }) {
  const items = Object.entries(progress.items);
  return <article>
    <section>
      <small>CHAPTER　I　 ─　 세루스</small>
      <h1><em>{'적어 둔 낱말 ' + progress.words.length + '개'}</em>낱말</h1>
      {progress.words.length
        ? <ul className="word-chips">{progress.words.map(id => <li key={id}>{chapter1.words.find(w => w.id === id)!.text}</li>)}</ul>
        : <p>책이나 신문, 사람들의 말 속에서 빛나는 낱말을 눌러 적어 둘 수 있다.</p>}
    </section>
    <section>
      <div className="ribbon">✦</div>
      <div className="tag">소지품</div>
      <h2 className="title">헌금 동전 {progress.coins}닢</h2>
      <div className="rule">✦</div>
      {items.length
        ? <ul className="item-list">{items.map(([id, n]) => { const item = chapter1.items.find(x => x.id === id)!; return <li key={id}><b>{item.name}</b> ×{n}<small>{item.text}</small></li>; })}</ul>
        : <p className="desc">잡화점 진열대에서 산 물건은 대화를 마칠 때 선물할 수 있다.</p>}
      <p className="hint">아침마다 헌금함에서 동전 {chapter1.rules.dailyCoins}닢을 받는다.</p>
    </section>
  </article>;
}

const labels = { clues: '단서 수첩', people: '인물 수첩', words: '낱말과 소지품' };
const perPage = 4;
const number = (i: number) => String(i + 1).padStart(2, '0');

export function Notebook({ initial, progress, reduced, close }: {
  initial: keyof typeof labels; progress: Chapter1State; reduced: boolean; close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const [tab, setTab] = useState(initial);
  const [indices, setIndices] = useState({ clues: 0, people: 0, words: 0 });
  const index = indices[tab];
  const select = (i: number) => setIndices({ ...indices, [tab]: i });
  const people = tab === 'people';
  const met = metNpcs(chapter1, progress);
  const entries = people ? chapter1.npcs.filter(n => met.includes(n.id)) : chapter1.clues.filter(c => progress.clues.includes(c.id));
  const current = entries[index];
  const page = Math.floor(index / perPage);
  const start = page * perPage;
  const pages = Math.ceil(entries.length / perPage);
  return <dialog className="c1-notebook" ref={ref} aria-label={labels[tab]} onCancel={close} data-reduced={reduced}>
    <main>
      <nav aria-label="수첩 전환">{(['clues','people','words'] as const).map(id =>
        <button key={id} aria-pressed={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
          <Icon id={id === 'clues' ? 'primer' : id === 'words' ? 'letter' : id} />{labels[id]}
        </button>)}</nav>
      <button className="close-book" onClick={close}>닫기 <b>Esc</b></button>
      {tab === 'words' ? <WordsPage progress={progress} /> : <article>
        <section>
          <small>CHAPTER　I　 ─　 세루스</small>
          <h1><em>{people ? '만난 주민 ' + entries.length + '명' : '수집한 단서 ' + entries.length + '개'}</em>{labels[tab]}</h1>
          {!current && <p>{people ? '아직 이야기를 나눈 사람이 없다.' : '아직 아무것도 알아내지 못했다.'}</p>}
          {entries.slice(start, start + perPage).map((entry, i) =>
            <button key={entry.id} className={entry === current ? 'row sel' : 'row'} aria-pressed={entry === current} onClick={() => select(start + i)}>
              {'role' in entry ? <img className="avatar" src={entry.portraits?.neutral} alt="" /> : <Icon id={entry.id} />}
              {entry.name}<span>{'role' in entry ? entry.role : number(start + i)}</span>
            </button>)}
          {pages > 0 && <footer>
            <button aria-label="이전 페이지" disabled={!page} onClick={() => select(start - perPage)}>‹</button>
            {page + 1} / {pages}
            <button aria-label="다음 페이지" disabled={page + 1 >= pages} onClick={() => select(start + perPage)}>›</button>
          </footer>}
        </section>
        <section aria-live="polite" key={tab + index}>
          <div className="ribbon">✦</div>
          <div className="tag">{people ? '주민 기록' : '단서 기록'}　{current && number(index)}</div>
          {current ? 'role' in current ? <PersonPage npc={current} progress={progress} /> : <CluePage clue={current} progress={progress} />
            : <div className="hero"><Icon id={people ? 'people' : 'primer'} /></div>}
        </section>
      </article>}
    </main>
  </dialog>;
}
