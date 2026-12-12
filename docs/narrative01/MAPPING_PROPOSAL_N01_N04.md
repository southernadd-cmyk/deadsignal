# narrative01 N01–N04: proposed mapping onto the game

**Status: proposal for approval. Nothing here is implemented.** N05–N08 are already in the game (DS08-3, DS08-4). These four files arrived on 2026-12-12 as `gemini-code-*.json`. They will be stored unchanged as `content/dead-signal/narrative01/N01.json` to `N04.json`. They are valid UTF-8 with no damaged characters.

The same rules as for N05–N07 apply:
- The text is unchanged. This document decides only where and when each record plays.
- No record changes a rule, a cost or a control.
- Every line is text, shown on screen and kept in the log. It is spoken only if speech is on.
- Crew lines need the speaker aboard and conscious.
- Nothing waits on a timer. Every scene can be skipped with the normal switch controls.

**Canon check:** every N02 biography matches CONTENT02 (the convoy reroute, the IOU cooling contract, the refusal to fire, and the rest). The N01 departure scene matches the starting ship exactly:
- weapons and engines on priority power;
- life support fed;
- pulse laser armed;
- shields up.

No record contradicts the game's canon. There is one small difference, rated Fair: Mara says she "took the lead" on the night of the reroute, where CONTENT02 says she "obeyed a reroute order". Both can be true, so it is kept.

Fit ratings: **Strong** means the meaning and the moment both match. **Fair** means a reasonable reading.

---

## 1. N01: opening (7 records)

| Record | Where it plays | Fit |
|---|---|---|
| `opening_cinematic` (narrator ×4, Ivo, Mara) | A new **Opening** screen, shown once when a new expedition (campaign or short run) starts, before the first scene. It has two actions, Continue (next beat) and Skip opening, and the reached beats stay in the journal. In the 3D shell (DS09-3) this becomes the handover's opening cinematic. | Strong |
| `opening_tutorial_short` | The first screen of the tutorial, replacing nothing: it is added before the controls practice. | Strong |
| `title_screen_hook` | The title screen, **under** the current tagline. | Fair: needs your call (decision 1) |
| `first_departure_bridge` (Mara, Ivo, Nia ×7 lines) | The first time the bridge is shown in a run, before the first jump. Shown as dialogue boxes, played once. | Strong |
| `opening_radio_alt` ×3 (dockmaster, civilian radio, automated beacon) | One is picked by the run seed and played as radio straight after the opening, labelled as radio, not crew. | Fair |

## 2. N02: crew voices (69 records)

| Trigger | Records | Where it plays | Fit |
|---|---|---|---|
| `recruitment_meeting` | 9 (every recruitable crew member) | At the top of that crew member's recruitment encounter, before the hire choice. The recruit is not aboard yet, so the line is labelled with their name, without a portrait or crew badge. | Strong |
| `crew_introduction` | 12 | Spoken when that crew member joins: after CONTENT02's `joined` line for recruits, and in the opening for Mara, Ivo and Nia. | Strong |
| `personal_speech`, `crew_vulnerability`, `crew_hope` | 12 each | A new **Talk to [name]** action on each crew card, available only at a safe stop (on the bridge, no combat, no hazards). It plays that crew member's next unheard talk: personal first, then vulnerability, then hope. Each crew member gets at most one talk per sector. Talks are optional, cost nothing and are kept in the journal. | Fair |
| `personal_milestone` | 12 | Shown on the result screen when that crew member's CONTENT02 quest completes. The guards name the game's own quest ids (`quest_mara` and the rest). | Strong |

## 3. N03: status lines (144 records: 2 per crew per trigger)

These join the existing crew voice lines (DS08-3) and follow the same rules: one line per action at most, chosen by priority, rotating speakers, and the same "Announce crew voice lines" setting.

| N03 trigger | Game event | Notes |
|---|---|---|
| `low_fuel` | Fuel drops to 2 or less (on the change, not every jump) | New trigger |
| `low_supplies` | Supplies drop below two jumps of crew upkeep (on the change) | New trigger |
| `hull_breach` | A breach hazard starts | New trigger; the game has breach hazards |
| `crew_injured` | A crew member loses health but stays conscious | CONTENT02's `allyIncapacitated` already covers going down, so this covers the lesser case |
| `sector_change` | Entering the next campaign sector | New trigger |
| `victory` | Combat victory | Shares one pool with CONTENT02's `combatVictory` lines. The game rotates through both, so neither crowds out the other. |

Priority puts danger first (breach, injury), then resources, then victory and sector change, under the existing danger lines.

## 4. N04: crew conversations (12 records)

These are short exchanges with no choices.

- **When:** after you resolve a quiet or event node, if both participants are aboard and conscious.
- **How often:** once per run each, at most one per sector, picked in file order among those eligible.
- **How shown:** as dialogue boxes on the result screen, and kept in the journal.

Six of the twelve pairs also have a CONTENT02 relationship event, which has choices: Mara and Ivo, Nia and Dax, Mara and Sana, Ivo and Tomas, Elias and Dax, and Lyra and Kit. The two don't conflict, because the conversation is chatter and the CONTENT02 event is the story. Proposal: a pair's conversation never plays at the same stop as its relationship event.

---

## What implementing this would touch

- A content adapter extending `src/content/narrative.ts`, with the same accounting test: every record placed or left out with a reason. On this proposal nothing is left out; all 232 records are used.
- **New pieces:** the Opening screen, a title hook line, the departure dialogue, recruit lines, Talk actions on crew cards, milestone lines, 6 voice triggers and conversation chatter.
- **Save schema 14:** records which talks, conversations and opening lines have played.
- **Tests:** unit tests, plus a switch-only end-to-end test that goes through the Opening (Continue and Skip) and one Talk.

This would be one stage, after the DS09-2 audio stage and before the 3D shell. The Opening screen is built so that DS09-3 can turn it into the 3D cinematic.

## Decisions needed

1. **Title hook:** show it under the current tagline ("The universe went quiet. Your ship didn't."), or **replace** the tagline with it? Recommended: show both, with the hook under the tagline.
2. **Talk actions** (personal, vulnerability, hope): use the crew-card Talk action at safe stops, as proposed, or play the talks automatically at safe stops? Recommended: the Talk action. It keeps them optional and adds no reading the player didn't ask for.
3. **Opening for the short run:** play the full N01 opening before the one-sector Drift run too, or only for the campaign? Recommended: both, because it sets up the signal either way.
