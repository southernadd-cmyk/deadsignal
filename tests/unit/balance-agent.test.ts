/**
 * Keeps the balance simulation agent (tests/balance) working as the game changes: every
 * policy finishes its runs through the real reducer, and the arena resolves fights. The
 * balance numbers themselves live in docs/BALANCE.md (`npm run balance`), not here.
 */
import { describe, expect, it } from 'vitest';
import { arenaFight, playRun, POLICIES } from '../balance/agent';

describe('balance agent', () => {
  for (const p of POLICIES) {
    it(`${p.label} finishes every run on every difficulty`, () => {
      for (const d of ['story', 'standard', 'hard'] as const) {
        for (let seed = 1; seed <= 3; seed++) {
          const r = playRun(p.id, d, seed);
          expect(r.outcome, `${p.id} ${d} seed ${seed} at ${r.node}`).not.toBe('stuck');
          expect(r.route[0]).toBe('cinder');
        }
      }
    });
  }
  it('the arena resolves a fight with each kind of fit', () => {
    for (const fit of [{}, { weapon: 'ion_disruptor' }, { module: 'shield_pulse' }, { upgrade: 'ablative_hull' }, { gear: 'gunnery_sight' }]) {
      const r = arenaFight('raider', 1, fit);
      expect(r.win || r.fled || r.lost || r.timeout).toBe(true);
    }
  });
});
