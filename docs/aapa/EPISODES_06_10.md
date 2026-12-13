# AAPA08B — Through the dark
Episodes 06–10, Acts III–V. Original Ad Astra Per Aspera adaptation, proposed 2052. Continuation of EPISODES_01_05.md and CAMPAIGN_NARRATIVE_BIBLE.md. Draft scripts, not executable content. Costs and thresholds require balance testing; all decisions untimed.

## Episode 06 — The Labyrinth (Theseus)
Mandatory at first gateway maintenance station. No compulsory specialist or equipment.

### labyrinth.entry
Station voice: Visitor clearance approved. Permanent staff: zero.
A worker on local radio: That's interesting. There are four of us holding this door shut.
Readout: The service corridor's surveyed geometry differs from current readings. An offline emergency route remains marked by physical handrails.
Ivo, if conscious: The map says the next junction is behind us. The handrail says otherwise.
Choices:
- Survey using installed diagnostic module or functioning wideband scanner. Preview: no resource cost; requires actual current powered capability and a supported survey effect. Result: A route trace identifies the mismatch. Record evidence.route_trace with device provenance; next labyrinth.workers.
- Follow a conscious engineer with engineering skill 2 or higher. Preview: no resource cost; use specialist route assessment. Result: The crew tests the junction against physical reference marks. Record labyrinth.engineer_route; next labyrinth.workers.
- Use an acquired station survey. Preview: requires a valid station-specific survey record, not any navigation item. Result: The marked bypass leads to the workers' compartment. Next labyrinth.workers.
- Follow emergency handrails. Preview: no equipment, supplies or skill needed; leave the inaccessible side archive unexamined. Result: You reach the workers through the offline emergency entrance. Next labyrinth.workers.

### labyrinth.workers
Worker, Edda Rell: It used to ask me to confirm my shift. Yesterday it asked who I was. Today it won't even ask.
Readout: Four people are physically present. Their clearance records are absent.
Choices:
- Repair the offline emergency release. Preview: spend 1 part; open the local exit, no effect on gateway isolation. Result: The workers leave through the repaired hatch. Record confirmed local assistance only after repair; next labyrinth.audit.
- Ask the station's independent tug to evacuate them. Preview: no resource cost; request only. Result: The tug confirms a rendezvous. Record request, not completion; next labyrinth.audit.
- Inspect the records first. Preview: no cost; workers remain sheltered, evacuation unresolved. Edda: Take your time with the records. Just remember we're still in here. Next labyrinth.audit.

### labyrinth.audit
Edda: Here's our paper shift book. The machine has a separate event log. Compare the dates, not the names.
Readout: The offline copy records removal of employee entries before the first documented recognition complaints.
Choices:
- Preserve both records with workers' permission. Preview: retain corroborating audit evidence; exclude private medical details. Result: Edda signs a redacted copy. Set evidence.station_audit. Next labyrinth.exit.
- Compare with the clinic discrepancy. Preview: requires evidence.lotus_discrepancy; retain independent corroboration without identifying patients. Result: The timings show a similar pattern, not proof of the same cause. Set evidence.cross_site_correlation and evidence.station_audit. Next labyrinth.exit.
- Record observation without copying personal records. Preview: retain limited non-personal observation only. Result: A summary notes the apparent order of events. Set evidence.station_observation. Next labyrinth.exit.

### labyrinth.exit
Bell: A failed personnel database is not a reason to reopen a gateway. Bring me the controller's isolation report.
Readout: A courier carrying two versions of a passenger's identity record awaits at the next safe berth.
Choice: Continue via normal travel to other.entry. Set labyrinth.completed.
Delayed consequence: Edda can assist at the Sealed Vault only if safe transfer is actually confirmed and she remains available. Route trace and audit records have separate provenance.

## Episode 07 — The Other Self (Orpheus)
Mandatory identity dispute; optional bereavement scene only after a recorded crew death.

### other.entry
Jo: The passenger has two identity histories. One is a commercial replacement record. The other comes from an offline registry. Neither is a medical diagnosis.
If Asha has safely reached this berth and agrees to appear: Asha: The new record calls me somebody else. It has my handprint and a different life.
Otherwise, original dock resident Neris Vale: They offered me a replacement identity. I only asked for my work permit.
Readout: The subject is chosen from available people; Neris is not a substitute identity for Asha.
Choices:
- Ask what the person wants retained. Preview: no cost; subject decides which personal information may be copied. Result: They authorise a restricted discrepancy report, not a determination of identity. Set evidence.identity_dispute; next other.review.
- Request registry authentication. Preview: requires an independent manifest or signed station audit; verify provenance, not identity. Result: The registry confirms the dates of the source records. Set evidence.identity_provenance; next other.review.
- Respect their request for privacy. Preview: no new personal evidence. Result: Jo keeps the records in private custody. Set other.privacy_respected; next other.review.

### other.review
Lyra, if conscious: A replacement record can be convincing without being true.
Jo: We have historical examples of experimental alternate-self research. That doesn't mean this person has come from another universe.
Readout: The commercial record was issued after the first gateway discrepancy. Its authenticity as a document does not establish the truth of its contents.
Choices:
- Request a non-personal issuance receipt. Preview: no cost; retain the transaction date, not a name. Result: The provider returns the receipt. Set evidence.replacement_issuance; next other.exit.
- Leave both records disputed. Preview: no additional evidence; no imposed identity. Result: The subject retains control of their copies. Next other.exit.
- Review a deceased crew member's recording. Preview: only if a specific crew death and surviving recording are verified; no resurrection or benefit to crew survival. Next other.memorial.

### other.memorial
Readout: Playback is an archived recording from before the recorded death. Identify the speaker from the actual recording metadata.
Narrator: The voice belongs to someone who once occupied a station on this ship. The recording has survived. The person has not returned.
Choices:
- Preserve privately for the crew. Preview: private memorial; no evidence released. Result: The recording is stored in the crew archive. Record memorial.private for the specific deceased crew ID; next other.exit.
- Include in the expedition memorial with established permission. Preview: only if permission for this use is recorded; no inference from friendship. Result: The authorised extract is added to the memorial. Record memorial.shared; next other.exit.
- Close playback. Preview: no change to custody. Next other.exit.

### other.exit
Jo: We can establish who issued a record. We cannot order someone to become the person described by it.
Choice: Continue to next berth; set other.completed. Schedule broken.entry if its eligibility conditions hold; otherwise resume toward the next main route node.
Delayed consequence: provenance and issuance records support investigation of exploitation, not automatic guilt. No person is declared a duplicate, resurrected or replaced in saved crew state.

## Episode 08 — The Broken Chain (Fenrir)
Optional at safe stop. Golden Chain purchase/service is neither required nor sufficient for neural intervention. This episode introduces a separate voluntary clinical service; no crew-wide consent.

### broken.entry
Jo: A maintenance volunteer, Arun Dey, agreed to local observation of a neural interface. The service provider has now requested remote intervention.
Arun: I agreed to measurement. I want to know what they're asking me to do before anyone connects anything.
Ren, if contact available: The request is separate from your diagnostic contract.
Readout: No remote intervention is currently authorised. Arun is an original adult NPC, not an automatically eligible crew member.
Choices:
- Arrange an independent explanation. Preview: free; Arun can refuse. Result: Jo explains the intervention and alternatives privately. Next broken.decision.
- Decline to facilitate remote access. Preview: no connection; ordinary care remains available. Result: Jo continues offline assessment. Set broken.offline; next broken.end.
- Refer the request to the local clinician. Preview: no authorisation granted by the captain. Result: Jo retains responsibility for clinical review. Next broken.end.

### broken.decision
Arun: I'll allow a limited test if I can stop it myself. No memory transfer, and no changes to my identity record.
Jo: A local stop control and a clinician must remain available. Otherwise we will not conduct it.
Choices:
- Facilitate the limited test. Preview: requires Arun's current explicit consent, local stop control and clinician availability; no ongoing permission. Result: The bounded test begins only after consent confirmation. Record consent scope, participant and session ID; next broken.revoke.
- Offer offline alternatives. Preview: no remote access. Result: Arun chooses the offline examination. Record broken.offline; next broken.end.

### broken.revoke
Arun: Stop. I don't want to continue.
Readout: Consent withdrawn. Remote access is terminated immediately by the clinical control; no player override.
Jo: The test is over. We can discuss the trace without restarting it.
Choices:
- Preserve permitted non-personal trace. Preview: only data covered by existing permission; no further access. Result: Jo exports a restricted equipment trace. Set evidence.bounded_test_trace; next broken.end.
- Delete the optional test copy. Preview: no deletion of objective consent/withdrawal history; no trace acquired. Result: Jo discards the optional copy according to the agreed terms. Next broken.end.

### broken.end
Jo: A service agreement isn't a claim on a person.
Choice: Return to safe-stop route. Record actual consent, withdrawal and offline outcomes; set broken.completed.
Delayed consequence: Jo may offer oversight testimony at the finale if available and willing. Withdrawal never reduces clinical care or blocks the campaign.

## Episode 09 — The Sacred Mine (Hephaestus)
Optional at safe stop or independent mining settlement. Original community, not Miner's canon moon or encounter.

### mine.hail
Foreperson Rima Osei: You can trade at our outer berth. Do not enter the memorial shafts. They are part of our dead, not your salvage inventory.
Readout: The settlement needs a replacement coolant assembly. Its boundary is explicit; ordinary commerce is available outside it.
Choices:
- Offer repair materials. Preview: spend 2 parts; no automatic permission to enter memorial area. Result: The assembly is delivered. Record mine.materials_delivered after committed transfer; next mine.trade.
- Offer engineering assistance. Preview: conscious engineering skill 2 or higher; no part cost to Wayfarer; settlement supplies components. Result: The crew helps restore the outer berth's coolant pump. Set mine.repair_completed only on completed work; next mine.trade.
- Request ordinary commerce. Preview: no obligation or entry permission. Result: Rima opens the public trade terminal. Next mine.trade.
- Leave respectfully. Preview: no resource change. Set mine.departed; next mine.end.

### mine.trade
Rima: The first evacuation crews left us a list of names. We keep copies away from the gateway. We can carry messages if a ship is willing to make the journey.
Choices:
- Buy supplies. Preview: normal stock, price and capacity checks; use actual shop transaction. Result: Trade receipt records the purchase, if completed. Next mine.end on return.
- Ask about a voluntary aid route. Preview: requires confirmed repair/material assistance or an independently confirmed rescue endorsement; no automatic promise by Wayfarer. Result: Rima offers a conditional cargo berth for future aid. Set contact.mine_aid_offer; next mine.end.
- Request a non-personal traffic summary. Preview: free. Result: Rima sends the outbound traffic counts, without memorial names. Record evidence.mine_traffic; next mine.end.

### mine.end
Narrator: The outer berth lights remain lit as the Wayfarer prepares to depart.
Choice: Return to route. Set mine.completed.
Delayed consequence: an actual accepted aid commitment and available carrier may support cooperative isolation. An offer alone is not a delivered shipment.

## Episode 10 — The Two Shores (Scylla and Charybdis)
Mandatory corridor crossing before Sealed Vault. Both vessels are original local operators, not named canon factions. Actual engine combat decides consequences.

### shores.contact
Patrol commander Deren Holt: That courier is carrying restricted maintenance records. Hold position.
Courier captain Mei Asan: We have copies of our own crew lists. They are calling that theft.
Readout: The vessels disagree over custody. Neither statement establishes ownership or guilt. A neutral service lane is open.
Nia, if conscious: We can keep the guns cold and still refuse an order.
Choices:
- Request escorted neutral passage. Preview: no combat, no resource cost from this choice; no custody decision. Result: The patrol acknowledges passage under observation. Set shores.escorted; next shores.exit.
- Offer independent custody review. Preview: requires diplomacy skill 2 or higher or a credible independent audit record. Result: Both parties agree to a local hearing; neither is disarmed or declared guilty. Set shores.hearing_agreed; next shores.hearing.
- Accept the courier's request for defence. Preview: initiate an ordinary combat encounter against an authored patrol enemy; show actual enemy capabilities and retreat rules before confirmation. Result: The patrol closes for combat. Record defence commitment only; next shores.combat.
- Take the neutral service lane. Preview: no engagement; unresolved dispute; actual travel fuel shown normally. Result: The Wayfarer leaves both vessels behind. Set shores.neutral; next shores.exit.

### shores.hearing
Holt: I need a copy of the maintenance chain of custody.
Asan: Not a copy of my passengers' names.
Choices:
- Share authorised non-personal audit evidence. Preview: requires evidence.station_audit or equivalent with valid sharing permission. Result: A restricted copy is delivered. Record actual share; both parties accept temporary independent custody of disputed technical files. Set shores.custody_agreed; next shores.exit.
- Offer to record both accounts. Preview: no judgement or transfer of private records. Result: The captains submit separate statements. Set evidence.shores_testimony; next shores.exit.
- Withdraw from the hearing. Preview: neutral passage remains available. Result: Both statements remain unresolved. Next shores.exit.

### shores.combat
Runtime handoff: existing combat UI, normal turn-based orders, no story advance while battle active. Enemy definition and escort survival logic require implementation before this branch is enabled.
On confirmed victory: next shores.victory. On confirmed successful retreat: next shores.retreat. On terminal ship or crew loss: existing defeat ending, no narrative continuation. Do not label a destroyed enemy as surrendered, or credit the courier with survival from victory alone.

### shores.victory
Readout: The patrol encounter has ended in victory. Report exact observed enemy outcome and crew casualties using game state.
If courier separately confirmed safe: Asan: We're clear. I'll send the cargo receipt when we reach a berth.
Otherwise: Readout: The courier's status is not confirmed.
Choices:
- Request a status report. Preview: no assumed rescue; record any verified reply. Result: The channel transmits a request. Next shores.exit.
- Continue without further contact. Preview: no new information. Next shores.exit.

### shores.retreat
Readout: Wayfarer has withdrawn. The dispute remains unresolved. Report actual damage and losses.
Choice: Continue on the neutral route. No extra combat or fictitious repair; ordinary travel costs apply. Next shores.exit.

### shores.exit
Bell: Whatever happened at the crossing, the controller's report is still our objective.
Choice: Proceed toward Sealed Vault through the available safe campaign route. Set shores.completed.
Delayed consequence: hearing agreement, verified courier safety, recorded combat victory and retreat are distinct. Only a confirmed available willing contact can contribute to oversight or aid. A hostile encounter does not change Foundation-wide reputation by itself.

## Integration and continuity
Every scene above has a stable authoring ID. Episodes 08 and 09 resume the suspended main node, not an arbitrary act. Episode 09 can occur before Episode 06; none of its dialogue assumes later events. Use existing safe-stop, speech and repeat mechanisms; previews and conditional dialogue must be accessible without scrolling or mouse-only controls. Optional clinical, passenger, survey, evidence-custody and escort mechanics are proposed extensions, not claims about current implementation. Reject unavailable actions without consuming resources or writing history. Do not let neutral progression require a new capability.

Source basis: adjacent Lethe, Autonomy and Heavenwards dossiers; conceptual forgetting, contested identity, revocable consent and alien-contact restraint are thematic constraints. No fabricated quotations or future fates of established characters; Rima, Edda, Neris, Arun, Holt and Asan are original. The next batch must deliver Sealed Vault, Sirens, Last Decision and Return, including False Gift follow-up and evidence-aware endings. Attribution, proposed date and asset licensing remain clearance gates. Derived narrative CC BY-SA 3.0; see campaign bible for hub and source register.
