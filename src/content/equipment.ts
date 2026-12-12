/**
 * Equipment. Definitions come from CONTENT04 (content/dead-signal/equipment.content04.json),
 * imported unchanged and validated at load.
 *
 * The pack asks for incremental integration: a category is only offered in game once its
 * effect handlers and UI are tested. DS07b-1 enabled weapons, DS07b-2 utility modules,
 * DS07b-3 ship upgrades, DS07b-4 consumables and DS07b-5 crew gear;
 * the other categories stay in the data but are never stocked, bought or shown until
 * their own milestone.
 */
import pack from '../../content/dead-signal/equipment.content04.json' with { type: 'json' };

/** Ship systems, kept here so the content layer does not import the engine. */
const SYSTEM_KEYS = ['bridge', 'weapons', 'engines', 'shields', 'life_support', 'reactor', 'medbay', 'cargo'];
const POWERED_KEYS = ['weapons', 'engines', 'shields', 'life_support', 'medbay'];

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

export type ModuleKind =
  | 'repair_integrity'
  | 'shield_restore'
  | 'incoming_reduce'
  | 'scan_extended'
  | 'oxygen_restore'
  | 'heal'
  | 'mark'
  | 'clear_fire'
  | 'clear_breach'
  | 'divert_extended';

export const MODULE_KINDS: readonly ModuleKind[] = [
  'repair_integrity', 'shield_restore', 'incoming_reduce', 'scan_extended', 'oxygen_restore',
  'heal', 'mark', 'clear_fire', 'clear_breach', 'divert_extended',
];

export interface ModuleParams {
  /** Command points per use. */
  cp: number;
  /** Host system: needs integrity of at least `minIntegrity` (default 1). */
  system: string;
  minIntegrity?: number;
  /** System whose allocated power must reach `power` (a threshold, not a cost); null = none. */
  powerSystem: string | null;
  power: number;
  /** Spare parts per use (default 0). */
  parts?: number;
  amount: number;
  /** Rounds unavailable after a use (1 = skips the next round). */
  cooldown: number;
  usesPerCombat: number;
}

export type UpgradeKind =
  | 'hull_cap'
  | 'shield_cap'
  | 'oxygen_cap'
  | 'reactor_cap'
  | 'first_hull_reduce'
  | 'shield_regen'
  | 'first_shield_restore'
  | 'travel_discount'
  | 'evade_bonus'
  | 'oxygen_regen'
  | 'treat_bonus';

export const UPGRADE_KINDS: readonly UpgradeKind[] = [
  'hull_cap', 'shield_cap', 'oxygen_cap', 'reactor_cap', 'first_hull_reduce', 'shield_regen',
  'first_shield_restore', 'travel_discount', 'evade_bonus', 'oxygen_regen', 'treat_bonus',
];

export interface UpgradeParams {
  amount: number;
  /** Power the slot's system needs for the effect (threshold). */
  power?: number;
  /** Reactor integrity needed (reactor_cap). */
  minIntegrity?: number;
  /** Uses per sector (travel_discount). */
  usesPerSector?: number;
  minFuel?: number;
  /** New capacity starts empty (cap upgrades). */
  initialFill?: number;
}

export type ConsumableKind =
  | 'hull_restore'
  | 'oxygen_restore'
  | 'heal'
  | 'morale_restore'
  | 'fatigue_reduce'
  | 'repair_integrity'
  | 'clear_fire'
  | 'clear_breach'
  | 'shield_restore';

export const CONSUMABLE_KINDS: readonly ConsumableKind[] = [
  'hull_restore', 'oxygen_restore', 'heal', 'morale_restore', 'fatigue_reduce',
  'repair_integrity', 'clear_fire', 'clear_breach', 'shield_restore',
];

export interface ConsumableParams {
  amount: number;
  /** bridge: outside combat only; combat: in combat only; either: both. */
  phase: 'bridge' | 'combat' | 'either';
  /** Command points in combat (0 for bridge-only items). */
  cp: number;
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

export interface ModuleDef extends ItemDef {
  category: 'module';
  effect: { kind: ModuleKind; params: ModuleParams };
}

export interface UpgradeDef extends ItemDef {
  category: 'upgrade';
  /** The system mount it uses: at most one upgrade per system. */
  slot: 'hull' | 'shields' | 'engines' | 'life_support' | 'reactor' | 'medbay';
  effect: { kind: UpgradeKind; params: UpgradeParams };
}

export type GearKind =
  | 'evade_bonus'
  | 'first_attack_bonus'
  | 'first_repair_bonus'
  | 'treat_bonus'
  | 'hazard_detail'
  | 'skill_check_bonus'
  | 'first_crew_damage_reduce'
  | 'first_fatigue_reduce'
  | 'first_morale_reduce';

export const GEAR_KINDS: readonly GearKind[] = [
  'evade_bonus', 'first_attack_bonus', 'first_repair_bonus', 'treat_bonus', 'hazard_detail',
  'skill_check_bonus', 'first_crew_damage_reduce', 'first_fatigue_reduce', 'first_morale_reduce',
];

/**
 * Gear effects with a hook in the current content. `hazard_detail` needs authored extra route
 * details and `skill_check_bonus` needs crew-chosen skill checks; the current sectors have
 * neither, and the pack says gear must not invent knowledge. Gear with those effects is
 * never stocked until content that uses it exists, so nobody can buy an item that does nothing.
 */
export const LIVE_GEAR_KINDS: readonly GearKind[] = [
  'evade_bonus', 'first_attack_bonus', 'first_repair_bonus', 'treat_bonus',
  'first_crew_damage_reduce', 'first_fatigue_reduce', 'first_morale_reduce',
];

export interface GearParams {
  amount: number;
  /** Station the wearer must be assigned to, conscious, for the bonus. */
  station?: 'bridge' | 'weapons';
  /** Engine power threshold (Pilot Harness). */
  power?: number;
  skill?: string;
  usesPerSector?: number;
}

export interface GearDef extends ItemDef {
  category: 'gear';
  effect: { kind: GearKind; params: GearParams };
}

export interface ConsumableDef extends ItemDef {
  category: 'consumable';
  effect: { kind: ConsumableKind; params: ConsumableParams };
}

/** Categories that are live in game. Others are data only until their milestone. */
export const ENABLED_CATEGORIES: readonly ItemCategory[] = ['weapon', 'module', 'upgrade', 'consumable', 'gear'];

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

export const MODULES: Record<string, ModuleDef> = Object.fromEntries(
  Object.values(ITEMS).filter((i): i is ModuleDef => i.category === 'module').map((m) => [m.id, m]),
);

export const UPGRADES: Record<string, UpgradeDef> = Object.fromEntries(
  Object.values(ITEMS).filter((i): i is UpgradeDef => i.category === 'upgrade').map((u) => [u.id, u]),
);

export const CONSUMABLES: Record<string, ConsumableDef> = Object.fromEntries(
  Object.values(ITEMS).filter((i): i is ConsumableDef => i.category === 'consumable').map((c) => [c.id, c]),
);

export const GEAR: Record<string, GearDef> = Object.fromEntries(
  Object.values(ITEMS).filter((i): i is GearDef => i.category === 'gear').map((g) => [g.id, g]),
);

/**
 * Is the item live? `campaign`: the three-sector campaign, whose pack encounters make
 * skill checks, so skill-check gear does something there (DS07c-3); in the Drift slice it
 * would not, so it is not sold.
 */
export function isEnabled(item: ItemDef, campaign = false): boolean {
  if (item.category === 'gear') {
    const kind = item.effect.kind as GearKind;
    return LIVE_GEAR_KINDS.includes(kind) || (campaign && kind === 'skill_check_bonus');
  }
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
    if (i.category === 'module') {
      const m = i.effect.params as unknown as ModuleParams;
      if (!MODULE_KINDS.includes(i.effect.kind as ModuleKind)) errs.push(`${p}: unknown module effect ${i.effect.kind}`);
      if (i.slot !== 'utility') errs.push(`${p}: modules go in the utility slot`);
      if (![1, 2].includes(m.cp)) errs.push(`${p}: cp must be 1 or 2`);
      if (!SYSTEM_KEYS.includes(m.system)) errs.push(`${p}: unknown host system ${m.system}`);
      if (m.powerSystem !== null && !POWERED_KEYS.includes(m.powerSystem)) errs.push(`${p}: power system must be a powered system or null`);
      if (m.powerSystem === null && m.power !== 0) errs.push(`${p}: power must be 0 with no power system`);
      for (const k of ['power', 'amount', 'cooldown', 'usesPerCombat'] as const) {
        if (!Number.isInteger(m[k]) || m[k] < 0) errs.push(`${p}: ${k} must be a whole number of 0 or more`);
      }
      if (m.amount < 1 || m.usesPerCombat < 1) errs.push(`${p}: amount and uses must be at least 1`);
      if (m.parts !== undefined && (!Number.isInteger(m.parts) || m.parts < 0)) errs.push(`${p}: parts must be 0 or more`);
      if (m.minIntegrity !== undefined && (!Number.isInteger(m.minIntegrity) || m.minIntegrity < 1 || m.minIntegrity > 3)) errs.push(`${p}: minIntegrity must be 1 to 3`);
    }
    if (i.category === 'upgrade') {
      const u = i.effect.params as unknown as UpgradeParams;
      if (!UPGRADE_KINDS.includes(i.effect.kind as UpgradeKind)) errs.push(`${p}: unknown upgrade effect ${i.effect.kind}`);
      if (!['hull', 'shields', 'engines', 'life_support', 'reactor', 'medbay'].includes(i.slot)) errs.push(`${p}: unknown upgrade mount ${i.slot}`);
      if (!Number.isInteger(u.amount) || u.amount < 1) errs.push(`${p}: amount must be at least 1`);
      if (u.power !== undefined && (!Number.isInteger(u.power) || u.power < 1 || u.power > 2)) errs.push(`${p}: power must be 1 or 2`);
      if (u.initialFill !== undefined && u.initialFill !== 0) errs.push(`${p}: new capacity must start empty`);
    }
    if (i.category === 'gear') {
      const g = i.effect.params as unknown as GearParams;
      if (!GEAR_KINDS.includes(i.effect.kind as GearKind)) errs.push(`${p}: unknown gear effect ${i.effect.kind}`);
      if (i.slot !== 'crew') errs.push(`${p}: gear must use the crew slot`);
      if (!Number.isInteger(g.amount) || g.amount < 1) errs.push(`${p}: amount must be at least 1`);
      if (g.station !== undefined && !['bridge', 'weapons'].includes(g.station)) errs.push(`${p}: unsupported gear station ${g.station}`);
    }
    if (i.category === 'consumable') {
      const c = i.effect.params as unknown as ConsumableParams;
      if (!CONSUMABLE_KINDS.includes(i.effect.kind as ConsumableKind)) errs.push(`${p}: unknown consumable effect ${i.effect.kind}`);
      if (!['bridge', 'combat', 'either'].includes(c.phase)) errs.push(`${p}: phase must be bridge, combat or either`);
      if (c.phase === 'bridge' ? c.cp !== 0 : c.cp < 1 || c.cp > 2) errs.push(`${p}: cp must be 0 for bridge items and 1–2 for combat items`);
      if (!Number.isInteger(c.amount) || c.amount < 1) errs.push(`${p}: amount must be at least 1`);
      if (i.effect.kind === 'hull_restore' && c.phase !== 'bridge') errs.push(`${p}: hull restore is bridge only`);
    }
  }
  if (!ids.has(STARTING_WEAPON) || ITEMS[STARTING_WEAPON]?.category !== 'weapon') errs.push('starting weapon is not a weapon');
  const pl = WEAPONS.pulse_laser?.effect.params;
  if (!pl || pl.damage[0] !== 3 || pl.damage[1] !== 5 || pl.cp !== 1) errs.push('pulse laser must keep the baseline 3/5 damage at 1 CP');
  return errs;
}

const problems = validateEquipment();

if (problems.length) throw new Error(`CONTENT04 equipment pack is invalid:\n${problems.join('\n')}`);
