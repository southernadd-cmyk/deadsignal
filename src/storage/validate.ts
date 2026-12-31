/**
 * Deep save validation (DSQA02). Every nested object a save carries is checked for type,
 * range and reference integrity before the game trusts it, so a malformed save is shown
 * on the recovery screen instead of crashing or corrupting a run later.
 */
import { CONSUMABLES, GEAR, ITEMS, LIMITS, MODULES, UPGRADES, WEAPONS } from '../content/equipment';
import { derivedCaps } from '../engine/upgrades';
import { ENCOUNTERS } from '../content/encounters';
import { ENEMIES } from '../content/enemies';
import { CREW_DEFS, PERKS, TRAITS } from '../content/crew';
import { STORIES } from '../content/stories';
import { VOICE_LINES } from '../content/voice';
import { SECTORS } from '../content/sectors';
import { CAMPAIGN, CAMPAIGN_ORDER, ENDING_VARIANTS } from '../content/campaign';
import { MAX_POWER, POWERED, SKILLS, STATIONS, SYSTEM_IDS, type GameState } from '../engine/types';

import { OPPORTUNITY_KINDS, opportunityRule } from '../engine/storyDispatch';
import { HISTORY_KINDS, engineeringEventText } from '../engine/storyHistory';

import { AAPA_SECTOR_ID, STORY_TRAVEL_LEGS } from '../content/aapaRoute';
import { directorProblem, directorPersistenceProblem } from '../engine/storyDirector';

class Bad extends Error {}

type Obj = Record<string, unknown>;

function fail(path: string, what: string): never {
  throw new Bad(`${path}: ${what}.`);
}
function obj(v: unknown, path: string): Obj {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(path, 'missing or not an object');
  return v as Obj;
}
function arr(v: unknown, path: string): unknown[] {
  if (!Array.isArray(v)) fail(path, 'missing or not a list');
  return v;
}
function int(v: unknown, path: string, min = -Infinity, max = Infinity): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) fail(path, 'not a whole number');
  if (v < min || v > max) fail(path, `out of range (${min}–${max})`);
  return v;
}
function num(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'not a number');
  return v;
}
function str(v: unknown, path: string): string {
  if (typeof v !== 'string') fail(path, 'not text');
  return v;
}
function bool(v: unknown, path: string): boolean {
  if (typeof v !== 'boolean') fail(path, 'not true/false');
  return v;
}
function oneOf<T extends string>(v: unknown, allowed: readonly T[], path: string): T {
  if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) fail(path, `unknown value ${JSON.stringify(v)}`);
  return v as T;
}
function strList(v: unknown, path: string): string[] {
  return arr(v, path).map((x, i) => str(x, `${path}[${i}]`));
}
function uniqueIds<T extends string>(v: unknown, allowed: readonly T[], path: string): T[] {
  const list = arr(v, path).map((x, i) => oneOf(x, allowed, `${path}[${i}]`));
  if (new Set(list).size !== list.length) fail(path, 'has duplicates');
  return list;
}

const PHASES = ['bridge', 'encounter', 'combat', 'ended'] as const;
const DIFFS = ['relaxed', 'story', 'standard', 'hard'] as const;
const TONES = ['info', 'good', 'bad', 'warn'] as const;
const CLUES = ['relay_log', 'echo_map', 'crew_manifest', 'source_key'] as const;
const STATUS = ['ok', 'down', 'dead'] as const;
const INTENTS = ['attack', 'recharge', 'repair', 'flee'] as const;
const ORDERS = ['fire', 'brace', 'evade', 'scan', 'divert', 'repair', 'control', 'treat', 'retreat', 'module', 'item'] as const;
const FACTIONS = ['authority', 'haulers', 'choir'] as const;
const RES = ['fuel', 'supplies', 'scrap', 'parts'] as const;

function ship(v: unknown): void {
  const sh = obj(v, 'ship');
  str(sh.name, 'ship.name');
  const hullMax = int(sh.hullMax, 'ship.hullMax', 1);
  int(sh.hull, 'ship.hull', 0, hullMax);
  const shieldMax = int(sh.shieldMax, 'ship.shieldMax', 0);
  int(sh.shield, 'ship.shield', 0, shieldMax + 1);
  const oxyMax = int(sh.oxygenMax, 'ship.oxygenMax', 1);
  int(sh.oxygen, 'ship.oxygen', 0, oxyMax);
  const systems = obj(sh.systems, 'ship.systems');
  for (const id of SYSTEM_IDS) {
    const sys = obj(systems[id], `ship.systems.${id}`);
    int(sys.integrity, `ship.systems.${id}.integrity`, 0, 3);
    int(sys.power, `ship.systems.${id}.power`, 0, (MAX_POWER as Record<string, number>)[id] ?? 0);
  }
  const shed = uniqueIds(sh.shedOrder, POWERED, 'ship.shedOrder');
  if (shed.length !== POWERED.length) fail('ship.shedOrder', 'must list every powered system once');
  uniqueIds(sh.fires, SYSTEM_IDS, 'ship.fires');
  uniqueIds(sh.breaches, SYSTEM_IDS, 'ship.breaches');
}

function crew(v: unknown): void {
  const list = arr(v, 'crew');
  if (list.length < 1 || list.length > 6) fail('crew', 'must have 1–6 members');
  const ids = new Set<string>();
  const stations = new Set<string>();
  list.forEach((x, i) => {
    const p = `crew[${i}]`;
    const c = obj(x, p);
    const id = str(c.id, `${p}.id`);
    if (ids.has(id)) fail(`${p}.id`, 'duplicate crew id');
    ids.add(id);
    for (const k of ['name', 'role', 'portrait', 'bio']) str(c[k], `${p}.${k}`);
    oneOf(c.trait, Object.keys(TRAITS), `${p}.trait`);
    const hpMax = int(c.hpMax, `${p}.hpMax`, 1);
    int(c.hp, `${p}.hp`, 0, hpMax);
    int(c.morale, `${p}.morale`, 0, 5);
    int(c.fatigue, `${p}.fatigue`, 0, 5);
    int(c.level, `${p}.level`, 1, 5);
    int(c.xp, `${p}.xp`, 0);
    int(c.pendingLevelUps, `${p}.pendingLevelUps`, 0, 4);
    const skills = obj(c.skills, `${p}.skills`);
    for (const k of SKILLS) int(skills[k], `${p}.skills.${k}`, 0, 5);
    uniqueIds(c.perks, Object.keys(PERKS), `${p}.perks`);
    const status = oneOf(c.status, STATUS, `${p}.status`);
    int(c.downRounds, `${p}.downRounds`, 0);
    int(c.downJumps, `${p}.downJumps`, 0);
    if (c.station !== null) {
      const st = oneOf(c.station, STATIONS, `${p}.station`);
      if (status === 'dead') fail(`${p}.station`, 'dead crew cannot hold a station');
      if (stations.has(st)) fail(`${p}.station`, 'two crew on one station');
      stations.add(st);
    }
    if (status === 'down' && c.hp !== 0) fail(`${p}.hp`, 'incapacitated crew must have 0 HP');
    strList(c.usedThisSector, `${p}.usedThisSector`);
    strList(c.usedThisEncounter, `${p}.usedThisEncounter`);
  });
}

function encounter(v: unknown): void {
  const e = obj(v, 'encounter');
  const id = str(e.id, 'encounter.id');
  const def = ENCOUNTERS[id];
  if (!def) fail('encounter.id', `unknown encounter ${JSON.stringify(id)}`);
  const scene = str(e.sceneId, 'encounter.sceneId');
  if (!def.scenes[scene]) fail('encounter.sceneId', `unknown scene ${JSON.stringify(scene)}`);
  const rolls = obj(e.rolls, 'encounter.rolls');
  for (const [k, r] of Object.entries(rolls)) {
    const n = num(r, `encounter.rolls.${k}`);
    if (n < 0 || n >= 1) fail(`encounter.rolls.${k}`, 'out of range (0–1)');
  }
  strList(e.revealed, 'encounter.revealed');
  if (e.resultText !== null) str(e.resultText, 'encounter.resultText');
  bool(e.done, 'encounter.done');
  const bought = obj(e.bought, 'encounter.bought');
  for (const [k, n] of Object.entries(bought)) int(n, `encounter.bought.${k}`, 0);
}

function combat(v: unknown): void {
  const c = obj(v, 'combat');
  const e = obj(c.enemy, 'combat.enemy');
  const defId = str(e.defId, 'combat.enemy.defId');
  if (!ENEMIES[defId]) fail('combat.enemy.defId', `unknown enemy ${JSON.stringify(defId)}`);
  str(e.name, 'combat.enemy.name');
  const hullMax = int(e.hullMax, 'combat.enemy.hullMax', 1);
  int(e.hull, 'combat.enemy.hull', 0, hullMax);
  const shieldMax = int(e.shieldMax, 'combat.enemy.shieldMax', 0);
  int(e.shield, 'combat.enemy.shield', 0, shieldMax);
  const es = obj(e.systems, 'combat.enemy.systems');
  for (const k of ['weapons', 'engines', 'shields']) int(es[k], `combat.enemy.systems.${k}`, 0, 3);
  int(c.round, 'combat.round', 1);
  int(c.patternIndex, 'combat.patternIndex', 0);
  const it = obj(c.intent, 'combat.intent');
  oneOf(it.kind, INTENTS, 'combat.intent.kind');
  str(it.name, 'combat.intent.name');
  int(it.damage, 'combat.intent.damage', 0);
  if (it.target !== null) oneOf(it.target, SYSTEM_IDS, 'combat.intent.target');
  int(it.systemDamage, 'combat.intent.systemDamage', 0, 3);
  int(it.amount, 'combat.intent.amount', 0);
  if (it.hazard !== null && it.hazard !== undefined) oneOf(it.hazard, ['fire', 'breach'] as const, 'combat.intent.hazard');
  bool(it.interruptible, 'combat.intent.interruptible');
  str(it.note, 'combat.intent.note');
  for (const k of ['heavy', 'voluntary'] as const) if (it[k] !== undefined) bool(it[k], `combat.intent.${k}`);
  if (it.reason !== undefined) str(it.reason, 'combat.intent.reason');
  if (it.shieldStops !== undefined) int(it.shieldStops, 'combat.intent.shieldStops', 0);
  str(c.encounterKey, 'combat.encounterKey');
  const ai = obj(c.ai, 'combat.ai');
  for (const k of ['lastHeavyRound', 'lastRechargeRound', 'lastRepairRound']) int(ai[k], `combat.ai.${k}`, -999);
  for (const k of ['voluntaryRepairs', 'consecutiveAttacks']) int(ai[k], `combat.ai.${k}`, 0);
  int(c.revealedThrough, 'combat.revealedThrough', 0);
  const q = arr(c.queued, 'combat.queued');
  if (q.length > 2) fail('combat.queued', 'more orders than command points');
  q.forEach((o, i) => {
    const ord = obj(o, `combat.queued[${i}]`);
    oneOf(ord.kind, ORDERS, `combat.queued[${i}].kind`);
    if (ord.weapon !== undefined && !(str(ord.weapon, `combat.queued[${i}].weapon`) in WEAPONS)) fail(`combat.queued[${i}].weapon`, 'unknown weapon');
    if (ord.kind === 'module' && !(str(ord.module, `combat.queued[${i}].module`) in MODULES)) fail(`combat.queued[${i}].module`, 'unknown module');
    if (ord.kind === 'item' && !(str(ord.item, `combat.queued[${i}].item`) in CONSUMABLES)) fail(`combat.queued[${i}].item`, 'unknown item');
  });
  int(c.markExpiresRound, 'combat.markExpiresRound', 0);
  int(c.weaponReadyRound, 'combat.weaponReadyRound', 0);
  int(c.markBonus, 'combat.markBonus', 0, 9);
  int(c.moduleUses, 'combat.moduleUses', 0, 9);
  int(c.moduleReadyRound, 'combat.moduleReadyRound', 0);
  for (const id of strList(c.upgradeUsed, 'combat.upgradeUsed')) {
    // Upgrade ids, or once-per-fight gear flags written as itemId@crewId.
    if (!(id in UPGRADES) && !(id.split('@')[0] in GEAR && id.includes('@'))) fail('combat.upgradeUsed', `unknown upgrade or gear flag ${id}`);
  }
  bool(c.patchUsed, 'combat.patchUsed');
  const rw = obj(c.rewards, 'combat.rewards');
  for (const k of ['scrap', 'fuel', 'parts']) int(rw[k], `combat.rewards.${k}`, 0);
  strList(c.lastReport, 'combat.lastReport');
  strList(c.contributions, 'combat.contributions');
}

/** Returns null if the state is a valid current-schema game state, else the first problem found. */
export function deepValidate(x: unknown): string | null {
  try {
    const s = obj(x, 'save');
    int(s.schemaVersion, 'schemaVersion', 1);
    int(s.seed, 'seed', 0, 0xffffffff);
    int(s.rngState, 'rngState', 0, 0xffffffff);
    str(s.runId, 'runId');
    oneOf(s.difficulty, DIFFS, 'difficulty');
    bool(s.tutorial, 'tutorial');
    const phase = oneOf(s.phase, PHASES, 'phase');
    int(s.turn, 'turn', 0);
    const sectorId = str(s.sectorId, 'sectorId');
    const sector = SECTORS[sectorId];
    if (!sector) fail('sectorId', `unknown sector ${JSON.stringify(sectorId)}`);
    const nodeId = str(s.nodeId, 'nodeId');
    if (!sector.nodes[nodeId]) fail('nodeId', `unknown location ${JSON.stringify(nodeId)}`);
    // Campaign: sector must be a campaign sector, and visited may span the sectors crossed.
    const camp = s.campaign === undefined ? null : s.campaign;
    if (camp !== null) {
      if (!CAMPAIGN[sectorId]) fail('sectorId', 'not a campaign sector');
      const c = obj(camp, 'campaign');
      const assigned = obj(c.assigned, 'campaign.assigned');
      for (const [node, enc] of Object.entries(assigned)) {
        if (!Object.values(CAMPAIGN).some((i) => node in i.pools)) fail('campaign.assigned', `unknown pool ${JSON.stringify(node)}`);
        if (!ENCOUNTERS[str(enc, `campaign.assigned.${node}`)]) fail(`campaign.assigned.${node}`, 'unknown encounter');
      }
      for (const id of strList(c.used, 'campaign.used')) if (!ENCOUNTERS[id]) fail('campaign.used', `unknown encounter ${JSON.stringify(id)}`);
    } else if (CAMPAIGN[sectorId]) fail('campaign', 'missing for a campaign sector');
    const known = camp !== null ? (id: string) => CAMPAIGN_ORDER.some((k) => SECTORS[k].nodes[id]) : (id: string) => !!sector.nodes[id];
    arr(s.visited, 'visited').forEach((n, i) => {
      if (!known(str(n, `visited[${i}]`))) fail(`visited[${i}]`, 'unknown location');
    });
    ship(s.ship);
    crew(s.crew);
    const inv = obj(s.inventory, 'inventory');
    for (const k of RES) int(inv[k], `inventory.${k}`, 0);
    int(s.debt, 'debt', 0);
    const eq = obj(s.equipment, 'equipment');
    if (!(str(eq.weapon, 'equipment.weapon') in WEAPONS)) fail('equipment.weapon', 'unknown weapon');
    if (eq.utility !== null && !(str(eq.utility, 'equipment.utility') in MODULES)) fail('equipment.utility', 'unknown module');
    const ups = strList(eq.upgrades, 'equipment.upgrades');
    if (ups.length > LIMITS.upgradeSlots) fail('equipment.upgrades', `more than ${LIMITS.upgradeSlots} upgrades`);
    for (const id of ups) if (!(id in UPGRADES)) fail('equipment.upgrades', `unknown upgrade ${id}`);
    if (new Set(ups.map((id) => UPGRADES[id].slot)).size !== ups.length) fail('equipment.upgrades', 'two upgrades on one mount');
    strList(eq.discountSectors, 'equipment.discountSectors');
    const crewIds = new Set(((x as GameState).crew ?? []).map((c) => c.id));
    for (const [cid, gid] of Object.entries(obj(eq.gear, 'equipment.gear'))) {
      if (!crewIds.has(cid)) fail(`equipment.gear.${cid}`, 'not a crew member');
      if (!(str(gid, `equipment.gear.${cid}`) in GEAR)) fail(`equipment.gear.${cid}`, 'unknown gear');
    }
    strList(eq.gearUsed, 'equipment.gearUsed');
    const caps = derivedCaps(x as GameState);
    const shipCaps = (x as GameState).ship;
    if (shipCaps.hullMax !== caps.hull || shipCaps.shieldMax !== caps.shield || shipCaps.oxygenMax !== caps.oxygen) fail('ship', 'capacities do not match the installed upgrades');
    let units = 0;
    for (const [id, n] of Object.entries(obj(eq.cargo, 'equipment.cargo'))) {
      if (!(id in ITEMS)) fail(`equipment.cargo.${id}`, 'unknown item');
      units += int(n, `equipment.cargo.${id}`, 1, id in CONSUMABLES ? LIMITS.maxConsumableStack : Infinity);
    }
    if (units > LIMITS.unequippedItemUnits) fail('equipment.cargo', `more than ${LIMITS.unequippedItemUnits} items`);
    for (const [node, st] of Object.entries(obj(eq.stock, 'equipment.stock'))) {
      for (const [id, n] of Object.entries(obj(st, `equipment.stock.${node}`))) {
        if (!(id in ITEMS)) fail(`equipment.stock.${node}.${id}`, 'unknown item');
        int(n, `equipment.stock.${node}.${id}`, 0, 3);
      }
    }
    bool(s.towUsed, 'towUsed');
    const fs = obj(s.factionStanding, 'factionStanding');
    for (const k of FACTIONS) int(fs[k], `factionStanding.${k}`, -3, 3);
    uniqueIds(s.clues, CLUES, 'clues');
    if (s.encounter !== null) encounter(s.encounter);
    else if (phase === 'encounter') fail('encounter', 'missing during an encounter');
    if (s.combat !== null) {
      if (phase !== 'combat') fail('combat', 'present outside combat');
      combat(s.combat);
    } else if (phase === 'combat') fail('combat', 'missing during combat');
    arr(s.log, 'log').forEach((l, i) => {
      const e = obj(l, `log[${i}]`);
      int(e.turn, `log[${i}].turn`, 0);
      str(e.text, `log[${i}].text`);
      oneOf(e.tone, TONES, `log[${i}].tone`);
      if (e.speaker !== undefined && !CREW_DEFS[str(e.speaker, `log[${i}].speaker`)]) fail(`log[${i}].speaker`, 'unknown crew');
    });
    if (s.result !== null) {
      const r = obj(s.result, 'result');
      oneOf(r.outcome, ['victory', 'defeat'] as const, 'result.outcome');
      str(r.title, 'result.title');
      str(r.text, 'result.text');
      if (r.endingVariantId !== undefined && !ENDING_VARIANTS[str(r.endingVariantId, 'result.endingVariantId')]) fail('result.endingVariantId', 'unknown ending variant');
    } else if (phase === 'ended') fail('result', 'missing for a finished run');
    const st = obj(s.stats, 'stats');
    for (const k of ['jumps', 'fuelUsed', 'suppliesUsed', 'scrapEarned', 'enemiesDefeated', 'retreats', 'hullLost']) int(st[k], `stats.${k}`, 0);
    strList(st.route, 'stats.route');
    strList(s.claimed, 'claimed');
    strList(s.recruitsTaken, 'recruitsTaken');
    strList(s.storyFlags, 'storyFlags');
    const stories = obj(s.stories, 'stories');
    for (const [id, raw] of Object.entries(stories)) {
      const def = STORIES[id];
      if (!def) fail(`stories.${id}`, 'unknown story');
      const p = obj(raw, `stories.${id}`);
      oneOf(p.status, ['active', 'completed', 'declined', 'interrupted'] as const, `stories.${id}.status`);
      if (!def.scenes[str(p.sceneId, `stories.${id}.sceneId`)]) fail(`stories.${id}.sceneId`, 'unknown scene');
      arr(p.picks, `stories.${id}.picks`).forEach((k, i) => {
        const pk = obj(k, `stories.${id}.picks[${i}]`);
        const sc = def.scenes[str(pk.sceneId, `stories.${id}.picks[${i}].sceneId`)];
        if (!sc?.choices.some((c) => c.id === pk.choiceId)) fail(`stories.${id}.picks[${i}]`, 'unknown choice');
        str(pk.label, `stories.${id}.picks[${i}].label`);
      });
      if (p.result !== null) str(p.result, `stories.${id}.result`);
      if (p.doneAt !== null) int(p.doneAt, `stories.${id}.doneAt`, 0);
    }
    for (const [k, v] of Object.entries(obj(s.trust, 'trust'))) {
      const ids = k.split('__');
      if (ids.length !== 2 || ids[0] >= ids[1] || !CREW_DEFS[ids[0]] || !CREW_DEFS[ids[1]]) fail(`trust.${k}`, 'not a sorted crew pair');
      int(v, `trust.${k}`, -2, 2);
    }
    strList(s.narrative, 'narrative');
    const history = obj(s.storyHistory, 'storyHistory');
    int(history.version, 'storyHistory.version', 1, 1);
    oneOf(history.origin, ['new', 'migrated'] as const, 'storyHistory.origin');
    arr(history.events, 'storyHistory.events').forEach((raw,i)=>{
      const p = 'storyHistory.events['+i+']';
      const e = obj(raw,p);
      int(e.sequence,p+'.sequence',i+1,i+1);
      oneOf(e.kind,HISTORY_KINDS,p+'.kind');
      for(const k of ['subject','detail','node']) str(e[k],p+'.'+k);
      int(e.turn,p+'.turn',0,s.turn as number);
      if(e.kind==='engineering'&&!engineeringEventText(e.subject as string,e.detail as string))fail(p,'invalid engineering record');
    });
    const dispatch = obj(s.storyDispatch, 'storyDispatch');
    int(dispatch.version, 'storyDispatch.version', 1, 1);
    const historyEvents = (x as GameState).storyHistory.events;
    const cursor = int(dispatch.cursor, 'storyDispatch.cursor', historyEvents.length, historyEvents.length);
    const sources = new Set<number>();
    arr(dispatch.opportunities, 'storyDispatch.opportunities').forEach((raw,i)=>{
      const p = 'storyDispatch.opportunities['+i+']';
      const o = obj(raw,p);
      const seq = int(o.sourceSequence,p+'.sourceSequence',1,cursor);
      if(sources.has(seq))fail(p,'duplicate source event');
      sources.add(seq);
      const kind=oneOf(o.kind,OPPORTUNITY_KINDS,p+'.kind');
      if(opportunityRule(historyEvents[seq-1])?.kind!==kind)fail(p,'source event does not match opportunity');
      const due=int(o.dueJump,p+'.dueJump',0);
      const status=oneOf(o.status,['pending','ready','consumed'] as const,p+'.status');
      if(status!=='pending'&&due>(x as GameState).stats.jumps)fail(p,'premature readiness');
    });
    if(s.director!==null){
      const problem=directorProblem(s.director as NonNullable<GameState['director']>);
      if(problem)fail('director',problem);
      const persistence=directorPersistenceProblem(x as GameState);
      if(persistence)fail('director',persistence);
      const pending=(x as GameState).director?.pendingTravel;
      if(pending){
        const leg=STORY_TRAVEL_LEGS.find(l=>l.choice===pending.choice);
        if(sectorId!==AAPA_SECTOR_ID||!leg||![leg.from,leg.to].includes(nodeId)||pending.afterSequence>historyEvents.length)fail('director','Invalid travel context');
      }
    }
    if(sectorId===AAPA_SECTOR_ID&&s.director===null)fail('director','Missing corridor director');
    const voice = obj(s.voice, 'voice');
    for (const part of ['n', 'at'] as const) {
      for (const [k, v] of Object.entries(obj(voice[part], `voice.${part}`))) {
        if (!(k in VOICE_LINES)) fail(`voice.${part}.${k}`, 'unknown voice trigger');
        int(v, `voice.${part}.${k}`, 0);
      }
    }
    for (const [k, v] of Object.entries(obj(s.joinedAt, 'joinedAt'))) {
      if (!CREW_DEFS[k]) fail(`joinedAt.${k}`, 'unknown crew');
      int(v, `joinedAt.${k}`, 0);
    }
    return null;
  } catch (e) {
    if (e instanceof Bad) return e.message;
    return 'The save data has an unexpected shape.';
  }
}

export type { GameState };
