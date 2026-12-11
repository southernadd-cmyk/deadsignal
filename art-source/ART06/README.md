# DEAD SIGNAL — ART06 / Combat effects

Extract the ZIP at repository root. Runtime assets are in `public/assets/fx/`. The batch-specific manifest is `public/assets/fx/art06-manifest.json`; do not replace ART01's root manifest. Each sheet is an RGBA PNG, 512×64, containing eight equal 64×64 frames in a single row. Static counterparts are 64×64 PNGs. All drawings are original procedural pixel art. The editable Pillow generator and previews live in `art-source/ART06/` and are not shipped by Vite.

## Integration
- Map engine events to effects: pulse laser → `pulse_laser`; shield absorption → `shield_hit`; hull damage → `impact`; destruction → `explosion`; damage control → `repair`; jump/engine motion → `engine_burn`; active breach/fire → `hull_breach`/`fire`. Missile is optional for later weapon content, not a new gameplay mechanic. Avoid implying damage from a cosmetic animation.
- Load frames using manifest rectangles; use nearest-neighbour filtering at integer scales. Art is drawn nose-right; mirror/rotate projectile visuals as needed, and position at source/target using frame anchor. Projectile translation is renderer-owned, not part of the sheet. Start impact when the visual reaches the target, but engine resolution and saving happen first.
- One-shots disappear after their last frame. Persistent loops run only while their actual room condition is present, and stop on scene exit. Engine burn is only active while the engine is visually thrusting. Missile repeats during renderer-owned flight. Pulse laser can be held at its static frame during longer flights. Do not stretch or distort a sprite sheet as one image.
- Reduced motion: draw the supplied `_static.png` once, or suppress decorative transient effects entirely. Use stationary condition markers for fire/breach and text labels. No camera shake, screen flashes, repeated full-screen brightness shifts or input lockouts. Effects must never change focus order, interrupt speech, advance scan, or require timed responses. State changes cannot depend on animation callbacks. Provide accessible textual combat outcomes and room conditions; animations are optional feedback only.
- The GIF preview plays every frame at the same demonstration speed; runtime must use the per-effect timing in the manifest. It is not a gameplay asset.

## Validation
All runtime images opened and verified as RGBA PNGs with exact dimensions, non-empty frames, transparent pixels and correct static-frame correspondence. Manifest references checked. No in-game testing performed. No repository files modified.
