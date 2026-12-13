/**
 * narrative01 N05–N07 (DS08-4), read unchanged from content/dead-signal/narrative01/, placed
 * by the mapping approved in docs/narrative01/MAPPING_PROPOSAL.md:
 * - N05 faction radio: archon → Relay Authority, free_haulers → Free Haulers, solaris →
 *   Choir of Silence. Their hails play on campaign dock arrival. Echo, scavenger and Cinder
 *   lines are unaffiliated ambient radio only. N05 names that are not in CONTENT03
 *   ("Directorate", "Solaris watch", ...) are kept as local call signs.
 * - N06 story beats on CONTENT06 story scenes, guardian lines at the three gates, finale
 *   speech, and crew comments on Restore and Isolate. beat_02 and beat_06 are left out
 *   (canon conflicts), and finale_action_handover has no matching choice.
 * - N07 epilogues after four CONTENT06 variants (none for restore_verified), defeat screens,
 *   and crew debrief quotes on victory.
 * Every record is either placed or listed in NARRATIVE_LEFT_OUT with its reason (tested).
 */
import n05 from '../../content/dead-signal/narrative01/N05.json' with { type: 'json' };
import n06 from '../../content/dead-signal/narrative01/N06.json' with { type: 'json' };
import n07 from '../../content/dead-signal/narrative01/N07.json' with { type: 'json' };
import type { FactionId } from '../engine/types';
import { PACK_CREW } from './crewPack';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;
interface Rec {
  id: string;
  triggerId: string;
  factionId?: string;
  endingId?: string;
  speakerId?: string;
  beats: { speakerId: string; text: string }[];
}

const ALL: Rec[] = [...(n05 as Raw).records, ...(n06 as Raw).records, ...(n07 as Raw).records];
const BY_ID = new Map(ALL.map((r) => [r.id, r]));
function rec(id: string): Rec {
  const r = BY_ID.get(id);
  if (!r) throw new Error(`narrative01: missing record ${id}`);
  return r;
}

/** A line from someone: a crew id, 'narrator', or a radio or guardian label. */
export interface NarrativeLine {
  id: string;
  /** Crew id when a crew member speaks (only said if aboard and conscious). */
  crew?: string;
  /** Shown name for non-crew speakers; absent for the narrator. */
  label?: string;
  text: string;
}

/** N05 speaker ids → how the game names them on the radio. */
export const RADIO_LABELS: Record<string, string> = {
  archon_director: 'Relay Authority, emergency directorate',
  hauler_marshal: 'Free Haulers, convoy marshal',
  solaris_warden: 'Choir of Silence, Solaris watch warden',
  archon_dispatch: 'Relay Authority dispatch',
  hauler_convoy_radio: 'Free Hauler convoy radio',
  yard_beacon_radio: 'Salvage yard beacon (unaffiliated)',
  solaris_beacon_radio: 'Solaris watch beacon (Choir of Silence)',
  echo_loop_radio: 'Echo listening post (unaffiliated)',
  cinder_band_radio: 'Cinder band (unaffiliated)',
};

/** Journal glossary for the N05 local names (decision 1: kept as local call signs). */
export const RADIO_GLOSSARY: [string, string][] = [
  ['Directorate', "The Relay Authority's emergency directorate, under Director Selene Arkwright. The Authority is a civil charter of the SCP Foundation's Extrasolar Activities Division."],
  ['Solaris watch', 'A Choir of Silence watch post that keeps shelter beacons lit near sealed relay nodes, and listens to them.'],
  ['The Lattice', 'The interstellar relay network, built by the Foundation and silent since 2187.'],
  ['Waystation Three', 'A Free Hauler supply waystation.'],
  ['Echo listening post', 'Unaffiliated listeners who record the relay pulse.'],
  ['Cinder band', 'Unaffiliated raiders on the outer lanes.'],
  ['Salvage yards', 'Unaffiliated scrap crews who stake claims on wrecks.'],
];

function lines(r: Rec): NarrativeLine[] {
  return r.beats.map((b, i) => {
    const id = `${r.id}#${i}`;
    if (PACK_CREW[b.speakerId]) return { id, crew: b.speakerId, text: b.text };
    if (b.speakerId === 'narrator') return { id, text: b.text };
    return { id, label: RADIO_LABELS[b.speakerId] ?? b.speakerId, text: b.text };
  });
}

// ---------------------------------------------------------------- N05 faction radio

const N05_FACTIONS: Record<string, FactionId> = { archon: 'authority', free_haulers: 'haulers', solaris: 'choir' };
export type HailKind = 'pre' | 'post' | 'friendly' | 'neutral' | 'hostile';
const HAIL_TRIGGER: Record<string, HailKind> = {
  faction_hail_pre_truth: 'pre',
  faction_hail_post_truth: 'post',
  faction_standing_friendly: 'friendly',
  faction_standing_neutral: 'neutral',
  faction_standing_hostile: 'hostile',
};

export const HAILS = {} as Record<FactionId, Record<HailKind, NarrativeLine[]>>;
export const AMBIENT: NarrativeLine[] = [];
for (const r of (n05 as Raw).records as Rec[]) {
  if (r.triggerId === 'ambient_radio') {
    AMBIENT.push(...lines(r));
    continue;
  }
  const f = N05_FACTIONS[r.factionId!];
  if (!f) continue; // echo, scavengers, cinder hails: left out (no standing to react to)
  (HAILS[f] ??= {} as Record<HailKind, NarrativeLine[]>)[HAIL_TRIGGER[r.triggerId]] = lines(r);
}
/** Campaign dock in sector 1, 2, 3 → the faction that hails there. */
export const DOCK_FACTION: FactionId[] = ['authority', 'haulers', 'choir'];
/** N05's `clue_signal_truth` is the game's relay_log. */
export const TRUTH_CLUE = 'relay_log';

// ---------------------------------------------------------------- N06 story beats

/** CONTENT06 encounter id → lines shown at the top of its first scene, once per run. */
export const SCENE_BEATS: Record<string, NarrativeLine[]> = {
  c06_s1_arrival: lines(rec('n01_n06_beat_01_signal_lock')),
  c06_s1_archive: lines(rec('n01_n06_beat_03_first_clue')),
  c06_s1_gate: [...lines(rec('n01_n06_beat_04_faction_friction')), ...lines(rec('n01_n06_guardian_01_greet'))],
  c06_s1_exit: lines(rec('n01_n06_beat_05_deeper_echo')),
  c06_s2_archive: lines(rec('n01_n06_beat_08_signal_truth')),
  c06_s2_gate: lines(rec('n01_n06_guardian_02_greet')),
  c06_s2_exit: lines(rec('n01_n06_beat_07_hazard_belt')),
  c06_s3_arrival: lines(rec('n01_n06_beat_09_convergence')),
  c06_s3_gate: [...lines(rec('n01_n06_beat_10_guardian_threshold')), ...lines(rec('n01_n06_guardian_03_greet'))],
  c06_final: [...lines(rec('n01_n06_beat_11_source_reached')), ...lines(rec('n01_n06_finale_segmented_01'))],
};

/** Gate encounter → guardian name and its threat (fight chosen) and defeat lines. */
export const GUARDIANS: Record<string, { name: string; threaten: NarrativeLine[]; defeat: NarrativeLine[] }> = {};
for (const [enc, n, name] of [
  ['c06_s1_gate', '01', 'The Warden at the Crossing'],
  ['c06_s2_gate', '02', 'The Quarantine Eye'],
  ['c06_s3_gate', '03', 'The Last Gate'],
] as const) {
  const named = (l: NarrativeLine[]) => l.map((x) => ({ ...x, label: name }));
  GUARDIANS[enc] = { name, threaten: named(lines(rec(`n01_n06_guardian_${n}_threaten`))), defeat: named(lines(rec(`n01_n06_guardian_${n}_defeat`))) };
  for (const l of SCENE_BEATS[enc]) if (l.label === 'guardian_unit') l.label = name;
}

/** Finale choice id → a crew member's comment shown with its preview. */
export const FINALE_COMMENTS: Record<string, NarrativeLine> = {
  restore: lines(rec('n01_n06_action_explain_broadcast_01'))[0],
  isolate: lines(rec('n01_n06_action_explain_seal_01'))[0],
};

// ---------------------------------------------------------------- N07 endings and debrief

/** CONTENT06 variant → N07 epilogue (decision 2: none for restore_verified). */
export const EPILOGUES: Record<string, NarrativeLine[]> = {
  isolate_cooperative: lines(rec('n01_n07_epilogue_dawn_01')),
  isolate_solitary: lines(rec('n01_n07_epilogue_containment_01')),
  restore_supervised: lines(rec('n01_n07_epilogue_stewardship_01')),
  destroy: lines(rec('n01_n07_epilogue_fracture_01')),
};

export const DEFEAT_LINES: Record<'hull' | 'crew' | 'stranded', NarrativeLine[]> = {
  hull: lines(rec('n01_n07_defeat_hull_01')),
  crew: lines(rec('n01_n07_defeat_crew_01')),
  stranded: lines(rec('n01_n07_defeat_stranded_01')),
};

/** Debrief lines that say nobody was lost: only eligible when no crew member died. */
export const CLAIMS_NO_LOSS = new Set([
  'n01_n07_debrief_dax_01', 'n01_n07_debrief_dax_02', 'n01_n07_debrief_kit_04', 'n01_n07_debrief_lyra_04',
  'n01_n07_debrief_amara_03', 'n01_n07_debrief_amara_04', 'n01_n07_debrief_rafi_04', 'n01_n07_debrief_sana_04',
  'n01_n07_debrief_elias_04', 'n01_n07_debrief_nia_01',
]);

export const CREW_DEBRIEF: Record<string, { id: string; text: string; claimsNoLoss: boolean }[]> = {};
for (const r of (n07 as Raw).records as Rec[]) {
  if (r.triggerId !== 'ending_crew_debrief') continue;
  (CREW_DEBRIEF[r.speakerId!] ??= []).push({ id: r.id, text: r.beats[0].text, claimsNoLoss: CLAIMS_NO_LOSS.has(r.id) });
}

// ---------------------------------------------------------------- accounting

/** Records deliberately not placed, with the reason (decisions in MAPPING_PROPOSAL.md). */
export const NARRATIVE_LEFT_OUT: Record<string, string> = {
  n01_n06_beat_02_relay_wreck: 'Canon conflict: "someone tripped its core interlocks"; CONTENT06 establishes no outside attacker.',
  n01_n06_beat_06_second_clue: 'Canon conflict: blames load rerouting; CONTENT06 cause is a corrupted timing reference.',
  n01_n06_action_explain_handover_01: 'No hand-over choice in the CONTENT06 finale.',
  n01_n07_epilogue_truth_01: 'Says long-range relays stay dark; its closest variant (restore_verified) reopens tested links.',
};
for (const r of (n05 as Raw).records as Rec[]) {
  if (r.triggerId !== 'ambient_radio' && !N05_FACTIONS[r.factionId!]) NARRATIVE_LEFT_OUT[r.id] = `No game faction for ${r.factionId}; its lines are used as ambient radio only.`;
}

/** Every record id the game places somewhere (for the accounting test). */
export function placedRecordIds(): Set<string> {
  const ids = new Set<string>();
  const add = (l: NarrativeLine[]) => l.forEach((x) => ids.add(x.id.split('#')[0]));
  Object.values(HAILS).forEach((h) => Object.values(h).forEach(add));
  add(AMBIENT);
  Object.values(SCENE_BEATS).forEach(add);
  Object.values(GUARDIANS).forEach((g) => (add(g.threaten), add(g.defeat)));
  add(Object.values(FINALE_COMMENTS));
  Object.values(EPILOGUES).forEach(add);
  Object.values(DEFEAT_LINES).forEach(add);
  Object.values(CREW_DEBRIEF).forEach((l) => l.forEach((x) => ids.add(x.id)));
  return ids;
}
export const NARRATIVE_RECORD_IDS: string[] = ALL.map((r) => r.id);
