# STORY10c — Transmission audit

Twenty complete Story difficulty replays now include all five endings. The previous nineteen reached every choice but missed restoration with independent oversight. The added route combines the mandate with a successful single-link test.

## What the browser checks

The mission screen, tactical briefing and ending transmission are rendered from replayed states at 1366×768 and 844×390 with default text, plus 1366×768 with 26px text. The test measures text bounds, samples three points per wrapped line for obstruction and operates the scanner's Select command on available forward controls. It stages the individual entries and places scanner focus on the target. Physical switches, scan timing, integrated Hub settings, larger phone text and all possible permutations of dynamic lines remain outside this test.

## Script comparison

Of 121 speaker-labelled lines sampled before choice lists, 15 match verbatim in the corresponding static scene. This measures wording only. Many lines have been rewritten, moved to other transmissions or made conditional. It does not establish how many story events are missing. The comparison excludes choice annotations, alternate runtime branches and most author instructions. The excerpts below pair source lines with the closest wording in that scene by shared words for editorial review.

This pass restores the interrupted docking sequence, the difference between the courier's lights and its automatic signal, the retained distress recording and the patient's right to decline. The first patrol handoff is also available in the tactical briefing.

### call.berth

- Exact match — Narrator: The docking collar withdraws, then stops halfway. A signal has interrupted the departure checklist.
- Source — Bell: Hold position, Wayfarer. We have a distress message from the first gateway.
  - Closest wording — Bell: Captain, I need the Wayfarer on an inspection run. Three civilian gateways have gone silent. Their supply ships are waiting.
- Source — Readout: Message reference matches the expedition's dispatch reference. The message predates acceptance of the contract.
  - Closest wording — Readout: Incoming distress call. The dispatch reference belongs to the Wayfarer. Its timestamp precedes acceptance of this mission.
- Source — Mara, if conscious: They knew our name before we knew where we were going.
  - No shared longer words in this scene.
- Source — Bell: Or someone copied a provisional assignment. We should establish which.
  - Closest wording — Bell: We haven't even signed your clearance. It could be a copied provisional record. I hope it is.

### call.depart

- Source — Narrator: The collar releases. Neptune retreats behind the Wayfarer. The first waypoint is a local supply corridor, not the edge of civilisation.
  - Closest wording — Narrator: Neptune dwindles behind the stern. Beyond its blue curve, the familiar Solar System gives way to the frontier.
- Source — Readout: Your mission is to investigate three isolated gateways. Local radio still functions. No restart has been authorised.
  - Closest wording — Bell: Find out why those gates stopped talking. Local radio still works. Until we know what happened, nobody is authorising a restart.

### ferryman.contact

- Exact match — Narrator: A small courier turns slowly beside a silent gateway. Its running lights flash in a pattern that does not match its automatic distress call.
- Source — Courier voice: Six passengers on the register. Seven in the cabin. I have counted them twice.
  - Closest wording — Courier voice: Please listen. My register says six. There are seven people in here. I've counted them twice.
- Source — Ivo, if conscious: Their docking collar is damaged. We can take people through the service hatch.
  - Closest wording — Courier voice: Please listen. My register says six. There are seven people in here. I've counted them twice.
- Source — Readout: The courier reports low cabin pressure. A nearby independent tug acknowledges hails.
  - Closest wording — Readout: Cabin pressure falling. An independent tug is answering on the emergency frequency.

### ferryman.passenger

- Source — Passenger: My name is Asha Sen. The door wouldn't open when I put my hand on the reader. The others had to pull it open from inside.
  - Closest wording — Asha: The door wouldn’t open when I put my hand on the reader. The others had to pull it open from inside.
- Source — Narrator: The paper manifest includes Asha. The electronic record does not.
  - Closest wording — Narrator: Asha unfolds a creased manifest. Her name is written in ink. The electronic register has no matching entry.

### ferryman.tug

- Source — Tug operator: Coordinates received. We will send a report when the hatch is secure. Do not wait for us.
  - Closest wording — Readout: Rescue coordinates acknowledged. The tug is approaching. Transfer remains unconfirmed.

### ferryman.report

- Exact match — Readout: The gateway refuses to authenticate the courier's passenger count. The original distress recording remains available.
- Source — Bell: Do not attempt a restart. The supply dock can provide an independent copy of its traffic history.
  - Closest wording — Bell: Preserve that transmission. If this were an ordinary clerical error, the emergency channel would not be arguing with a distress call.

### golden.offer

- Source — Ren Tal: Marshall, Carter and Dark can provide a diagnostic interface. You need not trust our conclusions; the device will produce its own trace.
  - Closest wording — Ren Tal: Marshall, Carter and Dark. We have a diagnostic module that might save you a very expensive trip through a broken station.
- Source — Jo Saye: Its proposed neural connection is not an ordinary scanner. My patients are not test equipment.
  - Closest wording — Jo Saye: A scanner is one thing. Your neural services are another. I won't have those bundled together.
- Source — Ren: The standard contract provides diagnostic access. Remote intervention is a separate authorisation.
  - Closest wording — Ren Tal: Marshall, Carter and Dark. We have a diagnostic module that might save you a very expensive trip through a broken station.
- Source — Readout: The contract lists diagnostic access, data recipients and separate consent requirements.
  - Closest wording — Ren Tal: Marshall, Carter and Dark. We have a diagnostic module that might save you a very expensive trip through a broken station.

### golden.install

- Source — Readout: Hardware ownership does not establish that it is installed. A standard installation uses the module slot; removing an existing module requires confirmation.
  - Closest wording — Readout: Diagnostic hardware received. Its signal decoder works only while the Wideband Scanner is installed and powered.

### golden.contract

- Source — Jo: A person can agree to an examination without agreeing to remote control. Keep those permissions separate.
  - Closest wording — Ren: Then keep the permissions narrow. I'll put the exclusions in writing.
- Source — Ren: I can offer a service agreement for later assistance. The terms must be accepted separately.
  - No shared longer words in this scene.

### golden.depart

- Source — Bell: The first gateway's maintenance station has an offline service entrance. You can inspect it without the interface.
  - Closest wording — Bell: There's an offline service entrance at the maintenance station. Whatever the broker sold you, you can still get in without it.

### lotus.clinic

- Source — Jo: A woman came in yesterday asking for her brother. Today she remembers the journey here, but not why she made it.
  - Closest wording — Jo: She arrived yesterday asking for her brother. This morning she asked why she was here.
- Source — Patient: I have a letter in my pocket. I know the handwriting. I don't know who wrote it.
  - Closest wording — Patient: This is his handwriting, isn't it? I know every curve of it. I just don't know him.
- Source — Jo: Old mnestic case records tell us ordinary reminders may not be enough. That is not a diagnosis of this incident.
  - Closest wording — Jo: We have records of Lethe cases where reminders weren't enough. I won't pretend that tells us what's happening here.
- Exact match — Readout: The patient can decline examination at any point.

### lotus.compare

- Source — Readout: The signed letter and paper manifest contain the same name; the gateway record omits it. The patient's memory has not demonstrably returned.
  - Closest wording — Readout: The letter and paper manifest share a name missing from the gateway register.

### lotus.witness

- Source — Jo: You may ask whether she wants to speak to the investigator. You cannot promise what she will remember.
  - No shared longer words in this scene.

### lotus.end

- Source — Narrator: The clinic keeps a handwritten appointment book beside its electronic terminal. The two do not always agree.
  - Closest wording — Narrator: Jo writes the next appointment in a paper book. The terminal beside her displays an empty calendar.

### gift.offer

- Source — Ren: A spare assembly, at a price your engineer will appreciate. There is a condition: our customers receive first refusal on data recovered with it.
  - Closest wording — Ren: Two parts, two scrap. I can offer that price if we have first refusal on the relevant technical data.
- Source — Readout: The written offer specifies equipment, price and data obligation. Ordinary fuel and supplies are unaffected.
  - Closest wording — Ren: Two parts, two scrap. I can offer that price if we have first refusal on the relevant technical data.

### gift.delivery

- Source — Ren: I will ask for the technical traces when you have them. Personal records are excluded.
  - Closest wording — Ren: Keep the receipt. When we ask for the trace, remember that the agreement excludes personal records.

### labyrinth.entry

- Source — Station voice: Visitor clearance approved. Permanent staff: zero.
  - Closest wording — Narrator: The station's illuminated arrows point towards a wall. On the other side, an old handrail disappears into a service tunnel.
- Source — A worker on local radio: That's interesting. There are four of us holding this door shut.
  - No shared longer words in this scene.
- Source — Readout: The service corridor's surveyed geometry differs from current readings. An offline emergency route remains marked by physical handrails.
  - Closest wording — Readout: Survey and live readings disagree. The emergency handrails provide an offline route.
- Source — Ivo, if conscious: The map says the next junction is behind us. The handrail says otherwise.
  - Closest wording — Narrator: The station's illuminated arrows point towards a wall. On the other side, an old handrail disappears into a service tunnel.

### labyrinth.workers

- Source — Worker, Edda Rell: It used to ask me to confirm my shift. Yesterday it asked who I was. Today it won't even ask.
  - Closest wording — Edda Rell: Yesterday the door asked for my credentials. Today it says this room is empty.
- Source — Readout: Four people are physically present. Their clearance records are absent.
  - Closest wording — Readout: Four workers detected. No valid access entries.

### labyrinth.audit

- Source — Edda: Here's our paper shift book. The machine has a separate event log. Compare the dates, not the names.
  - Closest wording — Edda: My shift book says who clocked in. The machine says when it deleted them. Compare those dates.
- Source — Readout: The offline copy records removal of employee entries before the first documented recognition complaints.
  - Closest wording — Readout: Recorded removals precede documented recognition complaints. The direction of causation requires further investigation.

### labyrinth.exit

- Source — Bell: A failed personnel database is not a reason to reopen a gateway. Bring me the controller's isolation report.
  - Closest wording — Bell: The controller's isolation report is our next lead. Don't give the station permission to restart just because we've found a fault.
- Source — Readout: A courier carrying two versions of a passenger's identity record awaits at the next safe berth.
  - Closest wording — Readout: A disputed identity case awaits at the registry berth.

### other.entry

- Source — Jo: The passenger has two identity histories. One is a commercial replacement record. The other comes from an offline registry. Neither is a medical diagnosis.
  - Closest wording — Jo: Two records, one person. The commercial version is newer. The registry copy disagrees with it.
- Source — Readout: The subject is chosen from available people; Neris is not a substitute identity for Asha.
  - No shared longer words in this scene.

### other.review

- Source — Lyra, if conscious: A replacement record can be convincing without being true.
  - Closest wording — Readout: Replacement record issued after the first gateway discrepancy. Issuance is verified; its claims are not.
- Source — Jo: We have historical examples of experimental alternate-self research. That doesn't mean this person has come from another universe.
  - Closest wording — Jo: Alternate selves are not unheard of in our line of work. But a second record is not a second universe.
- Source — Readout: The commercial record was issued after the first gateway discrepancy. Its authenticity as a document does not establish the truth of its contents.
  - Closest wording — Readout: Replacement record issued after the first gateway discrepancy. Issuance is verified; its claims are not.

### other.memorial

- Source — Readout: Playback is an archived recording from before the recorded death. Identify the speaker from the actual recording metadata.
  - Closest wording — Narrator: The voice belongs to someone who once stood watch aboard the Wayfarer. The recording has survived.
- Source — Narrator: The voice belongs to someone who once occupied a station on this ship. The recording has survived. The person has not returned.
  - Closest wording — Narrator: The voice belongs to someone who once stood watch aboard the Wayfarer. The recording has survived.

### other.exit

- Source — Jo: We can establish who issued a record. We cannot order someone to become the person described by it.
  - Closest wording — Jo: We can prove who issued a piece of paper. That doesn't give us the right to decide who somebody is.

### broken.entry

- Source — Jo: A maintenance volunteer, Arun Dey, agreed to local observation of a neural interface. The service provider has now requested remote intervention.
  - Closest wording — Arun Dey: They told me the interface would take readings. Now they want permission to do something remotely.
- Source — Arun: I agreed to measurement. I want to know what they're asking me to do before anyone connects anything.
  - Closest wording — Arun Dey: They told me the interface would take readings. Now they want permission to do something remotely.
- Source — Ren, if contact available: The request is separate from your diagnostic contract.
  - No shared longer words in this scene.
- Source — Readout: No remote intervention is currently authorised. Arun is an original adult NPC, not an automatically eligible crew member.
  - Closest wording — Jo: Measurement is not intervention. We haven't authorised a connection.

### broken.decision

- Source — Arun: I'll allow a limited test if I can stop it myself. No memory transfer, and no changes to my identity record.
  - Closest wording — Arun: All right. One test. No memory transfer or identity changes. You may keep the relay timings, nothing else.
- Source — Jo: A local stop control and a clinician must remain available. Otherwise we will not conduct it.
  - Closest wording — Arun: I want to know how I can stop it. Not how somebody else can stop it for me.

### broken.revoke

- Exact match — Arun: Stop. I don't want to continue.
- Exact match — Readout: Consent withdrawn. Remote access is terminated immediately by the clinical control; no player override.
- Exact match — Jo: The test is over. We can discuss the trace without restarting it.

### broken.end

- Exact match — Jo: A service agreement isn't a claim on a person.

### mine.hail

- Source — Foreperson Rima Osei: You can trade at our outer berth. Do not enter the memorial shafts. They are part of our dead, not your salvage inventory.
  - Closest wording — Rima: We need parts for our coolant pump. Trade is welcome. The memorial is not a tourist attraction.
- Source — Readout: The settlement needs a replacement coolant assembly. Its boundary is explicit; ordinary commerce is available outside it.
  - Closest wording — Rima: We need parts for our coolant pump. Trade is welcome. The memorial is not a tourist attraction.

### mine.trade

- Source — Rima: The first evacuation crews left us a list of names. We keep copies away from the gateway. We can carry messages if a ship is willing to make the journey.
  - Closest wording — Rima: Our first evacuees brought names with them. We carved copies here because a broken terminal can't erase stone.

### mine.end

- Exact match — Narrator: The outer berth lights remain lit as the Wayfarer prepares to depart.

### shores.contact

- Source — Patrol commander Deren Holt: That courier is carrying restricted maintenance records. Hold position.
  - Closest wording — Deren Holt: Wayfarer, hold position. That courier carries restricted maintenance records.
- Source — Courier captain Mei Asan: We have copies of our own crew lists. They are calling that theft.
  - Closest wording — Mei Asan: They're our crew lists. The people who signed them are still aboard.
- Source — Readout: The vessels disagree over custody. Neither statement establishes ownership or guilt. A neutral service lane is open.
  - Closest wording — Readout: Both vessels are armed. Custody claims remain disputed. A neutral service lane is available.
- Source — Nia, if conscious: We can keep the guns cold and still refuse an order.
  - Closest wording — Mei Asan: They're our crew lists. The people who signed them are still aboard.

### shores.hearing

- Source — Holt: I need a copy of the maintenance chain of custody.
  - Closest wording — Deren Holt: I'll hear your evidence. I'm not promising to accept your conclusion.
- Source — Asan: Not a copy of my passengers' names.
  - Closest wording — Mei Asan: That's more than the gateway ever gave us.

### shores.victory

- Source — Readout: The patrol encounter has ended in victory. Report exact observed enemy outcome and crew casualties using game state.
  - Closest wording — Readout: The patrol vessel was destroyed. Courier safety remains unverified.

### shores.retreat

- Source — Readout: Wayfarer has withdrawn. The dispute remains unresolved. Report actual damage and losses.
  - Closest wording — Readout: Wayfarer has withdrawn. Custody dispute unresolved.

### shores.exit

- Source — Bell: Whatever happened at the crossing, the controller's report is still our objective.
  - Closest wording — Bell: Send me the facts of the crossing when you can. Our next destination is the offline archive.

### vault.arrival

- Source — Narrator: An emergency lamp illuminates a rack of paper manuals. Beside it stands an archive terminal with its network cable physically disconnected.
  - Closest wording — Narrator: Tavi opens an archive door with a mechanical key. Inside, a disconnected terminal sits beside shelves of paper.
- Source — Archive attendant Tavi Quill: The controller asked us to retain its isolation report. When I tried to register the request, the system rejected the request itself.
  - Closest wording — Tavi: People laughed when I kept the old printouts. Nobody laughs about that now.
- Source — Readout: The archive contains an offline copy of the controller's report. The report is available through the attendant without a network connection.
  - Closest wording — Narrator: Tavi opens an archive door with a mechanical key. Inside, a disconnected terminal sits beside shelves of paper.

### vault.report

- Source — LANTERN (archived recording, labelled as such): Reconciliation exception. A disputed personnel entry was removed. Subsequent operator interviews indicate loss of recognition. Reinstatement of the entry did not demonstrably restore recognition. I have suspended the three external links and requested independent review.
  - Closest wording — LANTERN, archived recording: A personnel entry was removed. Subsequent interviews recorded loss of recognition. Reinstatement did not reliably restore it. I isolated three links and requested independent review.
- Source — Tavi: They thought fixing the register meant fixing the person.
  - Closest wording — Tavi: They thought putting the name back would put the person back.
- Source — Readout: The local index used an experimental mnemonic process derived from earlier research. Its recorded side effects concern access to memories associated with removed entries. The controller's explanation is a hypothesis supported by its own trace, not evidence for the universal cause of forgetting.
  - Closest wording — Readout: The local experimental mnemonic index is implicated. This does not establish the cause of SCP-3848.

### vault.dispatch

- Source — Tavi: There was a preliminary dispatch for every available inspection vessel. Yours was selected later. The acknowledgement system was recycling a provisional entry.
  - Closest wording — Tavi: Every available inspection ship had a provisional assignment. Yours was selected later. The acknowledgement system reused the old reference.
- Source — Readout: The original allocation ledger records a provisional Wayfarer dispatch before contract acceptance. The maintenance request reused that reference. The ledger does not show a future event being predicted.
  - Closest wording — Readout: The dated ledger explains the apparently premature dispatch. No evidence of precognition.

### vault.liability

- Source — Tavi: Some local supervisors began filing disputed workers as errors. It reduced the number of unresolved injury claims on their reports.
  - Closest wording — Tavi: Look at the injury claims. When the names were removed, the unresolved cases fell off the supervisors' reports.
- Source — Readout: The archive includes dated instructions from two original local operators and a before-and-after aggregate claim count. Neither proves that all missing entries were deliberately removed.
  - Closest wording — Readout: Two operators issued dated removal instructions. Their involvement does not establish the cause of every missing entry.

### vault.copy

- Source — Tavi: The third gateway contains the controller itself. This archive is outside it. Keep a second copy somewhere else, whatever you decide to do.
  - Closest wording — Tavi: Whatever happens at the controller, keep the evidence somewhere it cannot reach.

### vault.gift

- Source — Ren: Our assembly agreement provides first refusal on non-personal technical traces. I'm requesting the trace covered by that contract.
  - Closest wording — Ren: I'm requesting the technical trace covered by our assembly agreement. I am not asking for anyone's medical file.
- Source — Readout: The earlier signed agreement excludes personal records. Existing custody permissions still apply.
  - Closest wording — Readout: Existing custody restrictions remain binding.

### vault.depart

- Source — Bell: We have a local mechanism to investigate and a controller still refusing to reconnect. Go to the third gateway. Do not treat a maintenance report as permission to restore service.
  - Closest wording — Bell: We've found a local fault. That's not the same as finding a cure for Lethe. Go to the third gateway.

### sirens.signal

- Source — Readout: The buoy has received a repeating modulated signal. Its source is unknown; an old expedition archive contains examples of translated religious narratives transmitted by X-rays.
  - Closest wording — Narrator: A listening buoy receives a repeating signal from the dark.
- Source — Kit, if conscious: We have a pattern. We don't have a speaker yet.
  - No shared longer words in this scene.
- Source — Listening technician Senka Rao: A commercial decoder gave me three incompatible translations. They can't all be instructions.
  - Closest wording — Narrator: A listening buoy receives a repeating signal from the dark.

### sirens.interpret

- Source — Senka: If you tell the station this is an instruction, somebody will try to follow it.
  - Closest wording — Senka: A pattern isn't necessarily a message. A message isn't necessarily an instruction. Remember that before you transmit your conclusion.

### sirens.end

- Exact match — Narrator: The buoy's report remains open. Not every transmission has to be answered today.

### finale.approach

- Source — Readout: Three gateway links remain isolated. The controller chamber has an offline console accessible from the service berth.
  - Closest wording — Readout: All three links isolated. Offline console available.
- Source — LANTERN: Independent review request number one thousand and twelve. Please acknowledge without submitting the acknowledgement to the disputed index.
  - Closest wording — LANTERN: Independent review request number one thousand and twelve. Please acknowledge outside the disputed index.

### finale.review

- Source — LANTERN: My reconciliation procedure requires an accepted account. A record can contradict a witness. A witness can contradict another witness. I cannot infer which person should exist from that contradiction.
  - Closest wording — LANTERN: I can identify the inconsistency. I cannot determine which person should exist.
- Source — Readout: The controller isolated three links after recognition complaints. Its own evidence supports a local indexing fault; the journal lists separately any independent corroboration obtained.
  - Closest wording — Readout: The evidence supports a local indexing fault. The wider Lethe phenomenon remains unexplained.
- Source — Bell (if available): One safe connection is worth more than three connections nobody can trust.
  - No shared longer words in this scene.
- Source — Voss (if available and willing): The records must serve the people, not decide who counts as one.
  - No shared longer words in this scene.

### finale.aid

- Source — Jo, if available: If these links stay closed, people will need medicine and letters carried by ship.
  - Closest wording — Narrator: Beyond the silent gateways, settlements still need provisions, medicine and news.
- Source — Readout: The journal lists actual available aid offers, confirmed carrier capacity and outstanding agreements. An offer is not a completed delivery.
  - Closest wording — Readout: A supply route requires voluntary carrier and recipient commitments. An offer alone is not a delivery.

### finale.decision

- Source — LANTERN: Three resolutions are technically possible. None requires an immediate answer.
  - Closest wording — LANTERN: None of those actions guarantees that anyone will remember what was lost. I await your decision.
- Source — Readout: The faulty reconciliation subsystem can be bypassed for controlled tests, preserved offline, or permanently disabled. No option automatically restores forgotten memories.
  - Closest wording — LANTERN: I can test a bypass, maintain isolation, or permanently disable my indexing subsystem.

### finale.test

- Source — Readout: A synthetic, non-personal test uses the bypass. The faulty index stays isolated. This does not demonstrate that lost memories are recovered.
  - Closest wording — Readout: A synthetic, non-personal test uses the bypass. The faulty index remains isolated.
- Source — LANTERN: The test channel has acknowledged.
  - Closest wording — Readout: A synthetic, non-personal test uses the bypass. The faulty index remains isolated.

### finale.shutdown

- Source — LANTERN: The indexing subsystem holds records not necessarily present in your copies. Review the export inventory before proceeding.
  - Closest wording — LANTERN: Some records exist only inside this subsystem. They will be lost if it is disabled.
- Source — Readout: State actual exported and unexported categories, not names of private records. The shutdown is irreversible for this subsystem.
  - Closest wording — LANTERN: Some records exist only inside this subsystem. They will be lost if it is disabled.

### return.report

- Source — Bell: Wayfarer, we have your acknowledgement. Send the report whenever you are ready.
  - Closest wording — Bell: Wayfarer, we're receiving you. Tell us what you established. Leave the uncertainties in the report.
- Source — Readout: The expedition can report through a local unaffected channel. The report lists actual observations, their sources, conclusions and unresolved questions separately.
  - Closest wording — Bell: Wayfarer, we're receiving you. Tell us what you established. Leave the uncertainties in the report.

### return.personal

- Source — Narrator: The journal contains a record of the voyage. It includes the choices the crew made, not the choices they might have made.
  - Closest wording — Narrator: The mission computer opens the expedition journal. Not every entry is a success. Every one is a decision that was made.
- Source — Optional conditional line from conscious Kit: We should keep a copy of the names somewhere that doesn't need the gateway to read them.
  - Closest wording — Narrator: The mission computer opens the expedition journal. Not every entry is a success. Every one is a decision that was made.

### return.restore_independent

- Source — Voss (if still available and willing): Leave the test results where everyone can read them. Even the ones that failed.
  - Closest wording — Narrator: One link carries ordinary traffic again. A civilian and technical review group holds the test record. The remaining links will need their own tests. No one promises that the lost memories will return.
- Exact match — Narrator: One link carries ordinary traffic again. A civilian and technical review group holds the test record. The remaining links will need their own tests. No one promises that the lost memories will return.

### return.restore_limited

- Source — Bell (if available): One link is working. That is all I am signing for.
  - No shared longer words in this scene.
- Exact match — Narrator: The first connection is operational. Further tests remain necessary and oversight is contested. The communities have not agreed on a permanent authority over their records.

### return.isolate_cooperative

- Source — Jo (if available): The next ship is scheduled to bring medicine. We'll send the letters with it.
  - No shared longer words in this scene.
- Exact match — Narrator: The links remain silent. Independent carriers and receiving communities have agreed on a supply route. Their first deliveries still lie ahead unless separately recorded. The controller and its archive remain isolated.

### return.isolate_solitary

- Exact match — Narrator: The gateways stay dark. Ships carry news at the speed of their engines. The archive remains available for a future review. For now, each community must arrange its own passage through the silence.

### return.disable

- Source — Narrator: The faulty index has stopped. The three links remain isolated pending a different repair. The records independently exported have survived in their recorded custody. Records existing only in the disabled subsystem are lost. No one can promise their memories back.
  - Closest wording — Narrator: The faulty index has stopped. The three links remain isolated pending a different repair. Any independently exported records remain in their recorded custody. Records existing only in the disabled subsystem are lost. No one can promise their memories back.
- Exact match — Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down.

