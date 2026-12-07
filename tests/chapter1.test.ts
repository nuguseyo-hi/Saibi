import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { chapter1, parseChapter1 } from '../src/chapter1/content.ts';
import { canInfiltrate, nodeMode } from '../src/chapter1/rules.ts';
import { createChapter1Store, decodeChapter1, CHAPTER1_SAVE_KEY } from '../src/chapter1/store.ts';

type Store = ReturnType<typeof createChapter1Store>;
function setup() {
  const values = new Map<string, string>();
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  return { values, storage, store: createChapter1Store(storage) };
}
const p = (s: Store) => s.getState().progress!;
/** Walks the confession to its present/end node, picking the given choices on the way. */
function talkUntil(s: Store, mode: 'present' | 'end', picks: Record<string, string> = {}) {
  for (let i = 0; i < 30 && nodeMode(chapter1, p(s).nodeId!) !== mode; i++) {
    const id = p(s).nodeId!;
    const choices = chapter1.scenario.nodes.find(n => n.id === id && n.type !== 'branch');
    if (choices && 'choices' in choices && choices.choices) s.getState().choose(id, picks[id] ?? choices.choices[0].id);
    else s.getState().advance(id);
  }
  assert.equal(nodeMode(chapter1, p(s).nodeId!), mode);
}

test('content validates and every clue has a way to be found', () => {
  assert.equal(chapter1.clues.length, 5);
  assert.equal(chapter1.rules.actionsPerDay, 3);
});

test('full skeleton: day actions → night confession → clues lower guard → infiltration fail/retry → next day', () => {
  const { store: s } = setup();
  s.getState().start('  세라 ');
  assert.equal(p(s).name, '세라');
  assert.equal(p(s).guard, 80);
  // The letter only arrives on day 2.
  s.getState().visit('post');
  assert.equal(p(s).actionsLeft, 3);
  assert.ok(s.getState().actionError);
  for (const id of ['square', 'school', 'cottage']) s.getState().visit(id);
  assert.deepEqual(p(s).clues, ['notice', 'children', 'tally']);
  assert.equal(p(s).actionsLeft, 0);
  const before = structuredClone(p(s));
  s.getState().visit('shop');
  assert.deepEqual(p(s), before, 'no action left → nothing changes');

  s.getState().beginNight();
  assert.equal(p(s).phase, 'night');
  assert.equal(p(s).nodeId, 'n1_0');
  talkUntil(s, 'present', { n1_1: 'forgive' });
  assert.equal(p(s).guard, 75);
  for (const id of ['notice', 'children', 'tally']) s.getState().present(id);
  assert.equal(p(s).guard, 35);
  const once = structuredClone(p(s));
  s.getState().present('notice');
  s.getState().present('primer');
  assert.deepEqual(p(s), once, 'a clue counts once and must be owned');
  talkUntil(s, 'end');
  assert.equal(canInfiltrate(chapter1, p(s)), false);
  s.getState().infiltrate();
  assert.equal(p(s).phase, 'night');
  s.getState().endNight();
  assert.equal(p(s).day, 2);
  assert.equal(p(s).phase, 'day');
  assert.equal(p(s).actionsLeft, 3);

  s.getState().visit('shop');
  s.getState().visit('post');
  s.getState().beginNight();
  assert.equal(p(s).nodeId, 'n2_0');
  talkUntil(s, 'present', { n2_2: 'judge' });
  assert.equal(p(s).guard, 40);
  s.getState().present('primer');
  s.getState().present('letter');
  assert.equal(p(s).guard, 10);
  // Presenting is only possible at the present node, not before or after.
  talkUntil(s, 'end');
  s.getState().infiltrate();
  assert.equal(p(s).phase, 'dungeon');
  assert.equal(p(s).attempts, 1);
  s.getState().failInfiltration();
  assert.equal(p(s).phase, 'night');
  assert.equal(p(s).guard, 20);
  s.getState().infiltrate();
  s.getState().failInfiltration();
  assert.equal(p(s).guard, 30);
  assert.equal(p(s).attempts, 2);
  s.getState().infiltrate();
  assert.equal(p(s).phase, 'night', 'guard too high and attempts used up');
  s.getState().endNight();
  assert.equal(p(s).day, 3);
  assert.equal(p(s).attempts, 0);
  s.getState().beginNight();
  assert.equal(p(s).nodeId, 'n3_0');
  talkUntil(s, 'end');
  s.getState().endNight();
  s.getState().beginNight();
  assert.equal(p(s).nodeId, 'nr_0', 'no day limit: nights after the script repeat');
});

test('night can begin early, refused actions do not save, and only end nodes finish a night', () => {
  const { store: s, values } = setup();
  s.getState().start('세라');
  s.getState().visit('square');
  s.getState().beginNight();
  const saved = values.get(CHAPTER1_SAVE_KEY);
  const revision = p(s).revision;
  s.getState().endNight();
  s.getState().visit('school');
  s.getState().advance('n9_9');
  assert.equal(p(s).revision, revision);
  assert.equal(values.get(CHAPTER1_SAVE_KEY), saved);
  talkUntil(s, 'end');
  s.getState().advance(p(s).nodeId!);
  assert.equal(p(s).phase, 'night');
  s.getState().endNight();
  assert.equal(p(s).actionsLeft, 3);
});

test('save restores at every phase and keeps a corrupt or tampered save untouched', () => {
  const { store: s, storage, values } = setup();
  s.getState().start('세라');
  s.getState().visit('square');
  assert.deepEqual(createChapter1Store(storage).getState().progress, p(s));
  s.getState().beginNight();
  talkUntil(s, 'present');
  assert.deepEqual(createChapter1Store(storage).getState().progress, p(s));

  const good = values.get(CHAPTER1_SAVE_KEY)!;
  const tampered = JSON.parse(good);
  tampered.state.clues.push('letter');
  for (const broken of ['{not json', JSON.stringify(tampered), JSON.stringify({ ...JSON.parse(good), contentVersion: 'old' })]) {
    values.set(CHAPTER1_SAVE_KEY, broken);
    const loaded = createChapter1Store(storage);
    assert.equal(loaded.getState().progress, null);
    assert.ok(loaded.getState().error);
    assert.equal(values.get(CHAPTER1_SAVE_KEY), broken, 'reading never overwrites');
  }
  const dungeon = JSON.parse(good);
  dungeon.state.phase = 'dungeon';
  assert.throws(() => decodeChapter1(JSON.stringify(dungeon)), /침투/);
});

test('invalid names are refused and a failing storage keeps play going in memory', () => {
  const { store: s } = setup();
  s.getState().start('   ');
  assert.equal(s.getState().progress, null);
  assert.ok(s.getState().actionError);
  const failing = createChapter1Store({ getItem: () => null, setItem: () => { throw new Error('full'); } });
  failing.getState().start('세라');
  assert.equal(failing.getState().progress!.day, 1);
  assert.ok(failing.getState().error);
  assert.equal(failing.getState().hasSave, false);
});

test('content parser rejects loops, stray endings and unreachable clues', () => {
  const loop = structuredClone(raw);
  loop.scenario.nodes.find(n => n.id === 'n1_2')!.next = 'n1_0';
  assert.throws(() => parseChapter1(loop), /순환/);
  const stray = structuredClone(raw);
  stray.nodeModes = Object.fromEntries(Object.entries(stray.nodeModes).filter(([id]) => id !== 'n1_end')) as typeof stray.nodeModes;
  assert.throws(() => parseChapter1(stray), /ending/);
  const orphan = structuredClone(raw);
  orphan.locations = orphan.locations.filter(l => l.id !== 'post');
  assert.throws(() => parseChapter1(orphan), /획득 경로/);
  const badGuard = structuredClone(raw) as typeof raw & { choiceGuard: Record<string, number> };
  badGuard.choiceGuard['n1_1:missing'] = -5;
  assert.throws(() => parseChapter1(badGuard), /choiceGuard/);
});
