/**
 * Optional in-game speech via the Web Speech API. Never required: all text is on screen.
 * speak() always resolves — on end, on error, or when a watchdog fires because some
 * browsers never report the end of an utterance — so scanning can never hang on speech.
 */

import {hubAvailable,hubSpeak,hubCancel} from './hub-scanner';

export interface SpeechOptions {
  enabled: boolean;
  rate: number;
  volume: number;
}

export class SpeechController {
  readonly available: boolean;
  private failed = false;
  private last = '';
  private lastAt = 0;
  private generation = 0;
  private pendingResolve: (() => void) | null = null;
  private watchdog: ReturnType<typeof setTimeout> | null = null;

  constructor(private opts: () => SpeechOptions) {
    this.available = hubAvailable() ||
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance === 'function';
  }

  get usable(): boolean {
    return this.available && !this.failed;
  }

  get speaking(): boolean { return this.pendingResolve !== null; }

  get active(): boolean {
    return this.opts().enabled && this.usable;
  }

  statusText(): string {
    if (!this.available) return 'Speech is not available in this browser. All information is shown as text.';
    if (this.failed) return 'Speech stopped working in this browser session. All information is shown as text.';
    return this.opts().enabled ? 'Speech is on.' : 'Speech is off.';
  }

  /** Estimate how long an utterance should take; used for the watchdog. */
  static estimateMs(text: string, rate: number): number {
    const words = text.trim().split(/\s+/).length;
    return Math.min(20000, 1200 + (words * 420) / Math.max(0.5, rate));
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
    this.cancel();
    const gen = ++this.generation;
    if(hubAvailable()){const ticket=hubSpeak(text,force);return new Promise<void>(resolve=>{this.pendingResolve=resolve;void ticket.finished.then(()=>{if(gen===this.generation)this.pendingResolve=null;resolve();},()=>{if(gen===this.generation)this.pendingResolve=null;resolve();});});}
    const { rate, volume } = this.opts();
    return new Promise<void>((resolve) => {
      const done = () => {
        if (gen !== this.generation || this.pendingResolve !== done) return;
        if (this.watchdog) clearTimeout(this.watchdog);
        this.watchdog = null;
        if (this.pendingResolve === done) this.pendingResolve = null;
        resolve();
      };
      this.pendingResolve = done;
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.rate = rate;
        u.volume = force ? Math.max(.85, volume) : volume;
        u.onend = () => gen === this.generation && done();
        u.onerror = () => done();
        this.watchdog = setTimeout(done, SpeechController.estimateMs(text, rate) * 2);
        window.speechSynthesis.speak(u);
      } catch {
        this.failed = true;
        done();
      }
    });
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
    if (this.pendingResolve) this.pendingResolve();
    this.pendingResolve = null;
    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = null;
    if(hubAvailable()){hubCancel();return;}
    if (this.usable) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        this.failed = true;
      }
    }
  }
}
