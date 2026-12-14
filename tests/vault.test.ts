import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { parseChapter1 } from '../src/chapter1/content.ts';
import { atSource, blankPage, complete, revisePage, vault } from '../src/chapter1/library/vault.ts';

test('금서고는 두 칸 모두 올바르게 바꿔야 확정 가능하며, 회수와 복원 후에도 단어가 남는다', () => {
  let page = blankPage;
  assert.equal(atSource(640), -1);
  for (const index of [1, 0]) {
    const slot = vault.slots[index];
    assert.equal(atSource(slot.x), index);
    const collect = { type: 'collect' as const, index };
    const insert = { type: 'insert' as const, index, wordId: slot.id };
    assert.equal(complete(page), false);
    assert.equal(revisePage(page, collect), page);
    page = revisePage(page, { type: 'strike', index });
    assert.equal(revisePage(page, insert), page);
    page = revisePage(page, collect);
    assert.equal(revisePage(page, collect), page);
    assert.equal(revisePage(page, { ...insert, wordId: vault.slots[1-index].id }), page);
    page = revisePage(page, insert);
    assert.equal(revisePage(page, insert), page);
  }
  assert.ok(complete(page));
  const undo = { type: 'restore' as const };
  page = revisePage(page, undo);
  assert.ok(!complete(page));
  page = revisePage(page, undo);
  assert.deepEqual(page.fields[0], { crossed: false, word: 'held' });
  assert.equal(page.fields[1].word, 'placed');
  assert.equal(blankPage.history.length, 0);
});

test('금서고에서 겹치는 수집 지점과 중복 편집 id를 거부한다', () => {
  for (const patch of [{ x: 640 }, { x: 245 }, { id: 'answer' }, { word: '목소리' }]) {
    const data = structuredClone(raw);
    Object.assign(data.library.vault.slots[0], patch);
    assert.throws(() => parseChapter1(data), /library.vault.slots/);
  }
});
