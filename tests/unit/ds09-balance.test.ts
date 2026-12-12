/** DS09-1: dock relief and the softened Quarantine Eye (owner decision 2026-12-12). */
import { describe, expect, it } from 'vitest';
import { newGame } from '../../src/engine/game';
import { startEncounter, DOCK_RELIEF } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import { CAMPAIGN_DOCK } from '../../src/content/campaign';
import { ENEMIES, PACK_ENEMIES } from '../../src/content/enemies';

describe('dock relief', () => {
  it('gives supplies once, on the first arrival at the Relay and Beyond docks only', () => {
    const s = newGame({ seed: 3, difficulty: 'standard', mode: 'campaign' });
    s.visited.push(s.nodeId);
    let before = s.inventory.supplies;
    startEncounter(s, [], CAMPAIGN_DOCK, new Rng(1));
    expect(s.inventory.supplies).toBe(before); // the Drift dock: no relief
    s.sectorId = 'the_shattered_relay';
    s.nodeId = 'the_shattered_relay:dock';
    s.visited.push(s.nodeId);
    before = s.inventory.supplies;
    startEncounter(s, [], CAMPAIGN_DOCK, new Rng(1));
    expect(s.inventory.supplies).toBe(before + DOCK_RELIEF);
    expect(s.log.some((l) => l.text.startsWith('Relief stores'))).toBe(true);
    s.visited.push(s.nodeId); // a revisit
    startEncounter(s, [], CAMPAIGN_DOCK, new Rng(1));
    expect(s.inventory.supplies).toBe(before + DOCK_RELIEF);
  });
  it('never applies in the Drift slice', () => {
    const s = newGame({ seed: 3, difficulty: 'standard' });
    const before = s.inventory.supplies;
    startEncounter(s, [], CAMPAIGN_DOCK, new Rng(1));
    expect(s.inventory.supplies).toBe(before);
  });
});

describe('Quarantine Eye tuning', () => {
  it('hull 20 and discharge 7 in play; the pack values stay as supplied', () => {
    expect(ENEMIES.quarantine_eye.hull).toBe(20);
    expect(ENEMIES.quarantine_eye.pattern.find((p) => p.name === 'Isolation discharge')!.damage).toBe(7);
    expect(PACK_ENEMIES.quarantine_eye.hull).toBe(23);
    expect(PACK_ENEMIES.quarantine_eye.pattern.find((p) => p.name === 'Isolation discharge')!.damage).toBe(8);
  });
});
