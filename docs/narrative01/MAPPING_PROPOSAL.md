# narrative01 N05–N07: proposed mapping onto the game

**Status: proposal for approval. Nothing here is implemented.** N08 is already in the game, as crew voice lines (DS08-3). N01–N04 are not in the 3D15 archive, so they are not covered.

The pack text stays unchanged. This document only decides *where and when* each record plays, and which records are left out. No record changes a rule, a cost or a control. Every line is text: shown on screen, kept in the log or journal, and spoken only if speech is on.

The game's canon used for every check:
- **Factions:** the CONTENT03 factions are the Relay Authority (order; emergency director Selene Arkwright), the Free Haulers (commerce) and the Choir of Silence (voluntary isolation).
- **The cause:** CONTENT06's finale establishes that a corrupted timing reference caused a cascading feedback fault, and the autonomous failsafe (LANTERN) isolated the network as designed. *No outside attacker is established.*
- **Endings:** Restore, Isolate or Destroy, with five variants.

Fit ratings: **Strong** means the meaning and the moment both match. **Fair** means a reasonable reading. **Conflict** means the text contradicts game canon, so it is left out unless you say otherwise.

---

## 1. N05: faction radio (42 records)

### 1a. Factions

| N05 faction | Game faction | Fit | Why |
|---|---|---|---|
| `archon` (Directorate) | Relay Authority | Strong | Regulated corridors, "contain a worse cascade". CONTENT03's leader is the Authority's *emergency director*, so "Directorate command" reads as her office. |
| `free_haulers` | Free Haulers | Strong | Same organisation. |
| `solaris` (Solaris watch) | Choir of Silence | Fair | Guards relay nodes "so people are not caught blind", keeps shelter beacons lit and urges caution near unsealed nodes. That is close to the Choir's "prevent an uncontrolled return". |
| `echo` | none | — | "Do not rush to silence it" argues *against* isolation, the opposite of the Choir. No game faction fits. |
| `scavengers` | none | — | No salvage faction in the game. |
| `cinder` | none | — | No raider faction in the game. |

**Proposed:** the three mapped factions' hails react to standing. Echo, scavenger and Cinder lines are used only as **unaffiliated ambient radio** (no standing, no hails).

### 1b. When hails play

| Trigger | Game event | Records |
|---|---|---|
| `faction_hail_pre_truth` | Arriving at a campaign dock, before the player has the **relay_log** clue | 3 (archon, haulers, solaris) |
| `faction_hail_post_truth` | The same, once the player has **relay_log**. CONTENT06 describes that clue as the record that "establishes deliberate isolation and the cascade", which is N05's `clue_signal_truth`. | 3 |
| `faction_standing_friendly` | That dock visit, standing +2 or more (CONTENT03's "trusted" tier) | 3 |
| `faction_standing_neutral` | Standing −1 to +1 | 3 |
| `faction_standing_hostile` | Standing −2 or less (CONTENT03's "hostile" tier) | 3 |

There are three campaign docks, so the factions take one dock each: Authority, then Haulers, then Choir. Each dock plays **one radio message of two lines**: that faction's truth hail (pre or post), then its standing hail. That is one message per dock, with no stacking. Hails for echo, scavengers and Cinder (12 records) are **not used**, because they have no standing to react to.

### 1c. Ambient radio (12 records)

One broadcast plays on arrival at a **quiet node** (a pool node with no event), rotating through the 12 and never repeating within a run. Speakers appear as radio call signs, such as "Free Hauler convoy radio", never as crew.

### 1d. Names that are not in the game (needs your call)

These lines name places or groups that CONTENT03 does not have:

| Record | Name |
|---|---|
| archon pre-truth, archon hostile, ambient_01 | "Directorate" |
| solaris pre-truth, ambient_07, ambient_08 | "Solaris watch", "beacon seven" |
| ambient_03 | "Waystation Three" |
| ambient_09 | "Echo loop" |
| ambient_11, ambient_12 | "Cinder line", "Band warning" |

- **Option A:** treat them as local names: an office of the Authority, a Choir watch post, a hauler waystation, unaffiliated bands. No text changes; the journal glossary says what each one is.
- **Option B:** leave these 10 records out.

Recommendation: **A**. They read naturally as local call signs, like CONTENT03's own sub-groups (Survey Corps, Quiet Archive).

**N05 canon check:** all hails are consistent. The Authority's post-truth hail ("meant to contain a worse cascade") matches the failsafe canon exactly.

---

## 2. N06: story beats, guardians, finale (24 records)

Story-beat lines play as **dialogue boxes at the top of the matching CONTENT06 story scene**, before the choices. A line plays only if its speaker is aboard and conscious; the narrator always plays. Many speakers are recruits, so a beat often plays in part or not at all. That is intended: absent crew never speak.

| N06 record | Game scene | Fit | Notes |
|---|---|---|---|
| beat_01 signal_lock (Lyra, Mara) | Drift arrival, "A Broadcast Without a Sender" | Strong | Mara is always aboard; Lyra only if recruited. |
| beat_02 relay_wreck (Ivo, narrator) | — | **Conflict** | Ivo: "someone tripped its core interlocks". Canon says no outside attacker; the failsafe acted. **Left out.** |
| beat_03 first_clue (Lyra) | Drift archive, "Kestrel: The Shutdown Order" | Strong | "The shutdown command came from inside the relay grid itself" matches the automatic isolation. |
| beat_04 faction_friction (Vesper, Amara) | Drift gate, "The Warden at the Crossing" | Fair | Factions reading the silence differently, at the blockade. |
| beat_05 deeper_echo (Kit) | Drift exit, "Beyond Kestrel" | Fair | The packet originates farther out. |
| beat_06 second_clue (Ivo) | — | **Conflict** | "Load routed away … to keep a deeper node alive". Canon: a corrupted clock, with the correction amplifying the error. **Left out.** |
| beat_07 hazard_belt (Sana, Dax) | Relay exit, "The Waiting Machine" | Fair | Transit through the service corridor. |
| beat_08 signal_truth (Lyra, Elias) | Relay archive, "The Last Human Shift" | Fair | "Triggered deliberately to isolate a runaway signal loop" matches the failsafe isolating a cascading fault; "signal loop" is looser wording for the timing feedback. |
| beat_09 convergence (Mara) | Beyond arrival, "The Signal Has a Name" | Strong | |
| beat_10 guardian_threshold (Nia) | Beyond gate, "The Last Gate" | Strong | |
| beat_11 source_reached (narrator) | Finale, "The Last Decision", before its text | Strong | |
| finale_choice_speech (narrator, Lyra, Ivo, Amara, narrator) | Finale, before the choices | Strong | "What we release or hold back" frames Restore and Isolate. |
| guardian_01 greet / threaten / defeat | Drift gate: scene opens / "Fight" chosen / guardian destroyed | Fair | Speaker shown as **The Warden at the Crossing**, not "guardian unit". |
| guardian_02 greet / threaten / defeat | Relay gate (the Quarantine Eye) | Strong | "Containment line" fits the quarantine guardian. |
| guardian_03 greet / threaten / defeat | Beyond gate (the Last Gate) | Strong | "Final threshold before the signal source". |
| finale_action_broadcast (Kit) | Restore's preview, as Kit's comment | Fair | Open record and settlements hearing it directly. |
| finale_action_seal (Ivo) | Isolate's preview, as Ivo's comment | Fair | "Locks the loop down … archive closed". |
| finale_action_handover (Vesper) | — | No match | There is no hand-over choice in the game. **Not used.** Destroy has no N06 line. |

That uses 21 of 24 records: 2 are left out for canon and 1 has no matching choice. The Relay arrival, the Beyond archive and the Relay gate's greeting before the guardian lines get no new beat. Nothing in CONTENT06 changes.

---

## 3. N07: endings, defeats, crew debrief (56 records)

### 3a. Ending epilogues (5)

Each epilogue is shown on the debrief **after** the CONTENT06 variant text, as "Afterwards".

| N07 ending | CONTENT06 variant | Fit | Why |
|---|---|---|---|
| `ending_dawn` | isolate_cooperative, "Many Small Lights" | Strong | Old relays stay quiet; small crews and outposts link up by trust, carried by the crew. |
| `ending_containment` | isolate_solitary, "The Long Silence" | Strong | The source is held behind cold hardware and the record stays sealed; the crew turns home. |
| `ending_stewardship` | restore_supervised, "The First Reply" | Fair | The source passes into faction stewardship, which matches the Authority supervising reconnections. |
| `ending_fracture` | destroy, "The Last Transmission" | Fair | The controller is gone and the relays stay disconnected; N07 adds competing claims and divided lanes as the aftermath. |
| `ending_truth` | restore_verified, "A Signal for Everyone" | **Conflict** (needs your call) | The public record is carried by civilians, which fits. But N07 says "long-range relays stay dark", and this variant reopens tested links. |

For `ending_truth`:
- **Option A:** use it anyway; the line can read as the relays staying dark *for now*.
- **Option B:** give restore_verified no epilogue.

Recommendation: **B**. It contradicts the variant's own text.

### 3b. Defeat screens (3)

| N07 | Game defeat cause | Fit |
|---|---|---|
| defeat_hull | Hull destroyed | Strong |
| defeat_crew | No conscious crew | Strong |
| defeat_stranded | Stranded without fuel | Strong |

Each is shown at the top of the defeat debrief, before the factual summary. These also work in the Drift slice.

### 3c. Crew debrief lines (48: 4 per crew)

- **When:** shown on the **victory** debrief only, as a quote from each surviving, conscious crew member, under their fate line and CONTENT02's closing line. That follows CONTENT02 rule 8: closing flavour only after a success, and it never overrides the facts.
- **Which line:** one of the four, picked from the run seed, so it is stable on reload.
- **Lines that claim nobody was lost.** These 10 are **only eligible when no crew member died**:
  - dax_01, dax_02
  - kit_04
  - lyra_04
  - amara_03, amara_04
  - rafi_04
  - sana_04
  - elias_04
  - nia_01

  Every crew member keeps at least two lines without that claim.

---

## What implementing this would touch

- The original JSON for N05, N06 and N07 goes, unchanged, into `content/dead-signal/narrative01/`, with an adapter that holds the mapping tables above. A unit test checks that every record is either mapped or listed as left out, with a reason.
- Engine changes are text only:
  - a dock hail on campaign dock arrival;
  - ambient radio on quiet nodes;
  - scene-intro lines on CONTENT06 story scenes;
  - guardian lines on gate events;
  - epilogue, defeat and crew-debrief text.
- The save gains a record of which once-per-run lines have played (schema 13).
- The same speaker rules as the crew voice lines apply. Speech stays optional, there are no timed waits, and lines from non-crew speakers are labelled as radio.
- About one stage of work, with unit and switch-only E2E tests, merged when green.

## Decisions needed

1. **Faction names not in the game** (§1d): A (keep as local names) or B (leave out 10 records)? Recommended: A.
2. **`ending_truth`** (§3a): A (use it) or B (no epilogue for restore_verified)? Recommended: B.
3. **Canon conflicts** (§2): leave out N06 beat_02 and beat_06? Recommended: yes. They contradict "no outside attacker" and the timing-fault cause.

Everything else above would go in as described unless you want changes.
