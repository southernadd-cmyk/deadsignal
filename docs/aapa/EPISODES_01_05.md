# AAPA08A — The first crossing
Draft playable scripts for Acts I–III. Original adaptation of Ad Astra Per Aspera; proposed 2052. See CAMPAIGN_NARRATIVE_BIBLE.md and the continuity dossiers. These are authoring scripts, not yet runtime scenes. Costs are proposed in existing resource units and require gameplay balance verification. All choices are untimed and spoken; use a separate page per scene and read the preview before confirmation. Conditional dialogue is never essential information.

## Episode 01 — A Name on the Wire (Call)
Entry: new expedition at Orbital Area-11. Mandatory.
### call.berth
Narrator: The docking collar withdraws, then stops halfway. A signal has interrupted the departure checklist.
Bell: Hold position, Wayfarer. We have a distress message from the first gateway.
Readout: Message reference matches the expedition's dispatch reference. The message predates acceptance of the contract.
Mara, if conscious: They knew our name before we knew where we were going.
Bell: Or someone copied a provisional assignment. We should establish which.
Choices:
- Request original receipt. Preview: no cost; obtain dispatch evidence. Bell: Here is the original allocation. Someone has already marked the inspection complete. Record evidence.dispatch_receipt, provenance EAD dispatch, unverified interpretation. Next call.depart.
- Request independent manifest. Preview: no cost; civilian contact. Voss: There are seven passengers on my signed manifest. The gateway lists six. I am sending the paper copy. Record evidence.convoy_manifest and contact.voss. Next call.depart.
- Depart on standard brief. Preview: no additional evidence or commitment. Bell: Keep the transmission. We can argue about its timestamp after you reach the gateway. Next call.depart.
### call.depart
Narrator: The collar releases. Neptune retreats behind the Wayfarer. The first waypoint is a local supply corridor, not the edge of civilisation.
Readout: Your mission is to investigate three isolated gateways. Local radio still functions. No restart has been authorised.
Choice: Continue to route selection. No cost beyond normal travel; next ferryman.contact upon arrival. Do not charge a narrative jump in addition to the actual jump.

## Episode 02 — The Ferryman (Charon)
Entry: first gateway approach. Mandatory, alternatives reconverge.
### ferryman.contact
Narrator: A small courier turns slowly beside a silent gateway. Its running lights flash in a pattern that does not match its automatic distress call.
Courier voice: Six passengers on the register. Seven in the cabin. I have counted them twice.
Ivo, if conscious: Their docking collar is damaged. We can take people through the service hatch.
Readout: The courier reports low cabin pressure. A nearby independent tug acknowledges hails.
Choices:
- Take the passengers aboard. Preview: spend 2 supplies and 1 part; requires both resources and safe passenger capacity. No recruit slot consumed. Result: The last passenger crosses carrying a folded paper manifest. Set ferryman.rescue_committed only after resource/capacity transaction; next ferryman.passenger.
- Arrange tug rescue. Preview: no Wayfarer resource cost; tug confirms receipt, rescue not yet confirmed. Result: The tug asks for the courier's coordinates and begins its approach. Set ferryman.tug_requested; next ferryman.tug.
- Recover detached cargo. Preview: gain 2 scrap; you do not rescue the passengers. Result: A loose cargo rack is secured. The courier continues transmitting. Set ferryman.salvage_taken; next ferryman.report.
- Pass on the distress coordinates and continue. Preview: no resources; outcome unknown. Result: The emergency frequency acknowledges the position. Set ferryman.report_sent; next ferryman.report.
### ferryman.passenger
Passenger: My name is Asha Sen. The door wouldn't open when I put my hand on the reader. The others had to pull it open from inside.
Narrator: The paper manifest includes Asha. The electronic record does not.
Choices:
- Ask permission to copy the manifest. Preview: voluntary witness statement; no resource cost. Asha: Copy the entry. Not my medical record. Record evidence.asha_statement with limited consent and evidence.paper_manifest; next ferryman.report.
- Offer shelter without questioning. Preview: no additional evidence; no obligation to testify. Asha: Thank you. I would like somewhere quiet. Record asha.privacy_respected; next ferryman.report.
### ferryman.tug
Tug operator: Coordinates received. We will send a report when the hatch is secure. Do not wait for us.
Choice: Acknowledge and continue. Preview: no rescue credited yet; later confirmed outcome may arrive at the dock. Next ferryman.report. Deferred confirmation requires an authored rescue event, never infer from request.
### ferryman.report
Readout: The gateway refuses to authenticate the courier's passenger count. The original distress recording remains available.
Bell: Do not attempt a restart. The supply dock can provide an independent copy of its traffic history.
Choice: Proceed to dock via ordinary route. Set ferryman.completed; next golden.offer on arrival.
Delayed links: Asha can appear at Lotus only if transferred safely to dock and available. Tug confirmation can unlock separate testimony, not Asha aboard Wayfarer. Salvage creates no rescue credit. Voss can offer support for independently confirmed aid in Return.

## Episode 03 — The Golden Chain (Prometheus)
Entry: supply dock. Mandatory visit, all equipment optional.
### golden.offer
Ren Tal: Marshall, Carter and Dark can provide a diagnostic interface. You need not trust our conclusions; the device will produce its own trace.
Jo Saye: Its proposed neural connection is not an ordinary scanner. My patients are not test equipment.
Ren: The standard contract provides diagnostic access. Remote intervention is a separate authorisation.
Readout: The contract lists diagnostic access, data recipients and separate consent requirements.
Choices:
- Buy diagnostic hardware without remote access. Preview: 5 scrap, cargo room; no neural intervention permission. Result: Ren issues a receipt and a diagnostic module in cargo. Set golden.hardware_purchased only after actual purchase; next golden.install.
- Negotiate for archived trace. Preview: no purchase; requires a confirmed rescue endorsement or diplomacy skill at least 2 from conscious crew. Result: Ren releases a redacted technical trace with provenance attached. Set evidence.broker_trace; next golden.contract.
- Decline the hardware. Preview: free; manual investigation remains available. Ren: Then take the public maintenance bulletin. It will take longer, but it is yours. Set evidence.public_bulletin; next golden.contract.
### golden.install
Readout: Hardware ownership does not establish that it is installed. A standard installation uses the module slot; removing an existing module requires confirmation.
Choices:
- Install if compatible and slot available. Preview: no additional purchase; occupy module slot. Result: Diagnostics ready when powered. Record installation event, not permanent capability; next golden.contract.
- Keep in cargo. Preview: no diagnostic capability from this item until installed. Result: The sealed module is stored. Next golden.contract.
### golden.contract
Jo: A person can agree to an examination without agreeing to remote control. Keep those permissions separate.
Ren: I can offer a service agreement for later assistance. The terms must be accepted separately.
Choices:
- Accept diagnostic service only. Preview: broker may receive equipment traces; no personal memory or intervention permission. Set contract.diagnostics_only; result: Ren signs the restricted agreement. Next golden.depart.
- Decline all additional services. Preview: no broker access; no penalty to ordinary trading. Set contract.services_declined; result: Jo files a copy of the refusal. Next golden.depart.
### golden.depart
Bell: The first gateway's maintenance station has an offline service entrance. You can inspect it without the interface.
Choice: Continue. Preview: route costs shown normally. Next labyrinth.entry after travel. Optional Lotus, False Gift, Sacred Mine can be scheduled at this safe stop and later compatible stops.
Later link: Broken Chain offers a separate explicit voluntary intervention request only to an eligible consenting participant. Diagnostic service is never consent to intervention. Labyrinth reads current powered installed capability, not purchase history.

## Episode 04 — Lotus (Lotus-eaters)
Entry: optional safe stop at supply dock. May be skipped.
### lotus.clinic
Jo: A woman came in yesterday asking for her brother. Today she remembers the journey here, but not why she made it.
Patient: I have a letter in my pocket. I know the handwriting. I don't know who wrote it.
Jo: Old mnestic case records tell us ordinary reminders may not be enough. That is not a diagnosis of this incident.
Readout: The patient can decline examination at any point.
Choices:
- Fund ordinary care. Preview: spend 1 supply; no examination or memory intervention. Result: Jo provides a meal and a private berth. Set lotus.care_provided. Next lotus.witness.
- Request voluntary comparison of letter and manifest. Preview: no resource cost; no guarantee of memory recovery. Patient: You can compare them. Please do not read the letter aloud. Set lotus.comparison_consented; next lotus.compare.
- Leave the patient undisturbed. Preview: no cost, no evidence. Jo: I will look after her. Next lotus.end.
### lotus.compare
Readout: The signed letter and paper manifest contain the same name; the gateway record omits it. The patient's memory has not demonstrably returned.
Choices:
- Keep anonymised discrepancy. Preview: no personal letter copied. Record evidence.lotus_discrepancy; result: Jo signs the comparison report. Next lotus.witness.
- Return documents without retaining evidence. Preview: no record acquired. Result: The letter returns to its envelope. Next lotus.witness.
### lotus.witness
Jo: You may ask whether she wants to speak to the investigator. You cannot promise what she will remember.
Choice: Request voluntary testimony. Patient: I can tell you about the letter. I cannot tell you about the man. Record testimony limited to this observation only. Next lotus.end.
Choice: Do not request testimony. No effect; next lotus.end.
### lotus.end
Narrator: The clinic keeps a handwritten appointment book beside its electronic terminal. The two do not always agree.
Choice: Return to dock. No cost. Set lotus.completed, resume suspended main node. Later: discrepancy can corroborate the Labyrinth audit; care may contribute to Jo's willingness to coordinate aid, not automatically force testimony.

## Episode 05 — The False Gift (Trojan Horse)
Entry: optional dock encounter; independent of Golden Chain purchase.
### gift.offer
Ren: A spare assembly, at a price your engineer will appreciate. There is a condition: our customers receive first refusal on data recovered with it.
Readout: The written offer specifies equipment, price and data obligation. Ordinary fuel and supplies are unaffected.
Choices:
- Accept discounted assembly and data obligation. Preview: spend 2 scrap, gain 2 parts; agree to offer non-personal recovered technical traces first. Requires 2 scrap and cargo capacity. Result: Ren issues a receipt and separate signed agreement. Set gift.accepted after committed trade; next gift.delivery.
- Buy ordinary parts without obligation. Preview: standard dock price, normal stock and capacity; no agreement. Result: The merchant confirms a conventional transaction. Use existing shop action; next gift.end on actual purchase or cancellation, record purchase only if successful.
- Decline. Preview: no cost or obligation. Ren: Fair enough. I will keep the offer on file. Set gift.declined; next gift.end.
### gift.delivery
Ren: I will ask for the technical traces when you have them. Personal records are excluded.
Choice: Acknowledge the written terms. No new consent; next gift.end.
### gift.end
Choice: Return to dock. Set gift.completed; resume main node.
Delayed follow-up at Sealed Vault if gift.accepted: Ren requests a copy of non-personal diagnostic evidence. Provide a permitted copy (record fulfilled), negotiate release (record only accepted settlement), or refuse (record dispute; broker support may be withdrawn). Never transfer personal testimony through this agreement. Preserve the original evidence. No forced loss of mandatory route.

## Implementation handoff
The 17 scene IDs above are stable authoring IDs. Use explicit episode return context for optional episodes. All resource costs are provisional. No automatic advancement during combat or hazards. Each choice requires a committed transition and replay-safe event ID. Re-evaluate resource and equipment predicates on confirmation. Do not make the proposed module available until its data definition, installation and removal behavior are implemented. All core progression paths have free alternatives. Narration must speak speaker name only according to accessibility rules and never rely on art. Separate persistent facts, evidence records, contacts, commitments, present capabilities and observed outcomes. Do not use the prototype's pure fact flags to award supplies or bypass engine validation.

Canon grounding: LETHE_CONTINUITY.md L02/L04/L07 and AUTONOMY_CONTINUITY.md A0/A3/A7 provide thematic constraints, not a claim that these specific events or hardware exist in canon. All new dialogue and characters are original. No newly asserted fate for any established SCP character. Date and institutional details pending clearance. CC BY-SA 3.0 derivative draft; see narrative bible and source dossiers for attribution gates.
