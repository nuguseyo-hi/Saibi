import { chapter1, type Chapter1Content } from '../content.ts';
import type { Chapter1State } from '../rules.ts';
import { heard, rooms } from './memories.ts';
import type { InkStroke, InkWord } from '../../prologue/strikes.ts';

// 8-6 증명의 강의실. Saved: examined testimonies and correct board links only.
// Positions, attacks in flight, drags and podium drafts stay in the room and vanish on leaving.
export const proof = chapter1.library.proof;
export interface ProofProgress { evidence: string[]; links: string[] }

/** The hall is a working room only while the stairs are done and the recital seal is not yet engraved. */
export const inHall = (s: Chapter1State) => s.phase === 'dungeon' && s.door?.id === 'stairs' && s.door.open && !!s.door.proofReached;
/** Saves at the recital or beyond have the hall behind them, whatever version made them. */
export const engraved = (s: Chapter1State) => !!s.door && rooms.indexOf(s.door.id) > rooms.indexOf('proof');
const progressOf = (s: Chapter1State): ProofProgress => s.proof ?? { evidence: [], links: [] };

export function examineProof(c: Chapter1Content, s: Chapter1State, id: string): Chapter1State | null {
  const p = progressOf(s);
  if (!inHall(s) || p.evidence.includes(id) || !c.library.proof.evidence.some(e => e.id === id)) return null;
  return { ...s, proof: { ...p, evidence: [...p.evidence, id] } };
}

/** Joins a stair answer (step id) to a board source. A wrong pair changes nothing: the thread snaps. */
export function linkProof(c: Chapter1Content, s: Chapter1State, step: string, source: string): Chapter1State | null {
  const p = progressOf(s);
  const answer = c.library.stairs.steps.find(x => x.id === step);
  const card = c.library.proof.board.sources.find(x => x.id === source);
  if (!inHall(s) || !answer || !card || p.links.includes(step) || card.word !== answer.word) return null;
  return { ...s, proof: { ...p, links: [...p.links, step] } };
}

export const examinedAll = (c: Chapter1Content, s: Chapter1State) => c.library.proof.evidence.every(e => progressOf(s).evidence.includes(e.id));
export const linkedAll = (c: Chapter1Content, s: Chapter1State) => c.library.stairs.steps.every(x => progressOf(s).links.includes(x.id));
/** The podium wakes once every testimony is examined and every answer is tied to its source. */
export const podiumReady = (c: Chapter1Content, s: Chapter1State) => examinedAll(c, s) && linkedAll(c, s);
/** The book's name and the word for what it did are both confessed on the second night. */
export const named = (c: Chapter1Content, s: Chapter1State) => {
  const ids = heard(c, s).map(f => f.id);
  return c.library.proof.podium.confession.slots.every(id => ids.includes(id));
};
export const attacksArmed = (c: Chapter1Content, s: Chapter1State) => progressOf(s).evidence.length >= c.library.proof.attack.unlock;

/** Engraving the podium is also the recital seal: the door after it opens at once. */
export function engraveProof(c: Chapter1Content, s: Chapter1State): Chapter1State | null {
  if (!inHall(s) || !podiumReady(c, s) || !named(c, s)) return null;
  return { ...s, door: { id: 'recital', open: true } };
}

// ---- The podium draft (local; R undoes the last edit) ----
export type PodiumEdit = 'strike' | `insert:${string}` | 'swap';
export function podiumNext(edits: readonly PodiumEdit[], edit: PodiumEdit, canName: boolean): PodiumEdit[] {
  const slots = proof.podium.confession.slots;
  if (edits.includes(edit)) return edits as PodiumEdit[];
  if (edit === 'strike') return edits.length === 0 ? ['strike'] : edits as PodiumEdit[];
  if (edit === 'swap') return slots.every(id => edits.includes(`insert:${id}`)) ? [...edits, 'swap'] : edits as PodiumEdit[];
  const id = edit.slice(7);
  return canName && edits.includes('strike') && slots.includes(id) ? [...edits, edit] : edits as PodiumEdit[];
}
export const podiumUndo = (edits: readonly PodiumEdit[]) => edits.slice(0, -1);
export const podiumDone = (edits: readonly PodiumEdit[]) => edits.includes('swap');

/** "아포크리시스가 나를 대신해 대답했다." with the slots not yet inserted left blank. */
export function confession(edits: readonly PodiumEdit[], blank = '　　　') {
  const { slots, joins } = proof.podium.confession;
  const word = (id: string) => chapter1.memories.fragments.find(f => f.id === id)!.word;
  return joins.map((j, i) => j + (i < slots.length ? edits.includes(`insert:${slots[i]}`) ? word(slots[i]) : blank : '')).join('');
}

// ---- Places ----
export type ProofSite = 'back' | 'sheet' | 'board' | 'podium' | 'gate' | `evidence:${string}`;
export function proofSite(x: number): ProofSite | null {
  if (x < 139) return 'back';
  const near = (at: number, reach = 95) => Math.abs(x - at) <= reach;
  if (near(proof.sheet.x)) return 'sheet';
  if (near(proof.board.x, 120)) return 'board';
  for (const e of proof.evidence) if (near(e.x)) return `evidence:${e.id}`;
  if (near(proof.podium.x, 120)) return 'podium';
  if (x >= proof.gate.x - 110) return 'gate';
  return null;
}
export const sheltered = (x: number) => proof.safe.some(z => x >= z.from && x <= z.to);

// ---- The judges' question ----
export const attackDelay = (random: number) => proof.attack.min + Math.min(1, Math.max(0, random)) * (proof.attack.max - proof.attack.min);
/** The falling word lands on the floor: a jump of `height` or a step out of its width avoids it. Shelter always does. */
export function questionHits(x: number, jump: number, landing: number) {
  return !sheltered(x) && jump < proof.attack.height && Math.abs(x - landing) < proof.attack.width / 2;
}

/** Which board record a source shows: the day line only if its word was picked up (and so read). */
export function sourceRecord(c: Chapter1Content, s: Chapter1State, id: string) {
  const card = c.library.proof.board.sources.find(x => x.id === id)!;
  return s.words.includes(card.word) ? { place: card.place, echo: card.echo } : { place: card.place, echo: null };
}

// ---- Q at the podium: the stroke must really cross both '스스로' and '이해했다' (world px, glyphs 28 px wide) ----
export const PODIUM_Y = 228;
const GLYPH = 28;
export const podiumInk: InkWord[] = proof.podium.struck.reduce<InkWord[]>((words, text, i) => {
  const x = i === 0 ? proof.podium.x - 70 : words[i - 1].x + words[i - 1].w + 16;
  return [...words, { id: `struck-${i}`, text, x, y: PODIUM_Y, w: GLYPH * text.length + 8, h: 40, entity: null, action: null }];
}, []);
/** settleInk accepts a stroke through any word; the podium wants one stroke through all of them, either direction. */
export function crossesPodium(line: InkStroke) {
  const lo = Math.min(line.a.x, line.b.x), hi = Math.max(line.a.x, line.b.x);
  const first = podiumInk[0], last = podiumInk[podiumInk.length - 1];
  return lo <= first.x + first.w * .2 && hi >= last.x + last.w * .8;
}
