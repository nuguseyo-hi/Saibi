import { PassageScene, type PassageBridge } from './PassageScene';
import type { Site } from './passage';
import Phaser from 'phaser';
import { LibraryWalker } from './LibraryWalker';
import { chapter1 } from '../content';
import { floorY, stairs, surface } from './stairs';
import { deskAt, proof } from './proof';

import { PraiseWave } from './PraiseWave';
import { lectern, recital, sheltered } from './recital';

import { atSource, vault } from './vault';

import type { RoomId } from './memories';
export type { RoomId } from './memories';
export type Landmark = number | Site;
interface Bridge extends PassageBridge {
  room: RoomId;
  steps: () => number | null;
  quiet: () => boolean;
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
  private passage?: PassageScene;
  private wave?: PraiseWave;
  private walker?: LibraryWalker;
  private near: Landmark = null;

  constructor(private bridge: Bridge) { super('silent-library'); }

  preload() {
    this.load.once('loaderror', this.bridge.failed);
    const backgrounds = { vault: vault.background, recital: recital.background, entrance: chapter1.library.background, stairs: stairs.background, proof: proof.background };
    this.load.image('archive', backgrounds[this.bridge.room]);
    if (this.bridge.room === 'entrance') this.load.image('aisle', stairs.background);
    this.load.image('priest', chapter1.library.puppet);
  }

  create() {
    if (!this.textures.exists('priest') || !this.textures.exists('archive')) return;
    if (this.bridge.room === 'entrance') this.passage = new PassageScene(this, this.bridge, this.bridge.paused);
    else this.add.image(0, 0, 'archive').setOrigin(0).setDisplaySize(1280, 720);
    this.walker = new LibraryWalker(this, 'priest', this.passage && this.bridge.draft() === 'sealed' ? 3210 : SPAWN, this.bridge.steps() === null ? FLOOR : floorY, this.bridge.paused, this.passage ? 112 : 145);
    if (this.bridge.room === 'recital') this.wave = new PraiseWave(this, FLOOR);
    this.bridge.ready();
  }

  update(time: number, delta: number) {
    if (!this.walker) return;
    if (this.passage) {
      const place = this.passage.update(this.walker, delta, this.bridge.reduced());
      this.walker.update(time, delta, this.bridge.paused() || this.passage.aiming, this.bridge.reduced());
      if (place !== this.near) {
        this.near = place;
        this.bridge.nearby(place);
      }
      return;
    }
    const count = this.bridge.steps();
    const ground = count === null ? null : surface(this.walker.x, count);
    if (ground) this.walker.setSurface(ground.floor, ground.right);
    this.walker.update(time, delta, this.bridge.paused(), this.bridge.reduced());
    if (this.wave && !this.bridge.paused()) this.wave.update(delta, this.walker, this.bridge.quiet(), this.bridge.reduced());
    const x = this.walker.x;
    const place = this.walker.grounded ? this.landmark(x, ground?.gate) : null;
    if (place !== this.near) {
      this.near = place;
      this.bridge.nearby(place);
    }
  }

  private landmark(x: number, summit?: boolean): Landmark {
    if (x < 139) return 'back';
    if (this.bridge.room === 'vault') {
      if (Math.abs(x - 640) <= 95) return 'book';
      const source = atSource(x);
      return source >= 0 ? source : null;
    }
    if (this.bridge.room === 'stairs') return summit ? 'gate' : null;
    if (this.bridge.room === 'recital') return x > 1100 ? 'gate' : sheltered(x) ? lectern : null;
    if (this.bridge.room === 'proof') {
      if (x > 1120) return 'gate';
      const desk = deskAt(x);
      return desk >= 0 ? desk : null;
    }
    return null;
  }
}
