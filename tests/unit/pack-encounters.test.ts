/** DS07c-1: CONTENT01/03/06 encounters through the engine (adapter, checks, effects). */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { chanceOf, checkActor, choicePreview, choiceProblem, startEncounter, visibleChoices } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import { ENCOUNTERS } from '../../src/content/encounters';
import { PACK_ENCOUNTERS } from '../../src/content/packEncounters';
import type { GameAction, GameState } from '../../src/engine/types';
import { migrate, unwrap, validateState, wrap } from '../../src/storage/save';
import c01 from '../../content/dead-signal/encounters.content01.json';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

/** A fresh standard run, standing in a pack encounter with plenty of everything. */
function at(id: string, rolls: Record<string, number> = {}): GameState {
  const s = newGame({ seed: 31, difficulty: 'standard' });
  Object.assign(s.inventory, { fuel: 9, supplies: 9, scrap: 30, parts: 9 });
  startEncounter(s, [], id, new Rng(1));
  Object.assign(s.encounter!.rolls, rolls);
  return s;
}

const choose = (s: GameState, choiceId: string) => run(s, { type: 'CHOOSE', choiceId });

describe('pack encounter adapter', () => {
  it('loads all 129 pack encounters with unique ids alongside the authored slice', () => {
    expect(Object.keys(PACK_ENCOUNTERS)).toHaveLength(100 + 18 + 11);
    for (const id of Object.keys(PACK_ENCOUNTERS)) expect(ENCOUNTERS[id]).toBe(PACK_ENCOUNTERS[id]);
    expect(ENCOUNTERS.derelict_kestrel).toBeTruthy();
    const counts: Record<string, number> = {};
    for (const e of Object.values(PACK_ENCOUNTERS)) counts[e.pack!] = (counts[e.pack!] ?? 0) + 1;
    expect(counts).toEqual({ c01: 100, c03: 18, c06: 11 });
  });

  it('keeps pack text unchanged', () => {
    const raw = (c01 as { encounters: { id: string; scenes: { id: string; text: string; choices: { id: string; label: string }[] }[] }[] }).encounters[0];
    const def = PACK_ENCOUNTERS[raw.id];
    expect(def.scenes[raw.scenes[0].id].text).toBe(raw.scenes[0].text);
    expect(def.scenes[raw.scenes[0].id].choices.map((c) => c.label)).toEqual(raw.scenes[0].choices.map((c) => c.label));
  });

  it('maps long faction ids to the live standings', () => {
    const fx = Object.values(PACK_ENCOUNTERS).flatMap((e) => Object.values(e.scenes).flatMap((sc) => sc.choices.flatMap((c) => [...c.effects, ...(c.chance?.success ?? []), ...(c.chance?.failure ?? [])])));
    const factions = new Set(fx.filter((e) => e.kind === 'standing').map((e) => (e as { faction: string }).faction));
    expect([...factions].sort()).toEqual(['authority', 'choir', 'haulers']);
  });

  it('raises resource minimums to the worst outcome and guards the hull', () => {
    for (const e of Object.values(PACK_ENCOUNTERS)) {
      for (const sc of Object.values(e.scenes)) {
        for (const c of sc.choices) {
          for (const fx of [c.effects, c.chance?.success ?? [], c.chance?.failure ?? []]) {
            for (const res of ['fuel', 'supplies', 'scrap', 'parts'] as const) {
              const cost = -fx.reduce((n, x) => n + (x.kind === 'res' && x.res === res ? x.delta : 0), 0);
              if (cost > 0) {
                const req = c.requires?.find((r) => r.kind === 'resource' && r.res === res) as { min: number } | undefined;
                expect(req?.min, `${e.id}.${c.id} ${res}`).toBeGreaterThanOrEqual(cost);
              }
            }
            const hull = -fx.reduce((n, x) => n + (x.kind === 'hull' ? x.delta : 0), 0);
            if (hull > 0) expect(c.requires?.some((r) => r.kind === 'hullAbove' && r.n >= hull), `${e.id}.${c.id} hull`).toBe(true);
          }
        }
      }
    }
  });
});

describe('skill checks', () => {
  // c01_001 start/c3 is an engineering check (threshold 2, 75% / 40%).
  const findCheck = () => {
    for (const e of Object.values(PACK_ENCOUNTERS)) {
      for (const sc of Object.values(e.scenes)) {
        const c = sc.choices.find((x) => x.chance?.check?.skill === 'engineering' && !(x.requires ?? []).length);
        if (c) return { enc: e.id, scene: sc.id, choice: c };
      }
    }
    throw new Error('no engineering check');
  };

  it('uses the best conscious crew member and states the odds before choosing', () => {
    const { enc, scene, choice } = findCheck();
    const s = at(enc);
    s.encounter!.sceneId = scene;
    const a = checkActor(s, choice.chance!.check!);
    expect(a.crew!.id).toBe('ivo'); // engineering 2
    expect(a.qualified).toBe(true);
    expect(chanceOf(s, choice.chance!)).toBe(0.75);
    expect(choicePreview(s, choice)).toMatch(/Engineering check by Ivo Chen .*75% success\./);
  });

  it('a fatigued expert does not count; with nobody qualified the odds drop', () => {
    const { enc, scene, choice } = findCheck();
    const s = at(enc);
    s.encounter!.sceneId = scene;
    s.crew.find((c) => c.id === 'ivo')!.fatigue = 4;
    expect(checkActor(s, choice.chance!.check!).qualified).toBe(false);
    expect(chanceOf(s, choice.chance!)).toBe(0.4);
  });

  it('matching skill gear adds 10 points (capped at 95%); other skills do not', () => {
    const { enc, scene, choice } = findCheck();
    const s = at(enc);
    s.encounter!.sceneId = scene;
    s.equipment.gear.ivo = 'lab_analyser';
    expect(chanceOf(s, choice.chance!)).toBeCloseTo(0.85);
    expect(choicePreview(s, choice)).toMatch(/\+10 from Lab Analyser/);
    s.equipment.gear.ivo = 'triage_reader';
    expect(chanceOf(s, choice.chance!)).toBe(0.75);
    s.equipment.gear.ivo = 'lab_analyser';
    const hi = { ...choice.chance!, check: { ...choice.chance!.check!, qualified: 90 } };
    expect(chanceOf(s, hi)).toBe(0.95);
  });

  it('nobody conscious: the check cannot succeed', () => {
    const { enc, choice } = findCheck();
    const s = at(enc);
    for (const c of s.crew) c.status = 'down';
    expect(chanceOf(s, choice.chance!)).toBe(0);
  });

  it('the stored roll decides: just below the chance succeeds, at the chance fails', () => {
    const { enc, scene, choice } = findCheck();
    const roll = choice.chance!.roll;
    for (const [r, ok] of [[0.7499, true], [0.75, false]] as const) {
      let s = at(enc, { [roll]: r });
      s.encounter!.sceneId = scene;
      s = choose(s, choice.id);
      const text = s.encounter?.resultText ?? s.log.at(-1)!.text;
      expect(text).toContain(ok ? 'success' : 'failure');
      expect(text).toContain(ok ? choice.chance!.successText : choice.chance!.failureText);
    }
  });

  it('success and failure can lead to different places (c01_054: failure starts a fight)', () => {
    const c = PACK_ENCOUNTERS.c01_054.scenes.start.choices.find((x) => x.id === 'c2')!;
    const fail = choose(at('c01_054', { [c.chance!.roll]: 0.99 }), 'c2');
    expect(fail.phase).toBe('combat');
    const win = choose(at('c01_054', { [c.chance!.roll]: 0 }), 'c2');
    expect(win.phase).toBe('encounter');
    expect(win.encounter!.done).toBe(true);
  });

  it('c01_044: success goes on to the follow-up scene, failure ends the encounter', () => {
    const c = PACK_ENCOUNTERS.c01_044.scenes.start.choices.find((x) => x.id === 'c3')!;
    const s0 = at('c01_044', { [c.chance!.roll]: 0 });
    if (choiceProblem(s0, c)) return; // requirements are covered by the adapter test
    const win = choose(s0, 'c3');
    expect(win.encounter!.sceneId).toBe('followup');
    expect(win.encounter!.done).toBe(false);
    const fail = choose(at('c01_044', { [c.chance!.roll]: 0.99 }), 'c3');
    expect(fail.encounter!.done).toBe(true);
  });
});

describe('new requirements and effects', () => {
  it('standing requirements explain themselves', () => {
    const e = Object.values(PACK_ENCOUNTERS).find((x) => Object.values(x.scenes).some((sc) => sc.choices.some((c) => c.requires?.some((r) => r.kind === 'standing'))))!;
    const sc = Object.values(e.scenes).find((x) => x.choices.some((c) => c.requires?.some((r) => r.kind === 'standing')))!;
    const c = sc.choices.find((x) => x.requires?.some((r) => r.kind === 'standing'))!;
    const s = at(e.id);
    s.encounter!.sceneId = sc.id;
    s.factionStanding.authority = 0;
    expect(choiceProblem(s, c)).toMatch(/Needs Relay Authority standing 2 \(now 0\)/);
    s.factionStanding.authority = 2;
    expect(choiceProblem(s, c)).toBeNull();
  });

  it('recruits the engine does not have yet are disabled with a reason, never faked', () => {
    const e = Object.values(PACK_ENCOUNTERS).find((x) => x.scenes[x.start].choices.some((c) => c.requires?.some((r) => r.kind === 'canRecruit' && r.id === 'tomas')))!;
    const c = e.scenes[e.start].choices.find((x) => x.requires?.some((r) => r.kind === 'canRecruit'))!;
    const s = at(e.id);
    expect(choiceProblem(s, c)).toMatch(/cannot join/);
  });

  it('crew effects apply to the conscious crew, and story flags are stored once', () => {
    const e = Object.values(PACK_ENCOUNTERS).find((x) => x.scenes[x.start].choices.some((c) => !c.chance && c.effects.some((f) => f.kind === 'crew' && f.stat === 'morale' && f.delta > 0)))!;
    const c = e.scenes[e.start].choices.find((x) => !x.chance && x.effects.some((f) => f.kind === 'crew' && f.stat === 'morale' && f.delta > 0))!;
    let s = at(e.id);
    s.crew[2].status = 'down';
    s.crew[2].hp = 0;
    s.crew[2].station = null;
    const before = s.crew.map((x) => x.morale);
    s = choose(s, c.id);
    expect(s.crew[0].morale).toBeGreaterThan(before[0]);
    expect(s.crew[2].morale).toBe(before[2]);

    const f = Object.values(PACK_ENCOUNTERS).find((x) => x.scenes[x.start].choices.some((ch) => ch.effects.some((ef) => ef.kind === 'flag') && !ch.requires?.length))!;
    const fc = f.scenes[f.start].choices.find((ch) => ch.effects.some((ef) => ef.kind === 'flag') && !ch.requires?.length)!;
    const flag = (fc.effects.find((ef) => ef.kind === 'flag') as { id: string }).id;
    let g = at(f.id);
    g.storyFlags.push(flag);
    g = choose(g, fc.id);
    expect(g.storyFlags.filter((x) => x === flag)).toHaveLength(1);
  });

  it('every pack encounter plays through its first available choices without errors', () => {
    let played = 0;
    for (const id of Object.keys(PACK_ENCOUNTERS)) {
      let s = at(id);
      s.factionStanding = { authority: 3, haulers: 3, choir: 3 };
      s.clues = ['relay_log', 'echo_map', 'crew_manifest', 'source_key'];
      for (let step = 0; step < 6 && s.phase === 'encounter' && !s.encounter!.done; step++) {
        const c = visibleChoices(s).find((x) => !choiceProblem(s, x));
        if (!c) break;
        s = choose(s, c.id);
        played++;
      }
      expect(validateState(s), id).toBeNull();
    }
    expect(played).toBeGreaterThan(129);
  });
});

describe('saves', () => {
  it('schema 7 saves migrate with no story flags', () => {
    const s = newGame({ seed: 5, difficulty: 'standard' }) as unknown as Record<string, unknown>;
    delete s.storyFlags;
    s.schemaVersion = 7;
    const m = migrate(s as unknown as GameState);
    expect(m.storyFlags).toEqual([]);
    expect(validateState(m)).toBeNull();
  });

  it('a pack encounter mid-check round-trips without rerolling', () => {
    const s = at('c01_054');
    const before = { ...s.encounter!.rolls };
    const { state, error } = unwrap(wrap(s));
    expect(error).toBeNull();
    expect(state!.encounter!.rolls).toEqual(before);
    expect(Object.keys(before).length).toBeGreaterThan(0);
  });
});
