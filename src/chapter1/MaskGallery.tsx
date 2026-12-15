import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { chapter1 as c, type Mask } from './content';
import type { Chapter1Store } from './store';
import './gallery.css';

const g = c.gallery;
const scholar = c.scenario.characters.find(n => n.id === c.characterId)!.name;
const ending = (mask: Mask) => c.finale.endings.find(e => e.id === mask.id)!;
type Scene = 'intro' | 'walk' | 'voice' | 'memory' | 'mirror' | 'strike' | 'reply' | 'exit' | 'closing';

function useWalk(active: boolean) {
  const [x, setX] = useState(42);
  const [facing, setFacing] = useState(1);
  useEffect(() => {
    if (!active) return;
    let frame = 0, direction = 0, last = 0;
    function step(now: number) {
      if (document.querySelector('dialog[open]')) return stop();
      const dx = Math.min(50, now - last) * direction * .026;
      last = now;
      setX(old => Math.min(95, Math.max(6, old + dx)));
      frame = requestAnimationFrame(step);
    }
    function stop() { cancelAnimationFrame(frame); direction = 0; }
    function key(e: KeyboardEvent) {
      const dir = ['ArrowLeft','KeyA'].includes(e.code) ? -1 : ['ArrowRight','KeyD'].includes(e.code) ? 1 : 0;
      if (document.querySelector('dialog[open]') || !dir || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (e.type === 'keyup') { if (dir === direction) stop(); return; }
      if (e.repeat) return;
      stop();
      direction = dir;
      setFacing(dir);
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', stop);
    return () => {
      stop();
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', stop);
    };
  }, [active]);
  return { x, facing, setX };
}

export function MaskGallery({ game, reduced }: { game: Chapter1Store; reduced: boolean }) {
  const f = game.progress!.finale!;
  const seen = (m: Mask) => f.seenEndingIds.includes(m.id);
  const masks = g.masks.filter(m => !m.hidden || seen(m));
  const slots = masks.length === 4 ? [22,36,64,78] : [24,37,70];
  const [scene, setScene] = useState<Scene>('intro');
  const [index, setIndex] = useState(0);
  const [picked, pick] = useState<Mask>();
  const [worn, wear] = useState<Mask>();
  const walking = scene === 'walk';
  const { x, facing, setX } = useWalk(walking);
  const near = masks.find((_, i) => Math.abs(slots[i] - x) <= 4.8);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const suppressed = useRef(false);
  const mirror = ['mirror','strike','reply'].includes(scene);
  const memory = worn && scene === 'memory' ? ending(worn).lines[index] : undefined;
  const words = scene === 'intro' ? g.intro : scene === 'reply' ? g.mirror.reply : scene === 'voice' ? worn!.lines : undefined;
  const subject = x < 15 ? '거울 들여다보기' : x > 86 ? '무대 밖으로' : near
    ? seen(near) ? ending(near).title + ' 가면 들기' : '아직 보지 못한 결말'
    : worn ? '기억 다시 보기' : '가면에 다가가세요';

  function show(next: Scene) { setIndex(0); setScene(next); pick(undefined); }
  function put(mask: Mask) { wear(mask); show('voice'); }
  function act() {
    if (picked) put(picked);
    else if (x < 15) show('mirror');
    else if (x > 86) show('exit');
    else if (near) { if (seen(near)) pick(near); }
    else if (worn) show('memory');
  }

  useEffect(() => {
    const el = stage.current!;
    // Keep keyboard focus on the stage while walking. Nearby actions can become disabled.
    (el.querySelector<HTMLElement>('[data-primary]:enabled') ?? el).focus({ preventScroll: true });
    if (scene !== 'strike' && scene !== 'closing') return;
    const timer = window.setTimeout(() => {
      if (scene === 'strike') setScene('reply');
      else game.changeStage('afterword');
    }, reduced ? 400 : 1450);
    return () => window.clearTimeout(timer);
  }, [scene, game.changeStage, reduced, picked]);

  // Pointer capture keeps a loose paper piece attached even outside its original hit area.
  function piece(action: () => void, target: string, click = action) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        suppressed.current = false;
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const d = drag.current;
        if (!d || d.id !== e.pointerId || Math.hypot(e.clientX-d.x,e.clientY-d.y) < 5) return;
        suppressed.current = true;
        const r = stage.current!.getBoundingClientRect();
        const el = ghost.current!;
        const image = e.currentTarget.querySelector('img');
        el.style.display = 'block';
        el.style.left = (e.clientX - r.left) + 'px';
        el.style.top = (e.clientY - r.top) + 'px';
        el.style.backgroundImage = image ? 'url("' + image.src + '")' : '';
      },
      onLostPointerCapture() { drag.current = null; if (ghost.current) ghost.current.style.display = 'none'; },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        if (drag.current?.id === e.pointerId && suppressed.current && document.elementFromPoint(e.clientX,e.clientY)?.closest(target)) action();
      },
      onClick(e: React.MouseEvent) { if (!e.detail || !suppressed.current) click(); },
    };
  }

  return <section className="mask-hall" data-reduced={reduced}>
    <div ref={stage} className="mh-stage" tabIndex={-1} aria-label={g.title} data-mode={worn?.id}
      onKeyDown={e => {
        if (e.repeat && ['Enter',' ','e','E'].includes(e.key)) { e.preventDefault(); return; }
        if (e.key === 'Escape' && scene !== 'closing' && scene !== 'strike') show('walk');
        if (walking && (e.code === 'KeyE' || (e.target === stage.current && ['Enter',' '].includes(e.key)))) {
          e.preventDefault(); act();
        }
      }}>
      <div className="mh-world" inert={!walking} style={{ transform: 'translateX(-' + Math.min(11.5, Math.max(0,x-44.25)) + '%)', backgroundImage: 'url(' + g.background + ')' }}>
        {worn && <img key={worn.id} className="mh-echo" src={ending(worn).image} alt="" />}
        {worn?.id === 'faith' && <div className="mh-stamp">{c.library.stamp}</div>}
        {worn?.id === 'seeker' && <img className="mh-script" src={worn.gift} alt="" />}
        {worn?.id === 'longing' && <svg className="mh-thread" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={`M${50+(x-50)*.06} 56 Q${(x+50)/2} 88 ${x} 71`} fill="none" stroke="#ed4355" strokeWidth=".24" />
        </svg>}
        <button className="mh-mirror" aria-label="거울 들여다보기" onClick={() => { setX(9); show('mirror'); }}>
          {x < 15 && <><img src={c.library.puppet} alt="" /><img src={g.masks.find(m => m.id === f.endingId)!.image} alt="" /></>}
        </button>
        {masks.map((m,i) => <button key={m.id} className="mh-mask" style={{ left: slots[i]+'%' }}
          data-near={near === m || picked === m} disabled={!seen(m)} aria-pressed={picked === m}
          {...piece(() => put(m), '.mh-actor', () => pick(picked === m ? undefined : m))}>
          {seen(m) ? <img src={m.image} alt="" /> : <i />}
          <span>{seen(m) ? ending(m).title : '···'}</span>
        </button>)}
        <button className="mh-actor" aria-label={picked ? '가면 씌우기' : scholar} aria-disabled={!picked && !worn}
          onClick={() => { if (picked) put(picked); else if (worn) show('memory'); }}
          style={{ left: worn?.id === 'companion' ? '56%' : worn?.id === 'longing' ? 50+(x-50)*.06+'%' : '50%' }}>
          <i /><img className="mh-body" src={g.puppet} alt="" />
          {worn?.id === 'faith' && <img className="mh-knee" src={g.puppet} alt="" />}
          {worn && <img key={worn.id} className="mh-face" src={worn.image} alt="" />}
        </button>
        <img className="mh-player" src={c.library.puppet} alt="" style={{ left:x+'%', scale:facing+' 1' }} />
        <button className="mh-door" aria-label="무대 밖으로" onClick={() => { setX(92); show('exit'); }} />
      </div>
      {walking && <>
        <div className="mh-head"><button onClick={() => game.changeStage('finale')}>‹ 결말로</button>
          <strong>{g.title}</strong>{worn ? <button onClick={() => show('memory')}>{ending(worn).title} · 기억 다시 보기</button> : <span>{scholar}</span>}
        </div>
        <div className="mh-nav">
          <button onClick={() => { setX(9); show('mirror'); }}>← 거울</button>
          <div><button onClick={act} disabled={!picked && (near ? !seen(near) : !worn && x>=15 && x<=86)}>
            E　{picked ? ending(picked).title + ' 가면 씌우기' : subject}</button>
            <small>← → 이동　·　가면을 인형에 끌거나 선택 후 씌우세요　·　Esc 취소</small></div>
          <button onClick={() => { setX(92); show('exit'); }}>무대 밖으로 →</button>
        </div>
      </>}
      {memory && <img className="mh-memory" src={ending(worn!).image} alt="" />}
      {(words || memory) && <button data-primary className="mh-line" aria-live="polite" onClick={() => {
        if (index+1 < (words ?? ending(worn!).lines).length) setIndex(index+1);
        else show('walk');
      }}><b>{memory ? memory.speaker === c.characterId ? scholar : '이야기' : '나레이터'}</b>
        {memory?.text ?? words?.[index]}　◇</button>}
      {mirror && <div className="mh-verse" data-struck={scene === 'strike'}>
        {g.mirror.before} <button data-primary disabled={scene !== 'mirror'} onClick={() => show('strike')}>{g.mirror.target}</button> {g.mirror.after}
        {scene === 'mirror' && <small><button className="mh-pen" {...piece(() => show('strike'), '.mh-verse > button')}>━━</button> 취소선을 단어에 끌거나 단어를 선택하세요　<button onClick={() => show('walk')}>돌아가기</button></small>}
      </div>}
      {scene === 'strike' && <img className="mh-hand" src={g.hand} alt="" />}
      {scene === 'exit' && <div className="mh-exit"><p>{g.exit}</p>
        <button data-primary onClick={() => show('closing')}>무대 밖으로 나간다</button>
        <button onClick={() => show('walk')}>조금 더 머무른다</button>
      </div>}
      {scene === 'closing' && <img className="mh-close" src="/assets/prologue/theatre-v2/house-curtain.webp" alt="" />}
      <div ref={ghost} className="mh-ghost" data-line={mirror} />
    </div>
  </section>;
}
