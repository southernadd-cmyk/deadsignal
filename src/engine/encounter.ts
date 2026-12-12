/** Authored encounters: requirement checks, previews and structured effects. */
import { ENCOUNTERS, type Choice, type Effect, type EncounterDef, type Requirement, ENDINGS } from '../content/encounters';
import { makeCrew } from '../content/crew';
import { addHazard, changeIntegrity, changeMorale, checkDefeat, crewById, endRun, grantXp, healCrew, living, log, systemWorking, clampShip, traitActive } from './core';
import { startCombat } from './combat';
import type { Rng } from './rng';
import { SYSTEM_NAMES, type GameEvent, type GameState } from './types';

export const MAX_CREW = 6;

export function startEncounter(s: GameState, events: GameEvent[], id: string, rng: Rng): void {
  const def = ENCOUNTERS[id];
  const rolls: Record<string, number> = {};
  for (const r of def.rolls) rolls[r] = rng.next();
  s.encounter = { id, sceneId: def.start, rolls, revealed: [], resultText: null, done: false, bought: {} };
  s.phase = 'encounter';
  for (const c of s.crew) c.usedThisEncounter = [];
  log(s, events, `Arrived: ${def.title}.`);
}

export function encounterDef(s: GameState): EncounterDef | null {
  return s.encounter ? ENCOUNTERS[s.encounter.id] : null;
}

const RES_NAMES = { fuel: 'fuel', supplies: 'supplies', scrap: 'scrap', parts: 'spare parts' } as const;

/** Returns null if the requirement holds, otherwise the reason it does not. */
export function requirementProblem(s: GameState, r: Requirement): string | null {
  switch (r.kind) {
    case 'resource':
      return s.inventory[r.res] >= r.min ? null : `Needs ${r.min} ${RES_NAMES[r.res]} (you have ${s.inventory[r.res]}).`;
    case 'crewConscious': {
      const c = crewById(s, r.id);
      return c && c.status === 'ok' ? null : `${c?.name ?? 'That crew member'} must be aboard and conscious.`;
    }
    case 'clue':
      return s.clues.includes(r.id) ? null : `Needs the ${r.id.replace('_', ' ')} clue.`;
    case 'systemWorking':
      return systemWorking(s, r.system) ? null : `${SYSTEM_NAMES[r.system]} must be working and powered.`;
    case 'hullAbove':
      return s.ship.hull > r.n ? null : `Hull must be above ${r.n}.`;
    case 'notRevealed':
      return s.encounter?.revealed.includes(r.key) ? 'Already done.' : null;
    case 'revealed':
      return s.encounter?.revealed.includes(r.key) ? null : 'Not yet known.';
    case 'crewSpace':
      return living(s).length < MAX_CREW ? null : `The crew is full (${MAX_CREW}).`;
    case 'any':
      return r.of.some((x) => requirementProblem(s, x) === null) ? null : r.text;
  }
}

export function choiceProblem(s: GameState, ch: Choice): string | null {
  for (const r of ch.requires ?? []) {
    const p = requirementProblem(s, r);
    if (p) return p;
  }
  return null;
}

export function visibleChoices(s: GameState): Choice[] {
  const def = encounterDef(s);
  if (!def || !s.encounter || s.encounter.done) return [];
  const scene = def.scenes[s.encounter.sceneId];
  return scene.choices.filter((c) => (c.showIf ?? []).every((r) => requirementProblem(s, r) === null));
}

/** Preview text, upgraded with exact outcome knowledge if a reveal has happened. */
export function choicePreview(s: GameState, ch: Choice): string {
  const rp = ch.revealedPreview;
  if (rp && s.encounter?.revealed.includes(rp.key)) {
    return (s.encounter.rolls[rp.roll] ?? 1) < rp.p ? rp.ifSuccess : rp.ifFailure;
  }
  return ch.preview;
}

function applyEffect(s: GameState, events: GameEvent[], e: Effect, out: string[], rng: Rng): void {
  const enc = s.encounter!;
  switch (e.kind) {
    case 'res': {
      s.inventory[e.res] += e.delta;
      if (e.res === 'scrap' && e.delta > 0) s.stats.scrapEarned += e.delta;
      out.push(`${e.delta > 0 ? '+' : ''}${e.delta} ${RES_NAMES[e.res]}.`);
      break;
    }
    case 'salvage': {
      const v = enc.rolls[e.roll] ?? 0;
      // One stored roll decides both amounts, so reloading cannot change them.
      const scrap = e.scrap[0] + Math.floor(v * (e.scrap[1] - e.scrap[0] + 1));
      const parts = e.parts[0] + Math.floor(((v * 7) % 1) * (e.parts[1] - e.parts[0] + 1));
      let bonus = 0;
      const ivo = s.crew.find((c) => c.trait === 'improviser' && traitActive(c) && !c.usedThisSector.includes('improviser'));
      if (ivo) {
        ivo.usedThisSector.push('improviser');
        bonus = 1;
      }
      s.inventory.scrap += scrap + bonus;
      s.inventory.parts += parts;
      s.stats.scrapEarned += scrap + bonus;
      out.push(`Salvage: +${scrap + bonus} scrap${bonus ? ` (includes +1 from ${ivo!.name}, Improviser)` : ''}, +${parts} spare parts.`);
      break;
    }
    case 'hull': {
      const b = s.ship.hull;
      s.ship.hull = Math.max(0, Math.min(s.ship.hullMax, s.ship.hull + e.delta));
      if (e.delta < 0) s.stats.hullLost += b - s.ship.hull;
      out.push(`Hull ${b} → ${s.ship.hull}.`);
      break;
    }
    case 'oxygen': {
      const b = s.ship.oxygen;
      s.ship.oxygen = Math.max(0, Math.min(s.ship.oxygenMax, s.ship.oxygen + e.delta));
      out.push(`Oxygen ${b} → ${s.ship.oxygen}.`);
      break;
    }
    case 'system':
      changeIntegrity(s, events, e.system, e.delta);
      break;
    case 'hazard':
      addHazard(s, events, e.system, e.hazard);
      out.push(`${e.hazard === 'fire' ? 'Fire' : 'Hull breach'} in ${SYSTEM_NAMES[e.system]}: deal with it from the Ship screen.`);
      break;
    case 'morale':
      for (const c of living(s)) changeMorale(s, events, c, e.delta, 'encounter');
      out.push(`All crew morale ${e.delta > 0 ? '+' : ''}${e.delta}.`);
      break;
    case 'heal':
      for (const c of living(s)) healCrew(s, events, c, e.amount);
      break;
    case 'standing': {
      const b = s.factionStanding[e.faction];
      s.factionStanding[e.faction] = Math.max(-3, Math.min(3, b + e.delta));
      const names = { authority: 'Relay Authority', haulers: 'Free Haulers', choir: 'Choir of Silence' };
      out.push(`${names[e.faction]} standing ${b} → ${s.factionStanding[e.faction]}.`);
      break;
    }
    case 'clue':
      if (!s.clues.includes(e.id)) {
        s.clues.push(e.id);
        out.push(`New clue in the journal: ${e.id.replace('_', ' ')}.`);
      }
      break;
    case 'recruit': {
      const ok = e.roll ? (enc.rolls[e.roll] ?? 1) < (e.p ?? 1) : true;
      const name = makeCrew(e.id).name;
      if (s.recruitsTaken.includes(e.id)) break;
      if (!ok) {
        out.push(`${name} thanks you, but stays with the other survivors.`);
        break;
      }
      if (living(s).length >= MAX_CREW) {
        out.push(`${name} would join, but the crew is full.`);
        break;
      }
      s.crew.push(makeCrew(e.id));
      s.recruitsTaken.push(e.id);
      out.push(`${name} joins the crew!`);
      break;
    }
    case 'xp':
      for (const c of s.crew) if (c.status === 'ok') grantXp(s, events, c, e.amount, 'completed an encounter');
      break;
    case 'reveal':
      if (!enc.revealed.includes(e.key)) enc.revealed.push(e.key);
      break;
    case 'combat':
      startCombat(s, events, e.enemy, rng);
      break;
    case 'ending':
      break;
  }
}

export function choose(s: GameState, events: GameEvent[], choiceId: string, rng: Rng): string | null {
  const enc = s.encounter;
  if (!enc || s.phase !== 'encounter') return 'No encounter in progress.';
  if (enc.done) return 'This encounter is already resolved.';
  const ch = visibleChoices(s).find((c) => c.id === choiceId);
  if (!ch) return 'That choice is not available.';
  const problem = choiceProblem(s, ch);
  if (problem) return problem;
  const claim = `${s.nodeId}:${enc.id}:${enc.sceneId}:${ch.id}`;
  const out: string[] = [];
  const first = !s.claimed.includes(claim);
  if (first) s.claimed.push(claim);
  log(s, events, `Choice: ${ch.label}.`);
  for (const e of ch.effects) if (first || e.kind === 'reveal') applyEffect(s, events, e, out, rng);
  let chanceText = '';
  if (ch.chance && first) {
    const ok = (enc.rolls[ch.chance.roll] ?? 0) < ch.chance.p;
    chanceText = ok ? ch.chance.successText : ch.chance.failureText;
    for (const e of ok ? ch.chance.success : ch.chance.failure) applyEffect(s, events, e, out, rng);
  }
  clampShip(s);
  const text = [chanceText, ch.result, ...out].filter(Boolean).join(' ');
  // Reveal-style choices that loop back to the same scene keep the encounter open.
  if (ch.id === 'mara_scan' && enc.revealed.includes('probe')) {
    const v = (enc.rolls.probe ?? 1) < 0.5;
    log(s, events, v ? 'Mara: "The north edge is clear. The probe run will not hurt us."' : 'Mara: "The dust will clip the bridge array. We would lose 1 bridge integrity."', 'info');
  }
  log(s, events, text, 'info');
  const ending = ch.effects.find((e): e is Extract<Effect, { kind: 'ending' }> => e.kind === 'ending');
  if (ending) {
    if (checkDefeat(s, events)) return null;
    endRun(s, events, 'victory', ending.id, null);
    s.result!.title = ENDINGS[ending.id].title;
    s.result!.text = `${text}\n\n${ENDINGS[ending.id].text}`;
    return null;
  }
  if (checkDefeat(s, events)) return null;
  if ((s.phase as GameState['phase']) === 'combat') {
    enc.resultText = null;
    return null;
  }
  if (ch.next) {
    enc.sceneId = ch.next;
    enc.resultText = text;
  } else {
    enc.done = true;
    enc.resultText = text;
  }
  return null;
}
