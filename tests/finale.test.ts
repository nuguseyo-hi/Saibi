import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { chapter1 as c, parseChapter1 } from '../src/chapter1/content.ts';
import { initialChapter1 } from '../src/chapter1/rules.ts';
import { createChapter1Store, decodeChapter1 } from '../src/chapter1/store.ts';
import { blankPage, type Page } from '../src/chapter1/library/vault.ts';

const page: Page = { fields: blankPage.fields.map(() => ({ crossed: true, word: 'placed' })), history: [] };

function setup(hidden = false) {
  const state = { ...initialChapter1(c, '세라', 'test'), phase: 'dungeon', identified: true,
    day: 3, slot: 3, guard: 10, attempts: 1, nodeId: 'n3_end', talked: hidden ? ['lib_answer'] : [],
    clues: hidden ? ['ink_sleeve', 'no_answer'] : ['ink_sleeve'] };
  const { finale, ...legacy } = state;
  let saved = JSON.stringify({ version: 2, contentVersion: c.contentVersion, state: legacy });
  const storage = { getItem: () => saved, setItem: (_: string, value: string) => { saved = value; } };
  return { store: createChapter1Store(storage), saved: () => saved, storage };
}

test('구 저장에서 금서고를 완성해야 마지막 고해 진입, 중복 진행과 재진입 차단', () => {
  const { store, storage, saved } = setup();
  const game = store.getState();
  const original = saved();
  game.beginFinale(blankPage);
  assert.equal(saved(), original);
  game.beginFinale(page);
  const first = saved();
  game.beginFinale(page);
  game.leavePreview();
  game.answerFinale('faith');
  assert.equal(saved(), first);
  game.advanceFinale('echo');
  const second = saved();
  game.advanceFinale('echo');
  assert.equal(saved(), second);
  assert.deepEqual(createChapter1Store(storage).getState().progress, store.getState().progress);
  assert.equal(decodeChapter1(second).finale?.lineId, 'ink');
});

test('단서에 따른 결말 제한, 중복 응답 방지, 재선택 후 열람 기록 복원', () => {
  for (const hidden of [false, true]) {
    const { store, saved } = setup(hidden);
    const game = store.getState();
    game.beginFinale(page);
    for (const line of c.finale.lines) game.advanceFinale(line.id);
    for (const ending of [...c.finale.endings, c.finale.endings[0]]) {
      const before = saved();
      game.answerFinale(ending.id);
      if (!hidden && ending.requiresClue) { assert.equal(saved(), before); continue; }
      const chosen = saved();
      game.answerFinale(ending.id);
      game.revisit();
      assert.equal(saved(), chosen);
      for (const line of ending.lines) game.advanceFinale(line.id);
      assert.ok(decodeChapter1(saved()).finale?.seenEndingIds.includes(ending.id));
      game.revisit();
    }
    const state = decodeChapter1(saved());
    assert.equal(state.finale?.seenEndingIds.length, hidden ? 4 : 3);
    assert.equal(state.log.filter(l => l.speaker === 'player').length, hidden ? 5 : 4);
  }
});

test('존재하지 않는 결말과 숨은 결말 조작 및 잘못된 대사 위치를 거부한다', () => {
  const { store, saved } = setup();
  store.getState().beginFinale(page);
  for (const patch of [{ lineId: 'unknown' }, { seenEndingIds: ['companion'] }, { endingId: 'fake' }]) {
    const data = JSON.parse(saved());
    Object.assign(data.state.finale, patch);
    assert.throws(() => decodeChapter1(JSON.stringify(data)), /결말/);
  }
  const data = structuredClone(raw);
  data.finale.endings[3].requiresClue = 'unknown';
  assert.throws(() => parseChapter1(data), /finale/);
});
