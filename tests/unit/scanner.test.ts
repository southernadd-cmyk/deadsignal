// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScanController } from '../../src/access/scanner';
import { SpeechController } from '../../src/access/speech';
import { defaultSettings } from '../../src/storage/settings';

function setup(html: string, patch = {}) {
  document.body.innerHTML = `<div id="scope">${html}</div>`;
  const s = { ...defaultSettings(), ...patch };
  const activated: string[] = [];
  const speech = new SpeechController(() => ({ enabled: false, rate: 1, volume: 1 }));
  const sc = new ScanController(
    {
      scope: () => document.getElementById('scope'),
      activate: (el) => activated.push(el.dataset.id!),
      speakText: (el) => el.textContent ?? '',
    },
    () => s,
    speech,
  );
  return { sc, activated, s };
}

const btns = '<button data-id="a" data-scan>A</button><button data-id="b" aria-disabled="true">B</button><button data-id="c" data-scan>C</button>';

describe('scan controller', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('skips disabled items and wraps at the end', () => {
    const { sc } = setup(btns, { inputMode: 'two' });
    sc.refresh();
    expect(sc.currentId).toBe('a');
    sc.next();
    expect(sc.currentId).toBe('c');
    sc.next();
    expect(sc.currentId).toBe('a');
  });

  it('auto-scans in one-switch mode after the first-item dwell, then at the interval', () => {
    const { sc } = setup(btns, { firstDwellMs: 3000, scanIntervalMs: 1000 });
    sc.refresh();
    vi.advanceTimersByTime(2999);
    expect(sc.currentId).toBe('a');
    vi.advanceTimersByTime(1);
    expect(sc.currentId).toBe('c');
    vi.advanceTimersByTime(1000);
    expect(sc.currentId).toBe('a');
  });

  it('two-switch mode does not auto-advance unless opted in', () => {
    const { sc } = setup(btns, { inputMode: 'two' });
    sc.refresh();
    vi.advanceTimersByTime(20000);
    expect(sc.currentId).toBe('a');
  });

  it('holds stop scanning; selecting while resolving does nothing', () => {
    const { sc, activated } = setup(btns, { scanIntervalMs: 1000, firstDwellMs: 1000 });
    sc.refresh();
    sc.hold('resolving');
    vi.advanceTimersByTime(5000);
    expect(sc.currentId).toBe('a');
    expect(sc.select()).toBe(false);
    expect(activated).toEqual([]);
    sc.release('resolving');
    vi.advanceTimersByTime(1000);
    expect(sc.currentId).toBe('c');
  });

  it('paused scanning: the next press only resumes', () => {
    const { sc, activated } = setup(btns);
    sc.refresh();
    sc.setPaused(true);
    vi.advanceTimersByTime(10000);
    expect(sc.select()).toBe(false);
    expect(activated).toEqual([]);
    expect(sc.paused).toBe(false);
    expect(sc.select()).toBe(true);
    expect(activated).toEqual(['a']);
  });

  it('keeps focus on the same id across re-renders', () => {
    const { sc } = setup(btns, { inputMode: 'two' });
    sc.refresh();
    sc.next();
    document.getElementById('scope')!.innerHTML = btns;
    sc.refresh();
    expect(sc.currentId).toBe('c');
  });

  it('restores the opener focus after a dialog scope closes', () => {
    const { sc } = setup(btns, { inputMode: 'two' });
    sc.refresh();
    sc.next();
    sc.pushScope();
    expect(sc.currentId).toBeNull();
    sc.popScope();
    sc.refresh();
    expect(sc.currentId).toBe('c');
  });
});
