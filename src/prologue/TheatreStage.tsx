import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './theatre.css';
import { theatreCue } from './theatre';
import {
  STAGE, FLOOR_Y, SUN_SIZE, channelNames, cueDuration, cueOrder, crossbarMatrix, drawOrder, finalPose, handMatrix, landscapeBox, landscapeLayers,
  partMatrix, partRect, poseAt, puppetJoints, sinkDepth, startPose, strings, sunCentre, tassels,
} from './theatreMotion';
import type { Cue, Matrix, Pose } from './theatreMotion';

/** Visual-only staging. Never reads or changes story, input or persistence state. */
const ASSET = '/assets/prologue/theatre-v2/';
const preload = ['backcloth', 'proscenium', 'house-curtain', 'sun', 'crossbar', 'hand-l', 'hand-r', 'tassel-l', 'tassel-r',
  ...landscapeLayers.map(l => l.id), ...drawOrder.map(id => `puppet-${id}`)];
const CURTAIN_TRAVEL = 760;

const css = (m: Matrix) => `matrix(${m.map(v => +v.toFixed(4)).join(',')})`;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** DEV only: ?theatreCue=prayer&theatreT=1200 freezes the staging for inspection. */
function debugOverride(): { cue?: Cue; t?: number; pose?: Partial<Pose> } {
  if (!import.meta.env.DEV) return {};
  const q = new URLSearchParams(window.location.search);
  const cue = q.get('theatreCue') as Cue | null, t = q.get('theatreT'), pose = q.get('theatrePose');
  return { cue: cue ?? undefined, t: t === null ? undefined : Number(t), pose: pose ? JSON.parse(pose) as Partial<Pose> : undefined };
}

/** Cues that do not follow the previous one in the story chain ease out of the last pose. */
const BLEND_MS = 500;
const blend = (from: Pose, to: Pose, k: number) => {
  const out = { ...to };
  for (const c of channelNames) out[c] = from[c] + (to[c] - from[c]) * k;
  return out;
};

export function TheatreStage({ nodeId, opening = false, reduced = false, settle = false }: { nodeId: string; opening?: boolean; reduced?: boolean; settle?: boolean }) {
  const debug = useRef(debugOverride()).current;
  const cue = debug.cue ?? theatreCue(nodeId);
  const host = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null);
  const el = useRef<Record<string, HTMLElement | SVGElement | null>>({});
  const ref = (key: string) => (node: HTMLElement | SVGElement | null) => { el.current[key] = node; };
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(0);
  // The opening only plays on a fresh performance; a restored line shows its settled pose.
  const [firstCue] = useState(cue);
  const [playFirst] = useState(opening && cue === 'creation' && !reduced);
  const cueChanged = useRef(false), lastPose = useRef<Pose | null>(null), lastCue = useRef<Cue | null>(null);
  if (cue !== firstCue) cueChanged.current = true;
  const animate = !reduced && (cueChanged.current ? true : playFirst);

  useLayoutEffect(() => {
    const h = host.current!, b = box.current!;
    el.current.story = h.closest('.pro-story') as HTMLElement | null;
    const fit = () => { b.style.transform = `scale(${h.clientWidth / STAGE.width})`; };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(h);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all(preload.map(name => new Promise<void>(resolve => {
      const image = new Image(); image.onload = () => resolve(); image.onerror = () => resolve();
      image.src = `${ASSET}${name}.webp`;
    }))).then(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => { if (reduced && cueChanged.current) setFlash(f => f + 1); }, [cue, reduced]);

  useEffect(() => {
    const draw = (p: Pose) => { lastPose.current = p; render(el.current, p); };
    const previous = lastCue.current, from = lastPose.current;
    lastCue.current = cue;
    if (debug.t !== undefined) { draw({ ...poseAt(cue, debug.t), ...debug.pose }); return; }
    // A finished rewrite (or a skipped one) shows the settled tableau at once.
    if (!animate || settle) { draw(finalPose(cue)); return; }
    if (!ready) { draw(startPose(cue)); return; }
    const offChain = previous !== null && previous !== cue && cueOrder.indexOf(cue) !== cueOrder.indexOf(previous) + 1 && from !== null;
    const duration = Math.max(cueDuration(cue), offChain ? BLEND_MS : 0);
    let frame = 0, start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = now - start, pose = t >= duration ? finalPose(cue) : poseAt(cue, t);
      draw(offChain && t < BLEND_MS ? blend(from!, pose, Math.sin((t / BLEND_MS) * Math.PI / 2)) : pose);
      if (t < duration) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Leaving the line early settles the motion before the next cue starts from it.
    return () => cancelAnimationFrame(frame);
  }, [cue, ready, animate, settle, debug.t]);

  const land = landscapeLayers.map(l => ({ ...l, box: landscapeBox(l.id) }));
  return <div ref={host} className={`paper-theatre cue-${cue} ${reduced ? 'stage-reduced' : ''}`} data-cue={cue} data-ready={ready} role="img"
    aria-label="흰 손이 금박 태양을 무대에 붙이고 종이 세계를 세운다. 조종대에 매달린 금발 인형이 웃다가, 해가 지자 웃는 얼굴로 눈물을 흘리며 무릎 꿇고 기도한다.">
    <div ref={box} className="theatre-box" style={{ width: STAGE.width, height: STAGE.height }}>
      <img className="theatre-backcloth" src={`${ASSET}backcloth.webp`} alt="" />
      <div ref={ref('darkCloth')} className="theatre-dark" />
      <div ref={ref('sunGlow')} className="theatre-sun-glow" />
      <div ref={ref('sun')} className="theatre-sun" style={{ width: SUN_SIZE, height: SUN_SIZE }}>
        <img src={`${ASSET}sun.webp`} alt="" /><i ref={ref('sunDent')} />
      </div>
      <div ref={ref('land')} className="theatre-landscape">
        {land.map(l => <img key={l.id} ref={ref(l.id)} className={`theatre-collage ${'fold' in l ? 'is-fold' : ''}`} src={`${ASSET}${l.id}.webp`} alt=""
          style={{ left: l.box.x, top: l.box.y, width: l.box.w, height: l.box.h }} />)}
      </div>
      <div ref={ref('night')} className="theatre-night" />
      <div ref={ref('puppetSpot')} className="theatre-puppet-spot" />
      <div ref={ref('puppet')} className="theatre-puppet">
        {drawOrder.map(id => {
          const [, , w, h] = partRect(id);
          if (id === 'head') return <div key={id} ref={ref(`part-${id}`)} className="puppet-piece puppet-head" style={{ width: w, height: h }}>
            <img src={`${ASSET}puppet-${id}.webp`} alt="" />
            <FaceParts register={ref} />
          </div>;
          return <img key={id} ref={ref(`part-${id}`)} className="puppet-piece" src={`${ASSET}puppet-${id}.webp`} alt="" style={{ width: w, height: h }} />;
        })}
      </div>
      <div ref={ref('floor')} className="theatre-floor" style={{ top: FLOOR_Y }}><i ref={ref('floorWarm')} /><b ref={ref('floorNight')} /></div>
      <div className="theatre-house">
        <img ref={ref('curtainL')} className="theatre-house-curtain left" src={`${ASSET}house-curtain.webp`} alt="" />
        <img ref={ref('curtainR')} className="theatre-house-curtain right" src={`${ASSET}house-curtain.webp`} alt="" />
        <div ref={ref('footlight')} className="theatre-footlight" />
      </div>
      <img ref={ref('proscenium')} className="theatre-proscenium" src={`${ASSET}proscenium.webp`} alt="" />
      {(['l', 'r'] as const).map(side => {
        const t = tassels[side], [x0, y0, x1, y1] = t.box;
        return <img key={side} ref={ref(`tassel-${side}`)} className="theatre-tassel" src={`${ASSET}tassel-${side}.webp`} alt=""
          style={{ left: x0, top: y0, width: x1 - x0, height: y1 - y0, transformOrigin: `${t.pivot[0] - x0}px ${t.pivot[1] - y0}px` }} />;
      })}
      <svg ref={ref('strings')} className="theatre-strings" viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} width={STAGE.width} height={STAGE.height} aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map(i => <path key={i} ref={ref(`string-${i}`)} />)}
      </svg>
      <img ref={ref('crossbar')} className="theatre-hand-piece" src={`${ASSET}crossbar.webp`} alt="" />
      <img ref={ref('hand-l')} className="theatre-hand-piece" src={`${ASSET}hand-l.webp`} alt="" />
      <img ref={ref('hand-r')} className="theatre-hand-piece" src={`${ASSET}hand-r.webp`} alt="" />
      <div ref={ref('inkBlot')} className="theatre-ink-blot" />
      <div ref={ref('flash')} className="theatre-flash" />
      {flash > 0 && <div key={flash} className="theatre-cut" />}
      <svg className="theatre-filters" width="0" height="0" aria-hidden="true">
        <filter id="theatre-tear" x="-4%" y="0" width="108%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={ref('tearNoise')} type="fractalNoise" baseFrequency="0 0.0045" numOctaves="1" seed="1" result="noise" />
          <feComponentTransfer in="noise" result="strips">
            <feFuncR type="discrete" tableValues="0.5 0.15 0.82 0.4 0.62 0.28 0.9 0.5" />
            <feFuncG type="table" tableValues="0.5 0.5" />
          </feComponentTransfer>
          <feDisplacementMap ref={ref('tearMap')} in="SourceGraphic" in2="strips" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </div>
  </div>;
}

/** Paper expression pieces laid on the delivered head (head rig rectangle units). */
function FaceParts({ register }: { register: (key: string) => (node: HTMLElement | SVGElement | null) => void }) {
  return <svg className="puppet-face" viewBox="0 0 605.11 480" aria-hidden="true">
    <g ref={register('smile')} className="face-smile">
      <ellipse cx="257.7" cy="383.6" rx="21" ry="8.5" fill="#f8caa2" />
      <path d="M226 375 Q258 404 290 375 Q258 392 226 375Z" fill="#7a2c2a" stroke="#3b1712" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M236 381 Q258 395 280 381" fill="none" stroke="#e9a3a0" strokeWidth="2" strokeLinecap="round" opacity=".7" />
      <path d="M140 232 Q168 214 197 226" fill="none" stroke="#7b4a24" strokeWidth="6" strokeLinecap="round" />
      <path d="M266 196 Q292 180 318 192" fill="none" stroke="#7b4a24" strokeWidth="6" strokeLinecap="round" />
    </g>
    <path ref={register('tearL')} className="face-tear" d="M171 334 C159 354 158 366 171 369 C184 366 183 354 171 334Z" />
    <path ref={register('tearR')} className="face-tear" d="M300 309 C288 329 287 341 300 344 C313 341 312 329 300 309Z" />
  </svg>;
}

function setTransform(node: HTMLElement | SVGElement | null | undefined, value: string) { if (node) node.style.transform = value; }
function setOpacity(node: HTMLElement | SVGElement | null | undefined, value: number) { if (node) node.style.opacity = String(+value.toFixed(3)); }

function render(e: Record<string, HTMLElement | SVGElement | null>, p: Pose) {
  // house curtain
  const lift = p.curtainLift, open = p.curtain * CURTAIN_TRAVEL;
  setTransform(e.curtainL, `translate(${-open}px, ${lift}px)`);
  setTransform(e.curtainR, `translate(${open}px, ${lift}px) scaleX(-1)`);
  setOpacity(e.footlight, p.footlight);
  setTransform(e['tassel-l'], `rotate(${p.tasselL}deg)`);
  setTransform(e['tassel-r'], `rotate(${p.tasselR}deg)`);
  // light
  setOpacity(e.darkCloth, 0.86 * (1 - clamp01(p.backLight)));
  const landLight = 0.28 + 0.72 * clamp01(p.backLight);
  if (e.land) e.land.style.filter = `brightness(${landLight.toFixed(3)})`;
  setOpacity(e.night, p.night);
  if (e.proscenium) e.proscenium.style.filter = `brightness(${(0.7 + 0.3 * clamp01(Math.max(p.backLight, p.footlight * 0.35) / 0.6)).toFixed(3)})`;
  setOpacity(e.floorWarm, p.floorLight);
  setOpacity(e.floorNight, p.night);
  // sun
  const sun = sunCentre(p);
  setTransform(e.sun, `translate(${sun.x - SUN_SIZE / 2}px, ${sun.y - SUN_SIZE / 2}px) perspective(900px) rotateY(${p.sunLift}deg) rotate(${p.sunRot + p.sunTremble}deg) scale(${1 - 0.014 * p.sunPress})`);
  if (e.sun) e.sun.style.filter = `brightness(${(0.42 + 0.58 * clamp01(p.sunGlow)).toFixed(3)}) drop-shadow(${(p.sunShadow * 0.6).toFixed(1)}px ${p.sunShadow.toFixed(1)}px ${(4 + p.sunShadow * 0.35).toFixed(1)}px #0009)`;
  setOpacity(e.sunDent, p.sunPress * 0.55);
  setTransform(e.sunGlow, `translate(${sun.x}px, ${sun.y}px)`);
  setOpacity(e.sunGlow, p.sunGlow);
  // collage
  for (const l of landscapeLayers) {
    const node = e[l.id], rise = clamp01(p[l.rise]);
    if (!node) continue;
    node.style.visibility = rise > 0 ? 'visible' : 'hidden';
    const box = landscapeBox(l.id), depth = sinkDepth(box);
    const tilt = p[l.tilt];
    node.style.transform = 'fold' in l
      ? `translateY(${((1 - rise) * depth).toFixed(1)}px) perspective(1200px) rotateX(${tilt.toFixed(2)}deg)`
      : `translateY(${((1 - rise) * depth).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;
  }
  // marionette
  const joints = puppetJoints(p);
  setOpacity(e.puppet, p.puppet);
  if (e.puppet) e.puppet.style.filter = `brightness(${(0.66 + 0.34 * clamp01(p.puppetLight + (1 - p.night) * 0.35)).toFixed(3)}) drop-shadow(0 0 ${(1.4 * p.night).toFixed(2)}px #efe4cc)`;
  for (const id of drawOrder) setTransform(e[`part-${id}`], css(partMatrix(joints[id], id)));
  setOpacity(e.smile, p.smile >= 0.5 ? 1 : 0);
  for (const side of ['L', 'R'] as const) {
    const v = clamp01(p[`tear${side}`]);
    setOpacity(e[`tear${side}`], Math.min(1, v * 3) * 0.85);
    setTransform(e[`tear${side}`], `translateY(${(v * 44).toFixed(1)}px)`);
  }
  setTransform(e.puppetSpot, `translateX(${p.px}px)`);
  setOpacity(e.puppetSpot, p.puppetLight * p.puppet);
  // crossbar, strings and the white hands (outside the stage lighting)
  setTransform(e.crossbar, css(crossbarMatrix(p)));
  setTransform(e['hand-l'], css(handMatrix(p, 'l')));
  setTransform(e['hand-r'], css(handMatrix(p, 'r')));
  setOpacity(e.crossbar, Math.max(p.hlGrip, p.hrGrip));
  setOpacity(e.strings, p.puppet);
  setOpacity(e['hand-l'], p.hlVis);
  // refusal glitch: the whole story box (stage and dialogue) tears into shifted strips
  setOpacity(e.inkBlot, p.inkBlot);
  setTransform(e.inkBlot, `scale(${(0.6 + 0.5 * p.inkBlot).toFixed(3)})`);
  setOpacity(e.flash, p.flash * 0.35);
  const story = e.story as HTMLElement | null | undefined;
  if (story) {
    const strength = Math.max(0, p.tear);
    story.style.filter = strength > 0.01 ? 'url(#theatre-tear)' : '';
    e.tearMap?.setAttribute('scale', (strength * 0.045 * story.clientWidth).toFixed(1));
    e.tearNoise?.setAttribute('seed', String(Math.round(p.tearSeed)));
    story.style.setProperty('--chroma', p.chroma.toFixed(3));
  }
  strings(p, joints).forEach((s, i) => {
    e[`string-${i}`]?.setAttribute('d', `M${s.a.x.toFixed(1)} ${s.a.y.toFixed(1)} Q${s.c.x.toFixed(1)} ${s.c.y.toFixed(1)} ${s.b.x.toFixed(1)} ${s.b.y.toFixed(1)}`);
  });
}
