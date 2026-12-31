/**
 * Balance simulation agent (plan §11, CONTENT04 balance notes). Local and offline only: no
 * telemetry. Every action goes through the real reducer (`resolve`), so a policy can never
 * do something a player could not. Policies are deliberately simple, as the plan asks:
 * they show win rates, outcome spread and common losses, not whether the game is fun.
 */
import { CONSUMABLES, GEAR, ITEMS, MODULES, UPGRADES, WEAPONS, isEnabled } from '../../src/content/equipment';
import { SECTORS } from '../../src/content/sectors';
import { canQueue, CP_PER_ROUND, orderCost, startCombat } from '../../src/engine/combat';
import { allHazards, ceilCrewUpkeep, freePower } from '../../src/engine/core';
import { visibleChoices } from '../../src/engine/encounter';
import { dockStock } from '../../src/engine/equipment';
import { actionProblem, newGame, resolve } from '../../src/engine/game';
import { Rng } from '../../src/engine/rng';
import type { Difficulty, GameAction, GameState, Order, PoweredSystem, SkillId, SystemId } from '../../src/engine/types';

export type PolicyId = 'aggressive' | 'defensive' | 'repair_first' | 'resource_preserving' | 'explorer';

export const POLICIES: { id: PolicyId; label: string; summary: string }[] = [
  { id: 'aggressive', label: 'Aggressive', summary: 'Weapons first: fires every round, takes optional fights and risky choices, repairs only what blocks firing.' },
  { id: 'defensive', label: 'Defensive', summary: 'Shields first: braces and evades against telegraphed attacks, fires otherwise; avoids optional fights.' },
  { id: 'repair_first', label: 'Repair-first', summary: 'Fixes hazards, systems and injuries before attacking; repairs fully between jumps.' },
  { id: 'resource_preserving', label: 'Resource-preserving', summary: 'Spends as little fuel, supplies, parts and scrap as possible; retreats from a fight when the hull is low.' },
  { id: 'explorer', label: 'Explorer (random choices)', summary: 'Routes and encounter choices picked at random; competent defensive combat. Used to measure which choices matter.' },
];

export interface DockVisit {
  sector: string;
  fuel: number;
  supplies: number;
  scrap: number;
  parts: number;
}

export interface RunResult {
  /** Resources on arrival at each dock (before trading). */
  docks: DockVisit[];
  mode: 'slice' | 'campaign';
  /** Campaign: sectors entered (1–3). */
  sectorsReached: number;
  endingVariant: string | null;
  policy: PolicyId;
  difficulty: Difficulty;
  seed: number;
  outcome: 'victory' | 'defeat' | 'stuck';
  ending: string | null;
  cause: string | null;
  /** Where the run ended (node id). */
  node: string;
  hull: number;
  hullMax: number;
  hullLost: number;
  scrapAtDock: number | null;
  scrapEnd: number;
  fuelEnd: number;
  partsUsedInCombat: number;
  combats: number;
  combatRounds: number;
  /** Fights where the policy's own plan did no hull damage for 3 rounds running. */
  stalledFights: number;
  retreats: number;
  crewDead: number;
  choices: string[];
  route: string[];
  bought: string[];
  steps: number;
}

const MAX_STEPS = 600;

function act(s: GameState, a: GameAction): GameState | null {
  const r = resolve(s, a);
  return r.error ? null : r.state;
}

function legal(s: GameState, a: GameAction): boolean {
  return actionProblem(s, a) === null;
}

// ---------------------------------------------------------------- combat

const POWERED_ORDER: PoweredSystem[] = ['weapons', 'shields', 'engines', 'life_support', 'medbay'];

/** One round's orders for a policy. Returns orders that canQueue accepted, in order. */
export function planRound(s: GameState, policy: PolicyId, stalled = false): Order[] {
  const c = s.combat!;
  const it = c.intent;
  // Defend only against hits that would get past the shields: brace for a small overflow,
  // brace and evade for a big one. (Shields absorb before Brace and Evade apply.)
  const attack = it.kind === 'attack' && it.damage > s.ship.shield;
  const bigHit = attack && it.damage - s.ship.shield > 3;
  const ok = s.crew.filter((x) => x.status === 'ok');
  const hullFrac = s.ship.hull / s.ship.hullMax;
  const wants: Order[] = [];
  const weapon = s.equipment.weapon;
  const fire: Order = { kind: 'fire', target: 'hull', weapon };
  // Shields down and enemy shields up: aim at its shield system first.
  const enemyShielded = c.enemy.shield > 0 && c.enemy.systems.shields > 0;
  const canTarget = (WEAPONS[weapon]?.effect.params.systemDamage ?? 1) > 0;
  const fireSmart: Order = { kind: 'fire', target: canTarget && enemyShielded && c.enemy.hull > 6 ? 'shields' : 'hull', weapon };
  const repairs = (): Order[] => {
    const out: Order[] = [];
    for (const sys of ['weapons', 'shields', 'engines', 'life_support', 'reactor', 'medbay'] as SystemId[]) {
      if (s.ship.systems[sys].integrity < 3) for (const cr of ok) out.push({ kind: 'repair', system: sys, crewId: cr.id });
    }
    return out;
  };
  const controls = (): Order[] => allHazards(s).flatMap((h) => ok.map((cr) => ({ kind: 'control' as const, system: h.system, hazard: h.hazard, crewId: cr.id })));
  const treats = (): Order[] =>
    s.crew.filter((p) => p.status === 'down' || (p.status === 'ok' && p.hp <= 3)).flatMap((p) => ok.filter((b) => b.id !== p.id).map((b) => ({ kind: 'treat' as const, patientId: p.id, byId: b.id })));
  const oxygenCritical = s.ship.oxygen <= 3 && allHazards(s).some((h) => h.hazard === 'breach' || h.hazard === 'fire');
  const weaponsBroken = s.ship.systems.weapons.integrity <= 0;
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  const retreat: Order[] = node.edges.map((e) => ({ kind: 'retreat' as const, to: e.to }));
  const items = Object.keys(s.equipment.cargo).filter((id) => CONSUMABLES[id]);
  const itemOrders = (): Order[] =>
    items.flatMap((id) => [
      ...ok.map((op) => ({ kind: 'item' as const, item: id, crewId: op.id })),
      ...ok.flatMap((op) => s.crew.map((t) => ({ kind: 'item' as const, item: id, crewId: op.id, targetId: t.id }))),
      ...ok.flatMap((op) => (['weapons', 'shields', 'engines', 'life_support', 'reactor', 'medbay'] as SystemId[]).map((sys) => ({ kind: 'item' as const, item: id, crewId: op.id, system: sys }))),
    ]);
  const mod = s.equipment.utility ? MODULES[s.equipment.utility] : null;
  const moduleOrders = (): Order[] => {
    if (!mod) return [];
    const base = { kind: 'module' as const, module: mod.id };
    const out: Order[] = [base];
    for (const sys of ['weapons', 'shields', 'engines', 'life_support', 'reactor', 'medbay'] as SystemId[]) out.push({ ...base, system: sys });
    for (const cr of s.crew) out.push({ ...base, crewId: cr.id });
    for (const from of ['reserve', ...POWERED_ORDER] as const) for (const to of POWERED_ORDER) out.push({ ...base, from, to, amount: 1 } as Order);
    return out;
  };

  if (oxygenCritical) wants.push(...controls());
  // Cannot fire at all (no weapons power, usually a damaged reactor): every policy repairs, as a
  // player would, rather than trading empty rounds forever (DS09-1: the softer Eye left a stalemate).
  const cannotFire = !!(canQueue(s, fire) && canQueue(s, fireSmart));
  if (cannotFire) {
    for (const sys of ['reactor', 'weapons'] as SystemId[]) {
      if (s.ship.systems[sys].integrity < 3) for (const cr of ok) wants.push({ kind: 'repair', system: sys, crewId: cr.id });
    }
  }
  // Three shots in a row did no hull damage: do what a player would. Put weapons at 2 and mark the target.
  // One CP to raise weapons power (or mark the target once it is raised), one CP to shoot.
  if (stalled || cannotFire) {
    const prep: Order[] =
      s.ship.systems.weapons.power < 2
        ? [{ kind: 'divert', from: 'reserve', to: 'weapons', amount: 1 }, { kind: 'divert', from: 'engines', to: 'weapons', amount: 1 }, { kind: 'divert', from: 'shields', to: 'weapons', amount: 1 }]
        : [{ kind: 'scan' }];
    const draftPrep = prep.find((o) => !canQueue(s, o));
    wants.push(...(draftPrep ? [draftPrep] : []), fireSmart);
  }
  switch (policy) {
    case 'aggressive':
      if (weaponsBroken) wants.push(...repairs().filter((o) => o.kind === 'repair' && o.system === 'weapons'));
      wants.push(...moduleOrders(), fireSmart, { kind: 'scan' }, ...(attack ? [{ kind: 'brace' } as Order] : []));
      break;
    case 'defensive':
    case 'explorer':
      if (bigHit) wants.push(...moduleOrders(), { kind: 'brace' }, { kind: 'evade' }, fireSmart);
      else if (attack) wants.push(...moduleOrders(), { kind: 'brace' }, fireSmart);
      else wants.push(...moduleOrders(), fireSmart, { kind: 'scan' });
      wants.push(...itemOrders());
      break;
    case 'repair_first':
      wants.push(...controls(), ...repairs(), ...treats(), ...moduleOrders(), ...itemOrders(), fireSmart, ...(attack ? [{ kind: 'brace' } as Order] : []));
      break;
    case 'resource_preserving':
      if (hullFrac <= 0.35 && attack) wants.push(...retreat);
      if (bigHit) wants.push({ kind: 'brace' }, { kind: 'evade' }, fire);
      else if (attack) wants.push({ kind: 'brace' }, fire);
      else wants.push(fire, { kind: 'scan' });
      break;
  }
  // Fill any CP left with useful work.
  wants.push(...controls(), ...treats(), fire, ...(attack ? [{ kind: 'brace' } as Order, { kind: 'evade' } as Order] : [{ kind: 'scan' } as Order]));

  const out: Order[] = [];
  let draft = s;
  let cp = 0;
  for (const o of wants) {
    if (cp >= CP_PER_ROUND) break;
    if (cp + orderCost(o) > CP_PER_ROUND) continue;
    if (canQueue(draft, o)) continue;
    const next = act(draft, { type: 'QUEUE', order: o });
    if (!next) continue;
    draft = next;
    cp += orderCost(o);
    out.push(o);
    if (o.kind === 'retreat') break;
  }
  return out;
}

/** Fight until the combat ends. Returns the new state and counters. */
export function fight(s: GameState, policy: PolicyId, maxRounds = 40): { s: GameState; rounds: number; partsUsed: number; stalled: boolean } {
  let rounds = 0;
  let partsUsed = 0;
  let quiet = 0;
  let everStalled = false;
  while (s.combat && s.phase === 'combat' && rounds < maxRounds) {
    const enemyHull = s.combat.enemy.hull;
    const stalled = quiet >= 3;
    if (stalled) everStalled = true;
    const plan = planRound(s, policy, stalled);
    const shot = plan.some((o) => o.kind === 'fire');
    for (const o of plan) s = act(s, { type: 'QUEUE', order: o }) ?? s;
    const before = s.inventory.parts;
    let next = act(s, { type: 'COMMIT' });
    if (!next) {
      // A queued order became invalid; drop the plan and commit an empty round.
      s = act(s, { type: 'CLEAR_ORDERS' }) ?? s;
      next = act(s, { type: 'COMMIT' });
      if (!next) break;
    }
    partsUsed += Math.max(0, before - next.inventory.parts);
    s = next;
    rounds++;
    // Count only rounds where a shot was fired and did no hull damage.
    if (shot) quiet = s.combat && s.combat.enemy.hull >= enemyHull ? quiet + 1 : 0;
  }
  return { s, rounds, partsUsed, stalled: everStalled };
}

// ---------------------------------------------------------------- between jumps

function setPower(s: GameState, want: Partial<Record<PoweredSystem, number>>): GameState {
  // Lower first so the reactor has room, then raise in priority order.
  for (const [sys, p] of Object.entries(want) as [PoweredSystem, number][]) {
    if (s.ship.systems[sys].power > p) s = act(s, { type: 'SET_POWER', system: sys, power: p }) ?? s;
  }
  for (const [sys, p] of Object.entries(want) as [PoweredSystem, number][]) {
    for (let v = p; v > s.ship.systems[sys].power; v--) {
      const n = act(s, { type: 'SET_POWER', system: sys, power: v });
      if (n) {
        s = n;
        break;
      }
    }
  }
  return s;
}

const POWER_PLAN: Record<PolicyId, Partial<Record<PoweredSystem, number>>> = {
  aggressive: { medbay: 0, weapons: 2, engines: 2, shields: 1, life_support: 1 },
  defensive: { medbay: 0, weapons: 1, shields: 2, engines: 2, life_support: 1 },
  explorer: { medbay: 0, weapons: 1, shields: 2, engines: 2, life_support: 1 },
  repair_first: { engines: 1, weapons: 2, shields: 2, life_support: 1, medbay: 0 },
  resource_preserving: { medbay: 0, weapons: 1, shields: 2, engines: 2, life_support: 1 },
};

const ROLE_SKILL: Record<string, SkillId> = { Pilot: 'navigation', Engineer: 'engineering', Gunner: 'gunnery', Medic: 'medicine', Navigator: 'navigation', Diplomat: 'diplomacy' };

function upkeep(s: GameState, policy: PolicyId, atDock: boolean): GameState {
  // Hazards first: they burn integrity and oxygen every jump.
  for (const h of allHazards(s)) s = act(s, { type: 'CONTROL_HAZARD', system: h.system, hazard: h.hazard }) ?? s;
  // Level-ups: the role's skill, else anything legal.
  for (const c of s.crew) {
    while (c.status !== 'dead' && (s.crew.find((x) => x.id === c.id)?.pendingLevelUps ?? 0) > 0) {
      const skill = ROLE_SKILL[c.role] ?? 'engineering';
      const n = act(s, { type: 'LEVEL_UP', crewId: c.id, pick: { skill } }) ?? (['engineering', 'gunnery', 'medicine', 'navigation', 'diplomacy'] as SkillId[]).map((k) => act(s, { type: 'LEVEL_UP', crewId: c.id, pick: { skill: k } })).find(Boolean);
      if (!n) break;
      s = n;
    }
  }
  const frugal = policy === 'resource_preserving';
  const fixAll = policy === 'repair_first' || atDock;
  // A destroyed bridge blocks every jump; its emergency patch is free, so anyone would use it.
  if (s.ship.systems.bridge.integrity <= 0) s = act(s, { type: 'REPAIR', system: 'bridge' }) ?? s;
  for (const sys of ['weapons', 'shields', 'engines', 'life_support', 'reactor', 'medbay'] as SystemId[]) {
    const broken = s.ship.systems[sys].integrity <= 0;
    if (s.ship.systems[sys].integrity < 3 && (fixAll || broken || (!frugal && policy !== 'aggressive'))) {
      let n = act(s, { type: 'REPAIR', system: sys });
      while (n && n.ship.systems[sys].integrity < 3 && fixAll) {
        s = n;
        n = act(s, { type: 'REPAIR', system: sys });
      }
      if (n) s = n;
    }
  }
  // Treat anyone hurt (free with a powered medbay, otherwise supplies).
  for (const c of s.crew) {
    const cur = () => s.crew.find((x) => x.id === c.id)!;
    if (cur().status === 'dead') continue;
    const threshold = frugal ? 0.4 : 0.75;
    while (cur().hp < cur().hpMax * threshold || cur().status === 'down') {
      const n = act(s, { type: 'TREAT', crewId: c.id });
      if (!n) break;
      s = n;
    }
    if (cur().fatigue >= (atDock ? 1 : frugal ? 4 : 3)) s = act(s, { type: 'REST', crewId: c.id }) ?? s;
  }
  return setPower(s, POWER_PLAN[policy]);
}

// ---------------------------------------------------------------- docks

/** Shopping at a dock: essentials first, then the build's equipment. */
function shop(s: GameState, policy: PolicyId, bought: string[]): GameState {
  const buy = (a: GameAction, label: string) => {
    const n = act(s, a);
    if (n) {
      s = n;
      bought.push(label);
      return true;
    }
    return false;
  };
  if (s.debt) buy({ type: 'PAY_DEBT' }, 'debt');
  const hullTarget = policy === 'resource_preserving' ? 0.5 : policy === 'aggressive' ? 0.6 : 0.85;
  while (s.ship.hull < s.ship.hullMax * hullTarget && buy({ type: 'BUY', item: 'hull' }, 'hull'));
  // Campaign docks: enough to leave the sector (4) and reach the next dock (2); slice: 2.
  const fuelNeed = s.campaign ? 6 : 2;
  // Sell spare parts for fuel when scrap runs short, as a player would (DSQA04).
  while (s.inventory.fuel < fuelNeed && (buy({ type: 'BUY', item: 'fuel' }, 'fuel') || buy({ type: 'SELL', item: 'parts' }, 'sell-part')));
  // Campaign: six jumps to the next dock at the crew's real upkeep (dock stock still limits it).
  while (s.inventory.supplies < (s.campaign ? 6 * ceilCrewUpkeep(s) : 3) && buy({ type: 'BUY', item: 'supplies' }, 'supplies'));
  if (policy === 'repair_first') while (s.inventory.parts < 3 && buy({ type: 'BUY', item: 'parts' }, 'parts'));
  if (policy === 'defensive' || policy === 'explorer') buy({ type: 'BUY', item: 'recruit' }, 'recruit');
  // Equipment builds (CONTENT04): what each policy would want, if it can afford it.
  const want: Record<PolicyId, (id: string) => boolean> = {
    aggressive: (id) => !!WEAPONS[id] || UPGRADES[id]?.effect.kind === 'reactor_cap' || GEAR[id]?.effect.kind === 'first_attack_bonus',
    defensive: (id) => !!MODULES[id] || !!UPGRADES[id] || GEAR[id]?.effect.kind === 'evade_bonus',
    repair_first: (id) => !!CONSUMABLES[id] || GEAR[id]?.effect.kind === 'first_repair_bonus' || MODULES[id]?.effect.kind === 'repair_integrity',
    resource_preserving: () => false,
    explorer: () => false,
  };
  for (const [id, n] of Object.entries(dockStock(s))) {
    if (n < 1 || !isEnabled(ITEMS[id]) || !want[policy](id)) continue;
    if (buy({ type: 'BUY_ITEM', itemId: id }, `item:${id}`)) {
      if (WEAPONS[id] || MODULES[id] || UPGRADES[id]) s = act(s, { type: 'INSTALL_ITEM', itemId: id }) ?? s;
      if (GEAR[id]) {
        const wearer = s.crew.find((c) => c.status === 'ok' && (GEAR[id].effect.params.station ? c.station === GEAR[id].effect.params.station : true));
        if (wearer) s = act(s, { type: 'EQUIP_GEAR', itemId: id, crewId: wearer.id }) ?? s;
      }
    }
  }
  return s;
}

// ---------------------------------------------------------------- encounter choices and routes

const PREFS: Record<Exclude<PolicyId, 'explorer'>, string[]> = {
  aggressive: ['fight', 'sweep', 'pull', 'strip', 'mara_scan', 'probe', 'wasp', 'listen', 'destroy', 'restore', 'isolate', 'leave', 'skip'],
  defensive: ['fight', 'sweep', 'pull', 'rescue', 'mara_scan', 'ice', 'listen', 'restore', 'isolate', 'skip', 'leave'],
  repair_first: ['fight', 'sweep', 'pull', 'rescue', 'mara_scan', 'cut', 'ice', 'listen', 'restore', 'isolate', 'skip', 'leave'],
  resource_preserving: ['fight', 'sweep', 'skip', 'rescue', 'ice', 'listen', 'restore', 'isolate', 'leave'],
};

const ROUTES: Record<Exclude<PolicyId, 'explorer'>, string[]> = {
  aggressive: ['echo', 'ice', 'kappa', 'narrows', 'kestrel', 'lantern', 'tamsin'],
  defensive: ['tamsin', 'lantern', 'kappa', 'narrows', 'kestrel', 'ice', 'echo'],
  repair_first: ['tamsin', 'ice', 'lantern', 'kappa', 'narrows', 'kestrel', 'echo'],
  resource_preserving: ['tamsin', 'lantern', 'kappa', 'narrows', 'kestrel', 'ice', 'echo'],
};

function pickChoice(s: GameState, policy: PolicyId, rng: Rng): string | null {
  const choices = visibleChoices(s).filter((c) => legal(s, { type: 'CHOOSE', choiceId: c.id }));
  if (!choices.length) return null;
  // Everyone uses a free reveal before deciding: it costs nothing.
  const free = choices.find((c) => c.id === 'mara_scan' || c.id === 'listen');
  if (free) return free.id;
  if (policy === 'explorer') return choices[Math.floor(rng.next() * choices.length)].id;
  // A revealed failing probe is skipped by everyone except the aggressive policy.
  const order = PREFS[policy];
  const ranked = [...choices].sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
  if (ranked[0].id === 'probe' && policy !== 'aggressive' && s.encounter?.revealed.includes('probe') && (s.encounter.rolls.probe ?? 1) >= 0.5) {
    return ranked.find((c) => c.id !== 'probe')?.id ?? ranked[0].id;
  }
  return ranked[0].id;
}

function pickRoute(s: GameState, policy: PolicyId, rng: Rng): GameAction | null {
  const edges = SECTORS[s.sectorId].nodes[s.nodeId].edges;
  const options: GameAction[] = [];
  for (const e of edges) {
    if (policy === 'resource_preserving' || policy === 'explorer') {
      const t: GameAction = { type: 'JUMP', to: e.to, thrusters: true };
      if (legal(s, t)) options.push(t);
    }
    const j: GameAction = { type: 'JUMP', to: e.to };
    if (legal(s, j)) options.push(j);
  }
  if (!options.length) return null;
  if (policy === 'explorer') {
    const byTo = [...new Set(options.map((o) => (o as { to: string }).to))];
    const to = byTo[Math.floor(rng.next() * byTo.length)];
    return options.find((o) => (o as { to: string }).to === to)!;
  }
  const order = ROUTES[policy];
  return [...options].sort((a, b) => order.indexOf((a as { to: string }).to) - order.indexOf((b as { to: string }).to))[0];
}

// ---------------------------------------------------------------- a whole run

export function playRun(policy: PolicyId, difficulty: Difficulty, seed: number, mode: 'slice' | 'campaign' = 'slice'): RunResult {
  let s = newGame({ seed, difficulty, mode });
  const rng = new Rng(seed * 7919 + 17);
  const choices: string[] = [];
  const bought: string[] = [];
  let scrapAtDock: number | null = null;
  const docks: DockVisit[] = [];
  let combats = 0;
  let rounds = 0;
  let partsUsed = 0;
  let stalledFights = 0;
  let steps = 0;
  s = upkeep(s, policy, false);
  while (s.phase !== 'ended' && steps < MAX_STEPS) {
    steps++;
    if (s.phase === 'combat') {
      combats++;
      const f = fight(s, policy);
      s = f.s;
      rounds += f.rounds;
      partsUsed += f.partsUsed;
      if (f.stalled) stalledFights++;
      if (s.phase === 'combat') break; // did not finish: counted as stuck
      continue;
    }
    if (s.phase === 'encounter' && s.encounter && !s.encounter.done) {
      const node = SECTORS[s.sectorId].nodes[s.nodeId];
      if (node.kind === 'dock' && scrapAtDock === null) scrapAtDock = s.inventory.scrap;
      if (node.kind === 'dock' && !docks.some((d) => d.sector === s.sectorId)) docks.push({ sector: s.sectorId, fuel: s.inventory.fuel, supplies: s.inventory.supplies, scrap: s.inventory.scrap, parts: s.inventory.parts });
      if (node.kind === 'dock') {
        s = upkeep(s, policy, true);
        s = shop(s, policy, bought);
      }
      const id = pickChoice(s, policy, rng);
      if (id) {
        const n = act(s, { type: 'CHOOSE', choiceId: id });
        if (n) {
          choices.push(`${s.encounter?.id}:${id}`);
          s = n;
          continue;
        }
      }
      const left = act(s, { type: 'LEAVE' });
      if (left) {
        s = left;
        continue;
      }
      break;
    }
    if (s.phase === 'encounter') {
      const left = act(s, { type: 'LEAVE' });
      if (left) {
        s = left;
        continue;
      }
    }
    // Bridge: housekeeping, then move on (crossing into the next campaign sector first).
    s = upkeep(s, policy, SECTORS[s.sectorId].nodes[s.nodeId].kind === 'dock');
    const cross = act(s, { type: 'NEXT_SECTOR' });
    if (cross) {
      s = cross;
      continue;
    }
    const j = pickRoute(s, policy, rng);
    const next = j ? act(s, j) : null;
    if (next) {
      s = next;
      continue;
    }
    const tow = act(s, { type: 'TOW' });
    if (tow) {
      s = tow;
      continue;
    }
    break;
  }
  const r = s.result;
  return {
    policy,
    difficulty,
    seed,
    mode,
    docks,
    sectorsReached: s.campaign ? new Set(s.stats.route.map((id) => id.split(':')[0])).size : 1,
    endingVariant: r?.endingVariantId ?? null,
    outcome: r ? r.outcome : 'stuck',
    ending: r?.ending ?? null,
    cause: r?.cause ?? null,
    node: s.nodeId,
    hull: s.ship.hull,
    hullMax: s.ship.hullMax,
    hullLost: s.stats.hullLost,
    scrapAtDock,
    scrapEnd: s.inventory.scrap,
    fuelEnd: s.inventory.fuel,
    partsUsedInCombat: partsUsed,
    combats,
    combatRounds: rounds,
    stalledFights,
    retreats: s.stats.retreats,
    crewDead: s.crew.filter((c) => c.status === 'dead').length,
    choices,
    route: s.stats.route,
    bought,
    steps,
  };
}

// ---------------------------------------------------------------- combat arena

export interface ArenaResult {
  stalled: boolean;
  /** Still fighting at the round cap. */
  timeout: boolean;
  win: boolean;
  fled: boolean;
  lost: boolean;
  rounds: number;
  hullLost: number;
  partsUsed: number;
}

/**
 * One fight from a fresh standard ship against `enemyId`, with the given equipment fitted.
 * Used to compare items against the baseline Pulse Laser on equal terms.
 */
export function arenaFight(enemyId: string, seed: number, fit: { weapon?: string; module?: string; upgrade?: string; gear?: string }, policy: PolicyId = 'defensive', difficulty: Difficulty = 'standard'): ArenaResult {
  const s = newGame({ seed, difficulty });
  if (fit.weapon) s.equipment.weapon = fit.weapon;
  if (fit.module) s.equipment.utility = fit.module;
  if (fit.upgrade) {
    s.equipment.cargo[fit.upgrade] = 1;
  }
  if (fit.gear) {
    const g = GEAR[fit.gear];
    const wearer = s.crew.find((c) => (g.effect.params.station ? c.station === g.effect.params.station : c.station === 'weapons')) ?? s.crew[0];
    s.equipment.gear[wearer.id] = fit.gear;
  }
  let st = s;
  if (fit.upgrade) {
    // Install through the reducer at a dock so capacities are derived exactly as in play.
    st.nodeId = 'lantern';
    st.phase = 'encounter';
    st.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    st = act(st, { type: 'INSTALL_ITEM', itemId: fit.upgrade }) ?? st;
  }
  // Weapons that need power 2 get it; the plan for every fit is the same otherwise.
  st = setPower({ ...st, phase: 'bridge', encounter: null }, POWER_PLAN[policy]);
  if (fit.weapon && WEAPONS[fit.weapon].effect.params.power >= 2) st = setPower(st, { medbay: 0, engines: 1, weapons: 2 });
  if (fit.upgrade && UPGRADES[fit.upgrade]?.effect.kind === 'shield_regen') st = setPower(st, { medbay: 0, engines: 1, shields: 2 });
  if (fit.gear && GEAR[fit.gear].effect.kind === 'treat_bonus') st = setPower(st, { medbay: 1 });
  st.nodeId = 'narrows';
  st.phase = 'encounter';
  st.encounter = { id: 'ambush_narrows', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  st.ship.hull = st.ship.hullMax; // fill any new capacity: the arena compares fights, not refits
  st.ship.shield = Math.min(st.ship.shieldMax, st.ship.systems.shields.power * 2);
  const startHull = st.ship.hull;
  st.stats = { ...st.stats };
  const startParts = st.inventory.parts;
  startCombat(st, [], enemyId, new Rng(seed * 31 + 7));
  const f = fight(st, policy, 30);
  const end = f.s;
  const won = end.stats.enemiesDefeated > st.stats.enemiesDefeated;
  const lost = end.phase === 'ended' && end.result?.outcome === 'defeat';
  const retreated = end.stats.retreats > st.stats.retreats;
  return {
    stalled: f.stalled,
    timeout: end.phase === 'combat',
    win: won && !lost,
    // The enemy fled (or we retreated): no win, no loss.
    fled: !won && !lost && !retreated && end.phase !== 'combat' && end.phase !== 'ended',
    lost,
    rounds: f.rounds,
    hullLost: Math.max(0, startHull - end.ship.hull),
    partsUsed: Math.max(0, startParts - end.inventory.parts),
  };
}

export { freePower };
