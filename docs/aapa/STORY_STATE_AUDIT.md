# STORY05a — Persistent narrative state audit

## Scope and baseline

Reviewed the schema 16 save, director version 1, episode graph, committed action history,
dispatch, validation, and current AAPA screen readouts after STORY04g. This is a static
inventory plus regression coverage on existing routes, not a claim that every possible
combination was played. It does not change save format, gameplay, dialogue, rewards,
or the authored-choice denominator.

| Director fact classification | Count | Meaning |
| --- | ---: | --- |
| Gameplay dependency | 27 | Declared choice prerequisite or hand-written gameplay reader |
| Presentation only | 25 | Runtime readout, no identified gameplay dependency |
| Record only | 34 | Stored flag without an identified later runtime reader |
| Total | 86 | All have an identified producer |

21 facts feed declared choice prerequisites, 10 have hand-written engine readers (overlap
is possible); 31 evidence/provenance/custody flags have journal source entries. Record-only
does not mean an authored choice is missing: the separate pick, event, resolution, or
resource effect can still be read. Validation alone is not a consequence.

The exact IDs, choice/arrival/battle producers, all/any guards, reviewed engine,
validation and presentation readers are in [story-state-baseline.json](story-state-baseline.json).
An exported detached registry enumerates declarative producers and prerequisites from
the current adapters. Manual reader classifications include hand-written logic; changing
a reader requires reviewing the baseline, and the regression does not automatically
detect every arbitrary code-level reader. New fact IDs or declarative guards require
an intentional baseline update.

## Persistent data and existing consumers

| State | Current role and limits |
| --- | --- |
| Director cursor, completed episodes, suspended resume | Scene progression, optional episodes, route validation; not a complete event chronology |
| Director facts and picks | Acquired evidence, decisions and state guards; ordered picks, no universal timestamp per fact |
| Passenger status | Actual seven-person custody and transfer; departure alone is not delivery |
| Pending travel | Authorised leg and history watermark; arrival only after real travel and a safe stop |
| Pending battle and battle report | Encounter/history binding, outcome, recorded hull and casualties; old saves may lack damage baseline |
| Resolution and console test | Committed test and ending, frozen oversight/aid; not recomputed from later facts |
| History | Committed events, sequence, post-action turn and location; not a complete combat-hit or fact-acquisition ledger |
| Dispatch | Pending/ready/consumed opportunities and history cursor; no live AAPA opportunity adapter consumes ready events yet |
| Ship, inventory, equipment, crew, stats | Current capabilities, costs, injury/loss, recruitment, repair, route; not a history substitute |
| Faction standing, clues, legacy flags/stories/trust | Generic expedition predicates and legacy story state; no durable per-NPC AAPA relationship model |
| Log, voice, narrative, joinedAt | Existing records, narration tracking, and crew tenure |
| Run metadata/reward bookkeeping | Seed/RNG, run identity, phase, encounter, claimed rewards, recruitment ledger and terminal state |

The test's exhaustive typed field inventory enumerates GameState, all director fields
and nested records, episode cursor, history and dispatch, and stats. This is not an
exhaustive recursive inventory of every legacy ship/crew field.

## Gaps and next stages

- **05b Earlier decisions:** select meaningful record-only decisions for authentic later dialogue and conditional choices;
  distinguish chosen intent from verified outcome. For example, diagnostics-only services,
  declined services and an installed scanner currently do not all drive later story reactions.
- **05c Recurring characters:** read committed meetings and actions, do not invent past contact.
  Introduce durable NPC relationships only with appropriate schema and test coverage.
- **05d Faction relationships:** distinguish authored groups from legacy faction counters;
  tie shifts to committed decisions and explicit evidence.
- **05e Ship history:** consume actual damage, repairs, upgrades, losses and trade records,
  not present-day status as proof of past action.
- **05f Persistent consequences:** consume eligible opportunities deliberately; ready
  dispatch records do not themselves create narrative scenes. Prevent replay or duplicate reward.
- **05g Save compatibility:** verify migration and stricter cross-record integrity where
  appropriate. Existing validation checks shapes and some consistency, but a known fact
  is not universally tied to a producer pick; battle-report binding is checked at readout
  and pending-travel validation is partial. Older migrations must not fabricate history.

The eight unsupported adapters documented in the coverage audit remain excluded.
No flag is made actionable merely to improve the count.

## Regression and CI

`tests/storyStateInventory.test.ts`: exact fact/producer/guard baseline; every fact has
a producer; choice IDs are implemented; evidence entries stay complete; detached inventory;
root-field coverage; rejection purity; monotonic fact, pick and history retention through
the five seeded ending routes with save round trips; explicit confirmed passenger arrival and
patrol withdrawal checks using existing reducer fixtures. The previous story and E2E tests
remain enabled. The five routes are representative, not exhaustive fact reachability.

Full CI emits `story-state-report.json` as `aapa-story-state-inventory`, alongside the
existing narrative coverage report. No changes to layout/cinematic targeted runs. Read both
artifacts when reviewing subsequent STORY05 changes. Physical switch/audio tests remain
separate from software CI.


## STORY05b update

Eight previously record-only flags now inform later mission transmissions: shelter without
questioning, the two broker service decisions, purchase/installation, registry privacy,
and the two crossing hearing decisions. They require the matching fact, committed pick,
and recorded choice event; missing records do not create a reaction. Later scenes use
neutral readouts instead of asserting a character is present or knows about a prior event.
Existing choice availability, consent, rewards, costs and ending logic remain unchanged.
A historical scanner installation is not proof of current capability.

The updated baseline is 86 facts: 27 gameplay dependencies, 33 presentation-only,
26 record-only. No new facts or declared guards. The inventory test checks that the
eight rule IDs match their classified readers. The previous count above is the original
STORY05a baseline, not the current count.


## STORY05c update

Six recurring characters (Jo, Ren, LANTERN, Voss, Rima and Bell) now recall earlier
committed encounters in later transmissions. Ten alternatives use ordered picks and matching
ordered history events, plus existing facts where applicable. Voss and Rima are framed as
acknowledgements after their already committed review/carrier agreements, not invented
live presence. Missing records, competing memories, other sectors and wrong scenes are
suppressed. No new relationship score, permission, save field or choice gate is introduced.

Twelve existing flags are read by these rules; two formerly record-only flags (clinic and
broker encounter completion) gain a presentation reader. Current inventory: 27 gameplay
dependencies, 35 presentation-only, 24 record-only (86 total). Earlier counts are historical.
The gate compares the exact character-memory reader IDs with the reviewed baseline.


## STORY05d update

The new Faction relationships journal section projects eight authored groups from
existing persisted state. Current agreement states are separate from general contacts,
medical consent, trade, assistance and custody. A follow-up may supersede an agreement
only when its original committed choice and later matching history are verified and
ordered. Contradictory alternatives yield an explicitly unknown status. Confirmed
transfer and patrol outcome require the real travel/battle records. No inference from
legacy factionStanding, and no new score, save schema, choice gate, or reward.

The structured projection retains the source choice and sequence for future adapters.
Thirty-two existing facts feed the ledger, five formerly record-only flags gain a
presentation consumer. Current inventory: 27 gameplay, 40 presentation-only, 19
record-only (86 total). The separate legacy faction counters are unchanged.


## STORY05e update

Later mission transmissions now use a detached ship-history summary derived from existing
recorded engineering, installation, trade, recruitment and death events. The final
approach recalls earlier net damage, net gains, actual repair actions, paid repair
receipts and last recorded equipment change. The controller decision recalls recorded
crew losses; the personal report references recorded transactions and recruitment.
These are historical observations: no assumption of current readiness, fitted equipment,
balance, crew availability or a complete combat-hit ledger. Missing legacy records
remain missing; malformed or unknown records are not treated as history.

No new facts, save schema, choice restrictions or resource changes. The fact inventory
remains 27 gameplay dependencies, 40 presentation-only, 19 record-only (86 total).
Future consequence adapters can consume the detached ship-state summary.


## STORY05f update

The existing dispatch queue now has a live AAPA consumer. The Expedition follow-ups
journal section displays pending, ready and consumed opportunities for recorded
recruitment, trade, memorial and bound patrol debriefs. Trade/recruitment wait for the
existing next-jump rule; battle/loss follow-ups wait for a safe bridge. Acknowledging
a supported ready source is an explicit player action and changes only the saved
opportunity status. Reading or leaving the journal has no effect. Duplicate, premature,
unsafe, wrong-campaign and unsupported legacy sources are rejected. No new scenes,
automatic rewards, history fabrication, clock advance, RNG, or resource changes.
Earlier schema migration remains unchanged; consumed records persist and cannot replay.

The fact inventory remains 27 gameplay, 40 presentation-only, 19 record-only;
the new consumer operates on the existing dispatch and history records, not new flags.


## STORY05g update

Save validation now checks live AAPA director facts against their registered committed
producer picks, dated choices against those picks, passenger manifest and transfer
consistency, pending arrival watermark and travel evidence, bound patrol and report
history, console test and frozen controller commitments, and terminal victory state.
These checks reject contradictory persisted records rather than silently repairing or
inventing a choice. The existing last-known-good recovery remains available; failed
storage writes no longer report a successful import.

No schema bump or new gameplay facts. Earlier migrations retain their existing behavior:
legacy runs have no invented director, pre-history saves get an empty migrated journal,
pre-dispatch history is not replayed, and older optional damage/report fields and
undated picks remain readable. These checks cover live corridor saves, not dormant
legacy adapter fixtures; they do not attempt to reconstruct every past game action.
Fact inventory remains 27 gameplay, 40 presentation-only, 19 record-only (86 total).
