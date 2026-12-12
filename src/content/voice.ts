/**
 * Crew voice lines (DS08-3): short situational lines spoken by crew who are aboard and
 * conscious, from two packs, read unchanged:
 * - narrative01 N08 (content/dead-signal/narrative01/N08.json): 33 combat and ship-operation
 *   lines, three per trigger, each by a named crew member.
 * - CONTENT02 crew dialogue: each crew member's own line for low hull, low oxygen, high
 *   fatigue, an ally incapacitated, victory, a new clue and a level-up. (`joined` is said when
 *   someone actually joins; see the recruit effects.)
 */
import n08 from '../../content/dead-signal/narrative01/N08.json' with { type: 'json' };
import { PACK_CREW, PACK_CREW_ORDER } from './crewPack';
import { N03_LINES } from './narrativeCrew';

export type VoiceTrigger =
  // CONTENT02 (state crossings; never throttled beyond the crossing itself)
  | 'allyIncapacitated'
  | 'lowOxygen'
  | 'lowHull'
  | 'highFatigue'
  | 'combatVictory'
  | 'clueDiscovered'
  | 'levelUp'
  // narrative01 N08 (flavour; at most once per stop each)
  | 'combat_start'
  | 'enemy_telegraph'
  | 'hit_confirmed'
  | 'shield_break'
  | 'system_damage'
  | 'retreat'
  | 'salvage_found'
  | 'repair_complete'
  | 'crew_healed'
  | 'trade_complete'
  | 'dock_complete'
  | 'low_fuel'
  | 'low_supplies'
  | 'hull_breach'
  | 'crew_injured'
  | 'sector_change';

export const N08_TRIGGERS: readonly VoiceTrigger[] = [
  'combat_start', 'enemy_telegraph', 'hit_confirmed', 'shield_break', 'system_damage', 'retreat',
  'salvage_found', 'repair_complete', 'crew_healed', 'trade_complete', 'dock_complete',
];
const C02_TRIGGERS: readonly VoiceTrigger[] = ['allyIncapacitated', 'lowOxygen', 'lowHull', 'highFatigue', 'combatVictory', 'clueDiscovered', 'levelUp'];

/** CONTENT02 rule 5 order, with the N08 combat cues placed by urgency. Earlier wins. */
export const VOICE_PRIORITY: readonly VoiceTrigger[] = [
  'allyIncapacitated', 'lowOxygen', 'lowHull', 'hull_breach', 'shield_break', 'system_damage', 'crew_injured',
  'highFatigue', 'low_supplies', 'low_fuel', 'combat_start', 'enemy_telegraph', 'retreat', 'combatVictory',
  'hit_confirmed', 'clueDiscovered', 'sector_change', 'levelUp', 'salvage_found', 'repair_complete',
  'crew_healed', 'trade_complete', 'dock_complete',
];

/** Triggers that speak at most once per stop each (they can fire on many actions in a row). */
export const ONCE_PER_STOP: readonly VoiceTrigger[] = [...N08_TRIGGERS, 'crew_injured'];

/** Lines spoken in the speaker's own voice about themselves: only they can say them. */
export const FIRST_PERSON: readonly VoiceTrigger[] = ['highFatigue', 'levelUp'];

export interface VoiceLine {
  id: string;
  speaker: string;
  text: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

function build(): Record<VoiceTrigger, VoiceLine[]> {
  const out = Object.fromEntries(VOICE_PRIORITY.map((t) => [t, [] as VoiceLine[]])) as Record<VoiceTrigger, VoiceLine[]>;
  for (const r of (n08 as Raw).records) {
    if (!(N08_TRIGGERS as string[]).includes(r.triggerId)) throw new Error(`N08 ${r.id}: unknown trigger ${r.triggerId}`);
    for (const [i, b] of r.beats.entries()) {
      if (!PACK_CREW[b.speakerId]) throw new Error(`N08 ${r.id}: ${b.speakerId} is not crew`);
      out[r.triggerId as VoiceTrigger].push({ id: `${r.id}#${i}`, speaker: b.speakerId, text: b.text });
    }
  }
  // narrative01 N03 (DS09-2): two lines per crew member per trigger; `victory` joins combatVictory.
  for (const l of N03_LINES) out[l.trigger].push({ id: l.id, speaker: l.speaker, text: l.text });
  for (const id of PACK_CREW_ORDER) {
    for (const t of C02_TRIGGERS) {
      const text = (PACK_CREW[id].dialogue as Record<string, string | undefined>)[t];
      if (text) out[t].push({ id: `c02_${id}_${t}`, speaker: id, text });
    }
  }
  return out;
}

export const VOICE_LINES: Record<VoiceTrigger, VoiceLine[]> = build();
