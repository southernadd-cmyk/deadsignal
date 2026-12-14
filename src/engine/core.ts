/** Shared rule helpers used by the reducer, combat and encounters. All pure. */
import { derivedCaps, reactorBonus } from './upgrades';
import { activeGear, sectorFlag, sectorFlagUsed } from './gear';
import { XP_THRESHOLDS } from '../content/crew';
import { STORIES } from '../content/stories';
import {
  type Crew,
  type EndingId,
  type GameEvent,
  type GameState,
  type HazardKind,
  type PoweredSystem,
  type SkillId,
  type StationId,
  type SystemId,
  HAZARD_NAMES,
  MAX_POWER,
  POWERED,
  SYSTEM_NAMES,
} from './types';

export const REACTOR_CAPACITY = [0, 2, 4, 6];
export const SYSTEM_MAX_INTEGRITY = 3;

export function reactorCapacity(s: GameState): number {
  return (REACTOR_CAPACITY[s.ship.systems.reactor.integrity] ?? 0) + reactorBonus(s);
}

/**
 * Re-derive hull, shield and oxygen caps from the base ship and installed upgrades, clamp
 * current values down (never refill), and shed power if reactor capacity fell.
 */
export function applyCaps(s: GameState, events: GameEvent[]): void {
  const caps = derivedCaps(s);
  s.ship.hullMax = caps.hull;
  s.ship.shieldMax = caps.shield;
  s.ship.oxygenMax = caps.oxygen;
  s.ship.hull = Math.min(s.ship.hull, s.ship.hullMax);
  s.ship.shield = Math.min(s.ship.shield, shieldCap(s));
  s.ship.oxygen = Math.min(s.ship.oxygen, s.ship.oxygenMax);
  enforcePower(s, events);
}

export function powerUsed(s: GameState): number {
  return POWERED.reduce((n, id) => n + s.ship.systems[id].power, 0);
}

export function freePower(s: GameState): number {
  return reactorCapacity(s) - powerUsed(s);
}

export function isPowered(id: SystemId): id is PoweredSystem {
  return (POWERED as string[]).includes(id);
}

/** A system works if it has integrity and (for powered systems) at least 1 power. */
export function systemWorking(s: GameState, id: SystemId): boolean {
  const sys = s.ship.systems[id];
  if (sys.integrity <= 0) return false;
  return isPowered(id) ? sys.power > 0 : true;
}

export function maxPowerFor(s: GameState, id: PoweredSystem): number {
  return s.ship.systems[id].integrity > 0 ? MAX_POWER[id] : 0;
}

export function shieldCap(s: GameState): number {
  // Shield Specialist and Rafi's Load Balancer share a stack group: at most +1 (CONTENT02).
  const op = s.ship.systems.shields.integrity > 0;
  const spec = s.crew.find((c) => c.station === 'shields' && c.status === 'ok' && (c.perks.includes('shield_specialist') || (c.trait === 'load_balancer' && traitActive(c))));
  return s.ship.shieldMax + (spec && op ? 1 : 0);
}

export function living(s: GameState): Crew[] {
  return s.crew.filter((c) => c.status !== 'dead');
}

export function conscious(s: GameState): Crew[] {
  return s.crew.filter((c) => c.status === 'ok');
}

export function crewById(s: GameState, id: string): Crew | undefined {
  return s.crew.find((c) => c.id === id);
}

export function atStation(s: GameState, st: StationId): Crew | undefined {
  return s.crew.find((c) => c.station === st && c.status === 'ok');
}

/** Optional trait bonuses need a conscious crew member with morale above 1. */
/** CONTENT02: traits need the crew member conscious, morale 2 or more and fatigue 3 or less. */
export function traitActive(c: Crew): boolean {
  return c.status === 'ok' && c.morale >= 2 && c.fatigue <= 3;
}

/** Skill bonuses are disabled while fatigue is 4 or more. */
export function skillBonusActive(c: Crew, skill: SkillId, threshold = 2): boolean {
  return c.status === 'ok' && c.fatigue < 4 && c.skills[skill] >= threshold;
}

export function log(s: GameState, events: GameEvent[], text: string, tone: GameEvent['tone'] = 'info'): void {
  s.log.push({ turn: s.turn, text, tone: tone ?? 'info' });
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
  events.push({ kind: 'log', text, tone });
}

/**
 * Bring allocated power within reactor capacity and system limits.
 * Sheds power in the ship's shed order and logs exactly what was disabled.
 */
export function enforcePower(s: GameState, events: GameEvent[]): void {
  for (const id of POWERED) {
    const sys = s.ship.systems[id];
    const cap = maxPowerFor(s, id);
    if (sys.power > cap) {
      log(s, events, `${SYSTEM_NAMES[id]} is broken: its ${sys.power - cap} power released.`, 'warn');
      sys.power = cap;
    }
  }
  let over = powerUsed(s) - reactorCapacity(s);
  for (const id of s.ship.shedOrder) {
    if (over <= 0) break;
    const sys = s.ship.systems[id];
    const cut = Math.min(sys.power, over);
    if (cut > 0) {
      sys.power -= cut;
      over -= cut;
      log(s, events, `Reactor capacity dropped: ${SYSTEM_NAMES[id]} lost ${cut} power${sys.power === 0 ? ' and is offline' : ''}.`, 'warn');
    }
  }
}

/** Change a system's integrity (clamped 0..3) and apply knock-on effects. */
export function changeIntegrity(s: GameState, events: GameEvent[], id: SystemId, delta: number): void {
  const sys = s.ship.systems[id];
  const before = sys.integrity;
  sys.integrity = Math.max(0, Math.min(SYSTEM_MAX_INTEGRITY, sys.integrity + delta));
  if (sys.integrity === before) return;
  if (delta < 0) {
    log(s, events, `${SYSTEM_NAMES[id]} integrity ${before} → ${sys.integrity}${sys.integrity === 0 ? ' (destroyed)' : ''}.`, 'bad');
    if (id === 'shields' && sys.integrity === 0 && s.ship.shield > 0) {
      s.ship.shield = 0;
      log(s, events, 'Shield generator destroyed: shields collapse to 0.', 'bad');
    }
    enforcePower(s, events);
  } else {
    log(s, events, `${SYSTEM_NAMES[id]} repaired: integrity ${before} → ${sys.integrity}.`, 'good');
  }
}

export function damageCrew(s: GameState, events: GameEvent[], c: Crew, amount: number, why: string): void {
  if (c.status === 'dead' || amount <= 0) return;
  c.hp = Math.max(0, c.hp - amount);
  log(s, events, `${c.name} takes ${amount} damage (${why}). HP ${c.hp}/${c.hpMax}.`, 'bad');
  if (c.hp === 0 && c.status === 'ok') {
    c.status = 'down';
    c.downRounds = 0;
    c.downJumps = 0;
    log(s, events, `${c.name} is incapacitated. ${s.difficulty==='relaxed'?'Emergency treatment prevents permanent loss.':'Treat them within 3 combat rounds or 2 jumps or they will die.'}`, 'bad');
  }
}

export function healCrew(s: GameState, events: GameEvent[], c: Crew, amount: number): void {
  if (c.status === 'dead') return;
  const before = c.hp;
  c.hp = Math.min(c.hpMax, c.hp + amount);
  if (c.status === 'down' && c.hp > 0) {
    c.status = 'ok';
    c.downRounds = 0;
    c.downJumps = 0;
    log(s, events, `${c.name} is back on their feet (HP ${c.hp}/${c.hpMax}).`, 'good');
  } else log(s, events, `${c.name} healed ${c.hp - before} HP (now ${c.hp}/${c.hpMax}).`, 'good');
}

export function killCrew(s: GameState, events: GameEvent[], c: Crew, why: string): void {
  if(s.difficulty==='relaxed'){healCrew(s,events,c,Math.max(1,Math.ceil(c.hpMax/2)));log(s,events,`${c.name} receives emergency treatment in Relaxed mode.`, 'good');return;}
  c.status = 'dead';
  c.hp = 0;
  c.station = null;
  log(s, events, `${c.name} has died (${why}).`, 'bad');
  // CONTENT02: a story in progress for someone who dies closes as interrupted, never replayed.
  for (const [id, p] of Object.entries(s.stories)) if (p.status === 'active' && STORIES[id]?.crewIds.includes(c.id)) p.status = 'interrupted';
  for (const o of s.crew) if (o.id !== c.id && o.status !== 'dead') changeMorale(s, events, o, -1);
}

// ---------------------------------------------------------------- fire and breach

export function hazardList(s: GameState, kind: HazardKind): SystemId[] {
  return kind === 'fire' ? s.ship.fires : s.ship.breaches;
}

export function hasHazard(s: GameState, id: SystemId, kind: HazardKind): boolean {
  return hazardList(s, kind).includes(id);
}

export function allHazards(s: GameState): { system: SystemId; hazard: HazardKind }[] {
  return [
    ...s.ship.fires.map((system) => ({ system, hazard: 'fire' as const })),
    ...s.ship.breaches.map((system) => ({ system, hazard: 'breach' as const })),
  ];
}

/** Start a fire or breach. At most one of each per room; a destroyed room cannot catch fire. */
export function addHazard(s: GameState, events: GameEvent[], id: SystemId, kind: HazardKind): void {
  const list = hazardList(s, kind);
  if (list.includes(id)) return;
  if (kind === 'fire' && s.ship.systems[id].integrity <= 0) return;
  list.push(id);
  log(
    s,
    events,
    kind === 'fire'
      ? `Fire in ${SYSTEM_NAMES[id]}! Each round it burns 1 integrity there and 1 oxygen. Damage control can put it out.`
      : `Hull breach in ${SYSTEM_NAMES[id]}! It vents 2 oxygen each round. Damage control can seal it.`,
    'bad',
  );
  events.push({ kind: 'sfx', text: '', sfx: 'alarm' });
}

export function clearHazard(s: GameState, events: GameEvent[], id: SystemId, kind: HazardKind, by: string): void {
  const list = hazardList(s, kind);
  const i = list.indexOf(id);
  if (i < 0) return;
  list.splice(i, 1);
  log(s, events, `${by} ${kind === 'fire' ? 'puts out the fire' : 'seals the breach'} in ${SYSTEM_NAMES[id]}.`, 'good');
}

/** Oxygen lost to hazards per tick (used for previews too). */
export function hazardOxygenLoss(s: GameState): number {
  return s.ship.fires.length + s.ship.breaches.length * 2;
}

/**
 * One hazard tick: once per combat round and once per jump. Fire burns 1 integrity in
 * its room (and goes out when nothing is left to burn) plus 1 oxygen; a breach vents 2.
 */
export function tickHazards(s: GameState, events: GameEvent[]): void {
  const loss = hazardOxygenLoss(s);
  for (const id of [...s.ship.fires]) {
    changeIntegrity(s, events, id, -1);
    if (s.ship.systems[id].integrity <= 0) {
      s.ship.fires = s.ship.fires.filter((x) => x !== id);
      log(s, events, `The fire in ${SYSTEM_NAMES[id]} burns out: nothing left to burn.`, 'warn');
    }
  }
  if (loss > 0) {
    const b = s.ship.oxygen;
    s.ship.oxygen = Math.max(0, s.ship.oxygen - loss);
    if (b !== s.ship.oxygen) log(s, events, `Fires and breaches cost ${b - s.ship.oxygen} oxygen (${b} → ${s.ship.oxygen}).`, 'bad');
  }
}

export function hazardLabel(id: SystemId, kind: HazardKind): string {
  return `${HAZARD_NAMES[kind]} in ${SYSTEM_NAMES[id]}`;
}

export function changeMorale(s: GameState, events: GameEvent[], c: Crew, delta: number, source?: 'encounter'): void {
  if (c.status === 'dead' || delta === 0) return;
  if (delta < 0 && c.trait === 'resolute' && traitActive(c) && !c.usedThisSector.includes('resolute')) {
    c.usedThisSector.push('resolute');
    log(s, events, `${c.name} is Resolute: the first morale loss this sector is ignored.`, 'info');
    return;
  }
  // Morale Recorder: after Resolute, and only when it prevents a loss that would happen.
  if (delta < 0 && source === 'encounter' && c.morale > 0) {
    const rec = activeGear(s, c, 'first_morale_reduce');
    if (rec && !sectorFlagUsed(s, rec)) {
      s.equipment.gearUsed.push(sectorFlag(s, rec));
      const saved = Math.min(-delta, rec.effect.params.amount);
      delta += saved;
      log(s, events, `${c.name}'s ${rec.name} prevents ${saved} morale loss (once per sector).`, 'good');
      if (delta === 0) return;
    }
  }
  const before = c.morale;
  c.morale = Math.max(0, Math.min(5, c.morale + delta));
  if (c.morale !== before) log(s, events, `${c.name} morale ${before} → ${c.morale}.`, delta > 0 ? 'good' : 'bad');
}

export function grantXp(s: GameState, events: GameEvent[], c: Crew, amount: number, why: string): void {
  if (c.status === 'dead' || amount <= 0) return;
  c.xp += amount;
  let lv = 1;
  for (const t of XP_THRESHOLDS) if (c.xp >= t) lv++;
  const gained = lv - c.level - c.pendingLevelUps;
  if (gained > 0) {
    c.pendingLevelUps += gained;
    log(s, events, `${c.name} can level up (${why}). Open Crew to choose a skill or perk.`, 'good');
  }
}

/** Defeat checks. Returns true if the run just ended. */
export function checkDefeat(s: GameState, events: GameEvent[]): boolean {
  if (s.phase === 'ended') return true;
  if(s.difficulty==='relaxed'){
    if(s.ship.hull<=0){s.ship.hull=Math.max(1,Math.ceil(s.ship.hullMax/2));log(s,events,'Relaxed mode: emergency hull repair. Your expedition continues.','good');}
    if(!conscious(s).length){for(const c of s.crew){if(c.status==='dead'){c.status='down';c.hp=0;}healCrew(s,events,c,Math.max(1,Math.ceil(c.hpMax/2)));}log(s,events,'Relaxed mode: emergency crew treatment. Your expedition continues.','good');}
    return false;
  }
  if (s.ship.hull <= 0) {
    s.ship.hull = 0;
    endRun(s, events, 'defeat', null, 'hull');
    return true;
  }
  if (!conscious(s).length) {
    endRun(s, events, 'defeat', null, 'crew');
    return true;
  }
  return false;
}

export function endRun(
  s: GameState,
  events: GameEvent[],
  outcome: 'victory' | 'defeat',
  ending: EndingId | null,
  cause: 'hull' | 'crew' | 'stranded' | null,
): void {
  s.phase = 'ended';
  s.combat = null;
  const title =
    outcome === 'victory'
      ? 'Expedition complete'
      : cause === 'hull'
        ? 'The Wayfarer is lost'
        : cause === 'crew'
          ? 'No one left at the controls'
          : 'Stranded in the Drift';
  const text =
    outcome === 'victory'
      ? ''
      : cause === 'hull'
        ? 'The hull gave way. The Wayfarer breaks apart in the dark.'
        : cause === 'crew'
          ? 'With every crew member dead or incapacitated, the Wayfarer drifts on with no one to fly her.'
          : 'Out of fuel with no tow left to call, the Wayfarer drifts beyond the reach of help.';
  s.result = { outcome, ending: ending ?? null, cause, title, text };
  log(s, events, `${title}.`, outcome === 'victory' ? 'good' : 'bad');
}

export function clampShip(s: GameState): void {
  const sh = s.ship;
  sh.hull = Math.max(0, Math.min(sh.hullMax, sh.hull));
  sh.shield = Math.max(0, Math.min(shieldCap(s), sh.shield));
  sh.oxygen = Math.max(0, Math.min(sh.oxygenMax, sh.oxygen));
  const inv = s.inventory;
  for (const k of ['fuel', 'supplies', 'scrap', 'parts'] as const) inv[k] = Math.max(0, inv[k]);
}

export function ceilCrewUpkeep(s: GameState): number {
  return Math.ceil(living(s).length / 3);
}
