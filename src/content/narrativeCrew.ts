/**
 * narrative01 N01–N04 (DS09-2), read unchanged from content/dead-signal/narrative01/, placed
 * by the approved docs/narrative01/MAPPING_PROPOSAL_N01_N04.md (with its recommended calls:
 * the title hook goes under the tagline, talks are a crew-card action, and the opening
 * plays before both the campaign and the short run).
 * - N01: opening (new runs), tutorial opener, title hook, first departure, opening radio.
 * - N02: recruitment meetings, introductions on joining, three talks per crew member,
 *   quest milestones.
 * - N03: status lines, which join the crew voice triggers (see content/voice.ts).
 * - N04: crew conversations at quiet stops.
 * Nothing is left out; a unit test checks that every record is placed.
 */
import n01 from '../../content/dead-signal/narrative01/N01.json' with { type: 'json' };
import n02 from '../../content/dead-signal/narrative01/N02.json' with { type: 'json' };
import n03 from '../../content/dead-signal/narrative01/N03.json' with { type: 'json' };
import n04 from '../../content/dead-signal/narrative01/N04.json' with { type: 'json' };
import { PACK_CREW } from './crewPack';
import { QUEST_OF } from './stories';
import type { NarrativeLine } from './narrative';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;
interface Rec {
  id: string;
  triggerId: string;
  speakerId?: string;
  participants?: string[];
  guards: { crewConscious: string[]; requiredQuestCompletions: string[] };
  beats: { speakerId: string; text: string }[];
}

const RADIO: Record<string, string> = {
  dockmaster: 'Harbour dockmaster',
  civilian_radio: 'Civilian local band',
  automated_beacon: 'Automated buoy',
};

function lines(r: Rec, asLabel = false): NarrativeLine[] {
  return r.beats.map((b, i) => {
    const id = `${r.id}#${i}`;
    if (PACK_CREW[b.speakerId] && !asLabel) return { id, crew: b.speakerId, text: b.text };
    if (PACK_CREW[b.speakerId]) return { id, label: PACK_CREW[b.speakerId].name, text: b.text };
    if (b.speakerId === 'narrator') return { id, text: b.text };
    return { id, label: RADIO[b.speakerId] ?? b.speakerId, text: b.text };
  });
}
const recs = (p: Raw): Rec[] => p.records;
const one = (p: Raw, trigger: string): Rec => {
  const r = recs(p).filter((x) => x.triggerId === trigger);
  if (r.length !== 1) throw new Error(`narrative01: expected one ${trigger}, found ${r.length}`);
  return r[0];
};

// ---------------------------------------------------------------- N01 opening

export const OPENING: NarrativeLine[] = lines(one(n01, 'opening_cinematic'));
export const TUTORIAL_OPENER: NarrativeLine[] = lines(one(n01, 'opening_tutorial_short'));
export const TITLE_HOOK: string = one(n01, 'title_screen_hook').beats[0].text;
export const DEPARTURE: NarrativeLine[] = lines(one(n01, 'first_departure_bridge'));
/** Three alternatives; the run seed picks one. */
export const OPENING_RADIO: NarrativeLine[] = recs(n01).filter((r) => r.triggerId === 'opening_radio_alt').map((r) => lines(r)[0]);

// ---------------------------------------------------------------- N02 crew

const byCrew = (trigger: string): Record<string, NarrativeLine[]> =>
  Object.fromEntries(recs(n02).filter((r) => r.triggerId === trigger).map((r) => [r.speakerId!, lines(r, trigger === 'recruitment_meeting')]));

/** Said by the recruit (not aboard yet, so labelled by name) at the top of their recruit encounter. */
export const RECRUIT_MEETING = byCrew('recruitment_meeting');
/** Recruit encounter id → crew id, from CONTENT02. */
export const RECRUIT_ENCOUNTER: Record<string, string> = Object.fromEntries(
  Object.values(PACK_CREW).filter((c) => c.recruitEncounterId && RECRUIT_MEETING[c.id]).map((c) => [c.recruitEncounterId!, c.id]),
);
export const INTRODUCTION = byCrew('crew_introduction');
export const MILESTONE = byCrew('personal_milestone');
/** Talk kinds in the order they are offered. */
export const TALK_KINDS = ['personal_speech', 'crew_vulnerability', 'crew_hope'] as const;
export const TALK_TITLES: Record<(typeof TALK_KINDS)[number], string> = {
  personal_speech: 'Where they come from',
  crew_vulnerability: 'What weighs on them',
  crew_hope: 'What they hope for',
};
export const TALKS: Record<string, NarrativeLine[][]> = Object.fromEntries(
  Object.keys(INTRODUCTION).map((id) => [id, TALK_KINDS.map((k) => byCrew(k)[id] ?? [])]),
);
/** Quest id (CONTENT02) → crew id, for milestones. */
export const MILESTONE_OF_QUEST: Record<string, string> = Object.fromEntries(
  Object.entries(QUEST_OF).filter(([crew]) => MILESTONE[crew]).map(([crew, q]) => [q, crew]),
);

// ---------------------------------------------------------------- N03 status lines

/** N03 trigger → the game voice trigger it joins. `victory` shares CONTENT02's combatVictory pool. */
export const N03_TRIGGER_MAP = {
  low_fuel: 'low_fuel',
  low_supplies: 'low_supplies',
  hull_breach: 'hull_breach',
  crew_injured: 'crew_injured',
  sector_change: 'sector_change',
  victory: 'combatVictory',
} as const;
export const N03_LINES: { id: string; trigger: (typeof N03_TRIGGER_MAP)[keyof typeof N03_TRIGGER_MAP]; speaker: string; text: string }[] = recs(n03).map((r) => {
  const t = (N03_TRIGGER_MAP as Record<string, string>)[r.triggerId];
  if (!t || r.beats.length !== 1 || !PACK_CREW[r.beats[0].speakerId]) throw new Error(`N03 ${r.id}: unexpected shape`);
  return { id: r.id, trigger: t as never, speaker: r.beats[0].speakerId, text: r.beats[0].text };
});

// ---------------------------------------------------------------- N04 conversations

export interface Conversation {
  id: string;
  pair: [string, string];
  lines: NarrativeLine[];
}
export const CONVERSATIONS: Conversation[] = recs(n04).map((r) => ({ id: r.id, pair: [r.participants![0], r.participants![1]], lines: lines(r) }));

// ---------------------------------------------------------------- accounting

export const CREW_NARRATIVE_RECORD_IDS: string[] = [n01, n02, n03, n04].flatMap((p) => recs(p).map((r) => r.id));
export function placedCrewRecordIds(): Set<string> {
  const ids = new Set<string>();
  const add = (l: NarrativeLine[]) => l.forEach((x) => ids.add(x.id.split('#')[0]));
  [OPENING, TUTORIAL_OPENER, DEPARTURE, OPENING_RADIO].forEach(add);
  if (TITLE_HOOK) ids.add(one(n01, 'title_screen_hook').id);
  [RECRUIT_MEETING, INTRODUCTION, MILESTONE].forEach((m) => Object.values(m).forEach(add));
  Object.values(TALKS).forEach((t) => t.forEach(add));
  N03_LINES.forEach((l) => ids.add(l.id));
  CONVERSATIONS.forEach((c) => add(c.lines));
  return ids;
}
