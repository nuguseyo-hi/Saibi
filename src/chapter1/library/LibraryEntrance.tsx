import { useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { stageInput } from '../../prologue/stageInput';
import { chapter1 } from '../content';
import type { Landmark } from './LibraryScene';
import './library.css';
import { BorrowedStairs } from './BorrowedStairs';
import { stairs } from './stairs';

const art = chapter1.library;

export function LibraryEntrance({ reduced, leave }: { reduced: boolean; leave: () => void }) {
  const [upstairs, enter] = useState(false);
  return <Room key={String(upstairs)} upstairs={upstairs} enter={() => enter(true)} reduced={reduced} leave={leave} />;
}

function Room({ upstairs, enter, reduced, leave }: {
  upstairs: boolean; enter: () => void; reduced: boolean; leave: () => void;
}) {
  const [count, setCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const narration = upstairs ? stairs.narration : art.narration;
  const steps = upstairs ? count : null;
  const stage = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [opening, setOpening] = useState(!reduced && !upstairs);
  const [near, setNear] = useState<Landmark>(null);
  const [line, setLine] = useState<number | null>(null);
  const [blank, setBlank] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const intro = opening && !reduced;
  const playing = status === 'ready' && !intro;
  const live = useRef({ reduced, steps, frozen: true });
  live.current = { reduced, steps, frozen: finished || !playing || paused || !focused || line !== null };

  useEffect(() => {
    let disposed = false, game: Phaser.Game | undefined;
    const host = stage.current!;
    const fail = () => { if (!disposed) setStatus('failed'); };
    void Promise.all([import('phaser'), import('./LibraryScene')]).then(([{ default: Phaser }, { LibraryScene }]) => {
      if (disposed) return;
      const scene = new LibraryScene({
        steps: () => live.current.steps,
        paused: () => live.current.frozen || document.hidden || document.activeElement !== host,
        reduced: () => live.current.reduced,
        ready: () => { if (!disposed) setStatus(s => s === 'loading' ? 'ready' : s); },
        failed: fail,
        nearby: place => {
          if (disposed) return;
          setNear(place);
          if (upstairs && place === 'gate') { setFinished(true); setLine(0); }
        },
      });
      game = new Phaser.Game({
        type: Phaser.CANVAS, parent: host, input: stageInput(host), width: 1280, height: 720,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
        audio: { noAudio: true }, scene: [scene],
      });
    }).catch(fail);
    const suspend = () => setPaused(true);
    window.addEventListener('blur', suspend);
    return () => {
      disposed = true;
      window.removeEventListener('blur', suspend);
      game?.destroy(true);
      host.replaceChildren();
    };
  }, [upstairs]);

  useEffect(() => {
    if (reduced) setOpening(false);
    if (status !== 'ready') return;
    if (!intro) { stage.current?.focus(); return; }
    const timer = setTimeout(() => setOpening(false), 3300);
    return () => clearTimeout(timer);
  }, [intro, reduced, status]);

  function interact() {
    stage.current?.focus();
    if (line !== null) setLine(line + 1 < narration.length ? line + 1 : null);
    else if (near === 'book') { setBlank(true); setLine(0); }
    else if (near === 'gate' && !upstairs) enter();
    else if (near === 'back' || near === 'gate') leave();
  }
  const resume = () => { setPaused(false); stage.current?.focus(); };
  return <section className="archive" aria-label={art.title}>
    <div className="archive-stage">
      <div className="archive-world" ref={stage} tabIndex={0} aria-label="서고 탐색. 방향키로 이동, Space로 점프, E로 조사"
        onPointerDown={() => stage.current?.focus()} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onKeyDown={e => {
          if (e.repeat || !playing) return;
          if (e.key === 'Escape') { setPaused(!paused); return; }
          if (!paused && ['e','E','Enter'].includes(e.key)) { e.preventDefault(); interact(); }
        }} />
      <div className="archive-heading"><small>{art.title}</small><h2>{upstairs ? art.next : art.entrance}</h2></div>
      <button className="archive-return" onClick={leave}>고해실로 돌아가기</button>
      {playing && <>
        {upstairs && <BorrowedStairs count={count} reduced={reduced} disabled={paused} finished={finished}
          advance={() => { setCount(count + 1); stage.current?.focus(); }} />}
        {!upstairs && !blank && <div className="archive-stamps" aria-hidden="true">
          <span>{art.stamp}</span><span>{art.stamp}</span>
        </div>}
        {paused ? <button className="archive-resume" onClick={resume}>탐색 계속하기</button>
          : line !== null ? <button className="archive-narrator" onClick={interact} aria-live="polite">
            <b>나레이터</b> {narration[line]} <small>E　◇</small>
          </button> : <>
            {near && <button className={'archive-action ' + near} onClick={interact}>
              {near === 'gate' && upstairs && <small>{stairs.next} · 다음 구역 준비 중</small>}
              <kbd>E</kbd> {near === 'book' ? '책 조사하기' : near === 'gate' && !upstairs ? art.next + ' 진입' : '고해실로 돌아가기'}
            </button>}
            <div className="archive-help">{upstairs && count < stairs.steps.length
              ? '책의 답을 빈칸으로 드래그하거나 차례로 클릭　·　← → 이동　·　Esc 일시정지'
              : upstairs && !finished ? '→　계단을 올라 빛나는 문으로' : focused ? 'A D  /  ← →　이동　　 Space　점프　　 E　조사　　 Esc　일시정지' : '화면을 클릭하거나 Tab 키로 탐색을 재개하세요'}</div>
          </>}
      </>}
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
