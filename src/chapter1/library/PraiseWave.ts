import type Phaser from 'phaser';
import type { LibraryWalker } from './LibraryWalker';
import {directions,type Cut} from './directions';
import { praiseHits, recital } from './recital';

// Pool the lettering. Only a new round of applause restarts the wave.
export class PraiseWave {
  private words: Phaser.GameObjects.Text[];
  private elapsed = 0;
  private next = 0;
  private first = true;

  private badges: Phaser.GameObjects.Graphics;
  private weight=0;
  private rest=0;
  private checkpoint=185;
  private cycle=0;
  encumber(walker:LibraryWalker) {
    walker.pace=this.rest>0?0:this.weight===0?1:.78;
    walker.lift=this.rest>0?0:this.weight>=2?.77:1;
  }
  constructor(scene: Phaser.Scene, floor: number, private medals:(n:number)=>void) {
    this.badges = scene.add.graphics().setDepth(5);
    // Allocate enough stamps for the full crossing, including the initial procession.
    const spacing = recital.speed * recital.interval / 1000;
    this.words = Array.from({ length: Math.ceil(2400 / spacing) + 1 }, (_, i) => scene.add.text(0, floor, recital.praise[i % recital.praise.length], {
      fontFamily: 'Memory Serif, serif', fontStyle: 'bold', fontSize: '40px', color: '#ffe7a5',
      stroke: '#5a0915', strokeThickness: 7, shadow: { offsetY: 4, color: '#170306', fill: true },
    }).setOrigin(.5, 1).setVisible(false));
  }

  update(delta: number, walker: LibraryWalker, quiet: boolean, reduced: boolean, cuts:Cut[]) {
    if (quiet || cuts.includes('hot')) {
      if(this.weight) this.medals(0);
      this.weight=this.rest=0;
    }
    this.badges.clear();
    for (let i=0; i<this.weight; i++) {
      const x = walker.x + (i-(this.weight-1)/2)*15, y = walker.y-70;
      this.badges.fillStyle(0x852939).fillRect(x-5,y-14,10,14)
        .fillStyle(0x653014).fillCircle(x,y,8).fillStyle(0xf4c464).fillCircle(x,y,6)
        .fillStyle(0xfff2bd).fillCircle(x-1,y-2,3);
    }
    if(this.rest>0) {
      this.rest-=delta;
      if(this.rest<=0){ walker.returnTo(this.checkpoint); this.weight=0;this.medals(0); }
      return;
    }
    if(cuts.includes("crowd")) this.checkpoint=185;
    else if(walker.grounded && Math.abs(walker.x-640)<80)this.checkpoint=640;
    if(!quiet && cuts.includes('read'))return;
    if (quiet) {
      this.words.forEach(word => word.setVisible(false));
      this.elapsed = this.next = 0;
      this.first = true;
      return;
    }
    if (this.first) {
      for (let x = 840; x < 2430; x += recital.speed * recital.interval / 1000) {
        this.words[this.next++].setX(x).setVisible(true);
      }
      this.first = false;
      this.elapsed = recital.interval;
    }
    const dt = Math.min(50, delta);
    this.cycle=(this.cycle+dt)%5800;
    const pause=cuts.includes('constant')&&this.cycle>2900;
    const demand=cuts.includes('reply') && walker.x>935 && walker.x<1620;
    const jeer=cuts.includes('clap');
    this.elapsed -= dt;
    if (this.elapsed <= 0) {
      this.words[this.next].setX(2440).setVisible(true);
      this.next = (this.next + 1) % this.words.length;
      this.elapsed = recital.interval * (demand?.55:1);
    }
    for (const [i,word] of this.words.entries()) {
      if(pause || cuts.includes('crowd')&&!demand || (cuts.includes('all')||cuts.includes('great')) && i%2===1){
        word.setVisible(false);continue;
      }
      if (!word.visible) continue;
      const label=demand?directions.accuse:jeer?directions.jeer:recital.praise[i%recital.praise.length];
      if(word.text!==label)word.setText(label);
      word.x -= recital.speed * dt / 1000 * (demand?2:jeer?1.55:1);
      word.setAngle(reduced ? 0 : 5 * Math.sin(word.x / 38));
      if (word.x < 155) word.setVisible(false);
      else if (praiseHits(walker.x, walker.jumpHeight, word.x)) {
        if(!cuts.includes('hot'))this.medals(++this.weight);
        if(this.weight===3){ this.rest=950; walker.recoil(0,850);word.setVisible(false);break; }
        walker.recoil(-125,120);
        word.setVisible(false);
      }
    }
  }
}
