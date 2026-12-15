import { test } from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/content/chapter1/chapter1.json' with { type: 'json' };
import { chapter1, parseChapter1 } from '../src/chapter1/content.ts';
import { initialChapter1, type Chapter1State } from '../src/chapter1/rules.ts';
import { getDialogue } from '../src/domain/scenario.ts';
import {
  attackDelay, attacksArmed, confession, crossesPodium, engraveProof, engraved, examineProof, inHall, linkProof, named,
  podiumDone, podiumInk, podiumNext, podiumReady, podiumUndo, proof, proofSite, questionHits, sheltered, sourceRecord, type PodiumEdit,
} from '../src/chapter1/library/proof.ts';

const c = chapter1;
const steps = c.library.stairs.steps;
const sourceFor = (step: string) => proof.board.sources.find(s => s.word === steps.find(x => x.id === step)!.word)!.id;
const line = (node: string) => ({ speaker: c.characterId, text: getDialogue(c.scenario, node).text });
/** A priest standing in the hall: night 1 hears n1_1; night 2 also n2_3 (the book's name and '대답'). */
function hall(day = 1): Chapter1State {
  const s = initialChapter1(c, '세라', 'proof');
  return { ...s, phase: 'dungeon', day, identified: true, clues: [...c.accuse.requiresAll], entranceSealed: true, door: { id: 'stairs', open: true, proofReached: true },
    log: [line('n1_1'), ...(day > 1 ? [line('n2_2'), line('n2_3')] : [])] };
}
function solved(day = 1) {
  let s = hall(day);
  for (const e of proof.evidence) s = examineProof(c, s, e.id)!;
  for (const step of steps) s = linkProof(c, s, step.id, sourceFor(step.id))!;
  return s;
}

test('강의실 배치는 입구→답안→칠판→심사→기억→책→연단→봉인 순서이고 현대어가 없다', () => {
  const order = [proof.sheet.x, proof.board.x, ...proof.evidence.map(e => e.x), proof.podium.x, proof.gate.x];
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.deepEqual(proof.evidence.map(e => e.id), ['record', 'ink', 'book']);
  assert.ok(proof.span >= 3200 && proof.span <= 3840);
  assert.doesNotMatch(JSON.stringify(raw.library.proof), /\bAI\b|ChatGPT|인터넷|컴퓨터/);
  assert.equal(proofSite(100), 'back');
  assert.equal(proofSite(proof.sheet.x), 'sheet');
  assert.equal(proofSite(proof.board.x), 'board');
  for (const e of proof.evidence) assert.equal(proofSite(e.x), `evidence:${e.id}`);
  assert.equal(proofSite(proof.podium.x), 'podium');
  assert.equal(proofSite(proof.gate.x), 'gate');
});

test('칠판 출처는 칠판에만 있고 낮의 문장에서 왔으며, 모르는 출처의 문장은 드러내지 않는다', () => {
  for (const src of proof.board.sources) assert.ok(c.talks.some(t => t.lines.some(l => l.text.includes(src.echo))) || Object.values(c.idle).flat().some(t => t.includes(src.echo)));
  assert.ok(steps.every(s => !('source' in s)));
  const s = { ...hall(), words: ['owl'] };
  const crests = proof.board.sources.find(x => x.word === 'owl')!, bell = proof.board.sources.find(x => x.word === 'fox')!;
  assert.equal(sourceRecord(c, s, crests.id).echo, crests.echo);
  assert.equal(sourceRecord(c, s, bell.id).echo, null);
  const data = structuredClone(raw);
  data.library.proof.board.sources[0].echo = '어디서도 읽은 적 없는 [[여우]] 문장';
  assert.throws(() => parseChapter1(data), /board.sources/);
  const swapped = structuredClone(raw);
  swapped.library.proof.board.sources[0].word = 'owl';
  assert.throws(() => parseChapter1(swapped), /board.sources/);
});

test('증언은 아무 순서로 한 번씩, 연결은 맞을 때만 저장되고 수첩을 바꾸지 않는다', () => {
  let s = hall();
  assert.equal(examineProof(c, { ...s, door: { id: 'stairs', open: true } }, 'ink'), null);
  s = examineProof(c, s, 'book')!;
  assert.equal(examineProof(c, s, 'book'), null);
  assert.equal(examineProof(c, s, 'nothing'), null);
  assert.ok(!attacksArmed(c, s));
  s = examineProof(c, s, 'record')!;
  assert.ok(attacksArmed(c, s));
  const before = s;
  assert.equal(linkProof(c, s, 'owl', sourceFor('fox')), null);
  s = linkProof(c, s, 'owl', sourceFor('owl'))!;
  assert.equal(linkProof(c, s, 'owl', sourceFor('owl')), null);
  assert.deepEqual(s.words, before.words);
  assert.deepEqual(s.clues, before.clues);
  assert.ok(!podiumReady(c, s));
  assert.ok(podiumReady(c, solved()));
});

test('첫날 밤에는 각인할 수 없고, 둘째 밤 이름을 들으면 각인이 낭독회 봉인까지 연다', () => {
  assert.ok(!named(c, solved(1)));
  assert.equal(engraveProof(c, solved(1)), null);
  assert.equal(engraveProof(c, { ...hall(2), proof: { evidence: ['ink'], links: [] } }), null);
  const done = engraveProof(c, solved(2))!;
  assert.deepEqual(done.door, { id: 'recital', open: true });
  assert.ok(engraved(done) && !inHall(done));
  assert.equal(engraveProof(c, done), null);
  assert.equal(examineProof(c, done, 'ink'), null);
  assert.ok(engraved({ ...hall(), door: { id: 'vault', open: false } }));
});

test('연단 편집: Q→W 두 파편→F→C, R은 마지막 편집부터 되돌린다', () => {
  let e: PodiumEdit[] = [];
  assert.equal(podiumNext(e, 'insert:book', true), e);
  e = podiumNext(e, 'strike', true);
  assert.equal(podiumNext(e, 'insert:book', false), e);
  assert.equal(podiumNext(e, 'insert:mine', true), e);
  assert.equal(podiumNext(e, 'swap', true), e);
  e = podiumNext(podiumNext(e, 'insert:answer', true), 'insert:book', true);
  assert.equal(confession(e), '아포크리시스가 나를 대신해 대답했다.');
  assert.ok(!podiumDone(e));
  e = podiumNext(e, 'swap', true);
  assert.ok(podiumDone(e));
  assert.equal(proof.podium.swap.to, '책은 나를 사용했다.');
  assert.deepEqual(podiumUndo(e), ['strike', 'insert:answer', 'insert:book']);
  assert.deepEqual(podiumUndo(podiumUndo(podiumUndo(podiumUndo(e)))), []);
});

test('Q는 ‘스스로’와 ‘이해했다’를 실제로 가로질러야 하고 오른쪽→왼쪽도 인정한다', () => {
  const [a, b] = podiumInk;
  const y = a.y;
  assert.ok(crossesPodium({ a: { x: a.x - 4, y }, b: { x: b.x + b.w + 4, y } }));
  assert.ok(crossesPodium({ a: { x: b.x + b.w + 4, y }, b: { x: a.x - 4, y } }));
  assert.ok(!crossesPodium({ a: { x: a.x - 4, y }, b: { x: a.x + a.w + 4, y } }));
  assert.ok(!crossesPodium({ a: { x: b.x - 4, y }, b: { x: b.x + b.w + 4, y } }));
});

test('심사위원의 질문은 피난처·점프·폭 밖에서는 맞지 않고 간격은 JSON 범위 안이다', () => {
  const a = proof.attack;
  assert.equal(attackDelay(0), a.min);
  assert.equal(attackDelay(1), a.max);
  assert.ok(attackDelay(.5) > a.min && attackDelay(.5) < a.max);
  const open = 1300;
  assert.ok(!sheltered(open));
  assert.ok(questionHits(open, 0, open + 10));
  assert.ok(!questionHits(open, a.height + 1, open));
  assert.ok(!questionHits(open, 0, open + a.width));
  for (const zone of proof.safe) assert.ok(!questionHits((zone.from + zone.to) / 2, 0, (zone.from + zone.to) / 2));
  assert.ok(sheltered(proof.podium.x));
});

test('계단 수수께끼와 연단에서 연결할 두 어절이 빠진 콘텐츠를 거부한다', () => {
  const stairs = structuredClone(raw);
  stairs.library.stairs.steps[0].riddle = '';
  assert.throws(() => parseChapter1(stairs), /stairs.steps/);
  const podium = structuredClone(raw);
  podium.library.proof.podium.swap.from = '책을 사용했다.';
  assert.throws(() => parseChapter1(podium), /podium/);
});
