/**
 * The three-sector campaign (DS07c, CONTENT06): seeded pool selection, sector transitions
 * and ending variants. Slice runs (`campaign: null`) never reach this code.
 */
import { CAMPAIGN, CAMPAIGN_QUIET, ENDING_VARIANTS, SPOILER_GATES, CAMPAIGN_ORDER, type EndingVariant } from '../content/campaign';
import { PACK_CREW } from '../content/crewPack';
import { PACK_ENCOUNTERS } from '../content/packEncounters';
import { SECTORS, type SectorNode } from '../content/sectors';
import { fnv1a } from './ai';
import { log } from './core';
import { requirementProblem, startEncounter } from './encounter';
import { cadenceArrival } from './threats';
import type { Rng } from './rng';
import type { GameEvent, GameState } from './types';

const order = (id: string): number => (CAMPAIGN_ORDER as readonly string[]).indexOf(id);

// No campaign node draws the crew or merchant categories directly.
// Share only recruitment meetings with the corresponding contact pools.
const meetings = new Set(Object.values(PACK_CREW).map(c => c.recruitEncounterId));
function fitsPool(id: string, source: string, slot: string): boolean {
  return source === slot || (meetings.has(id) && (
    (source === 'crew' && slot === 'rescue') ||
    (source === 'merchant' && slot === 'diplomacy')
  ));
}

/** Pool candidates for a category in a sector: pack events only, unused, spoiler gates respected. */
export function poolCandidates(s: GameState, sectorId: string, category: string): string[] {
  const taken = new Set([...(s.campaign?.used ?? []), ...Object.values(s.campaign?.assigned ?? {})]);
  return Object.values(PACK_ENCOUNTERS)
    .filter((e) => (e.pack === 'c01' || e.pack === 'c03') && fitsPool(e.id, e.category, category) && e.sectorIds?.includes(sectorId))
    .filter((e) => !SPOILER_GATES[e.id] || order(sectorId) >= order(SPOILER_GATES[e.id]))
    .filter((e) => !taken.has(e.id))
    .map((e) => e.id)
    .sort();
}

/**
 * Choose and store an event for every pool node of a sector, before anything about them is
 * shown. Seeded by the run and node, so a reload or a replay picks the same events. Falls
 * back through the sector's declared category order, then to a safe no-reward observation.
 */
export function assignPools(s: GameState, sectorId: string): void {
  const info = CAMPAIGN[sectorId];
  const camp = s.campaign!;
  for (const [nodeId, category] of Object.entries(info.pools)) {
    if (camp.assigned[nodeId]) continue;
    let pick: string = CAMPAIGN_QUIET;
    for (const cat of [category, ...info.fallback.filter((c) => c !== category)]) {
      const ids = poolCandidates(s, sectorId, cat);
      if (!ids.length) continue;
      const weights = ids.map((id) => PACK_ENCOUNTERS[id].weight ?? 1);
      let r = fnv1a(`${s.runId}:${nodeId}:pool`) % weights.reduce((a, b) => a + b, 0);
      pick = ids.find((_, i) => (r -= weights[i]) < 0)!;
      break;
    }
    // Give ordinary traders one in four non-recruit hails. Roll separately so
    // recruitment and the route generator's random stream stay intact.
    if (category === 'diplomacy' && !meetings.has(pick) && fnv1a(`${s.runId}:${nodeId}:trade`) % 4 === 0) {
      const traders = poolCandidates(s, sectorId, 'merchant').filter(id => !meetings.has(id));
      if (traders.length) pick = traders[fnv1a(`${s.runId}:${nodeId}:stall`) % traders.length];
    }
    // Only vary a regular draw. Keep recruitment, exhausted-pool fallbacks
    // and previously assigned nodes intact.
    const roll = fnv1a(`${s.runId}:${nodeId}:incident`) % 5;
    const variants: Record<string, string[]> = {
      signal: ['anomaly', 'combat'], salvage: ['engineering'], rescue: ['medical', 'crew'],
    };
    const alternate = variants[category]?.[roll];
    if (alternate && PACK_ENCOUNTERS[pick]?.category === category && !meetings.has(pick)) {
      const options = poolCandidates(s, sectorId, alternate)
        .filter(id => !meetings.has(id) && PACK_ENCOUNTERS[id].pack === 'c01');
      if (options.length) pick = options[fnv1a(`${s.runId}:${nodeId}:variant`) % options.length];
    }
    camp.assigned[nodeId] = pick;
    if (pick !== CAMPAIGN_QUIET) camp.used.push(pick);
  }
}

/** The encounter at a node: authored, or the stored pool pick. */
export function nodeEncounter(s: GameState, node: SectorNode): string | null {
  return node.encounter ?? s.campaign?.assigned[node.id] ?? null;
}

/** Why the ship cannot move on to the next sector now (null = it can). */
export function nextSectorProblem(s: GameState): string | null {
  if (!s.campaign) return 'This expedition has only one sector.';
  if (s.phase !== 'bridge') return 'Only from the bridge.';
  const info = CAMPAIGN[s.sectorId];
  if (s.nodeId !== info.exit) return `Reach ${SECTORS[s.sectorId].nodes[info.exit].name} first.`;
  if (!info.next) return 'This is the last sector.';
  if (!s.encounter?.done) return 'Finish here first.';
  return null;
}

/**
 * Move from a resolved sector exit to the next sector's arrival. No fuel, supplies or other
 * upkeep: the crossing is not a jump (CONTENT06 route contract).
 */
export function enterNextSector(s: GameState, events: GameEvent[], rng: Rng): void {
  const from = SECTORS[s.sectorId];
  const next = CAMPAIGN[s.sectorId].next!;
  const sec = SECTORS[next];
  const info = CAMPAIGN[next];
  s.sectorId = next;
  s.nodeId = info.entry;
  s.visited.push(info.entry);
  s.stats.route.push(info.entry);
  for (const c of s.crew) c.usedThisSector = [];
  assignPools(s, next);
  log(s, events, `You leave ${from.name}. ${sec.name}: ${sec.goal}`, 'good');
  startEncounter(s, events, sec.nodes[info.entry].encounter!, rng);
  cadenceArrival(s, events);
}

/** The ending variant a finale choice would give now: the first in order whose conditions hold. */
export function pickVariant(s: GameState, ids: string[]): EndingVariant {
  for (const id of ids) {
    const v = ENDING_VARIANTS[id];
    if (v.requires.every((r) => requirementProblem(s, r) === null)) return v;
  }
  // Content guarantees the last variant is unconditional; fall back to it regardless.
  return ENDING_VARIANTS[ids[ids.length - 1]];
}

/** Preview text for a finale choice: the variant you would get now, and what a better one needs. */
export function variantPreview(s: GameState, ids: string[]): string {
  const v = pickVariant(s, ids);
  const better = ids.slice(0, ids.indexOf(v.id)).map((id) => ENDING_VARIANTS[id]);
  return [
    `Outcome if chosen now: "${v.title}". ${v.cost}`,
    ...better.map((b) => `"${b.title}" would need ${b.unlock}.`),
  ].join(' ');
}
