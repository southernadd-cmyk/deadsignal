import { revealConstrainedChoice } from './reveal-choice';
/**
 * ScanController: the one focus engine used on every screen and dialog.
 *
 * It scans the enabled `[data-scan]` buttons of the active scope (the top dialog,
 * otherwise the screen) in DOM order and wraps at the end. Focus is kept by stable
 * `data-id`, so presentation-only re-renders never move it. In one-switch mode (or
 * two-switch with opt-in auto-advance) a timer advances focus; the timer is held
 * while the game resolves a turn, a dialog changes, speech is talking, the window
 * is in the background, or the player has paused scanning.
 */
import type { Settings } from '../storage/settings';
import type { SpeechController } from './speech';

export type HoldReason = 'resolving' | 'modal' | 'speech' | 'blur' | 'capture' | 'input';

export interface ScanHost {
  /** Element whose scannable descendants form the current scan cycle. */
  scope(): HTMLElement | null;
  /** Called when the player selects the focused element. */
  activate(el: HTMLElement): void;
  /** Text to speak for the focused element. */
  speakText(el: HTMLElement): string;
  /** Notifies UI (pause banner etc.) that scan state changed. */
  onStateChange?(): void;
  /** Feedback sound. */
  tick?(kind: 'move' | 'select' | 'blocked'): void;
}

export class ScanController {
  private focusId: string | null = null;
  private holds = new Set<HoldReason>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextIsFirst = true;
  private speechGen = 0;
  private savedFocus: (string | null)[] = [];
  /** Player-requested pause of automatic scanning (one-switch). */
  paused = false;

  constructor(
    private host: ScanHost,
    private settings: () => Settings,
    private speech: SpeechController,
  ) {}

  get autoScan(): boolean {
    const s = this.settings();
    return s.inputMode === 'one' || s.twoSwitchAutoAdvance;
  }

  get currentId(): string | null {
    return this.focusId;
  }

  isHeld(reason?: HoldReason): boolean {
    return reason ? this.holds.has(reason) : this.holds.size > 0;
  }

  items(): HTMLElement[] {
    const scope = this.host.scope();
    if (!scope) return [];
    return Array.from(scope.querySelectorAll<HTMLElement>('[data-scan]')).filter(
      (el) => el.getAttribute('aria-disabled') !== 'true' && !el.hidden && !el.closest('[hidden]'),
    );
  }

  current(): HTMLElement | null {
    const items = this.items();
    return items.find((el) => el.dataset.id === this.focusId) ?? null;
  }

  /**
   * Re-sync after a render. Keeps focus on the same id if it still exists.
   * `prefer` moves focus to a given id; `reset` restarts at the preferred/first item.
   */
  refresh(opts: { prefer?: string | null; reset?: boolean } = {}): void {
    const items = this.items();
    let target: HTMLElement | undefined;
    if (opts.prefer) target = items.find((el) => el.dataset.id === opts.prefer);
    if (!target && !opts.reset && this.focusId) target = items.find((el) => el.dataset.id === this.focusId);
    if (!target) {
      target = items.find((el) => el.hasAttribute('data-autofocus')) ?? items[0];
      this.nextIsFirst = true;
    }
    const changed = !target || target.dataset.id !== this.focusId || opts.reset;
    this.paint(target ?? null, !!changed);
    if (changed) this.restartTimer();
    else if (!this.timer) this.restartTimer();
  }

  /** Remember the main-scope focus before a dialog opens. */
  pushScope(): void {
    this.savedFocus.push(this.focusId);
    this.focusId = null;
    this.nextIsFirst = true;
  }

  /** Restore focus to the element that opened the dialog. */
  popScope(): void {
    this.focusId = this.savedFocus.pop() ?? null;
    this.nextIsFirst = true;
  }

  next(): void {
    this.step(1);
  }

  prev(): void {
    this.step(-1);
  }

  private step(dir: 1 | -1): void {
    const items = this.items();
    if (!items.length) return;
    // Step from the element actually highlighted, so a repeated id can never trap the scan.
    let i = items.findIndex((el) => el.classList.contains('is-scan-focus'));
    if (i < 0) i = items.findIndex((el) => el.dataset.id === this.focusId);
    const n = i < 0 ? 0 : (i + dir + items.length) % items.length;
    this.nextIsFirst = false;
    this.paint(items[n], true);
    this.host.tick?.('move');
    this.restartTimer();
  }

  /** Switch press on Select. Returns false if the press was consumed without acting. */
  select(): boolean {
    if (this.paused) {
      this.setPaused(false);
      return false;
    }
    if (this.holds.has('resolving') || this.holds.has('modal')) {
      this.host.tick?.('blocked');
      return false;
    }
    const el = this.current() ?? this.items()[0];
    if (!el) return false;
    this.host.tick?.('select');
    this.host.activate(el);
    return true;
  }

  /** Pointer or Tab focus landed on a scannable element: follow it. */
  follow(el: HTMLElement): void {
    if (!el.dataset.id || el.dataset.id === this.focusId) return;
    if (!this.items().includes(el)) return;
    this.paint(el, true);
    this.restartTimer();
  }

  setPaused(p: boolean): void {
    if (this.paused === p) return;
    this.paused = p;
    if (p) this.clearTimer();
    else {
      this.nextIsFirst = true;
      this.restartTimer();
    }
    this.host.onStateChange?.();
  }

  hold(reason: HoldReason): void {
    this.holds.add(reason);
    if (reason !== 'speech') this.clearTimer();
    this.host.onStateChange?.();
  }

  release(reason: HoldReason): void {
    if (!this.holds.delete(reason)) return;
    if (reason === 'blur' || reason === 'modal') this.nextIsFirst = true;
    if (!this.holds.size) this.restartTimer();
    this.host.onStateChange?.();
  }

  stop(): void {
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  restartTimer(): void {
    this.clearTimer();
    if (!this.autoScan || this.paused || this.holds.size) return;
    const s = this.settings();
    const dwell = this.nextIsFirst ? s.firstDwellMs : s.scanIntervalMs;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.autoScan || this.paused || this.holds.size) return;
      this.step(1);
    }, dwell);
  }

  private paint(el: HTMLElement | null, announce: boolean): void {
    const scope = this.host.scope();
    scope?.ownerDocument
      .querySelectorAll('.is-scan-focus')
      .forEach((n) => n !== el && n.classList.remove('is-scan-focus'));
    this.focusId = el?.dataset.id ?? null;
    if (!el) return;
    el.classList.add('is-scan-focus');
    if (el.ownerDocument.activeElement !== el) el.focus({ preventScroll: true });
    // Fixed-page DS10 interface: every scannable key is visible in its own
    // menu page. ScrollIntoView would silently shift the whole screen.
    revealConstrainedChoice(el);
    if (!document.documentElement.classList.contains('no-scroll')) {
      el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    if (announce) this.speakFocus(el);
  }

  private speakFocus(el: HTMLElement): void {
    if (!this.speech.active) return;
    const text = this.host.speakText(el);
    const gen = ++this.speechGen;
    const holdIt = this.settings().holdScanForSpeech && this.autoScan;
    if (holdIt) this.hold('speech');
    void this.speech.speak(text).then(() => {
      if (gen === this.speechGen && holdIt) this.release('speech');
    });
    if (!holdIt) return;
    // A newer focus supersedes this utterance: drop the stale hold.
    if (gen !== this.speechGen) this.release('speech');
  }

  /** Re-speak the focused item (Replay speech). */
  replay(): void {
    const el = this.current();
    if (el) this.speakFocus(el);
  }
}
