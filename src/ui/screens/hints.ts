/**
 * Context hints: one short instruction at a time, derived from the current state.
 * They teach by pointing at real choices; the player may always choose differently.
 */
import { cpUsed } from '../../engine/combat';
import { fuelStopNeeded } from '../../engine/fuelPlan';
import { strandedState } from '../../engine/travel';
import type { GameState } from '../../engine/types';

export function hintFor(s: GameState, screen: string): string | undefined {
  if (screen.startsWith('game-mission-')) return 'Read or listen to the transmission, then choose an available response. Repeat transmission reads the current passage again.';
  if (s.phase === 'combat' && s.combat) {
    const c = s.combat;
    const used = cpUsed(c);
    if (s.ship.fires.length || s.ship.breaches.length)
      return 'Fire or a breach is aboard. Each round fire burns 1 integrity and 1 oxygen; a breach vents 2 oxygen. Ship operations → Fires and breaches puts it out (1 CP, no parts).';
    if (c.intent.hazard && used === 0)
      return 'This shot starts a fire if it reaches your hull. Brace, Evade or full shields can stop it reaching the hull.';
    if (c.intent.shieldStops !== undefined && used === 0)
      return `This shot pierces shields: they stop only ${c.intent.shieldStops}. Defend → Brace and Evade both reduce it.`;
    if (c.round === 1 && used === 0)
      return `The "Enemy" line shows its next move. You get 2 command points (CP) per round. Try Attack → its weapons, then Defend → Brace.`;
    if (used === 1) return 'One command point left. Brace or Evade can soften the incoming hit. "If you commit" shows exactly what will happen.';
    if (used >= 2) return 'Plan full. Choose "Commit round" to carry it out — or Plan → Undo to change your mind. Nothing happens until you commit.';
    if (s.ship.hull < 12) return 'Hull is low. Retreat (Tactics) costs 2 CP and fuel, but saves the ship.';
    return 'Watch the intent: a "Recharge" round is a free chance to repair or attack without being hit.';
  }
  if (s.phase === 'ended') return undefined;
  if (s.phase === 'encounter' && s.encounter) {
    if (screen === 'game-dock') return 'Spend scrap here. Fuel and supplies keep you moving; hull repairs keep you alive. Crew rest is free at a dock.';
    if (s.encounter.done) return 'Choose "Continue to the bridge" to plan your next jump.';
    if (s.encounter.id === 'derelict_kestrel') return 'Each choice lists its exact cost and risk underneath. Salvage gives scrap to spend at docks.';
    if (s.encounter.id === 'echo_anomaly') return 'Mara is Cautious: asking her first tells you exactly what the risky option will do.';
    if (s.encounter.id === 'relay_kappa') return 'This is the final decision. Clues you collected unlock extra options. Listening first costs nothing.';
    return 'Each choice shows its cost and risk. Take your time: nothing here is timed.';
  }
  if (screen === 'game-bridge' || screen === 'game-nav') {
    if (strandedState(s) === 'tow') return 'You do not have the fuel for any jump. "Call the emergency tow" is the first choice here.';
    if (fuelStopNeeded(s)) return 'You do not have the fuel for any jump. "Visit the dock again" is the first choice here: buy fuel there.';
  }
  if (s.ship.fires.length || s.ship.breaches.length)
    return 'Fire or a breach is aboard. Ship → Fires and breaches deals with it for free outside combat. Jumping without doing so costs oxygen and integrity.';
  if (screen === 'game-nav') return 'Every route shows its fuel and supply cost and its danger. You cannot see what waits until you arrive.';
  if (screen === 'game-ship')
    return 'Power is the reactor\'s 6 units shared between systems. Life support keeps oxygen up — oxygen is what the crew breathe; at 0 they take damage.';
  if (screen === 'game-crew') return 'Crew at a station give that system their skill bonus. Treat anyone hurt before you jump.';
  if (s.turn === 0) return 'Navigate for jump costs. Read mission / status for the goal and full briefing.';
  if (s.crew.some((c) => c.pendingLevelUps)) return 'A crew member can level up. Open Crew to choose a skill or perk.';
  if (s.ship.hull < s.ship.hullMax / 2) return 'Hull is below half. Docks repair hull for scrap.';
  return 'Check Ship and Crew between jumps — looking is always free. Then Navigate.';
}
