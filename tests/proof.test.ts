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
