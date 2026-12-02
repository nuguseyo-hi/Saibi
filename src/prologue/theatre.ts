import raw from '../content/prologue/theatre.json' with { type: 'json' };
import { cueOrder } from './theatreMotion.ts';
import type { Cue } from './theatreMotion.ts';
export type TheatreCue = Cue;
/** Validates the node -> staging cue table. Motion itself lives in theatreMotion.ts. */
export function parseTheatre(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Invalid theatre staging');
  const r = value as Record<string, unknown>;
  if (!r.nodes || typeof r.nodes !== 'object') throw new Error('Missing theatre staging');
  const nodes: Record<string, TheatreCue> = {};
  for (const [id, cue] of Object.entries(r.nodes)) {
    if (!/^[a-z][a-z0-9_]*$/.test(id) || typeof cue !== 'string' || !cueOrder.some(c => c === cue)) throw new Error('Invalid theatre cue');
    nodes[id] = cue as TheatreCue;
  }
  return { nodes };
}
export const theatre = parseTheatre(raw);
export function theatreCue(node: string): TheatreCue { return theatre.nodes[node] ?? 'day'; }
