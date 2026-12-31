import { roundVoice } from '../content/battleVoices';
/**
 * Order-based tactical combat (plan section 6). Each round: the enemy's intent is
 * telegraphed; the player queues up to 2 command points of orders; Commit resolves
 * player orders in sequence, then the enemy intent (if it survives and was not
 * interrupted), then oxygen/crew effects, then shield regeneration.
 */
import { poweredUpgrade, upgradeOf } from './upgrades';
import { activeGear, fightFlag, fightFlagUsed, harnessBonus, satchelBonus, sectorFlag, sectorFlagUsed, stationGear } from './gear';
import { ENEMIES, toIntent } from '../content/enemies';
import { type AiSnapshot, FRESH_MEMORY, chooseIntent, isHeavy } from './ai';
import { SECTORS } from '../content/sectors';
import {
  addHazard,
  atStation,
  changeIntegrity,
  changeMorale,
  clearHazard,
  hasHazard,
  hazardLabel,
  tickHazards,
  checkDefeat,
  conscious,
  crewById,
  damageCrew,
  enforcePower,
  freePower,
  grantXp,
  healCrew,
  isPowered,
  killCrew,
  log,
  maxPowerFor,
  shieldCap,
  skillBonusActive,
  traitActive,
  SYSTEM_MAX_INTEGRITY,
  systemWorking,
} from './core';
import { pairKey } from '../content/stories';
import { Rng } from './rng';
import { CONSUMABLES, ITEMS, MODULES, WEAPONS } from '../content/equipment';
import { applyConsumable } from './consumables';
import { baseWeaponDamage, installedModule, installedWeapon, moduleProblem, orderWeaponId, shotAgainst } from './equipment';
import { retreatFuelCost, travelAlong } from './travel';
export { retreatFuelCost };
import {
  type CombatState,
  type CombatVisualCue,
  type CombatVisualSnapshot,
  type Difficulty,
  type FireTarget,
  type GameEvent,
  type GameState,
  type HazardKind,
  type Intent,
  type Order,
  type PoweredSystem,
  type StationId,
  type SystemId,
  SYSTEM_NAMES,
} from './types';

export const CP_PER_ROUND = 2;
const BRACE = 3;
const MARK_BONUS = 2;

export function orderCost(o: Order): number {
  if (o.kind === 'fire') return WEAPONS[orderWeaponId(o)]?.effect.params.cp ?? 1;
  if (o.kind === 'module') return MODULES[o.module]?.effect.params.cp ?? 1;
  if (o.kind === 'item') return Math.max(1, CONSUMABLES[o.item]?.effect.params.cp ?? 1);
  return o.kind === 'retreat' ? 2 : 1;
}

export function cpUsed(c: CombatState): number {
  return c.queued.reduce((n, o) => n + orderCost(o), 0);
}

export function enemyDamage(s: GameState, base: number): number {
  if (base <= 0) return 0;
  if ((s.difficulty === 'story' || s.difficulty === 'relaxed')) return Math.max(1, base - 1);
  if (s.difficulty === 'hard') return base + 1;
  return base;
}

/**
 * Piercing shots: which guardians' heavy attacks go through shields on each difficulty, and
 * the most damage shields still stop. Tuned on Standard with campaign runs; Hard uses the same shot (docs/DECISIONS.md).
 */
const PIERCING: Record<Difficulty, { guardians: string[]; shieldStops: number } | null> = {
  relaxed: null,
  story: null,
  standard: { guardians: ['quarantine_eye'], shieldStops: 1 },
  hard: { guardians: ['quarantine_eye'], shieldStops: 1 },
};

/** The most damage shields stop from this move if it is a piercing shot, else undefined. */
export function piercingShieldStops(s: GameState, enemyId: string, move: { kind: string; damage?: number; systemDamage?: number }): number | undefined {
  const rule = PIERCING[s.difficulty];
  return rule && move.kind === 'attack' && isHeavy(move) && rule.guardians.includes(enemyId) ? rule.shieldStops : undefined;
}

/** Round-start snapshot for the tactical AI: committed state only, never queued orders. */
export function aiSnapshot(s: GameState, c: CombatState, round: number, patternIndex: number): AiSnapshot {
  return {
    enemy: { hull: c.enemy.hull, shield: c.enemy.shield, systems: { ...c.enemy.systems } },
    player: { shield: s.ship.shield, systems: Object.fromEntries(Object.entries(s.ship.systems).map(([k, v]) => [k, v.integrity])) as AiSnapshot['player']['systems'] },
    round,
    patternIndex,
    seed: s.seed,
    encounterKey: c.encounterKey,
    memory: { ...c.ai },
  };
}

/**
 * The intent an enemy shows for a round, chosen by the CONTENT05 tactical AI from the
 * committed state. Difficulty is applied once, after selection.
 */
export function intentFor(s: GameState, c: CombatState, round = c.round, patternIndex = c.patternIndex): Intent {
  const def = ENEMIES[c.enemy.defId];
  const choice = chooseIntent(def, aiSnapshot(s, c, round, patternIndex));
  const it: Intent = { ...toIntent(choice.intent), heavy: choice.heavy, voluntary: choice.voluntary, reason: choice.reason };
  const stops = piercingShieldStops(s, def.id, choice.intent);
  if (stops !== undefined) it.shieldStops = stops;
  it.damage = enemyDamage(s, it.damage);
  if (it.kind === 'flee') it.note = `Hull at or below ${def.fleeHullThreshold}. It escapes at the end of this round unless destroyed or its engines are knocked out.`;
  if (it.kind === 'repair' && c.enemy.systems.weapons <= 0) it.note = 'Its weapons are destroyed, so it is repairing them (+1 integrity) instead of attacking.';
  // The tutorial teaches the basic fight first; fires are introduced in a real expedition.
  if (s.tutorial) it.hazard = null;
  return it;
}

export function isAdaptive(defId: string): boolean {
  return ENEMIES[defId].ai.mode === 'adaptive';
}

export function describeIntent(it: Intent): string {
  switch (it.kind) {
    case 'attack':
      return `${it.name}: ${it.damage} damage at your ${SYSTEM_NAMES[it.target ?? 'bridge']}. On a hull hit, ${SYSTEM_NAMES[it.target ?? 'bridge']} loses ${it.systemDamage} integrity and its crew takes 1 damage${it.hazard ? `, and it starts a ${it.hazard === 'fire' ? 'fire' : 'hull breach'} there` : ''}. ${it.shieldStops === undefined ? 'Brace, evade or shields reduce it.' : `Pierces shields: they stop only ${it.shieldStops}. Brace and evade both reduce it.`}`;
    case 'recharge':
      return `${it.name}: +${it.amount} enemy shield. No attack this round.`;
    case 'repair':
      return `${it.name}: +${it.amount || 1} enemy weapons integrity. No attack this round. ${it.note}`;
    case 'flee':
      return `${it.name}. ${it.note}`;
  }
}

export function startCombat(s: GameState, events: GameEvent[], enemyId: string, rng: Rng): void {
  const def = ENEMIES[enemyId];
  const c: CombatState = {
    enemy: {
      defId: def.id,
      name: def.name,
      hull: def.hull,
      hullMax: def.hull,
      shield: def.shield,
      shieldMax: def.shield,
      systems: { ...def.systems },
    },
    round: 1,
    patternIndex: 0,
    intent: null as unknown as Intent,
    revealedThrough: 1,
    queued: [],
    markExpiresRound: 0,
    weaponReadyRound: 0,
    markBonus: MARK_BONUS,
    moduleUses: 0,
    moduleReadyRound: 0,
    upgradeUsed: [],
    patchUsed: false,
    encounterKey: `${s.runId}:${s.sectorId}:${s.nodeId}:${s.encounter?.id ?? 'combat'}`,
    ai: { ...FRESH_MEMORY },
    rewards: {
      scrap: rng.int(def.reward.scrap[0], def.reward.scrap[1]),
      fuel: rng.int(def.reward.fuel[0], def.reward.fuel[1]),
      parts: rng.int(def.reward.parts[0], def.reward.parts[1]),
    },
    lastReport: [],
    contributions: [],
  };
  s.combat = c;
  c.intent = intentFor(s, c, 1, 0);
  s.phase = 'combat';
  for (const cr of s.crew) cr.usedThisEncounter = [];
  log(s, events, `Combat with ${def.name}. Enemy intent: ${describeIntent(c.intent)}`, 'warn');
  events.push({ kind: 'sfx', text: '', sfx: 'alarm' });
}

/** Future intents the player can see (current round plus any revealed by Tactical scan). */
export function visibleIntents(s: GameState): { round: number; intent: Intent }[] {
  const c = s.combat;
  if (!c) return [];
  const out = [{ round: c.round, intent: c.intent }];
  for (let r = c.round + 1; r <= c.revealedThrough; r++) {
    out.push({ round: r, intent: intentFor(s, c, r, c.patternIndex + (r - c.round)) });
  }
  return out;
}

// ---------------------------------------------------------------- orders

interface RoundCtx {
  fired: boolean;
  /** A 2-CP weapon shot was ordered: Brace cannot be added. */
  heavyShot: boolean;
  /** An ion weapon hit the hull: the enemy's interruptible attack is cancelled this round. */
  ionLock: boolean;
  /** A utility module order is queued (one per round). */
  moduleUsed: boolean;
  /** A consumable order is queued (one per round). */
  itemUsed: boolean;
  /** Incoming attack reduction from a module (replaces Brace). */
  reduce: number;
  braced: boolean;
  evading: boolean;
  scanned: boolean;
  usedCrew: Set<string>;
  retreatTo: string | null;
}

function newCtx(): RoundCtx {
  return { fired: false, heavyShot: false, ionLock: false, moduleUsed: false, itemUsed: false, reduce: 0, braced: false, evading: false, scanned: false, usedCrew: new Set(), retreatTo: null };
}

/**
 * Damage of the installed weapon this round: base damage at the current weapons power,
 * plus the unchanged gunner, Steady Aim and scan-mark bonuses. With the Pulse Laser and
 * no equipment this is exactly the original laser damage (3 / 5).
 */
export function weaponDamage(s: GameState, consume = false): { dmg: number; parts: string[] } {
  const w = s.ship.systems.weapons;
  const parts: string[] = [];
  let dmg = baseWeaponDamage(installedWeapon(s), w.power);
  parts.push(`${dmg} at weapons power ${w.power}`);
  if (dmg <= 0) return { dmg: 0, parts };
  const gunner = atStation(s, 'weapons');
  if (gunner && skillBonusActive(gunner, 'gunnery')) {
    dmg += 1;
    parts.push(`+1 gunner ${gunner.name}`);
  }
  // Steady Aim and Dax's Covering Fire share the laser stack group: at most +1 per combat (CONTENT02).
  if (gunner && gunner.perks.includes('steady_aim') && !gunner.usedThisEncounter.includes('steady_aim')) {
    dmg += 1;
    parts.push('+1 Steady Aim');
    if (consume) gunner.usedThisEncounter.push('steady_aim');
  } else if (gunner && gunner.trait === 'covering_fire' && traitActive(gunner) && installedWeapon(s).id === 'pulse_laser' && !gunner.usedThisEncounter.includes('covering_fire') && !gunner.usedThisEncounter.includes('steady_aim')) {
    dmg += 1;
    parts.push(`+1 Covering Fire (${gunner.name})`);
    if (consume) gunner.usedThisEncounter.push('covering_fire');
  }
  const c = s.combat;
  const sight = stationGear(s, 'first_attack_bonus', 'weapons');
  if (c && sight && !installedWeapon(s).effect.params.ion && !fightFlagUsed(s, sight.gear, sight.crew)) {
    dmg += sight.gear.effect.params.amount;
    parts.push(`+${sight.gear.effect.params.amount} ${sight.gear.name}`);
    if (consume) c.upgradeUsed.push(fightFlag(sight.gear, sight.crew));
  }
  if (c && c.markExpiresRound >= c.round) {
    const bonus = c.markBonus ?? MARK_BONUS;
    dmg += bonus;
    parts.push(`+${bonus} mark`);
    if (consume) c.markExpiresRound = 0;
  }
  return { dmg, parts };
}

/** Kept for callers from before DS07b. */
export const laserDamage = weaponDamage;

/** Why the installed weapon cannot fire now, ignoring the rest of the queue. */
export function weaponProblem(s: GameState): string | null {
  const c = s.combat;
  const w = installedWeapon(s);
  const p = w.effect.params;
  const sys = s.ship.systems.weapons;
  if (sys.integrity <= 0) return 'Weapons are destroyed. Repair them first.';
  if (sys.power <= 0) return 'Weapons have no power. Divert power to Weapons first.';
  if (sys.power < p.power) return `${w.name} needs weapons power ${p.power} (now ${sys.power}).`;
  if (c && c.weaponReadyRound > c.round) return `${w.name} is cooling down: ready in round ${c.weaponReadyRound}.`;
  if (s.inventory.parts < p.parts) return `${w.name} needs ${p.parts} spare part per shot (you have ${s.inventory.parts}).`;
  return null;
}

/**
 * Evasion reduction: 2, or 3 at engine power 2, plus the larger of Vector Nozzles (engine
 * power 2) and a Pilot Harness on the conscious pilot. Equipment adds at most 1.
 */
export function evadeReduction(s: GameState): number {
  return (s.ship.systems.engines.power >= 2 ? 3 : 2) + Math.max(poweredUpgrade(s, 'evade_bonus', 'engines'), harnessBonus(s));
}

function repairAmount(s: GameState, crewId: string): number {
  const cr = crewById(s, crewId);
  return 1 + (cr && skillBonusActive(cr, 'engineering') ? 1 : 0);
}

export function treatAmount(s: GameState, byId: string): number {
  const by = crewById(s, byId);
  if (!by) return 0;
  let n = 3;
  if (skillBonusActive(by, 'medicine')) n += 1;
  // Field Medic and Elias's Triage share the healing stack group: at most +1 (CONTENT02).
  if (by.perks.includes('field_medic') || (by.trait === 'steady_hands' && traitActive(by))) n += 1;
  n += Math.max(poweredUpgrade(s, 'treat_bonus', 'medbay'), satchelBonus(s, byId));
  return n;
}

/** Apply one order to a (draft) state. Returns an error string if it cannot be done. */
function applyOrder(s: GameState, o: Order, ctx: RoundCtx, events: GameEvent[]): string | null {
  const c = s.combat!;
  const sys = s.ship.systems;
  switch (o.kind) {
    case 'fire': {
      const w = installedWeapon(s);
      const p = w.effect.params;
      if (orderWeaponId(o) !== w.id) return `That order is for ${WEAPONS[orderWeaponId(o)]?.name ?? 'another weapon'}, but ${w.name} is installed.`;
      if (ctx.fired) return `${w.name} can fire only once per round.`;
      const wp = weaponProblem(s);
      if (wp) return wp;
      if (o.target !== 'hull' && !(o.target in c.enemy.systems)) return 'Unknown target.';
      if (o.target !== 'hull' && p.systemDamage <= 0) return `${w.name} cannot damage systems: target the hull.`;
      if (p.cp >= 2 && ctx.braced) return `${w.name} takes the whole crew: it cannot be combined with Brace.`;
      ctx.fired = true;
      if (p.cp >= 2) ctx.heavyShot = true;
      const { dmg, parts } = weaponDamage(s, true);
      const e = c.enemy;
      const shot = shotAgainst(dmg, e.shield, w);
      e.shield -= shot.drained + shot.absorbed;
      const hullDmg = shot.hullDamage;
      if (p.parts) s.inventory.parts -= p.parts;
      if (p.cooldown) c.weaponReadyRound = c.round + 1 + p.cooldown;
      let text = `${w.name} fires for ${dmg} (${parts.join(', ')}) at the enemy ${o.target === 'hull' ? 'hull' : o.target}. `;
      if (shot.drained) text += `It drains ${shot.drained} shield. `;
      if (shot.bypass) text += `${shot.bypass} pierces the shield. `;
      text += shot.absorbed ? `Enemy shield absorbs ${shot.absorbed}. ` : '';
      if (hullDmg > 0) {
        e.hull = Math.max(0, e.hull - hullDmg);
        text += `Hull takes ${hullDmg} (hull ${e.hull}/${e.hullMax}).`;
        if (o.target !== 'hull' && p.systemDamage > 0) {
          const t = o.target as Exclude<FireTarget, 'hull'>;
          const before = e.systems[t];
          e.systems[t] = Math.max(0, before - p.systemDamage);
          text += ` Enemy ${t} integrity ${before} → ${e.systems[t]}${e.systems[t] === 0 ? ' (destroyed)' : ''}.`;
          if (t === 'shields' && e.systems.shields === 0) e.shield = 0;
        }
        if (p.ion) {
          ctx.ionLock = true;
          text += ' Ion charge: an interruptible enemy attack this round is cancelled.';
        }
      } else text += 'No hull damage.';
      if (p.parts) text += ` Used ${p.parts} spare part.`;
      if (p.cooldown) text += ` Ready again in round ${c.weaponReadyRound}.`;
      log(s, events, text, hullDmg > 0 ? 'good' : 'info');
      events.push({ kind: 'sfx', text: '', sfx: 'hit' });
      const g = atStation(s, 'weapons');
      if (g && !c.contributions.includes(g.id)) c.contributions.push(g.id);
      return null;
    }
    case 'brace':
      if (ctx.braced) return 'Brace is already ordered this round.';
      if (ctx.heavyShot) return 'The crew is busy with a 2 CP weapon shot: Brace cannot be added.';
      if (ctx.reduce) return 'A defensive module is already ordered: it replaces Brace.';
      ctx.braced = true;
      log(s, events, `All hands brace: the next incoming attack is reduced by ${BRACE}.`);
      return null;
    case 'evade': {
      if (ctx.evading) return 'Evasive manoeuvre is already ordered this round.';
      if (!systemWorking(s, 'engines')) return 'Engines must be working and powered to evade.';
      const pilot = atStation(s, 'bridge');
      if (!pilot) return 'A conscious pilot must be assigned to the Bridge to evade.';
      if (sys.bridge.integrity <= 0) return 'The bridge is destroyed.';
      ctx.evading = true;
      log(s, events, `${pilot.name} throws the Wayfarer into an evasive roll (incoming damage −${evadeReduction(s)}).`);
      if (!c.contributions.includes(pilot.id)) c.contributions.push(pilot.id);
      return null;
    }
    case 'scan':
      if (ctx.scanned) return 'Tactical scan is already ordered this round.';
      if (sys.bridge.integrity <= 0) return 'The bridge is destroyed: no sensors.';
      ctx.scanned = true;
      c.revealedThrough = Math.max(c.revealedThrough, c.round + 2);
      c.markExpiresRound = c.round + 1;
      c.markBonus = MARK_BONUS;
      log(s, events, `Tactical scan: the next two enemy intents are revealed, and the enemy is marked (+${MARK_BONUS} damage on your next shot before the end of next round).`);
      return null;
    case 'divert': {
      if (o.amount < 1 || o.amount > 2) return 'You can move 1 or 2 power at a time.';
      if (o.from === o.to) return 'Choose two different systems.';
      const avail = o.from === 'reserve' ? freePower(s) : sys[o.from].power;
      if (avail < o.amount) return o.from === 'reserve' ? 'Not enough free reactor power.' : `${SYSTEM_NAMES[o.from]} has only ${avail} power.`;
      if (o.to !== 'reserve') {
        const room = maxPowerFor(s, o.to) - sys[o.to].power;
        if (sys[o.to].integrity <= 0) return `${SYSTEM_NAMES[o.to]} is destroyed and cannot take power.`;
        if (room < o.amount) return `${SYSTEM_NAMES[o.to]} can take only ${room} more power.`;
      }
      if (o.from !== 'reserve') sys[o.from].power -= o.amount;
      if (o.to !== 'reserve') sys[o.to].power += o.amount;
      const fromN = o.from === 'reserve' ? 'reactor reserve' : SYSTEM_NAMES[o.from];
      const toN = o.to === 'reserve' ? 'reactor reserve' : SYSTEM_NAMES[o.to];
      log(s, events, `Diverted ${o.amount} power from ${fromN} to ${toN}.`);
      return null;
    }
    case 'repair': {
      const cr = crewById(s, o.crewId);
      if (!cr || cr.status !== 'ok') return 'That crew member cannot work right now.';
      if (ctx.usedCrew.has(cr.id)) return `${cr.name} already has an order this round.`;
      const target = sys[o.system];
      if (target.integrity >= SYSTEM_MAX_INTEGRITY) return `${SYSTEM_NAMES[o.system]} is not damaged.`;
      const free = cr.perks.includes('efficient_repairs') && !cr.usedThisEncounter.includes('efficient_repairs');
      const emergency = o.system === 'reactor' && target.integrity === 0;
      let amount: number;
      if (free) {
        cr.usedThisEncounter.push('efficient_repairs');
        amount = repairAmount(s, cr.id);
        log(s, events, `${cr.name} repairs ${SYSTEM_NAMES[o.system]} with no part used (Efficient Repairs).`);
      } else if (s.inventory.parts > 0) {
        s.inventory.parts -= 1;
        amount = repairAmount(s, cr.id);
        log(s, events, `${cr.name} spends 1 spare part repairing ${SYSTEM_NAMES[o.system]}.`);
        // Tomas's Reclaimer: refund the part on his first paid repair per encounter. Shares the
        // repair stack group with Efficient Repairs, so a free repair never refunds (CONTENT02).
        if (cr.trait === 'reclaimer' && traitActive(cr) && !cr.usedThisEncounter.includes('reclaimer') && !cr.usedThisEncounter.includes('efficient_repairs')) {
          cr.usedThisEncounter.push('reclaimer');
          s.inventory.parts += 1;
          log(s, events, `Reclaimer: ${cr.name} recovers the part (first paid repair this encounter).`, 'good');
        }
        const kit = activeGear(s, cr, 'first_repair_bonus');
        // Only when the extra point would actually be restored (integrity is capped at 3).
        if (kit && !fightFlagUsed(s, kit, cr) && target.integrity + amount < SYSTEM_MAX_INTEGRITY) {
          amount += kit.effect.params.amount;
          c.upgradeUsed.push(fightFlag(kit, cr));
          log(s, events, `${kit.name}: +${kit.effect.params.amount} integrity (first paid repair this fight).`);
        }
      } else if (!c.patchUsed) {
        c.patchUsed = true;
        amount = 1;
        log(s, events, `${cr.name} patches ${SYSTEM_NAMES[o.system]} without parts (once per encounter).`);
      } else if (emergency || s.difficulty==='relaxed') {
        amount = 1;
        log(s, events, `${cr.name} makes an emergency ${SYSTEM_NAMES[o.system]} repair.`);
      } else return 'No spare parts left and the one patch this encounter is used.';
      ctx.usedCrew.add(cr.id);
      changeIntegrity(s, events, o.system, amount);
      if (cr.role === 'Engineer' && !c.contributions.includes(cr.id)) c.contributions.push(cr.id);
      events.push({ kind: 'sfx', text: '', sfx: 'success' });
      return null;
    }
    case 'control': {
      const cr = crewById(s, o.crewId);
      if (!cr || cr.status !== 'ok') return 'That crew member cannot work right now.';
      if (ctx.usedCrew.has(cr.id)) return `${cr.name} already has an order this round.`;
      if (!hasHazard(s, o.system, o.hazard)) return `There is no ${hazardLabel(o.system, o.hazard).toLowerCase()}.`;
      ctx.usedCrew.add(cr.id);
      clearHazard(s, events, o.system, o.hazard, cr.name);
      if (cr.role === 'Engineer' && !c.contributions.includes(cr.id)) c.contributions.push(cr.id);
      return null;
    }
    case 'treat': {
      if (!systemWorking(s, 'medbay')) return 'The medbay needs integrity and 1 power to treat crew in combat.';
      const by = crewById(s, o.byId);
      const pt = crewById(s, o.patientId);
      if (!by || by.status !== 'ok') return 'The medic must be conscious.';
      if (!pt || pt.status === 'dead') return 'That crew member cannot be treated.';
      if (pt.hp >= pt.hpMax) return `${pt.name} is not hurt.`;
      if (ctx.usedCrew.has(by.id)) return `${by.name} already has an order this round.`;
      ctx.usedCrew.add(by.id);
      log(s, events, `${by.name} treats ${pt.name}.`);
      healCrew(s, events, pt, treatAmount(s, by.id));
      if (!c.contributions.includes(by.id)) c.contributions.push(by.id);
      return null;
    }
    case 'module':
      return applyModule(s, o, ctx, events);
    case 'item': {
      if (ctx.itemUsed) return 'Only one item can be used per round.';
      const op = crewById(s, o.crewId);
      if (!op || op.status !== 'ok') return 'The crew member using the item must be conscious.';
      if (ctx.usedCrew.has(op.id)) return `${op.name} already has an order this round.`;
      const err = applyConsumable(s, events, o.item, { targetId: o.targetId, system: o.system }, 'combat', op.name);
      if (err) return err;
      ctx.itemUsed = true;
      ctx.usedCrew.add(op.id);
      return null;
    }
    case 'retreat': {
      const err = retreatProblem(s, o.to);
      if (err) return err;
      if (ctx.retreatTo) return 'Retreat is already ordered.';
      ctx.retreatTo = o.to;
      log(s, events, `Retreat plotted toward ${SECTORS[s.sectorId].nodes[o.to].name}. You escape at the end of the round if the ship survives the enemy's action.`);
      return null;
    }
  }
}

/**
 * A utility module order (DS07b-2). Every check runs here, so the menu, the preview and the
 * commit share one set of rules. Uses, cooldown and parts are spent only on the real commit
 * (on the preview's copy otherwise). Drone work gives no crew bonuses or XP.
 */
function applyModule(s: GameState, o: Order & { kind: 'module' }, ctx: RoundCtx, events: GameEvent[]): string | null {
  const c = s.combat!;
  const sys = s.ship.systems;
  const m = installedModule(s);
  if (!m || m.id !== o.module) return `That order is for ${ITEMS[o.module]?.name ?? 'another module'}, which is not installed.`;
  if (ctx.moduleUsed) return `${m.name} can be used only once per round.`;
  const mp = moduleProblem(s);
  if (mp) return mp;
  const p = m.effect.params;
  let text = '';
  switch (m.effect.kind) {
    case 'repair_integrity': {
      if (!o.system) return 'Choose a room to repair.';
      const target = sys[o.system];
      if (o.system === 'reactor' && target.integrity <= 0) return `${m.name} cannot repair a destroyed reactor. A crew emergency repair still can.`;
      if (target.integrity >= SYSTEM_MAX_INTEGRITY) return `${SYSTEM_NAMES[o.system]} is not damaged.`;
      changeIntegrity(s, events, o.system, p.amount);
      text = `${m.name} repairs ${SYSTEM_NAMES[o.system]}.`;
      break;
    }
    case 'shield_restore': {
      if (!systemWorking(s, 'shields')) return 'Shields must be working and powered.';
      const cap = shieldCap(s);
      if (s.ship.shield >= cap) return `Shields are already full (${s.ship.shield}/${cap}).`;
      const before = s.ship.shield;
      s.ship.shield = Math.min(cap, s.ship.shield + p.amount);
      text = `${m.name} restores shields ${before} → ${s.ship.shield}.`;
      break;
    }
    case 'incoming_reduce':
      if (ctx.braced) return `${m.name} replaces Brace: undo Brace first.`;
      if (ctx.reduce) return 'A defensive module is already ordered.';
      ctx.reduce = p.amount;
      text = `${m.name} is ready: the enemy's attack this round is reduced by ${p.amount}.`;
      break;
    case 'scan_extended':
      c.revealedThrough = Math.max(c.revealedThrough, c.round + p.amount);
      text = `${m.name}: the next ${p.amount} enemy intents are revealed.`;
      break;
    case 'oxygen_restore': {
      if (s.ship.oxygen >= s.ship.oxygenMax) return `Oxygen is already full (${s.ship.oxygen}/${s.ship.oxygenMax}).`;
      const before = s.ship.oxygen;
      s.ship.oxygen = Math.min(s.ship.oxygenMax, s.ship.oxygen + p.amount);
      text = `${m.name} restores oxygen ${before} → ${s.ship.oxygen}.`;
      break;
    }
    case 'heal': {
      const pt = o.crewId ? crewById(s, o.crewId) : undefined;
      if (!pt || pt.status === 'dead') return 'Choose a living crew member.';
      if (pt.hp >= pt.hpMax) return `${pt.name} is not hurt.`;
      log(s, events, `${m.name} treats ${pt.name}.`);
      healCrew(s, events, pt, p.amount);
      break;
    }
    case 'mark':
      c.markExpiresRound = c.round + 1;
      c.markBonus = p.amount;
      text = `${m.name} marks the enemy: +${p.amount} damage on your next shot before the end of next round. This replaces any earlier mark.`;
      break;
    case 'clear_fire':
    case 'clear_breach': {
      const hz = m.effect.kind === 'clear_fire' ? 'fire' : 'breach';
      if (!o.system) return `Choose a room with a ${hz}.`;
      if (!hasHazard(s, o.system, hz)) return `There is no ${hazardLabel(o.system, hz).toLowerCase()}.`;
      clearHazard(s, events, o.system, hz, m.name);
      break;
    }
    case 'divert_extended': {
      const { from, to, amount = 0 } = o;
      if (!from || !to) return 'Choose where power comes from and goes to.';
      if (from === to) return 'Choose two different systems.';
      if (amount < 1 || amount > p.amount) return `${m.name} moves 1 to ${p.amount} power.`;
      const avail = from === 'reserve' ? freePower(s) : sys[from].power;
      if (avail < amount) return from === 'reserve' ? 'Not enough free reactor power.' : `${SYSTEM_NAMES[from]} has only ${avail} power.`;
      if (to !== 'reserve') {
        if (sys[to].integrity <= 0) return `${SYSTEM_NAMES[to]} is destroyed and cannot take power.`;
        const room = maxPowerFor(s, to) - sys[to].power;
        if (room < amount) return `${SYSTEM_NAMES[to]} can take only ${room} more power.`;
      }
      if (from !== 'reserve') sys[from].power -= amount;
      if (to !== 'reserve') sys[to].power += amount;
      text = `${m.name} moves ${amount} power from ${from === 'reserve' ? 'reactor reserve' : SYSTEM_NAMES[from]} to ${to === 'reserve' ? 'reactor reserve' : SYSTEM_NAMES[to]}.`;
      break;
    }
  }
  ctx.moduleUsed = true;
  c.moduleUses += 1;
  if (p.cooldown) c.moduleReadyRound = c.round + 1 + p.cooldown;
  if (p.parts) s.inventory.parts -= p.parts;
  const left = p.usesPerCombat - c.moduleUses;
  text += `${text ? ' ' : `${m.name} used. `}${left} use${left === 1 ? '' : 's'} left this fight.${p.parts ? ` Used ${p.parts} spare part.` : ''}`;
  log(s, events, text.trim(), 'good');
  return null;
}

export function retreatProblem(s: GameState, to: string): string | null {
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  const edge = node.edges.find((e) => e.to === to);
  if (!edge) return 'No escape route that way.';
  if (s.ship.systems.bridge.integrity <= 0) return 'The bridge is destroyed: you cannot plot a jump.';
  if (!systemWorking(s, 'engines')) return 'Engines must be working and powered to retreat.';
  const fuel = retreatFuelCost(s, edge);
  if (s.inventory.fuel < fuel) return `Retreating that way needs ${fuel} fuel.`;
  return null;
}


/** Validate that `order` can be appended to the current queue (simulated on a copy). */
export function canQueue(s: GameState, order: Order): string | null {
  const c = s.combat;
  if (!c || s.phase !== 'combat') return 'Not in combat.';
  if (cpUsed(c) + orderCost(order) > CP_PER_ROUND) return `Not enough command points (${CP_PER_ROUND - cpUsed(c)} left, needs ${orderCost(order)}).`;
  return validateSequence(s, [...c.queued, order]);
}

export function validateSequence(s: GameState, orders: Order[]): string | null {
  const draft: GameState = structuredClone(s);
  const ctx = newCtx();
  for (const o of orders) {
    const err = applyOrder(draft, o, ctx, []);
    if (err) return err;
  }
  return null;
}


/** Game-state snapshots made at the exact resolution site, not inferred from prose.
 * A visual snapshot is never written to the expedition save.
 */
export function combatVisualSnapshot(s: GameState, status: Partial<Record<'player' | 'enemy', 'destroyed' | 'retreated'>> = {}): CombatVisualSnapshot | null {
  const c = s.combat;
  if (!c) return null;
  return {
    player: { hull: s.ship.hull, hullMax: s.ship.hullMax, shield: s.ship.shield, shieldMax: shieldCap(s), status: status.player ?? 'active' },
    enemy: { hull: c.enemy.hull, hullMax: c.enemy.hullMax, shield: c.enemy.shield, shieldMax: c.enemy.shieldMax, status: status.enemy ?? 'active' },
  };
}
function visual(s: GameState, events: GameEvent[], kind: CombatVisualCue['kind'], actor: CombatVisualCue['actor'], text: string,
  opts: {
    weapon?: CombatVisualCue['weapon'];
    weaponId?: string;
    targetSystem?: CombatVisualCue['targetSystem'];
    systemDisabled?: boolean;
    outcome?: CombatVisualCue['outcome'];
    status?: Partial<Record<'player' | 'enemy', 'destroyed' | 'retreated'>>;
  } = {}): void {
  const after = combatVisualSnapshot(s, opts.status);
  if (!after) return;
  const { weapon, weaponId, outcome, targetSystem, systemDisabled } = opts;
  events.push({ kind: 'visual', text: '', visual: {
    kind, actor, text, after,
    ...(weapon ? { weapon } : {}), ...(weaponId ? { weaponId } : {}),
    ...(targetSystem ? { targetSystem } : {}), ...(systemDisabled ? { systemDisabled } : {}),
    ...(outcome ? { outcome } : {}),
  } });
}
function visualWeapon(id: string): NonNullable<CombatVisualCue['weapon']> {
  if (id === 'pulse_laser') return 'pulse';
  if (id === 'ion_disruptor') return 'ion';
  if (id === 'heavy_torpedo') return 'torpedo';
  if (['piercing_rail', 'salvage_cannon', 'burst_driver', 'cold_spike'].includes(id)) return 'rail';
  if (['needle_laser', 'scatter_laser', 'arc_cutter', 'phase_lance', 'breaker_beam'].includes(id)) return 'laser';
  // Unknown future equipment gets a neutral effect, never an invented weapon name.
  return 'energy';
}

// ---------------------------------------------------------------- round resolution

/**
 * Resolve the round. Deterministic given the state (no random draws in combat rounds),
 * so the same function is used for the "projected result" preview on a copy.
 */
export function commitRound(s: GameState, events: GameEvent[], rng: Rng): string | null {
  const c = s.combat;
  if (!c || s.phase !== 'combat') return 'Not in combat.';
  const err = validateSequence(s, c.queued);
  if (err) return `Your plan is no longer valid: ${err} Undo or change orders.`;
  // The round report is taken from this round's events, not from the capped log (DSQA05).
  const hullBeforeRound = s.ship.hull;
  const standing = s.crew.filter(cr => cr.status === 'ok').map(cr => cr.id);
  const startLog = events.length;
  log(s, events, `— Round ${c.round} —`);
  const downAtStart = new Set(s.crew.filter((x) => x.status === 'down').map((x) => x.id));
  const ctx = newCtx();
  for (const o of c.queued) {
    const before = combatVisualSnapshot(s)!;
    const priorTargetIntegrity = o.kind === 'fire' && o.target !== 'hull' ? c.enemy.systems[o.target] : null;
    const eventStart = events.length;
    const error = applyOrder(s, o, ctx, events);
    if (error) {
      log(s, events, `Order could not be carried out: ${error}`, 'warn');
      continue;
    }
    const after = combatVisualSnapshot(s)!;
    const text = events.slice(eventStart).find(e => e.kind === 'log')?.text ?? orderLabel(s, o);
    if (o.kind === 'fire') {
      const damagedHull = after.enemy.hull < before.enemy.hull;
      const damagedShield = after.enemy.shield < before.enemy.shield;
      if (damagedHull || damagedShield) {
        visual(s, events, 'shot', 'player', text, {
          weapon: visualWeapon(installedWeapon(s).id),
          weaponId: installedWeapon(s).id,
          ...(damagedHull && o.target !== 'hull' && priorTargetIntegrity !== null && c.enemy.systems[o.target] < priorTargetIntegrity ?
            { targetSystem: o.target, systemDisabled: priorTargetIntegrity > 0 && c.enemy.systems[o.target] === 0 } : {}),
          outcome: damagedHull ? 'hit' : 'absorbed',
        });
      } else visual(s, events, 'message', 'player', text);
    } else if (after.player.hull > before.player.hull) visual(s, events, 'repair', 'player', text);
    else if (after.player.shield > before.player.shield) visual(s, events, 'recharge', 'player', text);
    else {
      const kind = o.kind === 'brace' || o.kind === 'evade' || o.kind === 'scan' || o.kind === 'repair' ? o.kind : 'message';
      visual(s, events, kind, 'player', text);
    }
  }
  if (!c.queued.length) {
    log(s, events, 'No orders this round.');
    visual(s, events, 'message', 'player', 'No orders this round.');
  }

  // Enemy destroyed by player orders: it never acts.
  if (c.enemy.hull <= 0) {
    visual(s, events, 'destroy', 'enemy', `${c.enemy.name} destroyed.`, { status: { enemy: 'destroyed' } });
    finishRound(events, c, startLog);
    endCombat(s, events, 'victory');
    return null;
  }

  // Enemy action. Re-derive the intent in case the player's orders changed it.
  // Only one mid-round change is possible: an attack whose weapons were just destroyed
  // becomes a repair. Fleeing is always telegraphed a round ahead, never sprung.
  const planned = c.intent;
  const actual: Intent =
    planned.kind === 'attack' && c.enemy.systems.weapons <= 0
      ? { ...toIntent({ kind: 'repair', name: 'Repair weapons', amount: 1 }), note: 'Its weapons were destroyed this round, so it repairs them instead of attacking.', voluntary: false }
      : planned;
  if (actual.kind !== planned.kind) {
    log(s, events, `Enemy intent changed: ${planned.name} → ${actual.name}. ${actual.note}`, 'good');
  }
  let enemyFled = false;
  const ionCancel = actual.kind === 'attack' && ctx.ionLock && actual.interruptible;
  if (ionCancel) {
    const text = `Ion charge scrambles the enemy: ${actual.name} is cancelled this round.`;
    log(s, events, text, 'good');
    visual(s, events, 'interrupt', 'enemy', text);
  }
  switch (ionCancel ? 'cancelled' : actual.kind) {
    case 'cancelled':
      break;
    case 'attack': {
      const prior = combatVisualSnapshot(s)!;
      const priorSystemIntegrity = actual.target ? s.ship.systems[actual.target].integrity : null;
      let dmg = actual.damage;
      const notes: string[] = [];
      if (ctx.braced) {
        const r = Math.min(dmg, BRACE);
        dmg -= r;
        notes.push(`brace −${r}`);
      }
      if (ctx.reduce) {
        const r = Math.min(dmg, ctx.reduce);
        dmg -= r;
        notes.push(`${installedModule(s)?.name ?? 'module'} −${r}`);
      }
      if (ctx.evading && systemWorking(s, 'engines')) {
        const r = Math.min(dmg, evadeReduction(s));
        dmg -= r;
        notes.push(`evasion −${r}`);
      }
      const absorbed = Math.min(s.ship.shield, dmg, actual.shieldStops ?? Infinity);
      s.ship.shield -= absorbed;
      let hullDmg = dmg - absorbed;
      // Ablative Hull: the first hull damage each fight is reduced, after shields.
      const abl = upgradeOf(s, 'first_hull_reduce');
      let ablText = '';
      if (abl && hullDmg > 0 && !c.upgradeUsed.includes(abl.id)) {
        const r = Math.min(hullDmg, abl.effect.params.amount);
        hullDmg -= r;
        c.upgradeUsed.push(abl.id);
        ablText = ` ${abl.name} stops ${r} hull damage (once per fight).`;
      }
      let text = `Enemy ${actual.name} hits for ${actual.damage}${notes.length ? ` (${notes.join(', ')} → ${dmg})` : ''}.`;
      if (absorbed) text += ` Shields absorb ${absorbed} (shield ${s.ship.shield}).`;
      if (actual.shieldStops !== undefined && dmg > absorbed) text += ' The rest pierces them.';
      text += ablText;
      if (hullDmg > 0) {
        s.ship.hull = Math.max(0, s.ship.hull - hullDmg);
        s.stats.hullLost += hullDmg;
        text += ` Hull takes ${hullDmg} (hull ${s.ship.hull}/${s.ship.hullMax}).`;
        log(s, events, text, 'bad');
        events.push({ kind: 'sfx', text: '', sfx: 'hit' });
        if (actual.target) {
          changeIntegrity(s, events, actual.target, -actual.systemDamage);
          const st = actual.target as StationId;
          const victim = s.crew.find((x) => x.station === st && x.status === 'ok');
          if (victim) {
            const suit = activeGear(s, victim, 'first_crew_damage_reduce');
            if (suit && !c.upgradeUsed.includes(fightFlag(suit, victim))) {
              c.upgradeUsed.push(fightFlag(suit, victim));
              const left = Math.max(0, 1 - suit.effect.params.amount);
              log(s, events, `${victim.name}'s ${suit.name} stops ${1 - left} damage from the hit (once per fight).`, 'good');
              damageCrew(s, events, victim, left, `hit in ${SYSTEM_NAMES[actual.target]}`);
            } else damageCrew(s, events, victim, 1, `hit in ${SYSTEM_NAMES[actual.target]}`);
          }
          if (actual.hazard) addHazard(s, events, actual.target, actual.hazard);
        }
      } else {
        text += ' No hull damage.';
        log(s, events, text, 'good');
        events.push({ kind: 'sfx', text: '', sfx: 'shield' });
      }
      const after = combatVisualSnapshot(s)!;
      const hullHit = after.player.hull < prior.player.hull;
      const shieldHit = after.player.shield < prior.player.shield;
      if (hullHit || shieldHit) {
        // Enemy AI specifies an attack but no weapon model: draw neutral energy, not an invented gun.
        visual(s, events, 'shot', 'enemy', text, {
          weapon: 'energy',
          ...(hullHit && actual.target && priorSystemIntegrity !== null && s.ship.systems[actual.target].integrity < priorSystemIntegrity ?
            { targetSystem: actual.target, systemDisabled: priorSystemIntegrity > 0 && s.ship.systems[actual.target].integrity === 0 } : {}),
          outcome: hullHit ? 'hit' : 'absorbed',
        });
      } else visual(s, events, 'message', 'enemy', text);
      break;
    }
    case 'recharge': {
      const before = c.enemy.shield;
      if (c.enemy.systems.shields > 0) c.enemy.shield = Math.min(c.enemy.shieldMax, c.enemy.shield + actual.amount);
      const text = `Enemy recharges shields (${before} → ${c.enemy.shield}).`;
      log(s, events, text);
      visual(s, events, c.enemy.shield > before ? 'recharge' : 'message', 'enemy', text);
      break;
    }
    case 'repair': {
      const before = c.enemy.systems.weapons;
      c.enemy.systems.weapons = Math.min(3, c.enemy.systems.weapons + Math.max(1, actual.amount));
      const text = `Enemy repairs its weapons (integrity ${before} → ${c.enemy.systems.weapons}).`;
      log(s, events, text);
      visual(s, events, 'repair', 'enemy', text);
      if (actual.voluntary && c.enemy.systems.weapons > before) c.ai.voluntaryRepairs += 1;
      break;
    }
    case 'flee':
      if (c.enemy.systems.engines > 0) enemyFled = true;
      else log(s, events, 'The enemy tries to flee but its engines are dead.', 'good');
      break;
  }

  // AI memory: updated exactly once per committed enemy action.
  if (actual.kind === 'attack' && !ionCancel) {
    c.ai.consecutiveAttacks += 1;
    if (actual.heavy) c.ai.lastHeavyRound = c.round;
  } else {
    c.ai.consecutiveAttacks = 0;
    if (actual.kind === 'recharge') c.ai.lastRechargeRound = c.round;
    if (actual.kind === 'repair') c.ai.lastRepairRound = c.round;
  }

  // Fire and breach, then oxygen and crew effects.
  tickHazards(s, events);
  const ls = systemWorking(s, 'life_support');
  const oBefore = s.ship.oxygen;
  // Closed-Loop Scrubber adds 1 in combat only, while life support works.
  const scrub = ls ? poweredUpgrade(s, 'oxygen_regen', 'life_support') : 0;
  s.ship.oxygen = Math.max(0, Math.min(s.ship.oxygenMax, s.ship.oxygen + (ls ? 1 + scrub : -2)));
  if (s.ship.oxygen !== oBefore) log(s, events, `Oxygen ${oBefore} → ${s.ship.oxygen} (life support ${ls ? 'on' : 'off'}).`, ls ? 'info' : 'warn');
  if (s.ship.oxygen === 0) for (const cr of conscious(s)) damageCrew(s, events, cr, 2, 'no oxygen');
  for (const cr of s.crew) {
    if (cr.status === 'down' && downAtStart.has(cr.id)) {
      cr.downRounds += 1;
      if (cr.downRounds >= 3) killCrew(s, events, cr, 'untreated for 3 rounds');
    }
  }

  // Shield regeneration, plus Fast Recharge at full shield power.
  if (s.ship.systems.shields.integrity > 0) {
    const regen = s.ship.systems.shields.power + poweredUpgrade(s, 'shield_regen', 'shields');
    const b = s.ship.shield;
    s.ship.shield = Math.min(shieldCap(s), s.ship.shield + regen);
    if (s.ship.shield !== b) {
      const text = `Your shields regenerate ${b} → ${s.ship.shield}.`;
      log(s, events, text);
      visual(s, events, 'recharge', 'player', text);
    }
  }
  // Reserve Cell: once per fight, after normal regen, when still below cap and powered.
  const cell = upgradeOf(s, 'first_shield_restore');
  if (cell && !c.upgradeUsed.includes(cell.id) && systemWorking(s, 'shields') && s.ship.shield < shieldCap(s)) {
    const b = s.ship.shield;
    s.ship.shield = Math.min(shieldCap(s), s.ship.shield + cell.effect.params.amount);
    c.upgradeUsed.push(cell.id);
    const text = `${cell.name} discharges: shields ${b} → ${s.ship.shield} (once per fight).`;
    log(s, events, text, 'good');
    visual(s, events, 'recharge', 'player', text);
  }
  const def = ENEMIES[c.enemy.defId];
  if (c.enemy.systems.shields > 0 && !enemyFled) {
    const before = c.enemy.shield;
    c.enemy.shield = Math.min(c.enemy.shieldMax, c.enemy.shield + def.shieldRegen);
    if (c.enemy.shield > before) visual(s, events, 'recharge', 'enemy', `Enemy shields regenerate ${before} → ${c.enemy.shield}.`);
  }

  // checkDefeat() clears s.combat; emit the terminal visual before that happens.
  if (s.difficulty !== 'relaxed' && s.ship.hull <= 0) visual(s, events, 'destroy', 'player', 'Wayfarer destroyed.', { status: { player: 'destroyed' } });
  else if (s.difficulty !== 'relaxed' && !conscious(s).length) visual(s, events, 'message', 'player', 'Combat ended: all crew incapacitated.');
  const hullBeforeRecovery=s.ship.hull;
  if (checkDefeat(s, events)) return null;
  if(s.difficulty==='relaxed' && s.ship.hull>hullBeforeRecovery)
    visual(s,events,'repair','player','Relaxed mode emergency hull repair.');

  if (enemyFled) {
    visual(s, events, 'retreat', 'enemy', `${c.enemy.name} escapes.`, { status: { enemy: 'retreated' } });
    finishRound(events, c, startLog);
    endCombat(s, events, 'fled');
    return null;
  }
  if (ctx.retreatTo) {
    const problem = retreatProblem(s, ctx.retreatTo);
    if (problem) log(s, events, `Retreat failed: ${problem}`, 'bad');
    else {
      finishRound(events, c, startLog);
      const to = ctx.retreatTo;
      s.stats.retreats += 1;
      visual(s, events, 'retreat', 'player', 'Wayfarer retreats successfully.', { status: { player: 'retreated' } });
      s.combat = null;
      log(s, events, 'The Wayfarer breaks away and jumps. No salvage from this fight.', 'warn');
      travelAlong(s, events, to, rng, { retreat: true });
      return null;
    }
  }

  const call = roundVoice(s, hullBeforeRound, standing);
  if (call) log(s, events, call, 'info');
  // Next round.
  finishRound(events, c, startLog);
  c.round += 1;
  c.patternIndex += 1;
  if (c.markExpiresRound && c.markExpiresRound < c.round) c.markExpiresRound = 0;
  c.intent = intentFor(s, c, c.round, c.patternIndex);
  c.revealedThrough = Math.max(c.revealedThrough, c.round);
  log(s, events, `Enemy intent for round ${c.round}: ${describeIntent(c.intent)}`, 'warn');
  return null;
}

function finishRound(events: GameEvent[], c: CombatState, startEvent: number): void {
  c.lastReport = events.slice(startEvent).filter((e) => e.kind === 'log').map((e) => e.text);
  c.queued = [];
}

function endCombat(s: GameState, events: GameEvent[], how: 'victory' | 'fled'): void {
  const c = s.combat!;
  const claim = `combat:${s.nodeId}`;
  const lines: string[] = [];
  if (how === 'victory') {
    lines.push(`${c.enemy.name} breaks apart.`);
    s.stats.enemiesDefeated += 1;
    if (!s.claimed.includes(claim)) {
      s.claimed.push(claim);
      s.inventory.scrap += c.rewards.scrap;
      s.inventory.fuel += c.rewards.fuel;
      s.inventory.parts += c.rewards.parts;
      s.stats.scrapEarned += c.rewards.scrap;
      lines.push(`Salvage: +${c.rewards.scrap} scrap, +${c.rewards.fuel} fuel, +${c.rewards.parts} spare parts.`);
    }
    events.push({ kind: 'sfx', text: '', sfx: 'success' });
  } else {
    lines.push(`${c.enemy.name} limps away into the dark. No salvage.`);
  }
  for (const l of lines) log(s, events, l, 'good');
  if (how === 'victory') for (const cr of s.crew) if (cr.status === 'ok') changeMorale(s, events, cr, 1);
  // Amara's Steady Command: +1 morale after the first victory per sector in which she and
  // another conscious crew member both contributed, only if below the cap (CONTENT02).
  // Shared-morale bonuses: at most +1 per recipient per event, from Amara or trust (CONTENT02).
  const bonused = new Set<string>();
  if (how === 'victory') {
    const amara = s.crew.find((cr) => cr.trait === 'steady_command' && traitActive(cr) && c.contributions.includes(cr.id));
    const other = amara && c.contributions.some((id) => id !== amara.id && s.crew.find((x) => x.id === id)?.status === 'ok');
    if (amara && other && !amara.usedThisSector.includes('steady_command') && amara.morale < 5) {
      amara.usedThisSector.push('steady_command');
      bonused.add(amara.id);
      changeMorale(s, events, amara, 1);
      log(s, events, `Steady Command: ${amara.name} +1 morale from a shared success (once per sector).`, 'good');
    }
  }
  // Trust +2: each crew member who contributed alongside a +2 partner gains +1 morale, once per
  // sector (not once per partner), only if below the cap. First partner in roster order is named.
  if (how === 'victory') {
    const helped = (id: string) => c.contributions.includes(id) && s.crew.find((x) => x.id === id)?.status === 'ok';
    for (const r of s.crew) {
      if (!helped(r.id) || bonused.has(r.id) || r.morale >= 5 || r.usedThisSector.includes('trust_bonus')) continue;
      const partner = s.crew.find((p) => p.id !== r.id && helped(p.id) && (s.trust[pairKey(r.id, p.id)] ?? 0) >= 2);
      if (!partner) continue;
      r.usedThisSector.push('trust_bonus');
      bonused.add(r.id);
      changeMorale(s, events, r, 1);
      log(s, events, `Trust: ${r.name} +1 morale, working alongside ${partner.name} (once per sector).`, 'good');
    }
  }
  for (const cr of s.crew) {
    if (cr.status === 'ok') {
      grantXp(s, events, cr, 1, 'survived the fight');
      if (c.contributions.includes(cr.id)) grantXp(s, events, cr, 1, 'role contribution');
    }
    if (cr.status === 'dead' || cr.fatigue >= 5) continue;
    const mon = activeGear(s, cr, 'first_fatigue_reduce');
    if (mon && !sectorFlagUsed(s, mon)) {
      s.equipment.gearUsed.push(sectorFlag(s, mon));
      log(s, events, `${cr.name}'s ${mon.name} prevents their fatigue gain (once per sector).`, 'good');
    } else cr.fatigue += 1;
  }
  log(s, events, 'All crew fatigue +1 after combat.');
  s.combat = null;
  // Standalone authored battles have no encounter result screen to leave.
  // Return directly to the bridge so the director can consume the recorded victory.
  s.phase = s.encounter ? 'encounter' : 'bridge';
  if (s.encounter) {
    s.encounter.done = true;
    s.encounter.resultText = lines.join(' ');
  }
}

/** Projected outcome of committing the current plan, computed on a copy. */
export function projectRound(s: GameState): { lines: string[]; state: GameState } {
  const draft: GameState = structuredClone(s);
  const ev: GameEvent[] = [];
  const err = commitRound(draft, ev, new Rng(draft.rngState));
  if (err) return { lines: [err], state: s };
  return { lines: ev.filter((e) => e.kind === 'log').map((e) => e.text), state: draft };
}

export function orderLabel(s: GameState, o: Order): string {
  switch (o.kind) {
    case 'fire':
      return `Fire ${WEAPONS[orderWeaponId(o)]?.name ?? 'weapon'} at enemy ${o.target}`;
    case 'brace':
      return 'Brace for impact';
    case 'evade':
      return 'Evasive manoeuvre';
    case 'scan':
      return 'Tactical scan';
    case 'divert':
      return `Divert ${o.amount} power: ${o.from === 'reserve' ? 'reserve' : SYSTEM_NAMES[o.from]} → ${o.to === 'reserve' ? 'reserve' : SYSTEM_NAMES[o.to]}`;
    case 'repair':
      return `Repair ${SYSTEM_NAMES[o.system]} (${crewById(s, o.crewId)?.name ?? '?'})`;
    case 'control':
      return `${o.hazard === 'fire' ? 'Put out fire' : 'Seal breach'} in ${SYSTEM_NAMES[o.system]} (${crewById(s, o.crewId)?.name ?? '?'})`;
    case 'treat':
      return `Treat ${crewById(s, o.patientId)?.name ?? '?'} (by ${crewById(s, o.byId)?.name ?? '?'})`;
    case 'retreat':
      return `Retreat toward ${SECTORS[s.sectorId].nodes[o.to]?.name ?? o.to}`;
    case 'item': {
      const it = CONSUMABLES[o.item]?.name ?? 'Item';
      const target = o.system ? SYSTEM_NAMES[o.system] : o.targetId ? crewById(s, o.targetId)?.name : '';
      return `${it}${target ? `: ${target}` : ''} (${crewById(s, o.crewId)?.name ?? '?'})`;
    }
    case 'module': {
      const m = MODULES[o.module]?.name ?? 'Module';
      if (o.system) return `${m}: ${SYSTEM_NAMES[o.system]}`;
      if (o.crewId) return `${m}: ${crewById(s, o.crewId)?.name ?? '?'}`;
      if (o.from && o.to) return `${m}: ${o.amount} power ${o.from === 'reserve' ? 'reserve' : SYSTEM_NAMES[o.from]} → ${o.to === 'reserve' ? 'reserve' : SYSTEM_NAMES[o.to]}`;
      return m;
    }
  }
}

export { enforcePower, isPowered };
export type { HazardKind, PoweredSystem, SystemId };
