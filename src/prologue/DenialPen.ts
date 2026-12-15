import Phaser from 'phaser';
import {settleInk} from './powers';
import type {Point} from '../dungeon/model';
import type {InkWord,InkStroke} from './strikes';

type Target={words:InkWord[];commit:(line:InkStroke)=>void};
export function parked(line:InkStroke,park:InkStroke){
 return line.a.x===park.a.x&&line.a.y===park.a.y&&line.b.x===park.b.x&&line.b.y===park.b.y;
}

export function paintInk(g:Phaser.GameObjects.Graphics,s:InkStroke){
 const {a,b}=s;
 g.lineStyle(9,0x781221,.92).lineBetween(a.x,a.y,b.x,b.y);
 g.lineStyle(5,0xda302b,.95).lineBetween(a.x,a.y-1,b.x,b.y+1);
 g.fillStyle(0x991321).fillCircle(a.x,a.y,5).fillCircle(b.x,b.y,3);
}

/** Transient tool. Only mouse-up on a valid trace reaches the game store. */
export class DenialPen{
 private points:Point[]=[];
 private art:Phaser.GameObjects.Graphics;
 private host:HTMLElement;
 private active:Target|null=null;
 private audio?:AudioContext;
 get held(){return !!this.active;}
 constructor(private scene:Phaser.Scene,private target:()=>Target|undefined){
  const canvas=scene.game.canvas;
  this.host=canvas.parentElement!;
  this.art=scene.add.graphics().setDepth(65);
  this.host.addEventListener('keydown',this.key,true);
  window.addEventListener('keyup',this.upKey,true);
  window.addEventListener('blur',this.cancel);
  this.host.addEventListener('blur',this.cancel);
  canvas.addEventListener('pointerdown',this.down,true);
  window.addEventListener('pointermove',this.move,true);
  window.addEventListener('pointerup',this.up,true);
  window.addEventListener('pointercancel',this.cancel);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
   this.cancel();
   this.host.removeEventListener('keydown',this.key,true);
   window.removeEventListener('keyup',this.upKey,true);
   window.removeEventListener('blur',this.cancel);
   this.host.removeEventListener('blur',this.cancel);
   canvas.removeEventListener('pointerdown',this.down,true);
   window.removeEventListener('pointermove',this.move,true);
   window.removeEventListener('pointerup',this.up,true);
   window.removeEventListener('pointercancel',this.cancel);
   void this.audio?.close();
  });
 }
 private key=(e:KeyboardEvent)=>{
  if(this.held&&e.key==='Escape'){e.stopImmediatePropagation();this.cancel();return;}
  if(e.code!=='KeyQ'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
  const target=this.target();if(!target)return;
  e.preventDefault();e.stopImmediatePropagation();
  this.active=target;
  this.host.classList.add('denying');
  this.redraw();
 };
 private upKey=(e:KeyboardEvent)=>{if(e.code==='KeyQ')this.cancel();};
 cancel=()=>{
  if(!this.active)return;
  this.active=null;this.points=[];this.host.classList.remove('denying');this.art.clear();
 };
 private point(e:PointerEvent):Point{
  const r=this.scene.game.canvas.getBoundingClientRect();
  return this.scene.cameras.main.getWorldPoint((e.clientX-r.left)*1280/r.width,(e.clientY-r.top)*720/r.height);
 }
 private down=(e:PointerEvent)=>{
  if(!this.active||e.button!==0||!e.isPrimary)return;
  e.preventDefault();e.stopImmediatePropagation();
  this.points=[this.point(e)];this.redraw();
  if(typeof AudioContext!=='undefined'){
   this.audio??=new AudioContext();
   const ctx=this.audio,src=ctx.createBufferSource(),buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.22),ctx.sampleRate);
   const samples=buf.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*.13*(1-i/samples.length);
   src.buffer=buf;src.connect(ctx.destination);src.start();
  }
 };
 private move=(e:PointerEvent)=>{
  if(!this.points.length||!e.isPrimary)return;
  const p=this.point(e),last=this.points[this.points.length-1];
  if(Math.hypot(p.x-last.x,p.y-last.y)<2)return;
  if(this.points.length>=512)this.points=this.points.filter((_,i)=>i%2===0);
  this.points.push(p);this.redraw();
 };
 private redraw(){
  const g=this.art.clear();
  if(!this.active)return;
  for(const w of this.active.words){
   g.lineStyle(2,0xffc571,.9).strokeRoundedRect(w.x-5,w.y-w.h/2-3,w.w+10,w.h+6,4);
  }
  for(let i=1;i<this.points.length;i++){
   const a=this.points[i-1],b=this.points[i];
   g.lineStyle(7+Math.sin(i*.6),0xcc1822).lineBetween(a.x,a.y,b.x,b.y);
   g.fillStyle(0xc21621).fillCircle(b.x,b.y,4);
  }
 };
 private up=(e:PointerEvent)=>{
  if(!this.active||!this.points.length||!e.isPrimary||e.button!==0)return;
  const r=this.scene.game.canvas.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom||!this.target()){this.cancel();return;}
  this.points.push(this.point(e));
  const line=settleInk(this.points,this.active.words);
  this.points=[];this.redraw();
  if(line){
   const commit=this.active.commit;
   this.cancel();
   commit(line);
  }
  else this.host.animate([{opacity:.72},{opacity:1}],{duration:170});
 };
}
