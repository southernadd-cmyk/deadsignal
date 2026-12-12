/** narrative01 N05–N07 on screen (DS08-4): story beats, radio, guardians, finale comments, debrief. */
import { RECRUIT_ENCOUNTER, RECRUIT_MEETING } from '../content/narrativeCrew';
import { CAMPAIGN, CAMPAIGN_DOCK, CAMPAIGN_QUIET } from '../content/campaign';
import { AMBIENT, CREW_DEBRIEF, DEFEAT_LINES, DOCK_FACTION, EPILOGUES, FINALE_COMMENTS, GUARDIANS, HAILS, SCENE_BEATS, type NarrativeLine } from '../content/narrative';
import { canSay, hailKind, lineText } from '../engine/narrative';
import type { GameState } from '../engine/types';
import { esc, paras } from './html';
import { img } from './views';

/** One line as a dialogue box: crew get their portrait; radio and guardians a call sign; the narrator plain text. */
function box(s: GameState, l: NarrativeLine): string {
  if (!canSay(s, l)) return '';
  if (l.crew) {
    const c = s.crew.find((x) => x.id === l.crew)!;
    return `<div class="dialogue">${img(c.portrait, c.name, 'portrait')}<div class="dialogue-text"><p class="speaker">${esc(c.name)}</p><p>${esc(`"${l.text}"`)}</p></div></div>`;
  }
  if (l.label) return `<div class="dialogue radio"><div class="dialogue-text"><p class="speaker">📡 ${esc(l.label)}</p><p>${esc(`"${l.text}"`)}</p></div></div>`;
  return `<div class="dialogue narration"><div class="dialogue-text">${paras(l.text)}</div></div>`;
}

export function boxes(s: GameState, ls: NarrativeLine[]): string {
  return ls.map((l) => box(s, l)).join('');
}

/** Lines shown above an encounter scene: story beats on its first scene, radio, guardian defeat. */
export function encounterLines(s: GameState, encId: string, sceneId: string, start: string): string {
  let out = '';
  const recruit = RECRUIT_ENCOUNTER[encId];
  if (sceneId === start && recruit && s.narrative.includes(`meeting:${recruit}`)) out += boxes(s, RECRUIT_MEETING[recruit]);
  if (sceneId === start && SCENE_BEATS[encId] && s.narrative.includes(`beat:${encId}`)) out += boxes(s, SCENE_BEATS[encId]);
  if (encId === CAMPAIGN_DOCK && s.campaign && s.narrative.includes(`hail:${s.sectorId}`)) {
    const f = DOCK_FACTION[CAMPAIGN[s.sectorId]?.index ?? 0];
    const k = hailKind(s, s.factionStanding[f]);
    out += boxes(s, [...HAILS[f][k.truth], ...HAILS[f][k.tier]]);
  }
  if (encId === CAMPAIGN_QUIET) {
    const key = [...s.narrative].reverse().find((k) => k.startsWith('radio:'));
    const l = key && AMBIENT.find((x) => `radio:${x.id}` === key);
    if (l) out += boxes(s, [l]);
  }
  if (GUARDIANS[encId] && s.narrative.includes(`defeat:${encId}`)) out += boxes(s, GUARDIANS[encId].defeat);
  return out;
}

/** The guardian's threat, shown in the first round of a gate fight. */
export function combatLines(s: GameState): string {
  const id = s.encounter?.id;
  if (!id || !GUARDIANS[id] || !s.combat || s.combat.round !== 1 || !s.narrative.includes(`threaten:${id}`)) return '';
  return boxes(s, GUARDIANS[id].threaten);
}

/** A crew member's comment on a finale choice, if they are aboard and conscious. */
export function finaleComment(s: GameState, choiceId: string): string {
  const l = FINALE_COMMENTS[choiceId];
  return l && canSay(s, l) ? ` ${lineText(s, l)}` : '';
}

export function defeatLines(s: GameState): string {
  const c = s.result?.cause;
  return s.result?.outcome === 'defeat' && c ? boxes(s, DEFEAT_LINES[c]) : '';
}

export function epilogue(s: GameState): string {
  const v = s.result?.endingVariantId;
  return v && EPILOGUES[v] ? `<h2 class="h-small">Afterwards</h2>${boxes(s, EPILOGUES[v])}` : '';
}

function hash(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** One N07 quote for a surviving, conscious crew member after a victory (stable per run). */
export function debriefQuote(s: GameState, crewId: string): string | null {
  const c = s.crew.find((x) => x.id === crewId);
  if (s.result?.outcome !== 'victory' || !c || c.status !== 'ok') return null;
  const lost = s.crew.some((x) => x.status === 'dead');
  const pool = (CREW_DEBRIEF[crewId] ?? []).filter((l) => !(lost && l.claimsNoLoss));
  if (!pool.length) return null;
  return pool[hash(`${s.runId}:${crewId}`) % pool.length].text;
}
