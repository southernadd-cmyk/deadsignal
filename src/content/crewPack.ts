/**
 * CONTENT02 crew roster (DS08): the twelve characters, their initial stats, traits, dialogue
 * and debrief lines, read unchanged from content/dead-signal/crew.content02.json.
 *
 * Trait ids here are CONTENT02's own (`salvage_scrap`, `route_fuel_discount`, ...). The
 * engine maps each to one explicit hook; nothing fires from rendering, previews or reloads.
 */
import c02 from '../../content/dead-signal/crew.content02.json' with { type: 'json' };
import type { SkillId } from '../engine/types';
import { SKILLS } from '../engine/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

export type PackTraitId =
  | 'hazard_detail'
  | 'salvage_scrap'
  | 'prevent_morale_loss'
  | 'treatment_bonus'
  | 'route_fuel_discount'
  | 'repair_part_refund'
  | 'purchase_discount'
  | 'shield_cap'
  | 'shared_morale'
  | 'laser_bonus'
  | 'anomaly_detail'
  | 'rescue_morale';

export const PACK_TRAIT_IDS: readonly PackTraitId[] = [
  'hazard_detail', 'salvage_scrap', 'prevent_morale_loss', 'treatment_bonus', 'route_fuel_discount', 'repair_part_refund',
  'purchase_discount', 'shield_cap', 'shared_morale', 'laser_bonus', 'anomaly_detail', 'rescue_morale',
];

export interface PackTrait {
  id: PackTraitId;
  name: string;
  rule: string;
  limitScope: 'none' | 'sector' | 'encounter' | 'dock' | 'combat';
  stackGroup: string;
}

export type DialogueTrigger = 'joined' | 'lowHull' | 'lowOxygen' | 'highFatigue' | 'allyIncapacitated' | 'combatVictory' | 'levelUp' | 'clueDiscovered';

export interface PackCrew {
  id: string;
  name: string;
  role: string;
  startingCrew: boolean;
  portrait: string;
  recruitEncounterId: string | null;
  skills: Record<SkillId, number>;
  hp: number;
  morale: number;
  preferredStation: string;
  primarySkill: SkillId;
  biography: string;
  motivation: string;
  flaw: string;
  voiceDirection: string;
  trait: PackTrait;
  recommendedPerks: string[];
  dialogue: Partial<Record<DialogueTrigger, string>>;
  questId: string | null;
  debrief: { survivedQuestCompleted: string; survivedQuestIncomplete: string; died: string };
}

function crew(r: Raw): PackCrew {
  const where = `crew ${r.id}`;
  if (!PACK_TRAIT_IDS.includes(r.trait.id)) throw new Error(`${where}: unknown trait ${r.trait.id}`);
  for (const k of Object.keys(r.initial.skills)) if (!SKILLS.includes(k as SkillId)) throw new Error(`${where}: unknown skill ${k}`);
  const dialogue: PackCrew['dialogue'] = {};
  for (const d of r.dialogue ?? []) dialogue[d.trigger as DialogueTrigger] = d.text;
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    startingCrew: !!r.startingCrew,
    portrait: String(r.portraitPath).replace(/^assets\//, ''),
    recruitEncounterId: r.recruitEncounterId ?? null,
    skills: { ...r.initial.skills },
    hp: r.initial.maxHp,
    morale: r.initial.morale,
    preferredStation: r.preferredStation,
    primarySkill: r.primarySkill,
    biography: r.biography,
    motivation: r.motivation,
    flaw: r.flaw,
    voiceDirection: r.voiceDirection,
    trait: { id: r.trait.id, name: r.trait.name, rule: r.trait.rule, limitScope: r.trait.limitScope, stackGroup: r.trait.stackGroup },
    recommendedPerks: r.recommendedPerks ?? [],
    dialogue,
    questId: r.questId ?? null,
    debrief: r.debrief,
  };
}

export const PACK_CREW: Record<string, PackCrew> = Object.fromEntries((c02 as Raw).crew.map((r: Raw) => [r.id, crew(r)]));
export const PACK_CREW_ORDER: string[] = (c02 as Raw).crew.map((r: Raw) => r.id);
