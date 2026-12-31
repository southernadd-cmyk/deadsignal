/** Jumps between nodes: fuel, supply upkeep, oxygen upkeep and arrival. */
import { thrustersReady, upgradeOf } from './upgrades';
import { SECTORS, type Edge } from '../content/sectors';
import { ceilCrewUpkeep, changeMorale, checkDefeat, damageCrew, killCrew, living, log, atStation, systemWorking, conscious, tickHazards, traitActive } from './core';
import { SYSTEM_NAMES } from './types';
import { startEncounter } from './encounter';
import { Rng } from './rng';
import type { GameEvent, GameState } from './types';
import { dockCanSupplyFuel } from './shop';
import { nodeEncounter } from './campaign';

export function edgeTo(s: GameState, to: string): Edge | undefined {
  return SECTORS[s.sectorId].nodes[s.nodeId]?.edges.find((e) => e.to === to);
}

/** Fuel this jump will actually cost (Navigator perk applies once per sector). */
/**
 * Fuel for a normal jump. The Navigator perk applies by itself. Efficient Thrusters apply
 * only when chosen (`thrusters`) and only if they save fuel: discounts never stack (the
 * larger one is used, and Navigator's comes first, so the thrusters are not spent).
 */
export function jumpFuelCost(s: GameState, edge: Edge, thrusters = false): { fuel: number; navigator: string | null; thrusters: boolean; source?: 'navigator' | 'pathfinder' } {
  const nav = atStation(s, 'bridge');
  // Navigator perk and Sana's Pathfinder share the fuel stack group: one discount per jump,
  // and only the source used is consumed (CONTENT02).
  if (nav && nav.perks.includes('navigator') && !nav.usedThisSector.includes('navigator') && edge.fuel > 0) {
    return { fuel: Math.max(0, edge.fuel - 1), navigator: nav.id, thrusters: false, source: 'navigator' };
  }
  if (nav && nav.trait === 'pathfinder' && traitActive(nav) && !nav.usedThisSector.includes('pathfinder') && edge.fuel > 0) {
    return { fuel: Math.max(0, edge.fuel - 1), navigator: nav.id, thrusters: false, source: 'pathfinder' };
  }
  if (thrusters && !thrustersProblem(s, edge)) {
    const amount = upgradeOf(s, 'travel_discount')!.effect.params.amount;
    return { fuel: Math.max(0, edge.fuel - amount), navigator: null, thrusters: true };
  }
  return { fuel: edge.fuel, navigator: null, thrusters: false };
}

/** Why the thrusters discount cannot be used on this jump (null = it saves fuel). */
export function thrustersProblem(s: GameState, edge: Edge): string | null {
  const u = upgradeOf(s, 'travel_discount');
  if (!u) return 'No Efficient Thrusters installed.';
  if (!thrustersReady(s)) return `${u.name} are already used in this sector.`;
  if (edge.fuel <= 0) return 'This jump costs no fuel.';
  if (jumpFuelCost(s, edge).navigator) return 'The Navigator already takes 1 fuel off this jump.';
  return null;
}

/** Fuel a retreat along `edge` costs: the jump cost after Navigator, minimum 1 (DSQA07). */
export function retreatFuelCost(s: GameState, edge: Edge): number {
  return Math.max(1, jumpFuelCost(s, edge).fuel);
}

export interface JumpPreview {
  fuel: number;
  supplies: number;
  suppliesShort: boolean;
  /** Actual oxygen change, from simulating the jump on a copy (clamped, after hazards). */
  oxygenChange: number;
  oxygenAfter: number;
  warnings: string[];
  /** Losses the simulated jump produced: hazard damage, power shed, crew harm, deaths. */
  effects: string[];
  /** The simulated jump ends the expedition. */
  endsRun: boolean;
}

/**
 * Preview a jump by running the real travel rules on a copy (DSQA06), so hazard damage,
 * power shedding, oxygen clamping and crew harm are exactly what the jump will do.
 */
export function previewJump(s: GameState, edge: Edge, thrusters = false): JumpPreview {
  const { fuel } = jumpFuelCost(s, edge, thrusters);
  const need = ceilCrewUpkeep(s);
  const short = s.inventory.supplies < need;
  const sim: GameState = structuredClone(s);
  const ev: GameEvent[] = [];
  travelAlong(sim, ev, edge.to, new Rng(sim.rngState), { thrusters });
  const oxy = sim.ship.oxygen - s.ship.oxygen;
  const effects = [...new Set(ev.filter((e) => e.kind === 'log' && (e.tone === 'bad' || e.tone === 'warn')).map((e) => e.text))];
  const endsRun = sim.phase === 'ended';
  const warnings: string[] = [];
  if (endsRun) warnings.push(`This jump would end the expedition: ${sim.result?.title ?? 'defeat'}.`);
  for (const id of s.ship.fires) warnings.push(`The fire in ${SYSTEM_NAMES[id]} will burn 1 integrity and 1 oxygen during the jump. Put it out first from the Ship screen (free).`);
  for (const id of s.ship.breaches) warnings.push(`The breach in ${SYSTEM_NAMES[id]} will vent 2 oxygen during the jump. Seal it first from the Ship screen (free).`);
  if (short) warnings.push(`Not enough supplies (${s.inventory.supplies} of ${need}): every crew member will lose 1 morale and 1 HP.`);
  if (!systemWorking(s, 'life_support')) warnings.push('Life support is off: oxygen will not recover on arrival.');
  if (sim.ship.oxygen === 0) warnings.push('Oxygen will run out: every conscious crew member will lose 2 HP.');
  for (const c of s.crew) if (c.status === 'down') warnings.push(`${c.name} is incapacitated: ${s.difficulty==='relaxed'?'emergency treatment prevents permanent loss':c.downJumps + 1 >= 2 ? 'they will die on this jump unless treated first' : 'treat them within 2 jumps'}.`);
  return { fuel, supplies: Math.min(need, s.inventory.supplies), suppliesShort: short, oxygenChange: oxy, oxygenAfter: sim.ship.oxygen, warnings, effects, endsRun };
}

/**
 * Move along an edge. Charges fuel and upkeep exactly once, then arrives and starts the
 * node's encounter. Used by normal jumps and by a successful combat retreat.
 */
export function travelAlong(s: GameState, events: GameEvent[], to: string, rng: Rng, opts: { retreat?: boolean; thrusters?: boolean } = {}): void {
  const edge = edgeTo(s, to)!;
  const { fuel, navigator, thrusters, source } = jumpFuelCost(s, edge, !opts.retreat && !!opts.thrusters);
  // Retreats pay exactly what retreatProblem() validated (DSQA07).
  const fuelCost = opts.retreat ? retreatFuelCost(s, edge) : fuel;
  s.inventory.fuel -= fuelCost;
  s.stats.fuelUsed += fuelCost;
  if (navigator) {
    const who = s.crew.find((c) => c.id === navigator)!;
    who.usedThisSector.push(source ?? 'navigator');
    log(s, events, source === 'pathfinder' ? `Pathfinder: ${who.name} saves 1 fuel on this jump (once per sector).` : 'Navigator perk: this jump costs 1 less fuel.', 'good');
  }
  if (thrusters && !opts.retreat) {
    s.equipment.discountSectors.push(s.sectorId);
    log(s, events, `${upgradeOf(s, 'travel_discount')!.name}: this jump costs less fuel (once per sector).`, 'good');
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
  const encounterId = nodeEncounter(s, node);
  if (encounterId) startEncounter(s, events, encounterId, rng);
  else s.phase = 'bridge';
  checkStranded(s, events);
}

/** Cheapest outgoing jump from the current node, or null at the final node. */
export function cheapestJump(s: GameState): number | null {
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  if (!node.edges.length) return null;
  return Math.min(...node.edges.map((e) => jumpFuelCost(s, e, true).fuel));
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
  // Every legitimate recovery at a dock counts: pay debt, sell parts, buy fuel within stock
  // at the real (possibly discounted) prices (DSQA04).
  if (isDockHere(s) && dockCanSupplyFuel(s, cheapest - s.inventory.fuel)) return 'ok';
  return s.towUsed ? 'stranded' : 'tow';
}

export function checkStranded(s: GameState, events: GameEvent[]): void {
  const st = strandedState(s);
  if (st === 'tow') log(s, events, 'Not enough fuel to jump. An emergency tow is available once per run (Bridge or Navigate → Call the emergency tow).', 'warn');
}
