# DS09-7 — combat camera, frame pacing and performance

## Intent
Polish the authored DS09-5/6 combat presentation without changing the game's single source of truth: COMMIT has already resolved before the visual clip starts. The game still presents normal semantic combat text and one-/two-switch commands; graphics and all camera motion are decorative. The existing game interface retains its responsive and accessible layout.

## Camera
- The camera starts and ends each beat at the same wide shot. A smooth squared-sine envelope avoids discontinuities between successive beats.
- A fired shot initially favours the shooter. During flight the camera shifts towards the other vessel using an eased handoff. Both ships remain within a bounded frame (eye offsets ±1.1/±1.6/±2.1; target horizontal ±1.4).
- Damped sub-0.1-unit impact camera movement happens only when a resolved shot actually reduces hull or shield. Misses, messages and retreats get no false camera shake, and retreats remain wide.
- Reduced-motion settings always show a stable wide pose and the replay's final frame without camera movement. The real event text and original screen remain accessible whether 3D is on or off.
- No saved camera coordinate, extra action, RNG call or gameplay state mutation is introduced.

## Render cost
The old combat host drew once on setTransforms and again after setCamera. All three renderer implementations now support an optional non-drawing setTransforms call; the host commits transforms and camera together and explicitly draws once per accepted replay frame. Default setTransforms still draws for compatibility with other scenes. The managed failover backend retains transforms and camera so a WebGL context failure can restore current presentation state.

The replay's cosmetic frame budget is 30 FPS for WebGL and 20 FPS for the Canvas3D software fallback. This affects visuals only, never scanning, the game reducer, timers for decisions, autosave or navigation. Long frame gaps are clamped to 100 ms; a background tab pauses the cosmetic clock so a returning player does not lose the entire visual sequence. Skip stops the animation immediately. The implementation does not add a worker or download assets.

## Verification
- Unit tests in tests/unit/combat-presentation-perf.test.ts cover shot camera handoff, pose bounds, no scene mutation, beat boundaries, reduced motion and retreat, clock pausing, renderer batch-draw contract and 180 pure presentation samples.
- scripts/benchmark-combat-3d.mjs exercises 6 story outcomes × 3 seeds × 90 frames in Node and logs p50, p95 and p99 CPU sampling cost, max mesh object count and vertex count; CI rejects non-finite frames and more than 160 draw objects. Benchmarks are measurements, not assertions about physical GPU or achieved browser FPS.
- Existing Chromium browser tests cover switch-only combat, Skip, 360px viewports, graphics-off and save isolation. These remain release gates.
- Physical controller testing, GPU-specific FPS, Android/Quest visual checks and audio listening remain human acceptance tasks, not automated claims.

UI references previously supplied: the [Three.js game UI design skill](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-game-ui-designer/SKILL.md) and [Three.js games collection](https://freefrontend.com/three-js-games/). No third-party game code or art is copied.
