/**
 * Consumables (CONTENT04, DS07b-4). One set of rules for the bridge action (USE_ITEM, free)
 * and the combat order (kind 'item', costs CP and a crew operator). Each use removes exactly
 * one unit from the hold, atomically with its effect; previews run on a copy, so nothing is
 * spent by previewing, cancelling, undoing or reloading. No consumable gives scrap, fuel or
 * parts, so nothing can be bought low and turned into resources.
 */
import { CONSUMABLES, type ConsumableDef } from '../content/equipment';
import { SYSTEM_MAX_INTEGRITY, changeIntegrity, changeMorale, clearHazard, crewById, hasHazard, hazardLabel, healCrew, log, shieldCap, systemWorking } from './core';
import { SYSTEM_NAMES, type GameEvent, type GameState, type SystemId } from './types';

export interface ItemTarget {
  /** Crew member to heal / comfort / rest. */
  targetId?: string;
  /** Room to repair or clear. */
  system?: SystemId;
}

/** Whether this consumable can be used in the given phase. */
export function usableIn(c: ConsumableDef, phase: 'bridge' | 'combat'): boolean {
  const p = c.effect.params.phase;
  return p === 'either' || p === phase;
}

/** What kind of target the consumable needs. */
export function targetKind(c: ConsumableDef): 'crew' | 'room' | 'fire' | 'breach' | null {
  switch (c.effect.kind) {
    case 'heal':
    case 'morale_restore':
    case 'fatigue_reduce':
      return 'crew';
    case 'repair_integrity':
      return 'room';
    case 'clear_fire':
      return 'fire';
    case 'clear_breach':
      return 'breach';
    default:
      return null;
  }
}

/**
 * Apply a consumable's effect (and remove one unit). Returns an error and changes nothing
 * if the use would be invalid or do nothing.
 */
export function applyConsumable(s: GameState, events: GameEvent[], itemId: string, t: ItemTarget, phase: 'bridge' | 'combat', by?: string): string | null {
  const c = CONSUMABLES[itemId];
  if (!c) return 'That is not a usable item.';
  if ((s.equipment.cargo[itemId] ?? 0) < 1) return `No ${c.name} in the hold.`;
  if (!usableIn(c, phase)) return c.effect.params.phase === 'bridge' ? `${c.name} can only be used on the bridge, outside combat.` : `${c.name} can only be used in combat.`;
  const a = c.effect.params.amount;
  const who = by ? `${by} uses ${c.name}` : `Used ${c.name}`;
  switch (c.effect.kind) {
    case 'hull_restore': {
      if (s.ship.hull >= s.ship.hullMax) return `The hull is already full (${s.ship.hull}/${s.ship.hullMax}).`;
      const b = s.ship.hull;
      s.ship.hull = Math.min(s.ship.hullMax, s.ship.hull + a);
      log(s, events, `${who}: hull ${b} → ${s.ship.hull}.`, 'good');
      break;
    }
    case 'oxygen_restore': {
      if (s.ship.oxygen >= s.ship.oxygenMax) return `Oxygen is already full (${s.ship.oxygen}/${s.ship.oxygenMax}).`;
      const b = s.ship.oxygen;
      s.ship.oxygen = Math.min(s.ship.oxygenMax, s.ship.oxygen + a);
      log(s, events, `${who}: oxygen ${b} → ${s.ship.oxygen}.`, 'good');
      break;
    }
    case 'shield_restore': {
      if (!systemWorking(s, 'shields')) return 'Shields must be working and powered.';
      const cap = shieldCap(s);
      if (s.ship.shield >= cap) return `Shields are already full (${s.ship.shield}/${cap}).`;
      const b = s.ship.shield;
      s.ship.shield = Math.min(cap, s.ship.shield + a);
      log(s, events, `${who}: shields ${b} → ${s.ship.shield}.`, 'good');
      break;
    }
    case 'heal': {
      const pt = t.targetId ? crewById(s, t.targetId) : undefined;
      if (!pt || pt.status === 'dead') return 'Choose a living crew member.';
      if (pt.hp >= pt.hpMax) return `${pt.name} is not hurt.`;
      log(s, events, `${who} on ${pt.name}.`);
      healCrew(s, events, pt, a);
      break;
    }
    case 'morale_restore': {
      const pt = t.targetId ? crewById(s, t.targetId) : undefined;
      if (!pt || pt.status === 'dead') return 'Choose a living crew member.';
      if (pt.morale >= 5) return `${pt.name}'s morale is already full.`;
      log(s, events, `${who} for ${pt.name}.`);
      changeMorale(s, events, pt, a);
      break;
    }
    case 'fatigue_reduce': {
      const pt = t.targetId ? crewById(s, t.targetId) : undefined;
      if (!pt || pt.status === 'dead') return 'Choose a living crew member.';
      if (pt.fatigue <= 0) return `${pt.name} is not fatigued.`;
      const b = pt.fatigue;
      pt.fatigue = Math.max(0, pt.fatigue - a);
      log(s, events, `${who} for ${pt.name}: fatigue ${b} → ${pt.fatigue}.`, 'good');
      break;
    }
    case 'repair_integrity': {
      if (!t.system) return 'Choose a room to repair.';
      const sys = s.ship.systems[t.system];
      if (sys.integrity >= SYSTEM_MAX_INTEGRITY) return `${SYSTEM_NAMES[t.system]} is not damaged.`;
      if (phase === 'combat' && t.system === 'reactor' && sys.integrity <= 0) return `${c.name} cannot restore a destroyed reactor in combat. A crew emergency repair still can.`;
      log(s, events, `${who} on ${SYSTEM_NAMES[t.system]}.`);
      changeIntegrity(s, events, t.system, a);
      break;
    }
    case 'clear_fire':
    case 'clear_breach': {
      const hz = c.effect.kind === 'clear_fire' ? 'fire' : 'breach';
      if (!t.system) return `Choose a room with a ${hz}.`;
      if (!hasHazard(s, t.system, hz)) return `There is no ${hazardLabel(t.system, hz).toLowerCase()}.`;
      clearHazard(s, events, t.system, hz, by ?? c.name);
      break;
    }
    default:
      return 'Unknown item effect.';
  }
  s.equipment.cargo[itemId] -= 1;
  if (!s.equipment.cargo[itemId]) delete s.equipment.cargo[itemId];
  return null;
}

/** Consumables in the hold usable in this phase. */
export function usableConsumables(s: GameState, phase: 'bridge' | 'combat'): ConsumableDef[] {
  return Object.keys(s.equipment.cargo)
    .map((id) => CONSUMABLES[id])
    .filter((c): c is ConsumableDef => !!c && usableIn(c, phase));
}

const EFFECT: Record<string, (a: number) => string> = {
  hull_restore: (a) => `repairs ${a} hull`,
  oxygen_restore: (a) => `restores ${a} oxygen, even with life support broken`,
  heal: (a) => `heals ${a} HP on one living crew member, and can revive someone incapacitated`,
  morale_restore: (a) => `+${a} morale for one crew member`,
  fatigue_reduce: (a) => `−${a} fatigue for one crew member, with no supplies used`,
  repair_integrity: (a) => `repairs ${a} integrity in a chosen room (not a destroyed reactor in combat)`,
  clear_fire: () => 'puts out one fire',
  clear_breach: () => 'seals one breach (does not repair integrity)',
  shield_restore: (a) => `restores ${a} shield (shields must be working and powered)`,
};

export function consumableSummary(c: ConsumableDef): string {
  const p = c.effect.params;
  const where = p.phase === 'bridge' ? 'On the bridge only, free' : p.phase === 'combat' ? `In combat only, ${p.cp} CP and a crew member's order` : `On the bridge free, or in combat for ${p.cp} CP and a crew member's order`;
  const t = EFFECT[c.effect.kind](p.amount);
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}. ${where}. Single use.`;
}
