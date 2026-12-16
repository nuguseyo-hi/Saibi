import type { Chapter1Content, FinaleLine } from './content.ts';
import type { Chapter1State } from './rules.ts';
import { directions } from './library/directions.ts';
import { complete, type Page } from './library/vault.ts';

export interface FinaleState {
  lineId: string | null;
  endingId: string | null;
  seenEndingIds: string[];
  mark?: number;
}

export function availableEndings(c: Chapter1Content, s: Chapter1State) {
  return c.finale.endings.filter(e => !e.requiresClue || s.clues.includes(e.requiresClue));
}

function reply(line:FinaleLine,mark?:number) {
  return mark===undefined?line:{...line,text:directions.final[mark]+' '+line.text};
}

function closingLines(c:Chapter1Content, s:Chapter1State): FinaleLine[] {
  if(s.door?.id!=='vault')return c.finale.lines;
  return [...c.library.vault.narration.map((text,i)=>({id:'vault_'+i,speaker:'narrator',text})), ...c.finale.lines];
}

export function finaleView(c: Chapter1Content, s: Chapter1State) {
  const ending = availableEndings(c, s).find(e => e.id === s.finale?.endingId);
  const lines = ending?.lines ?? closingLines(c,s);
  const index = lines.findIndex(l => l.id === s.finale?.lineId);
  return { ending, line: ending && index===0 ? reply(lines[index],s.finale?.mark) : lines[index], next: lines[index + 1] };
}

function display(s: Chapter1State, cursor: FinaleState, line: FinaleLine): Chapter1State {
  return { ...s, phase: 'finale', finale: { ...cursor, lineId: line.id },
    log: [...s.log, { speaker: line.speaker, text: line.text }] };
}

export function beginFinale(c: Chapter1Content, s: Chapter1State, page: Page): Chapter1State | null {
  if (s.day < 3 || s.guard > c.rules.vaultAt || (s.entranceSealed && !(s.door?.id === 'vault' && s.door.open))) return null;
  if (s.phase !== 'dungeon' || !s.identified || page.fields.length !== c.library.vault.slots.length
    || !complete(page) || !page.fields.every(f => f.crossed)) return null;
  if(page.mark!==undefined && (!Number.isInteger(page.mark) || !directions.final[page.mark]))return null;
  return display(s, { lineId: null, endingId: null, seenEndingIds: [], ...(page.mark===undefined?{}:{mark:page.mark}) }, closingLines(c,s)[0]);
}

export function advanceFinale(c: Chapter1Content, s: Chapter1State, expected: string): Chapter1State | null {
  const cursor = s.finale;
  if (s.phase !== 'finale' || !cursor || cursor.lineId !== expected) return null;
  const { line, next, ending } = finaleView(c, s);
  if (!line) return null;
  if (next) return display(s, cursor, next);
  const seen = cursor.seenEndingIds;
  return { ...s, finale: { ...cursor, lineId: null,
    seenEndingIds: ending && !seen.includes(ending.id) ? [...seen, ending.id] : seen } };
}

export function answerFinale(c: Chapter1Content, s: Chapter1State, id: string): Chapter1State | null {
  const cursor = s.finale;
  if (s.phase !== 'finale' || !cursor || cursor.endingId || cursor.lineId) return null;
  const ending = availableEndings(c, s).find(e => e.id === id);
  if (!ending) return null;
  return display({ ...s, log: [...s.log, { speaker: 'player', text: ending.choice }] },
    { ...cursor, endingId: id }, reply(ending.lines[0],cursor.mark));
}

export function revisit(s: Chapter1State): Chapter1State | null {
  if (s.phase !== 'finale' || !s.finale?.endingId || s.finale.lineId) return null;
  return { ...s, finale: { ...s.finale, endingId: null } };
}

export type CurtainStage = 'finale' | 'gallery' | 'afterword';

export function changeStage(s: Chapter1State, to: CurtainStage): Chapter1State | null {
  const f = s.finale;
  if (!f?.endingId || f.lineId !== null || !f.seenEndingIds.includes(f.endingId)) return null;
  const entering = to === 'gallery' && (s.phase === 'finale' || s.phase === 'afterword');
  const leaving = s.phase === 'gallery' && (to === 'afterword' || to === 'finale');
  return entering || leaving ? { ...s, phase: to } : null;
}
