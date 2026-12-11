/** Regression tests for the independent QA report DSQA01–DSQA08 (engine and save layer). */
import { describe, expect, it } from 'vitest';
import { actionProblem, newGame, resolve } from '../../src/engine/game';
import { retreatProblem, startCombat } from '../../src/engine/combat';
import { addHazard } from '../../src/engine/core';
import { Rng } from '../../src/engine/rng';
import { edgeTo, previewJump, strandedState } from '../../src/engine/travel';
import { purchaseCost } from '../../src/engine/shop';
import type { GameAction, GameState } from '../../src/engine/types';
import { unwrap, validateState, wrap } from '../../src/storage/save';
import { ENCOUNTERS } from '../../src/content/encounters';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}
const fresh = (seed = 21) => newGame({ seed, difficulty: 'standard' });
const narrows = () => {
  let s = fresh(42);
  s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  return run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
};

/** On the bridge at Lantern Yard after undocking, with a given wallet. */
function atDock(patch: Partial<GameState['inventory']> & { debt?: number } = {}): GameState {
  const s = fresh();
  s.nodeId = 'lantern';
  s.visited.push('lantern');
  s.phase = 'bridge';
  const def = ENCOUNTERS.dock_lantern;
  s.encounter = { id: 'dock_lantern', sceneId: def.start, rolls: {}, revealed: [], resultText: null, done: true, bought: {} };
  Object.assign(s.inventory, { fuel: 0, scrap: 0, parts: 0 }, patch);
  s.debt = patch.debt ?? 0;
  return s;
}

describe('DSQA01 field patch cannot be wasted before a destroyed bridge', () => {
  it('patching an optional system first still leaves an emergency patch for the bridge', () => {
    let s = fresh();
    s.inventory.parts = 0;
    s.ship.systems.cargo.integrity = 1;
    s.ship.systems.bridge.integrity = 0;
    s = run(s, { type: 'REPAIR', system: 'cargo' });
    expect(actionProblem(s, { type: 'REPAIR', system: 'cargo' })).toMatch(/field patch for this stop is used/);
    s = run(s, { type: 'REPAIR', system: 'bridge' });
    expect(s.ship.systems.bridge.integrity).toBe(1);
    expect(actionProblem(s, { type: 'JUMP', to: 'kestrel' })).toBeNull();
  });

  it('a destroyed reactor also always has its emergency patch', () => {
    let s = fresh();
    s.inventory.parts = 0;
    s.ship.systems.weapons.integrity = 2;
    s = run(s, { type: 'REPAIR', system: 'weapons' });
    s.ship.systems.reactor.integrity = 0;
    s = run(s, { type: 'REPAIR', system: 'reactor' });
    expect(s.ship.systems.reactor.integrity).toBe(1);
  });
});

describe('DSQA02 deep save validation', () => {
  const valid: [string, () => GameState][] = [
    ['new run', () => fresh()],
    ['in combat with queued orders', () => run(narrows(), { type: 'QUEUE', order: { kind: 'brace' } })],
    ['in an encounter', () => run(fresh(), { type: 'JUMP', to: 'kestrel' })],
  ];
  for (const [name, make] of valid) it(`accepts a valid save: ${name}`, () => expect(validateState(make())).toBeNull());

  const broken: [string, (s: GameState) => void, RegExp][] = [
    ['crew HP as text', (s) => ((s.crew[0] as unknown as Record<string, unknown>).hp = '8'), /crew\[0\]\.hp/],
    ['crew HP above max', (s) => (s.crew[0].hp = 99), /crew\[0\]\.hp/],
    ['duplicate crew ids', (s) => (s.crew[1].id = s.crew[0].id), /duplicate crew id/],
    ['two crew on one station', (s) => (s.crew[1].station = s.crew[0].station), /two crew on one station/],
    ['unknown trait', (s) => ((s.crew[0] as unknown as Record<string, unknown>).trait = 'lucky'), /crew\[0\]\.trait/],
    ['a system missing', (s) => delete (s.ship.systems as Partial<GameState['ship']['systems']>).medbay, /ship\.systems\.medbay/],
    ['integrity out of range', (s) => (s.ship.systems.weapons.integrity = 7), /weapons\.integrity/],
    ['power above max', (s) => (s.ship.systems.life_support.power = 2), /life_support\.power/],
    ['fire in an unknown room', (s) => ((s.ship.fires as string[]).push('galley')), /ship\.fires/],
    ['negative fuel', (s) => (s.inventory.fuel = -1), /inventory\.fuel/],
    ['faction standing out of range', (s) => (s.factionStanding.choir = 9), /factionStanding\.choir/],
    ['unknown clue', (s) => ((s.clues as string[]).push('nope')), /clues/],
    ['log entry with a bad tone', (s) => s.log.push({ turn: 0, text: 'x', tone: 'loud' as 'info' }), /log\[\d+\]\.tone/],
    ['combat outside combat', (s) => (s.combat = narrows().combat), /present outside combat/],
    ['unknown encounter', (s) => (s.encounter = { id: 'nowhere', sceneId: 'a', rolls: {}, revealed: [], resultText: null, done: false, bought: {} }), /unknown encounter/],
    ['encounter roll out of range', (s) => (s.encounter = { id: 'derelict_kestrel', sceneId: ENCOUNTERS.derelict_kestrel.start, rolls: { a: 3 }, revealed: [], resultText: null, done: false, bought: {} }), /rolls\.a/],
    ['visited node unknown', (s) => s.visited.push('atlantis'), /visited/],
    ['stats missing', (s) => delete (s as Partial<GameState>).stats, /stats/],
    ['ended without a result', (s) => (s.phase = 'ended'), /result/],
  ];
  for (const [name, breakIt, msg] of broken) {
    it(`rejects: ${name}`, () => {
      const s = fresh();
      breakIt(s);
      const err = validateState(s);
      expect(err).toMatch(msg);
      expect(unwrap(JSON.stringify({ format: 'deadsignal-save', schemaVersion: s.schemaVersion, savedAt: '', state: s })).state).toBeNull();
    });
  }

  it('rejects malformed combat internals', () => {
    for (const breakIt of [
      (s: GameState) => ((s.combat!.intent as unknown as Record<string, unknown>).kind = 'dance'),
      (s: GameState) => (s.combat!.enemy.defId = 'kraken'),
      (s: GameState) => (s.combat!.queued = [{ kind: 'brace' }, { kind: 'brace' }, { kind: 'brace' }]),
      (s: GameState) => ((s.combat!.queued as unknown[]).push({ kind: 'teleport' })),
      (s: GameState) => (s.combat!.enemy.hull = -2),
      (s: GameState) => ((s.combat!.ai as unknown as Record<string, unknown>).voluntaryRepairs = -1),
      (s: GameState) => delete (s.combat as Partial<NonNullable<GameState['combat']>>).encounterKey,
      (s: GameState) => ((s.combat!.intent as unknown as Record<string, unknown>).heavy = 'yes'),
    ]) {
      const s = narrows();
      breakIt(s);
      expect(validateState(s)).toMatch(/combat/);
    }
  });

  it('round-trips a valid save unchanged', () => {
    const s = narrows();
    expect(unwrap(wrap(s)).state).toEqual(s);
  });
});

describe('DSQA04 stranding sees every legitimate recovery at a dock', () => {
  it('selling spare parts to afford fuel is not stranded', () => {
    const s = atDock({ parts: 2 });
    s.towUsed = true;
    expect(strandedState(s)).toBe('ok');
  });

  it('a discounted fuel price counts (Free Haulers standing +2: fuel costs 1)', () => {
    const s = atDock({ scrap: 1 });
    s.towUsed = true;
    s.factionStanding.haulers = 2;
    expect(purchaseCost(s, 'fuel', 1)).toBe(1);
    expect(strandedState(s)).toBe('ok');
  });

  it('a Negotiator discount on the first purchase counts', () => {
    const s = atDock({ scrap: 1 });
    s.towUsed = true;
    s.crew[0].perks.push('negotiator');
    expect(strandedState(s)).toBe('ok');
  });

  it('sold-out fuel means no recovery here, even with scrap', () => {
    const s = atDock({ scrap: 50 });
    s.encounter!.bought.fuel = 6;
    expect(strandedState(s)).toBe('tow');
    s.towUsed = true;
    expect(strandedState(s)).toBe('stranded');
  });

  it('tow debt must be payable before buying', () => {
    const s = atDock({ scrap: 5, debt: 4 });
    s.towUsed = true;
    expect(strandedState(s)).toBe('stranded');
    s.inventory.scrap = 6;
    expect(strandedState(s)).toBe('ok');
  });

  it('the recovery it promises really works through the shop', () => {
    let s = atDock({ parts: 2 });
    s.towUsed = true;
    s = run(s, { type: 'REVISIT_DOCK' }, { type: 'SELL', item: 'parts' }, { type: 'SELL', item: 'parts' }, { type: 'BUY', item: 'fuel' }, { type: 'LEAVE' });
    expect(s.inventory.fuel).toBe(1);
    expect(actionProblem(s, { type: 'JUMP', to: 'kappa' })).toBeNull();
  });

  it('multi-unit purchases are priced per unit, matching single purchases', () => {
    const s = atDock({ scrap: 20 });
    s.factionStanding.haulers = 2;
    expect(purchaseCost(s, 'fuel', 3)).toBe(3);
  });
});

describe('DSQA05 combat report survives the capped log', () => {
  it('lastReport is the full round even when the log is at its 80-entry cap', () => {
    let s = narrows();
    while (s.log.length < 80) s.log.push({ turn: 0, text: 'filler', tone: 'info' });
    s = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    const rep = s.combat!.lastReport;
    expect(rep.length).toBeGreaterThan(2);
    expect(rep[0]).toBe('— Round 1 —');
    expect(rep.join(' ')).toMatch(/brace/i);
    expect(s.log.length).toBeLessThanOrEqual(80);
  });
});

describe('DSQA06 jump preview equals the real jump', () => {
  const cases: [string, (s: GameState) => void][] = [
    ['fire burns out life support mid-jump', (s) => {
      s.ship.systems.life_support.integrity = 1;
      addHazard(s, [], 'life_support', 'fire');
    }],
    ['reactor fire sheds power', (s) => {
      s.ship.systems.reactor.integrity = 3;
      addHazard(s, [], 'reactor', 'fire');
    }],
    ['breach drains oxygen to zero with clamping', (s) => {
      s.ship.oxygen = 1;
      s.ship.systems.life_support.power = 0;
      addHazard(s, [], 'cargo', 'breach');
      addHazard(s, [], 'medbay', 'breach');
    }],
    ['full oxygen clamps at max', (s) => {
      s.ship.oxygen = 10;
    }],
  ];
  for (const [name, setup] of cases) {
    it(name, () => {
      const s = fresh();
      setup(s);
      const p = previewJump(s, edgeTo(s, 'kestrel')!);
      const after = run(s, { type: 'JUMP', to: 'kestrel' });
      expect(p.oxygenAfter).toBe(after.ship.oxygen);
      expect(s.ship.oxygen + p.oxygenChange).toBe(after.ship.oxygen);
      for (const line of p.effects) expect(after.log.map((l) => l.text)).toContain(line);
    });
  }

  it('lists power shedding and burn-out in the preview effects', () => {
    const s = fresh();
    s.ship.systems.reactor.integrity = 3;
    addHazard(s, [], 'reactor', 'fire');
    s.ship.systems.life_support.integrity = 1;
    addHazard(s, [], 'life_support', 'fire');
    const p = previewJump(s, edgeTo(s, 'kestrel')!);
    const text = p.effects.join(' ');
    expect(text).toMatch(/Reactor capacity dropped/);
    expect(text).toMatch(/burns out/);
  });

  it('the preview does not change the real state', () => {
    const s = fresh();
    addHazard(s, [], 'cargo', 'breach');
    const before = JSON.stringify(s);
    previewJump(s, edgeTo(s, 'kestrel')!);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('DSQA07 retreat fuel: validation and travel agree', () => {
  /** Combat at the ice field, where the route to Kappa-7 costs 2 fuel. */
  function iceFight(fuel: number, navigator: boolean): GameState {
    const s = fresh(9);
    s.nodeId = 'ice';
    s.phase = 'encounter';
    s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    if (navigator) s.crew.find((c) => c.station === 'bridge')!.perks.push('navigator');
    s.inventory.fuel = fuel;
    startCombat(s, [], 'raider', new Rng(s.rngState));
    return s;
  }

  it('with Navigator, a 2-fuel retreat needs and costs 1', () => {
    let s = iceFight(1, true);
    expect(retreatProblem(s, 'kappa')).toBeNull();
    s = run(s, { type: 'QUEUE', order: { kind: 'retreat', to: 'kappa' } }, { type: 'COMMIT' });
    expect(s.nodeId).toBe('kappa');
    expect(s.inventory.fuel).toBe(0);
  });

  it('without Navigator, the same retreat needs 2 and is refused with 1', () => {
    const s = iceFight(1, false);
    expect(retreatProblem(s, 'kappa')).toMatch(/needs 2 fuel/);
  });

  it('a retreat never costs less than 1 fuel, even with Navigator on a 1-fuel route', () => {
    let s = iceFight(1, true);
    s = run(s, { type: 'QUEUE', order: { kind: 'retreat', to: 'lantern' } }, { type: 'COMMIT' });
    expect(s.nodeId).toBe('lantern');
    expect(s.inventory.fuel).toBe(0);
  });
});

describe('dock hull options (found by the DSQA09 one-switch run)', () => {
  it('never repeats an amount, so every option has its own id', async () => {
    const { hullOptions } = await import('../../src/ui/screens/game');
    for (let missing = 0; missing <= 40; missing++) {
      const qty = hullOptions(missing).map(([q]) => q);
      expect(new Set(qty).size).toBe(qty.length);
    }
    expect(hullOptions(5).map(([q]) => q)).toEqual([1, 5]);
    expect(hullOptions(12).map(([q]) => q)).toEqual([1, 5, 12]);
  });
});
