/**
 * Local, offline simulation helpers (no telemetry). legalActions() enumerates every
 * action the reducer would accept in a state; it is used by the soft-lock tests and
 * later by balance simulations. It uses actionProblem(), so it can never disagree with
 * the rules the UI uses.
 */
import { availableStories, currentScene } from './stories';
import { SECTORS } from '../content/sectors';
import { allHazards } from './core';
import { visibleChoices } from './encounter';
import { actionProblem } from './game';
import { Rng } from './rng';
import { type GameAction, type GameState, type Order, POWERED, SKILLS, STATIONS, SYSTEM_IDS } from './types';

function candidates(s: GameState): GameAction[] {
  const out: GameAction[] = [];
  const living = s.crew.filter((c) => c.status !== 'dead');
  const ok = s.crew.filter((c) => c.status === 'ok');
  const node = SECTORS[s.sectorId].nodes[s.nodeId];
  if (s.phase === 'combat') {
    const orders: Order[] = [{ kind: 'brace' }, { kind: 'evade' }, { kind: 'scan' }];
    for (const t of ['hull', 'weapons', 'engines', 'shields'] as const) orders.push({ kind: 'fire', target: t });
    for (const c of ok) {
      for (const id of SYSTEM_IDS) orders.push({ kind: 'repair', system: id, crewId: c.id });
      for (const h of allHazards(s)) orders.push({ kind: 'control', system: h.system, hazard: h.hazard, crewId: c.id });
      for (const p of living) orders.push({ kind: 'treat', patientId: p.id, byId: c.id });
    }
    for (const e of node.edges) orders.push({ kind: 'retreat', to: e.to });
    for (const from of ['reserve', ...POWERED] as const)
      for (const to of ['reserve', ...POWERED] as const) for (const amount of [1, 2]) orders.push({ kind: 'divert', from, to, amount });
    for (const o of orders) out.push({ type: 'QUEUE', order: o });
    out.push({ type: 'UNDO' }, { type: 'CLEAR_ORDERS' }, { type: 'COMMIT' });
    return out;
  }
  for (const e of node.edges) out.push({ type: 'JUMP', to: e.to });
  out.push({ type: 'TOW' }, { type: 'REVISIT_DOCK' }, { type: 'LEAVE' });
  for (const ch of visibleChoices(s)) out.push({ type: 'CHOOSE', choiceId: ch.id });
  for (const id of availableStories(s)) {
    for (const ch of currentScene(s, id).choices) out.push({ type: 'STORY_CHOOSE', storyId: id, choiceId: ch.id });
    out.push({ type: 'STORY_DECLINE', storyId: id });
  }
  for (const item of ['fuel', 'supplies', 'parts', 'hull', 'recruit'] as const) out.push({ type: 'BUY', item });
  out.push({ type: 'SELL', item: 'parts' }, { type: 'PAY_DEBT' });
  for (const id of SYSTEM_IDS) out.push({ type: 'REPAIR', system: id });
  for (const h of allHazards(s)) out.push({ type: 'CONTROL_HAZARD', system: h.system, hazard: h.hazard });
  for (const id of POWERED) for (let p = 0; p <= 2; p++) out.push({ type: 'SET_POWER', system: id, power: p });
  for (const c of living) {
    out.push({ type: 'TALK', crewId: c.id });
    out.push({ type: 'TREAT', crewId: c.id }, { type: 'REST', crewId: c.id }, { type: 'ASSIGN', crewId: c.id, station: null });
    for (const st of STATIONS) out.push({ type: 'ASSIGN', crewId: c.id, station: st });
    for (const k of SKILLS) out.push({ type: 'LEVEL_UP', crewId: c.id, pick: { skill: k } });
  }
  return out;
}

export function legalActions(s: GameState): GameAction[] {
  if (s.phase === 'ended') return [];
  return candidates(s).filter((a) => actionProblem(s, a) === null);
}

/** Actions that move the run forward (as opposed to housekeeping). */
export function isProgress(a: GameAction): boolean {
  return ['JUMP', 'TOW', 'CHOOSE', 'LEAVE', 'COMMIT', 'PAY_DEBT'].includes(a.type);
}

export { Rng };
