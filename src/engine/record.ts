/**
 * What a finished or running expedition adds to the player's lasting record: the endings that
 * exist, the clues that exist, and which of them one game state holds. Reads the state only.
 */
import { CAMPAIGN_CLUES, ENDING_VARIANTS } from '../content/campaign';
import { ENDINGS } from '../content/encounters';
import { directorEnding, endingText } from './storyDirector';
import type { ClueId, EndingId, GameState } from './types';

export type Voyage = 'campaign' | 'short' | 'names';
export interface RecordEnding { key: string; voyage: Voyage; title: string; text: string }

export const VOYAGE_NAMES: Record<Voyage, string> = { campaign: 'Full campaign', short: 'Short expedition', names: 'The Names We Carry' };

/** Clue notes of the short expedition. The full campaign has its own. */
export const SHORT_CLUES: Partial<Record<ClueId, string>> = {
  relay_log: 'Relay log (from the Kestrel): relay traffic stopped all at once, as if on command. It holds restart codes.',
  echo_map: 'Echo map (from the signal echo): the transmission is being re-broadcast by Relay Kappa-7.',
  crew_manifest: 'Crew manifest (from the Tamsin): a relay technician headed for Kappa-7 and never came back.',
};
export const CLUE_NAMES: Record<ClueId, string> = { relay_log: 'Relay log', echo_map: 'Echo map', crew_manifest: 'Crew manifest', source_key: 'Source key' };
export const CLUE_IDS = Object.keys(CLUE_NAMES) as ClueId[];

/** Every ending a player can meet in the published voyages. */
export const RECORD_ENDINGS: RecordEnding[] = [
  ...Object.values(ENDING_VARIANTS).map((v): RecordEnding => ({
    key: `campaign:${v.id}`, voyage: 'campaign', title: v.title, text: `${v.text}\n\nCost: ${v.cost}\n\nWhat follows: ${v.future}`,
  })),
  ...(Object.keys(ENDINGS) as EndingId[]).map((id): RecordEnding => ({ key: `short:${id}`, voyage: 'short', ...ENDINGS[id] })),
];
/** Endings of the narrative preview: listed only once found, because the preview is not on offer to everyone. */
export const PREVIEW_ENDINGS: RecordEnding[] = (['restore_independent', 'restore_limited', 'isolate_cooperative', 'isolate_solitary', 'disable'] as const)
  .map((id) => ({ key: `names:${id}`, voyage: 'names', title: VOYAGE_NAMES.names, text: endingText(id) }));

/** The ending this state has reached, if any. Practice voyages do not count. */
export function endingKey(s: GameState): string | null {
  const r = s.result;
  if (s.tutorial || r?.outcome !== 'victory') return null;
  if (s.director) {
    const id = directorEnding(s.director);
    return id ? `names:${id}` : null;
  }
  if (r.endingVariantId) return `campaign:${r.endingVariantId}`;
  return r.ending ? `short:${r.ending}` : null;
}

/** Clues this state holds. The note differs by voyage, so the voyage is part of the key. */
export function clueKeys(s: GameState): string[] {
  return s.tutorial || s.director ? [] : s.clues.map((id) => `${s.campaign ? 'campaign' : 'short'}:${id}`);
}

/** The notes the player has found for one clue. */
export function clueNotes(id: ClueId, found: Record<string, string>): { voyage: Voyage; text: string }[] {
  const notes = { campaign: CAMPAIGN_CLUES, short: SHORT_CLUES };
  return (['campaign', 'short'] as const).flatMap((voyage) => {
    const text = notes[voyage][id];
    return found[`${voyage}:${id}`] !== undefined && text ? [{ voyage, text }] : [];
  });
}
