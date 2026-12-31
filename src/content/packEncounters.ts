/**
 * Encounters from the content packs, adapted unchanged into the engine's encounter shape:
 * CONTENT01 (100 encounters), CONTENT03 (18 faction encounters) and CONTENT06 (11 campaign
 * scenes). The JSON files are not edited; this module only translates field names.
 *
 * - `requirements` → requires; `outcomes.fixed` → effects/result/next.
 * - `outcomes.success/failure` + `check` → a skill check made by the best conscious crew
 *   member, with the odds stated before choosing (see chanceOf in engine/encounter.ts).
 * - Long faction ids map to the live ones (relay_authority → authority, and so on).
 * - Pack `next: combat` starts a fight with that CONTENT05 enemy.
 *
 * Pack encounters appear only in the three-sector campaign (DS07c); the authored Drift
 * slice keeps its own encounters.
 */
import c01 from '../../content/dead-signal/encounters.content01.json' with { type: 'json' };
import c03 from '../../content/dead-signal/factions.content03.json' with { type: 'json' };
import c06 from '../../content/dead-signal/campaign.content06.json' with { type: 'json' };
import type { ClueId, FactionId, SkillId, SystemId } from '../engine/types';
import { SKILLS, SYSTEM_IDS } from '../engine/types';
import type { Chance, Choice, Effect, EncounterDef, Requirement, Scene } from './encounters';

export const FACTION_ALIASES: Record<string, FactionId> = {
  relay_authority: 'authority',
  free_haulers: 'haulers',
  choir_of_silence: 'choir',
  // Already-live ids pass through.
  authority: 'authority',
  haulers: 'haulers',
  choir: 'choir',
};
const CLUES: ClueId[] = ['relay_log', 'echo_map', 'crew_manifest', 'source_key'];
const RESOURCES = ['fuel', 'supplies', 'scrap', 'parts'] as const;
type PackRes = (typeof RESOURCES)[number];

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

class PackError extends Error {}
function bad(where: string, what: string): never {
  throw new PackError(`${where}: ${what}`);
}

function faction(id: string, where: string): FactionId {
  return FACTION_ALIASES[id] ?? bad(where, `unknown faction ${id}`);
}
function clue(id: string, where: string): ClueId {
  return (CLUES as string[]).includes(id) ? (id as ClueId) : bad(where, `unknown clue ${id}`);
}

export function requirement(r: Raw, where: string): Requirement {
  switch (r.type) {
    case 'minResource':
      if (!(RESOURCES as readonly string[]).includes(r.id)) bad(where, `unknown resource ${r.id}`);
      return { kind: 'resource', res: r.id as PackRes, min: r.value };
    case 'hasClue':
      return { kind: 'clue', id: clue(r.id, where) };
    case 'minStanding':
      return { kind: 'standing', faction: faction(r.id, where), min: r.value };
    case 'canRecruit':
      return { kind: 'canRecruit', id: r.id };
    default:
      return bad(where, `unknown requirement ${r.type}`);
  }
}

export function effect(e: Raw, where: string): Effect {
  switch (e.type) {
    case 'resourceDelta':
      if (e.id === 'hull') return { kind: 'hull', delta: e.delta };
      if (e.id === 'oxygen') return { kind: 'oxygen', delta: e.delta };
      if (!(RESOURCES as readonly string[]).includes(e.id)) bad(where, `unknown resource ${e.id}`);
      return { kind: 'res', res: e.id as PackRes, delta: e.delta };
    case 'standingDelta':
      return { kind: 'standing', faction: faction(e.id, where), delta: e.delta };
    case 'addClue':
      return { kind: 'clue', id: clue(e.id, where) };
    case 'crewDelta': {
      const stat = e.id === 'crew_hp' ? 'hp' : e.id;
      if (!['morale', 'fatigue', 'hp'].includes(stat)) bad(where, `unknown crew stat ${e.id}`);
      if (e.target === 'crewId') {
        if (typeof e.crewId !== 'string') bad(where, 'crewId target without crewId');
        return { kind: 'crew', stat, delta: e.delta, target: 'one', crewId: e.crewId };
      }
      if (!['allConscious', 'allLiving'].includes(e.target)) bad(where, `unknown crew target ${e.target}`);
      return { kind: 'crew', stat, delta: e.delta, target: e.target };
    }
    case 'recruit':
      return { kind: 'recruit', id: e.id };
    case 'integrityDelta':
      if (!SYSTEM_IDS.includes(e.id as SystemId)) bad(where, `unknown system ${e.id}`);
      return { kind: 'system', system: e.id as SystemId, delta: e.delta };
    case 'setStoryFlag':
      return { kind: 'flag', id: e.id };
    case 'trustDelta': {
      if (!Array.isArray(e.crewIds) || e.crewIds.length !== 2) bad(where, 'trustDelta needs two crewIds');
      const [a, b] = [...e.crewIds].sort();
      return { kind: 'trust', a, b, delta: e.delta };
    }
    default:
      return bad(where, `unknown effect ${e.type}`);
  }
}

/** A pack `next`: the scene to go to, `null` to end, plus a combat effect when it starts a fight. */
function next(n: Raw, sceneIds: Set<string>, where: string): { scene: string | null; combat?: Effect } {
  if (!n || n.type === 'resolve') return { scene: null };
  if (n.type === 'scene') {
    if (!sceneIds.has(n.sceneId)) bad(where, `unknown scene ${n.sceneId}`);
    return { scene: n.sceneId };
  }
  if (n.type === 'combat') return { scene: null, combat: { kind: 'combat', enemy: n.enemyId } };
  return bad(where, `unknown next ${n.type}`);
}

/**
 * CONTENT01 rules 3 and 4: a choice's resource minimum covers the worst outcome's cost, and a
 * choice that could take the hull to zero is unavailable (explained), so an event choice never
 * spends what you do not have or ends the run.
 */
export function guards(requires: Requirement[], outcomes: Effect[][]): Requirement[] {
  const out = [...requires];
  for (const res of RESOURCES) {
    const worst = Math.max(0, ...outcomes.map((fx) => -fx.reduce((n, e) => n + (e.kind === 'res' && e.res === res ? e.delta : 0), 0)));
    if (!worst) continue;
    const have = out.find((r): r is Extract<Requirement, { kind: 'resource' }> => r.kind === 'resource' && r.res === res);
    if (have) have.min = Math.max(have.min, worst);
    else out.push({ kind: 'resource', res, min: worst });
  }
  const hull = Math.max(0, ...outcomes.map((fx) => -fx.reduce((n, e) => n + (e.kind === 'hull' ? e.delta : 0), 0)));
  if (hull) out.push({ kind: 'hullAbove', n: hull });
  return out;
}

function choice(c: Raw, sceneIds: Set<string>, where: string, sceneId: string): Choice {
  const w = `${where}.${c.id}`;
  const requires = (c.requirements ?? []).map((r: Raw) => requirement(r, w));
  const o = c.outcomes ?? {};
  const base = { id: c.id, label: c.label, preview: c.preview ?? '', requires, confirm: !!c.confirm };
  if (o.fixed) {
    const n = next(o.fixed.next, sceneIds, w);
    const effects = (o.fixed.effects ?? []).map((e: Raw) => effect(e, w));
    if (n.combat) effects.push(n.combat);
    base.requires = guards(requires, [effects]);
    // Confirmation is for costs, risks and lost chances. A choice that only records a story
    // note takes nothing away, so it commits on the first press.
    const free = effects.every((e: Effect) => e.kind === 'flag');
    return { ...base, confirm: base.confirm && !free, effects, result: o.fixed.text ?? '', next: n.scene ?? undefined };
  }
  if (!o.success || !o.failure || !c.check) bad(w, 'needs fixed, or success + failure + check');
  const ck = c.check;
  if (!SKILLS.includes(ck.skill as SkillId)) bad(w, `unknown skill ${ck.skill}`);
  const sn = next(o.success.next, sceneIds, w);
  const fn = next(o.failure.next, sceneIds, w);
  const success = (o.success.effects ?? []).map((e: Raw) => effect(e, w));
  const failure = (o.failure.effects ?? []).map((e: Raw) => effect(e, w));
  if (sn.combat) success.push(sn.combat);
  if (fn.combat) failure.push(fn.combat);
  base.requires = guards(requires, [success, failure]);
  const chance: Chance = {
    roll: `check_${sceneId}_${c.id}`,
    p: ck.unqualifiedSuccessPercent / 100,
    success,
    failure,
    successText: o.success.text ?? '',
    failureText: o.failure.text ?? '',
    check: { skill: ck.skill, threshold: ck.threshold, qualified: ck.qualifiedSuccessPercent, unqualified: ck.unqualifiedSuccessPercent },
    successNext: sn.scene,
    failureNext: fn.scene,
  };
  return { ...base, effects: [], chance, result: '' };
}

const CATEGORIES = new Set(['salvage', 'rescue', 'merchant', 'anomaly', 'diplomacy', 'combat', 'crew', 'engineering', 'medical', 'signal']);

function encounter(e: Raw, pack: string): EncounterDef {
  const where = e.id;
  if (!CATEGORIES.has(e.category)) bad(where, `unknown category ${e.category}`);
  const sceneIds = new Set<string>(e.scenes.map((s: Raw) => s.id));
  const scenes: Record<string, Scene> = {};
  const rolls = new Set<string>();
  for (const sc of e.scenes) {
    const choices = sc.choices.map((c: Raw) => choice(c, sceneIds, `${where}.${sc.id}`, sc.id));
    for (const c of choices) if (c.chance) rolls.add(c.chance.roll);
    // Pack art paths are "assets/events/x.png"; the engine's are relative to assets/.
    const art = (p: string) => p.replace(/^assets\//, '');
    scenes[sc.id] = {
      id: sc.id,
      title: sc.title,
      text: sc.text,
      choices,
      art: { path: art(sc.art.path), crew: sc.art.requiredLivingCrewIds ?? [], fallback: art(sc.art.fallbackPath ?? sc.art.path) },
    };
  }
  if (!scenes[e.startSceneId]) bad(where, `missing start scene ${e.startSceneId}`);
  const startArt = scenes[e.startSceneId].art!;
  return {
    id: e.id,
    title: e.title,
    category: e.category,
    art: startArt.fallback,
    backdrop: 'deep_space',
    rolls: [...rolls],
    start: e.startSceneId,
    scenes,
    pack,
    sectorIds: e.sectorIds,
    weight: e.weight ?? 1,
  };
}

function build(): Record<string, EncounterDef> {
  const out: Record<string, EncounterDef> = {};
  const add = (list: Raw[], pack: string) => {
    for (const e of list) {
      if (out[e.id]) bad(e.id, 'duplicate encounter id');
      out[e.id] = encounter(e, pack);
    }
  };
  add((c01 as Raw).encounters, 'c01');
  add((c03 as Raw).encounters, 'c03');
  add((c06 as Raw).encounters, 'c06');
  return out;
}

/** All pack encounters by id. Throws at load if a pack uses something the engine lacks. */
export const PACK_ENCOUNTERS: Record<string, EncounterDef> = build();
