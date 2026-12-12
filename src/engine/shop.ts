/**
 * Dock prices and stock, shared by the reducer, the stranding check and the UI so that
 * "can I still buy fuel here?" is always answered by the same rules the shop uses.
 */
import { conscious, traitActive } from './core';
import type { GameState, ShopItem } from './types';

export const PRICES = { fuel: 2, supplies: 1, parts: 3, hull: 1, recruit: 8, sellParts: 1 };
export const STOCK: Record<ShopItem, number> = { fuel: 6, supplies: 6, parts: 3, hull: 99, recruit: 1 };

/** Price of the next unit, given what has been bought on this visit. */
function unitPrice(s: GameState, item: ShopItem, boughtAnything: boolean): number {
  let p = PRICES[item];
  // Negotiator and Vesper's Broker share the purchase stack group: one discount (CONTENT02).
  const neg = conscious(s).find((c) => c.perks.includes('negotiator') || (c.trait === 'broker' && traitActive(c)));
  if (neg && !boughtAnything) p = Math.max(0, p - 1);
  if (s.factionStanding.haulers >= 2 && item !== 'hull') p = Math.max(1, p - 1);
  return p;
}

/** Price of the next single unit of `item` at this dock. */
export function shopPrice(s: GameState, item: ShopItem): number {
  return unitPrice(s, item, !!s.encounter && Object.keys(s.encounter.bought).length > 0);
}

/** Exact total for buying `qty` units in one purchase (discounts applied per unit as the shop does). */
export function purchaseCost(s: GameState, item: ShopItem, qty: number): number {
  let bought = !!s.encounter && Object.keys(s.encounter.bought).length > 0;
  let total = 0;
  for (let k = 0; k < qty; k++) {
    total += unitPrice(s, item, bought);
    bought = true;
  }
  return total;
}

export function stockLeft(s: GameState, item: ShopItem): number {
  return STOCK[item] - (s.encounter?.bought[item] ?? 0);
}

/**
 * Could the player get `need` fuel at this dock using every legitimate means: paying any
 * tow debt, selling all spare parts, then buying fuel within stock at the real prices?
 */
export function dockCanSupplyFuel(s: GameState, need: number): boolean {
  if (need <= 0) return true;
  if (stockLeft(s, 'fuel') < need) return false;
  const funds = s.inventory.scrap + s.inventory.parts * PRICES.sellParts - s.debt;
  return funds >= purchaseCost(s, 'fuel', need);
}
