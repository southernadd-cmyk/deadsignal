# Dead Signal — Narrative Pack 01 (`narrative01`)

Narrative content pack covering sections **N01–N08** for **Dead Signal** (year 2187, salvage ship *Wayfarer*).

## Pack Layout

* `content/dead-signal/opening.narrative01.json` — Section **N01** (opening cinematic, short tutorial, title hook, first departure bridge sequence, and alternate radio intros)
* `content/dead-signal/crew_speeches.narrative01.json` — Section **N02** (recruitment meetings, crew introductions, personal speeches, vulnerabilities, hopes, and personal milestones for all 12 crew members)
* `content/dead-signal/crew_barks.narrative01.json` — Section **N03** (operational barks across 6 triggers × 2 lines × 12 crew members)
* `content/dead-signal/crew_conversations.narrative01.json` — Section **N04** (12 two-person crew conversations, 4 beats each)
* `content/dead-signal/faction_radio.narrative01.json` — Section **N05** (6 faction leaders × 5 standing/truth hails + 12 ambient radio broadcasts)
* `content/dead-signal/story_speeches.narrative01.json` — Section **N06** (11 campaign story beats, 3 guardian encounter sets × 3 beats, 5-beat finale choice speech, and 3 action explanations)
* `content/dead-signal/endings.narrative01.json` — Section **N07** (5 ending epilogues, 3 defeat screens, and 48 crew debrief lines across 12 crew members × 4 lines)
* `content/dead-signal/operations.narrative01.json` — Section **N08** (33 combat and ship operations lines across 11 trigger contexts × 3 lines)
* `narrative.manifest.json` — Machine-readable summary of files, sections, record counts, and spoken beat counts
* `docs/narrative01/SCRIPT.md` — Full human-readable script grouped by section and record ID
* `docs/narrative01/CANON_CHECK.md` — Canon, identifier, guard, and cross-file consistency audit

## Runtime & Schema Notes

* Every JSON file uses UTF-8 encoding and follows a common top-level structure (`schemaVersion: 1`, `packId: "narrative01"`, `section`, `records[]`).
* Every record includes `id`, `triggerId`, `optional`, `repeatPolicy`, `guards` (`crewConscious`, `minSectorId`, `requiredClues`, `requiredQuestCompletions`), and `beats[]` (`speakerId`, `visualDirection`, `text`).
* Optional metadata fields (`speakerId` on N02/N03, `participants` on N04, `factionId` + `speakerId` on N05, `endingId` on N07) are included on their respective records for runtime filtering and display.
* Where downstream runtime/content IDs (such as `crew.content02.json` or `campaign.content06.json` IDs) were not directly present in the session files, placeholders are documented in `docs/narrative01/CANON_CHECK.md`.