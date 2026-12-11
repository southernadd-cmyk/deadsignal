import { describe, expect, it } from 'vitest';
import { action, group, resolveLevel, MAX_SCAN_GROUP, isEnabled } from '../../src/access/menu';

const noop = () => undefined;
const items = (n: number, prefix = 'a') => Array.from({ length: n }, (_, i) => action(`${prefix}${i}`, `Item ${i}`, noop));

describe('menu levels', () => {
  it('shows a short root list as-is with no Back', () => {
    const l = resolveLevel(items(4), [], 0);
    expect(l.entries.map((e) => e.id)).toEqual(['a0', 'a1', 'a2', 'a3']);
  });

  it('never exceeds the scan group cap, adding More and Back', () => {
    const root = [group('g', 'Group', items(14))];
    for (let page = 0; page < 5; page++) {
      const l = resolveLevel(root, ['g'], page);
      expect(l.entries.length).toBeLessThanOrEqual(MAX_SCAN_GROUP);
      expect(l.entries.at(-1)!.id).toBe('__back');
      expect(l.entries.some((e) => e.id === '__more')).toBe(true);
    }
  });

  it('pages cover every child exactly once and wrap around', () => {
    const root = [group('g', 'Group', items(11))];
    const seen: string[] = [];
    const first = resolveLevel(root, ['g'], 0);
    for (let p = 0; p < first.pageCount; p++) {
      seen.push(...resolveLevel(root, ['g'], p).entries.filter((e) => e.kind === 'action').map((e) => e.id));
    }
    expect(seen.sort()).toEqual(items(11).map((i) => i.id).sort());
    expect(resolveLevel(root, ['g'], first.pageCount).page).toBe(0);
  });

  it('respects a smaller capacity (one-switch reserves a stop for Pause scanning)', () => {
    const l = resolveLevel([group('g', 'G', items(8))], ['g'], 0, 5);
    expect(l.entries.length).toBeLessThanOrEqual(5);
  });

  it('drops a path into a group that no longer exists or is fully disabled', () => {
    const dead = group('g', 'G', [action('x', 'X', noop, { enabled: false })]);
    expect(isEnabled(dead)).toBe(false);
    expect(resolveLevel([dead], ['g'], 0).path).toEqual([]);
    expect(resolveLevel(items(2), ['missing'], 0).path).toEqual([]);
  });
});
