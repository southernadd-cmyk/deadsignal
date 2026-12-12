# 3D08 — Narrative presentation integration

This is a renderer, not a narrative engine. Integrate only once the cumulative 3D package is accepted. Do not modify CONTENT01–06 or Gemini's source JSON. Do not introduce new choices, resources, roll outcomes, story flags or timing restrictions.

## Encounters

`encounterStages` assigns all 110 authored scene IDs from the 100 CONTENT01 encounters to 44 visual settings. Look up the exact current encounter ID and scene ID. Call `createNarrativeScene({seed, encounterId, sceneId, title, text, cast})` with the currently authorised text, never the complete encounter including unrevealed outcomes. The optional cast consists only of explicitly present crew with the current `status` (`ok`, `down`, `dead`). Only conscious known crew can be rendered; up to four are visible on interior stages. External scenes contain no crew models. No generated feature implies a reward, threat, choice, injury or resource change. Use existing accessible menu and speech to present choices and consequences. The static fallback for a missing mapping or graphics failure is the current authored art and existing text screen. Unknown IDs are rejected, not silently interpreted.

For story scenes outside CONTENT01, explicitly select an allowed stage from `NARRATIVE_STAGES` and supply the currently authorised title and text. Do not infer a scene by parsing dialogue. New story mappings need editorial review for location, state and spoilers. The 46 available settings include 44 mapped encounter settings and two additional opening shots. Some settings share base geometry and change fittings/composition. `narrativeSamples` is a demonstration-only bank (15 current-scene texts); not a replacement for CONTENT01. 

## Cinematic beats

`createCinematicBeat({seed,record,beatIndex,crew})` accepts a record with `id`, optional `title`, and `beats` containing `speakerId`, `visualDirection`, `text`, and explicit `stage`. The latter is a presentation annotation, not part of Gemini's original schema. Validate guards (including required quest completions, clue requirements, minimum sector, participant status and repeat policy) in the narrative/game layer first. The adapter additionally rejects unavailable named crew speakers. `record` must be the eligible current record, not a list of future records. Use the exact text supplied. Do not interpret camera direction as text to be spoken or generate any voice line from it.

Examples in `cinematicSamples`: N01 `n01_n01_opening_main_01` (six beats) and N04 `n01_n04_conv_mara_ivo_01` (four beats). The text and visualDirection are unchanged; stage assignments have been explicitly added. These are manually advanced illustrative shots, not finished cinematic animations or the complete Gemini narrative library. The opening can be skipped as a whole with the game's normal accessible command, preserving all game progress. Provide a replay option and a transcript of reached dialogue. Do not auto-advance based on reading speed or voice duration. Prefer current speech controller; no second TTS stream and no synthesized recording added by this module. Do not lock input while displaying a beat. Support reduced motion, high contrast, enlarged text and static artwork fallback. Character models are stylised, not facial animation.

## Renderer contract

Use the existing `setScene`, `setAngle`, `draw`, `dispose` lifecycle. Do not recreate the renderer or canvas on each focus change. The module returns the same SceneDescriptor as previous milestones plus `narrative` metadata. `scene.narrative.cast` contains actually rendered named crew; the caller owns the complete manifest. Geometry is pure and deterministic. The 3D visual seed is separate from gameplay RNG. Room and space compositions are illustrative, not navigable interiors. The existing 3D01–07 integrations are unchanged; see prior documents.

## Release gates

Run `node tests/narrative_check.mjs`; `python demo/build_offline.py`; `python tests/narrative_browser.py` in an environment with Chromium and Playwright. Then test the integrated Three.js runtime, game-state transitions, speech, both physical switch modes, screen-reader reading order, enlarged text, high contrast and context loss. Validate the final Gemini pack and add explicit stage mappings once approved. Do not ship demo-only records, previews or test fixture routes as actual gameplay.
