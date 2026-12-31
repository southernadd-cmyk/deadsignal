/** Serialisable game state and action types. No DOM, no timers. */
import type { AiMemory } from './ai';

import type { NarrativeState } from './storyHistory';

import type { StoryDispatch } from './storyDispatch';

import type { DirectorState } from './storyDirector';

export const SCHEMA_VERSION = 16;

export type SystemId = 'bridge' | 'reactor' | 'weapons' | 'shields' | 'engines' | 'life_support' | 'medbay' | 'cargo';
export const SYSTEM_IDS: SystemId[] = ['bridge', 'reactor', 'weapons', 'shields', 'engines', 'life_support', 'medbay', 'cargo'];
export type PoweredSystem = 'weapons' | 'shields' | 'engines' | 'life_support' | 'medbay';
export const POWERED: PoweredSystem[] = ['weapons', 'shields', 'engines', 'life_support', 'medbay'];
export const MAX_POWER: Record<PoweredSystem, number> = { weapons: 2, shields: 2, engines: 2, life_support: 1, medbay: 1 };
export const SYSTEM_NAMES: Record<SystemId, string> = {
  bridge: 'Bridge',
  reactor: 'Reactor',
  weapons: 'Weapons',
  shields: 'Shields',
  engines: 'Engines',
  life_support: 'Life support',
  medbay: 'Medbay',
  cargo: 'Cargo',
};

/** Crew stations. A station's crew member supplies skill bonuses for that system. */
export type StationId = 'bridge' | 'weapons' | 'shields' | 'engines' | 'medbay';
export const STATIONS: StationId[] = ['bridge', 'weapons', 'engines', 'shields', 'medbay'];
export const STATION_ROLE: Record<StationId, string> = {
  bridge: 'Pilot',
  weapons: 'Gunner',
  engines: 'Engine room',
  shields: 'Shield operator',
  medbay: 'Medic',
};

export type SkillId = 'navigation' | 'engineering' | 'gunnery' | 'medicine' | 'diplomacy';
export const SKILLS: SkillId[] = ['navigation', 'engineering', 'gunnery', 'medicine', 'diplomacy'];
export type TraitId =
  | 'cautious'
  | 'improviser'
  | 'resolute'
  | 'steady_hands'
  | 'pathfinder'
  | 'reclaimer'
  | 'broker'
  | 'load_balancer'
  | 'steady_command'
  | 'covering_fire'
  | 'analyst'
  | 'listener';
export type PerkId = 'efficient_repairs' | 'shield_specialist' | 'field_medic' | 'negotiator' | 'navigator' | 'steady_aim';
export type FactionId = 'authority' | 'haulers' | 'choir';
export type ClueId = 'relay_log' | 'echo_map' | 'crew_manifest' | 'source_key';
export type Difficulty = 'relaxed' | 'story' | 'standard' | 'hard';
export type EndingId = 'restore' | 'isolate' | 'destroy';

export interface SystemState {
  integrity: number; // 0..3
  power: number; // 0..MAX_POWER (0 for unpowered systems)
}

/** Fire burns a room's integrity and oxygen; a breach vents oxygen. At most one of each per room. */
export type HazardKind = 'fire' | 'breach';
export const HAZARD_NAMES: Record<HazardKind, string> = { fire: 'Fire', breach: 'Hull breach' };

export interface Ship {
  name: string;
  hull: number;
  hullMax: number;
  shield: number;
  shieldMax: number;
  oxygen: number;
  oxygenMax: number;
  systems: Record<SystemId, SystemState>;
  /** Order in which systems lose power when reactor capacity drops (first = first to go). */
  shedOrder: PoweredSystem[];
  /** Rooms currently on fire / breached (schema 2). */
  fires: SystemId[];
  breaches: SystemId[];
}

export type CrewStatus = 'ok' | 'down' | 'dead';

export interface Crew {
  id: string;
  name: string;
  role: string;
  portrait: string;
  bio: string;
  trait: TraitId;
  hp: number;
  hpMax: number;
  morale: number; // 0..5
  fatigue: number; // 0..5
  level: number;
  xp: number;
  pendingLevelUps: number;
  skills: Record<SkillId, number>;
  perks: PerkId[];
  status: CrewStatus;
  /** Rounds / jumps survived while incapacitated (death at 3 rounds or 2 jumps). */
  downRounds: number;
  downJumps: number;
  station: StationId | null;
  /** Per-encounter / per-sector trigger memory, cleared at the stated boundary. */
  usedThisSector: string[];
  usedThisEncounter: string[];
}

export interface Inventory {
  fuel: number;
  supplies: number;
  scrap: number;
  parts: number;
}

export type IntentKind = 'attack' | 'recharge' | 'repair' | 'flee';

export interface Intent {
  kind: IntentKind;
  name: string;
  damage: number; // base damage before difficulty, 0 if none
  target: SystemId | null;
  systemDamage: number;
  amount: number; // shield recharge / repair amount
  /** Special effect on a hull hit, always telegraphed. */
  hazard: HazardKind | null;
  interruptible: boolean;
  note: string;
  /** Tactical AI bookkeeping (schema 3): nominal heavy attack, voluntary repair, why it was chosen. */
  heavy?: boolean;
  voluntary?: boolean;
  reason?: string;
  /** A piercing shot: the most damage shields can stop. Absent on ordinary attacks and in older saves. */
  shieldStops?: number;
}

export type FireTarget = 'hull' | 'weapons' | 'engines' | 'shields';

export type Order =
  /** `weapon` is the installed weapon's id; absent means the Pulse Laser (schema ≤3 orders). */
  | { kind: 'fire'; target: FireTarget; weapon?: string }
  | { kind: 'brace' }
  | { kind: 'evade' }
  | { kind: 'scan' }
  | { kind: 'divert'; from: PoweredSystem | 'reserve'; to: PoweredSystem | 'reserve'; amount: number }
  | { kind: 'repair'; system: SystemId; crewId: string }
  | { kind: 'control'; system: SystemId; hazard: HazardKind; crewId: string }
  | { kind: 'treat'; patientId: string; byId: string }
  | { kind: 'retreat'; to: string }
  /** Use a consumable from the hold; `crewId` is the operator (DS07b-4). */
  | { kind: 'item'; item: string; crewId: string; targetId?: string; system?: SystemId }
  /** Use the installed utility module (schema 5). Targets depend on the module's effect. */
  | {
      kind: 'module';
      module: string;
      system?: SystemId;
      crewId?: string;
      from?: PoweredSystem | 'reserve';
      to?: PoweredSystem | 'reserve';
      amount?: number;
    };

export interface EnemyState {
  defId: string;
  name: string;
  hull: number;
  hullMax: number;
  shield: number;
  shieldMax: number;
  systems: { weapons: number; engines: number; shields: number };
}

export interface CombatState {
  enemy: EnemyState;
  /** Stable key for AI tie-breaks: runId:sectorId:nodeId:encounterId (schema 3). */
  encounterKey: string;
  /** Enemy AI memory, updated once per committed enemy action (schema 3). */
  ai: AiMemory;
  round: number;
  patternIndex: number;
  intent: Intent;
  /** Scan reveals intents up to and including this round. */
  revealedThrough: number;
  queued: Order[];
  markExpiresRound: number; // 0 = no mark
  /** The installed weapon cannot fire before this round (cooldown; schema 4). */
  weaponReadyRound: number;
  /** Damage bonus of the current mark: 2 from a tactical scan, more from a targeting module (schema 5). */
  markBonus: number;
  /** Utility module uses this fight, and the round it is next ready (schema 5). */
  moduleUses: number;
  moduleReadyRound: number;
  /** Once-per-fight upgrade effects already used this fight, by item id (schema 6). */
  upgradeUsed: string[];
  patchUsed: boolean;
  rewards: { scrap: number; fuel: number; parts: number };
  /** Report of the last resolved round, for display and replay. */
  lastReport: string[];
  contributions: string[]; // crew ids with role contributions this encounter
}

export interface EncounterState {
  id: string;
  sceneId: string;
  /** Seeded rolls made once when the encounter starts (never re-rolled on reload). */
  rolls: Record<string, number>;
  revealed: string[];
  resultText: string | null;
  done: boolean;
  /** Purchases made at a dock in this visit (stock limits). */
  bought: Record<string, number>;
}

export interface LogEntry {
  turn: number;
  text: string;
  tone: 'info' | 'good' | 'bad' | 'warn';
  /** Set on crew voice lines: who said it (schema 12). */
  speaker?: string;
}

export interface RunResult {
  outcome: 'victory' | 'defeat';
  ending: EndingId | null;
  cause: 'hull' | 'crew' | 'stranded' | null;
  title: string;
  text: string;
  /** CONTENT06 ending variant (campaign only), kept permanently with the result. */
  endingVariantId?: string;
}

export interface RunStats {
  jumps: number;
  fuelUsed: number;
  suppliesUsed: number;
  scrapEarned: number;
  enemiesDefeated: number;
  retreats: number;
  hullLost: number;
  route: string[];
}

export interface GameState {
  schemaVersion: number;
  seed: number;
  rngState: number;
  runId: string;
  difficulty: Difficulty;
  tutorial: boolean;
  phase: 'bridge' | 'encounter' | 'combat' | 'ended';
  turn: number;
  sectorId: string;
  nodeId: string;
  visited: string[];
  ship: Ship;
  crew: Crew[];
  inventory: Inventory;
  debt: number;
  equipment: EquipmentState;
  towUsed: boolean;
  factionStanding: Record<FactionId, number>;
  clues: ClueId[];
  encounter: EncounterState | null;
  combat: CombatState | null;
  log: LogEntry[];
  result: RunResult | null;
  stats: RunStats;
  /** Ids of rewards already granted (guards against duplicate rewards). */
  claimed: string[];
  recruitsTaken: string[];
  /** CONTENT06 story flags: journal and epilogue context only (schema 8). */
  storyFlags: string[];
  /** Three-sector campaign state; null for the one-sector Drift expedition (schema 9). */
  campaign: CampaignState | null;
  /** CONTENT02 side stories by id: progress, picks and status (schema 11). */
  stories: Record<string, StoryProgress>;
  /** Mutual trust by sorted pair key `a__b`, −2..+2; missing pairs are 0 (schema 11). */
  trust: Record<string, number>;
  /** Stops reached (`visited.length`) when each recruit joined; the starting crew is 0. */
  joinedAt: Record<string, number>;
  /** Crew voice rotation: lines said per trigger, and the stop each flavour trigger last spoke (schema 12). */
  voice: { n: Record<string, number>; at: Record<string, number> };
  /** narrative01 lines already played this run: beat:, hail:, radio:, threaten:, defeat: keys (schema 13). */
  narrative: string[];
  /** SG03: history recorded from committed transitions, not reconstructed from legacy saves. */
  storyHistory: NarrativeState;
  /** SG04: cursor and deferred narrative opportunities. */
  storyDispatch: StoryDispatch;
  /** SG06A: null for all existing expedition modes until campaign activation. */
  director: DirectorState | null;
}

export interface StoryProgress {
  status: 'active' | 'completed' | 'declined' | 'interrupted';
  /** The scene to show next while active. */
  sceneId: string;
  /** Every choice made, in order, for the journal and debrief. */
  picks: { sceneId: string; choiceId: string; label: string }[];
  /** The last choice's result text (shown again after a reload). */
  result: string | null;
  /** Stops reached when it ended (follow-up timing). */
  doneAt: number | null;
}

export interface CampaignState {
  /** Pool node id → encounter id, chosen and stored when the sector is entered. */
  assigned: Record<string, string>;
  /** Pack encounters already placed this run (no repeats across sectors). */
  used: string[];
}

export type GameAction =
  | { type: 'DIRECTOR_CHOOSE'; choiceId:string }
  | { type: 'DIRECTOR_OPTIONAL'; episodeId:string }
  | { type: 'DIRECTOR_DEPART'; choiceId:string }
  | { type: 'DIRECTOR_CONTRACT' }
  | { type: 'DIRECTOR_FOLLOWUP'; sourceSequence:number }
  | { type: 'OPENING_DONE' }
  | { type: 'TALK'; crewId: string }
  /** `thrusters`: spend the Efficient Thrusters discount on this jump (schema 6). */
  | { type: 'JUMP'; to: string; thrusters?: boolean }
  | { type: 'CHOOSE'; choiceId: string }
  | { type: 'LEAVE' }
  | { type: 'REVISIT_DOCK' }
  /** Campaign: cross from a resolved sector exit into the next sector (no cost). */
  | { type: 'NEXT_SECTOR' }
  /** CONTENT02 side story: make a choice in its current scene (safe stop only). */
  | { type: 'STORY_CHOOSE'; storyId: string; choiceId: string }
  /** Permanently decline a side story (no effects). "Later" needs no action. */
  | { type: 'STORY_DECLINE'; storyId: string }
  | { type: 'SET_POWER'; system: PoweredSystem; power: number }
  | { type: 'ASSIGN'; crewId: string; station: StationId | null }
  | { type: 'REPAIR'; system: SystemId }
  | { type: 'CONTROL_HAZARD'; system: SystemId; hazard: HazardKind }
  | { type: 'TREAT'; crewId: string }
  | { type: 'REST'; crewId: string }
  | { type: 'LEVEL_UP'; crewId: string; pick: { skill: SkillId } | { perk: PerkId } }
  | { type: 'BUY'; item: ShopItem; qty?: number }
  | { type: 'SELL'; item: 'parts' }
  | { type: 'PAY_DEBT' }
  | { type: 'TOW' }
  | { type: 'BUY_ITEM'; itemId: string }
  | { type: 'SELL_ITEM'; itemId: string }
  | { type: 'INSTALL_ITEM'; itemId: string }
  | { type: 'USE_ITEM'; itemId: string; targetId?: string; system?: SystemId }
  | { type: 'REMOVE_ITEM'; slot: 'utility' }
  | { type: 'REMOVE_ITEM'; slot: 'upgrade'; itemId: string }
  /** Take a crew member's gear to the hold (also recovers gear from the dead). */
  | { type: 'REMOVE_ITEM'; slot: 'gear'; crewId: string }
  /** Give gear from the hold to a crew member; their old gear goes to the hold. */
  | { type: 'EQUIP_GEAR'; itemId: string; crewId: string }
  | { type: 'QUEUE'; order: Order }
  | { type: 'UNDO' }
  | { type: 'CLEAR_ORDERS' }
  | { type: 'COMMIT' };

export type ShopItem = 'fuel' | 'supplies' | 'parts' | 'hull' | 'recruit';

/** Ship equipment (CONTENT04; schema 4). */
export interface EquipmentState {
  /** Installed weapon id. Never empty. */
  weapon: string;
  /** Installed utility module id, or null (schema 5). */
  utility: string | null;
  /** Installed upgrade ids: at most 2, at most one per mount (schema 6). */
  upgrades: string[];
  /** Sector id once per Efficient Thrusters discount used there (schema 6). */
  discountSectors: string[];
  /** Crew gear by crew id, one each; kept on dead crew until recovered at a dock (schema 7). */
  gear: Record<string, string>;
  /** Once-per-sector gear uses, as `sectorId:itemId` (schema 7). */
  gearUsed: string[];
  /** Loose item units in the hold, by item id (max LIMITS.unequippedItemUnits in total). */
  cargo: Record<string, number>;
  /** Optional dock stock by node id, seeded once on the first visit: item id → units left. */
  stock: Record<string, Record<string, number>>;
}

/** Transient source-timestamped combat cue: consumed by the 3D renderer, never saved. */
export interface CombatVisualHealth { hull: number; hullMax: number; shield: number; shieldMax: number; status: 'active' | 'destroyed' | 'retreated' }
export interface CombatVisualSnapshot { player: CombatVisualHealth; enemy: CombatVisualHealth }
export interface CombatVisualCue {
  kind: 'scan' | 'shot' | 'evade' | 'brace' | 'repair' | 'recharge' | 'interrupt' | 'destroy' | 'retreat' | 'message';
  actor: 'player' | 'enemy';
  text: string;
  after: CombatVisualSnapshot;
  /** Legacy visual family for demo fixtures and unknown enemy equipment. */
  weapon?: 'laser' | 'pulse' | 'ion' | 'rail' | 'torpedo' | 'energy';
  /** Exact equipped player weapon; never inferred by parsing commentary. */
  weaponId?: string;
  /** Only when a hull hit actually damaged this subsystem. */
  targetSystem?: SystemId;
  /** Source-confirmed transition from working to zero integrity, not an invented effect. */
  systemDisabled?: boolean;
  outcome?: 'hit' | 'miss' | 'absorbed';
}

export interface GameEvent {
  kind: 'log' | 'sfx' | 'visual';
  /** Visual cues are render-only, not part of the saved game or narrative log. */
  visual?: CombatVisualCue;
  text: string;
  tone?: LogEntry['tone'];
  sfx?: 'hit' | 'shield' | 'alarm' | 'success';
  /** A crew voice line: logged always, spoken only when crew voice is on. */
  voice?: boolean;
}

export interface ResolveResult {
  state: GameState;
  events: GameEvent[];
  error: string | null;
}
