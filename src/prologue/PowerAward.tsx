import lessons from '../content/powerLessons.json';
import { fields } from '../domain/validation';
import { powers } from './DungeonHud';

const order = {insert:0, denial:1, swap:2, seal:3};
for (const key of Object.keys(order) as (keyof typeof order)[])
  fields(lessons[key], ['line','keys','left','word','right'], key);

export const insertionLines=lessons.insert;
fields(insertionLines,['intro','second','aside'],'insert');

export function PowerAward({kind, close}: {kind:keyof typeof order; close:()=>void}) {
  const lesson = lessons[kind], i = order[kind];
  if(kind==='insert'||kind==='denial')return <button className="insert-gift" onClick={close}>
    <svg className="gift-hand" viewBox="0 0 1000 600" aria-hidden="true">
      <g transform="translate(500 585) rotate(-30)">
        <path fill="#902635" stroke="#421925" strokeWidth="4" d="M0-150Q-60-210-63-283L-36-266-65-301Q-77-404-24-479L-21-431-12-496Q7-534 0-561Q73-498 72-383L47-360 72-368Q66-329 48-298L21-274 46-282Q41-212 0-150Z"/>
        <path fill="#ca5146" d="M0-160Q-13-334 0-540Q64-463 62-391L28-344 60-354 8-265Z"/>
        <path stroke="#e8a86e" strokeWidth="3" fill="none" d="M-47-390L0-321 35-415M-46-328L0-249 47-335M-47-273L0-202 25-258"/>
        <path fill="#f4ce80" d="M0-503Q-15-237-8-58H8Z"/>
        <path fill="#fcd893" stroke="#573425" strokeWidth="3" d="M-10-66H10L18-42 0 0-18-42Z"/>
        <path stroke="#502a1a" strokeWidth="3" d="M0-42V0"/><circle cy="-42" r="5" fill="#502a1a"/>
      </g>
      <image href={import.meta.env.BASE_URL+'assets/prologue/theatre-v2/hand-r.webp'}
        width="807" height="392" transform="translate(373 370) rotate(-21) translate(-145 -316)"
        style={{filter:'grayscale(1) brightness(1.11)'}}/>
    </svg>
    <span className="gift-paper">
      <small>권능 습득</small><strong>{kind==='insert'?'Ⅰ. 삽입':'Ⅱ. 부정'}</strong>
      <span>{lesson.line}</span><kbd>{lesson.keys}　◇</kbd>
    </span>
  </button>;
  return <button className="power-award lesson" data-kind={kind} onClick={close}>
    <img alt="" src={import.meta.env.BASE_URL+'assets/prologue/hand.svg'}/>
    <small>권능 습득</small><strong>{['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][i]}. {powers[i][0]}</strong>
    <div className="power-sample">{kind==='swap'?<div>{lesson.left}</div>:lesson.left} <b>{lesson.word}</b> {kind==='swap'?<b>{lesson.right}</b>:lesson.right}
      {kind==='seal' && <svg viewBox="0 0 24 24"><path d={powers[i][1]}/></svg>}
    </div>
    <div>{lesson.line}</div><kbd>{lesson.keys}　◇</kbd>
  </button>;
}
