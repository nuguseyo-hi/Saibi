import copy from '../content/prologue/vestibule.json' with {type:'json'};
import {fields,record,fail} from '../domain/validation.ts';

export const lines=copy;
fields(copy,['title','sun','tail','firm','faith','middle','forbid'],'vestibule');
for(const group of [copy.intro,copy.door,copy.shake,copy.open,copy.praise]){
 if(!Array.isArray(group)||!group.length||group.some(line=>typeof line!=='string'||!line.trim()))fail('vestibule.lines');
}
export type Word='sun'|'firm'|'faith'|'forbid';
export type Lesson={stage:'sun'|'gate'|'passed'; erased:Word[]; shortcut:boolean};
export const firstLesson:Lesson={stage:'sun',erased:[],shortcut:false};
export function validLesson(v:unknown){
 if(!record(v)||!Array.isArray(v.erased)||typeof v.shortcut!=='boolean')return false;
 const words=v.erased;
 if(new Set(words).size!==words.length)return false;
 if(v.stage==='sun')return !v.shortcut&&words.every(w=>w==='sun');
 if(!words.every(w=>['firm','faith','forbid'].includes(w)))return false;
 return v.stage==='gate'||(v.stage==='passed'&&(words.includes('faith')||words.includes('forbid')));
}
export function gateFree(s:Lesson){
 return s.erased.includes('faith')||s.erased.includes('forbid');
}
export function editLesson(s:Lesson,word:Word):Lesson{
 if(s.stage==='passed'||(s.stage==='sun')!==(word==='sun'))return s;
 const erased=s.erased.includes(word)?s.erased.filter(w=>w!==word):[...s.erased,word];
 const next={...s,erased};
 if(!gateFree(next))next.shortcut=false;
 else if(!gateFree(s))next.shortcut=!s.erased.includes('firm')||word==='faith';
 return next;
}
