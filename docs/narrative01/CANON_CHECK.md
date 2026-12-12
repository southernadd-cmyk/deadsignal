# Dead Signal — Narrative Pack 01 Canon & Consistency Check (`CANON_CHECK.md`)

## Verified Canon Alignment

* **Setting & Premise**: Year **2187**, interstellar relay network failed while short-range ship radios continue to operate; salvage ship **Wayfarer** operates across **The Drift** (`the_drift`) following a repeating signal.
* **Core Crew & Roster**: All 12 crew IDs (`mara`, `ivo`, `nia`, `elias`, `sana`, `tomas`, `vesper`, `rafi`, `amara`, `dax`, `lyra`, `kit`) and canon names/roles from the narrative brief are used consistently across N01–N04, N06, N07, and N08.
* **Factions**: All 6 faction IDs (`archon`, `free_haulers`, `scavengers`, `solaris`, `echo`, `cinder`) from `factions.content03.json` are represented in N05 leader hails and ambient radio broadcasts without unverified factions.
* **Tone & Restraint**: Dialogue remains grounded, pragmatic, and ordinary in voice, avoiding ungrounded cosmic lore, meta/placeholder strings, or out-of-scope world assumptions.

## Guard & Identifier Notes (Uninspected External Files)

* **`crew.content02.json` & `campaign.content06.json` not directly loaded**: Because those repository files were not in the session inputs, `requiredQuestCompletions` on N02 personal milestones use `quest_<crewId>` (`quest_mara` through `quest_kit`) and post-truth faction hail guards in N05 use `clue_signal_truth` as a narrative flag identifier. Verify exact quest and clue IDs against `campaign.content06.json` and `crew.content02.json` during integration.
* **Leader & Radio Speaker IDs in N05**: Faction leader and broadcast `speakerId` values (`archon_director`, `hauler_marshal`, `scrap_boss`, `solaris_warden`, `echo_speaker`, `cinder_boss`, and ambient station/band IDs) are descriptive pack speaker identifiers mapped to `factionId` (`archon`, `free_haulers`, `scavengers`, `solaris`, `echo`, `cinder`); confirm whether the runtime expects specific NPC/faction character IDs.
* **Sector Guard Baseline**: All records set `guards.minSectorId` to `"the_drift"` as a baseline starting sector guard; tighten `minSectorId` on mid/late-game story or guardian records if the sector progression engine requires sector-specific gating.