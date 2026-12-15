import Phaser from 'phaser';
import type { LocationDef, NpcDef, ObjectDef, Placement } from './content';

export const EXIT_ID = '__exit';
export interface TownBridge {
  location: LocationDef; slot: number; resumeWho?: string; occupants: Placement[];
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
  // Keep walking distance and interaction reach in the original map coordinates.
  private walkX = 0;
  private sceneryScale = 1;
  private anchors: { item: Phaser.GameObjects.Components.Transform; x: number }[] = [];
  private player!: Phaser.GameObjects.Image;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private prompt!: Phaser.GameObjects.Text;
  private nearId = ''; private facing = 1; private wasPaused = false;
  constructor(bridge: TownBridge) { super('ChapterTown'); this.bridge = bridge; }
  preload() {
    this.load.image('town-set', this.bridge.location.background);
    this.load.image('town-player', '/assets/prologue/dungeon-v2/blond-side.webp');
    for (const o of this.bridge.occupants) {
      const sprite = this.bridge.npc(o.id)?.sprite ?? this.bridge.object(o.id)?.sprite;
      if (sprite) this.load.image(`town-${o.id}`, sprite);
    }
  }
  create() {
    const { location } = this.bridge, width = location.width;

    const set = this.add.image(0, 0, 'town-set').setOrigin(0).setDisplaySize(width, 720);
    // Keep interaction labels and dialogue outside the light pass.
    const evening = this.bridge.slot === 2;
    if (evening) set.setTint(0xffbe92, 0xca98ae, 0xc49397, 0x917998);
    if (this.bridge.slot === 0) set.setTint(0xfff6dc, 0xefeaff, 0xfff0de, 0xe4e8fa);
    const light = this.add.graphics().setDepth(1);
    const sun = evening ? 0xffae54 : 0xfff3bd;
    light.fillGradientStyle(sun, sun, sun, sun, evening ? .32 : .16, .01, .02, 0);
    light.fillRect(0, 0, width, 720);
    if (evening) {
      for (const o of this.bridge.occupants) {
        if (this.bridge.npc(o.id)) {
          const item = this.add.ellipse(o.x + 77, GROUND + 15, 228, 22, 0x392238, .32).setAngle(9).setDepth(3);
          this.anchors.push({ item, x: item.x });
        }
      }
    }

    for (const o of this.bridge.occupants) this.drawOccupant(o);
    const target = this.bridge.occupants.find(o => o.id === this.bridge.resumeWho);
    const player = this.add.image(target ? target.x - 90 : 260, GROUND + 6, 'town-player').setOrigin(.5, 1).setDepth(8);
    this.player = player.setScale(PLAYER_HEIGHT / player.height);
    const shadow = this.add.ellipse(0, GROUND + (evening ? 15 : 2), evening ? 214 : 92, 18, 0x321827, .32)
      .setAngle(evening ? 9 : 0).setDepth(4);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, () => { shadow.x = player.x + (evening ? 75 : 0); });
    this.prompt = this.add.text(0, 0, 'E', { fontFamily: 'Memory Serif, serif', fontSize: '22px', color: '#ffdc93', backgroundColor: '#511b1a', padding: { x: 10, y: 4 } })
      .setOrigin(.5).setDepth(20).setVisible(false);
    this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT,E') as Record<string, Phaser.Input.Keyboard.Key>;
    this.walkX = player.x;
    for (const item of this.labels.values()) this.anchors.push({ item, x: item.x });
    const camera = this.cameras.main;
    const frameTown = () => {
      const { width: w, height: h } = this.scale.gameSize;
      if (!w || !h) return;
      // Leave room above prompts and below feet. On wide screens extend the
      // scenery and spacing alone, keeping the paper figures proportional.
      const viewHeight = Phaser.Math.Clamp(1100 * h / w, 570, 660);
      const zoom = h / viewHeight;
      this.sceneryScale = Math.max(1, w / zoom * 1.1 / width);
      set.setDisplaySize(width * this.sceneryScale, 720);
      light.scaleX = this.sceneryScale;
      for (const { item, x } of this.anchors) item.x = x * this.sceneryScale;
      player.x = this.walkX * this.sceneryScale;
      camera.setSize(w, h).setZoom(zoom).setBounds(0, 0, width * this.sceneryScale, 720);
      camera.startFollow(player, false, this.bridge.reduced() ? 1 : .13, 1, 0, viewHeight * .33);
    };
    frameTown();
    this.scale.on(Phaser.Scale.Events.RESIZE, frameTown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, frameTown));
    this.bridge.ready();
  }

  /** Paper-cut silhouettes: robe, head, offset shadow. Placeholder until real character art. */
  private drawOccupant(o: Placement) {
    const npc = this.bridge.npc(o.id), object = this.bridge.object(o.id), c = this.add.container(o.x, GROUND).setDepth(6);
    this.anchors.push({ item: c, x: o.x });
    if (npc?.sprite || object?.sprite) {
      const shadow = this.add.ellipse(0, 2, 120, 18, 0x120c14, .35);
      const image = this.add.image(0, -(object?.lift ?? 0), `town-${o.id}`).setOrigin(.5, 1);
      image.setScale(npc ? FIGURE_SCALE : object!.height! / image.height);
      c.add(object?.lift ? [image] : [shadow, image]);
      if (npc && !this.bridge.reduced()) this.tweens.add({ targets: image, scaleY: image.scaleY * 1.012, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const top = GROUND - (object?.lift ?? 0) - image.displayHeight;
      this.labels.set(o.id, this.add.text(o.x, top - 24, this.bridge.label(o.id),
        { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#fff1d5', backgroundColor: '#201410ed', padding: { x: 12, y: 5 } }).setOrigin(.5).setDepth(7).setVisible(false));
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
      { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#fff1d5', backgroundColor: '#201410ed', padding: { x: 12, y: 5 } }).setOrigin(.5).setDepth(7);
    this.labels.set(o.id, label.setVisible(false));
  }
  update() {
    if (!this.player) return;
    const paused = this.bridge.paused();

    if (paused) { this.wasPaused = true; return; }
    if (this.wasPaused) { Object.values(this.keys).forEach(k => k.reset()); this.wasPaused = false; }
    const axis = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown);
    // Real elapsed time (capped) keeps walking speed steady on slow or throttled frames.
    const dt = Math.min(this.game.loop.rawDelta, 100) / 1000;
    if (axis) this.facing = axis;
    this.walkX = Phaser.Math.Clamp(this.walkX + axis * SPEED * dt, 70, this.bridge.location.width - 70);
    this.player.x = this.walkX * this.sceneryScale;
    this.player.setFlipX(this.facing < 0).setAngle(axis && !this.bridge.reduced() ? Math.sin(this.time.now / 90) * 2 : 0);
    const targets = [{ id: EXIT_ID, x: EXIT_X }, ...this.bridge.occupants];
    const nearest = targets.filter(t => Math.abs(t.x - this.walkX) <= REACH).sort((a, b) => Math.abs(a.x - this.walkX) - Math.abs(b.x - this.walkX))[0];
    const id = nearest?.id ?? '';
    if (id !== this.nearId) { this.nearId = id; this.bridge.near(id || null); }
    for (const [key, text] of this.labels) {
      text.setVisible(id === key);
      if (id === key && text.text !== this.bridge.label(key)) text.setText(this.bridge.label(key));
    }
    this.prompt.setVisible(!!nearest);
    if (nearest) this.prompt.setPosition(nearest.x * this.sceneryScale, (this.labels.get(nearest.id)?.y ?? 240) - 40 + (this.bridge.reduced() ? 0 : Math.sin(this.time.now / 300) * 4));
    if (nearest && Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      if (nearest.id === EXIT_ID) this.bridge.exit(); else this.bridge.interact(nearest.id);
    }
  }
}
