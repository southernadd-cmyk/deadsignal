/** DS09-4 render-only bridge from the saved expedition to the original 3D15 engine.
 * The menu, reducer, speech, route legality and save remain authoritative.
 */
import { SECTORS } from '../content/sectors';
import { encounterDef } from '../engine/encounter';
import { previewJump } from '../engine/travel';
import type { GameState, GameAction } from '../engine/types';
import {
  createScene, createNavigationScene, createNarrativeScene, createCombatScene,
  encounterStages,
  type SceneDescriptor, type SectorChart, type NarrativeCast, type InteriorState,
  type CombatReplay,
} from '../presentation3d/index.mjs';
import type { ScreenView } from './app';

export interface Presentation3D {
  scene: SceneDescriptor;
  heading: string;
  subtitle: string;
  /** Already-authorised words only, never a future outcome or undiscovered contact. */
  dialogue?: string;
  /** Only an authoritative completed round may be animated. */
  replay?: boolean;
}

/** UI-only replay payload. The source snapshots come from the reducer's resolution events. */
export interface CombatReplayPayload extends CombatReplay {
  key: string;
  seed: number;
  /** Seed of the live view, so the replay shows the same ships and sky. */
  sceneSeed?: string;
  round: number;
  enemy: { id: string; name: string };
}


const cached = new WeakMap<GameState, Map<string, SceneDescriptor>>();
const replayCache = new WeakMap<CombatReplayPayload, SceneDescriptor>();
const archetypeFor = (id: string) => id.includes('drone') ? 'drone' as const :
  id.includes('sentinel') ? 'sentinel' as const : id.includes('interceptor') ? 'interceptor' as const :
  id.includes('salvager') ? 'salvager' as const : 'raider' as const;

/** Deterministic authored replay from the exact COMMIT's source-emitted events. */
export function combatReplayPresentation(data: CombatReplayPayload): Presentation3D {
  let scene = replayCache.get(data);
  if (!scene) {
    scene = createCombatScene({
      seed: data.sceneSeed ?? `${data.seed}:${data.key}:3d16`,
      enemy: { id: data.enemy.id, name: data.enemy.name, archetype: archetypeFor(data.enemy.id) },
      replay: { initial: data.initial, events: data.events },
    });
    replayCache.set(data, scene);
  }
  return { scene, replay: true, heading: `REPLAY · ROUND ${data.round}`,
    subtitle: `${data.enemy.name} · resolved actions from the last committed round, already saved` };
}

const stableSeed = (s: GameState, part: string) => `${s.seed}:${s.sectorId}:${s.nodeId}:${part}`;
export const combatSceneSeed = (s: GameState) => stableSeed(s, `combat:${s.combat!.encounterKey}`);
const cast = (s: GameState): NarrativeCast[] => s.crew.map(c => ({ id: c.id, status: c.status }));

/** Do not reveal chart nodes the player has not yet reached or been offered. */
export function liveChart(s: GameState, problem: (a: GameAction) => string | null): SectorChart {
  const sec = SECTORS[s.sectorId];
  const known = new Set(s.visited.filter(id => !!sec.nodes[id]));
  known.add(s.nodeId);
  // Routes out of previously visited nodes were shown on those visits.
  for (const id of [...known]) for (const e of sec.nodes[id].edges) known.add(e.to);
  const nodes = Object.values(sec.nodes).map(n => ({
    id: n.id,
    ...(known.has(n.id) ? { name: n.name, kind: n.kind } : {}),
    discovered: known.has(n.id),
    position: [n.x * 2 - 1, n.y * 2 - 1] as [number, number],
  }));
  const edges = Object.values(sec.nodes).flatMap(n => n.edges.map(e => {
    const visible = known.has(n.id) && known.has(e.to);
    const isOffer = n.id === s.nodeId;
    const reason = isOffer && visible ? problem({ type: 'JUMP', to: e.to }) : null;
    const quote = isOffer ? previewJump(s, e) : null;
    const fuel = quote ? quote.fuel : e.fuel;
    const supplies = quote ? quote.supplies : 0;
    return { from: n.id, to: e.to, fuel, supplies, visible,
      available: isOffer && visible && !reason,
      ...(isOffer && visible && reason ? { reason } : {}),
    };
  }));
  return { id: sec.id, name: sec.name, current: s.nodeId, visited: s.visited.filter(id => !!sec.nodes[id]), nodes, edges };
}

function interior(s: GameState): InteriorState {
  const systems: Record<string, { integrity: number; power: number }> = {};
  for (const [id, v] of Object.entries(s.ship.systems)) systems[id] = { integrity: v.integrity, power: v.power };
  return { ship: { systems, fires: [...s.ship.fires], breaches: [...s.ship.breaches] },
    crew: s.crew.map(c => ({ id: c.id, name: c.name, status: c.status, station: c.station, hp: c.hp })) };
}

/** A still, *not* an invented combat event replay: actual ships and health only. */
function combatScene(s: GameState): SceneDescriptor {
  const c = s.combat!;
  const def = c.enemy.defId;
  const archetype = archetypeFor(def);
  const snapshot = {
    player: { hull: s.ship.hull, hullMax: s.ship.hullMax, shield: s.ship.shield, shieldMax: s.ship.shieldMax, status: 'active' as const },
    enemy: { hull: c.enemy.hull, hullMax: c.enemy.hullMax, shield: c.enemy.shield, shieldMax: c.enemy.shieldMax, status: 'active' as const },
  };
  return createCombatScene({ seed: combatSceneSeed(s),
    enemy: { id: def, archetype, name: c.enemy.name },
    replay: { initial: snapshot, events: [{ kind: 'message', actor: 'player', text: c.intent.name }] },
  });
}

/** One scene per immutable engine state and view, not per scan tick or input focus. */
export function livePresentation(s: GameState, view: ScreenView, problem: (a: GameAction) => string | null): Presentation3D | undefined {
  if (view.id === 'game-pause' || view.id === 'game-journal' || view.id === 'game-stories' || view.id === 'game-story') return undefined;
  const key = view.id;
  let scenes = cached.get(s);
  if (!scenes) { scenes = new Map(); cached.set(s, scenes); }
  let scene = scenes.get(key);
  if (!scene) {
    const seed = stableSeed(s, view.id);
    const enc = s.encounter;
    if (view.id === 'game-nav') {
      scene = createNavigationScene({ seed, sector: liveChart(s, problem) });
    } else if (view.id === 'game-ship' || view.id === 'game-crew' || view.id === 'game-bridge') {
      scene = createScene({ seed, mode: 'interior', state: interior(s) });
    } else if (view.id === 'game-combat' && s.combat) {
      scene = combatScene(s);
    } else if (enc && view.id.startsWith('game-enc-') && encounterStages[`${enc.id}:${enc.sceneId}`]) {
      const def = encounterDef(s);
      const current = def?.scenes[enc.sceneId];
      scene = current ? createNarrativeScene({ seed, encounterId: enc.id, sceneId: enc.sceneId,
        title: view.title, text: current.text, cast: cast(s) }) : createScene({ seed, mode: 'ship' });
    } else if (view.id === 'game-dock') {
      scene = createScene({ seed, mode: 'station' });
    } else if (view.id.startsWith('game-enc-')) {
      scene = createScene({ seed, mode: 'derelict' });
    } else {
      scene = createScene({ seed, mode: 'ship' });
    }
    scenes.set(key, scene);
  }
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  const subtitle = view.id === 'game-nav' ? 'Sector chart · offered routes only' :
    view.id === 'game-combat' ? `${s.combat?.enemy.name ?? 'Hostile contact'} · live tactical view` :
    view.id.startsWith('game-enc-') ? 'Encounter · decisions remain in the command deck' :
    `${node.name} · ${SECTORS[s.sectorId].name}`;
  return { scene, heading: view.title, subtitle,
    dialogue: view.id.startsWith('game-enc-') ? scene.narrative?.text : undefined };
}

/** Opening beat is already screened for eligibility by the normal opening controller. */
export function openingPresentation(s: GameState, text: string): Presentation3D {
  const seed = stableSeed(s, 'opening');
  const scene = createNarrativeScene({ seed, stage: 'bridge', title: 'Opening transmission',
    text, cast: cast(s) });
  return { scene, heading: 'Opening transmission', subtitle: 'WAYFARER // INCOMING TRANSMISSION', dialogue: text };
}
