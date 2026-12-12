/**
 * Equipment rules (CONTENT04, DS07b-1: weapons). Pure functions over GameState; the
 * reducer calls these, and the UI reads the same functions for previews and reasons.
 */
import { ITEMS, LIMITS, RARITY_WEIGHT, STARTING_WEAPON, WEAPONS, isEnabled, type ItemCategory, type WeaponDef } from '../content/equipment';
import { SECTOR_KEY } from '../content/enemies';
import { fnv1a } from './ai';
import { log } from './core';
import type { EquipmentState, GameEvent, GameState } from './types';

export function freshEquipment(): EquipmentState {
  return { weapon: STARTING_WEAPON, cargo: {}, stock: {} };
}

export function installedWeapon(s: GameState): WeaponDef {
  return WEAPONS[s.equipment.weapon] ?? WEAPONS[STARTING_WEAPON];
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
    const pool = Object.values(ITEMS).filter((i) => i.category === cat && isEnabled(i) && i.sectorIds.includes(sectorKey(s)));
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
  if (!item || !isEnabled(item)) return 'That item is not sold here.';
  if (s.debt) return `Pay your ${s.debt} scrap tow debt first.`;
  if ((dockStock(s)[itemId] ?? 0) < 1) return 'Sold out here.';
  if (cargoUnits(s) >= LIMITS.unequippedItemUnits) return `The hold is full (${LIMITS.unequippedItemUnits} items). Sell something first.`;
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
  if ((s.equipment.cargo[itemId] ?? 0) < 1) return s.equipment.weapon === itemId ? 'Installed: install another weapon first, then sell this one from the hold.' : 'Not in the hold.';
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
  if (!item || item.category !== 'weapon' || !isEnabled(item)) return 'That cannot be installed as a weapon.';
  if ((s.equipment.cargo[itemId] ?? 0) < 1) return 'Not in the hold.';
  if (s.equipment.weapon === itemId) return 'That weapon is already installed.';
  return null;
}

/** Atomic swap: the new weapon leaves the hold and the old one goes into it. Never unarmed. */
export function installItem(s: GameState, events: GameEvent[], itemId: string, shopOpen: ShopCheck): string | null {
  const err = installProblem(s, itemId, shopOpen);
  if (err) return err;
  const old = s.equipment.weapon;
  s.equipment.cargo[itemId] -= 1;
  if (!s.equipment.cargo[itemId]) delete s.equipment.cargo[itemId];
  s.equipment.cargo[old] = (s.equipment.cargo[old] ?? 0) + 1;
  s.equipment.weapon = itemId;
  log(s, events, `Installed ${ITEMS[itemId].name}. ${ITEMS[old].name} goes to the hold.`, 'good');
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
