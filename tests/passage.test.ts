import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boundary, floor, revisePassage, site, steps } from '../src/chapter1/library/passage.ts';
import { CHAPTER1_SAVE_KEY, createChapter1Store, decodeChapter1 } from '../src/chapter1/store.ts';

test('서고 권능은 책 조사부터 순서대로 작동하고 잘못 삽입한 단어를 거둘 수 있다', () => {
  assert.equal(revisePassage('book', 'strike'), 'book');
  assert.equal(revisePassage('book', 'read'), 'deny');
  assert.equal(revisePassage('deny', 'exchange'), 'deny');
  assert.equal(revisePassage('deny', 'strike'), 'insert');
  assert.equal(revisePassage('insert', 'silence'), 'silent');
  assert.equal(revisePassage('silent', 'restore'), 'insert');
  assert.equal(revisePassage('insert', 'stairs'), 'swap');
  assert.equal(revisePassage('swap', 'exchange'), 'seal');
  assert.equal(revisePassage('seal', 'restore'), 'swap');
  assert.equal(revisePassage('sealed', 'restore'), 'sealed');
});

test('치환은 책 위에서만 가능하고 각인 전에는 오른쪽 출구가 열리지 않는다', () => {
  assert.equal(site('swap', 2280, floor), null);
  assert.equal(site('swap', 2280, steps[1].y), 'F');
  assert.equal(site('seal', 3200, floor), 'C');
  assert.ok(boundary('seal') < 3590);
  assert.equal(site('sealed', 3700, floor), 'gate');
});

test('기존 저장을 읽고 각인 확정만 한 번 저장하며 새 공연에는 계승하지 않는다', () => {
  const values = new Map<string,string>();
  const storage = { getItem:(key:string)=>values.get(key) ?? null, setItem:(key:string,v:string)=>{ values.set(key,v); } };
  const initial = createChapter1Store(storage).getState();
  initial.start('세라','start');
  const old = JSON.parse(values.get(CHAPTER1_SAVE_KEY)!);
  Object.assign(old.state, {phase:'night',nodeId:'n2_end',guard:15,clues:['ink_sleeve'],identified:true});
  values.set(CHAPTER1_SAVE_KEY, JSON.stringify(old));
  const game = createChapter1Store(storage);
  const actions = game.getState();
  actions.sealEntrance('seal');
  actions.infiltrate();
  actions.sealEntrance('swap');
  const before = game.getState().progress!;
  assert.equal(before.entranceSealed, undefined);
  actions.sealEntrance('seal');
  actions.sealEntrance('seal');
  const restored = decodeChapter1(values.get(CHAPTER1_SAVE_KEY)!);
  assert.equal(restored.entranceSealed, true);
  assert.equal(restored.revision, before.revision + 1);
  old.state.entranceSealed = 'true';
  assert.throws(()=>decodeChapter1(JSON.stringify(old)));
  actions.start('세라','next');
  assert.equal(game.getState().progress?.entranceSealed, undefined);
});
