import data from '../content/prologue/backstage.json' with {type:'json'};
import {fields,fail,safeId} from '../domain/validation.ts';
import {physics} from './sideScroll.ts';

export const stage=data;
const {platforms,checkpoints,lines}=stage;
fields(lines,'wake strings walk moved box jump books gap lift ride almost fall again retryGap retryLift quick door open change play'.split(' '),'backstage.lines');
fields(stage,['title','help'],'backstage');
const ids=['wings','crate','aisle','folio','atlas','ledger','landing','lift','curtain'];
const stops=['wings','aisle','ledger','landing','curtain'];
if(platforms.length!==ids.length||checkpoints.length!==stops.length||
   ![stage.width,stage.exit,stage.liftTravel,stage.cycle].every(n=>Number.isFinite(n)&&n>0)||
   platforms.some((p,i)=>!safeId(p.id)||p.id!==ids[i]||![p.left,p.right,p.top].every(Number.isFinite)||
     p.left<(platforms[i-1]?.right??0)||p.right<=p.left||p.right>stage.width||p.top<150||p.top>640)||
   platforms[7].right+stage.liftTravel>=platforms[8].left||stage.exit<=platforms[8].left||stage.exit>=stage.width||
   checkpoints.some((s,i)=>s.id!==stops[i]||!platforms.some(p=>p.id===s.id&&s.x>p.left&&s.x<p.right&&Number.isFinite(s.x))))
  fail('backstage.layout');

export function checkpointIndex(id:unknown){return checkpoints.findIndex(c=>c.id===id)}
export const firstStop=checkpoints[0].id;
export const lastStop=checkpoints[checkpoints.length-1].id;
export const liftOffset=(time:number)=>stage.liftTravel*(1-Math.cos(2*Math.PI*time/stage.cycle))/2;
export type Line=keyof typeof lines;
const half=physics.bodyWidth/2;
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));

// Coordinates are measured at the feet on a 1280 × 720 stage. Only safe landings persist.
export class Rehearsal {
  x=0; y=0; vy=0; direction=1; walking=false;
  camera=0; time=0; ground=''; stop:number;
  intro=0; rescue=0; opening=0; falls=0;
  line:Line|null=null;
  private until=0;
  private uninterrupted:boolean;
  private seen=new Set<Line>();
  private buffered=0;
  private grace=0;
  private helpAt=0;
  private lastProgress=0;
  private farthest=0;
  keys=new Set<string>();
  constructor(id:string){
    this.stop=checkpointIndex(id);
    this.uninterrupted=this.stop===0;
    this.reset();
    this.camera=this.goal;
    if(!this.stop){this.intro=3500;this.say('wake',1700)}
  }
  private reset(){
    const point=checkpoints[this.stop];
    this.ground=point.id;this.x=point.x;
    this.y=platforms.find(p=>p.id===point.id)!.top;
    this.vy=this.buffered=this.grace=0;
    this.walking=false;this.direction=1;
    this.lastProgress=this.time;this.farthest=this.x;
  }
  get goal(){return clamp(this.x-465,0,stage.width-1280)}
  get near(){return this.ground==='curtain'}
  get lift(){return liftOffset(this.time)}
  speech=0;
  advanceSpeech(){
    if(!this.speech)return;
    if(this.speech===3){this.speech=0;this.line=null;this.opening=1;this.release();return}
    this.line=++this.speech===2?'change':'play';
  }
  exitTime=0;
  get exiting(){return this.exitTime>0}
  get moving(){return !this.speech&& !this.intro&&!this.rescue&&!this.exiting&&(!this.opening||this.opening>=1550)}
  get prompt(){
    if(!this.moving)return '';
    if(this.opening)return 'D';
    if(this.near)return 'E';
    if(!this.ground)return '';
    if(!this.stop&&!this.seen.has('moved'))return 'A · D';
    if(this.ground==='lift')return this.lift>246?'Space':'';
    if((this.x>450&&this.x<660)||(this.x>983&&this.x<1500)||this.ground==='ledger'||this.ground==='landing')return 'Space';
    return '';
  }
  private say(key:Line,duration=2650,repeat=false){
    if(!repeat&&this.seen.has(key))return;
    this.seen.add(key);this.line=key;this.until=this.time+duration;
  }
  release(){this.keys.clear();this.buffered=0}
  press(code:string){
    this.keys.add(code);
    if(!this.moving)return;
    if(code==='Space')this.buffered=145;
    if(code==='KeyE'&&!this.opening&&this.near){this.speech=1;this.line='open';this.release()}
  }
  private narrate(){
    if(this.x>this.farthest+24){this.lastProgress=this.time;this.farthest=this.x}
    if((this.stop||this.seen.has('moved'))&&this.time-this.lastProgress>6800&&this.time>this.helpAt){
      this.helpAt=this.time+11500;
      this.say((['box','books','retryGap','retryLift','door'] as const)[this.stop],3500,true);
    }
    if(!this.stop){
      if(Math.abs(this.x-checkpoints[0].x)>40)this.say('moved');
      if(this.x>405)this.say('box');
      if(!this.seen.has('moved')&&this.time>5300)this.say('walk');
    }
    if(this.stop===1&&this.x>915)this.say('books');
    if(this.stop===2)this.say('gap');
    if(this.stop===3){
      if(this.ground==='landing')this.say('lift');
      if(this.ground==='lift')this.say(this.lift>246?'almost':'ride',1800);
    }
    if(this.stop===4){
      if(this.uninterrupted&&this.time<23000&&!this.falls&&!this.seen.has('quick'))this.say('quick',1550);
      else if(this.line!=='quick'||this.time>=this.until)this.say('door');
    }
  }
  // Fixed substeps keep the contact tests stable on slow frames.
  tick(ms:number){
    for(let left=Math.min(100,ms);left>0;left-=8)this.step(Math.min(left,8));
  }
  private step(ms:number){
    if(this.speech)return;
    const before=this.lift;
    this.time+=ms;
    if(this.time>=this.until)this.line=null;
    if(this.opening&&this.opening<1550){this.opening+=ms;return}
    const right=this.keys.has('KeyD')||this.keys.has('ArrowRight');
    if(this.opening&&(this.exiting||(this.x>=stage.width-70&&right))){
      this.exitTime+=ms;this.x+=ms*.24;return;
    }
    if(this.intro){
      this.intro=Math.max(0,this.intro-ms);
      if(this.intro<1800)this.say('strings',3500);
      return;
    }
    if(this.rescue){
      const target=clamp(checkpoints[this.stop].x-465,0,stage.width-1280);
      this.camera+=(target-this.camera)*Math.min(1,ms/this.rescue);
      this.rescue=Math.max(0,this.rescue-ms);
      if(!this.rescue)this.reset();
      return;
    }
    const dt=ms/1000;
    const axis=Number(this.keys.has('KeyD')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft'));
    if(this.ground==='lift')this.x+=this.lift-before;
    if(this.ground)this.grace=100;
    if(this.buffered>0&&this.grace>0){
      this.vy=-physics.jumpSpeed;this.ground='';this.grace=this.buffered=0;
      if(!this.stop)this.say('jump');
    }
    this.buffered-=ms;this.grace-=ms;
    if(axis)this.direction=axis;
    const old=this.x;
    this.x=clamp(this.x+axis*physics.speed*dt,this.opening?2990:42,this.opening?stage.width-42:stage.exit);
    const offset=this.lift;
    for(const p of platforms){
      if(this.y<=p.top+.1||p.id==='lift')continue;
      if(old+half<=p.left&&this.x+half>p.left)this.x=p.left-half;
      if(old-half>=p.right&&this.x-half<p.right)this.x=p.right+half;
    }
    const last=this.y;
    this.y+=this.vy*dt+physics.gravity*dt*dt/2;
    this.vy+=physics.gravity*dt;
    this.ground='';
    for(const p of platforms){
      const dx=p.id==='lift'?offset:0;
      if(this.x+half<=p.left+dx||this.x-half>=p.right+dx||last>p.top+.1||this.y<p.top||this.vy<0)continue;
      this.y=p.top;this.vy=0;this.ground=p.id;
      if(checkpointIndex(p.id)===this.stop+1)this.stop++;
      break;
    }
    this.walking=!!this.ground&&this.x!==old;
    this.camera+=(this.goal-this.camera)*(1-Math.exp(-dt*9));
    if(this.y>746){
      this.rescue=1500;this.falls++;this.release();
      this.say(this.falls===1?'fall':this.falls%2===0?'again':this.stop===2?'retryGap':'retryLift',3250,true);
      return;
    }
    if(!this.opening)this.narrate();
  }
}
