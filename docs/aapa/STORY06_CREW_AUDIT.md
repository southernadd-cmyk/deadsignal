# STORY06a — Crew narrative and personality audit

Baseline: main at 280e9a992cc83910d5c27d36102f8c5bc3283660, after STORY05h. Scope: roster, personality references, conversations, optional stories, status reactions and character conclusions across the existing legacy modes and AAPA preview. Source inspection and regression design, not a fresh campaign playthrough.

## Existing character inventory

All 12 CONTENT02 characters have a distinct biography, underlying motivation, flaw, authored voice direction, eight status/join dialogue entries, one two-scene personal quest and three debrief variants. The source is `content/dead-signal/crew.content02.json`; descriptions below are design summaries, not new game dialogue.

| Character | Distinctive motivation / tension | Voice direction | Normal AAPA availability |
|---|---|---|---|
| Mara Venn — pilot | Bring people home; checks routes compulsively after losing a convoy | Measured, precise bearings, dry humour | Starting crew |
| Ivo Chen — engineer | Make equipment dependable; neglects his own exhaustion | Technical, terse, dry | Starting crew |
| Nia Okafor — gunner | Protect the crew without escalating harm; distrusts vague orders | Direct, economical | Starting crew |
| Elias Rook — medic | Repair harm done by unwanted treatment; carries guilt | Gentle, observational, firm | Legacy recruit only |
| Sana Mori — navigator | Share charts of unexplored routes; curiosity outruns caution | Quick, excited, nautical imagery | Supply-dock recruit |
| Tomas Vale — salvage engineer | Escape debt and opaque employers; hoards components | Earthy, hands-on, suspicious of official claims | Legacy recruit only |
| Vesper Sato — diplomat | Protect smaller parties through agreements; can overvalue compromise | Formal, precise, no contractions | Legacy recruit only |
| Rafi Dalen — systems operator | Earn responsibility honestly; conceals uncertainty | Thoughtful, questioning | Legacy recruit only |
| Amara Sol — former captain | Distinguish command from ownership; advice can sound like orders | Calm, formal, no contractions | Legacy recruit only |
| Dax Mercer — security | Bring people back alive; struggles to accept help | Blunt, quietly warm | Legacy recruit only |
| Lyra Keene — scientist | Publish evidence without overclaiming; curiosity can erode caution | Analytical, qualified | Legacy recruit only |
| Kit Arden — communications | Keep ordinary voices heard; feels each unanswered call | Warm, vivid, plain language | Legacy recruit only |

Availability: AAPA starts Mara, Ivo and Nia. `dockRecruit` supplies Sana when the legacy campaign state is absent. The other eight have authored AAPA check-in fallbacks, but the ordinary AAPA route does not expose their CONTENT01 recruit encounters or Rafi's legacy campaign dock hire. Do not count those fallback branches as reachable AAPA characters.

## Runtime coverage and gaps

| Layer | Existing evidence | STORY06 gap |
|---|---|---|
| Personal identity | `crewPack.ts` loads biography, motivation and flaw; `crew.ts` / crew cards expose biography, mechanical trait and status | Source voiceDirection is not retained by the typed adapter; motivation and flaw are not persistent character developments. Review AAPA-compatible characterization before adding prose. |
| Individual conversations | N02: 69 records / 81 beats; 12 introductions, 36 personal/vulnerability/hope talks, 12 milestones, 9 recruit meetings. `nextTalk`, `talkProblem` and persisted keys gate conscious members and once per sector | AAPA opening bypasses legacy introductions; talk guard is not mode-specific and AAPA has only one sector, so ordinary talks are limited to one per member across that expedition. Some legacy talk lines assume Authority/Lattice history; editorially separate compatible facts from mode-specific history. |
| Ambient pair dialogue | N04: 12 named conversations, 48 beats. `narrate` gates actual pairs and once-per-sector/replay keys and suppresses duplication with available pair stories | Automatic N04 trigger needs legacy campaign encounters; AAPA does not exercise it. Contextual AAPA conversations should be explicitly safe, voluntary and speaker-valid. |
| Operational reactions | CONTENT02 84 non-recruit status lines + N03 144 + N08 33 = 261 situational lines. Reducer selects a maximum of one line after committed actions, with conscious speaker, priority and repeat guards. | Generic operational triggers do not express opinions about specific AAPA choices. |
| AAPA check-ins | STORY04e: all 12 have a branch, with context for Mara (passenger/rescue), Ivo (hazards and evidence), Nia (battle and neutral passage), Sana (travel). Other eight have largely fixed fallback advice. Fatigue and injury override with the same generic responses. | More recognisable individual diction and contextual interaction; do not invent memories, agreement or delivery. |
| Personal quests | CONTENT02: 12 quests, 24 scenes; each quest maps to a crew member, with authored results and milestone. STORY05h guards prose. | New quest availability requires legacy campaign state, sector 2/3, level, morale and tenure. Ordinary AAPA play cannot start them. Do not remove the campaign guard without designing AAPA prerequisites and resolving legacy-specific history. |
| Relationships | 24 relationship scenes / 12 arcs; trust -2..2 with mechanical hooks and persisted status. Pair stories do not require legacy campaign state, but do require both members conscious, safe stop, tenure and prerequisite timing. | AAPA normal roster can support only three existing pairs (Ivo/Mara, Mara/Nia, Mara/Sana; six scenes including follow-ups), and their actual reachability depends on tenure and stop conditions. No all-pair AAPA coverage claim. |
| Earlier choice memory | STORY05b/c/d: guarded earlier decision lines and memories of Jo, Ren, LANTERN, Voss, Rima and Bell; eight faction projections | NPC or faction memory is not playable crew opinion; use committed choices/history for new crew reactions. |
| Conclusions | CONTENT02 three fate variants per person; N07 debrief quotes guard victory, conscious speaker and no-loss claims. AAPA debrief uses its own five endings then shared crew fates. | Legacy quest-incomplete and debrief flavour can appear in AAPA despite quests not being available; need AAPA-specific, actual-fact conclusions, including distinction between dead, incapacitated, surviving and unrecruited. |

## Implementation sequence

- **06b — Personalities and voice:** expose and use authored voice guidance; establish a compact mode-aware style and biography matrix; address legacy-era assumptions and distinguish fatigue/injury responses. No gameplay or biography retcon without editorial evidence.
- **06c — Contextual conversations:** safe-stop, switch-accessible, freely paged dialogues for actual conscious AAPA crew; repeat/once-only policy based on true committed events, no automatic resource consumption.
- **06d — Differing opinions:** contrast perspectives on rescue, scanner terms, patrol, evidence and controller decisions, explicitly preserving captain control. Opinions are not outcomes; no absent/dead speakers or fabricated eyewitnesses.
- **06e — Personal missions:** design real AAPA prerequisites, participants, consequences and return handling. Decide which existing CONTENT02 quests can be adapted versus kept legacy-only; review recruitment separately rather than silently unlocking all eight currently absent characters.
- **06f — Reactions:** connect crew responses to committed major-event records, not unmade choices; guard repeated announcements and respect the user's speech setting.
- **06g — Conclusions:** character-specific epilogues based on actual outcome, presence, quest state and witnessed events. No historical reconstruction for migrated missing records.

## Regression and acceptance

New `tests/storyCrewPersonalityAudit.test.ts` protects character IDs, names, biography, motivation/flaw and nonempty source voice direction, all three talks plus introduction/milestone and labelled recruit meeting per person where applicable, real quest/pair references, conversation speaker attribution, situational voice inventory, and all 12 check-in guards with synthetic roster fixtures. It does not claim those fixtures are game-reachable or test the quality of prose.

Keep existing crew-roster, narrative-crew, voice, stories, storyCrewBriefing, storyCharacterMemory and their browser suites. Every subsequent stage should test real public-reducer state and save/reload where state changes, visible and spoken dialogue, choice gating and no clipping at enlarged text, both switch modes, absence/down/dead exclusions, rejection/preview purity and meaningful repeat controls. No schema, runtime behaviour or CI discovery changes in 06a.

Human editorial review, actual speaker output, physical switches and an exhaustive all-seed playthrough remain separate release checks. CI must pass before merge.
