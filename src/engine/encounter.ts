/** Authored encounters: requirement checks, previews and structured effects. */
import { ENCOUNTERS, type Chance, type Choice, type Effect, type EncounterDef, type Requirement, type SkillCheck, ENDINGS } from '../content/encounters';
import { makeCrew } from '../content/crew';
import { addHazard, changeIntegrity, changeMorale, checkDefeat, crewById, damageCrew, endRun, grantXp, healCrew, living, log, systemWorking, clampShip, traitActive } from './core';
import { CREW_DEFS } from '../content/crew';
import { PACK_ENCOUNTERS } from '../content/packEncounters';
import { PACK_CREW } from '../content/crewPack';
import { TRUST_WORDS, pairKey } from '../content/stories';
import { INTRODUCTION } from '../content/narrativeCrew';
import { say, lineText, arrivalNarration } from './narrative';
import { CAMPAIGN, CAMPAIGN_DOCK } from '../content/campaign';
import { pickVariant, variantPreview } from './campaign';
import { activeGear } from './gear';
import { escortToll } from './threats';
import { startCombat } from './combat';
import type { Rng } from './rng';
import { SYSTEM_NAMES, type Crew, type GameEvent, type GameState } from './types';

export const MAX_CREW = 6;

export function startEncounter(s: GameState, events: GameEvent[], id: string, rng: Rng): void {
  const def = ENCOUNTERS[id];
  const rolls: Record<string, number> = {};
  for (const r of def.rolls) rolls[r] = rng.next();
  s.encounter = { id, sceneId: def.start, rolls, revealed: [], resultText: null, done: false, bought: {} };
  s.phase = 'encounter';
  for (const c of s.crew) c.usedThisEncounter = [];
  log(s, events, `Arrived: ${def.title}.`);
  if (id === CAMPAIGN_DOCK) dockRelief(s, events);
  arrivalNarration(s, events, id);
}

/** Free supplies on the first arrival at the Relay and Beyond campaign docks (DS09-1). */
export const DOCK_RELIEF = 3;

function dockRelief(s: GameState, events: GameEvent[]): void {
  if (!s.campaign || (CAMPAIGN[s.sectorId]?.index ?? 0) < 1) return;
  if (s.visited.filter((n) => n === s.nodeId).length !== 1) return;
  const before = s.inventory.supplies;
  s.inventory.supplies += DOCK_RELIEF;
  log(s, events, `Relief stores: the dock hands over ${DOCK_RELIEF} supplies for crews coming in from the dark (${before} → ${s.inventory.supplies}).`, 'good');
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
    case 'standing': {
      const names = { authority: 'Relay Authority', haulers: 'Free Haulers', choir: 'Choir of Silence' };
      const v = s.factionStanding[r.faction];
      return v >= r.min ? null : `Needs ${names[r.faction]} standing ${r.min} (now ${v}).`;
    }
    case 'canRecruit': {
      const def = CREW_DEFS[r.id];
      if (!def) return 'They cannot join this crew.';
      if (s.crew.some((c) => c.id === r.id) || s.recruitsTaken.includes(r.id)) return `${def.name} is already with you.`;
      return living(s).length < MAX_CREW ? null : `The crew is full (${MAX_CREW}).`;
    }
  }
}

/** Who makes a skill check: the conscious crew member with the best usable skill. */
export function checkActor(s: GameState, check: SkillCheck): { crew: Crew | null; skill: number; qualified: boolean } {
  let best: Crew | null = null;
  let bestSkill = -1;
  for (const c of s.crew) {
    if (c.status !== 'ok') continue;
    // Fatigue 4+ disables skill bonuses (plan §8): the skill does not count.
    const v = c.fatigue >= 4 ? 0 : c.skills[check.skill];
    if (v > bestSkill) {
      best = c;
      bestSkill = v;
    }
  }
  return { crew: best, skill: Math.max(0, bestSkill), qualified: bestSkill >= check.threshold };
}

/** Success chance (0–1) for a chance, using the crew for skill checks. */
export function chanceOf(s: GameState, ch: Chance): number {
  if (!ch.check) return ch.p;
  const a = checkActor(s, ch.check);
  if (!a.crew) return 0;
  let pct = a.qualified ? ch.check.qualified : ch.check.unqualified;
  const g = activeGear(s, a.crew, 'skill_check_bonus');
  if (g && g.effect.params.skill === ch.check.skill) pct = Math.min(95, pct + g.effect.params.amount);
  return pct / 100;
}

/** Plain text for a skill check's odds, shown before choosing. */
export function checkText(s: GameState, ch: Chance): string {
  if (!ch.check) return '';
  const a = checkActor(s, ch.check);
  const skill = ch.check.skill.charAt(0).toUpperCase() + ch.check.skill.slice(1);
  if (!a.crew) return `${skill} check: nobody conscious to try it.`;
  const g = activeGear(s, a.crew, 'skill_check_bonus');
  const gear = g && g.effect.params.skill === ch.check.skill ? `, +${g.effect.params.amount} from ${g.name}` : '';
  return `${skill} check by ${a.crew.name} (${ch.check.skill} ${a.skill}, needs ${ch.check.threshold} for the better odds${gear}): ${Math.round(chanceOf(s, ch) * 100)}% success.`;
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
  const toll = escortToll(s, ch);
  if (toll) return toll.preview;
  const rp = ch.revealedPreview;
  if (rp && s.encounter?.revealed.includes(rp.key)) {
    return (s.encounter.rolls[rp.roll] ?? 1) < rp.p ? rp.ifSuccess : rp.ifFailure;
  }
  const ending = ch.effects.find((e): e is Extract<Effect, { kind: 'ending' }> => e.kind === 'ending');
  if (ending?.variants) return `${ch.preview} ${variantPreview(s, ending.variants)}`;
  return ch.chance?.check ? `${ch.preview} ${checkText(s, ch.chance)}` : ch.preview;
}

/** Whether to ask first: the choice says so, or this run charges for it. */
export function choiceNeedsConfirm(s: GameState, ch: Choice): boolean {
  return !!ch.confirm || !!escortToll(s, ch)?.costs;
}

export function applyEffect(s: GameState, events: GameEvent[], e: Effect, out: string[], rng: Rng): void {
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
      s.joinedAt[e.id] = s.visited.length;
      out.push(`${name} joins the crew!`);
      const line = PACK_CREW[e.id]?.dialogue.joined;
      if (line) out.push(`${name}: "${line}"`);
      const intro = INTRODUCTION[e.id] ?? [];
      say(s, events, `intro:${e.id}`, intro);
      out.push(...intro.map(l => lineText(s,l)));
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
    case 'crew': {
      if (e.target === 'one') {
        const c = s.crew.find((x) => x.id === e.crewId);
        const name = c?.name ?? CREW_DEFS[e.crewId!]?.name ?? e.crewId;
        if (!c || c.status === 'dead') {
          out.push(`${name} is not aboard: no change.`);
          break;
        }
        const before = c[e.stat];
        if (e.stat === 'morale') changeMorale(s, events, c, e.delta, 'encounter');
        else if (e.stat === 'fatigue') c.fatigue = Math.max(0, Math.min(5, c.fatigue + e.delta));
        else if (e.delta > 0) healCrew(s, events, c, e.delta);
        else damageCrew(s, events, c, -e.delta, 'encounter');
        // Report the actual change (caps and Resolute can make it smaller than written).
        out.push(`${c.name} ${e.stat === 'hp' ? 'HP' : e.stat} ${before} → ${c[e.stat]}.`);
        break;
      }
      const who = e.target === 'allConscious' ? s.crew.filter((c) => c.status === 'ok') : living(s);
      for (const c of who) {
        if (e.stat === 'morale') changeMorale(s, events, c, e.delta, 'encounter');
        else if (e.stat === 'fatigue') c.fatigue = Math.max(0, Math.min(5, c.fatigue + e.delta));
        else if (e.delta > 0) healCrew(s, events, c, e.delta);
        else damageCrew(s, events, c, -e.delta, 'encounter');
      }
      const what = e.stat === 'hp' ? 'HP' : e.stat;
      out.push(`${e.target === 'allConscious' ? 'Conscious crew' : 'All crew'} ${what} ${e.delta > 0 ? '+' : ''}${e.delta}.`);
      break;
    }
    case 'flag':
      if (!s.storyFlags.includes(e.id)) s.storyFlags.push(e.id);
      break;
    case 'trust': {
      const k = pairKey(e.a, e.b);
      const b = s.trust[k] ?? 0;
      const v = Math.max(-2, Math.min(2, b + e.delta));
      s.trust[k] = v;
      const n = (id: string) => s.crew.find((c) => c.id === id)?.name ?? id;
      out.push(`Trust between ${n(e.a)} and ${n(e.b)}: ${TRUST_WORDS[b]} → ${TRUST_WORDS[v]} (${v > 0 ? '+' : ''}${v}).`);
      break;
    }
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
  const toll = first ? escortToll(s, ch) : null;
  if (toll) out.push(toll.pay(events));
  let chanceText = '';
  let next = ch.next;
  let succeeded = !ch.chance;
  if (ch.chance && first) {
    const p = chanceOf(s, ch.chance);
    const ok = (enc.rolls[ch.chance.roll] ?? 0) < p;
    succeeded = ok;
    if (ch.chance.check) chanceText = `${checkText(s, ch.chance).replace(/: \d+% success\.$/, '')}: ${ok ? 'success' : 'failure'}.`;
    chanceText = [chanceText, ok ? ch.chance.successText : ch.chance.failureText].filter(Boolean).join(' ');
    const branch = ok ? ch.chance.successNext : ch.chance.failureNext;
    if (branch !== undefined) next = branch ?? undefined;
    for (const e of ok ? ch.chance.success : ch.chance.failure) applyEffect(s, events, e, out, rng);
  }
  // Kit's Listener: +1 morale on the first successful rescue per sector, if below the cap.
  // "Successful": a choice in a rescue encounter that did something, and a check that passed.
  if (first && ['rescue', 'distress'].includes(ENCOUNTERS[enc.id].category)) {
    const did = ch.chance ? succeeded : ch.effects.length > 0;
    const kit = s.crew.find((c) => c.trait === 'listener' && traitActive(c));
    if (did && kit && !kit.usedThisSector.includes('listener') && kit.morale < 5) {
      kit.usedThisSector.push('listener');
      changeMorale(s, events, kit, 1);
      out.push(`Listener: ${kit.name} +1 morale from the rescue.`);
    }
  }
  clampShip(s);
  const text = [toll?.line, chanceText, ch.result, ...out].filter(Boolean).join(' ');
  // Reveal-style choices that loop back to the same scene keep the encounter open.
  if (ch.id === 'mara_scan' && enc.revealed.includes('probe')) {
    const v = (enc.rolls.probe ?? 1) < 0.5;
    log(s, events, v ? 'Mara: "The north edge is clear. The probe run will not hurt us."' : 'Mara: "The dust will clip the bridge array. We would lose 1 bridge integrity."', 'info');
  }
  log(s, events, text, 'info');
  const ending = ch.effects.find((e): e is Extract<Effect, { kind: 'ending' }> => e.kind === 'ending');
  if (ending) {
    if (checkDefeat(s, events)) return null;
    // Variant conditions are rechecked here, at commit, against the state after the choice's effects.
    const variant = ending.variants ? pickVariant(s, ending.variants) : null;
    endRun(s, events, 'victory', ending.id, null);
    if (variant) {
      s.result!.title = variant.title;
      s.result!.text = [text, variant.text, `Cost: ${variant.cost}`, `What follows: ${variant.future}`].filter(Boolean).join('\n\n');
      s.result!.endingVariantId = variant.id;
    } else {
      s.result!.title = ENDINGS[ending.id].title;
      s.result!.text = `${text}\n\n${ENDINGS[ending.id].text}`;
    }
    return null;
  }
  if (checkDefeat(s, events)) return null;
  if ((s.phase as GameState['phase']) === 'combat') {
    // Combat skips the result page. Keep the opening line until resolution replaces it.
    const source = PACK_ENCOUNTERS[enc.id];
    enc.resultText = (source?.pack === 'c01' && source.category === 'combat') || source?.pack === 'c06' ? text : null;
    return null;
  }
  if (next) {
    enc.sceneId = next;
    enc.resultText = text;
  } else {
    enc.done = true;
    enc.resultText = text;
  }
  return null;
}
