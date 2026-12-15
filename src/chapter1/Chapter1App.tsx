import { useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import type Phaser from 'phaser';
import { ChoiceList, DialogueBox, DialogueLog } from '../components/Dialogue';
import { getDialogue } from '../domain/scenario';
import type { DialogueNode } from '../domain/scenario';
import { GuardMeter } from '../prologue/GuardMeter';
import { stageInput } from '../prologue/stageInput';
import { chapter1 } from './content';
import type { TalkLine } from './content';
import { accusable, belongsToRun, canAccuse, canGift, canInfiltrate, entryLimit, conversation, lineWords, locationOpen, locationVisible, metNpcs, nodeMode, occupants, plainText, presentable } from './rules';
import { ShopDialog, WordLine } from './DayActivities';
import type { Chapter1State } from './rules';
import { createChapter1Store } from './store';
import type { TownScene } from './TownScene';
import { StageMenu } from '../components/StageMenu';
import './chapter1.css';
import { Notebook } from './Notebook';
import { MaskGallery } from './MaskGallery';
import { FinaleScreen } from './FinaleScreen';
import { LibraryEntrance } from './library/LibraryEntrance';
import { PrivateRoom, type RoomSettings } from './PrivateRoom';

const store = createChapter1Store({ getItem: k => window.localStorage.getItem(k), setItem: (k, v) => window.localStorage.setItem(k, v) });
const pad = (n: number) => String(n).padStart(2, '0');
const slotName = (p: Chapter1State) => p.slot < chapter1.rules.slots.length ? chapter1.rules.slots[p.slot] : '해 질 녘';
/** Real name once you have spoken with someone; until then, what they look like they do. */
function entityLabel(p: Chapter1State, id: string): string {
  const npc = chapter1.npcs.find(n => n.id === id);
  if (!npc) return chapter1.objects.find(o => o.id === id)?.name ?? id;
  return metNpcs(chapter1, p).includes(id) ? npc.name : npc.role;
}
function speakerName(p: Chapter1State, id: string): string {
  if (id === 'narrator') return '이야기';
  if (id === 'player') return p.name;
  if (id === chapter1.characterId) return p.identified ? chapter1.scenario.characters[0].name : chapter1.confessorName;
  return entityLabel(p, id);
}
const lineNode = (line: TalkLine, id: string): DialogueNode => ({ id, speaker: line.speaker === 'narrator' || line.speaker === 'player' ? line.speaker : 'theodor', text: plainText(line.text), next: 'next' });

function MapScreen({ openBook, openPeople, back }: { back: () => void; openBook: () => void; openPeople: () => void }) {
  const game = useStore(store), p = game.progress!, evening = p.slot >= chapter1.rules.slots.length;
  return <section className="c1-map">
    <div className="c1-map-head">
      <div><p className="c1-eyebrow">DAY {pad(p.day)} · 세루스</p><h1>{evening ? '해가 저물었다' : `${slotName(p)} · 어디로 갈까`}</h1></div>
      <ol className="c1-slots" aria-label="시간대">{chapter1.rules.slots.map((name, i) => <li key={name} className={i < p.slot ? 'spent' : i === p.slot ? 'now' : ''}>{name}</li>)}</ol>
    </div>
    <div className="c1-map-paper">
      {chapter1.locations.filter(l => locationVisible(p, l)).map(l => {
        const open = locationOpen(p, l);
        return <button key={l.id} className="c1-pin" title={open ? l.blurb : undefined} style={{ left: `${l.map.x}%`, top: `${l.map.y}%` }} disabled={!open} onClick={() => game.enter(l.id)}>
          <b>{l.name}</b><small>{open ? l.blurb : evening ? '날이 저물었다' : '지금은 문이 닫혀 있다'}</small>
        </button>;
      })}
    </div>
    {game.actionError && <p role="alert" className="c1-alert">{game.actionError}</p>}
    <div className="c1-map-foot">
      <div><button onClick={back}>← 개인실</button><button onClick={openBook}>단서 수첩 {p.clues.length}</button><span className="c1-coins">동전 {p.coins}</span><button onClick={openPeople}>인물 수첩 {metNpcs(chapter1, p).length}</button></div>
      <button className="pro-main-button" onClick={game.beginNight}>밤 · 고해실로 가기</button>
    </div>
    {!evening && <small className="c1-note">장소에서 나오면 다음 시간대로 넘어갑니다. 지금 밤으로 넘어가면 남은 시간대는 사라집니다.</small>}
  </section>;
}

function completionNotes(before: Chapter1State, after: Chapter1State, who: string) {
  const notes: string[] = [];
  const gain = after.affinity[who] - before.affinity[who];
  if (gain > 0) notes.push(`${entityLabel(after, who)} 호감 +${gain}`);
  for (const clue of chapter1.clues) {
    if (after.clues.includes(clue.id) && !before.clues.includes(clue.id)) notes.push(`단서 · ${clue.name}`);
  }
  for (const place of chapter1.locations) {
    if (locationVisible(after, place) && !locationVisible(before, place)) notes.push(`지도에 새 장소 · ${place.name}`);
  }
  return notes;
}

function LocationScreen({ reduced }: { reduced: boolean }) {
  const game = useStore(store), p = game.progress!, location = chapter1.locations.find(l => l.id === p.locationId)!;
  const host = useRef<HTMLDivElement>(null);
  const convo = conversation(chapter1, p);
  const [notes, setNotes] = useState<string[]>([]);
  useEffect(() => {
    if (!notes.length) return;
    const timer = window.setTimeout(() => setNotes([]), 3600);
    return () => window.clearTimeout(timer);
  }, [notes]);
  const [near, setNear] = useState<string | null>(null), [loaded, setLoaded] = useState(false), [loadError, setLoadError] = useState(false);
  const live = useRef({ convo, reduced }); live.current = { convo, reduced };
  const [shopOpen, setShopOpen] = useState(false), [giving, setGiving] = useState(false);
  const talk = (who: string) => {
    if (live.current.convo) return;
    setNotes([]);
    // The general store counter opens the shop; everything else is a conversation.
    if (chapter1.objects.find(o => o.id === who)?.shop) { setShopOpen(true); return; }
    store.getState().interact(who);
  };
  const talkRef = useRef(talk); talkRef.current = talk;
  useEffect(() => {
    let disposed = false, phaser: Phaser.Game | undefined;
    const element = host.current!;
    const paused = () => !!live.current.convo || document.hidden || !element.contains(document.activeElement);
    const resumeWalking = () => {
      if (!live.current.convo && !document.querySelector('dialog[open]')) element.focus();
    };
    document.addEventListener('close', resumeWalking, true);
    void Promise.all([import('phaser'), import('./TownScene'), document.fonts.load('400 20px "Memory Serif"').catch(() => [])]).then(([{ default: Phaser }, { TownScene }]) => {
      if (disposed) return;
      const s = store.getState().progress!;
      const scene: TownScene = new TownScene({
        location, slot: s.slot, resumeWho: s.pendingTalk?.who, occupants: occupants(chapter1, s, location.id), npc: id => chapter1.npcs.find(n => n.id === id), object: id => chapter1.objects.find(o => o.id === id),
        label: id => entityLabel(store.getState().progress!, id), paused, reduced: () => live.current.reduced,
        near: id => { if (!disposed) setNear(id); }, interact: id => talkRef.current(id), exit: () => store.getState().leave(),
        ready: () => { if (!disposed) { setLoaded(true); resumeWalking(); } },
      });
      phaser = new Phaser.Game({ type: Phaser.AUTO, parent: element, input: stageInput(element), width: 1280, height: 720, backgroundColor: '#18131b',
        scale: { mode: Phaser.Scale.RESIZE }, audio: { noAudio: true }, scene: [scene] });
    }).catch(() => { if (!disposed) setLoadError(true); });
    return () => { document.removeEventListener('close', resumeWalking, true); disposed = true; phaser?.destroy(true); element.replaceChildren(); };
  }, [location.id]);
  const line = convo?.line;
  const atEnd = convo?.atEnd;
  const showChoices = !!convo?.choices;
  const next = () => {
    if (!p.pendingTalk || showChoices || store.getState().progress !== p) return;
    setGiving(false);
    game.nextLine();
    const after = store.getState().progress!;
    if (!after.pendingTalk) {
      setNotes(completionNotes(p, after, p.pendingTalk.who));
      host.current?.focus();
    }
  };
  const nextRef = useRef(next); nextRef.current = next;
  useEffect(() => {
    if (!convo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !['Enter', ' ', 'e', 'E'].includes(e.key) || (e.target as HTMLElement).closest('button,input,textarea') || document.querySelector('.pro-ledger-overlay,dialog[open]')) return;
      e.preventDefault(); nextRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [!!convo]);
  const nearLabel = near === null ? null : near === '__exit' ? '나가기' : entityLabel(p, near);
  const talker = line && chapter1.npcs.find(n => n.id === line.speaker);
  const portrait = talker?.townPortraits?.[line?.expression ?? 'neutral'] ?? talker?.townPortraits?.neutral;
  return <section className="c1-location" data-talking={!!convo}>
    <div ref={host} className="c1-stage" tabIndex={convo ? -1 : 0} aria-label={`${location.name}. A와 D 또는 방향키로 걷고, E로 말을 겁니다.`} />
    <img src={location.background} className="town-scenery" alt="" />
    <div className="scene-plaque"><span aria-hidden="true">{p.slot === 2 ? '☽' : '☀'}</span>
      <div><small>{p.day}일차 · {slotName(p)} · 동전 {p.coins}</small>{location.name}</div>
    </div>
    {!convo && <button className="town-leave" onClick={game.leave}>← 지도 · {chapter1.rules.slots[p.slot + 1] ?? '해 질 녘'}으로</button>}
    {!loaded && !loadError && <p className="c1-loading">장소를 펼치는 중…</p>}
    {loadError && <p role="alert" className="c1-alert">장소를 불러오지 못했습니다. 새로고침해 주세요.</p>}
    <p className="c1-hint">{convo ? '' : nearLabel ? `E · ${nearLabel}${near === '__exit' ? '' : ' 살펴보기 / 말 걸기'}` : 'A / D　또는　← / →　걷기　　 E　대화 · 조사'}</p>
    {shopOpen && <ShopDialog progress={p} buy={game.buy} close={() => setShopOpen(false)} />}
    {notes.length > 0 && <ul className="c1-feedback" role="status">{notes.map(n => <li key={n}>{n}</li>)}</ul>}
    {convo && line && <div className="c1-talk">
      {portrait && <img className="town-half-body" key={talker?.id} src={portrait} alt="" />}
      <div className="c1-talk-above">
        {showChoices && <ChoiceList choices={convo.choices!.map(c => ({ id: c.id, text: c.text, next: 'next' }))} choose={game.answer} />}
        {giving && canGift(chapter1, p) && <ChoiceList choose={id => {
          setGiving(false);
          if (id === '__keep') return;
          const who = p.pendingTalk!.who;
          game.gift(id);
          setNotes([`선물 · ${entityLabel(p, who)}에게 ${chapter1.items.find(x => x.id === id)!.name}`]);
        }} choices={[...Object.entries(p.items).map(([id, n]) => ({ id, text: `${chapter1.items.find(x => x.id === id)!.name}　×${n}`, next: 'next' })),
          { id: '__keep', text: '그만두기', next: 'next' }]} />}
        {!giving && canGift(chapter1, p) && <button className="c1-gift" onClick={() => setGiving(true)}>✦ 선물하기</button>}
      </div>
      <DialogueBox node={lineNode(line, `talk-${p.pendingTalk?.giftId ?? p.pendingTalk?.choiceId ?? "base"}-${p.pendingTalk?.index}`)} speaker={speakerName(p, line.speaker)} onNext={next} disabledNext={showChoices || giving}
        content={lineWords(chapter1, line.text).length ? <WordLine text={line.text} found={p.words} pick={id => {
          game.collectWord(id);
          if (store.getState().progress!.words.includes(id)) setNotes([`단어 · ${chapter1.words.find(w => w.id === id)!.text}`]);
        }} /> : undefined}
        hint={showChoices ? '대답을 고르세요.' : atEnd ? '대화를 마치려면 다음 · Enter' : undefined} />
    </div>}
  </section>;
}

function NightScreen() {
  const game = useStore(store), p = game.progress!;
  const node = getDialogue(chapter1.scenario, p.nodeId!), mode = nodeMode(chapter1, node.id);
  const [naming, setNaming] = useState(false);
  // Actions already commit the full exchange. Reading it must not repeat their effects.
  const [replyIndex, setReplyIndex] = useState<number | null>(null);
  const reply = replyIndex === null ? undefined : p.log[replyIndex];
  const ready = canInfiltrate(chapter1, p), accusing = canAccuse(chapter1, p), offers = presentable(chapter1, p);
  const hasOffers = mode === 'present' && offers.length > 0;
  const record = (action: () => void) => {
    const start = p.log.length;
    action();
    if (store.getState().progress!.log.length > start) setReplyIndex(start);
  };
  const next = () => {
    if (naming || store.getState().progress !== p) return;
    if (replyIndex !== null) {
      if (replyIndex + 1 < p.log.length) {
        setReplyIndex(replyIndex + 1);
        return;
      }
      setReplyIndex(null);
      if (hasOffers || accusing) return;
    }
    if (node.next && !node.choices && mode !== 'end') game.advance(node.id);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (naming || e.repeat || !['Enter', ' '].includes(e.key) || (e.target as HTMLElement).closest('button,input,textarea,dialog') || document.querySelector('.pro-ledger-overlay,dialog[open]')) return;
      if (reply || (node.next && !node.choices && mode !== 'end')) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next]);
  const art = chapter1.nightArt;
  const portraits = chapter1.npcs.find(n => n.id === chapter1.accuse.confessor)?.portraits;
  const portrait = p.identified ? portraits?.[art.expressions[node.id]] ?? art.prayer : art.anonymous;
  const gained = chapter1.memories.fragments.filter(f => f.source === node.id && f.night === p.day);
  const limit = entryLimit(chapter1,p);
  const infiltrateReason = !p.identified ? '누구의 마음인지 알아야 손을 댈 수 있다. 먼저 고해자의 정체를 밝혀라.'
    : p.guard > limit ? `경계도가 ${limit} 이하가 되어야 마음에 닿을 수 있다.`
    : p.attempts >= chapter1.rules.attemptsPerNight ? '오늘 밤은 더 시도할 수 없다.' : `경계가 충분히 풀렸다. 오늘 남은 시도 ${chapter1.rules.attemptsPerNight - p.attempts}회.`;
  return <section className={`c1-night ${p.identified ? 'is-named' : ''}`}>
    <img className="c1-backdrop" src="/assets/chapter1/backgrounds/night.webp" alt="촛불이 켜진 세루스 교회의 고해실" />
    <img className="c1-prayer" key={portrait} src={portrait} alt="" />
    {art.bookNodes.includes(node.id) && <img className="c1-apokrisis" src={art.apokrisis} alt="펼쳐진 아포크리시스" />}
    <div className="scene-plaque"><span aria-hidden="true">☾</span>{['첫', '두', '세', '네', '다섯'][p.day - 1] ?? p.day} 번째 밤</div>
    {!reply && gained.length > 0 && <div className="memory-found" role="status">
      ✦　고해의 파편　{gained.map(f=>f.label ?? f.word).join(' · ')}
    </div>}
    <GuardMeter shown={p.guard} rewriting={false} />
    <div className="c1-talk">
      {!reply && <div className="c1-talk-above">
        {naming && <div className="c1-present" aria-label="고해자 지목">
          <span>고해자는……</span>
          {accusable(chapter1, p).map(id => { const n = chapter1.npcs.find(x => x.id === id)!; return <button key={id} onClick={() => { record(() => game.accuse(id)); setNaming(false); }}>{n.role} {n.name}</button>; })}
          <button className="c1-cancel" onClick={() => setNaming(false)}>그만두기</button>
        </div>}
        {!naming && (hasOffers || accusing) && <div className="c1-present" aria-label="고해실에서 할 수 있는 일">
          {hasOffers && <><span>꺼낼 이야기</span>
            {offers.map(id => <button key={id} onClick={() => record(() => game.present(id))}>{chapter1.clues.find(c => c.id === id)!.name}</button>)}</>}
          {accusing && <button className="c1-accuse" onClick={() => setNaming(true)}>고해자의 정체를 지목하다</button>}
        </div>}
        {node.choices && <ChoiceList choices={node.choices} choose={id => game.choose(node.id, id)} />}
        {mode === 'end' && <div className="c1-end-actions">
          <button className="pro-main-button" onClick={game.endNight}>고해를 마치다 · 다음 날로</button>
          <button className="c1-infiltrate" disabled={!ready} onClick={game.infiltrate}>그의 마음에 손을 대다</button>
          <small>{infiltrateReason}</small>
        </div>}
      </div>}
      <DialogueBox node={reply ? lineNode(reply, `reply-${replyIndex}`) : node}
        speaker={speakerName(p, reply?.speaker ?? node.speaker)} onNext={next}
        disabledNext={!reply && (mode === 'end' || naming)}
        hint={reply ? undefined : naming ? '고해자를 선택하세요.' : hasOffers ? '단서를 꺼내거나, 그대로 다음으로 넘어가세요.'
          : mode === 'end' ? '고해를 마치면 다음 날 아침이 됩니다.' : undefined} />
      {game.actionError && <p role="alert" className="c1-alert">{game.actionError}</p>}
    </div>
  </section>;
}

function DayHub({ openBook, openPeople, openLog, ...settings }: RoomSettings & {
  openBook: () => void; openPeople: () => void; openLog: () => void;
}) {
  const game = useStore(store), p = game.progress!;
  const [map, setMap] = useState(false);
  if (p.phase === 'afterword') return <PrivateRoom {...settings} day={p.day} slot={p.slot}
    keepsake={chapter1.gallery.masks.find(m => m.id === p.finale!.endingId)}
    openMap={() => game.changeStage('gallery')} beginNight={game.beginNight}
    openBook={openBook} openPeople={openPeople} openLog={openLog} restart={() => game.start(p.name, p.runId)} />;
  if (map) return <MapScreen openBook={openBook} openPeople={openPeople} back={() => setMap(false)} />;
  return <PrivateRoom {...settings} day={p.day} slot={p.slot} openMap={() => setMap(true)}
    openBook={openBook} openPeople={openPeople} openLog={openLog} beginNight={game.beginNight}
    restart={() => game.start(p.name, p.runId)} />;
}

export function Chapter1App({ name, runId, reduced, onTitle, toggleEffects }: RoomSettings & { name: string; runId: string }) {
  const game = useStore(store), saved = game.progress, p = belongsToRun(saved, runId, name) ? saved : null;
  const otherRun = !!saved && !p;
  const [book, setBook] = useState<'clues' | 'people' | null>(null), [log, setLog] = useState(false), [confirm, setConfirm] = useState(false);
  let body;
  if (!p) body = <section className="c1-intro">
    <div className="arrival-card">
      <span className="arrival-sun" aria-hidden="true">✧</span>
      <h2>{chapter1.title}</h2>
      <p>사제 · {name}</p>
      {game.error && <p role="alert" className="c1-alert">{game.error}</p>}
      {otherRun && <p className="c1-note">이전 공연의 제1장 기록({saved!.name})은 이번 공연과 이어지지 않습니다. 세루스에 들어서면 이번 공연의 제1장으로 교체됩니다.</p>}
      {confirm || !game.error
        ? <button autoFocus={!otherRun && !game.error} className="arrival-enter" onClick={() => { game.start(name, runId); setConfirm(false); }}>{game.error ? '저장을 교체하고 제1장 시작' : '세루스에 들어서다'}</button>
        : <button className="arrival-enter" onClick={() => setConfirm(true)}>제1장을 새로 시작하기</button>}
    </div>
  </section>;
  else if (p.phase === 'gallery') body = <MaskGallery game={game} reduced={reduced} />;
  else if (p.phase === 'map' || p.phase === 'afterword') body = <DayHub reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}
    openBook={() => setBook('clues')} openPeople={() => setBook('people')} openLog={() => setLog(true)} />;
  else if (p.phase === 'location') body = <LocationScreen key={`${p.day}-${p.slot}-${p.locationId}`} reduced={reduced} />;
  else if (p.phase === 'night') body = <NightScreen key={p.day} />;
  else if (p.phase === 'finale') body = <FinaleScreen game={game} reduced={reduced} onTitle={onTitle} openLog={() => setLog(true)} />;
  else body = <LibraryEntrance progress={p} finishStairs={game.finishStairs} examine={game.examineProof} link={game.linkProof} engrave={game.engraveProof} reach={game.reachDoor} open={game.openDoor} sealed={!!p.entranceSealed} seal={game.sealEntrance} reduced={reduced} leave={game.leavePreview} finish={game.beginFinale} />;
  return <div className="c1-app" data-slot={p?.slot ?? 0}>
    {body}
    <StageMenu reduced={reduced} toggleEffects={toggleEffects} onTitle={onTitle}>
      {p && <>
        <button onClick={() => setBook('clues')}>단서 수첩 {p.clues.length}</button>
        <button onClick={() => setBook('people')}>인물 수첩</button>
        <button onClick={() => setLog(true)}>대화 기록</button>
      </>}
    </StageMenu>
    <div className={`pro-save c1-save ${game.error && p ? 'error' : ''}`} role="status">{game.error && p ? <>{game.error}<button onClick={game.retrySave}>저장 재시도</button></> : p ? '제1장 진행 자동 저장됨' : ''}</div>
    {book && p && <Notebook initial={book} progress={p} reduced={reduced} close={() => setBook(null)} />}
    {log && p && <DialogueLog entries={p.log.map(l => ({ ...l, kind: l.speaker === 'player' ? 'choice' : 'dialogue' }))} name={id => speakerName(p, id)} close={() => setLog(false)} />}
  </div>;
}
