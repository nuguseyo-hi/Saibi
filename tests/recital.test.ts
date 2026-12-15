import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { parseChapter1 } from '../src/chapter1/content.ts';
import { perform, lectern, recitalSite, praiseHits, recital } from '../src/chapter1/library/recital.ts';

test('객석의 박수를 지우고 연단에서 고해를 복원해야 치환과 각인이 가능하다', () => {
  const words = ['talent','answer','book'];
  assert.equal(recital.edit.original, '박수');
  assert.equal(recitalSite(640), 0);
  assert.equal(recitalSite(1280), null);
  assert.equal(recitalSite(1920), lectern);
  assert.equal(recitalSite(2460), 'gate');
  assert.equal(perform('applause', 'strike', lectern, words), 'applause');
  const struck = perform('applause', 'strike', 0, words);
  assert.equal(perform(struck, 'collect', 0, words), 'struck');
  const held = perform(struck, 'collect', lectern, words);
  assert.equal(perform(held, {insert:'answer'}, lectern, words), 'held');
  assert.equal(perform(held, {insert:'talent'}, lectern, ['book']), 'held');
  assert.equal(perform(held, 'swap', lectern, words), 'held');
  const recalled = perform(held, {insert:'talent'}, lectern, words);
  assert.equal(perform(recalled, 'seal', lectern, words), 'recalled');
  const swapped = perform(recalled, 'swap', lectern, words);
  assert.equal(perform(swapped, 'undo', lectern, words), recalled);
  assert.equal(perform(swapped, 'seal', null, words), 'swapped');
  const sealed = perform(swapped, 'seal', lectern, words);
  assert.equal(sealed, 'sealed');
  assert.equal(perform(sealed, 'undo', lectern, words), sealed);
  assert.equal(perform(sealed, 'seal', lectern, words), sealed);
});

test('시작 지점과 연단, 점프로 넘긴 칭찬은 피격되지 않는다', () => {
  assert.ok(praiseHits(420, 0, 437));
  assert.ok(!praiseHits(185, 0, 185));
  assert.ok(!praiseHits(640, 0, 640));
  assert.ok(!praiseHits(420, 60, 437));
  assert.ok(!praiseHits(420, 0, 521));
});

test('빈 낭독 단어 및 잘못된 추격 설정을 거부한다', () => {
  const { library } = raw;
  for (const change of [{ edit: { ...library.recital.edit, original: '' } }, { interval: 0 }, { praise: [] },
    { gallery: '' }, { fragment: 'book' }, { fragment: 'unknown' }, { roles: ['a','a'] }, { rewards: [] }]) {
    assert.throws(() => parseChapter1({ ...raw, library: { ...library, recital: { ...library.recital, ...change } } }), /library.recital/);
  }
});
