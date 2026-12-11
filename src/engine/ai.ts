/**
 * Enemy intent selection: a faithful port of CONTENT05 docs/content05/reference_ai.py.
 * Pure: it reads a committed round-start snapshot and returns a fresh intent. It never
 * mutates the snapshot and never draws from the game RNG; ties are broken by a stable
 * FNV-1a hash of seed:encounterKey:enemyId:round:candidateIndex.
 */
import type { EnemyDef, IntentDef } from '../content/enemies';
import type { SystemId } from './types';

export interface AiMemory {
  lastHeavyRound: number;
  lastRechargeRound: number;
  lastRepairRound: number;
  voluntaryRepairs: number;
  consecutiveAttacks: number;
}

export const FRESH_MEMORY: AiMemory = {
  lastHeavyRound: -999,
  lastRechargeRound: -999,
  lastRepairRound: -999,
  voluntaryRepairs: 0,
  consecutiveAttacks: 0,
};

export interface AiSnapshot {
  enemy: { hull: number; shield: number; systems: { weapons: number; engines: number; shields: number } };
  player: { shield: number; systems: Record<SystemId, number> };
  round: number;
  patternIndex: number;
  seed: number;
  encounterKey: string;
  memory: AiMemory;
}

/** A chosen move before difficulty is applied (damage is nominal). */
export interface AiChoice {
  intent: Required<Omit<IntentDef, 'hazard'>> & { hazard: IntentDef['hazard'] | null };
  reason: string;
  /** Nominal heavy attack (damage >= 7 or system damage > 1). */
  heavy: boolean;
  /** A voluntary repair chosen while weapons still work (counts against the per-fight budget). */
  voluntary: boolean;
}

export function fnv1a(text: string): number {
  let h = 2166136261;
  for (const b of new TextEncoder().encode(text)) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h >>> 0;
}

function special(kind: 'repair' | 'flee'): AiChoice['intent'] {
  return {
    kind,
    name: kind === 'repair' ? 'Repair weapons' : 'Attempting to flee',
    damage: 0,
    target: null,
    systemDamage: 0,
    amount: kind === 'repair' ? 1 : 0,
    interruptible: true,
    note: kind === 'repair' ? 'Weapons disabled: restore one integrity.' : 'Escapes if its engines still work at resolution.',
    hazard: null,
  };
}

function full(i: IntentDef): AiChoice['intent'] {
  return {
    kind: i.kind,
    name: i.name,
    damage: i.damage ?? 0,
    target: i.target ?? null,
    systemDamage: i.systemDamage ?? 0,
    amount: i.amount ?? 0,
    interruptible: i.interruptible ?? true,
    note: i.note ?? '',
    hazard: i.hazard ?? null,
  };
}

export function isHeavy(i: { damage?: number; systemDamage?: number }): boolean {
  return (i.systemDamage ?? 0) > 1 || (i.damage ?? 0) >= 7;
}

export function chooseIntent(d: EnemyDef, s: AiSnapshot): AiChoice {
  const e = s.enemy;
  const w = e.systems.weapons;
  const sh = e.systems.shields;
  const eng = e.systems.engines;
  const pick = (i: AiChoice['intent'], reason: string, voluntary = false): AiChoice => ({ intent: i, reason, heavy: i.kind === 'attack' && isHeavy(i), voluntary });
  if (e.hull <= 0) throw new Error('Destroyed ship cannot choose an intent');
  if (d.canFlee && e.hull <= d.fleeHullThreshold && eng > 0) return pick(special('flee'), 'Hull threshold reached; engines operational.');
  if (d.ai.mode === 'pattern') {
    const i = d.pattern[s.patternIndex % d.pattern.length];
    return i.kind === 'attack' && w === 0 ? pick(special('repair'), 'Weapons disabled: emergency repair.') : pick(full(i), 'Published repeating pattern.');
  }
  if (w === 0) return pick(special('repair'), 'Weapons disabled: emergency repair.');
  const p = d.ai;
  const r = s.round;
  const mem = s.memory;
  const deficit = Math.max(0, d.shield - e.shield);
  const entries: { score: number; n: number; intent: AiChoice['intent']; why: string; voluntary: boolean }[] = [];
  d.pattern.forEach((i, n) => {
    if (i.kind !== 'attack') return;
    const t = i.target as SystemId;
    const integrity = s.player.systems[t];
    const effective = Math.max(0, (i.damage ?? 0) - s.player.shield);
    const heavy = isHeavy(i) ? 1 : 0;
    let score = 6 + (p.targetWeights[t] ?? 0) + p.pressureWeight * (effective > 0 ? 1 : 0) + Math.min(2, effective) + p.heavyWeight * heavy;
    score += integrity === 1 ? 2 : 0;
    if (integrity === 0) score -= 5;
    if (heavy && mem.lastHeavyRound === r - 1) score -= 5;
    if (mem.consecutiveAttacks >= 2) score -= 5;
    entries.push({ score, n, intent: full(i), why: `Attack score ${score}; target ${t}, integrity ${integrity}, shield snapshot ${s.player.shield}.`, voluntary: false });
  });
  d.pattern.forEach((i, n) => {
    if (i.kind === 'recharge' && sh > 0 && deficit >= 2 && r - mem.lastRechargeRound >= 2) {
      const score = 4 + p.rechargeWeight + Math.min(deficit, i.amount ?? 0) + (e.hull * 2 <= d.hull ? 2 : 0);
      entries.push({ score, n, intent: full(i), why: `Recharge score ${score}; shield deficit ${deficit}.`, voluntary: false });
    }
  });
  if (w < 3 && mem.voluntaryRepairs < 3 && r - mem.lastRepairRound >= 2) {
    const score = 3 + p.repairWeight + (w === 1 ? 3 : 0);
    entries.push({ score, n: d.pattern.length, intent: special('repair'), why: `Repair score ${score}; weapons integrity ${w}.`, voluntary: true });
  }
  if (!entries.length) throw new Error(`${d.id}: no candidate intents`);
  const key = (x: (typeof entries)[number]) => fnv1a(`${s.seed}:${s.encounterKey}:${d.id}:${r}:${x.n}`);
  let best = entries[0];
  for (const x of entries.slice(1)) {
    if (x.score > best.score) best = x;
    else if (x.score === best.score) {
      const kx = key(x);
      const kb = key(best);
      if (kx > kb || (kx === kb && x.n < best.n)) best = x;
    }
  }
  return pick(best.intent, best.why, best.voluntary);
}
