/** Handcrafted vertical-slice sector (The Drift) plus the CONTENT06 campaign sectors. */
import { AAPA_ROUTE } from './aapaRoute';
import { CAMPAIGN_SECTORS } from './campaign';

export type Hazard = 'low' | 'medium' | 'high';
/** `unknown`: campaign pool events, whose rewards are not revealed before arrival. */
export type RewardEstimate = 'none' | 'low' | 'medium' | 'high' | 'unknown';

export interface Edge {
  to: string;
  fuel: number;
  hazard: Hazard;
  reward: RewardEstimate;
  /** Public route note. Never claims knowledge of unrevealed events. */
  note: string;
}

export interface SectorNode {
  id: string;
  name: string;
  kind: 'start' | 'salvage' | 'distress' | 'anomaly' | 'combat' | 'dock' | 'relay' | 'event' | 'story' | 'gate';
  /** What sensors report before arrival. */
  scan: string;
  encounter: string | null;
  edges: Edge[];
  /** Map position (0..1) for the decorative route diagram. */
  x: number;
  y: number;
  final?: boolean;
  /** Short label for the route map, where the full name would not fit. */
  label?: string;
}

export interface Sector {
  id: string;
  name: string;
  goal: string;
  start: string;
  nodes: Record<string, SectorNode>;
}

const SLICE: Record<string, Sector> = {
  drift: {
    id: 'drift',
    name: 'The Drift',
    goal: 'Reach Relay Kappa-7, the source of the transmission, and decide its fate.',
    start: 'cinder',
    nodes: {
      cinder: {
        id: 'cinder',
        name: 'Cinder Station',
        kind: 'start',
        scan: 'Your departure point. Nothing left here for you.',
        encounter: null,
        x: 0.05,
        y: 0.5,
        edges: [{ to: 'kestrel', fuel: 1, hazard: 'low', reward: 'medium', note: 'Derelict hauler on sensors. Salvage likely.' }],
      },
      kestrel: {
        id: 'kestrel',
        name: 'Wreck of the Kestrel',
        kind: 'salvage',
        scan: 'Derelict ore hauler, no life signs.',
        encounter: 'derelict_kestrel',
        x: 0.22,
        y: 0.5,
        edges: [
          { to: 'tamsin', fuel: 1, hazard: 'low', reward: 'medium', note: 'Distress beacon. Survivors possible.' },
          { to: 'echo', fuel: 1, hazard: 'medium', reward: 'high', note: 'The transmission echoes here. Charged dust.' },
        ],
      },
      tamsin: {
        id: 'tamsin',
        name: 'Distress beacon',
        kind: 'distress',
        scan: 'A Free Haulers distress beacon, repeating.',
        encounter: 'distress_tamsin',
        x: 0.4,
        y: 0.25,
        edges: [{ to: 'narrows', fuel: 1, hazard: 'high', reward: 'medium', note: 'Rock-choked passage. Raider activity reported.' }],
      },
      echo: {
        id: 'echo',
        name: 'Signal echo',
        kind: 'anomaly',
        scan: 'The transmission folds back on itself here.',
        encounter: 'echo_anomaly',
        x: 0.4,
        y: 0.75,
        edges: [{ to: 'narrows', fuel: 1, hazard: 'high', reward: 'medium', note: 'Rock-choked passage. Raider activity reported.' }],
      },
      narrows: {
        id: 'narrows',
        name: 'The Narrows',
        kind: 'combat',
        scan: 'The only passage toward Kappa-7. Weapons signatures.',
        encounter: 'ambush_narrows',
        x: 0.58,
        y: 0.5,
        edges: [
          { to: 'lantern', fuel: 1, hazard: 'low', reward: 'none', note: 'Free Haulers repair yard. Trade and repairs.' },
          { to: 'ice', fuel: 1, hazard: 'medium', reward: 'medium', note: 'Ice field with a frozen wreck.' },
        ],
      },
      lantern: {
        id: 'lantern',
        name: 'Lantern Yard',
        kind: 'dock',
        scan: 'Free Haulers repair yard inside a hollow asteroid.',
        encounter: 'dock_lantern',
        x: 0.76,
        y: 0.3,
        edges: [{ to: 'kappa', fuel: 1, hazard: 'medium', reward: 'none', note: 'Relay Kappa-7. The transmission source.' }],
      },
      ice: {
        id: 'ice',
        name: 'Ice field',
        kind: 'salvage',
        scan: 'Drifting ice sheets around a frozen freighter.',
        encounter: 'ice_field',
        x: 0.76,
        y: 0.72,
        edges: [
          { to: 'kappa', fuel: 2, hazard: 'high', reward: 'none', note: 'Long, dangerous burn straight to Kappa-7.' },
          { to: 'lantern', fuel: 1, hazard: 'low', reward: 'none', note: 'Back toward the repair yard.' },
        ],
      },
      kappa: {
        id: 'kappa',
        name: 'Relay Kappa-7',
        kind: 'relay',
        scan: 'The transmission source. A relay that should be dead.',
        encounter: 'relay_kappa',
        x: 0.94,
        y: 0.5,
        edges: [],
        final: true,
      },
    },
  },
};

/** Every sector: the slice's `drift` and the three campaign sectors. */
export const SECTORS: Record<string, Sector> = { ...SLICE, ...CAMPAIGN_SECTORS, [AAPA_ROUTE.id]: AAPA_ROUTE };

/** A node's name in any sector (debrief routes cross sectors). */
export function nodeName(id: string): string {
  for (const sec of Object.values(SECTORS)) if (sec.nodes[id]) return sec.nodes[id].name;
  return id;
}
