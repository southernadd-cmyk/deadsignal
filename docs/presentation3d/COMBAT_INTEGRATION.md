# 3D06 combat integration — authoritative replay contract

This is a presentation library, not an alternate combat engine. Keep the current game reducer, action validation, save schema, accessibility menus and UI speech. Claude should implement a small adapter when the original plan is complete and the consolidated 3D10 pack is delivered. Do not merge the standalone demo scanner into the actual game.

## API example (fixture only)

```js
import {createCombatScene, sampleCombat, createThreeRenderer} from './presentation3d/index.mjs';
import * as THREE from 'three';

const initial = {
  player: {hull:30,hullMax:30,shield:4,shieldMax:4,status:'active'},
  enemy: {hull:12,hullMax:12,shield:2,shieldMax:2,status:'active'}
};
const after = {
  player: {...initial.player},
  enemy: {...initial.enemy,shield:0,hull:7}
};
const replay = {initial, events:[{
  kind:'shot', actor:'player', weapon:'laser', outcome:'hit',
  text:'Laser: 2 shield and 5 hull damage.', after
}]};
const scene = createCombatScene({seed:2187,enemy:{id:'raider',archetype:'raider',name:'Gnash'},replay});
const renderer = createThreeRenderer(THREE, canvas);
renderer.setScene(scene);
// Each render frame (elapsed is presentation time, NOT game time):
const frame = sampleCombat(scene, elapsed);
renderer.setTransforms(frame.transforms);
// Update the HUD from frame.state and frame.text. The authoritative reducer
// state has already advanced, and must NEVER be overwritten by frame.state.
// On skip/reduced motion:
const last = sampleCombat(scene,scene.combat.compiled.duration);
renderer.setTransforms(last.transforms);
// On teardown: renderer.dispose(); cancel all animation frames.
```

## Events

Each event has `kind`, `actor` (`player` or `enemy`), non-empty display `text`, and an optional `after` full two-ship snapshot. If no snapshot is supplied the preceding state is reused. Max 100 events per replay. Every snapshot has hull, hullMax, shield, shieldMax and status (active/destroyed/retreated); values must be finite, bounded and maxima consistent. Preserve all game-specific details in the semantic combat report, even if the graphics cannot depict them. The typed bridge deliberately does not parse human-language reports.

| kind | Requirements / presentation |
|---|---|
| scan | Expanding sensor hoops around opponent; no health change. |
| shot | Explicit `weapon` laser/pulse/ion/rail/torpedo and `outcome` hit/miss/absorbed. Actual target before and after values determine shield and hull effects. No invented shot or damage. Absorbed must lose shield only; miss must lose neither. |
| evade | Ship motion only, no damage. A separate resolved shot can explicitly miss. |
| brace | Protective visual only, no health change. |
| repair | Green repair effect, optional increased health; subsystem repair without hull increase is valid. |
| recharge | Restored shields from the supplied snapshot. |
| interrupt | Sensor cue, no shot or damage. |
| destroy | Explicit destroyed status and preceding zero hull. Explosion and wreckage. Do not infer from log wording or zero hull alone. |
| retreat | Explicit retreated status, no health change. Departure, no explosion. |
| message | Text-only timeline beat for a resolved event not yet represented by 3D geometry. |

The module is intentionally narrow: it rejects incompatible snapshots, changing maxima, events targeting already-destroyed/retreated ships and false terminal transitions. Later equipment/engine changes may introduce different mechanics (e.g. changing shield cap or simultaneous hazards). Extend the typed contract and fixtures in those cases, not the rules. Environment damage without a firing ship, weapon drain without a hull hit, multi-ship combat and permanent mesh deformation are outside this prototype's tested contract. `message` cannot change health; for unsupported damage use static final state and semantic report until the adapter is extended. No fake actor or weapon. All engine events must remain visible in the original report even if the replay is skipped.

## Production wiring and safety

1. Capture the starting combat view data immediately before the player commits, then resolve exactly once through the normal reducer. Persist the authoritative outcome normally. Collect typed resolved events and snapshots at source while resolving, not by parsing text or reexecuting combat. If the game emits only prose logs, add a render-only structured event stream to its reducer and preserve all original behavior; validate this against original combat tests.
2. Use a stable visual seed keyed by run seed, encounter identity, enemy instance and visual schema. Do not draw gameplay RNG; do not use changing render frame time for ship identity. Map enemy IDs to the actual roster descriptor.
3. Replay is optional and non-blocking. Keep a permanently reachable Skip/Continue action with existing one-/two-switch navigation. Pause auto-scanning only if the player's accessibility configuration requires it; preserve focus, debounce, mode, speech, high-contrast and text sizing. No timer-based action confirmation or forced response time. In reduced-motion/static mode skip animation and provide a text report plus final static view. Allow re-reading the report independently of animation. Do not speak over active game speech or announce every frame. A user can continue immediately.
4. For a replay that includes victory/defeat/retreat, store the pre/post presentation context separately so the engine can move to the actual next view without losing the report. Do not persist a replay clock or create a second game state. Reload must show the authoritative post-turn state; visual replay may be discarded on reload. No duplicate reward or second action.
5. Use locally bundled Three.js, test GPU context creation, context loss/restoration and failure. On failure preserve accessible text and a static image or software fallback. Limit frame rates on low-powered hardware; verify with real devices. Reuse geometry and materials. Dispose scene resources and callbacks on navigation. Do not use canvas picking for mandatory actions.
6. Regression gates: exact health and terminal outcomes at end and skip; all original turn-resolution tests; no changes to saves, seed/RNG or reward counts; complete one-switch and two-switch battle, reduced-motion and screen reader flows; 200% text size; no layout overflow; physical switches; no uncaught errors; profile long campaigns for GPU/CPU and leaks. Test each actual weapon/equipment mechanic against the final game version. Three.js and the production adapter have not been executed here.
