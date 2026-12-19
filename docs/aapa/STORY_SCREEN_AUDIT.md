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

## 04b — Navigation and travel history

Navigation now includes a short spoken course status distinguishing an authorised but unmade jump, a real physical arrival awaiting a safe stop, an optional encounter hold, a course that can be authorised, and a future route not yet authorised. Authorisation is not a promise that the ship passes fuel, damage or other normal checks. Existing route map, prices, unlocks and confirmations are unchanged. Travel history is a free one-entry-at-a-time screen available from Navigation and the Captain’s log (even before departure is authorised). Only AAPA travel history events become recorded arrivals in sequence, including actual retreat jumps and dock interruptions. Location annotations use only the visited location's authored sensor description; no fabricated rescue, combat, faction or evidence outcome. Migrated histories explicitly acknowledge unavailable records. No new save fields, effects, or authored choice mappings.

## 04c — Engineering report

The Ship screen now announces an AAPA engineering summary and opens a free paginated report. Current hull, reactor, parts, damaged/unpowered systems, active hazards and fitted hardware are distinguished from recorded historical changes. AAPA successful reducer transitions append validated engineering events to the existing ordered history for net hull/integrity changes and hazard appearance/clearance; an explicit system repair also records actual parts spent. Existing installation events supply historical installation/removal context. Net changes are not a replay of every intermediate combat hit; cumulative hull damage is shown separately. Older saves lacking these events remain readable and no past events are reconstructed. New engineering event kinds are accepted by the updated validator; older game builds may not understand them on rollback. No gameplay, costs, repair rules, opportunity rules or source mapping changes. Legacy screens and histories remain unchanged.

## 04d — Trading and merchant context

AAPA docks identify their actual berth and distinguish local services from authored broker and registry decisions. Trade history is a freely readable, spoken, one-entry-at-a-time ledger from dock services or the Captain’s log. Current balance and stores are separate from historical receipts. Ordinary supply, part, hull, recruitment and hardware transactions use committed inventory deltas, not current prices. The existing fixed-term authored receipts identify Ren’s scanner, ordinary purchase, separate first-refusal agreement and written release, and Rima’s settlement purchase. Unknown or unavailable historical records are acknowledged, not reconstructed. No commerce implies an extra agreement, no assertion of broker presence at a generic dock, and no gameplay, save schema or source mapping changes.

The generic equipment catalogue currently has no AAPA sector stock assignments. Existing hardware receipts are supported, but this stage does not add stock or rebalance the economy.
