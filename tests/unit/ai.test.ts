/** CONTENT05 tactical AI: TypeScript port checked against the pack's reference fixtures. */
import { describe, expect, it } from 'vitest';
import fixtures from '../../docs/content05/policy-fixtures.json';
import { chooseIntent, fnv1a, type AiSnapshot } from '../../src/engine/ai';
import { ENEMIES, PACK_ENEMIES, SECTOR_BOSSES, validateEnemies } from '../../src/content/enemies';

describe('CONTENT05 enemy definitions', () => {
  it('load and validate: 20 CONTENT05 ships and one explicit-only narrative patrol', () => {
    expect(Object.keys(PACK_ENEMIES)).toHaveLength(20);
    expect(Object.keys(ENEMIES).filter(id => !Object.hasOwn(PACK_ENEMIES,id))).toEqual(['aapa_patrol']);
    expect(ENEMIES.aapa_patrol.randomWeight).toBe(0);
    expect(ENEMIES.aapa_patrol.sectorIds).toEqual(['aapa_corridor']);
    expect(validateEnemies()).toEqual([]);
    for (const id of Object.values(SECTOR_BOSSES)) {
      expect(ENEMIES[id].boss).toBe(true);
      expect(ENEMIES[id].randomWeight).toBe(0);
    }
    expect(ENEMIES.raider.randomWeight).toBe(0);
  });

  it('keeps the training raider numbers, with the DS06 incendiary shot', () => {
    const r = ENEMIES.raider;
    expect([r.hull, r.shield, r.shieldRegen]).toEqual([12, 2, 1]);
    expect(r.pattern.map((p) => [p.name, p.damage ?? 0, p.target ?? null])).toEqual([
      ['Pulse shot', 4, 'weapons'],
      ['Incendiary heavy shot', 6, 'engines'],
      ['Recharge shields', 0, null],
    ]);
    expect(r.pattern[1].hazard).toBe('fire');
    expect(PACK_ENEMIES.raider.pattern[1].hazard).toBeUndefined();
  });

  it('preserves non-interruptible boss discharges', () => {
    expect(ENEMIES.quarantine_eye.pattern.find((p) => p.name === 'Isolation discharge')!.interruptible).toBe(false);
  });
});

describe('tactical AI (port of reference_ai.py)', () => {
  it('FNV-1a matches the reference hash', () => {
    expect(fnv1a('')).toBe(2166136261);
    expect(fnv1a('a')).toBe(0xe40c292c);
  });

  const list = fixtures as unknown as { enemyId: string; snapshot: AiSnapshot; expectedIntent: Record<string, unknown>; reason: string }[];
  it(`matches all ${list.length} reference fixtures exactly (intent and reason)`, () => {
    expect(list.length).toBe(80);
    for (const f of list) {
      const before = JSON.stringify(f.snapshot);
      const got = chooseIntent(PACK_ENEMIES[f.enemyId], f.snapshot);
      const { hazard: _h, ...intent } = got.intent;
      expect(intent, `${f.enemyId} ${JSON.stringify(f.snapshot.memory)} r${f.snapshot.round}`).toEqual(f.expectedIntent);
      expect(got.reason).toBe(f.reason);
      expect(JSON.stringify(f.snapshot)).toBe(before);
    }
  });

  it('is deterministic: repeated calls give the same choice', () => {
    const f = list[10];
    const a = chooseIntent(PACK_ENEMIES[f.enemyId], f.snapshot);
    const b = chooseIntent(PACK_ENEMIES[f.enemyId], f.snapshot);
    expect(a).toEqual(b);
  });
});
