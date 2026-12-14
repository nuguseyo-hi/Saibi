import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { parseChapter1 } from '../src/chapter1/content.ts';
import { changeCue, lectern, openingCue, praiseHits, recital } from '../src/chapter1/library/recital.ts';
import { proof } from '../src/chapter1/library/proof.ts';

test('낭독회는 강의실에서 삽입한 단어로 시작하고 연단에서만 침묵을 얻는다', () => {
  assert.equal(recital.edit.original, proof.edit.word);
  const collect = { type: 'collect', desk: lectern } as const;
  const undo = { type: 'restore' } as const;
  const insert = { type: 'insert' } as const;
  assert.equal(changeCue(openingCue, collect), openingCue);
  const struck = changeCue(openingCue, { type: 'strike' });
  assert.equal(changeCue(struck, insert), struck);
  assert.equal(changeCue(struck, { type: 'collect', desk: 0 }), struck);
  const held = changeCue(struck, collect);
  const placed = changeCue(held, insert);
  assert.equal(placed.word, 'placed');
  assert.equal(changeCue(placed, insert), placed);
  assert.deepEqual(changeCue(placed, undo), held);
  const restored = changeCue(held, undo);
  assert.equal(restored.word, 'held');
  assert.equal(changeCue(restored, insert), restored);
});

test('시작 지점과 연단, 점프로 넘긴 칭찬은 피격되지 않는다', () => {
  assert.ok(praiseHits(420, 0, 437));
  assert.ok(!praiseHits(185, 0, 185));
  assert.ok(!praiseHits(640, 0, 640));
  assert.ok(!praiseHits(420, 60, 437));
  assert.ok(!praiseHits(420, 0, 521));
});

test('강의실과 연결되지 않는 단어 및 잘못된 추격 설정을 거부한다', () => {
  const { library } = raw;
  for (const change of [{ edit: { ...library.recital.edit, original: '다른 말' } }, { interval: 0 }, { praise: [] }]) {
    assert.throws(() => parseChapter1({ ...raw, library: { ...library, recital: { ...library.recital, ...change } } }), /library.recital/);
  }
});
