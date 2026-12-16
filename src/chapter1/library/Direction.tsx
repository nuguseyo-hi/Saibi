import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {cross,cues,directions,limit,type Cue,type Cut} from './directions';
import './direction.css';

export function useDirection(id:Cue, active:boolean, reserved=0) {
  const [cuts,set] = useState<Cut[]>([]);
  const [aim,point] = useState<number|null>(null);
  const [full,warn] = useState(false);
  const held = active && aim!==null;
  const cancel=()=>point(null);
  useEffect(()=>{
    const end=(e:globalThis.KeyboardEvent)=>{if(e.code==='KeyQ')cancel();};
    window.addEventListener('keyup',end);
    window.addEventListener('blur',cancel);
    return ()=>{ window.removeEventListener('keyup',end);window.removeEventListener('blur',cancel); };
  },[]);
  useEffect(()=>{if(!active)cancel();},[active]);
  useEffect(()=>{if(full){const timer=setTimeout(()=>warn(false),460);return ()=>clearTimeout(timer);}},[full]);
  function strike(i:number) {
    if(!held)return;
    const next=cross(id,cuts,i,reserved);
    if(next===cuts)warn(true);
    else set(next);
  }
  function key(e:KeyboardEvent) {
    if(!active||e.altKey||e.ctrlKey||e.metaKey||!(e.target as HTMLElement).matches('.archive-world'))return;
    if(e.code==='KeyQ'&&!e.repeat)point(-1);
    if(!held)return;
    if(e.key==='Escape')cancel();
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const n=cues[id].length;
      point(((aim??0)+(e.key==='ArrowLeft'?-1:1)+n)%n);
    }else if(aim!==-1&&e.key==='Enter'&&!e.repeat)strike(aim!);
    else return;
    e.preventDefault();e.stopPropagation();
  }
  return {id,held,aim,full,cuts,reserved,key,strike,active,undo:()=>set(c=>c.slice(0,-1))};
}

export function Direction({ink}:{ink:ReturnType<typeof useDirection>}) {
  const [path,draw]=useState<number[][]>([]);
  const start=useRef<number[]|null>(null);
  const {id,held,aim,full,cuts,reserved,active}=ink;
  useEffect(()=>{start.current=null;draw([]);},[held,id]);
  if(!active)return null;
  function pos(e:PointerEvent<HTMLDivElement>) {
    const box=e.currentTarget.getBoundingClientRect();
    return [e.clientX-box.left,e.clientY-box.top];
  }
  return <div className="direction" data-cue={id} data-aim={held} data-full={full}
    onPointerDown={e=>{
      if(!held||!e.isPrimary||e.button!==0)return;
      e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
      start.current=pos(e);draw([start.current]);
    }}
    onPointerMove={e=>{if(start.current&&e.isPrimary){const p=pos(e);draw(prev=>[...prev.slice(-255),p]);}}}
    onLostPointerCapture={()=>{start.current=null;draw([]);}}
    onPointerUp={e=>{
      if(!start.current||!e.isPrimary||!held)return;
      const bar=e.currentTarget.getBoundingClientRect();
      const [x,y]=start.current,[u,v]=pos(e);
      const trace=[...path,[u,v]];
      const targets=Array.from(e.currentTarget.querySelectorAll('b'));
      const hits=targets.map((el,i)=>{
        const r=el.getBoundingClientRect(), l=r.left-bar.left;
        const crossed=[.23,.5,.77].every(f=>{
          const at=l+r.width*f;
          return trace.some(([a,b],j)=>{
            if(!j)return false;
            const [c,d]=trace[j-1];
            if(a===c||(a-at)*(c-at)>0)return false;
            const yy=d+(b-d)*(at-c)/(a-c);
            return yy>=r.top-bar.top&&yy<=r.bottom-bar.top;
          });
        });
        return crossed ? i : -1;
      }).filter(i=>i>=0);
      if(hits.length===1&&Math.abs(u-x)>Math.abs(v-y))ink.strike(hits[0]);
    }}>
    {directions[id].split(/\[|\]/).map((s,i)=>i%2===0?s:
      <b key={i} data-cut={cuts.includes(cues[id][(i-1)/2])} data-focus={aim===(i-1)/2}>{s}</b>)}
    <i>{'◆'.repeat(cuts.length+reserved)}{'◇'.repeat(Math.max(0,limit(id)-cuts.length-reserved))}</i>
    {path.length>0&&<svg><polyline points={path.join(' ')}/></svg>}
  </div>;
}

export function Imprint({text}:{text:string}) {
  return <div className="imprint" role="status"><span>{text}</span><strong>刻</strong></div>;
}
