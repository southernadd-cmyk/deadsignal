# STORY03-BASE — narrative test audit

Scope: main at 2d67ba60f3d70e5853c0fda34950688033a21e4d, AAPA authored campaign and relevant legacy story regression. CI #483 previously passed, but this is an inspection of existing assertions, not a fresh run. Existing Vitest includes tests/story*.test.ts, tests/episodeGraph.test.ts and tests/unit/**/*.test.ts; Playwright includes tests/e2e. Keep legacy and AAPA distinct. PR #166 independently addresses relaxed/balance tests outside scope; do not duplicate its changes.

| Existing file | Asserted behaviour / evidence | Gap or next step |
|---|---|---|
| tests/episodeGraph.test.ts | Pack structure, 14 episodes/62 scenes/124 choices/5 endings; explicit adapter acceptance, optional return, observed route outcomes | Structural count is not runtime coverage; update counts only when authored content changes |
| tests/storyDirector.test.ts | Legacy/migration isolation, copied state, committed facts, save, optional windows, no double payment, evidence/capability checks, corrupt context | Presentation and speech of actual resulting state |
| tests/storyDispatch.test.ts | Future jump and safe stop, current capability, no invented rescue or post-defeat story, no replay after migration, preview/rejection purity | Browser display after interruption |
| tests/storyHistory.test.ts | Actual travel, migration, sequence validation, detached historical/current values, no credit for planning | Journal wording and ordering on screen |
| tests/storyTransactions.test.ts | Exactly-once rescue and actual passenger transfer, atomic purchase/contracts, equipment and evidence guards | Matching result line and UI cancellation |
| tests/storyTravel.test.ts | Seven authored travel legs match real edges; authorised jump costs once, dock LEAVE/reload, no stale arrival, legacy movement | Arrival and resumed narrative |
| tests/storyResolution.test.ts | Real patrol battle bound to correct history, victory reducer, isolation persistence, synthetic test failure, explicit restoration, shutdown cancel/confirm, aid not delivery | Combat handoff/retreat/defeat presentation and all ending prose |
| tests/storyCampaignIntegration.test.ts | Five named endings via public reducer; save validation/round-trip after every step; rejected jump/legacy action | Optional episodes not all exercised; no browser presentation/speech |
| tests/unit/storyGraph.test.ts | Prototype graph exhaustive validation, alternate paths, invalid targets/facts, dead ends/cycles/budget | Not proof of AAPA reachability |
| tests/unit/narrative.test.ts | Legacy N05–07 record accounting, conditional crew, dock faction, radio order, guardian lines, survivor debrief and schema migration | AAPA response accounting distinct |
| tests/unit/narrative-crew.test.ts | N01–04 record accounting; one-time opening and crew talk; no resource cost | AAPA conditional crew lines |
| tests/unit/stories.test.ts | 12 quests, 24 pair events; safe-stop offer conditions, economic and trust limits, decline/death, migration | Legacy side-story coverage not AAPA |
| tests/e2e/ds08-stories.spec.ts | Legacy side story via one/two-switch keys, decline confirmation, later/reload, journal and trust | AAPA switch paths |
| tests/e2e/ds08-voice.spec.ts | Real fight crew portrait and line; crew-voice-off excludes line from live region | Actual AAPA speech output |
| tests/e2e/mission-art.spec.ts | AAPA mission art, paging, repeat/reader, resize/fallback/high contrast, no save mutation | Actual committed-choice text and speech |
| tests/e2e/hub-speech.spec.ts | Hub speech ticket waits, completes and interrupts with scan hold | AAPA story-specific hub speech and preferences |

## Baseline gate and evidence

The new source mapping gate and negative mutation checks run with full CI. The new browser scenarios test the concrete opening response using normal reducer-backed UI and automated switch key events. Existing narrow layout and cinematic scopes remain unchanged; any story source/test change uses full CI. No additional duplicate test command or balance-workflow change. CI artifact distinguishes mapped from unmapped IDs. Coverage of spoken content across the whole campaign, full graph reachability, human semantic review, physical switch hardware, and WCAG assessment remain outstanding. Extend the existing regression suites with every STORY03–12 change, including no premature outcomes, unchanged gameplay effects and save compatibility.

## STORY03a additions

- `tests/storyResolution.test.ts`: first-round presentation requires committed patrol battle and last pick, reload preserves it, wrong binding/stale pick/legacy/later round/victory suppress it, no presentation mutation.
- `tests/e2e/aapa-combat-handoff.spec.ts`: public reducer journey to crossing, committed defence choice through real one/two-switch UI, explicit visible and spoken handoff, repeat action is free, reload preserves context. This is automated speech and switch input, not physical device or audio quality testing.
- No CI configuration change needed: these files match the existing full Vitest and Playwright discovery. Mapping baseline ratchets upward by one.

## STORY03b additions

- `tests/storyResolution.test.ts`: actual COMMIT reducer, terminal defeat, successful retreat, history binding, no invented outcomes, frozen hull reading and save/reload. Deterministic enemy-intent and wounded-enemy fixtures isolate outcomes; the normal reducer still resolves each.
- `tests/e2e/aapa-combat-handoff.spec.ts`: actual complete reducer journey and resolved battle save, victory in two-switch mode and retreat in one-switch mode, visible paginated report, speech capture, free replay, save persistence. Terminal debrief tested at engine/presentation helper level; manual terminal UI and physical-device testing remain outstanding.
- Existing full CI scope includes both files. No static choice count change because these are committed engine transitions.

## STORY03c additions

- `tests/storyResume.test.ts`: public reducer completes all five optional return choices and both Sacred Mine windows; validates the destination, free return, completed facts, immutable input, rejection, stale/legacy context and reload.
- `tests/e2e/aapa-resume.spec.ts`: one- and two-switch paths from a real reducer-generated resumed dock, including a second optional encounter to catch stale reading position, speech capture and free replay/reload.
- The static gate accepts only authored `@resume` destinations and ratchets the mapped IDs; runtime tests prove the actual destinations. Existing full CI discovery includes all tests; no workflow change required.

## STORY03d additions

- `tests/storyCampaignIntegration.test.ts` and shared `tests/fixtures/aapaEnding.ts`: preserve the five public-reducer, save-round-trip campaign journeys and test actual committed terminal lines, exclusivity, false/stale endings, immutable reading, unchanged resources and idempotent finish.
- `tests/e2e/aapa-ending.spec.ts`: commit each of the five endings from the real pre-finish save, both switch modes represented, test every visible and spoken page, repeat, report and reopen, reload and no save mutation; fixed-screen checks on story pages.
- Static coverage ratchets terminal mappings and closing line minima. Full CI already discovers the new browser suite and existing unit suite. No physical switch or manual audio testing.

## STORY03e additions

- `tests/storyTravel.test.ts`: observes a full public-reducer journey with save validation and reload at every step; all seven actual arrivals, pending and interrupted dock states, ordinary travel accounting, exact response selection, read purity, stale picks and closed contract routing.
- `tests/storyCoverage.test.ts`: gate ratchets to 116 mappings and compares the complete runtime adapter/travel registry against the mapped IDs; deliberately stages all eight unsupported source scenes to verify their choices remain unavailable and rejected without mutation. These fixtures are not claims of reachability.
- `tests/e2e/aapa-travel.spec.ts`: one-switch first arrival and two-switch dock arrival, actual authorisation and jump confirmation, no premature response, visible and spoken arrival, free replay and reload.
- Existing full CI performs the unit and browser regression and emits the updated source mapping inventory. No weakening of existing scope; physical switch testing and full editorial review remain outstanding.

## STORY04a additions

- `tests/storyCaptainLog.test.ts`: current state formatting, actual committed and pending travel, no speculative arrival, suspended optional mission, actual ship/crew condition, latest recorded event, save reload, detached reads and legacy/terminal rejection.
- `tests/e2e/aapa-captain-log.spec.ts`: one- and two-switch access from the mission computer and AAPA bridge respectively, every page visible and spoken, repeat, fixed-screen and free reading, back to the original view and reload.
- Existing full CI discovers these files. No workflow changes or source choice mapping count changes. Manual physical switch and audio checks remain outstanding.

## STORY04b additions

- `tests/storyNavigationLog.test.ts`: actual public-reducer journeys, route status before and after authorisation, cancellation/rejection, recorded physical dock arrival versus safe-stop mission commit, all seven ordered arrivals, actual patrol retreat, migrated missing history, immutability and reload. No invented location records or outcomes.
- `tests/e2e/aapa-navigation-log.spec.ts`: navigation / captain’s log paths using one/two-switch controls, paging, speech, replay, no scroll or clipping at tested sizes, returning to original page, cancelled jump and unchanged save. Existing arrival and gameplay tests remain in full CI.
- No CI workflow change and no source mapping count change; actual audio and physical-device tests remain outstanding.

## STORY04c additions

- `tests/storyEngineering.test.ts` and `tests/fixtures/aapaEngineering.ts`: real authorised jump resolves seeded fire damage, actual hazard clearance, repair cost, rejected/preview purity, actual dock hull repair and installation/removal, validated persisted engineering history, malformed entry rejection, old saves and unchanged legacy mode. Fixtures seed initial damage/fire/cargo, not fabricated repair results.
- `tests/e2e/aapa-engineering.spec.ts`: report pages from real repaired and upgraded states via one/two-switch input, speech, repeat, large text, no-scroll/page bounds, back and reload without save mutation. Existing full CI runs the tests automatically; no physical-device testing.

## STORY04d additions

- `tests/storyTrading.test.ts` and `tests/fixtures/aapaTrading.ts`: actual committed dock purchase, sale, hull repair and hardware purchase/sale, historical order, exact inventory deltas, preview/rejection purity, broker agreement versus ordinary purchase and declined offer, settlement purchase, actual location, migrated records and save reload. Fixtures seed initial spending money, hull deficit and hardware stock (the generic pack has no AAPA stock assignments); transactions are real public reducer actions. Authored scanner purchase is reached through the public campaign route.
- `tests/e2e/aapa-trading.spec.ts`: dock and captain’s log access by both switch modes, cancelled hardware purchase, visible/spoken pages, repeat, backwards navigation, large text/no scrolling, read-only save and reload. Existing full CI discovers both suites. No workflow or coverage denominator changes; physical switches/audio not tested.

## STORY04e additions

- `tests/storyCrewBriefing.test.ts` and `tests/fixtures/aapaCrew.ts`: actual treatment, recruitment, assignment, rest, confirmed/unconfirmed passenger transfer, engineering damage and patrol victory/retreat, current fact and speaker guards, no live replies from absent/down/dead crew, rejection/preview/read purity, reload and legacy/terminal exclusion. Initial incapacitation/death and fatigue are controlled fixture states, not invented historical events. Patrol tests use a deterministic non-damaging intent and a weakened enemy for victory, with the real reducer. Unconfirmed transfer seeds an unsafe hull before the committed transfer check.
- `tests/e2e/aapa-crew-briefing.spec.ts`: both switch modes from the mission and dock crew screens, visible and spoken availability-aware entries, recruited speaker, incapacitated/dead readouts without live dialogue, repeat, backwards navigation, layout at large text, unchanged save and reload. Existing full CI discovers tests. No workflow or source choice denominator changes. Actual audio and physical-device verification remain outstanding.

## STORY04f additions

- `tests/storyTactics.test.ts` and `tests/fixtures/aapaTactics.ts`: actual director-bound patrol through public reducer, initial and later round intent, real queue/undo/clear, detached preview, exact last committed report, victory projection versus actual outcome, actual victory/retreat exclusion, hazard fixtures, unrelated/stale speaker context and reload. First resolved round uses a controlled non-damaging intent; weak enemy fixture still uses actual projection and resolution.
- `tests/e2e/aapa-tactical-briefing.spec.ts`: one- and two-switch access from the existing Plan → Inspect enemy slot, actual queue/cancel/undo, all visible/spoken report pages, repeat, large text, layout bounds, free return and reload. Existing full CI discovers both suites. No workflow or coverage denominator changes; physical switches/audio remain untested.

## STORY04g additions

- `tests/storyJournal.test.ts`: complete adapter evidence/provenance/custody registry gate, exact committed chronological entries and actual ordered engine log, all seven arrivals, no premature travel/rescue or invented history, confirmed/unconfirmed agreement status, actual trade/engineering/recruitment/retreat entries, terminal resolution, rejected/preview/read purity and save reload. Missing history fixture intentionally removes records only to verify display honesty.
- `tests/e2e/aapa-journal.spec.ts`: both switch modes via mission and dock, all timeline/evidence pages and sampled retained ship log, speech/repeat/previous/back, large text/layout bounds and unchanged save/reload; final expedition report access and return without deleting the save. Existing full CI discovers unit and browser suites. No workflow or source mapping denominator changes. Actual audio and physical switch testing remain outstanding.


## STORY05a additions

- `docs/aapa/STORY_STATE_AUDIT.md` and `story-state-baseline.json`: persistent state and fact dependency baseline (86 flags, 27 gameplay dependencies, 25 presentation-only, 34 record-only). Static inventory is distinct from exhaustive route reachability.
- `tests/storyStateInventory.test.ts`: exhaustive typed narrative field inventory, declarative producer/guard regression and evidence registry gate, rejected-choice purity, five existing ending routes with committed fact/pick/history retention across saves, passenger-transfer and patrol-retreat checks.
- Full CI publishes `aapa-story-state-inventory` independently of the existing coverage artifact. No gameplay, schema, coverage denominator or E2E scope changes.


## STORY05b additions

- `src/content/aapaConsequences.ts`: later mission transmission reactions grounded in
  an actual committed fact, pick and history event; explicit scene/location and bridge
  guards; no new permissions, availability changes or rewards. Eight prior flags gain
  presentation consumers (33 presentation-only, 26 record-only, 27 gameplay dependencies).
- `tests/storyEarlierDecisions.test.ts` and `tests/fixtures/aapaConsequences.ts`:
  three actual campaign paths (installed, held, declined), both hearing alternatives,
  both service agreements, privacy choices and negative/missing-record cases; detached
  output, unchanged choice availability and save round trips.
- `tests/e2e/aapa-earlier-decisions.spec.ts`: both switch modes, visible/spoken later
  decision pages at large text, repeat, previous, no save mutation and reload.
  Existing full CI discovers the suites and publishes the updated state inventory.
  No workflow modification required; actual physical switch/audio testing is separate.


## STORY05c additions

- `src/content/aapaCharacterMemory.ts`: ten context-specific memories for six recurring
  characters. Ordered committed picks and history, current authored scene/location and
  existing fact guards; no new state or authority.
- `tests/storyCharacterMemory.test.ts` and `tests/fixtures/aapaCharacterMemory.ts`:
  real committed clinic/broker branches, existing ending routes, three opening briefings,
  missing and reordered records, wrong context, rejection, save round trips, detached reads.
- `tests/e2e/aapa-character-memory.spec.ts`: both switch modes, Bell's different return
  transmissions with speech, repeat, previous, large text, unchanged save and reload.
  Existing full CI discovers both suites. Actual physical switches/audio remain separate.


## STORY05d additions

- `src/content/aapaFactionRelationships.ts`: eight authored groups, current relationship
  topics with committed source choice and sequence; ordered follow-ups, conflicting
  alternatives, genuine transfer and bound patrol report. Journal pages are read-only.
- `tests/storyFactionRelationships.test.ts`: four broker outcomes, ordinary/declined trade,
  independent review, offered vs committed aid, hearing and patrol outcomes, actual
  passenger transfer, missing/conflicting records, legacy-counter isolation, save/reload.
- `tests/e2e/aapa-faction-relationships.spec.ts`: both switch modes, speech, large text,
  previous/repeat, journal return and reload. Full CI discovers these suites and
  checks the fact-reader inventory; no workflow scope changes. Actual physical tests
  remain separate.


## STORY05e additions

- `src/content/aapaShipHistory.ts`: historical net damage/gain, repair, hazard clearance,
  fitting changes, receipts, recruitment and loss projection; later controller and
  personal-report transmissions. Current condition deliberately remains separate.
- `tests/storyShipHistory.test.ts` and `tests/fixtures/aapaShipHistory.ts`: real reducer
  routes from damage/repair, upgrade/install/remove, trade and recruitment fixtures to
  later controller scenes; missing/malformed history, rejected actions, no mutation,
  choices and save reload. The engineering fixtures seed initial hazard/stock/hull
  conditions; the death check isolates the existing transition recorder, not a
  claimed playable casualty route.
- `tests/e2e/aapa-ship-history.spec.ts`: both switch modes, historical pages visible and
  spoken, large text, repeat/previous, no save mutation and reload. Existing full CI
  discovers tests. Physical switch/audio verification remains separate.


## STORY05f additions

- `src/content/aapaFollowups.ts` and `DIRECTOR_FOLLOWUP`: supported source readouts and
  guarded acknowledgement using the existing consumed status. The public resolver
  bypasses physical turn effects, dispatch replay and route progression for this action.
- `tests/storyFollowups.test.ts` and `tests/fixtures/aapaFollowups.ts`: real trade/recruit
  next-jump readiness and patrol victory/retreat; isolated loss recorder fixture;
  preview/read purity, exact single-field change, no duplicate/replay after reload,
  unsafe/premature/unsupported and conflicting-source rejection.
- `tests/e2e/aapa-followups.spec.ts`: both switch modes, journal paging and speech,
  large text, free reading, deliberate acknowledgement, persistence and no replay.
  Existing full CI discovers both suites. Physical switch/audio tests remain separate.


## STORY05g additions

- `tests/storySaveIntegrity.test.ts`: all five playable conclusion routes with
  reducer and save/reload checks, cross-record corruption rejection without mutation,
  pending arrival, rescue manifest, active and resolved patrol, frozen resolution,
  migrated schemas 13–15, invalid versions, optional historical fields and undated
  picks, import error handling and last-known-good recovery.
- Existing full Vitest CI discovers the suite without a workflow change. Earlier
  migration tests continue to cover older schema versions. These are automated
  fixture migrations, not an exhaustive archive of historical deployed builds.
