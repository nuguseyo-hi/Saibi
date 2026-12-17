import {memo,type CSSProperties} from 'react';
import {CHAPEL_WIDTH,DOOR,LOWER,MEMORY,UPPER,VIEW_H,VIEW_W,chapelRealm,chapelScript,lamps,paperStairs} from './lastChapel';
import type {ChapelWord,LastChapelSave} from './lastChapel';
import {chapel} from './chapel';

const props='/assets/prologue/bell-tower/';
const dungeonArt='/assets/prologue/dungeon-v2/';
export const worldX=(x:number)=>x/VIEW_W*100+'%';
export const worldY=(y:number)=>y/VIEW_H*100+'%';
export const worldAt=(x:number,y:number)=>({left:worldX(x),top:worldY(y)});
const pin=(x:number,y:number)=>({left:worldX(x),top:worldY(y)});
const candles=[{x:555,y:UPPER},{x:1655,y:UPPER},{x:2460,y:UPPER},{x:3080,y:UPPER},
 {x:1500,y:LOWER},{x:1960,y:LOWER},{x:2240,y:LOWER},{x:2660,y:LOWER},{x:3310,y:LOWER},{x:3740,y:LOWER}];

export const ChapelBackdrop=memo(function ChapelBackdrop(){
 return <>
  <div className="lc-gallery-painting"/>
  <div className="lc-crypt-painting"/>
  <div className="lc-chapel-frieze" style={pin(500,85)}/>
  <div className="lc-chapel-frieze right" style={pin(3010,82)}/>
  <div className="lc-cut-paper-cutoff"/>
  {candles.map(({x,y})=><img key={x} src={props+'candle.webp'} className={y===LOWER?'lc-candle lc-crypt-candle':'lc-candle'} style={pin(x,y)} alt=""/>)}
 </>;
});

export function ChapelLighting({save,hover}:{save:LastChapelSave;hover:ChapelWord|null}){
 const realm=chapelRealm(save);
 return <svg className="lc-lighting" viewBox={`0 0 ${CHAPEL_WIDTH} 1100`} aria-hidden="true">
  <defs>
   <radialGradient id="lc-gold"><stop stopColor="#ffe49e" stopOpacity=".52"/><stop offset="1" stopColor="#db8a35" stopOpacity="0"/></radialGradient>
   <linearGradient id="lc-beam" x2="0" y2="1"><stop stopColor="#fff7bb" stopOpacity=".55"/><stop offset="1" stopColor="#ffc574" stopOpacity="0"/></linearGradient>
  </defs>
  {lamps.map(({id,x,y,prayer},i)=>{
   const lit=realm.light[i],bright=lit||realm.mirage,rest=y-70,wordY=prayer.y+10;
   return <g key={id} className={['lc-lamp',i===1&&'lc-crypt-lamp',hover===id&&'hover'].filter(Boolean).join(' ')}>
    {bright&&<><ellipse cx={x} cy={y+195} rx="252" ry="201" fill="url(#lc-gold)" opacity={lit?1:.7}/>
     <path d={`M${x-18} ${y+18}L${x-250} ${y+395}H${x+250}L${x+18} ${y+18}Z`} fill="url(#lc-beam)" opacity={.61}/></>}
    <path d={`M${x} ${rest}v65`} stroke="#9c744a" fill="none" strokeWidth="3"/>
    <path className="lc-red-thread" stroke={hover===id?'#ffa77d':'#a34050'} strokeWidth={hover===id?3.7:1.8}
     d={lit?`M${x+13} ${y+23}Q${x+36} ${y+107} ${prayer.x} ${wordY}`:`M${x+13} ${y+23}C${x+129} ${y+120} ${x-126} ${wordY-20} ${prayer.x} ${wordY}`}/>
    <path d={`M${x-21} ${y}h42l-8 30h-26z`} fill={bright?'#e6b972':'#342e42'} stroke={hover===id?'#ffc194':'#c59a5e'} strokeWidth="2.5"/>
    <circle cx={x} cy={y+12} r="6" fill={bright?'#fff4c4':'#5a5461'}/><path d={`M${x-27} ${y+30}h54`} stroke="#ca9a55" strokeWidth="3"/>
   </g>;
  })}
 </svg>;
}

export function ChapelRelics({save,cryptVisible,sunFall,loss}:{save:LastChapelSave;cryptVisible:boolean;sunFall:number;loss:number}){
 const realm=chapelRealm(save),gone=!realm.sun;
 return <>
  {cryptVisible&&<><div className="lc-sun-statue" style={{...pin(2450,682),opacity:gone?Math.max(0,1-sunFall):1,
   transform:gone?`translate(-50%, -50%) translateY(${sunFall*220}px) rotate(${sunFall*8}deg)`:undefined}} aria-hidden="true">
   <img src="/assets/prologue/theatre-v2/sun.webp" className="lc-sun-crown" alt=""/>
   <i className="lc-sun-body"/><img className="lc-sun-palm left" src={dungeonArt+'angel-hand.webp'} alt=""/>
   <img className="lc-sun-palm right" src={dungeonArt+'angel-hand.webp'} alt=""/>
   <span className="lc-sun-cord left"/><span className="lc-sun-cord right"/>
  </div>
  <div className="lc-votive-notes" style={{...pin(2460,670),opacity:gone?1:0}}>
   {chapelScript.notes.map((text,i)=><p key={text} style={{'--note':i} as CSSProperties}>{text}</p>)}
  </div>
  {[1780,1905,2065,2595,2690].map((x,i)=><div key={x} className={'lc-praying-print'+(realm.prayer?'':' bowed')} style={{...pin(x,LOWER-12),'--prayer':i} as CSSProperties}><i/><b/></div>)}</>}
  {!save.inspected&&<div className={'lc-mini-apostle'+(realm.mercy?'':' bowed')} style={pin(3000,UPPER-18)} aria-hidden="true">
   {realm.mercy&&<i/>}<img src={dungeonArt+'blond-side.webp'} alt=""/>
  </div>}
  {!realm.mercy&&loss>.15&&<div className="lc-loss lc-inscription" style={pin(3000,UPPER-222)}>
   {chapelScript.loss.map((line,i)=><p key={line} style={{opacity:loss>(i+1)*.14?1:0}}>{line}</p>)}
  </div>}
 </>;
}

const memoryWords=chapel.memory.prefix.split(/\s+/);
const afterWords=chapel.memory.suffix.split(/\s+/);
export function ChapelMemory({save,clock}:{save:LastChapelSave;clock:number}){
 const realm=chapelRealm(save),reveal=realm.dark?clock:0;
 const shown=Math.max(0,Math.floor((reveal-.65)*17)),fixed=save.seen.includes('darkness');
 return <>
  {realm.remaining<=2&&<div className="lc-doubts" style={{...pin(MEMORY.x,LOWER-255),opacity:realm.dark?1:realm.remaining===2?.16:.44}}>
   {chapelScript.doubts.map((sentence,i)=><p key={sentence} style={{'--note':i} as CSSProperties}>{sentence}</p>)}
  </div>}
  {realm.dark&&!save.inspected&&<div className="lc-memory-apostle lc-mini-apostle bowed" style={pin(MEMORY.x-205,LOWER-12)} aria-hidden="true"><img src={dungeonArt+'blond-side.webp'} alt=""/></div>}
  {(realm.dark||realm.mirage&&save.inspected)&&<article className="lc-memory lc-inscription" style={{...pin(MEMORY.x,LOWER-295),opacity:realm.mirage?.28:Math.max(.12,Math.min(1,reveal*1.8))}}>
   <p>{memoryWords.map((word,i)=><span key={i} style={{opacity:fixed||shown>i?1:0}}>{word} </span>)}</p>
   <p style={{visibility:fixed||shown>memoryWords.length?'visible':'hidden'}}>나는 이 <strong>{chapel.memory.word}</strong>{' '}
    {afterWords.map((word,i)=><span key={i} style={{opacity:fixed||shown>memoryWords.length+i?1:0}}>{word} </span>)}</p>
  </article>}
 </>;
}

export function ChapelStairs({save,built,forming,gray}:{save:LastChapelSave;built:number;forming:number;gray:boolean}){
 const realm=chapelRealm(save),visible=realm.stairs||realm.ghost||realm.trace;
 if(!visible)return null;
 const preview=gray&&realm.stairs;
 const building=realm.stairs&&!gray&&built<paperStairs.length;
 const step=paperStairs[Math.min(built,paperStairs.length-1)];
 return <>
  {(preview||building||realm.ghost)&&<svg className="lc-stair-thread" viewBox="0 0 960 430" style={{...pin(3520,LOWER-391),width:worldX(960),height:worldY(430)}} aria-hidden="true">
   <path d="M81 224c73 -39 119 130 221 101C480 274 558 173 844 67" fill="none" stroke="#b3495d" strokeWidth="3" strokeDasharray={preview?'7 10':undefined} opacity=".83"/>
  </svg>}
  {paperStairs.map((r,i)=>{
   const solid=realm.stairs&&!preview&&i<built, assembling=building&&i===built;
   return <div key={i} className={'lc-paper-step'+(solid?' solid':assembling?' assembling':preview||realm.ghost?' ink':' faint')} style={{
    ...pin(r.x,r.y),width:worldX(r.w),height:worldY(r.h),transform:assembling?`scaleX(${.25+.75*forming})`:undefined
   }} data-solid={solid||undefined} aria-hidden="true"/>;
  })}
  {building&&<div className="lc-paper-flight" style={{...pin(step.x+52,step.y),opacity:.96-forming*.4}}>
   {Array.from({length:7},(_,i)=><i key={i} style={{transform:`translate(${(i-3)*15*(1-forming)}px, ${-28-(i%3)*25*(1-forming)}px) rotate(${i*47}deg)`}}/>)}
  </div>}
  {realm.stairs&&(preview||built===paperStairs.length)&&<>
   <div className={'lc-paper-step'+(preview?' ink':' solid')} style={{...pin(DOOR.x-65,DOOR.y),width:worldX(180),height:worldY(35)}} aria-hidden="true"/>
   <div className="lc-door" style={pin(DOOR.x,DOOR.y)} aria-hidden="true"/>
  </>}
 </>;
}

export const ChapelStars=memo(function ChapelStars(){
 return <svg className="lc-star-map" viewBox="0 0 1280 540" aria-hidden="true">
  {Array.from({length:75},(_,i)=><circle key={i} cx={(i*163+107)%1280} cy={(i*61+42)%533} r={i%9===0?1.9:.9} opacity={.25+i%4*.17}/>)}
  <path d="M157 198L242 164L295 229L371 180M838 81L917 135L885 214L1022 255L1129 206" stroke="#87a9c2" strokeWidth="1" opacity=".47" fill="none"/>
  <circle cx="932" cy="168" r="130" fill="none" stroke="#789ab0" strokeWidth="1" opacity=".36"/>
 </svg>;
});
