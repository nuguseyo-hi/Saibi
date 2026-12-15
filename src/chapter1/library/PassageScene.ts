import type Phaser from 'phaser';
import { DenialPen } from '../../prologue/DenialPen';
import { ban, boundary, floor, site, span, steps, type Draft } from './passage';
import type { LibraryWalker } from './LibraryWalker';

export interface PassageBridge {
  draft: () => Draft;
  strike: () => void;
  pan: (x: number) => void;
}

export class PassageScene {
  private pen: DenialPen;
  private scenery: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private last?: Draft;
  constructor(private scene: Phaser.Scene, private bridge: PassageBridge, private paused: () => boolean) {
    scene.cameras.main.setBounds(0, 0, span, 720);
    if (bridge.draft() === 'sealed') {
      scene.cameras.main.scrollX = span - 1280;
      bridge.pan(span - 1280);
    }
    for (let i = 0; i < 3; i++) {
      scene.add.image(i*1280, 0, i === 1 ? 'aisle' : 'archive').setOrigin(0).setDisplaySize(1280,720)
        .setTint([0xfff3dd,0xbdb3d5,0xffcc99][i]);
    }
    const binding = scene.add.graphics();
    for (const x of [1280,2560]) {
      binding.fillStyle(0x231618).fillRect(x-15,0,30,floor);
      for (const dx of [-12,-7,7,12]) binding.lineStyle(1,0xa57949).lineBetween(x+dx,0,x+dx,floor);
      for (let y=20; y<floor; y+=110) {
        binding.fillStyle(0x9d7347).fillTriangle(x-8,y,x+8,y,x,y+24).fillTriangle(x-8,y,x+8,y,x,y-24);
        binding.fillStyle(0x4f191d).fillCircle(x,y,5);
      }
    }
    // Moving dust on a separate plane, behind the text and the player.
    const fringe = scene.add.graphics().setScrollFactor(1.12).setDepth(2);
    for (let x=120; x<4300; x+=520) {
      const y=80+(x%93);
      fringe.lineStyle(3,0x6a1b17).lineBetween(x,0,x,y).fillStyle(0xb78b4e).fillCircle(x,y,6);
      fringe.fillStyle(0x41101a).fillTriangle(x-9,y+7,x+9,y+7,x,y+55);
    }
    const dust = scene.add.graphics().setScrollFactor(.55);
    for (let i = 0; i < 125; i++) dust.fillStyle(0xffdd97,.5).fillCircle(i*23, 65+(i*i*37)%500,1+i%2);
    this.scenery = scene.add.graphics();
    this.label = scene.add.text(900,ban.y,ban.text,{fontFamily:'Memory Serif, serif',fontSize:'30px',color:'#ffdcac'}).setOrigin(.5);
    this.pen = new DenialPen(scene, () => !paused() && bridge.draft()==='deny' && this.atBan
      ? { words:[ban], commit:bridge.strike } : undefined);
  }

  private atBan = false;
  get aiming() { return this.pen.held; }
  update(actor: LibraryWalker, delta: number, reduced: boolean) {
    const draft = this.bridge.draft();
    if (this.last !== draft) {
      this.last = draft;
      this.draw(draft);
    }
    if (this.paused() || draft !== "deny") this.pen.cancel();
    const x = actor.x;
    let ground = floor;
    let limit = boundary(draft);
    if (draft === 'swap' || draft === 'seal' || draft === 'sealed') {
      // After the exchange, unfold a return flight. Never clamp a walker
      // approaching from the far side to the opposite edge of a book.
      if (draft !== 'swap' && x >= 2420 && x < 2590) ground = steps[0].y;
      for (const step of steps) {
        if (x < step.x + step.width && actor.y > step.y + 1 && (draft === 'swap' || x <= step.x)) {
          limit = Math.min(limit, step.x + 18);
          break;
        }
        if (x >= step.x - 16 && x < step.x + step.width) ground = step.y;
      }
    }
    actor.setSurface(ground, limit);
    const camera = this.scene.cameras.main;
    const goal = Math.max(0,Math.min(span-1280,x-540));
    if (!this.aiming && !this.paused()) {
      camera.scrollX += (goal-camera.scrollX) * (reduced ? 1 : 1-Math.exp(-delta/85));
      this.bridge.pan(camera.scrollX);
    }
    const place = actor.grounded ? site(draft,x,actor.y) : null;
    this.atBan = place === 'Q';
    return place;
  }

  private draw(draft: Draft) {
    const g = this.scenery.clear();
    const stop = boundary(draft);
    const locked = stop === 900;
    this.label.setVisible(locked);
    if (draft !== 'sealed') {
      for (const offset of [-11,0,11]) {
        g.lineStyle(3,0x521421).lineBetween(stop+offset,0,stop-offset,floor);
        g.lineStyle(1,0xe2ac62).lineBetween(stop+offset+2,0,stop-offset+2,floor);
      }
      for (let y=80; y<floor; y+=78) {
        g.fillStyle(0x771e27).fillCircle(stop,y,10).lineStyle(2,0xe3b477).strokeCircle(stop,y,10);
      }
    }
    if (locked) g.fillStyle(0x30131a).fillRect(802,354,196,64).lineStyle(2,0xc6965f).strokeRect(807,359,186,54);
    if (draft==='silent') g.fillStyle(0x080816,.74).fillRect(1280,0,1280,floor);
    if (draft==='swap'||draft==='seal'||draft==='sealed') {
      const flight = draft === 'swap' ? steps : [...steps, { ...steps[0], x:2420 }];
      for (const {x,y,width} of flight) {
        g.fillStyle(0x281615,.8).fillRect(x,y,width,floor-y);
        for(let row=y;row<floor;row+=27){
          g.fillStyle(row%2 ? 0x61252a : 0x393233).fillRoundedRect(x+1,row,width-2,26,5);
          g.lineStyle(1,0xb58553).strokeRoundedRect(x+4,row+3,width-8,20,4);
          for(const dx of [15,22,width-22,width-15]) g.lineBetween(x+dx,row+3,x+dx,row+23);
        }
        g.fillStyle(0xffdb89).fillRect(x,y,width,4);
      }
    }
  }
}
