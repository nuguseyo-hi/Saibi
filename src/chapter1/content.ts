import raw from '../content/chapter1/chapter1.json' with { type: 'json' };
import { parseScenario, getNode } from '../domain/scenario.ts';
import type { Scenario } from '../domain/scenario.ts';
import { nonempty, record, safeId } from '../domain/validation.ts';

export interface ClueDef { id: string; name: string; text: string; present: { reply: string; guardDelta: number } }
export interface FindingDef { id: string; fromDay: number; clueId: string | null; text: string }
export interface LocationDef { id: string; name: string; findings: FindingDef[] }
export interface Chapter1Rules { actionsPerDay: number; guardStart: number; infiltrateAt: number; failGuard: number; attemptsPerNight: number }
export type NodeMode = 'dialogue' | 'present' | 'end';
export interface Chapter1Content {
  contentVersion: string; title: string; characterId: string; rules: Chapter1Rules;
  clues: ClueDef[]; locations: LocationDef[]; nights: { day: number; startNodeId: string }[]; repeatNightStartNodeId: string;
  nodeModes: Record<string, NodeMode>; choiceGuard: Record<string, number>; scenario: Scenario;
}

function check(condition: unknown, where: string): asserts condition {
  if (!condition) throw new Error(`제1장 데이터 오류: ${where}`);
}
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

/** Validates the chapter 1 JSON at runtime; type assertions alone are never trusted. */
export function parseChapter1(input: unknown): Chapter1Content {
  check(record(input), 'root');
  check(nonempty(input.contentVersion) && nonempty(input.title) && safeId(input.characterId), 'meta');
  const scenario = parseScenario(input.scenario);
  check(scenario.characters.some(c => c.id === input.characterId), 'characterId');
  const r = input.rules;
  check(record(r) && int(r.actionsPerDay, 1, 10) && int(r.guardStart, 0, 100) && int(r.infiltrateAt, 0, 100)
    && int(r.failGuard, 0, 100) && int(r.attemptsPerNight, 1, 10) && r.guardStart > r.infiltrateAt, 'rules');

  check(Array.isArray(input.clues) && input.clues.length > 0, 'clues');
  const clueIds = new Set<string>();
  for (const c of input.clues) {
    check(record(c) && safeId(c.id) && !clueIds.has(c.id) && nonempty(c.name) && nonempty(c.text), 'clue');
    check(record(c.present) && nonempty(c.present.reply) && int(c.present.guardDelta, -100, 100), `clue ${c.id}.present`);
    clueIds.add(c.id);
  }

  check(Array.isArray(input.locations) && input.locations.length > 0, 'locations');
  const locationIds = new Set<string>(), findingIds = new Set<string>(), awarded = new Set<string>();
  for (const l of input.locations) {
    check(record(l) && safeId(l.id) && !locationIds.has(l.id) && nonempty(l.name) && Array.isArray(l.findings) && l.findings.length > 0, 'location');
    locationIds.add(l.id);
    for (const f of l.findings) {
      check(record(f) && safeId(f.id) && !findingIds.has(f.id) && int(f.fromDay, 1, 999) && nonempty(f.text), `finding in ${l.id}`);
      check(f.clueId === null || (typeof f.clueId === 'string' && clueIds.has(f.clueId) && !awarded.has(f.clueId)), `finding ${f.id}.clueId`);
      if (typeof f.clueId === 'string') awarded.add(f.clueId);
      findingIds.add(f.id);
    }
  }
  for (const id of clueIds) check(awarded.has(id), `clue ${id} 획득 경로 없음`);

  const nodeIds = new Set(scenario.nodes.map(n => n.id));
  check(record(input.nodeModes), 'nodeModes');
  for (const [id, mode] of Object.entries(input.nodeModes)) {
    check(nodeIds.has(id) && ['dialogue', 'present', 'end'].includes(String(mode)), `nodeModes.${id}`);
    const n = getNode(scenario, id);
    check(n.type !== 'branch', `nodeModes.${id}: 분기 노드`);
    if (mode === 'present') check(!!n.next, `nodeModes.${id}: present는 next 필요`);
    if (mode === 'end') check(!!n.ending, `nodeModes.${id}: end는 ending 필요`);
  }
  // A night may only stop at an explicit end node; any other ending would strand the day cycle.
  for (const n of scenario.nodes) if (n.type !== 'branch' && n.ending) check(input.nodeModes[n.id] === 'end', `node ${n.id}: ending은 end 모드 필요`);

  check(record(input.choiceGuard), 'choiceGuard');
  for (const [key, delta] of Object.entries(input.choiceGuard)) {
    const [nodeId, choiceId] = key.split(':');
    const n = nodeIds.has(nodeId) ? getNode(scenario, nodeId) : null;
    check(n && n.type !== 'branch' && n.choices?.some(c => c.id === choiceId) && int(delta, -100, 100), `choiceGuard.${key}`);
  }

  check(Array.isArray(input.nights) && input.nights.length > 0, 'nights');
  const days = new Set<number>();
  for (const [i, night] of input.nights.entries()) {
    check(record(night) && night.day === i + 1 && !days.has(night.day) && nodeIds.has(String(night.startNodeId)), `nights[${i}]`);
    days.add(night.day);
  }
  check(nodeIds.has(String(input.repeatNightStartNodeId)), 'repeatNightStartNodeId');
  // Each night must always finish at an end node: no dialogue loops, no branch nodes.
  const walk = (id: string, path: Set<string>): void => {
    check(!path.has(id), `밤 대화 순환: ${id}`);
    const n = getNode(scenario, id);
    check(n.type !== 'branch', `밤 대화의 분기 노드 미지원: ${id}`);
    const next = new Set(path).add(id);
    for (const to of [n.next, ...(n.choices ?? []).map(x => x.next)]) if (to) walk(to, next);
  };
  for (const start of [...input.nights.map(n => String(n.startNodeId)), String(input.repeatNightStartNodeId)]) walk(start, new Set());
  check(input.scenario && record(input.scenario) && input.scenario.contentVersion === input.contentVersion, 'scenario.contentVersion');
  return { ...(input as unknown as Chapter1Content), scenario };
}

export const chapter1 = parseChapter1(raw);
