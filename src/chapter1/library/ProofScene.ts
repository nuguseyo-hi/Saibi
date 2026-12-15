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
    this.load.image('hall', proof.background);
    this.load.image('priest', chapter1.library.puppet);
  }

  create() {
    if (!this.textures.exists('priest') || !this.textures.exists('hall')) return;
    this.cameras.main.setBounds(0, 0, SPAN, 720);
    // The plate is never stretched: whole 1280 × 720 copies, tinted so the hall darkens toward the podium.
    const tints = [0xfff1dc, 0xd9c9c9, 0xbfaed0];
    for (let i = 0; i * 1280 < SPAN; i++) {
      this.add.image(i * 1280, 0, 'hall').setOrigin(0).setDisplaySize(1280, 720).setTint(tints[i % tints.length]).setFlipX(i % 2 === 1);
    }
    const far = this.add.graphics().setScrollFactor(.55);
    for (let i = 0; i < 140; i++) far.fillStyle(0xffe1a8, .35).fillCircle(i * 19, 60 + (i * i * 41) % 460, 1 + i % 2);
    this.scenery();
    this.gate = this.add.graphics();
    this.walker = new LibraryWalker(this, 'priest', 185, FLOOR, this.bridge.paused, 145);
    this.judges = new ProofJudges(this, FLOOR, () => this.bridge.attacked());
    // Banners in front of the actor, on their own plane.
    const fore = this.add.graphics().setScrollFactor(1.15).setDepth(6);
    for (let x = 300; x < SPAN + 600; x += 640) {
      fore.fillStyle(0x3a0f18, .92).fillRect(x - 24, 0, 48, 120 + (x % 70));
      fore.fillStyle(0xb98a4c).fillTriangle(x - 24, 120 + (x % 70), x + 24, 120 + (x % 70), x, 150 + (x % 70));
    }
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
    // Faded answer sheet on a lectern.
    const s = proof.sheet.x;
    g.fillStyle(0x3b2218).fillRect(s - 8, FLOOR - 150, 16, 150).fillRect(s - 50, FLOOR - 8, 100, 8);
    g.fillStyle(0xe9dcc0, .9).fillRect(s - 70, FLOOR - 230, 140, 86).lineStyle(2, 0xb48b56).strokeRect(s - 70, FLOOR - 230, 140, 86);
    for (let y = FLOOR - 216; y < FLOOR - 154; y += 12) g.lineStyle(2, 0x7b6a58, .6).lineBetween(s - 58, y, s + 34, y);
    g.lineStyle(3, 0xb52a2a, .85).strokeCircle(s + 44, FLOOR - 166, 15);
    // Empty board.
    const b = proof.board.x;
    g.fillStyle(0x3b2414).fillRect(b - 175, 176, 350, 214);
    g.fillStyle(0x1f2b26).fillRect(b - 162, 189, 324, 188);
    g.lineStyle(1, 0x7d9a8b, .25).strokeRect(b - 150, 200, 300, 166);
    g.fillStyle(0x3b2414).fillRect(b - 8, 390, 16, FLOOR - 390);
    // The judges' long table, a scroll on it.
    const r = proof.evidence[0].x;
    g.fillStyle(0x2d1517).fillRect(r - 150, FLOOR - 112, 300, 22).fillRect(r - 140, FLOOR - 90, 18, 90).fillRect(r + 122, FLOOR - 90, 18, 90);
    g.fillStyle(0x5d1d27).fillRect(r - 150, FLOOR - 90, 300, 40);
    g.fillStyle(0xeadcc0).fillRect(r - 40, FLOOR - 124, 80, 12).fillStyle(0xb48b56).fillCircle(r - 42, FLOOR - 118, 7).fillCircle(r + 42, FLOOR - 118, 7);
    // The student's desk: tall, its top an ink-soaked page. Its shadow is shelter.
    softShadow(g, desk.from, desk.to, FLOOR - 176, .5, 'both');
    g.fillStyle(0x3a2016).fillRect(desk.from - 6, FLOOR - 196, desk.to - desk.from + 12, 22);
    g.fillRect(desk.from, FLOOR - 174, 14, 174).fillRect(desk.to - 14, FLOOR - 174, 14, 174);
    g.fillStyle(0xe2d4b6).fillRect(desk.from + 30, FLOOR - 206, 90, 12);
    g.fillStyle(0x10060c, .9).fillEllipse(desk.from + 86, FLOOR - 202, 40, 10);
    // The answering book on a pedestal.
    const k = proof.evidence[2].x;
    g.fillStyle(0x2d1a17).fillRect(k - 30, FLOOR - 120, 60, 120).fillRect(k - 46, FLOOR - 130, 92, 12);
    g.fillStyle(0xfff1c8, .16).fillCircle(k, FLOOR - 160, 70);
    g.fillStyle(0xeadcc0).fillTriangle(k - 56, FLOOR - 150, k, FLOOR - 136, k, FLOOR - 160).fillTriangle(k + 56, FLOOR - 150, k, FLOOR - 136, k, FLOOR - 160);
    g.lineStyle(2, 0x6b2a28).lineBetween(k, FLOOR - 160, k, FLOOR - 136);
    // The central podium under a canopy; the canopy's shadow is shelter.
    const p = proof.podium.x;
    softShadow(g, shade.from, shade.to, 158, .42, 'both');
    g.fillStyle(0x0b0406, .5).fillEllipse((shade.from + shade.to) / 2, FLOOR, shade.to - shade.from, 40);
    g.fillStyle(0x3d1219).fillRect(shade.from - 10, 130, shade.to - shade.from + 20, 26);
    g.fillStyle(0xb98a4c).fillRect(shade.from - 10, 154, shade.to - shade.from + 20, 4);
    g.fillStyle(0x31181a).fillRect(p - 70, FLOOR - 110, 140, 110).fillStyle(0x5a2128).fillRect(p - 84, FLOOR - 122, 168, 16);
    g.lineStyle(2, 0xc69b5c).strokeRect(p - 62, FLOOR - 100, 124, 92);
  }

  private drawGate(open: boolean) {
    const g = this.gate!.clear();
    const x = proof.gate.x;
    g.fillStyle(open ? 0xffd98f : 0x1a0b0f, open ? .28 : .9).fillRoundedRect(x - 70, FLOOR - 300, 140, 300, { tl: 70, tr: 70, bl: 0, br: 0 });
    g.lineStyle(4, 0xb98a4c).strokeRoundedRect(x - 70, FLOOR - 300, 140, 300, { tl: 70, tr: 70, bl: 0, br: 0 });
    if (!open) {
      g.lineStyle(3, 0x9b1f2a).strokeCircle(x, FLOOR - 170, 34).lineStyle(1, 0xe9b466).strokeCircle(x, FLOOR - 170, 24);
      for (const dy of [-60, 0, 60]) g.lineStyle(3, 0x521421).lineBetween(x - 70, FLOOR - 170 + dy, x + 70, FLOOR - 170 - dy / 2);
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
    if (!paused) this.judges.update(delta, this.walker, this.bridge.armed() && !this.pen?.held, reduced);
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
