/** DS07b-1: CONTENT04 weapons, dock stock and hardware swaps. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { canQueue, orderCost, projectRound, startCombat, weaponDamage } from '../../src/engine/combat';
import { cargoUnits, dockStock, rollStock, shotAgainst } from '../../src/engine/equipment';
import { Rng } from '../../src/engine/rng';
import { ENCOUNTERS } from '../../src/content/encounters';
import { ITEMS, LIMITS, WEAPONS, validateEquipment } from '../../src/content/equipment';
import { SCHEMA_VERSION, type FireTarget, type GameAction, type GameState } from '../../src/engine/types';
import { unwrap, validateState, wrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

const narrows = () => {
  let s = newGame({ seed: 42, difficulty: 'standard' });
  s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  return run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
};

/** In combat with a weapon installed, weapons at `power`, no gunner bonuses. */
function armed(weapon: string, power: number, enemy = 'raider'): GameState {
  const s = newGame({ seed: 7, difficulty: 'standard' });
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.weapon = weapon;
  s.ship.systems.weapons.power = power;
  for (const c of s.crew) if (c.station === 'weapons') c.station = null;
  startCombat(s, [], enemy, new Rng(s.rngState));
  return s;
}

const fire = (weapon: string, target: FireTarget = 'hull'): GameAction => ({
  type: 'QUEUE',
  order: { kind: 'fire', target, weapon },
});

/** In a dock's shop scene at Lantern Yard with some scrap. */
function docked(scrap = 50): GameState {
  const s = newGame({ seed: 99, difficulty: 'standard' });
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'encounter';
  s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  expect(ENCOUNTERS.dock_lantern.scenes.shop.shop).toBe(true);
  s.inventory.scrap = scrap;
  return s;
}

describe('CONTENT04 pack', () => {
  it('loads unchanged and passes validation: 60 items, 12 weapons', () => {
    expect(validateEquipment()).toEqual([]);
    expect(Object.keys(ITEMS)).toHaveLength(60);
    expect(Object.keys(WEAPONS)).toHaveLength(12);
  });
  it('rejects a bad weapon (ion with system damage, wrong sell price)', () => {
    const bad = structuredClone(WEAPONS.ion_disruptor);
    bad.effect.params.systemDamage = 1;
    bad.sellScrap = 99;
    const errs = validateEquipment([...Object.values(ITEMS).filter((i) => i.id !== bad.id), bad]);
    expect(errs.some((e) => e.includes('ion weapons never damage systems'))).toBe(true);
    expect(errs.some((e) => e.includes('sell price'))).toBe(true);
  });
});

describe('baseline unchanged', () => {
  it('a new game has the Pulse Laser and an empty hold', () => {
    const s = newGame({ seed: 1, difficulty: 'standard' });
    expect(s.equipment).toEqual({ weapon: 'pulse_laser', utility: null, upgrades: [], discountSectors: [], gear: {}, gearUsed: [], cargo: {}, stock: {} });
    expect(s.schemaVersion).toBe(SCHEMA_VERSION);
  });
  it('training raider first round: Fire (no weapon id) at weapons + Brace gives the original result', () => {
    let s = narrows();
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } }, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    const c = s.combat!;
    expect([c.enemy.hull, c.enemy.systems.weapons, c.enemy.shield, s.ship.shield]).toEqual([8, 1, 1, 4]);
  });
  it('an explicit pulse_laser order is identical to the legacy order', () => {
    const a = run(narrows(), { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } }, { type: 'COMMIT' });
    const b = run(narrows(), fire('pulse_laser', 'weapons'), { type: 'COMMIT' });
    expect(b.combat!.enemy).toEqual(a.combat!.enemy);
    expect(b.ship).toEqual(a.ship);
  });
});

describe('damage order: drain, pierce, absorb (never double-counted)', () => {
  const W = WEAPONS;
  it.each([
    // weapon, raw, shield → drained, bypass, absorbed, hull
    ['pulse_laser', 5, 2, 0, 0, 2, 3],
    ['needle_laser', 3, 2, 0, 1, 2, 1],
    ['needle_laser', 3, 0, 0, 1, 0, 3],
    ['scatter_laser', 4, 2, 1, 0, 1, 3],
    ['ion_disruptor', 2, 2, 2, 0, 0, 2],
    ['piercing_rail', 5, 4, 0, 2, 3, 2],
    ['phase_lance', 7, 9, 0, 4, 3, 4],
    ['phase_lance', 3, 9, 0, 3, 0, 3],
    ['breaker_beam', 3, 3, 3, 0, 0, 3],
    ['breaker_beam', 3, 6, 4, 0, 2, 1],
  ] as const)('%s raw %i vs shield %i', (id, raw, shield, drained, bypass, absorbed, hull) => {
    const r = shotAgainst(raw, shield, W[id]);
    expect(r).toEqual({ drained, bypass, absorbed, hullDamage: hull });
    expect(r.hullDamage).toBeLessThanOrEqual(raw);
    expect(r.drained + r.absorbed).toBeLessThanOrEqual(shield);
  });
});

describe('all 12 weapons at power 0, 1 and 2', () => {
  for (const w of Object.values(WEAPONS)) {
    const p = w.effect.params;
    for (const power of [0, 1, 2]) {
      it(`${w.id} at weapons power ${power}`, () => {
        const s = armed(w.id, power);
        s.inventory.parts = 5;
        const err = canQueue(s, { kind: 'fire', target: 'hull', weapon: w.id });
        if (power < p.power) {
          expect(err).toMatch(power === 0 ? /no power/ : /needs weapons power/);
          return;
        }
        expect(err).toBeNull();
        expect(weaponDamage(s).dmg).toBe(p.damage[power - 1]);
        expect(orderCost({ kind: 'fire', target: 'hull', weapon: w.id })).toBe(p.cp);
        const before = { hull: s.combat!.enemy.hull, shield: s.combat!.enemy.shield, parts: s.inventory.parts };
        const after = run(s, fire(w.id), { type: 'COMMIT' });
        const shot = shotAgainst(p.damage[power - 1], before.shield, w);
        expect(after.combat?.enemy.hull ?? 0).toBe(Math.max(0, before.hull - shot.hullDamage));
        expect(after.inventory.parts).toBe(before.parts - p.parts);
        if (after.combat) expect(after.combat.weaponReadyRound).toBe(p.cooldown ? 1 + 1 + p.cooldown : 0);
      });
    }
  }
});

describe('weapon rules', () => {
  it('a destroyed weapons system cannot fire any weapon', () => {
    for (const id of Object.keys(WEAPONS)) {
      const s = armed(id, 2);
      s.ship.systems.weapons.integrity = 0;
      expect(canQueue(s, { kind: 'fire', target: 'hull', weapon: id })).toMatch(/destroyed/);
    }
  });
  it('the order must name the installed weapon', () => {
    const s = armed('needle_laser', 1);
    expect(canQueue(s, { kind: 'fire', target: 'hull' })).toMatch(/Needle Laser is installed/);
    expect(canQueue(s, { kind: 'fire', target: 'hull', weapon: 'needle_laser' })).toBeNull();
  });
  it('a parts-using weapon needs parts and uses them only on commit', () => {
    const s = armed('salvage_cannon', 1);
    s.inventory.parts = 0;
    expect(canQueue(s, { kind: 'fire', target: 'hull', weapon: 'salvage_cannon' })).toMatch(/spare part/);
    s.inventory.parts = 1;
    const q = run(s, fire('salvage_cannon'));
    expect(q.inventory.parts).toBe(1);
    projectRound(q);
    expect(q.inventory.parts).toBe(1);
    expect(run(q, { type: 'UNDO' }).inventory.parts).toBe(1);
    expect(run(q, { type: 'COMMIT' }).inventory.parts).toBe(0);
  });
  it('cooldown 1: fired in round 1, unavailable in round 2, ready in round 3', () => {
    let s = armed('arc_cutter', 2, 'raider');
    s = run(s, fire('arc_cutter', 'engines'), { type: 'COMMIT' });
    expect(s.combat!.round).toBe(2);
    expect(canQueue(s, { kind: 'fire', target: 'hull', weapon: 'arc_cutter' })).toMatch(/ready in round 3/);
    s = run(s, { type: 'COMMIT' });
    expect(canQueue(s, { kind: 'fire', target: 'hull', weapon: 'arc_cutter' })).toBeNull();
  });
  it('a 2 CP weapon uses both command points and cannot be combined with Brace', () => {
    const s = armed('burst_driver', 1);
    const q = run(s, fire('burst_driver'));
    expect(canQueue(q, { kind: 'brace' })).toMatch(/command points/);
    const braced = run(s, { type: 'QUEUE', order: { kind: 'brace' } });
    expect(canQueue(braced, { kind: 'fire', target: 'hull', weapon: 'burst_driver' })).toMatch(/command points/);
  });
  it('hull-only weapons (systemDamage 0) cannot target systems', () => {
    const s = armed('ion_disruptor', 1);
    expect(canQueue(s, { kind: 'fire', target: 'weapons', weapon: 'ion_disruptor' })).toMatch(/target the hull/);
  });
  it('systemDamage 2 removes two integrity on a hull hit', () => {
    const s = armed('arc_cutter', 2);
    s.combat!.enemy.shield = 0;
    const after = run(s, fire('arc_cutter', 'engines'), { type: 'COMMIT' });
    expect(after.combat!.enemy.systems.engines).toBe(0);
  });
  it('no system damage when the shield stops the shot', () => {
    const s = armed('arc_cutter', 2);
    s.combat!.enemy.shield = 9;
    s.combat!.enemy.shieldMax = 9;
    const after = run(s, fire('arc_cutter', 'engines'), { type: 'COMMIT' });
    expect(after.combat!.enemy.systems.engines).toBe(2);
  });
  it('cooldowns reset at the start of each fight', () => {
    const s = armed('arc_cutter', 2);
    expect(s.combat!.weaponReadyRound).toBe(0);
  });
});

describe('ion weapons', () => {
  /** Raider round 1 is a Pulse attack (interruptible). */
  it('a hull hit cancels the interruptible attack this round', () => {
    const s = armed('ion_disruptor', 1);
    s.combat!.enemy.shield = 0;
    expect(s.combat!.intent.kind).toBe('attack');
    expect(s.combat!.intent.interruptible).toBe(true);
    const shieldBefore = s.ship.shield;
    const hullBefore = s.ship.hull;
    const after = run(s, fire('ion_disruptor'), { type: 'COMMIT' });
    expect(after.ship.hull).toBe(hullBefore);
    expect(after.ship.shield).toBeGreaterThanOrEqual(shieldBefore);
    expect(after.log.some((l) => l.text.includes('is cancelled this round'))).toBe(true);
  });
  it('no hull damage means no cancel', () => {
    const s = armed('ion_disruptor', 1);
    s.combat!.enemy.shield = 9;
    s.combat!.enemy.shieldMax = 9;
    const after = run(s, fire('ion_disruptor'), { type: 'COMMIT' });
    expect(after.log.some((l) => l.text.includes('is cancelled this round'))).toBe(false);
  });
  it('an uninterruptible attack still lands', () => {
    const s = armed('ion_disruptor', 1);
    s.combat!.enemy.shield = 0;
    s.combat!.intent = { ...s.combat!.intent, interruptible: false };
    const after = run(s, fire('ion_disruptor'), { type: 'COMMIT' });
    expect(after.log.some((l) => l.text.includes('is cancelled this round'))).toBe(false);
    expect(after.log.some((l) => l.text.startsWith('Enemy ') && l.text.includes('hits for'))).toBe(true);
  });
  it('ion does not cancel recharge or repair', () => {
    const s = armed('ion_disruptor', 1);
    s.combat!.enemy.shield = 0;
    s.combat!.intent = { ...s.combat!.intent, kind: 'recharge', damage: 0, target: null, amount: 2 };
    const after = run(s, fire('ion_disruptor'), { type: 'COMMIT' });
    expect(after.log.some((l) => l.text.includes('recharges shields'))).toBe(true);
  });
  it('the preview shows the cancel exactly as the commit does', () => {
    const s = armed('ion_disruptor', 1);
    s.combat!.enemy.shield = 0;
    const q = run(s, fire('ion_disruptor'));
    const proj = projectRound(q);
    const after = run(q, { type: 'COMMIT' });
    expect(proj.lines.join(' ')).toContain('is cancelled this round');
    expect(after.ship.hull).toBe(q.ship.hull);
  });
});

describe('dock stock', () => {
  it('only enabled categories are stocked, from this sector: 1 of each durable, 2 consumables', () => {
    const s = docked();
    const st = dockStock(s);
    expect(Object.keys(st).map((id) => ITEMS[id].category)).toEqual(['weapon', 'module', 'upgrade', 'consumable', 'gear']);
    for (const [id, n] of Object.entries(st)) {
      expect(ITEMS[id].sectorIds).toContain('the_drift');
      expect(n).toBe(ITEMS[id].category === 'consumable' ? 2 : 1);
    }
  });
  it('is seeded by run and node: identical on reload, varies across runs', () => {
    const s = docked();
    expect(rollStock(s)).toEqual(rollStock(structuredClone(s)));
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const t = docked();
      t.runId = `run-${i}`;
      seen.add(Object.keys(rollStock(t))[0]);
    }
    expect(seen.size).toBeGreaterThan(2);
    for (const id of seen) expect(WEAPONS[id].sectorIds).toContain('the_drift');
  });
});

describe('buying, selling, installing', () => {
  const stocked = (s: GameState) => Object.keys(dockStock(s))[0];
  it('buy puts the item in the hold, spends scrap and empties the stock', () => {
    let s = docked(50);
    const id = stocked(s);
    s = run(s, { type: 'BUY_ITEM', itemId: id });
    expect(s.equipment.cargo[id]).toBe(1);
    expect(s.inventory.scrap).toBe(50 - ITEMS[id].priceScrap);
    expect(s.equipment.stock.lantern[id]).toBe(0);
    expect(resolve(s, { type: 'BUY_ITEM', itemId: id }).error).toMatch(/Sold out/);
    const reloaded = unwrap(wrap(s)).state!;
    expect(resolve(reloaded, { type: 'BUY_ITEM', itemId: id }).error).toMatch(/Sold out/);
  });
  it('unaffordable, unstocked, disabled-category and debt purchases are refused', () => {
    const s = docked(0);
    const id = stocked(s);
    expect(resolve(s, { type: 'BUY_ITEM', itemId: id }).error).toMatch(/Costs/);
    expect(resolve(docked(99), { type: 'BUY_ITEM', itemId: 'phase_lance' }).error).toMatch(/Sold out/);
    expect(resolve(docked(99), { type: 'BUY_ITEM', itemId: 'nav_chart' }).error).toMatch(/not sold here/);
    const d = docked(99);
    d.debt = 3;
    expect(resolve(d, { type: 'BUY_ITEM', itemId: id }).error).toMatch(/debt/);
  });
  it('a full hold refuses purchases', () => {
    const s = docked(99);
    s.equipment.cargo = { needle_laser: LIMITS.unequippedItemUnits };
    expect(resolve(s, { type: 'BUY_ITEM', itemId: stocked(s) }).error).toMatch(/hold is full/);
  });
  it('install swaps atomically: never unarmed, old weapon to the hold, no duplication', () => {
    let s = docked(99);
    s.equipment.cargo = { needle_laser: 1 };
    s = run(s, { type: 'INSTALL_ITEM', itemId: 'needle_laser' });
    expect(s.equipment.weapon).toBe('needle_laser');
    expect(s.equipment.cargo).toEqual({ pulse_laser: 1 });
    expect(cargoUnits(s)).toBe(1);
    expect(resolve(s, { type: 'INSTALL_ITEM', itemId: 'needle_laser' }).error).toMatch(/Not in the hold/);
    expect(resolve(s, { type: 'SELL_ITEM', itemId: 'needle_laser' }).error).toMatch(/install another weapon first/);
    s = run(s, { type: 'SELL_ITEM', itemId: 'pulse_laser' });
    expect(s.equipment.cargo).toEqual({});
    expect(s.inventory.scrap).toBe(99 + ITEMS.pulse_laser.sellScrap);
  });
  it('the installed weapon cannot be sold', () => {
    const s = docked(0);
    expect(resolve(s, { type: 'SELL_ITEM', itemId: 'pulse_laser' }).error).toMatch(/install another weapon first/);
  });
  it('sell price is floor(price/2), min 1, and there is no buy-back profit', () => {
    for (const i of Object.values(ITEMS)) {
      expect(i.sellScrap).toBe(Math.max(1, Math.floor(i.priceScrap / 2)));
      expect(i.sellScrap).toBeLessThan(i.priceScrap);
    }
  });
  it('hardware changes only at a dock (not on the bridge, not in combat)', () => {
    const s = armed('pulse_laser', 1);
    s.equipment.cargo = { needle_laser: 1 };
    expect(resolve(s, { type: 'INSTALL_ITEM', itemId: 'needle_laser' }).error).toMatch(/only be changed at a dock/);
    const b = newGame({ seed: 3, difficulty: 'standard' });
    b.equipment.cargo = { needle_laser: 1 };
    expect(resolve(b, { type: 'INSTALL_ITEM', itemId: 'needle_laser' }).error).toMatch(/only be changed at a dock/);
  });
  it('equipment purchases do not change essential stock or prices', () => {
    const a = docked(99);
    const before = structuredClone(a.encounter!.bought);
    const b = run(a, { type: 'BUY_ITEM', itemId: stocked(a) });
    expect(b.encounter!.bought).toEqual(before);
  });
});

describe('saves', () => {
  it('a schema 3 mid-fight save migrates to the Pulse Laser with the same queued CP and damage', () => {
    const s = run(narrows(), { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } });
    const old = structuredClone(s) as GameState;
    old.schemaVersion = 3;
    delete (old as Partial<GameState>).equipment;
    delete (old.combat as Partial<NonNullable<GameState['combat']>>).weaponReadyRound;
    const { state, error } = unwrap(JSON.stringify({ format: 'deadsignal-save', schemaVersion: 3, savedAt: '', state: old }));
    expect(error).toBeNull();
    expect(state!.equipment.weapon).toBe('pulse_laser');
    expect(state!.combat!.weaponReadyRound).toBe(0);
    expect(run(state!, { type: 'COMMIT' }).combat!.enemy).toEqual(run(s, { type: 'COMMIT' }).combat!.enemy);
  });
  it('rejects unknown weapons, unknown cargo and an over-full hold', () => {
    const s = docked();
    expect(validateState(s)).toBeNull();
    for (const bad of [
      (x: GameState) => (x.equipment.weapon = 'death_ray'),
      (x: GameState) => (x.equipment.cargo = { death_ray: 1 }),
      (x: GameState) => (x.equipment.cargo = { needle_laser: LIMITS.unequippedItemUnits + 1 }),
    ]) {
      const t = structuredClone(s);
      bad(t);
      expect(validateState(t)).toMatch(/equipment/);
    }
  });
  it('cooldown and installed weapon survive save and reload', () => {
    let s = armed('arc_cutter', 2);
    s = run(s, fire('arc_cutter', 'engines'), { type: 'COMMIT' });
    const r = unwrap(wrap(s)).state!;
    expect(r.equipment.weapon).toBe('arc_cutter');
    expect(r.combat!.weaponReadyRound).toBe(3);
  });
});
