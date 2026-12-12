/** DS08-1: the CONTENT02 crew roster, recruiting and trait hooks (with stack groups). */
import { describe, expect, it } from 'vitest';
import { actionProblem, dockRecruit, newGame, resolve } from '../../src/engine/game';
import { startCombat, treatAmount, weaponDamage } from '../../src/engine/combat';
import { changeMorale, shieldCap, traitActive } from '../../src/engine/core';
import { jumpFuelCost } from '../../src/engine/travel';
import { purchaseCost } from '../../src/engine/shop';
import { choiceProblem, startEncounter, visibleChoices } from '../../src/engine/encounter';
import { Rng } from '../../src/engine/rng';
import { CREW_DEFS, INERT_TRAITS, TRAITS, makeCrew } from '../../src/content/crew';
import { PACK_CREW, PACK_CREW_ORDER } from '../../src/content/crewPack';
import { PACK_ENCOUNTERS } from '../../src/content/packEncounters';
import { SECTORS } from '../../src/content/sectors';
import type { GameAction, GameState } from '../../src/engine/types';
import { migrate, validateState } from '../../src/storage/save';

function run(s: GameState, ...actions: GameAction[]): GameState {
  for (const a of actions) {
    const r = resolve(s, a);
    if (r.error) throw new Error(`${a.type}: ${r.error}`);
    s = r.state;
  }
  return s;
}

/** A standard slice run with `id` added to the crew at `station`. */
function withCrew(id: string, station: GameState['crew'][number]['station'] = null): GameState {
  const s = newGame({ seed: 41, difficulty: 'standard' });
  const c = makeCrew(id);
  const other = s.crew.find((x) => x.station === station);
  if (station && other) other.station = null;
  c.station = station;
  s.crew.push(c);
  return s;
}

function inFight(s: GameState): GameState {
  s.nodeId = 'ice';
  s.phase = 'encounter';
  s.encounter = { id: 'ice_field', sceneId: 'arrive', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
  startCombat(s, [], 'raider', new Rng(s.rngState));
  return s;
}

describe('roster', () => {
  it('twelve unique crew, the starting trio unchanged', () => {
    expect(PACK_CREW_ORDER).toHaveLength(12);
    expect(new Set(PACK_CREW_ORDER).size).toBe(12);
    expect(Object.keys(CREW_DEFS)).toHaveLength(12);
    const s = newGame({ seed: 1, difficulty: 'standard' });
    expect(s.crew.map((c) => [c.id, c.skills, c.hp, c.morale, c.trait])).toEqual([
      ['mara', { navigation: 2, engineering: 1, gunnery: 1, medicine: 1, diplomacy: 1 }, 8, 3, 'cautious'],
      ['ivo', { navigation: 1, engineering: 2, gunnery: 1, medicine: 1, diplomacy: 1 }, 8, 3, 'improviser'],
      ['nia', { navigation: 1, engineering: 1, gunnery: 2, medicine: 1, diplomacy: 1 }, 8, 3, 'resolute'],
    ]);
  });

  it('every crew member has a portrait path, biography, trait text and a CONTENT01/02 recruit route', () => {
    for (const id of PACK_CREW_ORDER) {
      const c = PACK_CREW[id];
      expect(c.portrait).toBe(`portraits/${id}.png`);
      expect(c.biography.length).toBeGreaterThan(20);
      expect(TRAITS[CREW_DEFS[id].trait].text.length).toBeGreaterThan(10);
      if (!c.startingCrew) expect(c.recruitEncounterId).toBeTruthy();
    }
    // The eight CONTENT01 recruit links resolve to real encounters that recruit that person.
    for (const id of PACK_CREW_ORDER.filter((x) => PACK_CREW[x].recruitEncounterId?.startsWith('c01_'))) {
      const enc = PACK_ENCOUNTERS[PACK_CREW[id].recruitEncounterId!];
      const recruits = Object.values(enc.scenes).flatMap((sc) => sc.choices.flatMap((ch) => [...ch.effects, ...(ch.chance?.success ?? [])]));
      expect(recruits.some((e) => e.kind === 'recruit' && e.id === id), id).toBe(true);
    }
  });
});

describe('recruiting', () => {
  const recruitChoice = (id: string) => {
    const enc = PACK_ENCOUNTERS[PACK_CREW[id].recruitEncounterId!];
    for (const sc of Object.values(enc.scenes)) {
      const ch = sc.choices.find((c) => c.effects.some((e) => e.kind === 'recruit' && e.id === id));
      if (ch) return { enc: enc.id, scene: sc.id, ch };
    }
    throw new Error(id);
  };

  it('a CONTENT01 recruit joins with their pack stats and says their joined line', () => {
    const { enc, scene, ch } = recruitChoice('tomas');
    let s = newGame({ seed: 2, difficulty: 'standard', mode: 'campaign' });
    Object.assign(s.inventory, { fuel: 9, supplies: 9, scrap: 30, parts: 9 });
    startEncounter(s, [], enc, new Rng(1));
    s.encounter!.sceneId = scene;
    expect(choiceProblem(s, ch)).toBeNull();
    s = run(s, { type: 'CHOOSE', choiceId: ch.id });
    const t = s.crew.find((c) => c.id === 'tomas')!;
    expect(t.skills).toEqual(PACK_CREW.tomas.skills);
    expect(t.trait).toBe('reclaimer');
    expect(s.log.some((l) => l.text.includes(PACK_CREW.tomas.dialogue.joined!))).toBe(true);
    expect(validateState(s)).toBeNull();
  });

  it('a full roster, a recruit already aboard and a dead recruit are all refused, at no cost', () => {
    const { enc, scene, ch } = recruitChoice('dax');
    const s = newGame({ seed: 2, difficulty: 'standard', mode: 'campaign' });
    Object.assign(s.inventory, { fuel: 9, supplies: 9, scrap: 30, parts: 9 });
    startEncounter(s, [], enc, new Rng(1));
    s.encounter!.sceneId = scene;
    for (const id of ['elias', 'sana', 'kit']) s.crew.push(makeCrew(id));
    expect(choiceProblem(s, ch)).toMatch(/crew is full/);
    expect(actionProblem(s, { type: 'CHOOSE', choiceId: ch.id })).toBeTruthy();
    s.crew = s.crew.slice(0, 3);
    const dax = makeCrew('dax');
    dax.status = 'dead';
    dax.hp = 0;
    s.crew.push(dax);
    expect(choiceProblem(s, ch)).toMatch(/already with you/);
  });

  it('incapacitated crew occupy berths', () => {
    const s = newGame({ seed: 2, difficulty: 'standard', mode: 'campaign' });
    for (const id of ['elias', 'sana', 'kit']) {
      const c = makeCrew(id);
      c.status = 'down';
      c.hp = 0;
      s.crew.push(c);
    }
    const { enc, scene, ch } = recruitChoice('dax');
    startEncounter(s, [], enc, new Rng(1));
    s.encounter!.sceneId = scene;
    Object.assign(s.inventory, { scrap: 30, parts: 9, supplies: 9 });
    expect(choiceProblem(s, ch)).toMatch(/crew is full/);
  });

  it('docks hire Sana in the slice and Rafi in a campaign, once', () => {
    expect(dockRecruit(newGame({ seed: 1, difficulty: 'standard' }))).toBe('sana');
    let c = newGame({ seed: 1, difficulty: 'standard', mode: 'campaign' });
    expect(dockRecruit(c)).toBe('rafi');
    c.sectorId = 'the_drift';
    c.nodeId = 'the_drift:dock';
    c.phase = 'encounter';
    c.encounter = { id: 'campaign_dock', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    c.inventory.scrap = 20;
    c = run(c, { type: 'BUY', item: 'recruit', qty: 1 });
    expect(c.crew.at(-1)!.id).toBe('rafi');
    expect(c.crew.at(-1)!.trait).toBe('load_balancer');
    c.encounter!.bought = {};
    expect(actionProblem(c, { type: 'BUY', item: 'recruit', qty: 1 })).toMatch(/already with you/);
  });
});

describe('traits', () => {
  it('need the crew member conscious, morale 2+ and fatigue 3 or less', () => {
    const c = makeCrew('vesper');
    expect(traitActive(c)).toBe(true);
    c.morale = 1;
    expect(traitActive(c)).toBe(false);
    c.morale = 3;
    c.fatigue = 4;
    expect(traitActive(c)).toBe(false);
    c.fatigue = 3;
    c.status = 'down';
    expect(traitActive(c)).toBe(false);
  });

  it('Pathfinder (Sana on the bridge) saves 1 fuel once per sector; never stacks with Navigator', () => {
    const s = withCrew('sana', 'bridge');
    const edge = SECTORS.drift.nodes.cinder.edges[0];
    expect(jumpFuelCost(s, edge)).toMatchObject({ fuel: 0, source: 'pathfinder' });
    const after = run(s, { type: 'JUMP', to: edge.to });
    const sana = after.crew.find((c) => c.id === 'sana')!;
    expect(sana.usedThisSector).toContain('pathfinder');
    expect(after.inventory.fuel).toBe(s.inventory.fuel);
    // With the Navigator perk too, only one discount, and only the perk is consumed.
    const t = withCrew('sana', 'bridge');
    t.crew.find((c) => c.id === 'sana')!.perks.push('navigator');
    expect(jumpFuelCost(t, edge)).toMatchObject({ fuel: 0, source: 'navigator' });
  });

  it('Broker (Vesper) and Negotiator give one purchase discount between them', () => {
    const s = withCrew('vesper');
    s.nodeId = 'lantern';
    s.phase = 'encounter';
    s.encounter = { id: 'dock_lantern', sceneId: 'shop', rolls: {}, revealed: [], resultText: null, done: false, bought: {} };
    expect(purchaseCost(s, 'fuel', 1)).toBe(1);
    s.crew[0].perks.push('negotiator');
    expect(purchaseCost(s, 'fuel', 1)).toBe(1);
    expect(purchaseCost(s, 'fuel', 2)).toBe(3);
  });

  it('Load Balancer (Rafi on shields) adds 1 shield capacity; never stacks with Shield Specialist', () => {
    const s = withCrew('rafi', 'shields');
    expect(shieldCap(s)).toBe(s.ship.shieldMax + 1);
    s.crew.find((c) => c.id === 'rafi')!.perks.push('shield_specialist');
    expect(shieldCap(s)).toBe(s.ship.shieldMax + 1);
    s.ship.systems.shields.integrity = 0;
    expect(shieldCap(s)).toBe(s.ship.shieldMax);
  });

  it('Covering Fire (Dax on weapons) adds 1 to the first Pulse Laser shot per fight; Steady Aim takes its place', () => {
    const s = inFight(withCrew('dax', 'weapons'));
    const base = weaponDamage(s).dmg;
    const dax = s.crew.find((c) => c.id === 'dax')!;
    expect(weaponDamage(s).parts.join(' ')).toMatch(/Covering Fire/);
    weaponDamage(s, true);
    expect(dax.usedThisEncounter).toContain('covering_fire');
    expect(weaponDamage(s).dmg).toBe(base - 1);
    const t = inFight(withCrew('dax', 'weapons'));
    t.crew.find((c) => c.id === 'dax')!.perks.push('steady_aim');
    expect(weaponDamage(t).dmg).toBe(base);
    expect(weaponDamage(t).parts.join(' ')).not.toMatch(/Covering Fire/);
  });

  it('Reclaimer (Tomas) refunds the part on his first paid repair per encounter only', () => {
    let s = inFight(withCrew('tomas', 'engines'));
    s.ship.systems.shields.integrity = 1;
    const parts = s.inventory.parts;
    s = run(s, { type: 'QUEUE', order: { kind: 'repair', system: 'shields', crewId: 'tomas' } }, { type: 'COMMIT' });
    expect(s.inventory.parts).toBe(parts);
    expect(s.log.some((l) => l.text.startsWith('Reclaimer'))).toBe(true);
    if (s.phase === 'combat' && s.ship.systems.shields.integrity < 3) {
      s = run(s, { type: 'QUEUE', order: { kind: 'repair', system: 'shields', crewId: 'tomas' } }, { type: 'COMMIT' });
      expect(s.inventory.parts).toBe(parts - 1);
    }
  });

  it('Triage (Elias) and Field Medic give at most +1 extra healing', () => {
    const s = withCrew('elias', 'medbay');
    const one = treatAmount(s, 'elias');
    s.crew.find((c) => c.id === 'elias')!.perks.push('field_medic');
    expect(treatAmount(s, 'elias')).toBe(one);
    s.crew.find((c) => c.id === 'elias')!.morale = 1;
    expect(treatAmount(s, 'elias')).toBe(one); // the perk still applies
  });

  it('Listener (Kit) gains 1 morale on the first rescue per sector, not on a second', () => {
    const rescue = Object.values(PACK_ENCOUNTERS).find((e) => e.category === 'rescue' && e.scenes[e.start].choices.some((c) => !c.chance && c.effects.length && !(c.requires ?? []).length))!;
    const ch = rescue.scenes[rescue.start].choices.find((c) => !c.chance && c.effects.length && !(c.requires ?? []).length)!;
    let s = withCrew('kit');
    Object.assign(s.inventory, { fuel: 9, supplies: 9, scrap: 30, parts: 9 });
    startEncounter(s, [], rescue.id, new Rng(1));
    s = run(s, { type: 'CHOOSE', choiceId: ch.id });
    const kit = s.crew.find((c) => c.id === 'kit')!;
    expect(kit.usedThisSector).toContain('listener');
    const m = kit.morale;
    startEncounter(s, [], rescue.id, new Rng(1));
    s.nodeId = 'kestrel';
    s = run(s, { type: 'CHOOSE', choiceId: ch.id });
    expect(s.crew.find((c) => c.id === 'kit')!.morale).toBeLessThanOrEqual(m + 1);
    expect(s.log.filter((l) => l.text.includes('Listener')).length).toBe(1);
  });

  it('Steady Command (Amara) gains 1 morale after a shared victory, once per sector', () => {
    let s = inFight(withCrew('amara', 'weapons'));
    s.combat!.enemy.hull = 1;
    s.combat!.enemy.shield = 0;
    s.combat!.contributions.push('mara');
    s = run(s, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(s.combat).toBeNull();
    const amara = s.crew.find((c) => c.id === 'amara')!;
    expect(s.log.some((l) => l.text.startsWith('Steady Command'))).toBe(true);
    expect(amara.morale).toBe(5); // 3, +1 victory, +1 Steady Command
    expect(amara.usedThisSector).toContain('steady_command');
    // Alone (no other contributor): no bonus.
    let t = inFight(withCrew('amara', 'weapons'));
    t.combat!.enemy.hull = 1;
    t.combat!.enemy.shield = 0;
    t = run(t, { type: 'QUEUE', order: { kind: 'fire', target: 'hull' } }, { type: 'COMMIT' });
    expect(t.log.some((l) => l.text.startsWith('Steady Command'))).toBe(false);
  });

  it('Resolute still blocks only the first morale loss per sector', () => {
    const s = newGame({ seed: 3, difficulty: 'standard' });
    const nia = s.crew.find((c) => c.trait === 'resolute')!;
    changeMorale(s, [], nia, -1);
    expect(nia.morale).toBe(3);
    changeMorale(s, [], nia, -1);
    expect(nia.morale).toBe(2);
  });

  it('inert traits say so', () => {
    expect(INERT_TRAITS).toEqual(['cautious', 'analyst']);
  });
});

describe('saves', () => {
  it('schema 9 saves migrate Sana’s placeholder trait to Pathfinder', () => {
    const s = withCrew('sana') as unknown as Record<string, unknown>;
    (s.crew as { id: string; trait: string }[]).find((c) => c.id === 'sana')!.trait = 'wayfinder';
    s.schemaVersion = 9;
    const m = migrate(s as unknown as GameState);
    expect(m.crew.find((c) => c.id === 'sana')!.trait).toBe('pathfinder');
    expect(validateState(m)).toBeNull();
  });
});

describe('content checks', () => {
  it('visible choices stay stable when a recruit is aboard (no trait fires from rendering)', () => {
    const s = withCrew('lyra');
    startEncounter(s, [], 'c01_001', new Rng(1));
    const before = JSON.stringify(s);
    visibleChoices(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});
