/** DS08-4: narrative01 N05–N07 placed by docs/narrative01/MAPPING_PROPOSAL.md. */
import { describe, expect, it } from 'vitest';
import { newGame, resolve } from '../../src/engine/game';
import { startEncounter } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import { makeCrew } from '../../src/content/crew';
import { CAMPAIGN_DOCK, CAMPAIGN_QUIET } from '../../src/content/campaign';
import { AMBIENT, CREW_DEBRIEF, EPILOGUES, GUARDIANS, NARRATIVE_LEFT_OUT, NARRATIVE_RECORD_IDS, SCENE_BEATS, placedRecordIds } from '../../src/content/narrative';
import { debriefQuote } from '../../src/ui/narrativeView';
import { SCHEMA_VERSION, type GameState } from '../../src/engine/types';
import { migrate, validateState } from '../../src/storage/save';

const texts = (s: GameState) => s.log.map((l) => l.text);

function campaign(): GameState {
  return newGame({ seed: 21, difficulty: 'standard', mode: 'campaign' });
}

describe('accounting', () => {
  it('every N05–N07 record is placed or left out with a reason, never both', () => {
    const placed = placedRecordIds();
    expect(NARRATIVE_RECORD_IDS).toHaveLength(42 + 24 + 56);
    for (const id of NARRATIVE_RECORD_IDS) {
      expect(placed.has(id) !== id in NARRATIVE_LEFT_OUT, id).toBe(true);
    }
    expect(Object.keys(NARRATIVE_LEFT_OUT).sort()).toEqual(
      [
        'n01_n06_action_explain_handover_01', 'n01_n06_beat_02_relay_wreck', 'n01_n06_beat_06_second_clue', 'n01_n07_epilogue_truth_01',
        ...['echo', 'scavengers', 'cinder'].flatMap((f) => ['pre_truth', 'post_truth', 'standing_friendly', 'standing_neutral', 'standing_hostile'].map((k) => `n01_n05_${f}_${k}_01`)),
      ].sort(),
    );
  });
  it('the approved calls: no epilogue for restore_verified; guardians use the game’s names', () => {
    expect(EPILOGUES.restore_verified).toBeUndefined();
    expect(Object.keys(EPILOGUES).sort()).toEqual(['destroy', 'isolate_cooperative', 'isolate_solitary', 'restore_supervised']);
    expect(GUARDIANS.c06_s2_gate.threaten[0].label).toBe('The Quarantine Eye');
    expect(SCENE_BEATS.c06_s2_gate[0].label).toBe('The Quarantine Eye');
    expect(AMBIENT).toHaveLength(12);
    for (const id of Object.keys(CREW_DEBRIEF)) expect(CREW_DEBRIEF[id].filter((l) => !l.claimsNoLoss).length, id).toBeGreaterThanOrEqual(2);
  });
});

describe('in play', () => {
  it('the campaign opening beat plays once: Mara speaks, absent Lyra does not', () => {
    const s = campaign();
    expect(s.narrative).toContain('beat:c06_s1_arrival');
    expect(texts(s).some((t) => t.startsWith('Mara Venn: "Bearing\'s clean'))).toBe(true);
    expect(texts(s).some((t) => t.startsWith('Lyra'))).toBe(false);
    const n = s.log.length;
    startEncounter(s, [], 'c06_s1_arrival', new Rng(1));
    expect(s.log.length).toBe(n + 1); // only "Arrived: …", no repeat
  });

  it('the slice never plays narrative01 lines', () => {
    const s = newGame({ seed: 21, difficulty: 'standard' });
    expect(s.narrative).toEqual([]);
  });

  it('dock hails: the sector’s faction, truth and standing tier; once per dock', () => {
    const s = campaign();
    startEncounter(s, [], CAMPAIGN_DOCK, new Rng(1));
    expect(texts(s).slice(-2)).toEqual([
      expect.stringMatching(/^Relay Authority, emergency directorate: "Wayfarer, this is the Relay Authority directorate/),
      expect.stringMatching(/^Relay Authority, emergency directorate: "Wayfarer, keep to lane discipline/),
    ]);
    const n = s.log.length;
    startEncounter(s, [], CAMPAIGN_DOCK, new Rng(1));
    expect(s.log.length).toBe(n + 1);
    const t = campaign();
    t.sectorId = 'the_shattered_relay';
    t.clues.push('relay_log');
    t.factionStanding.haulers = 2;
    startEncounter(t, [], CAMPAIGN_DOCK, new Rng(1));
    expect(texts(t).slice(-2)).toEqual([
      expect.stringMatching(/^Free Haulers, convoy marshal: "You're telling me the Authority shut the relays off/),
      expect.stringMatching(/^Free Haulers, convoy marshal: "Wayfarer, you're welcome/),
    ]);
  });

  it('quiet nodes play ambient radio in order without repeats', () => {
    const s = campaign();
    for (let i = 0; i < 13; i++) startEncounter(s, [], CAMPAIGN_QUIET, new Rng(1));
    const radio = s.narrative.filter((k) => k.startsWith('radio:'));
    expect(radio).toHaveLength(12);
    expect(new Set(radio).size).toBe(12);
    expect(texts(s).some((t) => t.startsWith('Cinder band (unaffiliated): "'))).toBe(true);
  });

  it('a gate fight: greeting on arrival, threat when the fight starts, defeat line when it is won', () => {
    let s = campaign();
    s.phase = 'bridge';
    s.encounter!.done = true;
    s.crew.push(makeCrew('vesper'));
    startEncounter(s, [], 'c06_s1_gate', new Rng(1));
    expect(texts(s).some((t) => t.startsWith('The Warden at the Crossing: "Wayfarer, this is the blockade'))).toBe(true);
    expect(texts(s).some((t) => t.startsWith('Vesper'))).toBe(true);
    const r = resolve(s, { type: 'CHOOSE', choiceId: 'fight' });
    expect(r.error).toBeNull();
    s = r.state;
    expect(s.combat).not.toBeNull();
    expect(texts(s).some((t) => t.startsWith('The Warden at the Crossing: "Weapons lock confirmed'))).toBe(true);
    s.combat!.enemy.hull = 1;
    s.combat!.enemy.shield = 0;
    s = resolve(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }).state;
    s = resolve(s, { type: 'COMMIT' }).state;
    expect(s.combat).toBeNull();
    expect(texts(s).some((t) => t.startsWith('The Warden at the Crossing: "Blockade disabled'))).toBe(true);
    expect(validateState(s)).toBeNull();
  });
});

describe('debrief quotes', () => {
  const won = (dead = false): GameState => {
    const s = campaign();
    s.crew.push(makeCrew('dax'));
    if (dead) {
      s.crew[1].status = 'dead';
      s.crew[1].hp = 0;
    }
    s.phase = 'ended';
    s.result = { outcome: 'victory', ending: 'isolate', cause: null, title: 'x', text: 'y', endingVariantId: 'isolate_solitary' };
    return s;
  };
  it('victory only, conscious survivors only, stable per run', () => {
    const s = won();
    const q = debriefQuote(s, 'dax');
    expect(q).toBeTruthy();
    expect(debriefQuote(s, 'dax')).toBe(q);
    s.result!.outcome = 'defeat';
    expect(debriefQuote(s, 'dax')).toBeNull();
  });
  it('lines claiming nobody was lost are never used when someone died', () => {
    for (let i = 0; i < 40; i++) {
      const s = won(true);
      s.runId = `run-${i}`;
      const q = debriefQuote(s, 'dax')!;
      const line = CREW_DEBRIEF.dax.find((l) => l.text === q)!;
      expect(line.claimsNoLoss).toBe(false);
      expect(debriefQuote(s, 'ivo')).toBeNull(); // Ivo is the one who died
    }
  });
});

describe('saves', () => {
  it('schema 12 saves gain an empty narrative record', () => {
    const s = campaign() as unknown as Record<string, unknown>;
    delete s.narrative;
    s.schemaVersion = 12;
    const m = migrate(s as unknown as GameState);
    expect(m.narrative).toEqual([]);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(validateState(m)).toBeNull();
  });
});
