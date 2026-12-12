/** Player settings. Stored separately from game saves and survive new runs. */

export type InputMode = 'one' | 'two';
export type TextSize = 18 | 22 | 26;

export interface Settings {
  version: 1;
  firstLaunchDone: boolean;
  inputMode: InputMode;
  /** One-switch: any of these keys selects the scanned item. */
  oneSwitchKeys: string[];
  /** Two-switch: move to next item. */
  nextKeys: string[];
  /** Two-switch: select the focused item. */
  selectKeys: string[];
  scanIntervalMs: number;
  firstDwellMs: number;
  debounceMs: number;
  twoSwitchAutoAdvance: boolean;
  speechEnabled: boolean;
  speechRate: number;
  speechVolume: number;
  speakDescriptions: boolean;
  holdScanForSpeech: boolean;
  sfxVolume: number;
  musicVolume: number;
  ambienceVolume: number;
  uiVolume: number;
  masterVolume: number;
  focusCueEnabled: boolean;
  duckMusicDuringSpeech: boolean;
  muted: boolean;
  highContrast: boolean;
  /** Optional 3D viewport: off keeps all text and switch actions, and avoids GPU work. */
  graphicsEnabled: boolean;
  textSize: TextSize;
  reducedMotion: boolean;
  hints: boolean;
  /** Speak crew voice lines aloud (they are always in the log and journal). */
  crewVoice: boolean;
}

export const SETTINGS_KEY = 'deadsignal.settings.v1';

export const DEFAULT_ONE_KEYS = ['Space', 'Enter', 'NumpadEnter'];
export const DEFAULT_NEXT_KEYS = ['Space'];
export const DEFAULT_SELECT_KEYS = ['Enter', 'NumpadEnter'];

export function defaultSettings(prefersReducedMotion = false): Settings {
  return {
    version: 1,
    firstLaunchDone: false,
    inputMode: 'one',
    oneSwitchKeys: [...DEFAULT_ONE_KEYS],
    nextKeys: [...DEFAULT_NEXT_KEYS],
    selectKeys: [...DEFAULT_SELECT_KEYS],
    scanIntervalMs: 2000,
    firstDwellMs: 2000,
    debounceMs: 250,
    twoSwitchAutoAdvance: false,
    speechEnabled: false,
    speechRate: 1,
    speechVolume: 1,
    speakDescriptions: true,
    holdScanForSpeech: true,
    sfxVolume: 0.4,
    musicVolume: 0.35,
    ambienceVolume: 0.2,
    uiVolume: 0.45,
    masterVolume: 1,
    focusCueEnabled: false,
    duckMusicDuringSpeech: true,
    muted: false,
    highContrast: false,
    graphicsEnabled: true,
    textSize: 18,
    reducedMotion: prefersReducedMotion,
    hints: true,
    crewVoice: true,
  };
}

export const SCAN_MIN = 500;
export const SCAN_MAX = 8000;
export const SCAN_STEP = 500;
export const DEBOUNCE_MIN = 0;
export const DEBOUNCE_MAX = 1000;
export const DEBOUNCE_STEP = 50;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const snap = (v: number, step: number) => Math.round(v / step) * step;

function keyList(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return [...fallback];
  const keys = v.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length < 40);
  return keys.length ? Array.from(new Set(keys)) : [...fallback];
}

/** Merge unknown stored data onto defaults, clamping every value to its legal range. */
export function sanitizeSettings(raw: unknown, base: Settings = defaultSettings()): Settings {
  const s = { ...base };
  if (!raw || typeof raw !== 'object') return s;
  const r = raw as Record<string, unknown>;
  const bool = (k: keyof Settings) => {
    if (typeof r[k] === 'boolean') (s as Record<string, unknown>)[k] = r[k];
  };
  const num = (k: keyof Settings, lo: number, hi: number, step?: number) => {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v)) {
      (s as Record<string, unknown>)[k] = clamp(step ? snap(v, step) : v, lo, hi);
    }
  };
  bool('firstLaunchDone');
  if (r.inputMode === 'one' || r.inputMode === 'two') s.inputMode = r.inputMode;
  s.oneSwitchKeys = keyList(r.oneSwitchKeys, base.oneSwitchKeys);
  s.nextKeys = keyList(r.nextKeys, base.nextKeys);
  s.selectKeys = keyList(r.selectKeys, base.selectKeys);
  // Next and Select must never share a key, or two-switch mode cannot select.
  s.nextKeys = s.nextKeys.filter((k) => !s.selectKeys.includes(k));
  if (!s.nextKeys.length) {
    s.nextKeys = [...DEFAULT_NEXT_KEYS];
    s.selectKeys = [...DEFAULT_SELECT_KEYS];
  }
  num('scanIntervalMs', SCAN_MIN, SCAN_MAX, SCAN_STEP);
  num('firstDwellMs', SCAN_MIN, SCAN_MAX, SCAN_STEP);
  num('debounceMs', DEBOUNCE_MIN, DEBOUNCE_MAX, DEBOUNCE_STEP);
  bool('twoSwitchAutoAdvance');
  bool('speechEnabled');
  num('speechRate', 0.5, 2);
  num('speechVolume', 0, 1);
  bool('speakDescriptions');
  bool('holdScanForSpeech');
  num('sfxVolume', 0, 1);
  for (const k of ['musicVolume', 'ambienceVolume', 'uiVolume', 'masterVolume'] as const) num(k, 0, 1);
  bool('focusCueEnabled');
  bool('duckMusicDuringSpeech');
  bool('muted');
  bool('highContrast');
  bool('graphicsEnabled');
  if (r.textSize === 18 || r.textSize === 22 || r.textSize === 26) s.textSize = r.textSize;
  bool('reducedMotion');
  bool('hints');
  bool('crewVoice');
  return s;
}

export function loadSettings(storage: Storage | undefined, prefersReducedMotion = false): Settings {
  const base = defaultSettings(prefersReducedMotion);
  if (!storage) return base;
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return base;
    return sanitizeSettings(JSON.parse(raw), base);
  } catch {
    return base;
  }
}

export function saveSettings(storage: Storage | undefined, s: Settings): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** Human-readable key name for a KeyboardEvent.code. */
export function keyName(code: string): string {
  if (code === 'Space') return 'Space';
  if (code === 'Enter') return 'Enter';
  if (code === 'NumpadEnter') return 'Keypad Enter';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Keypad ' + code.slice(6);
  if (code.startsWith('Arrow')) return code.slice(5) + ' arrow';
  return code;
}

export function describeKeys(codes: string[]): string {
  return codes.map(keyName).join(' or ');
}
