/** Jumps between nodes: fuel, supply upkeep, oxygen upkeep and arrival. */
import { SECTORS, type Edge } from '../content/sectors';
import { ceilCrewUpkeep, changeMorale, checkDefeat, damageCrew, killCrew, living, log, atStation, systemWorking, conscious, tickHazards, hazardOxygenLoss } from './core';
import { SYSTEM_NAMES } from './types';
import { startEncounter } from './encounter';
import type { Rng } from './rng';
import type { GameEvent, GameState } from './types';

export function edgeTo(s: GameState, to: string): Edge | undefined {
  return SECTORS[s.sectorId].nodes[s.nodeId]?.edges.find((e) => e.to === to);
}

/** Fuel this jump will actually cost (Navigator perk applies once per sector). */
export function jumpFuelCost(s: GameState, edge: Edge): { fuel: number; navigator: string | null } {
  const nav = atStation(s, 'bridge');
  if (nav && nav.perks.includes('navigator') && !nav.usedThisSector.includes('navigator') && edge.fuel > 0) {
    return { fuel: Math.max(0, edge.fuel - 1), navigator: nav.id };
  }
  return { fuel: edge.fuel, navigator: null };
}

export interface JumpPreview {
  fuel: number;
  supplies: number;
  suppliesShort: boolean;
  oxygenChange: number;
  warnings: string[];
}

export function previewJump(s: GameState, edge: Edge): JumpPreview {
  const { fuel } = jumpFuelCost(s, edge);
  const need = ceilCrewUpkeep(s);
  const short = s.inventory.supplies < need;
  const hz = hazardOxygenLoss(s);
  const oxy = (systemWorking(s, 'life_support') ? 2 : -2) - hz;
  const warnings: string[] = [];
  for (const id of s.ship.fires) warnings.push(`The fire in ${SYSTEM_NAMES[id]} will burn 1 integrity and 1 oxygen during the jump. Put it out first from the Ship screen (free).`);
  for (const id of s.ship.breaches) warnings.push(`The breach in ${SYSTEM_NAMES[id]} will vent 2 oxygen during the jump. Seal it first from the Ship screen (free).`);
  if (short) warnings.push(`Not enough supplies (${s.inventory.supplies} of ${need}): every crew member will lose 1 morale and 1 HP.`);
  if (oxy < 0) warnings.push('Life support is off: oxygen will fall by 2 on arrival.');
  if (s.ship.oxygen + oxy <= 0) warnings.push('Oxygen will run out: every conscious crew member will lose 2 HP.');
  for (const c of s.crew) if (c.status === 'down') warnings.push(`${c.name} is incapacitated: ${c.downJumps + 1 >= 2 ? 'they will die on this jump unless treated first' : 'treat them within 2 jumps'}.`);
  return { fuel, supplies: Math.min(need, s.inventory.supplies), suppliesShort: short, oxygenChange: oxy, warnings };
}

/**
 * Move along an edge. Charges fuel and upkeep exactly once, then arrives and starts the
 * node's encounter. Used by normal jumps and by a successful combat retreat.
 */
export function travelAlong(s: GameState, events: GameEvent[], to: string, rng: Rng, opts: { retreat?: boolean } = {}): void {
  const edge = edgeTo(s, to)!;
  const { fuel, navigator } = jumpFuelCost(s, edge);
  const fuelCost = opts.retreat ? Math.max(1, fuel) : fuel;
  s.inventory.fuel -= fuelCost;
  s.stats.fuelUsed += fuelCost;
  if (navigator) {
    s.crew.find((c) => c.id === navigator)!.usedThisSector.push('navigator');
    log(s, events, 'Navigator perk: this jump costs 1 less fuel.', 'good');
  }
  const need = ceilCrewUpkeep(s);
  if (s.inventory.supplies >= need) {
    s.inventory.supplies -= need;
    s.stats.suppliesUsed += need;
    log(s, events, `Jumped to ${SECTORS[s.sectorId].nodes[to].name}: −${fuelCost} fuel, −${need} supplies.`);
  } else {
    s.stats.suppliesUsed += s.inventory.supplies;
    s.inventory.supplies = 0;
    log(s, events, `Jumped to ${SECTORS[s.sectorId].nodes[to].name}: −${fuelCost} fuel. Supplies ran short!`, 'bad');
    for (const c of living(s)) {
      changeMorale(s, events, c, -1);
      damageCrew(s, events, c, 1, 'short rations');
    }
  }
  for (const c of s.crew) {
    if (c.status === 'down') {
      c.downJumps += 1;
      if (c.downJumps >= 2) killCrew(s, events, c, 'untreated for 2 jumps');
    }
  }
  s.turn += 1;
  s.stats.jumps += 1;
  s.nodeId = to;
  s.visited.push(to);
  s.stats.route.push(to);
  s.encounter = null;
  // Node upkeep happens once on arrival: hazards first, then life support.
  tickHazards(s, events);
  const ls = systemWorking(s, 'life_support');
  const before = s.ship.oxygen;
  s.ship.oxygen = Math.max(0, Math.min(s.ship.oxygenMax, s.ship.oxygen + (ls ? 2 : -2)));
  if (before !== s.ship.oxygen) log(s, events, `Oxygen ${before} → ${s.ship.oxygen}.`, ls ? 'info' : 'warn');
  if (s.ship.oxygen === 0) for (const c of conscious(s)) damageCrew(s, events, c, 2, 'no oxygen');
  if (checkDefeat(s, events)) return;
  const node = SECTORS[s.sectorId].nodes[to];
  if (node.encounter) startEncounter(s, events, node.encounter, rng);
  else s.phase = 'bridge';
  checkStranded(s, events);
}

/** Cheapest outgoing jump from the current node, or null at the final node. */
export function cheapestJump(s: GameState): number | null {
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  if (!node.edges.length) return null;
  return Math.min(...node.edges.map((e) => jumpFuelCost(s, e).fuel));
}

export function isDockHere(s: GameState): boolean {
  return SECTORS[s.sectorId].nodes[s.nodeId].kind === 'dock';
}

/**
 * Stranded: no affordable jump, no fuel purchase possible here, and the emergency tow
 * is already used. Only declared on the bridge, after the player has seen every option.
 */
export function strandedState(s: GameState): 'ok' | 'tow' | 'stranded' {
  if (s.phase !== 'bridge') return 'ok';
  const cheapest = cheapestJump(s);
  if (cheapest === null || s.inventory.fuel >= cheapest) return 'ok';
  if (isDockHere(s) && s.inventory.scrap >= 2 && !s.debt) return 'ok';
  return s.towUsed ? 'stranded' : 'tow';
}

export function checkStranded(s: GameState, events: GameEvent[]): void {
  const st = strandedState(s);
  if (st === 'tow') log(s, events, 'Not enough fuel to jump. An emergency tow is available once per run (Navigate → Emergency tow).', 'warn');
}
