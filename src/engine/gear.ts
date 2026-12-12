/**
 * Crew gear (CONTENT04, DS07b-5). Pure helpers with no engine imports, so core, combat and
 * the UI can use them without an import cycle.
 *
 * One gear item per crew member (`equipment.gear[crewId]`). Gear only works for its wearer,
 * and only while the wearer is alive with morale above 1 and fatigue below 4. Station gear
 * also needs the wearer conscious at that station. Once-per-fight flags go in
 * `combat.upgradeUsed` as `itemId@crewId`; once-per-sector flags go in `equipment.gearUsed`
 * as `sectorId:itemId`. All flags are run state, so they survive re-equipping, saving and
 * reloading, and moving the item to someone else in the same sector does not reset them.
 */
import { GEAR, type GearDef, type GearKind } from '../content/equipment';
import type { Crew, GameState } from './types';

export function gearOf(s: GameState, crewId: string): GearDef | null {
  const id = s.equipment.gear[crewId];
  return id ? (GEAR[id] ?? null) : null;
}

/** Why a wearer's gear is not working now, or null if it is. */
export function gearSuppressed(c: Crew): string | null {
  if (c.status === 'dead') return `${c.name} is dead`;
  if (c.morale <= 1) return `${c.name}'s morale is ${c.morale} (gear needs above 1)`;
  if (c.fatigue >= 4) return `${c.name}'s fatigue is ${c.fatigue} (gear needs below 4)`;
  return null;
}

/** The gear of this kind worn by `c`, if it is working. */
export function activeGear(s: GameState, c: Crew | undefined, kind: GearKind): GearDef | null {
  if (!c) return null;
  const g = gearOf(s, c.id);
  return g && g.effect.kind === kind && !gearSuppressed(c) ? g : null;
}

/** The conscious crew member at a station, if they wear working gear of this kind. */
export function stationGear(s: GameState, kind: GearKind, station: 'bridge' | 'weapons'): { crew: Crew; gear: GearDef } | null {
  const c = s.crew.find((x) => x.station === station && x.status === 'ok');
  const g = activeGear(s, c, kind);
  return c && g && (g.effect.params.station ?? station) === station ? { crew: c, gear: g } : null;
}

export const fightFlag = (g: GearDef, c: Crew): string => `${g.id}@${c.id}`;
export const sectorFlag = (s: GameState, g: GearDef): string => `${s.sectorId}:${g.id}`;

export function fightFlagUsed(s: GameState, g: GearDef, c: Crew): boolean {
  return !!s.combat?.upgradeUsed.includes(fightFlag(g, c));
}

export function sectorFlagUsed(s: GameState, g: GearDef): boolean {
  return s.equipment.gearUsed.includes(sectorFlag(s, g));
}

/** Pilot Harness: +1 Evade with the wearer at the helm and engines at the listed power. */
export function harnessBonus(s: GameState): number {
  const h = stationGear(s, 'evade_bonus', 'bridge');
  if (!h || s.ship.systems.engines.power < (h.gear.effect.params.power ?? 1)) return 0;
  return h.gear.effect.params.amount;
}

/** Medical Satchel: extra HP on the wearer's own normal combat Treat. */
export function satchelBonus(s: GameState, byId: string): number {
  const by = s.crew.find((c) => c.id === byId);
  return by && by.status === 'ok' ? (activeGear(s, by, 'treat_bonus')?.effect.params.amount ?? 0) : 0;
}

/** Plain-language rule for an item, with every condition stated. */
export function gearSummary(g: GearDef): string {
  const a = g.effect.params.amount;
  switch (g.effect.kind) {
    case 'evade_bonus':
      return `Evade stops ${a} more damage while the wearer is the conscious pilot and engines have power. Does not add to Vector Nozzles (the bigger bonus counts).`;
    case 'first_attack_bonus':
      return `+${a} damage on the first non-ion shot of each fight while the wearer is the conscious gunner.`;
    case 'first_repair_bonus':
      return `+${a} integrity on the wearer's first repair each fight that uses a spare part.`;
    case 'treat_bonus':
      return `+${a} HP when the wearer treats someone in combat. Does not add to the Sterile Medbay (the bigger bonus counts).`;
    case 'first_crew_damage_reduce':
      return `Stops ${a} damage the first time each fight the wearer is hurt by a hit on their station. No protection from lack of oxygen.`;
    case 'first_fatigue_reduce':
      return 'Prevents the wearer’s first fatigue gain after a fight each sector.';
    case 'first_morale_reduce':
      return `Prevents ${a} morale loss the first time each sector an encounter lowers the wearer’s morale.`;
    case 'hazard_detail':
      return 'Reveals an extra route hazard detail. No route in the current sectors has one.';
    case 'skill_check_bonus':
      return `+${a}% on ${g.effect.params.skill} checks made by the wearer. No check in the current sectors uses it.`;
  }
}

export const GEAR_CONDITIONS = 'Gear stops working while its wearer has morale 1 or less, or fatigue 4 or more.';
