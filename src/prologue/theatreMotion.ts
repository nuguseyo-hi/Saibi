/**
 * Puppet-theatre staging for the prologue's opening myth.
 *
 * Pure visual timeline: no React, DOM, store or persistence. Every cue starts from the
 * final pose of the cue before it, so skipping a line snaps the running motion to its
 * end state and the next motion continues from there.
 */
import art from './theatreArt.json' with { type: 'json' };

export const STAGE = { width: 1672, height: 941 } as const;
export const FLOOR_Y = 705;
export const cueOrder = ['creation', 'day', 'puppetry', 'sunset', 'prayer', 'night', 'intervention'] as const;
export type Cue = typeof cueOrder[number];

const channels = [
  // house curtain and tassels
  'curtain', 'curtainLift', 'tasselL', 'tasselR', 'footlight',
  // light
  'backLight', 'sunGlow', 'floorLight', 'puppetLight', 'night',
  // sun
  'sunX', 'sunY', 'sunRot', 'sunLift', 'sunShadow', 'sunPress', 'sunOrbit', 'sunTremble',
  // collage, 0 = folded under the floor, 1 = standing
  'far', 'farTilt', 'ruinsL', 'ruinsLTilt', 'ruinsR', 'ruinsRTilt', 'hills', 'hillsTilt', 'plantsL', 'plantsR', 'plantsTilt',
  // white hands: fingertip position/rotation when free, grip = held on the crossbar
  'hlX', 'hlY', 'hlRot', 'hlGrip', 'hlVis', 'hrX', 'hrY', 'hrRot', 'hrGrip',
  // crossbar and strings
  'barX', 'barY', 'barRot', 'tension', 'armTension',
  // marionette
  'puppet', 'px', 'py', 'pRot', 'torso', 'head', 'hair', 'cape',
  'uaL', 'laL', 'hdL', 'uaR', 'laR', 'hdR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR',
  'smile', 'tearL', 'tearR',
  // the audience's refusal: torn stage strips, ink where the sun was, a single flash
  'tear', 'tearSeed', 'inkBlot', 'flash', 'chroma',
] as const;
export type Channel = typeof channels[number];
export type Pose = Record<Channel, number>;
export const channelNames: readonly Channel[] = channels;

type Ease = 'lin' | 'in' | 'out' | 'io' | 'sine';
/** [time ms from cue start, target value (null = hold), easing into the key] */
type Key = readonly [number, number | null, Ease?];
type Timeline = Partial<Record<Channel, readonly Key[]>>;

const easings: Record<Ease, (p: number) => number> = {
  lin: p => p,
  in: p => p * p * p,
  out: p => 1 - (1 - p) ** 3,
  io: p => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2),
  sine: p => (1 - Math.cos(Math.PI * p)) / 2,
};

/** A damped wobble that ends exactly on `rest`, e.g. paper settling after arrival. */
function settle(start: number, rest: number, amplitudes: number[], step: number): Key[] {
  return [...amplitudes.map((a, i) => [start + step * (i + 1), rest + a, 'io'] as Key), [start + step * (amplitudes.length + 1), rest, 'io']];
}

const SUN_HOME = { x: 535, y: 318 } as const;
export const SUN_SIZE = 440;
/** The sun sets on an arc around a point low on the stage, counter-clockwise from the upper left. */
export const SUN_ORBIT_CENTER = { x: 830, y: 830 } as const;
const HAND_SCALE = 0.5;
const BAR_HOME = { x: 960, y: 150 } as const;
const PUPPET_HOME = { x: 975, y: 545 } as const;
const PUPPET_SCALE = 0.2556;

export const BASE: Pose = Object.fromEntries(channels.map(c => [c, 0])) as Pose;
Object.assign(BASE, {
  footlight: 1, hlVis: 1, tearSeed: 1, backLight: 0.12, sunX: 760, sunY: -360, sunRot: 14, sunShadow: 26,
  hillsTilt: 88, hlX: 230, hlY: -420, hlRot: 18, hrX: 1500, hrY: -430, hrRot: -10,
  barX: BAR_HOME.x + 40, barY: -330, barRot: 8, tension: 1, armTension: 1,
  px: PUPPET_HOME.x + 40, py: -45, pRot: 6, head: 14, hair: 6, cape: 4, uaL: -4, uaR: 4, laL: 6, laR: -6, thL: -4, shL: 8, thR: 5, shR: -8,
});

const SUN_EDGE = { x: 30, y: -206 } as const;
/** Left fingertip while it holds the crossbar at night (checked against handMatrix in tests). */
export const NIGHT_GRIP_L = { x: 766, y: 191, rot: 1 } as const; // pinch point on the sun's upper rim, from the centre

export const HOUSE_CURTAIN_OPEN_MS = 3000;
export const HOUSE_CURTAIN_CLOSE_MS = 840;
export type HouseCurtainPose = Pick<Pose, 'curtain' | 'curtainLift' | 'footlight'>;
const houseCurtainTracks = {
  curtainLift: [[600, null], [1050, -9, 'io'], [1400, 0, 'out']],
  curtain: [[1050, null], [2650, 1.035, 'io'], [HOUSE_CURTAIN_OPEN_MS, 1, 'out']],
  footlight: [[1500, null], [HOUSE_CURTAIN_OPEN_MS, 0.35, 'io']],
} as const satisfies Timeline;

const timelines: Record<Cue, Timeline> = {
  creation: {
    // 0-3s: closed curtain, footlight only, tension, opening with a small rebound.
    ...houseCurtainTracks,
    tasselL: [[2550, null], ...settle(2550, 0, [6, -3.5, 1.6], 260)],
    tasselR: [[2650, null], ...settle(2650, 0, [-5.5, 3, -1.2], 260)],
    backLight: [[2100, null], [3000, 0.24, 'io'], [6300, null], [7300, 1, 'io']],
    // 3-7.7s: the white hand brings the sun from above, aligns, presses, lights it.
    hlX: [[2600, null], [4600, SUN_HOME.x + SUN_EDGE.x + 34, 'io'], [5200, SUN_HOME.x + SUN_EDGE.x, 'io'], [5550, SUN_HOME.x + 6, 'io'], [6150, null], [7050, null], [8000, 140, 'in']],
    hlY: [[2600, null], [4600, SUN_HOME.y + SUN_EDGE.y - 18, 'io'], [5200, SUN_HOME.y + SUN_EDGE.y, 'io'], [5550, SUN_HOME.y - 6, 'io'], [5750, SUN_HOME.y + 4, 'out'], [6150, SUN_HOME.y - 26, 'io'], [7050, null], [8000, -520, 'in']],
    hlRot: [[2700, null], [4600, -4, 'io'], [5550, 6, 'io'], [6150, null], [8000, 20, 'in']],
    sunX: [[2820, null], [4720, SUN_HOME.x + 34, 'io'], [5260, SUN_HOME.x, 'io']],
    sunY: [[2820, null], [4720, SUN_HOME.y - 18, 'io'], [5260, SUN_HOME.y, 'io']],
    sunRot: [[2900, null], [4000, -7, 'io'], [4700, 4, 'io'], [5260, -2.6, 'io'], [5600, 0, 'io']],
    sunShadow: [[4600, null], [5300, 9, 'io'], [5750, 2, 'out'], [6100, 3, 'io']],
    sunPress: [[5550, null], [5700, 1, 'out'], [6050, 0, 'io']],
    sunGlow: [[6050, null], [6700, 1, 'out']],
    sunTremble: [[7100, null], ...settle(7100, 0, [0.9, -0.7, 0.4], 110)],
    floorLight: [[6700, null], [7700, 1, 'io']],
    // 7-10.6s: the collage rises from the far mountains to the front plants.
    far: [[6600, null], [8100, 1, 'out']],
    farTilt: [[7700, null], ...settle(7700, 0, [1.6, -0.8], 220)],
    ruinsL: [[7750, null], [8750, 1, 'out']],
    ruinsLTilt: [[8500, null], ...settle(8500, 0, [-2.2, 1, -0.4], 180)],
    ruinsR: [[8000, null], [9000, 1, 'out']],
    ruinsRTilt: [[8750, null], ...settle(8750, 0, [2, -0.9, 0.35], 180)],
    hills: [[8500, null], [8750, 1, 'out']],
    hillsTilt: [[8500, null], [9450, -4, 'out'], [9700, 1.5, 'io'], [9900, 0, 'io']],
    plantsL: [[9100, null], [9850, 1, 'out']],
    plantsR: [[9250, null], [10000, 1, 'out']],
    plantsTilt: [[9700, null], ...settle(9700, 0, [2.4, -1.1], 170)],
  },
  day: {},
  puppetry: {
    // The same white hand returns and, with the other, lowers the crossbar and the slack doll.
    hlGrip: [[1, 1]], hrGrip: [[1, 1]], puppet: [[1, 1]],
    barX: [[850, BAR_HOME.x + 20, 'out'], [1250, null], [2200, BAR_HOME.x - 50, 'io'], [3000, BAR_HOME.x - 60, 'io']],
    barY: [[850, BAR_HOME.y + 34, 'out'], [1050, BAR_HOME.y + 48, 'io'], [1500, BAR_HOME.y - 6, 'io'], [1800, BAR_HOME.y, 'io']],
    barRot: [[850, 3, 'out'], [1400, 0, 'io'], [2300, -6, 'io'], [3000, -3, 'io']],
    tension: [[850, null], [1050, 0.15, 'io'], [1500, 1, 'io']],
    armTension: [[850, null], [1050, 0.1, 'io'], [1550, 1, 'io']],
    px: [[850, PUPPET_HOME.x + 20, 'out'], [1700, null], [2100, PUPPET_HOME.x - 10, 'io'], [2500, PUPPET_HOME.x - 40, 'io']],
    py: [[850, PUPPET_HOME.y + 16, 'out'], [1050, PUPPET_HOME.y + 24, 'io'], [1500, PUPPET_HOME.y + 10, 'io'], [1950, PUPPET_HOME.y, 'io']],
    pRot: [[850, 0, 'out'], [1950, null], [2900, -2, 'io']],
    head: [[1050, 18, 'io'], [1450, 0, 'io'], [2500, null], [3000, -8, 'io']],
    hair: [[1100, 8, 'io'], [1600, -2, 'io'], [1850, 0, 'io'], [3100, -3, 'io']],
    torso: [[1050, 4, 'io'], [1650, 0, 'io'], [2600, null], [3050, -3, 'io']],
    cape: [[1050, 6, 'io'], [1750, -2, 'io'], [2000, 0, 'io'], [2350, 3, 'io'], [2800, -1.5, 'io'], [3200, 0, 'io']],
    uaL: [[1050, -6, 'io'], [1600, 0, 'io'], [2200, 5, 'io'], [2450, -3, 'io'], [2650, null], [3200, 22, 'io']],
    uaR: [[1050, 6, 'io'], [1600, 0, 'io'], [2250, 4, 'io'], [2500, -4, 'io'], [2700, null], [3250, -22, 'io']],
    laL: [[1100, 8, 'io'], [1700, 0, 'io'], [2750, null], [3300, 14, 'io']],
    laR: [[1100, -8, 'io'], [1700, 0, 'io'], [2800, null], [3350, -14, 'io']],
    hdL: [[2900, null], [3350, -12, 'io']],
    hdR: [[2950, null], [3400, 12, 'io']],
    // Feet land, the knees straighten last, then 1.5 steps toward the sunlight without sliding.
    thL: [[1050, -7, 'io'], [1800, 0, 'io'], [2100, 4, 'io'], [2250, 0, 'io'], [2500, -10.6, 'io'], [2650, -5, 'io'], [2800, 0, 'io']],
    shL: [[1050, 12, 'io'], [1850, 0, 'io'], [2050, -12, 'io'], [2250, 0, 'io'], [2650, -10, 'io'], [2800, 0, 'io']],
    thR: [[1050, 8, 'io'], [1800, 0, 'io'], [2100, -10.6, 'io'], [2350, -5, 'io'], [2500, 0, 'io']],
    shR: [[1050, -12, 'io'], [1850, 0, 'io'], [2300, 12, 'io'], [2500, 0, 'io']],
    smile: [[2950, null], [3000, 1, 'lin']],
    puppetLight: [[2400, null], [3100, 1, 'io']],
  },
  sunset: {
    sunLift: [[450, 16, 'io'], [3600, 24, 'io']],
    sunRot: [[450, -3, 'io']],
    sunOrbit: [[300, null], [4100, -67, 'sine']],
    sunGlow: [[300, null], [4100, 0.25, 'sine']],
    sunShadow: [[450, 14, 'io']],
    backLight: [[900, null], [3000, 0.22, 'sine']],
    floorLight: [[1700, null], [3700, 0, 'io']],
    puppetLight: [[2900, null], [3900, 0, 'io']],
    night: [[2300, null], [4000, 1, 'io']],
    // Strings go slack in order: head, shoulders, one knee, the other, the torso, then cape and hair.
    head: [[600, null], [2200, -14, 'io'], [2400, null], [3900, 10, 'io']],
    hair: [[2300, null], [3500, 4, 'io'], [4100, -3, 'io'], [4500, 0, 'io']],
    uaL: [[2200, null], [2700, 3, 'io']], uaR: [[2250, null], [2750, -3, 'io']],
    laL: [[2300, null], [2850, 4, 'io']], laR: [[2350, null], [2900, -4, 'io']],
    hdL: [[2400, null], [2900, 0, 'io']], hdR: [[2450, null], [2950, 0, 'io']],
    thL: [[2500, null], [3000, 12, 'io']], shL: [[2500, null], [3000, -18, 'io']],
    thR: [[2800, null], [3300, -10, 'io']], shR: [[2800, null], [3300, 16, 'io']],
    py: [[2500, null], [2950, PUPPET_HOME.y + 28, 'io'], [3200, null], [3850, PUPPET_HOME.y + 110, 'io']],
    pRot: [[2500, null], [3300, 3, 'io'], [3900, 1, 'io']],
    torso: [[2200, null], [2700, 3, 'io'], [3300, null], [3900, 6, 'io']],
    cape: [[3300, null], [3800, -5, 'io'], [4250, 3, 'io'], [4650, 0, 'io']],
    tension: [[2200, null], [3900, 0.2, 'io']],
    armTension: [[2200, null], [3000, 0.25, 'io']],
    barY: [[2200, null], [3900, BAR_HOME.y + 34, 'io']],
    barRot: [[2200, null], [3900, 2, 'io']],
    tearL: [[3900, null], [5000, 1, 'out']],
    tearR: [[4600, null], [5700, 1, 'out']],
  },
  prayer: {
    barRot: [[250, -3, 'io'], [500, 1, 'io']],
    barY: [[400, BAR_HOME.y + 22, 'io']],
    armTension: [[450, 0.85, 'io']],
    // Elbows fold and both hands meet in front of the chest.
    uaL: [[200, null], [1000, -16, 'io'], [1350, -13, 'io'], [1800, -11.5, 'io'], [1950, -14, 'io'], [2100, -13, 'io']],
    laL: [[350, null], [1300, -121, 'io']],
    hdL: [[500, null], [1400, -41, 'io']],
    uaR: [[240, null], [1040, 7, 'io'], [1390, 4, 'io'], [1800, 2.5, 'io'], [1950, 5, 'io'], [2100, 4, 'io']],
    laR: [[390, null], [1340, 127, 'io']],
    hdR: [[540, null], [1440, 45, 'io']],
    head: [[900, null], [1800, -6, 'io']],
    torso: [[900, null], [1800, 3, 'io']],
  },
  night: {},
  // "아니요": the stage freezes, tears into strips, and the left hand leaves the crossbar to
  // overwrite the answer in front of the curtain (the dialogue layer draws that part).
  intervention: {
    tension: [[60, 1, 'out'], [2900, null], [3300, 0.2, 'io']],
    armTension: [[60, 1, 'out'], [2900, null], [3300, 0.85, 'io']],
    tear: [[300, null], [301, 1, 'lin'], [430, null], [431, 0.55, 'lin'], [600, null], [601, 1, 'lin'], [760, null], [761, 0.35, 'lin'], [930, null], [931, 0.9, 'lin'], [1120, null], [1220, 0, 'out']],
    tearSeed: [[300, null], [301, 2, 'lin'], [600, null], [601, 3, 'lin'], [930, null], [931, 4, 'lin'], [1220, null], [1221, 1, 'lin']],
    inkBlot: [[450, null], [700, 0.9, 'out'], [1080, 0, 'io']],
    hlX: [[1, NIGHT_GRIP_L.x, 'lin'], [900, null], [1150, 700, 'in'], [2400, null], [2401, NIGHT_GRIP_L.x - 60, 'lin'], [3150, NIGHT_GRIP_L.x, 'io']],
    hlY: [[1, NIGHT_GRIP_L.y, 'lin'], [900, null], [1150, 690, 'in'], [2400, null], [2401, -260, 'lin'], [3150, NIGHT_GRIP_L.y, 'io']],
    hlRot: [[1, NIGHT_GRIP_L.rot, 'lin'], [900, null], [1150, -10, 'io'], [2400, null], [2401, 10, 'lin'], [3150, NIGHT_GRIP_L.rot, 'io']],
    hlGrip: [[900, null], [1050, 0, 'io'], [2450, null], [3150, 1, 'io']],
    hlVis: [[1000, null], [1120, 0, 'lin'], [2450, null], [2700, 1, 'lin']],
    chroma: [[2740, null], [2780, 1, 'lin'], [2900, 0, 'out']],
    flash: [[2760, null], [2800, 1, 'lin'], [2860, 0, 'lin']],
    // Only in this scene: the doll's head turns a little toward whoever answered.
    head: [[2850, null], [3250, 3, 'io']],
    torso: [[2850, null], [3250, 0, 'io']],
  },
};

function sampleTrack(keys: readonly Key[], start: number, t: number): number {
  let prevT = 0, prevV = start;
  for (const [kt, kv, ease = 'io'] of keys) {
    const v = kv ?? prevV;
    if (t < kt) {
      if (kt <= prevT) return v;
      return prevV + (v - prevV) * easings[ease](Math.max(0, (t - prevT) / (kt - prevT)));
    }
    prevT = kt; prevV = v;
  }
  return prevV;
}

export function houseCurtainAt(t: number): HouseCurtainPose {
  return {
    curtain: sampleTrack(houseCurtainTracks.curtain, BASE.curtain, t),
    curtainLift: sampleTrack(houseCurtainTracks.curtainLift, BASE.curtainLift, t),
    footlight: sampleTrack(houseCurtainTracks.footlight, BASE.footlight, t),
  };
}

export function closingHouseCurtainAt(elapsed: number): HouseCurtainPose {
  return houseCurtainAt(HOUSE_CURTAIN_OPEN_MS * Math.max(0, 1 - elapsed / HOUSE_CURTAIN_CLOSE_MS));
}

export function cueDuration(cue: Cue): number {
  return Math.max(0, ...Object.values(timelines[cue]).map(keys => keys!.at(-1)![0]));
}

const finals = new Map<Cue, Pose>();
/** The resting pose at the end of a cue; the start of the next cue in the chain. */
export function finalPose(cue: Cue): Pose {
  const cached = finals.get(cue);
  if (cached) return cached;
  const pose = poseAt(cue, Infinity);
  finals.set(cue, pose);
  return pose;
}
export function startPose(cue: Cue): Pose {
  const index = cueOrder.indexOf(cue);
  return index === 0 ? BASE : finalPose(cueOrder[index - 1]);
}
export function poseAt(cue: Cue, t: number): Pose {
  const from = startPose(cue), timeline = timelines[cue], pose = { ...from };
  for (const c of channels) {
    const keys = timeline[c];
    if (keys) pose[c] = sampleTrack(keys, from[c], t);
  }
  return pose;
}

// ---------------------------------------------------------------- geometry

export type Matrix = readonly [number, number, number, number, number, number];
const mul = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const translate = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];
const rotate = (deg: number): Matrix => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
const scale = (k: number): Matrix => [k, 0, 0, k, 0, 0];
export const apply = (m: Matrix, x: number, y: number) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
const about = (x: number, y: number, deg: number) => mul(translate(x, y), mul(rotate(deg), translate(-x, -y)));

type PartDef = { rect: number[]; pivot: number[]; parent: string | null };
const rig = art.puppet.parts as Record<string, PartDef>;
export const puppetParts = Object.keys(rig);
export const drawOrder = ['cape', 'hair-back', 'thigh-left', 'thigh-right', 'shin-left', 'shin-right', 'foot-left', 'foot-right', 'arm-upper-left', 'arm-upper-right', 'torso', 'head', 'hand-left', 'hand-right', 'arm-lower-left', 'arm-lower-right'] as const;
const joints: Record<string, { parent: string | null; angle: Channel }> = {
  torso: { parent: null, angle: 'torso' }, head: { parent: 'torso', angle: 'head' }, 'hair-back': { parent: 'head', angle: 'hair' }, cape: { parent: 'torso', angle: 'cape' },
  'arm-upper-left': { parent: 'torso', angle: 'uaL' }, 'arm-lower-left': { parent: 'arm-upper-left', angle: 'laL' }, 'hand-left': { parent: 'arm-lower-left', angle: 'hdL' },
  'arm-upper-right': { parent: 'torso', angle: 'uaR' }, 'arm-lower-right': { parent: 'arm-upper-right', angle: 'laR' }, 'hand-right': { parent: 'arm-lower-right', angle: 'hdR' },
  'thigh-left': { parent: null, angle: 'thL' }, 'shin-left': { parent: 'thigh-left', angle: 'shL' }, 'foot-left': { parent: 'shin-left', angle: 'ftL' },
  'thigh-right': { parent: null, angle: 'thR' }, 'shin-right': { parent: 'thigh-right', angle: 'shR' }, 'foot-right': { parent: 'shin-right', angle: 'ftR' },
};
const PELVIS = { x: 510, y: 900 } as const;

/** Joint matrices map rig-canvas coordinates (1024x1536) to stage coordinates. */
export function puppetJoints(p: Pose): Record<string, Matrix> {
  const root = mul(translate(p.px, p.py), mul(rotate(p.pRot), mul(scale(PUPPET_SCALE), translate(-PELVIS.x, -PELVIS.y))));
  const out: Record<string, Matrix> = {};
  const solve = (id: string): Matrix => {
    if (out[id]) return out[id];
    const j = joints[id], parent = j.parent ? solve(j.parent) : root, [x, y] = rig[id].pivot;
    return (out[id] = mul(parent, about(x, y, p[j.angle])));
  };
  for (const id of puppetParts) solve(id);
  return out;
}
/** CSS matrix for a part image whose box is its rig rectangle. */
export function partMatrix(joint: Matrix, id: string): Matrix {
  const [x, y] = rig[id].rect;
  return mul(joint, translate(x, y));
}
export const partRect = (id: string) => rig[id].rect;

// Strings: rig-canvas attachment on the doll, source-pixel attachment on the crossbar image.
const BAR_SOURCE_CENTER = { x: 1076, y: 494 } as const;
const stringDefs = [
  { part: 'head', at: [300, 150], bar: [807, 439], group: 'body' },
  { part: 'head', at: [720, 170], bar: [1307, 426], group: 'body' },
  { part: 'hand-left', at: [215, 900], bar: [780, 579], group: 'arm' },
  { part: 'hand-right', at: [760, 925], bar: [1360, 559], group: 'arm' },
  { part: 'shin-left', at: [432, 1062], bar: [1060, 486], group: 'body' },
  { part: 'shin-right', at: [557, 1077], bar: [1094, 500], group: 'body' },
] as const;
/** Similarity transform of the delivered hands+crossbar image (source px -> stage). */
export function barMatrix(p: Pose): Matrix {
  return mul(translate(p.barX, p.barY), mul(rotate(p.barRot), mul(scale(HAND_SCALE), translate(-BAR_SOURCE_CENTER.x, -BAR_SOURCE_CENTER.y))));
}
const handMeta = { l: art.images['hand-l'], r: art.images['hand-r'] } as const;
/** World matrix of one white hand image (in its cropped-image px at the stored 0.75 scale). */
export function handMatrix(p: Pose, side: 'l' | 'r'): Matrix {
  const m = handMeta[side], [bx, by] = m.box, [tx, ty] = m.fingertip;
  const held = mul(barMatrix(p), translate(tx, ty));
  const heldTip = apply(held, 0, 0), heldRot = p.barRot;
  const grip = side === 'l' ? p.hlGrip : p.hrGrip;
  const free = side === 'l' ? { x: p.hlX, y: p.hlY, r: p.hlRot } : { x: p.hrX, y: p.hrY, r: p.hrRot };
  const x = free.x + (heldTip.x - free.x) * grip, y = free.y + (heldTip.y - free.y) * grip, r = free.r + (heldRot - free.r) * grip;
  const stored = art.images.puppeteer.scale;
  return mul(translate(x, y), mul(rotate(r), mul(scale(HAND_SCALE), mul(translate(bx - tx, by - ty), scale(1 / stored)))));
}
export function crossbarMatrix(p: Pose): Matrix {
  const [bx, by] = art.images.crossbar.box;
  return mul(barMatrix(p), mul(translate(bx, by), scale(1 / art.images.puppeteer.scale)));
}
export function strings(p: Pose, joints = puppetJoints(p)) {
  const bar = barMatrix(p);
  return stringDefs.map(s => {
    const a = apply(bar, s.bar[0], s.bar[1]), b = apply(joints[s.part], s.at[0], s.at[1]);
    const tension = s.group === 'arm' ? p.armTension : p.tension;
    const len = Math.hypot(b.x - a.x, b.y - a.y), sag = (1 - Math.max(0, Math.min(1, tension))) * 0.22 * len;
    const side = s.at[0] < 510 ? -1 : 1;
    return { a, b, c: { x: (a.x + b.x) / 2 + side * sag * 0.6, y: (a.y + b.y) / 2 + sag * 0.5 } };
  });
}

/** Sun centre, after the counter-clockwise setting arc around SUN_ORBIT_CENTER. */
export function sunCentre(p: Pose) {
  const dx = p.sunX - SUN_ORBIT_CENTER.x, dy = p.sunY - SUN_ORBIT_CENTER.y, r = p.sunOrbit * Math.PI / 180;
  return { x: SUN_ORBIT_CENTER.x + dx * Math.cos(r) - dy * Math.sin(r), y: SUN_ORBIT_CENTER.y + dx * Math.sin(r) + dy * Math.cos(r) };
}

export const LANDSCAPE = { scale: 0.76, left: 201, top: 30 } as const;
export const landscapeLayers = [
  { id: 'land-far', rise: 'far', tilt: 'farTilt' },
  { id: 'land-ruins-l', rise: 'ruinsL', tilt: 'ruinsLTilt' },
  { id: 'land-ruins-r', rise: 'ruinsR', tilt: 'ruinsRTilt' },
  { id: 'land-hills', rise: 'hills', tilt: 'hillsTilt', fold: true },
  { id: 'land-plants-l', rise: 'plantsL', tilt: 'plantsTilt' },
  { id: 'land-plants-r', rise: 'plantsR', tilt: 'plantsTilt' },
] as const;
export function landscapeBox(id: typeof landscapeLayers[number]['id']) {
  const [x0, y0, x1, y1] = art.images[id].box, s = LANDSCAPE.scale;
  return { x: LANDSCAPE.left + x0 * s, y: LANDSCAPE.top + y0 * s, w: (x1 - x0) * s, h: (y1 - y0) * s };
}
/** How far a collage layer travels to be fully hidden under the stage floor. */
export const sinkDepth = (box: { y: number }) => FLOOR_Y + 12 - box.y;

export const tassels = art.images.tassels;
