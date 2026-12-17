import { useLayoutEffect, useRef, type CSSProperties, type Ref } from 'react';
import { closingHouseCurtainAt, houseCurtainAt, HOUSE_CURTAIN_CLOSE_MS, HOUSE_CURTAIN_OPEN_MS, type HouseCurtainPose } from './theatreMotion';
import './houseCurtain.css';

export const HOUSE_CURTAIN_ART = '/assets/prologue/theatre-v2/house-curtain.webp';

function curtainStyle(pose: HouseCurtainPose) {
  return {
    '--curtain-open': String(pose.curtain),
    '--curtain-lift': pose.curtainLift / 960 * 100 + '%',
    '--curtain-footlight': String(pose.footlight),
  };
}

export function paintHouseCurtain(node: HTMLElement | SVGElement | null | undefined, pose: HouseCurtainPose) {
  if (!node) return;
  for (const [property, value] of Object.entries(curtainStyle(pose))) node.style.setProperty(property, value);
}

export function HouseCurtain({ layerRef, transition = false, pose }: {
  layerRef?: Ref<HTMLDivElement>;
  transition?: boolean;
  pose?: HouseCurtainPose;
}) {
  return <div ref={layerRef} className={transition ? 'theatre-house theatre-house-transition' : 'theatre-house'}
    style={pose ? curtainStyle(pose) as CSSProperties : undefined} aria-hidden="true">
    <img className="theatre-house-curtain left" src={HOUSE_CURTAIN_ART} alt="" />
    <img className="theatre-house-curtain right" src={HOUSE_CURTAIN_ART} alt="" />
    <div className="theatre-footlight" />
  </div>;
}

export function HouseCurtainTransition({ direction, paused, reduced, onFinish }: {
  direction: 'open' | 'close';
  paused: boolean;
  reduced: boolean;
  onFinish: () => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  useLayoutEffect(() => {
    if (reduced) {
      if (!paused) onFinish();
      return;
    }
    const duration = direction === 'open' ? HOUSE_CURTAIN_OPEN_MS : HOUSE_CURTAIN_CLOSE_MS;
    const sample = direction === 'open' ? houseCurtainAt : closingHouseCurtainAt;
    paintHouseCurtain(layer.current, sample(elapsed.current));
    if (paused) return;

    let previous: number | undefined;
    const tick = (now: number) => {
      if (previous !== undefined) elapsed.current += now - previous;
      previous = now;
      paintHouseCurtain(layer.current, sample(elapsed.current));
      if (elapsed.current >= duration) onFinish();
      else frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [direction, onFinish, paused, reduced]);

  return reduced ? null : <HouseCurtain layerRef={layer} transition />;
}

