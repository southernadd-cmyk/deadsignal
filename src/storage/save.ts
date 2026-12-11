/**
 * Versioned saves in localStorage with two slots per run type: `current` and
 * `last known good`. Every write validates first; a corrupt current save is never
 * wiped silently — the player is offered the last good copy or an export.
 */
import { SCHEMA_VERSION, type GameState } from '../engine/types';
import { SECTORS } from '../content/sectors';

export type SlotKind = 'expedition' | 'tutorial';

const key = (kind: SlotKind, which: 'current' | 'lkg') => `deadsignal.save.${kind}.${which}`;

interface Envelope {
  format: 'deadsignal-save';
  schemaVersion: number;
  savedAt: string;
  state: GameState;
}

/** Structural validation: enough to trust a save before loading it. */
export function validateState(x: unknown): string | null {
  if (!x || typeof x !== 'object') return 'Not an object.';
  const s = x as GameState;
  if (typeof s.schemaVersion !== 'number') return 'Missing schema version.';
  if (s.schemaVersion > SCHEMA_VERSION) return 'Save is from a newer version of the game.';
  if (typeof s.seed !== 'number' || typeof s.rngState !== 'number') return 'Missing random seed.';
  if (!['bridge', 'encounter', 'combat', 'ended'].includes(s.phase)) return 'Unknown phase.';
  const sector = SECTORS[s.sectorId];
  if (!sector) return 'Unknown sector.';
  if (!sector.nodes[s.nodeId]) return 'Unknown location.';
  if (!s.ship || typeof s.ship.hull !== 'number' || !s.ship.systems) return 'Ship data missing.';
  if (!Array.isArray(s.crew) || !s.crew.length) return 'Crew data missing.';
  if (!s.inventory || ['fuel', 'supplies', 'scrap', 'parts'].some((k) => typeof (s.inventory as unknown as Record<string, unknown>)[k] !== 'number')) return 'Inventory missing.';
  if (s.phase === 'combat' && !s.combat) return 'Combat data missing.';
  if (s.phase === 'encounter' && !s.encounter) return 'Encounter data missing.';
  if (!Array.isArray(s.log) || !Array.isArray(s.claimed)) return 'Log data missing.';
  return null;
}

/**
 * Upgrade older saves to the current schema.
 * 1 → 2 (DS06): ships gain fire and breach lists; enemy intents gain a hazard field.
 */
export function migrate(s: GameState): GameState {
  if (s.schemaVersion < 2) {
    s.ship.fires ??= [];
    s.ship.breaches ??= [];
    if (s.combat) s.combat.intent.hazard ??= null;
    s.schemaVersion = 2;
  }
  return s;
}

export function wrap(state: GameState): string {
  const env: Envelope = { format: 'deadsignal-save', schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), state };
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

export interface LoadResult {
  state: GameState | null;
  /** Set when the current slot was unreadable. */
  corrupt: { raw: string; error: string } | null;
  /** True if the returned state came from the last-known-good slot. */
  fromBackup: boolean;
}

export class SaveStore {
  constructor(private storage: Storage | undefined) {}

  get available(): boolean {
    return !!this.storage;
  }

  save(kind: SlotKind, state: GameState): boolean {
    if (!this.storage) return false;
    const err = validateState(state);
    if (err) return false;
    try {
      const prev = this.storage.getItem(key(kind, 'current'));
      if (prev && !unwrap(prev).error) this.storage.setItem(key(kind, 'lkg'), prev);
      this.storage.setItem(key(kind, 'current'), wrap(state));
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
    if (cur.state) return { state: cur.state, corrupt: null, fromBackup: false };
    return { state: null, corrupt: { raw, error: cur.error ?? 'Unknown problem.' }, fromBackup: false };
  }

  loadBackup(kind: SlotKind): GameState | null {
    const raw = this.storage?.getItem(key(kind, 'lkg'));
    return raw ? unwrap(raw).state : null;
  }

  /** Restore the backup into the current slot. */
  restoreBackup(kind: SlotKind): GameState | null {
    const st = this.loadBackup(kind);
    if (st && this.storage) this.storage.setItem(key(kind, 'current'), wrap(st));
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
    this.save(kind, r.state);
    return null;
  }
}
