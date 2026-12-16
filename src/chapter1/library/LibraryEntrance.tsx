import { Direction, Imprint, useDirection } from './Direction';
import { canSpeak, directions, vaultMark, type Cue } from './directions';
import { text } from './passage';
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
import { RecitalStage, useRecital } from './RecitalStage';
import { lectern, recital } from './recital';
import { ProofRoom } from './ProofRoom';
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
      : <Room sealStairs={count=>{ props.finishStairs(count);setRevisit('stairs'); }} sealRecital={() => { props.reach('vault'); setRevisit('recital'); }} key={room} room={room} enter={enter} {...props} />}
    <ArchiveBookmarks current={room} destinations={available} visit={visit} />
  </>;
}

function Room({ progress, sealed, seal, room, enter, reduced, leave, finish, sealStairs, sealRecital }: LibraryProps & {
  sealStairs:(count:number)=>void; sealRecital: () => void; room: Exclude<RoomId, 'proof'>; enter: (room: Exclude<RoomId,'entrance'>, count: number) => void;
}) {
  const stacks = room === 'vault';
  const [page, reviseText] = useReducer(revisePage, blankPage);
  const upstairs = room === 'stairs';
  const concert = room === 'recital';
  const title = stacks ? vault.title : concert ? recital.title : upstairs ? art.next : art.entrance;
  const passed=upstairs&&bookmarks(progress.door).includes('proof');
  const [count, setCount] = useState(passed?stairs.steps.length:0);
  const [finished, setFinished] = useState(passed);
  const [claimDraft, reviseClaimDraft] = useReducer(reviseClaim, passed?'engraved':'claim');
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
    setFinished(true); sealStairs(count); imprint(stairs.claim.seal);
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
    if (tool === 'C' && !paused && near === 'C') { seal(passage); imprint(text.oath); }
    closeTool();
  }
  const [zone,setZone] = useState<Cue>('audience');
  const [weight,setWeight] = useState(0);
  const [preview,previewVault] = useState(false);
  const [stamp,imprint] = useState('');
  const play = useRecital(progress, near, () => stage.current?.focus(), () => {
    sealRecital(); imprint(directions.stamp);
    setLine(0);
  });
  const unlocked = play.state === 'sealed';
  const quiet = concert && (unlocked || play.state === 'swapped');
  const intro = opening && !reduced;
  const playing = status === 'ready' && !intro;
  const editing = !!play.tool || !!tool || !!claimTool || preview || paused || line!==null;
  const locked = entrance?sealed:concert?unlocked:finished;
  const ink = useDirection(concert?zone:stacks?'vault':upstairs?'stairs':'entrance',
    playing && !editing && !locked, stacks?page.fields.filter(f=>f.crossed).length:
    upstairs && claimDraft!=='claim' ? 1 : entrance && !['book','deny'].includes(passage)?1:0);
  const cuts=ink.cuts;
  const mark=vaultMark(cuts);
  const written=mark<0?page:{...page,mark};
  const live = useRef({ reduced, steps, cuts, quiet, passage, claim: claimDraft, frozen: true });
  live.current = { reduced, steps:upstairs&&cuts.includes("flight")?0:steps, cuts, quiet, passage, claim: claimDraft, frozen: preview || !!play.tool || !!tool || !!claimTool || (finished && !upstairs) || !playing || paused || !focused || line !== null };

  useEffect(() => {
    let disposed = false, game: Phaser.Game | undefined;
    const host = stage.current!;
    const fail = () => { if (!disposed) setStatus('failed'); };
    void Promise.all([import('phaser'), import('./LibraryScene')]).then(([{ default: Phaser }, { LibraryScene }]) => {
      if (disposed) return;
      const scene = new LibraryScene({
        room,
        draft: () => live.current.passage,
        strike: () => { if (!disposed && !live.current.cuts.length) reviseDraft('strike'); },
        claim: () => live.current.claim,
        strikeClaim: () => { if (!disposed && live.current.cuts.length<2) reviseClaimDraft('strike'); },
        pan: x => host.parentElement?.style.setProperty('--pan', (-x / 12.8).toFixed(3) + '%'),
        quiet: () => live.current.quiet,
        cuts: () => live.current.cuts,
        zone: setZone,
        medals: setWeight,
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

  function alter(action: PageAction) {
    if (!stacks || paused || finished) return;
    if(action.type==='strike' && cuts.length+page.fields.filter(f=>f.crossed).length>=3)return;
    reviseText(action);
    stage.current?.focus();
  }

  function interact() {
    stage.current?.focus();
    if (line !== null) setLine(line + 1 < narration.length ? line + 1 : null);
    else if (stacks && near === 'book') {
      if (complete(page)) previewVault(true);
    }
    else if (stacks && typeof near === 'number') alter({ type: 'collect', index: near });
    else if (near === 'book') { reviseDraft('read'); setLine(0); }
    else if (concert && near === lectern && canSpeak(cuts)) play.move('collect', cuts);
    else if (near === 'gate' && !concert) enter(upstairs ? 'proof' : 'stairs', count);
    else if (near === 'gate' && unlocked) enter('vault', count);
    else if (near === 'back') leave();
  }
  const resume = () => { setPaused(false); stage.current?.focus(); };
  return <section className="archive" data-reduced={reduced} onKeyDownCapture={ink.key} aria-label={art.title}>
    <div className="archive-stage">
      <div className="archive-world" ref={stage} tabIndex={0} aria-label="서고 탐색. 방향키로 이동, Space로 점프, E로 조사"
        onPointerDown={() => stage.current?.focus()} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={e => {
          if (e.repeat || !playing) return;
          if(preview)return;
          if(ink.active && e.code==='KeyR' && cuts.length && !(concert && near===lectern && canSpeak(cuts) && play.state!=='applause') && !(stacks&&page.history.length)) {
            ink.undo();return;
          }
          if(ink.active && e.code==='KeyQ')return;
          if(ink.held && stacks && e.key==='Enter'){
            const index=page.fields.findIndex(f=>!f.crossed);
            if(index>=0)alter({type:'strike',index});
            return;
          }
          if(ink.active && stacks && e.code==='KeyW'){
            const i=page.fields.findIndex(f=>f.word==='held'&&f.crossed);
            if(i>=0)alter({type:'insert',index:i,wordId:vault.slots[i].id});
            else fire('W');
            return;
          }
          if(stacks && !editing && !finished && near==='book' && complete(page) && e.code==='KeyC'){previewVault(true);return;}
          if (concert && !paused && canSpeak(cuts) && line === null && !e.altKey && !e.ctrlKey && !e.metaKey && play.key(e)) {
            e.preventDefault();
            return;
          }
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
              if (e.key === 'Enter' && cuts.length<2) { e.preventDefault(); claimEdit('strike'); }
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
              if (e.key === 'Enter' && !cuts.length) reviseDraft('strike');
              return;
            }
            if ((near === 'W' || near === 'F' || near === 'C') && e.code === 'Key'+near) { setTool(near); return; }
            if (near === 'R' && e.code === 'KeyR') apply('restore');
          }
          if (e.key === 'Escape') { setPaused(!paused); return; }
          // Any power, any time: a key the room did not use just misfires.
          const power = powerKey(e.code);
          if (power && !editing && !e.ctrlKey && !e.metaKey && !e.altKey) {
            fire(power); return;
          }
          if (stacks && !editing && !finished) {
            const key = e.key.toLowerCase();
            if (key === 'r') alter({ type: 'restore' });

            if (key === '1' || key === '2') {
              const index = Number(key) - 1;
              alter({ type: 'insert', index, wordId: vault.slots[index].id });
            }
          }
          if (!paused && ['e','E','Enter'].includes(e.key)) { e.preventDefault(); interact(); }
        }} />
      <div className="archive-heading"><small>{art.title}</small><h2>{title}</h2></div>
      <button className="archive-return" onClick={leave}>고해실로 돌아가기</button>
      {playing && <>
        <Direction ink={ink}/>
        {stamp && <Imprint text={stamp}/>}
        {preview && !paused && <div className="seal-preview" role="dialog" aria-label="각인" onKeyDown={e=>{if(e.key==='Escape'){previewVault(false);stage.current?.focus();}}}>
          <p>{mark<0?vault.closing:directions.marks[mark]}</p>
          <div><button onClick={()=>{previewVault(false);stage.current?.focus();}}>취소</button>
          <button autoFocus onClick={()=>{finish(written);}}>각인</button></div>
        </div>}
        {stacks && <ForbiddenStacks key={String(paused) + page.fields.map(f => f.word + f.crossed).join()} page={page} aiming={ink.held} near={near} disabled={preview || paused || finished}
          reduced={reduced} alter={alter} interact={interact} />}
        {upstairs && <BorrowedStairs cuts={cuts} count={count} known={progress.words} near={near === 'step'} reduced={reduced} disabled={paused} finished={finished}
          advance={() => { setCount(count + 1); stage.current?.focus(); }} />}
        {concert && <RecitalStage strike={ink.held && zone==='audience' ? ()=>ink.strike(4) : undefined} cuts={cuts} weight={weight} play={play} busy={paused || line !== null} />}
        {upstairs && !cuts.includes('flight') && count === stairs.steps.length && claimDraft !== 'engraved' && !paused && line === null && <StairClaim draft={claimDraft} near={near === 'claim'}
          tool={claimTool} heard={heard(chapter1, progress).map(f => f.id)} edit={claimEdit} open={t => { setClaimTool(t); if (!t) stage.current?.focus(); }} engrave={engraveClaim} />}
        {entrance && !paused && line === null && <PassageHud draft={passage} near={near} tool={tool}
          edit={apply} confirm={confirmSeal} cancel={closeTool} />}
        {paused ? <button className="archive-resume" onClick={resume}>탐색 계속하기</button>
          : line !== null ? <button className="archive-narrator" onClick={interact} aria-live="polite">
            <b>나레이터</b> {narration[line]} <small>E　◇</small>
          </button> : <>
            {(near === 'back' || near === 'gate' || near === 'book') && (!stacks || near !== 'book' || complete(page)) && <button className={'archive-action ' + near} onClick={interact}
              disabled={near === 'gate' && concert && !unlocked}>
              {near === 'gate' && concert && !unlocked ? '◆' : <>
                <kbd>E</kbd> {stacks && near === 'book' ? '마지막 문장'
                  : near === 'book' ? '책 조사하기'
                  : near === 'gate' && concert ? vault.title + ' 봉인으로'
                  : near === 'gate' ? (upstairs ? stairs.next : art.next) + ' 진입' : '고해실로 돌아가기'}
              </>}
            </button>}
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
