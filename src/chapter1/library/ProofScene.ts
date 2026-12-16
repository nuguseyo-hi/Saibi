import Phaser from 'phaser';
import { chapter1 } from '../content';
import { DenialPen } from '../../prologue/DenialPen';
import { LibraryWalker } from './LibraryWalker';
import { ProofJudges } from './ProofJudges';
import { crossesPodium, podiumInk, proof, proofSite, type ProofSite } from './proof';

export interface ProofBridge {
  pan: (x: number) => void;
  paused: () => boolean;
  reduced: () => boolean;
  ready: () => void;
  failed: () => void;
  nearby: (place: ProofSite | null) => void;
  /** Attacks run: two testimonies examined, podium not engraved. */
  fewer: () => boolean;
  armed: () => boolean;
  /** The podium claim can still be struck (board and testimonies done, nothing struck yet). */
  strikable: () => boolean;
  strike: () => void;
  attacked: () => void;
  gateOpen: () => boolean;
}

const FLOOR = 588;

/** A soft shadow band: alpha fades toward the open side(s), so shelters read as light, not as boxes. */
function softShadow(g: Phaser.GameObjects.Graphics, from: number, to: number, top: number, alpha: number, fade: 'right' | 'both') {
  const bands = 12, width = (to - from) / bands;
  for (let i = 0; i < bands; i++) {
    const t = (i + .5) / bands;
    const edge = fade === 'right' ? 1 - t : 1 - Math.abs(t - .5) * 2;
    g.fillStyle(0x0b0406, alpha * Math.min(1, .25 + edge * 1.1)).fillRect(from + i * width, top, width + 1, FLOOR - top);
  }
}
const SPAN = proof.span;

/** 8-6 증명의 강의실: one long hall in a 1280 × 720 camera. React draws the text; this draws the room. */
export class ProofScene extends Phaser.Scene {
  private walker?: LibraryWalker;
  private judges?: ProofJudges;
  private pen?: DenialPen;
  private near: ProofSite | null = null;
  private gate?: Phaser.GameObjects.Graphics;
  private open?: boolean;

  constructor(private bridge: ProofBridge) { super('proof-hall'); }

  preload() {
    this.load.once('loaderror', this.bridge.failed);
    proof.panels.forEach((path, i) => this.load.image('hall' + i, path));
    this.load.image('judge', proof.judge);
    this.load.image('priest', chapter1.library.puppet);
  }

  create() {
    if (!this.textures.exists('priest') || !this.textures.exists('judge') || proof.panels.some((_, i) => !this.textures.exists('hall' + i))) return;
    this.cameras.main.setBounds(0, 0, SPAN, 720);
    // Register each torn paper edge to the same walkable baseline.
    const edges = [0, 1300, 2450, SPAN];
    const baseline = [756, 759, 750];
    proof.panels.forEach((_, i) => {
      const panel = this.add.image(edges[i], 0, 'hall' + i).setOrigin(0);
      panel.setDisplaySize(edges[i + 1] - edges[i] + 1, panel.height * FLOOR / baseline[i]);
    });
    const far = this.add.graphics().setScrollFactor(.55);
    for (let i = 0; i < 140; i++) far.fillStyle(0xffe1a8, .35).fillCircle(i * 19, 60 + (i * i * 41) % 460, 1 + i % 2);
    this.scenery();
    this.gate = this.add.graphics();
    this.walker = new LibraryWalker(this, 'priest', 185, FLOOR, this.bridge.paused, 145);
    this.judges = new ProofJudges(this, FLOOR, () => this.bridge.attacked());
    this.pen = new DenialPen(this, () => !this.bridge.paused() && this.near === 'podium' && this.bridge.strikable()
      ? { words: podiumInk, commit: line => { if (crossesPodium(line)) this.bridge.strike(); } } : undefined);
    this.bridge.ready();
  }

  private scenery() {
    const g = this.add.graphics();
    // Entrance arch: its shadow is the first shelter.
    const [entry, desk, shade] = proof.safe;
    softShadow(g, entry.from, entry.to, 0, .5, 'right');
    g.fillStyle(0x0c0507, .3).fillEllipse((entry.from + entry.to) / 2, FLOOR, entry.to - entry.from, 30);
    softShadow(g, desk.from, desk.to, FLOOR - 176, .5, 'both');
    softShadow(g, shade.from, shade.to, 158, .42, 'both');
  }

  private drawGate(open: boolean) {
    const g = this.gate!.clear();
    // The lock is just to the right of the approach trigger.
    const x = proof.gate.x + 23;
    const y = FLOOR - 123;
    if (open) {
      for (let i = 0; i < 10; i++) {
        g.fillStyle(0xffdf93, .09).fillEllipse(x, y, 156 - i * 10, 288 - i * 12);
      }
      g.lineStyle(2, 0xffebae).lineBetween(x, y - 88, x, FLOOR);
    } else {
      for (const dy of [-54, 54]) {
        g.lineStyle(5, 0x48101b).lineBetween(x - 43, y + dy, x + 43, y - dy);
        g.lineStyle(2, 0xcc4240).lineBetween(x - 43, y + dy, x + 43, y - dy);
      }
      g.fillStyle(0x711728).fillCircle(x, y, 20);
      g.lineStyle(2, 0xd8a45e).strokeCircle(x, y, 17);
      g.fillStyle(0xffd28b).fillTriangle(x, y - 12, x - 6, y, x + 6, y).fillTriangle(x, y + 12, x - 6, y, x + 6, y);
    }
  }

  update(time: number, delta: number) {
    if (!this.walker || !this.judges) return;
    const paused = this.bridge.paused(), reduced = this.bridge.reduced();
    const open = this.bridge.gateOpen();
    if (open !== this.open) {
      this.open = open;
      this.drawGate(open);
      // The sealed door is a wall; once engraved the hall runs on to its end.
      this.walker.setSurface(FLOOR, open ? SPAN - 20 : proof.gate.x - 40);
    }
    if (paused) this.pen?.cancel();
    this.walker.update(time, delta, paused || !!this.pen?.held, reduced);
    if (!paused) this.judges.update(delta, this.walker, this.bridge.armed() && !this.pen?.held, reduced,this.bridge.fewer());
    const camera = this.cameras.main;
    const goal = Math.max(0, Math.min(SPAN - 1280, this.walker.x - 540));
    if (!paused && !this.pen?.held) {
      camera.scrollX += (goal - camera.scrollX) * (reduced ? 1 : 1 - Math.exp(-delta / 85));
      this.bridge.pan(camera.scrollX);
    }
    const place = this.walker.grounded ? proofSite(this.walker.x) : null;
    if (place !== this.near) {
      this.near = place;
      this.bridge.nearby(place);
    }
  }
}
