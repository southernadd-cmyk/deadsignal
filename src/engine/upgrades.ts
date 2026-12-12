/**
 * Ship upgrades (CONTENT04, DS07b-3). Small pure helpers with no engine imports, so core,
 * combat and travel can all use them without an import cycle.
 *
 * Capacities are always derived from the base ship plus installed upgrades, never from
 * running deltas, so installing and removing can never drift the numbers.
 */
import { UPGRADES, type UpgradeDef, type UpgradeKind } from '../content/equipment';
import type { GameState } from './types';

/** The Wayfarer's base capacities (newGame). */
export const BASE_CAPS = { hull: 30, shield: 4, oxygen: 10 } as const;

export function installedUpgrades(s: GameState): UpgradeDef[] {
  return (s.equipment?.upgrades ?? []).map((id) => UPGRADES[id]).filter(Boolean);
}

/** The installed upgrade with this effect, if any (one per mount, so never two of a kind). */
export function upgradeOf(s: GameState, kind: UpgradeKind): UpgradeDef | null {
  return installedUpgrades(s).find((u) => u.effect.kind === kind) ?? null;
}

export function upgradeAmount(s: GameState, kind: UpgradeKind): number {
  return upgradeOf(s, kind)?.effect.params.amount ?? 0;
}

/** Caps from base + installed upgrades. Structural: they stay even if a system is damaged. */
export function derivedCaps(s: GameState): { hull: number; shield: number; oxygen: number } {
  return {
    hull: BASE_CAPS.hull + upgradeAmount(s, 'hull_cap'),
    shield: BASE_CAPS.shield + upgradeAmount(s, 'shield_cap'),
    oxygen: BASE_CAPS.oxygen + upgradeAmount(s, 'oxygen_cap'),
  };
}

/** Extra reactor power: only at the listed reactor integrity (full, 3). */
export function reactorBonus(s: GameState): number {
  const u = upgradeOf(s, 'reactor_cap');
  if (!u) return 0;
  return s.ship.systems.reactor.integrity >= (u.effect.params.minIntegrity ?? 3) ? u.effect.params.amount : 0;
}

/** Upgrade effects that need the slot's system powered to a level. */
export function poweredUpgrade(s: GameState, kind: UpgradeKind, system: 'shields' | 'engines' | 'life_support' | 'medbay'): number {
  const u = upgradeOf(s, kind);
  if (!u) return 0;
  const sys = s.ship.systems[system];
  if (sys.integrity <= 0 || sys.power < (u.effect.params.power ?? 1)) return 0;
  return u.effect.params.amount;
}

/** Efficient Thrusters: is the once-per-sector jump discount still available here? */
export function thrustersReady(s: GameState): boolean {
  const u = upgradeOf(s, 'travel_discount');
  if (!u) return false;
  const used = (s.equipment.discountSectors ?? []).filter((x) => x === s.sectorId).length;
  return used < (u.effect.params.usesPerSector ?? 1);
}
