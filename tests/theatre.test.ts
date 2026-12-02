import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTheatre, theatre, theatreCue } from '../src/prologue/theatre.ts';
import { scenario, meta } from '../src/prologue/content.ts';
import {
  BASE, FLOOR_Y, NIGHT_GRIP_L, apply, channelNames, crossbarMatrix, cueDuration, cueOrder, drawOrder, finalPose, handMatrix, landscapeBox,
  landscapeLayers, partMatrix, poseAt, puppetJoints, sinkDepth, startPose, strings, sunCentre,
} from '../src/prologue/theatreMotion.ts';
import type { Matrix } from '../src/prologue/theatreMotion.ts';

test('staging covers theatre dialogue without targeting other scenes', () => {
  const ids = scenario.nodes.filter(n => meta[n.id].scene === 'theatre').map(n => n.id).sort();
  assert.deepEqual(Object.keys(theatre.nodes).sort(), ids);
  assert.equal(theatreCue('myth_0'), 'creation');
  assert.equal(theatreCue('myth_4'), 'puppetry');
  assert.equal(theatreCue('myth_5'), 'sunset');
  assert.equal(theatreCue('prayer'), 'prayer');
  assert.equal(theatreCue('forced_yes'), 'intervention');
  assert.equal(theatreCue('praise'), 'night');
});

test('malformed staging data fails before display', () => {
  assert.throws(() => parseTheatre({ nodes: { myth_0: 'execute' } }));
  assert.throws(() => parseTheatre({ nodes: { 'bad id': 'day' } }));
  assert.throws(() => parseTheatre({}));
});

test('each cue starts from the settled pose of the previous one, so skipping never jumps', () => {
  assert.deepEqual(startPose('creation'), BASE);
  for (let i = 1; i < cueOrder.length; i++) {
    const cue = cueOrder[i];
    assert.deepEqual(poseAt(cue, 0), finalPose(cueOrder[i - 1]), `${cue} begins where ${cueOrder[i - 1]} ended`);
    assert.deepEqual(poseAt(cue, cueDuration(cue)), finalPose(cue), `${cue} ends on its final pose`);
  }
  for (const cue of cueOrder) for (let t = 0; t <= cueDuration(cue); t += 97) {
    const pose = poseAt(cue, t);
    for (const c of channelNames) assert.ok(Number.isFinite(pose[c]), `${cue}@${t} ${c}`);
  }
});

const uniform = (m: Matrix) => {
  const sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]);
  return Math.abs(sx - sy) < 1e-9 && Math.abs(m[0] * m[2] + m[1] * m[3]) < 1e-9;
};
test('every moving art piece is only moved, rotated and uniformly scaled (never stretched)', () => {
  for (const cue of cueOrder) for (const t of [0, cueDuration(cue) / 3, cueDuration(cue)]) {
    const p = poseAt(cue, t), joints = puppetJoints(p);
    for (const id of drawOrder) assert.ok(uniform(partMatrix(joints[id], id)), `${cue} ${id}`);
    assert.ok(uniform(handMatrix(p, 'l')) && uniform(handMatrix(p, 'r')) && uniform(crossbarMatrix(p)));
  }
});

test('opening stage is empty; the collage waits under the floor until the sun is lit', () => {
  const opening = poseAt('creation', 2400);
  assert.equal(opening.puppet, 0);
  assert.ok(sunCentre(opening).y < -100, 'sun is still off stage');
  for (const l of landscapeLayers) {
    const box = landscapeBox(l.id);
    assert.equal(opening[l.rise], 0);
    assert.ok(box.y + sinkDepth(box) >= FLOOR_Y, `${l.id} hides below the floor line`);
  }
  const lit = finalPose('creation');
  for (const l of landscapeLayers) assert.equal(lit[l.rise], 1);
  assert.equal(lit.sunGlow, 1);
});

test('the marionette stands on the floor, kneels with its knees on it, and prays with joined hands', () => {
  const standing = finalPose('puppetry'), sj = puppetJoints(standing);
  const foot = apply(sj['foot-left'], 440, 1526);
  assert.ok(Math.abs(foot.y - FLOOR_Y) < 6, `feet on floor: ${foot.y}`);
  assert.equal(standing.smile, 1);

  const praying = finalPose('prayer'), pj = puppetJoints(praying);
  const left = apply(pj['hand-left'], 223, 857), right = apply(pj['hand-right'], 750, 881);
  assert.ok(Math.hypot(left.x - right.x, left.y - right.y) < 14, 'wrists meet in front of the chest');
  const knee = apply(pj['shin-left'], 430, 1051);
  assert.ok(Math.abs(knee.y - FLOOR_Y) < 20, `knee rests on the floor: ${knee.y}`);
  assert.equal(praying.smile, 1, 'the smile stays while kneeling');
  assert.equal(praying.tearL, 1); assert.equal(praying.tearR, 1);
});

test('the sun sets counter-clockwise from the upper left and is gone by the prayer', () => {
  const day = sunCentre(finalPose('day')), mid = sunCentre(poseAt('sunset', 2200)), night = sunCentre(finalPose('sunset'));
  assert.ok(day.x < 836 && day.y < 470, 'starts upper left');
  assert.ok(mid.x < day.x && mid.y > day.y, 'moves left and down');
  assert.ok(night.y > FLOOR_Y && night.x < 300, 'ends behind the left drape below the floor');
  assert.equal(finalPose('sunset').night, 1);
});

test('strings connect the crossbar to the doll in every pose', () => {
  for (const cue of ['puppetry', 'sunset', 'prayer'] as const) {
    const p = finalPose(cue), list = strings(p);
    assert.equal(list.length, 6);
    for (const s of list) assert.ok(s.a.y < s.b.y, `${cue}: string hangs from the bar`);
  }
});

test('the refused answer tears the stage, borrows the left hand and returns it', () => {
  const night = finalPose('night'), held = apply(handMatrix(night, 'l'), (809 - 10) * 0.75, (536 - 78) * 0.75);
  assert.ok(Math.hypot(held.x - NIGHT_GRIP_L.x, held.y - NIGHT_GRIP_L.y) < 3, 'free hand starts exactly at its grip');
  assert.ok(poseAt('intervention', 350).tear > 0.5, 'strips shift right after the freeze');
  assert.ok(poseAt('intervention', 150).tension === 1, 'strings freeze taut');
  const away = poseAt('intervention', 1600);
  assert.equal(away.hlVis, 0); assert.equal(away.hlGrip, 0);
  const done = finalPose('intervention');
  assert.equal(done.tear, 0); assert.equal(done.flash, 0); assert.equal(done.chroma, 0);
  assert.equal(done.hlVis, 1); assert.equal(done.hlGrip, 1);
  // free-hand coordinates are unused while gripped; everything else returns to the night tableau
  for (const c of channelNames) if (!['head', 'torso', 'hlX', 'hlY', 'hlRot', 'tearSeed'].includes(c)) assert.ok(Math.abs(done[c] - night[c]) < 1e-9, c);
  assert.notEqual(done.head, night.head, 'the doll glances at the audience only in this scene');
  assert.ok(Math.max(...Array.from({ length: 34 }, (_, i) => poseAt('intervention', i * 100).flash)) <= 1);
});
