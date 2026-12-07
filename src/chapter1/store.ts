import { createStore } from 'zustand/vanilla';
import { getDialogue } from '../domain/scenario.ts';
import { record } from '../domain/validation.ts';
import type { StorageLike } from '../services/storage.ts';
import { chapter1 } from './content.ts';
import type { Chapter1Content } from './content.ts';
import { advance, beginNight, choose, endNight, failInfiltration, findingById, infiltrate, initialChapter1, nodeMode, present, visit } from './rules.ts';
import type { Chapter1State } from './rules.ts';

export const CHAPTER1_SAVE_KEY = 'saibi.chapter1.v1';
const SAVE_VERSION = 1;

export const validChapterName = (name: unknown): name is string =>
  typeof name === 'string' && [...name.trim()].length >= 1 && [...name.trim()].length <= 20 && !/[\u0000-\u001f\u007f]/u.test(name);

function bad(where: string): never { throw new Error(`잘못된 제1장 저장: ${where}`); }
const uniqueOf = (v: unknown, allowed: Set<string>): v is string[] =>
  Array.isArray(v) && new Set(v).size === v.length && v.every(x => typeof x === 'string' && allowed.has(x));

/** Reads a save strictly. Anything unknown or inconsistent throws; the caller keeps the original untouched. */
export function decodeChapter1(raw: string, c: Chapter1Content = chapter1): Chapter1State {
  const e: unknown = JSON.parse(raw);
  if (!record(e) || e.version !== SAVE_VERSION || e.contentVersion !== c.contentVersion || !record(e.state)) bad('버전');
  const s = e.state;
  const keys = ['phase', 'day', 'actionsLeft', 'guard', 'findings', 'clues', 'presented', 'nodeId', 'attempts', 'lastFindingId', 'log', 'name', 'revision'];
  if (Object.keys(s).length !== keys.length || !keys.every(k => Object.hasOwn(s, k))) bad('필드');
  if (!['day', 'night', 'dungeon'].includes(String(s.phase))) bad('phase');
  if (!Number.isSafeInteger(s.day) || Number(s.day) < 1) bad('day');
  if (!Number.isInteger(s.actionsLeft) || Number(s.actionsLeft) < 0 || Number(s.actionsLeft) > c.rules.actionsPerDay) bad('actionsLeft');
  if (!Number.isInteger(s.guard) || Number(s.guard) < 0 || Number(s.guard) > 100) bad('guard');
  if (!Number.isInteger(s.attempts) || Number(s.attempts) < 0 || Number(s.attempts) > c.rules.attemptsPerNight) bad('attempts');
  if (!validChapterName(s.name) || s.name !== s.name.trim()) bad('name');
  if (!Number.isSafeInteger(s.revision) || Number(s.revision) < 1) bad('revision');

  const findings = c.locations.flatMap(l => l.findings);
  if (!uniqueOf(s.findings, new Set(findings.map(f => f.id)))) bad('findings');
  const seen = s.findings.map(id => findingById(c, id)!);
  if (seen.some(f => f.fromDay > Number(s.day))) bad('findings 날짜');
  // Clues are derived from findings; a mismatch means the save was edited or corrupted.
  const derived = seen.flatMap(f => (f.clueId ? [f.clueId] : []));
  if (!uniqueOf(s.clues, new Set(derived)) || s.clues.length !== derived.length) bad('clues');
  if (!uniqueOf(s.presented, new Set(s.clues as string[]))) bad('presented');
  if (s.lastFindingId !== null && !(typeof s.lastFindingId === 'string' && s.findings.includes(s.lastFindingId))) bad('lastFindingId');

  const nodeIds = new Set(c.scenario.nodes.map(n => n.id));
  if (s.phase === 'day') {
    if (s.nodeId !== null || s.attempts !== 0) bad('낮 상태');
  } else {
    if (typeof s.nodeId !== 'string' || !nodeIds.has(s.nodeId) || s.lastFindingId !== null) bad('밤 노드');
    getDialogue(c.scenario, s.nodeId);
    if (s.phase === 'dungeon' && (nodeMode(c, s.nodeId) !== 'end' || Number(s.attempts) < 1)) bad('침투 상태');
  }
  const speakers = new Set(['narrator', 'player', ...c.scenario.characters.map(x => x.id)]);
  if (!Array.isArray(s.log) || !s.log.every(l => record(l) && speakers.has(String(l.speaker)) && typeof l.text === 'string')) bad('log');
  return s as unknown as Chapter1State;
}

export interface Chapter1Store {
  progress: Chapter1State | null; hasSave: boolean; error: string | null; actionError: string | null;
  start: (name: string) => void;
  visit: (locationId: string) => void;
  beginNight: () => void;
  advance: (nodeId: string) => void;
  choose: (nodeId: string, choiceId: string) => void;
  present: (clueId: string) => void;
  infiltrate: () => void;
  failInfiltration: () => void;
  endNight: () => void;
  retrySave: () => void;
}

export function createChapter1Store(storage?: StorageLike, c: Chapter1Content = chapter1) {
  let loaded: Chapter1State | null = null, error: string | null = null;
  try { const raw = storage?.getItem(CHAPTER1_SAVE_KEY); if (raw) loaded = decodeChapter1(raw, c); }
  catch { error = '제1장 저장을 읽지 못했습니다. 기존 저장은 보존됩니다. 새로 시작할 때만 교체됩니다.'; }
  return createStore<Chapter1Store>()((set, get) => {
    const persist = (p: Chapter1State) => {
      let failure: string | null = null;
      try { storage?.setItem(CHAPTER1_SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, contentVersion: c.contentVersion, state: p })); }
      catch { failure = '자동 저장에 실패했습니다. 새로고침 전에 저장을 재시도하세요.'; }
      set({ progress: p, hasSave: !failure || get().hasSave, error: failure, actionError: null });
    };
    /** Applies a rule; refused actions change nothing and are not saved. */
    const act = (rule: (s: Chapter1State) => Chapter1State | null, refusal?: string) => {
      const p = get().progress;
      const next = p ? rule(p) : null;
      if (!next) { if (refusal) set({ actionError: refusal }); return; }
      persist({ ...next, revision: p!.revision + 1 });
    };
    return {
      progress: loaded, hasSave: !!loaded, error, actionError: null,
      start: name => {
        if (!validChapterName(name)) { set({ actionError: '이름은 공백을 제외하고 1~20자로 입력해 주세요.' }); return; }
        persist(initialChapter1(c, name.trim()));
      },
      visit: id => act(s => visit(c, s, id), '지금은 그곳에서 더 알아낼 것이 없습니다.'),
      beginNight: () => act(s => beginNight(c, s)),
      advance: id => act(s => advance(c, s, id)),
      choose: (id, choiceId) => act(s => choose(c, s, id, choiceId)),
      present: id => act(s => present(c, s, id), '지금은 그 이야기를 꺼낼 수 없습니다.'),
      infiltrate: () => act(s => infiltrate(c, s), '그의 경계가 아직 높습니다.'),
      failInfiltration: () => act(s => failInfiltration(c, s)),
      endNight: () => act(s => endNight(c, s)),
      retrySave: () => { const p = get().progress; if (p) persist(p); },
    };
  });
}
