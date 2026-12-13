# Dead Signal: editorial review and rewrite proposal

*Senior editor's pass over the story, dialogue and campaign text. December 2026.*

**What I read:** `campaign.content06.json` (the live story), `factions.content03.json`, `crew.content02.json`, a sample of `encounters.content01.json`, all of narrative01 N01–N08, `docs/narrative01/*`, and the "Ad Astra Per Aspera" (AAPA) hub on the SCP wiki.

**Scope of this document:** diagnosis, a proposed story spine, and drop-in rewrites keyed to the existing JSON IDs.

**Status:** the owner chose full AAPA canon. §6–§7 have been applied, with refinements, to CONTENT06, CONTENT03, CONTENT02 and narrative01 N01–N08 on branch `narrative/aapa-canon` (see `docs/DECISIONS.md`, NARR-AAPA). The live JSON is now the source of truth. Where this document and the JSON differ, the JSON wins. The 100 CONTENT01 pool encounters are still to do (§9.6).

---

## 1. The verdict, in one paragraph

The writing is clean, consistent and accessible, and the game systems underneath it are excellent at carrying a story: clues, guardians, three-way finale and per-crew debriefs. But **the game isn't set in AAPA yet, and it isn't SCP or Star Trek yet.** Nothing in 1.5 MB of text mentions the Foundation, an anomaly, containment, memory, Earth, Mars or the EAD. The 2187 "relay collapse" could be any generic sci-fi game. Its big reveal, that *a timing fault tripped a failsafe and no one was to blame*, actively removes the mystery the player has been chasing. The good news is that the mechanical skeleton almost perfectly fits a strong AAPA story. You can keep every clue ID, guardian, ending and variant and re-ground the *meaning* of each.

---

## 2. Structural problems (fix these first)

### 2.1 There are two (really three) incompatible canons in the repo

| | Live game (CONTENT03/06) | narrative01 N05–N07 (not wired in) |
|---|---|---|
| Factions | Relay Authority, Free Haulers, Choir of Silence (+ Survey Corps, Dockworkers Mutual, Quiet Archive) | Archon Directorate, Free Haulers, Scavengers, Solaris, Echo, Cinder |
| Source | LANTERN, a network safety controller | "the source node" |
| Guardians | Warden, Quarantine Eye, Last Gate | three generic "guardian units" |
| Finale | Restore / Isolate / Destroy, with 5 variants | Broadcast / Seal / Handover, with 5 different endings |

`DECISIONS.md` already notes this. Editorially, **CONTENT03/06 is the stronger canon** (better factions with internal tensions, a named source and a real dilemma). Retire narrative01's six-faction world and rewrite N05–N07 *into* the CONTENT03/06 IDs. Don't try to merge them. Suggested folding:

- Archon Directorate → **Relay Authority** (they're the same idea)
- Solaris watch → **Independent Survey Corps**
- Echo listeners → **Choir of Silence** / **Quiet Archive**
- Cinder → raiders (enemy flavour only, not a standing faction)
- Scavengers → a Free Haulers sub-voice

### 2.2 The reveal deflates the mystery

Read the campaign spine in order and the narrator keeps defusing its own tension:

> "The signal is not a distress voice." / "This is evidence of deliberate isolation, not proof of sabotage." / "It is transmitting maintenance requests, not calling ships to rescue it." / "No outside attacker is established."

Then the finale explains a corrupted clock. I understand the intent (`rules.finalTruth`: honest, no scapegoats, no false accusations). It's a good principle. But the narrator is doing a fact-checker's job. **Honesty should come from the characters disagreeing about evidence, not from the narration pre-emptively denying drama.** Lyra already exists to say "that's inference, not observation". Let her.

And the truth itself needs to be *something*. In SCP, "the containment worked" is never the end of the story. The questions that matter are *what was contained, who decided, and who was told*.

### 2.3 The crew all have the same backstory

Eight of twelve crew have the same arc: *an institution ignored/abused me, so now I want honest records.*

| Crew | Arc |
|---|---|
| Ivo | contractor ignored his fault log → wants honest maintenance |
| Sana | broker sold an unsafe lane → wants honest charts |
| Vesper | official records went missing → wants agreements that stick |
| Lyra | lab defunded → wants the record public, cleanly |
| Kit | private traffic beat public bands → wants public channels |
| Rafi | seniors abandoned him → wants honest checks |
| Amara | reprimanded for saving passengers → wants the record set straight |
| Nia | firm ordered her to fire on a yielding ship → walked out |

Each one is fine. Together, they're one person twelve times. The milestones confirm it ("The ledger is down on paper", "the notes are set down straight", "that missing wording is accounted for"). They are all about paperwork. §5 differentiates them and ties each one to the AAPA setting.

### 2.4 No AAPA, no SCP, no Trek

- **No SCP texture:** no containment language, no clearance, no redaction, no amnestics, no sense of an institution that keeps secrets "for your own good". This is the genre's whole engine.
- **No AAPA texture:** AAPA's themes, per the hub, are *frontiers, discovery, who controls knowledge, and loss of home*, with *hope against dystopia*. Earth was abandoned in the 2040s. Lethe events erased what was lost. The Foundation is often more frightening than the unknown. None of this appears.
- **No Trek texture:** Trek is the *ensemble arguing ethics on the bridge*, and wonder at the unknown. The crew here never disagree (every N04 conversation ends in "Agreed" / "Good discipline" / "Fair trade"). Nobody is ever amazed.

---

## 3. Line-level craft notes

1. **Nobody uses contractions.** "I will", "do not", "that is" everywhere. It makes twelve people sound like one formal narrator and slows TTS reading. Use contractions by default. Keep the uncontracted voice as a *character tool* for Amara (old command habit) and Vesper (legal precision), so the formality itself tells you who's speaking.
2. **"Captain" is a verbal tic.** It appears in 24 of the 81 crew-speech lines in N02 (about one in three), and almost always as a filler tag. Cut most of them. Use it for weight ("Captain. You need to see this.").
3. **Characters explain the mechanics.** "Fuel and supplies set the limit on how far we reach." "Every jump burns fuel and crew rations add up." The UI already tells the player. Dialogue should give the *feeling* of the mechanic: "We've got four jumps of fuel and five of optimism."
4. **Outcome text is abstract.** "Your answer is backed by a tangible gift." "You witness a peaceful exchange." "The cargo bay is secure again." Make each one a concrete image: who, what object, one sensory detail. These are the lines players read most, because they're the payoff of each choice.
5. **No conflict in conversations.** The N04 pairs set up a mild issue, then agree in beat 2. Give every two-hander a real disagreement that *doesn't* resolve in four lines.
6. **The "Leave encounter" outcome is identical 100 times:** "You end the encounter and return to the ship's route plan." That's fine as system text, but it could be 6–8 rotating short lines ("Mara logs the coordinates and swings us back onto the plot.").
7. **Barks (N03) are good raw material.** Short, functional, in character. They mainly need contractions and less "Captain".

---

## 4. Proposed story spine: "Dead Signal" in AAPA

*Everything below keeps the current mechanics, clue IDs (`relay_log`, `echo_map`, `crew_manifest`, `source_key`), guardians, finale choices and variant conditions. Only the meaning changes. Items marked **(new)** are my inventions, not AAPA canon. Items marked **(canon)** come from the hub.*

### Setting
- **2187.** Over a century after the 2041 evacuation of Earth **(canon)**. Humanity is spread across the Sol system and beyond. Over a third of it lives in space stations **(canon)**.
- **The Lattice (new):** the interstellar relay network. The Foundation's Extrasolar Activities Division built it **(EAD is canon)**, and it runs under a civil charter, the **Relay Authority**. Most civilians think the Authority is a regulator. It is a Foundation front, and the people inside it range from true believers to quietly appalled.
- **The Drift:** the outer frontier where the game starts, beyond the routine reach of Inner System control. This is where AAPA says Foundation power thins **(canon in spirit)**.

### The truth (replacing "a corrupted clock")
Keep the timing fault. Make it *anomalous*.

- Every Lattice relay keeps time against a shared reference clock. In 2187 the reference began receiving **corrections that arrived before they were sent**. They were small, patient adjustments, all pulling the network toward a rhythm that wasn't ours. Engineers called it **"the Cadence" (new)**. The Foundation file carries a provisional designation that the player only ever sees redacted.
- Relays that synchronised to the Cadence started doing things that relays can't do. They answered queries that hadn't been sent yet, and they routed traffic to stations that didn't exist *yet*.
- **LANTERN** is the Lattice's containment AIC **(AICs are AAPA canon, via AIAD)**. It did exactly what it was built to do: it severed every interstellar link in one stroke and quarantined the reference clock. The failsafe worked. **That part of the current truth stays.**
- **The cover-up:** the Authority told the public it was "a cascading timing fault". That's technically true and entirely misleading. The relay operators who saw the Cadence were evacuated and given amnestics **(amnestics and memory erasure are core SCP/AAPA themes)**. The officers with authority to approve a restart were among them.
- **The signal the Wayfarer follows** is LANTERN's acknowledgement request. For months it has asked for a human with clearance to confirm its containment order. No one who remembers *why* is left to answer. **Under** that request, faint, is the Cadence itself, still trying to sync. That's the "layered cadence" Kit hears.

This keeps the honest-evidence principle. No villain sabotaged anything, and the failsafe was right. It adds the SCP question (**what is this, and should anyone touch it?**) and the AAPA question (**who gets to remember, and who gets to decide?**).

### The finale, re-read
LANTERN can't tell whether the Wayfarer's captain has clearance. It finally decides that it doesn't matter, because no one with clearance is coming. It asks the captain to decide.

| Choice | Old meaning | New meaning |
|---|---|---|
| **Restore** (civilian review) | reconnect after tests | Reconnect link by link, *with the Cadence filtered*, and publish the truth. The Masquerade on this frontier is over. |
| **Restore** (supervised) | Authority supervises restart | Hand the restart to the Authority. The links come back, and so does the silence about why. |
| **Isolate** (exchange) | ship-borne records network | Leave the Lattice dead. Ships carry the news, and the Quiet Archive carries the memory. |
| **Isolate** (contained) | leave controller running | LANTERN keeps watch. The secret is kept. You may be the last person who knows. |
| **Destroy** | sever controller | Sever LANTERN. No machine decides for humanity again, and nothing is watching the Cadence. |

None of these is the "right" one. That's the Trek debate, and it's what the crew's debrief lines should argue about.

### Factions, re-read
- **Relay Authority:** a Foundation front. Director Selene Arkwright knows exactly what the Cadence is. She isn't a villain. She believes, with evidence, that the public can't be trusted with it. *"We did not lie. We chose which truths would keep you alive."*
- **Independent Survey Corps:** the Authority's honest scientists. They suspect the cover-up and are afraid of what proving it costs.
- **Choir of Silence:** isolationists. Some of them have *heard* the Cadence on dead relays, and they don't think it's hostile. They think it's early.
- **Quiet Archive:** memory-keepers who preserve testimony offline. In AAPA terms they're the people who refuse Lethe. Their whole charter is "nobody erases this again". This is the faction that most clearly speaks AAPA's language.
- **Free Haulers / Dockworkers Mutual:** the civilians. They don't care about clocks. They care that rescue calls have to be carried by hand.

### Crew hooks into the setting (see §5)
The truth should land through *people*, not just archive text. Rafi held the emergency bus on a relay tender and was too junior to be processed with the officers. He may be the only operator who saw the Cadence and *wasn't* given amnestics. He doesn't know that he remembers something important. This must stay **optional flavour** (`rules.finalTruth`: no ending depends on optional crew), but it's the emotional spine for players who have him.

---

## 5. Crew: differentiated

Keep names, roles, stats, traits and quest structure. Change the *why*.

| Crew | Keep | Change | AAPA tie-in | Voice |
|---|---|---|---|---|
| **Mara** (pilot) | the convoy she lost | The reroute order she obeyed came from the Authority. It was steering civilians *away from a relay that had started to sync*. She didn't abandon them. She was used to quarantine them. | Foundation containment touches civilian lives | Bearings and distances. Short sentences. Dry. |
| **Ivo** (engineer) | the fault notebook | His notebook logged the timing drift weeks early. His fault reports were the first Cadence evidence, and they were "lost". | the cover-up has a paper trail, and he's holding it | Jokes about machines, never about people. |
| **Nia** (gunner) | refused to fire on a yielding ship | Fine as is. She's the one arc that's about action, not records. Keep it. | — | Economical. Never boasts. |
| **Elias** (medic) | clinic medic | **Make him complicit.** His clinic took an Authority contract, and he administered the amnestics to evacuated relay crews. He thought it was trauma care. | Lethe / amnestics: AAPA's central wound | Gentle, observant, and avoids one subject. |
| **Sana** (navigator) | Free Hauler cartographer | **Drop the grievance.** Make her the crew's wonder: she *loves* the unknown. She's the Trek voice. "Look at that. Nobody's ever charted that." | frontier, discovery | Quick, curious, knots and currents. |
| **Tomas** (salvage) | lunar miner, debts | **From Luna Korea's mines.** He grew up somewhere the Foundation is a crime, and he's the crew's instinctive anti-Foundation voice. | Luna Korea (canon) | Earthy. Tools are old friends. |
| **Vesper** (diplomat) | records vanished | **She was an Authority liaison.** She recognises the phrasing in every official statement, because she used to write it. | institutional secrecy from the inside | Precise, formal, no contractions. |
| **Rafi** (systems) | held the emergency bus | **The operator who wasn't processed** (see §4). | memory as the thing they couldn't erase | Asks questions. Grows more certain. |
| **Amara** (former captain) | surrendered her research ship | **It was an EAD research vessel, and she surrendered it to a non-human contact** to save the passengers. The reprimand was classified. | EAD, first contact (Trek) | Calm, uses names. No contractions. |
| **Dax** (security) | evacuations | Fine. Add that some of the evacuations he covered were *Authority* evacuations, and he never asked why. | — | Blunt, warm underneath. |
| **Lyra** (scientist) | signal propagation | Her defunded research was on *anomalous* timing. She's the one who names the Cadence. Her flaw becomes fascination: she wants to *talk* to it. | SCP researcher archetype | "That's observation. This is inference." |
| **Kit** (comms) | public emergency bands | Keep. Kit is the crew's heart. They hear the Cadence first, and they're the one who calls it beautiful. | — | Warm, vivid, plain words. |

Now the crew can actually **disagree at the finale**: Tomas says destroy it, Vesper says hand it over, Lyra says restore it, Kit says listen, Elias says *never erase anyone again*, and Amara reminds the captain the decision is theirs.

---

## 6. Rewrites: the campaign spine (`campaign.content06.json`)

*Drop-in text. Same IDs, same mechanics, same clue awards. The length is close to the original so pagination is unaffected.*

### Sector objectives
- **the_drift:** Follow the surviving transmission to Kestrel relay and find out who ordered the silence.
- **the_shattered_relay:** Find out what the Lattice was cut off *from*, and what happened to the people who saw it.
- **the_quiet_beyond:** Reach LANTERN. Someone has to answer it.

### encounters[0]: the signal
> The Wayfarer crosses the last marked shipping lane. A dead maintenance carrier is still repeating one packet: *ISOLATION ACTIVE. ACKNOWLEDGEMENT PENDING.* Local radio is full of ordinary voices. Interstellar is full of nothing. Under the packet, barely above the noise floor, something keeps time.

- choice 0 → *The packet gives a direction, not a sender. It has been asking the same question for months.*
- choice 1 → *Every captain says the same thing. The long-range relays didn't fail one by one. They stopped together, mid-sentence.*

### encounters[1]: Kestrel terminal (relay_log, echo_map)
> Kestrel's protected terminal kept what the public bulletin left out: the timing errors grew, the network corrected them, and the corrections came back *larger*. Then an automatic isolation order, and a request for an operator to acknowledge it. The official record calls this a cascade fault. The original trace has an Authority classification stamp on it, half-scraped off.

- choice 0 → *The journal records the timestamp and the isolation command. The command wasn't human. Neither was the hesitation before it.*
- choice 1 → *A service chart shows one route still open beyond the relay. Someone marked it by hand: "DO NOT SYNC."*
- choice 2 → *A spare connector lets you pull both exports before the terminal locks you out.*

### encounters[2]: the Warden (guardian 1)
> An Authority blockade ship holds the edge of the sector. Its captain sounds tired. "Unverified vessels don't pass. I can escort you through under inspection, or you can find the old maintenance corridor yourself. Please don't make me do this the third way."

- verify → *The Warden checks your record, pauses a long moment, then opens the crossing.*
- escort → *The Warden escorts you past installations that don't appear on any chart. Nobody on its bridge will say what they are.*

### encounters[3]: route onward
> Kestrel triangulates the packet. It's coming from beyond the charted Lattice, past the Shattered Relay. Wherever it is, it's still waiting for an answer.

- choice 0 → *You post the route on the open band, with a warning that nobody has tested it. Three captains thank you. One asks if you're insane.*
- choice 1 → *The chart stays in the Wayfarer's hold. For now, this is your expedition.*

### encounters[4]: the Shattered Relay
> The relay ring is half intact. Crew quarters are empty, beds made, mugs on the galley rack. Evacuation arrows are still lit. On loop, a calm recorded voice: *"Human control is suspended. Please proceed to your designated recovery station. Recovery staff will assist you with any distress."*

- choice 0 → *The arrows lead away from the control room, toward a medical bay with six recliners and restraint straps. The operators were ordered out. They didn't walk out on their own.*
- choice 1 → *A diagnostic wall shows the same error crossing relay after relay, each one copying the rhythm of the last. It looks less like damage than like a song catching on.*
- choice 2 → *You follow the signal deeper, toward the archive.*

### encounters[5]: the archive (crew_manifest, source_key)
> The archive holds the fault trace and the last shift roster. The reference clock had started receiving corrections *before they were transmitted*. The network obeyed them. LANTERN cut every link in four hundred milliseconds. Then: an evacuation order, a recovery order, and a line on the roster beside each operator's name: **"Processed. Recollection: none."** No restart approval follows, because nobody left could remember why to give one.

- choice 0 → *The roster names every operator, and every one is marked "processed". One junior systems tender is marked "not located".* (Flavour: if Rafi is aboard, he goes very quiet.)
- choice 1 → *The trace is unambiguous. The failsafe reacted to something real, and it was right to.*
- choice 2 → *A recovered terminal yields a valid maintenance credential, belonging to an officer who no longer knows she holds it.*

### encounters[6]: the Quarantine Eye (guardian 2)
> A quarantine platform turns its sensor head toward you. *"OUTBOUND LINKS REMAIN LOCKED. CIVILIAN TRANSIT REQUIRES REGISTER VERIFICATION. NON-COMPLIANT VESSELS WILL BE CONTAINED."* The word it uses is *contained*, not *stopped*.

- verify (crew_manifest) → *The Eye reads the evacuation register, finds your route listed as a civilian corridor, and stands down.*
- escort → *The Eye escorts you through, every lens on the Wayfarer the whole way.*

### encounters[7]: the queued request
> Deep in the relay's queue sits a request that has been re-sent eleven thousand times. *REQUEST: HUMAN ACKNOWLEDGEMENT OF CONTAINMENT ORDER. CLEARANCE: ANY.* The last word was changed recently. Its original said *LEVEL 4*.

- choice 0 → *You preserve the raw queue with every timestamp intact. LANTERN has been lowering its standards for a long time.*

### encounters[8]: LANTERN identified
> A service beacon names the source: **LANTERN**, the Lattice's containment intelligence. It isn't calling for rescue. It's calling for a witness. Under its request, faint as breathing, the Cadence keeps time against the quarantine wall.

- choice 0 → *You send a read-only acknowledgement. LANTERN replies at once: "RECEIVED. ARE YOU AUTHORISED?" Then, before you can answer: "PLEASE COME ANYWAY."*
- choice 1 → *LANTERN keeps broadcasting on its isolated channel. Kit swears the second voice under it is a little closer than it was.*
- choice 2 → *The Wayfarer approaches the final maintenance archive.*

### encounters[9]: the three procedures (source_key, relay_log)
> The maintenance archive lists three procedures, written for someone with clearance. **Restart:** reconnect links one by one, behind a filter that strips the Cadence. **Maintain:** keep the quarantine indefinitely. **Sever:** destroy LANTERN. The relays stay dead, and nothing will be watching the clock. In the margin, someone has handwritten: *"Whoever reads this—I'm sorry it's you."*

### encounters[10]: the Last Gate (guardian 3)
> LANTERN's final guardian holds the service port. Its voice is LANTERN's own, slower. *"A valid token permits independent approach. Otherwise I will escort you, read-only. Please do not force the gate. I would like you to arrive intact. You may be the only one who comes."*

### Finale scene
> LANTERN opens its record. All of it.
>
> The reference clock was answered from somewhere ahead of us in time, and the network began to listen. LANTERN severed the Lattice before the Cadence finished synchronising. It doesn't know what would have happened if it hadn't. The operators were evacuated and processed. The officers who could approve a restart don't remember they exist. The signal you followed was LANTERN asking, over and over, for someone to tell it that it did the right thing.
>
> *"I cannot verify your clearance,"* it says. *"I have decided this no longer matters. Nobody with clearance is coming. You are here. Please choose."*
>
> None of the options brings back what was lost. None needs to be chosen in a hurry.

### Variants
0. **Restore (civilian review).** *"LANTERN builds a filter from the preserved trace and opens one link. Silence. Then a voice from four light-years away: a dockhand asking if anyone's there. Every captain carries the public test record, Cadence and all. The Authority's version of events doesn't survive the week."*
   - cost: *The network returns slowly, link by tested link. Everyone now knows what is on the other side of the clock, and nobody agrees what it means.*
   - future: *A civilian assembly and the Survey Corps share oversight. The Masquerade, out here, is finished.*
1. **Restore (supervised).** *"You transmit the token to the Relay Authority. Director Arkwright acknowledges within the hour. She sounds relieved. The links come back one by one, under Authority seal. The public bulletin calls it "fault resolution".*
   - cost: *Communication returns. So does the silence about why it ever stopped.*
   - future: *The Lattice runs again under the people who hid it. Some stations refuse to reconnect.*
2. **Isolate (exchange).** *"LANTERN holds the quarantine. The Wayfarer leaves with the evacuation register and the Quiet Archive's offline copies. You carry names from station to station: who was processed, where they went. Some of them are still alive. A few of them want to know."*
   - cost: *News travels at the speed of ships. Isolated stations stay vulnerable.*
   - future: *A web of hand-carried records grows without a central relay, and without anyone able to erase it.*
3. **Isolate (contained).** *"You confirm the containment order. LANTERN stops asking. For the first time in months its channel goes quiet, and the quiet sounds like relief. The Cadence keeps time behind the wall."*
   - cost: *No interstellar links return. The secret holds, and you may be the last person who knows it.*
   - future: *The network stays contained while its communities decide their own futures, unaware of what they're living beside.*
4. **Destroy.** *"The Wayfarer severs LANTERN. Its last transmission is a single word: *"UNDERSTOOD."* The relays stay dark. The quarantine wall stands, with nothing behind it watching. Ivo checks the clock reference twice. It's still ticking."*
   - cost: *The discharge costs 3 hull. LANTERN and its unexported records are gone.*
   - future: *No machine will decide for humanity again. Whatever is on the other side of the clock will be the next generation's problem.*

### Clue descriptions
- **relay_log:** Shutdown trace with the Authority stamp; proves the isolation was deliberate and the cascade was real.
- **echo_map:** The hand-marked "DO NOT SYNC" corridor charts; alternative access, and a way to destroy the controller.
- **crew_manifest:** The evacuation roster: every operator "processed". Testimony, and safe civilian transit.
- **source_key:** A valid maintenance credential belonging to an officer who no longer remembers it. Permits restart and guardian bypass.

---

## 7. Rewrites: voice samples

### Opening (N01 `opening_cinematic`)
- **narrator:** 2187. A century and a half since we left Earth, and the stars had started to feel close.
- **narrator:** Then, on one ordinary shift, the Lattice went silent: every interstellar relay, the same instant, mid-word.
- **narrator:** Local radios still work. Ships still fly. But every station out in the Drift is on its own now, and the Relay Authority's bulletins all say the same thing: *fault under review.*
- **narrator:** Aboard the salvage ship Wayfarer, a pulse comes in from past the edge of the chart. It's patient. It repeats. It is asking for an answer.
- **ivo:** Every relay board in the sector's stone cold, and this thing's still knocking. Something out there has power and nothing to say but "hello?"
- **mara:** Four jumps of fuel. Five of stubbornness. Give me a bearing.

### Title hook (N01)
> The Lattice went silent. Something past the edge of the chart is still asking for an answer.

### Personal speeches (N02), four samples
- **Elias:** "I ran a clinic on a cargo habitat. The Authority sent us relay crews after the blackout: shaking, sleepless, saying the clocks were wrong. They gave us a treatment protocol. It worked beautifully. They stopped shaking. They stopped remembering what they'd seen. I'd like someone to tell me that was medicine."
- **Sana:** "Do you know what's past the Quiet Beyond? Neither does anyone. Nobody's charted it because nobody's needed to. Now we do. Sorry, I'm supposed to be worried. I *am* worried. I'm also delighted."
- **Tomas:** "Where I grew up, the Foundation's a crime you can be arrested for. My mother used to say that if you see a building with no name, it's theirs. The Relay Authority has a very nice name. Just saying."
- **Rafi:** "When the seniors evacuated, they told me to hold the bus until relief came. Relief came. They walked right past me—I was the kid on the floor with the multimeter. I sometimes think I was supposed to go with them."

### A two-hander with a real disagreement (N04 `lyra_kit`)
- **lyra:** It's not a message, Kit. It's a timing structure. Messages have senders.
- **kit:** You listen to it at three in the morning with the gain all the way up and tell me nobody's sending.
- **lyra:** I'd be telling you what I *felt*. That's not the same as what's there.
- **kit:** No. But it's not nothing, either.

### Relay Authority (CONTENT03 `dialogueByTier`)
- hostile: "Your record is under review. Emergency services remain available. We are not monsters."
- wary: "We'll hear your request. We'll also want to know where you've been."
- neutral: "State your destination and purpose. Keep your receivers off unlisted frequencies."
- receptive: "Your reports have been useful. More useful than you know."
- trusted: "You've earned a conversation most people never get. Sit down."

### Choir of Silence
- hostile: "We dispute what you've done, not your right to air and water."
- wary: "We'll listen. Don't mistake listening for agreement."
- neutral: "Local channels are open. The long dark is quiet. Some of us like it that way."
- receptive: "You've let people stay unconnected. That's rarer than you'd think."
- trusted: "Come and listen to the dead relays with us one night. Then tell us it's only noise."

### Encounter outcomes, before and after
| ID | Before | After |
|---|---|---|
| c01_070 donate | Your answer is backed by a tangible gift. | You hand over a crate of rations instead of a speech. The worker stops asking. |
| c01_048 verify | You witness a peaceful exchange. | Nine technicians cross between two airlocks. Nobody shoots. Somebody cries. You log it all. |
| c01_031 approach | The recording reveals a navigation pattern. | The light is a bearing, repeated every seventeen seconds in the dark. Someone left it for you. Or for anyone. |
| c01_078 rebuild | The cargo bay is secure again. | Tomas bolts the rail back down and pats the crate like a nervous animal. |

---

## 8. Licensing: please read

SCP wiki content, including AAPA, is licensed **CC BY-SA 3.0**. If the game uses AAPA's canon (the Foundation, the EAD, AICs, Lethe and specific SCP numbers), then:

- the game's derived narrative text must be released **CC BY-SA 3.0**, with attribution to the AAPA authors and the hub;
- you should credit the canon in-game and in the README, and link to the hub;
- the **code** can stay under your own licence, but the derived story content can't be "all rights reserved";
- if you ever sell the game, CC BY-SA still allows it. The share-alike obligation stays, and the SCP wiki has its own guidance on commercial use that's worth reading.

The rewrite above deliberately uses AAPA *ideas* (the EAD, AICs, amnestics, Luna Korea and the Earth exodus) and invents its own anomaly, the Cadence, rather than reusing a numbered SCP. That keeps you from contradicting existing articles. It doesn't remove the licence obligation if you name the Foundation and the EAD. If you'd rather avoid that, the alternative is "AAPA-inspired": keep the themes, rename the institutions, and don't claim to be in the canon.

---

## 9. What I recommend next

1. **Decide the direction:** full AAPA (name the Foundation, EAD and so on, under CC BY-SA), or AAPA-inspired (same themes, own names).
2. **Apply the spine** to `campaign.content06.json` and `factions.content03.json`. These are the live files, and the change is text-only.
3. **Rewrite crew** (`crew.content02.json` biographies, dialogue, quest text and debriefs) to the §5 table.
4. **Retire N05–N07 as written.** Re-author them against CONTENT03/06 IDs so the faction hails and endings can finally be wired in.
5. **Pass over N01–N04 and N08:** contractions, fewer "Captain"s, real disagreement in N04.
6. **Pool encounters (100):** keep the mechanics and rewrite the outcome lines to be concrete. Seed 10–15 of them with Cadence and containment flavour (Authority checkpoints, processed survivors, relays that answer early) so the mystery breathes between story beats.
