import { chapter1 } from '../content.ts';

export const recital = chapter1.library.recital;
/** Stage x of the three desks in the recital hall. The lectern is the middle one. */
export const desks = [365, 640, 915];
export const lectern = 1;

export interface EditState {
  crossed: boolean;
  word: 'hidden' | 'held' | 'placed';
}
export type EditAction = { type: 'strike' | 'restore' | 'insert' } | { type: 'collect'; desk: number };

export function applyEdit<T extends EditState>(state: T, action: EditAction, source: number): T {
  switch (action.type) {
    case 'strike': return state.crossed ? state : { ...state, crossed: true };
    case 'collect': return state.crossed && state.word === 'hidden' && action.desk === source
      ? { ...state, word: 'held' } : state;
    case 'insert': return state.crossed && state.word === 'held' ? { ...state, word: 'placed' } : state;
    case 'restore': return state.word === 'placed' ? { ...state, word: 'held' }
      : state.crossed ? { ...state, crossed: false } : state;
  }
}

export const openingCue: EditState = { crossed: false, word: 'hidden' };
export const changeCue = (state: EditState, action: EditAction) => applyEdit(state, action, lectern);
export const sheltered = (x: number) => Math.abs(x - desks[lectern]) <= 85;

export function praiseHits(x: number, height: number, praiseX: number) {
  return x > 210 && !sheltered(x) && height < 44 && Math.abs(x - praiseX) < 58;
}
