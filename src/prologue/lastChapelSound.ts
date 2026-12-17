/** Quiet generated organ, choir harmonics and filtered air. It starts only after a player gesture. */
export class ChapelSound {
 private context:AudioContext;
 private organ:GainNode;
 private prayer:GainNode;
 private air:GainNode;
 private last='';
 constructor(){
  const ctx=this.context=new AudioContext();
  const master=ctx.createGain(),room=ctx.createConvolver();
  master.gain.value=.26;master.connect(ctx.destination);
  const decay=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.45),ctx.sampleRate);
  for(let channel=0;channel<2;channel++){
   const samples=decay.getChannelData(channel);
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*((1-i/samples.length)**2.7)*.13;
  }
  room.buffer=decay;room.connect(master);
  this.organ=ctx.createGain();this.prayer=ctx.createGain();this.air=ctx.createGain();
  for(const input of [this.organ,this.prayer,this.air]){input.gain.value=0;input.connect(master);input.connect(room);}
  function tone(freq:number,type:OscillatorType,volume:number,output:GainNode){
   const osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=type;osc.frequency.value=freq;gain.gain.value=volume;
   osc.connect(gain).connect(output);osc.start();
  }
  for(const note of [65.41,98,130.81,155.56,196]){
   tone(note,'sine',.085,this.organ);
   tone(note*2.001,'triangle',.022,this.organ);
  }
  for(const note of [261.63,311.13,392])tone(note*.999,'triangle',.033,this.prayer);
  const wind=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const noise=wind.getChannelData(0);
  for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
  const air=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  air.buffer=wind;air.loop=true;filter.type='bandpass';filter.Q.value=.65;filter.frequency.value=135;
  air.connect(filter).connect(this.air);air.start();
 }
 resume(){if(this.context.state==='suspended')void this.context.resume().catch(()=>{});}
 suspend(){if(this.context.state==='running')void this.context.suspend().catch(()=>{});}
 mix(lights:number,prayer:boolean,silent:boolean,reveal:boolean){
  const key=String([lights,prayer,silent,reveal]);
  if(this.last===key)return;
  this.last=key;
  const now=this.context.currentTime;
  this.organ.gain.setTargetAtTime(silent?0:lights*.19,now,lights===0?.037:.24);
  this.prayer.gain.setTargetAtTime(silent||!prayer?0:lights?lights*.12:0,now,.17);
  this.air.gain.setTargetAtTime(silent||reveal?0:(3-lights)*.115,now,.25);
 }
 close(){if(this.context.state!=='closed')void this.context.close().catch(()=>{});}
}
