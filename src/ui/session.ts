/** Connects the pure engine to the app: dispatch, save after every action, announce. */
import { actionProblem, newGame, resolve, type NewGameOptions } from '../engine/game';
import type { GameAction, GameState } from '../engine/types';
import { SaveStore, type SlotKind, wrap } from '../storage/save';
import type { App } from './app';

export class Session {
  /** Text of the last resolved action, for replay. */
  lastReport: string[] = [];
  saveFailed = false;

  constructor(
    public state: GameState,
    public slot: SlotKind,
    private store: SaveStore,
    private app: App,
  ) {}

  static start(app: App, store: SaveStore, slot: SlotKind, opts: NewGameOptions): Session {
    const s = new Session(newGame(opts), slot, store, app);
    s.persist();
    return s;
  }

  problem(a: GameAction): string | null {
    return actionProblem(this.state, a);
  }

  /** Resolve an action atomically, save, then announce. Returns true on success. */
  dispatch(a: GameAction, opts: { quiet?: boolean } = {}): boolean {
    const res = resolve(this.state, a);
    if (res.error) {
      this.app.play('blocked');
      this.app.announce(res.error);
      return false;
    }
    this.state = res.state;
    this.persist();
    const lines = res.events.filter((e) => e.kind === 'log' && (!e.voice || this.app.settings.crewVoice)).map((e) => e.text);
    this.lastReport = lines;
    const sfx = res.events.find((e) => e.kind === 'sfx')?.sfx;
    if (sfx) this.app.play(sfx);
    if (!opts.quiet && lines.length) this.app.announce(lines.join(' '));
    return true;
  }

  /** Save now. Returns true if the save was written. */
  persist(): boolean {
    this.saveFailed = !this.store.save(this.slot, this.state);
    return !this.saveFailed;
  }

  /** The current state as save-file text (for export when storage fails). */
  exportText(): string {
    return wrap(this.state);
  }
}
