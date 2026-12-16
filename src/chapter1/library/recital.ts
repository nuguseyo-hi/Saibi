import {canSpeak, type Cut} from './directions.ts';
import { chapter1 } from '../content.ts';

export const recital = chapter1.library.recital;
/** The two safe zones in the 2560px theatre. */
export const desks = [640, 1920];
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

export const sheltered = (x: number) => desks.some(at => Math.abs(x - at) <= 90);

export function praiseHits(x: number, height: number, praiseX: number) {
  return x > 210 && !sheltered(x) && height < 44 && Math.abs(x - praiseX) < 58;
}

export const bannerInk = { id: recital.edit.id, text: recital.edit.original,
  x: 592, y: 295, w: 96, h: 46, entity: null, action: null };

export function recitalSite(x: number) {
  return x < 139 ? 'back' : x > 2340 ? 'gate' : sheltered(x) ? (x < 1280 ? 0 : lectern) : null;
}

export type Performance = 'applause' | 'struck' | 'held' | 'recalled' | 'swapped' | 'sealed';
type Move = 'strike' | 'collect' | 'swap' | 'seal' | 'undo' | { insert: string };
const order: Performance[] = ['applause', 'struck', 'held', 'recalled', 'swapped', 'sealed'];

export function perform(state: Performance, move: Move, near: number | string | null, heard: string[], cuts: Cut[] = []): Performance {
  if (state === 'sealed') return state;
  if (move === 'undo') return order[Math.max(0, order.indexOf(state) - 1)];
  if (near === 0 && state === 'applause' && move === 'strike') return 'struck';
  if (near !== lectern) return state;
  if ((state === 'struck' || (state==='applause' && canSpeak(cuts))) && move === 'collect') return 'held';
  if (state === 'held' && typeof move === 'object' && move.insert === recital.fragment && heard.includes(move.insert)) return 'recalled';
  if (state === 'recalled' && move === 'swap') return 'swapped';
  if (state === 'swapped' && move === 'seal') return 'sealed';
  return state;
}
