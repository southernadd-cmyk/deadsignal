/**
 * The player's lasting record of endings reached and clues found. It is one small entry of its
 * own, never part of an expedition save: nothing here can stop a run from loading or saving,
 * and clearing or replacing a run leaves it alone.
 */
import { CLUE_IDS, clueKeys, endingKey, PREVIEW_ENDINGS, RECORD_ENDINGS } from '../engine/record';
import type { ClueId, GameState } from '../engine/types';

export const RECORD_KEY = 'deadsignal.record.v1';

/** Entry key -> id of the expedition that found it first. */
export interface FoundRecord { endings: Record<string, string>; clues: Record<string, string> }
export interface NewFinds { ending: boolean; clues: ClueId[] }

const ENTRY = /^[a-z]+:[a-z_]+$/;

function entries(v: unknown): Record<string, string> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([k, run]) => ENTRY.test(k) && typeof run === 'string'));
}

/** Whatever can be read; a damaged record is an empty one, never an error. */
export function parseRecord(raw: string | null | undefined): FoundRecord {
  try {
    const d = JSON.parse(raw ?? 'null') as { endings?: unknown; clues?: unknown } | null;
    return { endings: entries(d?.endings), clues: entries(d?.clues) };
  } catch {
    return { endings: {}, clues: {} };
  }
}

export class RecordStore {
  /** Finds this device refused to store: kept for this visit and tried again with the next one. */
  private unsaved: FoundRecord = { endings: {}, clues: {} };

  constructor(private storage: Storage | undefined) {}

  read(): FoundRecord {
    let raw: string | null | undefined;
    try { raw = this.storage?.getItem(RECORD_KEY); } catch { /* unreadable storage: this visit only */ }
    const d = parseRecord(raw);
    return { endings: { ...this.unsaved.endings, ...d.endings }, clues: { ...this.unsaved.clues, ...d.clues } };
  }

  /** Add what this state holds. The first expedition to find something keeps it. */
  note(s: GameState): void {
    const end = endingKey(s), clues = clueKeys(s);
    if (!end && !clues.length) return;
    const found = this.read();
    const add = (to: Record<string, string>, key: string) => (to[key] === undefined ? ((to[key] = s.runId), true) : false);
    const added = [...(end ? [add(found.endings, end)] : []), ...clues.map((k) => add(found.clues, k))].some(Boolean);
    const waiting = Object.keys(this.unsaved.endings).length + Object.keys(this.unsaved.clues).length > 0;
    if (!added && !waiting) return;
    try {
      if (!this.storage) throw Error('no storage');
      this.storage.setItem(RECORD_KEY, JSON.stringify({ version: 1, ...found }));
      this.unsaved = { endings: {}, clues: {} };
    } catch {
      this.unsaved = found;
    }
  }

  /** What this expedition was the first to find. */
  newIn(s: GameState): NewFinds {
    const found = this.read(), end = endingKey(s), held = clueKeys(s);
    return {
      ending: !!end && found.endings[end] === s.runId,
      clues: CLUE_IDS.filter((id) => held.some((k) => k.endsWith(`:${id}`))
        && Object.entries(found.clues).every(([k, run]) => !k.endsWith(`:${id}`) || run === s.runId)),
    };
  }

  /** Found and total counts, each ending and each clue once. */
  counts(): { endings: number; allEndings: number; clues: number; allClues: number } {
    const { endings, clues } = this.read();
    const has = (e: { key: string }) => endings[e.key] !== undefined;
    const preview = PREVIEW_ENDINGS.filter(has).length;
    return {
      endings: RECORD_ENDINGS.filter(has).length + preview, allEndings: RECORD_ENDINGS.length + preview,
      clues: CLUE_IDS.filter((id) => Object.keys(clues).some((k) => k.endsWith(`:${id}`))).length, allClues: CLUE_IDS.length,
    };
  }
}
