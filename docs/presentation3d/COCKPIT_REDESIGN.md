# DS09-8 — DEAD SIGNAL cockpit UI overhaul

## Why
The previous design used a dense collection of heavily bordered web-like cards, cramped scene space, a small top status strip and repeated panel decorations. It failed to establish a strong visual hierarchy even after 3D15 integration. This phase rebuilds the actual production shell rather than adding another CSS accent to the old dashboard.

## Art direction and composition
Space survival / salvage vessel: matte charcoal bulkheads, faint steel-green separators, warm amber equipment markings, restrained cyan telemetry. Little or no surface glassmorphism. Navigation, drama and the ship are the focal point. Values must be legible without looking like an admin dashboard.

1. **Ship strip (top):** persistent identity and surviving hull/shield/oxygen/fuel telemetry, with compact fixed-number gauges. A real status value only; no fake clocks, unimplemented gauges or decorative warning indicators.
2. **Exterior feed (left, large):** the same procedural 3D scene becomes the largest area. Minimal view label, a bound scene title and small cinematic caption. Artwork is never the only source for gameplay state.
3. **Mission computer (right):** readable semantic scene narration, dialogue, warnings, objectives, and subsystem information. Instead of nested cards, use a continuous scrollable text column and compact alert rails.
4. **Command deck (bottom):** the six-accessible-command scanner stays in its original DOM tree. Broad tactile keys in a 3-column desktop grid, two on tablets and one on mobiles/large text. Selected focus retains a strong yellow outline, shape marker, underline and accessible spoken descriptions.

On non-3D screens, the shell becomes a two-column title/settings/pause display. At narrow widths and user-selected large text, it stacks into a scrollable single column. On phones and narrow tablets, the next scannable command deck sits directly under the visual feed, before the optional long mission-computer report. The brand wraps at enlarged text sizes rather than causing horizontal scroll. Scene height is protected by a minimum; action heights are at least 44 CSS px; controls are never locked behind hover, timer or canvas focus. Device safe-area insets are respected.

## States covered
- Active narrative/bridge/exploration screens: 3D feed, scene log and action deck.
- Combat: source-confirmed player/enemy readouts, animated scene, live log, the same six switch commands and the existing skip path under Plan.
- Reduced motion: static final combat frame, no animation dependency.
- Graphics off / WebGL fallback: full text/controls plus original static artwork.
- Main menu, onboarding, settings, pause, results, loss and modal confirmations: identical visual vocabulary, keyboard and switch focus.
- One- and two-switch scanning and disabled actions: no changes to scanner group sizes, IDs, action handlers or save format.
- High contrast and custom text sizes: no tiny font assumptions on essential controls.

## Source
- `src/ui/app.ts`: re-authored production shell (all existing element IDs, semantic landmarks and scanner hooks retained).
- `src/ui/cockpit-redesign.css`: complete compositional and typographic layer imported after the legacy CSS. It is deliberately isolated for review and possible incremental replacement of historical styles.
- `src/main.ts`: imports the new layout layer.
- `tests/e2e/ds09-cockpit-redesign.spec.ts`: uses the real game state and keyboard-emulated switches to inspect desktop, tablet, mobile and 26px text sizing. Checks non-overlapping visual regions, stage area, accessible action height, horizontal overflow, combat HUD separation and Skip/no-extra-commit. Attaches screenshots to the Playwright report.

## Verification limitations
Automated geometry assertions do **not** guarantee that every visual detail looks good. Review the screenshot attachments in the CI report at 1440×900, 1024×768, 390×844 and 360×740 with enlarged text, plus reduced-motion/graphics-off cases. Manually check on a real browser, Android/Quest and physical accessibility switches before claiming hardware sign-off.

Prior user-provided references: [Three.js game UI designer](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-game-ui-designer/SKILL.md) and [Three.js games collection](https://freefrontend.com/three-js-games/). Visual motifs are original; no demo code copied.
