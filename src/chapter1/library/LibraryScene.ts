import Phaser from 'phaser';
import { LibraryWalker } from './LibraryWalker';
import { chapter1 } from '../content';

export type Landmark = 'back' | 'book' | 'gate' | null;
interface Bridge {
  paused: () => boolean;
  reduced: () => boolean;
  ready: () => void;
  failed: () => void;
  nearby: (place: Landmark) => void;
}

// Positions in the 1280 × 720 stage. The actor's origin is at the soles.
const FLOOR = 588;
const SPAWN = 185;

export class LibraryScene extends Phaser.Scene {
  private walker?: LibraryWalker;
  private near: Landmark = null;

  constructor(private bridge: Bridge) { super('silent-library'); }

  preload() {
    this.load.once('loaderror', this.bridge.failed);
    this.load.image('archive', chapter1.library.background);
    this.load.image('priest', chapter1.library.puppet);
  }

  create() {
    if (!this.textures.exists('priest') || !this.textures.exists('archive')) return;
    this.add.image(0, 0, 'archive').setOrigin(0).setDisplaySize(1280, 720);
    this.walker = new LibraryWalker(this, 'priest', SPAWN, FLOOR, this.bridge.paused);
    this.bridge.ready();
  }

  update(time: number, delta: number) {
    if (!this.walker) return;
    this.walker.update(time, delta, this.bridge.paused(), this.bridge.reduced());
    const x = this.walker.x;
    const place = !this.walker.grounded ? null : x < 139 ? 'back' : x > 1050 ? 'gate'
      : Math.abs(x - 640) < 130 ? 'book' : null;
    if (place !== this.near) {
      this.near = place;
      this.bridge.nearby(place);
    }
  }
}
