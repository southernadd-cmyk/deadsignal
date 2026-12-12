# DS09-6 — weapon effects, damage response, and tactical HUD

## Reference and intent
The cockpit language remains the source of truth: turn-based survival, not shooter controls or a generic web dashboard. The Three.js game-UI guide (https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-game-ui-designer/SKILL.md) and the Three.js examples collection (https://freefrontend.com/three-js-games/) informed composition and bounded rendering. No third-party demo code, sprites or sound has been copied.

Hierarchy: ship survival → enemy state and intent → authored impact response → scene flavor. The existing text report, intent preview, orders and switch-scanned command menu remain authoritative.

## Event contract
The normal reducer resolves each attack once. Its transient visual event may now include:
- weaponId — the exact installed CONTENT04 weapon ID (one of 12). Never parsed from commentary or shown for an unexecuted order.
- targetSystem — only when a real hull hit reduced the subsystem integrity.
- systemDisabled — only when that integrity crossed positive to zero.

No extra gameplay RNG, damage calculation, source input or saved state. Enemy AI does not identify a specific graphical weapon; its existing neutral energy effect remains. The render-only replay validator checks exact IDs, hit outcomes and damage prerequisites.

## Procedural VFX
src/presentation3d/weapon-fx.mjs defines named visual profiles for all twelve CONTENT04 weapons. These are presentation profiles, not balance parameters. Meshes vary by silhouette, palette, grouping and flight timing. They are constructed once per scene and shared by WebGL2 and software renderers, without downloaded resources.

- The installed fired weapon uses its own profile; all others stay hidden.
- Ships recoil only on authoritative hull or shield loss, with severity derived from actual values.
- Up to three static scorch patches reflect current hull condition; no accumulating random decals.
- A subsystem-outage burst requires a real disabling hit.
- Existing explosion, shield, camera, destruction and retreat systems are retained.

The game commits and saves before playback. Skip or an unrelated action cannot change results. Reduced motion samples the final frame. Graphics-off keeps the original controls.

## Tactical HUD
combat-hud is aria-hidden and pointer-pass-through. The two flat vessel readouts use the sampler's actual current hull/shield snapshots and stable tabular numerals; the danger accent changes only on true low hull. The normal combat screen remains accessible through semantic text, speech and switches.

Desktop uses a compact top-right cluster; narrow mobile wraps values and leaves the heading, transcript and command deck available. The overlay is hidden outside a committed replay.

## Validation
- tests/unit/weapon-fx.test.ts: all 12 pack IDs and meshes, source-resolved metadata, deterministic recoil and hull wear, confirmed subsystem failure, invalid event rejection.
- tests/e2e/ds09-weapon-hud.spec.ts: 1366×768 and 360×740 viewports, HUD containment and overflow, unchanged keyboard-emulated switch routes, Skip persistence isolation, graphics-off.
- CI proves neither physical switch operation nor GPU smoothness or sound quality; those remain hands-on acceptance checks.