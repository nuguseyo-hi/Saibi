import raw from '../content/prologue/theatre.json' with { type: 'json' };
const cues = ['creation', 'day', 'puppetry', 'sunset', 'prayer', 'night'] as const;
export type TheatreCue = typeof cues[number];
export function parseTheatre(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Invalid theatre staging');
  const r = value as Record<string, unknown>;
  if (!r.nodes || typeof r.nodes !== 'object' || !r.timing || typeof r.timing !== 'object') throw new Error('Missing theatre staging');
  const nodes: Record<string, TheatreCue> = {};
  for (const [id, cue] of Object.entries(r.nodes)) {
    if (!/^[a-z][a-z0-9_]*$/.test(id) || typeof cue !== 'string' || !cues.some(c => c === cue)) throw new Error('Invalid theatre cue');
    nodes[id] = cue as TheatreCue;
  }
  const timing: Record<string, number> = {};
  for (const key of ['opening','placement','scenery','puppetry','sunset','collapse','prayer']) {
    const n = (r.timing as Record<string, unknown>)[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 15000) throw new Error('Invalid theatre timing');
    timing[key] = n;
  }
  return {nodes, timing};
}
export const theatre = parseTheatre(raw);
export function theatreCue(node: string): TheatreCue { return theatre.nodes[node] ?? 'day'; }
