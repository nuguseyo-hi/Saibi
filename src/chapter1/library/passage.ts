import script from '../../content/chapter1/entrance.json' with { type: 'json' };
import { fields } from '../../domain/validation.ts';

fields(script, ['ban','stairs','silence','before','after','first','second','open','closed','oath','sealed'], 'entrance');
export const text = script;
export const span = 3840;
export const floor = 588;
export const steps = [
  { x: 1970, y: floor - 54, width: 170 },
  { x: 2140, y: floor - 108, width: 280 },
];
export const ban = { id:'ban', text:text.ban, x:827, y:386, w:146, h:42, entity:null, action:null };
export type Draft = 'book' | 'deny' | 'insert' | 'silent' | 'swap' | 'seal' | 'sealed';
export type Power = 'Q' | 'W' | 'F' | 'C' | 'R';
export type Site = Power | 'back' | 'book' | 'gate' | null;
export type Edit = 'read' | 'strike' | 'stairs' | 'silence' | 'exchange' | 'restore';
export function revisePassage(d: Draft, action: Edit): Draft {
  switch (action) {
    case 'read': return d === 'book' ? 'deny' : d;
    case 'strike': return d === 'deny' ? 'insert' : d;
    case 'stairs': return d === 'insert' ? 'swap' : d;
    case 'silence': return d === 'insert' ? 'silent' : d;
    case 'exchange': return d === 'swap' ? 'seal' : d;
    case 'restore': return d === 'seal' ? 'swap' : d === 'swap' || d === 'silent' ? 'insert' : d === 'insert' ? 'deny' : d;
  }
}
export function site(d: Draft, x: number, y: number): Site {
  if (x < 139) return 'back';
  if (d === 'book' && x >= 495) return 'book';
  if (d === 'deny' && x >= 670) return 'Q';
  if (d === 'insert' && x >= 1550) return 'W';
  if (d === 'silent' && x >= 1550) return 'R';
  if (d === 'insert' && x >= 700 && x <= 1050) return 'R';
  if (d === 'swap' && x >= 1630 && x < 1950) return 'R';
  if (d === 'swap' && x >= 2140 && y <= floor-104) return 'F';
  if (d === 'seal' && x >= 2140 && x < 2420) return 'R';
  if (d === 'seal' && x >= 3020) return 'C';
  return d === 'sealed' && x >= 3590 ? 'gate' : null;
}
export function boundary(d: Draft) {
  switch (d) {
    case 'book': case 'deny': return 900;
    case 'insert': case 'silent': return 1970;
    case 'swap': return 2420;
    case 'seal': return 3400;
    case 'sealed': return span - 20;
  }
}
