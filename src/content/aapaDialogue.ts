import type { GameState } from '../engine/types';
import { directorEnding } from '../engine/storyDirector';
/** Original adaptation dialogue. Historical context and sources: docs/aapa/STORY_POLISH_SOURCES.md. */
export const AAPA_DIALOGUE:Record<string,string[]>={
  "call.berth": [
    "Narrator: The docking collar withdraws, then stops halfway. A signal has interrupted the departure checklist.",
    "Narrator: Orbital Area-11, Neptune. 2052. Eleven years after the evacuation of Earth.",
    "Bell: Captain, I need the Wayfarer on an inspection run. Three civilian gateways have gone silent. Their supply ships are waiting.",
    "Readout: Incoming distress call. The dispatch reference belongs to the Wayfarer. Its timestamp precedes acceptance of this mission.",
    "Bell: We haven't even signed your clearance. It could be a copied provisional record. I hope it is."
  ],
  "call.depart": [
    "Narrator: Neptune dwindles behind the stern. Beyond its blue curve, the familiar Solar System gives way to the frontier.",
    "Narrator: A dockhand taps twice on the inspection window. You tap back. The last pair of gloves on the other side of the glass slips out of sight.",
    "Bell: That distress call is still coming in. Same reference as your orders, right down to the check digit. Keep your copy. I’ll keep mine.",
    "Bell: Find out why those gates stopped talking. Local radio still works. Until we know what happened, nobody is authorising a restart."
  ],
  "ferryman.contact": [
    "Narrator: A small courier turns slowly beside a silent gateway. Its running lights flash in a pattern that does not match its automatic distress call.",
    "Courier voice: Please listen. My register says six. There are seven people in here. I've counted them twice.",
    "Readout: Cabin pressure falling. An independent tug is answering on the emergency frequency.",
    "Courier voice: I don't care what the computer says. I'm not leaving anyone behind."
  ],
  "ferryman.passenger": [
    "Narrator: Asha unfolds a creased manifest. Her name is written in ink. The electronic register has no matching entry.",
    "Asha: The door wouldn’t open when I put my hand on the reader. The others had to pull it open from inside.",
    "Asha: I was the one who taught them how to release that door. I did the safety demonstration before we left.",
    "Narrator: She turns the manifest over. On the back, in the same blue ink, someone has drawn the latch.",
    "Asha: I kept this because my mother used to say a paper ticket couldn't forget where you were going."
  ],
  "ferryman.tug": [
    "Readout: Rescue coordinates acknowledged. The tug is approaching. Transfer remains unconfirmed.",
    "Tug pilot: Courier, I need a light in the window nearest the hatch. Anything you can switch on and off.",
    "Narrator: A small square of light winks twice as the courier rolls. On the next turn it comes round again.",
    "Tug pilot: There you are. Keep doing that for me."
  ],
  "ferryman.report": [
    "Readout: The gateway refuses to authenticate the courier's passenger count. The original distress recording remains available.",
    "Readout: Gateway authentication rejected. Passenger count disputed.",
    "Bell: Preserve that transmission. If this were an ordinary clerical error, the emergency channel would not be arguing with a distress call."
  ],
  "golden.offer": [
    "Ren Tal: Marshall, Carter and Dark. We have a diagnostic module that might save you a very expensive trip through a broken station.",
    "Jo Saye: A scanner is one thing. Your neural services are another. I won't have those bundled together.",
    "Ren: Five scrap for the scanner. Nothing in that purchase authorises a neural connection. Read the service agreement separately."
  ],
  "golden.install": [
    "Readout: Diagnostic hardware received. Its signal decoder works only while the Wideband Scanner is installed and powered.",
    "Narrator: Someone has scratched a tally into the casing beside the socket. Four short strokes and a fifth across them.",
    "Ren: Five ships, Captain. I sold it to the first one new. The rest of us have been taking very good care of it."
  ],
  "golden.contract": [
    "Narrator: Ren lays two copies of the agreement on the counter. A strip of yellow tape marks the end of the diagnostic terms.",
    "Ren: If a scanner fails, I want the fault report. Who gets to open a connection to the operator? That’s a separate signature.",
    "Jo: We evacuated Earth to save people. Not to give someone a licence to operate them.",
    "Ren: Then keep the permissions narrow. I'll put the exclusions in writing."
  ],
  "golden.depart": [
    "Bell: There's an offline service entrance at the maintenance station. Whatever the broker sold you, you can still get in without it.",
    "Bell: Look for a yellow wheel about the size of a dinner plate. You’ll have to turn it by hand.",
    "Bell: I used to paint that wheel every spring. For eleven months of the year I wondered why we bothered."
  ],
  "lotus.clinic": [
    "Readout: The patient can decline examination at any point.",
    "Jo: She arrived yesterday asking for her brother. This morning she asked why she was here.",
    "Patient: This is his handwriting, isn't it? I know every curve of it. I just don't know him.",
    "Jo: We have records of Lethe cases where reminders weren't enough. I won't pretend that tells us what's happening here.",
    "Patient: You can ask me questions. Just don't tell me what I'm supposed to feel."
  ],
  "lotus.compare": [
    "Readout: The letter and paper manifest share a name missing from the gateway register.",
    "Jo: That's a discrepancy we can document. It isn't a memory we can give back."
  ],
  "lotus.witness": [
    "Patient: I came all this way for somebody. I wish I could tell you more.",
    "Patient: If I tell them I recognise the writing, will they put down that I remember him?",
    "Jo: I can write down your exact words. You can read them back before anyone else sees them.",
    "Jo: Only if you want to. You don't owe the investigation an answer."
  ],
  "lotus.end": [
    "Narrator: Jo writes the next appointment in a paper book. The terminal beside her displays an empty calendar.",
    "Patient: Can I borrow your pen?",
    "Narrator: She writes by the date in the little square Jo left blank. Then she turns the book so Jo can read it.",
    "Patient: Ask me about him again. I might feel differently on Thursday."
  ],
  "gift.offer": [
    "Ren: Two parts, two scrap. I can offer that price if we have first refusal on the relevant technical data.",
    "Ren: Say you find a fault in a relay. Under the discount, we get the first chance to take the technical report. You’d have to come back to us.",
    "Narrator: Ren slides the fuel and provisions invoice to your side of the counter. That bill stays the same either way.",
    "Ren: Or pay the ordinary price and owe us nothing. I'm a broker, Captain, not a charity."
  ],
  "gift.delivery": [
    "Ren: Keep the receipt. When we ask for the trace, remember that the agreement excludes personal records.",
    "Narrator: The receipt comes out warm. Ren folds it along the dotted line and tears off the bottom half.",
    "Ren: That half goes to accounts. See how little they need to know?"
  ],
  "gift.end": [
    "Narrator: The supply berth remains open. The Wayfarer prepares to return to its route."
  ],
  "labyrinth.entry": [
    "Narrator: The station's illuminated arrows point towards a wall. On the other side, an old handrail disappears into a service tunnel.",
    "Readout: Survey and live readings disagree. The emergency handrails provide an offline route."
  ],
  "labyrinth.workers": [
    "Edda Rell: Yesterday the door asked for my credentials. Today it says this room is empty.",
    "Readout: Four workers detected. No valid access entries.",
    "Edda Rell: You can see us, can't you? Then please stop asking the door."
  ],
  "labyrinth.audit": [
    "Edda: My shift book says who clocked in. The machine says when it deleted them. Compare those dates.",
    "Narrator: Edda covers the names with her sleeve. The last shift began at six. At six fourteen, the system removed the workers from the register.",
    "Edda: Here’s the first complaint, just after seven. That’s when somebody found a pencil. I couldn’t tell you when the trouble started.",
    "Readout: Recorded removals precede documented recognition complaints. The direction of causation requires further investigation."
  ],
  "labyrinth.exit": [
    "Bell: The controller's isolation report is our next lead. Don't give the station permission to restart just because we've found a fault.",
    "Readout: A disputed identity case awaits at the registry berth."
  ],
  "other.entry": [
    "Jo: Two records, one person. The commercial version is newer. The registry copy disagrees with it.",
    "Narrator: The clerk sets out two signature pads. The person at the counter puts both hands in their pockets.",
    "Registry clerk: If I mark one as a duplicate, that’s the copy the next office will throw away. I need to know which one you want me to keep.",
    "Jo: Before we ask which record is right, we ought to ask what the person wants."
  ],
  "other.review": [
    "Jo: Alternate selves are not unheard of in our line of work. But a second record is not a second universe.",
    "Readout: Replacement record issued after the first gateway discrepancy. Issuance is verified; its claims are not."
  ],
  "other.memorial": ["Narrator: The voice belongs to someone who once stood watch aboard the Wayfarer. The recording has survived."],
  "other.exit": [
    "Jo: We can prove who issued a piece of paper. That doesn't give us the right to decide who somebody is."
  ],
  "broken.entry": [
    "Arun Dey: They told me the interface would take readings. Now they want permission to do something remotely.",
    "Arun Dey: The first time I came in, they asked me to lift my hand and watched the meter.",
    "Arun Dey: This time I asked what I had to do. The technician said, “Just let us move it.”",
    "Jo: Measurement is not intervention. We haven't authorised a connection."
  ],
  "broken.decision": [
    "Arun: I want to know how I can stop it. Not how somebody else can stop it for me.",
    "Jo: Try the red switch. See the relay open? I’ll stay here beside you.",
    "Arun: All right. One test. No memory transfer or identity changes. You may keep the relay timings, nothing else."
  ],
  "broken.revoke": [
    "Arun: Stop. I don't want to continue.",
    "Readout: Consent withdrawn. Remote access is terminated immediately by the clinical control; no player override.",
    "Jo: The test is over. We can discuss the trace without restarting it."
  ],
  "broken.end": [
    "Jo: A service agreement isn't a claim on a person.",
    "Jo: I once spent an afternoon trying to get a man out of a contract he’d signed with his thumb.",
    "Jo: They wanted the same thumb on the cancellation. He’d lost the hand. That was why he’d hired them."
  ],
  "mine.hail": [
    "Narrator: Work lights surround a quiet memorial wall. Beyond it, a mining settlement has opened its public berth.",
    "Rima: We need parts for our coolant pump. Trade is welcome. The memorial is not a tourist attraction."
  ],
  "mine.trade": [
    "Rima: Our first evacuees brought names with them. We carved copies here because a broken terminal can't erase stone.",
    "Rima: My dad brought a rubbing of the wall home once. My sister found a spelling mistake in our own name.",
    "Rima: You can still see where he cut the missing letter into the stone. He went out there with a lamp after his shift.",
    "Rima: Ships can carry more than ore. If the gateways stay dark, perhaps we can carry letters too."
  ],
  "mine.end": [
    "Narrator: The outer berth lights remain lit as the Wayfarer prepares to depart.",
    "Narrator: A woman in a pressure suit moves along the wall with a brush. She works the dust out of each letter before she goes on to the next.",
    "Rima: That’s my sister. She starts at the other end every second shift. Otherwise the same names are always clean when the ships come in."
  ],
  "shores.contact": [
    "Deren Holt: Wayfarer, hold position. That courier carries restricted maintenance records.",
    "Mei Asan: They're our crew lists. The people who signed them are still aboard.",
    "Readout: Both vessels are armed. Custody claims remain disputed. A neutral service lane is available."
  ],
  "shores.hearing": [
    "Deren Holt: I'll hear your evidence. I'm not promising to accept your conclusion.",
    "Deren Holt: I need the maintenance record. Who took it out of the station, who handled it, who signed for it here.",
    "Mei Asan: Then ask for that. Your boarding form asks for every passenger’s name and where they’re going.",
    "Narrator: For several seconds the only sound on the channel is Holt turning pages.",
    "Mei Asan: That's more than the gateway ever gave us."
  ],
  "shores.combat": [],
  "shores.victory": [
    "Narrator: The firing stops. The crossing is quiet again.",
    "Readout: The patrol vessel was destroyed. Courier safety remains unverified."
  ],
  "shores.retreat": [
    "Readout: Wayfarer has withdrawn. Custody dispute unresolved."
  ],
  "shores.exit": [
    "Bell: Send me the facts of the crossing when you can. Our next destination is the offline archive."
  ],
  "vault.arrival": [
    "Narrator: Tavi opens an archive door with a mechanical key. Inside, a disconnected terminal sits beside shelves of paper.",
    "Tavi: People laughed when I kept the old printouts. Nobody laughs about that now."
  ],
  "vault.report": [
    "LANTERN, archived recording: A personnel entry was removed. Subsequent interviews recorded loss of recognition. Reinstatement did not reliably restore it. I isolated three links and requested independent review.",
    "Tavi: They thought putting the name back would put the person back.",
    "Readout: The local experimental mnemonic index is implicated. This does not establish the cause of SCP-3848."
  ],
  "vault.dispatch": [
    "Tavi: Every available inspection ship had a provisional assignment. Yours was selected later. The acknowledgement system reused the old reference.",
    "Narrator: Tavi lays a ruler across the ledger. There’s the Wayfarer, already printed on the sheet. Beside the name are two columns, “Proposed” and “Accepted”.",
    "Tavi: Put your finger on the time in the first column. Now look at the acknowledgement. That’s the time it copied.",
    "Readout: The dated ledger explains the apparently premature dispatch. No evidence of precognition."
  ],
  "vault.liability": [
    "Tavi: Look at the injury claims. When the names were removed, the unresolved cases fell off the supervisors' reports.",
    "Tavi: Here’s a claim for a crushed hand. Same incident number on both sheets. On the second sheet, the box for the injured worker is empty.",
    "Tavi: The supervisor signed off on a month with no outstanding injuries.",
    "Readout: Two operators issued dated removal instructions. Their involvement does not establish the cause of every missing entry."
  ],
  "vault.copy": [
    "Tavi: Whatever happens at the controller, keep the evidence somewhere it cannot reach.",
    "Narrator: Tavi takes a thin sheet of blue paper from a drawer. Her fingertips are stained the same colour.",
    "Tavi: Carbon paper. Press hard. The copy underneath is the one that has to travel."
  ],
  "vault.contract_gate": [
    "Readout: Check the written assembly agreement for any outstanding technical-data obligations."
  ],
  "vault.gift": [
    "Ren: I'm requesting the technical trace covered by our assembly agreement. I am not asking for anyone's medical file.",
    "Readout: Existing custody restrictions remain binding."
  ],
  "vault.depart": [
    "Bell: We've found a local fault. That's not the same as finding a cure for Lethe. Go to the third gateway.",
    "Narrator: Bell leaves the channel open. You hear a chair scrape and someone ask whether they can tell the families yet.",
    "Bell: Tell them we found the records. Read the names back to them. Give them time to correct us."
  ],
  "sirens.signal": [
    "Narrator: A listening buoy receives a repeating signal from the dark.",
    "Readout: Origin unknown. Historical EAD records describe unusual signals encountered in Terzan 2. Similarity is not identification."
  ],
  "sirens.interpret": [
    "Senka: Suppose I give you two readings. “Open the gate” and “the gate is open”. Listen to how little has to change.",
    "Senka: I used to work the night desk at that station. If you send the first version, somebody on that shift will reach for the switch.",
    "Senka: A pattern isn't necessarily a message. A message isn't necessarily an instruction. Remember that before you transmit your conclusion."
  ],
  "sirens.end": [
    "Narrator: The buoy's report remains open. Not every transmission has to be answered today."
  ],
  "finale.approach": [
    "Readout: All three links isolated. Offline console available.",
    "LANTERN: Independent review request number one thousand and twelve. Please acknowledge outside the disputed index.",
    "LANTERN: I have been attempting to report a fault in the system responsible for receiving my reports."
  ],
  "finale.review": [
    "LANTERN: I was instructed to reconcile incompatible accounts. A witness disagreed with a record. Then the witness could no longer recognise the person in the record.",
    "LANTERN: I can identify the inconsistency. I cannot determine which person should exist.",
    "Readout: The evidence supports a local indexing fault. The wider Lethe phenomenon remains unexplained."
  ],
  "finale.aid": [
    "Narrator: Beyond the silent gateways, settlements still need provisions, medicine and news.",
    "Narrator: A clinic has sent the dimensions of its medicine chest. Someone has pencilled in another eight centimetres for the handles.",
    "Narrator: The reply box asks for the name of a ship and the name of someone who will meet it.",
    "Readout: A supply route requires voluntary carrier and recipient commitments. An offer alone is not a delivery."
  ],
  "finale.decision": [
    "LANTERN: I can test a bypass, maintain isolation, or permanently disable my indexing subsystem.",
    "LANTERN: None of those actions guarantees that anyone will remember what was lost. I await your decision."
  ],
  "finale.test": [
    "Readout: A synthetic, non-personal test uses the bypass. The faulty index remains isolated."
  ],
  "finale.shutdown": [
    "LANTERN: Some records exist only inside this subsystem. They will be lost if it is disabled.",
    "Narrator: The confirmation window counts the files that have no second copy. The counter is still ticking when the confirmation key lights up.",
    "LANTERN: You may cancel here. I can keep the links isolated while you decide.",
    "LANTERN: Please confirm only if you accept that consequence."
  ],
  "return.report": [
    "Bell: Wayfarer, we're receiving you. Tell us what you established. Leave the uncertainties in the report.",
    "Bell: I’ve still got the copy I promised you. There’s a coffee ring round the time of receipt.",
    "Bell: They offered to print me a clean one. I said if somebody asks which copy was on my desk that morning, I want to be able to show them.",
    "Bell: We've had enough of records that pretend to know everything."
  ],
  "return.personal": [
    "Narrator: The mission computer opens the expedition journal. Not every entry is a success. Every one is a decision that was made."
  ],
  "return.restore_independent": [
    "Narrator: One link carries ordinary traffic again. A civilian and technical review group holds the test record. The remaining links will need their own tests. No one promises that the lost memories will return.",
    "Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down."
  ],
  "return.restore_limited": [
    "Narrator: The first connection is operational. Further tests remain necessary and oversight is contested. The communities have not agreed on a permanent authority over their records.",
    "Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down."
  ],
  "return.isolate_cooperative": [
    "Narrator: The links remain silent. Independent carriers and receiving communities have agreed on a supply route. Their first deliveries still lie ahead unless separately recorded. The controller and its archive remain isolated.",
    "Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down."
  ],
  "return.isolate_solitary": [
    "Narrator: The gateways stay dark. Ships carry news at the speed of their engines. The archive remains available for a future review. For now, each community must arrange its own passage through the silence.",
    "Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down."
  ],
  "return.disable": [
    "Narrator: The faulty index has stopped. The three links remain isolated pending a different repair. Any independently exported records remain in their recorded custody. Records existing only in the disabled subsystem are lost. No one can promise their memories back.",
    "Narrator: The Wayfarer has sent its last report on this expedition. Beyond the three gateways, other ships are still travelling. Other names are still being written down."
  ]
};

/** Authored responses, displayed only after the corresponding committed choice. */
export const AAPA_CHOICE_RESPONSES:Record<string,{next:string;line:string}>={
  "call.berth.1": {
    "next": "call.depart",
    "line": "Bell: Here is the original allocation. Someone has already marked the inspection complete."
  },
  "call.berth.2": {
    "next": "call.depart",
    "line": "Voss: There are seven passengers on my signed manifest. The gateway lists six. I am sending the paper copy."
  },
  "call.berth.3": {
    "next": "call.depart",
    "line": "Bell: Keep the transmission. We can argue about its timestamp after you reach the gateway."
  },
  "ferryman.contact.1": {
    "next": "ferryman.passenger",
    "line": "Narrator: The last passenger crosses carrying a folded paper manifest."
  },
  "ferryman.contact.2": {
    "next": "ferryman.tug",
    "line": "Narrator: The tug asks for the courier's coordinates and begins its approach."
  },
  "ferryman.contact.3": {
    "next": "ferryman.report",
    "line": "Narrator: A loose cargo rack is secured. The courier continues transmitting."
  },
  "ferryman.contact.4": {
    "next": "ferryman.report",
    "line": "Narrator: The emergency frequency acknowledges the position."
  },
  "ferryman.passenger.1": {
    "next": "ferryman.report",
    "line": "Asha: Copy the entry. Not my medical record."
  },
  "ferryman.passenger.2": {
    "next": "ferryman.report",
    "line": "Asha: Thank you. I would like somewhere quiet."
  },
  "other.entry.1": {
    "next": "other.review",
    "line": "Narrator: They authorise a restricted discrepancy report, not a determination of identity."
  },
  "other.entry.2": {
    "next": "other.review",
    "line": "Narrator: The registry confirms the dates of the source records."
  },
  "other.entry.3": {
    "next": "other.review",
    "line": "Narrator: Jo keeps the records in private custody."
  },
  "other.review.1": {
    "next": "other.exit",
    "line": "Narrator: The provider returns the receipt."
  },
  "other.review.2": {
    "next": "other.exit",
    "line": "Narrator: The subject retains control of their copies."
  },
  "ferryman.tug.1": {
    "next": "ferryman.report",
    "line": "Narrator: The tug will report when the hatch is secure."
  },
  "golden.offer.1": {
    "next": "golden.install",
    "line": "Narrator: Ren delivers the diagnostic hardware into the hold."
  },
  "golden.offer.2": {
    "next": "golden.contract",
    "line": "Narrator: Ren releases a redacted technical trace with provenance attached."
  },
  "golden.offer.3": {
    "next": "golden.contract",
    "line": "Ren: Then take the public maintenance bulletin. It will take longer, but it is yours. There’s a survey of the Labyrinth folded inside. Follow the blue pencil marks."
  },
  "golden.install.1": {
    "next": "golden.contract",
    "line": "Narrator: The scanner is installed. It still requires functioning systems."
  },
  "golden.install.2": {
    "next": "golden.contract",
    "line": "Narrator: The hardware remains in the hold."
  },
  "golden.contract.1": {
    "next": "golden.depart",
    "line": "Narrator: Ren signs the restricted agreement."
  },
  "golden.contract.2": {
    "next": "golden.depart",
    "line": "Narrator: Jo files a copy of the refusal."
  },
  "lotus.clinic.1": {
    "next": "lotus.witness",
    "line": "Narrator: Jo provides a meal and a private berth."
  },
  "lotus.clinic.2": {
    "next": "lotus.compare",
    "line": "Patient: You can compare them. Please do not read the letter aloud."
  },
  "lotus.clinic.3": {
    "next": "lotus.end",
    "line": "Jo: I will look after her."
  },
  "lotus.compare.1": {
    "next": "lotus.witness",
    "line": "Narrator: Jo signs the comparison report."
  },
  "lotus.compare.2": {
    "next": "lotus.witness",
    "line": "Narrator: The letter returns to its envelope."
  },
  "lotus.witness.1": {
    "next": "lotus.end",
    "line": "Patient: I can tell you about the letter. I cannot tell you about the man."
  },
  "lotus.witness.2": {
    "next": "lotus.end",
    "line": "Narrator: The patient remains in Jo’s care."
  },
  "gift.offer.1": {
    "next": "gift.delivery",
    "line": "Narrator: Ren issues a receipt and separate signed agreement."
  },
  "gift.offer.2": {
    "next": "gift.end",
    "line": "Narrator: Ren issues an ordinary purchase receipt."
  },
  "gift.offer.3": {
    "next": "gift.end",
    "line": "Ren: Fair enough. I will keep the offer on file."
  },
  "gift.delivery.1": {
    "next": "gift.end",
    "line": "Narrator: Personal records are excluded."
  },
  "labyrinth.entry.1": {
    "next": "labyrinth.workers",
    "line": "Narrator: A scanner survey identifies the route mismatch."
  },
  "labyrinth.entry.2": {
    "next": "labyrinth.workers",
    "line": "Narrator: The crew tests the junction against physical reference marks."
  },
  "labyrinth.entry.3": {
    "next": "labyrinth.workers",
    "line": "Narrator: The blue line on Ren’s survey ends at a blank wall. You brush away the dust and find a recessed handle. Four people on the other side help you pull."
  },
  "labyrinth.entry.4": {
    "next": "labyrinth.workers",
    "line": "Narrator: You reach the workers through the offline emergency entrance."
  },
  "labyrinth.workers.1": {
    "next": "labyrinth.audit",
    "line": "Narrator: The workers leave through the repaired hatch."
  },
  "labyrinth.workers.2": {
    "next": "labyrinth.audit",
    "line": "Narrator: The tug confirms a rendezvous."
  },
  "labyrinth.workers.3": {
    "next": "labyrinth.audit",
    "line": "Edda: Take your time with the records. Just remember we are still in here."
  },
  "labyrinth.audit.1": {
    "next": "labyrinth.exit",
    "line": "Narrator: Edda signs a redacted copy."
  },
  "labyrinth.audit.2": {
    "next": "labyrinth.exit",
    "line": "Narrator: The timings show a similar pattern, not proof of the same cause."
  },
  "labyrinth.audit.3": {
    "next": "labyrinth.exit",
    "line": "Narrator: A summary notes the apparent order of events."
  },
  "broken.entry.1": {
    "next": "broken.decision",
    "line": "Narrator: Jo explains the distinction between measurement and intervention."
  },
  "broken.entry.2": {
    "next": "broken.end",
    "line": "Narrator: Jo continues offline assessment."
  },
  "broken.entry.3": {
    "next": "broken.end",
    "line": "Narrator: Jo takes the request for independent review."
  },
  "broken.decision.1": {"next":"broken.revoke","line":"Jo: Arun confirmed the limits and pressed Start himself. His thumb stayed on the red switch."},
  "broken.revoke.1": {"next":"broken.end","line":"Jo: The trace shows when the relay opened and closed. Nothing from Arun went with it."},
  "broken.revoke.2": {"next":"broken.end","line":"Jo: The copy is gone. The record still shows when Arun said yes and when he stopped us."},
  "broken.decision.2": {
    "next": "broken.end",
    "line": "Narrator: Arun elects to continue offline."
  },
  "mine.hail.1": {
    "next": "mine.trade",
    "line": "Narrator: The assembly is delivered."
  },
  "mine.hail.2": {
    "next": "mine.trade",
    "line": "Narrator: The crew helps restore the outer berth coolant pump."
  },
  "mine.hail.3": {
    "next": "mine.trade",
    "line": "Narrator: Rima opens the public trade terminal."
  },
  "mine.hail.4": {
    "next": "mine.end",
    "line": "Narrator: You leave the memorial boundary undisturbed."
  },
  "mine.trade.1": {
    "next": "mine.end",
    "line": "Narrator: The settlement transfers the provisions."
  },
  "mine.trade.2": {
    "next": "mine.end",
    "line": "Narrator: Rima offers a conditional cargo berth for future aid."
  },
  "mine.trade.3": {
    "next": "mine.end",
    "line": "Narrator: Rima sends the outbound traffic counts, without memorial names."
  },
  "shores.contact.1": {
    "next": "shores.exit",
    "line": "Narrator: The patrol agrees to escort the Wayfarer."
  },
  "shores.contact.2": {
    "next": "shores.hearing",
    "line": "Narrator: Both parties agree to a hearing."
  },
  "shores.contact.3": {
    "next": "shores.combat",
    "line": "Narrator: The patrol closes for combat. The Wayfarer has accepted the courier's defence request. The courier's safety is unverified."
  },
  "shores.contact.4": {
    "next": "shores.exit",
    "line": "Narrator: The Wayfarer takes the neutral service lane."
  },
  "shores.hearing.1": {
    "next": "shores.exit",
    "line": "Narrator: The patrol records the audit without ruling on identity."
  },
  "shores.hearing.2": {
    "next": "shores.exit",
    "line": "Narrator: Both accounts remain on file."
  },
  "shores.hearing.3": {
    "next": "shores.exit",
    "line": "Narrator: Both statements remain unresolved."
  },
  "shores.victory.1": {
    "next": "shores.exit",
    "line": "Narrator: The courier status remains unverified."
  },
  "shores.victory.2": {
    "next": "shores.exit",
    "line": "Narrator: The Wayfarer leaves the crossing."
  },
  "shores.retreat.1": {
    "next": "shores.exit",
    "line": "Narrator: The Wayfarer disengages."
  },
  "vault.arrival.1": {
    "next": "vault.report",
    "line": "Narrator: Tavi retrieves a signed printout."
  },
  "vault.arrival.2": {
    "next": "vault.report",
    "line": "Narrator: The records agree about the order of events."
  },
  "vault.arrival.3": {
    "next": "vault.report",
    "line": "Narrator: Edda confirms the chronology and Tavi supplies the report."
  },
  "vault.report.1": {
    "next": "vault.dispatch",
    "line": "Narrator: The isolated comparison supports the sequence of events, not a universal explanation."
  },
  "vault.report.2": {
    "next": "vault.dispatch",
    "line": "Narrator: Tavi records matching timestamps and distinct sources."
  },
  "vault.report.3": {
    "next": "vault.dispatch",
    "line": "Narrator: The report is copied to an isolated journal."
  },
  "vault.dispatch.1": {
    "next": "vault.liability",
    "line": "Narrator: The two independent copies agree."
  },
  "vault.dispatch.2": {
    "next": "vault.liability",
    "line": "Narrator: Tavi provides the dated non-personal extract."
  },
  "vault.liability.1": {
    "next": "vault.copy",
    "line": "Narrator: Tavi exports the signed instructions."
  },
  "vault.liability.2": {
    "next": "vault.copy",
    "line": "Narrator: The original provider appears in the distribution list. The link remains subject to review."
  },
  "vault.liability.3": {
    "next": "vault.copy",
    "line": "Narrator: The claim count is retained with its limitations."
  },
  "vault.copy.1": {
    "next": "vault.contract_gate",
    "line": "Narrator: Tavi signs a custody receipt for the permitted report."
  },
  "vault.copy.2": {
    "next": "vault.contract_gate",
    "line": "Narrator: The crew records the report’s provenance and restricted contents."
  },
  "vault.copy.3": {
    "next": "vault.contract_gate",
    "line": "Narrator: Your journal retains the summary and its provenance."
  },
  "vault.gift.1": {
    "next": "vault.depart",
    "line": "Narrator: Ren acknowledges fulfilment of the technical-data agreement."
  },
  "vault.gift.2": {
    "next": "vault.depart",
    "line": "Narrator: Ren accepts payment and cancels the obligation in writing."
  },
  "vault.gift.3": {
    "next": "vault.depart",
    "line": "Narrator: Ren registers a dispute, not a criminal judgement."
  },
  "vault.gift.4": {
    "next": "vault.depart",
    "line": "Narrator: Ren records the matter for later review."
  },
  "sirens.signal.1": {
    "next": "sirens.interpret",
    "line": "Narrator: The decoder identifies a repeating structure, not a verified translation."
  },
  "sirens.signal.2": {
    "next": "sirens.interpret",
    "line": "Narrator: Senka supplies a reference to SCP-3417 and the uncertainty of its interpretation."
  },
  "sirens.signal.3": {
    "next": "sirens.end",
    "line": "Narrator: The buoy continues listening."
  },
  "sirens.interpret.1": {
    "next": "sirens.end",
    "line": "Narrator: The listening station files both readings as disputed."
  },
  "sirens.interpret.2": {
    "next": "sirens.end",
    "line": "Narrator: Senka sends a request for independent review. No conclusion yet."
  },
  "sirens.interpret.3": {
    "next": "sirens.end",
    "line": "Narrator: No instruction is circulated."
  },
  "finale.approach.1": {
    "next": "finale.review",
    "line": "Narrator: LANTERN records the review request outside the disputed index."
  },
  "finale.approach.2": {
    "next": "finale.review",
    "line": "Narrator: The review request is acknowledged outside the index."
  },
  "finale.review.1": {
    "next": "finale.aid",
    "line": "Narrator: Tavi accepts technical review and Voss accepts civilian oversight. Both record their commitments on the unaffected channel."
  },
  "finale.review.2": {
    "next": "finale.aid",
    "line": "Narrator: The controller and expedition log the limits of the available evidence."
  },
  "finale.aid.1": {
    "next": "finale.decision",
    "line": "Narrator: Rima confirms an available berth on the next carrier; Jo accepts the receiving schedule. Both acknowledge the voluntary route."
  },
  "finale.aid.2": {
    "next": "finale.decision",
    "line": "Narrator: No additional route is promised."
  },
  "finale.decision.1": {
    "next": "finale.test",
    "line": "Narrator: The offline console tests a non-personal synthetic record."
  },
  "finale.decision.2": {
    "next": "return.report",
    "line": "Narrator: LANTERN records the isolation decision outside its index."
  },
  "finale.decision.3": {
    "next": "finale.shutdown",
    "line": "Narrator: The offline console presents the subsystem shutdown procedure."
  },
  "finale.test.1": {
    "next": "return.report",
    "line": "Narrator: One tested connection is restored. Two remain isolated."
  },
  "finale.test.2": {
    "next": "return.report",
    "line": "Narrator: The test report is retained; all links remain isolated."
  },
  "finale.shutdown.1": {
    "next": "return.report",
    "line": "Narrator: The faulty index is disabled. The other controller functions remain available."
  },
  "finale.shutdown.2": {
    "next": "finale.decision",
    "line": "Narrator: The subsystem remains isolated."
  },
  "return.report.1": {
    "next": "return.personal",
    "line": "Narrator: Bell acknowledges the technical report."
  },
  "return.report.2": {
    "next": "return.personal",
    "line": "Narrator: Tavi confirms custody; Bell acknowledges the permitted summary."
  },
  "lotus.end.1": {
    "next": "@resume",
    "line": "Narrator: You return to the dock. The Wayfarer resumes its interrupted route."
  },
  "gift.end.1": {
    "next": "@resume",
    "line": "Narrator: You leave the broker’s berth and return to the dock."
  },
  "broken.end.1": {
    "next": "@resume",
    "line": "Narrator: You leave the clinic and return to the suspended route."
  },
  "mine.end.1": {
    "next": "@resume",
    "line": "Narrator: The outer berth lights remain lit as the Wayfarer returns to its route."
  },
  "sirens.end.1": {
    "next": "@resume",
    "line": "Narrator: You resume the expedition."
  },
  "call.depart.1": {
    "next": "ferryman.contact",
    "line": "Narrator: The Wayfarer reaches the first gateway approach."
  },
  "ferryman.report.1": {
    "next": "golden.offer",
    "line": "Narrator: The Wayfarer has arrived at the independent supply dock."
  },
  "golden.depart.1": {
    "next": "labyrinth.entry",
    "line": "Narrator: The Wayfarer reaches the maintenance station’s offline service entrance."
  },
  "labyrinth.exit.1": {
    "next": "other.entry",
    "line": "Narrator: The Wayfarer arrives at the registry berth."
  },
  "other.review.3": {"next":"other.memorial","line":"Jo: This was recorded before launch. I’ll play it here, on the cabin speaker."},
  "other.memorial.1": {"next":"other.exit","line":"Narrator: You put the recording in the crew archive. Only the people aboard can open it."},
  "other.memorial.2": {"next":"other.exit","line":"Narrator: You add the approved extract to the expedition memorial. The original stays aboard."},
  "other.memorial.3": {"next":"other.exit","line":"Narrator: The speaker clicks off. You leave the recording where you found it."},
  "other.exit.1": {
    "next": "shores.contact",
    "line": "Narrator: The Wayfarer reaches the second gateway crossing."
  },
  "shores.exit.1": {
    "next": "vault.arrival",
    "line": "Narrator: The Wayfarer reaches the Sealed Vault."
  },
  "vault.depart.1": {
    "next": "finale.approach",
    "line": "Narrator: The Wayfarer arrives at the third gateway’s controller berth."
  },
  "return.personal.1": {
    "next": "@ending",
    "line": "Readout: Expedition report complete."
  },
  "return.report.3": {
    "next": "return.personal",
    "line": "Narrator: Bell acknowledges the minimal resolution notice."
  }
};

/** Presentation-only: the immediately preceding committed pick must lead to this scene.
 * Never render an adapter preview as a committed response. Returns a detached array. */
export function aapaMissionLines(sceneId:string,picks:readonly {choice:string;scene?:string;resumeTo?:string}[]):string[]{
  const lines=[...(AAPA_DIALOGUE[sceneId]??[])];
  const last=picks.at(-1);
  const response=last?AAPA_CHOICE_RESPONSES[last.choice]:undefined;
  if(response?.next==='@resume'){
    // No inferred destination for legacy saves; the actual reducer must have consumed a resume cursor.
    if(last?.resumeTo===sceneId&&last.scene===last.choice.slice(0,last.choice.lastIndexOf('.')))lines.unshift(response.line);
  }else if(sceneId==='return.personal'&&last?.scene==='other.memorial'&&picks.at(-3)?.scene==='return.report'&&response){
    lines.unshift(response.line);
  }else if(response?.next===sceneId)lines.unshift(response.line);
  return lines;
}

/** First-round handoff for the actual committed AAPA patrol, never generic or stale combat. */
export function aapaCombatHandoff(s:GameState):string|undefined{
  const d=s.director,c=s.combat,last=d?.picks.at(-1);
  if(s.phase!=='combat'||!d||!c||c.round!==1||d.cursor.node!=='shores.combat'||
    d.battle?.key!==c.encounterKey||c.enemy.defId!=='aapa_patrol'||
    last?.scene!=='shores.contact'||last.choice!=='shores.contact.3')return undefined;
  return AAPA_CHOICE_RESPONSES[last.choice]?.line;
}

/** Bound report only. The stored reading is from the resolution, not the ship's later condition. */
export function aapaCombatAftermath(s:GameState):string[]{
 const d=s.director,r=d?.battleReport;
 if(!d||!r||s.combat||!s.storyHistory.events.some(e=>e.sequence===r.sequence&&e.kind==='battle'&&e.subject===r.key&&e.detail===r.detail))return [];
 const scene=d.cursor.node,last=d.picks.at(-1),prior=d.picks.at(-2);
 const terminal=s.phase==='ended'&&s.result?.outcome==='defeat'&&r.detail.startsWith('defeat:')&&scene==='shores.combat'&&d.battle?.key===r.key;
 const victory=s.phase==='bridge'&&scene==='shores.victory'&&r.detail==='victory';
 const retreat=s.phase==='bridge'&&r.detail==='retreat'&&(scene==='shores.retreat'||
   (scene==='vault.arrival'&&last?.choice==='shores.exit.1'&&prior?.choice==='shores.retreat.1'));
 if(!terminal&&!victory&&!retreat)return [];
 const lost=r.lostCrewIds.map(id=>s.crew.find(c=>c.id===id)?.name??id);
 const damage=r.hullDamage===undefined?'': ' Hull damage recorded through resolution: '+r.hullDamage+'.';
 const summary='Readout: At encounter resolution, hull '+r.hull+' of '+r.hullMax+'.'+damage+' '+
   (lost.length?'Crew deaths recorded during the encounter: '+lost.join(', ')+'.':'No crew deaths recorded during the encounter.');
 const lines:string[]=[];
 if(terminal)lines.push('Readout: The defence encounter ended in expedition loss. The courier’s safety remains unverified.');
 if(retreat&&scene==='vault.arrival')lines.push(...AAPA_DIALOGUE['shores.retreat']);
 lines.push(summary);
 return lines;
}

/** Render only the terminal variant selected by the frozen resolution and the committed finish.
 * An unfinished expedition, defeat, or mismatched cursor cannot acquire a victory epilogue. */
export function aapaEndingLines(s:GameState):string[]{
 const d=s.director,last=d?.picks.at(-1);
 if(!d||s.phase!=='ended'||s.result?.outcome!=='victory'||last?.scene!=='return.personal'||last.choice!=='return.personal.1')return [];
 const outcome=directorEnding(d);
 if(!outcome||d.cursor.node!=='return.'+outcome||!s.storyHistory.events.some(e=>e.kind==='choice'&&e.subject===last.scene&&e.detail===last.choice))return [];
 const lines=AAPA_DIALOGUE[d.cursor.node];
 if(!lines?.length)return [];
 return [AAPA_CHOICE_RESPONSES[last.choice].line,...lines];
}

/** The open path already has Ren’s authored request. The closed path must not
 * silently imply an obligation from ordinary commerce. Only the actual routed
 * destination following a committed copy choice can show this report. */
export function aapaContractTransition(s:GameState):string|undefined{
 const d=s.director,last=d?.picks.at(-1);
 if(!d||s.phase!=='bridge'||d.cursor.node!=='vault.depart'||last?.scene!=='vault.copy'||
    !['vault.copy.1','vault.copy.2','vault.copy.3'].includes(last.choice))return undefined;
 const active=d.facts.includes('gift.accepted')&&!['gift.fulfilled','gift.released','gift.disputed','gift.pending_review'].some(f=>d.facts.includes(f));
 return active?undefined:'Readout: No outstanding technical-data agreement requires review here.';
}
