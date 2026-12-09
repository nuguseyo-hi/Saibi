import Phaser from 'phaser';
import type { LocationDef, NpcDef, ObjectDef, Placement } from './content';

export const EXIT_ID = '__exit';
export interface TownBridge {
  location: LocationDef; occupants: Placement[];
  npc: (id: string) => NpcDef | undefined;
  object: (id: string) => ObjectDef | undefined;
  /** Display name: real name once met, otherwise the role or object name. */
  label: (id: string) => string;
  paused: () => boolean; reduced: () => boolean;
  near: (id: string | null) => void; interact: (id: string) => void; exit: () => void; ready: () => void;
}
const GROUND = 600, SPEED = 200, REACH = 120, EXIT_X = 110;
/** Town figures are converted at one shared scale, so one display scale keeps their heights true to each other. */
const FIGURE_SCALE = .6, PLAYER_HEIGHT = 285;
/** Deterministic pseudo-random so the paper set looks the same on every visit. */
const rand = (seed: number) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };
const hex = (c: string) => Number.parseInt(c.slice(1), 16);

/** Walking and staging only. Talks, affinity and time are applied by the store through the bridge. */
export class TownScene extends Phaser.Scene {
  private bridge: TownBridge;
  private player!: Phaser.GameObjects.Image;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private prompt!: Phaser.GameObjects.Text;
  private nearId = ''; private facing = 1; private wasPaused = false;
  constructor(bridge: TownBridge) { super('ChapterTown'); this.bridge = bridge; }
  preload() {
    this.load.image('town-player', '/assets/prologue/dungeon-v2/blond-side.webp');
    for (const o of this.bridge.occupants) {
      const sprite = this.bridge.npc(o.id)?.sprite ?? this.bridge.object(o.id)?.sprite;
      if (sprite) this.load.image(`town-${o.id}`, sprite);
    }
  }
  create() {
    const { location } = this.bridge, width = location.width;
    this.cameras.main.setBounds(0, 0, width, 720);
    this.drawSet(location.style, width);
    // Floor: a torn paper strip.
    const floor = this.add.graphics().setDepth(2);
    floor.fillStyle(0xd9c59d, 1); floor.fillRect(0, GROUND, width, 120);
    floor.fillStyle(0xb8a07a, 1);
    for (let x = 0; x < width; x += 46) floor.fillTriangle(x, GROUND, x + 23, GROUND - 6 - rand(x) * 8, x + 46, GROUND);
    floor.lineStyle(2, 0x6b5440, .5); floor.lineBetween(0, GROUND + 2, width, GROUND + 2);
    this.drawExit();
    for (const o of this.bridge.occupants) this.drawOccupant(o);
    const player = this.add.image(260, GROUND + 6, 'town-player').setOrigin(.5, 1).setDepth(8);
    this.player = player.setScale(PLAYER_HEIGHT / player.height);
    this.prompt = this.add.text(0, 0, 'E', { fontFamily: 'Memory Serif, serif', fontSize: '22px', color: '#2c2028', backgroundColor: '#efe1c3', padding: { x: 10, y: 4 } })
      .setOrigin(.5).setDepth(20).setVisible(false);
    this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT,E') as Record<string, Phaser.Input.Keyboard.Key>;
    this.cameras.main.startFollow(this.player, true, .12, 1, 0, 120);
    this.bridge.ready();
  }
  private drawExit() {
    const g = this.add.graphics().setDepth(3);
    g.fillStyle(0x2b1f1b, 1); g.fillRoundedRect(EXIT_X - 48, GROUND - 190, 96, 190, { tl: 46, tr: 46, bl: 0, br: 0 });
    g.lineStyle(5, 0xcfb27a, 1); g.strokeRoundedRect(EXIT_X - 48, GROUND - 190, 96, 190, { tl: 46, tr: 46, bl: 0, br: 0 });
    this.add.text(EXIT_X, GROUND - 216, '나가기 · 지도', { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#f1e2bf', backgroundColor: '#2b1f1bcc', padding: { x: 8, y: 4 } }).setOrigin(.5).setDepth(4);
  }
  /** Paper-cut silhouettes: robe, head, offset shadow. Placeholder until real character art. */
  private drawOccupant(o: Placement) {
    const npc = this.bridge.npc(o.id), object = this.bridge.object(o.id), c = this.add.container(o.x, GROUND).setDepth(6);
    if (npc?.sprite || object?.sprite) {
      const shadow = this.add.ellipse(0, 2, 120, 18, 0x120c14, .35);
      const image = this.add.image(0, -(object?.lift ?? 0), `town-${o.id}`).setOrigin(.5, 1);
      image.setScale(npc ? FIGURE_SCALE : object!.height! / image.height);
      c.add(object?.lift ? [image] : [shadow, image]);
      if (npc && !this.bridge.reduced()) this.tweens.add({ targets: image, scaleY: image.scaleY * 1.012, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const top = GROUND - (object?.lift ?? 0) - image.displayHeight;
      this.labels.set(o.id, this.add.text(o.x, top - 24, this.bridge.label(o.id),
        { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#2c2028', backgroundColor: '#efe1c3', padding: { x: 9, y: 4 } }).setOrigin(.5).setDepth(7));
      return;
    }
    if (npc) {
      const figures = npc.small ? [{ dx: -34, s: .62 }, { dx: 34, s: .58 }] : [{ dx: 0, s: 1 }];
      for (const [i, f] of figures.entries()) {
        const g = this.add.graphics(), h = 275 * f.s, w = 110 * f.s;
        g.fillStyle(0x120c14, .35); g.fillTriangle(f.dx - w / 2 + 8, 4, f.dx + 8, -h + 30 * f.s, f.dx + w / 2 + 8, 4);
        g.fillStyle(hex(npc.color), 1); g.fillTriangle(f.dx - w / 2, 0, f.dx, -h + 30 * f.s, f.dx + w / 2, 0);
        g.fillRect(f.dx - w / 4, -h * .62, w / 2, h * .62);
        g.fillStyle(hex(npc.accent), 1); g.fillCircle(f.dx, -h + 18 * f.s, 24 * f.s);
        g.lineStyle(2, 0xf3e6c8, .8); g.strokeCircle(f.dx, -h + 18 * f.s, 24 * f.s);
        c.add(g);
        if (!this.bridge.reduced()) this.tweens.add({ targets: g, angle: { from: -1.5, to: 1.5 }, duration: 1600 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    } else if (o.id === 'board') {
      const g = this.add.graphics();
      g.fillStyle(0x4a3527, 1); g.fillRect(-8, -230, 16, 230); g.fillRect(-110, -250, 220, 140);
      for (let i = 0; i < 5; i++) { g.fillStyle([0xeadbbb, 0xd8c7a3, 0xf1e5cc][i % 3], 1); g.fillRect(-98 + i * 40, -238 + rand(i) * 30, 34, 50 + rand(i + 9) * 30); }
      c.add(g);
    } else if (o.id === 'confessional') {
      const g = this.add.graphics();
      g.fillStyle(0x120c14, .35); g.fillRect(-82, -268, 176, 268);
      g.fillStyle(0x3a2a22, 1); g.fillRect(-90, -276, 176, 276); g.fillTriangle(-100, -276, -2, -330, 96, -276);
      g.fillStyle(0x140f18, 1); g.fillRect(-60, -230, 116, 200);
      g.lineStyle(4, 0x6b5440, 1); for (let i = -60; i < 56; i += 22) { g.lineBetween(i, -230, i + 40, -150); g.lineBetween(i + 40, -230, i, -150); }
      c.add(g);
    } else if (o.id === 'window') {
      const g = this.add.graphics();
      g.fillStyle(0x1b1620, 1); g.fillRect(-90, -330, 180, 150); g.fillStyle(0xe7b75f, .25); g.fillRect(-80, -320, 160, 130);
      g.lineStyle(8, 0x5b4331, 1); g.strokeRect(-90, -330, 180, 150); g.lineBetween(0, -330, 0, -180); g.lineBetween(-90, -255, 90, -255);
      c.add(g);
    }
    const label = this.add.text(o.x, GROUND - (npc?.small ? 150 : o.id === 'window' ? 350 : o.id === 'confessional' ? 355 : o.id === 'board' ? 270 : 230), this.bridge.label(o.id),
      { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#2c2028', backgroundColor: '#efe1c3', padding: { x: 9, y: 4 } }).setOrigin(.5).setDepth(7);
    this.labels.set(o.id, label);
  }
  private drawSet(style: string, width: number) {
    const g = this.add.graphics().setDepth(0);
    const fill = (color: number, x: number, y: number, w: number, h: number, a = 1) => { g.fillStyle(color, a); g.fillRect(x, y, w, h); };
    if (style === 'library') {
      fill(0x2f2421, 0, 0, width, 720);
      for (let x = 260, i = 0; x < width - 120; x += 300, i++) {
        fill(0x4b3526, x, 70, 240, 530);
        for (let row = 0; row < 5; row++) {
          fill(0x2a1d17, x + 10, 90 + row * 100, 220, 8);
          for (let bx = x + 14; bx < x + 224;) { const w = 10 + rand(i * 97 + row * 13 + bx) * 14, h = 56 + rand(bx + row) * 30; fill([0x7a3043, 0x3f5568, 0x8a6a3a, 0x50603f, 0xcdb68a][Math.floor(rand(bx * 3 + row) * 5)], bx, 90 + row * 100 + 8 - h + 88, w, h); bx += w + 3; }
        }
      }
      g.fillStyle(0xe7b75f, .08); g.fillCircle(width / 2, 120, 260);
    } else if (style === 'square') {
      fill(0x8ea0a4, 0, 0, width, 720); fill(0xb7c2b6, 0, 380, width, 220);
      for (let x = 120, i = 0; x < width; x += 260, i++) {
        const h = 200 + rand(i) * 120; g.fillStyle([0x6e5a4b, 0x7f6b55, 0x5d4d45][i % 3], 1); g.fillRect(x, GROUND - h, 200, h); g.fillTriangle(x - 16, GROUND - h, x + 100, GROUND - h - 90, x + 216, GROUND - h);
        fill(0x2b2422, x + 40, GROUND - h + 50, 40, 50); fill(0x2b2422, x + 120, GROUND - h + 50, 40, 50);
      }
      g.fillStyle(0x9aa6a0, 1); g.fillEllipse(width * .55, GROUND - 10, 260, 50);
    } else if (style === 'church') {
      fill(0x241d26, 0, 0, width, 720);
      for (let x = 160; x < width; x += 260) { g.fillStyle(0x352a33, 1); g.fillRect(x - 18, 0, 36, GROUND); }
      g.fillStyle(0x3d3046, 1); g.fillRect(560, 90, 160, 280); g.fillTriangle(560, 90, 640, 20, 720, 90);
      const glass = [0x7a3043, 0x3f5568, 0x8a6a3a, 0x50603f];
      for (let i = 0; i < 12; i++) { g.fillStyle(glass[i % 4], .85); g.fillRect(572 + (i % 3) * 46, 104 + Math.floor(i / 3) * 64, 40, 58); }
      g.fillStyle(0xe7b75f, .07); g.fillTriangle(640, 120, 420, GROUND, 860, GROUND);
      for (let x = 260; x < width - 200; x += 230) { g.fillStyle(0x4a3527, 1); g.fillRect(x, 520, 150, 22); g.fillRect(x + 8, 470, 10, 80); }
    } else if (style === 'shop') {
      fill(0x4e3f33, 0, 0, width, 720);
      for (let x = 300; x < width - 100; x += 260) for (let row = 0; row < 3; row++) {
        fill(0x6b5643, x, 160 + row * 120, 200, 10);
        for (let j = 0; j < 5; j++) { g.fillStyle([0x8aa07a, 0xc79a5b, 0x9a5b4c, 0xd8c7a3][(j + row) % 4], 1); g.fillRoundedRect(x + 10 + j * 38, 112 + row * 120, 28, 48, 6); }
      }
      fill(0x3a2c22, 760, 470, 520, 130);
    } else if (style === 'tavern') {
      fill(0x3b241c, 0, 0, width, 720);
      for (let x = 200; x < width; x += 340) { g.fillStyle(0xe7a84f, .14); g.fillCircle(x, 120, 120); g.fillStyle(0xf3c271, 1); g.fillCircle(x, 120, 12); g.lineStyle(2, 0x1d120e, 1); g.lineBetween(x, 0, x, 108); }
      for (let x = 420; x < width; x += 420) { g.fillStyle(0x5a3a28, 1); g.fillEllipse(x, 520, 170, 40); g.fillRect(x - 10, 520, 20, 80); }
    } else {
      fill(0x3e3a55, 0, 0, width, 720); fill(0x2b2a3c, 0, 380, width, 220);
      for (let x = 0, i = 0; x < width; x += 90, i++) g.fillStyle(0x1d2230, 1), g.fillTriangle(x, 400, x + 45, 140 + rand(i) * 120, x + 90, 400);
      fill(0x6b5643, 600, 230, 560, 370); g.fillStyle(0x4a3527, 1); g.fillTriangle(560, 230, 880, 90, 1200, 230);
    }
    // Paper grain over the whole set.
    for (let i = 0; i < width / 6; i++) { g.fillStyle(0xffffff, .025); g.fillRect(rand(i) * width, rand(i + 77) * 720, 2 + rand(i + 3) * 6, 1); }
  }
  update() {
    if (!this.player) return;
    const paused = this.bridge.paused();
    for (const [id, text] of this.labels) { const next = this.bridge.label(id); if (text.text !== next) text.setText(next); }
    if (paused) { this.wasPaused = true; return; }
    if (this.wasPaused) { Object.values(this.keys).forEach(k => k.reset()); this.wasPaused = false; }
    const axis = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown);
    // Real elapsed time (capped) keeps walking speed steady on slow or throttled frames.
    const dt = Math.min(this.game.loop.rawDelta, 100) / 1000;
    if (axis) this.facing = axis;
    this.player.x = Phaser.Math.Clamp(this.player.x + axis * SPEED * dt, 70, this.bridge.location.width - 70);
    this.player.setFlipX(this.facing < 0).setAngle(axis && !this.bridge.reduced() ? Math.sin(this.time.now / 90) * 2 : 0);
    const targets = [{ id: EXIT_ID, x: EXIT_X }, ...this.bridge.occupants];
    const nearest = targets.filter(t => Math.abs(t.x - this.player.x) <= REACH).sort((a, b) => Math.abs(a.x - this.player.x) - Math.abs(b.x - this.player.x))[0];
    const id = nearest?.id ?? '';
    if (id !== this.nearId) { this.nearId = id; this.bridge.near(id || null); }
    this.prompt.setVisible(!!nearest);
    if (nearest) this.prompt.setPosition(nearest.x, (this.labels.get(nearest.id)?.y ?? GROUND - 216) - 40 + Math.sin(this.time.now / 300) * 4);
    if (nearest && Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      if (nearest.id === EXIT_ID) this.bridge.exit(); else this.bridge.interact(nearest.id);
    }
  }
}
