# DS09-5 — live source-accurate combat playback

## Boundary
The existing **GameAction COMMIT** is resolved once by `src/engine/game.ts` and `src/engine/combat.ts`. Combat emits an extra `GameEvent(kind: 'visual')` at the exact source of each resolved action, after applying its effects. The event contains the authoritative two-ship hull/shield snapshot; no outcome is parsed from prose and no gameplay RNG or reducer is called by the graphics module. Visual events are neither journal entries nor fields in `GameState`; they are omitted by save serialization.

`Session.dispatch()` captures the pre-commit snapshot and transient cues from this one resolution, then saves the outcome normally. For the current screen, `withHint()` can supply the resulting 3D15 combat scene. The renderer interpolates **only those committed snapshots** with a 30 FPS cap; a queued order is never animated as if it succeeded. Existing text continues to show subsystems, hazards, AI doctrine and all detailed outcomes.

## Combat graphics
- A player weapon is mapped by the installed weapon ID, not inferred from narrative text. Enemy AI currently defines its *attack*, but not a graphical weapon model, so a neutral energy effect represents it. Source snapshots determine hit versus absorption; an attack that changes no hull/shield is a text-only event, not a fabricated miss.
- Scan, brace, evade, repair and recharge cues are emitted for actual completed actions. Enemy repairs and regenerations are captured after applying them.
- Victory destruction, enemy departure, player retreat and defeat must be recorded **before** the combat object is cleared. Each has a typed terminal status and no further damage is invented.
- Source snapshots use `shieldCap(s)` and the enemy's actual maxima; `compileReplay` validates every transition and rejects incompatible data. On an unsupported future mechanic the normal game is still playable and the visual clip falls back.
- Playback time, camera movement, scene object transforms and menu focus are **presentation only**; no clock is stored in the save.
- This version does not claim unique enemy weapon meshes, subsystem damage animations, environmental weapon impacts or physically verified controller operation. The semantic report remains authoritative for those details.

## Accessibility
The replay never inserts a blocking intermediate screen. The player's normal next game screen and actions remain accessible. While a clip is present during combat, **Plan, pause → Skip combat animation** temporarily replaces the existing **Repeat last round report** command so the six original top-level actions (including **Commit**) remain on one switch-scanning page. After skipping, **Repeat last round report** returns. When combat has ended, **Skip combat animation** appears as the first action on the results screen. Skip clears only the ephemeral clip. No action is timed and no gameplay reward waits for the video. Reduced-motion preference renders the last frame immediately; graphics-off skips the replay entirely. Canvas, subtitles and camera are decorative; the full combat report and normal screen-reader announcements remain in the text UI. Graphics failures preserve the same controls.

## Regression tests
- `tests/unit/combat-replay.test.ts` feeds actual engine events to `compileReplay`, comparing every final vital to the real post-turn state, including victory, defeat and retreat. No duplicate rewards or save schema changes.
- `tests/e2e/ds09-combat-replay.spec.ts` uses keyboard-emulated one- and two-switch actions to commit, skip, and check unchanged save text. It also checks reduced motion, graphics-off, and combat that transitions to encounter.
- Build, unit and Playwright suite are required in GitHub CI before merge. **Physical switches, GPU hardware and actual audio listening are not covered by CI.**
