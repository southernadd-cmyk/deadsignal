/** DS07b-3: CONTENT04 ship upgrades. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { evadeReduction, projectRound, startCombat } from '../../src/engine/combat';
import { reactorCapacity, freePower, powerUsed } from '../../src/engine/core';
import { upgradeSummary } from '../../src/engine/equipment';
import { cheapestJump, jumpFuelCost, previewJump, thrustersProblem } from '../../src/engine/travel';
import { Rng } from '../../src/engine/rng';
import { SECTORS } from '../../src/content/sectors';
import { UPGRADES } from '../../src/content/equipment';
import { SCHEMA_VERSION, type GameAction, type GameState } from '../../src/engine/types';
import { unwrap, validateState, wrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

function docked(hold: Record<string, number> = {}): GameState {
  const s = newGame({ seed: 99, difficulty: 'standard' });
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'encounter';
  s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.cargo = { ...hold };
  return s;
}

const install = (itemId: string): GameAction => ({ type: 'INSTALL_ITEM', itemId });
const remove = (itemId: string): GameAction => ({ type: 'REMOVE_ITEM', slot: 'upgrade', itemId });

/** Installed through the real dock actions (so caps are derived), then into a raider fight. */
function fightWith(...ids: string[]): GameState {
  let s = docked(Object.fromEntries(ids.map((id) => [id, 1])));
  for (const id of ids) s = run(s, install(id));
  s = structuredClone(s);
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}

describe('pack', () => {
  it('12 upgrades, each on a known mount with a readable summary', () => {
    expect(Object.keys(UPGRADES)).toHaveLength(12);
    for (const u of Object.values(UPGRADES)) expect(upgradeSummary(u)).toMatch(/mount: .+\.$/);
  });
});

describe('mounts', () => {
  it('two mounts, one upgrade per system; same mount swaps atomically', () => {
    let s = docked({ reinforced_hull: 1, capacitor_bank: 1, oxygen_reservoir: 1, deep_space_hull: 1 });
    s = run(s, install('reinforced_hull'), install('capacitor_bank'));
    expect(s.equipment.upgrades).toEqual(['reinforced_hull', 'capacitor_bank']);
    expect(resolve(s, install('oxygen_reservoir')).error).toMatch(/Both upgrade mounts are in use/);
    s = run(s, install('deep_space_hull'));
    expect(s.equipment.upgrades.sort()).toEqual(['capacitor_bank', 'deep_space_hull']);
    expect(s.equipment.cargo).toEqual({ oxygen_reservoir: 1, reinforced_hull: 1 });
  });
  it('remove goes to the hold; installed upgrades cannot be sold; dock only', () => {
    let s = run(docked({ capacitor_bank: 1 }), install('capacitor_bank'));
    expect(resolve(s, { type: 'SELL_ITEM', itemId: 'capacitor_bank' }).error).toMatch(/remove the upgrade/);
    s = run(s, remove('capacitor_bank'));
    expect(s.equipment.upgrades).toEqual([]);
    expect(s.equipment.cargo).toEqual({ capacitor_bank: 1 });
    const b = newGame({ seed: 1, difficulty: 'standard' });
    b.equipment.cargo = { capacitor_bank: 1 };
    expect(resolve(b, install('capacitor_bank')).error).toMatch(/only be changed at a dock/);
  });
});

describe('capacities: derived, never refilled, clamped on removal', () => {
  it('Reinforced Hull: +4 max, current unchanged; removing while above the base clamps', () => {
    let s = run(docked({ reinforced_hull: 1 }), install('reinforced_hull'));
    expect([s.ship.hull, s.ship.hullMax]).toEqual([30, 34]);
    s.inventory.scrap = 99;
    s = run(s, { type: 'BUY', item: 'hull', qty: 4 });
    expect(s.ship.hull).toBe(34);
    s = run(s, remove('reinforced_hull'));
    expect([s.ship.hull, s.ship.hullMax]).toEqual([30, 30]);
  });
  it('swapping hull upgrades sets the cap from the base, not by adding deltas', () => {
    let s = run(docked({ reinforced_hull: 1, deep_space_hull: 1 }), install('reinforced_hull'), install('deep_space_hull'));
    expect(s.ship.hullMax).toBe(37);
    s = run(s, install('reinforced_hull'));
    expect(s.ship.hullMax).toBe(34);
  });
  it('Capacitor Bank and Oxygen Reservoir: empty extra capacity, clamp on removal', () => {
    let s = run(docked({ capacitor_bank: 1, oxygen_reservoir: 1 }), install('capacitor_bank'), install('oxygen_reservoir'));
    expect([s.ship.shield, s.ship.shieldMax, s.ship.oxygen, s.ship.oxygenMax]).toEqual([4, 6, 10, 14]);
    s.ship.shield = 6;
    s.ship.oxygen = 14;
    s = run(s, remove('capacitor_bank'), remove('oxygen_reservoir'));
    expect([s.ship.shield, s.ship.shieldMax, s.ship.oxygen, s.ship.oxygenMax]).toEqual([4, 4, 10, 10]);
  });
  it('a save whose caps do not match its upgrades is rejected', () => {
    const s = run(docked({ reinforced_hull: 1 }), install('reinforced_hull'));
    expect(validateState(s)).toBeNull();
    const bad = structuredClone(s);
    bad.ship.hullMax = 30;
    expect(validateState(bad)).toMatch(/capacities/);
  });
  it('Reactor Coil: +1 only at full integrity; removing it sheds power', () => {
    let s = run(docked({ reactor_coil: 1 }), install('reactor_coil'));
    expect(reactorCapacity(s)).toBe(7);
    s.ship.systems.reactor.integrity = 2;
    expect(reactorCapacity(s)).toBe(4);
    s.ship.systems.reactor.integrity = 3;
    s.ship.systems.weapons.power += freePower(s);
    expect(powerUsed(s)).toBe(7);
    s = run(s, remove('reactor_coil'));
    expect(powerUsed(s)).toBeLessThanOrEqual(6);
    expect(freePower(s)).toBeGreaterThanOrEqual(0);
  });
});

describe('combat effects', () => {
  it('Ablative Hull: first hull damage −2 once per fight; at 0, no system or crew harm', () => {
    let s = fightWith('ablative_hull');
    s.ship.shield = 0;
    // Raider round 1: Pulse 4 at weapons.
    s = run(s, { type: 'COMMIT' });
    expect(s.ship.hull).toBe(30 - 2);
    expect(s.log.some((l) => l.text.includes('Ablative Hull stops 2 hull damage'))).toBe(true);
    const t = fightWith('ablative_hull');
    t.ship.shield = 2; // 4 − 2 absorbed = 2 hull, all stopped
    const w = t.ship.systems.weapons.integrity;
    const after = run(t, { type: 'COMMIT' });
    expect(after.ship.hull).toBe(30);
    expect(after.ship.systems.weapons.integrity).toBe(w);
    expect(after.combat!.upgradeUsed).toContain('ablative_hull');
  });
  it('Fast Recharge: +1 regen only at shield power 2', () => {
    const s = fightWith('fast_recharge');
    s.ship.shield = 0;
    s.ship.systems.shields.power = 2;
    const a = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(a.log.some((l) => l.text.includes('Your shields regenerate 0 → 3'))).toBe(true);
    const t = fightWith('fast_recharge');
    t.ship.shield = 0;
    t.ship.systems.shields.power = 1;
    const b = run(t, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(b.log.some((l) => l.text.includes('Your shields regenerate 0 → 1'))).toBe(true);
  });
  it('Reserve Cell: once per fight after regen, only when below cap and powered', () => {
    let s = fightWith('reserve_cell');
    s = run(s, { type: 'COMMIT' });
    expect(s.combat!.upgradeUsed).toContain('reserve_cell');
    expect(s.ship.shield).toBe(4);
    const shield = s.ship.shield;
    s.ship.shield = 0;
    s = run(s, { type: 'COMMIT' });
    expect(s.log.filter((l) => l.text.includes('Reserve Cell discharges'))).toHaveLength(1);
    expect(shield).toBe(4);
    const off = fightWith('reserve_cell');
    off.ship.systems.shields.power = 0;
    off.ship.shield = 0;
    const r = run(off, { type: 'COMMIT' });
    expect(r.combat!.upgradeUsed).toEqual([]);
  });
  it('Reserve Cell is not spent when shields are already full', () => {
    const s = fightWith('reserve_cell');
    s.combat!.intent = { ...s.combat!.intent, kind: 'recharge', damage: 0, target: null, amount: 1 };
    const after = run(s, { type: 'COMMIT' });
    expect(after.combat!.upgradeUsed).toEqual([]);
  });
  it('Vector Nozzles: Evade −4 at engine power 2, unchanged at power 1', () => {
    const s = fightWith('vector_nozzles');
    s.ship.systems.engines.power = 2;
    expect(evadeReduction(s)).toBe(4);
    s.ship.systems.engines.power = 1;
    expect(evadeReduction(s)).toBe(2);
    const base = fightWith();
    base.ship.systems.engines.power = 2;
    expect(evadeReduction(base)).toBe(3);
  });
  it('Closed-Loop Scrubber: +1 oxygen per combat round when life support works; not on jumps', () => {
    const s = fightWith('closed_loop_scrubber');
    s.ship.oxygen = 5;
    expect(projectRound(s).state.ship.oxygen).toBe(7);
    const base = fightWith();
    base.ship.oxygen = 5;
    expect(projectRound(base).state.ship.oxygen).toBe(6);
    s.ship.systems.life_support.power = 0;
    expect(projectRound(s).state.ship.oxygen).toBe(3);
    const travel = newGame({ seed: 3, difficulty: 'standard' });
    travel.equipment.upgrades = ['closed_loop_scrubber'];
    travel.ship.oxygen = 5;
    const edge = SECTORS[travel.sectorId].nodes[travel.nodeId].edges[0];
    const plain = newGame({ seed: 3, difficulty: 'standard' });
    plain.ship.oxygen = 5;
    expect(previewJump(travel, edge).oxygenAfter).toBe(previewJump(plain, edge).oxygenAfter);
  });
  it('Sterile Medbay: +1 HP on Treat with a powered medbay, in and out of combat', () => {
    const s = fightWith('sterile_medbay');
    s.ship.systems.weapons.power = 1;
    s.ship.systems.medbay.power = 1;
    const [a, b] = s.crew;
    b.hp = 1;
    const plain = fightWith();
    plain.ship.systems.weapons.power = 1;
    plain.ship.systems.medbay.power = 1;
    plain.crew[1].hp = 1;
    const order = { kind: 'treat' as const, patientId: b.id, byId: a.id };
    const withBonus = projectRound(run(s, { type: 'QUEUE', order })).state.crew[1].hp;
    const without = projectRound(run(plain, { type: 'QUEUE', order })).state.crew[1].hp;
    expect(withBonus - without).toBe(1);
    const bridge = newGame({ seed: 5, difficulty: 'standard' });
    bridge.equipment.upgrades = ['sterile_medbay'];
    bridge.ship.systems.weapons.power = 1;
    bridge.ship.systems.medbay.power = 1;
    bridge.crew[1].hp = 1;
    const bridgePlain = structuredClone(bridge);
    bridgePlain.equipment.upgrades = [];
    const id = bridge.crew[1].id;
    expect(run(bridge, { type: 'TREAT', crewId: id }).crew[1].hp - run(bridgePlain, { type: 'TREAT', crewId: id }).crew[1].hp).toBe(1);
  });
  it('once-per-fight flags reset at the next fight', () => {
    const f = fightWith('ablative_hull');
    f.ship.shield = 0;
    const s = run(f, { type: 'COMMIT' });
    expect(s.combat!.upgradeUsed.length).toBeGreaterThan(0);
    startCombat(s, [], 'raider', new Rng(s.rngState));
    expect(s.combat!.upgradeUsed).toEqual([]);
  });
});

describe('Efficient Thrusters', () => {
  function atStart(nav = false): GameState {
    const s = newGame({ seed: 8, difficulty: 'standard' });
    s.equipment.upgrades = ['efficient_thrusters'];
    for (const c of s.crew) c.perks = c.perks.filter((p) => p !== 'navigator');
    if (nav) s.crew.find((c) => c.station === 'bridge')!.perks.push('navigator');
    return s;
  }
  const edge = (s: GameState) => SECTORS[s.sectorId].nodes[s.nodeId].edges[0];
  it('chosen on a normal jump: 1 less fuel, once per sector', () => {
    const s = atStart();
    const e = edge(s);
    expect(jumpFuelCost(s, e, true).fuel).toBe(e.fuel - 1);
    expect(jumpFuelCost(s, e).fuel).toBe(e.fuel);
    const after = run(s, { type: 'JUMP', to: e.to, thrusters: true });
    expect(s.inventory.fuel - after.inventory.fuel).toBe(e.fuel - 1);
    expect(after.equipment.discountSectors).toEqual([s.sectorId]);
    const later = structuredClone(after);
    later.phase = 'bridge';
    later.encounter = null;
    const e2 = edge(later);
    expect(thrustersProblem(later, e2)).toMatch(/already used in this sector/);
    expect(resolve(later, { type: 'JUMP', to: e2.to, thrusters: true }).error).toMatch(/already used/);
  });
  it('a normal jump does not spend it', () => {
    const s = atStart();
    const after = run(s, { type: 'JUMP', to: edge(s).to });
    expect(after.equipment.discountSectors).toEqual([]);
  });
  it('does not stack with the Navigator: Navigator applies, thrusters are not spent', () => {
    const s = atStart(true);
    expect(thrustersProblem(s, edge(s))).toMatch(/Navigator already/);
    expect(resolve(s, { type: 'JUMP', to: edge(s).to, thrusters: true }).error).toMatch(/Navigator/);
  });
  it('counts for stranding: the cheapest jump includes the discount', () => {
    const s = atStart();
    expect(cheapestJump(s)).toBe(Math.min(...SECTORS[s.sectorId].nodes[s.nodeId].edges.map((e) => Math.max(0, e.fuel - 1))));
  });
  it('the preview shows the discounted fuel', () => {
    const s = atStart();
    expect(previewJump(s, edge(s), true).fuel).toBe(edge(s).fuel - 1);
  });
});

describe('saves', () => {
  it('schema 5 save migrates: no upgrades, base caps, mid-fight flags empty', () => {
    const s = fightWith();
    const old = structuredClone(s) as GameState;
    old.schemaVersion = 5;
    delete (old.equipment as Partial<GameState['equipment']>).upgrades;
    delete (old.equipment as Partial<GameState['equipment']>).discountSectors;
    delete (old.combat as Partial<NonNullable<GameState['combat']>>).upgradeUsed;
    const { state, error } = unwrap(JSON.stringify({ format: 'deadsignal-save', schemaVersion: 5, savedAt: '', state: old }));
    expect(error).toBeNull();
    expect(state!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state!.equipment.upgrades).toEqual([]);
    expect(state!.combat!.upgradeUsed).toEqual([]);
  });
  it('rejects unknown upgrades, three upgrades, and two on one mount', () => {
    const s = run(docked({ capacitor_bank: 1 }), install('capacitor_bank'));
    for (const ups of [['death_ray'], ['capacitor_bank', 'reinforced_hull', 'oxygen_reservoir'], ['reinforced_hull', 'deep_space_hull']]) {
      const t = structuredClone(s);
      t.equipment.upgrades = ups;
      expect(validateState(t)).toMatch(/upgrade|capacities/);
    }
    expect(unwrap(wrap(s)).state!.equipment.upgrades).toEqual(['capacitor_bank']);
  });
});
