/**
 * Restore points for a lost run: the start of the current fight and the arrival at the last
 * dock. Each is an ordinary, complete game state (rng included), so a retry follows exactly
 * the same rules and dice as the first attempt and can never add a reward twice.
 */
import { allHazards } from './core';
import { resolve } from './game';
import { legalActions } from './sim';
import { cheapestJump, isDockHere, strandedState } from './travel';
import { SECTORS } from '../content/sectors';
import type { GameAction, GameState } from './types';

export interface RestorePoints {
  /** The first moment of the fight in progress, or of the fight that ended the run. */
  fight?: GameState;
  /** The moment of arrival at the last dock visited. */
  dock?: GameState;
}

/** Restore points after an accepted action. Points that could not lead anywhere are dropped at defeat. */
export function nextRestorePoints(points: RestorePoints, before: GameState, after: GameState): RestorePoints {
  const next: RestorePoints = { ...points };
  const moved = before.sectorId !== after.sectorId || before.nodeId !== after.nodeId;
  if (after.phase === 'ended') {
    if (after.result?.outcome !== 'defeat') return {};
    const lostHere = before.combat && !moved && next.fight?.combat?.encounterKey === before.combat.encounterKey;
    if (!lostHere || !fightHasWayOn(next.fight!)) delete next.fight;
    if (next.dock && !dockHasWayOn(next.dock)) delete next.dock;
    return next;
  }
  if (!after.combat) delete next.fight;
  else if (!before.combat || moved) next.fight = after;
  if (moved && isDockHere(after)) next.dock = after;
  return next;
}

/** Can any opening plan get through the first round of this fight? */
export function fightHasWayOn(s: GameState): boolean {
  const survives = (from: GameState): boolean => {
    const r = resolve(from, { type: 'COMMIT' });
    return !r.error && r.state.phase !== 'ended';
  };
  if (survives(s)) return true;
  const planned = legalActions(s).filter((a) => a.type === 'QUEUE').map((a) => resolve(s, a).state);
  if (planned.some(survives)) return true;
  // Two orders: anything the round allows on top of a brace or an evasion.
  return planned
    .filter((p) => ['brace', 'evade'].includes(p.combat!.queued[0].kind))
    .some((p) => legalActions(p).some((a) => a.type === 'QUEUE' && survives(resolve(p, a).state)));
}

/** Play the real rules forward from the dock: is there a jump the ship can make and survive? */
export function dockHasWayOn(dock: GameState): boolean {
  return [false, true].some((provision) => leavesAlive(dock, provision));
}

function leavesAlive(dock: GameState, provision: boolean): boolean {
  let s = dock;
  const attempt = (a: GameAction): boolean => {
    const r = resolve(s, a);
    if (!r.error) s = r.state;
    return !r.error;
  };
  if (s.ship.systems.bridge.integrity <= 0) attempt({ type: 'REPAIR', system: 'bridge' });
  for (const h of allHazards(s)) attempt({ type: 'CONTROL_HAZARD', system: h.system, hazard: h.hazard });
  if (s.debt) attempt({ type: 'PAY_DEBT' });
  if (provision) {
    attempt({ type: 'BUY', item: 'hull' });
    for (let i = 0; i < 3; i++) attempt({ type: 'BUY', item: 'supplies' });
  }
  const cheapest = cheapestJump(s);
  if (cheapest === null) return true;
  while (s.inventory.fuel < cheapest) {
    if (attempt({ type: 'BUY', item: 'fuel' })) continue;
    if (!attempt({ type: 'SELL', item: 'parts' })) break;
    if (s.debt) attempt({ type: 'PAY_DEBT' });
  }
  if (s.phase === 'encounter') attempt({ type: 'LEAVE' });
  if (strandedState(s) === 'tow') attempt({ type: 'TOW' });
  if (s.phase !== 'bridge') return false;
  // The narrative campaign opens its routes from the mission computer, not from here.
  if (s.director) return s.ship.systems.bridge.integrity > 0 && s.inventory.fuel >= cheapest;
  return SECTORS[s.sectorId].nodes[s.nodeId].edges.some((e) => [false, true].some((thrusters) => {
    const r = resolve(s, { type: 'JUMP', to: e.to, thrusters });
    return !r.error && r.state.phase !== 'ended';
  }));
}
