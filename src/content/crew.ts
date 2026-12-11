import type { Crew, SkillId, TraitId, PerkId } from '../engine/types';

interface CrewDef {
  id: string;
  name: string;
  role: string;
  portrait: string;
  bio: string;
  trait: TraitId;
  skills: Partial<Record<SkillId, number>>;
}

export const TRAITS: Record<TraitId, { name: string; text: string }> = {
  cautious: { name: 'Cautious', text: 'Reveals one extra hazard detail at anomalies when conscious.' },
  improviser: { name: 'Improviser', text: '+1 scrap from the first salvage in each sector.' },
  resolute: { name: 'Resolute', text: 'Ignores the first morale loss in each sector.' },
  steady_hands: { name: 'Steady hands', text: 'Treat crew restores +1 HP when this crew member treats.' },
  wayfinder: { name: 'Wayfinder', text: 'Spots one extra route detail (hazard) on the navigation screen.' },
};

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

export const CREW_DEFS: Record<string, CrewDef> = {
  mara: {
    id: 'mara',
    name: 'Mara Venn',
    role: 'Pilot',
    portrait: 'portraits/mara.png',
    bio: 'Flew relay couriers until the relays went dark. Counts every jump twice before committing to one.',
    trait: 'cautious',
    skills: { navigation: 2 },
  },
  ivo: {
    id: 'ivo',
    name: 'Ivo Chen',
    role: 'Engineer',
    portrait: 'portraits/ivo.png',
    bio: 'Kept the Wayfarer flying on parts that were never meant to fit. Talks to the reactor when nobody is listening.',
    trait: 'improviser',
    skills: { engineering: 2 },
  },
  nia: {
    id: 'nia',
    name: 'Nia Okafor',
    role: 'Gunner',
    portrait: 'portraits/nia.png',
    bio: 'Former hauler escort. Calm on the trigger, blunt in the mess hall.',
    trait: 'resolute',
    skills: { gunnery: 2 },
  },
  elias: {
    id: 'elias',
    name: 'Elias Rook',
    role: 'Medic',
    portrait: 'portraits/elias.png',
    bio: 'Ship\'s doctor of the hauler Tamsin. Stayed with the injured when the lifeboats left.',
    trait: 'steady_hands',
    skills: { medicine: 2 },
  },
  sana: {
    id: 'sana',
    name: 'Sana Mori',
    role: 'Navigator',
    portrait: 'portraits/sana.png',
    bio: 'Charts the Drift from memory since the beacons failed. Works for whoever pays in fuel.',
    trait: 'wayfinder',
    skills: { navigation: 2, diplomacy: 2 },
  },
};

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
