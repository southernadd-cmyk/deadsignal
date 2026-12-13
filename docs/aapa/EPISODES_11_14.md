# AAPA08C — Revelation and Return
Episodes 11–14, Acts VI–VIII. Completes the first campaign writing pass, following EPISODES_01_05.md, EPISODES_06_10.md and CAMPAIGN_NARRATIVE_BIBLE.md. Original unofficial Ad Astra Per Aspera adaptation, proposed 2052. All new dialogue and local events are invented. Scene IDs are authoring identifiers; this is not runtime content. Every decision is untimed, with spoken preview and result, repeatable information and no visual-only evidence.

## Episode 11 — The Sealed Vault (Pandora)
Mandatory at the second gateway's offline archive. The archive is a physical repository, not another universe. No prerequisite crew, equipment, faction favour or combat victory.

### vault.arrival
Narrator: An emergency lamp illuminates a rack of paper manuals. Beside it stands an archive terminal with its network cable physically disconnected.
Archive attendant Tavi Quill: The controller asked us to retain its isolation report. When I tried to register the request, the system rejected the request itself.
Readout: The archive contains an offline copy of the controller's report. The report is available through the attendant without a network connection.
Choices:
- Request the signed offline report. Preview: free; gain controller testimony with documented provenance. Result: Tavi retrieves a signed printout. Set evidence.isolation_report. Next vault.report.
- Compare a recovered station audit. Preview: requires evidence.station_audit; retain an independent timestamp comparison. Result: The archive timestamps and the worker's copy agree about the order of events. Set evidence.isolation_report and evidence.audit_comparison. Next vault.report.
- Ask Edda to assist. Preview: only if her safe transfer, present availability and willingness are recorded; no automatic rescue credit. Result: Edda identifies the maintenance archive's original docket numbers. Set evidence.isolation_report and evidence.worker_corroboration. Next vault.report.

### vault.report
LANTERN (archived recording, labelled as such): Reconciliation exception. A disputed personnel entry was removed. Subsequent operator interviews indicate loss of recognition. Reinstatement of the entry did not demonstrably restore recognition. I have suspended the three external links and requested independent review.
Tavi: They thought fixing the register meant fixing the person.
Readout: The local index used an experimental mnemonic process derived from earlier research. Its recorded side effects concern access to memories associated with removed entries. The controller's explanation is a hypothesis supported by its own trace, not evidence for the universal cause of forgetting.
Choices:
- Run an isolated diagnostic comparison. Preview: requires a currently functioning installed diagnostic module and a supported offline test; no connection to a person or live gateway. Result: A synthetic test record reproduces the indexing discrepancy without testing a person. Set evidence.synthetic_trace; next vault.dispatch.
- Compare the archived commercial trace. Preview: requires evidence.broker_trace or evidence.bounded_test_trace, with relevant scope and provenance; no new personal information. Result: Tavi confirms the relevant shared processing signature where applicable. Record evidence.technical_comparison only if the actual comparison matches; otherwise record an inconclusive result. Next vault.dispatch.
- Preserve the report without testing. Preview: free; the proposed causal mechanism remains less independently corroborated. Result: The report is copied to an isolated journal. Next vault.dispatch.

### vault.dispatch
Tavi: There was a preliminary dispatch for every available inspection vessel. Yours was selected later. The acknowledgement system was recycling a provisional entry.
Readout: The original allocation ledger records a provisional Wayfarer dispatch before contract acceptance. The maintenance request reused that reference. The ledger does not show a future event being predicted.
Choices:
- Compare your original dispatch receipt. Preview: requires evidence.dispatch_receipt; corroborate the matching reference and timestamp. Result: The two independent copies agree. Set evidence.dispatch_explained; next vault.liability.
- Retain the allocation ledger extract. Preview: free; record the archive's explanation without claiming independent corroboration. Result: Tavi provides the dated, non-personal extract. Set evidence.dispatch_ledger; next vault.liability.

### vault.liability
Tavi: Some local supervisors began filing disputed workers as errors. It reduced the number of unresolved injury claims on their reports.
Readout: The archive includes dated instructions from two original local operators and a before-and-after aggregate claim count. Neither proves that all missing entries were deliberately removed.
Choices:
- Preserve the signed instructions. Preview: free; retain specific evidence for later investigation, not a finding of guilt. Result: Tavi exports the signed documents and their chain of custody. Set evidence.liability_instructions; next vault.copy.
- Cross-check the replacement identity receipt. Preview: requires evidence.replacement_issuance and applicable permission; compare issuer and date, not a person's identity. Result: The original provider appears in the instructions' distribution list; retain the link for review, not proof of criminal intent. Set evidence.liability_instructions and evidence.issuer_link; next vault.copy.
- Record only the aggregate observation. Preview: free; keep limited evidence and avoid identifying operators. Result: The claim count is retained with its limitations. Set evidence.liability_summary; next vault.copy.

### vault.copy
Tavi: The third gateway contains the controller itself. This archive is outside it. Keep a second copy somewhere else, whatever you decide to do.
Choices:
- Deposit a permitted non-personal copy with independent custody. Preview: free; requires a named willing custodian with an available offline archive. Result: The custodian acknowledges receipt of the selected permitted technical records. Record actual evidence IDs and receipt; set vault.independent_copy only after delivery. Next vault.contract_gate.
- Keep permitted copies aboard Wayfarer. Preview: free; no independent recipient yet; copies remain subject to ship survival. Result: The archive confirms the local export. Record actual on-board custody. Next vault.contract_gate.
- Retain only the investigation summary. Preview: free; unexported details may be lost if the controller is disabled. Result: Your journal retains the summary and its provenance. Next vault.contract_gate.

### vault.contract_gate
Routing scene. If gift.accepted is recorded and the agreement remains unresolved, proceed to vault.gift. Otherwise proceed to vault.depart. Do not manufacture a broker obligation from ordinary purchases.

### vault.gift
Ren: Our assembly agreement provides first refusal on non-personal technical traces. I'm requesting the trace covered by that contract.
Readout: The earlier signed agreement excludes personal records. Existing custody permissions still apply.
Choices:
- Provide a permitted technical copy. Preview: requires a matching trace, applicable share permission and available recipient; no exclusive transfer or deletion. Result: Ren acknowledges receipt and confirms fulfilment. Record actual copied evidence ID, receipt and gift.fulfilled; next vault.depart.
- Negotiate release for a refund of the discount. Preview: proposed cost 2 scrap; requires sufficient scrap and explicit broker agreement. Result: On successful committed payment Ren cancels the obligation in writing. Set gift.released; next vault.depart. No charge or release on rejected transaction.
- Refuse the request. Preview: no payment; contract dispute remains and broker's optional sponsorship may be withdrawn. Result: Ren registers a dispute, not a criminal judgement. Set gift.disputed; next vault.depart.
- Explain no shareable trace is available. Preview: only when no matching permitted trace exists; obligation remains open pending review. Result: Ren records that no eligible material was supplied. Set gift.pending_review; next vault.depart.

### vault.depart
Bell: We have a local mechanism to investigate and a controller still refusing to reconnect. Go to the third gateway. Do not treat a maintenance report as permission to restore service.
Choice: Continue via normal route. Set vault.completed; proceed to finale.approach upon arrival. Sirens may occur at a compatible optional waypoint before arrival.

## Episode 12 — The Sirens (Odyssey)
Optional encounter at an unaffected listening buoy. Independent of the three gateways. Inspired by the communication and interpretation problems documented in Heavenwards Shrapnel H1; does not resolve Hyperborean's disappearance or identify a new SCP-3417 instance.

### sirens.signal
Readout: The buoy has received a repeating modulated signal. Its source is unknown; an old expedition archive contains examples of translated religious narratives transmitted by X-rays.
Kit, if conscious: We have a pattern. We don't have a speaker yet.
Listening technician Senka Rao: A commercial decoder gave me three incompatible translations. They can't all be instructions.
Choices:
- Compare using a functioning decoder. Preview: requires current supported signal-decoding capability; no guaranteed translation. Result: Two translations share a repeated structure, but differ on whether it describes an event or a command. Set evidence.sirens_pattern; next sirens.interpret.
- Request the historical reference summary. Preview: free; gain a source-labelled historical note rather than a new translation. Result: Senka supplies a catalogue reference to SCP-3417 and the uncertainty of its interpretation. Set evidence.sirens_reference; next sirens.interpret.
- Leave the source unclassified. Preview: no cost or evidence acquisition. Result: The buoy continues listening. Next sirens.end.

### sirens.interpret
Senka: If you tell the station this is an instruction, somebody will try to follow it.
Choices:
- Report competing interpretations. Preview: keep both hypotheses with their uncertainty. Result: The listening station files both readings as disputed. Set sirens.uncertainty_preserved; next sirens.end.
- Seek a second independent review. Preview: requires an available qualified contact or conscious science-relevant specialist supported by existing skill rules; no assumption of fluency. Result: A reviewer identifies ambiguous terms and advises against a definitive reading. Set evidence.sirens_review; next sirens.end.
- Withhold an interpretation. Preview: retain any original permitted record; do not issue a conclusion. Result: No instruction is circulated. Next sirens.end.

### sirens.end
Narrator: The buoy's report remains open. Not every transmission has to be answered today.
Choice: Return to suspended route. Set sirens.completed. This episode supplies epistemic context and optional corroboration of uncertainty-handling, never technical proof of LANTERN's cause or a mandatory finale key.

## Episode 13 — The Last Decision (Transformation)
Mandatory at third gateway. Resolve only the local corridor. Do not require a return journey with insufficient fuel to receive an ending.

### finale.approach
Readout: Three gateway links remain isolated. The controller chamber has an offline console accessible from the service berth.
LANTERN: Independent review request number one thousand and twelve. Please acknowledge without submitting the acknowledgement to the disputed index.
Choices:
- Acknowledge through the offline console. Preview: free; no restart or intervention authorisation. Result: LANTERN marks the review request received outside the indexing subsystem. Next finale.review.
- Request Bell's review over the unaffected local channel. Preview: free; Bell receives the request if contact available, otherwise the console retains it locally. Result: The acknowledgement is recorded independently of the index. Next finale.review.

### finale.review
LANTERN: My reconciliation procedure requires an accepted account. A record can contradict a witness. A witness can contradict another witness. I cannot infer which person should exist from that contradiction.
Readout: The controller isolated three links after recognition complaints. Its own evidence supports a local indexing fault; the journal lists separately any independent corroboration obtained.
Bell (if available): One safe connection is worth more than three connections nobody can trust.
Voss (if available and willing): The records must serve the people, not decide who counts as one.
Choices:
- Convene independent review. Preview: requires a signed controller report, at least one independent station or synthetic audit source, and actual willingness from both an independent technical reviewer and a civilian representative. Result: Both accept the review mandate only if their commitments are confirmed. Set finale.oversight_confirmed. Next finale.aid.
- Record a limited engineering review. Preview: free; no claim of independent civilian oversight. Result: The controller and expedition log the limits of the available evidence. Next finale.aid.
Note: Acceptable reviewer candidates include Tavi or Edda, with technical qualifications and availability explicitly established. Voss or another documented civilian representative may accept civilian oversight. Earlier rescue or care improves opportunities to ask, never forces agreement.

### finale.aid
Jo, if available: If these links stay closed, people will need medicine and letters carried by ship.
Readout: The journal lists actual available aid offers, confirmed carrier capacity and outstanding agreements. An offer is not a completed delivery.
Choices:
- Arrange voluntary aid commitments. Preview: requires a willing available carrier and recipient, each confirming capacity and terms; no automatic cargo transfer. Result: Both acknowledge the future route and its conditions. Set finale.aid_committed only after both confirmations. Next finale.decision.
- Make no new commitments. Preview: free; previously accepted obligations remain in the journal. Result: No additional route is promised. Next finale.decision.

### finale.decision
LANTERN: Three resolutions are technically possible. None requires an immediate answer.
Readout: The faulty reconciliation subsystem can be bypassed for controlled tests, preserved offline, or permanently disabled. No option automatically restores forgotten memories.
Choices:
- Restore under controlled tests. Preview: requires a verified isolation test and authorised restart procedure; no forced reconnection of all links. Independent oversight only if actually confirmed. Result: Proceed to finale.test; no ending selected until test result.
- Maintain isolation. Preview: always available, no resource cost; preserve controller and unexported records; messages and supplies continue by ship. Result: LANTERN records the isolation decision outside its index. Set resolution.isolate; next return.report.
- Permanently disable the indexing subsystem. Preview: requires authenticated safe shutdown procedure or confirmed safe physical access; lose unique indexing capacity and all unexported subsystem-only records. No destruction of the entire AIC implied. Result: Proceed to finale.shutdown confirmation.
Implementation gate: define the authenticated local test and shutdown procedures as authored equipment-independent alternatives. If not yet implemented, hide the corresponding choices rather than simulate them through flags. Proposed costs are zero for authenticated console operation; no imported legacy 3-hull explosion. Balance and physical-access alternatives must be separately validated.

### finale.test
Readout: A synthetic, non-personal test uses the bypass. The faulty index stays isolated. This does not demonstrate that lost memories are recovered.
LANTERN: The test channel has acknowledged.
Choices:
- Authorise the single tested connection. Preview: requires actual passed test and authorisation; no other links opened. Result: One connection is restored under the recorded conditions. Set resolution.restore and actual restored_link_count=1. Next return.report.
- Keep isolation after the test. Preview: always available; no connection opened. Result: The test report is retained; all three links remain isolated. Set resolution.isolate; next return.report.
If the test fails, present an explicit failure readout and the isolation choice. Do not set restore on test initiation or failed test.

### finale.shutdown
LANTERN: The indexing subsystem holds records not necessarily present in your copies. Review the export inventory before proceeding.
Readout: State actual exported and unexported categories, not names of private records. The shutdown is irreversible for this subsystem.
Choices:
- Confirm permanent shutdown. Preview: recheck safe authenticated procedure and exact loss inventory; no hull cost for console route. Result: The faulty subsystem is disabled; retain LANTERN's other functions where supported. Set resolution.disable only after successful transition; next return.report.
- Cancel and reconsider. Preview: no changes. Result: The subsystem remains isolated. Next finale.decision.
No timed confirmation. A rejected action cannot consume resources or select an ending.

## Episode 14 — The Names We Carry (Return)
Mandatory debrief via unaffected channel; no fuel cost for reporting. Optional physical return uses ordinary travel and is not necessary to finish. Do not erase casualties or unresolved agreements.

### return.report
Bell: Wayfarer, we have your acknowledgement. Send the report whenever you are ready.
Readout: The expedition can report through a local unaffected channel. The report lists actual observations, their sources, conclusions and unresolved questions separately.
Choices:
- Send the permitted technical report. Preview: share only authorised technical evidence; no private testimony without permission. Result: Bell acknowledges the selected report. Record report receipt; next return.personal.
- Retain restricted material in independent custody. Preview: requires a willing custodian and permission; send only the permitted summary to Bell. Result: Custodian and Bell acknowledge their respective records. Next return.personal.
- Send a minimal resolution notice. Preview: no additional evidence shared; state only the actual gateway resolution and limits. Result: Bell acknowledges the notice. Next return.personal.

### return.personal
Narrator: The journal contains a record of the voyage. It includes the choices the crew made, not the choices they might have made.
Render short independent pages in deterministic order, each only when supported by authoritative state:
- Confirmed rescued passenger: Asha, if currently available and willing: I have a berth now. The manifest is still being corrected. If unavailable, use a neutral record of the actual rescue and later status, not her dialogue.
- Unconfirmed tug request: The rescue coordinates were transmitted. No verified outcome was received.
- Station assistance: The emergency release was repaired, or the evacuation request was recorded, according to the actual outcome; no claim of all four surviving unless confirmed.
- Crew casualties: read actual recorded names and statuses. If a memorial recording was retained, state custody without implying survival. If no casualty data is available, omit casualty conclusion; no invented names.
- Contract: state fulfilled, released, disputed or pending status for each actual agreement. Never equate ordinary commerce with an obligation.
- Two Shores: describe confirmed negotiation, combat outcome, retreat or neutral passage; state courier safety only if separately verified.
- Aid: distinguish confirmed future commitments from actual completed deliveries. A commitment is not an arrival.
- Evidence: mention unknown interpretations and unavailable records where relevant; no claim that a disputed identity has been definitively established.
Optional conditional line from conscious Kit: We should keep a copy of the names somewhere that doesn't need the gateway to read them.
Choice: Continue to ending. Resolve exactly one terminal variant using the actual completed resolution and confirmed commitments; no new resources, travel or fight.

### return.restore_independent
Eligibility: resolution.restore and confirmed independent oversight still valid at decision. One tested connection restored; other two remain isolated.
Voss (if still available and willing): Leave the test results where everyone can read them. Even the ones that failed.
Narrator: One link carries ordinary traffic again. A civilian and technical review group holds the test record. The remaining links will need their own tests. No one promises that the lost memories will return.
Terminal ending ID: restore_independent.

### return.restore_limited
Eligibility: resolution.restore without confirmed valid independent oversight.
Bell (if available): One link is working. That is all I am signing for.
Narrator: The first connection is operational. Further tests remain necessary and oversight is contested. The communities have not agreed on a permanent authority over their records.
Terminal ending ID: restore_limited.

### return.isolate_cooperative
Eligibility: resolution.isolate and actual confirmed viable voluntary aid commitments.
Jo (if available): The next ship is scheduled to bring medicine. We'll send the letters with it.
Narrator: The links remain silent. Independent carriers and receiving communities have agreed on a supply route. Their first deliveries still lie ahead unless separately recorded. The controller and its archive remain isolated.
Terminal ending ID: isolate_cooperative.

### return.isolate_solitary
Eligibility: resolution.isolate without a confirmed viable voluntary aid route.
Narrator: The gateways stay dark. Ships carry news at the speed of their engines. The archive remains available for a future review. For now, each community must arrange its own passage through the silence.
Terminal ending ID: isolate_solitary.

### return.disable
Eligibility: resolution.disable after committed shutdown.
Narrator: The faulty index has stopped. The three links remain isolated pending a different repair. The records independently exported have survived in their recorded custody. Records existing only in the disabled subsystem are lost. No one can promise their memories back.
If no permitted copies were exported: The investigation summary remains, but it cannot replace the subsystem's detailed records.
Terminal ending ID: disable.

All variants finish with:
Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down.
End: The Names We Carry.

## Graph and integration acceptance
Main chain: call → ferryman → golden → labyrinth → other → shores → vault → finale → return. Optional lotus, gift, broken, mine and sirens use explicit saved resume context. Fourteen episode drafts total across the three documents. No optional episode is needed to finish. Earlier evidence, commitments, consent, custody, current capabilities and observed outcomes remain distinct; never generate history during rendering or load. The terminal variant is frozen after commitment and debrief reload must be idempotent. Separate five narrative ending IDs from legacy campaign ending IDs until an explicit versioned adapter exists. Combat defeat remains the existing loss route, not a sixth successful narrative resolution. Test zero-extra-equipment, no-optional-episode isolation, conditional oversight, declined aid, failed restart, cancelled shutdown, unresolved gift, crew loss and reload at every irreversible choice. Runtime validation and balance are outstanding.

## Canon and release boundary
The local index, dispatch explanation, commercial exploitation and controller resolution are original inventions. They do not establish the cause of ED-K Lethe, resolve Autonomy, or explain the fate of Hyperborean, Operator or the Kessler expedition. The Sirens historical reference is based on H1 in HEAVENWARDS_CONTINUITY.md, not an invented canonical translation. The proposed date, institutional details, complete article checks, individual author attribution and repository licensing remain release gates. Derived draft CC BY-SA 3.0; hub and source register in CAMPAIGN_NARRATIVE_BIBLE.md and adjacent dossiers.
