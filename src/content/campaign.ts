/**
 * The three-sector campaign from CONTENT06 (DS07c): sector graphs, the guaranteed dock, the
 * safe fallback event, the finale and its five ending variants. The JSON is not edited.
 *
 * Node ids are scoped by sector (`the_drift:archive`) so visited, claimed, reward and retreat
 * keys never collide between sectors. Pool nodes get a seeded encounter id when the sector is
 * entered (engine/campaign.ts); the id is stored before anything about it is shown.
 */
import c06 from '../../content/dead-signal/campaign.content06.json' with { type: 'json' };
import { PACK_ENEMIES } from './enemies';
import type { Choice, EncounterDef, Requirement } from './encounters';
import { FACTION_ALIASES } from './packEncounters';
import type { Edge, Sector, SectorNode } from './sectors';
import type { ClueId, EndingId } from '../engine/types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

export const CAMPAIGN_ORDER = ['the_drift', 'the_shattered_relay', 'the_quiet_beyond'] as const;

export interface CampaignSectorInfo {
  index: number;
  next: string | null;
  entry: string;
  exit: string;
  bossId: string;
  /** Pool node id → slot category. */
  pools: Record<string, string>;
  /** Category fallback order when a pool is exhausted. */
  fallback: string[];
}

export const CAMPAIGN_DOCK = 'campaign_dock';
export const CAMPAIGN_QUIET = 'campaign_quiet';
export const FINALE_ID = 'c06_final';
/** Earliest sector for spoiler encounters, even if their pack lists earlier sectors. */
export const SPOILER_GATES: Record<string, string> = (c06 as Raw).rules.spoilerGates;

const SLOT_NAMES: Record<string, { name: string; scan: string; note: string; hazard: Edge['hazard'] }> = {
  salvage: { name: 'Salvage or repair', scan: 'Salvage or engineering work ahead.', note: 'Salvage or engineering work. Details unknown until arrival.', hazard: 'medium' },
  rescue: { name: 'Emergency alert', scan: 'Possible rescue, medical or crew request.', note: 'Rescue, medical or crew request. Details unknown until arrival.', hazard: 'medium' },
  signal: { name: 'Sensor contact', scan: 'Signal, anomaly or possible hostile contact.', note: 'Signal, anomaly or possible hostile contact. Details unknown until arrival.', hazard: 'medium' },
  diplomacy: { name: 'Hailing vessel', scan: 'A vessel is hailing. Its intentions are unknown.', note: 'A vessel is hailing. Intentions unknown until you arrive.', hazard: 'low' },
};
const COLS: Record<string, [number, number]> = {
  arrival: [0.04, 0.5],
  branch_a: [0.2, 0.22],
  branch_b: [0.2, 0.78],
  dock: [0.37, 0.5],
  branch_c: [0.54, 0.22],
  branch_d: [0.54, 0.78],
  archive: [0.7, 0.5],
  gate: [0.84, 0.25],
  exit: [0.97, 0.5],
};

const LABELS: Record<string, string> = {
  arrival: 'Arrival',
  dock: 'Dock',
  archive: 'Archive',
  gate: 'Guardian',
  exit: 'Exit',
  salvage: 'Salvage / repair',
  rescue: 'Emergency',
  signal: 'Sensor',
  diplomacy: 'Hail',
};

const titleOf = (id: string): string => (c06 as Raw).encounters.find((e: Raw) => e.id === id)?.title ?? id;

function buildSector(raw: Raw, index: number): { sector: Sector; info: CampaignSectorInfo } {
  const sid: string = raw.id;
  const key = (n: string) => `${sid}:${n}`;
  const boss = PACK_ENEMIES[raw.bossId];
  if (!boss) throw new Error(`${sid}: unknown guardian ${raw.bossId}`);
  const nodes: Record<string, SectorNode> = {};
  const pools: Record<string, string> = {};
  const final = !raw.nextSector;
  for (const n of raw.nodes) {
    const id = key(n.id);
    const [x, y] = COLS[n.id] ?? [0.5, 0.5];
    let name: string;
    let scan: string;
    let encounter: string | null = null;
    let kind: SectorNode['kind'];
    if (n.kind === 'pool') {
      const slot = SLOT_NAMES[n.reference];
      if (!slot) throw new Error(`${id}: unknown pool ${n.reference}`);
      pools[id] = n.reference;
      ({ name, scan } = slot);
      kind = 'event';
    } else if (n.kind === 'dock') {
      name = `${raw.name} supply dock`;
      scan = 'A trading post. Fuel, supplies, parts and hull repair for scrap.';
      encounter = CAMPAIGN_DOCK;
      kind = 'dock';
    } else if (n.id === 'gate') {
      name = `${boss.name.replace(/ \(boss\)$/, '')}`;
      scan = `A guardian blocks the route out of ${raw.name}. You can pass under escort for free, show the right record, or fight.`;
      encounter = n.reference;
      kind = 'gate';
    } else {
      encounter = n.reference;
      name = n.reference === FINALE_ID ? 'LANTERN' : titleOf(n.reference);
      scan = n.id === 'arrival' ? `Entry point to ${raw.name}.` : n.id === 'archive' ? 'A protected archive terminal.' : final && n.id === 'exit' ? 'The source of the signal.' : 'The route onward.';
      kind = n.id === 'exit' && final ? 'relay' : 'story';
    }
    const edges: Edge[] = n.edges.map((e: Raw) => {
      const t = raw.nodes.find((m: Raw) => m.id === e.to);
      if (!t) throw new Error(`${id}: unknown edge target ${e.to}`);
      if (t.kind === 'pool') {
        const slot = SLOT_NAMES[t.reference];
        return { to: key(e.to), fuel: e.fuel, hazard: slot.hazard, reward: 'unknown', note: slot.note };
      }
      if (t.kind === 'dock') return { to: key(e.to), fuel: e.fuel, hazard: 'low', reward: 'none', note: 'Supply dock: trade, repairs and a chance to rest.' };
      if (t.id === 'gate') return { to: key(e.to), fuel: e.fuel, hazard: 'high', reward: 'none', note: `Guardian ahead: ${boss.name.replace(/ \(boss\)$/, '')}. Escorted passage is free; fighting is optional.` };
      if (t.id === 'archive') return { to: key(e.to), fuel: e.fuel, hazard: 'low', reward: 'none', note: 'Archive terminal. Records, not salvage.' };
      return { to: key(e.to), fuel: e.fuel, hazard: 'low', reward: 'none', note: final && t.id === 'exit' ? 'The source of the signal. The final decision.' : `The route out of ${raw.name}.` };
    });
    const label = final && n.id === 'exit' ? 'LANTERN' : LABELS[n.kind === 'pool' ? n.reference : n.id];
    nodes[id] = { id, name, kind, scan, encounter, edges, x, y, label, ...(final && n.id === 'exit' ? { final: true } : {}) };
  }
  const sector: Sector = { id: sid, name: raw.name, goal: raw.objective, start: key(raw.entry), nodes };
  const info: CampaignSectorInfo = {
    index,
    next: raw.nextSector ?? null,
    entry: key(raw.entry),
    exit: key(raw.exit),
    bossId: raw.bossId,
    pools,
    fallback: raw.generation.poolFallback,
  };
  return { sector, info };
}

const built = (c06 as Raw).sectors.map((r: Raw, i: number) => buildSector(r, i));
export const CAMPAIGN_SECTORS: Record<string, Sector> = Object.fromEntries(built.map((b: Raw) => [b.sector.id, b.sector]));
export const CAMPAIGN: Record<string, CampaignSectorInfo> = Object.fromEntries(built.map((b: Raw) => [b.sector.id, b.info]));

// ------------------------------------------------------------------ finale

const CLUE_NAMES: Record<ClueId, string> = { relay_log: 'relay log', echo_map: 'echo map', crew_manifest: 'crew manifest', source_key: 'source key' };
const FACTION_NAMES = { authority: 'Relay Authority', haulers: 'Free Haulers', choir: 'Choir of Silence' };

/** Plain words for a finale condition. */
function describe(c: Raw): string {
  if (c.always) return 'always available';
  if (c.hasClue) return `the ${CLUE_NAMES[c.hasClue as ClueId]} clue`;
  if (c.standingAtLeast) {
    const [k, v] = Object.entries(c.standingAtLeast)[0] as [string, number];
    return `${FACTION_NAMES[FACTION_ALIASES[k]]} standing ${v} or more`;
  }
  if (c.hullAtLeast) return `hull ${c.hullAtLeast} or more`;
  if (c.workingPoweredWeapons) return 'working, powered weapons';
  if (c.any) return c.any.map(describe).join(' or ');
  if (c.all) return c.all.map(describe).join(' and ');
  throw new Error(`unknown finale condition ${JSON.stringify(c)}`);
}

/** A CONTENT06 boolean condition as engine requirements (all must hold). */
function requirements(c: Raw): Requirement[] {
  if (c.always) return [];
  if (c.hasClue) return [{ kind: 'clue', id: c.hasClue }];
  if (c.standingAtLeast) {
    const [k, v] = Object.entries(c.standingAtLeast)[0] as [string, number];
    const faction = FACTION_ALIASES[k];
    if (!faction) throw new Error(`unknown faction ${k}`);
    return [{ kind: 'standing', faction, min: v }];
  }
  // "Hull at least n" = above n - 1. The −3 of Destroy then never takes a legal state to 0.
  if (c.hullAtLeast) return [{ kind: 'hullAbove', n: c.hullAtLeast - 1 }];
  // Positive integrity and allocated power >= 1 (systemWorking), not just a weapon fitted.
  if (c.workingPoweredWeapons) return [{ kind: 'systemWorking', system: 'weapons' }];
  if (c.all) return c.all.flatMap(requirements);
  if (c.any) {
    const of = c.any.map((x: Raw) => {
      const r = requirements(x);
      if (r.length !== 1) throw new Error(`finale "any" needs single conditions: ${JSON.stringify(x)}`);
      return r[0];
    });
    return [{ kind: 'any', of, text: `Needs ${describe(c)}.` }];
  }
  throw new Error(`unknown finale condition ${JSON.stringify(c)}`);
}

export interface EndingVariant {
  id: string;
  endingId: EndingId;
  title: string;
  text: string;
  cost: string;
  future: string;
  requires: Requirement[];
  /** Plain words for what unlocks it. */
  unlock: string;
}

const fin = (c06 as Raw).finale;
export const ENDING_VARIANTS: Record<string, EndingVariant> = Object.fromEntries(
  fin.variants.map((v: Raw) => [v.id, { id: v.id, endingId: v.endingId, title: v.title, text: v.text, cost: v.cost, future: v.future, requires: requirements(v.condition), unlock: describe(v.condition) }]),
);

const art = (p: string) => p.replace(/^assets\//, '');
const finaleChoices: Choice[] = fin.scene.choices.map((c: Raw): Choice => {
  const effects: Choice['effects'] = (c.effects ?? []).map((e: Raw) => {
    if (e.type !== 'hullDelta') throw new Error(`unknown finale effect ${e.type}`);
    return { kind: 'hull', delta: e.delta };
  });
  for (const v of c.variantOrder) if (!ENDING_VARIANTS[v]) throw new Error(`unknown ending variant ${v}`);
  effects.push({ kind: 'ending', id: c.endingId, variants: c.variantOrder });
  return { id: c.id, label: c.label, preview: c.preview, requires: requirements(c.requirements), confirm: true, effects, result: `You confirm: ${c.label.toLowerCase()}.` };
});

export const FINALE: EncounterDef = {
  id: FINALE_ID,
  title: fin.scene.title,
  category: 'relay',
  art: art(fin.scene.art.fallbackPath),
  backdrop: 'relay_field',
  rolls: [],
  start: 'final',
  pack: 'c06',
  scenes: {
    final: {
      id: 'final',
      title: fin.scene.title,
      text: fin.scene.text,
      choices: finaleChoices,
      art: { path: art(fin.scene.art.path), crew: fin.scene.art.requiredLivingCrewIds, fallback: art(fin.scene.art.fallbackPath) },
    },
  },
};

/** The guaranteed dock in each campaign sector. */
export const DOCK_ENCOUNTER: EncounterDef = {
  id: CAMPAIGN_DOCK,
  title: 'Supply dock',
  category: 'merchant',
  art: 'events/dock.png',
  backdrop: 'deep_space',
  rolls: [],
  start: 'shop',
  scenes: {
    shop: {
      id: 'shop',
      text: 'A trading post that kept its lights on through the blackout. Fuel, supplies, parts and hull plating for scrap. No credit.',
      shop: true,
      choices: [],
    },
  },
};

/** Used only if every eligible pool is exhausted: a safe observation with no reward. */
export const QUIET_ENCOUNTER: EncounterDef = {
  id: CAMPAIGN_QUIET,
  title: 'Empty coordinates',
  category: 'signal',
  art: 'events/derelict.png',
  backdrop: 'deep_space',
  rolls: [],
  start: 'arrive',
  scenes: {
    arrive: {
      id: 'arrive',
      text: 'Whatever was here has moved on. Sensors find drifting dust and an old navigation buoy, nothing more.',
      choices: [{ id: 'log', label: 'Log the coordinates and move on', preview: 'No cost, no reward.', effects: [], result: 'You note the position for other crews.' }],
    },
  },
};

/** CONTENT06 clue descriptions for the journal. */
export const CAMPAIGN_CLUES: Record<ClueId, string> = fin.clues;
