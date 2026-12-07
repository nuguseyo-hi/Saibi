import { getDialogue } from '../domain/scenario.ts';
import type { Chapter1Content, FindingDef, NodeMode } from './content.ts';

export type Chapter1Phase = 'day' | 'night' | 'dungeon';
export interface Chapter1LogEntry { speaker: string; text: string }
export interface Chapter1State {
  phase: Chapter1Phase; day: number; actionsLeft: number; guard: number;
  /** Finding IDs already seen; clues are always derived from them and stored for quick checks. */
  findings: string[]; clues: string[]; presented: string[];
  /** Current confession node during night/dungeon, null by day. */
  nodeId: string | null;
  /** Infiltration attempts spent tonight. */
  attempts: number;
  lastFindingId: string | null;
  log: Chapter1LogEntry[]; name: string; revision: number;
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));
export function nodeMode(c: Chapter1Content, id: string): NodeMode { return c.nodeModes[id] ?? 'dialogue'; }
export function nightStart(c: Chapter1Content, day: number): string {
  return c.nights.find(n => n.day === day)?.startNodeId ?? c.repeatNightStartNodeId;
}
export function initialChapter1(c: Chapter1Content, name: string): Chapter1State {
  return { phase: 'day', day: 1, actionsLeft: c.rules.actionsPerDay, guard: c.rules.guardStart,
    findings: [], clues: [], presented: [], nodeId: null, attempts: 0, lastFindingId: null, log: [], name, revision: 1 };
}
export function findingById(c: Chapter1Content, id: string): FindingDef | undefined {
  return c.locations.flatMap(l => l.findings).find(f => f.id === id);
}
/** The next unseen finding at a location for today, or null when nothing new is there. */
export function nextFinding(c: Chapter1Content, s: Chapter1State, locationId: string): FindingDef | null {
  const location = c.locations.find(l => l.id === locationId);
  return location?.findings.find(f => f.fromDay <= s.day && !s.findings.includes(f.id)) ?? null;
}
const entry = (c: Chapter1Content, id: string): Chapter1LogEntry => {
  const n = getDialogue(c.scenario, id);
  return { speaker: n.speaker, text: n.text };
};
const moveTo = (c: Chapter1Content, s: Chapter1State, id: string, extra: Chapter1LogEntry[] = []): Chapter1State =>
  ({ ...s, nodeId: id, log: [...s.log, ...extra, entry(c, id)] });

// Every action returns the next state, or null when the action is not allowed right now (no partial change).
export function visit(c: Chapter1Content, s: Chapter1State, locationId: string): Chapter1State | null {
  if (s.phase !== 'day' || s.actionsLeft <= 0) return null;
  const f = nextFinding(c, s, locationId);
  if (!f) return null;
  return { ...s, actionsLeft: s.actionsLeft - 1, findings: [...s.findings, f.id],
    clues: f.clueId && !s.clues.includes(f.clueId) ? [...s.clues, f.clueId] : s.clues, lastFindingId: f.id };
}
/** Night may begin at any time of day; unused actions are simply lost. */
export function beginNight(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'day') return null;
  return moveTo(c, { ...s, phase: 'night', attempts: 0, lastFindingId: null }, nightStart(c, s.day));
}
export function advance(c: Chapter1Content, s: Chapter1State, expectedNodeId: string): Chapter1State | null {
  if (s.phase !== 'night' || s.nodeId !== expectedNodeId || nodeMode(c, expectedNodeId) === 'end') return null;
  const n = getDialogue(c.scenario, expectedNodeId);
  return n.next ? moveTo(c, s, n.next) : null;
}
export function choose(c: Chapter1Content, s: Chapter1State, expectedNodeId: string, choiceId: string): Chapter1State | null {
  if (s.phase !== 'night' || s.nodeId !== expectedNodeId) return null;
  const choice = getDialogue(c.scenario, expectedNodeId).choices?.find(x => x.id === choiceId);
  if (!choice) return null;
  const delta = c.choiceGuard[`${expectedNodeId}:${choiceId}`] ?? 0;
  return moveTo(c, { ...s, guard: clamp(s.guard + delta) }, choice.next, [{ speaker: 'player', text: choice.text }]);
}
/** Presenting a clue lowers guard once per clue for the whole chapter. */
export function present(c: Chapter1Content, s: Chapter1State, clueId: string): Chapter1State | null {
  if (s.phase !== 'night' || !s.nodeId || nodeMode(c, s.nodeId) !== 'present' || !s.clues.includes(clueId) || s.presented.includes(clueId)) return null;
  const clue = c.clues.find(x => x.id === clueId)!;
  return { ...s, guard: clamp(s.guard + clue.present.guardDelta), presented: [...s.presented, clueId],
    log: [...s.log, { speaker: 'player', text: `(${clue.name}) 이야기를 꺼낸다.` }, { speaker: c.characterId, text: clue.present.reply }] };
}
export function canInfiltrate(c: Chapter1Content, s: Chapter1State): boolean {
  return s.phase === 'night' && !!s.nodeId && nodeMode(c, s.nodeId) === 'end' && s.guard <= c.rules.infiltrateAt && s.attempts < c.rules.attemptsPerNight;
}
export function infiltrate(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  return canInfiltrate(c, s) ? { ...s, phase: 'dungeon', attempts: s.attempts + 1 } : null;
}
/** A failed dive raises guard and returns to the same confession end; never a dead end. */
export function failInfiltration(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'dungeon') return null;
  return { ...s, phase: 'night', guard: clamp(s.guard + c.rules.failGuard) };
}
export function endNight(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'night' || !s.nodeId || nodeMode(c, s.nodeId) !== 'end') return null;
  return { ...s, phase: 'day', day: s.day + 1, actionsLeft: c.rules.actionsPerDay, attempts: 0, nodeId: null, lastFindingId: null };
}
