import { chapter1 } from '../content.ts';

export const proof = chapter1.library.proof;
export const sourceDesk = proof.rows.findIndex(row => row.id === proof.edit.source);
export const desks = [365, 640, 915];

export function deskAt(x: number) {
  return desks.findIndex(center => Math.abs(x - center) <= 85);
}

export interface EditState {
  crossed: boolean;
  word: 'hidden' | 'held' | 'placed';
}
export interface RecordState extends EditState {
  seen: number[];
  order: string[];
}

export const initialRecord: RecordState = { crossed: false, word: 'hidden', seen: [], order: proof.initial };
export function proven(state: RecordState) {
  return proof.rows.every((row, i) => state.seen.includes(i) && row.id === state.order[i]);
}

export type EditAction = { type: 'strike' | 'restore' | 'insert' } | { type: 'collect'; desk: number };
type Action = { type: 'read'; index: number } | { type: 'swap'; from: number; to: number } | EditAction;

export function revise(state: RecordState, action: Action): RecordState {
  if (action.type === 'read') {
    const i = action.index;
    if (!proof.rows[i] || state.seen.includes(i)) return state;
    return { ...state, seen: [...state.seen, i] };
  }
  if (action.type !== 'swap') {
    if (!proven(state)) return state;
    return applyEdit(state, action, sourceDesk);
  }
  const { from, to } = action;
  if (proven(state) || state.seen.length !== proof.rows.length || from === to
    || !state.seen.includes(from) || !state.seen.includes(to)) return state;
  const order = [...state.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...state, order };
}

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
