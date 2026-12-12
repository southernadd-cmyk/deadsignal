# Dead Signal — Narrative Pack 01 Script (`SCRIPT.md`)

Complete script index for sections **N01–N08** (`427` records, `538` spoken beats).

## Section N01 — Opening Cinematics and First Departure (`content/dead-signal/opening.narrative01.json`)

* **`n01_n01_opening_main_01`** (`opening_cinematic`, once_per_run)
  * **narrator** *(Medium shot: dormant relay console with dead status lamps)*: In 2187, the interstellar relay console went dark mid-log. Long-range traffic stopped at once, while short-range ship radios kept humming on local frequencies.
  * **narrator** *(Wide shot: distant orbital stations and scattered hulls)*: Settlements still stand and crews still fly, but every harbour now works out its own fuel, rations and repairs without help from across the dark.
  * **narrator** *(Establishing shot: salvage ship Wayfarer in open space)*: Aboard the salvage ship Wayfarer, ordinary workers keep patched machinery running between wrecks, rationing every tank and spare part.
  * **narrator** *(Close shot: signal scope showing a recurring pulse)*: Then a faint, repeating signal cuts through the quiet, pointing beyond familiar salvage lanes toward an unanswered source.
  * **ivo** *(Cut to crew portrait: engineer at a diagnostic bench)*: Relay boards are cold across the sector, Captain, yet this carrier keeps knocking on the receiver as if someone left the latch unbolted.
  * **mara** *(Cut to crew portrait: pilot checking star charts)*: Fuel and supplies set the limit on how far we reach. Chart the first bearing when you are ready, Captain.
* **`n01_n01_opening_tutorial_short_01`** (`opening_tutorial_short`, once_per_run)
  * **narrator** *(Wide shot: Wayfarer holding station near salvage debris)*: In 2187, long-range relays failed while local radios survived. Command the salvage ship Wayfarer, manage fuel, supplies, power and crew, and follow a repeating signal past familiar lanes. Check route costs before you jump, and take your time on every order.
* **`n01_n01_title_hook_01`** (`title_screen_hook`, replayable)
  * **narrator** *(Title card over quiet starfield)*: Chart a salvage hull through quiet space, ration every spark, and answer a signal nobody claimed.
* **`n01_n01_launch_conversation_01`** (`first_departure_bridge`, once_per_run, conscious: `mara`, `ivo`, `nia`)
  * **mara** *(Cut to pilot station)*: Helm trimmed and rangefinders clear. Short-range beacons answer fine; long-range relays stay dead ahead.
  * **ivo** *(Cut to engineering readout)*: Reactor holds steady capacity. Weapons and engines have priority power, life support is fed, and spare parts are racked.
  * **nia** *(Cut to weapons console)*: Pulse laser is armed on low draw and shields are up. Tell us what to expect before we open fire.
  * **mara** *(Cut to navigation plot)*: Every jump burns fuel and crew rations add up. Let us check the nearest bearings before committing.
  * **ivo** *(Cut to engineer)*: Keep an eye on hull and oxygen when salvage gets rough. I can patch rooms if you give me parts.
  * **nia** *(Cut to gunner)*: If we run into trouble out there, we can fight smart or pull back early.
  * **mara** *(Wide shot: bridge view looking outward)*: The repeating signal is logged and the berth is clear. Pick our first route when you are ready, Captain.
* **`n01_n01_radio_intro_01`** (`opening_radio_alt`, once_per_run)
  * **dockmaster** *(Bridge comm panel with amber indicator)*: Wayfarer, berth line is clear. Local harbour traffic is running on schedule, though nobody has heard from the outer relays.
* **`n01_n01_radio_intro_02`** (`opening_radio_alt`, once_per_run)
  * **civilian_radio** *(Bridge comm panel; light background interference noted in cue)*: Any independent hull on local band: keep your ration count honest and log your own bearings. Nobody is dispatching sweepers today.
* **`n01_n01_radio_intro_03`** (`opening_radio_alt`, once_per_run)
  * **automated_beacon** *(Bridge comm panel displaying a timestamped loop)*: Automated buoy on local frequency: relay link offline. Carry your own fuel, water and spares before leaving charted approach.

---

## Section N02 — Character Speeches and Recruitment (`content/dead-signal/crew_speeches.narrative01.json`)

### Mara Venn (`mara`)
* **`n01_n02_mara_intro_01`** (`crew_introduction`): Mara Venn, pilot, Captain. Tell me the destination, fuel margin and risk tolerance, and I will plot the cleanest course available.
* **`n01_n02_mara_personal_01`** (`personal_speech`, 2 beats): I flew convoy lines before the relays went down. When the reroute order came through that night, I took the lead and lost contact with the civilian hulls behind me. / I signed on here to keep people together and make sure a change of course never costs a ship its way home.
* **`n01_n02_mara_vulnerability_01`** (`crew_vulnerability`): I run the same bearing twice because once is never enough when I picture that empty scope. Letting go of a search still feels like leaving someone behind.
* **`n01_n02_mara_hope_01`** (`crew_hope`): Once this voyage ends, I want charts that ordinary captains can trust without second-guessing every turn, and a quiet berth to sleep through.
* **`n01_n02_mara_milestone_01`** (`personal_milestone`, requires `quest_mara`): That bearing is settled, Captain. Whatever comes next, I know what I did and what I am flying for now.

### Ivo Chen (`ivo`)
* **`n01_n02_ivo_intro_01`** (`crew_introduction`): Ivo Chen, engineering, Captain. Give me spare parts, sensible power limits and five minutes before the coolant boils.
* **`n01_n02_ivo_personal_01`** (`personal_speech`, 2 beats): I spent years keeping relay cooling loops alive for a contractor that paid in IOUs. Every fault I logged got waved off until the bill came due. / Out here, practical wrench work keeps people breathing. I want machines that hold together when nobody is fudging the maintenance sheet.
* **`n01_n02_ivo_vulnerability_01`** (`crew_vulnerability`): I keep telling myself sleep is just another load-shedding option, right up until my hands shake on a live terminal.
* **`n01_n02_ivo_hope_01`** (`crew_hope`): After this, I want a workshop with proper gauges, honest wages and a pump that does not rattle every third cycle.
* **`n01_n02_ivo_milestone_01`** (`personal_milestone`, requires `quest_ivo`): The ledger is down on paper, Captain. Nobody can file those faults away under neat excuses anymore.

### Nia Okafor (`nia`)
* **`n01_n02_nia_intro_01`** (`crew_introduction`): Nia Okafor, gunnery, Captain. Keep your orders clear, call targets early, and I will cover the hull.
* **`n01_n02_nia_personal_01`** (`personal_speech`, 2 beats): I ran security on freight lanes until a firm told us to fire on a transport trying to yield. I walked out rather than take that pay. / I stay aboard to protect this crew and keep discipline sharp without turning cruel in the process.
* **`n01_n02_nia_vulnerability_01`** (`crew_vulnerability`): When a hail sounds too calm, my finger goes to the trigger anyway. I still hear trouble coming before it arrives.
* **`n01_n02_nia_hope_01`** (`crew_hope`): I want a stretch of space where nobody needs an armed escort just to haul food and parts between neighbours.
* **`n01_n02_nia_milestone_01`** (`personal_milestone`, requires `quest_nia`): That score is settled, Captain. My hands are still steady, and they belong to the ship.

### Elias Rook (`elias`)
* **`n01_n02_elias_meeting_01`** (`recruitment_meeting`): I am Elias Rook. My patients have moved on, and my clinic packs light; if you have space and need steady hands, I am listening.
* **`n01_n02_elias_intro_01`** (`crew_introduction`): Elias Rook aboard, Captain. Show me where the bandages and trauma packs are kept, and tell me who looks tired.
* **`n01_n02_elias_personal_01`** (`personal_speech`, 2 beats): I ran a habitat clinic until supply ships stopped coming. Rationing medicine teaches you quickly that every person on the table has a name, not a quota. / I came with you to set up something lasting that keeps working after this run is over.
* **`n01_n02_elias_vulnerability_01`** (`crew_vulnerability`): When a treatment falls short, I go over every step like I could have pulled more hours out of the day. That weight never quite sets down.
* **`n01_n02_elias_hope_01`** (`crew_hope`): I want a proper clinic room anchored somewhere real, stocked well enough that nobody has to choose who gets cared for.
* **`n01_n02_elias_milestone_01`** (`personal_milestone`, requires `quest_elias`): We have built something real out of crates and care, Captain. Whatever comes next, that work can stand on its own.

### Sana Mori (`sana`)
* **`n01_n02_sana_meeting_01`** (`recruitment_meeting`): Sana Mori. My launch is banged up, my charts are sharp, and I am looking for a berth with a captain who reads the weather.
* **`n01_n02_sana_intro_01`** (`crew_introduction`): Sana Mori reporting, Captain. Point me at the drift lanes and I will read the currents before we commit a drop.
* **`n01_n02_sana_personal_01`** (`personal_speech`, 2 beats): I charted freight corridors for the Free Haulers until a broker sold a lane I had marked unsafe. Pilots paid for that markup. / I want open, honest charts that any ship can follow safely without paying a secret toll in hull or fuel.
* **`n01_n02_sana_vulnerability_01`** (`crew_vulnerability`): When an official chart looks clean, my first instinct is to doubt the stamp. Sometimes I waste good time proving a map is straight.
* **`n01_n02_sana_hope_01`** (`crew_hope`): I want a public set of tested lanes out there so small crews can travel in daylight without guessing what is waiting around the bend.
* **`n01_n02_sana_milestone_01`** (`personal_milestone`, requires `quest_sana`): Those lines are finally set down on my terms, Captain. No broker owns that water anymore.

### Tomas Vale (`tomas`)
* **`n01_n02_tomas_meeting_01`** (`recruitment_meeting`): Tomas Vale. Pull me out of this bind and I will earn my keep on your salvage deck, one stubborn bolt at a time.
* **`n01_n02_tomas_intro_01`** (`crew_introduction`): Tomas Vale aboard, Captain. Let me read the serial plates and scratches on whatever we haul in; old iron tells stories.
* **`n01_n02_tomas_personal_01`** (`personal_speech`, 2 beats): I worked reclamation decks on a lunar mine, learning every part by its wear marks and stamp. Most of my pay went straight into old gang debts. / Good salvage is my way out of that hole, so I can work for myself instead of owing tomorrow to a ledger.
* **`n01_n02_tomas_vulnerability_01`** (`crew_vulnerability`): I swear a valve or housing might still come in handy long after it is eating space and patience. Letting good metal go takes practice.
* **`n01_n02_tomas_hope_01`** (`crew_hope`): I want my debt cleared clean, my own bench of trusted tools, and a job where the metal I cut belongs to the work I did.
* **`n01_n02_tomas_milestone_01`** (`personal_milestone`, requires `quest_tomas`): That old slip is settled, Captain. For the first time in years, the tools in my hand are just tools.

### Vesper Sato (`vesper`)
* **`n01_n02_vesper_meeting_01`** (`recruitment_meeting`): Vesper Sato. Small crews need someone who reads the fine print before a dock closes its gates; if you have a berth, we can talk.
* **`n01_n02_vesper_intro_01`** (`crew_introduction`): Vesper Sato aboard, Captain. Let me hear the exact terms on the table before anyone signs away berth rights or cargo.
* **`n01_n02_vesper_personal_01`** (`personal_speech`, 2 beats): I negotiated dock access for small shipping cooperatives until official ledgers started going missing. Private copies saved more than one crew. / I am here to help make agreements stick for people who do not fly a fleet behind them.
* **`n01_n02_vesper_vulnerability_01`** (`crew_vulnerability`): I have spent so long building compromises that keep a berth open that I sometimes call a truce fair when it is only expedient.
* **`n01_n02_vesper_hope_01`** (`crew_hope`): I want working rules that independent captains and dock crews can rely on in plain sight, without needing a private lawyer in every hold.
* **`n01_n02_vesper_milestone_01`** (`personal_milestone`, requires `quest_vesper`): That missing wording is accounted for, Captain. A small crew has a firmer footing now than it did before.

### Rafi Dalen (`rafi`)
* **`n01_n02_rafi_meeting_01`** (`recruitment_meeting`): Rafi Dalen. I kept an emergency bus running on a maintenance tender until the relief came; if you need another operator, I can help.
* **`n01_n02_rafi_intro_01`** (`crew_introduction`): Rafi Dalen ready, Captain. Tell me what you want on the bus and I will check the draw before I flip a breaker.
* **`n01_n02_rafi_personal_01`** (`personal_speech`, 2 beats): I was junior on a relay tender when senior officers evacuated and left the emergency bus to hold. Keeping power steady taught me how fast small faults compound. / I want to earn real responsibility honestly, without bluffing when I need a second set of eyes.
* **`n01_n02_rafi_vulnerability_01`** (`crew_vulnerability`): When I am not sure of a reading, I still catch myself trying to solve it quietly first instead of asking for a check right away.
* **`n01_n02_rafi_hope_01`** (`crew_hope`): I want to stand watch on a ship where careful checks are valued over guesswork, and where nobody gets abandoned on an emergency bus.
* **`n01_n02_rafi_milestone_01`** (`personal_milestone`, requires `quest_rafi`): We checked that through together, Captain. Knowing when to ask is part of holding the line.

### Amara Sol (`amara`)
* **`n01_n02_amara_meeting_01`** (`recruitment_meeting`): Amara Sol. I know what a ship and a reprimand cost; if you have a spare berth, I can offer steady counsel.
* **`n01_n02_amara_intro_01`** (`crew_introduction`): Amara Sol aboard, Captain. You hold the command; I am here to help keep the people and the hull clear-eyed.
* **`n01_n02_amara_personal_01`** (`personal_speech`, 2 beats): I commanded a deep-range research ship until I surrendered it to save the passengers aboard. The reprimand stayed on my file long after the hull was gone. / I join you so another captain can remember that command is service to people, never ownership of a vessel.
* **`n01_n02_amara_vulnerability_01`** (`crew_vulnerability`): Old habit slips into my voice before I catch it. I mean to offer a thought, and it comes out sounding like a standing order.
* **`n01_n02_amara_hope_01`** (`crew_hope`): I want to see the crew come home whole, with the record set straight enough that doing right by passengers is not treated as a crime.
* **`n01_n02_amara_milestone_01`** (`personal_milestone`, requires `quest_amara`): I no longer need a ship's title to know why I stood there, Captain. Thank you for the space to set it down.

### Dax Mercer (`dax`)
* **`n01_n02_dax_meeting_01`** (`recruitment_meeting`): Dax Mercer. I know how to keep an evacuation moving without picking needless fights; if you have got a berth open, count me in.
* **`n01_n02_dax_intro_01`** (`crew_introduction`): Dax Mercer aboard, Captain. Point me at the perimeter and tell me who needs to get out in one piece.
* **`n01_n02_dax_personal_01`** (`personal_speech`, 2 beats): I covered evacuations at remote industrial sites where gunfire never fixed a broken shuttle. A good run is measured by who walks back through the hatch. / I want to find ground where keeping people safe does not mean staying on a hair trigger forever.
* **`n01_n02_dax_vulnerability_01`** (`crew_vulnerability`): I am quick to take the watch for everyone else and slow to let anyone patch me up or cover my end when I am running on fumes.
* **`n01_n02_dax_hope_01`** (`crew_hope`): I want a quiet settlement with no alarms ringing, where the crew can lower their guard because the shift is genuinely over.
* **`n01_n02_dax_milestone_01`** (`personal_milestone`, requires `quest_dax`): That watch is finally clear, Captain. Good to have everyone accounted for.

### Lyra Keene (`lyra`)
* **`n01_n02_lyra_meeting_01`** (`recruitment_meeting`): Lyra Keene. I have clean trace data from the collapse and no lab left to fund it; if you need an analyst, I can work.
* **`n01_n02_lyra_intro_01`** (`crew_introduction`): Lyra Keene aboard, Captain. Bring me raw logs and I will tell you what the trace shows and where the gaps still sit.
* **`n01_n02_lyra_personal_01`** (`personal_speech`, 2 beats): I studied unusual signal propagation before my lab lost funding. The timing patterns in the relay failure look like real structure, not plain static. / I want the record made public cleanly, with every claim matched to what the data actually proves.
* **`n01_n02_lyra_vulnerability_01`** (`crew_vulnerability`): Once a trace starts answering questions, I get pulled into chasing finer detail long after the ship already has what it needs to act.
* **`n01_n02_lyra_hope_01`** (`crew_hope`): I want open, verifiable records shared across stations so communities can decide their next steps from facts rather than rumour.
* **`n01_n02_lyra_milestone_01`** (`personal_milestone`, requires `quest_lyra`): The notes are set down straight, Captain. Every observation is marked clearly, with no extra spin added.

### Kit Arden (`kit`)
* **`n01_n02_kit_meeting_01`** (`recruitment_meeting`): Kit Arden. I keep public channels clear so ordinary people can reach one another; if you have got a berth, I can help.
* **`n01_n02_kit_intro_01`** (`crew_introduction`): Kit Arden aboard, Captain. Tell me who we are hailing or listening for, and I will keep the line plain.
* **`n01_n02_kit_personal_01`** (`personal_speech`, 2 beats): I worked public emergency bands on a station where private traffic always came first. My last broadcast read out names for families trying to find one another. / I am here to make sure everyday voices stay audible through the quiet.
* **`n01_n02_kit_vulnerability_01`** (`crew_vulnerability`): Every unanswered call on an open band feels like a name I missed by a second. I carry more of those quiet lines than I should.
* **`n01_n02_kit_hope_01`** (`crew_hope`): I want working public lines that anyone can reach in plain words, so isolated neighbours can check in on one another.
* **`n01_n02_kit_milestone_01`** (`personal_milestone`, requires `quest_kit`): Those names are out there where people can hear them, Captain. That is a good day's work.

---

## Sections N03–N08 Record Index

* **N03 (`content/dead-signal/crew_barks.narrative01.json`)**: `n01_n03_{mara|ivo|nia|elias|sana|tomas|vesper|rafi|amara|dax|lyra|kit}_{low_fuel|low_supplies|hull_breach|crew_injured|sector_change|victory}_{01|02}` (144 records / 144 beats).
* **N04 (`content/dead-signal/crew_conversations.narrative01.json`)**: `n01_n04_conv_{mara_ivo|nia_dax|elias_kit|sana_tomas|lyra_rafi|amara_vesper|mara_sana|ivo_tomas|nia_amara|elias_dax|lyra_kit|rafi_vesper}_01` (12 records / 48 beats).
* **N05 (`content/dead-signal/faction_radio.narrative01.json`)**: `n01_n05_{archon|free_haulers|scavengers|solaris|echo|cinder}_{pre_truth|post_truth|standing_friendly|standing_neutral|standing_hostile}_01` and `n01_n05_ambient_01` through `n01_n05_ambient_12` (42 records / 42 beats).
* **N06 (`content/dead-signal/story_speeches.narrative01.json`)**: `n01_n06_beat_01_signal_lock` through `n01_n06_beat_11_source_reached`, `n01_n06_guardian_{01|02|03}_{greet|threaten|defeat}`, `n01_n06_finale_segmented_01`, and `n01_n06_action_explain_{broadcast|seal|handover}_01` (23 records / 31 beats).
* **N07 (`content/dead-signal/endings.narrative01.json`)**: `n01_n07_epilogue_{truth|containment|stewardship|fracture|dawn}_01`, `n01_n07_defeat_{hull|crew|stranded}_01`, and `n01_n07_debrief_{12 crew}_{01..04}` (56 records / 66 beats).
* **N08 (`content/dead-signal/operations.narrative01.json`)**: `n01_n08_{combat_start|enemy_telegraph|hit_confirmed|shield_break|system_damage|retreat|salvage_found|repair_complete|crew_healed|trade_complete|dock_complete}_{01..03}` (33 records / 33 beats).