import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { parseChapter1 } from '../src/chapter1/content.ts';
import { accepts, floorY, left, stairs, surface, top } from '../src/chapter1/library/stairs.ts';

test('빌려온 계단은 현재 빈칸의 답만 받고 미완성 계단을 넘지 못한다', () => {
  for (const [i, step] of stairs.steps.entries()) {
    assert.ok(accepts(i, step.id));
    assert.ok(!accepts(i + 1, step.id));
    assert.equal(surface(1200, i).gate, false);
    assert.equal(surface(1200, i).right, left(i));
    assert.equal(surface(left(i), i + 1).floor, top(i));
    assert.equal(surface(left(i) - 1, i + 1).floor, top(i - 1));
  }
  assert.equal(surface(100, 4).floor, floorY);
  assert.equal(surface(1100, 4).gate, false);
  assert.equal(surface(1200, 4).gate, true);
});

test('계단의 중복 답과 누락된 발판을 거부한다', () => {
  const data = structuredClone(raw);
  const steps = data.library.stairs.steps;
  steps[1].answer = steps[0].answer;
  assert.throws(() => parseChapter1(data), /library.stairs/);
  steps.splice(1, 1);
  assert.throws(() => parseChapter1(data), /library.stairs/);
});
