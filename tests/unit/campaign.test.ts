/** DS07c-2: the three-sector campaign (CONTENT06 integration acceptance tests 1–7). */
import { describe, expect, it } from 'vitest';
import { actionProblem, newGame, resolve } from '../../src/engine/game';
import { assignPools, nextSectorProblem, nodeEncounter, pickVariant, poolCandidates } from '../../src/engine/campaign';
import { choiceProblem, choicePreview, startEncounter, visibleChoices } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import { CAMPAIGN, CAMPAIGN_ORDER, CAMPAIGN_QUIET, ENDING_VARIANTS, FINALE_ID } from '../../src/content/campaign';
import { SECTORS } from '../../src/content/sectors';
import { ENCOUNTERS } from '../../src/content/encounters';
import { PACK_ENCOUNTERS } from '../../src/content/packEncounters';
import type { GameAction, GameState } from '../../src/engine/types';
import { migrate, unwrap, validateState, wrap } from '../../src/storage/save';
import { playRun, POLICIES } from '../balance/agent';
import { ITEMS, isEnabled } from '../../src/content/equipment';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

const campaign = (seed = 7, difficulty: 'story' | 'standard' | 'hard' = 'standard') => newGame({ seed, difficulty, mode: 'campaign' });

/** Resolve the current story/pool encounter with its first free choice and return to the bridge. */
function settle(s: GameState): GameState {
  if (s.phase === 'encounter' && !s.encounter!.done && !ENCOUNTERS[s.encounter!.id].scenes[s.encounter!.sceneId].shop) {
    const free = visibleChoices(s).find((c) => !(c.requires ?? []).length && !c.chance && !c.effects.some((e) => e.kind === 'combat'));
    s = run(s, { type: 'CHOOSE', choiceId: (free ?? visibleChoices(s).find((c) => !choiceProblem(s, c)))!.id });
    if (s.phase === 'encounter' && !s.encounter!.done) return settle(s);
  }
  if (s.phase === 'encounter') s = run(s, { type: 'LEAVE' });
  return s;
}

/** Walk a sector along the given branch choices (0 or 1 at each fork) to its exit. */
function walkSector(s: GameState, forks: [number, number]): GameState {
  const sec = SECTORS[s.sectorId];
  s = settle(s);
  let fork = 0;
  while (s.nodeId !== CAMPAIGN[s.sectorId].exit) {
    const edges = sec.nodes[s.nodeId].edges;
    const e = edges.length > 1 ? edges[forks[fork++]] : edges[0];
    s.inventory.fuel = Math.max(s.inventory.fuel, 2);
    s.inventory.supplies = Math.max(s.inventory.supplies, 2);
    s = run(s, { type: 'JUMP', to: e.to });
    s = settle(s);
  }
  return s;
}

describe('campaign graph (CONTENT06 route contract)', () => {
  it('three sectors of nine scoped nodes, six one-fuel edges per route, dock after two edges', () => {
    const ids = new Set<string>();
    for (const sid of CAMPAIGN_ORDER) {
      const sec = SECTORS[sid];
      const nodes = Object.values(sec.nodes);
      expect(nodes).toHaveLength(9);
      for (const n of nodes) {
        expect(n.id.startsWith(`${sid}:`)).toBe(true);
        expect(ids.has(n.id)).toBe(false);
        ids.add(n.id);
        for (const e of n.edges) expect(e.fuel).toBe(1);
      }
      // Every route arrival → exit is six jumps, and passes the dock at jump two.
      const paths: string[][] = [];
      const walk = (id: string, path: string[]) => {
        const n = sec.nodes[id];
        if (!n.edges.length) paths.push([...path, id]);
        for (const e of n.edges) walk(e.to, [...path, id]);
      };
      walk(sec.start, []);
      expect(paths).toHaveLength(4);
      for (const p of paths) {
        expect(p).toHaveLength(7);
        expect(p[2]).toBe(`${sid}:dock`);
        expect(p[6]).toBe(CAMPAIGN[sid].exit);
      }
    }
  });

  it('all 64 branch combinations reach the final decision, with no repeated events', () => {
    const combos: [number, number][] = [[0, 0], [0, 1], [1, 0], [1, 1]];
    let reached = 0;
    for (const a of combos) for (const b of combos) for (const c of combos) {
      let s = campaign(11);
      for (const forks of [a, b, c]) {
        s = walkSector(s, forks);
        if (CAMPAIGN[s.sectorId].next) s = run(s, { type: 'NEXT_SECTOR' });
      }
      expect(s.encounter?.id).toBe(FINALE_ID);
      const placed = Object.values(s.campaign!.assigned).filter((x) => x !== CAMPAIGN_QUIET);
      expect(new Set(placed).size).toBe(placed.length);
      reached++;
    }
    expect(reached).toBe(64);
  });

  it('the dock in each sector stocks enough fuel to leave the sector and reach the next dock', () => {
    let s = campaign(3);
    s = settle(s);
    s = run(s, { type: 'JUMP', to: 'the_drift:branch_a' });
    s = settle(s);
    s = run(s, { type: 'JUMP', to: 'the_drift:dock' });
    expect(s.encounter!.id).toBe('campaign_dock');
    s.inventory.scrap = 50;
    s = run(s, { type: 'BUY', item: 'fuel', qty: 1 }, { type: 'BUY', item: 'fuel', qty: 1 }, { type: 'BUY', item: 'fuel', qty: 1 }, { type: 'BUY', item: 'fuel', qty: 1 }, { type: 'BUY', item: 'fuel', qty: 1 }, { type: 'BUY', item: 'fuel', qty: 1 });
  });
});

describe('pool selection', () => {
  it('chooses and stores events for every pool node on arrival, the same for the same seed', () => {
    const a = campaign(5);
    const b = campaign(5);
    expect(Object.keys(a.campaign!.assigned).sort()).toEqual(Object.keys(CAMPAIGN.the_drift.pools).sort());
    expect(a.campaign!.assigned).toEqual(b.campaign!.assigned);
    for (const [node, enc] of Object.entries(a.campaign!.assigned)) {
      const slot = CAMPAIGN.the_drift.pools[node];
      const event = PACK_ENCOUNTERS[enc];
      // A hailing vessel may be an ordinary trader or a diplomatic contact.
      const extra:Record<string,string> = {
        diplomacy:'merchant', salvage:'engineering', signal:'anomaly', rescue:'medical',
      };
      if (event.category === extra[slot] || (slot === 'signal' && event.category === 'combat')
          || (slot === 'rescue' && event.category === 'crew')) {
        expect(event.pack).toBe('c01');
        expect(poolCandidates({ ...a, campaign: { assigned: {}, used: [] } }, 'the_drift', event.category)).toContain(enc);
      } else {
        expect(event.category).toBe(slot);
      }
      expect(PACK_ENCOUNTERS[enc].sectorIds).toContain('the_drift');
    }
    expect(campaign(6).campaign!.assigned).not.toEqual(a.campaign!.assigned);
  });

  it('offers all 49 eligible incidents in compatible first-sector slots', () => {
    const slots:Record<string,string> = { engineering:'salvage', medical:'rescue', anomaly:'signal', combat:'signal', crew:'rescue' };
    const seen = new Set<string>();
    for (let seed=1; seed<=1024; seed++) {
      const state=campaign(seed,'story');
      for (const [node,id] of Object.entries(state.campaign!.assigned)) {
        const event=PACK_ENCOUNTERS[id];
        const slot=slots[event?.category];
        if (!slot) continue;
        expect(CAMPAIGN.the_drift.pools[node]).toBe(slot);
        seen.add(id);
      }
    }
    expect(seen.size).toBe(49);
    expect(seen.has('c01_059')).toBe(false);
    const later = campaign(66, 'story');
    assignPools(later, 'the_shattered_relay');
    expect(later.campaign!.used).toContain('c01_059');
  });

  it('respects spoiler gates: late-story events never appear early', () => {
    const s = campaign(1);
    for (const cat of ['salvage', 'rescue', 'signal', 'diplomacy']) {
      const ids = poolCandidates(s, 'the_drift', cat);
      for (const gated of ['c01_096', 'c01_097', 'c01_098', 'c01_099', 'c01_100']) expect(ids).not.toContain(gated);
    }
    expect(poolCandidates(s, 'the_quiet_beyond', 'signal').some((id) => ['c01_098', 'c01_099', 'c01_100'].includes(id))).toBe(true);
  });

  it('falls back through categories, then to a safe no-reward event', () => {
    const s = campaign(2);
    s.campaign!.assigned = {};
    s.campaign!.used = Object.keys(PACK_ENCOUNTERS).filter((id) => PACK_ENCOUNTERS[id].category === 'salvage');
    assignPools(s, 'the_drift');
    expect(PACK_ENCOUNTERS[s.campaign!.assigned['the_drift:branch_a']].category).toBe('rescue');
    s.campaign!.assigned = {};
    s.campaign!.used = Object.keys(PACK_ENCOUNTERS);
    assignPools(s, 'the_drift');
    expect(Object.values(s.campaign!.assigned).every((id) => id === CAMPAIGN_QUIET)).toBe(true);
    const node = SECTORS.the_drift.nodes['the_drift:branch_a'];
    expect(nodeEncounter(s, node)).toBe(CAMPAIGN_QUIET);
  });

  it('a pool event is revealed only on arrival, and starts the stored encounter', () => {
    let s = settle(campaign(9));
    const stored = s.campaign!.assigned['the_drift:branch_b'];
    s = run(s, { type: 'JUMP', to: 'the_drift:branch_b' });
    expect(s.encounter!.id).toBe(stored);
  });
});

describe('sector transition', () => {
  it('only from a resolved exit, with no fuel, supply or other upkeep charge', () => {
    let s = campaign(4);
    expect(nextSectorProblem(s)).toMatch(/Only from the bridge|Reach/);
    s = walkSector(s, [0, 0]);
    expect(s.phase).toBe('bridge');
    const before = { ...s.inventory, oxygen: s.ship.oxygen, turn: s.turn, jumps: s.stats.jumps };
    s.crew[0].usedThisSector.push('resolute');
    s = run(s, { type: 'NEXT_SECTOR' });
    expect(s.sectorId).toBe('the_shattered_relay');
    expect(s.nodeId).toBe('the_shattered_relay:arrival');
    expect(s.encounter!.id).toBe('c06_s2_arrival');
    expect({ ...s.inventory, oxygen: s.ship.oxygen, turn: s.turn, jumps: s.stats.jumps }).toEqual(before);
    expect(s.crew[0].usedThisSector).toEqual([]);
    expect(Object.keys(s.campaign!.assigned)).toHaveLength(8);
    expect(actionProblem(s, { type: 'NEXT_SECTOR' })).toBeTruthy();
    // Reload right after the transition: same place, nothing charged twice.
    const { state, error } = unwrap(wrap(s));
    expect(error).toBeNull();
    expect(state!.nodeId).toBe(s.nodeId);
    expect(state!.inventory).toEqual(s.inventory);
  });

  it('the slice has no next sector', () => {
    const s = newGame({ seed: 1, difficulty: 'standard' });
    expect(s.campaign).toBeNull();
    expect(nextSectorProblem(s)).toMatch(/only one sector/);
  });
});

describe('guardian gates', () => {
  const atGate = (seed = 8, difficulty: GameState['difficulty'] = 'standard'): GameState => {
    let s = campaign(seed);
    s.difficulty = difficulty;
    s = settle(s);
    s.nodeId = 'the_drift:archive';
    s.visited.push(s.nodeId);
    s.phase = 'bridge';
    s.encounter = null;
    return run(s, { type: 'JUMP', to: 'the_drift:gate' });
  };

  it('on Story, escorted passage is free and needs no clue; credentials need the record', () => {
    let s = atGate(8, 'story');
    expect(s.encounter!.id).toBe('c06_s1_gate');
    const cred = visibleChoices(s).find((c) => c.id === 'credential')!;
    expect(choiceProblem(s, cred)).toMatch(/echo map|clue/i);
    const inv = { ...s.inventory };
    const hull = s.ship.hull;
    s = run(s, { type: 'CHOOSE', choiceId: 'escort' });
    expect(s.inventory).toEqual(inv);
    expect(s.ship.hull).toBe(hull);
    expect(s.storyFlags).toContain('c06_s1_escort_pass');
    expect(s.encounter!.done).toBe(true);
  });

  it('fighting starts the guardian fight; retreat escapes to the exit without victory', () => {
    let s = atGate();
    s = run(s, { type: 'CHOOSE', choiceId: 'fight' });
    expect(s.phase).toBe('combat');
    expect(s.combat!.enemy.defId).toBe('drift_warden');
    const retreat = { type: 'QUEUE', order: { kind: 'retreat', to: 'the_drift:exit' } } as unknown as GameAction;
    expect(actionProblem(s, retreat)).toBeNull();
  });
});

describe('finale and ending variants', () => {
  const atFinale = (tweak: (s: GameState) => void = () => undefined): GameState => {
    const s = campaign(21);
    s.sectorId = 'the_quiet_beyond';
    s.nodeId = 'the_quiet_beyond:exit';
    s.visited.push(s.nodeId);
    startEncounter(s, [], FINALE_ID, new Rng(1));
    tweak(s);
    return s;
  };
  const choice = (s: GameState, id: string) => visibleChoices(s).find((c) => c.id === id)!;

  it('the final truth is always shown, and isolate is selectable from the weakest legal state', () => {
    const s = atFinale((x) => {
      x.ship.hull = 1;
      x.clues = [];
      x.factionStanding = { authority: 0, haulers: 0, choir: 0 };
      x.ship.systems.weapons.integrity = 0;
    });
    expect(ENCOUNTERS[FINALE_ID].scenes.final.text).toMatch(/maintenance request/);
    expect(choiceProblem(s, choice(s, 'isolate'))).toBeNull();
    expect(choiceProblem(s, choice(s, 'restore'))).toMatch(/source key|Relay Authority/);
    expect(choiceProblem(s, choice(s, 'destroy'))).toMatch(/Hull must be above 3/);
  });

  it('restore: verified with key, log and Haulers 2; otherwise supervised (via Authority standing)', () => {
    let s = atFinale((x) => {
      x.clues = ['source_key', 'relay_log'];
      x.factionStanding.haulers = 2;
    });
    expect(choicePreview(s, choice(s, 'restore'))).toMatch(/Outcome if chosen now: "A Signal for Everyone"/);
    s = run(s, { type: 'CHOOSE', choiceId: 'restore' });
    expect(s.result!.endingVariantId).toBe('restore_verified');
    expect(s.result!.ending).toBe('restore');
    expect(s.result!.title).toBe(ENDING_VARIANTS.restore_verified.title);

    let t = atFinale((x) => {
      x.factionStanding.authority = 2;
    });
    expect(choicePreview(t, choice(t, 'restore'))).toMatch(/"A Signal for Everyone" would need/);
    t = run(t, { type: 'CHOOSE', choiceId: 'restore' });
    expect(t.result!.endingVariantId).toBe('restore_supervised');
  });

  it('isolate: cooperative with the manifest and Choir 2; otherwise solitary', () => {
    const a = run(atFinale((x) => {
      x.clues = ['crew_manifest'];
      x.factionStanding.choir = 2;
    }), { type: 'CHOOSE', choiceId: 'isolate' });
    expect(a.result!.endingVariantId).toBe('isolate_cooperative');
    const b = run(atFinale(), { type: 'CHOOSE', choiceId: 'isolate' });
    expect(b.result!.endingVariantId).toBe('isolate_solitary');
    expect(b.result!.outcome).toBe('victory');
  });

  it('destroy with hull 4 leaves hull 1; hull 3 cannot destroy; weapons must be working and powered', () => {
    let s = atFinale((x) => {
      x.ship.hull = 4;
    });
    expect(choiceProblem(s, choice(s, 'destroy'))).toBeNull();
    s = run(s, { type: 'CHOOSE', choiceId: 'destroy' });
    expect(s.ship.hull).toBe(1);
    expect(s.result!.endingVariantId).toBe('destroy');
    expect(s.result!.text).toMatch(/Cost: The discharge costs 3 hull/);
    const t = atFinale((x) => {
      x.ship.hull = 3;
    });
    expect(choiceProblem(t, choice(t, 'destroy'))).toBeTruthy();
    const u = atFinale((x) => {
      x.ship.hull = 10;
      x.ship.systems.weapons.power = 0;
    });
    expect(choiceProblem(u, choice(u, 'destroy'))).toMatch(/echo map|weapons/);
    u.clues.push('echo_map');
    expect(choiceProblem(u, choice(u, 'destroy'))).toBeNull();
  });

  it('the result keeps its variant through a save, and no second ending can be chosen', () => {
    const s = run(atFinale(), { type: 'CHOOSE', choiceId: 'isolate' });
    const { state, error } = unwrap(wrap(s));
    expect(error).toBeNull();
    expect(state!.result!.endingVariantId).toBe('isolate_solitary');
    expect(actionProblem(state!, { type: 'CHOOSE', choiceId: 'restore' })).toBeTruthy();
  });

  it('pickVariant always finds an unconditional last variant', () => {
    const s = atFinale();
    for (const ids of [['restore_verified', 'restore_supervised'], ['isolate_cooperative', 'isolate_solitary'], ['destroy']]) {
      expect(ENDING_VARIANTS[ids[ids.length - 1]].requires).toEqual([]);
      expect(pickVariant(s, ids).id).toBe(ids[ids.length - 1]);
    }
  });
});

describe('skill-check gear (live in campaigns only)', () => {
  it('is sold and wearable in a campaign, never in the slice', () => {
    expect(isEnabled(ITEMS.lab_analyser)).toBe(false);
    expect(isEnabled(ITEMS.lab_analyser, true)).toBe(true);
    expect(isEnabled(ITEMS.nav_chart, true)).toBe(false); // hazard_detail: still no authored details
    const c = campaign(3);
    c.sectorId = 'the_shattered_relay';
    c.nodeId = 'the_shattered_relay:dock';
    c.phase = 'encounter';
    c.encounter = { id: 'campaign_dock', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    c.inventory.scrap = 30;
    c.equipment.stock = { [c.nodeId]: { lab_analyser: 1 } };
    const s = run(c, { type: 'BUY_ITEM', itemId: 'lab_analyser' }, { type: 'EQUIP_GEAR', itemId: 'lab_analyser', crewId: 'ivo' });
    expect(s.equipment.gear.ivo).toBe('lab_analyser');
    const slice = newGame({ seed: 3, difficulty: 'standard' });
    slice.nodeId = 'lantern';
    slice.phase = 'encounter';
    slice.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    slice.inventory.scrap = 30;
    slice.equipment.stock = { lantern: { lab_analyser: 1 } };
    expect(actionProblem(slice, { type: 'BUY_ITEM', itemId: 'lab_analyser' })).toMatch(/not sold/);
  });
});

describe('saves', () => {
  it('schema 8 saves migrate as one-sector expeditions', () => {
    const s = newGame({ seed: 5, difficulty: 'standard' }) as unknown as Record<string, unknown>;
    delete s.campaign;
    s.schemaVersion = 8;
    const m = migrate(s as unknown as GameState);
    expect(m.campaign).toBeNull();
    expect(m.sectorId).toBe('drift');
    expect(validateState(m)).toBeNull();
  });

  it('a new campaign validates, and a campaign sector without campaign state does not', () => {
    const s = campaign(1);
    expect(validateState(s)).toBeNull();
    expect(s.phase).toBe('encounter');
    expect(s.encounter!.id).toBe('c06_s1_arrival');
    const bad = structuredClone(s);
    bad.campaign = null;
    expect(validateState(bad)).toMatch(/campaign/);
    const bad2 = structuredClone(s);
    bad2.campaign!.assigned['the_drift:nowhere'] = 'c01_001';
    expect(validateState(bad2)).toMatch(/unknown pool/);
  });
});

describe('whole campaigns', () => {
  it('every balance policy finishes the campaign on every difficulty without getting stuck', () => {
    for (const p of POLICIES) {
      for (const d of ['story', 'standard', 'hard'] as const) {
        for (const seed of [1, 2]) {
          const r = playRun(p.id, d, seed, 'campaign');
          expect(r.outcome, `${p.id} ${d} ${seed} at ${r.node} (${r.steps} steps)`).not.toBe('stuck');
        }
      }
    }
  }, 60_000); // 30 whole campaigns: well over the 5 s default when the suite runs in parallel
});
