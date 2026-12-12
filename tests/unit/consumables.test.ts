/** DS07b-4: CONTENT04 consumables. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { canQueue, orderCost, projectRound, startCombat } from '../../src/engine/combat';
import { dockStock } from '../../src/engine/equipment';
import { Rng } from '../../src/engine/rng';
import { CONSUMABLES, ITEMS, LIMITS } from '../../src/content/equipment';
import type { GameAction, GameState, Order } from '../../src/engine/types';
import { unwrap, validateState, wrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

/** On the bridge with items in the hold. */
function bridge(hold: Record<string, number>): GameState {
  const s = newGame({ seed: 12, difficulty: 'standard' });
  s.equipment.cargo = { ...hold };
  return s;
}

/** In a raider fight with items in the hold. */
function fight(hold: Record<string, number>): GameState {
  const s = bridge(hold);
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}

const use = (itemId: string, t: { targetId?: string; system?: GameState['ship']['fires'][number] } = {}): GameAction => ({ type: 'USE_ITEM', itemId, ...t });
const item = (s: GameState, id: string, extra: Partial<Order & { kind: 'item' }> = {}): Order => ({ kind: 'item', item: id, crewId: s.crew[0].id, ...extra });

describe('pack', () => {
  it('12 consumables; none give scrap, fuel or parts', () => {
    expect(Object.keys(CONSUMABLES)).toHaveLength(12);
    for (const c of Object.values(CONSUMABLES)) expect(['scrap', 'fuel', 'parts'].some((k) => c.effect.kind.includes(k))).toBe(false);
  });
});

describe('phases', () => {
  it('bridge-only items cannot be used in combat; combat-only items not on the bridge', () => {
    const f = fight({ field_patch: 1, shield_charge: 1 });
    expect(canQueue(f, item(f, 'field_patch'))).toMatch(/only be used on the bridge/);
    const b = bridge({ shield_charge: 1 });
    b.ship.shield = 0;
    expect(resolve(b, use('shield_charge')).error).toMatch(/only be used in combat/);
  });
  it('no use during an encounter or at a dock scene', () => {
    const s = bridge({ field_patch: 1 });
    s.ship.hull = 20;
    s.phase = 'encounter';
    expect(resolve(s, use('field_patch')).error).toMatch(/from the bridge/);
  });
  it('bridge use is free: no turn, no jump, no upkeep', () => {
    const s = bridge({ field_patch: 1 });
    s.ship.hull = 20;
    const after = run(s, use('field_patch'));
    expect(after.turn).toBe(s.turn);
    expect(after.inventory).toEqual(s.inventory);
    expect(after.nodeId).toBe(s.nodeId);
  });
  it('bridge use needs someone conscious', () => {
    const s = bridge({ field_patch: 1 });
    s.ship.hull = 20;
    for (const c of s.crew) c.status = 'down';
    expect(resolve(s, use('field_patch')).error).toMatch(/Nobody is conscious/);
  });
});

describe('bridge effects', () => {
  it('hull patch: +3 up to the cap; refused when full; one unit used', () => {
    const s = bridge({ field_patch: 2 });
    expect(resolve(s, use('field_patch')).error).toMatch(/already full/);
    s.ship.hull = 29;
    const after = run(s, use('field_patch'));
    expect(after.ship.hull).toBe(30);
    expect(after.equipment.cargo.field_patch).toBe(1);
  });
  it('comfort ration: +1 morale, refused at 5 and for the dead', () => {
    const s = bridge({ comfort_ration: 1 });
    const [a, b] = s.crew;
    a.morale = 5;
    expect(resolve(s, use('comfort_ration', { targetId: a.id })).error).toMatch(/already full/);
    b.status = 'dead';
    expect(resolve(s, use('comfort_ration', { targetId: b.id })).error).toMatch(/living crew/);
    a.morale = 2;
    expect(run(s, use('comfort_ration', { targetId: a.id })).crew[0].morale).toBe(3);
  });
  it('rest pack: −3 fatigue, never below 0, refused when not fatigued; no supplies used', () => {
    const s = bridge({ rest_pack: 1 });
    const a = s.crew[0];
    a.fatigue = 0;
    expect(resolve(s, use('rest_pack', { targetId: a.id })).error).toMatch(/not fatigued/);
    a.fatigue = 2;
    const after = run(s, use('rest_pack', { targetId: a.id }));
    expect(after.crew[0].fatigue).toBe(0);
    expect(after.inventory.supplies).toBe(s.inventory.supplies);
  });
  it('emergency oxygen works even with life support broken', () => {
    const s = bridge({ emergency_oxygen: 1 });
    s.ship.systems.life_support.integrity = 0;
    s.ship.systems.life_support.power = 0;
    s.ship.oxygen = 4;
    expect(run(s, use('emergency_oxygen')).ship.oxygen).toBe(7);
  });
  it('integrity kit on the bridge can restore a destroyed reactor', () => {
    const s = bridge({ integrity_kit: 1 });
    s.ship.systems.reactor.integrity = 0;
    expect(run(s, use('integrity_kit', { system: 'reactor' })).ship.systems.reactor.integrity).toBe(2);
  });
  it('trauma pack heals with the medbay offline; never the dead', () => {
    const s = bridge({ trauma_pack: 1 });
    s.ship.systems.medbay.integrity = 0;
    const b = s.crew[1];
    b.hp = 2;
    expect(run(s, use('trauma_pack', { targetId: b.id })).crew[1].hp).toBe(5);
    b.status = 'dead';
    expect(resolve(s, use('trauma_pack', { targetId: b.id })).error).toMatch(/living crew/);
  });
});

describe('combat orders', () => {
  it('costs CP from the data and needs a conscious operator with no other order', () => {
    const s = fight({ shield_charge: 1, emergency_oxygen: 1 });
    s.ship.shield = 0;
    expect(orderCost(item(s, 'shield_charge'))).toBe(1);
    const op = s.crew[0];
    op.status = 'down';
    expect(canQueue(s, item(s, 'shield_charge'))).toMatch(/must be conscious/);
    op.status = 'ok';
    s.ship.systems.engines.integrity = 2;
    const busy = run(s, { type: 'QUEUE', order: { kind: 'repair', system: 'engines', crewId: op.id } });
    expect(canQueue(busy, item(busy, 'shield_charge'))).toMatch(/already has an order/);
  });
  it('one item per round', () => {
    const s = fight({ shield_charge: 1, emergency_oxygen: 1 });
    s.ship.shield = 0;
    s.ship.oxygen = 3;
    const q = run(s, { type: 'QUEUE', order: item(s, 'shield_charge') });
    expect(canQueue(q, item(q, 'emergency_oxygen', { crewId: q.crew[1].id }))).toMatch(/one item/);
  });
  it('used only on commit: preview, undo and reload keep the unit', () => {
    const s = fight({ shield_charge: 1 });
    s.ship.shield = 0;
    const q = run(s, { type: 'QUEUE', order: item(s, 'shield_charge') });
    expect(projectRound(q).lines.join(' ')).toContain('shields 0 → 3');
    expect(q.equipment.cargo.shield_charge).toBe(1);
    expect(run(q, { type: 'UNDO' }).equipment.cargo.shield_charge).toBe(1);
    expect(unwrap(wrap(q)).state!.equipment.cargo.shield_charge).toBe(1);
    const after = run(q, { type: 'COMMIT' });
    expect(after.equipment.cargo.shield_charge).toBeUndefined();
  });
  it('a queued item that is no longer valid at commit is not spent (plan becomes invalid)', () => {
    const s = fight({ shield_charge: 1 });
    s.ship.shield = 0;
    const q = run(s, { type: 'QUEUE', order: item(s, 'shield_charge') });
    q.ship.systems.shields.power = 0;
    expect(resolve(q, { type: 'COMMIT' }).error).toMatch(/no longer valid/);
  });
  it('shield charge needs working, powered shields', () => {
    const s = fight({ shield_charge: 1 });
    s.ship.shield = 0;
    s.ship.systems.shields.power = 0;
    expect(canQueue(s, item(s, 'shield_charge'))).toMatch(/working and powered/);
  });
  it('integrity kit cannot restore a destroyed reactor in combat', () => {
    const s = fight({ integrity_kit: 1 });
    s.ship.systems.reactor.integrity = 0;
    expect(canQueue(s, item(s, 'integrity_kit', { system: 'reactor' }))).toMatch(/destroyed reactor in combat/);
  });
  it('resuscitation kit revives an incapacitated crew member (operator can treat another)', () => {
    const s = fight({ resuscitation_kit: 1 });
    const b = s.crew[1];
    b.hp = 0;
    b.status = 'down';
    const after = run(s, { type: 'QUEUE', order: item(s, 'resuscitation_kit', { targetId: b.id }) }, { type: 'COMMIT' });
    expect(after.crew[1].status).toBe('ok');
  });
  it('fire and breach capsules: only an existing hazard of their kind', () => {
    const s = fight({ fire_capsule: 1, breach_capsule: 1 });
    expect(canQueue(s, item(s, 'fire_capsule', { system: 'engines' }))).toMatch(/There is no/);
    s.ship.fires = ['engines'];
    const after = run(s, { type: 'QUEUE', order: item(s, 'fire_capsule', { system: 'engines' }) }, { type: 'COMMIT' });
    expect(after.ship.fires).not.toContain('engines');
    expect(after.equipment.cargo).toEqual({ breach_capsule: 1 });
  });
  it('no unit, no use; full targets refused', () => {
    const s = fight({});
    expect(canQueue(s, item(s, 'shield_charge'))).toMatch(/No Shield Charge in the hold/);
    const t = fight({ emergency_oxygen: 1 });
    expect(canQueue(t, item(t, 'emergency_oxygen'))).toMatch(/already full/);
  });
});

describe('buying', () => {
  function docked(): GameState {
    const s = newGame({ seed: 99, difficulty: 'standard' });
    s.nodeId = 'lantern';
    s.visited.push('lantern');
    s.phase = 'encounter';
    s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    s.inventory.scrap = 99;
    return s;
  }
  it('docks stock 2 of a consumable; stacks stop at 3; the hold limit still applies', () => {
    const s = docked();
    const id = Object.keys(dockStock(s)).find((x) => ITEMS[x].category === 'consumable')!;
    expect(dockStock(s)[id]).toBe(2);
    s.equipment.cargo = { [id]: LIMITS.maxConsumableStack };
    expect(resolve(s, { type: 'BUY_ITEM', itemId: id }).error).toMatch(/at most 3/);
    s.equipment.cargo = { [id]: 2 };
    const after = run(s, { type: 'BUY_ITEM', itemId: id });
    expect(after.equipment.cargo[id]).toBe(3);
  });
  it('a save with a consumable stack over 3 is rejected', () => {
    const s = bridge({ field_patch: 4 });
    expect(validateState(s)).toMatch(/field_patch/);
  });
});
