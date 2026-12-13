# Dead Signal — Story Graph (SG01–SG02)

The graph is an authoring and deterministic simulation foundation, not yet connected to the live campaign. Existing saves, encounters, crew stories and endings are untouched.

## Authoring model

Version 1 packs contain a graph ID, entry node, declared fact IDs and nodes. A node contains an act (1–8), episode ID, title, spoken/readable text and choices, or a terminal ending ID. Choices carry a label, consequence preview, result text, optional all/any/none fact guards, set/clear effects and destination node. Facts are opaque IDs with stable meanings documented by the pack. They may express knowledge, commitments or world state. Distinguish knowledge from truth in authored IDs. No arbitrary executable expressions, timers, network calls or live LLM.

A choice transition is pure: it returns a new state, never mutates the caller. A fact persists between episodes and can condition an edge much later. A recurring character is initially represented by authored facts; full character persistence is a later stage. Returning to a node is permitted; revisits must have a route to an ending.

## Audit contract

Validate unique IDs, declared facts, metadata, choice text, terminal structure and destination references. Explore reachable combinations of node and facts from an empty initial fact set. Report unreachable nodes, unreachable choices, and every reachable state with no route to an ending. Cycles are permitted if there is an exit. The bounded state search reports incomplete explicitly; never treat a truncated audit as green. Reachability does not guarantee a player cannot voluntarily loop forever, nor does it prove pacing, accessibility or narrative quality.

## Integration boundaries

SG03 will establish a versioned saved narrative state and migration; SG04 will add deferred effects and transition dispatch; SG05 editor; SG06 story director; SG07 narrative bible. The current graph sample is a small proof of concept, not the final prose or replacement campaign. Integrate through existing safe stop, encounter and reader/speech mechanisms. No timed decisions, no compulsory mouse/drag interaction in gameplay, no scroll-only content. The editor is a developer tool and not a player requirement.

## Mythology sample

Prometheus (forbidden energy), Ra (artificial sun) and Pandora (sealed knowledge) form a reconvergent arc. A favour or institutional alliance enables different resolutions later. The source revelation leads to the three existing thematic ending families, with alternatives depending on discovered evidence. This sample is deliberately small so exhaustive validation is practical.

## Required simulation integration (SG03–SG06)

The graph is not a separate narrative minigame. The authoritative expedition state and accepted gameplay actions must feed the narrative director.

- SG03: define typed, versioned narrative events and a read-only projection of crew identity, survival, skills, morale, relationships, equipment, upgrades, cargo, resources, faction standing, combat outcomes and exploration. Persist significant historical decisions separately from current capabilities; migrate old saves without inventing historical choices.
- SG04: dispatch events only after successful committed game actions (never previews, rejected choices, rendering or replay). Record stable event IDs; deduplicate after reload. Track recruitment, dismissal/loss, training, upgrades purchased/installed, trades completed, cargo transfers, combat victories/defeats/retreats and other outcomes where the engine actually supports them. Do not infer mercy, betrayal or intent from an ambiguous combat result.
- SG04: add typed predicates for present capabilities, historical events, knowledge and world state, plus delayed consequences keyed to meaningful triggers or expedition progress. Re-evaluate present capabilities when a choice is committed. Use bounded deterministic rules and existing effect adapters; no arbitrary script execution.
- SG06: use these predicates to schedule episodes and alternative resolutions. Ensure a mandatory story can progress without a specific recruit, upgrade, trade or victory. Missing specialists may close particular routes but must not softlock the campaign. Major consequences should be visible in the journal and spoken when relevant, without narrating every routine transaction.
- SG13: test counterfactual expeditions with different crew, upgrades, trade histories and battle outcomes, including save/reload and crew loss. Validate both narrative reachability and gameplay feasibility; the SG02 finite fact audit alone does not prove the latter.

Example: a scientist recruited earlier can interpret the Sealed Vault; a scanning upgrade may provide an alternative; a trade contact could supply an independent translation. An enemy ship previously defeated or allowed to escape may reappear only if the recorded outcome supports that. An installed upgrade can be lost or damaged, while the historical fact of purchasing it remains true. These are authoring requirements, not assertions that these exact mechanics are already implemented.
