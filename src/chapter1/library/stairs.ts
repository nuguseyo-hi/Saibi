import { chapter1 } from '../content.ts';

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
