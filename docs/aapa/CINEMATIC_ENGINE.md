# Dynamic cinematic artwork — CA01–02
The existing game uses Three.js presentation scenes with native WebGL2/Canvas fallback, a saved roster with portrait asset paths, and a separate narrative director. The new descriptor in src/engine/cinematic.ts reads that data without touching game rules, RNG or save schema. All 14 authored episodes have visual direction; important scene beats override the episode defaults. It does not infer actual NPC attendance, invent an away team or place deceased crew into current artwork.

## Renderer follow-on
CA03: use existing portrait assets as a distinct roster overlay, not literal scene participants; choose at most a few portraits for visual hierarchy while exposing the complete roster in accessible text. Use status/HP for injury and resting treatment. Do not generate replacement identities. Inspect portrait backgrounds/transparency before choosing masking.
CA04: render location-specific Three.js sets, physically motivated lighting and camera framing from art direction and stable seed; keep 2D fallback. Avoid unrelated ice planets, generic space monster imagery and fabricated narrative consequences. Use no external API.
CA05: author set modules for all twelve set kinds; use scene motifs as authored props, not as fabricated evidence gained by player. No future story spoilers. NPCs require explicit scene-local eligibility before inclusion.
CA06: render actual ship equipment, system damage, fires and breaches; show live combat contact only if present. Resolved links reflect committed resolution, never selected-but-uncommitted options.
CA07: cache rendered stills by descriptor key and viewport/resolution, with bounded memory; never block switch input or speech. Use still artwork by default, no required animation.
CA08: verify different rosters, death/recruitment, all endings, reduced motion, no-scroll layout and fallback on low-end hardware. Browser integration deferred until the story UI redesign is available.
This stage produces data contracts and regression tests, not finished cinematic artwork. No UI files changed. Existing generic 3D presentation remains unchanged.
