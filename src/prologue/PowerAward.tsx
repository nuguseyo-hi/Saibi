import lessons from '../content/powerLessons.json';
import { fields } from '../domain/validation';
import { powers } from './DungeonHud';

const order = {insert:0, swap:2, seal:3};
for (const key of Object.keys(order) as (keyof typeof order)[])
  fields(lessons[key], ['line','keys','left','word','right'], key);

export function PowerAward({kind, close}: {kind:keyof typeof order; close:()=>void}) {
  const lesson = lessons[kind], i = order[kind];
  return <button className="power-award lesson" data-kind={kind} onClick={close}>
    <img alt="" src={import.meta.env.BASE_URL+'assets/prologue/hand.svg'}/>
    {kind==='insert'&&<img alt="" src={import.meta.env.BASE_URL+'assets/prologue/quill.svg'}/>}
    <small>권능 습득</small><strong>{['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][i]}. {powers[i][0]}</strong>
    {kind!=='insert'&&<div className="power-sample">{kind==='swap'?<div>{lesson.left}</div>:lesson.left} <b>{lesson.word}</b> {kind==='swap'?<b>{lesson.right}</b>:lesson.right}
      {kind==='seal' && <svg viewBox="0 0 24 24"><path d={powers[i][1]}/></svg>}
    </div>}
    <div>{lesson.line}</div><kbd>{lesson.keys}　◇</kbd>
  </button>;
}
