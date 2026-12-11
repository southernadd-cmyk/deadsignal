# Implementation decisions

Places where the implementation interprets or departs from the build plan. Each one gives its reason.

## Access layer

- **Mode-change safety revert (30 s).** Switching to two-switch mode opens a check dialog that runs in the *new* mode, with "Keep two-switch mode" already focused. If nothing is selected within 30 seconds, the game returns to one-switch mode. This is the only timer in the game. It never affects game state, and it exists so a player with a single switch (for example, Space) can't get stranded in a mode where that switch only moves focus.
- **Adding keys, not replacing them.** "Add a key" captures the next key pressed and adds it to the binding. Existing keys keep working, so a mistaken capture can't lock anyone out. "Reset keys" restores the defaults (with confirmation, Cancel first). A key can't be bound to both Next and Select.
- **Pause scanning is a global control.** In one-switch mode a "Pause scanning" stop follows the current list in every scan cycle. It isn't part of any action group, so it doesn't count toward the 6-item group cap. Otherwise every 6-item list would page, and Back would hide behind "More…".
- **Groups everywhere.** All screens use one menu tree. A level shows at most 6 stops, including Back and More. Longer lists page automatically. Pointer users use the same lists, so every input mode reaches the same actions.
- **Optional keys.** Arrow keys move focus and Escape closes dialogs or goes back. These are conveniences only and are never required.
- **Speech default off.** Speech is opt-in on the first-launch screen and in Settings, so nothing plays before the player asks for it. Where the browser has no speech, the option is disabled and says so.
- **Sound effects.** Short synthesised blips (no audio files) for focus moves and selection, so the volume control actually does something. Nothing plays until a key or switch has been pressed.

## Game engine (DS02–DS04)

- **One PR for DS02–DS04.** The engine, navigation, combat and encounters share one reducer and one set of validation rules, and the slice isn't playable end to end without all three. The plan asks for small PRs. These three milestones shipped as one PR so that every merged state is playable without stubs.
- **Retreat cost.** A successful retreat travels the chosen escape route and charges that route's fuel (minimum 1) plus the normal jump supplies, exactly once. Every slice route costs 1, which matches the plan's "spend 1 fuel".
- **Flee is always telegraphed.** An enemy with hull ≤3 and working engines shows "Attempting to flee" as the *next* round's intent. Mid-round, the only intent change is an attack becoming "Repair weapons" when its weapons were just destroyed, and the log announces it.
- **Projected result.** The combat screen shows "If you commit now". It's produced by resolving the round on a copy. Combat rounds draw no random numbers, so the preview is exact.
- **Steady Aim** applies automatically to the gunner's first shot in each combat, and the damage breakdown names it. That differs from the plan's "explicitly selectable" wording; it saves a scan step.
- **Out-of-combat treatment.** With a powered medbay, treatment is free once per crew member per stop. After that, or with the medbay unpowered, it costs 1 supplies. Each treatment restores 3 HP (+1 with a medic at medicine 2+).
- **Out-of-combat repair** costs 1 spare part and restores 1 integrity (2 with a conscious engineer at engineering 2+). Power isn't restored automatically.
- **Rest.** Free at a dock (fatigue to 0). Elsewhere it costs 1 supplies for −2 fatigue.
- **Stranded.** Declared only on the bridge, when no jump is affordable, no fuel can be bought here, and the one emergency tow is already used. Before that, the tow is offered as a bridge action with its cost.
- **Seeded outcomes.** Every encounter chance is rolled once when the encounter starts and stored in the save, so reloading can't re-roll it. Rewards are keyed in `claimed`, so they can't be granted twice.
- **ART05 named-crew art.** `salvage_boarding` replaces the generic derelict art only while Nia (whom it depicts) is aboard and conscious. The other ART05 images are not used yet.
- **Slice ending requirements.** Restore needs the Kestrel relay log (it holds the restart codes). There's no Relay Authority standing source in the slice, and `source_key` arrives with the full campaign. Isolate is always available. Destroy needs working weapons or the echo map, and hull above 3, because the discharge deals 3.

## Survival systems (DS06)

- **Fire and breach are telegraphed.** The raider's second attack is now the "Incendiary heavy shot". Its intent says it will start a fire in Engines if it reaches the hull. Brace, evasion or full shields can stop it. The tutorial fight strips the effect, so the first fight teaches the basics only.
- **Hazard rules.** Fire: −1 integrity in its room and −1 oxygen per tick. Breach: −2 oxygen per tick. At most one of each per room. A tick is each combat round (after the enemy acts, before life support) and each jump (on arrival, before life support).
- **Burn-out.** A fire goes out when its room reaches 0 integrity ("nothing left to burn"), so a fire can't drain oxygen forever from a wrecked room. A destroyed room can't catch fire. Breaches stay until sealed.
- **Clearing.** In combat, damage control on a fire or breach costs 1 CP and one crew member's order for the round, and uses no parts. Outside combat it's free, with no time pressure, matching free power changes. The jump preview warns if you jump with a hazard aboard.
- **Encounter hazards.** The Kestrel recorder failure also sets life support on fire. The ice-field failure also breaches cargo. Both previews say so.
- **Field patch (no soft lock).** Outside combat with no spare parts, one +1 field patch per stop is allowed on any system. A destroyed bridge (which blocks jumps) can therefore always be repaired, as long as anyone is conscious.
- **Morale.** A crew death costs every other living crew member 1 morale. Winning a fight gives conscious crew +1. Resting at a dock also gives +1 morale, once per crew member per stop. Optional trait bonuses (Improviser, Resolute, Steady Hands) need morale above 1. Low morale never makes crew disobey.
- **Fatigue** is unchanged from DS04: +1 after each fight, and skill bonuses are off at 4+. Rest clears it.
- **Save schema 2.** It adds `ship.fires`, `ship.breaches` and `intent.hazard`. Schema 1 saves migrate with empty lists.
- **No-soft-lock check.** `src/engine/sim.ts` lists every legal action using the reducer's own rules. A seeded, progress-biased random player plays 30 runs per difficulty in the unit tests. Every state must have a legal action and every run must reach an ending. This is not a balance measure: the random player loses most runs.
