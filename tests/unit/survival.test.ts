import { SCHEMA_VERSION } from '../../src/engine/types';
/** DS06 survival systems: fire/breach, morale/fatigue, incapacitation, tow, no soft locks. */
import { describe, expect, it } from 'vitest';
import { actionProblem, newGame, resolve } from '../../src/engine/game';
import { addHazard, tickHazards } from '../../src/engine/core';
import { previewJump, edgeTo } from '../../src/engine/travel';
import { isProgress, legalActions } from '../../src/engine/sim';
import { Rng } from '../../src/engine/rng';
import type { GameAction, GameEvent, GameState } from '../../src/engine/types';
import { unwrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}
const fresh = (seed = 7, difficulty: 'story' | 'standard' | 'hard' = 'standard', tutorial = false) => newGame({ seed, difficulty, tutorial });
function toCombat(s = fresh()): GameState {
  s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  return run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
}
/** Drop our shields so enemy shots reach the hull. */
function noShields(s: GameState): GameState {
  s = structuredClone(s);
  s.ship.shield = 0;
  s.ship.systems.shields.power = 0;
  return s;
}
const ev = (): GameEvent[] => [];

describe('fire and breach', () => {
  it('the incendiary shot telegraphs its fire and starts one on a hull hit', () => {
    let s = noShields(toCombat());
    s = run(s, { type: 'COMMIT' });
    expect(s.combat!.intent.hazard).toBe('fire');
    expect(s.combat!.intent.name).toMatch(/Incendiary/);
    s = run(s, { type: 'COMMIT' });
    expect(s.ship.fires).toEqual(['engines']);
    expect(s.log.some((l) => /Fire in Engines/.test(l.text))).toBe(true);
  });

  it('no fire if shields stop the hit', () => {
    let s = toCombat();
    s = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    s.ship.shield = 4;
    s = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'QUEUE', order: { kind: 'evade' } }, { type: 'COMMIT' });
    expect(s.ship.fires).toEqual([]);
  });

  it('the tutorial fight has no fires', () => {
    const s = toCombat(fresh(7, 'standard', true));
    const after = run(noShields(s), { type: 'COMMIT' });
    expect(after.combat!.intent.hazard).toBeNull();
  });

  it('fire burns 1 integrity and 1 oxygen per tick, breach vents 2, and a burnt-out room stops burning', () => {
    const s = fresh();
    addHazard(s, ev(), 'weapons', 'fire');
    addHazard(s, ev(), 'weapons', 'fire'); // at most one per room
    addHazard(s, ev(), 'cargo', 'breach');
    expect(s.ship.fires).toEqual(['weapons']);
    tickHazards(s, ev());
    expect(s.ship.systems.weapons.integrity).toBe(2);
    expect(s.ship.oxygen).toBe(7);
    tickHazards(s, ev());
    tickHazards(s, ev());
    expect(s.ship.systems.weapons.integrity).toBe(0);
    expect(s.ship.fires).toEqual([]);
    expect(s.ship.systems.weapons.power).toBe(0);
    expect(s.ship.oxygen).toBe(1);
    tickHazards(s, ev());
    expect(s.ship.oxygen).toBe(0);
    expect(s.ship.breaches).toEqual(['cargo']);
  });

  it('a destroyed room cannot catch fire', () => {
    const s = fresh();
    s.ship.systems.cargo.integrity = 0;
    addHazard(s, ev(), 'cargo', 'fire');
    expect(s.ship.fires).toEqual([]);
  });

  it('damage control clears a hazard in combat for 1 CP, no part used, one order per crew member', () => {
    let s = toCombat();
    addHazard(s, ev(), 'engines', 'fire');
    const parts = s.inventory.parts;
    const o = { kind: 'control', system: 'engines', hazard: 'fire', crewId: 'ivo' } as const;
    s = run(s, { type: 'QUEUE', order: o });
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'repair', system: 'engines', crewId: 'ivo' } })).toMatch(/already has an order/);
    expect(actionProblem(s, { type: 'QUEUE', order: { ...o, crewId: 'mara' } })).toMatch(/no fire/i);
    s = run(s, { type: 'COMMIT' });
    expect(s.ship.fires).toEqual([]);
    expect(s.inventory.parts).toBe(parts);
  });

  it('cannot clear a hazard that is not there', () => {
    const s = toCombat();
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'control', system: 'cargo', hazard: 'breach', crewId: 'ivo' } })).toMatch(/no hull breach/i);
  });

  it('the projected result shows hazard losses before commit', async () => {
    const { projectRound } = await import('../../src/engine/combat');
    const s = toCombat();
    addHazard(s, ev(), 'cargo', 'breach');
    expect(projectRound(s).lines.join(' ')).toMatch(/Fires and breaches cost 2 oxygen/);
  });

  it('outside combat a hazard is cleared free; a jump with one warns first and then ticks it', () => {
    let s = fresh();
    addHazard(s, ev(), 'cargo', 'breach');
    addHazard(s, ev(), 'medbay', 'fire');
    const p = previewJump(s, edgeTo(s, 'kestrel')!);
    expect(p.warnings.join(' ')).toMatch(/breach in Cargo will vent 2 oxygen/);
    expect(p.warnings.join(' ')).toMatch(/fire in Medbay will burn/);
    expect(p.oxygenChange).toBe(2 - 3);
    const jumped = run(s, { type: 'JUMP', to: 'kestrel' });
    expect(jumped.ship.systems.medbay.integrity).toBe(2);
    expect(jumped.ship.oxygen).toBe(9);
    s = run(s, { type: 'CONTROL_HAZARD', system: 'cargo', hazard: 'breach' }, { type: 'CONTROL_HAZARD', system: 'medbay', hazard: 'fire' });
    expect(s.ship.fires.length + s.ship.breaches.length).toBe(0);
    expect(actionProblem(s, { type: 'CONTROL_HAZARD', system: 'cargo', hazard: 'breach' })).toMatch(/no hull breach/i);
  });

  it('encounter failures can start hazards (ice field breach)', () => {
    let s = fresh();
    s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
    s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
    s = run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
    // Win quickly by editing the enemy, then reach the ice field with a forced failure roll.
    s.combat!.enemy.hull = 1;
    s.combat!.enemy.shield = 0;
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' }, { type: 'LEAVE' }, { type: 'JUMP', to: 'ice' });
    s.encounter!.rolls.cut = 0.99;
    const cut = s.encounter!.sceneId;
    expect(cut).toBeTruthy();
    const choices = legalActions(s).filter((a) => a.type === 'CHOOSE').map((a) => (a as { choiceId: string }).choiceId);
    if (choices.includes('cut')) {
      s = run(s, { type: 'CHOOSE', choiceId: 'cut' });
      expect(s.ship.breaches).toContain('cargo');
    } else {
      throw new Error(`cut not offered at the ice field: ${choices.join(',')}`);
    }
  });
});

describe('repairs never soft-lock', () => {
  it('a destroyed bridge with no parts gets an emergency patch, then the general field patch, then you can jump', () => {
    let s = fresh();
    s.ship.systems.bridge.integrity = 0;
    s.inventory.parts = 0;
    expect(actionProblem(s, { type: 'JUMP', to: 'kestrel' })).toMatch(/bridge is destroyed/);
    s = run(s, { type: 'REPAIR', system: 'bridge' });
    expect(s.ship.systems.bridge.integrity).toBe(1);
    // The emergency patch on a destroyed bridge does not use the stop's general field patch.
    s = run(s, { type: 'REPAIR', system: 'bridge' });
    expect(s.ship.systems.bridge.integrity).toBe(2);
    expect(actionProblem(s, { type: 'REPAIR', system: 'bridge' })).toMatch(/field patch for this stop is used/);
    expect(actionProblem(s, { type: 'JUMP', to: 'kestrel' })).toBeNull();
    s = run(s, { type: 'JUMP', to: 'kestrel' });
    expect(actionProblem(s, { type: 'REPAIR', system: 'bridge' })).toBeNull();
  });
});

describe('morale, fatigue and incapacitation', () => {
  it('a crew death costs every other living crew member 1 morale', () => {
    let s = toCombat();
    s.crew[2].status = 'down';
    s.crew[2].hp = 0;
    s.crew[2].downRounds = 2;
    s.crew[0].trait = 'cautious';
    s = run(s, { type: 'COMMIT' });
    expect(s.crew[2].status).toBe('dead');
    expect(s.crew[0].morale).toBe(2);
    expect(s.crew[1].morale).toBe(2);
  });

  it('winning a fight raises conscious crew morale by 1 and fatigue by 1', () => {
    let s = toCombat();
    s.combat!.enemy.hull = 1;
    s.combat!.enemy.shield = 0;
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(s.crew.every((c) => c.morale === 4 && c.fatigue === 1)).toBe(true);
  });

  it('traits switch off at morale 1 or less (Resolute stops shielding morale)', () => {
    const s = fresh();
    const nia = s.crew.find((c) => c.trait === 'resolute')!;
    nia.morale = 1;
    s.ship.systems.weapons.integrity = 3;
    let t = run(s, { type: 'JUMP', to: 'kestrel' });
    t = structuredClone(t);
    t.inventory.supplies = 0;
    t = run(t, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' }, { type: 'JUMP', to: 'tamsin' });
    expect(t.crew.find((c) => c.id === nia.id)!.morale).toBe(0);
  });

  it('fatigue 4+ turns off skill bonuses (gunner damage)', async () => {
    const { laserDamage } = await import('../../src/engine/combat');
    const s = toCombat();
    const base = laserDamage(s).dmg;
    s.crew.find((c) => c.station === 'weapons')!.fatigue = 4;
    expect(laserDamage(s).dmg).toBe(base - 1);
  });

  it('resting at a dock clears fatigue and gives +1 morale once per stop', () => {
    let s = fresh();
    s.nodeId = 'lantern';
    s.phase = 'bridge';
    s.crew[0].fatigue = 3;
    s = run(s, { type: 'REST', crewId: s.crew[0].id });
    expect(s.crew[0].fatigue).toBe(0);
    expect(s.crew[0].morale).toBe(4);
    s.crew[0].fatigue = 2;
    s = run(s, { type: 'REST', crewId: s.crew[0].id });
    expect(s.crew[0].morale).toBe(4);
  });

  it('incapacitated crew cannot be assigned, die after 3 untreated rounds, and can be revived in time', () => {
    let s = toCombat();
    const v = s.crew[1];
    v.hp = 0;
    v.status = 'down';
    expect(actionProblem({ ...s, phase: 'bridge', combat: null }, { type: 'ASSIGN', crewId: v.id, station: 'shields' })).toMatch(/incapacitated/);
    s.ship.systems.medbay.power = 1;
    s.ship.systems.weapons.power = 1;
    const saved = run(s, { type: 'QUEUE', order: { kind: 'treat', patientId: v.id, byId: s.crew[0].id } }, { type: 'COMMIT' });
    expect(saved.crew[1].status).toBe('ok');
    let lost = s;
    for (let i = 0; i < 3 && lost.phase === 'combat'; i++) lost = run(lost, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(lost.crew[1].status).toBe('dead');
  });

  it('everyone incapacitated is a defeat', () => {
    let s = toCombat();
    for (const c of s.crew) c.hp = 1;
    s.ship.oxygen = 0;
    s.ship.systems.life_support.power = 0;
    s = run(s, { type: 'COMMIT' });
    expect(s.phase).toBe('ended');
    expect(s.result!.cause).toBe('crew');
  });
});

describe('emergency tow', () => {
  it('is offered once when out of fuel, then the run ends stranded if fuel runs out again', () => {
    let s = fresh();
    s.inventory.fuel = 0;
    expect(legalActions(s).some((a) => a.type === 'TOW')).toBe(true);
    s = run(s, { type: 'TOW' });
    expect(s.inventory.fuel).toBe(2);
    expect(s.towUsed).toBe(true);
    s.inventory.fuel = 0;
    s.inventory.scrap = 0;
    expect(actionProblem(s, { type: 'TOW' })).toMatch(/already been used/);
    // The next resolved action on the bridge declares the run stranded.
    const r = resolve(s, { type: 'ASSIGN', crewId: s.crew[0].id, station: null });
    expect(r.state.phase).toBe('ended');
    expect(r.state.result!.cause).toBe('stranded');
  });
});

describe('saves', () => {
  it('a schema 1 save migrates to the current schema with empty hazard lists', () => {
    const s = toCombat();
    const old = structuredClone(s) as GameState & { schemaVersion: number };
    old.schemaVersion = 1;
    delete (old.ship as Partial<GameState['ship']>).fires;
    delete (old.ship as Partial<GameState['ship']>).breaches;
    delete (old.combat!.intent as { hazard?: unknown }).hazard;
    // Schema 3 fields did not exist in schema 1 either.
    delete (old.combat as Partial<NonNullable<GameState['combat']>>).ai;
    delete (old.combat as Partial<NonNullable<GameState['combat']>>).encounterKey;
    const raw = JSON.stringify({ format: 'deadsignal-save', schemaVersion: 1, savedAt: '', state: old });
    const { state, error } = unwrap(raw);
    expect(error).toBeNull();
    expect(state!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state!.combat!.ai.voluntaryRepairs).toBe(0);
    expect(state!.ship.fires).toEqual([]);
    expect(state!.ship.breaches).toEqual([]);
    expect(legalActions(state!).length).toBeGreaterThan(0);
  });
});

describe('no soft locks (seeded random play)', () => {
  /**
   * A progress-biased random player: 70% of the time it takes a forward-moving action
   * if one exists, otherwise any legal action. Every run must always have a legal
   * action and must reach an ending.
   */
  function play(seed: number, difficulty: 'story' | 'standard' | 'hard'): GameState {
    let s = newGame({ seed, difficulty });
    const rng = new Rng(seed ^ 0x5eed);
    for (let step = 0; step < 4000 && s.phase !== 'ended'; step++) {
      const legal = legalActions(s);
      if (!legal.length) throw new Error(`soft lock: seed ${seed} ${difficulty} phase ${s.phase} at ${s.nodeId}`);
      const prog = legal.filter(isProgress);
      const pool = prog.length && rng.next() < 0.7 ? prog : legal;
      const a = pool[Math.floor(rng.next() * pool.length)];
      s = run(s, a);
    }
    return s;
  }

  for (const d of ['story', 'standard', 'hard'] as const) {
    it(`${d}: 30 seeded runs always have a legal action and all reach an ending`, () => {
      const outcomes: Record<string, number> = {};
      for (let seed = 1; seed <= 30; seed++) {
        const s = play(seed * 7919, d);
        expect(s.phase, `seed ${seed * 7919} did not finish`).toBe('ended');
        const k = `${s.result!.outcome}:${s.result!.ending ?? s.result!.cause}`;
        outcomes[k] = (outcomes[k] ?? 0) + 1;
      }
      expect(Object.keys(outcomes).length).toBeGreaterThan(0);
      if (process.env.DS_SIM_REPORT) console.log(d, JSON.stringify(outcomes));
    }, 120_000);
  }
});
