# CONTENT06 — Campaign, mystery and endings

**SPOILERS — developer material.** Extract into repository root. No existing engine or asset files are replaced. This is an additive proposed content contract for the full campaign (DS07–DS08), not a patch to the current slice. Do not replace the existing slice rules or break old saves. The main JSON is `content/dead-signal/campaign.content06.json`. `build_campaign.py` is the editable source; run it with Python 3 to regenerate JSON. `validate_campaign.py` validates data and writes fixtures/report; optionally pass `--previous-packs /path/to/zips` for cross-pack checks. No dependencies outside Python standard library.

## Canon and pacing

2187: a corrupted clock reference propagates through automated timing corrections, producing a cascade. LANTERN, a network safety controller, deliberately isolates the interstellar relays. Human operators evacuate, and no authorised restart acknowledgement arrives. The surviving signal is an isolated maintenance request, not a person in distress. The controller is neither a secret alien attacker nor a conscious villain. Local radios can still work. The final read-only terminal always reveals this explanation, even if the player has no clues. Optional evidence unlocks actions and changes the political outcome, but never withholds the basic resolution. Do not expose this full explanation in the launch tutorial.

- The Drift: establish the deliberate shutdown; distinguish evidence from suspicion.
- The Shattered Relay: recover the fault trace and operator evacuation evidence.
- The Quiet Beyond: identify LANTERN, learn the three alternatives and decide the future of the relays.

All mandatory text is independent of named crew survival. Personal quests and faction missions remain optional and keep their own consequences. The CONTENT02 character epilogues provide the human-scale ending alongside the campaign outcome. Story flags in this pack are journal/epilogue context only, not additional hidden ending requirements.

## Route contract

The included three layered graph templates each have nine available nodes and four possible seven-visit paths. The graph is intentionally fixed for this content release, with seeded selection of eligible optional encounters; additional procedural topology can replace it only after passing the same constraints. There are six ordinary one-fuel edges per sector, no backtracking. Guaranteed dock after two edges, then four edges to sector exit. These are fuel *opportunities*, not a guarantee every resource-depleted run survives. Preserve emergency tow, existing supply consumption, dock economy and stranded checks. Do not add a charge when moving from a resolved sector exit into the next sector arrival. Charge travel/upkeep only once per actual jump. No random event can overwrite an arrival, archive, dock, gate or exit slot.

At generation, choose unique eligible CONTENT01/03 encounters matching slot category and sector, by saved seeded RNG; permit eligible CONTENT02 events separately at safe nodes. Prefer category fallback in declared order when a pool is exhausted, and ultimately use a safe no-reward observation. Never generate a duplicate reward claim. Choose event IDs and store before revealing them. Respect `spoilerGates` in this pack, even if earlier packs list more sectors. Branch labels should describe danger and route costs but never falsely reveal unknown event rewards. Verify dock fuel stock supports four jumps, or expose an affordable alternative before departing; if stock/affordability cannot be guaranteed with initial resources, rebalance baseline starting supplies and dock access in DS07, not by granting undisclosed fuel. A possible path in the template is not proof of full-game economic balance.

Scope node IDs by sector (e.g. `the_drift:archive`), including `visited`, `claimed`, reward and retreat keys; otherwise identically named slots in later sectors collide. Record sector transitions, completed mandatory scenes and current story stage in saves. Existing saved `GameState` needs versioned migration; test old slice saves independently. Preserve route and encounter state across reload and UI changes. Do not silently turn a slice run into full campaign.

## Guardian resolution

Drift Warden (`drift_warden`), Quarantine Eye (`quarantine_eye`) and Last Gate (`last_gate`) reference CONTENT05. Gate choices: present the indicated clue, accept escorted passage, or fight. Escorted passage is intentionally available at zero resource cost, regardless of crew/equipment/clues. Its opportunity cost is forfeiting combat loot and XP; no invented punishment. Credential passage is also peaceful and recorded separately. Combat victory grants normal engine rewards exactly once; no additional narrative loot. A successful retreat along the validated forward edge counts as escaping the gate, not defeating the guardian; preserve normal travel cost, damage, no salvage and retreat count. Failed retreat remains combat. Gate passage must not be repeatable for farming. Once the encounter has started combat, the free peaceful option is not a mid-round exit. Present combat risk and both bypasses before starting combat. Mandatory boss fights are not required by this release; balance may later justify more difficult optional routes.

## Integration contract

Standard story choices reuse CONTENT01 `requirements` / `outcomes.fixed` / `next` shape. `setStoryFlag` is an additive effect: store idempotently, no tick and no reward. `hasClue` and `minResource` use current engine validators. `addClue` is a set insertion, never a duplicate reward. For archive options requiring spare parts, validate affordability on commit, including after reload. No automatic resource deductions on entering or inspecting a scene. ART04 generic artwork is used to avoid depicting absent crew. Narrate scene, choice preview and result via existing optional speech. At most three story choices plus inspection/back/continue; do not add compulsory timed input. Back from inspection returns to the same uncommitted decision, not an alternate route past mandatory content.

`finale.scene.choices` deliberately uses a distinct final-action contract rather than an ordinary encounter choice. Implement its structured boolean conditions in the reducer, not UI. Supported operators are `always`, `all`, `any`, `hasClue`, `standingAtLeast`, `hullAtLeast`, `workingPoweredWeapons`. The last requires positive weapon integrity and allocated power >=1, not the mere presence of a weapon. Long standing names in previous packs map to live engine IDs (`relay_authority`→`authority`, `free_haulers`→`haulers`, `choir_of_silence`→`choir`); do not create new reputation currencies.

Final action eligibility, full campaign only:
- Restore: source_key OR Authority standing >=2. No cost. Verified/civilian variant additionally needs source_key, relay_log and Haulers >=2.
- Isolate: always legal if run is still active at finale. Cooperative variant requires crew_manifest AND (Haulers >=2 OR Choir >=2).
- Destroy: hull >=4 AND (echo_map OR working powered weapons). Explicit -3 hull on confirmation; never fatal from a legal state.

Resolve the first eligible variant in the selected action's `variantOrder`. Expose the actual variant title, known consequences and unlock reason in an inspect/confirm step before committing. No RNG, extra success rolls or unannounced political choice. Recheck all conditions at commit, then apply explicit effects and finish atomically. Keep the existing `EndingId` enum restore/isolate/destroy; add an optional `endingVariantId` field for full campaign results and store it permanently. If not present in older slice saves, keep their original debrief. Distinguish victory by reaching and resolving the final decision from loss by hull, crew or confirmed stranding. Never allow a second ending choice after resolution.

## Debrief

Show campaign outcome, variant, narrative costs, route, evidence, standing, run statistics and each recruited crew member's fate. Use CONTENT02 debrief text for surviving conscious crew with or without quest completion; for dead crew use the death line even if quest completed, and for incapacitated crew use explicit down text plus optional historical quest summary. Never show never-recruited people as casualties. Do not imply people who died participated in later actions. Distinguish a saved crew member from an unresolved quest. Optional story flags can be listed in a journal summary, not falsely described as mechanical bonuses. Ending and defeat screens must support restart, title return, read summary and optional speech with one or two switches.

## Integration acceptance tests

1. Full campaign versus existing slice: preserve old training fight and slice endings; migrate or retain old saves explicitly.
2. All 64 branch combinations reach a final node; no repeated IDs across sectors, guaranteed supply stop before each guardian.
3. Reload each arrival, archive, gate (including combat), sector transition, final confirmation and debrief. No duplicate charge, reward, clue, or ending effect.
4. Confirm every gate bypass is legal without a clue; credential gates reject missing evidence; combat/retreat semantics match engine.
5. Test all five ending variants, unavailable restore and destroy, no clues/neutral reputation/damaged weapons and hull 1: isolate still selectable.
6. Destroy with hull 4 leaves hull 1; cannot destroy with hull 3. No duplicate damage after reload.
7. Confirm ending descriptions, previews, exact availability reasons and all results are spoken on request and reachable via switch menus; no auto-commit, hidden timers or forced button holds.
8. Verify economic and combat balance through full campaigns with all three difficulties and multiple builds. The Python validator does not model either. Physical switch playthrough still required.

Validation report and 44 portable ending-state fixtures are included. All 43,904 enumerated states are eligibility/variant tests, not completed playthroughs.
