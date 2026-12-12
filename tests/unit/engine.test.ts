import { describe, expect, it } from 'vitest';
import { newGame, resolve, actionProblem } from '../../src/engine/game';
import type { GameAction, GameState } from '../../src/engine/types';
import { reactorCapacity, powerUsed, changeIntegrity } from '../../src/engine/core';
import type { GameEvent } from '../../src/engine/types';
import { SECTORS } from '../../src/content/sectors';
import { ENCOUNTERS } from '../../src/content/encounters';
import { ENEMIES } from '../../src/content/enemies';
import { validateState, wrap, unwrap } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

const fresh = (seed = 42, difficulty: 'story' | 'standard' | 'hard' = 'standard') => newGame({ seed, difficulty });

/** Walk to the Narrows ambush and start combat. */
function toCombat(seed = 42): GameState {
  let s = fresh(seed);
  s = run(s, { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'tamsin' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
  s = run(s, { type: 'JUMP', to: 'narrows' }, { type: 'CHOOSE', choiceId: 'fight' });
  return s;
}

describe('new game', () => {
  it('matches the specified starting ship, economy and crew', () => {
    const s = fresh();
    expect(s.ship.hull).toBe(30);
    expect(s.ship.shield).toBe(4);
    expect(s.ship.oxygen).toBe(10);
    expect(reactorCapacity(s)).toBe(6);
    expect(s.inventory).toEqual({ fuel: 8, supplies: 8, scrap: 6, parts: 3 });
    expect(s.crew.map((c) => c.name)).toEqual(['Mara Venn', 'Ivo Chen', 'Nia Okafor']);
    expect(s.crew.every((c) => c.hp === 8 && c.morale === 3 && c.fatigue === 0 && c.level === 1)).toBe(true);
    expect(s.ship.systems.weapons.power).toBe(2);
    expect(s.ship.systems.shields.power).toBe(1);
    expect(s.ship.systems.engines.power).toBe(2);
    expect(s.ship.systems.life_support.power).toBe(1);
    expect(s.ship.systems.medbay.power).toBe(0);
    expect(powerUsed(s)).toBe(6);
  });

  it('difficulty changes starting resources only as specified', () => {
    expect(fresh(1, 'story').inventory).toEqual({ fuel: 12, supplies: 12, scrap: 10, parts: 3 });
    expect(fresh(1, 'hard').inventory).toEqual({ fuel: 8, supplies: 6, scrap: 6, parts: 3 });
  });

  it('is deterministic for a seed', () => {
    const a = run(fresh(7), { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'sweep' });
    const b = run(fresh(7), { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'sweep' });
    expect(a).toEqual(b);
  });
});

describe('travel and upkeep', () => {
  it('a jump costs exactly the listed fuel and ceil(crew/3) supplies, once', () => {
    const s0 = fresh();
    const s1 = run(s0, { type: 'JUMP', to: 'kestrel' });
    expect(s1.inventory.fuel).toBe(7);
    expect(s1.inventory.supplies).toBe(7);
    expect(s1.nodeId).toBe('kestrel');
    expect(s1.phase).toBe('encounter');
    // Life support powered: oxygen +2, capped at 10.
    expect(s1.ship.oxygen).toBe(10);
  });

  it('reloading a saved state never consumes fuel twice', () => {
    const s1 = run(fresh(), { type: 'JUMP', to: 'kestrel' });
    const reloaded = unwrap(wrap(s1)).state!;
    expect(reloaded).toEqual(s1);
    expect(reloaded.inventory.fuel).toBe(7);
  });

  it('cannot jump from inside an unresolved encounter, or along a missing route', () => {
    const s1 = run(fresh(), { type: 'JUMP', to: 'kestrel' });
    expect(actionProblem(s1, { type: 'JUMP', to: 'tamsin' })).toMatch(/Finish or leave/);
    expect(actionProblem(fresh(), { type: 'JUMP', to: 'kappa' })).toMatch(/No route/);
  });

  it('short supplies hurt the crew with a stated penalty', () => {
    let s = fresh();
    s.inventory.supplies = 0;
    s = run(s, { type: 'JUMP', to: 'kestrel' });
    expect(s.crew.every((c) => c.hp === 7)).toBe(true);
    expect(s.crew.find((c) => c.id === 'mara')!.morale).toBe(2);
    // Nia is Resolute: ignores the first morale loss in the sector.
    expect(s.crew.find((c) => c.id === 'nia')!.morale).toBe(3);
  });

  it('offers the emergency tow before declaring stranded, then strands', () => {
    let s = run(fresh(), { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' });
    s = structuredClone(s);
    s.inventory.fuel = 0;
    s.inventory.scrap = 1;
    expect(actionProblem(s, { type: 'TOW' })).toBeNull();
    s = run(s, { type: 'TOW' });
    expect(s.inventory.fuel).toBe(2);
    expect(s.debt).toBe(3);
    expect(s.towUsed).toBe(true);
    s = structuredClone(s);
    s.inventory.fuel = 0;
    // Any action on the bridge now resolves the stranded state.
    const r = resolve(s, { type: 'SET_POWER', system: 'medbay', power: 0 });
    expect(r.error).toBe('No change.');
    const r2 = resolve(s, { type: 'SET_POWER', system: 'weapons', power: 1 });
    expect(r2.state.phase).toBe('ended');
    expect(r2.state.result?.cause).toBe('stranded');
  });
});

describe('encounters', () => {
  it('rewards are granted once and rolls are stored, so reload cannot re-roll', () => {
    const s1 = run(fresh(9), { type: 'JUMP', to: 'kestrel' });
    const a = run(s1, { type: 'CHOOSE', choiceId: 'sweep' });
    const b = run(unwrap(wrap(s1)).state!, { type: 'CHOOSE', choiceId: 'sweep' });
    expect(a.inventory).toEqual(b.inventory);
    const gained = a.inventory.scrap + a.inventory.parts - (s1.inventory.scrap + s1.inventory.parts);
    expect(gained).toBeGreaterThanOrEqual(2 + 1); // 2–5 salvage + Ivo's +1
    expect(a.encounter!.sceneId).toBe('recorder');
  });

  it('distress rescue costs a supply and gives the clue; strip gives scrap and standing -1', () => {
    const at = run(fresh(), { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' }, { type: 'JUMP', to: 'tamsin' });
    const rescued = run(at, { type: 'CHOOSE', choiceId: 'rescue' });
    expect(rescued.inventory.supplies).toBe(at.inventory.supplies - 1);
    expect(rescued.clues).toContain('crew_manifest');
    expect(rescued.factionStanding.haulers).toBe(1);
    const stripped = run(at, { type: 'CHOOSE', choiceId: 'strip' });
    expect(stripped.inventory.scrap).toBe(at.inventory.scrap + 4);
    expect(stripped.factionStanding.haulers).toBe(-1);
  });

  it("Mara's scan reveals the exact outcome of the probe before committing", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const at = run(fresh(seed), { type: 'JUMP', to: 'kestrel' }, { type: 'CHOOSE', choiceId: 'leave' }, { type: 'LEAVE' }, { type: 'JUMP', to: 'echo' });
      const scanned = run(at, { type: 'CHOOSE', choiceId: 'mara_scan' });
      const willHurt = scanned.encounter!.rolls.probe >= 0.5;
      const done = run(scanned, { type: 'CHOOSE', choiceId: 'probe' });
      expect(done.ship.systems.bridge.integrity).toBe(willHurt ? 2 : 3);
      expect(done.clues).toContain('echo_map');
    }
  });

  it('final relay: isolate always available; restore needs the relay log', () => {
    const s = fresh();
    s.nodeId = 'lantern';
    s.phase = 'bridge';
    const at = run(s, { type: 'JUMP', to: 'kappa' });
    expect(actionProblem(at, { type: 'CHOOSE', choiceId: 'restore' })).toMatch(/relay log/);
    const won = run(at, { type: 'CHOOSE', choiceId: 'isolate' });
    expect(won.phase).toBe('ended');
    expect(won.result).toMatchObject({ outcome: 'victory', ending: 'isolate' });
  });
});

describe('combat', () => {
  it('passes the worked first-round fixture from the specification', () => {
    let s = toCombat();
    // Fixture preconditions: hull 30, shield 4, laser power 2, gunner skill 2.
    s = structuredClone(s);
    s.ship.hull = 30;
    s.ship.shield = 4;
    const c = s.combat!;
    expect(c.enemy).toMatchObject({ hull: 12, shield: 2, systems: { weapons: 2, engines: 2, shields: 2 } });
    expect(c.intent).toMatchObject({ kind: 'attack', damage: 4, target: 'weapons' });
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } }, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(s.combat!.enemy.hull).toBe(8);
    expect(s.combat!.enemy.systems.weapons).toBe(1);
    expect(s.combat!.enemy.shield).toBe(1); // 0 after the hit, +1 regen
    expect(s.ship.hull).toBe(30); // pulse 4 - brace 3 = 1, absorbed by shield
    expect(s.ship.shield).toBe(4); // 3 after absorbing, +1 regen
    expect(s.ship.systems.weapons.integrity).toBe(3);
    expect(s.combat!.round).toBe(2);
    expect(s.combat!.intent).toMatchObject({ kind: 'attack', name: 'Incendiary heavy shot', damage: 6, target: 'engines', hazard: 'fire' });
  });

  it('nothing advances until Commit; plan can be undone; CP cap is 2', () => {
    let s = toCombat();
    s = run(s, { type: 'QUEUE', order: { kind: 'brace' } });
    expect(s.combat!.round).toBe(1);
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'brace' } })).toMatch(/already/);
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'retreat', to: 'lantern' } })).toMatch(/command points/);
    s = run(s, { type: 'UNDO' });
    expect(s.combat!.queued).toEqual([]);
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } });
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } })).toMatch(/once per round/);
  });

  it('validates the whole sequence: divert then fire uses the new power', () => {
    let s = toCombat();
    s = run(s, { type: 'QUEUE', order: { kind: 'divert', from: 'weapons', to: 'shields', amount: 1 } });
    expect(s.combat!.queued.length).toBe(1);
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } })).toBeNull();
    s = run(s, { type: 'CLEAR_ORDERS' }, { type: 'QUEUE', order: { kind: 'divert', from: 'weapons', to: 'reserve', amount: 2 } });
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } })).toMatch(/no power/);
  });

  it('a destroyed enemy never fires; rewards are given once', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.combat!.enemy.hull = 2;
    s.combat!.enemy.shield = 0;
    s.combat!.intent = { ...s.combat!.intent };
    const before = s.ship.hull;
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(s.phase).toBe('encounter');
    expect(s.combat).toBeNull();
    expect(s.ship.hull).toBe(before);
    expect(s.claimed).toContain('combat:narrows');
    expect(s.encounter!.done).toBe(true);
    expect(s.stats.enemiesDefeated).toBe(1);
  });

  it('disabling enemy weapons turns its attack into a public repair', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.combat!.enemy.systems.weapons = 1;
    s.combat!.enemy.shield = 0;
    const hull = s.ship.hull;
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'weapons' } }, { type: 'COMMIT' });
    expect(s.ship.hull).toBe(hull);
    expect(s.log.some((l) => /intent changed/i.test(l.text))).toBe(true);
    expect(s.combat!.enemy.systems.weapons).toBe(1);
  });

  it('an enemy flee is telegraphed a round ahead, never sprung mid-round', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.combat!.enemy.hull = 8;
    s.combat!.enemy.shield = 0;
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(s.combat).not.toBeNull();
    expect(s.combat!.enemy.hull).toBe(2);
    expect(s.combat!.intent.kind).toBe('flee');
    // Knock out its engines and it cannot escape.
    s = structuredClone(s);
    s.combat!.enemy.shield = 0;
    s.combat!.enemy.systems.engines = 0;
    s.combat!.enemy.hull = 20;
    s = run(s, { type: 'COMMIT' });
    expect(s.combat).not.toBeNull();
  });

  it('shield absorbs first; hull hit damages the targeted system and its crew', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.ship.shield = 0;
    s = run(s, { type: 'COMMIT' });
    expect(s.ship.hull).toBe(30 - 4);
    expect(s.ship.systems.weapons.integrity).toBe(2);
    expect(s.crew.find((c) => c.id === 'nia')!.hp).toBe(7);
    expect(s.ship.shield).toBe(1);
  });

  it('retreat escapes after the enemy acts, charges fuel once, no salvage', () => {
    let s = toCombat();
    const fuel = s.inventory.fuel;
    const supplies = s.inventory.supplies;
    s = run(s, { type: 'QUEUE', order: { kind: 'retreat', to: 'lantern' } }, { type: 'COMMIT' });
    expect(s.nodeId).toBe('lantern');
    expect(s.inventory.fuel).toBe(fuel - 1);
    expect(s.inventory.supplies).toBe(supplies - 1);
    expect(s.claimed).not.toContain('combat:narrows');
    expect(s.stats.retreats).toBe(1);
    expect(s.phase).toBe('encounter');
  });

  it('emergency: with all power lost Brace and Commit remain available', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.ship.systems.reactor.integrity = 0;
    for (const id of ['weapons', 'shields', 'engines', 'life_support', 'medbay'] as const) s.ship.systems[id].power = 0;
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'brace' } })).toBeNull();
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'repair', system: 'reactor', crewId: 'ivo' } })).toBeNull();
    expect(actionProblem(s, { type: 'COMMIT' })).toBeNull();
    expect(actionProblem(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } })).toMatch(/no power/);
  });

  it('reactor damage sheds power in the stated shed order and logs it', () => {
    const s = structuredClone(fresh());
    const ev: GameEvent[] = [];
    changeIntegrity(s, ev, 'reactor', -1); // capacity 6 -> 4: shed medbay (0), then weapons
    expect(reactorCapacity(s)).toBe(4);
    expect(s.ship.systems.weapons.power).toBe(0);
    expect(s.ship.systems.engines.power).toBe(2);
    expect(powerUsed(s)).toBe(4);
    expect(ev.some((e) => /Weapons lost 2 power/.test(e.text))).toBe(true);
    changeIntegrity(s, ev, 'reactor', -2); // capacity 0
    expect(powerUsed(s)).toBe(0);
  });

  it('hull 0 is a defeat with a debrief result', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.ship.hull = 1;
    s.ship.shield = 0;
    s = run(s, { type: 'COMMIT' });
    expect(s.phase).toBe('ended');
    expect(s.result).toMatchObject({ outcome: 'defeat', cause: 'hull' });
  });

  it('incapacitated crew die after 3 untreated rounds; treatment revives', () => {
    let s = toCombat();
    s = structuredClone(s);
    s.ship.systems.medbay.power = 1;
    s.ship.systems.weapons.power = 1;
    const nia = s.crew.find((c) => c.id === 'nia')!;
    nia.hp = 0;
    nia.status = 'down';
    const treated = run(s, { type: 'QUEUE', order: { kind: 'treat', patientId: 'nia', byId: 'mara' } }, { type: 'COMMIT' });
    expect(treated.crew.find((c) => c.id === 'nia')!.status).toBe('ok');
    let t = s;
    for (let i = 0; i < 3; i++) t = run(t, { type: 'QUEUE', order: { kind: 'brace' } }, { type: 'COMMIT' });
    expect(t.crew.find((c) => c.id === 'nia')!.status).toBe('dead');
  });

  it('save/reload mid-plan preserves queued orders, intent and rng', () => {
    let s = toCombat();
    s = run(s, { type: 'QUEUE', order: { kind: 'brace' } });
    const re = unwrap(wrap(s)).state!;
    expect(re.combat!.queued).toEqual([{ kind: 'brace' }]);
    expect(run(re, { type: 'COMMIT' })).toEqual(run(s, { type: 'COMMIT' }));
  });
});

describe('content validation', () => {
  it('every route, encounter, scene and enemy reference resolves', () => {
    for (const sec of Object.values(SECTORS)) {
      expect(sec.nodes[sec.start]).toBeTruthy();
      for (const n of Object.values(sec.nodes)) {
        if (n.encounter) expect(ENCOUNTERS[n.encounter], n.encounter).toBeTruthy();
        for (const e of n.edges) {
          expect(sec.nodes[e.to], `${n.id} -> ${e.to}`).toBeTruthy();
          expect(e.fuel).toBeGreaterThanOrEqual(0);
        }
        expect(n.edges.length <= 3).toBe(true);
      }
    }
    for (const enc of Object.values(ENCOUNTERS)) {
      expect(enc.scenes[enc.start]).toBeTruthy();
      if (enc.enemy) expect(ENEMIES[enc.enemy]).toBeTruthy();
      for (const sc of Object.values(enc.scenes)) {
        expect(sc.text.length).toBeGreaterThan(10);
        if (!sc.shop) expect(sc.choices.length).toBeGreaterThan(0);
        for (const ch of sc.choices) {
          expect(ch.label && ch.preview && (ch.result || (ch.chance?.successText && ch.chance.failureText)), `${enc.id}.${ch.id}`).toBeTruthy();
          if (ch.next) expect(enc.scenes[ch.next], `${enc.id}.${ch.next}`).toBeTruthy();
          for (const n of [ch.chance?.successNext, ch.chance?.failureNext]) if (n) expect(enc.scenes[n], `${enc.id}.${n}`).toBeTruthy();
          for (const r of [ch.chance?.roll, ch.revealedPreview?.roll]) if (r) expect(enc.rolls).toContain(r);
          for (const e of [...ch.effects, ...(ch.chance?.success ?? []), ...(ch.chance?.failure ?? [])]) {
            if (e.kind === 'salvage') expect(enc.rolls).toContain(e.roll);
            if (e.kind === 'combat') expect(ENEMIES[e.enemy]).toBeTruthy();
          }
        }
      }
    }
  });

  it('the final relay is reachable from the start, and the cheapest route is affordable on every difficulty', () => {
    const sec = SECTORS.drift;
    const best = new Map<string, number>([[sec.start, 0]]);
    const queue = [sec.start];
    while (queue.length) {
      const id = queue.shift()!;
      for (const e of sec.nodes[id].edges) {
        const cost = best.get(id)! + e.fuel;
        if (cost < (best.get(e.to) ?? Infinity)) {
          best.set(e.to, cost);
          queue.push(e.to);
        }
      }
    }
    const finalId = Object.values(sec.nodes).find((n) => n.final)!.id;
    expect(best.get(finalId)).toBeDefined();
    for (const d of ['story', 'standard', 'hard'] as const) expect(best.get(finalId)!).toBeLessThanOrEqual(fresh(1, d).inventory.fuel);
  });

  it('a fresh state passes save validation; garbage does not', () => {
    expect(validateState(fresh())).toBeNull();
    expect(unwrap('{bad').error).toBeTruthy();
    expect(unwrap(JSON.stringify({ format: 'deadsignal-save', state: { phase: 'nope' } })).error).toBeTruthy();
  });
});
