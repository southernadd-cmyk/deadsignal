/** Curated player-facing lines from the authored episode scripts; no implementation notes or conditional NPC claims. */
export const AAPA_DIALOGUE:Record<string,string[]>={
  "call.berth": [
    "Narrator: The docking collar withdraws, then stops halfway. A signal has interrupted the departure checklist.",
    "Bell: Hold position, Wayfarer. We have a distress message from the first gateway.",
    "Readout: Message reference matches the expedition's dispatch reference. The message predates acceptance of the contract.",
    "Bell: Or someone copied a provisional assignment. We should establish which."
  ],
  "call.depart": [
    "Narrator: The collar releases. Neptune retreats behind the Wayfarer. The first waypoint is a local supply corridor, not the edge of civilisation.",
    "Readout: Your mission is to investigate three isolated gateways. Local radio still functions. No restart has been authorised."
  ],
  "ferryman.contact": [
    "Narrator: A small courier turns slowly beside a silent gateway. Its running lights flash in a pattern that does not match its automatic distress call.",
    "Courier voice: Six passengers on the register. Seven in the cabin. I have counted them twice.",
    "Readout: The courier reports low cabin pressure. A nearby independent tug acknowledges hails."
  ],
  "ferryman.passenger": [
    "Narrator: The paper manifest includes Asha. The electronic record does not."
  ],
  "ferryman.tug": [
    "Readout: The tug has received the rescue coordinates. No transfer has yet been verified."
  ],
  "ferryman.report": [
    "Readout: The gateway refuses to authenticate the courier's passenger count. The original distress recording remains available.",
    "Bell: Do not attempt a restart. The supply dock can provide an independent copy of its traffic history."
  ],
  "golden.offer": [
    "Ren Tal: Marshall, Carter and Dark can provide a diagnostic interface. You need not trust our conclusions; the device will produce its own trace.",
    "Jo Saye: Its proposed neural connection is not an ordinary scanner. My patients are not test equipment.",
    "Ren: The standard contract provides diagnostic access. Remote intervention is a separate authorisation.",
    "Readout: The contract lists diagnostic access, data recipients and separate consent requirements."
  ],
  "golden.install": [
    "Readout: The diagnostic module is in the hold. Installing it requires an available compatible utility slot."
  ],
  "golden.contract": [
    "Jo: A person can agree to an examination without agreeing to remote control. Keep those permissions separate.",
    "Ren: I can offer a service agreement for later assistance. The terms must be accepted separately."
  ],
  "golden.depart": [
    "Bell: The first gateway's maintenance station has an offline service entrance. You can inspect it without the interface."
  ],
  "lotus.clinic": [
    "Jo: A woman came in yesterday asking for her brother. Today she remembers the journey here, but not why she made it.",
    "Patient: I have a letter in my pocket. I know the handwriting. I don't know who wrote it.",
    "Jo: Old mnestic case records tell us ordinary reminders may not be enough. That is not a diagnosis of this incident.",
    "Readout: The patient can decline examination at any point."
  ],
  "lotus.compare": [
    "Readout: The signed letter and paper manifest contain the same name; the gateway record omits it. The patient's memory has not demonstrably returned."
  ],
  "lotus.witness": [
    "Jo: You may ask whether she wants to speak to the investigator. You cannot promise what she will remember."
  ],
  "lotus.end": [
    "Narrator: The clinic keeps a handwritten appointment book beside its electronic terminal. The two do not always agree."
  ],
  "gift.offer": [
    "Ren: A spare assembly, at a price your engineer will appreciate. There is a condition: our customers receive first refusal on data recovered with it.",
    "Readout: The written offer specifies equipment, price and data obligation. Ordinary fuel and supplies are unaffected."
  ],
  "gift.delivery": [
    "Ren: I will ask for the technical traces when you have them. Personal records are excluded."
  ],
  "gift.end": [
    "Narrator: The supply berth remains open. The Wayfarer prepares to return to its route."
  ],
  "labyrinth.entry": [
    "Readout: The service corridor's surveyed geometry differs from current readings. An offline emergency route remains marked by physical handrails."
  ],
  "labyrinth.workers": [
    "Worker, Edda Rell: It used to ask me to confirm my shift. Yesterday it asked who I was. Today it won't even ask.",
    "Readout: Four people are physically present. Their clearance records are absent."
  ],
  "labyrinth.audit": [
    "Edda: Here's our paper shift book. The machine has a separate event log. Compare the dates, not the names.",
    "Readout: The offline copy records removal of employee entries before the first documented recognition complaints."
  ],
  "labyrinth.exit": [
    "Bell: A failed personnel database is not a reason to reopen a gateway. Bring me the controller's isolation report.",
    "Readout: A courier carrying two versions of a passenger's identity record awaits at the next safe berth."
  ],
  "other.entry": [
    "Jo: The passenger has two identity histories. One is a commercial replacement record. The other comes from an offline registry. Neither is a medical diagnosis."
  ],
  "other.review": [
    "Jo: We have historical examples of experimental alternate-self research. That doesn't mean this person has come from another universe.",
    "Readout: The commercial record was issued after the first gateway discrepancy. Its authenticity as a document does not establish the truth of its contents."
  ],
  "other.memorial": [],
  "other.exit": [
    "Jo: We can establish who issued a record. We cannot order someone to become the person described by it."
  ],
  "broken.entry": [
    "Jo: A maintenance volunteer, Arun Dey, agreed to local observation of a neural interface. The service provider has now requested remote intervention.",
    "Arun: I agreed to measurement. I want to know what they're asking me to do before anyone connects anything."
  ],
  "broken.decision": [
    "Arun: I'll allow a limited test if I can stop it myself. No memory transfer, and no changes to my identity record.",
    "Jo: A local stop control and a clinician must remain available. Otherwise we will not conduct it."
  ],
  "broken.revoke": [
    "Arun: Stop. I don't want to continue.",
    "Readout: Consent withdrawn. Remote access is terminated immediately by the clinical control; no player override.",
    "Jo: The test is over. We can discuss the trace without restarting it."
  ],
  "broken.end": [
    "Jo: A service agreement isn't a claim on a person."
  ],
  "mine.hail": [
    "Readout: The settlement needs a replacement coolant assembly. Its boundary is explicit; ordinary commerce is available outside it."
  ],
  "mine.trade": [
    "Rima: The first evacuation crews left us a list of names. We keep copies away from the gateway. We can carry messages if a ship is willing to make the journey."
  ],
  "mine.end": [
    "Narrator: The outer berth lights remain lit as the Wayfarer prepares to depart."
  ],
  "shores.contact": [
    "Patrol commander Deren Holt: That courier is carrying restricted maintenance records. Hold position.",
    "Courier captain Mei Asan: We have copies of our own crew lists. They are calling that theft.",
    "Readout: The vessels disagree over custody. Neither statement establishes ownership or guilt. A neutral service lane is open."
  ],
  "shores.hearing": [
    "Readout: Both vessels agree to hear the available evidence. Neither claim is accepted as established fact."
  ],
  "shores.combat": [],
  "shores.victory": [
    "Readout: The patrol battle has ended in victory. The courier's safety has not been independently verified."
  ],
  "shores.retreat": [
    "Readout: The Wayfarer has withdrawn. The dispute remains unresolved."
  ],
  "shores.exit": [
    "Bell: Whatever happened at the crossing, the controller's report is still our objective."
  ],
  "vault.arrival": [
    "Narrator: An emergency lamp illuminates a rack of paper manuals. Beside it stands an archive terminal with its network cable physically disconnected.",
    "Readout: The archive contains an offline copy of the controller's report. The report is available through the attendant without a network connection."
  ],
  "vault.report": [
    "LANTERN (archived recording, labelled as such): Reconciliation exception. A disputed personnel entry was removed. Subsequent operator interviews indicate loss of recognition. Reinstatement of the entry did not demonstrably restore recognition. I have suspended the three external links and requested independent review.",
    "Tavi: They thought fixing the register meant fixing the person.",
    "Readout: The local index used an experimental mnemonic process derived from earlier research. Its recorded side effects concern access to memories associated with removed entries. The controller's explanation is a hypothesis supported by its own trace, not evidence for the universal cause of forgetting."
  ],
  "vault.dispatch": [
    "Tavi: There was a preliminary dispatch for every available inspection vessel. Yours was selected later. The acknowledgement system was recycling a provisional entry.",
    "Readout: The original allocation ledger records a provisional Wayfarer dispatch before contract acceptance. The maintenance request reused that reference. The ledger does not show a future event being predicted."
  ],
  "vault.liability": [
    "Tavi: Some local supervisors began filing disputed workers as errors. It reduced the number of unresolved injury claims on their reports.",
    "Readout: The archive includes dated instructions from two original local operators and a before-and-after aggregate claim count. Neither proves that all missing entries were deliberately removed."
  ],
  "vault.copy": [
    "Tavi: The third gateway contains the controller itself. This archive is outside it. Keep a second copy somewhere else, whatever you decide to do."
  ],
  "vault.contract_gate": [
    "Readout: Check the written assembly agreement for any outstanding technical-data obligations."
  ],
  "vault.gift": [
    "Ren: Our assembly agreement provides first refusal on non-personal technical traces. I'm requesting the trace covered by that contract.",
    "Readout: The earlier signed agreement excludes personal records. Existing custody permissions still apply."
  ],
  "vault.depart": [
    "Bell: We have a local mechanism to investigate and a controller still refusing to reconnect. Go to the third gateway. Do not treat a maintenance report as permission to restore service."
  ],
  "sirens.signal": [
    "Readout: The buoy has received a repeating modulated signal. Its source is unknown; an old expedition archive contains examples of translated religious narratives transmitted by X-rays."
  ],
  "sirens.interpret": [
    "Senka: If you tell the station this is an instruction, somebody will try to follow it."
  ],
  "sirens.end": [
    "Narrator: The buoy's report remains open. Not every transmission has to be answered today."
  ],
  "finale.approach": [
    "Readout: Three gateway links remain isolated. The controller chamber has an offline console accessible from the service berth.",
    "LANTERN: Independent review request number one thousand and twelve. Please acknowledge without submitting the acknowledgement to the disputed index."
  ],
  "finale.review": [
    "LANTERN: My reconciliation procedure requires an accepted account. A record can contradict a witness. A witness can contradict another witness. I cannot infer which person should exist from that contradiction.",
    "Readout: The controller isolated three links after recognition complaints. Its own evidence supports a local indexing fault."
  ],
  "finale.aid": [
    "Readout: A future supply route requires confirmed carrier and recipient commitments. An offer is not a delivery."
  ],
  "finale.decision": [
    "LANTERN: Three resolutions are technically possible. None requires an immediate answer.",
    "Readout: The faulty reconciliation subsystem can be bypassed for controlled tests, preserved offline, or permanently disabled. No option automatically restores forgotten memories."
  ],
  "finale.test": [
    "Readout: A synthetic, non-personal test uses the bypass. The faulty index remains isolated."
  ],
  "finale.shutdown": [
    "LANTERN: The indexing subsystem holds records not necessarily present in your copies. Confirming shutdown is irreversible for this subsystem."
  ],
  "return.report": [
    "Bell: Wayfarer, we have your acknowledgement. Send the report whenever you are ready.",
    "Readout: The expedition can report through a local unaffected channel. The report lists actual observations, their sources, conclusions and unresolved questions separately."
  ],
  "return.personal": [
    "Narrator: The journal records the choices the crew made, not the choices they might have made."
  ],
  "return.restore_independent": [
    "Narrator: One link carries ordinary traffic again. A civilian and technical review group holds the test record. The remaining links will need their own tests. No one promises that the lost memories will return."
  ],
  "return.restore_limited": [
    "Narrator: The first connection is operational. Further tests remain necessary and oversight is contested. The communities have not agreed on a permanent authority over their records."
  ],
  "return.isolate_cooperative": [
    "Narrator: The links remain silent. Independent carriers and receiving communities have agreed on a supply route. Their first deliveries still lie ahead unless separately recorded. The controller and its archive remain isolated."
  ],
  "return.isolate_solitary": [
    "Narrator: The gateways stay dark. Ships carry news at the speed of their engines. The archive remains available for a future review. For now, each community must arrange its own passage through the silence."
  ],
  "return.disable": [
    "Narrator: The faulty index has stopped. The three links remain isolated pending a different repair. The records independently exported have survived in their recorded custody. Records existing only in the disabled subsystem are lost. No one can promise their memories back.",
    "Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down."
  ]
};
