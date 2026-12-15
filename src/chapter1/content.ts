import raw from '../content/chapter1/chapter1.json' with { type: 'json' };
import { parseScenario, getDialogue, getNode } from '../domain/scenario.ts';
import type { Scenario } from '../domain/scenario.ts';
import { nonempty, record, safeId } from '../domain/validation.ts';

export interface NpcDef {
  id: string; name: string; role: string; color: string; accent: string; accusable: boolean; small?: boolean;
  /** Full-body town figure; without one the scene draws a paper silhouette. */
  sprite?: string;
  townSprite?: string;
  /** Transparent busts by expression; `neutral` is the default.
   * Speakers without one use the prologue's plain dialogue frame. */
  portraits?: Record<string, string>;
  townPortraits?: Record<string, string>;
  /** Shop items this person loves (`items` ids), and how they answer a loved or an ordinary gift. */
  likes: string[];
  gift: { liked: string; normal: string };
}
export interface ObjectDef { id: string; name: string; sprite?: string; height?: number; lift?: number;
  /** The general store counter: E opens the shop instead of a conversation. */
  shop?: true }
/** A word the apostle can pick out of day text, written `[[text]]` in a line. Stair answers are words. */
export interface WordDef { id: string; text: string }
export interface ItemDef { id: string; name: string; price: number; text: string }
export interface TownActivity {
  sprite: string; height: number; inset: number;
  effect?: 'music' | 'steam' | 'glow';
}
export interface Placement { id: string; x: number; activity?: TownActivity }
export interface LocationDef { background: string; id: string; name: string; style: string; width: number; exitX: number; blurb: string; hiddenUntilFlag?: string; map: { x: number; y: number }; slots: (Placement[] | null)[] }
export interface TalkLine { speaker: string; text: string; expression?: string }
export interface TalkChoice { id: string; text: string; affinity: number; reply: string }
export interface TalkDef {
  id: string; who: string; minAffinity: number; affinity: number; lines: TalkLine[];
  clue?: string; flag?: string; requiresClue?: string; requiresFlag?: string; fromDay?: number; untilDay?: number; choices?: TalkChoice[];
}
export interface ClueDef { id: string; name: string; text: string; present?: { reply: string; guardDelta: number } }
export interface Chapter1Rules {
  slots: string[]; guardStart: number; infiltrateAt: number; vaultAt: number; failGuard: number; attemptsPerNight: number; dailyChatAffinity: number; affinityMax: number;
  /** Coins from the church offering box each morning (capped), and the affinity a loved or an ordinary gift adds. */
  dailyCoins: number; coinMax: number; giftLiked: number; giftNormal: number;
}
export interface AccuseDef { confessor: string; requiresAll: string[]; requiresAny: string[]; correctGuard: number; wrongGuard: number; correct: string[]; wrong: string }
export type NodeMode = 'dialogue' | 'present' | 'end';
interface WordEdit { id: string; prefix: string; original: string; suffix: string; source: string; memory: string; word: string }
export interface FinaleLine { id: string; speaker: string; text: string }
export interface Ending { id: string; title: string; choice: string; image: string; requiresClue?: string; lines: FinaleLine[] }
export interface Mask {
  id: string; image: string; gift: string; item: string; note: string; lines: string[]; hidden?: boolean;
}
export const doorIds = ['stairs', 'recital', 'vault'] as const;
export type DoorId = typeof doorIds[number];
export interface Chapter1Content {
  memories: {
    fragments: {id: string; night: number; source: string; word: string; label?: string}[];
    doors: {id: DoorId; answer: string; before: string; after: string; echo: string}[];
  };
  gallery: {
    title: string; background: string; puppet: string; hand: string; intro: string[]; exit: string;
    mirror: { before: string; target: string; after: string; reply: string[] }; masks: Mask[];
  };
  finale: { title: string; background: string; lines: FinaleLine[]; endings: Ending[] };
  library: {
    title: string; entrance: string; next: string; background: string;
    vault: {
      title: string; background: string; book: string; opening: string; closing: string; prefix: string; narration: string[];
      slots: { id: string; original: string; suffix: string; word: string; replacementSuffix: string;
        source: string; x: number; memory: string }[];
    };
    recital: {
      title: string; background: string; praise: string[]; speed: number; interval: number;
      heading: string; quiet: string; edit: WordEdit;
      gallery: string; fragment: string; before: string; after: string; miss: string;
      roles: string[]; rewards: string[]; seal: string; echo: string; narration: string[];
    };
    /** 8-6 증명의 강의실: a wide hall walked left to right, see docs/CHAPTER1.md. All x are world px. */
    proof: {
      title: string; panels: string[]; judge: string; span: number; heading: string;
      speakers: Record<'judge' | 'theodor' | 'narrator', string>;
      sheet: { x: number; name: string; stamp: string; lines: { speaker: 'judge' | 'theodor'; text: string }[] };
      /** Board sources live only here. `echo` must be a passage of day text that holds the word. */
      board: { x: number; name: string; blank: string; faint: string; sources: { id: string; word: string; place: string; echo: string }[] };
      evidence: { id: string; x: number; name: string; place: string; label: string; text: string; fragment?: string }[];
      podium: {
        x: number; before: string; struck: string[]; after: string;
        confession: { slots: string[]; joins: string[] };
        swap: { from: string; to: string }; seal: string; hint: string;
      };
      gate: { x: number; name: string };
      safe: { from: number; to: number; name: string }[];
      attack: { unlock: number; min: number; max: number; warning: number; fall: number; width: number; height: number; push: number; stagger: number; word: string };
      nameless: string[];
      narration: Record<'enter' | 'memory' | 'attack' | 'testimonies' | 'nameless' | 'swap' | 'engrave', string[]>;
    };
    /** What each power says when used with nothing to act on (any library room, any time). */
    misfire: Record<'Q' | 'W' | 'F' | 'C', string>;
    stairs: {
      background: string; stamp: string; next: string; narration: string[];
      /** Each answer is a word (`words` id) found in day text; the book only offers words the apostle picked up. */
      steps: { id: string; question: string; word: string; riddle: string; memory: string }[];
      /** The last false answer at the top: `original` is struck (Q), `answer` laid in (W); both are night fragments. */
      claim: { before: string; original: string; answer: string; after: string; seal: string };
    };
    puppet: string; stamp: string; narration: string[];
  };
  room: { image: string; firstMorning: string; greeting: string; evening: string };
  contentVersion: string; title: string; characterId: string; confessorName: string; rules: Chapter1Rules;
  npcs: NpcDef[]; objects: ObjectDef[]; locations: LocationDef[]; talks: TalkDef[]; idle: Record<string, string[]>;
  words: WordDef[]; items: ItemDef[];
  clues: ClueDef[]; accuse: AccuseDef; nights: { day: number; startNodeId: string }[]; repeatNightStartNodeId: string;
  nightArt: {
    transcript: string; anonymous: string; prayer: string;
    apokrisis: string; question: string; answer: string;
    expressions: Record<string, string>; bookNodes: string[];
  };
  nodeModes: Record<string, NodeMode>; nodeClues: Record<string, string>; choiceGuard: Record<string, number>; scenario: Scenario;
}

function check(condition: unknown, where: string): asserts condition {
  if (!condition) throw new Error(`제1장 데이터 오류: ${where}`);
}
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const asset = (v: unknown) => typeof v === 'string' && /^\/assets\/[\w/.-]+\.(webp|png|svg)$/.test(v) && !v.includes('..');
const color = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const uniqueIds = (items: unknown[], where: string, seen = new Set<string>()) => {
  for (const item of items) { check(record(item) && safeId(item.id) && !seen.has(item.id), `${where} id`); seen.add(item.id as string); }
  return seen;
};

/** Validates the chapter 1 JSON at runtime; type assertions alone are never trusted. */
export function parseChapter1(input: unknown): Chapter1Content {
  check(record(input), 'root');
  check(nonempty(input.contentVersion) && nonempty(input.title) && safeId(input.characterId) && nonempty(input.confessorName), 'meta');
  const library = input.library;
  check(record(library) && asset(library.background) && asset(library.puppet)
    && [library.title, library.entrance, library.next, library.stamp].every(nonempty)
    && record(library.misfire) && ['Q', 'W', 'F', 'C'].every(k => nonempty((library.misfire as Record<string, unknown>)[k]))
    && Array.isArray(library.narration) && library.narration.length > 0
    && library.narration.every(nonempty), 'library');
  const vault = library.vault;
  check(record(vault) && asset(vault.background)
    && [vault.title, vault.book, vault.opening, vault.closing, vault.prefix].every(nonempty)
    && Array.isArray(vault.narration) && vault.narration.length > 0 && vault.narration.every(nonempty)
    && Array.isArray(vault.slots) && vault.slots.length === 2, 'library.vault');
  uniqueIds(vault.slots, 'library.vault.slots');
  check(vault.slots.every(s => [s.original, s.suffix, s.word, s.replacementSuffix, s.source, s.memory].every(nonempty)
    && s.word !== s.original && int(s.x, 180, 1150) && Math.abs(s.x - 640) > 180)
    && Math.abs(vault.slots[0].x - vault.slots[1].x) > 200
    && vault.slots[0].word !== vault.slots[1].word, 'library.vault.slots');
  const recital = library.recital;
  check(record(recital) && asset(recital.background) && asset(recital.gallery)
    && [recital.before, recital.after, recital.miss, recital.seal, recital.echo].every(nonempty)
    && safeId(recital.fragment)
    && [recital.roles, recital.rewards].every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(nonempty) && pair[0] !== pair[1]) && [recital.title, recital.heading, recital.quiet].every(nonempty)
    && Array.isArray(recital.narration) && recital.narration.length && recital.narration.every(nonempty)
    && Array.isArray(recital.praise) && recital.praise.length && recital.praise.every(nonempty)
    && int(recital.speed, 100, 400) && int(recital.interval, 1200, 5000), 'library.recital');
  const cue = recital.edit;
  check(record(cue) && safeId(cue.id) && nonempty(cue.original)
    && [cue.prefix, cue.suffix, cue.source, cue.memory, cue.word].every(nonempty)
    && cue.original !== cue.word, 'library.recital.edit');
  const stairs = library.stairs;
  check(record(stairs) && asset(stairs.background) && nonempty(stairs.stamp) && nonempty(stairs.next)
    && Array.isArray(stairs.narration) && stairs.narration.length > 0 && stairs.narration.every(nonempty)
    && Array.isArray(stairs.steps) && stairs.steps.length === 4, 'library.stairs');
  uniqueIds(stairs.steps, 'library.stairs');
  check(stairs.steps.every(step => [step.question, step.word, step.riddle, step.memory].every(nonempty))
    && new Set(stairs.steps.map(step => step.word)).size === 4, 'library.stairs.steps');
  const room = input.room;
  check(record(room) && asset(room.image) && nonempty(room.firstMorning) && nonempty(room.greeting) && nonempty(room.evening), 'room');
  const scenario = parseScenario(input.scenario);
  check(scenario.characters.some(c => c.id === input.characterId), 'characterId');
  check(record(input.scenario) && input.scenario.contentVersion === input.contentVersion, 'scenario.contentVersion');
  const r = input.rules;
  check(record(r) && Array.isArray(r.slots) && r.slots.length >= 1 && r.slots.every(nonempty) && int(r.guardStart, 0, 100) && int(r.infiltrateAt, 0, 100)
    && int(r.failGuard, 0, 100) && int(r.attemptsPerNight, 1, 10) && int(r.dailyChatAffinity, 0, 100) && int(r.affinityMax, 1, 1000) && r.guardStart > r.infiltrateAt, 'rules');
  check(int(r.vaultAt, 0, r.infiltrateAt), 'rules.vaultAt');
  check(int(r.dailyCoins, 0, 100) && int(r.coinMax, r.dailyCoins as number, 999) && int(r.giftLiked, 0, 100) && int(r.giftNormal, 0, r.giftLiked as number), 'rules.coins/gifts');
  const memories = input.memories;
  check(record(memories) && Array.isArray(memories.fragments) && Array.isArray(memories.doors), 'memories');
  uniqueIds(memories.fragments, 'fragments');
  const nights = new Map<string, number>();
  for (const f of memories.fragments) {
    check(record(f) && safeId(f.id) && nonempty(f.source) && nonempty(f.word) && int(f.night,1,3)
      && (f.label === undefined || nonempty(f.label)), 'fragment');
    const node = getNode(scenario, f.source);
    check('speaker' in node && node.speaker === input.characterId && node.text.includes(f.word)
      && f.source.startsWith(`n${f.night}_`), 'fragment.source');
    nights.set(f.id, f.night);
  }
  const missing = memories.fragments.find(f => f.id === recital.fragment);
  check(missing && missing.night === 2 && getDialogue(scenario, missing.source).text.includes(
    recital.before + ' ' + missing.word + recital.after), 'library.recital.fragment');
  check(memories.doors.length === doorIds.length && memories.doors.every((d,i) => record(d)
    && d.id === doorIds[i] && safeId(d.answer) && nights.get(d.answer) === i+1
    && [d.before,d.after,d.echo].every(nonempty)), 'memories.doors');
  const slotCount = r.slots.length;

  check(Array.isArray(input.npcs) && input.npcs.length > 0 && Array.isArray(input.objects), 'npcs/objects');
  const npcIds = uniqueIds(input.npcs, 'npc');
  for (const n of input.npcs) check(record(n) && nonempty(n.name) && nonempty(n.role) && color(n.color) && color(n.accent) && typeof n.accusable === 'boolean', `npc ${String((n as Record<string, unknown>).id)}`);
  const entityIds = uniqueIds(input.objects, 'object', new Set(npcIds));
  for (const o of input.objects as Record<string, unknown>[]) check(o.shop === undefined || o.shop === true, `object ${String(o.id)}.shop`);
  for (const n of input.npcs as Record<string, unknown>[]) {
    check(n.sprite === undefined || asset(n.sprite), `npc ${String(n.id)}.sprite`);
    check(Array.isArray(n.likes) && n.likes.length > 0 && n.likes.every(x => typeof x === 'string') && record(n.gift)
      && nonempty(n.gift.liked) && nonempty(n.gift.normal), `npc ${String(n.id)}.likes/gift`);
    check(n.townSprite === undefined || asset(n.townSprite), `npc ${String(n.id)}.townSprite`);
    check(n.portraits === undefined || (record(n.portraits) && asset(n.portraits.neutral) && Object.values(n.portraits).every(asset)), `npc ${String(n.id)}.portraits`);
    if (n.portraits) {
      const town = n.townPortraits;
      check(record(town) && Object.keys(n.portraits).every(key => asset(town[key]))
        && Object.values(town).every(asset), `npc ${String(n.id)}.townPortraits`);
    }
  }
  for (const o of input.objects) {
    check(record(o) && nonempty(o.name), 'object name');
    check(o.sprite === undefined || (asset(o.sprite) && int(o.height, 40, 700) && int(o.lift, 0, 500)), `object ${String(o.id)}.sprite`);
  }
  for (const reserved of ['narrator', 'player', String(input.characterId)]) check(!entityIds.has(reserved), `예약된 ID: ${reserved}`);

  check(Array.isArray(input.clues) && input.clues.length > 0, 'clues');
  const clueIds = uniqueIds(input.clues, 'clue');
  const finale = input.finale;
  check(record(finale) && nonempty(finale.title) && asset(finale.background)
    && Array.isArray(finale.endings) && finale.endings.length > 0, 'finale');
  const ids = uniqueIds(finale.endings, 'finale.endings');
  const gallery = input.gallery;
  const script = (lines: unknown) => Array.isArray(lines) && lines.length > 0 && lines.every(nonempty);
  check(record(gallery) && nonempty(gallery.title) && nonempty(gallery.exit) && script(gallery.intro)
    && [gallery.background, gallery.puppet, gallery.hand].every(asset) && record(gallery.mirror)
    && [gallery.mirror.before, gallery.mirror.target, gallery.mirror.after].every(nonempty)
    && script(gallery.mirror.reply) && Array.isArray(gallery.masks)
    && gallery.masks.length === ids.size && ids.size === 4, 'gallery');
  uniqueIds(gallery.masks, 'gallery.masks');
  for (const mask of gallery.masks) {
    check(ids.has(mask.id) && ['faith','longing','seeker','companion'].includes(String(mask.id)) && asset(mask.image) && asset(mask.gift) && nonempty(mask.item) && nonempty(mask.note)
      && script(mask.lines) && (mask.id === 'companion' ? mask.hidden === true : mask.hidden === undefined), 'gallery.mask');
  }
  const checkLines = (lines: unknown) => {
    check(Array.isArray(lines) && lines.length > 0, 'finale.lines');
    uniqueIds(lines, 'finale.lines', ids);
    check(lines.every(l => nonempty(l.text) && (l.speaker === 'narrator' || l.speaker === input.characterId)), 'finale.line');
  };
  checkLines(finale.lines);
  for (const ending of finale.endings) {
    check(nonempty(ending.title) && nonempty(ending.choice) && asset(ending.image)
      && (ending.requiresClue === undefined || clueIds.has(ending.requiresClue)), 'finale.ending');
    checkLines(ending.lines);
  }
  check(finale.endings.some(e => !e.requiresClue), 'finale.default');
  for (const c of input.clues) {
    check(record(c) && nonempty(c.name) && nonempty(c.text), `clue ${String((c as Record<string, unknown>).id)}`);
    if (c.present !== undefined) check(record(c.present) && nonempty(c.present.reply) && int(c.present.guardDelta, -100, 100), `clue ${c.id}.present`);
  }

  check(Array.isArray(input.words) && input.words.length > 0 && Array.isArray(input.items) && input.items.length > 0, 'words/items');
  const wordIds = uniqueIds(input.words, 'word'), itemIds = uniqueIds(input.items, 'item');
  check(input.words.every(w => record(w) && nonempty(w.text) && !/[[\]]/.test(w.text as string))
    && new Set(input.words.map(w => w.text)).size === input.words.length, 'words');
  for (const it of input.items) check(record(it) && nonempty(it.name) && nonempty(it.text) && int(it.price, 1, r.coinMax as number), `item ${String((it as Record<string, unknown>).id)}`);
  for (const step of (input.library as Chapter1Content['library']).stairs.steps) check(wordIds.has(step.word), `library.stairs.${step.id}.word`);
  const claim = (input.library as Chapter1Content['library']).stairs.claim, fragmentIds = new Set((input.memories as Chapter1Content['memories']).fragments.map(f => f.id));
  check(record(claim) && [claim.before, claim.after, claim.seal].every(nonempty) && fragmentIds.has(claim.original) && fragmentIds.has(claim.answer)
    && claim.original !== claim.answer, 'library.stairs.claim');

  check(Array.isArray(input.locations) && input.locations.length > 0, 'locations');
  const flags = new Set<string>();
  uniqueIds(input.locations, 'location');
  const placed = new Set<string>();
  for (const l of input.locations) {
    check(record(l) && asset(l.background) && nonempty(l.name) && nonempty(l.style) && nonempty(l.blurb) && int(l.width, 600, 6000) && int(l.exitX, 70, (l.width as number) - 70), `location ${String((l as Record<string, unknown>).id)}`);
    check(l.hiddenUntilFlag === undefined || safeId(l.hiddenUntilFlag), `location ${l.id}.hiddenUntilFlag`);
    check(record(l.map) && int(l.map.x, 5, 95) && int(l.map.y, 5, 95), `location ${l.id}.map`);
    check(Array.isArray(l.slots) && l.slots.length === slotCount && l.slots.some(s => s !== null), `location ${l.id}.slots`);
    for (const slot of l.slots) {
      if (slot === null) continue;
      check(Array.isArray(slot), `location ${l.id} slot`);
      const here = new Set<string>();
      for (const p of slot) {
        check(record(p) && entityIds.has(String(p.id)) && !here.has(String(p.id)) && int(p.x, 200, (l.width as number) - 100), `location ${l.id} placement`);
        if (p.activity !== undefined) {
          const a = p.activity;
          check(npcIds.has(String(p.id)) && record(a) && asset(a.sprite)
            && int(a.height, 80, 250) && int(a.inset, 0, 50)
            && (a.effect === undefined || a.effect === 'music' || a.effect === 'steam' || a.effect === 'glow'),
          `location ${l.id} activity ${p.id}`);
        }
        here.add(String(p.id)); placed.add(String(p.id));
      }
    }
  }

  check(Array.isArray(input.talks), 'talks');
  uniqueIds(input.talks, 'talk');
  const awarded = new Set<string>();
  for (const t of input.talks) {
    check(record(t) && entityIds.has(String(t.who)) && int(t.minAffinity, 0, r.affinityMax as number) && int(t.affinity, 0, 100), `talk ${String((t as Record<string, unknown>).id)}`);
    check(Array.isArray(t.lines) && t.lines.length > 0 && t.lines.every(x => record(x) && nonempty(x.text) && (['narrator', 'player'].includes(String(x.speaker)) || npcIds.has(String(x.speaker)))), `talk ${t.id}.lines`);
    // An expression must exist as a portrait of the person who speaks the line.
    for (const x of t.lines as Record<string, unknown>[]) if (x.expression !== undefined) {
      const speaker = (input.npcs as NpcDef[]).find(n => n.id === x.speaker);
      check(typeof x.expression === 'string' && !!speaker?.portraits?.[x.expression], `talk ${t.id}: 표정 ${String(x.expression)}`);
    }
    for (const key of ['clue', 'requiresClue'] as const) if (t[key] !== undefined) check(clueIds.has(String(t[key])), `talk ${t.id}.${key}`);
    if (t.flag !== undefined) { check(safeId(t.flag), `talk ${t.id}.flag`); flags.add(t.flag); }
    if (t.requiresFlag !== undefined) check(safeId(t.requiresFlag), `talk ${t.id}.requiresFlag`);
    if (t.fromDay !== undefined) check(int(t.fromDay, 1, 999), `talk ${t.id}.fromDay`);
    if (t.untilDay !== undefined) check(int(t.untilDay, 1, 999) && (t.fromDay === undefined || (t.fromDay as number) <= t.untilDay), `talk ${t.id}.untilDay`);
    if (t.choices !== undefined) {
      check(Array.isArray(t.choices) && t.choices.length >= 2, `talk ${t.id}.choices`);
      uniqueIds(t.choices, `talk ${t.id} choice`);
      for (const c of t.choices) check(record(c) && nonempty(c.text) && nonempty(c.reply) && int(c.affinity, -100, 100), `talk ${t.id} choice`);
    }
    if (typeof t.clue === 'string') { check(!awarded.has(t.clue), `clue ${t.clue} 중복 획득`); awarded.add(t.clue); }
    check(placed.has(String(t.who)), `talk ${t.id}: 어디에도 등장하지 않는 대상`);
  }
  check(record(input.idle), 'idle');
  for (const id of entityIds) check(Array.isArray(input.idle[id]) && input.idle[id].length > 0 && input.idle[id].every(nonempty), `idle.${id}`);
  // Collectible words are written [[text]]; every marker must name a known word, and every stair answer must be findable.
  const texts = new Map((input.words as WordDef[]).map(w => [w.text, w.id])), found = new Set<string>();
  const markedIn = (text: string, where: string) => {
    check(!/\[\[(?![^\]]+\]\])/.test(text), `${where}: 닫히지 않은 단어 표시`);
    for (const m of text.matchAll(/\[\[([^\]]+)\]\]/g)) { check(texts.has(m[1]), `${where}: 모르는 단어 ${m[1]}`); found.add(texts.get(m[1])!); }
  };
  for (const t of input.talks as TalkDef[]) for (const x of t.lines) markedIn(x.text, `talk ${t.id}`);
  for (const [id, lines] of Object.entries(input.idle as Record<string, string[]>)) for (const x of lines) markedIn(x, `idle.${id}`);
  for (const step of (input.library as Chapter1Content['library']).stairs.steps) check(found.has(step.word), `library.stairs.${step.id}: 낮에 찾을 수 없는 단어`);
  for (const n of input.npcs as NpcDef[]) check(n.likes.every(x => itemIds.has(x)), `npc ${n.id}.likes`);
  check((input.objects as ObjectDef[]).some(o => o.shop && placed.has(o.id)), 'shop counter');
  for (const l of input.locations as LocationDef[]) if (l.hiddenUntilFlag) check(flags.has(l.hiddenUntilFlag), `location ${l.id}: 열리는 경로 없음`);

  const nodeIds = new Set(scenario.nodes.map(n => n.id));
  check(record(input.nodeClues), 'nodeClues');
  for (const [id, clue] of Object.entries(input.nodeClues)) {
    check(nodeIds.has(id) && clueIds.has(String(clue)) && !awarded.has(String(clue)), `nodeClues.${id}`);
    awarded.add(String(clue));
  }
  for (const id of clueIds) check(awarded.has(id), `clue ${id} 획득 경로 없음`);

  const a = input.accuse;
  check(record(a) && npcIds.has(String(a.confessor)) && Array.isArray(a.requiresAll) && Array.isArray(a.requiresAny)
    && [...a.requiresAll, ...a.requiresAny].every(x => clueIds.has(String(x))) && int(a.correctGuard, -100, 100) && int(a.wrongGuard, 0, 100)
    && Array.isArray(a.correct) && a.correct.length > 0 && a.correct.every(nonempty) && nonempty(a.wrong), 'accuse');
  check((input.npcs as NpcDef[]).find(n => n.id === a.confessor)!.accusable && (input.npcs as NpcDef[]).filter(n => n.accusable).length >= 2, 'accuse candidates');

  const art = input.nightArt;
  check(record(art) && nonempty(art.transcript) && ['anonymous','prayer','apokrisis','question','answer'].every(k => asset(art[k])), 'nightArt');
  check(Array.isArray(art.bookNodes) && art.bookNodes.every(id => nodeIds.has(id)), 'nightArt.bookNodes');
  const frames = (input.npcs as NpcDef[]).find(n => n.id === a.confessor)?.portraits;
  check(record(art.expressions) && frames, 'nightArt.expressions');
  for (const [id, expression] of Object.entries(art.expressions)) {
    const n = scenario.nodes.find(node => node.id === id);
    check(n && n.type !== 'branch' && n.speaker === input.characterId &&
      typeof expression === 'string' && Object.hasOwn(frames, expression), `nightArt.expressions.${id}`);
  }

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
  for (const [i, night] of input.nights.entries()) check(record(night) && night.day === i + 1 && nodeIds.has(String(night.startNodeId)), `nights[${i}]`);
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
  validateProof((input.library as Chapter1Content["library"]).proof, input as unknown as Chapter1Content);
  return { ...(input as unknown as Chapter1Content), scenario };
}

export const chapter1 = parseChapter1(raw);

/** 8-6. Runs after words, talks, idle lines and fragments are known good. */
function validateProof(proof: unknown, c: Chapter1Content) {
  const where = 'library.proof';
  check(record(proof) && nonempty(proof.title) && asset(proof.judge)
    && Array.isArray(proof.panels) && proof.panels.length === 3 && proof.panels.every(asset) && nonempty(proof.heading)
    && int(proof.span, 3200, 3840), where);
  const p = proof as unknown as Chapter1Content['library']['proof'];
  const xs: number[] = [];
  const spot = (x: unknown, at: string) => { check(int(x, 200, p.span - 120), `${where}.${at}.x`); xs.push(x); };
  check(record(p.speakers) && ['judge', 'theodor', 'narrator'].every(k => nonempty(p.speakers[k as 'judge'])), `${where}.speakers`);
  check(record(p.sheet) && nonempty(p.sheet.name) && nonempty(p.sheet.stamp) && Array.isArray(p.sheet.lines) && p.sheet.lines.length > 0
    && p.sheet.lines.every(l => record(l) && (l.speaker === 'judge' || l.speaker === 'theodor') && nonempty(l.text)), `${where}.sheet`);
  spot(p.sheet.x, 'sheet');
  const board = p.board;
  check(record(board) && [board.name, board.blank, board.faint].every(nonempty) && Array.isArray(board.sources), `${where}.board`);
  spot(board.x, 'board');
  uniqueIds(board.sources, `${where}.board.sources`);
  const stepWords = c.library.stairs.steps.map(s => s.word);
  const dayText = [...c.talks.flatMap(t => t.lines.map(l => l.text)), ...Object.values(c.idle).flat()];
  check(board.sources.length === stepWords.length && board.sources.every(src => nonempty(src.place) && nonempty(src.echo)
    && stepWords.includes(src.word) && src.echo.includes(`[[${c.words.find(w => w.id === src.word)!.text}]]`)
    && dayText.some(t => t.includes(src.echo))) && new Set(board.sources.map(src => src.word)).size === stepWords.length, `${where}.board.sources`);
  check(board.sources.some((src, i) => src.word !== stepWords[i]), `${where}.board.sources 순서`);
  const fragments = new Set(c.memories.fragments.map(f => f.id));
  check(Array.isArray(p.evidence) && p.evidence.length === 3, `${where}.evidence`);
  uniqueIds(p.evidence, `${where}.evidence`);
  for (const e of p.evidence) {
    check([e.name, e.place, e.label, e.text].every(nonempty) && (e.fragment === undefined || fragments.has(e.fragment)), `${where}.evidence.${e.id}`);
    spot(e.x, `evidence.${e.id}`);
  }
  const podium = p.podium;
  check(record(podium) && nonempty(podium.before) && typeof podium.after === 'string' && Array.isArray(podium.struck) && podium.struck.length === 2
    && podium.struck.every(nonempty) && record(podium.confession) && Array.isArray(podium.confession.slots)
    && podium.confession.slots.length > 0 && podium.confession.slots.every(id => fragments.has(id))
    && Array.isArray(podium.confession.joins) && podium.confession.joins.length === podium.confession.slots.length + 1
    && podium.confession.joins.every(j => typeof j === 'string') && record(podium.swap) && nonempty(podium.swap.from) && /^\S+ \S+ \S/.test(podium.swap.from)
    && nonempty(podium.swap.to) && podium.swap.from !== podium.swap.to && nonempty(podium.seal) && nonempty(podium.hint), `${where}.podium`);
  spot(podium.x, 'podium');
  check(record(p.gate) && nonempty(p.gate.name) && int(p.gate.x, 200, p.span - 60), `${where}.gate`);
  xs.push(p.gate.x);
  // The hall is walked in the order the data lists it, and no two prompts overlap.
  check(xs.every((x, i) => i === 0 || x - xs[i - 1] >= 240), `${where} 배치 순서`);
  check(Array.isArray(p.safe) && p.safe.length > 0 && p.safe.every(z => record(z) && nonempty(z.name) && int(z.from, 0, p.span)
    && int(z.to, 0, p.span) && z.to - z.from >= 120) && p.safe[0].from === 0 && p.safe.some(z => z.from <= podium.x && podium.x <= z.to), `${where}.safe`);
  const a = p.attack;
  check(record(a) && int(a.unlock, 1, 3) && int(a.min, 2000, 10000) && int(a.max, a.min, 12000) && int(a.warning, 600, 3000)
    && int(a.fall, 100, 1500) && int(a.width, 60, 300) && int(a.height, 20, 200) && int(a.push, 60, 600) && int(a.stagger, 60, 800)
    && nonempty(a.word), `${where}.attack`);
  check(Array.isArray(p.nameless) && p.nameless.length > 0 && p.nameless.every(nonempty), `${where}.nameless`);
  check(record(p.narration) && ['enter', 'memory', 'attack', 'testimonies', 'nameless', 'swap', 'engrave']
    .every(k => { const lines = p.narration[k as 'enter']; return Array.isArray(lines) && lines.length > 0 && lines.every(nonempty); }), `${where}.narration`);
}
