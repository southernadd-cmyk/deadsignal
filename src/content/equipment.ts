/**
 * Equipment. Definitions come from CONTENT04 (content/dead-signal/equipment.content04.json),
 * imported unchanged and validated at load.
 *
 * The pack asks for incremental integration: a category is only offered in game once its
 * effect handlers and UI are tested. DS07b-1 enables weapons; the other categories stay
 * in the data but are never stocked, bought or shown until their own milestone.
 */
import pack from '../../content/dead-signal/equipment.content04.json' with { type: 'json' };

export type ItemCategory = 'weapon' | 'module' | 'upgrade' | 'consumable' | 'gear';
export type Rarity = 'common' | 'uncommon' | 'rare';

export interface WeaponParams {
  /** Command points per shot (1 or 2). */
  cp: number;
  /** Minimum weapons power to fire (a threshold, not a cost). */
  power: number;
  /** Base damage at weapons power 1 and 2. 0 means it cannot fire at that power. */
  damage: [number, number];
  /** Damage that goes straight to the hull, past shields. */
  pierce: number;
  /** Integrity removed from a targeted system on a hull hit (0 = it cannot target systems). */
  systemDamage: number;
  /** Rounds the weapon is unavailable after firing (1 = skips the next round). */
  cooldown: number;
  /** Spare parts used per shot. */
  parts: number;
  /** Shield points removed before damage is applied, without hurting the hull. */
  shieldDrain: number;
  /** On a hull hit, cancels the enemy's interruptible attack this round. */
  ion: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  slot: string;
  description: string;
  rarity: Rarity;
  priceScrap: number;
  sellScrap: number;
  sectorIds: string[];
  stockPerVisit: number;
  iconPath: string;
  effect: { kind: string; params: object };
  presentation?: { fxPath?: string; staticFxPath?: string; sfxPath?: string };
}

export interface WeaponDef extends ItemDef {
  category: 'weapon';
  effect: { kind: 'attack'; params: WeaponParams };
}

/** Categories that are live in game. Others are data only until their milestone. */
export const ENABLED_CATEGORIES: readonly ItemCategory[] = ['weapon'];

export const LIMITS = pack.limits as {
  weaponSlots: number;
  utilitySlots: number;
  upgradeSlots: number;
  maxUpgradesPerSystem: number;
  gearPerCrew: number;
  unequippedItemUnits: number;
  maxConsumableStack: number;
};

export const STARTING_WEAPON = pack.startingLoadout.weapon as string;
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 5, uncommon: 3, rare: 1 };

/** Every item in the pack, as supplied. */
export const ITEMS: Record<string, ItemDef> = Object.fromEntries((pack.items as unknown as ItemDef[]).map((i) => [i.id, i]));

export const WEAPONS: Record<string, WeaponDef> = Object.fromEntries(
  Object.values(ITEMS).filter((i): i is WeaponDef => i.category === 'weapon').map((w) => [w.id, w]),
);

export function isEnabled(item: ItemDef): boolean {
  return ENABLED_CATEGORIES.includes(item.category);
}

/** Load-time validation: an invalid pack fails loudly instead of degrading silently. */
export function validateEquipment(items: ItemDef[] = pack.items as unknown as ItemDef[]): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  const cats: ItemCategory[] = ['weapon', 'module', 'upgrade', 'consumable', 'gear'];
  for (const i of items) {
    const p = `item ${i.id}`;
    if (ids.has(i.id)) errs.push(`${p}: duplicate id`);
    ids.add(i.id);
    if (!cats.includes(i.category)) errs.push(`${p}: unknown category ${i.category}`);
    if (!(i.rarity in RARITY_WEIGHT)) errs.push(`${p}: unknown rarity ${i.rarity}`);
    if (!Number.isInteger(i.priceScrap) || i.priceScrap < 1) errs.push(`${p}: price must be a positive whole number`);
    if (i.sellScrap !== Math.max(1, Math.floor(i.priceScrap / 2))) errs.push(`${p}: sell price must be floor(price/2), minimum 1`);
    if (!Array.isArray(i.sectorIds) || !i.sectorIds.length) errs.push(`${p}: no sectors`);
    if (i.category === 'weapon') {
      const w = i.effect.params as unknown as WeaponParams;
      if (i.effect.kind !== 'attack') errs.push(`${p}: weapon effect must be attack`);
      if (![1, 2].includes(w.cp)) errs.push(`${p}: cp must be 1 or 2`);
      if (![1, 2].includes(w.power)) errs.push(`${p}: power must be 1 or 2`);
      if (!Array.isArray(w.damage) || w.damage.length !== 2 || w.damage.some((d) => !Number.isInteger(d) || d < 0)) errs.push(`${p}: damage must be two whole numbers`);
      else if (w.power === 2 && w.damage[0] !== 0) errs.push(`${p}: a power-2 weapon must list 0 damage at power 1`);
      else if (w.damage[w.power - 1] <= 0) errs.push(`${p}: no damage at its minimum power`);
      for (const k of ['pierce', 'systemDamage', 'cooldown', 'parts', 'shieldDrain'] as const) {
        if (!Number.isInteger(w[k]) || w[k] < 0) errs.push(`${p}: ${k} must be a whole number of 0 or more`);
      }
      if (typeof w.ion !== 'boolean') errs.push(`${p}: ion must be true/false`);
      if (w.ion && w.systemDamage !== 0) errs.push(`${p}: ion weapons never damage systems`);
    }
  }
  if (!ids.has(STARTING_WEAPON) || ITEMS[STARTING_WEAPON]?.category !== 'weapon') errs.push('starting weapon is not a weapon');
  const pl = WEAPONS.pulse_laser?.effect.params;
  if (!pl || pl.damage[0] !== 3 || pl.damage[1] !== 5 || pl.cp !== 1) errs.push('pulse laser must keep the baseline 3/5 damage at 1 CP');
  return errs;
}

const problems = validateEquipment();
if (problems.length) throw new Error(`CONTENT04 equipment pack is invalid:\n${problems.join('\n')}`);
