import { chapter1 } from '../content.ts';

export const proof = chapter1.library.proof;
export const desks = [365, 640, 915];

export function deskAt(x: number) {
  return desks.findIndex(center => Math.abs(x - center) <= 85);
}

export interface RecordState {
  seen: number[];
  order: string[];
}

export const initialRecord: RecordState = { seen: [], order: proof.initial };
export function proven(state: RecordState) {
  return proof.rows.every((row, i) => state.seen.includes(i) && row.id === state.order[i]);
}

type Action = { type: 'read'; index: number } | { type: 'swap'; from: number; to: number };

export function revise(state: RecordState, action: Action): RecordState {
  if (action.type === 'read') {
    const i = action.index;
    if (!proof.rows[i] || state.seen.includes(i)) return state;
    return { ...state, seen: [...state.seen, i] };
  }
  const { from, to } = action;
  if (proven(state) || state.seen.length !== proof.rows.length || from === to
    || !state.seen.includes(from) || !state.seen.includes(to)) return state;
  const order = [...state.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...state, order };
}
