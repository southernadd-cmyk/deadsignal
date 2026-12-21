# STORY10b — AAPA route and screen audit

Nineteen completed Story difficulty replays commit all 124 authored choice IDs, up from 118 in the original fourteen runs. Automatic outcomes such as the patrol retreat count as committed choices. These tests use public game actions from launch, without altering saves.

- **Sirens** — Buy and install the Wideband Scanner at the first supply stop. Its decoder must be operational when comparing the signal. The unrelated campaign crew gear remains unchanged.
- **Shores** — Recruit Elias at the supply dock for eight scrap. He qualifies for the existing diplomacy check while fit for duty. Sana remains at the registry.
- **Memorial** — The registry review precedes the patrol. A verified recording can now also be opened from the personal report after a later loss. Playback returns to the personal report after one decision. The expedition can end without playback. The test route restores life support and treats Ivo after the battle. Nia's death is recorded by the normal upkeep rules.

## Verification

Run `npx vitest run tests/story10.test.ts` to compare the complete authored ID set with committed picks and check memorial return dialogue and save invariants. The replays are in tests/routeAudit.ts.

Run `npx playwright test tests/e2e/story10.spec.ts` after building. The browser test stages the real mission view from each replayed bridge state and measures distinct active lines per scene in Chromium at 1366×768 and 844×390. It checks text equality, visibility and bounds against the viewport and clipping ancestors. It does not exercise physical switch input, detect overlapping siblings, compare adaptation wording with the source scripts, or measure separate combat and ending screens.
