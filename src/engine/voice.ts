/**
 * Crew voice (DS08-3, CONTENT02 rule 5 + narrative01 N08).
 *
 * After each committed action the reducer compares the state before and after and picks at
 * most ONE line, by priority, from the triggers that actually happened. Lines are never
 * fired by rendering, scanning, previews, reloads or failed actions (resolve only calls this
 * after a successful action). Speakers must be aboard and conscious; dead, absent or
 * incapacitated crew never speak. Eligible speakers rotate in roster order per trigger.
 * N08 flavour triggers speak at most once per stop each; CONTENT02 lines fire on the
 * crossing itself (hull to 10 or below, oxygen to 3 or below, fatigue to 4+, a new
 * incapacitation, a victory, a new clue, a new level-up).
 *
 * The line goes to the log (readable in the journal) after every other message of the
 * action, flagged `voice` so the UI can leave it out of speech when crew voice is off.
 */
import { ENCOUNTERS } from '../content/encounters';
import { FIRST_PERSON, ONCE_PER_STOP, VOICE_LINES, VOICE_PRIORITY, type VoiceTrigger } from '../content/voice';
import { allHazards, ceilCrewUpkeep } from './core';
import type { GameAction, GameEvent, GameState } from './types';

interface Happened {
  trigger: VoiceTrigger;
  /** The crew member it is about (excluded as speaker, or the only speaker if first person). */
  about?: string;
}

function isDock(s: GameState): boolean {
  const e = s.encounter;
  return !!e && !!ENCOUNTERS[e.id]?.scenes[e.sceneId]?.shop;
}

/** Everything voice-worthy that this action actually did. */
export function voiceEvents(before: GameState, after: GameState, action: GameAction): Happened[] {
  const out: Happened[] = [];
  for (const c of after.crew) {
    const b = before.crew.find((x) => x.id === c.id);
    if (!b) continue;
    if (c.status === 'down' && b.status === 'ok') out.push({ trigger: 'allyIncapacitated', about: c.id });
    if (c.status === 'ok' && c.fatigue >= 4 && b.fatigue < 4) out.push({ trigger: 'highFatigue', about: c.id });
    if (c.status === 'ok' && c.pendingLevelUps > b.pendingLevelUps) out.push({ trigger: 'levelUp', about: c.id });
    if (c.status === 'ok' && b.status === 'ok' && c.hp < b.hp) out.push({ trigger: 'crew_injured', about: c.id });
  }
  if (after.ship.oxygen <= 3 && before.ship.oxygen > 3) out.push({ trigger: 'lowOxygen' });
  if (after.ship.hull <= 10 && after.ship.hull > 0 && before.ship.hull > 10) out.push({ trigger: 'lowHull' });
  if (after.stats.enemiesDefeated > before.stats.enemiesDefeated) out.push({ trigger: 'combatVictory' });
  if (after.clues.length > before.clues.length) out.push({ trigger: 'clueDiscovered' });
  if (after.stats.retreats > before.stats.retreats) out.push({ trigger: 'retreat' });
  // narrative01 N03 (DS09-2): crossings, so they speak once per change, not every jump.
  if (after.inventory.fuel <= 2 && before.inventory.fuel > 2) out.push({ trigger: 'low_fuel' });
  const twoJumps = 2 * ceilCrewUpkeep(after);
  if (after.inventory.supplies < twoJumps && before.inventory.supplies >= twoJumps) out.push({ trigger: 'low_supplies' });
  const breaches = (x: GameState) => allHazards(x).filter((h) => h.hazard === 'breach').length;
  if (breaches(after) > breaches(before)) out.push({ trigger: 'hull_breach' });
  if (after.sectorId !== before.sectorId) out.push({ trigger: 'sector_change' });
  if (!before.combat && after.combat) out.push({ trigger: 'combat_start' });
  if (before.combat && after.combat) {
    if (after.combat.enemy.hull < before.combat.enemy.hull) out.push({ trigger: 'hit_confirmed' });
    if (before.ship.shield > 0 && after.ship.shield === 0) out.push({ trigger: 'shield_break' });
    const i = after.combat.intent;
    if (after.combat.round !== before.combat.round && i.kind === 'attack' && (i.hazard || i.systemDamage > 0)) out.push({ trigger: 'enemy_telegraph' });
  }
  if (before.combat && Object.entries(after.ship.systems).some(([k, v]) => v.integrity < before.ship.systems[k as keyof typeof before.ship.systems].integrity)) {
    out.push({ trigger: 'system_damage' });
  }
  if (action.type === 'REPAIR') out.push({ trigger: 'repair_complete' });
  if (action.type === 'TREAT') out.push({ trigger: 'crew_healed', about: action.crewId });
  if (action.type === 'CHOOSE' && (after.inventory.parts > before.inventory.parts || after.inventory.scrap > before.inventory.scrap)) out.push({ trigger: 'salvage_found' });
  if (action.type === 'LEAVE' && isDock(before)) {
    const bought = Object.values(before.encounter!.bought).some((n) => (n ?? 0) > 0);
    out.push({ trigger: bought ? 'trade_complete' : 'dock_complete' });
  }
  return out;
}

/** Pick and log at most one line. Mutates `s.voice` and the log. */
export function speak(before: GameState, s: GameState, action: GameAction, events: GameEvent[]): void {
  if (s.phase === 'ended') return;
  const happened = voiceEvents(before, s, action);
  if (!happened.length) return;
  const stop = s.visited.length;
  for (const t of VOICE_PRIORITY) {
    const h = happened.find((x) => x.trigger === t);
    if (!h) continue;
    const flavour = ONCE_PER_STOP.includes(t);
    if (flavour && s.voice.at[t] === stop) continue;
    const order = new Map(s.crew.map((c, i) => [c.id, i]));
    const lines = VOICE_LINES[t]
      .filter((l) => {
        const c = s.crew.find((x) => x.id === l.speaker);
        if (!c || c.status !== 'ok') return false;
        return FIRST_PERSON.includes(t) ? l.speaker === h.about : l.speaker !== h.about;
      })
      .sort((a, b) => order.get(a.speaker)! - order.get(b.speaker)!);
    if (!lines.length) continue;
    const n = s.voice.n[t] ?? 0;
    const line = lines[n % lines.length];
    s.voice.n[t] = n + 1;
    if (flavour) s.voice.at[t] = stop;
    const name = s.crew.find((c) => c.id === line.speaker)!.name;
    const text = `${name}: "${line.text}"`;
    s.log.push({ turn: s.turn, text, tone: 'info', speaker: line.speaker });
    if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
    events.push({ kind: 'log', text, tone: 'info', voice: true });
    return;
  }
}
