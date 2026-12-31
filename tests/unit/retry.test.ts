import { describe, expect, it } from 'vitest';
import { startEncounter } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { dockHasWayOn, fightHasWayOn, nextRestorePoints, type RestorePoints } from '../../src/engine/retry';
import { Rng } from '../../src/engine/rng';
import type { GameAction, GameState } from '../../src/engine/types';
import { SaveStore, unwrap, wrap } from '../../src/storage/save';
import { profilePrefix, profileStorage } from '../../src/storage/profile';
import { achievementSignals } from '../../src/ui/hub-achievements';

interface Run { s: GameState; retry: RestorePoints }
function play(run: Run, ...actions: GameAction[]): Run {
  for (const a of actions) {
    const r = resolve(run.s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    run = { s: r.state, retry: nextRestorePoints(run.retry, run.s, r.state) };
  }
  return run;
}
/** A campaign ship on the bridge at `node` in the first sector. */
function at(node: string, edit: (s: GameState) => void = () => undefined): Run {
  const s = newGame({ seed: 4, difficulty: 'standard', mode: 'campaign' });
  s.nodeId = `the_drift:${node}`;
  s.visited.push(s.nodeId);
  s.phase = 'bridge';
  s.encounter = null;
  edit(s);
  return { s, retry: {} };
}
const DOCK = 'the_drift:dock';
/** Dock at the supply dock, undock, then meet the gate's guardian. */
function dockThenFight(edit: (s: GameState) => void = () => undefined): Run {
  const run = play(at('branch_a', edit), { type: 'JUMP', to: DOCK }, { type: 'LEAVE' });
  const s = structuredClone(run.s);
  s.nodeId = 'the_drift:gate';
  startEncounter(s, [], 'c06_s1_gate', new Rng(3));
  return play({ s, retry: run.retry }, { type: 'CHOOSE', choiceId: 'fight' });
}
/** Take every hit until the ship is lost. */
function lose(run: Run): Run {
  for (let i = 0; i < 60 && run.s.phase === 'combat'; i++) run = play(run, { type: 'COMMIT' });
  expect(run.s.result?.outcome).toBe('defeat');
  return run;
}
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 } as Storage;
};

describe('retry after defeat', () => {
  it('keeps the first moment of the fight and the arrival at the last dock', () => {
    const start = dockThenFight();
    const lost = lose(start);
    expect(lost.retry.fight).toEqual(start.s);
    expect(lost.retry.fight!.combat!.round).toBe(1);
    expect(lost.retry.dock!.nodeId).toBe(DOCK);
    expect(lost.retry.dock!.encounter).toMatchObject({ done: false, bought: {} });
  });

  it('uses the same dice: the same orders give the same round', () => {
    const lost = lose(dockThenFight());
    const round = (s: GameState) => play({ s, retry: {} }, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' }).s;
    expect(round(lost.retry.fight!)).toEqual(round(structuredClone(lost.retry.fight!)));
    expect(lost.retry.fight!.rngState).toBe(dockThenFight().s.rngState);
  });

  it('offers no fight when the run was not lost in one, and no dock when none was visited', () => {
    const noDock = lose(play(at('gate', (s) => startEncounter(s, [], 'c06_s1_gate', new Rng(3))), { type: 'CHOOSE', choiceId: 'fight' }));
    expect(noDock.retry.fight).toBeDefined();
    expect(noDock.retry.dock).toBeUndefined();
    // Out of oxygen on the last jump, long after any fight.
    const adrift = play(at('dock', (s) => {
      s.ship.oxygen = 0;
      s.ship.systems.life_support.power = 0;
      for (const c of s.crew) c.hp = 1;
    }), { type: 'JUMP', to: 'the_drift:branch_c' });
    expect(adrift.s.result?.outcome).toBe('defeat');
    expect(adrift.retry).toEqual({});
  });

  it('forgets a fight once it is over', () => {
    const run = dockThenFight((s) => { s.ship.hull = 30; });
    const s = structuredClone(run.s);
    s.combat!.enemy.hull = 1;
    s.combat!.enemy.shield = 0;
    const won = play({ s, retry: run.retry }, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(won.s.combat).toBeNull();
    expect(won.retry.fight).toBeUndefined();
    expect(won.retry.dock).toBeDefined();
  });

  it('never offers a dock with no way on, but does when fuel or the tow is within reach', () => {
    const arrive = (edit: (s: GameState) => void) => {
      const s = play(at('branch_a'), { type: 'JUMP', to: DOCK }).s;
      s.inventory.fuel = 0;
      s.inventory.scrap = 0;
      s.inventory.parts = 0;
      s.towUsed = true;
      edit(s);
      return s;
    };
    expect(dockHasWayOn(arrive(() => undefined))).toBe(false);
    expect(dockHasWayOn(arrive((s) => { s.towUsed = false; }))).toBe(true);
    expect(dockHasWayOn(arrive((s) => { s.inventory.scrap = 10; }))).toBe(true);
    expect(dockHasWayOn(arrive((s) => { s.inventory.parts = 6; s.inventory.scrap = 1; }))).toBe(true);
    expect(dockHasWayOn(arrive((s) => { s.inventory.scrap = 10; s.debt = 10; }))).toBe(false);
    const run = dockThenFight();
    expect(lose({ s: run.s, retry: { ...run.retry, dock: arrive(() => undefined) } }).retry.dock).toBeUndefined();
  });

  it('never offers a fight whose first round cannot be survived', () => {
    const s = structuredClone(dockThenFight().s);
    expect(fightHasWayOn(s)).toBe(true);
    s.ship.hull = 1;
    s.ship.shield = 0;
    s.combat!.intent = { ...s.combat!.intent, damage: 60 };
    s.crew.forEach((c) => { c.station = null; });
    s.inventory.fuel = 0;
    expect(fightHasWayOn(s)).toBe(false);
    const lost = play({ s, retry: { fight: s } }, { type: 'COMMIT' });
    expect(lost.s.result?.outcome).toBe('defeat');
    expect(lost.retry.fight).toBeUndefined();
  });

  it('survives closing the game, stays with its own player, and leaves older saves alone', () => {
    const raw = memory();
    const store = (id: string) => new SaveStore(profileStorage(raw, profilePrefix(`?hubProfile=${id.repeat(32)}`, true, 'https://x', '/switch/', 'https://x'))!);
    const lost = lose(dockThenFight());
    const other = at('dock').s;
    expect(store('a').save('expedition', lost.s, lost.retry)).toBe(true);
    expect(store('b').save('expedition', other)).toBe(true);
    const back = store('a').load('expedition');
    expect(back.state!.result?.outcome).toBe('defeat');
    expect(back.retry).toEqual(lost.retry);
    expect(store('b').load('expedition').retry).toEqual({});
    // The current live format has no restore points.
    const old = memory();
    old.setItem('deadsignal.save.expedition.current', wrap(lost.s));
    expect(new SaveStore(old).load('expedition')).toMatchObject({ state: lost.s, retry: {}, corrupt: null });
  });

  it('ignores a damaged or foreign restore point without losing the save', () => {
    const lost = lose(dockThenFight());
    const store = memory();
    const env = JSON.parse(wrap(lost.s, lost.retry));
    env.retry.fight.ship = 'gone';
    env.retry.dock.runId = 'someone-else';
    store.setItem('deadsignal.save.expedition.current', JSON.stringify(env));
    expect(unwrap(JSON.stringify(env)).error).toBeNull();
    expect(new SaveStore(store).load('expedition')).toMatchObject({ corrupt: null, retry: {} });
  });

  it('keeps the save when storage has no room for the restore points', () => {
    const lost = lose(dockThenFight());
    const small = memory();
    const limit = wrap(lost.s).length + 10;
    const tight = { ...small, setItem: (k: string, v: string) => { if (v.length > limit) throw new Error('full'); small.setItem(k, v); } } as Storage;
    expect(new SaveStore(tight).save('expedition', lost.s, lost.retry)).toBe(true);
    expect(new SaveStore(tight).load('expedition')).toMatchObject({ state: lost.s, retry: {} });
  });

  it('restores rewards with everything else, and a defeat itself awards nothing', () => {
    const run = dockThenFight();
    const before = play(run, { type: 'QUEUE', order: { kind: 'brace' } }).s;
    const lost = lose(run);
    expect(achievementSignals(before, lost.s, { type: 'COMMIT' })).toEqual([]);
    expect(lost.retry.fight!.inventory).toEqual(run.s.inventory);
    expect(lost.retry.fight!.claimed).toEqual(run.s.claimed);
    expect(lost.retry.fight!.crew).toEqual(run.s.crew);
  });
});
