import { chapter1 } from '../content.ts';
import { applyEdit, type EditState } from './recital.ts';

export const vault = chapter1.library.vault;
export const atSource = (x: number) => vault.slots.findIndex(slot => Math.abs(x - slot.x) <= 80);

export interface Page {
  fields: EditState[];
  history: number[];
  mark?: number;
}
export const blankPage: Page = {
  fields: vault.slots.map(() => ({ crossed: false, word: 'hidden' })),
  history: [],
};
export const complete = (page: Page) => page.fields.every(field => field.word === 'placed');

export type PageAction = { type: 'strike'; index: number } | { type: 'collect'; index: number }
  | { type: 'insert'; index: number; wordId: string } | { type: 'restore' };

export function revisePage(page: Page, action: PageAction): Page {
  const index = action.type === 'restore' ? page.history.at(-1) : action.index;
  if (index === undefined || !page.fields[index]) return page;
  if (action.type === 'insert' && vault.slots[index].id !== action.wordId) return page;
  const current = page.fields[index];
  const next = applyEdit(current, action.type === 'collect'
    ? { type: 'collect', desk: index } : action, index);
  if (next === current) return page;
  const history = action.type === 'restore' ? page.history.slice(0, -1)
    : action.type === 'collect' ? page.history : [...page.history, index];
  return { fields: page.fields.map((field, i) => i === index ? next : field), history };
}
