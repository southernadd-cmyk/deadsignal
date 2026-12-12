import type { Crew, SkillId, TraitId, PerkId } from '../engine/types';
import { PACK_CREW, PACK_CREW_ORDER, type PackTraitId } from './crewPack';

interface CrewDef {
  id: string;
  name: string;
  role: string;
  portrait: string;
  bio: string;
  trait: TraitId;
  skills: Partial<Record<SkillId, number>>;
}

/** CONTENT02 trait id → the engine's trait id (the first five predate the pack). */
export const TRAIT_FROM_PACK: Record<PackTraitId, TraitId> = {
  hazard_detail: 'cautious',
  salvage_scrap: 'improviser',
  prevent_morale_loss: 'resolute',
  treatment_bonus: 'steady_hands',
  route_fuel_discount: 'pathfinder',
  repair_part_refund: 'reclaimer',
  purchase_discount: 'broker',
  shield_cap: 'load_balancer',
  shared_morale: 'steady_command',
  laser_bonus: 'covering_fire',
  anomaly_detail: 'analyst',
  rescue_morale: 'listener',
};

/**
 * Traits with no hook in the current content. CONTENT02 says they reveal authored details
 * only, never invented ones; no route or anomaly has such details yet, so they do nothing
 * and the crew screen says so.
 */
export const INERT_TRAITS: readonly TraitId[] = ['cautious', 'analyst'];

/** Name and rule text for every trait, from CONTENT02. */
export const TRAITS: Record<TraitId, { name: string; text: string }> = Object.fromEntries(
  Object.values(PACK_CREW).map((c) => [TRAIT_FROM_PACK[c.trait.id], { name: c.trait.name, text: c.trait.rule }]),
) as Record<TraitId, { name: string; text: string }>;

export const PERKS: Record<PerkId, { name: string; text: string }> = {
  efficient_repairs: { name: 'Efficient Repairs', text: 'The first repair this crew member makes in each encounter costs no spare part.' },
  shield_specialist: { name: 'Shield Specialist', text: '+1 shield capacity while assigned to Shields.' },
  field_medic: { name: 'Field Medic', text: 'Treatments by this crew member restore 1 extra HP.' },
  negotiator: { name: 'Negotiator', text: 'First purchase at each dock costs 1 scrap less (minimum 0).' },
  navigator: { name: 'Navigator', text: 'Once per sector, a jump costs 1 less fuel (minimum 0) while assigned to the Bridge.' },
  steady_aim: { name: 'Steady Aim', text: 'Once per combat, +1 laser damage on the first shot while assigned to Weapons.' },
};

export const XP_THRESHOLDS = [3, 7, 12, 18]; // total XP for levels 2..5

const BASE_SKILLS: Record<SkillId, number> = { navigation: 1, engineering: 1, gunnery: 1, medicine: 1, diplomacy: 1 };

/** The twelve CONTENT02 characters, unchanged: names, roles, portraits, biographies, skills. */
export const CREW_DEFS: Record<string, CrewDef> = Object.fromEntries(
  PACK_CREW_ORDER.map((id) => {
    const c = PACK_CREW[id];
    return [id, { id, name: c.name, role: c.role, portrait: c.portrait, bio: c.biography, trait: TRAIT_FROM_PACK[c.trait.id], skills: c.skills }];
  }),
);

export const STARTING_CREW = ['mara', 'ivo', 'nia'];

export function makeCrew(id: string): Crew {
  const d = CREW_DEFS[id];
  if (!d) throw new Error(`Unknown crew ${id}`);
  return {
    id: d.id,
    name: d.name,
    role: d.role,
    portrait: d.portrait,
    bio: d.bio,
    trait: d.trait,
    hp: 8,
    hpMax: 8,
    morale: 3,
    fatigue: 0,
    level: 1,
    xp: 0,
    pendingLevelUps: 0,
    skills: { ...BASE_SKILLS, ...d.skills },
    perks: [],
    status: 'ok',
    downRounds: 0,
    downJumps: 0,
    station: null,
    usedThisSector: [],
    usedThisEncounter: [],
  };
}
