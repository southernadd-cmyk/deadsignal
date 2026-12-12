import { describe, expect, it } from 'vitest';
import { CREW_NARRATIVE_RECORD_IDS, placedCrewRecordIds } from '../../src/content/narrativeCrew';
import { newGame, resolve } from '../../src/engine/game';
import { openingLines, nextTalk, talkProblem } from '../../src/engine/narrative';

describe('N01–N04 crew narrative', () => {
  it('accounts for every authored record', () => {
    expect([...placedCrewRecordIds()].sort()).toEqual([...new Set(CREW_NARRATIVE_RECORD_IDS)].sort());
  });
  for (const mode of ['slice', 'campaign'] as const) {
    it('completes the opening once in ' + mode, () => {
      const s = newGame({seed: 42, difficulty: 'standard', mode});
      expect(openingLines(s).length).toBeGreaterThan(0);
      const r = resolve(s, {type: 'OPENING_DONE'});
      expect(r.error).toBeNull();
      expect(r.state.narrative).toContain('opening');
      expect(r.state.rngState).toBe(s.rngState);
      expect(resolve(r.state, {type: 'OPENING_DONE'}).error).not.toBeNull();
    });
  }
  it('blocks the full opening in the tutorial', () => {
    const s = newGame({seed: 42, difficulty: 'story', tutorial: true});
    expect(resolve(s, {type: 'OPENING_DONE'}).error).not.toBeNull();
  });
  it('permits a crew talk once per sector without consuming resources', () => {
    const s = newGame({seed: 42, difficulty: 'standard', mode: 'slice'});
    const c = s.crew.find(c => nextTalk(s,c.id))!;
    expect(c).toBeDefined();
    expect(talkProblem(s,c.id)).toBeNull();
    const r = resolve(s,{type:'TALK',crewId:c.id});
    expect(r.error).toBeNull();
    expect(r.state.inventory).toEqual(s.inventory);
    expect(r.state.turn).toBe(s.turn);
    expect(talkProblem(r.state,c.id)).not.toBeNull();
  });
});
