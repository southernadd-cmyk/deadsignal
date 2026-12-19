# STORY04 — Screen-level storytelling

Baseline: main at ed44af12be2474a6cd9bd701c672d41886a1dcb0, after STORY03e (116/124 authored choice mappings, all currently supported choices). Inspect the AAPA campaign separately from legacy modes. On normal AAPA bridge stops the mission computer is the primary screen; when a departure is pending, the ordinary bridge can appear. No extra resource rewards, timed reading, state transitions or speculative outcomes. Preserve both switch modes and existing controls.

| Stage | Current screen and evidence | Gap / scope |
|---|---|---|
| 04a | Mission computer and ordinary bridge: authored lines, committed responses, latest engine log and resource readouts | Provide a distinct current captain's log from both, reflecting current mission, actual location, pending vs unapproved travel, suspended mission, latest recorded event, ship and crew. AAPA only; free paginated reading and replay. |
| 04b | Navigation: real routes and costs, hazards, map and committed arrival transmissions | Contextual journey history and actual unlocked/authorised destination, not merely route previews. |
| 04c | Ship systems: power, integrity, hazards, equipment, repair actions | Narrative engineering report based on actual damage, repair and installation history. |
| 04d | Supply dock: generic campaign dock catalogue, prices, repair and trade; separate authored broker purchases | Merchant/location context and real trade receipts; no inference of technical-data obligation from ordinary commerce. |
| 04e | Crew: traits, bios, assignment, treatment/rest; legacy talk separate | Available AAPA crew reactions, actual status and speaker checks. |
| 04f | Combat: actual first-round handoff and bound aftermath, tactical orders | Current tactical narrative beyond handoff, only actual combat state and committed actions. |
| 04g | Journal: choice labels and reverse engine log | Ordered persistent expedition narrative, actual outcomes, evidence and provenance, accessible pages. |

04a adds `aapaCaptainLog` as a read-only formatter and a dedicated one-entry screen under the mission's Ship and crew group and the ordinary AAPA bridge. No raw script notes or invented dialogue. The bridge announces the current location while preserving its latest transmission, and the full log is available on demand. No change to authored choice coverage denominator, save schema, travel costs, NPC availability or legacy screens. Existing mission paging position is retained when returning from the log. The reading station supports narration of the captain's log. Future 04b–g remain separate reviewable packages.
