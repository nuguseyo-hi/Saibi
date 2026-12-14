import type Phaser from 'phaser';
import type { LibraryWalker } from './LibraryWalker';
import { praiseHits, recital } from './recital';

// Pool the lettering. Only a new round of applause restarts the wave.
export class PraiseWave {
  private words: Phaser.GameObjects.Text[];
  private elapsed = 0;
  private next = 0;

  constructor(scene: Phaser.Scene, floor: number) {
    this.words = recital.praise.map(label => scene.add.text(0, floor, label, {
      fontFamily: 'serif', fontStyle: 'bold', fontSize: '40px', color: '#ffe7a5',
      stroke: '#5a0915', strokeThickness: 7, shadow: { offsetY: 4, color: '#170306', fill: true },
    }).setOrigin(.5, 1).setVisible(false));
  }

  update(delta: number, walker: LibraryWalker, quiet: boolean, reduced: boolean) {
    if (quiet) {
      this.words.forEach(word => word.setVisible(false));
      this.elapsed = this.next = 0;
      return;
    }
    const dt = Math.min(50, delta);
    this.elapsed -= dt;
    if (this.elapsed <= 0) {
      this.words[this.next].setX(1160).setVisible(true);
      this.next = (this.next + 1) % this.words.length;
      this.elapsed = recital.interval;
    }
    for (const word of this.words) {
      if (!word.visible) continue;
      word.x -= recital.speed * dt / 1000;
      word.setAngle(reduced ? 0 : 12 * Math.sin(word.x / 38));
      if (word.x < 155) word.setVisible(false);
      else if (praiseHits(walker.x, walker.jumpHeight, word.x)) {
        walker.recoil();
        word.setVisible(false);
      }
    }
  }
}
