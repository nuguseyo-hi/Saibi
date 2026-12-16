import Phaser from 'phaser';
import { physics } from '../../prologue/sideScroll';

// Shared locomotion for the archive. All coordinates use the puppet's feet.
export class LibraryWalker {
  private actor!: Phaser.Physics.Arcade.Image;
  private shadow!: Phaser.GameObjects.Ellipse;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private lastFloor = -Infinity;
  private jumpAt = -Infinity;
  pace = 1;
  lift = 1;
  returnTo(x:number) {
    (this.actor.body as Phaser.Physics.Arcade.Body).reset(x,this.floor);
    this.stagger=0;
    this.actor.setVelocity(0);
  }
  private stride = 0;
  private stagger = 0;

  constructor(private scene: Phaser.Scene, texture: string, x: number, private floor: number, paused: () => boolean, height = 145) {
    this.shadow = scene.add.ellipse(x, floor, 74, 10, 0x1b0f0d, .6);
    scene.physics.world.setBounds(20, 0, 1240, floor);
    this.actor = scene.physics.add.image(x, floor, texture).setOrigin(.5, 1);
    this.actor.setScale(height / this.actor.height).setCollideWorldBounds(true).setGravityY(physics.gravity);
    this.keys = scene.input.keyboard!.addKeys('A,D,LEFT,RIGHT,SPACE') as typeof this.keys;
    // A tap may start and end between frames. Remember the press even after keyup.
    this.keys.SPACE.on('down', () => {
      if (!paused()) this.jumpAt = scene.time.now;
    });
  }

  get x() { return this.actor.x; }
  get y() { return this.actor.y; }
  get jumpHeight() { return this.floor - this.actor.y; }

  private push = -230;
  /** Knock the puppet aside: `push` px/s horizontally for `ms`. Defaults to the praise wave's shove back. */
  recoil(push = -230, ms = 180) {
    this.push = push;
    this.stagger = ms;
    this.actor.setVelocityY(-145);
  }

  get grounded() { return this.actor.body!.blocked.down; }

  setSurface(floor: number, right: number) {
    const world = this.scene.physics.world;
    if (floor === this.floor && world.bounds.right === right) return;
    world.setBounds(20, 0, right - 20, floor);
    this.floor = floor;
    this.shadow.setY(floor);
    // Step up from either a walk or a low jump without clipping through the paper.
    if (this.actor.y > floor) {
      this.actor.setY(floor);
      this.actor.body!.updateFromGameObject();
    }
  }

  update(time: number, delta: number, paused: boolean, reduced: boolean) {
    const body = this.actor.body as Phaser.Physics.Arcade.Body;
    if (paused) {
      this.scene.physics.world.pause();
      this.actor.setVelocityX(0);
      this.jumpAt = -Infinity;
      for (const key of Object.values(this.keys)) key.reset();
      return;
    }
    this.scene.physics.world.resume();
    this.actor.setTint(this.stagger > 0 ? 0xff9384 : 0xffffff);
    if (this.stagger > 0) {
      this.stagger -= delta;
      this.actor.setVelocityX(this.push);
      return;
    }
    const k = this.keys;
    const axis = Number(k.D.isDown || k.RIGHT.isDown) - Number(k.A.isDown || k.LEFT.isDown);
    this.actor.setVelocityX(axis * physics.speed * this.pace);
    if (axis) this.actor.setFlipX(axis < 0);
    if (body.blocked.down) this.lastFloor = time;
    if (time - this.jumpAt < 125 && time - this.lastFloor < 95) {
      this.actor.setVelocityY(-physics.jumpSpeed * this.lift);
      this.jumpAt = this.lastFloor = -Infinity;
    }
    this.stride += delta / 90;
    const walking = axis && body.blocked.down && !reduced;
    this.actor.setAngle(walking ? axis * (2 + Math.sin(this.stride) * 2) : 0);
    this.shadow.setX(this.actor.x).setAlpha(Math.max(.15, .65 - (this.floor - this.actor.y) / 160));
  }
}
