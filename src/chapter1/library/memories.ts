import { getDialogue } from '../../domain/scenario.ts';
import type { Chapter1Content, DoorId } from '../content.ts';
import type { Chapter1State } from '../rules.ts';

export interface DoorProgress { id: DoorId; open: boolean }

// The existing log records all mandatory lines, including in pre-fragment saves.
export function heard(c: Chapter1Content, s: Chapter1State) {
  const lines = new Set(s.log.filter(l => l.speaker === c.characterId).map(l => l.text));
  return c.memories.fragments.filter(f => f.night <= s.day && lines.has(getDialogue(c.scenario, f.source).text));
}

export function canRecall(c: Chapter1Content, s: Chapter1State, id: DoorId) {
  const door = c.memories.doors.find(d => d.id === id);
  return !!door && heard(c,s).some(f => f.id === door.answer)
    && (id !== 'vault' || s.guard <= c.rules.vaultAt);
}

export function reachDoor(c: Chapter1Content, s: Chapter1State, id: DoorId): Chapter1State | null {
  if (s.phase !== 'dungeon' || !s.entranceSealed || (s.door && !s.door.open)) return null;
  const index = c.memories.doors.findIndex(d => d.id === id);
  if (index < 0 || c.memories.doors[index-1]?.id !== s.door?.id) return null;
  return { ...s, door: { id, open:false } };
}

export function openDoor(c: Chapter1Content, s: Chapter1State, id: DoorId, word: string): Chapter1State | null {
  if (s.phase !== 'dungeon' || s.door?.id !== id || s.door.open || !canRecall(c,s,id)) return null;
  if (!c.memories.doors.some(d=>d.id === id && d.answer === word)) return null;
  return { ...s, door: { id, open:true } };
}
