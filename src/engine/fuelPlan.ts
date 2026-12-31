/**
 * Read-only fuel advice for the dock and bridge. Nothing here changes a rule: costs come
 * from the sector routes, and what can be bought comes from the shop's own prices and stock.
 */
import { CAMPAIGN } from '../content/campaign';
import { SECTORS } from '../content/sectors';
import { purchaseCost, stockLeft } from './shop';
import { cheapestJump, isDockHere } from './travel';
import type { GameState } from './types';

/** Fuel for the shortest route from one node to another in the same sector. */
export function shortestFuel(sectorId: string, from: string, to: string): number {
  return fuelFrom(sectorId, from)[to] ?? 0;
}

function fuelFrom(sectorId: string, from: string): Record<string, number> {
  const nodes = SECTORS[sectorId].nodes;
  const best: Record<string, number> = { [from]: 0 };
  const queue = [from];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of nodes[id].edges) {
      const d = best[id] + e.fuel;
      if (best[e.to] === undefined || d < best[e.to]) {
        best[e.to] = d;
        queue.push(e.to);
      }
    }
  }
  return best;
}

export interface FuelPlan {
  /** Fuel to the end of this sector, by the cheapest route. */
  toExit: number;
  /** Then fuel to the next sector's dock; null when this is the last sector. */
  toNextDock: number | null;
  need: number;
  /** How much more than the fuel aboard the plan needs. */
  short: number;
}

/** How much fuel the rest of this sector (and the way to the next dock) needs. */
export function fuelPlan(s: GameState): FuelPlan | null {
  if (s.director) return null;
  let toExit: number;
  let toNextDock: number | null = null;
  if (s.campaign) {
    const info = CAMPAIGN[s.sectorId];
    toExit = shortestFuel(s.sectorId, s.nodeId, info.exit);
    if (info.next) toNextDock = shortestFuel(info.next, CAMPAIGN[info.next].entry, `${info.next}:dock`);
  } else {
    const nodes = SECTORS[s.sectorId].nodes;
    const ends = Object.entries(fuelFrom(s.sectorId, s.nodeId)).filter(([id]) => !nodes[id].edges.length);
    if (!ends.length) return null;
    toExit = Math.min(...ends.map(([, fuel]) => fuel));
  }
  const need = toExit + (toNextDock ?? 0);
  return { toExit, toNextDock, need, short: Math.max(0, need - s.inventory.fuel) };
}

/** Units of fuel, up to `want`, that this dock can sell for the scrap aboard. */
export function affordableFuel(s: GameState, want: number): number {
  let n = Math.min(want, stockLeft(s, 'fuel'));
  while (n > 0 && purchaseCost(s, 'fuel', n) > s.inventory.scrap) n--;
  return Math.max(0, n);
}

/** Not enough fuel aboard for even the cheapest route out of here. */
export function cannotJump(s: GameState): boolean {
  const cheapest = cheapestJump(s);
  return cheapest !== null && s.inventory.fuel < cheapest;
}

/** On the bridge at a dock with too little fuel to go anywhere. */
export function fuelStopNeeded(s: GameState): boolean {
  return s.phase === 'bridge' && isDockHere(s) && cannotJump(s);
}
