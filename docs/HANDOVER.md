# Handover — 2026-12-12

## State

- **main is green and live** at https://southernadd-cmyk.github.io/deadsignal/. Last merge: PR #34, DS09-1 (dock relief, softer Quarantine Eye, campaign by default, plan §14 amended for full 3D).
- **Work in progress:** branch `ds09-2-narrative-n01-n04`, pushed but **not finished, not tested and no PR opened**. Do not merge as is.
- Earlier this session: DS08-3 (crew voice, #32) and DS08-4 (narrative N05–N07, #33) were merged.

## Owner decisions (settled; don't reopen)

- **Full 3D** using the ChatGPT 3D15 handover renderer and its demo layout:
  - a header bar;
  - a 3D viewport with title and dialogue overlays;
  - a transcript side panel;
  - a bottom "command deck" of numbered action cards.

  The 3D is presentation only. The reducer, saves, RNG and switch access stay unchanged. Integration rules are in `docs/presentation3d/*.md`; the plan's §14 amendment records this.
- **Campaign balance:** dock relief plus a softer Eye (done). Measurements are in `docs/DECISIONS.md` (DS09-1). Standard campaign win rate is 71%; human playtests should decide further tuning.
- **"New expedition" launches the campaign by default** (done).
- **N01–N04 mapping:** approved with the recommended calls in `docs/narrative01/MAPPING_PROPOSAL_N01_N04.md`:
  - the title hook goes **under** the tagline;
  - crew talks are a **"Talk to [name]" crew-card action** at safe stops;
  - the opening plays before **both** the campaign and the short run.
- **ART08 audio:** already in `public/assets/audio` (PR #8, identical to the new zip). Nothing plays it yet.

## DS09-2 (branch `ds09-2-narrative-n01-n04`): done and still to do

**Done:**
- `content/dead-signal/narrative01/N01–N04.json`, copied byte-for-byte. The source files were `Downloads/gemini-code-*.json`: …625570 is N01, …621994 is N02, …836663 is N03, …841905 is N04.
- `src/content/narrativeCrew.ts`: the adapter, with these exports:
  - OPENING, TUTORIAL_OPENER, TITLE_HOOK, DEPARTURE, OPENING_RADIO;
  - RECRUIT_MEETING and RECRUIT_ENCOUNTER, INTRODUCTION, TALKS and TALK_KINDS, MILESTONE and MILESTONE_OF_QUEST;
  - N03_LINES, CONVERSATIONS;
  - accounting: `placedCrewRecordIds()`.
- **N03 voice triggers** in `src/content/voice.ts` and `src/engine/voice.ts`:
  - new triggers low_fuel, low_supplies, hull_breach, crew_injured and sector_change, plus a new priority order;
  - `ONCE_PER_STOP` (the N08 triggers plus crew_injured);
  - N03 `victory` lines join the `combatVictory` pool.
  - Typecheck is clean. **One voice unit test now fails:** "every CONTENT02 crew member has their situational lines" in `tests/unit/voice.test.ts`. It most likely expects the old line counts per trigger, and N03 adds lines to `combatVictory`, so update its expectation. 10 of 11 voice tests pass.

**To do** (all text only; use the existing `s.narrative` string keys, which need no schema bump):
1. **Opening:** a new screen after `startRun` (not the tutorial) when `!s.narrative.includes('opening')`.
   - It shows the OPENING beats, then one OPENING_RADIO line picked by seed, then the Mara, Ivo and Nia INTRODUCTION lines.
   - Actions: Continue (next beat), Skip opening, and a new action `OPENING_DONE` that logs the lines and pushes the key 'opening'.
2. **Departure:** in `src/engine/narrative.ts` `narrate()`, on the first entry into the bridge phase (not in the tutorial), say DEPARTURE with the key 'departure'. The bridge screen shows those boxes until the first jump.
3. **Tutorial opener:** show TUTORIAL_OPENER on the first tutorial screen (`controlsPracticeScreen`).
4. **Title hook:** `src/ui/screens/system.ts:168`. Add a `<p>` under the tagline.
5. **Recruit meeting:** in `arrivalNarration`, for encounters in RECRUIT_ENCOUNTER, say the meeting lines (campaign *and* slice; the line is labelled with the name because the recruit isn't aboard yet). Show it in `encounterLines`.
6. **Introductions on joining:** in the recruit effect in `src/engine/encounter.ts` (around line 230, after the `joined` line) and in `joinedLine` (`src/engine/game.ts:489`, dock hire), add the INTRODUCTION text.
7. **Talks:** a new action `TALK {crewId}`.
   - It is blocked by `safeStopProblem` (`src/engine/stories.ts`), when the crew member isn't aboard and ok, when they have no unheard talk, or when they already talked this sector.
   - Keys: `talk:<crew>:<n>` and `talktalk:<crew>:<sectorId>`.
   - Add it to sim legalActions.
   - UI: a "Talk to X" button on the crew card, and a talk view showing the boxes with Continue.
8. **Milestone:** in `chooseStory`, when the status becomes completed and the story id is in MILESTONE_OF_QUEST, say MILESTONE, and show it on the story result.
9. **N04 conversations:** after an encounter at a pool or quiet node resolves, play the first CONVERSATION whose pair is aboard and ok.
   - Once per run each, and at most one per sector (`conv:<id>`, `convsector:<sector>`).
   - Skip a pair whose relationship story is available at that stop.
   - Show it on the result screen.
10. **Tests:**
    - a unit `tests/unit/narrative-crew.test.ts` (accounting: every N01–N04 id is placed; each trigger fires; once per run; talk gating);
    - an end-to-end switch-only test of the opening (Continue and Skip) and one Talk;
    - update the existing end-to-end tests that launch a run to Continue or Skip past the new Opening screen.
11. Build, all unit tests, all end-to-end tests, PR, merge when green, then verify the live bundle and console.

## After DS09-2

- **DS09-3, ART08 audio:**
  - an audio manager with music, ambience, SFX, UI and master volumes and mute, persisted in settings (`src/storage/settings.ts`);
  - Ogg first with MP3 fallback, using the base URL; unlocked only on user input;
  - TTS ducking; crossfading music per scene;
  - effects only on committed engine events. Extend the `sfx` events in `src/engine`; the current synth is `src/ui/sfx.ts`;
  - follow `public/assets/audio/art08-manifest.json` and the ART08 README guidance.
- **DS09-4 onward, 3D:**
  - vendor the `src/presentation3d/*.mjs` modules unchanged. The handover zip extract is in a scratch folder that may be gone, so re-extract it from `Downloads/DEAD_SIGNAL_3D15_HANDOVER.zip`;
  - `npm i three` (local bundle);
  - build the new layout shell, then scenes for encounters and narrative, the navigation chart, the combat replay adapter and the camera;
  - keep switch scanning; never gate an action on the canvas or on timing; provide reduced-motion, static and text fallbacks.

## Working notes

- **Merge flow:**
  - `gh pr checks N --watch`
  - `gh api -X PUT repos/southernadd-cmyk/deadsignal/pulls/N/merge -f merge_method=squash`
  - delete the branch
  - `gh run watch` the deploy
  - curl the live `build/index-*.js` and grep for new strings; check the console in the browser.
- **Run `npm run build` before Playwright** (the preview serves the build). Some auto-scan one-switch end-to-end tests flake under parallel load; rerun them alone before calling a failure real.
- **Balance:** `npm run balance` takes about 14 minutes. Stopping the shell task does not kill the node process, so check for leftover `vitest` processes.
- **Never claim physical switch testing,** and the audio has not been listened to.
