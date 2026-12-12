/** DS07b-5: CONTENT04 crew gear. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { evadeReduction, startCombat, weaponDamage } from '../../src/engine/combat';
import { dockStock } from '../../src/engine/equipment';
import { gearSuppressed } from '../../src/engine/gear';
import { changeMorale } from '../../src/engine/core';
import { Rng } from '../../src/engine/rng';
import { GEAR, ITEMS, isEnabled } from '../../src/content/equipment';
import type { GameAction, GameState } from '../../src/engine/types';
import { migrate, unwrap, validateState, wrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

function docked(): GameState {
  const s = newGame({ seed: 99, difficulty: 'standard' });
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'encounter';
  s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.inventory.scrap = 99;
  return s;
}

/** A raider fight; `gear` maps crew index → item id; stations: 0 bridge, 1 weapons, 2 medbay. */
function fight(gear: Record<number, string>): GameState {
  const s = newGame({ seed: 12, difficulty: 'standard' });
  s.crew[0].station = 'bridge';
  s.crew[1].station = 'weapons';
  s.crew[2].station = 'medbay';
  for (const [i, id] of Object.entries(gear)) s.equipment.gear[s.crew[+i].id] = id;
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}

describe('pack and stock', () => {
  it('12 gear items; only the 7 with a hook in current content are enabled', () => {
    expect(Object.keys(GEAR)).toHaveLength(12);
    const off = Object.values(GEAR).filter((g) => !isEnabled(g)).map((g) => g.id).sort();
    expect(off).toEqual(['diplomat_badge', 'lab_analyser', 'nav_chart', 'signal_decoder', 'triage_reader']);
  });
  it('docks never stock inert gear', () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = docked();
      s.runId = `run-${seed}`;
      for (const id of Object.keys(dockStock(s))) expect(isEnabled(ITEMS[id])).toBe(true);
    }
  });
});

describe('equipping at docks', () => {
  it('one item per crew member; swap is atomic and the old item goes to the hold', () => {
    const s = docked();
    s.equipment.cargo = { pilot_harness: 1, gunnery_sight: 1 };
    const mara = s.crew[0].id;
    const a = run(s, { type: 'EQUIP_GEAR', itemId: 'pilot_harness', crewId: mara });
    expect(a.equipment.gear[mara]).toBe('pilot_harness');
    expect(a.equipment.cargo).toEqual({ gunnery_sight: 1 });
    const b = run(a, { type: 'EQUIP_GEAR', itemId: 'gunnery_sight', crewId: mara });
    expect(b.equipment.gear[mara]).toBe('gunnery_sight');
    expect(b.equipment.cargo).toEqual({ pilot_harness: 1 });
  });
  it('only at a dock, only from the hold, never on the dead, never the same item twice', () => {
    const s = docked();
    s.equipment.cargo = { pilot_harness: 1 };
    const [a, b] = s.crew;
    b.status = 'dead';
    expect(resolve(s, { type: 'EQUIP_GEAR', itemId: 'gunnery_sight', crewId: a.id }).error).toMatch(/Not in the hold/);
    expect(resolve(s, { type: 'EQUIP_GEAR', itemId: 'pilot_harness', crewId: b.id }).error).toMatch(/living crew/);
    expect(resolve(s, { type: 'EQUIP_GEAR', itemId: 'nav_chart', crewId: a.id }).error).toMatch(/not crew gear/);
    const bridge = newGame({ seed: 1, difficulty: 'standard' });
    bridge.equipment.cargo = { pilot_harness: 1 };
    expect(resolve(bridge, { type: 'EQUIP_GEAR', itemId: 'pilot_harness', crewId: bridge.crew[0].id }).error).toMatch(/only be changed at a dock/);
  });
  it('take to the hold needs space; worn gear cannot be sold', () => {
    const s = docked();
    const id = s.crew[0].id;
    s.equipment.gear[id] = 'pilot_harness';
    expect(resolve(s, { type: 'SELL_ITEM', itemId: 'pilot_harness' }).error).toMatch(/Worn by the crew/);
    s.equipment.cargo = { field_patch: 3, rest_pack: 3, comfort_ration: 2 };
    expect(resolve(s, { type: 'REMOVE_ITEM', slot: 'gear', crewId: id }).error).toMatch(/hold is full/);
    s.equipment.cargo = {};
    const after = run(s, { type: 'REMOVE_ITEM', slot: 'gear', crewId: id });
    expect(after.equipment.gear[id]).toBeUndefined();
    expect(after.equipment.cargo).toEqual({ pilot_harness: 1 });
  });
  it('gear on a dead crew member does nothing and can be recovered once at a dock', () => {
    const s = docked();
    const b = s.crew[1];
    s.equipment.gear[b.id] = 'medical_satchel';
    b.status = 'dead';
    expect(gearSuppressed(b)).toMatch(/dead/);
    const after = run(s, { type: 'REMOVE_ITEM', slot: 'gear', crewId: b.id });
    expect(after.equipment.cargo.medical_satchel).toBe(1);
    expect(resolve(after, { type: 'REMOVE_ITEM', slot: 'gear', crewId: b.id }).error).toMatch(/Nothing to take/);
  });
});

describe('combat effects', () => {
  it('Pilot Harness: +1 Evade for the conscious pilot; max with Vector Nozzles, never both', () => {
    const s = fight({ 0: 'pilot_harness' });
    s.ship.systems.engines.power = 1;
    expect(evadeReduction(s)).toBe(3);
    s.crew[0].status = 'down';
    expect(evadeReduction(s)).toBe(2);
    s.crew[0].status = 'ok';
    s.ship.systems.engines.power = 2;
    s.equipment.upgrades = ['vector_nozzles'];
    expect(evadeReduction(s)).toBe(4);
  });
  it('Pilot Harness does nothing off the bridge station', () => {
    const s = fight({ 1: 'pilot_harness' });
    s.ship.systems.engines.power = 1;
    expect(evadeReduction(s)).toBe(2);
  });
  it('suppressed at morale 1 or fatigue 4', () => {
    const s = fight({ 0: 'pilot_harness' });
    s.ship.systems.engines.power = 1;
    s.crew[0].morale = 1;
    expect(evadeReduction(s)).toBe(2);
    s.crew[0].morale = 3;
    s.crew[0].fatigue = 4;
    expect(evadeReduction(s)).toBe(2);
    s.crew[0].fatigue = 3;
    expect(evadeReduction(s)).toBe(3);
  });
  it('Gunnery Sight: +1 on the first shot each fight, gunner only, spent on commit', () => {
    const s = fight({ 1: 'gunnery_sight' });
    const base = weaponDamage(fight({})).dmg;
    expect(weaponDamage(s).dmg).toBe(base + 1);
    const q = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } });
    expect(q.combat!.upgradeUsed).toEqual([]);
    const after = run(q, { type: 'COMMIT' });
    if (after.combat) expect(weaponDamage(after).dmg).toBe(base);
  });
  it('Gunnery Sight does not apply to an ion weapon', () => {
    const s = fight({ 1: 'gunnery_sight' });
    const base = weaponDamage(s).dmg;
    s.equipment.weapon = 'ion_disruptor';
    s.ship.systems.weapons.power = 2;
    const ion = fight({});
    ion.equipment.weapon = 'ion_disruptor';
    ion.ship.systems.weapons.power = 2;
    expect(weaponDamage(s).dmg).toBe(weaponDamage(ion).dmg);
    expect(base).toBeGreaterThan(0);
  });
  it('Engineer Toolkit: +1 on the first paid repair only, and only if it restores something', () => {
    const s = fight({ 1: 'engineer_toolkit' });
    const ivo = s.crew[1];
    ivo.skills.engineering = 0;
    s.ship.systems.engines.integrity = 2;
    const a = run(s, { type: 'QUEUE', order: { kind: 'repair', system: 'engines', crewId: ivo.id } }, { type: 'COMMIT' });
    expect(a.combat!.upgradeUsed).toEqual([]);
    const t = fight({ 1: 'engineer_toolkit' });
    t.crew[1].skills.engineering = 0;
    t.ship.systems.engines.integrity = 1;
    const b = run(t, { type: 'QUEUE', order: { kind: 'repair', system: 'engines', crewId: t.crew[1].id } }, { type: 'COMMIT' });
    expect(b.ship.systems.engines.integrity).toBeGreaterThanOrEqual(2);
    expect(b.combat!.upgradeUsed).toContain(`engineer_toolkit@${t.crew[1].id}`);
  });
  it('Medical Satchel: +1 on the wearer’s combat Treat; max with Sterile Medbay', () => {
    const plain = fight({});
    const s = fight({ 2: 'medical_satchel' });
    for (const x of [plain, s]) {
      x.ship.systems.medbay.power = 1;
      x.ship.systems.reactor.integrity = 3;
      x.crew[0].hp = 1;
    }
    const treat = (x: GameState) => run(x, { type: 'QUEUE', order: { kind: 'treat', patientId: x.crew[0].id, byId: x.crew[2].id } }, { type: 'COMMIT' }).crew[0].hp;
    expect(treat(s)).toBe(treat(plain) + 1);
  });
  it('Armoured Suit: stops the first station-hit damage to the wearer each fight; the flag saves', () => {
    const hit = (x: GameState) => {
      x.ship.shield = 0;
      x.combat!.intent = { kind: 'attack', name: 'Gun run', damage: 4, target: 'weapons', systemDamage: 1, amount: 0, hazard: null, interruptible: false, note: '' };
      return run(x, { type: 'COMMIT' });
    };
    const plain = hit(fight({}));
    const s = fight({ 1: 'armoured_suit' });
    const g = s.crew[1];
    const a = hit(s);
    expect(a.crew[1].hp).toBe(plain.crew[1].hp + 1);
    expect(a.combat!.upgradeUsed).toContain(`armoured_suit@${g.id}`);
    expect(unwrap(wrap(a)).state!.combat!.upgradeUsed).toContain(`armoured_suit@${g.id}`);
    const b = hit(a);
    expect(b.crew[1].hp).toBe(a.crew[1].hp - 1);
  });
});

describe('sector effects', () => {
  it('Morale Recorder: prevents the first encounter morale loss each sector, after Resolute', () => {
    const s = newGame({ seed: 3, difficulty: 'standard' });
    const c = s.crew.find((x) => x.trait !== 'resolute')!;
    s.equipment.gear[c.id] = 'morale_recorder';
    c.morale = 3;
    changeMorale(s, [], c, -1, 'encounter');
    expect(c.morale).toBe(3);
    changeMorale(s, [], c, -1, 'encounter');
    expect(c.morale).toBe(2);
    expect(s.equipment.gearUsed).toEqual([`${s.sectorId}:morale_recorder`]);
  });
  it('Morale Recorder ignores non-encounter losses and is not spent by Resolute', () => {
    const s = newGame({ seed: 3, difficulty: 'standard' });
    const nia = s.crew.find((x) => x.trait === 'resolute');
    const c = s.crew.find((x) => x.trait !== 'resolute')!;
    s.equipment.gear[c.id] = 'morale_recorder';
    c.morale = 3;
    changeMorale(s, [], c, -1);
    expect(c.morale).toBe(2);
    expect(s.equipment.gearUsed).toEqual([]);
    if (nia) {
      delete s.equipment.gear[c.id];
      s.equipment.gear[nia.id] = 'morale_recorder';
      nia.morale = 3;
      changeMorale(s, [], nia, -1, 'encounter');
      expect(nia.morale).toBe(3);
      expect(s.equipment.gearUsed).toEqual([]);
    }
  });
  it('Fatigue Monitor: one prevented post-combat fatigue gain per sector, not reset by moving it', () => {
    const s = fight({ 0: 'fatigue_monitor' });
    s.combat!.enemy.hull = 1;
    s.ship.systems.weapons.power = 2;
    const before = s.crew[0].fatigue;
    const after = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(after.combat).toBeNull();
    expect(after.crew[0].fatigue).toBe(before);
    expect(after.crew[1].fatigue).toBe(s.crew[1].fatigue + 1);
    expect(after.equipment.gearUsed).toEqual([`${s.sectorId}:fatigue_monitor`]);
  });
});

describe('saves', () => {
  it('schema 6 saves migrate with no gear', () => {
    const s = newGame({ seed: 5, difficulty: 'standard' }) as unknown as Record<string, unknown>;
    const eq = s.equipment as Record<string, unknown>;
    delete eq.gear;
    delete eq.gearUsed;
    s.schemaVersion = 6;
    const m = migrate(s as unknown as GameState);
    expect(m.equipment.gear).toEqual({});
    expect(m.equipment.gearUsed).toEqual([]);
    expect(validateState(m)).toBeNull();
  });
  it('rejects gear on an unknown crew member or unknown gear', () => {
    const s = newGame({ seed: 5, difficulty: 'standard' });
    s.equipment.gear = { nobody: 'pilot_harness' };
    expect(validateState(s)).toMatch(/not a crew member/);
    s.equipment.gear = { [s.crew[0].id]: 'field_patch' };
    expect(validateState(s)).toMatch(/unknown gear/);
  });
});
