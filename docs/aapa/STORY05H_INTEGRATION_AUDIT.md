# STORY05h — Narrative integration closing audit

Scope: AAPA optional episode continuity and legacy CONTENT02 side-story prose. This is a regression and evidence package, not a new narrative adapter, expansion or accessibility certification.

| Area | Evidence and gate |
| --- | --- |
| Five AAPA endings | Existing storyCampaignIntegration and storySaveIntegrity suites reach and round-trip each ending through the public reducer; aapa-ending.spec.ts checks all five in the browser, both switch modes represented. Preserve these tests. |
| Optional episodes | Six supported windows across five optional episodes; Sacred Mine has two distinct resume points. storyResume.test.ts already checks all six in the reducer; existing aapa-resume.spec.ts checks consecutive returns. New aapa-optional-integration.spec.ts exercises all six windows through actual UI entry, authored pages, choices, committed return, previous page and reload. |
| Legacy side stories | The CONTENT02 adapter contains 12 two-scene quests and 24 relationship scenes (48 scenes total). Static audit: all contain at least ten words of prose; no empty fixed outcome. New storyIntegrationAudit.test.ts ratchets these checks (minimum six words and distinct prose/choice text). Existing ds08-stories.spec.ts checks quest/pair progression, decline and the Departure Window prose-before-choices layout at 26px on wide and phone viewports. |
| Screen continuity | STORY04 reports, STORY05 consequences/memories/relationships/history and follow-ups each already have targeted reducer and browser suites. New optional integration scenarios preserve the original location/jump count, exact suspended destination and one completion record, show the committed response first, and check read-only paging. |
| Accessibility | The new optional tests use keyboard-emulated switches (one-switch Lotus, two-switch other windows), captured Web Speech utterances, 26px text, no-scroll and page bounds. Existing tests cover additional viewports, modes and reports. |

CI discovery: both new suites are included in full CI via the existing Vitest and Playwright configuration; no workflow changes or weakened regressions.

## Remaining limits

- Authored source choice mapping remains 116/124 (all currently supported); eight unsupported IDs remain explicitly excluded in STORY_COVERAGE.md. This is not exhaustive branch reachability or literary equivalence.
- Five ending paths and six optional windows are selected deterministic routes, not every possible combination of choices or every difficulty/seed.
- Legacy CONTENT02 side stories are separate from AAPA optional episodes. Source checks do not prove every legacy scene fits or is reachable in every game state.
- Speech capture is not real audio quality or hardware-switch testing. Human editorial review, physical switch playthroughs, and device-specific checks remain outstanding.
- CI must pass before merge. No game rules, save schema, content or coverage denominator changed.
