import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { startCombat } from '../../src/engine/combat';
import { Rng } from '../../src/engine/rng';
import { WEAPONS } from '../../src/content/equipment';
import type { CombatVisualCue, GameState, GameAction } from '../../src/engine/types';
import { WEAPON_STYLES, buildWeaponEffect, buildWearEffect, wearLevel, createCombatScene,
  compileReplay, sampleCombat, impactRecoil } from '../../src/presentation3d/index.mjs';

function armed(id: string): GameState {
  const s = newGame({ seed: 42, difficulty: 'standard' });
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  s.equipment.weapon = id;
  s.ship.systems.weapons.power = 2;
  s.inventory.parts = 20;
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}
const run = (s: GameState, action: GameAction): GameState => {
  const result = resolve(s, action);
  if (result.error) throw Error(result.error);
  return result.state;
};
function round(id: string, target: 'hull' | 'weapons' | 'engines' | 'shields' = 'hull') {
  let s = armed(id);
  const initial = {
    player: { hull: s.ship.hull, hullMax: s.ship.hullMax, shield: s.ship.shield, shieldMax: s.ship.shieldMax, status: 'active' as const },
    enemy: { hull: s.combat!.enemy.hull, hullMax: s.combat!.enemy.hullMax, shield: s.combat!.enemy.shield, shieldMax: s.combat!.enemy.shieldMax, status: 'active' as const },
  };
  s = run(s, { type: 'QUEUE', order: { kind: 'fire', target, weapon: id } });
  const out = resolve(s, { type: 'COMMIT' });
  expect(out.error).toBeNull();
  const events = out.events.filter(e => e.kind === 'visual').map(e => e.visual!) as CombatVisualCue[];
  return { events, initial, after: out.state };
}

describe('DS09-6 exact weapon art, source verified', () => {
  it('has a unique, non-empty effect for every one of the twelve real installed weapons', () => {
    expect(Object.keys(WEAPON_STYLES).sort()).toEqual(Object.keys(WEAPONS).sort());
    const shapes = Object.values(WEAPON_STYLES).map(w => w.shape);
    expect(new Set(shapes).size).toBe(12);
    for (const style of Object.values(WEAPON_STYLES)) {
      expect(style.lanes).toBeGreaterThan(0);
      expect(style.lanes).toBeLessThanOrEqual(5);
      const geom = buildWeaponEffect(style.shape, style.colour);
      expect(geom.positions.length).toBeGreaterThan(20);
      expect(geom.positions.length).toBe(geom.normals.length);
      expect(geom.positions.length).toBe(geom.colors.length);
    }
    expect(buildWearEffect('scorch').parts).toBeGreaterThan(0);
    expect(buildWearEffect('outage').parts).toBeGreaterThan(0);
  });

  it.each(Object.keys(WEAPONS))('%s: engine emits the actual equipped weapon; playback shows its unique mesh', (id) => {
    const { events, initial, after } = round(id);
    const shot = events.find(e => e.kind === 'shot' && e.actor === 'player');
    expect(shot?.weaponId).toBe(id);
    const replay = { initial, events };
    const compiled = compileReplay(replay);
    const scene = createCombatScene({ seed: 42, enemy: { id: 'raider', archetype: 'raider' }, replay });
    const beat = compiled.beats.find(e => e.kind === 'shot' && e.actor === 'player')!;
    const frame = sampleCombat(scene, beat.start + beat.duration * .34);
    expect(frame.transforms[scene.combat.slots['live-weapon:'+id+':0']].scale).toBeGreaterThan(0);
    for (const other of Object.keys(WEAPON_STYLES).filter(x => x !== id)) {
      expect(frame.transforms[scene.combat.slots['live-weapon:'+other+':0']].scale).toBe(0);
    }
    expect(compiled.final.player.hull).toBe(after.ship.hull);
    if (after.combat)expect(compiled.final.enemy.hull).toBe(after.combat.enemy.hull);
  });

  it('only shows subsystem-break visuals when the resolver confirms actual zero integrity', () => {
    let s = armed('pulse_laser');
    s.combat!.enemy.shield = 0;
    s.combat!.enemy.systems.weapons = 1;
    const initial = {
      player: { hull: s.ship.hull, hullMax: s.ship.hullMax, shield: s.ship.shield, shieldMax: s.ship.shieldMax, status: 'active' as const },
      enemy: { hull: s.combat!.enemy.hull, hullMax: s.combat!.enemy.hullMax, shield: s.combat!.enemy.shield, shieldMax: s.combat!.enemy.shieldMax, status: 'active' as const },
    };
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons', weapon: 'pulse_laser' } });
    const result = resolve(s, { type: 'COMMIT' });
    expect(result.error).toBeNull();
    const events = result.events.filter(e => e.kind === 'visual').map(e => e.visual!) as CombatVisualCue[];
    const shot = events.find(e => e.kind === 'shot' && e.actor === 'player')!;
    expect(shot.targetSystem).toBe('weapons');
    expect(shot.systemDisabled).toBe(true);
    // The enemy repairs weapons later in this same round; the source-timed
    // disabling flash still belongs at the player's shot, before that repair.
    expect(result.state.combat!.enemy.systems.weapons).toBe(1);
    expect(events.some(e => e.kind === 'repair' && e.actor === 'enemy')).toBe(true);
    const replay = { initial, events };
    const compiled = compileReplay(replay);
    const scene = createCombatScene({ seed: 42, enemy: { id: 'raider', archetype: 'raider' }, replay });
    const beat = compiled.beats.find(e => e.systemDisabled)!;
    const frame = sampleCombat(scene, beat.start + beat.duration * .78);
    expect(frame.transforms[scene.combat.slots['subsystem-outage']].scale).toBeGreaterThan(0);
  });

  it('damaged hulls visibly recoil and retain only source-based deterministic scorches', () => {
    expect(wearLevel(30, 30)).toBe(0);
    expect(wearLevel(24, 30)).toBe(1);
    expect(wearLevel(12, 30)).toBe(2);
    expect(wearLevel(4, 30)).toBe(3);
    const initial = {
      player: { hull: 30, hullMax: 30, shield: 4, shieldMax: 4, status: 'active' as const },
      enemy: { hull: 12, hullMax: 12, shield: 0, shieldMax: 2, status: 'active' as const },
    };
    const events = [{ kind: 'shot' as const, actor: 'player' as const, weapon: 'laser' as const,
      weaponId: 'needle_laser', outcome: 'hit' as const, text: 'Needle laser hit.',
      after: { player: initial.player, enemy: { ...initial.enemy, hull: 5 } } }];
    const replay = { initial, events };
    const scene = createCombatScene({ seed: 42, enemy: { id: 'raider', archetype: 'raider' }, replay });
    const beat = scene.combat.compiled.beats[0];
    expect(impactRecoil(beat, .73, 'enemy')).not.toBeNull();
    expect(impactRecoil(beat, .73, 'player')).toBeNull();
    const hit = sampleCombat(scene, beat.start + beat.duration * .73);
    expect(hit.transforms[scene.combat.slots['scorch:enemy:0']].scale).toBeGreaterThan(0);
    expect(hit.transforms[scene.combat.slots['scorch:enemy:1']].scale).toBeGreaterThan(0);
    expect(hit.transforms[scene.combat.slots['scorch:enemy:2']].scale).toBe(0);
    expect(sampleCombat(scene, beat.start + beat.duration * .73).transforms).toEqual(hit.transforms);
    expect(JSON.stringify(replay)).toContain('Needle laser hit');
  });

  it('rejects fabricated/unknown weapon and system outcomes without altering game state', () => {
    const initial = {
      player: { hull: 30, hullMax: 30, shield: 4, shieldMax: 4, status: 'active' as const },
      enemy: { hull: 12, hullMax: 12, shield: 0, shieldMax: 2, status: 'active' as const },
    };
    expect(() => compileReplay({ initial, events: [{
      kind: 'shot', actor: 'player', weapon: 'laser', weaponId: 'not_in_pack',
      outcome: 'miss', text: 'No hit', after: initial,
    }] })).toThrow(/Unknown live player weapon/);
    expect(() => compileReplay({ initial, events: [{
      kind: 'shot', actor: 'player', weapon: 'laser', weaponId: 'needle_laser',
      targetSystem: 'weapons', systemDisabled: true, outcome: 'hit', text: 'Invalid no-damage shot', after: initial,
    }] })).toThrow(/Subsystem damage requires/);
  });
});
