import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { parseChapter1 } from '../src/chapter1/content.ts';
import { accepts, floorY, left, stairs, surface, top } from '../src/chapter1/library/stairs.ts';

test('빌려온 계단은 현재 빈칸의 답만 받고 미완성 계단을 넘지 못한다', () => {
  for (const [i, step] of stairs.steps.entries()) {
    assert.ok(accepts(i, step.word));
    assert.ok(!accepts(i + 1, step.word));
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
  steps[1].word = steps[0].word;
  assert.throws(() => parseChapter1(data), /library.stairs/);
  steps.splice(1, 1);
  assert.throws(() => parseChapter1(data), /library.stairs/);
});

test('계단의 답은 낮의 글에서 찾을 수 있는 낱말이어야 한다', () => {
  const data = structuredClone(raw);
  data.library.stairs.steps[0].word = 'nowhere';
  assert.throws(() => parseChapter1(data), /library.stairs.owl.word/);
  const hidden = structuredClone(raw);
  hidden.words.push({ id: 'moon', text: '달' });
  hidden.library.stairs.steps[0].word = 'moon';
  assert.throws(() => parseChapter1(hidden), /낮에 찾을 수 없는 단어/);
  const typo = structuredClone(raw);
  typo.talks.find(t => t.id === 'shelf_crests')!.lines[2].text = '‘[[올뻬미]]’';
  assert.throws(() => parseChapter1(typo), /모르는 단어/);
});

test('8-5: 답은 계단 앞에서만 놓이고, 마지막 거짓 답안은 Q→W(남의 것)→C로 고치며 R은 되돌린다', async () => {
  const { atStep, atClaim, reviseClaim, left, claimWords } = await import('../src/chapter1/library/stairs.ts');
  assert.ok(atStep(left(0) - 20, 0));
  assert.ok(!atStep(left(0) - 300, 0));
  assert.ok(!atStep(left(2), 1));
  assert.ok(!atStep(1200, 4));
  assert.ok(atClaim(1100, 4) && !atClaim(1100, 3));
  assert.equal(claimWords.original, '제 것');
  assert.equal(claimWords.answer, '남의 것');
  assert.equal(reviseClaim('claim', 'insert-answer'), 'claim');
  const struck = reviseClaim('claim', 'strike');
  assert.equal(reviseClaim(struck, 'insert-original'), 'struck');
  assert.equal(reviseClaim(struck, 'engrave'), 'struck');
  const placed = reviseClaim(struck, 'insert-answer');
  assert.equal(reviseClaim(placed, 'restore'), 'struck');
  assert.equal(reviseClaim(reviseClaim(placed, 'restore'), 'restore'), 'claim');
  const done = reviseClaim(placed, 'engrave');
  assert.equal(reviseClaim(done, 'restore'), 'engraved');
});
