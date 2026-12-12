/** DS07a: CONTENT05 enemies and the tactical AI inside the real combat reducer. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { projectRound, startCombat } from '../../src/engine/combat';
import { Rng } from '../../src/engine/rng';
import { ENEMIES } from '../../src/content/enemies';
import { SCHEMA_VERSION, type GameAction, type GameState } from '../../src/engine/types';
import { unwrap, wrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

/** A standard run placed in combat against `enemyId` at the ice field. */
function fight(enemyId: string, seed = 11, difficulty: 'story' | 'standard' | 'hard' = 'standard'): GameState {
  const s = newGame({ seed, difficulty });
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], enemyId, new Rng(s.rngState));
  return s;
}

const narrows = () => {
  let s = newGame({ seed: 42, difficulty: 'standard' });
  s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  return run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
};

describe('training raider fixture (unchanged by the AI)', () => {
  it('Fire at weapons + Brace: raider hull 8, weapons 1, shield 1; player shield 4; next intent the heavy shot', () => {
    let s = narrows();
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } }, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    const c = s.combat!;
    expect(s.ship.hull).toBe(30);
    expect(c.enemy.hull).toBe(8);
    expect(c.enemy.systems.weapons).toBe(1);
    expect(c.enemy.shield).toBe(1);
    expect(s.ship.shield).toBe(4);
    expect(c.intent.name).toBe('Incendiary heavy shot');
    expect(c.intent.reason).toBe('Published repeating pattern.');
  });
});

describe('adaptive enemies in combat', () => {
  it('the ice field offers an optional fight with the adaptive Glass wasp', () => {
    let s = newGame({ seed: 3, difficulty: 'standard' });
    s.nodeId = 'narrows';
    s.phase = 'bridge';
    s = run(s, { type: 'JUMP', to: 'ice' }, { type: 'CHOOSE', choiceId: 'wasp' });
    expect(s.phase).toBe('combat');
    expect(s.combat!.enemy.defId).toBe('glass_wasp');
    expect(s.combat!.encounterKey).toBe(`${s.runId}:drift:ice:ice_field`);
    expect(s.combat!.intent.reason).toMatch(/score/);
  });

  it('AI memory updates once per committed enemy action, never while planning', () => {
    let s = fight('interceptor');
    const before = structuredClone(s.combat!.ai);
    s = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'UNDO' }, { type: 'QUEUE', order: { kind: 'brace' } });
    expect(s.combat!.ai).toEqual(before);
    const kind = s.combat!.intent.kind;
    s = run(s, { type: 'COMMIT' });
    if (kind === 'attack') expect(s.combat!.ai.consecutiveAttacks).toBe(1);
    else expect(s.combat!.ai.consecutiveAttacks).toBe(0);
  });

  it('the shown intent never changes while orders are queued or undone', () => {
    let s = fight('red_switch');
    const shown = structuredClone(s.combat!.intent);
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } }, { type: 'UNDO' }, { type: 'QUEUE', order: { kind: 'scan' } });
    expect(s.combat!.intent).toEqual(shown);
  });

  it('save and reload give the same next intent, and the projection matches the real commit', () => {
    let s = fight('ghost_lancer', 77);
    for (let i = 0; i < 4 && s.phase === 'combat'; i++) {
      s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'QUEUE', order: { kind: 'brace' } });
      const reloaded = unwrap(wrap(s)).state!;
      const projected = projectRound(s).state;
      const a = run(s, { type: 'COMMIT' });
      const b = run(reloaded, { type: 'COMMIT' });
      expect(b.combat?.intent ?? null).toEqual(a.combat?.intent ?? null);
      expect(projected.combat?.intent ?? null).toEqual(a.combat?.intent ?? null);
      expect(projected.ship).toEqual(a.ship);
      s = a;
    }
  });

  it('destroyed weapons force an emergency repair that does not use the voluntary budget', () => {
    let s = fight('tollkeeper');
    s.combat!.enemy.systems.weapons = 0;
    s.combat!.intent = (s.combat && { ...s.combat.intent, kind: 'repair', name: 'Repair weapons', amount: 1, damage: 0, target: null, voluntary: false })!;
    s = run(s, { type: 'COMMIT' });
    expect(s.combat!.enemy.systems.weapons).toBe(1);
    expect(s.combat!.ai.voluntaryRepairs).toBe(0);
    expect(s.combat!.ai.lastRepairRound).toBe(1);
  });

  it('difficulty changes damage only, applied once after selection', () => {
    const std = fight('oathbreaker', 5, 'standard').combat!.intent;
    const hard = fight('oathbreaker', 5, 'hard').combat!.intent;
    const story = fight('oathbreaker', 5, 'story').combat!.intent;
    expect(hard.name).toBe(std.name);
    if (std.kind === 'attack') {
      expect(hard.damage).toBe(std.damage + 1);
      expect(story.damage).toBe(Math.max(1, std.damage - 1));
    }
  });

  it('boss discharges show that they cannot be interrupted', () => {
    let s = fight('quarantine_eye');
    for (let i = 0; i < 2; i++) s = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(s.combat!.intent.name).toBe('Isolation discharge');
    expect(s.combat!.intent.interruptible).toBe(false);
  });
});

describe('every enemy can be fought', () => {
  for (const id of Object.keys(ENEMIES)) {
    it(`${id}: 40 rounds of a simple fire-and-brace plan never break the rules`, () => {
      let s = fight(id, 1234);
      for (let i = 0; i < 40 && s.phase === 'combat'; i++) {
        const c = s.combat!;
        expect(['attack', 'recharge', 'repair', 'flee']).toContain(c.intent.kind);
        if (c.intent.kind === 'attack') expect(c.intent.damage).toBeGreaterThan(0);
        const fire = resolve(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } });
        if (!fire.error) s = fire.state;
        s = run(s, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
        expect(s.ship.hull).toBeGreaterThanOrEqual(0);
      }
    });
  }
});

describe('saves', () => {
  it('a schema 2 mid-fight save gains AI memory and keeps its announced intent', () => {
    const s = narrows();
    const old = structuredClone(s) as GameState;
    old.schemaVersion = 2;
    delete (old.combat as Partial<GameState['combat'] & object>).ai;
    delete (old.combat as Partial<GameState['combat'] & object>).encounterKey;
    const { state, error } = unwrap(JSON.stringify({ format: 'deadsignal-save', schemaVersion: 2, savedAt: '', state: old }));
    expect(error).toBeNull();
    expect(state!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state!.combat!.ai.voluntaryRepairs).toBe(0);
    expect(state!.combat!.intent).toEqual(s.combat!.intent);
    expect(run(state!, { type: 'COMMIT' }).combat!.round).toBe(2);
  });
});

describe('every enemy produces a valid save (deep validation)', () => {
  it('at the start of a fight and after a few rounds', async () => {
    const { validateState } = await import('../../src/storage/save');
    const { newGame, resolve } = await import('../../src/engine/game');
    const { startCombat } = await import('../../src/engine/combat');
    const { Rng } = await import('../../src/engine/rng');
    const { ENCOUNTERS: ENC } = await import('../../src/content/encounters');
    const { ENEMIES } = await import('../../src/content/enemies');
    for (const id of Object.keys(ENEMIES)) {
      let s = newGame({ seed: 77, difficulty: 'standard' });
      s.phase = 'encounter';
      s.encounter = { id: 'ambush_narrows', sceneId: ENC.ambush_narrows.start, rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
      startCombat(s, [], id, new Rng(s.rngState));
      expect(validateState(s), id).toBeNull();
      for (let r = 0; r < 4 && s.phase === 'combat'; r++) {
        let res = resolve(s, { type: 'QUEUE', order: { kind: 'brace' } });
        if (!res.error) s = res.state;
        res = resolve(s, { type: 'COMMIT' });
        if (res.error) break;
        s = res.state;
        expect(validateState(s), `${id} round ${r + 1}`).toBeNull();
      }
    }
  });
});
