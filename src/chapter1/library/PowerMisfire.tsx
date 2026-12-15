import { useEffect, useRef, useState, type ReactElement } from 'react';
import { powers } from '../../prologue/DungeonHud';
import { chapter1 } from '../content';

export type PowerKey = 'Q' | 'W' | 'F' | 'C';
const ICON: Record<PowerKey, number> = { Q: 1, W: 0, F: 2, C: 3 };
/** KeyQ / KeyW / KeyF / KeyC → the power, else null. */
export const powerKey = (code: string): PowerKey | null =>
  code === 'KeyQ' || code === 'KeyW' || code === 'KeyF' || code === 'KeyC' ? code[3] as PowerKey : null;

/**
 * Powers can be called anywhere in the archive. With nothing to act on they misfire: a short line
 * and a flash of the seal, nothing else. Progress rules stay with each room.
 */
export function useMisfire(): [ReactElement | null, (key: PowerKey) => void] {
  const [shown, show] = useState<{ key: PowerKey; n: number } | null>(null);
  const n = useRef(0);
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => show(null), 1700);
    return () => clearTimeout(t);
  }, [shown]);
  const node = shown && <p className="power-misfire" key={shown.n} role="status">
    <svg viewBox="0 0 24 24" aria-hidden><path d={powers[ICON[shown.key]][1]} /></svg>
    <b>{shown.key} · {powers[ICON[shown.key]][0]}</b> {chapter1.library.misfire[shown.key]}
  </p>;
  return [node, key => show({ key, n: ++n.current })];
}
