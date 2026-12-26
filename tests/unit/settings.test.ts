import { describe, expect, it } from 'vitest';
import { defaultSettings, sanitizeSettings, loadSettings, SETTINGS_KEY } from '../../src/storage/settings';

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('settings', () => {
  it('defaults follow the specification', () => {
    const s = defaultSettings();
    expect(s.scanIntervalMs).toBe(2000);
    expect(s.debounceMs).toBe(250);
    expect(s.textSize).toBe(18);
    expect(s.inputMode).toBe('one');
    expect(s.twoSwitchAutoAdvance).toBe(false);
    expect(s.speechEnabled).toBe(true);
    expect(sanitizeSettings({ speechEnabled: false }).speechEnabled).toBe(false);
  });

  it('clamps and snaps scan interval to 0.5–8 s in 0.5 s steps, debounce to 0–1000 ms', () => {
    expect(sanitizeSettings({ scanIntervalMs: 100 }).scanIntervalMs).toBe(500);
    expect(sanitizeSettings({ scanIntervalMs: 99999 }).scanIntervalMs).toBe(8000);
    expect(sanitizeSettings({ scanIntervalMs: 1740 }).scanIntervalMs).toBe(1500);
    expect(sanitizeSettings({ debounceMs: -5 }).debounceMs).toBe(0);
    expect(sanitizeSettings({ debounceMs: 5000 }).debounceMs).toBe(1000);
  });

  it('never lets Next and Select share a key', () => {
    const s = sanitizeSettings({ nextKeys: ['Enter'], selectKeys: ['Enter'] });
    expect(s.nextKeys).not.toContain('Enter');
    expect(s.nextKeys.length).toBeGreaterThan(0);
  });

  it('survives corrupt storage without throwing', () => {
    const st = new MemStorage();
    st.setItem(SETTINGS_KEY, '{not json');
    expect(loadSettings(st as unknown as Storage).scanIntervalMs).toBe(2000);
    st.setItem(SETTINGS_KEY, JSON.stringify({ inputMode: 'banana', textSize: 99 }));
    const s = loadSettings(st as unknown as Storage);
    expect(s.inputMode).toBe('one');
    expect(s.textSize).toBe(18);
  });
});
