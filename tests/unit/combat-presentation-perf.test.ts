/** DS09-7: purely visual camera, frame pacing and renderer single-draw contract. */
import { describe, it, expect } from 'vitest';
import {
  createCombatScene, combatPreset, sampleCombat, sampleCombatCamera,
  createCombatPlaybackClock, combatFrameIntervalMs, MAX_REPLAY_FRAME_DELTA_MS,
  createManagedRenderer,
} from '../../src/presentation3d/index.mjs';

function scene(name: 'victory' | 'defence' | 'retreat' | 'defeat' = 'victory') {
  return createCombatScene({
    seed: 82311, enemy: { id: 'raider', name: 'Test Raider', archetype: 'raider' },
    replay: combatPreset(name),
  });
}

describe('DS09-7 camera direction and animation boundaries', () => {
  it('always returns to stable wide framing at each beat boundary and after completion', () => {
    for (const name of ['victory', 'defence', 'retreat', 'defeat'] as const) {
      const s = scene(name);
      const original = JSON.stringify(s.combat.compiled);
      for (const beat of s.combat.compiled.beats) {
        const pose = sampleCombatCamera(s, sampleCombat(s, beat.start));
        expect(pose.eye).toEqual(s.camera.eye);
        expect(pose.target).toEqual(s.camera.target);
      }
      const done = sampleCombatCamera(s, sampleCombat(s, s.combat.compiled.duration));
      expect(done.eye).toEqual(s.camera.eye);
      expect(done.target).toEqual(s.camera.target);
      expect(JSON.stringify(s.combat.compiled)).toBe(original);
    }
  });

  it('tracks a real shot from attacker towards the victim with an eased bounded impulse', () => {
    const s = scene();
    const b = s.combat.compiled.beats.find(x => x.kind === 'shot' && x.actor === 'player')!;
    const before = sampleCombatCamera(s, sampleCombat(s, b.start + b.duration * .25));
    const after = sampleCombatCamera(s, sampleCombat(s, b.start + b.duration * .76));
    expect(before.target[0]).toBeLessThan(0);
    expect(after.target[0]).toBeGreaterThan(0);
    for (let p = 0; p <= 1; p += .05) {
      const frame = sampleCombat(s, b.start + b.duration * p);
      const pose = sampleCombatCamera(s, frame);
      const { eye, target } = pose;
      expect([...eye, ...target].every(Number.isFinite)).toBe(true);
      expect(Math.abs(eye[0] - s.camera.eye[0])).toBeLessThanOrEqual(1.101);
      expect(Math.abs(eye[1] - s.camera.eye[1])).toBeLessThanOrEqual(1.601);
      expect(Math.abs(eye[2] - s.camera.eye[2])).toBeLessThanOrEqual(2.101);
      expect(Math.abs(target[0])).toBeLessThanOrEqual(1.401);
      expect(Math.abs(target[1])).toBeLessThanOrEqual(.501);
      expect(Math.abs(target[2])).toBeLessThanOrEqual(.501);
    }
  });

  it('holds the wide camera on retreat and on reduced-motion every frame', () => {
    const s = scene('retreat');
    for (const beat of s.combat.compiled.beats) {
      const frame = sampleCombat(s, beat.start + beat.duration * .55);
      const still = sampleCombatCamera(s, frame, { reducedMotion: true });
      expect(still.eye).toEqual(s.camera.eye);
      expect(still.target).toEqual(s.camera.target);
      if (beat.kind === 'retreat') {
        const moving = sampleCombatCamera(s, frame);
        expect(moving.eye).toEqual(s.camera.eye);
        expect(moving.target).toEqual(s.camera.target);
      }
    }
  });
});

describe('DS09-7 cosmetic playback performance budget', () => {
  it('runs WebGL at <=30 FPS, the Canvas3D software path at <=20 FPS', () => {
    expect(combatFrameIntervalMs('WebGL2 offline fallback')).toBeCloseTo(1000 / 30);
    expect(combatFrameIntervalMs('Canvas3D software fallback')).toBeCloseTo(1000 / 20);
    expect(combatFrameIntervalMs('Graphics offline')).toBeCloseTo(1000 / 30);
  });

  it('never skips an entire scene after a hidden tab, a long GPU frame or a bad clock', () => {
    const c = createCombatPlaybackClock();
    expect(c.sample(1000)).toBe(0);
    expect(c.sample(1016)).toBe(16);
    expect(c.sample(1049)).toBe(49);
    expect(c.sample(20_000, false)).toBe(49);
    expect(c.sample(30_000, true)).toBe(49);
    expect(c.sample(30_033, true)).toBe(82);
    expect(c.sample(500_000)).toBe(82 + MAX_REPLAY_FRAME_DELTA_MS);
    expect(c.sample(499_000)).toBe(82 + MAX_REPLAY_FRAME_DELTA_MS);
    expect(c.sample(Number.NaN)).toBe(82 + MAX_REPLAY_FRAME_DELTA_MS);
    c.reset();
    expect(c.sample(1_000_000)).toBe(0);
  });

  it('can batch a single display draw after transforms and camera on a managed renderer', () => {
    const calls: string[] = [];
    const canvas = {
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;
    const mock = {
      backend: 'WebGL2 offline fallback',
      setScene() { calls.push('scene'); },
      setTransforms(_: unknown, redraw = true) { calls.push('transforms'); if (redraw) this.draw(); },
      setCamera(_: unknown, redraw = true) { calls.push('camera'); if (redraw) this.draw(); },
      setAngle() { calls.push('angle'); },
      draw() { calls.push('draw'); },
      dispose() { calls.push('dispose'); },
    };
    const renderer = createManagedRenderer(canvas, [{ name: 'mock', create: () => mock }]);
    renderer.setScene(scene());
    calls.length = 0;
    renderer.setTransforms([], false);
    renderer.setCamera({ eye: [0, 8, 25], target: [0, 0, 0], height: 10.5 }, false);
    renderer.draw();
    expect(calls).toEqual(['transforms', 'camera', 'draw']);
    renderer.setTransforms([]); // old default redraw remains backward-compatible
    expect(calls.at(-1)).toBe('draw');
    renderer.dispose();
  });

  it('samples 180 successive combat frames without mutating the source or inventing health', () => {
    const s = scene('defence');
    const source = JSON.stringify(s.combat.compiled);
    const started = performance.now();
    let final = null;
    for (let n = 0; n < 180; n++) {
      const t = s.combat.compiled.duration * n / 179;
      const frame = sampleCombat(s, t);
      const camera = sampleCombatCamera(s, frame);
      expect(frame.transforms).toHaveLength(s.objects.length);
      expect([...camera.eye, ...camera.target].every(Number.isFinite)).toBe(true);
      final = frame.state;
    }
    const elapsed = performance.now() - started;
    console.info(`DS09-7 sampler benchmark: 180 frames in ${elapsed.toFixed(1)}ms (measurement, not a GPU claim)`);
    expect(final).toEqual(s.combat.compiled.final);
    expect(JSON.stringify(s.combat.compiled)).toBe(source);
  });
});
