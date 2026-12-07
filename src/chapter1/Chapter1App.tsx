import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { ChoiceList, DialogueBox, DialogueLog } from '../components/Dialogue';
import { getDialogue } from '../domain/scenario';
import { GuardMeter } from '../prologue/GuardMeter';
import { chapter1 } from './content';
import { canInfiltrate, findingById, nextFinding, nodeMode } from './rules';
import { createChapter1Store } from './store';
import './chapter1.css';

const store = createChapter1Store({ getItem: k => window.localStorage.getItem(k), setItem: (k, v) => window.localStorage.setItem(k, v) });
const pad = (n: number) => String(n).padStart(2, '0');

/** Clue notebook: what the apostle knows, and which of it has already been spoken aloud. */
function ClueBook({ close }: { close: () => void }) {
  const p = useStore(store).progress!;
  return <div className="pro-ledger-overlay" role="dialog" aria-modal="true" aria-label="단서 수첩">
    <article className="pro-paper c1-cluebook">
      <h2>단서 수첩</h2>
      {p.clues.length === 0 ? <p>아직 아무것도 알아내지 못했다.</p> : <ul>{chapter1.clues.filter(c => p.clues.includes(c.id)).map(c =>
        <li key={c.id}><b>{c.name}</b>{p.presented.includes(c.id) && <small> · 고해실에서 꺼냄</small>}<p>{c.text}</p></li>)}</ul>}
      <small>모은 단서는 밤의 고해성사에서 그에게 꺼낼 수 있습니다. 단서마다 한 번씩 그의 경계를 누그러뜨립니다.</small>
      <button autoFocus onClick={close}>닫기</button>
    </article>
  </div>;
}

function DayScreen({ openBook }: { openBook: () => void }) {
  const game = useStore(store), p = game.progress!;
  const finding = p.lastFindingId ? findingById(chapter1, p.lastFindingId) : undefined;
  const location = finding && chapter1.locations.find(l => l.findings.some(f => f.id === finding.id));
  const clue = finding?.clueId ? chapter1.clues.find(c => c.id === finding.clueId) : undefined;
  return <section className="c1-day">
    <img className="c1-backdrop" src="/assets/prologue/village.svg" alt="변방 마을 세루스의 낮" />
    <div className="c1-day-panel">
      <p className="c1-eyebrow">DAY {pad(p.day)} · 낮 · 세루스</p>
      <h1>어디를 살펴볼까</h1>
      <div className="c1-actions" aria-label={`남은 조사 ${p.actionsLeft}회`}>
        {Array.from({ length: chapter1.rules.actionsPerDay }, (_, i) => <i key={i} className={i < p.actionsLeft ? 'left' : ''} aria-hidden="true" />)}
        <span>남은 조사 {p.actionsLeft}/{chapter1.rules.actionsPerDay}</span>
      </div>
      <div className="c1-locations">{chapter1.locations.map(l => {
        const fresh = !!nextFinding(chapter1, p, l.id);
        return <button key={l.id} disabled={!fresh || p.actionsLeft === 0} onClick={() => game.visit(l.id)}>
          {l.name}<small>{fresh ? '조사하기 · 행동 1회' : '새로 알아낼 것이 없다'}</small>
        </button>;
      })}</div>
      {finding && <article className="c1-finding" aria-live="polite">
        <h2>{location?.name}</h2><p>{finding.text}</p>
        {clue && <p className="c1-clue-gain"><b>단서 · {clue.name}</b><br />{clue.text}</p>}
      </article>}
      {game.actionError && <p role="alert" className="c1-alert">{game.actionError}</p>}
      <div className="c1-day-foot">
        <button onClick={openBook}>단서 수첩 {p.clues.length}/{chapter1.clues.length}</button>
        <button className="pro-main-button" onClick={game.beginNight}>밤 · 고해실로 가기</button>
      </div>
      {p.actionsLeft > 0 && <small className="c1-note">지금 밤으로 넘어가면 남은 조사 {p.actionsLeft}회는 사라집니다.</small>}
    </div>
  </section>;
}

function NightScreen({ openBook, openLog }: { openBook: () => void; openLog: () => void }) {
  const game = useStore(store), p = game.progress!;
  const node = getDialogue(chapter1.scenario, p.nodeId!), mode = nodeMode(chapter1, node.id);
  const [reply, setReply] = useState<{ nodeId: string; text: string } | null>(null);
  const speaker = (id: string) => id === 'narrator' ? '이야기' : id === 'player' ? p.name : chapter1.scenario.characters.find(c => c.id === id)?.name ?? id;
  const shownReply = reply?.nodeId === node.id ? reply.text : null;
  const unspoken = chapter1.clues.filter(c => p.clues.includes(c.id) && !p.presented.includes(c.id));
  const ready = canInfiltrate(chapter1, p);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !['Enter', ' '].includes(e.key) || (e.target as HTMLElement).closest('button,input,textarea,dialog') || document.querySelector('.pro-ledger-overlay,dialog[open]')) return;
      if (node.next && !node.choices && mode !== 'end') { e.preventDefault(); game.advance(node.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [node.id, mode]);
  const presentClue = (id: string) => {
    const clue = chapter1.clues.find(c => c.id === id)!;
    game.present(id);
    setReply({ nodeId: node.id, text: clue.present.reply });
  };
  return <section className="c1-night">
    <img className="c1-backdrop" src="/assets/backgrounds/church.svg" alt="촛불 하나가 켜진 세루스 교회의 고해실" />
    <div className="c1-lattice" aria-hidden="true"><span className="c1-silhouette" /></div>
    <GuardMeter shown={p.guard} rewriting={false} />
    <div className="pro-dialogue c1-dialogue">
      {shownReply && <p className="c1-reply" aria-live="polite"><b>{speaker(chapter1.characterId)}</b>{shownReply}</p>}
      {mode === 'present' && <div className="c1-present" aria-label="단서 꺼내기">
        <span>꺼낼 이야기</span>
        {unspoken.length === 0 ? <em>꺼낼 단서가 없다. 그대로 들어도 좋다.</em> : unspoken.map(c => <button key={c.id} onClick={() => presentClue(c.id)}>{c.name}</button>)}
      </div>}
      {node.choices && <ChoiceList choices={node.choices} choose={id => game.choose(node.id, id)} />}
      {mode === 'end' && <div className="c1-end-actions">
        <button className="pro-main-button" onClick={game.endNight}>고해를 마치다 · 다음 날로</button>
        <button className="c1-infiltrate" disabled={!ready} onClick={game.infiltrate}>그의 마음에 손을 대다</button>
        <small>{ready ? `경계가 충분히 풀렸다. 오늘 남은 시도 ${chapter1.rules.attemptsPerNight - p.attempts}회.` : p.guard > chapter1.rules.infiltrateAt ? `경계도가 ${chapter1.rules.infiltrateAt} 이하가 되어야 마음에 닿을 수 있다.` : '오늘 밤은 더 시도할 수 없다.'}</small>
      </div>}
      <DialogueBox node={node} speaker={speaker(node.speaker)} onNext={() => game.advance(node.id)} disabledNext={mode === 'end'}
        hint={mode === 'present' ? '단서를 꺼내거나, 그대로 다음으로 넘어가세요.' : mode === 'end' ? '고해를 마치면 다음 날 낮이 됩니다.' : undefined} />
      {game.actionError && <p role="alert" className="c1-alert">{game.actionError}</p>}
      <div className="pro-toolbar"><span>DAY {pad(p.day)} · 밤 · 고해실</span><div><button onClick={openBook}>단서 수첩 {p.clues.length}/{chapter1.clues.length}</button><button onClick={openLog}>대화 기록</button></div></div>
    </div>
  </section>;
}

/** Placeholder until the library dungeon lands (M4): the dive can only be abandoned for now. */
function DungeonPlaceholder() {
  const game = useStore(store);
  return <section className="c1-dungeon-stub">
    <article className="pro-paper">
      <h2>백 개의 답이 꽂힌 서고</h2>
      <p>그의 마음 깊은 곳, 끝없는 서가가 어렴풋이 보인다. 아직 이곳에 들어설 수 없다.</p>
      <small>개발 중 · 심상던전은 다음 작업(M4)에서 추가됩니다. 지금은 돌아가면 침투 실패로 처리되어 경계도가 {chapter1.rules.failGuard} 오릅니다.</small>
      <button autoFocus onClick={game.failInfiltration}>고해실로 돌아가기</button>
    </article>
  </section>;
}

export function Chapter1App({ name }: { name: string }) {
  const game = useStore(store), p = game.progress;
  const [book, setBook] = useState(false), [log, setLog] = useState(false), [confirm, setConfirm] = useState(false);
  const speaker = (id: string) => id === 'narrator' ? '이야기' : id === 'player' ? (p?.name ?? name) : chapter1.scenario.characters.find(c => c.id === id)?.name ?? id;
  let body;
  if (!p) body = <section className="c1-day">
    <img className="c1-backdrop" src="/assets/prologue/village.svg" alt="변방 마을 세루스" />
    <div className="c1-day-panel c1-intro">
      <p className="c1-eyebrow">{chapter1.title}</p>
      <h1>{name}, 당신의 사명</h1>
      <p>나는 니알라토텝의 사도다. 이 마을 어딘가에, 답을 잃고 숨어 사는 자가 있다.</p>
      {game.error && <p role="alert" className="c1-alert">{game.error}</p>}
      {confirm || !game.error
        ? <button className="pro-main-button" onClick={() => { game.start(name); setConfirm(false); }}>{game.error ? '저장을 교체하고 제1장 시작' : '세루스에 들어서다'}</button>
        : <button onClick={() => setConfirm(true)}>제1장을 새로 시작하기</button>}
    </div>
  </section>;
  else if (p.phase === 'day') body = <DayScreen openBook={() => setBook(true)} />;
  else if (p.phase === 'night') body = <NightScreen key={p.day} openBook={() => setBook(true)} openLog={() => setLog(true)} />;
  else body = <DungeonPlaceholder />;
  return <div className="c1-app">
    {body}
    {p && p.phase === 'day' && <div className="c1-restart">{confirm
      ? <><span>제1장 진행을 지우고 첫날부터 다시 시작할까요?</span><button onClick={() => setConfirm(false)}>취소</button><button onClick={() => { game.start(p.name); setConfirm(false); }}>처음부터</button></>
      : <button onClick={() => setConfirm(true)}>제1장 처음부터</button>}</div>}
    <div className={`pro-save c1-save ${game.error && p ? "error" : ""}`} role="status">{game.error && p ? <>{game.error}<button onClick={game.retrySave}>저장 재시도</button></> : p ? '제1장 진행 자동 저장됨' : ''}</div>
    {book && p && <ClueBook close={() => setBook(false)} />}
    {log && p && <DialogueLog entries={p.log.map(l => ({ ...l, kind: l.speaker === 'player' ? 'choice' : 'dialogue' }))} name={speaker} close={() => setLog(false)} />}
  </div>;
}
