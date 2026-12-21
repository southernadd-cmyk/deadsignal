/**
 * The game reducer: resolve(state, action) => next state + events. Pure: it works on a
 * copy, draws random numbers only from the seeded rng stored in the state, and never
 * touches the DOM. actionProblem() runs the same rules, so the UI can never offer an
 * action the engine would reject.
 */
import { directorArrive, directorJumpProblem, directorBattleArrive, recordDirectorBattleReport, freshDirector, directorChoose, directorEnterOptional, directorDepart, directorRouteContract, availableOptionalEpisodes, directorTravelChoice } from './storyDirector';
import { aapaFollowupEntries } from '../content/aapaFollowups';
import { freshStoryDispatch, dispatchNarrative, consumeOpportunity } from './storyDispatch';
import { freshNarrativeState, recordNarrativeTransition } from './storyHistory';
import { buyItem, equipGear, freshEquipment, removeGear, installItem, removeModule, removeUpgrade, sellItem } from './equipment';
import { poweredUpgrade } from './upgrades';
import { applyConsumable } from './consumables';
import { CREW_DEFS, PERKS, STARTING_CREW, makeCrew } from '../content/crew';
import { INTRODUCTION } from '../content/narrativeCrew';
import { PACK_CREW } from '../content/crewPack';
import { chooseStory, declineStory } from './stories';
import { speak } from './voice';
import { narrate, openingLines, say, talkProblem, nextTalk } from './narrative';
import { SECTORS } from '../content/sectors';
import { canQueue, commitRound, cpUsed } from './combat';
import {
  REACTOR_CAPACITY,
  SYSTEM_MAX_INTEGRITY,
  changeIntegrity,
  changeMorale,
  clampShip,
  clearHazard,
  hasHazard,
  hazardLabel,
  conscious,
  crewById,
  endRun,
  enforcePower,
  freePower,
  healCrew,
  living,
  log,
  maxPowerFor,
  powerUsed,
  reactorCapacity,
  skillBonusActive,
  systemWorking,
} from './core';
import { choose, encounterDef, startEncounter } from './encounter';
import { assignPools, enterNextSector, nextSectorProblem } from './campaign';
import { CAMPAIGN_ORDER } from '../content/campaign';
import { PRICES, STOCK, purchaseCost, shopPrice, stockLeft } from './shop';
import { MAX_CREW } from './encounter';
import { Rng, hashSeed } from './rng';
import { edgeTo, isDockHere, cheapestJump, strandedState, thrustersProblem, travelAlong, jumpFuelCost } from './travel';
import {
  type Difficulty,
  type GameAction,
  type GameEvent,
  type GameState,
  type ResolveResult,
  type ShopItem,
  type StationId,
  SCHEMA_VERSION,
  SYSTEM_IDS,
  SYSTEM_NAMES,
  STATION_ROLE,
} from './types';

export interface NewGameOptions {
  seed: number | string;
  difficulty: Difficulty;
  tutorial?: boolean;
  /** 'campaign': the three CONTENT06 sectors. Default: the one-sector Drift expedition. */
  mode?: 'slice' | 'campaign' | 'aapa';
}

export { PRICES, STOCK, shopPrice, stockLeft, purchaseCost };
export const DOCK_RECRUIT = 'sana';
/**
 * Who can be hired at this dock: Sana at Lantern Yard (the slice), Rafi at campaign docks
 * (CONTENT02's "maintenance tender at a supply dock", same 8-scrap price). Sana joins the
 * campaign through her CONTENT01 rescue instead. AAPA offers Sana at the supply dock and Elias at the registry.
 */
export function dockRecruit(s: GameState): string {
  if(s.sectorId==='aapa_corridor'&&s.nodeId==='aapa:registry')return 'elias';
  return s.campaign ? 'rafi' : DOCK_RECRUIT;
}
export const TOW = { fuel: 2, scrap: 4 };

export function newGame(opts: NewGameOptions): GameState {
  const seed = typeof opts.seed === 'string' ? hashSeed(opts.seed) : opts.seed >>> 0;
  const campaign = opts.mode === 'campaign' && !opts.tutorial;
  const aapa=opts.mode==='aapa'&&!opts.tutorial;
  const sector = aapa ? SECTORS.aapa_corridor : campaign ? SECTORS[CAMPAIGN_ORDER[0]] : SECTORS.drift;
  const d = opts.difficulty;
  const inv = { fuel: 8, supplies: 8, scrap: 6, parts: 3 };
  if (d === 'story' || d === 'relaxed') {
    inv.fuel += 4;
    inv.supplies += 4;
    inv.scrap += 4;
  } else if (d === 'hard') inv.supplies -= 2;
  const systems = Object.fromEntries(SYSTEM_IDS.map((id) => [id, { integrity: 3, power: 0 }])) as GameState['ship']['systems'];
  systems.weapons.power = 2;
  systems.shields.power = 1;
  systems.engines.power = 2;
  systems.life_support.power = 1;
  const crew = STARTING_CREW.map(makeCrew);
  crew[0].station = 'bridge';
  crew[1].station = 'engines';
  crew[2].station = 'weapons';
  const s: GameState = {
    schemaVersion: SCHEMA_VERSION,
    seed,
    rngState: seed,
    runId: `${seed.toString(36)}-${d}${opts.tutorial ? '-t' : ''}`,
    difficulty: d,
    tutorial: !!opts.tutorial,
    phase: 'bridge',
    turn: 0,
    sectorId: sector.id,
    nodeId: sector.start,
    visited: [sector.start],
    ship: {
      name: 'Wayfarer',
      hull: 30,
      hullMax: 30,
      shield: 4,
      shieldMax: 4,
      oxygen: 10,
      oxygenMax: 10,
      systems,
      shedOrder: ['medbay', 'weapons', 'engines', 'shields', 'life_support'],
      fires: [],
      breaches: [],
    },
    crew,
    inventory: inv,
    debt: 0,
    equipment: freshEquipment(),
    towUsed: false,
    factionStanding: { authority: 0, haulers: 0, choir: 0 },
    clues: [],
    encounter: null,
    combat: null,
    log: [],
    result: null,
    stats: { jumps: 0, fuelUsed: 0, suppliesUsed: 0, scrapEarned: 0, enemiesDefeated: 0, retreats: 0, hullLost: 0, route: [sector.start] },
    claimed: [],
    recruitsTaken: [],
    storyFlags: [],
    stories: {},
    trust: {},
    joinedAt: {},
    voice: { n: {}, at: {} },
    narrative: [],
    storyHistory: freshNarrativeState(),
    storyDispatch: freshStoryDispatch(),
    director: aapa ? freshDirector() : null,
    campaign: campaign ? { assigned: {}, used: [] } : null,
  };
  if(aapa){s.log.push({turn:0,text:'Orbital Area-11. An expedition brief awaits on the mission computer.',tone:'info'});return s;}
  if (campaign) {
    s.log.push({ turn: 0, text: `${sector.name}: ${sector.goal}`, tone: 'info' });
    assignPools(s, sector.id);
    const rng = new Rng(s.rngState);
    startEncounter(s, [], sector.nodes[sector.start].encounter!, rng);
    s.rngState = rng.state;
    return s;
  }
  s.log.push({
    turn: 0,
    text: 'Cinder Station falls behind. The transmission repeats: a relay that should be dead, calling from Kappa-7.',
    tone: 'info',
  });
  return s;
}

export function resolve(state: GameState, action: GameAction): ResolveResult {
  if (state.phase === 'ended') return { state, events: [], error: 'The expedition is over.' };
  const s: GameState = structuredClone(state);
  // Acknowledgement is a pure persisted narrative transaction, not a physical
  // turn. Do not run travel arrival, hazard, RNG, reward or recovery effects.
  if(action.type==='DIRECTOR_FOLLOWUP'){
    if(!Number.isSafeInteger(action.sourceSequence)||!aapaFollowupEntries(s).some(e=>e.sourceSequence===action.sourceSequence&&e.canAcknowledge)||!consumeOpportunity(s,action.sourceSequence))return {state,events:[],error:'Follow-up unavailable.'};
    return {state:s,events:[],error:null};
  }
  const rng = new Rng(s.rngState);
  const events: GameEvent[] = [];
  const error = apply(s, action, events, rng);
  if (error) return { state, events: [], error };
  if(action.type!=='DIRECTOR_CHOOSE')s.rngState = rng.state;
  clampShip(s);
  if(s.difficulty==='relaxed' && s.phase==='bridge'){
    for(const id of ['bridge','reactor'] as const)if(s.ship.systems[id].integrity===0){changeIntegrity(s,events,id,1);log(s,events,`Relaxed mode: emergency ${SYSTEM_NAMES[id]} repair.`, 'good');}
    const needed=cheapestJump(s);
    if(needed!==null && s.inventory.fuel<needed){const amount=needed-s.inventory.fuel;s.inventory.fuel+=amount;log(s,events,`Relaxed mode: emergency fuel delivery +${amount}.`,'good');}
  }
  if (strandedState(s) === 'stranded') {
    endRun(s, events, 'defeat', null, 'stranded');
  }
  if (!s.director){if (s.phase !== 'ended') narrate(state, s, events);speak(state, s, action, events);}
  recordNarrativeTransition(state, s, action);
  if(action.type==='COMMIT')recordDirectorBattleReport(state,s);
  dispatchNarrative(s);
  directorArrive(s);
  directorBattleArrive(s);
  return { state: s, events, error: null };
}

/** Why an action is not allowed right now, or null if it is legal. */
export function actionProblem(state: GameState, action: GameAction): string | null {
  return resolve(state, action).error;
}

function notInCombat(s: GameState): string | null {
  if (s.phase === 'combat') return 'Not during combat. Use combat orders instead.';
  return null;
}

function bestCrew(s: GameState, skill: 'engineering' | 'medicine'): ReturnType<typeof crewById> {
  return conscious(s)
    .filter((c) => skillBonusActive(c, skill))
    .sort((a, b) => b.skills[skill] - a.skills[skill])[0];
}

function apply(s: GameState, a: Exclude<GameAction,{type:'DIRECTOR_FOLLOWUP'}>, events: GameEvent[], rng: Rng): string | null {
  switch (a.type) {
    case 'DIRECTOR_CHOOSE': {
      if(s.sectorId!=='aapa_corridor')return 'Narrative campaign unavailable.';
      const r=directorChoose(s,a.choiceId);if(r.error)return r.error;
      Object.assign(s,r.state);if(r.result)log(s,events,r.result);return null;
    }
    case 'DIRECTOR_OPTIONAL': {
      if(s.sectorId!=='aapa_corridor'||!availableOptionalEpisodes(s).includes(a.episodeId))return 'Episode unavailable.';
      Object.assign(s,directorEnterOptional(s,a.episodeId));return null;
    }
    case 'DIRECTOR_DEPART': {
      if(directorTravelChoice(s)?.id!==a.choiceId)return 'Departure unavailable.';
      Object.assign(s,directorDepart(s,a.choiceId));return null;
    }
    case 'DIRECTOR_CONTRACT': {
      if(s.sectorId!=='aapa_corridor'||s.director?.cursor.node!=='vault.contract_gate'||s.phase!=='bridge'||s.ship.fires.length||s.ship.breaches.length)return 'Contract review unavailable.';
      Object.assign(s,directorRouteContract(s));return null;
    }
    case 'OPENING_DONE':
      if(s.director)return 'Use the mission computer for the opening brief.';
      {
      if (s.tutorial || s.stats.jumps > 0 || s.narrative.includes('opening') || s.visited.length > 1) return 'Opening is not available.';
      say(s, events, 'opening', openingLines(s));
      return null;
    }
    case 'TALK': {
      const p = talkProblem(s, a.crewId);
      if (p) return p;
      const t = nextTalk(s, a.crewId)!;
      say(s, events, `talk:${a.crewId}:${t.index}`, t.lines);
      s.narrative.push(`talktalk:${a.crewId}:${s.sectorId}`);
      return null;
    }
    case 'JUMP': {
      const storyProblem = directorJumpProblem(s, a.to);
      if (storyProblem) return storyProblem;
      if (s.phase !== 'bridge') return s.phase === 'combat' ? 'You cannot jump away mid-combat; use Retreat.' : 'Finish or leave the current encounter first.';
      const edge = edgeTo(s, a.to);
      if (!edge) return 'No route to that location from here.';
      if (s.ship.systems.bridge.integrity <= 0) return 'The bridge is destroyed: repair it before jumping.';
      if (a.thrusters) {
        const tp = thrustersProblem(s, edge);
        if (tp) return tp;
      }
      const { fuel } = jumpFuelCost(s, edge, !!a.thrusters);
      if (s.inventory.fuel < fuel) return `Needs ${fuel} fuel (you have ${s.inventory.fuel}).`;
      travelAlong(s, events, a.to, rng, { thrusters: !!a.thrusters });
      return null;
    }
    case 'CHOOSE':
      return choose(s, events, a.choiceId, rng);
    case 'LEAVE': {
      if (s.phase !== 'encounter' || !s.encounter) return 'Nothing to leave.';
      const def = encounterDef(s)!;
      const shop = def.scenes[s.encounter.sceneId].shop;
      if (!s.encounter.done && !shop) return 'Make a choice first. Every encounter offers a way to leave.';
      s.encounter.done = true;
      s.phase = 'bridge';
      log(s, events, shop ? 'You undock from the yard.' : 'Back on the bridge.');
      return null;
    }
    case 'STORY_CHOOSE':
      return chooseStory(s, events, a.storyId, a.choiceId, rng);
    case 'STORY_DECLINE':
      return declineStory(s, events, a.storyId);
    case 'NEXT_SECTOR': {
      const p = nextSectorProblem(s);
      if (p) return p;
      enterNextSector(s, events, rng);
      return null;
    }
    case 'REVISIT_DOCK': {
      if (s.phase !== 'bridge') return 'Only from the bridge.';
      if (!isDockHere(s) || !s.encounter) return 'There is no dock here.';
      s.encounter.done = false;
      s.phase = 'encounter';
      log(s, events, 'You dock again.');
      return null;
    }
    case 'SET_POWER': {
      const nc = notInCombat(s);
      if (nc) return nc;
      const sys = s.ship.systems[a.system];
      const max = maxPowerFor(s, a.system);
      if (a.power < 0 || a.power > max) return sys.integrity <= 0 ? `${SYSTEM_NAMES[a.system]} is destroyed.` : `${SYSTEM_NAMES[a.system]} takes 0–${max} power.`;
      const delta = a.power - sys.power;
      if (delta === 0) return 'No change.';
      if (delta > freePower(s)) return `Not enough reactor power: ${freePower(s)} free of ${reactorCapacity(s)}.`;
      sys.power = a.power;
      log(s, events, `${SYSTEM_NAMES[a.system]} power set to ${a.power}. Reactor ${powerUsed(s)}/${reactorCapacity(s)} in use.`);
      return null;
    }
    case 'ASSIGN': {
      const nc = notInCombat(s);
      if (nc) return nc;
      const c = crewById(s, a.crewId);
      if (!c || c.status === 'dead') return 'That crew member is not aboard.';
      if (c.status === 'down' && a.station) return `${c.name} is incapacitated and cannot be assigned.`;
      if (c.station === a.station) return 'Already assigned there.';
      if (a.station) {
        const other = s.crew.find((x) => x.station === a.station);
        if (other) {
          other.station = c.station;
          log(s, events, `${other.name} moves to ${other.station ? STATION_ROLE[other.station] : 'standby'}.`);
        }
      }
      c.station = a.station;
      log(s, events, `${c.name} assigned to ${a.station ? `${SYSTEM_NAMES[a.station]} (${STATION_ROLE[a.station]})` : 'standby (resting)'}.`);
      return null;
    }
    case 'REPAIR': {
      const nc = notInCombat(s);
      if (nc) return nc;
      const sys = s.ship.systems[a.system];
      if (sys.integrity >= SYSTEM_MAX_INTEGRITY) return `${SYSTEM_NAMES[a.system]} is not damaged.`;
      if (!conscious(s).length) return 'No conscious crew to make repairs.';
      if (s.inventory.parts < 1) {
        // A destroyed bridge (blocks jumps) or reactor (no power) always has its own
        // emergency patch each stop, so spending the general field patch elsewhere can
        // never leave the ship stuck (DSQA01).
        const critical = (a.system === 'bridge' || a.system === 'reactor') && sys.integrity === 0;
        const key = critical ? emergencyPatchKey(s, a.system as 'bridge' | 'reactor') : fieldPatchKey(s);
        if (s.difficulty!=='relaxed' && s.claimed.includes(key)) return 'No spare parts, and the field patch for this stop is used. Jump on, salvage parts or buy them at a dock.';
        if(!s.claimed.includes(key))s.claimed.push(key);
        changeIntegrity(s, events, a.system, 1);
        log(s, events, critical
          ? `Emergency patch on the destroyed ${SYSTEM_NAMES[a.system]} with no spare parts (+1). Power must be restored manually.`
          : `Field patch on ${SYSTEM_NAMES[a.system]} with no spare parts (+1${s.difficulty==='relaxed'?'':', once per stop'}). Power must be restored manually.`, 'good');
        return null;
      }
      const eng = bestCrew(s, 'engineering');
      s.inventory.parts -= 1;
      changeIntegrity(s, events, a.system, eng ? 2 : 1);
      log(s, events, `Repair used 1 spare part${eng ? ` (${eng.name}'s engineering restores 2)` : ''}. Power must be restored manually.`, 'good');
      return null;
    }
    case 'CONTROL_HAZARD': {
      const nc = notInCombat(s);
      if (nc) return nc;
      if (!hasHazard(s, a.system, a.hazard)) return `There is no ${hazardLabel(a.system, a.hazard).toLowerCase()}.`;
      const who = bestCrew(s, 'engineering') ?? conscious(s)[0];
      if (!who) return 'No conscious crew to do it.';
      clearHazard(s, events, a.system, a.hazard, who.name);
      return null;
    }
    case 'TREAT': {
      const nc = notInCombat(s);
      if (nc) return nc;
      const c = crewById(s, a.crewId);
      if (!c || c.status === 'dead') return 'That crew member cannot be treated.';
      if (c.hp >= c.hpMax) return `${c.name} is not hurt.`;
      const key = `treat:${s.turn}:${c.id}`;
      const free = systemWorking(s, 'medbay') && !s.claimed.includes(key);
      if (!free && s.inventory.supplies < 1) return 'Needs 1 supplies (the medbay is unpowered or already used for them here).';
      if (free) s.claimed.push(key);
      else s.inventory.supplies -= 1;
      const medic = bestCrew(s, 'medicine');
      log(s, events, free ? `Medbay treatment for ${c.name} (free once per crew member per stop).` : `Field treatment for ${c.name}: −1 supplies.`);
      // Sterile Medbay: +1 on normal Treat while the medbay is powered.
      healCrew(s, events, c, 3 + (medic ? 1 : 0) + (free ? poweredUpgrade(s, 'treat_bonus', 'medbay') : 0));
      return null;
    }
    case 'REST': {
      const nc = notInCombat(s);
      if (nc) return nc;
      const c = crewById(s, a.crewId);
      if (!c || c.status !== 'ok') return 'That crew member cannot rest right now.';
      if (c.fatigue <= 0) return `${c.name} is not fatigued.`;
      const docked = isDockHere(s);
      if (!docked && s.inventory.supplies < 1) return 'Resting away from a dock needs 1 supplies.';
      if (!docked) s.inventory.supplies -= 1;
      const before = c.fatigue;
      c.fatigue = docked ? 0 : Math.max(0, c.fatigue - 2);
      log(s, events, `${c.name} rests${docked ? ' at the dock' : ' (−1 supplies)'}: fatigue ${before} → ${c.fatigue}.`, 'good');
      const shoreKey = `shore:${s.turn}:${c.id}`;
      if (docked && !s.claimed.includes(shoreKey)) {
        s.claimed.push(shoreKey);
        changeMorale(s, events, c, 1);
      }
      return null;
    }
    case 'LEVEL_UP': {
      const c = crewById(s, a.crewId);
      if (!c || c.status === 'dead') return 'Not aboard.';
      if (c.pendingLevelUps < 1) return `${c.name} has no level-up waiting.`;
      if ('skill' in a.pick) {
        if (c.skills[a.pick.skill] >= 5) return 'That skill is already at the maximum (5).';
        c.skills[a.pick.skill] += 1;
        log(s, events, `${c.name} improves ${a.pick.skill} to ${c.skills[a.pick.skill]}.`, 'good');
      } else {
        if (c.perks.includes(a.pick.perk)) return 'Already has that perk.';
        c.perks.push(a.pick.perk);
        log(s, events, `${c.name} learns ${PERKS[a.pick.perk].name}.`, 'good');
      }
      c.pendingLevelUps -= 1;
      c.level += 1;
      return null;
    }
    case 'BUY':
      return buy(s, events, a.item, a.qty ?? 1);
    case 'SELL': {
      const err = shopOpen(s);
      if (err) return err;
      if (s.inventory.parts < 1) return 'No spare parts to sell.';
      s.inventory.parts -= 1;
      s.inventory.scrap += PRICES.sellParts;
      log(s, events, `Sold 1 spare part for ${PRICES.sellParts} scrap.`);
      return null;
    }
    case 'BUY_ITEM':
      return buyItem(s, events, a.itemId, shopOpen);
    case 'SELL_ITEM':
      return sellItem(s, events, a.itemId, shopOpen);
    case 'INSTALL_ITEM':
      return installItem(s, events, a.itemId, shopOpen);
    case 'USE_ITEM': {
      if (s.phase !== 'bridge') return s.phase === 'combat' ? 'In combat, use items as an order (Ship operations).' : 'Items can be used from the bridge.';
      if (!conscious(s).length) return 'Nobody is conscious to use it.';
      return applyConsumable(s, events, a.itemId, { targetId: a.targetId, system: a.system }, 'bridge');
    }
    case 'EQUIP_GEAR':
      return equipGear(s, events, a.itemId, a.crewId, shopOpen);
    case 'REMOVE_ITEM':
      if (a.slot === 'gear') return removeGear(s, events, a.crewId, shopOpen);
      return a.slot === 'upgrade' ? removeUpgrade(s, events, a.itemId, shopOpen) : removeModule(s, events, shopOpen);
    case 'PAY_DEBT': {
      const err = shopOpen(s);
      if (err) return err;
      if (!s.debt) return 'You owe nothing.';
      if (s.inventory.scrap < s.debt) return `Needs ${s.debt} scrap.`;
      s.inventory.scrap -= s.debt;
      log(s, events, `Paid ${s.debt} scrap of tow debt.`);
      s.debt = 0;
      return null;
    }
    case 'TOW': {
      if (s.phase !== 'bridge') return 'Only from the bridge.';
      if (s.towUsed) return 'The emergency tow has already been used this run.';
      if (strandedState(s) !== 'tow') return 'You are not stranded.';
      s.towUsed = true;
      s.inventory.fuel += TOW.fuel;
      const paid = Math.min(s.inventory.scrap, TOW.scrap);
      s.inventory.scrap -= paid;
      s.debt += TOW.scrap - paid;
      log(s, events, `Emergency tow: +${TOW.fuel} fuel, −${paid} scrap${s.debt ? `, ${s.debt} scrap owed at the next dock` : ''}.`, 'warn');
      return null;
    }
    case 'QUEUE': {
      const err = canQueue(s, a.order);
      if (err) return err;
      s.combat!.queued.push(a.order);
      return null;
    }
    case 'UNDO':
      if (!s.combat || s.phase !== 'combat') return 'Not in combat.';
      if (!s.combat.queued.length) return 'No orders to undo.';
      s.combat.queued.pop();
      return null;
    case 'CLEAR_ORDERS':
      if (!s.combat || s.phase !== 'combat') return 'Not in combat.';
      if (!s.combat.queued.length) return 'No orders to clear.';
      s.combat.queued = [];
      return null;
    case 'COMMIT':
      return commitRound(s, events, rng);
  }
}

export function fieldPatchKey(s: GameState): string {
  return `patch:${s.turn}`;
}

export function emergencyPatchKey(s: GameState, system: 'bridge' | 'reactor'): string {
  return `patch:${s.turn}:${system}`;
}

export function shopOpen(s: GameState): string | null {
  if (s.phase !== 'encounter' || !s.encounter) return 'Not docked.';
  const def = encounterDef(s)!;
  if (!def.scenes[s.encounter.sceneId].shop) return 'Not docked.';
  return null;
}

function buy(s: GameState, events: GameEvent[], item: ShopItem, qty: number): string | null {
  const err = shopOpen(s);
  if (err) return err;
  if (s.debt) return `Pay your ${s.debt} scrap tow debt first.`;
  if (qty < 1) return 'Nothing to buy.';
  if (stockLeft(s, item) < qty) return `The yard has only ${stockLeft(s, item)} left.`;
  if (item === 'hull' && s.ship.hull + qty > s.ship.hullMax) return `Hull can take only ${s.ship.hullMax - s.ship.hull} more repair.`;
  if (item === 'recruit') {
    const who = dockRecruit(s);
    if (s.recruitsTaken.includes(who) || s.crew.some((c) => c.id === who)) return `${CREW_DEFS[who].name} is already with you.`;
    if (living(s).length >= MAX_CREW) return `The crew is full (${MAX_CREW}).`;
  }
  const total = purchaseCost(s, item, qty);
  if (s.inventory.scrap < total) return `Costs ${total} scrap (you have ${s.inventory.scrap}).`;
  s.inventory.scrap -= total;
  s.encounter!.bought[item] = (s.encounter!.bought[item] ?? 0) + qty;
  switch (item) {
    case 'fuel':
      s.inventory.fuel += qty;
      break;
    case 'supplies':
      s.inventory.supplies += qty;
      break;
    case 'parts':
      s.inventory.parts += qty;
      break;
    case 'hull':
      s.ship.hull += qty;
      break;
    case 'recruit':
      s.crew.push(makeCrew(dockRecruit(s)));
      s.recruitsTaken.push(dockRecruit(s));
      s.joinedAt[dockRecruit(s)] = s.visited.length;
      joinedLine(s, events, dockRecruit(s));
      break;
  }
  const what = item === 'recruit' ? `${CREW_DEFS[dockRecruit(s)].name} joins the crew` : item === 'hull' ? `${qty} hull repaired` : `${qty} ${item === 'parts' ? 'spare parts' : item}`;
  log(s, events, `Bought: ${what} for ${total} scrap.`, 'good');
  return null;
}

/** CONTENT02 `joined` line, said once when someone actually joins. */
function joinedLine(s: GameState, events: GameEvent[], id: string): void {
  say(s, events, `intro:${id}`, INTRODUCTION[id] ?? []);
  const line = PACK_CREW[id]?.dialogue.joined;
  if (line) log(s, events, `${CREW_DEFS[id].name}: "${line}"`, 'info');
}

export function cpLeft(s: GameState): number {
  return s.combat ? 2 - cpUsed(s.combat) : 0;
}

export { REACTOR_CAPACITY, enforcePower, STATION_ROLE };
export type { StationId };
