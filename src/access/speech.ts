/**
 * Optional in-game speech. Never required: all text is on screen.
 *
 * In the Hub, the shared voice bridge gets first attempt. If it reports that
 * speech never started (unavailable/error/not-started/timeout), the device
 * voice is tried exactly once. Every ticket is bounded, so wait-for-speech
 * scanning can never hang on a stuck bridge or utterance.
 */

import {hubAvailable,hubSpeak,hubCancel,hubDeviceVoice} from './hub-scanner';

export interface SpeechOptions {
  enabled: boolean;
  rate: number;
  volume: number;
}

export type SpeechResult = { reason: string; started: boolean };
export interface SpeechTicket {
  finished: Promise<SpeechResult>;
  cancel(): void;
}

const RETRY_REASONS = new Set(['unavailable', 'error', 'not-started', 'not_started', 'timeout', 'disabled']);

function resultOf(value: unknown): SpeechResult {
  if (typeof value === 'string') return { reason: value, started: value === 'end' || value === 'ended' };
  const v = value as { reason?: unknown; started?: unknown } | null;
  const reason = typeof v?.reason === 'string' ? v.reason : 'end';
  return { reason, started: v?.started === true || reason === 'end' || reason === 'ended' };
}

/** Join messages for speech, adding a full stop only after one that does not already end a sentence. */
export function joinSpoken(parts: readonly string[]): string {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((text, part) => (text ? text + (/[.!?…:]["'”’)]*$/.test(text) ? ' ' : '. ') + part : part), '');
}

export class SpeechController {
  readonly available: boolean;
  private readonly nativeAvailable: boolean;
  private failed = false;
  private last = '';
  private lastAt = 0;
  private generation = 0;
  private activeTicket: SpeechTicket | null = null;
  private speakingNow = false;
  onSpeakingChange?: () => void;

  // Let the scanner finish updating its own hold and focus first.
  private setSpeaking(value: boolean): void {
    if (value === this.speakingNow) return;
    this.speakingNow = value;
    queueMicrotask(() => this.onSpeakingChange?.());
  }

  constructor(private opts: () => SpeechOptions) {
    this.nativeAvailable =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance === 'function';
    this.available = hubAvailable() || this.nativeAvailable;
  }

  get usable(): boolean {
    return this.available;
  }

  get speaking(): boolean { return this.speakingNow; }

  get active(): boolean {
    return this.opts().enabled && this.usable;
  }

  offlineMode(): boolean {
    return typeof window !== 'undefined' && (window.navigator.onLine === false || new URLSearchParams(window.location.search).get('hubOffline') === '1');
  }

  private localVoice(): SpeechSynthesisVoice | null {
    if (!this.nativeAvailable) return null;
    try {
      const locals = window.speechSynthesis.getVoices().filter(v => v.localService === true);
      const preferred = hubDeviceVoice();
      return locals.find(v => preferred?.localService === true && v.name === preferred.name && v.lang === preferred.lang)
        ?? locals.find(v => /^en(?:[-_]|$)/i.test(v.lang)) ?? locals[0] ?? null;
    } catch { return null; }
  }

  offlineNotice(): string {
    if (!this.offlineMode()) return '';
    return this.failed || !this.localVoice() ? 'Offline speech unavailable. Text remains available.' : 'Offline device voice (may vary).';
  }

  statusText(): string {
    const offline = this.offlineNotice();
    if (offline) return offline;
    if (!this.available) return 'Speech is not available in this browser. All information is shown as text.';
    if (this.failed) return 'Speech stopped working in this browser session. All information is shown as text.';
    return this.opts().enabled ? 'Speech is on.' : 'Speech is off.';
  }

  /** Estimate how long an utterance should take; used for watchdogs. */
  static estimateMs(text: string, rate: number): number {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.min(20000, 1200 + (words * 420) / Math.max(0.5, rate));
  }

  private boundedMs(text: string): number {
    return Math.min(30000, Math.max(4000, SpeechController.estimateMs(text, this.opts().rate) * 2));
  }

  private nativeTicket(text: string, force: boolean): SpeechTicket {
    let done = false;
    let resolveFinish: (r: SpeechResult) => void = () => {};
    const finished = new Promise<SpeechResult>((resolve) => { resolveFinish = resolve; });
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    const finish = (result: SpeechResult) => {
      if (done) return;
      done = true;
      if (watchdog) clearTimeout(watchdog);
      resolveFinish(result);
    };
    const ticket: SpeechTicket = {
      finished,
      cancel: () => {
        try { window.speechSynthesis.cancel(); } catch { /* already gone */ }
        finish({ reason: 'cancelled', started: false });
      },
    };
    if (!this.nativeAvailable) {
      finish({ reason: 'unavailable', started: false });
      return ticket;
    }
    try {
      const { rate, volume } = this.opts();
      const offline = this.offlineMode();
      const local = offline ? this.localVoice() : null;
      if (offline && !local) { finish({ reason: 'unavailable', started: false }); return ticket; }
      const u = new SpeechSynthesisUtterance(text);
      if (local) u.voice = local;
      u.rate = rate;
      u.volume = force ? Math.max(.85, volume) : volume;
      let started = false;
      u.onstart = () => { started = true; };
      u.onend = () => finish({ reason: 'end', started: true });
      u.onerror = () => finish({ reason: 'error', started });
      watchdog = setTimeout(() => {
        try { window.speechSynthesis.cancel(); } catch { /* already gone */ }
        finish({ reason: 'timeout', started });
      }, this.boundedMs(text));
      window.speechSynthesis.speak(u);
    } catch {
      finish({ reason: 'error', started: false });
    }
    return ticket;
  }

  /**
   * Start one utterance and return its ticket. Hub first when present; a
   * never-started Hub failure retries the device voice once. `failed` (and
   * therefore the status text) is set only when every attempted route fails.
   */
  ticket(text: string, force = false): SpeechTicket | null {
    if (!(force ? this.usable : this.active) || !text.trim()) return null;
    this.cancel();
    const gen = ++this.generation;
    this.setSpeaking(true);
    let cancelled = false;
    let inner: SpeechTicket | null = null;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    let resolveFinish: (r: SpeechResult) => void = () => {};
    const finished = new Promise<SpeechResult>((resolve) => { resolveFinish = resolve; });
    const finish = (result: SpeechResult) => {
      if (watchdog) clearTimeout(watchdog);
      if (gen === this.generation) {
        this.setSpeaking(false);
        if (this.activeTicket === ticket) this.activeTicket = null;
        if (result.reason === 'end' || result.reason === 'ended') this.failed = false;
      }
      resolveFinish(result);
    };
    const ticket: SpeechTicket = {
      finished,
      cancel: () => {
        cancelled = true;
        inner?.cancel();
        if (!this.offlineMode() && hubAvailable()) { try { hubCancel(); } catch { /* already gone */ } }
        finish({ reason: 'cancelled', started: false });
      },
    };
    this.activeTicket = ticket;

    const runNative = async (): Promise<SpeechResult> => {
      inner = this.nativeTicket(text, force);
      if (cancelled) inner.cancel();
      const result = await inner.finished;
      if (!cancelled && result.reason !== 'end' && result.reason !== 'cancelled') this.failed = true;
      return result;
    };

    void (async () => {
      if (this.offlineMode() || !hubAvailable()) {
        finish(await runNative());
        return;
      }
      let hubResult: SpeechResult;
      try {
        const hubTicket = hubSpeak(text, force);
        inner = {
          finished: hubTicket.finished.then(resultOf, () => ({ reason: 'error', started: false })),
          cancel: () => { try { hubTicket.cancel(); } catch { /* already gone */ } },
        };
        if (cancelled) inner.cancel();
        hubResult = await Promise.race([
          inner.finished,
          new Promise<SpeechResult>((resolve) => {
            watchdog = setTimeout(() => resolve({ reason: 'timeout', started: false }), this.boundedMs(text));
          }),
        ]);
        if (watchdog) clearTimeout(watchdog);
      } catch {
        hubResult = { reason: 'error', started: false };
      }
      if (cancelled) return;
      if (!hubResult.started && RETRY_REASONS.has(hubResult.reason)) {
        // Never started through the bridge: one device-voice attempt.
        try { inner?.cancel(); } catch { /* already gone */ }
        finish(await runNative());
        return;
      }
      if (hubResult.reason === 'timeout') {
        // Started but stuck: stop it rather than speaking over it.
        try { inner?.cancel(); } catch { /* already gone */ }
        this.failed = true;
      }
      finish(hubResult);
    })();
    return ticket;
  }

  /**
   * Speak text, interrupting anything stale. Resolves when finished (or abandoned).
   * Identical text repeated within 400 ms is ignored to avoid duplicate announcements.
   */
  speak(text: string, force = false): Promise<void> {
    if (!(force ? this.usable : this.active) || !text.trim()) return Promise.resolve();
    const now = Date.now();
    if (text === this.last && now - this.lastAt < 400) return Promise.resolve();
    this.last = text;
    this.lastAt = now;
    const ticket = this.ticket(text, force);
    return ticket ? ticket.finished.then(() => undefined) : Promise.resolve();
  }

  /** Replay the most recent announcement. */
  replay(): Promise<void> {
    const t = this.last;
    this.last = '';
    return this.speak(t);
  }

  get lastText(): string {
    return this.last;
  }

  cancel(): void {
    this.generation++;
    const active = this.activeTicket;
    this.activeTicket = null;
    this.setSpeaking(false);
    active?.cancel();
  }
}
