# AAPA06 — Existing content migration audit

Baseline: main after PR76. Source basis: the six content packs, engine and content adapters inspected, N01 opening, story graph prototype and the four AAPA dossiers. This is a structural inventory and targeted semantic audit, not individual clearance of every scene. The machine-readable register lists 267 entries, 94 flagged by legacy terminology. Unflagged does not mean canon-compatible.

## High-priority conflicts and decisions
1. N01 opening and tutorial explicitly date the old relay collapse to 2187. Current researched chronology does not establish that event. Propose a post-2046 expedition, exact year pending continuity review; do not claim the old collapse is Lethe or an established global AAPA event.
2. CONTENT06 establishes LANTERN as an autonomous failsafe, a corrupted timing reference as cause, and evacuation as consequence. This is original game lore, not an SCP fact. Replace the campaign premise with a new bounded anomalous incident; preserve the underlying route, safety and ending mechanics where appropriate.
3. CONTENT03 describes six original organisations: Relay Authority, Free Haulers, Choir of Silence, Independent Survey Corps, Dockworkers Mutual, Quiet Archive. Do not silently equate them with EAD, MC&D, or Church of the Second Hytoth. Use canon organisations with source-grounded motives and original local groups only where explicitly identified as inventions. Standing IDs must not change meaning mid-save.
4. Wreck of the Kestrel (authored encounter) and Kestrel relay (campaign) must be distinguished from canon Kessler-002. No implied identity or fate.
5. The Wayfarer is an original salvage ship. Candidate: contracted EAD expedition ship retaining salvage role. Do not assert it is an existing canon vessel.
6. Existing crew are original characters, not canon cast. Preserve their mechanics, introduce researched canon characters through records, contacts or chronology-cleared appearances; do not replace a person's identity in an existing save.

## Migration matrix
| Area | Evidence | Action |
|---|---|---|
| CONTENT01 | 100 encounters; packEncounters adapter | Review each scene for world context, faction, technology, clue and follow-up links; retain compatible survival dilemmas |
| CONTENT02 | 12 crew, 12 quests, 24 pair events, 1 recruitment encounter | Rewrite biographies tied to old collapse; preserve relationship mechanics; create separate canon cast records |
| CONTENT03 | 6 organisations, 18 encounters, 5 historical entries, 15 relations | Rewrite historical and political context; preserve trade and consent dilemmas |
| CONTENT04 | 60 items | Keep ordinary hardware, distinguish generic scanners from Kant counters and generic computers from AIC; add canon-inspired equipment only with defined capabilities and source |
| CONTENT05 | 20 enemies | Preserve combat patterns, intents and balance; review affiliation and motivation; no automatic designation of all alien species as hostile |
| CONTENT06 | 3 sectors, 11 encounters, finale with 5 variants | Rewrite story spine, clues, locations and ending prose; maintain guaranteed safe route, seeded selection and optional combat |
| N01–N07 | narrativeCrew.ts and narrative.ts adapters | Review each record, opening, tutorial, radio glossary, hails, guardians, debrief, captions and speech; N01 date conflict confirmed |
| authored slice | encounters.ts, sectors.ts | Review separately, including Cinder Station, Kappa-7 and Kestrel; tutorial and short runs cannot contradict new campaign |
| graph prototype | story-graph.prototype.json | Keep as test fixture only; no canon authority |

## Crew review targets
Mara Venn: reroute and convoy loss; Ivo Chen: relay maintenance and labour; Nia Okafor: refusal to fire on surrendering transport; Elias Rook: interrupted medical deliveries; Sana Mori: Free Haulers affiliation; Tomas Vale: lunar mine; Vesper Sato: disappearing agreements; Rafi Dalen: relay tender evacuation; Amara Sol: surrender of research ship; Dax Mercer: evacuation protection; Lyra Keene: relay collapse research; Kit Arden: emergency frequencies. All can be adapted as original people, but none is verified canon cast. Preserve identities and pronouns; source-check any added canon connections.

## Gameplay implementation contract
Schema version 13 currently stores expedition state; save.ts migrates copies and validates. Introduce explicit setting/content version, preserve old campaign semantics or offer a new expedition; no silent conversion of faction reputation, crew identities or narrative history. Existing crew IDs, item IDs, story IDs and encounter IDs are referenced by adapters, tests and saves. New pack IDs should be namespaced; no destructive global string replacement.

Accepted actions in game.ts and encounter effects provide integration points: BUY, SELL, BUY_ITEM, SELL_ITEM, INSTALL_ITEM, REMOVE_ITEM, EQUIP_GEAR, LEVEL_UP, ASSIGN, CHOOSE, STORY_CHOOSE, JUMP and COMMIT. Recruitment and deaths can also occur inside effects and combat; derive committed outcomes from before/after state or explicit domain events, not action names alone. QUEUE/UNDO are planning, not completed battle outcomes. Preserve objective action history separately from character memories, current capabilities and evidence confidence.

Existing wideband_scanner, signal_decoder, lab_analyser, diplomat_badge, nav_chart and medical equipment offer narrative predicates without needing new hardware immediately. Do not equate their current effect definitions with anomalous canon technologies. Distinguish installation from ownership and availability from historical purchase. Every mandatory arc requires a fallback route independent of named crew, equipment or combat victory.

## Proposed next deliverable: AAPA07
Write the original overarching narrative and act structure with a declared campaign date proposal, expedition mandate, bounded signal incident, competing interpretations, three resolution families, canon cameo policy and dependencies. Link to Lethe, Autonomy and Heavenwards dossiers without claiming their unfinished mysteries are resolved. Then write full episode scenes, choices and consequences rather than more outlines. Verify article passages and attribution before shipping adapted content.

## Remaining audit gates
Register is not a scene-by-scene review. N02–N07 records, authored slice details, hard-coded UI labels, visual assets, audio, documentation, full source article chronology and licensing still need individual clearance. No runtime files changed. Source-derived lore is CC BY-SA 3.0; repository licensing decision remains outstanding.
