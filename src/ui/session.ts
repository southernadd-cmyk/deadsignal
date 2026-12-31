/** Connects the pure engine to the app: dispatch, save after every action, announce. */
import { publishAchievements } from './hub-achievements';
import { SECTORS } from '../content/sectors';
import { actionProblem, newGame, resolve, type NewGameOptions } from '../engine/game';
import { combatVisualSnapshot } from '../engine/combat';
import { combatSceneSeed, type CombatReplayPayload } from './presentation3d';
import { nextRestorePoints, type RestorePoints } from '../engine/retry';
import { nodeScan } from '../engine/threats';
import type { GameAction, GameState, Order } from '../engine/types';
import { SaveStore, type SlotKind, wrap } from '../storage/save';
import type { App } from './app';

export class Session {
  /** Text of the last resolved action, for replay. */
  lastReport: string[] = [];
  saveFailed = false;
  /** Last committed round's graphics, in memory only: never written to save slots. */
  combatReplay: CombatReplayPayload | null = null;
  /** Orders of the last committed round, in memory only: a shortcut, never part of a save. */
  private lastOrders: { fight: string; orders: Order[] } | null = null;

  constructor(
    public state: GameState,
    public slot: SlotKind,
    private store: SaveStore,
    private app: App,
    /** Kept with the save: where this run can be taken up again after a defeat. */
    public retry: RestorePoints = {},
  ) {}

  static start(app: App, store: SaveStore, slot: SlotKind, opts: NewGameOptions): Session {
    const s = new Session(newGame(opts), slot, store, app);
    s.persist();
    return s;
  }

  problem(a: GameAction): string | null {
    return actionProblem(this.state, a);
  }

  /** Last round's orders if every one of them could be queued again right now, else null. */
  repeatableOrders(): Order[] | null {
    const c = this.state.combat;
    if (!c || c.queued.length || this.lastOrders?.fight !== c.encounterKey) return null;
    let s = this.state;
    for (const order of this.lastOrders.orders) {
      const res = resolve(s, { type: 'QUEUE', order });
      if (res.error) return null;
      s = res.state;
    }
    return this.lastOrders.orders;
  }

  /** Queue last round's orders through the ordinary QUEUE action, one by one. */
  repeatOrders(): boolean {
    const orders = this.repeatableOrders();
    return !!orders && orders.every((order) => this.dispatch({ type: 'QUEUE', order }, { quiet: true }));
  }

  /** Resolve an action atomically, save, then announce. Returns true on success. */
  dispatch(a: GameAction, opts: { quiet?: boolean } = {}): boolean {
    const before = this.state;
    const initial = a.type === 'COMMIT' ? combatVisualSnapshot(before) : null;
    const res = resolve(before, a);
    if (res.error) {
      this.app.play('blocked');
      this.app.announce(res.error);
      return false;
    }
    this.state = res.state;
    this.retry = nextRestorePoints(this.retry, before, this.state);
    this.persist();
    this.app.records.note(this.state);
    publishAchievements(before, this.state, a);
    if (a.type === 'COMMIT' && before.combat?.queued.length) {
      this.lastOrders = { fight: before.combat.encounterKey, orders: structuredClone(before.combat.queued) };
    }
    // Capture the one committed resolution; never re-run combat to animate it.
    if (a.type === 'COMMIT' && initial && before.combat && this.app.settings.graphicsEnabled) {
      const cues = res.events.flatMap(e => e.kind === 'visual' && e.visual ? [e.visual] : []);
      this.combatReplay = cues.length ? {
        key: `${before.combat.encounterKey}:${before.combat.round}`, seed: before.seed, sceneSeed: combatSceneSeed(before),
        round: before.combat.round,
        enemy: { id: before.combat.enemy.defId, name: before.combat.enemy.name },
        initial, events: cues,
      } : null;
    } else this.combatReplay = null;
    const lines = res.events.filter((e) => e.kind === 'log' && (!e.voice || this.app.settings.crewVoice)).map((e) => e.text);
    if ((a.type === 'JUMP' || a.type === 'NEXT_SECTOR') && !this.state.result && (before.nodeId !== this.state.nodeId || before.sectorId !== this.state.sectorId)) {
      const destination = SECTORS[this.state.sectorId].nodes[this.state.nodeId];
      lines.unshift(`Arriving at ${destination.name}. ${nodeScan(this.state, destination)}`);
    }
    this.lastReport = lines;
    const sfx = res.events.find((e) => e.kind === 'sfx')?.sfx;
    if (sfx) this.app.play(sfx);
    const cue = (id: string) => this.app.sfx.effect('sfx', id);
    if (a.type === 'JUMP' || a.type === 'NEXT_SECTOR') cue('jump');
    if (a.type === 'REVISIT_DOCK') cue('dock');
    if (a.type === 'REPAIR') cue('repair');
    if (a.type === 'COMMIT') this.app.sfx.effect('ui','turn_commit');
    if (this.state.ship.breaches.length > before.ship.breaches.length) cue('hull_breach');
    if (this.state.ship.fires.length > before.ship.fires.length) cue('fire_alert');
    if (before.ship.oxygen > 3 && this.state.ship.oxygen <= 3) cue('low_oxygen');
    if (this.state.clues.length > before.clues.length) cue('signal_found');
    if (!before.result && this.state.result) cue(this.state.result.outcome === 'victory' ? 'victory' : 'defeat');
    else if (before.combat && !this.state.combat && this.state.stats.enemiesDefeated > before.stats.enemiesDefeated) cue('victory');
    if (!opts.quiet && lines.length) this.app.announce(lines.join(' '));
    return true;
  }

  /** Save now. Returns true if the save was written. */
  persist(): boolean {
    this.saveFailed = !this.store.save(this.slot, this.state, this.retry);
    return !this.saveFailed;
  }

  /** The current state as save-file text (for export when storage fails). */
  exportText(): string {
    return wrap(this.state, this.retry);
  }
}
