import { heard } from './library/memories.ts';
import { getDialogue } from '../domain/scenario.ts';
import type { Chapter1Content, LocationDef, NodeMode, Placement, TalkDef, TalkLine } from './content.ts';

export type Chapter1Phase = 'map' | 'location' | 'night' | 'dungeon' | import('./finale.ts').CurtainStage;
export interface Chapter1LogEntry { speaker: string; text: string }
export interface Chapter1State {
  finale: import('./finale.ts').FinaleState | null;
  phase: Chapter1Phase; day: number;
  /** Index into rules.slots; equal to slots.length once the evening is spent. */
  slot: number; locationId: string | null;
  guard: number; affinity: Record<string, number>;
  talked: string[]; chatted: string[]; pendingTalk: TalkCursor | null;
  clues: string[]; presented: string[]; flags: string[];
  entranceSealed?: true;
  door?: import('./library/memories.ts').DoorProgress;
  identified: boolean; accusedTonight: boolean;
  nodeId: string | null; attempts: number;
  log: Chapter1LogEntry[]; name: string; revision: number;
  /** The prologue performance (run id) this chapter continues; a new game starts a new run. */
  runId: string;
}
export interface TalkCursor {
  who: string; talkId: string | null; index: number; choiceId: string | null;
  /** Old saves already granted the base reward before the question. */
  prepaid: boolean;
}
const clamp = (v: number, max = 100) => Math.max(0, Math.min(max, v));
export function nodeMode(c: Chapter1Content, id: string): NodeMode { return c.nodeModes[id] ?? 'dialogue'; }
export function nightStart(c: Chapter1Content, day: number): string {
  return c.nights.find(n => n.day === day)?.startNodeId ?? c.repeatNightStartNodeId;
}
/** Chapter 1 continues one prologue run. A save from another run (an earlier performance, or a run under another
 * name) is not this player's story: the app shows the chapter intro, and starting replaces that save. */
export function belongsToRun(p: Pick<Chapter1State, 'runId' | 'name'> | null, runId: string, name: string): boolean {
  return !!p && p.runId === runId && p.name === name;
}
export function initialChapter1(c: Chapter1Content, name: string, runId: string): Chapter1State {
  return { finale: null, phase: 'map', day: 1, slot: 0, locationId: null, guard: c.rules.guardStart, affinity: Object.fromEntries(c.npcs.map(n => [n.id, 0])),
    talked: [], chatted: [], pendingTalk: null, clues: [], presented: [], flags: [], identified: false, accusedTonight: false,
    nodeId: null, attempts: 0, log: [], name, revision: 1, runId };
}

// ---- Day: map, locations, people ----
export const isNpc = (c: Chapter1Content, id: string) => c.npcs.some(n => n.id === id);
export function locationVisible(s: Chapter1State, l: LocationDef): boolean { return !l.hiddenUntilFlag || s.flags.includes(l.hiddenUntilFlag); }
export function locationOpen(s: Chapter1State, l: LocationDef): boolean { return s.slot < l.slots.length && l.slots[s.slot] !== null; }
/** Who and what stands in the location at the current time slot. */
export function occupants(c: Chapter1Content, s: Chapter1State, locationId: string): Placement[] {
  const l = c.locations.find(x => x.id === locationId);
  return l && locationOpen(s, l) ? l.slots[s.slot]! : [];
}
export function nextTalk(c: Chapter1Content, s: Chapter1State, who: string): TalkDef | null {
  const affinity = s.affinity[who] ?? 0;
  return c.talks.find(t => t.who === who && !s.talked.includes(t.id) && affinity >= t.minAffinity
    && (t.fromDay === undefined || s.day >= t.fromDay) && (t.untilDay === undefined || s.day <= t.untilDay)
    && (!t.requiresClue || s.clues.includes(t.requiresClue)) && (!t.requiresFlag || s.flags.includes(t.requiresFlag))) ?? null;
}
/** NPCs the apostle has actually spoken with: the only people who can be named in the confessional. */
export function metNpcs(c: Chapter1Content, s: Chapter1State): string[] {
  return c.npcs.filter(n => c.talks.some(t => t.who === n.id && s.talked.includes(t.id))).map(n => n.id);
}

// Every action returns the next state, or null when the action is not allowed right now (no partial change).
export function enter(c: Chapter1Content, s: Chapter1State, locationId: string): Chapter1State | null {
  const l = c.locations.find(x => x.id === locationId);
  if (s.phase !== 'map' || !l || !locationVisible(s, l) || !locationOpen(s, l)) return null;
  return { ...s, phase: 'location', locationId };
}
/** Leaving spends the time slot that the visit used. */
export function leave(_c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'location' || s.pendingTalk) return null;
  return { ...s, phase: 'map', locationId: null, slot: s.slot + 1 };
}
/** Everyday small talk: changes with the day and the time of day, never gives clues. */
export function chatter(c: Chapter1Content, s: Chapter1State, who: string): string {
  const lines = c.idle[who];
  return lines[(s.day - 1 + s.slot) % lines.length];
}
/** Only store a cursor. Lines and choices are reconstructed from the scenario. */
export function conversation(c: Chapter1Content, s: Chapter1State) {
  const cursor = s.pendingTalk;
  if (!cursor) return null;
  const { who, talkId, index, choiceId } = cursor;
  const talk = c.talks.find(t => t.id === talkId);
  const choice = talk?.choices?.find(x => x.id === choiceId);
  const lines: TalkLine[] = choice
    ? [{ speaker: 'player', text: choice.text }, { speaker: who, text: choice.reply }]
    : talk?.lines ?? [{ speaker: isNpc(c, who) ? who : 'narrator', text: chatter(c, s, who) }];
  const atEnd = index === lines.length - 1;
  return { line: lines[index], atEnd, choices: atEnd && !choice ? talk?.choices : undefined, talk, choice };
}

function showLine(c: Chapter1Content, s: Chapter1State, pendingTalk: TalkCursor): Chapter1State {
  const next = { ...s, pendingTalk };
  const { speaker, text } = conversation(c, next)!.line;
  return { ...next, log: [...s.log, { speaker, text }] };
}

export function interact(c: Chapter1Content, s: Chapter1State, who: string): Chapter1State | null {
  if (s.phase !== 'location' || !s.locationId || s.pendingTalk || !occupants(c, s, s.locationId).some(p => p.id === who)) return null;
  return showLine(c, s, { who, talkId: nextTalk(c, s, who)?.id ?? null, index: 0, choiceId: null, prepaid: false });
}

export function answerTalk(c: Chapter1Content, s: Chapter1State, choiceId: string): Chapter1State | null {
  if (!s.pendingTalk || !conversation(c, s)?.choices?.some(x => x.id === choiceId)) return null;
  return showLine(c, s, { ...s.pendingTalk, choiceId, index: 0 });
}

/** Closing the final line commits all rewards in the same save as clearing the cursor. */
export function nextLine(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  const cursor = s.pendingTalk, view = conversation(c, s);
  if (!cursor || !view || view.choices) return null;
  if (!view.atEnd) return showLine(c, s, { ...cursor, index: cursor.index + 1 });
  const { who, prepaid } = cursor, { talk, choice } = view;
  const npc = isNpc(c, who), firstChat = npc && !s.chatted.includes(who);
  const base = prepaid ? 0 : talk ? talk.affinity : firstChat ? c.rules.dailyChatAffinity : 0;
  const afterBase = clamp(s.affinity[who] + base, c.rules.affinityMax);
  const add = (ids: string[], id?: string) => id && !ids.includes(id) ? [...ids, id] : ids;
  return { ...s, pendingTalk: null, talked: add(s.talked, talk?.id),
    affinity: npc ? { ...s.affinity, [who]: clamp(afterBase + (choice?.affinity ?? 0), c.rules.affinityMax) } : s.affinity,
    chatted: firstChat ? [...s.chatted, who] : s.chatted,
    clues: add(s.clues, talk?.clue), flags: add(s.flags, talk?.flag) };
}
/** Night may begin from the map at any time; unused slots are simply lost. */
export function beginNight(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'map') return null;
  return moveTo(c, { ...s, phase: 'night', attempts: 0, accusedTonight: false }, nightStart(c, s.day));
}

// ---- Night: confession ----
function moveTo(c: Chapter1Content, s: Chapter1State, id: string, extra: Chapter1LogEntry[] = []): Chapter1State {
  const n = getDialogue(c.scenario, id), clue = c.nodeClues[id];
  return { ...s, nodeId: id, clues: clue && !s.clues.includes(clue) ? [...s.clues, clue] : s.clues, log: [...s.log, ...extra, { speaker: n.speaker, text: n.text }] };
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
export function presentable(c: Chapter1Content, s: Chapter1State): string[] {
  return c.clues.filter(x => x.present && s.clues.includes(x.id) && !s.presented.includes(x.id)).map(x => x.id);
}
/** Presenting a clue lowers guard once per clue for the whole chapter. */
export function present(c: Chapter1Content, s: Chapter1State, clueId: string): Chapter1State | null {
  if (s.phase !== 'night' || !s.nodeId || nodeMode(c, s.nodeId) !== 'present' || !presentable(c, s).includes(clueId)) return null;
  const clue = c.clues.find(x => x.id === clueId)!;
  return { ...s, guard: clamp(s.guard + clue.present!.guardDelta), presented: [...s.presented, clueId],
    log: [...s.log, { speaker: 'player', text: `(${clue.name}) 이야기를 꺼낸다.` }, { speaker: c.characterId, text: clue.present!.reply }] };
}
/** Naming the confessor needs evidence from the night itself and at least one link from the village. */
export function canAccuse(c: Chapter1Content, s: Chapter1State): boolean {
  return s.phase === 'night' && !!s.nodeId && nodeMode(c, s.nodeId) !== 'dialogue' && !s.identified && !s.accusedTonight
    && c.accuse.requiresAll.every(x => s.clues.includes(x)) && c.accuse.requiresAny.some(x => s.clues.includes(x)) && accusable(c, s).length > 0;
}
export function accusable(c: Chapter1Content, s: Chapter1State): string[] {
  return metNpcs(c, s).filter(id => c.npcs.find(n => n.id === id)!.accusable);
}
export function accuse(c: Chapter1Content, s: Chapter1State, npcId: string): Chapter1State | null {
  if (!canAccuse(c, s) || !accusable(c, s).includes(npcId)) return null;
  const npc = c.npcs.find(n => n.id === npcId)!, accusation = { speaker: 'player', text: `당신은…… ${npc.role} ${npc.name}이군요.` };
  if (npcId === c.accuse.confessor) return { ...s, identified: true, accusedTonight: true, guard: clamp(s.guard + c.accuse.correctGuard),
    log: [...s.log, accusation, { speaker: 'narrator', text: c.accuse.correct[0] }, ...c.accuse.correct.slice(1).map(text => ({ speaker: c.characterId, text }))] };
  return { ...s, accusedTonight: true, guard: clamp(s.guard + c.accuse.wrongGuard), log: [...s.log, accusation, { speaker: 'narrator', text: c.accuse.wrong }] };
}
/** You can only reach into a mind once you know whose it is. */
export function entryLimit(c: Chapter1Content, s: Chapter1State) {
  return s.door?.id !== 'vault' && heard(c,s).length ? c.rules.infiltrateAt : c.rules.vaultAt;
}
export function canInfiltrate(c: Chapter1Content, s: Chapter1State): boolean {
  return s.phase === 'night' && !!s.nodeId && nodeMode(c, s.nodeId) === 'end' && s.identified && s.guard <= entryLimit(c,s) && s.attempts < c.rules.attemptsPerNight;
}
export function infiltrate(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  return canInfiltrate(c, s) ? { ...s, phase: 'dungeon', attempts: s.attempts + 1 } : null;
}
/** Leaving the unfinished preview refunds only the attempt reserved on entry. */
export function leavePreview(s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'dungeon' || s.attempts < 1) return null;
  return { ...s, phase: 'night', attempts: s.attempts - 1 };
}
/** A failed dive raises guard and returns to the same confession end; never a dead end. */
export function failInfiltration(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'dungeon') return null;
  return { ...s, phase: 'night', guard: clamp(s.guard + c.rules.failGuard) };
}
export function endNight(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'night' || !s.nodeId || nodeMode(c, s.nodeId) !== 'end') return null;
  return { ...s, phase: 'map', day: s.day + 1, slot: 0, locationId: null, chatted: [], attempts: 0, accusedTonight: false, nodeId: null };
}
