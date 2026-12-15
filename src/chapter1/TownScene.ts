import Phaser from 'phaser';
import type { TownActivity, LocationDef, NpcDef, ObjectDef, Placement } from './content';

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
const GROUND = 600, SPEED = 320, REACH = 120;
const ADULT_HEIGHT = 216, CHILD_HEIGHT = 150;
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
  private nearId = ''; private wasPaused = false;
  constructor(bridge: TownBridge) { super('ChapterTown'); this.bridge = bridge; }
  preload() {
    this.load.image('town-set', this.bridge.location.background);
    this.load.image('town-player', '/assets/chapter1/front/priest.webp');
    this.load.image('town-player-side', '/assets/prologue/dungeon-v2/blond-side.webp');
    for (const o of this.bridge.occupants) {
      const npc = this.bridge.npc(o.id);
      const sprite = o.activity?.sprite ?? npc?.townSprite ?? npc?.sprite ?? this.bridge.object(o.id)?.sprite;
      if (sprite) this.load.image(`town-${o.id}`, sprite);
    }
  }
  create() {
    const { location } = this.bridge, width = location.width;

    // Limit the walkable stretch without squeezing the original panorama.
    const set = this.add.image(0, 0, 'town-set').setOrigin(0);
    set.setScale(720 / set.height);
    // Keep interaction labels and dialogue outside the light pass.
    const evening = this.bridge.slot === 2;
    if (evening) set.setTint(0xffbe92, 0xca98ae, 0xc49397, 0x917998);
    if (this.bridge.slot === 0) set.setTint(0xfff6dc, 0xefeaff, 0xfff0de, 0xe4e8fa);
    const light = this.add.graphics().setDepth(1);
    const sun = evening ? 0xffae54 : 0xfff3bd;
    light.fillGradientStyle(sun, sun, sun, sun, evening ? .32 : .16, .01, .02, 0);
    light.fillRect(0, 0, width, 720);

    for (const o of this.bridge.occupants) this.drawOccupant(o, evening);
    const target = this.bridge.occupants.find(o => o.id === this.bridge.resumeWho);
    const player = this.add.image(target ? target.x - 90 : location.exitX + 144, GROUND + 3, 'town-player').setOrigin(.5, 1).setDepth(8);
    this.player = player.setScale(ADULT_HEIGHT / player.height);
    const shadow = this.add.ellipse(0, GROUND + (evening ? 7 : 1), evening ? 140 : 84, 13, 0x321827, .32)
      .setAngle(evening ? 9 : 0).setDepth(4);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, () => { shadow.x = player.x + (evening ? 40 : 0); });
    this.prompt = this.add.text(0, 0, 'E', { fontFamily: 'Memory Serif, serif', fontSize: '22px', color: '#ffdc93', backgroundColor: '#511b1a', padding: { x: 10, y: 4 } })
      .setOrigin(.5).setDepth(20).setVisible(false);
    this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT,E') as Record<string, Phaser.Input.Keyboard.Key>;
    const camera = this.cameras.main;
    const frameTown = () => {
      const { width: w, height: h } = this.scale.gameSize;
      if (!w || !h) return;
      // World units match the artwork at 720px high. Never stretch the scenery.
      const zoom = Math.max(h / 720, w / width);
      camera.setSize(w, h).setZoom(zoom).setBounds(0, 0, width, 720);
      camera.startFollow(player, false, this.bridge.reduced() ? 1 : .13, 1, 0, h / zoom * .33);
      camera.centerOn(player.x, player.y - h / zoom * .33);
    };
    frameTown();
    this.scale.on(Phaser.Scale.Events.RESIZE, frameTown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, frameTown));
    this.bridge.ready();
  }

  private drawOccupant(o: Placement, evening: boolean) {
    const floor = GROUND - (o.activity?.inset ?? 0);
    const npc = this.bridge.npc(o.id), object = this.bridge.object(o.id), c = this.add.container(o.x, floor).setDepth(6);
    if (o.activity || npc?.townSprite || npc?.sprite || object?.sprite) {
      if (npc && evening) {
        this.add.ellipse(o.x + 40, floor + 7, 120, 12, 0x392238, .32).setAngle(9).setDepth(3);
      }
      const image = this.add.image(0, -(object?.lift ?? 0), `town-${o.id}`).setOrigin(.5, 1);
      const height = o.activity?.height ?? (npc ? (npc.small ? CHILD_HEIGHT : ADULT_HEIGHT) : object!.height!);
      image.setScale(height / image.height);
      if (!object?.lift) c.add(this.add.ellipse(0, 1, image.displayWidth * .94, 11, 0x120c14, .35));
      c.add(image);
      if (o.activity?.effect) this.addActivityEffect(c, o.activity.effect);
      if (npc && !this.bridge.reduced()) this.tweens.add({ targets: image, scaleY: image.scaleY * 1.012, duration: o.activity?.effect === 'music' ? 460 : 1400 + o.x % 580, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const top = floor - (object?.lift ?? 0) - image.displayHeight;
      this.labels.set(o.id, this.add.text(o.x, top - 24, this.bridge.label(o.id),
        { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#fff1d5', backgroundColor: '#201410ed', padding: { x: 12, y: 5 } }).setOrigin(.5).setDepth(7).setVisible(false));
      return;
    }
    if (npc) {
      c.setScale(.54);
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
    const label = this.add.text(o.x, GROUND - (npc ? (npc.small ? 110 : 172) : o.id === 'window' ? 350 : o.id === 'confessional' ? 355 : o.id === 'board' ? 270 : 230), this.bridge.label(o.id),
      { fontFamily: 'Memory Serif, serif', fontSize: '18px', color: '#fff1d5', backgroundColor: '#201410ed', padding: { x: 12, y: 5 } }).setOrigin(.5).setDepth(7);
    this.labels.set(o.id, label.setVisible(false));
  }
  private addActivityEffect(group: Phaser.GameObjects.Container, effect: NonNullable<TownActivity['effect']>) {
    if (this.bridge.reduced()) return;
    // Offsets are local to the illustrated props, measured from the sprite's feet.
    if (effect === 'glow') {
      const halo = this.add.graphics();
      for (let radius = 42; radius > 0; radius -= 4) {
        halo.fillStyle(0xffc151, .055).fillCircle(36, -148, radius);
      }
      group.add(halo);
      this.tweens.add({ targets: halo, alpha: .45, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return;
    }
    const music = effect === 'music';
    for (let i = 0; i < 2; i++) {
      const mark = this.add.graphics().setAlpha(0);
      if (music) {
        mark.fillStyle(0xffdf93).fillEllipse(0, 0, 8, 5).fillRect(2, -13, 2, 13);
        mark.lineStyle(2, 0xffdf93).lineBetween(3, -12, 9, -9);
        mark.setPosition(-60 - i * 10, -122);
      } else {
        mark.lineStyle(2, 0xffedcd, .77);
        for (let y = 0; y < 19; y++) {
          mark.lineBetween(3 * Math.sin(y / 4), -y, 3 * Math.sin((y + 1) / 4), -y - 1);
        }
        mark.setPosition(27 + i * 17, -92);
      }
      group.add(mark);
      // Fade by travel distance so every repeat has its own fade cycle.
      const startY = mark.y;
      const duration = music ? 1900 : 2400;
      this.tweens.add({
        targets: mark, y: startY - 40, x: mark.x + (i ? 9 : -9),
        angle: i ? 12 : -12, duration, delay: i * duration / 2, repeat: -1,
        onUpdate: () => mark.setAlpha(Math.sin(Math.PI * (startY - mark.y) / 40) * .85),
      });
    }
  }

  private faceMovement(direction: number) {
    const player = this.player;
    const texture = direction ? 'town-player-side' : 'town-player';
    if (player.texture.key !== texture) {
      player.setTexture(texture);
      player.setScale(ADULT_HEIGHT / player.height);
    }
    // The cape shifts the profile's feet off center. Anchor both views at the boots.
    player.setFlipX(direction < 0).setOrigin(.5 + direction * .1, 1);
    player.setAngle(direction && !this.bridge.reduced() ? Math.sin(this.time.now / 90) * 2 : 0);
  }

  update() {
    if (!this.player) return;
    const paused = this.bridge.paused();

    if (paused) {
      if (!this.wasPaused) this.faceMovement(0);
      this.wasPaused = true;
      return;
    }
    if (this.wasPaused) { Object.values(this.keys).forEach(k => k.reset()); this.wasPaused = false; }
    const axis = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown);
    // Real elapsed time (capped) keeps walking speed steady on slow or throttled frames.
    const dt = Math.min(this.game.loop.rawDelta, 100) / 1000;
    const previousX = this.player.x;
    this.player.x = Phaser.Math.Clamp(previousX + axis * SPEED * dt, 70, this.bridge.location.width - 70);
    this.faceMovement(Math.sign(this.player.x - previousX));
    const targets = [{ id: EXIT_ID, x: this.bridge.location.exitX }, ...this.bridge.occupants];
    const nearest = targets.filter(t => Math.abs(t.x - this.player.x) <= REACH).sort((a, b) => Math.abs(a.x - this.player.x) - Math.abs(b.x - this.player.x))[0];
    const id = nearest?.id ?? '';
    if (id !== this.nearId) { this.nearId = id; this.bridge.near(id || null); }
    for (const [key, text] of this.labels) {
      text.setVisible(id === key);
      if (id === key && text.text !== this.bridge.label(key)) text.setText(this.bridge.label(key));
    }
    this.prompt.setVisible(!!nearest);
    if (nearest) this.prompt.setPosition(nearest.x, (this.labels.get(nearest.id)?.y ?? 390) - 40 + (this.bridge.reduced() ? 0 : Math.sin(this.time.now / 300) * 4));
    if (nearest && Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      if (nearest.id === EXIT_ID) this.bridge.exit(); else this.bridge.interact(nearest.id);
    }
  }
}
