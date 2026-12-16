import { useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { chapter1 } from '../content';
import type { Chapter1State } from '../rules';
import { Direction, Imprint, useDirection } from './Direction';
import { stageInput } from '../../prologue/stageInput';
import { powers } from '../../prologue/DungeonHud';
import { heard } from './memories';
import {
  attacksArmed, confession, engraved, named, podiumDone, podiumInk, podiumNext, podiumReady, podiumUndo, proof,
  type PodiumEdit, type ProofSite,
} from './proof';
import { SwapThread } from './SwapThread';
import { ProofBoard } from './ProofBoard';
import { powerKey, useMisfire } from './PowerMisfire';
import { recital } from './recital';
import './library.css';
import './passage.css';
import './proof.css';

type Line = { speaker: string; text: string; tag?: string };
interface Props {
  progress: Chapter1State; reduced: boolean; leave: () => void; enter: () => void;
  examine: (id: string) => void; link: (step: string, source: string) => boolean; engrave: () => void;
}
const say = (lines: string[], speaker = proof.speakers.narrator): Line[] => lines.map(text => ({ speaker, text }));
const fragmentWord = (id: string) => chapter1.memories.fragments.find(f => f.id === id)!;

/** 8-6 증명의 강의실. The store keeps testimonies and links; everything else here is the room's own. */
export function ProofRoom({ progress, reduced, leave, enter, examine, link, engrave }: Props) {
  const done = engraved(progress);
  const p = progress.proof ?? { evidence: [], links: [] };

  const canName = named(chapter1, progress);
  const knowsBook = heard(chapter1, progress).some(f => f.id === 'book');
  const stage = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [near, setNear] = useState<ProofSite | null>(null);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [script, setScript] = useState<Line[] | null>(null);
  const [at, setAt] = useState(0);
  const [board, setBoard] = useState(false);
  const [tool, setTool] = useState<'W' | 'F' | 'C' | null>(null);
  const [edits, setEdits] = useState<PodiumEdit[]>([]);
  const [whisper, setWhisper] = useState<string | null>(null);
  const [miss, setMiss] = useState(false);
  const [misfire, fire] = useMisfire();
  const told = useRef(new Set<string>());
  const shown: PodiumEdit[] = done ? ['strike', ...proof.podium.confession.slots.map(id => `insert:${id}` as const), 'swap'] : edits;

  const playing = status === 'ready';
  const ink=useDirection('proof', playing&&!done&&!script&&!paused&&!board&&!tool,edits.length?1:0);
  const hidden=ink.cuts.includes('prove'), blank=ink.cuts.includes('solution');
  const ready = done || (!hidden&&!blank&&podiumReady(chapter1, progress));
  const [stamp,imprint]=useState(false);
  const live = useRef({ fewer:false, frozen: true, armed: false, strikable: false, open: done, reduced });
  live.current = {
    frozen: !playing || paused || !focused || !!script || board || !!tool,
    fewer:ink.cuts.includes('everyone'),
    armed: !hidden && !done && attacksArmed(chapter1, progress), strikable: ink.cuts.length<2 && !done && ready && edits.length === 0, open: done, reduced,
  };

  function play(key: string | null, lines: Line[]) {
    if (key) { if (told.current.has(key)) return; told.current.add(key); }
    setScript(lines); setAt(0);
  }
  function strike() { setEdits(e => podiumNext(e, 'strike', canName)); }

  useEffect(() => {
    let disposed = false, game: Phaser.Game | undefined;
    const host = stage.current!;
    const fail = () => { if (!disposed) setStatus('failed'); };
    void Promise.all([import('phaser'), import('./ProofScene')]).then(([{ default: Phaser }, { ProofScene }]) => {
      if (disposed) return;
      const scene = new ProofScene({
        pan: x => host.parentElement?.style.setProperty('--pan', (-x / 12.8).toFixed(3) + '%'),
        paused: () => live.current.frozen || document.hidden || document.activeElement !== host,
        reduced: () => live.current.reduced,
        ready: () => { if (!disposed) setStatus(s => s === 'loading' ? 'ready' : s); },
        failed: fail,
        nearby: place => { if (!disposed) setNear(place); },
        fewer: () => live.current.fewer,
        armed: () => live.current.armed,
        strikable: () => live.current.strikable,
        strike: () => { if (!disposed) strike(); },
        attacked: () => { if (!disposed && !told.current.has('attack')) { told.current.add('attack'); setWhisper(proof.narration.attack[0]); } },
        gateOpen: () => live.current.open,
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
    return () => { disposed = true; window.removeEventListener('blur', suspend); game?.destroy(true); host.replaceChildren(); };
    // The scene reads everything else through `live`; it is built once per visit.
  }, []);

  useEffect(() => {
    if (!playing) return;
    stage.current?.focus();
    if (!done) play('enter', say(proof.narration.enter));
  }, [playing]);
  useEffect(() => {
    if (!whisper) return;
    const t = setTimeout(() => setWhisper(null), 3600);
    return () => clearTimeout(t);
  }, [whisper]);

  function advance() {
    stage.current?.focus();
    if (!script) return;
    if (at + 1 < script.length) setAt(at + 1);
    else setScript(null);
  }
  const evidenceName = (id: string, name: string) => id === 'book' && knowsBook ? fragmentWord('book').word : name;

  function interact() {
    if (script) { advance(); return; }
    if (paused || !near) return;
    if (near === 'back') leave();
    else if (near === 'sheet') {
      const lines: Line[] = proof.sheet.lines.map(l => ({ speaker: proof.speakers[l.speaker], text: l.text }));
      play(null, told.current.has('memory') ? lines : [...lines, ...say(proof.narration.memory)]);
      told.current.add('memory');
    }
    else if (near === 'board' && !hidden) setBoard(true);
    else if (!hidden && near.startsWith('evidence:')) {
      const e = proof.evidence.find(x => `evidence:${x.id}` === near)!;
      const fresh = !p.evidence.includes(e.id);
      if (fresh && !done) examine(e.id);
      const lines: Line[] = [{ speaker: evidenceName(e.id, e.name), text: e.text, tag: e.label }];
      if (e.fragment && !heard(chapter1, progress).some(f => f.id === e.fragment)) lines.push({ speaker: '', text: proof.nameless[0] });
      if (fresh && !done && p.evidence.length + 1 === proof.evidence.length && !told.current.has('testimonies')) {
        told.current.add('testimonies');
        lines.push(...say(proof.narration.testimonies));
      }
      play(null, lines);
    }
    else if (near === 'gate') {
      if (done) enter();
      else if(!canName)play(null, [{ speaker: '', text: proof.nameless[1] }]);
    }
  }

  /** True when the key did something here; Q, W, F and C that did nothing misfire instead. */
  function podiumKey(code: string) {
    if (code === 'KeyR') {
      if (done || near !== 'podium' || !edits.length) return false;
      setEdits(podiumUndo); return true;
    }
    if (done || near !== 'podium' || !ready) return false;
    if (code === 'KeyW' && edits.includes('strike') && !proof.podium.confession.slots.every(s => edits.includes(`insert:${s}`))) {
      if (!canName) {
        play(told.current.has('nameless') ? null : 'nameless', [...proof.nameless.map(text => ({ speaker: '', text })),
          ...(told.current.has('nameless') ? [] : say(proof.narration.nameless))]);
        told.current.add('nameless');
      } else setTool('W');
      return true;
    }
    if (code === 'KeyF') {
      const next = podiumNext(edits, 'swap', canName);
      if (next === edits) return false;
      setTool('F');
      return true;
    }
    if (code === 'KeyC' && podiumDone(edits)) { setTool('C'); return true; }
    return false;
  }
  function closeSwap() {
    setTool(null);
    stage.current?.focus();
  }
  function swap() {
    if (tool !== 'F' || near !== 'podium' || done) return;
    closeSwap();
    setEdits(podiumNext(edits, 'swap', canName));
    play('swap', say(proof.narration.swap));
  }
  function insert(id: string) {
    const next = podiumNext(edits, `insert:${id}`, canName);
    if (next === edits) { setMiss(true); setTimeout(() => setMiss(false), 400); return; }
    setEdits(next);
    if (proof.podium.confession.slots.every(s => next.includes(`insert:${s}`))) { setTool(null); stage.current?.focus(); }
  }
  function confirm() {
    if (tool !== 'C' || !podiumDone(edits) || done) return;
    setTool(null);
    stage.current?.focus();
    engrave();imprint(true);
    play(null, say(proof.narration.engrave));
  }

  const offered = heard(chapter1, progress);
  const available = {
    Q: near === 'podium' && ready && !done && edits.length === 0,
    W: near === 'podium' && !done && edits.includes('strike') && canName && !podiumDone(edits)
      && !proof.podium.confession.slots.every(s => edits.includes(`insert:${s}`)),
    F: near === 'podium' && !done && proof.podium.confession.slots.every(s => edits.includes(`insert:${s}`)) && !edits.includes('swap'),
    C: near === 'podium' && !done && podiumDone(edits),
  };
  return <section className="archive proof-hall" onKeyDownCapture={ink.key} aria-label={chapter1.library.title} data-reduced={reduced}>
    <div className="archive-stage">
      <div className="archive-world" ref={stage} tabIndex={0} aria-label="증명의 강의실. 방향키로 이동, Space로 점프, E로 조사"
        onPointerDown={() => stage.current?.focus()} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={e => {
          if (e.repeat || !playing || board) return;
          if (tool) {
            e.preventDefault();
            if (e.key === 'Escape') { setTool(null); stage.current?.focus(); }
            else if (tool === 'W' && /^[1-9]$/.test(e.key)) { const f = offered[Number(e.key) - 1]; if (f) insert(f.id); }
            else if (tool === 'C' && e.key === 'Enter') confirm();
            return;
          }
          if (script) { if (['e', 'E', 'Enter', ' '].includes(e.key)) { e.preventDefault(); advance(); } return; }
          if (e.key === 'Escape') { setPaused(!paused); return; }
          if (paused) return;
          if (e.currentTarget.classList.contains('denying')) {
            if (e.key === 'Enter' && live.current.strikable && near === 'podium') { e.preventDefault(); strike(); }
            return;
          }
          if(e.code==='KeyR'&&ink.cuts.length){ink.undo();return;}
          if(e.code==='KeyQ'&&ink.active)return;
          if (podiumKey(e.code)) { e.preventDefault(); return; }
          const power = powerKey(e.code);
          if (power && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); fire(power); return; }
          if (['e', 'E', 'Enter'].includes(e.key)) { e.preventDefault(); interact(); }
        }} />
      <Direction ink={ink}/>
      {stamp&&<Imprint text={proof.podium.seal}/>}
      <div className="archive-heading"><small>{chapter1.library.title}</small><h2>{proof.title}</h2></div>
      <button className="archive-return" onClick={leave}>고해실로 돌아가기</button>
      {playing && <div className="passage proof-layer" data-tool={tool}>
        <div className="passage-pages">
          <Plate x={proof.sheet.x} y={290} name={proof.sheet.name} near={near === 'sheet'} />
          {!hidden && <Plate x={proof.board.x} y={150} name={proof.board.name} near={near === 'board'}
            note={`${p.links.length || (done ? proof.board.sources.length : 0)} / ${proof.board.sources.length}`} />}
          {!hidden && proof.evidence.map(e => <Plate key={e.id} x={e.x} y={e.id === 'ink' ? 366 : e.id === 'book' ? 355 : 395} name={evidenceName(e.id, e.name)} place={e.place}
            near={near === `evidence:${e.id}`} seen={done || p.evidence.includes(e.id)} />)}
          <Podium thread={tool === 'F' ? <SwapThread words={proof.podium.swap.from.split(' ')} commit={swap} cancel={closeSwap} /> : null} edits={shown} ready={ready} near={near === 'podium'} miss={miss} />
          <Plate x={proof.gate.x} y={250} name={done ? recital.title : proof.gate.name} near={near === 'gate'} />
        </div>
        {!script && !board && <aside className="power-seals" aria-label="권능">
          {(['Q', 'W', 'F', 'C'] as const).map((key, i) => {
            const [name, path] = powers[[1, 0, 2, 3][i]];
            return <span key={key} className={available[key] ? 'available' : ''}><svg viewBox="0 0 24 24" aria-hidden><path d={path} /></svg>{key} · {name}</span>;
          })}
        </aside>}
        {tool === 'W' && <div className="proof-fragments" role="listbox" aria-label="고해의 파편">
          <small>고해의 파편</small>
          {offered.map((f, i) => <button key={f.id} disabled={shown.includes(`insert:${f.id}`)} onClick={() => insert(f.id)}>{i + 1}　{f.label ?? f.word}</button>)}
        </div>}
        {tool === 'C' && <div className="seal-preview" role="dialog" aria-label="각인 확인">
          <p>{proof.podium.seal}</p>

          <div><button onClick={() => { setTool(null); stage.current?.focus(); }}>취소 · Esc</button><button autoFocus onClick={confirm}>각인 · Enter</button></div>
        </div>}
      </div>}
      {playing && board && <ProofBoard blank={blank} assisted={ink.cuts.includes('direct') && knowsBook} progress={progress} link={link} close={() => { setBoard(false); stage.current?.focus(); }} />}
      {playing && (paused ? <button className="archive-resume" onClick={() => { setPaused(false); stage.current?.focus(); }}>탐색 계속하기</button>
        : script ? <button className="archive-narrator proof-line" onClick={advance} aria-live="polite">
          {script[at].speaker && <b>{script[at].speaker}</b>} {script[at].tag && <i>{script[at].tag}</i>} {script[at].text} <small>E　◇</small>
        </button>
        : !board && (!tool || tool === 'F') && <>
          {(near === 'back' || (near === 'gate' && done)) && <button className={'archive-action ' + (near === 'back' ? 'back' : 'gate')} onClick={interact}>
            <kbd>E</kbd> {near === 'back' ? '고해실로 돌아가기' : recital.title + ' 진입'}</button>}

        </>)}
      {playing && !script && misfire}
      {whisper && !script && <p className="proof-whisper" aria-live="polite"><b>{proof.speakers.narrator}</b> {whisper}</p>}
      {status === 'failed' ? <p className="archive-resume" role="alert">서고를 불러오지 못했습니다. 새로고침하거나 고해실로 돌아가세요.</p>
        : !playing && <p className="archive-resume">서고를 펼치는 중…</p>}
    </div>
  </section>;
}

function Plate({ x, y, name, place, near, seen, note }: { x: number; y: number; name: string; place?: string; near: boolean; seen?: boolean; note?: string }) {
  return <div className="proof-plate" data-near={near} data-seen={!!seen} style={{ left: x / 12.8 + '%', top: y / 7.2 + '%' }}>
    {place && <small>{place}</small>}
    <span>{seen && '✦ '}{name}{note && <em>{note}</em>}</span>
    {near && <kbd>E</kbd>}
  </div>;
}

/** The podium sentence. Line one sits on podiumInk, the rectangles the pen must cross. */
function Podium({ edits, ready, near, miss, thread }: { thread: React.ReactNode; edits: PodiumEdit[]; ready: boolean; near: boolean; miss: boolean }) {
  const struck = edits.includes('strike');
  const both = proof.podium.confession.slots.every(s => edits.includes(`insert:${s}`));
  const swapped = edits.includes('swap');
  const first = podiumInk[0], last = podiumInk[podiumInk.length - 1];
  return <div className="proof-podium" data-ready={ready} data-near={near} data-miss={miss}>
    <span className="podium-before" style={{ right: (1280 - first.x + 10) / 12.8 + '%', top: first.y / 7.2 + '%' }}>{proof.podium.before}</span>
    {podiumInk.map(w => <span key={w.id} className="podium-word" data-struck={struck}
      style={{ left: w.x / 12.8 + '%', width: w.w / 12.8 + '%', top: w.y / 7.2 + '%' }}>{struck ? <s>{w.text}</s> : w.text}</span>)}
    <span className="podium-after" style={{ left: (last.x + last.w + 4) / 12.8 + '%', top: first.y / 7.2 + '%' }}>{proof.podium.after}</span>
    {struck && <div className="podium-lines" style={{ left: proof.podium.x / 12.8 + '%', top: (first.y + 40) / 7.2 + '%' }}>
      <p className="podium-confession" data-done={both}>{confession(edits)}</p>
      {both && (thread ?? <p className="podium-swap" data-swapped={swapped}>{swapped ? proof.podium.swap.to : proof.podium.swap.from}</p>)}
      {both && <svg className="podium-strings" viewBox="0 0 200 60" data-swapped={swapped} aria-hidden>
        <text x="20" y="54">테오도르</text><text x="150" y="54">책</text>
        {[0, 1, 2].map(i => swapped
          ? <line key={i} x1={150 + i * 6} y1="4" x2={30 + i * 14} y2="38" />
          : <line key={i} x1={30 + i * 6} y1="4" x2={146 + i * 8} y2="38" />)}
      </svg>}
    </div>}
  </div>;
}
