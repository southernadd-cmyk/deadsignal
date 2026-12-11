import { describe, expect, it } from 'vitest';
import { PressFilter } from '../../src/access/input';
import { defaultSettings, type Settings } from '../../src/storage/settings';

function make(patch: Partial<Settings> = {}) {
  const s = { ...defaultSettings(), ...patch };
  return { s, f: new PressFilter(() => s) };
}

describe('switch press filter', () => {
  it('one-switch mode: Space and Enter both select', () => {
    const { f } = make();
    expect(f.commandFor('Space')).toBe('select');
    expect(f.commandFor('Enter')).toBe('select');
    expect(f.commandFor('KeyA')).toBeNull();
  });

  it('two-switch mode: Space = next, Enter = select', () => {
    const { f } = make({ inputMode: 'two' });
    expect(f.commandFor('Space')).toBe('next');
    expect(f.commandFor('Enter')).toBe('select');
  });

  it('a held key or OS auto-repeat produces exactly one press', () => {
    const { f } = make({ debounceMs: 0 });
    expect(f.down('Space', false, 1000).accepted).toBe(true);
    expect(f.down('Space', true, 1100).reason).toBe('repeat');
    expect(f.down('Space', false, 1200).reason).toBe('held');
    f.up('Space');
    expect(f.down('Space', false, 1300).accepted).toBe(true);
  });

  it('debounce ignores a second press inside the window', () => {
    const { f } = make({ debounceMs: 250 });
    expect(f.down('Space', false, 0).accepted).toBe(true);
    f.up('Space');
    expect(f.down('Space', false, 100).reason).toBe('debounce');
    f.up('Space');
    expect(f.down('Space', false, 400).accepted).toBe(true);
  });

  it('reset clears held keys after window blur', () => {
    const { f } = make({ debounceMs: 0 });
    f.down('Enter', false, 0);
    f.reset();
    expect(f.down('Enter', false, 10).accepted).toBe(true);
  });
});
