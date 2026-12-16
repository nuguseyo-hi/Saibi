import { finishStairs, heard, openDoor, reachDoor } from './library/memories.ts';
import { engraveProof, examineProof, linkProof } from './library/proof.ts';
import type { DoorId } from './content.ts';
import { createStore } from 'zustand/vanilla';
import { getDialogue } from '../domain/scenario.ts';
import { record } from '../domain/validation.ts';
import type { StorageLike } from '../services/storage.ts';
import { chapter1 } from './content.ts';
import type { Chapter1Content } from './content.ts';
import * as finale from './finale.ts';
import type { Page } from './library/vault.ts';
import * as rules from './rules.ts';
import type { Chapter1State } from './rules.ts';

export const CHAPTER1_SAVE_KEY = 'saibi.chapter1.v1';
const SAVE_VERSION = 5;
/** Knowledge records of the 12-15 build (d956da1); the stairs now take words picked out of day text instead. */
const RETIRED_CLUE_WORDS: Record<string, string> = { k_owl: 'owl', k_swallow: 'swallow', k_hare: 'hare', k_fox: 'fox' };
/** Versions this build knows about but cannot convert (the 20-minute skeleton release). */
const RETIRED_VERSIONS = ['chapter1-skeleton-1'];
/** Older content this build converts on read (the original stays untouched until the next save). */
const MIGRATABLE_VERSIONS = ['chapter1-town-2'];

export const validChapterName = (name: unknown): name is string =>
  typeof name === 'string' && [...name.trim()].length >= 1 && [...name.trim()].length <= 20 && !/[\u0000-\u001f\u007f]/u.test(name);

function bad(where: string): never { throw new Error(`잘못된 제1장 저장: ${where}`); }
const uniqueOf = (v: unknown, allowed: Set<string>): v is string[] =>
  Array.isArray(v) && new Set(v).size === v.length && v.every(x => typeof x === 'string' && allowed.has(x));
const sameSet = (a: string[], b: Set<string>) => a.length === b.size && a.every(x => b.has(x));

/** Reads a save strictly. Anything unknown or inconsistent throws; the caller keeps the original untouched. */
export function decodeChapter1(raw: string, c: Chapter1Content = chapter1): Chapter1State {
  const e: unknown = JSON.parse(raw);
  if (record(e) && RETIRED_VERSIONS.includes(String(e.contentVersion))) bad('이전 버전(뼈대)의 제1장 저장이라 이어갈 수 없습니다');
  const migratable = record(e) && MIGRATABLE_VERSIONS.includes(String(e.contentVersion)) && record(e.state);
  if (!record(e) || (e.version !== SAVE_VERSION && e.version !== 4 && e.version !== 3 && e.version !== 2 && e.version !== 1) || (e.contentVersion !== c.contentVersion && !migratable) || !record(e.state)) bad('버전');
  const s = e.state;
  // Saves from before run ids belong to the prologue's legacy run (see LEGACY_RUN_ID in the prologue store).
  if (!Object.hasOwn(s, 'runId')) s.runId = 'legacy';
  // chapter1-town-2 → town-3: same shape; people added later start as strangers.
  if (migratable && record(s.affinity)) for (const n of c.npcs) if (!Object.hasOwn(s.affinity, n.id)) s.affinity[n.id] = 0;
  if (e.version !== SAVE_VERSION && e.version !== 4 && e.version !== 3) {
    if (s.phase === 'finale' || s.finale != null) bad('이전 결말');
    s.finale = null;
  }
  // v4 adds collected words, offering coins, items and today's gifts. A knowledge record already read becomes its word.
  // v5 only adds the optional `proof` record; a v4 save is read as is.
  if (e.version !== SAVE_VERSION && e.version !== 4) {
    const clues = Array.isArray(s.clues) ? s.clues : [];
    s.words = clues.filter(id => typeof id === 'string' && Object.hasOwn(RETIRED_CLUE_WORDS, id)).map(id => RETIRED_CLUE_WORDS[id as string]);
    s.clues = clues.filter(id => !(typeof id === 'string' && Object.hasOwn(RETIRED_CLUE_WORDS, id)));
    s.coins = c.rules.dailyCoins; s.items = {}; s.gifted = [];
  }
  const keys = ['finale', 'phase', 'day', 'slot', 'locationId', 'guard', 'affinity', 'talked', 'chatted', 'pendingTalk', 'clues', 'presented', 'flags',
    'identified', 'accusedTonight', 'nodeId', 'attempts', 'log', 'name', 'revision', 'runId', 'words', 'coins', 'items', 'gifted'];
  if (Object.hasOwn(s, 'entranceSealed')) {
    if (s.entranceSealed !== true || s.identified !== true) bad('서고 각인');
    keys.push('entranceSealed');
  }
  if (Object.hasOwn(s, 'door')) {
    const door = s.door;
    if (!s.entranceSealed || !record(door) || Object.keys(door).some(k=>!['id','open','proofReached'].includes(k)) ||
        (Object.hasOwn(door,'proofReached') && (door.proofReached !== true || door.id !== 'stairs' || !door.open)) ||
        typeof door.open !== 'boolean' || !c.memories.doors.some(d => d.id === door.id)) bad('서고 봉인');
    keys.push('door');
  }
  if (Object.hasOwn(s, 'proof')) {
    const p = s.proof, door = s.door;
    // Only a hall that was reached (stairs done) or already left behind keeps its record.
    if (!record(p) || Object.keys(p).length !== 2 || !record(door) || !(door.proofReached || door.id !== 'stairs')
      || !uniqueOf(p.evidence, new Set(c.library.proof.evidence.map(x => x.id)))
      || !uniqueOf(p.links, new Set(c.library.stairs.steps.map(x => x.id)))) bad('증명의 강의실');
    keys.push('proof');
  }
  if (Object.keys(s).length !== keys.length || !keys.every(k => Object.hasOwn(s, k))) bad('필드');
  if (typeof s.phase !== 'string' || !['map', 'location', 'night', 'dungeon', 'finale', 'gallery', 'afterword'].includes(s.phase)) bad('phase');
  if (!Number.isSafeInteger(s.day) || Number(s.day) < 1) bad('day');
  if (!Number.isInteger(s.slot) || Number(s.slot) < 0 || Number(s.slot) > c.rules.slots.length) bad('slot');
  if (!Number.isInteger(s.guard) || Number(s.guard) < 0 || Number(s.guard) > 100) bad('guard');
  if (!Number.isInteger(s.attempts) || Number(s.attempts) < 0 || Number(s.attempts) > c.rules.attemptsPerNight) bad('attempts');
  if (typeof s.identified !== 'boolean' || typeof s.accusedTonight !== 'boolean') bad('지목');
  if (!validChapterName(s.name) || s.name !== s.name.trim()) bad('name');
  if (!Number.isSafeInteger(s.revision) || Number(s.revision) < 1) bad('revision');
  if (typeof s.runId !== 'string' || !/^[\w-]{1,64}$/.test(s.runId)) bad('runId');
  if (!record(s.affinity) || !sameSet(Object.keys(s.affinity), new Set(c.npcs.map(n => n.id)))
    || !Object.values(s.affinity).every(v => Number.isInteger(v) && Number(v) >= 0 && Number(v) <= c.rules.affinityMax)) bad('affinity');

  if (!uniqueOf(s.words, new Set(c.words.map(w => w.id)))) bad('words');
  if (!Number.isInteger(s.coins) || Number(s.coins) < 0 || Number(s.coins) > c.rules.coinMax) bad('coins');
  if (!record(s.items) || !Object.entries(s.items).every(([id, n]) => c.items.some(x => x.id === id) && Number.isInteger(n) && Number(n) >= 1 && Number(n) <= 99)) bad('items');
  if (!uniqueOf(s.gifted, new Set(c.npcs.map(n => n.id)))) bad('gifted');
  if (!uniqueOf(s.talked, new Set(c.talks.map(t => t.id)))) bad('talked');
  const talked = s.talked.map(id => c.talks.find(t => t.id === id)!);
  if (talked.some(t => t.fromDay !== undefined && t.fromDay > Number(s.day))) bad('talked 날짜');
  if (!uniqueOf(s.chatted, new Set(c.npcs.map(n => n.id)))) bad('chatted');
  // Clues and flags are derived from what was heard; a mismatch means an edited or corrupted save.
  const talkClues = new Set(talked.flatMap(t => (t.clue ? [t.clue] : [])));
  const allowedClues = new Set([...talkClues, ...Object.values(c.nodeClues)]);
  if (!uniqueOf(s.clues, allowedClues) || [...talkClues].some(x => !(s.clues as string[]).includes(x))) bad('clues');
  if (!sameSet(s.flags as string[] ?? [], new Set(talked.flatMap(t => (t.flag ? [t.flag] : [])))) || !uniqueOf(s.flags, new Set(s.flags as string[]))) bad('flags');
  if (!uniqueOf(s.presented, new Set((s.clues as string[]).filter(id => c.clues.find(x => x.id === id)?.present)))) bad('presented');
  if (s.identified && !c.accuse.requiresAll.every(x => (s.clues as string[]).includes(x))) bad('지목 근거');

  if (e.version === 1 && s.pendingTalk !== null) {
    const old = talked.find(t => t.id === s.pendingTalk);
    if (!old?.choices) bad('이전 선택지');
    s.pendingTalk = { who: old.who, talkId: old.id, index: old.lines.length - 1, choiceId: null, prepaid: true };
  }
  const post = s.phase === 'gallery' || s.phase === 'afterword';
  const state = s as unknown as Chapter1State;
  if (s.phase === 'map' || s.phase === 'location') {
    if (s.nodeId !== null || s.attempts !== 0 || s.accusedTonight) bad('낮 상태');
    if (s.phase === 'map' && s.locationId !== null) bad('지도 위치');
    if (s.phase === 'location') {
      const l = c.locations.find(x => x.id === s.locationId);
      if (!l || !rules.locationVisible(state, l) || !rules.locationOpen(state, l)) bad('장소');
    }
  } else {
    if (s.locationId !== null || typeof s.nodeId !== 'string' || !c.scenario.nodes.some(n => n.id === s.nodeId)) bad('밤 노드');
    getDialogue(c.scenario, s.nodeId);
    if ((s.phase === 'dungeon' || s.phase === 'finale' || post) && (rules.nodeMode(c, s.nodeId) !== 'end' || Number(s.attempts) < 1 || !s.identified)) bad('침투 상태');
  }
  if (s.phase === 'finale' || post) {
    const f = s.finale;
    const allowed = new Set(finale.availableEndings(c, state).map(e => e.id));
    if (!record(f) || Object.keys(f).length !== ('mark' in f?4:3)
      || ('mark' in f && (typeof f.mark!=='number' || ![0,1,2].includes(f.mark))) || !uniqueOf(f.seenEndingIds, allowed)
      || (f.endingId !== null && (typeof f.endingId !== 'string' || !allowed.has(f.endingId)))) bad('결말');
    const { line, ending } = finale.finaleView(c, state);
    if (post && (!ending || line)) bad('회랑 진입');
    if ((f.lineId !== null && !line) || (!ending && line && f.seenEndingIds.length)
      || (ending && !line && !f.seenEndingIds.includes(ending.id))) bad('결말 위치');
  } else if (s.finale !== null) bad('결말 단계');
  if (s.pendingTalk !== null) {
    const cursor = s.pendingTalk;
    if (!record(cursor) || state.phase !== 'location' || !state.locationId ||
        !rules.occupants(c, state, state.locationId).some(o => o.id === cursor.who) ||
        typeof cursor.who !== 'string' || typeof cursor.prepaid !== 'boolean' ||
        !Number.isInteger(cursor.index) || Number(cursor.index) < 0) bad('대화 위치');
    if (Object.keys(cursor).some(k => !['who', 'talkId', 'index', 'choiceId', 'prepaid', 'giftId'].includes(k))) bad('대화 필드');
    const view = rules.conversation(c, state)!;
    if (!view.line || (cursor.choiceId !== null && !view.choice)) bad('대화 문장');
    if (Object.hasOwn(cursor, 'giftId')) {
      if (!view.item || cursor.talkId !== null || cursor.choiceId !== null || cursor.prepaid !== true || !(state.items[view.item.id] > 0)
        || state.gifted.includes(cursor.who as string)) bad('선물');
    } else if (cursor.prepaid) {
      if (!view.talk || (!view.talk.choices && !rules.wordReminder(c,view.talk).length) || view.talk.who !== cursor.who || !state.talked.includes(view.talk.id) ||
          (!view.choice && !view.atEnd)) bad('이전 대화');
    } else {
      const next = rules.nextTalk(c, state, cursor.who);
      // Before the threshold change, a 20–29 affinity save could be in idle dialogue.
      const previousIdle = cursor.talkId === null && cursor.index === 0 && next &&
        rules.wordReminder(c,next).length && state.affinity[cursor.who] < 30;
      if (!previousIdle && (next?.id ?? null) !== cursor.talkId) bad('대화 조건');
    }
  }
  const speakers = new Set(['narrator', 'player', c.characterId, ...c.npcs.map(x => x.id)]);
  if (!Array.isArray(s.log) || !s.log.every(l => record(l) && speakers.has(String(l.speaker)) && typeof l.text === 'string')) bad('log');
  if (state.door) {
    const count = c.memories.doors.findIndex(d => d.id === state.door?.id) + Number(state.door.open);
    const fragments = heard(c,state);
    if (c.memories.doors.slice(0,count).some(d => !fragments.some(f => f.id === d.answer))) bad('고해의 파편');
  }
  return state;
}

export interface Chapter1Store {
  progress: Chapter1State | null; hasSave: boolean; error: string | null; actionError: string | null;
  /** Starts (or replaces) chapter 1 for this prologue run. */
  start: (name: string, runId: string) => void;
  enter: (locationId: string) => void;
  leave: () => void;
  interact: (who: string) => void;
  collectWord: (wordId: string) => void;
  buy: (itemId: string) => void;
  gift: (itemId: string) => void;
  answer: (choiceId: string) => void;
  nextLine: () => void;
  beginNight: () => void;
  advance: (nodeId: string) => void;
  choose: (nodeId: string, choiceId: string) => void;
  present: (clueId: string) => void;
  accuse: (npcId: string) => void;
  infiltrate: () => void;
  finishStairs: (count: number) => void;
  examineProof: (id: string) => void;
  /** True only for a correct, new link; a wrong thread snaps and saves nothing. */
  linkProof: (step: string, source: string) => boolean;
  engraveProof: () => void;
  reachDoor: (id: DoorId) => void;
  openDoor: (id: DoorId, word: string) => void;
  sealEntrance: (draft: import("./library/passage.ts").Draft) => void;
  changeStage: (to: finale.CurtainStage) => void;
  beginFinale: (page: Page) => void;
  advanceFinale: (lineId: string) => void;
  answerFinale: (id: string) => void;
  revisit: () => void;
  leavePreview: () => void;
  failInfiltration: () => void;
  endNight: () => void;
  retrySave: () => void;
}

export function createChapter1Store(storage?: StorageLike, c: Chapter1Content = chapter1) {
  let loaded: Chapter1State | null = null, error: string | null = null;
  try { const raw = storage?.getItem(CHAPTER1_SAVE_KEY); if (raw) loaded = decodeChapter1(raw, c); }
  catch (cause) {
    const retired = cause instanceof Error && cause.message.includes('이전 버전');
    error = retired ? '이전 버전의 제1장 저장은 이어갈 수 없습니다. 새로 시작할 때만 교체됩니다.' : '제1장 저장을 읽지 못했습니다. 기존 저장은 보존됩니다. 새로 시작할 때만 교체됩니다.';
  }
  return createStore<Chapter1Store>()((set, get) => {
    const persist = (p: Chapter1State) => {
      let failure: string | null = null;
      try { storage?.setItem(CHAPTER1_SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, contentVersion: c.contentVersion, state: p })); }
      catch { failure = '자동 저장에 실패했습니다. 새로고침 전에 저장을 재시도하세요.'; }
      set({ progress: p, hasSave: !failure || get().hasSave, error: failure, actionError: null });
    };
    const bump = (next: Chapter1State) => persist({ ...next, revision: get().progress!.revision + 1 });
    /** Applies a rule; refused actions change nothing and are not saved. */
    const act = (rule: (s: Chapter1State) => Chapter1State | null, refusal?: string) => {
      const p = get().progress;
      const next = p ? rule(p) : null;
      if (!next) { if (refusal) set({ actionError: refusal }); return; }
      bump(next);
    };
    return {
      progress: loaded, hasSave: !!loaded, error, actionError: null,
      start: (name, runId) => {
        if (!validChapterName(name)) { set({ actionError: '이름은 공백을 제외하고 1~20자로 입력해 주세요.' }); return; }
        persist(rules.initialChapter1(c, name.trim(), runId));
      },
      enter: id => act(s => rules.enter(c, s, id), '지금은 그곳에 갈 수 없습니다.'),
      leave: () => act(s => rules.leave(c, s)),
      interact: who => act(s => rules.interact(c, s, who)),
      collectWord: id => act(s => rules.collectWord(c, s, id)),
      buy: id => act(s => rules.buy(c, s, id), '동전이 모자랍니다.'),
      gift: id => act(s => rules.gift(c, s, id)),
      answer: id => act(s => rules.answerTalk(c, s, id)),
      nextLine: () => act(s => rules.nextLine(c, s)),
      beginNight: () => act(s => rules.beginNight(c, s)),
      advance: id => act(s => rules.advance(c, s, id)),
      choose: (id, choiceId) => act(s => rules.choose(c, s, id, choiceId)),
      present: id => act(s => rules.present(c, s, id), '지금은 그 이야기를 꺼낼 수 없습니다.'),
      accuse: id => act(s => rules.accuse(c, s, id), '지금은 그를 지목할 수 없습니다.'),
      infiltrate: () => act(s => rules.infiltrate(c, s), '아직 그의 마음에 닿을 수 없습니다.'),
      finishStairs: count => act(s => finishStairs(c,s,count)),
      examineProof: id => act(s => examineProof(c, s, id)),
      linkProof: (step, source) => {
        const p = get().progress, next = p ? linkProof(c, p, step, source) : null;
        if (next) bump(next);
        return !!next;
      },
      engraveProof: () => act(s => engraveProof(c, s)),
      reachDoor: id => act(s => reachDoor(c,s,id)),
      openDoor: (id,word) => act(s => openDoor(c,s,id,word)),
      sealEntrance: draft => act(s => s.phase === "dungeon" && !s.entranceSealed && draft === "seal" ? { ...s, entranceSealed: true } : null),
      changeStage: to => act(s => finale.changeStage(s, to)),
      beginFinale: page => act(s => finale.beginFinale(c, s, page)),
      advanceFinale: id => act(s => finale.advanceFinale(c, s, id)),
      answerFinale: id => act(s => finale.answerFinale(c, s, id)),
      revisit: () => act(finale.revisit),
      leavePreview: () => act(rules.leavePreview),
      failInfiltration: () => act(s => rules.failInfiltration(c, s)),
      endNight: () => act(s => rules.endNight(c, s)),
      retrySave: () => { const p = get().progress; if (p) persist(p); },
    };
  });
}
