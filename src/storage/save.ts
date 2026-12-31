/**
 * Versioned saves in localStorage with two slots per run type: `current` and
 * `last known good`. Every write validates first; a corrupt current save is never
 * wiped silently — the player is offered the last good copy or an export.
 */
import { freshStoryDispatch } from '../engine/storyDispatch';
import { freshNarrativeState } from '../engine/storyHistory';
import { freshEquipment } from '../engine/equipment';
import type { RestorePoints } from '../engine/retry';
import { isDockHere } from '../engine/travel';
import { SCHEMA_VERSION, type GameState } from '../engine/types';
import { deepValidate } from './validate';

export type SlotKind = 'expedition' | 'tutorial';

const key = (kind: SlotKind, which: 'current' | 'lkg') => `deadsignal.save.${kind}.${which}`;

interface Envelope {
  format: 'deadsignal-save';
  schemaVersion: number;
  savedAt: string;
  state: GameState;
  /** Optional restore points for a retry after defeat. Absent in older saves. */
  retry?: RestorePoints;
}

/**
 * Validation before trusting a save: a quick envelope check, then the save is migrated to
 * the current schema (on a copy) and every nested object is checked deeply (DSQA02).
 */
export function validateState(x: unknown): string | null {
  if (!x || typeof x !== 'object') return 'Not an object.';
  const s = x as GameState;
  if (typeof s.schemaVersion !== 'number') return 'Missing schema version.';
  if (!Number.isInteger(s.schemaVersion) || s.schemaVersion < 1) return 'Invalid schema version.';
  if (s.schemaVersion > SCHEMA_VERSION) return 'Save is from a newer version of the game.';
  if (!s.ship || typeof s.ship !== 'object') return 'ship: missing or not an object.';
  try {
    return deepValidate(migrate(structuredClone(s)));
  } catch {
    return 'The save data has an unexpected shape.';
  }
}

/**
 * Upgrade older saves to the current schema.
 * 1 → 2 (DS06): ships gain fire and breach lists; enemy intents gain a hazard field.
 * 2 → 3 (DS07a): combat gains enemy AI memory and an encounter key.
 */
export function migrate(s: GameState): GameState {
  if (s.schemaVersion < 2) {
    s.ship.fires ??= [];
    s.ship.breaches ??= [];
    if (s.combat) s.combat.intent.hazard ??= null;
    s.schemaVersion = 2;
  }
  if (s.schemaVersion < 3) {
    // 2 → 3 (DS07a): enemy AI memory and encounter key. A mid-fight save keeps its announced intent.
    if (s.combat) {
      s.combat.ai ??= { lastHeavyRound: -999, lastRechargeRound: -999, lastRepairRound: -999, voluntaryRepairs: 0, consecutiveAttacks: 0 };
      s.combat.encounterKey ??= `${s.runId}:${s.sectorId}:${s.nodeId}:${s.encounter?.id ?? 'combat'}`;
    }
    s.schemaVersion = 3;
  }
  if (s.schemaVersion < 4) {
    // 3 → 4 (DS07b): equipment. The Pulse Laser is installed; queued fire orders without a
    // weapon id already mean the Pulse Laser, so a mid-fight save keeps its CP and damage.
    s.equipment ??= freshEquipment();
    if (s.combat) s.combat.weaponReadyRound ??= 0;
    s.schemaVersion = 4;
  }
  if (s.schemaVersion < 5) {
    // 4 → 5 (DS07b-2): utility module slot (empty), module use counters, mark strength.
    // A mid-fight mark keeps the tactical scan's +2.
    s.equipment.utility ??= null;
    if (s.combat) {
      s.combat.markBonus ??= 2;
      s.combat.moduleUses ??= 0;
      s.combat.moduleReadyRound ??= 0;
    }
    s.schemaVersion = 5;
  }
  if (s.schemaVersion < 6) {
    // 5 → 6 (DS07b-3): no upgrades installed, no thruster discounts used, no once-per-fight
    // upgrade effects spent. Caps are unchanged (base ship).
    s.equipment.upgrades ??= [];
    s.equipment.discountSectors ??= [];
    if (s.combat) s.combat.upgradeUsed ??= [];
    s.schemaVersion = 6;
  }
  if (s.schemaVersion < 7) {
    // 6 → 7 (DS07b-5): nobody wears gear and no once-per-sector gear use is spent.
    s.equipment.gear ??= {};
    s.equipment.gearUsed ??= [];
    s.schemaVersion = 7;
  }
  if (s.schemaVersion < 8) {
    // 7 → 8 (DS07c-1): no story flags yet.
    s.storyFlags ??= [];
    s.schemaVersion = 8;
  }
  if (s.schemaVersion < 9) {
    // 8 → 9 (DS07c-2): older saves are one-sector Drift expeditions and stay that way.
    s.campaign ??= null;
    s.schemaVersion = 9;
  }
  if (s.schemaVersion < 10) {
    // 9 → 10 (DS08-1): Sana's placeholder trait (never had an effect) becomes CONTENT02's
    // Pathfinder. Stats of crew already aboard are kept as they were.
    for (const c of s.crew as { trait: string }[]) if (c.trait === 'wayfinder') c.trait = 'pathfinder';
    s.schemaVersion = 10;
  }
  if (s.schemaVersion < 11) {
    // 10 → 11 (DS08-2): no side stories yet, every pair neutral, and everyone aboard counts
    // as having joined at the start (so nobody's first story is delayed by the upgrade).
    s.stories ??= {};
    s.trust ??= {};
    s.joinedAt ??= {};
    s.schemaVersion = 11;
  }
  if (s.schemaVersion < 12) {
    // 11 → 12 (DS08-3): no crew voice lines said yet.
    s.voice ??= { n: {}, at: {} };
    s.schemaVersion = 12;
  }
  if (s.schemaVersion < 13) {
    // 12 → 13 (DS08-4): no narrative01 lines played yet.
    s.narrative ??= [];
    s.schemaVersion = 13;
  }
  if (s.schemaVersion < 14) {
    s.storyHistory = freshNarrativeState('migrated');
    s.schemaVersion = 14;
  }
  if (s.schemaVersion < 15) {
    s.storyDispatch = freshStoryDispatch(s.storyHistory.events.length);
    s.schemaVersion = 15;
  }
  if (s.schemaVersion < 16) {
    s.director = null;
    s.schemaVersion = 16;
  }
  return s;
}

export function wrap(state: GameState, retry: RestorePoints = {}): string {
  const env: Envelope = { format: 'deadsignal-save', schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), state };
  if (retry.fight || retry.dock) env.retry = retry;
  return JSON.stringify(env);
}

export function unwrap(raw: string): { state: GameState | null; error: string | null } {
  try {
    const env = JSON.parse(raw) as Envelope;
    if (env?.format !== 'deadsignal-save') return { state: null, error: 'Not a DEAD SIGNAL save.' };
    const err = validateState(env.state);
    if (err) return { state: null, error: err };
    return { state: migrate(env.state), error: null };
  } catch {
    return { state: null, error: 'The save data is damaged (cannot be read).' };
  }
}

/**
 * The restore points kept with a save. Each must be a valid state of the same run and of the
 * right kind; anything else is ignored, so a bad point can never damage the save itself.
 */
export function restorePoints(raw: string, state: GameState): RestorePoints {
  const out: RestorePoints = {};
  try {
    const saved = (JSON.parse(raw) as Envelope).retry;
    for (const kind of ['fight', 'dock'] as const) {
      const p = saved?.[kind];
      if (!p || validateState(p)) continue;
      const s = migrate(p);
      if (s.runId !== state.runId || s.phase === 'ended') continue;
      if (kind === 'fight' ? s.phase === 'combat' && s.combat : isDockHere(s)) out[kind] = s;
    }
  } catch { /* No usable points: the choices are simply not offered. */ }
  return out;
}

export interface LoadResult {
  state: GameState | null;
  /** Set when the current slot was unreadable. */
  corrupt: { raw: string; error: string } | null;
  /** Where a lost run can be taken up again; empty for older saves. */
  retry?: RestorePoints;
  /** True if the returned state came from the last-known-good slot. */
  fromBackup: boolean;
}

export class SaveStore {
  constructor(private storage: Storage | undefined) {}

  get available(): boolean {
    return !!this.storage;
  }

  save(kind: SlotKind, state: GameState, retry: RestorePoints = {}): boolean {
    if (!this.storage) return false;
    const err = validateState(state);
    if (err) return false;
    try {
      const prev = this.storage.getItem(key(kind, 'current'));
      if (prev && !unwrap(prev).error) this.storage.setItem(key(kind, 'lkg'), prev);
      try {
        this.storage.setItem(key(kind, 'current'), wrap(state, retry));
      } catch {
        // Nearly full storage: the run itself matters more than the retry points.
        this.storage.setItem(key(kind, 'current'), wrap(state));
      }
      return true;
    } catch {
      return false;
    }
  }

  load(kind: SlotKind): LoadResult {
    if (!this.storage) return { state: null, corrupt: null, fromBackup: false };
    const raw = this.storage.getItem(key(kind, 'current'));
    if (!raw) return { state: null, corrupt: null, fromBackup: false };
    const cur = unwrap(raw);
    if (cur.state) return { state: cur.state, retry: restorePoints(raw, cur.state), corrupt: null, fromBackup: false };
    return { state: null, corrupt: { raw, error: cur.error ?? 'Unknown problem.' }, fromBackup: false };
  }

  loadBackup(kind: SlotKind): GameState | null {
    const raw = this.storage?.getItem(key(kind, 'lkg'));
    return raw ? unwrap(raw).state : null;
  }

  /** Restore the backup into the current slot. */
  restoreBackup(kind: SlotKind): GameState | null {
    const raw = this.storage?.getItem(key(kind, 'lkg'));
    const st = raw ? unwrap(raw).state : null;
    if (raw && st && this.storage) this.storage.setItem(key(kind, 'current'), wrap(st, restorePoints(raw, st)));
    return st;
  }

  has(kind: SlotKind): boolean {
    return !!this.storage?.getItem(key(kind, 'current'));
  }

  clear(kind: SlotKind): void {
    this.storage?.removeItem(key(kind, 'current'));
    this.storage?.removeItem(key(kind, 'lkg'));
  }

  raw(kind: SlotKind): string | null {
    return this.storage?.getItem(key(kind, 'current')) ?? null;
  }

  importRaw(kind: SlotKind, raw: string): string | null {
    const r = unwrap(raw);
    if (r.error || !r.state) return r.error ?? 'Unreadable.';
    if (!this.save(kind, r.state, restorePoints(raw, r.state))) return 'Save could not be written. The imported data was not installed.';
    return null;
  }
}
