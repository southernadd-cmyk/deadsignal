/**
 * Authored encounters. Choices carry structured requirements and effects; the engine
 * applies them. Any chance is rolled once when the encounter starts and stored in the
 * save, so reloading never re-rolls an outcome.
 */
import { PACK_ENCOUNTERS } from './packEncounters';
import { DOCK_ENCOUNTER, FINALE, QUIET_ENCOUNTER } from './campaign';
import type { ClueId, EndingId, FactionId, HazardKind, SkillId, SystemId } from '../engine/types';

export type Resource = 'fuel' | 'supplies' | 'scrap' | 'parts';

export type Requirement =
  | { kind: 'resource'; res: Resource; min: number }
  | { kind: 'crewConscious'; id: string }
  | { kind: 'clue'; id: ClueId }
  | { kind: 'systemWorking'; system: SystemId }
  | { kind: 'hullAbove'; n: number }
  | { kind: 'notRevealed'; key: string }
  | { kind: 'revealed'; key: string }
  | { kind: 'crewSpace' }
  | { kind: 'any'; of: Requirement[]; text: string }
  /** Faction standing at least `min` (CONTENT01/03 minStanding). */
  | { kind: 'standing'; faction: FactionId; min: number }
  /** The crew member can join now: known, not aboard or taken, and there is room. */
  | { kind: 'canRecruit'; id: string };

export type Effect =
  | { kind: 'res'; res: Resource; delta: number }
  | { kind: 'salvage'; roll: string; scrap: [number, number]; parts: [number, number] }
  | { kind: 'hull'; delta: number }
  | { kind: 'oxygen'; delta: number }
  | { kind: 'system'; system: SystemId; delta: number }
  | { kind: 'hazard'; system: SystemId; hazard: HazardKind }
  | { kind: 'morale'; delta: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'standing'; faction: FactionId; delta: number }
  | { kind: 'clue'; id: ClueId }
  | { kind: 'recruit'; id: string; roll?: string; p?: number }
  | { kind: 'xp'; amount: number }
  | { kind: 'reveal'; key: string }
  | { kind: 'combat'; enemy: string }
  /** `variants`: CONTENT06 variant order; the first whose conditions hold is the result. */
  | { kind: 'ending'; id: EndingId; variants?: string[] }
  /**
   * CONTENT01 crewDelta: one stat for every conscious (or living) crew member; CONTENT02 adds
   * `target: crewId` for one named crew member (skipped, and said so, if they are not alive).
   */
  | { kind: 'crew'; stat: 'morale' | 'fatigue' | 'hp'; delta: number; target: 'allConscious' | 'allLiving' | 'one'; crewId?: string }
  /** CONTENT02 trustDelta: mutual trust between two crew, clamped −2..+2. */
  | { kind: 'trust'; a: string; b: string; delta: number }
  /** CONTENT06 setStoryFlag: journal and epilogue context only, never a mechanical bonus. */
  | { kind: 'flag'; id: string };

/**
 * A skill check made by the best eligible crew member (CONTENT01 `check`). The chance is
 * worked out from the crew when the choice is shown and again when it is made, and is
 * always stated before choosing. The roll itself is stored when the encounter starts.
 */
export interface SkillCheck {
  skill: SkillId;
  threshold: number;
  /** Percent when the best eligible crew member has the skill at or above the threshold. */
  qualified: number;
  unqualified: number;
}

export interface Chance {
  roll: string;
  /** Probability of success, stated to the player. */
  p: number;
  success: Effect[];
  failure: Effect[];
  successText: string;
  failureText: string;
  /** When set, `p` comes from the crew (see chanceOf in the engine). */
  check?: SkillCheck;
  /** Per-outcome next scene; `null` ends the encounter. Absent: use the choice's `next`. */
  successNext?: string | null;
  failureNext?: string | null;
}

export interface Choice {
  id: string;
  label: string;
  /** Exact costs and known risks, shown before choosing. */
  preview: string;
  /** Extra preview text shown once a reveal key is known (e.g. Mara's scan). */
  revealedPreview?: { key: string; ifSuccess: string; ifFailure: string; roll: string; p: number };
  requires?: Requirement[];
  effects: Effect[];
  chance?: Chance;
  result: string;
  /** Next scene; absent = the encounter ends after this choice. */
  next?: string;
  /** Choice is listed only if these hold (used for follow-up options, not to hide costs). */
  showIf?: Requirement[];
  /** Ask for confirmation before committing (CONTENT01 `confirm`). */
  confirm?: boolean;
}

export interface Scene {
  id: string;
  speaker?: string;
  /** Pack scenes have their own titles. */
  title?: string;
  text: string;
  choices: Choice[];
  /** Dock scenes open the merchant. */
  shop?: boolean;
  /** Scene art (pack encounters): shown only if the depicted crew are aboard and conscious. */
  art?: { path: string; crew: string[]; fallback: string };
}

export interface EncounterDef {
  id: string;
  title: string;
  category: 'salvage' | 'distress' | 'anomaly' | 'combat' | 'merchant' | 'relay' | 'rescue' | 'diplomacy' | 'crew' | 'engineering' | 'medical' | 'signal';
  /** Content pack (c01, c03, c06) for pack encounters; absent for the authored slice. */
  pack?: string;
  /** Sectors the encounter may appear in (CONTENT keys, e.g. the_drift). */
  sectorIds?: string[];
  weight?: number;
  art: string;
  backdrop: 'deep_space' | 'nebula' | 'relay_field';
  /** Rolls made when the encounter starts. */
  rolls: string[];
  start: string;
  scenes: Record<string, Scene>;
  /** For combat encounters. */
  enemy?: string;
}

const LEAVE_TEXT = 'You log the location and move on.';

const AUTHORED: Record<string, EncounterDef> = {
  derelict_kestrel: {
    id: 'derelict_kestrel',
    title: 'Wreck of the Kestrel',
    category: 'salvage',
    art: 'events/derelict.png',
    backdrop: 'deep_space',
    rolls: ['salvage', 'recorder'],
    start: 'arrive',
    scenes: {
      arrive: {
        id: 'arrive',
        speaker: 'Ivo Chen, engineer',
        text: 'The ore hauler Kestrel drifts with her lights out and her hold doors open. "Cargo racks look intact," Ivo says. "And her flight recorder is still blinking. Somebody wanted it found."',
        choices: [
          {
            id: 'sweep',
            label: 'Sweep the cargo hold',
            preview: 'Safe. Gain 2–5 salvage (scrap and spare parts).',
            effects: [{ kind: 'salvage', roll: 'salvage', scrap: [2, 4], parts: [0, 1] }, { kind: 'xp', amount: 1 }],
            result: 'The crew strip the racks quickly and quietly. The salvage is stowed in the hold.',
            next: 'recorder',
          },
          {
            id: 'leave',
            label: 'Leave the wreck alone',
            preview: 'No cost, no salvage.',
            effects: [],
            result: LEAVE_TEXT,
          },
        ],
      },
      recorder: {
        id: 'recorder',
        speaker: 'Mara Venn, pilot',
        text: 'The flight recorder is wired into a live power cell. "Pulling it could short the cell," Mara warns. "Could spike our life support if we tether to it."',
        choices: [
          {
            id: 'pull',
            label: 'Pull the flight recorder',
            preview: 'Gain a clue. 25% chance: life support loses 1 integrity and catches fire.',
            effects: [{ kind: 'clue', id: 'relay_log' }],
            chance: {
              roll: 'recorder',
              p: 0.75,
              success: [],
              failure: [{ kind: 'system', system: 'life_support', delta: -1 }, { kind: 'hazard', system: 'life_support', hazard: 'fire' }],
              successText: 'The cell stays quiet. The recorder holds the Kestrel\'s last relay log.',
              failureText: 'The cell arcs through the tether. Life support takes 1 damage and catches fire, but the recorder holds the Kestrel\'s last relay log.',
            },
            result: 'Relay log recovered. It shows relay traffic stopping all at once, as if on command.',
          },
          {
            id: 'skip',
            label: 'Leave the recorder',
            preview: 'No risk. No clue.',
            effects: [],
            result: 'You leave the recorder blinking in the dark.',
          },
        ],
      },
    },
  },

  distress_tamsin: {
    id: 'distress_tamsin',
    title: 'Distress call: hauler Tamsin',
    category: 'distress',
    art: 'events/rescue.png',
    backdrop: 'deep_space',
    rolls: ['recruit'],
    start: 'arrive',
    scenes: {
      arrive: {
        id: 'arrive',
        speaker: 'Distress beacon',
        text: 'A Free Haulers freighter, engines dead, four survivors in a sealed compartment. Her cargo pods are still full. Their doctor answers your hail: "We can pay you back in the Yard. Please."',
        choices: [
          {
            id: 'rescue',
            label: 'Rescue the survivors',
            preview: 'Costs 1 supplies. All crew +1 morale. Free Haulers standing +1. Gain a clue. 60% chance their doctor joins you (if you have room).',
            requires: [{ kind: 'resource', res: 'supplies', min: 1 }],
            effects: [
              { kind: 'res', res: 'supplies', delta: -1 },
              { kind: 'morale', delta: 1 },
              { kind: 'standing', faction: 'haulers', delta: 1 },
              { kind: 'clue', id: 'crew_manifest' },
              { kind: 'recruit', id: 'elias', roll: 'recruit', p: 0.6 },
              { kind: 'xp', amount: 1 },
            ],
            result: 'The survivors come aboard grey with cold. Their manifest lists a relay technician who never boarded, last seen heading for Kappa-7.',
          },
          {
            id: 'strip',
            label: 'Strip the cargo and leave them',
            preview: 'Gain 4 scrap. Free Haulers standing −1. All crew −1 morale.',
            effects: [
              { kind: 'res', res: 'scrap', delta: 4 },
              { kind: 'standing', faction: 'haulers', delta: -1 },
              { kind: 'morale', delta: -1 },
            ],
            result: 'You take the pods. The beacon keeps calling long after you are out of range.',
          },
          {
            id: 'leave',
            label: 'Leave without answering',
            preview: 'No cost and no gain.',
            effects: [],
            result: 'You mark the beacon for the Haulers and move on.',
          },
        ],
      },
    },
  },

  echo_anomaly: {
    id: 'echo_anomaly',
    title: 'Signal echo',
    category: 'anomaly',
    art: 'events/anomaly.png',
    backdrop: 'nebula',
    rolls: ['probe'],
    start: 'arrive',
    scenes: {
      arrive: {
        id: 'arrive',
        speaker: 'Sensor log',
        text: 'The transmission repeats here, folded back on itself inside a pocket of charged dust. A probe run could map where the echo comes from. The dust may shear sensors on the bridge.',
        choices: [
          {
            id: 'mara_scan',
            label: 'Ask Mara to read the dust first',
            preview: 'Free. Mara (pilot, Cautious) reveals whether the probe run will hurt the bridge.',
            requires: [{ kind: 'crewConscious', id: 'mara' }],
            showIf: [{ kind: 'notRevealed', key: 'probe' }],
            effects: [{ kind: 'reveal', key: 'probe' }],
            result: 'Mara studies the dust patterns for a long minute.',
            next: 'arrive',
          },
          {
            id: 'probe',
            label: 'Fly the probe run',
            preview: 'Costs 1 fuel. Gain a clue (echo map). 50% chance: bridge loses 1 integrity.',
            revealedPreview: {
              key: 'probe',
              roll: 'probe',
              p: 0.5,
              ifSuccess: 'Costs 1 fuel. Gain a clue (echo map). Mara: "The dust is thin on the north edge. We\'ll come through clean."',
              ifFailure: 'Costs 1 fuel. Gain a clue (echo map). Mara: "It will clip the bridge array. Bridge loses 1 integrity."',
            },
            requires: [{ kind: 'resource', res: 'fuel', min: 2 }],
            effects: [{ kind: 'res', res: 'fuel', delta: -1 }, { kind: 'clue', id: 'echo_map' }, { kind: 'xp', amount: 1 }],
            chance: {
              roll: 'probe',
              p: 0.5,
              success: [],
              failure: [{ kind: 'system', system: 'bridge', delta: -1 }],
              successText: 'The probe threads the dust cleanly.',
              failureText: 'Charged dust lashes the hull. Bridge sensors take 1 damage.',
            },
            result: 'The echo map points beyond charted space — and back to Relay Kappa-7, which is re-broadcasting it.',
          },
          {
            id: 'skip',
            label: 'Skip the anomaly',
            preview: 'No cost, no clue.',
            effects: [],
            result: 'You leave the echo to itself.',
          },
        ],
      },
    },
  },

  ambush_narrows: {
    id: 'ambush_narrows',
    title: 'Ambush in the Narrows',
    category: 'combat',
    art: 'events/derelict.png',
    backdrop: 'nebula',
    rolls: [],
    start: 'arrive',
    enemy: 'raider',
    scenes: {
      arrive: {
        id: 'arrive',
        speaker: 'Raider cutter "Gnash"',
        text: '"Cut your drive and open your hold, salvager." A raider cutter swings out of the rock shadow, weapons hot. There is no talking past it.',
        choices: [
          {
            id: 'fight',
            label: 'Battle stations',
            preview: 'Start combat. You can try to retreat during the fight.',
            effects: [{ kind: 'combat', enemy: 'raider' }],
            result: 'Battle stations.',
          },
        ],
      },
    },
  },

  dock_lantern: {
    id: 'dock_lantern',
    title: 'Lantern Yard dock',
    category: 'merchant',
    art: 'events/dock.png',
    backdrop: 'deep_space',
    rolls: [],
    start: 'shop',
    scenes: {
      shop: {
        id: 'shop',
        speaker: 'Dockmaster Ilse',
        text: 'A Free Haulers repair yard built inside a hollowed asteroid. Fuel, supplies, parts and hull plating for scrap. "No credit," says the dockmaster, "and no questions."',
        shop: true,
        choices: [],
      },
    },
  },

  ice_field: {
    id: 'ice_field',
    title: 'Frozen freighter in the ice field',
    category: 'salvage',
    art: 'events/mining_outpost.png',
    backdrop: 'deep_space',
    rolls: ['cut', 'salvage'],
    start: 'arrive',
    scenes: {
      arrive: {
        id: 'arrive',
        speaker: 'Ivo Chen, engineer',
        text: 'A freighter frozen into a drifting ice sheet. The ice is mostly water. "We could top up oxygen from the ice," Ivo says, "or cut into her hold, if you don\'t mind the ice shifting." A small scavenger drone circles the wreck, keeping its distance.',
        choices: [
          {
            id: 'ice',
            label: 'Harvest ice for oxygen',
            preview: 'Safe. Oxygen refilled to full.',
            effects: [{ kind: 'oxygen', delta: 99 }],
            result: 'Cracked ice runs through the scrubbers. Oxygen reserve full.',
          },
          {
            id: 'cut',
            label: 'Cut into the freighter\'s hold',
            preview: 'Gain 2–5 salvage. 30% chance: shifting ice deals 3 hull damage and breaches the cargo hold.',
            effects: [{ kind: 'salvage', roll: 'salvage', scrap: [2, 4], parts: [0, 1] }, { kind: 'xp', amount: 1 }],
            chance: {
              roll: 'cut',
              p: 0.7,
              success: [],
              failure: [{ kind: 'hull', delta: -3 }, { kind: 'hazard', system: 'cargo', hazard: 'breach' }],
              successText: 'The ice holds while you work.',
              failureText: 'The ice sheet lurches and grinds the hull: 3 hull damage and a breach in the cargo hold.',
            },
            result: 'The hold gives up its cargo.',
          },
          {
            id: 'wasp',
            label: 'Attack the scavenger drone',
            preview: 'Optional fight: Glass wasp, an adaptive drone (hull 7, shield 3) that picks its move each round. A win pays its salvage instead of the ice or the hold. Retreat is allowed.',
            effects: [{ kind: 'combat', enemy: 'glass_wasp' }],
            result: 'The drone turns toward you.',
          },
          {
            id: 'leave',
            label: 'Leave the ice field',
            preview: 'No cost, no gain.',
            effects: [],
            result: LEAVE_TEXT,
          },
        ],
      },
    },
  },

  relay_kappa: {
    id: 'relay_kappa',
    title: 'Relay Kappa-7',
    category: 'relay',
    art: 'events/relay_interior.png',
    backdrop: 'relay_field',
    rolls: [],
    start: 'arrive',
    scenes: {
      arrive: {
        id: 'arrive',
        speaker: 'Relay Kappa-7',
        text: 'The relay is alive. Its core still runs the network failsafe that tripped when a cascading fault spread from node to node: it cut every relay off to save the rest. It has been waiting for someone to answer. The transmission you followed is its request for a decision.',
        choices: [
          {
            id: 'listen',
            label: 'Listen to the full failsafe log',
            preview: 'Free. Read the relay\'s explanation before deciding.',
            showIf: [{ kind: 'notRevealed', key: 'log' }],
            effects: [{ kind: 'reveal', key: 'log' }],
            result: 'The log is calm and exact. The fault is contained inside Kappa-7. Restore it and the network reconnects, with the risk the fault spreads again. Isolate it and the Drift stays dark but safe. Destroy it and the fault dies with the relay — and so does any chance of reconnecting through it.',
            next: 'arrive',
          },
          {
            id: 'restore',
            label: 'Restore the network',
            preview: 'Ends the expedition. Requires the Kestrel relay log (it holds the restart codes).',
            requires: [{ kind: 'clue', id: 'relay_log' }],
            effects: [{ kind: 'ending', id: 'restore' }],
            result: 'You feed the Kestrel\'s codes to the failsafe. One by one, the relays answer.',
          },
          {
            id: 'isolate',
            label: 'Isolate the relay',
            preview: 'Ends the expedition. Always possible. The Drift stays cut off, but safe.',
            effects: [{ kind: 'ending', id: 'isolate' }],
            result: 'You seal Kappa-7 behind a permanent quarantine lock.',
          },
          {
            id: 'destroy',
            label: 'Destroy the relay core',
            preview: 'Ends the expedition. Needs working weapons or the echo map. The discharge deals 3 hull damage.',
            requires: [
              { kind: 'any', of: [{ kind: 'systemWorking', system: 'weapons' }, { kind: 'clue', id: 'echo_map' }], text: 'Needs powered, working weapons or the echo map clue.' },
              { kind: 'hullAbove', n: 3 },
            ],
            effects: [{ kind: 'hull', delta: -3 }, { kind: 'ending', id: 'destroy' }],
            result: 'The core flares white and goes dark for good.',
          },
        ],
      },
    },
  },
};

/** Authored slice encounters plus the pack encounters (CONTENT01/03/06, campaign only). */
export const ENCOUNTERS: Record<string, EncounterDef> = {
  ...AUTHORED,
  ...PACK_ENCOUNTERS,
  [FINALE.id]: FINALE,
  [DOCK_ENCOUNTER.id]: DOCK_ENCOUNTER,
  [QUIET_ENCOUNTER.id]: QUIET_ENCOUNTER,
};

export const ENDINGS: Record<EndingId, { title: string; text: string }> = {
  restore: {
    title: 'The network answers',
    text: 'Relay traffic floods back across the Drift for the first time in a year. Ships call home. Somewhere, the old fault stirs — but for now, the universe is talking again.',
  },
  isolate: {
    title: 'Quiet, but safe',
    text: 'Kappa-7 sleeps behind your quarantine lock. The Drift stays dark, and the fault stays caged. The haulers will keep flying by memory, a little lonelier and a little safer.',
  },
  destroy: {
    title: 'No more signal',
    text: 'The relay is slag. The fault is gone, and so is the last way to reconnect the Drift through Kappa-7. The silence is yours now.',
  },
};
