import type Phaser from 'phaser';
import type { LibraryWalker } from './LibraryWalker';
import { praiseHits, recital } from './recital';

// Pool the lettering. Only a new round of applause restarts the wave.
export class PraiseWave {
  private words: Phaser.GameObjects.Text[];
  private elapsed = 0;
  private next = 0;
  private first = true;

  constructor(scene: Phaser.Scene, floor: number) {
    // Allocate enough stamps for the full crossing, including the initial procession.
    const spacing = recital.speed * recital.interval / 1000;
    this.words = Array.from({ length: Math.ceil(2400 / spacing) + 1 }, (_, i) => scene.add.text(0, floor, recital.praise[i % recital.praise.length], {
      fontFamily: 'Memory Serif, serif', fontStyle: 'bold', fontSize: '40px', color: '#ffe7a5',
      stroke: '#5a0915', strokeThickness: 7, shadow: { offsetY: 4, color: '#170306', fill: true },
    }).setOrigin(.5, 1).setVisible(false));
  }

  update(delta: number, walker: LibraryWalker, quiet: boolean, reduced: boolean) {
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
    this.elapsed -= dt;
    if (this.elapsed <= 0) {
      this.words[this.next].setX(2440).setVisible(true);
      this.next = (this.next + 1) % this.words.length;
      this.elapsed = recital.interval;
    }
    for (const word of this.words) {
      if (!word.visible) continue;
      word.x -= recital.speed * dt / 1000;
      word.setAngle(reduced ? 0 : 5 * Math.sin(word.x / 38));
      if (word.x < 155) word.setVisible(false);
      else if (praiseHits(walker.x, walker.jumpHeight, word.x)) {
        walker.recoil();
        word.setVisible(false);
      }
    }
  }
}
