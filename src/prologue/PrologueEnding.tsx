import {useEffect,useRef} from 'react';
import './prologueEnding.css';

export function PrologueEnding({name,line,caption,onTitle}:{
 name:string;line:string;caption:string;onTitle:()=>void;
}){
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[]);
 return <section className="pro-ending" aria-labelledby="pro-ending-title">
  <div className="pro-ending-stage" aria-hidden="true">
   <img className="pro-ending-ruins" src="/assets/prologue/ruins-v2/background.webp" alt=""/>
   <img className="pro-ending-apostle" src="/assets/prologue/arrival/apostle.webp" alt=""/>
   <div className="pro-ending-curtain"><i/><i/></div>
  </div>
  <div className="pro-ending-card">
   <p className="pro-ending-caption">{caption}</p>
   <h1 id="pro-ending-title" tabIndex={-1} ref={heading}>최초의 사도</h1>
   <p className="pro-ending-name">{name}</p>
   <p className="pro-ending-line">{line}</p>
   <button onClick={onTitle}>타이틀로 돌아가기</button>
  </div>
 </section>;
}
