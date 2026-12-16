import text from '../../content/chapter1/directions.json' with { type: 'json' };
import { fields } from '../../domain/validation.ts';

export const cues = {
  entrance:['slow','heavy'], stairs:['exact','alone','deadline','flight'],
  proof:['everyone','solution','direct','prove'],
  audience:['all','crowd','constant','hot','clap'],
  jury:['perfect','reply','student','high','access'],
  speech:['self','great','paper','proud','read'],
  vault:['never','depend','solo'],
} as const;
export type Cue = keyof typeof cues;
export type Cut = typeof cues[Cue][number];
export const directions = text;
fields(text, [...Object.keys(cues),'stamp','weight','echo','accuse','jeer'], 'directions');
for (const id of Object.keys(cues) as Cue[]) {
  if (text[id].match(/\[[^\[\]]+\]/g)?.length !== cues[id].length) throw Error('directions.'+id);
}
for (const lines of [text.marks,text.final]) {
  if (!Array.isArray(lines) || lines.length !== 3 || lines.some(s=>typeof s!=='string'||!s.trim())) throw Error('directions.vault');
}
export const limit = (id:Cue) => id==='entrance'?1:id==='stairs'||id==='proof'?2:3;
export function cross(id:Cue, cuts:Cut[], index:number, reserved=0) {
  const word = cues[id][index];
  if (!word || cuts.includes(word) || cuts.length+reserved>=limit(id)) return cuts;
  return [...cuts,word];
}
export const vaultMark = (cuts:Cut[]) => cues.vault.findIndex(id=>id===cuts.at(-1));
export function canSpeak(cuts:Cut[]) {
  return (cuts.includes('self') || cuts.includes('proud')) && !cuts.includes('paper') && !cuts.includes('read');
}
export function podiumHeight(cuts:Cut[]) {
  if (cuts.includes('access')) return 0;
  if (cuts.includes('high')) return 48;
  if (cuts.includes('perfect') && !cuts.includes('student') && !cuts.includes('crowd')) return 100;
  return 210;
}
