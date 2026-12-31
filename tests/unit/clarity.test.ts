/** Clarity batch: fuel advice, order shortcuts and confirmations never change a rule. */
import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/content/encounters';
import { captainPriorities } from '../../src/content/captainBrief';
import { startCombat } from '../../src/engine/combat';
import { startEncounter } from '../../src/engine/encounter';
import { affordableFuel, cannotJump, fuelPlan, fuelStopNeeded } from '../../src/engine/fuelPlan';
import { newGame, purchaseCost, resolve } from '../../src/engine/game';
import { Rng } from '../../src/engine/rng';
import { strandedState } from '../../src/engine/travel';
import type { GameState } from '../../src/engine/types';
import { SaveStore, unwrap, wrap } from '../../src/storage/save';
import { hintFor } from '../../src/ui/screens/hints';
import { Session } from '../../src/ui/session';

function atDock(fuel: number, scrap: number): GameState {
  const s = newGame({ seed: 4, difficulty: 'standard', mode: 'campaign' });
  s.nodeId = `${s.sectorId}:dock`;
  s.visited.push(s.nodeId);
  startEncounter(s, [], 'campaign_dock', new Rng(1));
  s.inventory.fuel = fuel;
  s.inventory.scrap = scrap;
  return s;
}

describe('fuel plan', () => {
  it('states the shortfall and never more than the dock can sell', () => {
    const p = fuelPlan(atDock(0, 40))!;
    expect(p.need).toBe(p.toExit + p.toNextDock!);
    expect(p.short).toBe(p.need);
    expect(affordableFuel(atDock(0, 40), p.short)).toBe(p.short);
    expect(affordableFuel(atDock(0, 5), p.short)).toBe(2);
    expect(affordableFuel(atDock(0, 1), p.short)).toBe(0);
    expect(fuelPlan(atDock(30, 0))!.short).toBe(0);
  });

  it('buying the plan in one go equals buying the same units singly, discounts included', () => {
    for (const discounted of [false, true]) {
      const s = atDock(0, 40);
      if (discounted) {
        s.crew[0].perks.push('negotiator');
        s.factionStanding.haulers = 2;
      }
      const qty = affordableFuel(s, fuelPlan(s)!.short);
      const once = resolve(s, { type: 'BUY', item: 'fuel', qty });
      expect(once.error).toBeFalsy();
      let singly = s;
      for (let i = 0; i < qty; i++) singly = resolve(singly, { type: 'BUY', item: 'fuel', qty: 1 }).state;
      expect(once.state.inventory).toEqual(singly.inventory);
      expect(once.state.encounter!.bought).toEqual(singly.encounter!.bought);
      expect(s.inventory.scrap - once.state.inventory.scrap).toBe(purchaseCost(s, 'fuel', qty));
    }
  });

  it('points an empty ship at the dock it is standing at, or at the tow', () => {
    const dock = resolve(atDock(0, 40), { type: 'LEAVE' }).state;
    expect(cannotJump(dock)).toBe(true);
    expect(fuelStopNeeded(dock)).toBe(true);
    expect(hintFor(dock, 'game-bridge')).toContain('Visit the dock again');
    const adrift = structuredClone(dock);
    adrift.nodeId = `${adrift.sectorId}:branch_c`;
    expect(strandedState(adrift)).toBe('tow');
    expect(hintFor(adrift, 'game-nav')).toContain('emergency tow');
    expect(captainPriorities(adrift).join(' ')).toContain('from the Bridge or Navigate');
  });
});

describe('repeat last orders', () => {
  const app = { play() {}, announce() {}, records: { note() {} }, settings: { graphicsEnabled: false, crewVoice: false }, sfx: { effect() {} } } as never;
  const store = () => {
    const m = new Map<string, string>();
    return new SaveStore({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as never);
  };
  function fight(): GameState {
    const s = newGame({ seed: 9, difficulty: 'standard', mode: 'campaign' });
    s.nodeId = `${s.sectorId}:gate`;
    startEncounter(s, [], 'c06_s1_gate', new Rng(3));
    startCombat(s, [], 'drift_warden', new Rng(3));
    return s;
  }
  const fire = { kind: 'fire', target: 'weapons', weapon: 'pulse_laser' } as const;

  it('gives exactly the state that queueing by hand gives, and leaves nothing in the save', () => {
    const a = new Session(fight(), 'expedition', store(), app);
    expect(a.repeatableOrders()).toBeNull();
    a.dispatch({ type: 'QUEUE', order: fire });
    a.dispatch({ type: 'QUEUE', order: { kind: 'brace' } });
    a.dispatch({ type: 'COMMIT' });
    const b = new Session(structuredClone(a.state), 'expedition', store(), app);
    // A reloaded fight does not remember: the shortcut is not saved.
    expect(b.repeatableOrders()).toBeNull();
    expect(a.repeatableOrders()).toHaveLength(2);
    expect(a.repeatOrders()).toBe(true);
    b.dispatch({ type: 'QUEUE', order: fire });
    b.dispatch({ type: 'QUEUE', order: { kind: 'brace' } });
    expect(a.state).toEqual(b.state);
    expect(unwrap(wrap(a.state)).state).toEqual(a.state);
  });

  it('is not offered when any order would be refused, or in another fight', () => {
    const a = new Session(fight(), 'expedition', store(), app);
    a.dispatch({ type: 'QUEUE', order: fire });
    a.dispatch({ type: 'QUEUE', order: { kind: 'brace' } });
    a.dispatch({ type: 'COMMIT' });
    const next = structuredClone(a.state);
    a.state.ship.systems.weapons.integrity = 0;
    expect(a.repeatableOrders()).toBeNull();
    next.combat!.encounterKey += ':other';
    a.state = next;
    expect(a.repeatableOrders()).toBeNull();
  });
});

describe('confirmations', () => {
  it('stay on every campaign choice that costs, risks, ends the run or gives up a clue', () => {
    let quick = 0;
    for (const d of Object.values(ENCOUNTERS).filter((x) => x.pack === 'c06')) {
      for (const c of Object.values(d.scenes).flatMap((x) => x.choices)) {
        const noteOnly = !c.chance && c.effects.every((e) => e.kind === 'flag');
        expect(!!c.confirm, `${d.id}.${c.id}`).toBe(!noteOnly);
        if (noteOnly) quick++;
      }
    }
    expect(quick).toBe(19);
  });
});

it('hints do not promise a way out that the scene does not offer', () => {
  const s = newGame({ seed: 5, difficulty: 'standard', mode: 'campaign' });
  startEncounter(s, [], 'c06_s1_gate', new Rng(1));
  expect(hintFor(s, 'game-enc-c06_s1_gate-start-open')).not.toMatch(/leav/i);
});
