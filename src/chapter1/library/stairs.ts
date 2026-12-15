import { chapter1 } from '../content.ts';
import type { InkWord } from '../../prologue/strikes.ts';

export const stairs = chapter1.library.stairs;
export const floorY = 598;
export const width = 210;
export const left = (i: number) => 300 + width * i;
export const top = (i: number) => floorY - 62 * (i + 1);

/** `id` is a collected word; a step takes only its own answer word. */
export function accepts(count: number, id: string) {
  return stairs.steps[count]?.word === id;
}
export const wordText = (id: string) => chapter1.words.find(w => w.id === id)!.text;

// The visible treads and the walkable space use the same edges.
// Stop before the first blank, including during a jump.
export function surface(x: number, count: number) {
  const complete = count === stairs.steps.length;
  const level = Math.max(0, Math.min(count, 1 + Math.floor((x - left(0)) / width)));
  return { floor: top(level - 1), right: complete ? 1260 : left(count), gate: complete && x >= 1140 };
}

/** The current blank takes an answer only while the priest stands at the edge of the unfinished flight. */
export function atStep(x: number, count: number) {
  return count < stairs.steps.length && x >= left(count) - 130 && x <= left(count) + 2;
}

// ---- The last false answer, at the top of the flight (8-5) ----
// "이 답은 모두 [제 것]이다." Q strikes the claim, W lays in the fragment heard on the first night, C engraves it.
export const claim = stairs.claim;
const fragment = (id: string) => chapter1.memories.fragments.find(f => f.id === id)!;
export const claimWords = { original: fragment(claim.original).word, answer: fragment(claim.answer).word };
/** The struck word on the sheet, in stage coordinates (the stairs room does not scroll). */
export const claimInk: InkWord = { id: 'claim', text: claimWords.original, x: 1004, y: 150, w: 92, h: 40, entity: null, action: null };
export type ClaimDraft = 'claim' | 'struck' | 'placed' | 'engraved';
export type ClaimEdit = 'strike' | 'insert-original' | 'insert-answer' | 'engrave' | 'restore';
export function reviseClaim(d: ClaimDraft, edit: ClaimEdit): ClaimDraft {
  switch (edit) {
    case 'strike': return d === 'claim' ? 'struck' : d;
    // The struck word does not go back in: only the borrowed answer fits the blank.
    case 'insert-original': return d;
    case 'insert-answer': return d === 'struck' ? 'placed' : d;
    case 'engrave': return d === 'placed' ? 'engraved' : d;
    case 'restore': return d === 'placed' ? 'struck' : d === 'struck' ? 'claim' : d;
  }
}
/** Where the claim sheet is read and edited: the top of the finished flight, before the gate. */
export const atClaim = (x: number, count: number) => count === stairs.steps.length && x >= 980;
