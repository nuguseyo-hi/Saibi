import type Phaser from 'phaser';
import type { LibraryWalker } from './LibraryWalker';
import { attackDelay, proof, questionHits, sheltered } from './proof';

const EYES = [760, 1360, 1960, 2560, 3160];
const EYE_Y = 104;
type Phase = 'idle' | 'warn' | 'fall' | 'fade';

/**
 * The judges' question. Eyes in the gallery follow the priest; a gold thread and a sigil mark where
 * "어째서?" will land `warning` ms later. A hit only shoves him aside: no health, nothing saved.
 * Nothing advances while the bridge says the hall is paused (dialogue, board, menus, lost focus).
 */
export class ProofJudges {
  private eyes: Phaser.GameObjects.Graphics;
  private mark: Phaser.GameObjects.Graphics;
  private word: Phaser.GameObjects.Text;
  private phase: Phase = 'idle';
  private timer = attackDelay(.5);
  private elapsed = 0;
  private landing = 0;
  private spin = 0;
  private hitOnce = false;

  constructor(scene: Phaser.Scene, private floor: number, private hit: () => void) {
    const chains = scene.add.graphics();
    for (const x of EYES) {
      chains.lineStyle(2, 0xbd8f4d).lineBetween(x, 0, x, EYE_Y - 52);
      scene.add.image(x, EYE_Y, 'judge').setDisplaySize(132, 132).setOrigin(.5, .462);
    }
    this.eyes = scene.add.graphics().setDepth(1);
    this.mark = scene.add.graphics().setDepth(3);
    this.word = scene.add.text(0, 0, proof.attack.word, {
      fontFamily: 'Memory Serif, serif', fontStyle: 'bold', fontSize: '46px', color: '#ffe2a0',
      stroke: '#3b0710', strokeThickness: 8, shadow: { offsetY: 5, color: '#12030a', fill: true },
    }).setOrigin(.5, 1).setDepth(4).setVisible(false);
  }

  /** `armed`: two testimonies are examined and the podium is not yet engraved. */
  update(delta: number, walker: LibraryWalker, armed: boolean, reduced: boolean, fewer:boolean) {
    this.drawEyes(walker, armed, fewer);
    if (!armed) { this.reset(); return; }
    const dt = Math.min(50, delta);
    const a = proof.attack;
    if (this.phase === 'idle') {
      this.timer -= dt*(fewer?.5:1);
      if (this.timer > 0) return;
      // Shelter postpones the question instead of wasting it.
      if (sheltered(walker.x)) { this.timer = 600; return; }
      this.phase = 'warn';
      this.elapsed = 0;
      this.landing = Math.max(proof.safe[0].to + 40, Math.min(proof.span - 80, walker.x));
      this.hitOnce = false;
    }
    this.elapsed += dt;
    if (!reduced) this.spin += dt / 900;
    if (this.phase === 'warn') {
      this.drawWarning(Math.min(1, this.elapsed / a.warning));
      if (this.elapsed >= a.warning) { this.phase = 'fall'; this.elapsed = 0; }
      return;
    }
    if (this.phase === 'fall') {
      const t = Math.min(1, this.elapsed / a.fall);
      this.drawWarning(1);
      this.word.setVisible(true).setPosition(this.landing, this.floor - 420 * (1 - t * t) + 4).setAngle(reduced ? 0 : 8 * Math.sin(this.spin * 5));
      if (t >= 1) {
        if (!this.hitOnce && questionHits(walker.x, walker.jumpHeight, this.landing)) {
          this.hitOnce = true;
          walker.recoil(walker.x >= this.landing ? a.push : -a.push, a.stagger);
          this.hit();
        }
        this.phase = 'fade';
        this.elapsed = 0;
      }
      return;
    }
    // fade
    const t = Math.min(1, this.elapsed / 280);
    if (!reduced) {
      this.drawWarning(1);
      for (let i = 0; i < 12; i++) {
        const angle = Math.PI * (i + .5) / 12;
        const x = this.landing + Math.cos(angle) * (22 + t * 68);
        const y = this.floor - Math.sin(angle) * (i % 2 ? 60 : 95) * t + 42 * t * t;
        this.mark.fillStyle(0xffd687).fillTriangle(x - 2, y, x, y - 8, x + 2, y);
      }
    }
    this.word.setAlpha(1 - t);
    this.mark.setAlpha(1 - t);
    if (t >= 1) this.reset();
  }

  private reset() {
    if (this.phase !== 'idle' || this.word.visible) {
      this.phase = 'idle';
      this.timer = attackDelay(Math.random());
    }
    this.word.setVisible(false).setAlpha(1);
    this.mark.clear().setAlpha(1);
  }

  private drawWarning(p: number) {
    const g = this.mark.clear();
    const x = this.landing, w = proof.attack.width;
    const eye = EYES.reduce((best, e) => Math.abs(e - x) < Math.abs(best - x) ? e : best);
    // The thread runs from the judge who asks, down to the place of the question.
    g.lineStyle(2, 0xffd27a, .35 + .5 * p).lineBetween(eye, EYE_Y + 14, x, this.floor - 6);
    g.lineStyle(1, 0xfff1c4, .6 * p).lineBetween(eye + 3, EYE_Y + 14, x + 2, this.floor - 6);
    g.fillStyle(0x9b1f2a, .18 + .22 * p).fillEllipse(x, this.floor, w * (.6 + .4 * p), 26);
    g.lineStyle(3, 0xe9b466, .45 + .5 * p).strokeEllipse(x, this.floor, w, 30);
    g.lineStyle(1, 0xffe8b4, .7 * p).strokeEllipse(x, this.floor, w * .66, 18);
    for (let i = 0; i < 6; i++) {
      const angle = this.spin + i * Math.PI / 3;
      g.fillStyle(0xffd88f, .8 * p).fillCircle(x + Math.cos(angle) * w / 2, this.floor + Math.sin(angle) * 15, 3);
    }
  }

  private drawEyes(walker: LibraryWalker, open: boolean, fewer:boolean) {
    const g = this.eyes.clear();
    for (const x of EYES) {
      g.fillStyle(0x12090c).fillEllipse(x, EYE_Y, 52, 16);
      if (!open || (fewer && EYES.indexOf(x)%2===1)) { g.lineStyle(2, 0x8d6a45, .7).lineBetween(x - 26, EYE_Y, x + 26, EYE_Y); continue; }
      const dx = Math.max(-1, Math.min(1, (walker.x - x) / 500)) * 13;
      const dy = Math.max(-1, Math.min(1, (walker.y - EYE_Y) / 600)) * 2;
      g.fillStyle(0xf3e2bd, .92).fillEllipse(x, EYE_Y, 52, 19);
      g.fillStyle(0x6a1420).fillCircle(x + dx, EYE_Y + dy, 9);
      g.fillStyle(0x12040a).fillCircle(x + dx, EYE_Y + dy, 4);
      g.fillStyle(0xfff5d4).fillCircle(x + dx - 3, EYE_Y + dy - 4, 2);
      g.lineStyle(2, 0xc8995a).strokeEllipse(x, EYE_Y, 52, 19);
    }
  }
}
