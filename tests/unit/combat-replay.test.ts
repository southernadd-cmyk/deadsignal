import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { combatVisualSnapshot } from '../../src/engine/combat';
import type { CombatVisualCue, GameAction, GameState } from '../../src/engine/types';
import { compileReplay, createCombatScene, sampleCombat } from '../../src/presentation3d/index.mjs';
import { wrap, unwrap } from '../../src/storage/save';

function apply(s: GameState, action: GameAction): GameState {
  const result = resolve(s, action);
  if (result.error) throw Error(result.error);
  return result.state;
}
function atCombat(): GameState {
  let s = newGame({ seed: 42, difficulty: 'standard' });
  for (const action of [
    { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' },
    { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' },
    { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' },
  ] satisfies GameAction[]) s = apply(s, action);
  expect(s.phase).toBe('combat');
  return s;
}
function replay(s: GameState) {
  const initial = combatVisualSnapshot(s)!;
  const before = JSON.stringify(s);
  const result = resolve(s, { type: 'COMMIT' });
  expect(result.error).toBeNull();
  expect(JSON.stringify(s)).toBe(before);
  const cues = result.events.filter(e => e.kind === 'visual').map(e => e.visual!) as CombatVisualCue[];
  expect(cues.length).toBeGreaterThan(0);
  expect(result.events.filter(e => e.kind === 'log').length).toBeGreaterThan(0);
  const compiled = compileReplay({ initial, events: cues });
  expect(compiled.final.player.hull).toBe(result.state.ship.hull);
  expect(compiled.final.player.shield).toBe(result.state.ship.shield);
  if (result.state.combat) {
    expect(compiled.final.enemy.hull).toBe(result.state.combat.enemy.hull);
    expect(compiled.final.enemy.shield).toBe(result.state.combat.enemy.shield);
  }
  return { result, cues, initial, compiled };
}

describe('DS09-5 authoritative combat visual replay', () => {
  it('emits player shots, enemy reactions and shield restoration from one resolution', () => {
    let s = atCombat();
    s = apply(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } });
    s = apply(s, { type: 'QUEUE', order: { kind: 'brace' } });
    const { cues, compiled, result, initial } = replay(s);
    expect(cues.some(e => e.kind === 'shot' && e.actor === 'player')).toBe(true);
    expect(cues.some(e => e.kind === 'shot' && e.actor === 'enemy')).toBe(true);
    expect(cues.some(e => e.kind === 'brace' && e.actor === 'player')).toBe(true);
    expect(cues.some(e => e.kind === 'recharge')).toBe(true);
    expect(result.state.combat!.round).toBe(2);
    const scene = createCombatScene({ seed: s.seed, enemy: { id: 'raider', archetype: 'raider' }, replay: { initial, events: cues } });
    expect(scene.mode).toBe('combat');
    expect(sampleCombat(scene, 0).state).toEqual(initial);
    expect(sampleCombat(scene, compiled.duration).state).toEqual(compiled.final);
    expect(sampleCombat(scene, compiled.duration).finished).toBe(true);
    expect(wrap(result.state)).not.toContain('"visual"');
  });

  it('never invents a shot when the player orders no attacks', () => {
    const { cues } = replay(atCombat());
    expect(cues.filter(e => e.kind === 'shot' && e.actor === 'player')).toEqual([]);
  });

  it('records destruction before combat is cleared, grants rewards once, and reloads unchanged', () => {
    let s = atCombat();
    s = structuredClone(s);
    s.combat!.enemy.hull = 2;
    s.combat!.enemy.shield = 0;
    s = apply(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } });
    const { result, cues, compiled } = replay(s);
    expect(result.state.combat).toBeNull();
    expect(result.state.stats.enemiesDefeated).toBe(1);
    expect(cues.some(e => e.kind === 'destroy' && e.actor === 'enemy')).toBe(true);
    expect(compiled.final.enemy.status).toBe('destroyed');
    expect(unwrap(wrap(result.state)).state).toEqual(result.state);
  });

  it('records a real retreat instead of declaring victory or inventing explosions', () => {
    let s = atCombat();
    s = apply(s, { type: 'QUEUE', order: { kind: 'retreat', to: 'lantern' } });
    const { result, cues, compiled } = replay(s);
    expect(result.state.stats.retreats).toBe(1);
    expect(cues.some(e => e.kind === 'retreat' && e.actor === 'player')).toBe(true);
    expect(compiled.final.player.status).toBe('retreated');
    expect(cues.some(e => e.kind === 'destroy')).toBe(false);
  });

  it('records a lethal enemy hit and a terminal explosion before ending the run', () => {
    let s = atCombat();
    s = structuredClone(s);
    s.ship.hull = 1;
    s.ship.shield = 0;
    const { result, cues, compiled } = replay(s);
    expect(result.state.phase).toBe('ended');
    expect(result.state.result?.cause).toBe('hull');
    expect(cues.some(e => e.kind === 'shot' && e.actor === 'enemy')).toBe(true);
    expect(cues.some(e => e.kind === 'destroy' && e.actor === 'player')).toBe(true);
    expect(compiled.final.player.status).toBe('destroyed');
  });
});
