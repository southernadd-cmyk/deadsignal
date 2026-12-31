import { describe, expect, it } from 'vitest';
import { startEncounter } from '../../src/engine/encounter';
import { newGame, resolve } from '../../src/engine/game';
import { clueNotes, PREVIEW_ENDINGS, RECORD_ENDINGS } from '../../src/engine/record';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { profilePrefix, profileStorage } from '../../src/storage/profile';
import { parseRecord, RECORD_KEY, RecordStore } from '../../src/storage/record';
import { SaveStore } from '../../src/storage/save';

function memory(): Storage {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear() };
}
const run = (seed: number, mode: 'campaign' | 'slice' = 'campaign', tutorial = false) => newGame({ seed, difficulty: 'standard', mode, tutorial });
/** Reach a real ending through the finale's own choice. */
function finish(s: GameState, choiceId: string): GameState {
  s.narrative.push('opening', 'departure');
  if (s.campaign) { s.sectorId = 'the_quiet_beyond'; s.nodeId = 'the_quiet_beyond:exit'; }
  startEncounter(s, [], s.campaign ? 'c06_final' : 'relay', new Rng(1));
  const r = resolve(s, { type: 'CHOOSE', choiceId });
  if (r.error) throw Error(r.error);
  return r.state;
}

describe('the endings and clues record', () => {
  it('knows eight published endings, each once, with text to read again', () => {
    expect(RECORD_ENDINGS.length).toBe(8);
    const all = [...RECORD_ENDINGS, ...PREVIEW_ENDINGS];
    expect(new Set(all.map((e) => e.key)).size).toBe(all.length);
    expect(all.every((e) => e.title && e.text.length > 40)).toBe(true);
  });

  it('records a real ending and says it is new only to the expedition that found it', () => {
    const store = new RecordStore(memory());
    const first = finish(run(1), 'destroy');
    expect(first.result?.endingVariantId).toBe('destroy');
    store.note(first);
    store.note(first);
    expect(store.counts()).toEqual({ endings: 1, allEndings: 8, clues: 0, allClues: 4 });
    expect(store.newIn(first).ending).toBe(true);
    const second = finish(run(2), 'destroy');
    store.note(second);
    expect(store.counts().endings).toBe(1);
    expect(store.newIn(second).ending).toBe(false);
    expect(store.newIn(first).ending).toBe(true);
  });

  it('keeps a clue after going back to before it, and after the run is deleted', () => {
    const raw = memory(), store = new RecordStore(raw), saves = new SaveStore(raw);
    const before = run(3), after = structuredClone(before);
    after.clues.push('echo_map');
    saves.save('expedition', after);
    store.note(after);
    store.note(before);
    saves.clear('expedition');
    expect(new RecordStore(raw).counts().clues).toBe(1);
  });

  it('counts a clue once although each voyage has its own note', () => {
    const store = new RecordStore(memory()), a = run(4), b = run(5, 'slice');
    a.clues.push('relay_log');
    b.clues.push('relay_log', 'crew_manifest');
    store.note(a);
    store.note(b);
    expect(store.counts().clues).toBe(2);
    expect(store.newIn(b).clues).toEqual(['crew_manifest']);
    expect(clueNotes('relay_log', store.read().clues).map((n) => n.voyage)).toEqual(['campaign', 'short']);
    expect(clueNotes('source_key', store.read().clues)).toEqual([]);
  });

  it('leaves defeats and practice voyages out', () => {
    const store = new RecordStore(memory()), lost = run(6), practice = run(7, 'slice', true);
    lost.result = { outcome: 'defeat', ending: null, cause: 'hull', title: 'Lost', text: 'Lost' } as GameState['result'];
    practice.clues.push('relay_log');
    store.note(lost);
    store.note(practice);
    expect(store.counts()).toMatchObject({ endings: 0, clues: 0 });
  });

  it('treats a damaged record as empty or partly readable, never as an error', () => {
    for (const bad of [null, '', '{', '7', '[]', '{"endings":[1],"clues":"x"}', '{"endings":{"campaign:destroy":4}}'])
      expect(parseRecord(bad)).toEqual({ endings: {}, clues: {} });
    expect(parseRecord('{"endings":{"campaign:destroy":"r","<b>":"r"},"clues":null}')).toEqual({ endings: { 'campaign:destroy': 'r' }, clues: {} });
    const raw = memory(), saves = new SaveStore(raw), s = run(8);
    s.clues.push('echo_map');
    raw.setItem(RECORD_KEY, '{broken');
    expect(saves.save('expedition', s)).toBe(true);
    expect(saves.load('expedition').state?.seed).toBe(8);
    const store = new RecordStore(raw);
    store.note(s);
    expect(store.counts().clues).toBe(1);
  });

  it('keeps finds for the visit when storage refuses them, then stores them', () => {
    const raw = memory(), s = run(9), t = run(10);
    let full = true;
    const store = new RecordStore({ ...raw, getItem: raw.getItem, setItem: (k: string, v: string) => { if (full) throw Error('full'); raw.setItem(k, v); } } as Storage);
    s.clues.push('echo_map');
    store.note(s);
    expect(store.counts().clues).toBe(1);
    expect(raw.getItem(RECORD_KEY)).toBeNull();
    full = false;
    t.clues.push('echo_map');
    store.note(t);
    expect(new RecordStore(raw).newIn(s).clues).toEqual(['echo_map']);
    expect(() => new RecordStore(undefined).note(s)).not.toThrow();
  });

  it('is separate for each hub player, under the prefix the hub clears', () => {
    const raw = memory(), origin = 'https://example.com', ids = ['a', 'b'].map((c) => c.repeat(32));
    const [a, b] = ids.map((id) => new RecordStore(profileStorage(raw, profilePrefix('?hubProfile=' + id, true, origin, '/switch/', origin))));
    a.note(finish(run(11), 'destroy'));
    expect([a.counts().endings, b.counts().endings]).toEqual([1, 0]);
    expect(raw.key(0)).toBe(`switch-hub-save-v1:${ids[0]}:deadsignal:record`);
    expect(new RecordStore(raw).counts().endings).toBe(0);
  });
});
