/**
 * CONTENT02 side stories (DS08-2): twelve two-stage personal quests and twenty-four pair
 * events (twelve relationship arcs), read unchanged from crew.content02.json.
 *
 * Stories are optional downtime at a safe stop. They are not encounters: they cost no jump,
 * give no encounter XP or upkeep, and never interrupt combat or the node's own event.
 * Choices use the same requirement and effect adapter as the CONTENT01 encounters, plus the
 * two CONTENT02 extensions (`crewDelta` with `target: crewId`, and `trustDelta`).
 */
import c02 from '../../content/dead-signal/crew.content02.json' with { type: 'json' };
import type { Effect, Requirement } from './encounters';
import { effect, guards, requirement } from './packEncounters';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

export interface StoryChoice {
  id: string;
  label: string;
  preview: string;
  confirm: boolean;
  requires: Requirement[];
  effects: Effect[];
  result: string;
  /** Next scene, or null when this choice ends the story. */
  next: string | null;
}

export interface StoryScene {
  id: string;
  text: string;
  choices: StoryChoice[];
}

export interface StoryDef {
  id: string;
  kind: 'quest' | 'pair';
  title: string;
  /** The quest's protagonist, or the pair (sorted). */
  crewIds: string[];
  start: string;
  scenes: Record<string, StoryScene>;
  /** Quest eligibility (CONTENT02 rule 6). */
  minLevel?: number;
  minMorale?: number;
  earliestSector?: string;
  minNodesSinceJoin?: number;
  /** Pair eligibility (rule 7). */
  minNodesTogether?: number;
  prerequisite?: string;
  minNodesSincePrerequisite?: number;
}

function choices(raw: Raw[], sceneIds: Set<string>, where: string): StoryChoice[] {
  return raw.map((c) => {
    const w = `${where}.${c.id}`;
    const o = c.outcomes?.fixed;
    if (!o) throw new Error(`${w}: stories have fixed outcomes only`);
    const effects = (o.effects ?? []).map((e: Raw) => effect(e, w));
    const next = o.next?.type === 'scene' ? o.next.sceneId : null;
    if (next && !sceneIds.has(next)) throw new Error(`${w}: unknown scene ${next}`);
    if (o.next && !['scene', 'resolve'].includes(o.next.type)) throw new Error(`${w}: unknown next ${o.next.type}`);
    return {
      id: c.id,
      label: c.label,
      preview: c.preview ?? '',
      confirm: !!c.confirm,
      requires: guards((c.requirements ?? []).map((r: Raw) => requirement(r, w)), [effects]),
      effects,
      result: o.text ?? '',
      next,
    };
  });
}

function build(): Record<string, StoryDef> {
  const out: Record<string, StoryDef> = {};
  for (const q of (c02 as Raw).personalQuests) {
    const ids = new Set<string>(q.scenes.map((s: Raw) => s.id));
    const scenes: Record<string, StoryScene> = {};
    for (const s of q.scenes) scenes[s.id] = { id: s.id, text: s.text, choices: choices(s.choices, ids, `${q.id}.${s.id}`) };
    const e = q.eligibility;
    out[q.id] = {
      id: q.id,
      kind: 'quest',
      title: q.title,
      crewIds: [q.crewId],
      start: q.startSceneId,
      scenes,
      minLevel: e.minLevel,
      minMorale: e.minMorale,
      earliestSector: e.earliestSector,
      minNodesSinceJoin: e.minCompletedNodesSinceRecruit,
    };
  }
  for (const p of (c02 as Raw).relationshipEvents) {
    const e = p.eligibility;
    out[p.id] = {
      id: p.id,
      kind: 'pair',
      title: p.title,
      crewIds: [...p.crewIds].sort(),
      start: 'start',
      scenes: { start: { id: 'start', text: p.text, choices: choices(p.choices, new Set(), p.id) } },
      minNodesTogether: e.minCompletedNodesTogether,
      prerequisite: e.requiresCompletedEvent,
      minNodesSincePrerequisite: e.minCompletedNodesSincePrerequisite,
    };
  }
  return out;
}

export const STORIES: Record<string, StoryDef> = build();
export const STORY_ORDER: string[] = Object.keys(STORIES);

/** Canonical key for a pair: sorted crew ids. */
export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('__');
}

/** Words for a trust value (CONTENT02: negative trust changes text, never controls). */
export const TRUST_WORDS: Record<number, string> = { [-2]: 'strained', [-1]: 'wary', 0: 'neutral', 1: 'trusting', 2: 'close' };

/** CONTENT02 debrief lines per crew member. */
export const DEBRIEF: Record<string, { survivedQuestCompleted: string; survivedQuestIncomplete: string; died: string }> = Object.fromEntries(
  (c02 as Raw).crew.map((c: Raw) => [c.id, c.debrief]),
);
export const QUEST_OF: Record<string, string> = Object.fromEntries((c02 as Raw).crew.map((c: Raw) => [c.id, c.questId]));
