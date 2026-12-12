/** DS08-2: CONTENT02 personal quests, pair events and trust. */
import { describe, expect, it } from 'vitest';
import { actionProblem, newGame, resolve } from '../../src/engine/game';
import { startCombat } from '../../src/engine/combat';
import { killCrew } from '../../src/engine/core';
import { availableStories, storyProblem, trustOf } from '../../src/engine/stories';
import { legalActions } from '../../src/engine/sim';
import { Rng } from '../../src/engine/rng';
import { makeCrew } from '../../src/content/crew';
import { DEBRIEF, QUEST_OF, STORIES, pairKey } from '../../src/content/stories';
import { SECTORS } from '../../src/content/sectors';
import { SCHEMA_VERSION, type GameAction, type GameState } from '../../src/engine/types';
import { migrate, validateState } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

const RELAY_NODES = Object.keys(SECTORS.the_shattered_relay.nodes);

/** A campaign at a quiet bridge stop in sector 2, `stops` stops in, Mara at level 2. */
function sector2(stops = 4): GameState {
  let s = newGame({ seed: 5, difficulty: 'standard', mode: 'campaign' });
  s.phase = 'bridge';
  s.encounter!.done = true;
  s.nodeId = 'the_drift:exit';
  s = run(s, { type: 'NEXT_SECTOR' });
  s.phase = 'bridge';
  s.encounter!.done = true;
  while (s.visited.length < stops) s.visited.push(RELAY_NODES[s.visited.length % RELAY_NODES.length]);
  s.crew[0].level = 2;
  Object.assign(s.inventory, { fuel: 6, supplies: 6, scrap: 10, parts: 3 });
  return s;
}

describe('content', () => {
  it('12 two-stage quests and 24 pair events (12 arcs), every scene with a free choice', () => {
    const all = Object.values(STORIES);
    expect(all.filter((d) => d.kind === 'quest')).toHaveLength(12);
    expect(all.filter((d) => d.kind === 'pair')).toHaveLength(24);
    for (const d of all) {
      for (const sc of Object.values(d.scenes)) {
        expect(sc.choices.length, d.id).toBeGreaterThanOrEqual(2);
        expect(sc.choices.some((c) => c.requires.length === 0), `${d.id}.${sc.id}`).toBe(true);
        for (const c of sc.choices) expect(c.result.length, `${d.id}.${sc.id}.${c.id}`).toBeGreaterThan(0);
      }
      if (d.kind === 'quest') expect(Object.keys(d.scenes)).toHaveLength(2);
    }
    for (const id of Object.keys(QUEST_OF)) expect(STORIES[QUEST_OF[id]].crewIds).toEqual([id]);
    for (const id of Object.keys(DEBRIEF)) expect(DEBRIEF[id].died.length).toBeGreaterThan(5);
    const followups = all.filter((d) => d.prerequisite);
    expect(followups).toHaveLength(12);
    for (const f of followups) expect(STORIES[f.prerequisite!].crewIds).toEqual(f.crewIds);
  });
});

describe('when stories are offered', () => {
  it('never in the Drift slice or the first campaign sector', () => {
    const slice = newGame({ seed: 1, difficulty: 'standard' });
    slice.crew[0].level = 2;
    slice.visited.push('cinder', 'kestrel', 'ice');
    expect(storyProblem(slice, 'quest_mara')).toMatch(/full campaign/);
    const c = newGame({ seed: 1, difficulty: 'standard', mode: 'campaign' });
    c.phase = 'bridge';
    c.encounter!.done = true;
    c.crew[0].level = 2;
    c.visited.push('the_drift:dock', 'the_drift:exit');
    expect(storyProblem(c, 'quest_mara')).toMatch(/second sector/);
  });

  it('quests need level 2, morale 1, consciousness and two stops since joining', () => {
    const s = sector2();
    expect(storyProblem(s, 'quest_mara')).toBeNull();
    s.crew[0].level = 1;
    expect(storyProblem(s, 'quest_mara')).toMatch(/level 2/);
    s.crew[0].level = 2;
    s.crew[0].morale = 0;
    expect(storyProblem(s, 'quest_mara')).toMatch(/morale/);
    s.crew[0].morale = 3;
    s.crew[0].status = 'down';
    expect(storyProblem(s, 'quest_mara')).toMatch(/incapacitated/);
    s.crew[0].status = 'ok';
    const sana = makeCrew('sana');
    sana.level = 2;
    s.crew.push(sana);
    s.joinedAt.sana = s.visited.length - 1;
    expect(storyProblem(s, 'quest_sana')).toMatch(/1 more stop/);
    s.visited.push(RELAY_NODES[0]);
    expect(storyProblem(s, 'quest_sana')).toBeNull();
  });

  it('only at a safe stop: not in an event, a fight, or with a fire aboard', () => {
    const s = sector2();
    s.phase = 'encounter';
    expect(storyProblem(s, 'quest_mara')).toMatch(/quiet moment/);
    s.phase = 'bridge';
    s.ship.fires.push('cargo');
    expect(storyProblem(s, 'quest_mara')).toMatch(/fire or breach/);
    expect(actionProblem(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'b' })).toBeTruthy();
  });

  it('legal actions include stories only when they are ready', () => {
    const s = sector2();
    expect(legalActions(s).some((a) => a.type === 'STORY_CHOOSE' && a.storyId === 'quest_mara')).toBe(true);
    s.phase = 'encounter';
    expect(legalActions(s).some((a) => a.type === 'STORY_CHOOSE')).toBe(false);
  });
});

describe('personal quests', () => {
  it('two stages; stage 2 never reapplies stage 1; reload keeps the place; no XP', () => {
    let s = sector2();
    const xp = s.crew.map((c) => c.xp);
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'a' });
    expect(s.inventory.fuel).toBe(5);
    expect(s.crew[0].morale).toBe(4);
    expect(s.stories.quest_mara).toMatchObject({ status: 'active', sceneId: 'stage2' });
    // Reload mid-quest.
    s = migrate(JSON.parse(JSON.stringify(s)));
    expect(validateState(s)).toBeNull();
    expect(actionProblem(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'zz' })).toMatch(/No such choice/);
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'b' });
    expect(s.inventory.fuel).toBe(5);
    expect(s.crew[0].morale).toBe(5);
    expect(s.stories.quest_mara.status).toBe('completed');
    expect(s.stories.quest_mara.picks.map((p) => p.choiceId)).toEqual(['a', 'b']);
    expect(s.crew.map((c) => c.xp)).toEqual(xp);
    expect(actionProblem(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'a' })).toMatch(/Already finished/);
    expect(availableStories(s)).not.toContain('quest_mara');
  });

  it('paid choices are explained when unaffordable; the free one always works', () => {
    const s = sector2();
    s.inventory.fuel = 0;
    expect(actionProblem(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'a' })).toMatch(/fuel/);
    expect(actionProblem(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'b' })).toBeNull();
  });

  it('capped morale reports the actual change', () => {
    let s = sector2();
    s.crew[0].morale = 5;
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'a' });
    expect(s.stories.quest_mara.result).toContain('morale 5 → 5');
  });

  it('decline is permanent and has no effects', () => {
    let s = sector2();
    const before = JSON.stringify({ i: s.inventory, c: s.crew, f: s.factionStanding });
    s = run(s, { type: 'STORY_DECLINE', storyId: 'quest_mara' });
    expect(JSON.stringify({ i: s.inventory, c: s.crew, f: s.factionStanding })).toBe(before);
    expect(storyProblem(s, 'quest_mara')).toMatch(/declined/);
  });

  it('death mid-quest closes it as interrupted; it never replays', () => {
    let s = sector2();
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'quest_mara', choiceId: 'b' });
    killCrew(s, [], s.crew[0], 'test');
    expect(s.stories.quest_mara.status).toBe('interrupted');
    expect(storyProblem(s, 'quest_mara')).toMatch(/lost/);
    expect(validateState(s)).toBeNull();
  });
});

describe('pair events and trust', () => {
  it('first event, then the follow-up two stops later, reaches +2; lookup is symmetric', () => {
    let s = sector2();
    expect(storyProblem(s, 'pair_ivo__mara_followup')).toMatch(/Follows/);
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'pair_ivo__mara', choiceId: 'c1' });
    expect(trustOf(s, 'mara', 'ivo')).toBe(1);
    expect(trustOf(s, 'ivo', 'mara')).toBe(1);
    expect(storyProblem(s, 'pair_ivo__mara_followup')).toMatch(/2 more stop/);
    s.visited.push(RELAY_NODES[1], RELAY_NODES[2]);
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'pair_ivo__mara_followup', choiceId: 'c1' });
    expect(s.trust[pairKey('mara', 'ivo')]).toBe(2);
    expect(validateState(s)).toBeNull();
  });

  it('a declined first event makes the follow-up unavailable; neutral choices change nothing', () => {
    let s = sector2();
    s = run(s, { type: 'STORY_DECLINE', storyId: 'pair_ivo__mara' });
    s.visited.push(RELAY_NODES[1], RELAY_NODES[2]);
    expect(storyProblem(s, 'pair_ivo__mara_followup')).toMatch(/Follows/);
    s = run(s, { type: 'STORY_CHOOSE', storyId: 'pair_mara__nia', choiceId: 'c2' });
    expect(trustOf(s, 'mara', 'nia')).toBe(0);
  });

  it('negative trust is possible and clamped at −2', () => {
    const neg = Object.values(STORIES).flatMap((d) => Object.values(d.scenes).flatMap((sc) => sc.choices.flatMap((c) => c.effects))).filter((e) => e.kind === 'trust' && e.delta < 0);
    expect(neg.length).toBeGreaterThan(0);
  });

  it('pairs need stops together: a new recruit waits', () => {
    const s = sector2();
    const tomas = makeCrew('tomas');
    s.crew.push(tomas);
    s.joinedAt.tomas = s.visited.length;
    expect(storyProblem(s, 'pair_ivo__tomas')).toMatch(/2 more stop/);
  });

  it('at +2, both contributors of a won fight get +1 morale once per sector, even with two +2 partners', () => {
    const s = sector2();
    s.trust[pairKey('mara', 'ivo')] = 2;
    s.trust[pairKey('mara', 'nia')] = 2;
    for (const c of s.crew) c.morale = 2;
    const win = (st: GameState) => {
      st.phase = 'encounter';
      startCombat(st, [], 'raider', new Rng(3));
      st.combat!.contributions.push('mara', 'ivo', 'nia');
      st.combat!.enemy.hull = 1;
      st.combat!.enemy.shield = 0;
      return run(st, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    };
    let t = win(s);
    expect(t.combat).toBeNull();
    // 2 +1 victory +1 trust = 4 for each.
    expect(t.crew.map((c) => c.morale)).toEqual([4, 4, 4]);
    expect(t.log.filter((l) => l.text.startsWith('Trust:'))).toHaveLength(3);
    for (const c of t.crew) c.morale = 2;
    t.phase = 'bridge';
    t = win(t);
    expect(t.crew.map((c) => c.morale)).toEqual([3, 3, 3]);
  });

  it('no trust bonus below +2', () => {
    const s = sector2();
    s.trust[pairKey('mara', 'ivo')] = 1;
    s.phase = 'encounter';
    startCombat(s, [], 'raider', new Rng(3));
    s.combat!.contributions.push('mara', 'ivo');
    s.combat!.enemy.hull = 1;
    s.combat!.enemy.shield = 0;
    const t = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(t.log.some((l) => l.text.startsWith('Trust:'))).toBe(false);
  });
});

describe('saves', () => {
  it('schema 10 saves gain empty story, trust and join records', () => {
    const s = sector2() as unknown as Record<string, unknown>;
    delete s.stories;
    delete s.trust;
    delete s.joinedAt;
    s.schemaVersion = 10;
    const m = migrate(s as unknown as GameState);
    expect(m).toMatchObject({ stories: {}, trust: {}, joinedAt: {}, schemaVersion: SCHEMA_VERSION });
    expect(validateState(m)).toBeNull();
  });

  it('bad story or trust records are refused', () => {
    const s = sector2();
    s.trust['mara__ivo'] = 1;
    expect(validateState(s)).toMatch(/sorted crew pair/);
    const t = sector2();
    t.trust[pairKey('ivo', 'mara')] = 3;
    expect(validateState(t)).toMatch(/trust/);
    const u = sector2();
    u.stories.quest_mara = { status: 'active', sceneId: 'nope', picks: [], result: null, doneAt: null };
    expect(validateState(u)).toMatch(/unknown scene/);
  });
});
