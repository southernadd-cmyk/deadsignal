import type { HoldReason, ScanHost } from './scanner';
import type { SpeechController } from './speech';

/** Only the trusted Switch Game Hub can request this session-only mode. */
export function keyboardEnabled(win: Window): boolean {
  const query = new URLSearchParams(win.location.search);
  if (query.getAll('hubKeyboard').length !== 1 || query.get('hubKeyboard') !== '1') return false;
  try {
    return win.parent !== win && win.parent.location.origin === win.location.origin &&
      /^\/switch\/(?:index\.html)?$/.test(win.parent.location.pathname);
  } catch { return false; }
}

/** DOM focus, not a timer or a virtual scan cursor, owns native choices.
 * Keep an ID only to restore a button when a render replaces its element. */
export class KeyboardController {
  readonly autoScan = false;
  readonly paused = false;
  private focusId: string | null = null;
  private saved: (string | null)[] = [];
  private restore: string | null = null;
  private holds = new Set<HoldReason>();
  private painting = false;

  constructor(private host: ScanHost, private speech: SpeechController) {}
  get currentId(): string | null { return this.focusId; }
  items(): HTMLElement[] {
    return Array.from(this.host.scope()?.querySelectorAll<HTMLElement>('button[data-scan]') ?? [])
      .filter(el => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0);
  }
  current(): HTMLElement | null {
    return this.items().find(el => el.dataset.id === this.focusId) ?? null;
  }
  isHeld(reason?: HoldReason): boolean { return reason ? this.holds.has(reason) : this.holds.size > 0; }
  refresh(opts: { prefer?: string | null; reset?: boolean } = {}): void {
    if (this.painting) return;
    const items = this.items();
    const preferred = this.restore ?? opts.prefer;
    this.restore = null;
    const doc = this.host.scope()?.ownerDocument;
    const actual = items.find(el => el === doc?.activeElement);
    const el = items.find(el => preferred && el.dataset.id === preferred) ??
      (!opts.reset ? actual ?? items.find(el => el.dataset.id === this.focusId) : undefined) ??
      items.find(el => el.hasAttribute('data-autofocus')) ?? items[0];
    const changed = el?.dataset.id !== this.focusId || opts.reset;
    this.focusId = el?.dataset.id ?? null;
    // Never pull focus from the Hub or a different tab. After a DOM rebuild
    // within the focused iframe, restore the equivalent actual native button.
    this.painting = true;
    try {
      if (doc?.hasFocus() && el && el !== doc.activeElement) el.focus();
      this.host.onStateChange?.();
    } finally { this.painting = false; }
    if (doc?.hasFocus() && changed && el) this.speak(el);
  }
  pushScope(): void { this.saved.push(this.focusId); this.focusId = null; }
  popScope(): void { this.restore = this.saved.pop() ?? null; this.focusId = this.restore; }
  follow(el: HTMLElement): void {
    if (this.painting || !this.items().includes(el)) return;
    const changed = el.dataset.id !== this.focusId;
    this.focusId = el.dataset.id ?? null;
    this.host.onStateChange?.();
    if (changed) this.speak(el);
  }
  private speak(el: HTMLElement): void {
    if (this.speech.active && !this.holds.has('speech')) void this.speech.speak(this.host.speakText(el));
  }
  replay(text?: string): void {
    if (text) { if (this.speech.active) void this.speech.speak(text); }
    else { const el = this.current(); if (el) this.speak(el); }
  }
  hold(reason: HoldReason): void { this.holds.add(reason); }
  release(reason: HoldReason): void { this.holds.delete(reason); }
  restartTimer(): void { /* Native keyboard has no scan clock. */ }
  setPaused(_paused: boolean): void { /* No automatic scanning to pause. */ }
  stop(): void { /* No timer to dispose. */ }
  next(): void { /* Tab is handled by the browser, never by this controller. */ }
  prev(): void { /* Shift+Tab is handled by the browser. */ }
  select(): boolean { return false; /* Native button activation alone commits actions. */ }
}
