# STORY01 — Narrative coverage baseline

Scope: AAPA campaign, The Names We Carry. Static source audit; no browser playthrough or test execution. The register inventories every scene and choice, with source lines and player-facing dialogue. Exact normalized matches are not semantic coverage; unmatched lines may be paraphrased, omitted or implementation notes. Choice responses require manual review of previews, result logs and destination scenes.

## Findings

- 14 episodes, 62 scenes, 124 choices; 60 scenes have dialogue.
- 6668 script words versus 1830 dialogue words. This ratio is not a missing-story percentage because scripts contain implementation notes.
- Mission screen reads AAPA_DIALOGUE, not raw scripts; authored choice responses are not explicitly rendered there. Restore player-facing prose separately from adapter instructions.
- The opening omits Mara's conditional reaction. Prioritise conditional crew lines and choice-specific replies, then Other Self, Two Shores, Sealed Vault and Last Decision.
- AAPA is a preview mode; legacy modes do not use this episode graph.

## Episode inventory

| Episode | Scenes | Script words | Dialogue words |
|---|---:|---:|---:|
| A Name on the Wire (Call) | 2 | 229 | 110 |
| The Ferryman (Charon) | 4 | 428 | 138 |
| The Golden Chain (Prometheus) | 4 | 405 | 125 |
| Lotus (Lotus-eaters) | 4 | 316 | 144 |
| The False Gift (Trojan Horse) | 3 | 234 | 68 |
| The Labyrinth (Theseus) | 4 | 508 | 136 |
| The Other Self (Orpheus) | 4 | 494 | 90 |
| The Broken Chain (Fenrir) | 4 | 373 | 104 |
| The Sacred Mine (Hephaestus) | 3 | 297 | 86 |
| The Two Shores (Scylla and Charybdis) | 6 | 530 | 104 |
| The Sealed Vault (Pandora) | 8 | 1025 | 229 |
| The Sirens (Odyssey) | 3 | 294 | 62 |
| The Last Decision (Transformation) | 6 | 806 | 191 |
| The Names We Carry (Return) | 7 | 729 | 243 |

## Follow-up

STORY02: manually classify paraphrases and omissions, separate narrative prose from implementation notes, restore choice-specific responses with state guards. STORY03–09: bridge, crew, navigation, dock, engineering, journal, combat and endings. STORY10: verify reachability, save/reload, speech, switch navigation and fixed-screen layout. Never show raw adapter notes, imply uncommitted outcomes or add mandatory timed reading.

Machine-readable inventory: [story-coverage-register.json](story-coverage-register.json).

## STORY03-BASE — post-STORY02b source baseline

The preceding STORY01 figures are historical. Current AAPA inventory at 2d67ba60f3d70e5853c0fda34950688033a21e4d:

- 14 episodes, 62 scenes, 124 choices; 60 scenes with nonempty dialogue (112 static dialogue lines, 1,852 whitespace-delimited words).
- 102/124 choices have a committed response mapping (82.3% of authored choices, not semantic, runtime or speech coverage). STORY02b adds 88 to the preceding 14. Every mapped destination matches its authored choice destination.
- 10 response strings are literal substrings of their choice's authored text; 92 are adapted or require editorial comparison. These figures do not establish equivalence or validate all outcomes.
- 22 unmapped choices: 7 deferred-travel, 5 deferred-resume, 8 unimplemented-adapter, 1 deferred-combat, 1 deferred-terminal. Unimplemented adapter means no supported local choice handler was identified; do not make that choice playable merely to increase coverage. Travel uses the ordinary travel reducer. Combat/resume/terminal are deferred to STORY03.
- Current per-ID mapping and explicit gaps: [story-runtime-baseline.json](story-runtime-baseline.json). The original register remains the authored-source editorial inventory, not a live mapping report.
- Full CI runs `tests/storyCoverage.test.ts` via existing Vitest discovery, emits the `aapa-story-coverage` artifact with per-choice inventory and errors, and runs `tests/e2e/aapa-response.spec.ts` via existing Playwright discovery. A mapping removal, missing scene, lost scene dialogue line count, invalid destination or unclassified new choice fails the gate. Update the baseline alongside intentional content additions; never lower it solely to pass CI.
- Pure presentation selection is tested for every mapped choice; only three opening choices are independently committed via the real reducer in the new unit test. Browser tests exercise one opening committed response, paging, replay and reload in each switch mode and capture Web Speech utterances. This does not establish all choices reachable, all lines spoken, actual audio quality or physical switch operation.
- Next: STORY03a combat handoff, then aftermath, resume and terminal presentation; extend tests as each path lands.

See [STORY_TEST_AUDIT.md](STORY_TEST_AUDIT.md) for test inventory and remaining gaps.

## STORY03a — combat entry

103/124 authored choices now have a response mapping (83.1%); 21 remain unmapped. The patrol defence handoff is displayed and announced only for the actual bound first-round AAPA patrol combat, following committed `shores.contact.3`. No claim of rescue, guilt, surrender or victory. It can be repeated freely through Plan, pause; later rounds and unrelated battles do not replay it automatically. Combat rules and cursor unchanged. Unit coverage checks the binding, rejection/neutral route, reload, later round, stale history and unrelated combat; browser scenarios exercise the real choice via both switch modes, visible briefing, speech and replay. Full suite is discovered by existing CI. Combat aftermath is still separate (STORY03b).

## STORY03b — resolved combat aftermath

The source mapping count remains 103/124 (83.1%); combat outcomes are not authored choice IDs and must not artificially increase that denominator. Victory reports the actual destroyed patrol (the authored opponent cannot flee); the courier remains unverified. Successful retreat already advances to the Vault via real travel and costs: its omitted withdrawal transmission now precedes the Vault dialogue, without a second jump or new choice. Terminal combat loss remains terminal with an additional debrief line. A bound history event records an optional resolution snapshot (hull, damage counter delta if known, and recorded crew deaths), separate from later ship condition. Older saves without this snapshot remain readable, but no historical damage or casualties are inferred. Regression tests cover committed victory, retreat and defeat, stale history, repeat/reload and browser speech for victory and retreat. Full CI discovers the existing test files without workflow changes.

## STORY03c — optional encounter returns

108/124 authored choices now have a response mapping (87.1%); 16 remain unmapped. All five optional return choices now have explicit `@resume` responses. The director persists the actual consumed suspended destination on the committed pick, including both permitted Sacred Mine windows. Old saves without a recorded destination retain their normal scene dialogue without an inferred return transmission. The resumed mission resets to its first transmission, including when arriving after another optional encounter. No route, price, evidence, obligation or reward changes. Full CI discovers the new unit and browser regressions.

## STORY03d — terminal transitions

109/124 authored choices mapped (87.9%), 15 gaps remain. The final committed `return.personal.1` has an explicit `@ending` response. The five authored terminal narrations now appear before the existing debrief statistics, with their common closing passage for every variant. Selection requires the committed finish pick, matching history, frozen resolution, terminal cursor and successful result; a defeat or incomplete voyage cannot render a victory ending. The disable wording makes preservation conditional on independent export, without inventing copies. No gameplay, reward or resolution changes. Optional NPC lines and the fuller personal journal remain future continuity work rather than invented availability. Reading, paging, repeat and report navigation are free and do not write saves.

## STORY03e — transition audit and supported-choice coverage

116/124 authored choices mapped (93.5% of static source choice IDs). All 116 currently supported choices have response mappings. The seven travel mappings are selected only by the committed arrival pick, after normal travel and any dock interruption; authorising departure alone does not commit the response. The patrol retreat path reuses the actual onward arrival and retains the withdrawal report. Contract routing is not an authored choice ID: the outstanding agreement already opens Ren’s request; the closed path now explicitly says no outstanding technical-data agreement requires review, without conflating ordinary purchases with obligations. These do not increase the choice denominator.

| Remaining unsupported choice IDs | Why still excluded |
|---|---|
| labyrinth.entry.3 | Requires a verified station-specific survey record and bypass adapter, not a generic navigation item. |
| other.review.3, other.memorial.1, other.memorial.2, other.memorial.3 | Requires a verified specific crew death and surviving recording, with separate consent and custody semantics. Do not offer invented recordings. |
| broken.decision.1, broken.revoke.1, broken.revoke.2 | Requires current explicit participant consent, clinician availability, local stop control, session scope and permission-bound trace handling. No fabricated clinical outcomes. |

The remaining eight IDs are intentionally excluded; no adapter or rewards enabled merely to inflate coverage. All 62 scenes remain classified; two route-only scenes have distinct runtime handoffs, terminal variants render only on actual completion, and optional returns use committed destinations. Static coverage is not a claim that every path has been independently played, every line spoken, or all authored prose semantically restored. Next: STORY04 screen-level storytelling and subsequent continuity work, including remaining content and adapters when their prerequisites exist.
