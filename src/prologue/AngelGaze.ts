import Phaser from 'phaser';
import {FLOOR_Y, type AttackFrame} from './altarBoss';
import type {Point} from '../dungeon/model';

// Four samples per stage pixel. Trace only the openings in altar.webp so the
// printed lids, lashes and the deep shadow on the far side stay in front.
const eyes=[
 {x:111,y:99,angle:.34,scale:1,aperture:'M72 84 Q115 79 156 115 Q109 124 72 84Z'},
 {x:274,y:183,angle:.55,scale:.68,aperture:'M252 164 Q277 170 299 188 Q278 209 252 177Z'}
];

export class AngelGaze {
 private readonly texture:Phaser.Textures.CanvasTexture;
 private readonly image:Phaser.GameObjects.Image;
 private readonly lids=eyes.map(eye=>new Path2D(eye.aperture));
 private horizontal=0;
 private vertical=0;
 private light=0;
 private last='';

 constructor(scene:Phaser.Scene){
  const key='altar-gaze';
  const existing=scene.textures.get(key);
  this.texture=existing instanceof Phaser.Textures.CanvasTexture
    ? existing
    : scene.textures.createCanvas(key,400,240)!;
  this.image=scene.add.image(685,80,key).setOrigin(0).setScale(.25).setDepth(2.5).setVisible(false);
 }

 update(frame:AttackFrame,player:Point,dt:number,reduced:boolean){
  if(reduced||frame.phase==='off'){
   this.image.setVisible(false);
   this.last='';
   return;
  }
  if(dt<=0)return;
  const aiming=frame.phase==='warning'||frame.phase==='strike'?frame.rect:null;
  const x=aiming?aiming.x+aiming.w/2:player.x;
  const y=aiming?FLOOR_Y:player.y-34;
  const dx=x-733,dy=y-115;
  const length=Math.max(1,Math.hypot(dx,dy));
  const ease=1-Math.exp(-dt/(aiming?72:170));
  this.horizontal+=((dx*.925+dy*.38)/length-this.horizontal)*ease;
  this.vertical+=((dy*.925-dx*.38)/length-this.vertical)*ease;
  const intensity=aiming?frame.progress:0;
  this.light+=(intensity-this.light)*(1-Math.exp(-dt/75));
  const stamp=[this.horizontal,this.vertical,this.light].map(v=>Math.round(v*64)).join('/');
  if(stamp===this.last)return;
  this.last=stamp;
  const c=this.texture.context;
  c.clearRect(0,0,400,240);
  eyes.forEach(({x,y,angle,scale},i)=>{
   c.save();
   c.clip(this.lids[i]);
   c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
   const paper=c.createLinearGradient(0,-14,0,16);
   paper.addColorStop(0,'#472d1c');paper.addColorStop(.58,i?'#ad8960':'#ebcf9f');paper.addColorStop(1,'#86603b');
   c.fillStyle=paper;c.fillRect(-60,-40,120,80);
   c.translate(this.horizontal*23,this.vertical*7-4);
   const disk=(radius:number,fill:string)=>{
    c.fillStyle=fill;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fill();
   };
   disk(21,'#1f1613');
   disk(18,'#6b4225');
   c.strokeStyle='#291a16';c.lineWidth=1.5;
   for(let n=0;n<32;n++){
    c.beginPath();c.moveTo(10,0);c.lineTo(15+n%4,0);c.stroke();c.rotate(Math.PI/16);
   }
   c.globalAlpha=this.light*.72;
   disk(17,'#ffb936');
   c.globalAlpha=1;
   disk(12-this.light*3,'#160f0f');
   c.translate(-6,-4);disk(3.6+this.light*2,'#ffebbc');
   c.restore();
  });
  this.texture.refresh();
  this.image.setVisible(true);
 }
}
