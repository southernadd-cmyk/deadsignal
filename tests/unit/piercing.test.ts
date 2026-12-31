/** The Quarantine Eye's piercing shot on Standard and Hard: warned, forecast exactly, and absent elsewhere. */
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/content/enemies';
import { describeIntent, projectRound, startCombat } from '../../src/engine/combat';
import { startEncounter } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { fightHasWayOn, nextRestorePoints, type RestorePoints } from '../../src/engine/retry';
import { Rng } from '../../src/engine/rng';
import type { Difficulty, GameAction, GameState } from '../../src/engine/types';
import { unwrap, wrap } from '../../src/storage/save';

const BRACE: GameAction = { type: 'QUEUE', order: { kind: 'brace' } };
const EVADE: GameAction = { type: 'QUEUE', order: { kind: 'evade' } };
const COMMIT: GameAction = { type: 'COMMIT' };

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}
function fight(enemy = 'quarantine_eye', difficulty: Difficulty = 'standard'): GameState {
  const s = newGame({ seed: 4, difficulty, mode: 'campaign' });
  s.sectorId = 'the_shattered_relay';
  s.nodeId = 'the_shattered_relay:gate';
  startEncounter(s, [], 'c06_s2_gate', new Rng(3));
  startCombat(s, [], enemy, new Rng(3));
  return s;
}
/** Brace until the Eye shows its Isolation discharge, with full shields. */
function discharge(difficulty: Difficulty = 'standard'): GameState {
  const s = run(fight('quarantine_eye', difficulty), BRACE, COMMIT, BRACE, COMMIT);
  expect(s.combat!.intent.name).toBe('Isolation discharge');
  s.ship.shield = 4;
  return s;
}
const lost = (before: GameState, after: GameState) => before.ship.hull - after.ship.hull;

describe('piercing shot', () => {
  it('shields stop only 1 of it, and brace and evade both reduce it', () => {
    const s = discharge();
    expect(s.combat!.intent).toMatchObject({ damage: 7, shieldStops: 1 });
    expect(lost(s, run(s, COMMIT))).toBe(6);
    expect(lost(s, run(s, BRACE, COMMIT))).toBe(3);
    expect(lost(s, run(s, BRACE, EVADE, COMMIT))).toBeLessThanOrEqual(1);
  });

  it('Hard has the same shot with its usual +1 damage, and nothing else new', () => {
    const s = discharge('hard');
    expect(s.combat!.intent).toMatchObject({ damage: 8, shieldStops: 1 });
    expect(s.combat!.enemy.hullMax).toBe(ENEMIES.quarantine_eye.hull);
    expect(lost(s, run(s, COMMIT))).toBe(7);
    expect(lost(s, run(s, BRACE, COMMIT))).toBe(4);
    s.combat!.enemy.systems.weapons = 0;
    expect(lost(s, run(s, COMMIT))).toBe(0);
  });

  it.each(['standard', 'hard'] as const)('%s: the warning names it, and the forecast is exactly what happens', (difficulty) => {
    const s = discharge(difficulty);
    expect(describeIntent(s.combat!.intent)).toContain('Pierces shields: they stop only 1.');
    for (const orders of [[], [BRACE], [EVADE], [BRACE, EVADE]]) {
      const planned = run(s, ...orders);
      const forecast = projectRound(planned);
      const real = run(planned, COMMIT);
      expect(forecast.state.ship).toEqual(real.ship);
      const report = real.combat!.lastReport;
      expect(forecast.lines.slice(0, report.length)).toEqual(report);
    }
    expect(run(s, COMMIT).combat!.lastReport.join(' ')).toContain('Shields absorb 1 (shield 3). The rest pierces them. Hull takes ' + (s.combat!.intent.damage - 1));
  });

  it('only this one move pierces: not the Eye\'s other moves, nor any other enemy', () => {
    const seen = new Set<string>();
    for (const id of Object.keys(ENEMIES)) {
      let s = fight(id);
      s.ship.hull = s.ship.hullMax = 500;
      for (let i = 0; i < 12 && s.phase === 'combat'; i++) {
        if (s.combat!.intent.shieldStops !== undefined) seen.add(`${id}: ${s.combat!.intent.name}`);
        s = run(s, BRACE, COMMIT);
      }
    }
    expect([...seen]).toEqual(['quarantine_eye: Isolation discharge']);
  });

  it.each(['relaxed', 'story'] as const)('%s is unchanged: shields stop the discharge as before', (difficulty) => {
    const s = discharge(difficulty);
    expect(s.combat!.intent).not.toHaveProperty('shieldStops');
    expect(describeIntent(s.combat!.intent)).toContain('Brace, evade or shields reduce it.');
    const after = run(s, BRACE, COMMIT);
    expect(lost(s, after)).toBe(Math.max(0, s.combat!.intent.damage - 3 - 4));
  });

  it('a save from before this change, taken as the discharge was shown, loads and keeps the shot it promised', () => {
    const s = discharge();
    delete s.combat!.intent.shieldStops;
    const { state } = unwrap(wrap(s));
    expect(state).toEqual(s);
    expect(lost(state!, run(state!, BRACE, COMMIT))).toBe(0);
  });

  it('a new save keeps the warning', () => {
    const s = discharge();
    expect(unwrap(wrap(s)).state).toEqual(s);
  });

  it('retry gives the same fight with the same dice', () => {
    let retry: RestorePoints = {};
    const before = structuredClone(fight());
    before.combat = null;
    before.phase = 'encounter';
    const orders = [BRACE, COMMIT, BRACE, COMMIT, BRACE, EVADE, COMMIT];
    let s = run(before, { type: 'CHOOSE', choiceId: 'fight' });
    retry = nextRestorePoints(retry, before, s);
    expect(retry.fight).toEqual(s);
    expect(fightHasWayOn(retry.fight!)).toBe(true);
    s = run(s, ...orders);
    expect(run(retry.fight!, ...orders)).toEqual(s);
  });
});
