/**
 * CONTENT02 side stories (DS08-2): personal quests and pair events as optional downtime.
 *
 * - Only at a safe stop: the bridge, no fight, no fire or breach, run not over.
 * - Never an encounter: no jump, no encounter XP, no upkeep.
 * - Quests: protagonist conscious, level 2+, morale 1+, campaign sector 2 or 3, and at least
 *   2 stops since they joined. Pairs: both conscious, enough stops together, and a follow-up
 *   needs its first event completed (not declined) 2+ stops earlier.
 * - "Later" changes nothing (no action). Decline is permanent and has no effects.
 * - A story in progress for someone who dies closes as interrupted (core.killCrew).
 */
import { MILESTONE, MILESTONE_OF_QUEST } from '../content/narrativeCrew';
import { say, lineText } from './narrative';
import { CAMPAIGN } from '../content/campaign';
import { CREW_DEFS } from '../content/crew';
import { STORIES, STORY_ORDER, pairKey } from '../content/stories';
import { allHazards, log } from './core';
import { applyEffect, requirementProblem } from './encounter';
import type { Rng } from './rng';
import type { GameEvent, GameState } from './types';

/** Stops reached so far; at a safe stop the current one is resolved. */
export function stopsDone(s: GameState): number {
  return s.visited.length;
}

export function joinedAt(s: GameState, crewId: string): number {
  return s.joinedAt[crewId] ?? 0;
}

export function trustOf(s: GameState, a: string, b: string): number {
  return s.trust[pairKey(a, b)] ?? 0;
}

export function safeStopProblem(s: GameState): string | null {
  if (s.result || s.phase === 'ended') return 'The expedition is over.';
  if (s.phase !== 'bridge' || s.combat) return 'Side stories wait for a quiet moment on the bridge.';
  if (allHazards(s).length) return 'Deal with the fire or breach first: side stories wait for a safe stop.';
  return null;
}

const name = (id: string) => CREW_DEFS[id]?.name ?? id;

/** Why a story cannot be played now, or null. Never reveals a story's text. */
export function storyProblem(s: GameState, id: string): string | null {
  const def = STORIES[id];
  if (!def) return 'Unknown story.';
  const p = s.stories[id];
  if (p?.status === 'completed') return 'Already finished.';
  if (p?.status === 'declined') return 'You declined this story.';
  if (p?.status === 'interrupted') return 'This story ended when a crew member was lost.';
  for (const cid of def.crewIds) {
    const c = s.crew.find((x) => x.id === cid);
    if (!c) return `${name(cid)} is not aboard.`;
    if (c.status === 'dead') return `${c.name} has been lost.`;
    if (c.status !== 'ok') return `${c.name} is incapacitated.`;
  }
  const safe = safeStopProblem(s);
  if (safe) return safe;
  if (p?.status === 'active') return null; // resuming: the starting conditions were already met
  const done = stopsDone(s);
  if (def.kind === 'quest') {
    const c = s.crew.find((x) => x.id === def.crewIds[0])!;
    if (!s.campaign) return 'Personal stories happen in the full campaign.';
    const earliest = def.earliestSector ? CAMPAIGN[def.earliestSector]?.index ?? 0 : 0;
    if ((CAMPAIGN[s.sectorId]?.index ?? 0) < earliest) return 'Personal stories begin in the second sector.';
    if (c.level < (def.minLevel ?? 1)) return `${c.name} needs to reach level ${def.minLevel}.`;
    if (c.morale < (def.minMorale ?? 0)) return `${c.name}'s morale is too low.`;
    const since = done - joinedAt(s, c.id);
    if (since < (def.minNodesSinceJoin ?? 0)) return `${c.name} needs ${def.minNodesSinceJoin! - since} more stop(s) aboard.`;
    return null;
  }
  const together = done - Math.max(...def.crewIds.map((cid) => joinedAt(s, cid)));
  if (together < (def.minNodesTogether ?? 0)) return `They need ${def.minNodesTogether! - together} more stop(s) together.`;
  if (def.prerequisite) {
    const pre = s.stories[def.prerequisite];
    if (pre?.status !== 'completed') return `Follows "${STORIES[def.prerequisite].title}".`;
    const since = done - (pre.doneAt ?? done);
    if (since < (def.minNodesSincePrerequisite ?? 0)) return `Needs ${def.minNodesSincePrerequisite! - since} more stop(s) since "${STORIES[def.prerequisite].title}".`;
  }
  return null;
}

/** Stories that can be played now, in CONTENT02 order (quests first, then pairs). */
export function availableStories(s: GameState): string[] {
  return STORY_ORDER.filter((id) => !storyProblem(s, id));
}

export function currentScene(s: GameState, id: string) {
  const def = STORIES[id];
  return def.scenes[s.stories[id]?.status === 'active' ? s.stories[id].sceneId : def.start];
}

export function storyChoiceProblem(s: GameState, id: string, choiceId: string): string | null {
  const p = storyProblem(s, id);
  if (p) return p;
  const ch = currentScene(s, id).choices.find((c) => c.id === choiceId);
  if (!ch) return 'No such choice.';
  for (const r of ch.requires) {
    const rp = requirementProblem(s, r);
    if (rp) return rp;
  }
  return null;
}

export function chooseStory(s: GameState, events: GameEvent[], id: string, choiceId: string, rng: Rng): string | null {
  const problem = storyChoiceProblem(s, id, choiceId);
  if (problem) return problem;
  const def = STORIES[id];
  const scene = currentScene(s, id);
  const ch = scene.choices.find((c) => c.id === choiceId)!;
  const out: string[] = [];
  for (const e of ch.effects) applyEffect(s, events, e, out, rng);
  const pr = (s.stories[id] ??= { status: 'active', sceneId: def.start, picks: [], result: null, doneAt: null });
  pr.picks.push({ sceneId: scene.id, choiceId: ch.id, label: ch.label });
  pr.result = [ch.result, ...out].filter(Boolean).join(' ');
  if (ch.next) pr.sceneId = ch.next;
  else {
    pr.status = 'completed';
    pr.doneAt = stopsDone(s);
    const crew = MILESTONE_OF_QUEST[id];
    if (crew) {
      const lines = MILESTONE[crew];
      say(s, events, `milestone:${id}`, lines);
      pr.result += '\n\n' + lines.map(l => lineText(s,l)).join('\n\n');
    }
  }
  log(s, events, `${def.title}: ${pr.result}${pr.status === 'completed' ? ' (story complete)' : ''}`, 'info');
  return null;
}

export function declineStory(s: GameState, events: GameEvent[], id: string): string | null {
  const problem = storyProblem(s, id);
  if (problem) return problem;
  const def = STORIES[id];
  const pr = (s.stories[id] ??= { status: 'active', sceneId: def.start, picks: [], result: null, doneAt: null });
  pr.status = 'declined';
  pr.doneAt = stopsDone(s);
  log(s, events, `Declined: ${def.title}. It will not come up again.`);
  return null;
}
