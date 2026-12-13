/**
 * Enemy ships. Definitions come from CONTENT05 (content/dead-signal/enemies.content05.json),
 * mapped to typed definitions and validated when this module loads. The training raider
 * keeps its in-game definition (DS06 incendiary heavy shot) and stays explicit-only.
 */
import pack from '../../content/dead-signal/enemies.content05.json' with { type: 'json' };
import type { Intent, IntentKind, SystemId } from '../engine/types';
import { SYSTEM_IDS } from '../engine/types';

export interface IntentDef {
  kind: IntentKind;
  name: string;
  damage?: number;
  target?: SystemId | null;
  systemDamage?: number;
  amount?: number;
  hazard?: Intent['hazard'];
  interruptible?: boolean;
  note?: string;
}

export interface AdaptivePolicy {
  mode: 'adaptive';
  targetWeights: Partial<Record<SystemId, number>>;
  rechargeWeight: number;
  repairWeight: number;
  pressureWeight: number;
  heavyWeight: number;
}

export type EnemyAi = { mode: 'pattern' } | AdaptivePolicy;

export type Archetype = 'raider' | 'drone' | 'interceptor' | 'salvager' | 'sentinel';

export interface EnemyDef {
  id: string;
  name: string;
  archetype: Archetype;
  sprite: string;
  description: string;
  counterplay: string;
  hull: number;
  shield: number;
  shieldRegen: number;
  systems: { weapons: number; engines: number; shields: number };
  /** Public behaviour: the exact loop for pattern ships, the candidate moves for adaptive ones. */
  pattern: IntentDef[];
  canFlee: boolean;
  fleeHullThreshold: number;
  ai: EnemyAi;
  boss: boolean;
  /** CONTENT05 canonical sector keys (the_drift, the_shattered_relay, the_quiet_beyond). */
  sectorIds: string[];
  randomWeight: number;
  reward: { scrap: [number, number]; fuel: [number, number]; parts: [number, number] };
}

type Raw = (typeof pack)['enemies'][number];

function fromRaw(r: Raw): EnemyDef {
  return {
    id: r.id,
    name: r.name,
    archetype: r.archetype as Archetype,
    sprite: r.sprite,
    description: r.description,
    counterplay: r.counterplay,
    hull: r.hull,
    shield: r.shield,
    shieldRegen: r.shieldRegen,
    systems: { ...r.systems },
    pattern: r.pattern.map((p) => ({ ...p, kind: p.kind as IntentKind, target: (p.target ?? null) as SystemId | null })),
    canFlee: r.canFlee,
    fleeHullThreshold: r.fleeHullThreshold ?? (r.canFlee ? 3 : 0),
    ai: r.ai as EnemyAi,
    boss: !!r.boss,
    sectorIds: [...r.sectorIds],
    randomWeight: r.randomWeight ?? 0,
    reward: r.reward as EnemyDef['reward'],
  };
}

/** The pack's definitions exactly as supplied (used by the AI fixture tests). */
export const PACK_ENEMIES: Record<string, EnemyDef> = Object.fromEntries(pack.enemies.map((r) => [r.id, fromRaw(r)]));

export const ENEMIES: Record<string, EnemyDef> = { ...PACK_ENEMIES };

// The training raider keeps the DS06 incendiary heavy shot (telegraphed; stripped in the tutorial).
ENEMIES.raider = {
  ...PACK_ENEMIES.raider,
  description: 'Aggressive and predictable: fires a light pulse, then an incendiary heavy shot that starts a fire if it hits the hull, then stops to recharge shields. Repeats.',
  pattern: PACK_ENEMIES.raider.pattern.map((p) =>
    p.name === 'Heavy shot' ? { ...p, name: 'Incendiary heavy shot', hazard: 'fire' as const } : p,
  ),
};

/**
 * DS09-1 campaign tuning (owner decision 2026-12-12; docs/BALANCE.md): the sector 2 guardian
 * was a wall for fighting policies on Standard (0% win). Hull 23 → 20 and the precharged
 * discharge 8 → 7. The pack file is unchanged; PACK_ENEMIES keeps the supplied values.
 */
ENEMIES.quarantine_eye = {
  ...PACK_ENEMIES.quarantine_eye,
  hull: 20,
  pattern: PACK_ENEMIES.quarantine_eye.pattern.map((p) => (p.name === 'Isolation discharge' ? { ...p, damage: 7 } : p)),
};

/** Original local patrol, not a canonical SCP vessel. No random spawn or escape. */
ENEMIES.aapa_patrol = {
  ...PACK_ENEMIES.raider,
  id:'aapa_patrol',name:'Local patrol vessel',description:'A patrol vessel contesting the courier crossing.',
  hull:12,shield:3,canFlee:false,fleeHullThreshold:0,boss:false,sectorIds:['aapa_corridor'],randomWeight:0,
  reward:{scrap:[2,2],fuel:[0,0],parts:[0,0]}
};

export const SECTOR_BOSSES: Record<string, string> = pack.sectorBosses;

/** Runtime sector ids mapped to CONTENT05 canonical sector keys. */
export const SECTOR_KEY: Record<string, string> = { drift: 'the_drift' };

/** Validate every definition. Returns a list of problems (empty when valid). */
export function validateEnemies(defs: Record<string, EnemyDef> = ENEMIES): string[] {
  const out: string[] = [];
  for (const [id, d] of Object.entries(defs)) {
    if (d.id !== id) out.push(`${id}: id mismatch`);
    if (d.hull < 1) out.push(`${id}: hull must be positive`);
    if (!d.pattern.length) out.push(`${id}: empty pattern`);
    for (const p of d.pattern) {
      if (!['attack', 'recharge', 'repair', 'flee'].includes(p.kind)) out.push(`${id}: bad intent kind ${p.kind}`);
      if (p.kind === 'attack' && (!p.target || !SYSTEM_IDS.includes(p.target))) out.push(`${id}: attack "${p.name}" has bad target`);
      if (p.kind === 'attack' && !(p.damage && p.damage > 0)) out.push(`${id}: attack "${p.name}" has no damage`);
    }
    if (d.ai.mode === 'adaptive' && !d.pattern.some((p) => p.kind === 'attack')) out.push(`${id}: adaptive ship has no attack`);
    for (const k of ['scrap', 'fuel', 'parts'] as const) if (d.reward[k][0] > d.reward[k][1]) out.push(`${id}: reward ${k} range reversed`);
  }
  return out;
}

const problems = validateEnemies();
if (problems.length) throw new Error(`Enemy content invalid: ${problems.join('; ')}`);

export function toIntent(d: IntentDef): Intent {
  return {
    kind: d.kind,
    name: d.name,
    damage: d.damage ?? 0,
    target: d.target ?? null,
    systemDamage: d.systemDamage ?? (d.kind === 'attack' ? 1 : 0),
    amount: d.amount ?? 0,
    hazard: d.hazard ?? null,
    interruptible: d.interruptible ?? true,
    note: d.note ?? '',
  };
}
