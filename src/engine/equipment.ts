/**
 * Equipment rules (CONTENT04, DS07b-1: weapons). Pure functions over GameState; the
 * reducer calls these, and the UI reads the same functions for previews and reasons.
 */
import { GEAR, ITEMS, LIMITS, MODULES, RARITY_WEIGHT, STARTING_WEAPON, UPGRADES, WEAPONS, isEnabled, type ItemCategory, type ModuleDef, type UpgradeDef, type WeaponDef } from '../content/equipment';
import { SECTOR_KEY } from '../content/enemies';
import { fnv1a } from './ai';
import { applyCaps, log } from './core';
import { SYSTEM_NAMES, type EquipmentState, type GameEvent, type GameState, type PoweredSystem, type SystemId } from './types';

export function freshEquipment(): EquipmentState {
  return { weapon: STARTING_WEAPON, utility: null, upgrades: [], discountSectors: [], gear: {}, gearUsed: [], cargo: {}, stock: {} };
}

export function installedWeapon(s: GameState): WeaponDef {
  return WEAPONS[s.equipment.weapon] ?? WEAPONS[STARTING_WEAPON];
}

export function installedModule(s: GameState): ModuleDef | null {
  return s.equipment.utility ? (MODULES[s.equipment.utility] ?? null) : null;
}

/**
 * Why the installed module cannot be used now, before any target is chosen: host system,
 * power threshold, uses left, cooldown and parts. Target checks happen in the order itself.
 */
export function moduleProblem(s: GameState): string | null {
  const m = installedModule(s);
  if (!m) return 'No utility module installed.';
  const p = m.effect.params;
  const host = s.ship.systems[p.system as SystemId];
  const min = p.minIntegrity ?? 1;
  if (host.integrity < min) return `${m.name} needs ${SYSTEM_NAMES[p.system as SystemId]} integrity ${min} or more (now ${host.integrity}).`;
  if (p.powerSystem) {
    const ps = s.ship.systems[p.powerSystem as PoweredSystem];
    if (ps.power < p.power) return `${m.name} needs ${SYSTEM_NAMES[p.powerSystem as PoweredSystem]} power ${p.power} (now ${ps.power}).`;
  }
  const c = s.combat;
  if (c) {
    if (c.moduleUses >= p.usesPerCombat) return `${m.name} is used up for this fight (${p.usesPerCombat} use${p.usesPerCombat > 1 ? 's' : ''}).`;
    if (c.moduleReadyRound > c.round) return `${m.name} is cooling down: ready in round ${c.moduleReadyRound}.`;
  }
  const parts = p.parts ?? 0;
  if (s.inventory.parts < parts) return `${m.name} needs ${parts} spare part (you have ${s.inventory.parts}).`;
  return null;
}

/** Uses left this fight, for labels. */
export function moduleUsesLeft(s: GameState): number {
  const m = installedModule(s);
  if (!m) return 0;
  return Math.max(0, m.effect.params.usesPerCombat - (s.combat?.moduleUses ?? 0));
}

/** The weapon a fire order refers to (orders from before schema 4 mean the Pulse Laser). */
export function orderWeaponId(o: { weapon?: string }): string {
  return o.weapon ?? STARTING_WEAPON;
}

/** Base damage at the current weapons power, before crew and scan bonuses. 0 = cannot fire. */
export function baseWeaponDamage(w: WeaponDef, power: number): number {
  if (power < w.effect.params.power) return 0;
  return w.effect.params.damage[Math.min(2, power) - 1] ?? 0;
}

export function cargoUnits(s: GameState): number {
  return Object.values(s.equipment.cargo).reduce((n, q) => n + q, 0);
}

// ---------------------------------------------------------------- damage

export interface ShotResult {
  drained: number;
  bypass: number;
  absorbed: number;
  hullDamage: number;
}

/**
 * The pack's damage order: drain min(shield, shieldDrain) without hurting the hull, then
 * min(D, pierce) goes straight to the hull, then remaining shield absorbs the rest.
 * Hull damage = bypass + overflow. Nothing is counted twice.
 */
export function shotAgainst(raw: number, shield: number, w: WeaponDef): ShotResult {
  const p = w.effect.params;
  const drained = Math.min(shield, p.shieldDrain);
  let sh = shield - drained;
  const bypass = Math.min(raw, p.pierce);
  const rest = raw - bypass;
  const absorbed = Math.min(sh, rest);
  sh -= absorbed;
  return { drained, bypass, absorbed, hullDamage: bypass + (rest - absorbed) };
}

// ---------------------------------------------------------------- dock stock

function sectorKey(s: GameState): string {
  return SECTOR_KEY[s.sectorId] ?? s.sectorId;
}

/**
 * Seeded optional stock for this dock: one entry per enabled category, drawn by rarity
 * weight (common 5, uncommon 3, rare 1) from items allowed in this sector. Deterministic
 * from runId and node, so it never rerolls; stored on the first visit.
 */
export function rollStock(s: GameState, nodeId = s.nodeId): Record<string, number> {
  const out: Record<string, number> = {};
  const cats: ItemCategory[] = ['weapon', 'module', 'upgrade', 'consumable', 'gear'];
  for (const cat of cats) {
    const pool = Object.values(ITEMS).filter((i) => i.category === cat && isEnabled(i, !!s.campaign) && i.sectorIds.includes(sectorKey(s)));
    if (!pool.length) continue;
    const total = pool.reduce((n, i) => n + RARITY_WEIGHT[i.rarity], 0);
    let pick = fnv1a(`${s.runId}:${nodeId}:stock:${cat}`) % total;
    const chosen = pool.find((i) => (pick -= RARITY_WEIGHT[i.rarity]) < 0)!;
    out[chosen.id] = cat === 'consumable' ? 2 : 1;
  }
  return out;
}

/** Stock at this dock: the stored stock, or what the first visit will store. */
export function dockStock(s: GameState, nodeId = s.nodeId): Record<string, number> {
  return s.equipment.stock[nodeId] ?? rollStock(s, nodeId);
}

export function ensureStock(s: GameState): void {
  if (!s.equipment.stock[s.nodeId]) s.equipment.stock[s.nodeId] = rollStock(s);
}

// ---------------------------------------------------------------- dock actions

type ShopCheck = (s: GameState) => string | null;

export function buyItemProblem(s: GameState, itemId: string, shopOpen: ShopCheck): string | null {
  const err = shopOpen(s);
  if (err) return err;
  const item = ITEMS[itemId];
  if (!item || !isEnabled(item, !!s.campaign)) return 'That item is not sold here.';
  if (s.debt) return `Pay your ${s.debt} scrap tow debt first.`;
  if ((dockStock(s)[itemId] ?? 0) < 1) return 'Sold out here.';
  if (cargoUnits(s) >= LIMITS.unequippedItemUnits) return `The hold is full (${LIMITS.unequippedItemUnits} items). Sell something first.`;
  if (item.category === 'consumable' && (s.equipment.cargo[itemId] ?? 0) >= LIMITS.maxConsumableStack) return `You can carry at most ${LIMITS.maxConsumableStack} ${item.name}.`;
  if (s.inventory.scrap < item.priceScrap) return `Costs ${item.priceScrap} scrap (you have ${s.inventory.scrap}).`;
  return null;
}

export function buyItem(s: GameState, events: GameEvent[], itemId: string, shopOpen: ShopCheck): string | null {
  const err = buyItemProblem(s, itemId, shopOpen);
  if (err) return err;
  ensureStock(s);
  const item = ITEMS[itemId];
  s.inventory.scrap -= item.priceScrap;
  s.equipment.stock[s.nodeId][itemId] -= 1;
  s.equipment.cargo[itemId] = (s.equipment.cargo[itemId] ?? 0) + 1;
  log(s, events, `Bought ${item.name} for ${item.priceScrap} scrap. It is in the hold (${cargoUnits(s)}/${LIMITS.unequippedItemUnits}).`, 'good');
  return null;
}

export function sellItemProblem(s: GameState, itemId: string, shopOpen: ShopCheck): string | null {
  const err = shopOpen(s);
  if (err) return err;
  if (!ITEMS[itemId]) return 'Unknown item.';
  if ((s.equipment.cargo[itemId] ?? 0) < 1) {
    if (s.equipment.weapon === itemId) return 'Installed: install another weapon first, then sell this one from the hold.';
    if (s.equipment.utility === itemId) return 'Installed: remove the module to the hold first.';
    if (s.equipment.upgrades.includes(itemId)) return 'Installed: remove the upgrade to the hold first.';
    if (Object.values(s.equipment.gear).includes(itemId)) return 'Worn by the crew: take it to the hold first.';
    return 'Not in the hold.';
  }
  return null;
}

export function sellItem(s: GameState, events: GameEvent[], itemId: string, shopOpen: ShopCheck): string | null {
  const err = sellItemProblem(s, itemId, shopOpen);
  if (err) return err;
  const item = ITEMS[itemId];
  s.equipment.cargo[itemId] -= 1;
  if (!s.equipment.cargo[itemId]) delete s.equipment.cargo[itemId];
  s.inventory.scrap += item.sellScrap;
  log(s, events, `Sold ${item.name} for ${item.sellScrap} scrap.`);
  return null;
}

export function installProblem(s: GameState, itemId: string, shopOpen: ShopCheck): string | null {
  const err = shopOpen(s);
  if (err) return 'Hardware can only be changed at a dock.';
  const item = ITEMS[itemId];
  if (!item || !isEnabled(item) || !['weapon', 'module', 'upgrade'].includes(item.category)) return 'That cannot be installed.';
  if ((s.equipment.cargo[itemId] ?? 0) < 1) return 'Not in the hold.';
  if (item.category === 'upgrade') {
    if (s.equipment.upgrades.includes(itemId)) return 'That upgrade is already installed.';
    if (!upgradeSwapTarget(s, itemId) && s.equipment.upgrades.length >= LIMITS.upgradeSlots) {
      return `Both upgrade mounts are in use (${s.equipment.upgrades.map((id) => ITEMS[id].name).join(', ')}). Remove one first.`;
    }
  }
  if (item.category === 'weapon' && s.equipment.weapon === itemId) return 'That weapon is already installed.';
  if (item.category === 'module' && s.equipment.utility === itemId) return 'That module is already installed.';
  return null;
}

/** Atomic swap: the new weapon leaves the hold and the old one goes into it. Never unarmed. */
export function installItem(s: GameState, events: GameEvent[], itemId: string, shopOpen: ShopCheck): string | null {
  const err = installProblem(s, itemId, shopOpen);
  if (err) return err;
  if (ITEMS[itemId].category === 'upgrade') return installUpgrade(s, events, itemId);
  const isModule = ITEMS[itemId].category === 'module';
  const old = isModule ? s.equipment.utility : s.equipment.weapon;
  s.equipment.cargo[itemId] -= 1;
  if (!s.equipment.cargo[itemId]) delete s.equipment.cargo[itemId];
  if (old) s.equipment.cargo[old] = (s.equipment.cargo[old] ?? 0) + 1;
  if (isModule) s.equipment.utility = itemId;
  else s.equipment.weapon = itemId;
  log(s, events, `Installed ${ITEMS[itemId].name}.${old ? ` ${ITEMS[old].name} goes to the hold.` : ''}`, 'good');
  return null;
}

/** An installed upgrade on the same mount, which installing `itemId` would replace. */
export function upgradeSwapTarget(s: GameState, itemId: string): string | null {
  const slot = UPGRADES[itemId]?.slot;
  return s.equipment.upgrades.find((id) => UPGRADES[id]?.slot === slot) ?? null;
}

function installUpgrade(s: GameState, events: GameEvent[], itemId: string): string | null {
  const old = upgradeSwapTarget(s, itemId);
  s.equipment.cargo[itemId] -= 1;
  if (!s.equipment.cargo[itemId]) delete s.equipment.cargo[itemId];
  if (old) {
    s.equipment.upgrades = s.equipment.upgrades.filter((id) => id !== old);
    s.equipment.cargo[old] = (s.equipment.cargo[old] ?? 0) + 1;
  }
  s.equipment.upgrades.push(itemId);
  applyCaps(s, events);
  log(s, events, `Installed ${ITEMS[itemId].name}.${old ? ` ${ITEMS[old].name} goes to the hold.` : ''}`, 'good');
  return null;
}

export function removeUpgradeProblem(s: GameState, itemId: string, shopOpen: ShopCheck): string | null {
  if (shopOpen(s)) return 'Hardware can only be changed at a dock.';
  if (!s.equipment.upgrades.includes(itemId)) return 'That upgrade is not installed.';
  if (cargoUnits(s) >= LIMITS.unequippedItemUnits) return `The hold is full (${LIMITS.unequippedItemUnits} items).`;
  return null;
}

/** Remove an upgrade to the hold. Its capacity goes and current values are clamped. */
export function removeUpgrade(s: GameState, events: GameEvent[], itemId: string, shopOpen: ShopCheck): string | null {
  const err = removeUpgradeProblem(s, itemId, shopOpen);
  if (err) return err;
  s.equipment.upgrades = s.equipment.upgrades.filter((id) => id !== itemId);
  s.equipment.cargo[itemId] = (s.equipment.cargo[itemId] ?? 0) + 1;
  applyCaps(s, events);
  log(s, events, `Removed ${ITEMS[itemId].name} to the hold.`);
  return null;
}

export function removeProblem(s: GameState, shopOpen: ShopCheck): string | null {
  if (shopOpen(s)) return 'Hardware can only be changed at a dock.';
  if (!s.equipment.utility) return 'No utility module installed.';
  if (cargoUnits(s) >= LIMITS.unequippedItemUnits) return `The hold is full (${LIMITS.unequippedItemUnits} items).`;
  return null;
}

/** Take the utility module out to the hold. (A weapon can only be swapped, never removed.) */
export function removeModule(s: GameState, events: GameEvent[], shopOpen: ShopCheck): string | null {
  const err = removeProblem(s, shopOpen);
  if (err) return err;
  const id = s.equipment.utility!;
  s.equipment.utility = null;
  s.equipment.cargo[id] = (s.equipment.cargo[id] ?? 0) + 1;
  log(s, events, `Removed ${ITEMS[id].name} to the hold.`);
  return null;
}

export function weaponSummary(w: WeaponDef): string {
  const p = w.effect.params;
  const dmg = p.power === 2 ? `${p.damage[1]} damage (needs weapons power 2)` : `${p.damage[0]}/${p.damage[1]} damage at power 1/2`;
  const bits = [
    dmg,
    `${p.cp} CP`,
    p.pierce ? `pierces ${p.pierce}` : '',
    p.shieldDrain ? `drains ${p.shieldDrain} shield` : '',
    p.systemDamage ? `−${p.systemDamage} system integrity on a hull hit` : 'hull only',
    p.ion ? 'ion: a hull hit cancels an interruptible enemy attack this round' : '',
    p.cooldown ? `then skips ${p.cooldown} round` : '',
    p.parts ? `uses ${p.parts} spare part per shot` : '',
  ].filter(Boolean);
  return `${bits.join('; ')}.`;
}

const HOST_TEXT = (m: ModuleDef): string => {
  const p = m.effect.params;
  const host = `needs ${SYSTEM_NAMES[p.system as SystemId]} integrity ${p.minIntegrity ?? 1}+`;
  return p.powerSystem ? `${host} and ${SYSTEM_NAMES[p.powerSystem as PoweredSystem]} power ${p.power}` : host;
};

const EFFECT_TEXT: Record<string, (a: number) => string> = {
  repair_integrity: (a) => `repairs ${a} integrity in a chosen room (not a destroyed reactor)`,
  shield_restore: (a) => `restores ${a} shield before the enemy acts`,
  incoming_reduce: (a) => `reduces the enemy's attack this round by ${a}; replaces Brace`,
  scan_extended: (a) => `reveals the next ${a} enemy intents (no damage mark)`,
  oxygen_restore: (a) => `restores ${a} oxygen`,
  heal: (a) => `heals ${a} HP on one injured crew member, and can revive someone incapacitated`,
  mark: (a) => `marks the enemy: +${a} damage on your next shot before the end of next round (no intents revealed)`,
  clear_fire: () => 'puts out one fire, with no crew or parts',
  clear_breach: () => 'seals one breach, with no crew or parts (does not repair integrity)',
  divert_extended: (a) => `moves up to ${a} power at once between systems`,
};

export function moduleSummary(m: ModuleDef): string {
  const p = m.effect.params;
  const bits = [
    EFFECT_TEXT[m.effect.kind](p.amount),
    `${p.cp} CP`,
    `${p.usesPerCombat} use${p.usesPerCombat > 1 ? 's' : ''} per fight`,
    p.cooldown ? `then skips ${p.cooldown} round` : '',
    p.parts ? `uses ${p.parts} spare part` : '',
    HOST_TEXT(m),
  ].filter(Boolean);
  const s = bits.join('; ');
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
}

const UPGRADE_TEXT: Record<string, (u: UpgradeDef) => string> = {
  hull_cap: (u) => `+${u.effect.params.amount} maximum hull. The new hull starts empty: repair it at a dock`,
  shield_cap: (u) => `+${u.effect.params.amount} maximum shield; regeneration speed unchanged`,
  oxygen_cap: (u) => `+${u.effect.params.amount} maximum oxygen; no extra generation`,
  reactor_cap: (u) => `+${u.effect.params.amount} reactor power, only while the reactor is at full integrity (${u.effect.params.minIntegrity ?? 3})`,
  first_hull_reduce: (u) => `the first hull damage you take in each fight is reduced by ${u.effect.params.amount}, after shields`,
  shield_regen: (u) => `+${u.effect.params.amount} shield regeneration per combat round, only at shield power ${u.effect.params.power ?? 1}`,
  first_shield_restore: (u) => `once per fight, after normal regeneration, restores up to ${u.effect.params.amount} shield while shields are powered and below full`,
  travel_discount: (u) => `once per sector, choose to make a normal jump cost ${u.effect.params.amount} less fuel (not retreats; not with the Navigator discount on the same jump)`,
  evade_bonus: (u) => `Evade reduces ${u.effect.params.amount} more damage, only at engine power ${u.effect.params.power ?? 1}`,
  oxygen_regen: (u) => `+${u.effect.params.amount} oxygen per combat round while life support works (not during jumps)`,
  treat_bonus: (u) => `+${u.effect.params.amount} HP on normal Treat while the medbay is powered (not drone healing)`,
};

const MOUNT_NAMES: Record<string, string> = { hull: 'Hull', shields: 'Shields', engines: 'Engines', life_support: 'Life support', reactor: 'Reactor', medbay: 'Medbay' };

export function upgradeSummary(u: UpgradeDef): string {
  const t = UPGRADE_TEXT[u.effect.kind](u);
  return `${MOUNT_NAMES[u.slot]} mount: ${t}.`;
}

// ---------------------------------------------------------------- crew gear (DS07b-5)

export function equipGearProblem(s: GameState, itemId: string, crewId: string, shopOpen: ShopCheck): string | null {
  if (shopOpen(s)) return 'Gear can only be changed at a dock.';
  const g = GEAR[itemId];
  if (!g || !isEnabled(g, !!s.campaign)) return 'That is not crew gear.';
  if ((s.equipment.cargo[itemId] ?? 0) < 1) return 'Not in the hold.';
  const c = s.crew.find((x) => x.id === crewId);
  if (!c || c.status === 'dead') return 'Choose a living crew member.';
  if (s.equipment.gear[crewId] === itemId) return `${c.name} already wears ${g.name}.`;
  return null;
}

/** Atomic swap: the gear leaves the hold; the wearer's old gear, if any, goes into it. */
export function equipGear(s: GameState, events: GameEvent[], itemId: string, crewId: string, shopOpen: ShopCheck): string | null {
  const err = equipGearProblem(s, itemId, crewId, shopOpen);
  if (err) return err;
  const c = s.crew.find((x) => x.id === crewId)!;
  const old = s.equipment.gear[crewId];
  s.equipment.cargo[itemId] -= 1;
  if (!s.equipment.cargo[itemId]) delete s.equipment.cargo[itemId];
  if (old) s.equipment.cargo[old] = (s.equipment.cargo[old] ?? 0) + 1;
  s.equipment.gear[crewId] = itemId;
  log(s, events, `${c.name} now wears ${GEAR[itemId].name}.${old ? ` ${ITEMS[old].name} goes to the hold.` : ''}`, 'good');
  return null;
}

export function removeGearProblem(s: GameState, crewId: string, shopOpen: ShopCheck): string | null {
  if (shopOpen(s)) return 'Gear can only be changed at a dock.';
  if (!s.equipment.gear[crewId]) return 'Nothing to take.';
  if (cargoUnits(s) >= LIMITS.unequippedItemUnits) return `The hold is full (${LIMITS.unequippedItemUnits} items).`;
  return null;
}

/** Take gear to the hold; for a dead crew member this is the one-time recovery. */
export function removeGear(s: GameState, events: GameEvent[], crewId: string, shopOpen: ShopCheck): string | null {
  const err = removeGearProblem(s, crewId, shopOpen);
  if (err) return err;
  const id = s.equipment.gear[crewId];
  const c = s.crew.find((x) => x.id === crewId);
  delete s.equipment.gear[crewId];
  s.equipment.cargo[id] = (s.equipment.cargo[id] ?? 0) + 1;
  log(s, events, c?.status === 'dead' ? `Recovered ${ITEMS[id].name} from ${c.name}'s effects.` : `${c?.name ?? 'Crew'} hands ${ITEMS[id].name} to the hold.`);
  return null;
}
