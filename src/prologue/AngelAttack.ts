import Phaser from 'phaser';
import {altarBoss, FLOOR_Y, type AttackFrame} from './altarBoss';

const tau=Math.PI*2;
const {warningMs,activeMs,restMs,warmupMs}=altarBoss.attack;
const clamp=(n:number)=>Phaser.Math.Clamp(n,0,1);
const smooth=(n:number)=>n*n*(3-2*n);

// Rasterise the gilded sundial and translucent light once, independently of frame rate.
function textures(scene:Phaser.Scene){
 const make=(key:string,w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void)=>{
  if(scene.textures.exists(key))return;
  const t=scene.textures.createCanvas(key,w,h)!;
  draw(t.context);t.refresh();
 };
 make('judgment-dial',640,640,c=>{
  c.translate(320,320);
  const circle=(r:number)=>{c.beginPath();c.arc(0,0,r,0,tau);c.stroke();};
  const ink=c.createRadialGradient(0,0,0,0,0,319);
  ink.addColorStop(0,'#fff4a7');ink.addColorStop(.36,'#ae4219ed');
  ink.addColorStop(.92,'#410d17ed');ink.addColorStop(1,'#31051100');
  c.fillStyle=ink;c.fillRect(-320,-320,640,640);
  c.strokeStyle='#ffe8a3';c.lineWidth=6;circle(302);circle(213);
  c.lineWidth=3;circle(282);circle(199);circle(102);
  for(let i=0;i<32;i++){
   c.rotate(tau/32);
   c.beginPath();c.moveTo(-23,249);c.lineTo(0,219);c.lineTo(23,249);c.lineTo(0,278);c.closePath();c.stroke();
   c.fillStyle='#ffdf7a';c.beginPath();c.arc(0,249,6,0,tau);c.fill();
   c.beginPath();c.moveTo(-11,63);c.lineTo(0,i%2?145:197);c.lineTo(11,63);c.fill();
  }
 });
 make('judgment-light',384,512,c=>{
  const g=c.createLinearGradient(0,0,384,0);
  for(const [i,a] of [0,.54,.23,.46,.38,.68,.39,.47,.24,.54,0].entries())
   g.addColorStop(i/10,'rgba(255,205,97,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,384,512);
  for(let i=1;i<64;i++){
   c.fillStyle='rgba(255,250,199,'+(.11+.11*Math.cos(i*13))+')';
   c.fillRect(i*6,0,1+i%4,512);
  }
  c.globalCompositeOperation='destination-in';
  const fade=c.createLinearGradient(0,0,0,512);
  fade.addColorStop(0,'#fff9');fade.addColorStop(.86,'#fff');fade.addColorStop(1,'#ffff');
  c.fillStyle=fade;c.fillRect(0,0,384,512);
 });
 make('judgment-flare',256,256,c=>{
  const g=c.createRadialGradient(128,128,0,128,128,128);
  g.addColorStop(0,'#fffee7');g.addColorStop(.2,'#ffdb74cb');g.addColorStop(1,'#ff960000');
  c.fillStyle=g;c.fillRect(0,0,256,256);
 });
}

// Use the attack clock even during slow motion and pause. No independent damage timer.
export class AngelAttack {
 private hand:Phaser.GameObjects.Image;
 private shadow:Phaser.GameObjects.Image;
 private dial:Phaser.GameObjects.Image;
 private beam:Phaser.GameObjects.Image;
 private flare:Phaser.GameObjects.Image;
 private dust:Phaser.GameObjects.Graphics;
 private threads:Phaser.GameObjects.Graphics;
 constructor(scene:Phaser.Scene){
  textures(scene);
  const sprite=(key:string,z:number)=>scene.add.image(0,0,key).setDepth(z).setVisible(false);
  this.shadow=sprite('judgment-hand',7.1).setTintFill(0x190a12).setOrigin(.5,1);
  this.hand=sprite('judgment-hand',7.2).setOrigin(.5,1);
  this.dial=sprite('judgment-dial',6.2);
  this.beam=sprite('judgment-light',6).setOrigin(.5,1).setBlendMode(Phaser.BlendModes.ADD);
  this.flare=sprite('judgment-flare',9).setBlendMode(Phaser.BlendModes.ADD);
  this.dust=scene.add.graphics().setDepth(9);
  this.threads=scene.add.graphics().setDepth(6);
 }
 draw(frame:AttackFrame,elapsed:number,column:boolean,reduced:boolean,timing?:{age:number;active:number;harmless:boolean}){
  const {rect:r,phase}=frame;
  this.dust.clear();this.threads.clear();
  const t=timing?.age??(elapsed-warmupMs)%(warningMs+activeMs+restMs)-warningMs;
  const active=timing?.active??activeMs;
  const rest=phase==='rest',hit=phase==='strike';
  const release=clamp((t-active)/420);
  const visible=!!r&&(!rest||(!reduced&&release<1));
  this.hand.setVisible(visible&&!column);this.shadow.setVisible(visible&&!column);
  this.dial.setVisible(visible);this.flare.setVisible(visible);this.beam.setVisible(visible);
  if(!visible||!r)return;
  const x=r.x+r.w/2,y=FLOOR_Y,p=frame.progress;
  const fade=1-release,burst=hit&&!reduced?1-t/active:0;
  const glow=timing?.harmless?.37:hit?1:rest?fade*.45:.26+.55*p;
  this.dial.setPosition(x,y-3).setDisplaySize(r.w,40+glow*12).setAlpha(fade);
  this.beam.setTint(timing?.harmless?0xd4c0ae:0xffffff).setDepth(column?7.6:6).setPosition(x,y).setDisplaySize(r.w,r.h).setAlpha(hit?(reduced ? .40 : (column ? .54 : .76)+burst*.22):glow*.36);
  this.flare.setPosition(x,y-4).setDisplaySize(r.w*(1.15+burst),52+burst*130).setAlpha(glow);
  if(!column){
   // The wrist hangs from two threads, lifts in anticipation, then lands on the first active frame.
   const lift=smooth(clamp((p-.52)/.35)),drop=clamp((p-.87)/.13)**3;
   const tip=reduced?(hit?y:y-98):y-113*(1-drop)-27*(lift-drop)-90*(1-clamp(p*4))**2-235*smooth(release);
   const cx=x+8+(reduced?0:12*(1-drop)),w=r.w*.90;
   const alpha=fade*(reduced?1:clamp(p*6));
   this.hand.setDisplaySize(w,w*1.5).setPosition(cx,tip).setAlpha(alpha);
   this.shadow.setDisplaySize(w,w*1.5).setPosition(cx+5,tip+7).setAlpha(.62*alpha);
   for(const dx of [-26,39]){
    this.threads.lineStyle(3,0x341410,alpha).lineBetween(cx+dx,0,cx+dx,tip-w*1.4);
    this.threads.lineStyle(1,0xe2bc7c,alpha).lineBetween(cx+dx,0,cx+dx,tip-w*1.4);
   }
  }
  for(const edge of [r.x,r.x+r.w]){
   const h=hit?r.h:24+44*p;
   this.dust.lineStyle(3,0x5b1613,fade*.8).lineBetween(edge,y,edge,y-h);
   this.dust.lineStyle(1,0xffedaa,fade).lineBetween(edge,y,edge,y-h);
   this.star(edge,y-6,7+glow*3,fade);
  }
  if(reduced)return;
  for(let i=0;i<32;i++){
   const seed=(i*.618034)%1;
   if(phase==='warning'){
    const q=(p+seed)%1;
    this.star(r.x+((i*17)%32+.5)*r.w/32,y-q*(column?240:85),1+i%3,Math.sin(q*Math.PI)*p);
   }else{
    const q=t/720,dx=(seed-.5)*r.w;
    this.star(x+dx*(.4+q*1.35),y-q*(180+i%7*55)+q*q*295,2+i%4,fade*(1-q));
   }
  }
 }
 private star(x:number,y:number,size:number,a:number){
  const g=this.dust.fillStyle(0xffedab,a);
  g.fillTriangle(x-size*.56,y,x,y-size,x+size*.56,y);
  g.fillTriangle(x-size*.56,y,x,y+size,x+size*.56,y);
  g.fillStyle(0xfffceb,a).fillEllipse(x,y,size*1.7,size*.24);
 }
}
