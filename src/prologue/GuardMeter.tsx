/** Ornamental guard meter: gold diamond cap, arrow tip, leaf sprigs, brushed fill.
 *  Length follows the value; 50 and above reads as hostile red, below as calm green. */
function Sprig({ x, y, scale = 1, flip = false }: { x: number; y: number; scale?: number; flip?: boolean }) {
  // A stem rising to the upper right with pointed leaves on both sides.
  const leaf = 'M0 0 Q7 -6.5 17 0 Q7 6.5 0 0Z';
  const leaves: [number, number, number][] = [[-12, 10, -150], [-12, 10, -40], [-3, 1, -160], [-3, 1, -30], [6, -8, -168], [6, -8, -22], [14, -16, -60]];
  return <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} className="guard-sprig">
    <path d="M-22 20 C-10 9 4 -4 18 -20" fill="none" strokeWidth="3" strokeLinecap="round" />
    {leaves.map(([lx, ly, r], i) => <path key={i} d={leaf} transform={`translate(${lx} ${ly}) rotate(${r})`} stroke="none" />)}
  </g>;
}

export function GuardMeter({ shown, rewriting }: { shown: number; rewriting: boolean }) {
  const width = 772 * Math.max(0, Math.min(100, shown)) / 100;
  const tone = shown >= 50 ? 'is-hostile' : 'is-calm';
  return <div className={`pro-guard ${tone} ${rewriting ? 'guard-rewrite' : ''}`} role="meter" aria-label="경계도" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown}>
    <svg className="guard-bar" viewBox="0 0 1000 160" aria-hidden="true">
      <defs>
        <filter id="guard-brush" x="-3%" y="-30%" width="106%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.32" numOctaves="3" seed="4" result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="24" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <linearGradient id="guard-streak" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".55" /><stop offset=".08" stopColor="#000" stopOpacity="0" />
          <stop offset=".9" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".45" />
        </linearGradient>
      </defs>
      <g className="guard-ornament">
        <circle cx="44" cy="30" r="3" /><circle cx="56" cy="30" r="3" /><circle cx="68" cy="30" r="3" />
        <circle cx="44" cy="130" r="3" /><circle cx="56" cy="130" r="3" />
        <circle cx="930" cy="34" r="3" /><circle cx="942" cy="34" r="3" /><circle cx="936" cy="126" r="3" /><circle cx="948" cy="126" r="3" />
        <path d="M150 34 H222 M162 26 H206 M150 126 H222 M162 134 H200" strokeWidth="3" fill="none" />
        <path d="M128 40 L196 2 M128 120 L196 158" strokeWidth="4" fill="none" />
        <path d="M904 40 L952 22 M904 120 L952 138" strokeWidth="3" fill="none" />
      </g>
      <path className="guard-channel" d="M120 48 H902 L966 80 L902 112 H120 Z" />
      <g clipPath="url(#guard-clip)">
        <rect className="guard-fill" x="124" y="54" width={width} height="52" filter="url(#guard-brush)" />
        <rect x="124" y="54" width={width} height="52" fill="url(#guard-streak)" opacity={width > 0 ? 1 : 0} />
      </g>
      <clipPath id="guard-clip"><path d="M124 50 H900 L960 80 L900 110 H124 Z" /></clipPath>
      <path className="guard-frame" d="M118 44 H906 L986 80 L906 116 H118" fill="none" strokeWidth="6" strokeLinejoin="miter" />
      <path className="guard-frame" d="M914 54 L966 80 L914 106" fill="none" strokeWidth="3" />
      <path className="guard-diamond" d="M78 20 L138 80 L78 140 L18 80 Z" strokeWidth="6" />
      <path className="guard-frame" d="M78 32 L126 80 L78 128 L30 80 Z" fill="none" strokeWidth="2" opacity=".55" />
      <Sprig x={80} y={84} scale={1.3} />
      <Sprig x={930} y={80} scale={1.05} flip />
    </svg>
    <div className="guard-readout"><span>경계도</span><b>{shown}/100</b>{rewriting && <em aria-hidden="true">100/100</em>}</div>
  </div>;
}
