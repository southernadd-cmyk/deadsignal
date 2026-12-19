/**
 * Switch input. Physical switches usually emulate a keyboard key, so we listen for
 * keydown and keyup, accepting the press on keydown but acting on release:
 *  - OS auto-repeat is ignored (event.repeat, or a key already held down);
 *  - presses within the debounce window after an accepted press are ignored;
 *  - the native button activation that Space/Enter would cause is suppressed,
 *    so one press never triggers two actions.
 */
import type { Settings } from '../storage/settings';

export type SwitchCommand = 'select' | 'next';

export interface PressResult {
  accepted: boolean;
  command: SwitchCommand | null;
  reason?: 'unbound' | 'repeat' | 'held' | 'debounce';
}

/** Pure, timer-free press filter so the rules can be unit tested. */
export class PressFilter {
  private held = new Set<string>();
  private lastAccepted = -Infinity;

  constructor(private settings: () => Settings, private sharedGuard = false) {}

  commandFor(code: string): SwitchCommand | null {
    const s = this.settings();
    if (s.inputMode === 'one') return s.oneSwitchKeys.includes(code) ? 'select' : null;
    if (s.selectKeys.includes(code)) return 'select';
    if (s.nextKeys.includes(code)) return 'next';
    return null;
  }

  down(code: string, repeat: boolean, now: number): PressResult {
    const command = this.commandFor(code);
    if (!command) return { accepted: false, command: null, reason: 'unbound' };
    if (repeat) return { accepted: false, command, reason: 'repeat' };
    if (this.held.has(code)) return { accepted: false, command, reason: 'held' };
    this.held.add(code);
    if (!this.sharedGuard && now - this.lastAccepted < this.settings().debounceMs) {
      return { accepted: false, command, reason: 'debounce' };
    }
    this.lastAccepted = now;
    return { accepted: true, command };
  }

  up(code: string): void {
    this.held.delete(code);
  }

  /** Forget held keys (window blur can swallow keyup events). */
  reset(): void {
    this.held.clear();
  }
}

export interface InputHandlers {
  onCommand(cmd: SwitchCommand, code: string): void;
  onBrake?(down: boolean): boolean;
  hubSpace?(): boolean;
  sharedGuard?: boolean;
  nativeKeyboard?: boolean;
  onCancel?(): void;
  onReverse?(): void;
  /** Freeze scan on an accepted press until release (long holds must not retarget). */
  onInputHold?(holding: boolean): void;
  /** Every raw press, accepted or not (used by the input test screen). */
  onRaw?(code: string, result: PressResult): void;
  /** Optional keyboard conveniences (never required). */
  onOptional?(kind: 'prev' | 'next' | 'back'): void;
  /** If set, the next keydown is captured for rebinding instead of being processed. */
  capture?: ((code: string) => void) | null;
}

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  const tag = t.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (t as HTMLInputElement).type;
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range'].includes(type);
  }
  return false;
}

export class InputController {
  readonly filter: PressFilter;
  private suppressUp = new Set<string>();
  private brakeHeld=false;
  private reverseTimer: ReturnType<typeof setTimeout> | null = null;
  private reversed = false;
  private clearReverse(): void { if(this.reverseTimer!==null)clearTimeout(this.reverseTimer);this.reverseTimer=null; }
  private pending = new Map<string, SwitchCommand>();

  constructor(
    private settings: () => Settings,
    private handlers: InputHandlers,
    target: Window = window,
  ) {
    this.filter = new PressFilter(settings, handlers.sharedGuard);
    target.addEventListener('keydown', this.onKeyDown, true);
    target.addEventListener('keyup', this.onKeyUp, true);
    const cancel = () => {
      this.clearReverse();this.reversed=false;
      this.handlers.onCancel?.();
      this.filter.reset();
      this.brakeHeld=false;
      this.pending.clear();
      this.suppressUp.clear();
      this.handlers.onInputHold?.(false);
    };
    target.addEventListener('blur',cancel);
    target.addEventListener('narbe-input-cancelled',cancel);
  }

  setCapture(fn: ((code: string) => void) | null): void {
    this.handlers.capture = fn;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isTypingTarget(e.target)) return;
    const code = e.code || e.key;
    if (this.handlers.nativeKeyboard) {
      // Let the browser activate a focused button once; repeated Enter must
      // not activate a newly rendered choice while the same key is held.
      if (e.repeat && ['Space','Enter','NumpadEnter'].includes(code)) e.preventDefault();
      if (e.key === 'Escape' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) this.handlers.onOptional?.('back');
      return;
    }
    if (this.handlers.capture) {
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      const fn = this.handlers.capture;
      this.handlers.capture = null;
      e.preventDefault();
      e.stopPropagation();
      this.suppressUp.add(code);
      this.filter.down(code, false, -Infinity);
      fn(code);
      return;
    }
    if(code==='Space' && (this.brakeHeld || this.handlers.onBrake?.(true))){this.brakeHeld=true;e.preventDefault();e.stopPropagation();return;}
    if(code==='Space' && this.handlers.hubSpace?.()){e.preventDefault();e.stopPropagation();this.suppressUp.add(code);return;}
    const cmd = this.filter.commandFor(code);
    if (cmd) {
      // Consume the key so the focused <button> is not also activated natively.
      e.preventDefault();
      e.stopPropagation();
      this.suppressUp.add(code);
      const res = this.filter.down(code, e.repeat, performance.now());
      this.handlers.onRaw?.(code, res);
      if (res.accepted && res.command) {
        // A long physical switch press must never advance a menu or activate
        // an action until release. Freeze the scan on the chosen target.
        this.pending.set(code, res.command);
        this.handlers.onInputHold?.(true);
        if(code==='Space' && res.command==='next' && this.handlers.sharedGuard){
          this.clearReverse();this.reversed=false;
          const reverse=()=>{if(!this.pending.has(code))return;this.reversed=true;this.handlers.onReverse?.();this.reverseTimer=setTimeout(reverse,this.settings().scanIntervalMs);};
          this.reverseTimer=setTimeout(reverse,600);
        }
      }
      return;
    }
    this.handlers.onRaw?.(code, { accepted: false, command: null, reason: 'unbound' });
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.handlers.onOptional?.('next');
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      this.handlers.onOptional?.('prev');
    } else if (e.key === 'Escape') {
      this.handlers.onOptional?.('back');
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (this.handlers.nativeKeyboard) return;
    const code = e.code || e.key;
    if(code==='Space'&&this.brakeHeld){this.brakeHeld=false;this.handlers.onBrake?.(false);e.preventDefault();e.stopPropagation();return;}
    this.filter.up(code);
    const command = this.pending.get(code);
    if (command) {
      this.pending.delete(code);
      const skip=code==='Space' && this.reversed;
      if(code==='Space'){this.clearReverse();this.reversed=false;}
      if(!skip)this.handlers.onCommand(command, code);
      if (!this.pending.size) this.handlers.onInputHold?.(false);
    }
    if (this.suppressUp.has(code)) {
      // Space activates buttons on keyup; suppress that native click.
      this.suppressUp.delete(code);
      e.preventDefault();
      e.stopPropagation();
    }
  };
}
