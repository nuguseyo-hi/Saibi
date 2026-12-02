import data from '../content/prologue/altarBoss.json' with {type:'json'};
import {record} from '../domain/validation.ts';
import {wordCoverage} from './strikes.ts';
import type {InkStroke,InkWord} from './strikes.ts';
export type AltarLightId='light1'|'light2';
export type AltarInk=Record<AltarLightId,InkStroke>;
export const altarLightIds:AltarLightId[]=['light1','light2'];
export const altarLight=(id:AltarLightId)=>data.lights.find(l=>l.id===id)!;
export function altarLightWord(id:AltarLightId):InkWord {const l=altarLight(id);return {id,text:l.word,x:l.x,y:l.y+15,w:34,h:32,entity:'light',action:null};}
export const altarInkPark=(id:AltarLightId):InkStroke=>structuredClone(altarLight(id).inkPark);
export const altarInkAcross=(id:AltarLightId):InkStroke=>{const w=altarLightWord(id);return {a:{x:w.x-6,y:w.y},b:{x:w.x+w.w+6,y:w.y}};};
export const altarInkOff=(id:AltarLightId,s:InkStroke)=>wordCoverage(altarLightWord(id),s)==='full';
export const initialAltarInk=():AltarInk=>({light1:altarInkPark('light1'),light2:altarInkPark('light2')});
export function validAltarStroke(v:unknown,id:AltarLightId):v is InkStroke {
 if(!altarLightIds.includes(id)||!record(v)||Object.keys(v).length!==2)return false;
 const b=altarLight(id).inkBounds;
 const point=(p:unknown):p is {x:number;y:number}=>record(p)&&Object.keys(p).length===2&&typeof p.x==='number'&&typeof p.y==='number'&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h;
 return point(v.a)&&point(v.b)&&Math.hypot(v.b.x-v.a.x,v.b.y-v.a.y)>=30&&Math.hypot(v.b.x-v.a.x,v.b.y-v.a.y)<=500;
}
export function validAltarInk(v:unknown):v is AltarInk {return record(v)&&Object.keys(v).length===2&&altarLightIds.every(id=>validAltarStroke(v[id],id));}
for(const id of altarLightIds)if(!validAltarStroke(altarInkPark(id),id)||!validAltarStroke(altarInkAcross(id),id))throw new Error('제단 취소선 데이터 오류');
