/** DS08-3: crew voice lines (narrative01 N08 + CONTENT02 dialogue). */
import { describe, expect, it } from 'vitest';
import n08 from '../../content/dead-signal/narrative01/N08.json' with { type: 'json' };
import { newGame, resolve } from '../../src/engine/game';
import { startCombat } from '../../src/engine/combat';
import { speak, voiceEvents } from '../../src/engine/voice';
import { Rng } from '../../src/engine/rng';
import { makeCrew } from '../../src/content/crew';
import { N08_TRIGGERS, VOICE_LINES, VOICE_PRIORITY } from '../../src/content/voice';
import type { GameAction, GameEvent, GameState } from '../../src/engine/types';
import { migrate, validateState } from '../../src/storage/save';

const said = (ev: GameEvent[]) => ev.filter((e) => e.voice).map((e) => e.text);

function inFight(): GameState {
  const s = newGame({ seed: 12, difficulty: 'standard' });
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}

function step(s: GameState, a: GameAction) {
  const r = resolve(s, a);
  if (r.error) throw new Error(r.error);
  return r;
}

describe('content', () => {
  it('all 33 N08 lines load, unchanged, under the 11 N08 triggers, every speaker real crew', () => {
    const lines = N08_TRIGGERS.flatMap((t) => VOICE_LINES[t]);
    expect(lines).toHaveLength(33);
    const raw = (n08 as { records: { beats: { text: string }[] }[] }).records.flatMap((r) => r.beats.map((b) => b.text));
    expect(lines.map((l) => l.text).sort()).toEqual(raw.sort());
    for (const t of N08_TRIGGERS) expect(VOICE_LINES[t]).toHaveLength(3);
  });
  it('every CONTENT02 crew member has their situational lines', () => {
    for (const t of ['lowHull', 'lowOxygen', 'highFatigue', 'allyIncapacitated', 'combatVictory', 'levelUp', 'clueDiscovered'] as const) {
      expect(VOICE_LINES[t].filter((l) => l.id.startsWith('c02_')).length, t).toBe(12);
      expect(VOICE_LINES[t].length, t).toBe(t === 'combatVictory' ? 36 : 12);
    }
    for (const t of ['low_fuel', 'low_supplies', 'hull_breach', 'crew_injured', 'sector_change'] as const) {
      expect(VOICE_LINES[t]).toHaveLength(24);
      expect(new Set(VOICE_LINES[t].map((l) => l.speaker)).size).toBe(12);
    }
    expect(new Set(VOICE_PRIORITY).size).toBe(VOICE_PRIORITY.length);
  });
});

describe('when lines are said', () => {
  it('a fight starting brings one combat_start line from someone aboard and conscious', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    const b = structuredClone(s);
    s.nodeId = 'ice';
    s.phase = 'encounter';
    s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    startCombat(s, [], 'raider', new Rng(1));
    const ev: GameEvent[] = [];
    speak(b, s, { type: 'CHOOSE', choiceId: 'x' }, ev);
    // Speakers rotate in roster order, so the first fight's line is Mara's.
    expect(said(ev)).toEqual(['Mara Venn: "Engaging combat trim now—keep your eyes on range and shield draw."']);
    expect(s.log.at(-1)!.text).toBe(said(ev)[0]);
  });

  it('at most one line per action, the most urgent first', () => {
    const s = inFight();
    const b = structuredClone(s);
    s.ship.hull = 9;
    s.ship.oxygen = 3;
    s.crew[1].status = 'down';
    s.crew[1].hp = 0;
    const ev: GameEvent[] = [];
    speak(b, s, { type: 'COMMIT' }, ev);
    expect(said(ev)).toHaveLength(1);
    // Incapacitation outranks oxygen and hull; Ivo is down, so he is not the speaker.
    expect(said(ev)[0]).toMatch(/^(Mara Venn|Nia Okafor):/);
    expect(said(ev)[0]).not.toMatch(/^Ivo/);
  });

  it('dead, absent or incapacitated crew never speak; with no eligible speaker nothing is said', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    const b = structuredClone(s);
    for (const c of s.crew) if (c.id !== 'mara') c.status = 'down';
    s.phase = 'encounter';
    startCombat(s, [], 'raider', new Rng(1));
    const ev: GameEvent[] = [];
    speak(b, s, { type: 'CHOOSE', choiceId: 'x' }, ev);
    // combat_start has lines by Nia, Mara and Ivo: only Mara is conscious.
    expect(said(ev)[0]).toMatch(/^Mara Venn:/);
    const t = newGame({ seed: 12, difficulty: 'standard' });
    const tb = structuredClone(t);
    t.crew.find((c) => c.id === 'mara')!.status = 'dead';
    for (const c of t.crew) if (c.id !== 'mara') c.status = 'down';
    t.phase = 'encounter';
    startCombat(t, [], 'raider', new Rng(1));
    const ev2: GameEvent[] = [];
    speak(tb, t, { type: 'CHOOSE', choiceId: 'x' }, ev2);
    expect(said(ev2)).toEqual([]);
  });

  it('flavour triggers speak once per stop and rotate speakers across stops', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    const speakers: string[] = [];
    for (let i = 0; i < 4; i++) {
      const b = structuredClone(s);
      b.combat = null;
      s.phase = 'encounter';
      startCombat(s, [], 'raider', new Rng(1));
      const ev: GameEvent[] = [];
      speak(b, s, { type: 'CHOOSE', choiceId: 'x' }, ev);
      const ev2: GameEvent[] = [];
      speak(b, s, { type: 'CHOOSE', choiceId: 'x' }, ev2);
      expect(said(ev2)).toEqual([]); // same stop: not again
      speakers.push(said(ev)[0].split(':')[0]);
      s.visited.push(`stop${i}`);
    }
    expect(speakers).toEqual(['Mara Venn', 'Ivo Chen', 'Nia Okafor', 'Mara Venn']);
  });

  it('first-person lines come only from the crew member concerned', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    const b = structuredClone(s);
    s.crew[2].fatigue = 4;
    expect(voiceEvents(b, s, { type: 'LEAVE' })).toEqual([{ trigger: 'highFatigue', about: 'nia' }]);
    const ev: GameEvent[] = [];
    speak(b, s, { type: 'LEAVE' }, ev);
    expect(said(ev)[0]).toMatch(/^Nia Okafor:/);
  });

  it('crossings only: staying at low hull says nothing more', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    s.ship.hull = 9;
    const b = structuredClone(s);
    s.ship.hull = 8;
    expect(voiceEvents(b, s, { type: 'LEAVE' })).toEqual([]);
  });

  it('the real reducer adds the line after the action’s own messages; failed actions say nothing', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    s.ship.systems.engines.integrity = 1;
    const r = step(s, { type: 'REPAIR', system: 'engines' });
    const logs = r.events.filter((e) => e.kind === 'log');
    expect(logs.at(-1)!.voice).toBe(true);
    expect(logs.slice(0, -1).every((e) => !e.voice)).toBe(true);
    expect(resolve(r.state, { type: 'REPAIR', system: 'engines' }).events).toEqual([]);
  });

  it('a recruit can speak once aboard', () => {
    const s = newGame({ seed: 12, difficulty: 'standard' });
    s.crew.push(makeCrew('tomas'));
    s.crew[0].status = 'down';
    s.crew[1].status = 'down';
    s.ship.systems.engines.integrity = 1;
    const r = step(s, { type: 'REPAIR', system: 'engines' });
    expect(said(r.events)[0]).toMatch(/^Tomas/);
  });
});

describe('saves', () => {
  it('schema 11 saves gain an empty voice record; bad records are refused', () => {
    const s = newGame({ seed: 1, difficulty: 'standard' }) as unknown as Record<string, unknown>;
    delete s.voice;
    s.schemaVersion = 11;
    const m = migrate(s as unknown as GameState);
    expect(m.voice).toEqual({ n: {}, at: {} });
    expect(validateState(m)).toBeNull();
    m.voice.n.nonsense = 1;
    expect(validateState(m)).toMatch(/unknown voice trigger/);
  });
});
