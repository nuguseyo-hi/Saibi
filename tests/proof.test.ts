import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { parseChapter1 } from '../src/chapter1/content.ts';
import { deskAt, desks, initialRecord, proven, revise } from '../src/chapter1/library/proof.ts';

test('세 증언을 임의 순서로 조사하고 중복 조사와 조기 편집을 막는다', () => {
  assert.equal(deskAt(1200), -1);
  desks.forEach((x, i) => assert.equal(deskAt(x), i));
  const read = (index: number) => ({ type: 'read' as const, index });
  const swap = (from: number, to: number) => ({ type: 'swap' as const, from, to });
  const partial = revise(revise(initialRecord, read(2)), read(0));
  assert.equal(revise(partial, read(2)), partial);
  assert.equal(revise(partial, read(3)), partial);
  assert.equal(revise(partial, swap(0, 2)), partial);
  const ready = revise(partial, read(1));
  assert.equal(revise(ready, swap(0, 5)), ready);
  const wrong = revise(ready, swap(0, 1));
  assert.equal(proven(wrong), false);
  assert.deepEqual(revise(wrong, swap(0, 1)), ready);
  const solved = revise(revise(ready, swap(0, 2)), swap(1, 2));
  assert.ok(proven(solved));
  assert.equal(revise(solved, swap(1, 2)), solved);
  assert.deepEqual(initialRecord.seen, []);
});

test('강의실 이름표는 중복·누락·미등록 참조·이미 해결된 초기 배열을 거부한다', () => {
  const data = structuredClone(raw);
  for (const order of [['student','student','book'], ['book'], ['judge','other','book'], ['book','student','judge']]) {
    data.library.proof.initial = order;
    assert.throws(() => parseChapter1(data), /library.proof.initial/);
  }
});

test('증명에 선을 긋고 심사 기록에서 박수를 회수한 뒤에만 삽입할 수 있다', () => {
  const strike = { type: 'strike' } as const;
  const collect = { type: 'collect', desk: 2 } as const;
  const insert = { type: 'insert' } as const;
  const undo = { type: 'restore' } as const;
  assert.equal(revise(initialRecord, strike), initialRecord);
  const solved = { ...initialRecord, seen: [0, 1, 2], order: ['book', 'student', 'judge'] };
  assert.equal(revise(solved, collect), solved);
  const crossed = revise(solved, strike);
  assert.equal(revise(crossed, insert), crossed);
  assert.equal(revise(crossed, { type: 'collect', desk: 1 }), crossed);
  const held = revise(crossed, collect);
  assert.equal(held.word, 'held');
  assert.equal(revise(held, collect), held);
  const placed = revise(held, insert);
  assert.equal(placed.word, 'placed');
  assert.equal(revise(placed, insert), placed);
  assert.deepEqual(revise(placed, undo), held);
  const restored = revise(held, undo);
  assert.equal(restored.crossed, false);
  assert.equal(revise(restored, insert), restored);
  assert.deepEqual(revise(revise(restored, strike), insert), placed);
});

test('칠판의 수집처는 실제 증언이어야 하며 기존 단어와 치환어는 달라야 한다', () => {
  const data = structuredClone(raw);
  const edit = data.library.proof.edit;
  edit.source = 'unknown';
  assert.throws(() => parseChapter1(data), /library.proof.edit/);
  edit.source = 'judge';
  edit.word = edit.original;
  assert.throws(() => parseChapter1(data), /library.proof.edit/);
});
