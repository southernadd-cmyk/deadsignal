/**
 * Sector threats on Standard and Hard: what a guardian's escort costs in sectors 1 and 2, and
 * what the Cadence does on the way into sector 3. Everything is worked out from the current
 * state, with no dice, and only when the player passes: nothing is charged for a gate already
 * crossed or a sector already entered. Fuel is never taken, so the fuel plan stays true.
 */
import { CAMPAIGN } from '../content/campaign';
import type { Choice } from '../content/encounters';
import { SECTORS, type Edge, type SectorNode } from '../content/sectors';
import { SYSTEM_MAX_INTEGRITY, changeIntegrity, living, log } from './core';
import type { Difficulty, GameEvent, GameState } from './types';

const ACTIVE: Record<Difficulty, boolean> = { relaxed: false, story: false, standard: true, hard: true };
export const WARDEN_SUPPLIES = 3;
export const EYE_SHIELD_DAMAGE = 2;
export const CADENCE_FATIGUE = 2;

const WARDEN_GATE = 'c06_s1_gate';
const EYE_GATE = 'c06_s2_gate';
const CADENCE_SECTOR = 'the_quiet_beyond';
const CADENCE_ARRIVAL = 'c06_s3_arrival';

const WARDEN_LINE = '"Inspection first. We take three crates for the quarantine stores. I\'m sorry. I stopped asking who they feed."';
const EYE_LINE = 'SCAN REQUIRES SHIELDS OPEN. The light goes through the hull, the crew and the shield coils. It is thorough. It is not gentle.';

export interface EscortToll {
  /** False when there is nothing left to take: the escort is then free, as it says. */
  costs: boolean;
  /** The exact cost, for the choice and its confirmation. */
  preview: string;
  /** Spoken by the guardian as it collects. */
  line: string | null;
  /** Take the cost once and say what changed. */
  pay: (events: GameEvent[]) => string;
}

/** What this choice costs as an escort now, or null if it is not a charged escort. */
export function escortToll(s: GameState, choice: Pick<Choice, 'id'>): EscortToll | null {
  if (!s.campaign || !ACTIVE[s.difficulty] || choice.id !== 'escort') return null;
  if (s.encounter?.id === WARDEN_GATE) {
    const have = s.inventory.supplies;
    const take = Math.min(WARDEN_SUPPLIES, have);
    if (!take) return { costs: false, preview: 'The inspection takes supplies, but you have none: no cost. No salvage; crossing opens.', line: null, pay: () => 'The Wayfarer has no supplies to take.' };
    return {
      costs: true,
      preview: `Costs ${take < WARDEN_SUPPLIES ? `all your supplies: ${take}` : `${take} supplies`} (${have} → ${have - take}). No salvage; crossing opens.`,
      line: WARDEN_LINE,
      pay: () => {
        s.inventory.supplies -= take;
        return `−${take} supplies (${have} → ${have - take}).`;
      },
    };
  }
  if (s.encounter?.id === EYE_GATE) {
    const have = s.ship.systems.shields.integrity;
    const left = Math.max(0, have - EYE_SHIELD_DAMAGE);
    if (!have) return { costs: false, preview: 'The scan damages the shield system, but yours is already destroyed: no cost. No salvage; crossing opens.', line: EYE_LINE, pay: () => 'The shield system was already destroyed.' };
    return {
      costs: true,
      preview: `Costs ${have - left} shield system integrity (${have} → ${left} of ${SYSTEM_MAX_INTEGRITY}${left ? '' : ', destroyed until repaired'}). No salvage; crossing opens.`,
      line: EYE_LINE,
      pay: (events) => {
        changeIntegrity(s, events, 'shields', -EYE_SHIELD_DAMAGE);
        return `Shield system integrity ${have} → ${left} of ${SYSTEM_MAX_INTEGRITY}. You can repair it from the Ship screen.`;
      },
    };
  }
  return null;
}

/** "Escorted passage is free" replaced where it is not. Null keeps the ordinary text. */
function gateCost(s: GameState, node: SectorNode): { cost: string; record: string } | null {
  if (!s.campaign || !ACTIVE[s.difficulty]) return null;
  if (node.encounter === WARDEN_GATE) return { cost: `costs up to ${WARDEN_SUPPLIES} supplies`, record: 'the echo map' };
  if (node.encounter === EYE_GATE) return { cost: `does ${EYE_SHIELD_DAMAGE} damage to your shield system`, record: 'the crew manifest' };
  return null;
}

/** A place's sensor text, true for this run's difficulty. */
export function nodeScan(s: GameState, node: SectorNode): string {
  const g = gateCost(s, node);
  return g ? `A guardian blocks the route out of ${SECTORS[s.sectorId].name}. An escort ${g.cost}; ${g.record} gives free passage; or you can fight.` : node.scan;
}

/** A route's note, true for this run's difficulty. */
export function edgeNote(s: GameState, edge: Edge): string {
  const node = SECTORS[s.sectorId].nodes[edge.to];
  const g = node && gateCost(s, node);
  return g ? `Guardian ahead: ${node.name}.` : edge.note;
}

const cadenceAhead = (s: GameState, sector: string | null): boolean => !!s.campaign && ACTIVE[s.difficulty] && sector === CADENCE_SECTOR;

/** The warning before crossing into sector 3, or null when nothing is ahead. */
export function cadenceWarning(s: GameState): string | null {
  if (!cadenceAhead(s, CAMPAIGN[s.sectorId]?.next ?? null)) return null;
  const tired = living(s).filter((c) => c.fatigue + CADENCE_FATIGUE >= 4).map((c) => c.name);
  return `The Cadence ahead: everyone gains ${CADENCE_FATIGUE} fatigue on arrival.${tired.length ? ` That leaves ${tired.join(', ')} too tired to use skills (4 or more). You can rest them first from the Crew screen (1 supply each).` : ''}`;
}

/** Applied by the crossing itself, so it happens once however often the save is loaded. */
export function cadenceArrival(s: GameState, events: GameEvent[]): void {
  if (!cadenceAhead(s, s.sectorId) || s.encounter?.id !== CADENCE_ARRIVAL) return;
  const crew = living(s);
  const changes = crew.map((c) => {
    const before = c.fatigue;
    c.fatigue = Math.min(5, c.fatigue + CADENCE_FATIGUE);
    return `${c.name} ${before} → ${c.fatigue}`;
  });
  // Kit and Dax if they are aboard and awake; otherwise whoever is.
  const awake = crew.filter((c) => c.status === 'ok');
  const pick = (id: string, not?: string) => awake.find((c) => c.id === id) ?? awake.find((c) => c.id !== not && !['kit', 'dax'].includes(c.id));
  const a = pick('kit');
  const b = pick('dax', a?.id);
  const first = (name: string) => name.split(' ')[0];
  const line = `Nobody sleeps on the way in.${a && b && a !== b ? ` ${first(a.name)} is tapping a rhythm on the bulkhead. So is ${first(b.name)}, two decks down. Neither can hear the other.` : ''}`;
  const text = `${line} The Cadence: fatigue +${CADENCE_FATIGUE} (${changes.join(', ')}).`;
  s.encounter.resultText = text;
  log(s, events, text, 'warn');
}

/** The Cadence line is shown on arrival, before anything has been chosen. */
export const isCadenceText = (s: GameState): boolean => s.encounter?.id === CADENCE_ARRIVAL && !s.encounter.done;
