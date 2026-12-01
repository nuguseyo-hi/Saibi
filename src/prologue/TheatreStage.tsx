import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import './theatre.css';
import { theatre, theatreCue } from './theatre';

/** Visual-only atlas coordinates. Never used by story, input or persistence. */
const tiles = {
  cloth: [0, 0, 250, 250], mountains: [250, 48, 250, 190],
  valance: [500, 45, 250, 155], curtain: [750, 0, 150, 250],
  sun: [0, 250, 250, 250], leftHand: [250, 250, 250, 225],
  rightHand: [500, 250, 250, 225], clouds: [750, 250, 250, 250],
  head: [0, 500, 240, 250], torso: [285, 500, 180, 250],
  leftArm: [590, 500, 70, 250], rightArm: [840, 500, 85, 250],
  leftLeg: [90, 750, 85, 250], rightLeg: [335, 750, 85, 250],
  program: [500, 795, 250, 150], flowers: [750, 790, 250, 180],
} as const;
type Tile = keyof typeof tiles;
const sceneryTiles: Partial<Record<Tile, readonly [number, number, number, number]>> = {
  cloth: [0, 0, 766, 508], mountains: [770, 0, 766, 500],
  valance: [0, 570, 765, 390], curtain: [770, 510, 210, 510],
};

function Cutout({ tile, className = '', style }: { tile: Tile; className?: string; style?: CSSProperties }) {
  const scenery = sceneryTiles[tile];
  const [x, y, width, height] = scenery ?? tiles[tile];
  return <svg className={`theatre-cutout ${className}`} viewBox={`${x} ${y} ${width} ${height}`} preserveAspectRatio="none" style={style} aria-hidden="true" focusable="false">
    <image href={`/assets/prologue/theatre/${scenery ? 'scenery' : 'atlas'}.png`} width={scenery ? 1536 : 1000} height={scenery ? 1024 : 1000} />
  </svg>;
}

function DollPart({ cell, className = '' }: { cell: number; className?: string }) {
  const bounds = [[8,12,230,238],[265,12,225,232],[572,20,105,215],[818,20,105,215],[55,270,115,215],[330,270,115,215],[553,270,118,218],[815,270,118,218],[50,510,120,225],[335,510,120,225],[540,540,170,180],[755,510,230,230],[0,765,240,210],[265,765,230,210],[575,755,100,240],[755,755,240,240]][cell];
  return <svg className={`puppet-part ${className}`} viewBox={bounds.join(' ')} preserveAspectRatio="none" aria-hidden="true">
    <image href="/assets/prologue/theatre/puppet.png" width="1000" height="1000"/>
  </svg>;
}
function PaperDoll() {
  return <div className="theatre-doll"><div className="doll-body"><div className="doll-strings"><i/><i/><i/></div>
      <DollPart cell={11} className="puppet-cape"/>
      <div className="puppet-leg left"><DollPart cell={6}/><div className="puppet-shin"><DollPart cell={8}/></div></div>
      <div className="puppet-leg right"><DollPart cell={7}/><div className="puppet-shin"><DollPart cell={9}/></div></div>
      <DollPart cell={1} className="puppet-torso"/>
      <div className="puppet-arm left"><DollPart cell={2}/><div className="puppet-forearm"><DollPart cell={4}/></div></div>
      <div className="puppet-arm right"><DollPart cell={3}/><div className="puppet-forearm"><DollPart cell={5}/></div></div>
      <DollPart cell={10} className="puppet-praying-hands"/>
      <div className="puppet-head"><DollPart cell={0}/><i className="puppet-tear left"/><i className="puppet-tear right"/></div>
    </div></div>;
}
export function TheatreStage({ nodeId, opening = false, reduced = false }: { nodeId: string; opening?: boolean; reduced?: boolean }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all(['atlas', 'scenery', 'puppet'].map(name => new Promise<void>(resolve => {
      const image = new Image(); image.onload = () => resolve(); image.onerror = () => resolve();
      image.src = `/assets/prologue/theatre/${name}.png`;
    }))).then(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  const cue = theatreCue(nodeId);
  const intro = opening && cue === 'creation' && !reduced;
  const style = Object.fromEntries(Object.entries(theatre.timing).map(([key, ms]) => [`--${key}`, `${ms}ms`])) as CSSProperties;
  return <div className={`paper-theatre cue-${cue} ${intro ? 'is-opening' : ''} ${reduced ? 'stage-reduced' : ''}`} style={style} data-cue={cue} data-ready={ready} role="img" aria-label="흰 손이 조종하는 종이 인형극. 태양 아래 웃던 금발 인형이 빛을 잃고 웃는 얼굴로 눈물을 흘리며 기도한다.">
    <div className="theatre-backcloth"><Cutout tile="cloth"/></div>
    <div className="theatre-distance"><Cutout tile="mountains"/></div>
    <div className="theatre-middle"><Cutout tile="mountains"/></div>
    <div className="theatre-foreground"><Cutout tile="flowers"/></div>
    <div className="theatre-symbol"><DollPart cell={15}/></div>
    <div className="theatre-install-hand"><DollPart cell={12}/></div>
    <div className="theatre-floor"/>
    <PaperDoll/>
    <div className="theatre-front"><Cutout tile="curtain" className="theatre-side theatre-side-left"/><Cutout tile="curtain" className="theatre-side theatre-side-right"/><Cutout tile="valance" className="theatre-valance"/></div>
    <DollPart cell={14} className="theatre-column left"/><DollPart cell={14} className="theatre-column right"/>
    <div className="theatre-manipulator"><div className="theatre-crossbar"/><DollPart cell={12} className="theatre-hand theatre-hand-left"/><DollPart cell={13} className="theatre-hand theatre-hand-right"/></div>
    <div className="theatre-light"/>
    <div className="theatre-opening-curtain left"><Cutout tile="curtain"/></div><div className="theatre-opening-curtain right"><Cutout tile="curtain"/></div>
  </div>;
}
