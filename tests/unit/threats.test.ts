/** Sector threats: what the escorts and the Cadence cost on Standard and Hard, and never twice. */
import { describe, expect, it } from 'vitest';
import { CAMPAIGN_SECTORS } from '../../src/content/campaign';
import { choiceNeedsConfirm, choicePreview, choiceProblem, startEncounter, visibleChoices } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { dockHasWayOn, nextRestorePoints, type RestorePoints } from '../../src/engine/retry';
import { Rng } from '../../src/engine/rng';
import { cadenceWarning, edgeNote, nodeScan } from '../../src/engine/threats';
import type { Difficulty, GameAction, GameState } from '../../src/engine/types';
import { unwrap, wrap } from '../../src/storage/save';

const PAID = ['standard', 'hard'] as const;
const FREE = ['relaxed', 'story'] as const;
const SECTOR = ['the_drift', 'the_shattered_relay', 'the_quiet_beyond'];
const ESCORT: GameAction = { type: 'CHOOSE', choiceId: 'escort' };

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}
function at(sector: number, node: string, encounter: string, difficulty: Difficulty, edit: (s: GameState) => void = () => undefined): GameState {
  const s = newGame({ seed: 4, difficulty, mode: 'campaign' });
  s.sectorId = SECTOR[sector - 1];
  s.nodeId = `${s.sectorId}:${node}`;
  s.visited.push(s.nodeId);
  startEncounter(s, [], encounter, new Rng(3));
  edit(s);
  return s;
}
const gate = (n: number, d: Difficulty, edit?: (s: GameState) => void) => at(n, 'gate', `c06_s${n}_gate`, d, edit);
/** Sector 2's exit, resolved: the next step is the crossing into the Quiet Beyond. */
const crossing = (d: Difficulty, edit: (s: GameState) => void = () => undefined) =>
  at(2, 'exit', 'c06_s2_exit', d, (s) => { s.encounter!.done = true; s.phase = 'bridge'; edit(s); });
const choice = (s: GameState, id: string) => visibleChoices(s).find((c) => c.id === id)!;
const text = (s: GameState) => s.encounter!.resultText!;
/** Everything a threat could touch. */
const holdings = (s: GameState) => ({ inv: s.inventory, ship: s.ship, crew: s.crew.map((c) => [c.id, c.fatigue, c.hp, c.morale]) });

describe('Drift Warden escort', () => {
  it.each(PAID)('%s: takes 3 supplies, after showing the cost and asking', (d) => {
    const s = gate(1, d, (x) => { x.inventory.supplies = 5; });
    expect(choicePreview(s, choice(s, 'escort'))).toContain('Costs 3 supplies (5 → 2)');
    expect(choiceNeedsConfirm(s, choice(s, 'escort'))).toBe(true);
    const after = run(s, ESCORT);
    expect(after.inventory).toEqual({ ...s.inventory, supplies: 2 });
    expect(text(after)).toContain('"Inspection first. We take three crates for the quarantine stores. I\'m sorry. I stopped asking who they feed."');
    expect(text(after)).toContain('−3 supplies (5 → 2).');
  });

  it('takes what there is when there are fewer, and nothing when there are none', () => {
    const two = gate(1, 'standard', (x) => { x.inventory.supplies = 2; });
    expect(choicePreview(two, choice(two, 'escort'))).toContain('all your supplies: 2');
    expect(run(two, ESCORT).inventory.supplies).toBe(0);
    const none = gate(1, 'standard', (x) => { x.inventory.supplies = 0; });
    expect(choiceProblem(none, choice(none, 'escort'))).toBeNull();
    expect(choiceNeedsConfirm(none, choice(none, 'escort'))).toBe(false);
    const after = run(none, ESCORT);
    expect(after.inventory.supplies).toBe(0);
    expect(text(after)).not.toContain('three crates');
    expect(run(after, { type: 'LEAVE' }, { type: 'JUMP', to: 'the_drift:exit' }).nodeId).toBe('the_drift:exit');
  });
});

describe('Quarantine Eye escort', () => {
  it.each(PAID)('%s: the scan does 2 damage to the shield system', (d) => {
    const s = gate(2, d);
    expect(choicePreview(s, choice(s, 'escort'))).toContain('Costs 2 shield system integrity (3 → 1 of 3)');
    const after = run(s, ESCORT);
    expect(after.ship.systems.shields.integrity).toBe(1);
    expect(after.inventory).toEqual(s.inventory);
    expect(text(after)).toContain('SCAN REQUIRES SHIELDS OPEN. The light goes through the hull, the crew and the shield coils. It is thorough. It is not gentle.');
  });

  it.each([2, 1, 0])('shields already at %i: passes, and the shields can be repaired without parts', (integrity) => {
    const s = gate(2, 'standard', (x) => {
      x.ship.systems.shields.integrity = integrity;
      if (!integrity) { x.ship.systems.shields.power = 0; x.ship.shield = 0; }
      x.inventory.parts = 0;
    });
    expect(choicePreview(s, choice(s, 'escort'))).toContain(integrity ? `(${integrity} → 0 of 3, destroyed until repaired)` : 'already destroyed: no cost');
    const after = run(s, ESCORT, { type: 'LEAVE' });
    expect(after.ship.systems.shields.integrity).toBe(0);
    expect(run(after, { type: 'REPAIR', system: 'shields' }).ship.systems.shields.integrity).toBe(1);
    expect(run(after, { type: 'JUMP', to: 'the_shattered_relay:exit' }).nodeId).toBe('the_shattered_relay:exit');
  });
});

describe('the Cadence', () => {
  it.each(PAID)('%s: warned before the crossing, then everyone gains 2 fatigue, up to 5', (d) => {
    const s = crossing(d, (x) => { x.crew[0].fatigue = 4; x.crew[1].fatigue = 2; });
    expect(cadenceWarning(s)).toContain('everyone gains 2 fatigue on arrival');
    expect(cadenceWarning(s)).toContain(`${s.crew[0].name}, ${s.crew[1].name} too tired`);
    const after = run(s, { type: 'NEXT_SECTOR' });
    expect(after.crew.map((c) => c.fatigue)).toEqual([5, 4, 2]);
    expect(text(after)).toContain('Nobody sleeps on the way in.');
    // A worn-out crew can still answer the beacon and travel on.
    const on = run(after, { type: 'CHOOSE', choiceId: 'reply' }, { type: 'LEAVE' }, { type: 'JUMP', to: 'the_quiet_beyond:branch_a' });
    expect(on.nodeId).toBe('the_quiet_beyond:branch_a');
    expect(on.crew.map((c) => c.fatigue)).toEqual([5, 4, 2]);
  });

  it('names Kit and Dax when they are aboard, and only people who are', () => {
    const rename = (ids: string[]) => crossing('standard', (x) => ids.forEach((id, i) => { x.crew[i].id = id; x.crew[i].name = id === 'kit' ? 'Kit Arden' : 'Dax Mercer'; }));
    const line = (s: GameState) => text(run(s, { type: 'NEXT_SECTOR' }));
    expect(line(rename(['dax', 'kit']))).toContain('Nobody sleeps on the way in. Kit is tapping a rhythm on the bulkhead. So is Dax, two decks down. Neither can hear the other.');
    expect(line(crossing('standard'))).toContain('Mara is tapping a rhythm on the bulkhead. So is Ivo, two decks down.');
    const alone = line(crossing('standard', (x) => { x.crew = x.crew.slice(0, 1); }));
    expect(alone).not.toContain('tapping');
  });
});

describe('what stays free', () => {
  it.each(PAID)('%s: the records, the Last Gate escort and the crossing into sector 2', (d) => {
    for (const [n, clue] of [[1, 'echo_map'], [2, 'crew_manifest'], [3, 'source_key']] as const) {
      const s = gate(n, d, (x) => { x.clues.push(clue); });
      expect(holdings(run(s, { type: 'CHOOSE', choiceId: 'credential' }))).toEqual(holdings(s));
      expect(choiceNeedsConfirm(s, choice(s, 'credential'))).toBe(false);
    }
    const last = gate(3, d);
    expect(choicePreview(last, choice(last, 'escort'))).toBe('No cost or combat salvage; crossing opens.');
    expect(holdings(run(last, ESCORT))).toEqual(holdings(last));
    const s = at(1, 'exit', 'c06_s1_exit', d, (x) => { x.encounter!.done = true; x.phase = 'bridge'; });
    expect(cadenceWarning(s)).toBeNull();
    expect(holdings(run(s, { type: 'NEXT_SECTOR' }))).toEqual(holdings(s));
  });

  it.each(FREE)('%s: nothing costs anything and no text says it does', (d) => {
    for (const n of [1, 2, 3]) {
      const s = gate(n, d);
      expect(choicePreview(s, choice(s, 'escort'))).toBe('No cost or combat salvage; crossing opens.');
      expect(choiceNeedsConfirm(s, choice(s, 'escort'))).toBe(false);
      const after = run(s, ESCORT);
      expect(holdings(after)).toEqual(holdings(s));
      expect(text(after)).not.toMatch(/three crates|SCAN REQUIRES/);
      const nodes = CAMPAIGN_SECTORS[s.sectorId].nodes;
      expect(nodeScan(s, nodes[s.nodeId])).toContain('escort for free');
      const edge = nodes[`${s.sectorId}:archive`].edges.find((e) => e.to === s.nodeId)!;
      expect(edgeNote(s, edge)).toContain('Escorted passage is free');
    }
    const s = crossing(d);
    expect(cadenceWarning(s)).toBeNull();
    const after = run(s, { type: 'NEXT_SECTOR' });
    expect(holdings(after)).toEqual(holdings(s));
    expect(after.encounter!.resultText).toBeNull();
  });

  it.each(PAID)('%s: the first two gates never claim to be free on the way there', (d) => {
    for (const n of [1, 2, 3]) {
      const s = gate(n, d);
      const nodes = CAMPAIGN_SECTORS[s.sectorId].nodes;
      const edge = nodes[`${s.sectorId}:archive`].edges.find((e) => e.to === s.nodeId)!;
      const seen = `${edgeNote(s, edge)} ${nodeScan(s, nodes[s.nodeId])}`;
      if (n < 3) {
        expect(seen).not.toMatch(/for free|is free/);
        expect(seen).toContain(n === 1 ? 'costs up to 3 supplies' : 'does 2 damage to your shield system');
      } else expect(seen).toContain('Escorted passage is free');
    }
  });
});

describe('saves and retry', () => {
  it('a save at a gate loads, pays once, and paying again is refused', () => {
    const s = unwrap(wrap(gate(1, 'standard'))).state!;
    const paid = unwrap(wrap(run(s, ESCORT))).state!;
    expect(paid.inventory.supplies).toBe(s.inventory.supplies - 3);
    expect(resolve(paid, ESCORT).error).toBeTruthy();
    // Even if the scene were open again, the same crossing is not charged twice.
    paid.encounter!.done = false;
    expect(run(paid, ESCORT).inventory.supplies).toBe(paid.inventory.supplies);
  });

  it('a save already in sector 3 is not charged for having entered it', () => {
    const s = at(3, 'arrival', 'c06_s3_arrival', 'standard');
    const loaded = unwrap(wrap(s)).state!;
    expect(loaded).toEqual(s);
    expect(run(loaded, { type: 'CHOOSE', choiceId: 'observe' }, { type: 'LEAVE' }).crew.map((c) => c.fatigue)).toEqual(s.crew.map((c) => c.fatigue));
    const crossed = run(crossing('standard'), { type: 'NEXT_SECTOR' });
    expect(unwrap(wrap(crossed)).state).toEqual(crossed);
  });

  it('nothing rolls dice, and returning to the last dock gives back what was paid after it', () => {
    const s = gate(1, 'standard');
    expect(run(s, ESCORT).rngState).toBe(run({ ...structuredClone(s), difficulty: 'story' }, ESCORT).rngState);
    let state = at(1, 'branch_a', 'c06_s1_arrival', 'standard', (x) => { x.encounter = null; x.phase = 'bridge'; });
    let retry: RestorePoints = {};
    const play = (a: GameAction) => { const next = run(state, a); retry = nextRestorePoints(retry, state, next); state = next; };
    play({ type: 'JUMP', to: 'the_drift:dock' });
    const docked = state.inventory.supplies;
    expect(dockHasWayOn(retry.dock!)).toBe(true);
    play({ type: 'LEAVE' });
    state = structuredClone(state);
    state.nodeId = 'the_drift:gate';
    startEncounter(state, [], 'c06_s1_gate', new Rng(3));
    play(ESCORT);
    expect(state.inventory.supplies).toBe(docked - 3);
    expect(retry.dock!.inventory.supplies).toBe(docked);
  });
});
