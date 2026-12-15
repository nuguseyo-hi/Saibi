import { PassageScene, type PassageBridge } from './PassageScene';
import type { Site } from './passage';
import Phaser from 'phaser';
import { LibraryWalker } from './LibraryWalker';
import { chapter1 } from '../content';
import { atClaim, atStep, claimInk, floorY, stairs, surface, type ClaimDraft } from './stairs';
import { DenialPen } from '../../prologue/DenialPen';
import { proof } from './proof';

import { PraiseWave } from './PraiseWave';
import { bannerInk, recital, recitalSite } from './recital';

import { atSource, vault } from './vault';

import type { RoomId } from './memories';
export type { RoomId } from './memories';
/** `step`: the edge of the unfinished flight; `claim`: the false answer sheet at the top. */
export type Landmark = number | Site | 'step' | 'claim';
interface Bridge extends PassageBridge {
  room: RoomId;
  steps: () => number | null;
  quiet: () => boolean;
  canDeny: () => boolean;
  deny: () => void;
  paused: () => boolean;
  reduced: () => boolean;
  ready: () => void;
  failed: () => void;
  nearby: (place: Landmark) => void;
  /** The stairs' last false answer; the pen strikes it only while it still claims the answers. */
  claim: () => ClaimDraft;
  strikeClaim: () => void;
}

// Positions in the 1280 × 720 stage. The actor's origin is at the soles.
const FLOOR = 588;
const SPAWN = 185;

export class LibraryScene extends Phaser.Scene {
  private passage?: PassageScene;
  private wave?: PraiseWave;
  private walker?: LibraryWalker;
  private near: Landmark = null;
  private pen?: DenialPen;

  constructor(private bridge: Bridge) { super('silent-library'); }

  preload() {
    this.load.once('loaderror', this.bridge.failed);
    const backgrounds = { vault: vault.background, recital: recital.background, entrance: chapter1.library.background, stairs: stairs.background, proof: proof.panels[0] };
    this.load.image('archive', backgrounds[this.bridge.room]);
    if (this.bridge.room === 'recital') this.load.image('gallery', recital.gallery);
    if (this.bridge.room === 'entrance') this.load.image('aisle', stairs.background);
    this.load.image('priest', chapter1.library.puppet);
  }

  create() {
    if (!this.textures.exists('priest') || !this.textures.exists('archive')) return;
    if (this.bridge.room === 'entrance') this.passage = new PassageScene(this, this.bridge, this.bridge.paused);
    else if (this.bridge.room === 'recital') {
      this.cameras.main.setBounds(0, 0, 2560, 720);
      this.add.image(0, 0, 'gallery').setOrigin(0).setDisplaySize(1281, 720);
      this.add.image(1280, 0, 'archive').setOrigin(0).setDisplaySize(1280, 720);
    }
    else this.add.image(0, 0, 'archive').setOrigin(0).setDisplaySize(1280, 720);
    this.walker = new LibraryWalker(this, 'priest', this.passage && this.bridge.draft() === 'sealed' ? 3210 : SPAWN, this.bridge.steps() === null ? FLOOR : floorY, this.bridge.paused, this.passage ? 112 : 145);
    if (this.bridge.room === 'recital') {
      this.walker.setSurface(FLOOR, 2540);
      this.wave = new PraiseWave(this, FLOOR);
      this.pen = new DenialPen(this, () => !this.bridge.paused() && this.near === 0 && this.bridge.canDeny()
        ? { words: [bannerInk], commit: this.bridge.deny } : undefined);
    }
    if (this.bridge.room === 'stairs') this.pen = new DenialPen(this, () => !this.bridge.paused() && this.near === 'claim' && this.bridge.claim() === 'claim'
      ? { words: [claimInk], commit: () => this.bridge.strikeClaim() } : undefined);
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
    this.walker.update(time, delta, this.bridge.paused() || !!this.pen?.held, this.bridge.reduced());
    if (this.wave && !this.bridge.paused() && !this.pen?.held) {
      const camera = this.cameras.main;
      const goal = Phaser.Math.Clamp(this.walker.x - 640, 0, 1280);
      camera.scrollX += (goal - camera.scrollX) * (this.bridge.reduced() ? 1 : 1 - Math.exp(-delta / 80));
      this.bridge.pan(camera.scrollX);
      this.wave.update(delta, this.walker, this.bridge.quiet(), this.bridge.reduced());
    }
    const x = this.walker.x;
    const place = this.walker.grounded ? this.landmark(x, ground?.gate, count) : null;
    if (place !== this.near) {
      this.near = place;
      this.bridge.nearby(place);
    }
  }

  private landmark(x: number, summit?: boolean, count?: number | null): Landmark {
    if (x < 139) return 'back';
    if (this.bridge.room === 'vault') {
      if (Math.abs(x - 640) <= 95) return 'book';
      const source = atSource(x);
      return source >= 0 ? source : null;
    }
    if (this.bridge.room === 'stairs') {
      const steps = count ?? 0;
      if (atStep(x, steps)) return 'step';
      if (this.bridge.claim() !== 'engraved') return atClaim(x, steps) ? 'claim' : null;
      return summit ? 'gate' : null;
    }
    if (this.bridge.room === 'recital') return recitalSite(x);
    return null;
  }
}
