/**
 * narrative01 N05–N07 in play (DS08-4): text only; nothing here changes a rule.
 * Story beats and hails are logged once per run when their encounter starts; guardian threat
 * and defeat lines when a gate fight starts or is won. Crew lines need the speaker aboard and
 * conscious; narrator, radio and guardian lines always play. Played keys live in
 * `s.narrative` so reloads and revisits never repeat them.
 */
import { CAMPAIGN, CAMPAIGN_DOCK, CAMPAIGN_QUIET } from '../content/campaign';
import { AMBIENT, DOCK_FACTION, GUARDIANS, HAILS, SCENE_BEATS, TRUTH_CLUE, type HailKind, type NarrativeLine } from '../content/narrative';
import { OPENING, OPENING_RADIO, INTRODUCTION, DEPARTURE, RECRUIT_ENCOUNTER, RECRUIT_MEETING } from '../content/narrativeCrew';
import type { GameEvent, GameState } from './types';

export function canSay(s: GameState, l: NarrativeLine): boolean {
  if (!l.crew) return true;
  return s.crew.some((c) => c.id === l.crew && c.status === 'ok');
}

export function lineText(s: GameState, l: NarrativeLine): string {
  if (l.crew) return `${s.crew.find((c) => c.id === l.crew)?.name ?? l.crew}: "${l.text}"`;
  if (l.label) return `${l.label}: "${l.text}"`;
  return l.text;
}

export function say(s: GameState, events: GameEvent[], key: string, ls: NarrativeLine[]): void {
  if (s.narrative.includes(key)) return;
  s.narrative.push(key);
  for (const l of ls) {
    if (!canSay(s, l)) continue;
    const text = lineText(s, l);
    s.log.push({ turn: s.turn, text, tone: 'info', ...(l.crew ? { speaker: l.crew } : {}) });
    if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
    events.push({ kind: 'log', text, tone: 'info' });
  }
}

export function hailKind(s: GameState, standing: number): { truth: HailKind; tier: HailKind } {
  return {
    truth: s.clues.includes(TRUTH_CLUE) ? 'post' : 'pre',
    tier: standing >= 2 ? 'friendly' : standing <= -2 ? 'hostile' : 'neutral',
  };
}

export function openingLines(s: GameState): NarrativeLine[] {
  const radio = OPENING_RADIO[(s.rngState >>> 0) % OPENING_RADIO.length];
  return [...OPENING, radio, ...['mara', 'ivo', 'nia'].flatMap(id => INTRODUCTION[id] ?? [])].filter(l => canSay(s, l));
}

/** Called by startEncounter after "Arrived: …". */
export function arrivalNarration(s: GameState, events: GameEvent[], encounterId: string): void {
  const recruit = RECRUIT_ENCOUNTER[encounterId];
  if (recruit) say(s, events, `meeting:${recruit}`, RECRUIT_MEETING[recruit]);
  if (!s.campaign) return;
  if (SCENE_BEATS[encounterId]) say(s, events, `beat:${encounterId}`, SCENE_BEATS[encounterId]);
  if (encounterId === CAMPAIGN_DOCK) {
    const f = DOCK_FACTION[CAMPAIGN[s.sectorId]?.index ?? 0];
    const { truth, tier } = hailKind(s, s.factionStanding[f]);
    say(s, events, `hail:${s.sectorId}`, [...HAILS[f][truth], ...HAILS[f][tier]]);
  }
  if (encounterId === CAMPAIGN_QUIET) {
    const next = AMBIENT.find((l) => !s.narrative.includes(`radio:${l.id}`));
    if (next) say(s, events, `radio:${next.id}`, [next]);
  }
}

/** Called by resolve after each successful action: guardian threat and defeat lines. */
export function narrate(before: GameState, s: GameState, events: GameEvent[]): void {
  if (!s.tutorial && s.phase === 'bridge' && s.narrative.includes('opening')) say(s, events, 'departure', DEPARTURE);
  const g = s.encounter ? GUARDIANS[s.encounter.id] : undefined;
  if (!g) return;
  if (!before.combat && s.combat) say(s, events, `threaten:${s.encounter!.id}`, g.threaten);
  if (s.stats.enemiesDefeated > before.stats.enemiesDefeated) say(s, events, `defeat:${s.encounter!.id}`, g.defeat);
}
