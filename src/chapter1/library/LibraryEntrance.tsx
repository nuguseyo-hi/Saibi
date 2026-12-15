import { MemoryDoor } from './MemoryDoor';
import type { Chapter1State } from '../rules';
import type { DoorId } from '../content';
import { ArchiveBookmarks } from './ArchiveBookmarks';
import { bookmarks, heard, type Destination } from './memories';
import { PassageHud, type Tool } from './PassageHud';
import { revisePassage, type Draft, type Edit } from './passage';
import { useEffect, useReducer, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { stageInput } from '../../prologue/stageInput';
import { chapter1 } from '../content';
import { ProofEdit } from './ProofEdit';
import { changeCue, openingCue, recital } from './recital';
import { ProofRoom } from './ProofRoom';
import type { EditAction } from './recital';
import type { Landmark, RoomId } from './LibraryScene';
import './library.css';
import { BorrowedStairs } from './BorrowedStairs';
import { reviseClaim, stairs } from './stairs';
import { StairClaim, type ClaimTool } from './StairClaim';
import { powerKey, useMisfire } from './PowerMisfire';

import { ForbiddenStacks } from './ForbiddenStacks';
import { type Page, blankPage, complete, revisePage, vault, type PageAction } from './vault';

const art = chapter1.library;

interface LibraryProps {
  progress: Chapter1State;
  finishStairs: (count: number) => void;
  examine: (id: string) => void; link: (step: string, source: string) => boolean; engrave: () => void;
  reach: (id: DoorId) => void;
  open: (id: DoorId, word: string) => void;
  sealed: boolean; seal: (draft: Draft) => void; reduced: boolean; leave: () => void; finish: (page: Page) => void }

export function LibraryEntrance(props: LibraryProps) {
  const [revisit, setRevisit] = useState<RoomId | null>(null);
  const door = props.progress.door;
  const available = bookmarks(door);
  const latest = available[available.length-1];
  const room = revisit ?? latest;

  function visit(place: Destination) {
    if (!available.includes(place)) return;
    setRevisit(place === latest || place === 'door' ? null : place);
  }
  function enter(next: Exclude<RoomId,'entrance'>, count: number) {
    if (available.includes(next)) visit(next);
    else if (latest === 'door') visit('door');
    else if (next === 'proof') props.finishStairs(count);
    else props.reach(next);
  }
  return <>
    {room === 'door'
      ? <MemoryDoor id={door!.id} progress={props.progress} open={props.open} leave={props.leave} />
      : room === 'proof' ? <ProofRoom key={room} progress={props.progress} reduced={props.reduced} leave={props.leave}
        examine={props.examine} link={props.link} enter={() => enter('recital', 0)}
        engrave={() => { props.engrave(); setRevisit('proof'); /* stay for the closing lines; the gate now opens */ }} />
      : <Room key={room} room={room} enter={enter} {...props} />}
    <ArchiveBookmarks current={room} destinations={available} visit={visit} />
  </>;
}

function Room({ progress, sealed, seal, room, enter, reduced, leave, finish }: LibraryProps & {
  room: Exclude<RoomId, 'proof'>; enter: (room: Exclude<RoomId,'entrance'>, count: number) => void;
}) {
  const stacks = room === 'vault';
  const [page, reviseText] = useReducer(revisePage, blankPage);
  const upstairs = room === 'stairs';
  const concert = room === 'recital';
  const [cue, direct] = useReducer(changeCue, openingCue);
  const editing = concert;
  const unlocked = cue.word === 'placed';
  const title = stacks ? vault.title : concert ? recital.title : upstairs ? art.next : art.entrance;
  const [count, setCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [claimDraft, reviseClaimDraft] = useReducer(reviseClaim, 'claim');
  const [claimTool, setClaimTool] = useState<ClaimTool>(null);
  const [misfire, fire] = useMisfire();
  const narration = stacks ? vault.narration : concert ? recital.narration : upstairs ? stairs.narration : art.narration;
  const steps = upstairs ? count : null;
  const stage = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [opening, setOpening] = useState(!reduced && !sealed && room === 'entrance');
  const [near, setNear] = useState<Landmark>(null);
  const [line, setLine] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const entrance = room === 'entrance';
  const [draft, reviseDraft] = useReducer(revisePassage, 'book');
  const passage = sealed ? 'sealed' : draft;
  const [tool, setTool] = useState<Tool>(null);
  function closeTool() {
    setTool(null);
    stage.current?.focus();
  }
  function apply(action: Edit) {
    if (paused || line !== null) return;
    if ((action === 'stairs' || action === 'silence') && near !== 'W') return;
    if (action === 'exchange' && near !== 'F') return;
    reviseDraft(action);
    closeTool();
  }
  function engraveClaim() {
    if (claimTool !== 'C' || claimDraft !== 'placed' || paused || near !== 'claim') return;
    reviseClaimDraft('engrave');
    setClaimTool(null);
    setFinished(true);
    setLine(0);
    stage.current?.focus();
  }
  function claimEdit(action: import('./stairs').ClaimEdit) {
    if (paused || line !== null || near !== 'claim') return;
    if (action === 'insert-answer' || action === 'insert-original') {
      if (!heard(chapter1, progress).some(f => f.id === (action === 'insert-answer' ? stairs.claim.answer : stairs.claim.original))) return;
      // The struck claim does not fit its own blank: the fan stays open for another word.
      if (action === 'insert-original') return;
      setClaimTool(null);
    }
    reviseClaimDraft(action);
    stage.current?.focus();
  }
  function confirmSeal() {
    if (tool === 'C' && !paused && near === 'C') seal(passage);
    closeTool();
  }
  const intro = opening && !reduced;
  const playing = status === 'ready' && !intro;
  const live = useRef({ reduced, steps, unlocked, passage, claim: claimDraft, frozen: true });
  live.current = { reduced, steps, unlocked, passage, claim: claimDraft, frozen: !!tool || !!claimTool || (finished && !upstairs) || !playing || paused || !focused || line !== null };

  useEffect(() => {
    let disposed = false, game: Phaser.Game | undefined;
    const host = stage.current!;
    const fail = () => { if (!disposed) setStatus('failed'); };
    void Promise.all([import('phaser'), import('./LibraryScene')]).then(([{ default: Phaser }, { LibraryScene }]) => {
      if (disposed) return;
      const scene = new LibraryScene({
        room,
        draft: () => live.current.passage,
        strike: () => { if (!disposed) reviseDraft('strike'); },
        claim: () => live.current.claim,
        strikeClaim: () => { if (!disposed) reviseClaimDraft('strike'); },
        pan: x => host.parentElement?.style.setProperty('--pan', (-x / 12.8).toFixed(3) + '%'),
        quiet: () => live.current.unlocked,
        steps: () => live.current.steps,
        paused: () => live.current.frozen || document.hidden || document.activeElement !== host,
        reduced: () => live.current.reduced,
        ready: () => { if (!disposed) setStatus(s => s === 'loading' ? 'ready' : s); },
        failed: fail,
        nearby: place => {
          if (disposed) return;
          setNear(place);
        },
      });
      game = new Phaser.Game({
        type: Phaser.CANVAS, parent: host, input: stageInput(host), width: 1280, height: 720,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
        audio: { noAudio: true }, scene: [scene],
      });
    }).catch(fail);
    const suspend = () => { setTool(null); setPaused(true); };
    window.addEventListener('blur', suspend);
    return () => {
      disposed = true;
      window.removeEventListener('blur', suspend);
      game?.destroy(true);
      host.replaceChildren();
    };
  }, [room, upstairs]);

  useEffect(() => {
    if (reduced) setOpening(false);
    if (status !== 'ready') return;
    if (!intro) { stage.current?.focus(); return; }
    const timer = setTimeout(() => setOpening(false), 3300);
    return () => clearTimeout(timer);
  }, [intro, reduced, status]);

  function edit(action: EditAction) {
    if (!editing || paused || finished) return;
    direct(action);
    stage.current?.focus();
  }

  function alter(action: PageAction) {
    if (!stacks || paused || finished) return;
    reviseText(action);
    stage.current?.focus();
  }

  function interact() {
    stage.current?.focus();
    if (line !== null) setLine(line + 1 < narration.length ? line + 1 : null);
    else if (stacks && near === 'book') {
      if (finished) finish(page);
      else if (complete(page)) { setFinished(true); setLine(0); }
    }
    else if (stacks && typeof near === 'number') alter({ type: 'collect', index: near });
    else if (near === 'book') { reviseDraft('read'); setLine(0); }
    else if (editing && typeof near === 'number') edit({ type: 'collect', desk: near });
    else if (near === 'gate' && !concert) enter(upstairs ? 'proof' : 'stairs', count);
    else if (near === 'gate' && !finished) {
      if (unlocked) { setFinished(true); setLine(0); }
    }
    else if (near === 'gate' && concert) enter('vault', count);
    else if (near === 'back') leave();
  }
  const resume = () => { setPaused(false); stage.current?.focus(); };
  return <section className="archive" aria-label={art.title}>
    <div className="archive-stage">
      <div className="archive-world" ref={stage} tabIndex={0} aria-label="서고 탐색. 방향키로 이동, Space로 점프, E로 조사"
        onPointerDown={() => stage.current?.focus()} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={e => {
          if (e.repeat || !playing) return;
          if (claimTool) {
            e.preventDefault();
            if (e.key === 'Escape') { setClaimTool(null); stage.current?.focus(); }
            else if (claimTool === 'W' && ['1','2'].includes(e.key)) {
              const offered = [stairs.claim.original, stairs.claim.answer].filter(id => heard(chapter1, progress).some(f => f.id === id));
              const id = offered[Number(e.key) - 1];
              if (id) claimEdit(id === stairs.claim.answer ? 'insert-answer' : 'insert-original');
            }
            else if (claimTool === 'C' && e.key === 'Enter') engraveClaim();
            return;
          }
          if (upstairs && near === 'claim' && !paused && line === null) {
            if (e.currentTarget.classList.contains('denying')) {
              if (e.key === 'Enter') { e.preventDefault(); claimEdit('strike'); }
              return;
            }
            if (e.code === 'KeyW' && claimDraft === 'struck') { setClaimTool('W'); return; }
            if (e.code === 'KeyC' && claimDraft === 'placed') { setClaimTool('C'); return; }
            const power = powerKey(e.code);
            if (power) { fire(power); return; }
            if (e.code === 'KeyR') { claimEdit('restore'); return; }
          }
          if (tool) {
            if (e.key === 'Tab' && tool === 'C') return;
            e.preventDefault();
            if (e.key === 'Escape') closeTool();
            else if (tool === 'W' && ['1','2'].includes(e.key)) apply(e.key === '1' ? 'stairs' : 'silence');
            else if (tool === 'F' && e.key === 'Enter') apply('exchange');
            else if (tool === 'C' && e.key === 'Enter') confirmSeal();
            return;
          }
          if (entrance && !paused && line === null) {
            if (e.currentTarget.classList.contains('denying')) {
              if (e.key === 'Enter') reviseDraft('strike');
              return;
            }
            if ((near === 'W' || near === 'F' || near === 'C') && e.code === 'Key'+near) { setTool(near); return; }
            if (near === 'R' && e.code === 'KeyR') apply('restore');
          }
          if (e.key === 'Escape') { setPaused(!paused); return; }
          // Any power, any time: a key the room did not use just misfires.
          const power = powerKey(e.code);
          if (power && !paused && line === null && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const used = stacks ? !finished && (power === 'Q' || power === 'W')
              : concert ? !finished && power === 'Q' && !cue.crossed : false;
            if (!used) { fire(power); return; }
          }
          if (stacks && !paused && !finished) {
            const key = e.key.toLowerCase();
            if (key === 'r') alter({ type: 'restore' });
            if (key === 'q' || key === 'w') alter({ type: 'strike', index: key === 'q' ? 0 : 1 });
            if (key === '1' || key === '2') {
              const index = Number(key) - 1;
              alter({ type: 'insert', index, wordId: vault.slots[index].id });
            }
          }
          if (editing && !paused && !finished) {
            const key = e.key.toLowerCase();
            if (key === 'r') edit({ type: 'restore' });
            if (key === 'q') edit({ type: 'strike' });
            if (key === '1') edit({ type: 'insert' });
          }
          if (!paused && ['e','E','Enter'].includes(e.key)) { e.preventDefault(); interact(); }
        }} />
      <div className="archive-heading"><small>{art.title}</small><h2>{title}</h2></div>
      <button className="archive-return" onClick={stacks && finished ? () => finish(page) : leave}>{stacks && finished ? '마지막 고해로' : '고해실로 돌아가기'}</button>
      {playing && <>
        {stacks && <ForbiddenStacks key={String(paused) + page.fields.map(f => f.word + f.crossed).join()} page={page} near={near} disabled={paused || finished}
          reduced={reduced} alter={alter} interact={interact} />}
        {upstairs && <BorrowedStairs count={count} known={progress.words} near={near === 'step'} reduced={reduced} disabled={paused} finished={finished}
          advance={() => { setCount(count + 1); stage.current?.focus(); }} />}
        {concert && <div className="proof recital" data-reduced={reduced} data-quiet={unlocked} inert={paused || finished}>
          <ProofEdit key={String(cue.crossed) + cue.word + paused} record={cue} near={near}
            edit={edit} disabled={paused || finished} interact={interact} />
          {!unlocked && !paused && <small className="recital-hint">Space　칭찬 뛰어넘기　·　연단은 안전합니다</small>}
        </div>}
        {upstairs && count === stairs.steps.length && claimDraft !== 'engraved' && !paused && line === null && <StairClaim draft={claimDraft} near={near === 'claim'}
          tool={claimTool} heard={heard(chapter1, progress).map(f => f.id)} edit={claimEdit} open={t => { setClaimTool(t); if (!t) stage.current?.focus(); }} engrave={engraveClaim} />}
        {entrance && !paused && line === null && <PassageHud draft={passage} near={near} tool={tool}
          edit={apply} confirm={confirmSeal} cancel={closeTool} />}
        {paused ? <button className="archive-resume" onClick={resume}>탐색 계속하기</button>
          : line !== null ? <button className="archive-narrator" onClick={interact} aria-live="polite">
            <b>나레이터</b> {narration[line]} <small>E　◇</small>
          </button> : <>
            {(near === 'back' || near === 'gate' || near === 'book') && (!stacks || near !== 'book' || complete(page)) && <button className={'archive-action ' + near} onClick={interact}
              disabled={near === 'gate' && concert && !unlocked}>
              {near === 'gate' && concert && !unlocked ? '박수를 멈추세요' : <>
                <kbd>E</kbd> {stacks && near === 'book' ? (finished ? '고해실로 돌아가기' : '마지막 문장 확정')
                  : near === 'book' ? '책 조사하기'
                  : near === 'gate' && concert ? (finished ? vault.title + ' 진입' : '낭독 마치기')
                  : near === 'gate' ? (upstairs ? stairs.next : art.next) + ' 진입' : '고해실로 돌아가기'}
              </>}
            </button>}
            {upstairs && (count < stairs.steps.length || claimDraft === 'engraved') && <div className="archive-help">{count < stairs.steps.length
              ? near === 'step' ? '책의 답을 빈칸으로 드래그하거나 차례로 클릭　·　Esc 일시정지' : '→　계단 앞까지 다가가 답을 놓기　·　← → 이동　·　Space 점프'
              : !finished ? '→　계단을 올라 빛나는 문으로' : focused ? 'A D  /  ← →　이동　　 Space　점프　　 E　조사　　 Esc　일시정지' : '화면을 클릭하거나 Tab 키로 탐색을 재개하세요'}</div>}
          </>}
      </>}
      {playing && misfire}
      {status === 'failed' ? <p className="archive-resume" role="alert">서고를 불러오지 못했습니다. 새로고침하거나 고해실로 돌아가세요.</p>
        : !playing && <div className="archive-intro" data-animate={status === 'ready' && intro}>
          <div className="archive-volume" aria-hidden="true">
            <img className="archive-right" src={chapter1.nightArt.apokrisis} alt="" />
            <img className="archive-left" src={chapter1.nightArt.apokrisis} alt="" />
            <img className="archive-mini" src={art.puppet} alt="" />
            <i/><i/><i/><i/>
          </div>
          {status === 'loading' ? <small>서고를 펼치는 중…</small> :
            <button autoFocus onClick={() => setOpening(false)}>연출 건너뛰기　↵</button>}
        </div>}
    </div>
  </section>;
}
