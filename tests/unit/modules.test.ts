/** DS07b-2: CONTENT04 utility modules. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { canQueue, orderCost, projectRound, startCombat, weaponDamage } from '../../src/engine/combat';
import { moduleProblem, moduleSummary } from '../../src/engine/equipment';
import { Rng } from '../../src/engine/rng';
import { MODULES } from '../../src/content/equipment';
import { SCHEMA_VERSION, type GameAction, type GameState, type Order } from '../../src/engine/types';
import { unwrap, validateState, wrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

/** In combat against the raider with a module installed. Hull padded so long fights cannot end. */
function withModule(id: string | null): GameState {
  const s = newGame({ seed: 7, difficulty: 'standard' });
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.utility = id;
  s.ship.hull = s.ship.hullMax = 99;
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}

const use = (module: string, extra: Partial<Order & { kind: 'module' }> = {}): Order => ({ kind: 'module', module, ...extra });
const q = (o: Order): GameAction => ({ type: 'QUEUE', order: o });
const COMMIT: GameAction = { type: 'COMMIT' };

describe('pack and summaries', () => {
  it('12 modules, all with a readable summary naming CP, uses and host', () => {
    expect(Object.keys(MODULES)).toHaveLength(12);
    for (const m of Object.values(MODULES)) {
      const t = moduleSummary(m);
      expect(t).toMatch(/CP/);
      expect(t).toMatch(/per fight/);
      expect(t).toMatch(/integrity/);
    }
  });
  it('command point cost comes from the data', () => {
    expect(orderCost(use('field_fabricator', { system: 'weapons' }))).toBe(2);
    expect(orderCost(use('shield_pulse'))).toBe(1);
  });
});

describe('common rules', () => {
  it('no module installed, or a different one: refused', () => {
    expect(canQueue(withModule(null), use('shield_pulse'))).toMatch(/not installed/);
    expect(canQueue(withModule('decoy_projector'), use('shield_pulse'))).toMatch(/not installed/);
  });
  it('host system at 0 integrity disables every module', () => {
    for (const m of Object.values(MODULES)) {
      const s = withModule(m.id);
      s.ship.systems[m.effect.params.system as 'bridge'].integrity = 0;
      expect(moduleProblem(s), m.id).toMatch(/integrity 1 or more/);
    }
  });
  it('power threshold on the named system (not a new load)', () => {
    for (const m of Object.values(MODULES).filter((x) => x.effect.params.powerSystem)) {
      const s = withModule(m.id);
      const ps = m.effect.params.powerSystem as 'shields';
      s.ship.systems[ps].power = 0;
      expect(moduleProblem(s), m.id).toMatch(/power 1/);
    }
  });
  it('one module order per round', () => {
    let s = withModule('wideband_scanner');
    s = run(s, q(use('wideband_scanner')));
    expect(canQueue(s, use('wideband_scanner'))).toMatch(/once per round|command points/);
  });
  it('cooldown 1: used in round 1, unavailable in round 2, ready in round 3', () => {
    let s = run(withModule('wideband_scanner'), q(use('wideband_scanner')), COMMIT);
    expect(moduleProblem(s)).toMatch(/ready in round 3/);
    s = run(s, COMMIT);
    expect(moduleProblem(s)).toBeNull();
  });
  it('uses per fight run out, and reset at the next fight', () => {
    let s = withModule('decoy_projector');
    s = run(s, q(use('decoy_projector')), COMMIT, COMMIT);
    expect(moduleProblem(s)).toMatch(/used up for this fight/);
    const next = structuredClone(s);
    startCombat(next, [], 'raider', new Rng(next.rngState));
    expect(next.combat!.moduleUses).toBe(0);
    expect(moduleProblem(next)).toBeNull();
  });
  it('a queued use is not spent by preview, undo or reload, only by commit', () => {
    const s = run(withModule('repair_drone'), );
    s.ship.systems.weapons.integrity = 1;
    const qd = run(s, q(use('repair_drone', { system: 'weapons' })));
    projectRound(qd);
    expect(qd.combat!.moduleUses).toBe(0);
    expect(qd.inventory.parts).toBe(s.inventory.parts);
    expect(run(qd, { type: 'UNDO' }).combat!.moduleUses).toBe(0);
    expect(unwrap(wrap(qd)).state!.combat!.moduleUses).toBe(0);
    const done = run(qd, COMMIT);
    expect(done.combat!.moduleUses).toBe(1);
    expect(done.inventory.parts).toBe(s.inventory.parts - 1);
  });
  it('the preview gives the same result as the commit', () => {
    for (const [id, o] of [
      ['shield_pulse', use('shield_pulse')],
      ['decoy_projector', use('decoy_projector')],
      ['oxygen_injector', use('oxygen_injector')],
    ] as const) {
      const s = withModule(id);
      s.ship.shield = 0;
      s.ship.oxygen = 3;
      const qd = run(s, q(o));
      const proj = projectRound(qd).state;
      const after = run(qd, COMMIT);
      expect(after.ship, id).toEqual(proj.ship);
    }
  });
});

describe('each effect', () => {
  it('repair drone: +2 to a chosen room, uses a part, no crew needed', () => {
    const s = withModule('repair_drone');
    s.ship.systems.engines.integrity = 1;
    const after = run(s, q(use('repair_drone', { system: 'engines' })), COMMIT);
    expect(after.ship.systems.engines.integrity).toBeGreaterThanOrEqual(3 - 1); // +2, then the raider may hit it
    expect(after.log.some((l) => l.text.includes('Repair drone repairs Engines') || l.text.includes('Repair Drone repairs Engines'))).toBe(true);
  });
  it('repair drone: refuses undamaged rooms, needs a part and a working reactor', () => {
    const s = withModule('repair_drone');
    expect(canQueue(s, use('repair_drone', { system: 'engines' }))).toMatch(/not damaged/);
    expect(canQueue(s, use('repair_drone'))).toMatch(/Choose a room/);
    s.ship.systems.engines.integrity = 2;
    s.inventory.parts = 0;
    expect(canQueue(s, use('repair_drone', { system: 'engines' }))).toMatch(/spare part/);
  });
  it('repair modules cannot fix a destroyed reactor, but the crew emergency repair still can', () => {
    const s = withModule('field_fabricator');
    s.ship.systems.reactor.integrity = 0;
    expect(canQueue(s, use('field_fabricator', { system: 'reactor' }))).toMatch(/cannot repair a destroyed reactor/);
    const eng = s.crew.find((c) => c.status === 'ok')!;
    s.inventory.parts = 0;
    s.combat!.patchUsed = true;
    expect(canQueue(s, { kind: 'repair', system: 'reactor', crewId: eng.id })).toBeNull();
  });
  it('repair drone needs reactor integrity 1, so it is never available with a destroyed reactor', () => {
    const s = withModule('repair_drone');
    s.ship.systems.reactor.integrity = 0;
    expect(moduleProblem(s)).toMatch(/Reactor integrity 1/);
  });
  it('field fabricator: 1 integrity, no parts, 2 CP', () => {
    const s = withModule('field_fabricator');
    s.ship.systems.medbay.integrity = 1;
    const qd = run(s, q(use('field_fabricator', { system: 'medbay' })));
    expect(canQueue(qd, { kind: 'brace' })).toMatch(/command points/);
    const after = run(qd, COMMIT);
    expect(after.inventory.parts).toBe(s.inventory.parts);
  });
  it('shield pulse: +3 up to the cap; refused when full', () => {
    const s = withModule('shield_pulse');
    expect(canQueue(s, use('shield_pulse'))).toMatch(/already full/);
    s.ship.shield = 0;
    const qd = run(s, q(use('shield_pulse')));
    expect(projectRound(qd).lines.join(' ')).toContain('restores shields 0 → 3');
  });
  it('decoy: reduces the attack by 4, replaces Brace both ways, combines with Evade', () => {
    const s = withModule('decoy_projector');
    const braced = run(s, q({ kind: 'brace' }));
    expect(canQueue(braced, use('decoy_projector'))).toMatch(/replaces Brace/);
    const decoyed = run(s, q(use('decoy_projector')));
    expect(canQueue(decoyed, { kind: 'brace' })).toMatch(/replaces Brace/);
    expect(canQueue(decoyed, { kind: 'evade' })).toBeNull();
    const after = run(decoyed, COMMIT);
    expect(after.log.some((l) => /Decoy Projector −\d/.test(l.text))).toBe(true);
  });
  it('emergency plating: −5, never below 0', () => {
    const s = withModule('emergency_plating');
    const after = run(s, q(use('emergency_plating')), COMMIT);
    const hit = after.log.find((l) => l.text.includes('Emergency Plating −'))!;
    expect(hit.text).toMatch(/→ 0\)/);
  });
  it('wideband scanner reveals 3 rounds and gives no mark', () => {
    const s = run(withModule('wideband_scanner'), q(use('wideband_scanner')), COMMIT);
    expect(s.combat!.revealedThrough).toBeGreaterThanOrEqual(1 + 3);
    expect(s.combat!.markExpiresRound).toBe(0);
  });
  it('targeting array: +3 mark replaces a scan mark (never stacks)', () => {
    const s = withModule('targeting_array');
    s.equipment.weapon = 'pulse_laser';
    const scanned = run(s, q({ kind: 'scan' }), q(use('targeting_array')), COMMIT);
    expect(scanned.combat!.markBonus).toBe(3);
    const base = withModule('targeting_array');
    const marked = run(base, q(use('targeting_array')), COMMIT);
    const plain = weaponDamage(withModule(null)).dmg;
    expect(weaponDamage(marked).dmg).toBe(plain + 3);
    expect(marked.combat!.revealedThrough).toBe(base.combat!.revealedThrough + 1); // normal round advance only
  });
  it('a tactical scan after a targeting mark goes back to +2 (replaces, no stacking)', () => {
    const s = run(withModule('targeting_array'), q(use('targeting_array')), q({ kind: 'scan' }));
    const after = run(s, COMMIT);
    expect(after.combat!.markBonus).toBe(2);
  });
  it('oxygen injector: +4 up to max; refused when full', () => {
    const s = withModule('oxygen_injector');
    expect(canQueue(s, use('oxygen_injector'))).toMatch(/already full/);
    s.ship.oxygen = 8;
    const qd = run(s, q(use('oxygen_injector')));
    expect(projectRound(qd).lines.join(' ')).toContain(`restores oxygen 8 → ${s.ship.oxygenMax}`);
  });
  it('medic drone: heals or revives a downed crew member; refuses the dead and the unhurt', () => {
    const s = withModule('medic_drone');
    expect(moduleProblem(s)).toMatch(/Medbay power 1/);
    s.ship.systems.weapons.power = 1;
    s.ship.systems.medbay.power = 1;
    const [a, b, c] = s.crew;
    expect(canQueue(s, use('medic_drone', { crewId: a.id }))).toMatch(/not hurt/);
    b.hp = 0;
    b.status = 'down';
    c.status = 'dead';
    c.hp = 0;
    expect(canQueue(s, use('medic_drone', { crewId: c.id }))).toMatch(/living crew/);
    const after = run(s, q(use('medic_drone', { crewId: b.id })), COMMIT);
    expect(after.crew[1].status).toBe('ok');
  });
  it('foam and sealant clear only an existing hazard of their kind', () => {
    const s = withModule('foam_dispenser');
    expect(canQueue(s, use('foam_dispenser', { system: 'engines' }))).toMatch(/There is no/);
    s.ship.fires = ['engines'];
    const after = run(s, q(use('foam_dispenser', { system: 'engines' })), COMMIT);
    expect(after.ship.fires).not.toContain('engines');
    const t = withModule('sealant_launcher');
    t.ship.breaches = ['cargo'];
    expect(canQueue(t, use('sealant_launcher', { system: 'engines' }))).toMatch(/There is no/);
    const sealed = run(t, q(use('sealant_launcher', { system: 'cargo' })), COMMIT);
    expect(sealed.ship.breaches).toEqual([]);
  });
  it('auxiliary bus: moves up to 3 existing power, never more than exists or fits', () => {
    const s = withModule('auxiliary_bus');
    s.ship.systems.weapons.power = 2;
    s.ship.systems.engines.power = 0;
    expect(canQueue(s, use('auxiliary_bus', { from: 'weapons', to: 'engines', amount: 3 }))).toMatch(/only 2 power|1 to 3|can take only/);
    expect(canQueue(s, use('auxiliary_bus', { from: 'weapons', to: 'weapons', amount: 1 }))).toMatch(/different/);
    expect(canQueue(s, use('auxiliary_bus', { from: 'weapons', to: 'engines', amount: 4 }))).toMatch(/1 to 3/);
    const qd = run(s, q(use('auxiliary_bus', { from: 'weapons', to: 'engines', amount: 2 })));
    expect(projectRound(qd).state.ship.systems.engines.power).toBe(2);
  });
});

describe('dock install and remove', () => {
  function docked(): GameState {
    const s = newGame({ seed: 99, difficulty: 'standard' });
    s.nodeId = 'lantern';
    s.visited.push('lantern');
    s.phase = 'encounter';
    s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    return s;
  }
  it('installing into an empty slot, swapping, and removing keep the item count', () => {
    let s = docked();
    s.equipment.cargo = { shield_pulse: 1, decoy_projector: 1 };
    s = run(s, { type: 'INSTALL_ITEM', itemId: 'shield_pulse' });
    expect(s.equipment.utility).toBe('shield_pulse');
    expect(s.equipment.cargo).toEqual({ decoy_projector: 1 });
    s = run(s, { type: 'INSTALL_ITEM', itemId: 'decoy_projector' });
    expect(s.equipment.utility).toBe('decoy_projector');
    expect(s.equipment.cargo).toEqual({ shield_pulse: 1 });
    expect(s.equipment.weapon).toBe('pulse_laser');
    s = run(s, { type: 'REMOVE_ITEM', slot: 'utility' });
    expect(s.equipment.utility).toBeNull();
    expect(s.equipment.cargo).toEqual({ shield_pulse: 1, decoy_projector: 1 });
  });
  it('the installed module cannot be sold; removing needs hold space and a dock', () => {
    const s = docked();
    s.equipment.utility = 'shield_pulse';
    expect(resolve(s, { type: 'SELL_ITEM', itemId: 'shield_pulse' }).error).toMatch(/remove the module/);
    s.equipment.cargo = { needle_laser: 8 };
    expect(resolve(s, { type: 'REMOVE_ITEM', slot: 'utility' }).error).toMatch(/hold is full/);
    const b = newGame({ seed: 1, difficulty: 'standard' });
    b.equipment.utility = 'shield_pulse';
    expect(resolve(b, { type: 'REMOVE_ITEM', slot: 'utility' }).error).toMatch(/only be changed at a dock/);
  });
});

describe('saves', () => {
  it('schema 4 mid-fight save: empty slot, mark keeps +2, queued CP unchanged', () => {
    const s = run(withModule(null), q({ kind: 'scan' }), COMMIT, q({ kind: 'fire', target: 'hull' }));
    const old = structuredClone(s) as GameState;
    old.schemaVersion = 4;
    delete (old.equipment as Partial<GameState['equipment']>).utility;
    const c = old.combat as Partial<NonNullable<GameState['combat']>>;
    delete c.markBonus;
    delete c.moduleUses;
    delete c.moduleReadyRound;
    const { state, error } = unwrap(JSON.stringify({ format: 'deadsignal-save', schemaVersion: 4, savedAt: '', state: old }));
    expect(error).toBeNull();
    expect(state!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state!.equipment.utility).toBeNull();
    expect(state!.combat!.markBonus).toBe(2);
    expect(run(state!, COMMIT).combat!.enemy).toEqual(run(s, COMMIT).combat!.enemy);
  });
  it('rejects an unknown module installed or queued', () => {
    const s = withModule('shield_pulse');
    expect(validateState(s)).toBeNull();
    const a = structuredClone(s);
    a.equipment.utility = 'death_ray';
    expect(validateState(a)).toMatch(/equipment.utility/);
    const b = structuredClone(s);
    b.combat!.queued = [{ kind: 'module', module: 'death_ray' }];
    expect(validateState(b)).toMatch(/module/);
  });
});
