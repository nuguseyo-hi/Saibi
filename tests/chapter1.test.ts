import { existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookmarks } from '../src/chapter1/library/memories.ts';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { chapter1, parseChapter1 } from '../src/chapter1/content.ts';
import { belongsToRun, canAccuse, canGift, canInfiltrate, conversation, chatter, locationOpen, locationVisible, nodeMode, occupants } from '../src/chapter1/rules.ts';
import { createChapter1Store, decodeChapter1, CHAPTER1_SAVE_KEY } from '../src/chapter1/store.ts';

type Store = ReturnType<typeof createChapter1Store>;
function setup() {
  const values = new Map<string, string>();
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  return { values, storage, store: createChapter1Store(storage) };
}
const p = (s: Store) => s.getState().progress!;
function finish(s: Store) {
  for (let i = 0; i < 30 && p(s).pendingTalk; i++) {
    const choice = conversation(chapter1, p(s))?.choices?.[0];
    if (choice) s.getState().answer(choice.id);
    else s.getState().nextLine();
  }
  assert.equal(p(s).pendingTalk, null);
}
function talkOut(s: Store, who: string) {
  for (let i = 0; i < 8; i++) {
    s.getState().interact(who);
    const cursor = p(s).pendingTalk;
    assert.ok(cursor);
    finish(s);
    if (!cursor.talkId) return;
  }
}
function visit(s: Store, location: string, people: string[]) {
  s.getState().enter(location);
  assert.equal(p(s).phase, 'location', `entered ${location}`);
  for (const who of people) talkOut(s, who);
  s.getState().leave();
}
function talkUntil(s: Store, mode: 'present' | 'end') {
  for (let i = 0; i < 30 && nodeMode(chapter1, p(s).nodeId!) !== mode; i++) {
    const id = p(s).nodeId!, n = chapter1.scenario.nodes.find(x => x.id === id)!;
    if (n.type !== 'branch' && n.choices) s.getState().choose(id, n.choices[0].id);
    else s.getState().advance(id);
  }
  assert.equal(nodeMode(chapter1, p(s).nodeId!), mode);
}
const endDay = (s: Store) => { s.getState().beginNight(); talkUntil(s, 'end'); s.getState().endNight(); };

test('content validates: every clue and hidden place has a way in', () => {
  assert.equal(chapter1.rules.slots.length, 3);
  assert.ok(chapter1.locations.some(l => l.hiddenUntilFlag === 'knows_cottage'));
});

test('time slots: entering uses the slot, closed places stay shut, evening ends the day', () => {
  const { store: s } = setup();
  s.getState().start('세라', 'run-a');
  assert.equal(p(s).phase, 'map');
  const tavern = chapter1.locations.find(l => l.id === 'tavern')!, cottage = chapter1.locations.find(l => l.id === 'cottage')!;
  assert.equal(locationOpen(p(s), tavern), false);
  assert.equal(locationVisible(p(s), cottage), false);
  s.getState().enter('tavern');
  assert.equal(p(s).phase, 'map');
  s.getState().enter('cottage');
  assert.equal(p(s).phase, 'map', 'hidden until someone mentions it');
  s.getState().enter('library');
  assert.deepEqual(occupants(chapter1, p(s), 'library').map(x => x.id), ['librarian', 'ida', 'shelf']);
  s.getState().leave();
  assert.equal(p(s).slot, 1);
  s.getState().enter('library');
  assert.deepEqual(occupants(chapter1, p(s), 'library').map(x => x.id), ['librarian', 'evan', 'shelf']);
  s.getState().leave();
  s.getState().enter('library');
  assert.equal(p(s).phase, 'map', 'library is closed in the evening');
  s.getState().enter('tavern');
  s.getState().leave();
  assert.equal(p(s).slot, 3);
  s.getState().enter('square');
  assert.equal(p(s).phase, 'map', 'nothing is open after the evening');
  s.getState().beginNight();
  assert.equal(p(s).phase, 'night');
});

test('affinity: talks unlock with affinity, daily chat adds once a day, choices count', () => {
  const { store: s } = setup();
  s.getState().start('세라', 'run-a');
  s.getState().enter('library');
  s.getState().interact('librarian');
  s.getState().nextLine();
  s.getState().nextLine();
  assert.ok(conversation(chapter1,p(s))?.choices);
  assert.equal(p(s).pendingTalk?.talkId, 'lib_meet');
  const blocked = structuredClone(p(s));
  s.getState().leave();
  s.getState().interact('librarian');
  assert.deepEqual(p(s), blocked, 'a pending answer blocks leaving and talking');
  s.getState().answer('recommend');
  finish(s);
  assert.equal(p(s).affinity.librarian, 15);
  s.getState().interact('librarian');
  finish(s);
  assert.ok(p(s).clues.includes('librarian_ink'));
  assert.equal(p(s).affinity.librarian, 25);
  s.getState().interact('librarian');
  finish(s);
  assert.equal(p(s).affinity.librarian, 25);
  s.getState().interact('evan');
  assert.equal(p(s).pendingTalk, null);
  s.getState().leave();
  endDay(s);
  s.getState().enter('library');
  talkOut(s, 'librarian');
  assert.equal(p(s).affinity.librarian, 30);
  talkOut(s, 'librarian');
  assert.equal(p(s).affinity.librarian, 30);
});

test('reload each line and choice, commit only on dismissal, migrate prepaid questions', () => {
  const { store, storage, values } = setup();
  let s = store;
  const reload = () => {
    const before = p(s);
    s = createChapter1Store(storage);
    assert.deepEqual(p(s), before);
  };
  s.getState().start('세라', 'run-a');
  s.getState().enter('library');
  s.getState().interact('librarian');
  assert.equal(p(s).log.length, 1);
  reload();
  s.getState().answer('recommend');
  assert.equal(p(s).pendingTalk?.index, 0);
  s.getState().nextLine();
  reload();
  s.getState().nextLine();
  reload();
  const old = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  old.version = 1;
  Object.assign(old.state, { pendingTalk: 'lib_meet', talked: ['lib_meet'], chatted: ['librarian'] });
  old.state.affinity.librarian = 10;
  s.getState().answer('recommend');
  reload();
  s.getState().nextLine();
  reload();
  assert.equal(p(s).affinity.librarian, 0);
  finish(s);
  s.getState().interact('librarian');
  reload();
  s.getState().nextLine();
  reload();
  assert.deepEqual(p(s).clues, []);
  s.getState().nextLine();
  s.getState().nextLine();
  reload();
  assert.deepEqual(p(s).clues, ['librarian_ink']);
  assert.equal(p(s).affinity.librarian, 25);
  values.set(CHAPTER1_SAVE_KEY, JSON.stringify(old));
  s = createChapter1Store(storage);
  s.getState().answer('recommend');
  reload();
  finish(s);
  assert.equal(p(s).affinity.librarian, 10 + chapter1.talks[0].choices!.find(x => x.id === 'recommend')!.affinity);
});

test('full day loop: village clues → anonymous confession → accusation → infiltration gate', () => {
  const { store: s } = setup();
  s.getState().start('세라', 'run-a');
  visit(s, 'square', ['martha', 'board']);
  assert.ok(p(s).flags.includes('knows_cottage'));
  visit(s, 'library', ['librarian', 'evan']);
  visit(s, 'cottage', ['window']);
  assert.deepEqual([...p(s).clues].sort(), ['librarian_ink', 'mage_script', 'notice', 'tally'].sort());

  s.getState().beginNight();
  assert.ok(p(s).clues.includes('ink_sleeve'), 'the first night shows the inked sleeve');
  talkUntil(s, 'present');
  assert.equal(p(s).guard, 75);
  // A wrong name costs guard and blocks another try tonight.
  assert.ok(canAccuse(chapter1, p(s)));
  s.getState().accuse('evan');
  assert.equal(p(s).identified, false);
  assert.equal(p(s).guard, 90);
  s.getState().accuse('librarian');
  assert.equal(p(s).identified, false, 'only one accusation per night');
  s.getState().present('notice');
  s.getState().present('tally');
  s.getState().present('librarian_ink');
  assert.equal(p(s).guard, 60, 'identity clues cannot be presented');
  talkUntil(s, 'end');
  s.getState().endNight();
  assert.equal(p(s).day, 2);
  assert.equal(p(s).slot, 0);

  s.getState().enter('shop'); talkOut(s, 'bram'); talkOut(s, 'bram'); s.getState().leave();
  visit(s, 'square', ['children']);
  visit(s, 'tavern', ['hos']);
  assert.ok(p(s).clues.includes('letter') && p(s).clues.includes('primer') && p(s).clues.includes('children'));
  s.getState().beginNight();
  talkUntil(s, 'present');
  s.getState().accuse('bram');
  assert.equal(p(s).guard, 70, 'bram was met, so naming him is a (wrong) guess');
  s.getState().endNight();
  assert.equal(p(s).phase, 'night', 'cannot end before the end node');
  talkUntil(s, 'end');
  s.getState().endNight();
  endDay(s);
  assert.equal(p(s).day, 4);

  s.getState().beginNight();
  assert.equal(p(s).nodeId, 'nr_0', 'no day limit: nights after the script repeat');
  talkUntil(s, 'present');
  for (const id of ['children', 'primer', 'letter']) s.getState().present(id);
  assert.equal(p(s).guard, 30);
  talkUntil(s, 'end');
  assert.equal(canInfiltrate(chapter1, p(s)), false, 'still nameless');
  s.getState().accuse('librarian');
  assert.equal(p(s).identified, true);
  assert.equal(p(s).guard, 20);
  assert.ok(p(s).log.some(l => l.speaker === 'theodor' && l.text.includes('테오도르')));
  s.getState().infiltrate();
  assert.equal(p(s).phase, 'dungeon');
  // All five clues are spent. Even a real failure must have a recovery path.
  s.getState().failInfiltration();
  assert.equal(p(s).guard, 30);
  s.getState().endNight();
  s.getState().beginNight();
  s.getState().advance('nr_0');
  s.getState().choose('nr_1', 'listen');
  s.getState().choose('nr_1', 'listen');
  talkUntil(s, 'end');
  assert.equal(p(s).guard, 20);
  assert.ok(canInfiltrate(chapter1, p(s)));
});

test('infiltration needs a name and a low guard; failing returns to the confessional', () => {
  const { store: s, values } = setup();
  s.getState().start('세라', 'run-a');
  const save = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  Object.assign(save.state, { phase: 'night', nodeId: 'n2_end', guard: 15, clues: ['ink_sleeve'], identified: false });
  values.set(CHAPTER1_SAVE_KEY, JSON.stringify(save));
  const fresh = createChapter1Store({ getItem: k => values.get(k) ?? null, setItem: (k, v) => { values.set(k, v); } });
  const q = () => fresh.getState().progress!;
  assert.equal(canInfiltrate(chapter1, q()), false, 'nameless');
  save.state.identified = true;
  values.set(CHAPTER1_SAVE_KEY, JSON.stringify(save));
  const named = createChapter1Store({ getItem: k => values.get(k) ?? null, setItem: (k, v) => { values.set(k, v); } });
  named.getState().infiltrate();
  assert.equal(named.getState().progress!.phase, 'dungeon');
  const restored = createChapter1Store({ getItem: k => values.get(k) ?? null, setItem: (k,v) => { values.set(k,v); } });
  restored.getState().leavePreview();
  restored.getState().leavePreview();
  const back = decodeChapter1(values.get(CHAPTER1_SAVE_KEY)!);
  assert.equal(back.attempts, 0);
  assert.equal(back.guard, 15);
  assert.ok(canInfiltrate(chapter1, back));
  named.getState().failInfiltration();
  assert.equal(named.getState().progress!.guard, 25);
  named.getState().infiltrate();
  assert.equal(named.getState().progress!.phase, 'night');
});

test('save restores mid-location and mid-choice; corrupt, tampered and retired saves stay untouched', () => {
  const { store: s, storage, values } = setup();
  s.getState().start('세라', 'run-a');
  s.getState().enter('library');
  s.getState().interact('librarian');
  const restored = createChapter1Store(storage).getState().progress;
  assert.deepEqual(restored, p(s));
  assert.equal(restored!.pendingTalk?.talkId, 'lib_meet');

  const good = values.get(CHAPTER1_SAVE_KEY)!;
  const tampered = JSON.parse(good); tampered.state.clues.push('letter');
  const flagged = JSON.parse(good); flagged.state.flags.push('knows_cottage');
  const named = JSON.parse(good); named.state.identified = true;
  const retired = JSON.stringify({ version: 1, contentVersion: 'chapter1-skeleton-1', state: {} });
  for (const broken of ['{not json', JSON.stringify(tampered), JSON.stringify(flagged), JSON.stringify(named), retired]) {
    values.set(CHAPTER1_SAVE_KEY, broken);
    const loaded = createChapter1Store(storage);
    assert.equal(loaded.getState().progress, null);
    assert.ok(loaded.getState().error);
    assert.equal(values.get(CHAPTER1_SAVE_KEY), broken, 'reading never overwrites');
  }
  values.set(CHAPTER1_SAVE_KEY, retired);
  assert.match(createChapter1Store(storage).getState().error!, /이전 버전/);
  assert.throws(() => decodeChapter1(JSON.stringify({ ...JSON.parse(good), state: { ...JSON.parse(good).state, phase: 'dungeon' } })));
});

test('invalid names are refused and a failing storage keeps play going in memory', () => {
  const { store: s } = setup();
  s.getState().start('   ', 'run-a');
  assert.equal(s.getState().progress, null);
  assert.ok(s.getState().actionError);
  const failing = createChapter1Store({ getItem: () => null, setItem: () => { throw new Error('full'); } });
  failing.getState().start('세라', 'run-a');
  assert.equal(failing.getState().progress!.day, 1);
  assert.ok(failing.getState().error);
  assert.equal(failing.getState().hasSave, false);
});

test('content parser rejects loops, unreachable clues, hidden places without a key and stray talkers', () => {
  const loop = structuredClone(raw);
  loop.scenario.nodes.find(n => n.id === 'n1_2')!.next = 'n1_0';
  assert.throws(() => parseChapter1(loop), /순환/);
  const orphan = structuredClone(raw);
  orphan.talks = orphan.talks.filter(t => t.id !== 'window_tally');
  assert.throws(() => parseChapter1(orphan), /획득 경로/);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deliberately broken copies
  const locked: any = structuredClone(raw);
  locked.talks = locked.talks.map((t: object) => ({ ...t, flag: undefined }));
  assert.throws(() => parseChapter1(locked), /열리는 경로/);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deliberately broken copies
  const absent: any = structuredClone(raw);
  absent.locations = absent.locations.map((l: { slots: ({ id: string }[] | null)[] }) => ({ ...l, slots: l.slots.map(slot => slot && slot.filter(x => x.id !== 'evan')) }));
  assert.throws(() => parseChapter1(absent), /등장하지 않는/);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deliberately broken copies
  const frown: any = structuredClone(raw);
  frown.talks.find((t: { id: string }) => t.id === 'bram_meet').lines[0].expression = 'laugh';
  assert.throws(() => parseChapter1(frown), /표정/);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deliberately broken copies
  const outside: any = structuredClone(raw);
  outside.npcs[1].sprite = 'https://example.com/evan.png';
  assert.throws(() => parseChapter1(outside), /sprite/);
});

test('everyday chatter rotates with day and time, gives no clues, and every place fits one screen', () => {
  const { store: s } = setup();
  s.getState().start('세라', 'run-a');
  const morning = chatter(chapter1, p(s), 'martha');
  s.getState().enter('church');
  assert.deepEqual(occupants(chapter1, p(s), 'church').map(x => x.id), ['orna', 'confessional']);
  talkOut(s, 'orna');
  const clues = [...p(s).clues];
  s.getState().interact('confessional');
  finish(s);
  assert.deepEqual(p(s).clues, clues, 'chatter never awards clues');
  s.getState().leave();
  assert.notEqual(chatter(chapter1, p(s), 'martha'), morning, 'a new time of day brings a new line');
  assert.ok(chapter1.idle.martha.some(line => line.includes('의문의 고해실')));
});

test('town front views are available separately from dungeon sprites', () => {
  assert.ok(existsSync('public/assets/chapter1/front/priest.webp'));
  assert.ok(existsSync('public/assets/prologue/dungeon-v2/blond-side.webp'));
  for (const npc of chapter1.npcs) {
    assert.ok(npc.townSprite && existsSync('public' + npc.townSprite), npc.id);
    assert.notEqual(npc.sprite, npc.townSprite);
  }
});

test('town panoramas keep entrances and interaction points reachable at each time of day', () => {
  for (const l of chapter1.locations) {
    assert.ok(l.width > 1280 && l.width <= 1920);
    assert.ok(existsSync('public'+l.background));
    for (const slot of l.slots) {
      if (!slot) continue;
      const xs = [l.exitX, ...slot.map(o => o.x)].sort((a,b)=>a-b);
      assert.ok(xs[0]>=70 && xs[xs.length-1]<=l.width-70);
      assert.ok(xs.every((x,i)=>!i || x-xs[i-1]>240));
    }
  }
});

test('a chapter1-town-2 save converts on read: same progress, new people start as strangers', () => {
  const { store: s, storage, values } = setup();
  s.getState().start('세라', 'run-a');
  s.getState().enter('library');
  talkOut(s, 'librarian');
  s.getState().leave();
  const old = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  old.contentVersion = 'chapter1-town-2';
  for (const id of ['gren', 'kyle', 'ida', 'lio', 'orna']) delete old.state.affinity[id];
  const raw = JSON.stringify(old);
  values.set(CHAPTER1_SAVE_KEY, raw);
  const loaded = createChapter1Store(storage);
  assert.equal(loaded.getState().error, null);
  assert.equal(loaded.getState().progress!.affinity.librarian, p(s).affinity.librarian);
  assert.equal(loaded.getState().progress!.affinity.orna, 0);
  assert.equal(values.get(CHAPTER1_SAVE_KEY), raw, 'reading alone does not rewrite the old save');
  loaded.getState().enter('square');
  assert.equal(JSON.parse(values.get(CHAPTER1_SAVE_KEY)!).contentVersion, chapter1.contentVersion, 'the next save uses the new version');
});

test('chapter 1 belongs to one prologue run: a new performance does not continue an earlier one', () => {
  const { store: s, values, storage } = setup();
  s.getState().start('이아로스', 'run-a');
  s.getState().enter(chapter1.locations[0].id);
  const first = p(s);
  assert.equal(first.runId, 'run-a');
  assert.ok(belongsToRun(first, 'run-a', '이아로스'));
  // A new game (new run), even under the same name, and a run under another name are other stories.
  assert.ok(!belongsToRun(first, 'run-b', '이아로스'));
  assert.ok(!belongsToRun(first, 'run-a', '세라'));
  assert.ok(!belongsToRun(null, 'run-a', '이아로스'));
  // The earlier save stays on disk until the new run starts chapter 1, which replaces it.
  const reopened = createChapter1Store(storage);
  assert.deepEqual(reopened.getState().progress, first);
  reopened.getState().start('세라', 'run-b');
  const second = decodeChapter1(values.get(CHAPTER1_SAVE_KEY)!);
  assert.equal(second.name, '세라'); assert.equal(second.runId, 'run-b'); assert.equal(second.day, 1); assert.equal(second.phase, 'map');
});

test('chapter 1 saves from before run ids belong to the legacy run', () => {
  const { store: s, values } = setup();
  s.getState().start('이아로스', 'legacy');
  const old = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  delete old.state.runId;
  assert.equal(decodeChapter1(JSON.stringify(old)).runId, 'legacy');
  old.state.runId = 'bad run id!';
  assert.throws(() => decodeChapter1(JSON.stringify(old)));
});

test('밤 표정은 고해자 대사와 등록된 그림만 참조하고 책 연출은 실제 노드를 사용한다', () => {
  const wrong = structuredClone(raw);
  wrong.nightArt.expressions.n2_2 = 'unknown';
  assert.throws(() => parseChapter1(wrong), /nightArt.expressions/);
  const narrator = structuredClone(raw);
  Object.assign(narrator.nightArt.expressions, { n1_0: 'smile' });
  assert.throws(() => parseChapter1(narrator), /nightArt.expressions/);
  const missing = structuredClone(raw);
  missing.nightArt.bookNodes.push('missing');
  assert.throws(() => parseChapter1(missing), /nightArt.bookNodes/);
});

test('개인실은 로컬 배경과 낮·해 질 녘 대사가 필요하다', () => {
  for (const change of [{ image: '/assets/../invalid.webp' }, { greeting: '' }, { evening: '' }]) {
    assert.throws(() => parseChapter1({ ...raw, room: { ...raw.room, ...change } }), /room/);
  }
});

test('서고 입구는 유효한 배경과 인형, 비어 있지 않은 나레이션이 필요하다', () => {
  for (const change of [{ background: 'outside.webp' }, { puppet: '/assets/../hero.png' }, { narration: [] }, { narration: [''] }]) {
    assert.throws(() => parseChapter1({ ...raw, library: { ...raw.library, ...change } }), /library/);
  }
});

test('주민 흉상·반신 파일과 기본 표정을 검증한다', () => {
  for (const npc of chapter1.npcs) {
    for (const path of [...Object.values(npc.portraits ?? {}), ...Object.values(npc.townPortraits ?? {})]) {
      assert.ok(existsSync(new URL('../public' + path, import.meta.url)), path);
    }
  }
  const missing = structuredClone(raw);
  const npc = missing.npcs.find(n => n.portraits)!;
  const incomplete = structuredClone(raw);
  Object.assign(incomplete.npcs.find(n => n.portraits)!, { townPortraits: {} });
  assert.throws(() => parseChapter1(incomplete), /townPortraits/);
  Object.assign(npc, { portraits: { smile: npc.portraits!.neutral } });
  assert.throws(() => parseChapter1(missing), /portraits/);
});

test('town activities have artwork for each NPC placement and reject invalid effects', () => {
  for (const location of chapter1.locations) {
    for (const entry of location.slots.flatMap(slot => slot ?? [])) {
      if (!chapter1.npcs.some(n => n.id === entry.id)) continue;
      assert.ok(entry.activity && existsSync('public' + entry.activity.sprite), location.id + '/' + entry.id);
    }
  }
  const invalid = structuredClone(raw);
  const tavern = invalid.locations.find(l => l.id === 'tavern')!;
  Object.assign(tavern.slots[2]![0], {activity: {sprite: '/assets/fake.webp', height: 180, inset: 12, effect: 'unknown'}});
  assert.throws(() => parseChapter1(invalid), /activity/);
});

test('서고 책갈피는 열린 방과 현재 봉인까지만 표시한다', () => {
  assert.deepEqual(bookmarks(), ['entrance']);
  assert.deepEqual(bookmarks({id:'stairs', open:true}), ['entrance','stairs']);
  assert.deepEqual(bookmarks({id:'recital', open:false}), ['entrance','stairs','proof','door']);
  assert.deepEqual(bookmarks({id:'vault', open:true}), ['entrance','stairs','proof','recital','vault']);
});

test('첫날 경계도 35로 서고 진입 → 두 번의 봉인 귀환 → 세 번째 고해로 금서고 개방', () => {
  const {store:s,values} = setup();
  const game = s.getState();
  const saved = () => decodeChapter1(values.get(CHAPTER1_SAVE_KEY)!);
  game.start('세라', 'nights');
  visit(s, 'square', ['martha','board']);
  visit(s, 'library', ['librarian','evan']);
  visit(s, 'cottage', ['window']);
  game.beginNight();
  talkUntil(s,'present');
  game.accuse('librarian');
  game.present('notice');
  game.present('tally');
  talkUntil(s,'end');
  assert.equal(p(s).guard,35);
  game.infiltrate();
  assert.equal(p(s).phase,'dungeon');
  game.sealEntrance('seal');
  game.reachDoor('vault');
  assert.equal(p(s).door,undefined);
  game.reachDoor('stairs');
  const before = saved();
  game.openDoor('stairs','mine');
  assert.deepEqual(saved(),before);
  game.openDoor('stairs','borrowed');
  const stairs = saved();
  game.finishStairs(3);
  game.reachDoor('recital');
  assert.deepEqual(saved(), stairs);
  game.finishStairs(4);
  const proof = saved();
  assert.deepEqual(bookmarks(proof.door), ['entrance','stairs','proof']);
  game.finishStairs(4);
  assert.deepEqual(saved(), proof);
  const invalid = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  invalid.state.door.open = false;
  assert.throws(() => decodeChapter1(JSON.stringify(invalid)));
  const atHall = saved();
  game.reachDoor('recital');
  game.openDoor('recital','book');
  assert.deepEqual(saved(), atHall);
  for (const e of chapter1.library.proof.evidence) game.examineProof(e.id);
  assert.ok(!game.linkProof('owl','bread'));
  for (const step of chapter1.library.stairs.steps)
    assert.ok(game.linkProof(step.id, chapter1.library.proof.board.sources.find(x => x.word === step.word)!.id));
  assert.ok(!game.linkProof('owl','crests'));
  const linked = saved();
  assert.deepEqual(linked.words, atHall.words);
  // Only examined testimonies and correct links are saved; a corrupt or misplaced record is refused, a v4 save still loads.
  assert.deepEqual(Object.keys(linked.proof!).sort(), ['evidence','links']);
  const raw5 = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  for (const proof of [{evidence:['ink','ink'],links:[]}, {evidence:[],links:['nope']}, {evidence:[],links:[],position:3}]) {
    assert.throws(() => decodeChapter1(JSON.stringify({...raw5, state:{...raw5.state, proof}})));
  }
  assert.throws(() => decodeChapter1(JSON.stringify({...raw5, state:{...raw5.state, door:{id:'stairs',open:true}}})));
  const { proof: _, ...v4 } = raw5.state;
  assert.equal(decodeChapter1(JSON.stringify({...raw5, version:4, state:v4})).proof, undefined);
  game.engraveProof();
  assert.deepEqual(saved(), linked);
  game.leavePreview();
  assert.equal(p(s).attempts,0);
  game.endNight();
  visit(s,'shop',['bram']);
  game.beginNight();
  talkUntil(s,'present');
  game.present('primer');
  talkUntil(s,'end');
  game.infiltrate();
  game.engraveProof();
  assert.deepEqual(saved().door,{id:'recital',open:true});
  game.reachDoor('vault');
  game.openDoor('vault','tomorrow');
  assert.deepEqual(saved().door,{id:'vault',open:false});
  game.leavePreview();
  game.endNight();
  game.beginNight();
  talkUntil(s,'end');
  game.infiltrate();
  game.openDoor('vault','tomorrow');
  const done = saved();
  assert.deepEqual(done.door,{id:'vault',open:true});
  game.openDoor('vault','tomorrow');
  assert.deepEqual(saved(),done);
  const bad = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  bad.state.log = [];
  assert.throws(()=>decodeChapter1(JSON.stringify(bad)));
  game.start('새 사제','next');
  assert.equal(saved().door,undefined);
});

test('파편의 대사와 문에 필요한 밤을 검증한다',()=>{
  const script = structuredClone(raw);
  script.memories.fragments[0].source = 'n1_0';
  assert.throws(()=>parseChapter1(script));
  const wrong = structuredClone(raw);
  wrong.memories.doors[1].answer = 'mine';
  assert.throws(()=>parseChapter1(wrong));
});

test('words: the stair answers are picked out of day text by hand; reading is free and the book holds only what was picked', () => {
  const { store: s } = setup();
  s.getState().start('세라', 'run-a');
  const steps = chapter1.library.stairs.steps;
  assert.deepEqual(steps.map(step => chapter1.words.find(w => w.id === step.word)!.text), ['올빼미', '제비', '토끼', '여우']);
  s.getState().enter('library');
  s.getState().interact('shelf');
  s.getState().collectWord('owl');
  assert.deepEqual(p(s).words, [], 'only a word on the line being read can be picked');
  s.getState().nextLine(); s.getState().nextLine();
  assert.match(conversation(chapter1, p(s))!.line.text, /\[\[올빼미\]\]/);
  s.getState().collectWord('crow');
  assert.deepEqual(p(s).words, [], 'a word from an earlier line is gone');
  s.getState().collectWord('owl');
  s.getState().collectWord('owl');
  assert.deepEqual(p(s).words, ['owl'], 'picked once');
  assert.ok(!p(s).log.at(-1)!.text.includes('[['), 'the log keeps plain text');
  finish(s);
  assert.equal(p(s).slot, 0, 'reading spends no time');
  assert.equal(p(s).clues.length, 0, 'reading gives no record: the word is the only note');
  // Reading again shows the same page, words included.
  s.getState().interact('shelf');
  assert.match(conversation(chapter1, p(s))!.line.text, /\[\[까마귀\]\]/);
  s.getState().collectWord('crow');
  assert.deepEqual(p(s).words, ['owl', 'crow']);
});

test('shop and gifts: offering coins buy gifts; a loved gift once a day still works after a word reminder', () => {
  const { store: s, values } = setup();
  s.getState().start('세라', 'run-a');
  assert.equal(p(s).coins, chapter1.rules.dailyCoins);
  s.getState().enter('square');
  talkOut(s, 'martha');
  assert.equal(p(s).affinity.martha, 25, 'the bread story is available without gifts');
  assert.ok(p(s).talked.includes('martha_bread'));
  s.getState().buy('honey');
  assert.deepEqual(p(s).items, {}, 'the counter is in the general store, not the square');
  s.getState().leave();
  s.getState().enter('shop');
  s.getState().buy('honey');
  s.getState().buy('mint');
  assert.deepEqual(p(s).items, { honey: 1, mint: 1 });
  assert.equal(p(s).coins, 0);
  s.getState().buy('mint');
  assert.deepEqual(p(s).items, { honey: 1, mint: 1 }, 'no coins, no sale');
  s.getState().leave();
  s.getState().enter('tavern');
  assert.equal(p(s).phase, 'location');
  // Martha stands in the tavern in the evening.
  s.getState().interact('martha');
  assert.ok(canGift(chapter1, p(s)) === false || conversation(chapter1, p(s))!.atEnd);
  while (!conversation(chapter1, p(s))!.atEnd) s.getState().nextLine();
  s.getState().gift('honey');
  assert.equal(p(s).pendingTalk?.giftId, 'honey');
  assert.match(conversation(chapter1, p(s))!.line.text, /꿀/);
  const saved = decodeChapter1(values.get(CHAPTER1_SAVE_KEY)!);
  assert.equal(saved.pendingTalk?.giftId, 'honey', 'a gift mid-exchange survives a reload');
  finish(s);
  assert.deepEqual(p(s).items, { mint: 1 });
  assert.equal(p(s).affinity.martha, 25 + chapter1.rules.giftLiked, 'already chatted today: only the gift counts');
  s.getState().interact('martha');
  while (!conversation(chapter1, p(s))!.atEnd) s.getState().nextLine();
  assert.equal(canGift(chapter1, p(s)), false, 'one gift per person a day');
  finish(s);
  assert.ok(p(s).talked.includes('martha_bread'), 'trust earned: the bread stamp is told');
  assert.ok(!p(s).words.includes('swallow'), 'hearing it is not enough; the word must be picked');
  s.getState().leave();
  assert.equal(p(s).phase, 'map');
  endDay(s);
  assert.equal(p(s).coins, chapter1.rules.dailyCoins, 'a new morning, a new offering');
  assert.deepEqual(p(s).gifted, []);
});


test('v3 saves (12-15 knowledge records) become v4: a read record turns into its word, coins and gifts start fresh', () => {
  const { store: s, values } = setup();
  s.getState().start('세라', 'run-a');
  s.getState().enter('library');
  talkOut(s, 'shelf');
  const old = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  old.version = 3;
  for (const k of ['words', 'coins', 'items', 'gifted']) delete old.state[k];
  old.state.clues = ['k_owl', ...old.state.clues];
  const migrated = decodeChapter1(JSON.stringify(old));
  assert.deepEqual(migrated.words, ['owl']);
  assert.ok(!migrated.clues.includes('k_owl'));
  assert.equal(migrated.coins, chapter1.rules.dailyCoins);
  assert.deepEqual(migrated.items, {}); assert.deepEqual(migrated.gifted, []);
  // A v4 save is strict about the new fields.
  const now = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  for (const [k, v] of [['words', ['nowhere']], ['coins', -1], ['items', { gold: 1 }], ['items', { honey: 0 }], ['gifted', ['stranger']]] as const) {
    assert.throws(() => decodeChapter1(JSON.stringify({ ...now, state: { ...now.state, [k]: v } })), new RegExp(k));
  }
});

test('첫날 선물 없이 두 주민의 놓친 낱말도 회수하고 네 답과 경계도 35로 서고 진입', () => {
  const { store:s, values } = setup();
  const game = s.getState();
  const saved = () => decodeChapter1(values.get(CHAPTER1_SAVE_KEY)!);
  game.start('세라', 'day-one');
  game.enter('square');
  for (const [who,word] of [['martha','swallow'],['gren','fox'],['newsstand','hare']]) {
    talkOut(s,who);
    assert.ok(!p(s).words.includes(word));
    const before = p(s).affinity[who];
    game.interact(who);
    assert.equal(saved().pendingTalk?.who,who);
    game.collectWord(word);
    assert.ok(saved().words.includes(word));
    finish(s);
    assert.equal(p(s).affinity[who],before);
    game.interact(who);
    assert.equal(p(s).pendingTalk?.talkId, null, 'optional words do not block idle dialogue');
    finish(s);
  }
  talkOut(s,'board');
  game.leave();
  game.enter('library');
  talkOut(s,'shelf');
  game.interact('shelf');
  game.collectWord('owl');
  finish(s);
  talkOut(s,'librarian');
  talkOut(s,'evan');
  game.leave();
  visit(s,'cottage',['window']);
  assert.ok(chapter1.library.stairs.steps.every(step=>p(s).words.includes(step.word)));
  game.beginNight();
  talkUntil(s,'present');
  game.accuse('librarian');
  game.present('notice');
  game.present('tally');
  talkUntil(s,'end');
  game.infiltrate();
  assert.equal(p(s).guard,35);
  assert.equal(saved().phase,'dungeon');
});
