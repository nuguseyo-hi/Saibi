import { chapter1 } from '../content.ts';
import { applyEdit, desks, type EditAction, type EditState } from './proof.ts';

export const recital = chapter1.library.recital;
export const lectern = 1;
export const openingCue: EditState = { crossed: false, word: 'hidden' };
export const changeCue = (state: EditState, action: EditAction) => applyEdit(state, action, lectern);
export const sheltered = (x: number) => Math.abs(x - desks[lectern]) <= 85;

export function praiseHits(x: number, height: number, praiseX: number) {
  return x > 210 && !sheltered(x) && height < 44 && Math.abs(x - praiseX) < 58;
}
