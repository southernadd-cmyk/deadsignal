import type { GameAction, GameState } from '../engine/types';

export type AchievementSignal =
  | { type: 'hub-achievement-unlocked'; achievementId: string }
  | { type: 'hub-achievement-progress'; eventId: string; occurrenceId: string };

/** Called only after an accepted UI dispatch, never a preview, resume or render. */
export function achievementSignals(before: GameState, after: GameState, action: GameAction): AchievementSignal[] {
  if (before.tutorial || after.tutorial || before.result || after.result?.outcome === 'defeat') return [];
  const signals: AchievementSignal[] = [];
  const unlock = (achievementId: string) => signals.push({type:'hub-achievement-unlocked', achievementId});
  const arrived = before.sectorId !== after.sectorId || before.nodeId !== after.nodeId;
  if (arrived) {
    const occurrenceId = JSON.stringify([after.sectorId, after.nodeId]);
    if (occurrenceId.length <= 120) signals.push({type:'hub-achievement-progress',eventId:'location-visited',occurrenceId});
  }
  // Authored encounters resolve on the terminal choice, combat resolution, or leaving a dock.
  const resolved = before.encounter && !before.encounter.done &&
    after.encounter?.id === before.encounter.id && after.encounter.done && !arrived;
  // The main narrative campaign also uses completed episodes rather than encounter.done.
  const episodeCompleted = action.type === 'DIRECTOR_CHOOSE' &&
    (after.director?.cursor.completed ?? []).some(id => !(before.director?.cursor.completed ?? []).includes(id));
  const survived = action.type === 'COMMIT' && !!before.combat && !after.combat &&
    after.ship.hull > 0;
  if (resolved || episodeCompleted || survived) unlock('first-contact');
  if (survived) unlock('survivor');
  if (after.result?.outcome === 'victory') unlock('mission-complete');
  return signals;
}

export function publishAchievements(before: GameState, after: GameState, action: GameAction): void {
  if (typeof window === 'undefined' || window.parent === window) return;
  for (const message of achievementSignals(before, after, action)) {
    try { window.parent.postMessage(message, window.location.origin); } catch { /* Other hosts remain independent. */ }
  }
}
