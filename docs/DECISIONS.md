# Implementation decisions

Places where the implementation interprets or departs from the build plan. Each one gives its reason.

## Access layer

- **Mode-change safety revert (30 s).** Switching to two-switch mode opens a check dialog that runs in the *new* mode, with "Keep two-switch mode" already focused. If nothing is selected within 30 seconds, the game returns to one-switch mode. This is the only timer in the game. It never affects game state, and it exists so a player with a single switch (for example, Space) can't get stranded in a mode where that switch only moves focus.
- **Adding keys, not replacing them.** "Add a key" captures the next key pressed and adds it to the binding. Existing keys keep working, so a mistaken capture can't lock anyone out. "Reset keys" restores the defaults (with confirmation, Cancel first). A key can't be bound to both Next and Select.
- **Pause scanning is a global control.** In one-switch mode a "Pause scanning" stop follows the current list in every scan cycle. It isn't part of any action group, so it doesn't count toward the 6-item group cap. Otherwise every 6-item list would page, and Back would hide behind "More…".
- **Groups everywhere.** All screens use one menu tree. A level shows at most 6 stops, including Back and More. Longer lists page automatically. Pointer users use the same lists, so every input mode reaches the same actions.
- **Optional keys.** Arrow keys move focus and Escape closes dialogs or goes back. These are conveniences only and are never required.
- **Speech default on.** Speech is on for a first standalone run and can be turned off on the first-launch screen and in Settings; a saved choice is kept. Where the browser has no speech, the option is disabled and says so.
- **Sound effects.** Short synthesised blips (no audio files) for focus moves and selection, so the volume control actually does something. Nothing plays until a key or switch has been pressed.

## Game engine (DS02–DS04)

- **One PR for DS02–DS04.** The engine, navigation, combat and encounters share one reducer and one set of validation rules, and the slice isn't playable end to end without all three. The plan asks for small PRs. These three milestones shipped as one PR so that every merged state is playable without stubs.
- **Retreat cost.** A successful retreat travels the chosen escape route and charges that route's fuel (minimum 1) plus the normal jump supplies, exactly once. Every slice route costs 1, which matches the plan's "spend 1 fuel".
- **Flee is always telegraphed.** An enemy with hull ≤3 and working engines shows "Attempting to flee" as the *next* round's intent. Mid-round, the only intent change is an attack becoming "Repair weapons" when its weapons were just destroyed, and the log announces it.
- **Projected result.** The combat screen shows "If you commit now". It's produced by resolving the round on a copy. Combat rounds draw no random numbers, so the preview is exact.
- **Steady Aim** applies automatically to the gunner's first shot in each combat, and the damage breakdown names it. That differs from the plan's "explicitly selectable" wording; it saves a scan step.
- **Out-of-combat treatment.** With a powered medbay, treatment is free once per crew member per stop. After that, or with the medbay unpowered, it costs 1 supplies. Each treatment restores 3 HP (+1 with a medic at medicine 2+).
- **Out-of-combat repair** costs 1 spare part and restores 1 integrity (2 with a conscious engineer at engineering 2+). Power isn't restored automatically.
- **Rest.** Free at a dock (fatigue to 0). Elsewhere it costs 1 supplies for −2 fatigue.
- **Stranded.** Declared only on the bridge, when no jump is affordable, no fuel can be bought here, and the one emergency tow is already used. Before that, the tow is offered as a bridge action with its cost.
- **Seeded outcomes.** Every encounter chance is rolled once when the encounter starts and stored in the save, so reloading can't re-roll it. Rewards are keyed in `claimed`, so they can't be granted twice.
- **ART05 named-crew art.** `salvage_boarding` replaces the generic derelict art only while Nia (whom it depicts) is aboard and conscious. The other ART05 images are not used yet.
- **Slice ending requirements.** Restore needs the Kestrel relay log (it holds the restart codes). There's no Relay Authority standing source in the slice, and `source_key` arrives with the full campaign. Isolate is always available. Destroy needs working weapons or the echo map, and hull above 3, because the discharge deals 3.

## Survival systems (DS06)

- **Fire and breach are telegraphed.** The raider's second attack is now the "Incendiary heavy shot". Its intent says it will start a fire in Engines if it reaches the hull. Brace, evasion or full shields can stop it. The tutorial fight strips the effect, so the first fight teaches the basics only.
- **Hazard rules.** Fire: −1 integrity in its room and −1 oxygen per tick. Breach: −2 oxygen per tick. At most one of each per room. A tick is each combat round (after the enemy acts, before life support) and each jump (on arrival, before life support).
- **Burn-out.** A fire goes out when its room reaches 0 integrity ("nothing left to burn"), so a fire can't drain oxygen forever from a wrecked room. A destroyed room can't catch fire. Breaches stay until sealed.
- **Clearing.** In combat, damage control on a fire or breach costs 1 CP and one crew member's order for the round, and uses no parts. Outside combat it's free, with no time pressure, matching free power changes. The jump preview warns if you jump with a hazard aboard.
- **Encounter hazards.** The Kestrel recorder failure also sets life support on fire. The ice-field failure also breaches cargo. Both previews say so.
- **Field patch (no soft lock).** Outside combat with no spare parts, one +1 field patch per stop is allowed on any system. A destroyed bridge (which blocks jumps) can therefore always be repaired, as long as anyone is conscious.
- **Morale.** A crew death costs every other living crew member 1 morale. Winning a fight gives conscious crew +1. Resting at a dock also gives +1 morale, once per crew member per stop. Optional trait bonuses (Improviser, Resolute, Steady Hands) need morale above 1. Low morale never makes crew disobey.
- **Fatigue** is unchanged from DS04: +1 after each fight, and skill bonuses are off at 4+. Rest clears it.
- **Save schema 2.** It adds `ship.fires`, `ship.breaches` and `intent.hazard`. Schema 1 saves migrate with empty lists.
- **Random-play check (not a proof).** `src/engine/sim.ts` enumerates every legal action using the reducer's own rules, and a seeded, progress-biased random player plays 30 runs per difficulty. That only shows those runs never got stuck. It does not prove that soft locks can't happen; the targeted DSQA regression tests cover the specific cases found so far. It is also not a balance measure.

## Enemies and tactical AI (DS07a)

- **Content unchanged.** `content/dead-signal/enemies.content05.json` is imported as supplied (`with { type: 'json' }`, so Vite, tsc and Node all load it) and validated at load; an invalid pack throws rather than silently degrading. The only override is the raider's DS06 incendiary heavy shot, kept so DS06 fire behaviour is unchanged.
- **AI.** `src/engine/ai.ts` is a direct port of the pack's `reference_ai.py` (FNV-1a tie-breaking, cooldowns, flee thresholds) and passes all 80 supplied policy fixtures. Choices depend only on the save's state and memory, so reloading never changes an announced intent.
- **Telegraphing.** The current-round intent is always exact. For adaptive enemies, scan-revealed future rounds are labelled "(forecast, may change)". Pattern enemies stay exact.
- **Readable without hover or disclosure.** Doctrine, moves, counterplay and the flee threshold are visible text. A `<details>` element was rejected because the switch scanner cannot open it. "Inspect enemy" (Plan group) speaks the same information.
- **Saves.** Schema 3 adds the enemy's AI memory and encounter key to combat. Migration 2→3 gives fresh memory and keeps a mid-fight intent. Deep validation (DSQA02) covers the new fields, and a test checks that every pack enemy, bosses included, produces valid saves across several rounds.
- **Scope.** DS07a adds the Glass Wasp as an optional fight at the ice field. Bosses, sector pools and random enemy selection come with the three-sector campaign (DS07c). Weapons and equipment are DS07b.

## Weapons (DS07b-1, CONTENT04)

The CONTENT04 pack (`content/dead-signal/equipment.content04.json`) is imported unchanged. It is validated at load, and an invalid pack fails loudly. The pack asks for incremental integration, so **only weapons are live**. Modules, upgrades, consumables and gear stay in the data, but are never stocked, sold or shown until their own handlers and UI have tests.

- **Loadout.** One installed weapon (the Pulse Laser at the start) and a hold of up to 8 loose item units. The four resource counters are separate and have no new limits.
- **Fire order.** The order carries the installed weapon's id. A fire order with no weapon id (from a schema 3 save) means the Pulse Laser, so a mid-fight save keeps its CP and damage. The engine checks: the exact installed weapon, working weapons, the minimum power, CP, spare parts and cooldown. At most one shot per round.
- **Damage order.** First drain `min(shield, shieldDrain)`, then `min(D, pierce)` goes straight to the hull, then the remaining shield absorbs the rest. Hull damage is bypass plus overflow, so nothing is counted twice. System damage only applies on a targeted hull hit. Weapons with no system damage (both ion weapons) offer only the hull target. This keeps the scan list short, and the engine rejects the other targets.
- **Ion.** A shot that does hull damage cancels the enemy's *interruptible* attack this round. It does nothing to recharge, repair or flee, and nothing to uninterruptible attacks. The Fire menu says which case applies before you commit, and the preview runs the same code as the commit.
- **Cooldown.** `cooldown 1` means the weapon fires in round R, is unavailable in R+1, and is ready in R+2. This is saved as `combat.weaponReadyRound`, which resets at the start of each fight. While the weapon is cooling down, the Attack key is disabled and says when it will be ready.
- **2 CP shots** cannot be combined with Brace.
- **Gunner, Steady Aim and the scan mark** add to every weapon unchanged. The Pulse Laser with no equipment gives exactly the old numbers, and the training raider fixture is unchanged.
- **Dock stock.** One seeded entry per enabled category (so one weapon for now). It is drawn by rarity weight (common 5, uncommon 3, rare 1) from items allowed in the current sector, with the seed `runId:nodeId`. It is stored on the first purchase. Because it is derived from the run, it never rerolls on reload or revisit. Equipment purchases do not touch essential stock, prices or discounts.
- **Buy, sell, install** happen only at a dock. A bought item goes to the hold, and a full hold refuses purchases. Installing is an atomic swap: the old weapon goes to the hold, so the ship is never unarmed. The installed weapon cannot be sold. Sale price is `floor(price/2)` (minimum 1), and the yard does not buy items back to resell. Every purchase, install and sale opens a confirmation showing the scrap change, the hold count and where the old weapon goes.
- **Accessibility.** Fire-order ids leave out the weapon id, because only one weapon is installed at a time. Learned scan paths and the existing tests are unchanged. The dock gains one top-level key (Hardware), and the part sale moved into the Trade group, so the dock menu still has 6 keys (7 when you owe tow debt).
- **Saves.** Schema 4 adds `equipment` (weapon, cargo, stock) and `combat.weaponReadyRound`. Validation rejects unknown weapons or items, a hold over 8, and unknown weapon ids in queued orders.
- **Not done yet:** balance simulations across builds. The pack says its numbers are proposed starting values; these are structural and rules tests only. Art per weapon is also left out: the pack's fx paths are not used yet, and the existing hit effects are reused.

## Utility modules (DS07b-2, CONTENT04)

Modules are now live alongside weapons. Upgrades, consumables and gear are still data only.

- **Slot.** There is one utility slot, empty at the start. Installing at a dock moves the module out of the hold, or swaps it with the installed one. **Remove** puts it back in the hold, which needs a free space in the hold and a dock. An installed module cannot be sold. The dock stocks one seeded module next to its weapon.
- **Rules, all checked in the engine.** The host system needs integrity ≥ 1. The named power system needs at least the listed power; this is a threshold, not a new power load. Other limits: CP from the data, one module order per round, uses per fight, and cooldown, saved as `combat.moduleUses` and `combat.moduleReadyRound`, which reset when a fight starts. Spare parts too. Uses and parts are spent only on commit. The preview runs the same code on a copy, so undo, cancel and reload spend nothing.
- **Effects.**
  - **Repair:** chosen room, up to 3. A destroyed reactor is refused, though the crew's emergency reactor repair stays legal. The Repair Drone needs reactor integrity 1 anyway. No crew bonuses or XP.
  - **Shield and oxygen restore:** clamped to the cap, and refused when already full.
  - **Heal:** a living injured crew member, and it revives someone incapacitated. The dead are refused.
  - **Mark:** replaces any mark, with no stacking. The mark's strength is saved as `combat.markBonus`: 3 from the Targeting Array, 2 from a tactical scan, and the latest one wins.
  - **Extended scan:** reveals intents without a mark.
  - **Clear fire / clear breach:** only a hazard that exists, and integrity is not repaired.
  - **Extended divert:** 1 up to the module's amount, using the same capacity checks as Divert.
  - **Incoming reduce:** cuts this round's enemy attack, never below 0. It replaces Brace (both ways round), can combine with Evade, and is applied after Brace in the order.
- **Where the keys are.** Defensive modules (Decoy Projector, Emergency Plating) sit in **Defend** next to Brace, which they replace. All others are in **Tactics**, and the group name shows the module, for example "Tactics, Repair Drone". Modules that need a target open a list of valid targets, split into pages by the menu as usual. The others are a single key. Every key shows CP, uses left, the host and power check, and the reason when unavailable.
- **Saves.** Schema 5 adds `equipment.utility` and the three combat fields. A schema 4 mid-fight save gets an empty slot and keeps the scan mark at +2. Validation rejects unknown modules, installed or queued.
- **Not done yet:** balance simulations, as for weapons.

## Ship upgrades (DS07b-3, CONTENT04)

Upgrades are live alongside weapons and modules. Consumables and gear are still data only.

- **Mounts.** There are two upgrade mounts in total, with at most one upgrade per system mount (hull, shields, engines, life support, reactor, medbay). Installing onto an occupied mount swaps atomically, and the old upgrade goes to the hold. A third upgrade on a new mount is refused until one is removed, and the hold entry shows that reason without being opened. Upgrades can only be changed at a dock, and an installed upgrade cannot be sold.
- **Capacities are derived, never accumulated.** Hull, shield and oxygen caps are always the base ship (30, 4, 10) plus the installed cap upgrades, recomputed by `applyCaps` on every install or remove. New capacity starts empty, and installing never refills anything. Removing an upgrade cuts current values down to the new maximum. The validator rejects a save whose caps do not match its upgrades. Caps are structural, so a damaged system does not remove them.
- **Reactor Coil:** +1 reactor power only at reactor integrity 3. When capacity falls, through damage or removal, the normal power shedding runs. Individual system power caps never rise.
- **Combat effects.**
  - **Ablative Hull:** reduces the first hull damage of each fight, after shields, by up to 2. If no hull damage is left, the system and crew harm and any hazard are skipped too.
  - **Fast Recharge:** +1 regen, only at shield power 2.
  - **Reserve Cell:** once per fight, after normal regen, while shields are powered and below the cap. It is only used up when it actually restores shield.
  - **Vector Nozzles:** Evade reduces 1 more, only at engine power 2.
  - **Closed-Loop Scrubber:** +1 oxygen per combat round while life support works. Not on jumps.
  - **Sterile Medbay:** +1 HP on normal Treat while the medbay is powered, in combat and on the bridge. It does not apply to drone healing.

  Once-per-fight flags are saved as `combat.upgradeUsed` and reset at the start of each fight.
- **Efficient Thrusters** are a choice, not automatic. Navigation shows a second key per route, "Jump to X with Efficient Thrusters (N fuel)", only when the discount would save fuel: thrusters ready in this sector, a jump that costs fuel, and no Navigator discount on that jump. Discounts never stack. The Navigator applies first and the thrusters are not spent. Retreats never use them. Use is saved per sector in `equipment.discountSectors`. The stranding check counts the discount, so a jump that is only affordable with thrusters is a legitimate way out.
- **Text.** The Ship screen's power text names the coil, the regen bonus and the real shield maximum. The Evade description uses the real reduction. The Loadout panel lists upgrades and how many mounts are used.
- **Saves.** Schema 6 adds `equipment.upgrades`, `equipment.discountSectors` and `combat.upgradeUsed`. Older saves migrate with no upgrades and base caps.
- **Not done yet:** balance simulations.

## Consumables (DS07b-4, CONTENT04)

Consumables are live. Only gear is still data only.

- **Shared rules.** One function (`applyConsumable`) serves both the bridge action `USE_ITEM` and the combat order `{ kind: 'item' }`. It removes exactly one unit together with the effect. It refuses no-op uses: full hull, oxygen, shield or morale, an unhurt target, no fatigue, an undamaged room, or a hazard that isn't there. It never targets the dead. No consumable gives scrap, fuel or parts, so there is no arbitrage.
- **Phases.** Bridge-only items (hull patches, comfort ration, rest pack) work on the bridge only. They are free and never advance the turn, jump or upkeep, and they need someone conscious. Combat-only items (shield charge, fire and breach capsules) work in combat only. "Either" items work in both, but not in encounter or dock scenes.
- **Combat.** An item costs its CP and needs a conscious operator with no other order this round, and only one item can be used per round. The unit is spent only on commit. Preview, undo and reload spend nothing. If the plan is no longer valid at commit, for example because shields lost power, the commit is refused and nothing is spent.
- **Specific rules.**
  - Emergency oxygen ignores life support.
  - Shield Charge needs working, powered shields.
  - The integrity kit cannot restore a destroyed reactor in combat, though the crew's emergency repair can. On the bridge it can.
  - Heal kits can revive incapacitated crew.
  - Morale and fatigue stay within 0 to 5.
- **Stock and stacks.** Docks stock 2 of their consumable. You can carry at most 3 of any one item, and the 8-item hold still applies. The validator rejects stacks over 3.
- **UI.** The bridge gets a "Use an item (N)" key only when something is usable there. Inside it, items that need a target open a list of crew or rooms, and every use opens a confirmation showing the effect and the count change. In combat, items sit under Ship operations as "Use an item (N)". **The operator is picked automatically**: the first conscious crew member with no order yet this round, and every key names them ("by Mara Venn"). This saves a scanning level per item. If nobody is free, the keys say so. Unusable items are disabled with a reason and the scanner skips them.
- **Saves.** No schema change: items already live in `equipment.cargo`. Queued `item` orders are validated.
- **Not done yet:** balance simulations, and gear.

## Crew gear (DS07b-5, CONTENT04)

All five equipment categories are now live.

- **Ownership.** Each crew member wears at most one gear item (`equipment.gear[crewId]`). Gear changes only at a dock. Giving an item to someone who already wears one swaps atomically, and their old item goes to the hold. Taking gear off needs hold space. Worn gear cannot be sold. Gear on a dead crew member does nothing and stays on the manifest until it is recovered to the hold at a dock, once.
- **Who benefits.** Gear only helps its wearer. Every bonus stops while the wearer is dead, has morale 1 or less, or has fatigue 4 or more. The crew screen shows each person's gear and, when it isn't working, the exact reason. Station gear also needs the wearer conscious at that station.
- **Effects.**
  - **Pilot Harness:** +1 Evade with the wearer as the conscious pilot and engines powered. It takes the larger of itself and Vector Nozzles rather than adding to them, so equipment adds at most 1.
  - **Gunnery Sight:** +1 damage on the first non-ion shot each fight, with the wearer as the conscious gunner. It is shown in the fire preview and spent on commit.
  - **Engineer Toolkit:** +1 integrity on the wearer's first repair each fight that uses a spare part, and only when that extra point would actually be restored.
  - **Medical Satchel:** +1 HP on the wearer's combat Treat. It takes the larger of itself and the Sterile Medbay.
  - **Armoured Suit:** stops the first point of damage each fight from a hit on the wearer's station. It gives no protection from lack of oxygen.
  - **Fatigue Monitor:** prevents the wearer's first post-combat fatigue gain each sector.
  - **Morale Recorder:** prevents the first encounter morale loss each sector. Resolute applies first, and the recorder is only spent when it actually prevents a loss.
- **Flags.** Once-per-fight flags are saved in `combat.upgradeUsed` as `itemId@crewId`. Once-per-sector flags are saved in `equipment.gearUsed` as `sectorId:itemId`, so moving the item to someone else in the same sector does not give a second use.
- **Not stocked yet.** The Nav Chart and the four skill-check items (Diplomat Badge, Lab Analyser, Triage Reader, Signal Decoder) have nothing to act on in the current content. Routes have no authored extra hazard details, and encounter checks have fixed odds with no chosen crew member. The pack says gear must not invent knowledge, so these items are never stocked (`LIVE_GEAR_KINDS`) until content that uses them exists. Nobody can buy something that does nothing.
- **Dock UI.** Hardware is now split into three sub-lists: For sale, In the hold, and Installed and worn. With five stocked categories, the flat list ran past one scan page. Each sub-list is short, and the path to an item is the same every time. When an action empties a sub-list, that list is disabled and focus returns to Hardware.
- **Saves.** Schema 7 adds `equipment.gear` and `equipment.gearUsed`. Validation checks that gear is known and belongs to a crew member.
- **Not done yet:** balance simulations.

## Crew voice lines (DS08-3: narrative01 N08 + CONTENT02 dialogue)

Crew now say short lines about what is actually happening. The lines come from two sources, read unchanged:
- **narrative01 N08**, `content/dead-signal/narrative01/N08.json`, a byte-for-byte copy from the 3D15 handover: 33 lines, three per trigger, covering fight start, enemy telegraph, hit confirmed, shield break, system damage, retreat, salvage found, repair complete, crew healed, trade complete and undocking.
- **CONTENT02's own lines** for each crew member: low hull, low oxygen, high fatigue, an ally incapacitated, victory, a new clue and level-up. `joined` was already said when someone joins.

**Rules (CONTENT02 rule 5):**
- **Real events only.** After each successful action, the reducer compares the state before and after. Rendering, scanning, previews, reloads and refused actions never trigger a line.
- **At most one line per action, by priority:** incapacitation, low oxygen, low hull, shield break, system damage, fatigue, fight start, telegraph, retreat, victory, hit, clue, level-up, salvage, repair, healing, trade, undocking.
- **Who speaks.** Only crew who are aboard and conscious; the dead, the absent and the incapacitated never speak. A line about someone ("an ally is down") is never said by that person. First-person lines (fatigue, level-up) are said only by that person.
- **Rotation.** Eligible speakers take turns in roster order per trigger, with a counter kept in the save.
- **Frequency.** N08 lines are flavour, so each trigger speaks at most once per stop. CONTENT02 lines fire on the crossing itself: hull to 10 or below, oxygen to 3 or below, fatigue to 4 or more, a new incapacitation, a victory, a new clue or a new level-up. Staying low says nothing more.
- **Order.** The line is logged after all of the action's own messages, so critical status is announced first and is never replaced.
- **Shown, logged and optional.** The combat screen shows the latest line with the speaker's portrait under the ships. The bridge log shows lines in italics, and the journal keeps them. Settings → Audio → **Announce crew voice lines** (on by default) keeps them out of speech and the screen-reader announcement while still showing them. No audio waits on a line, and scanning never moves because of one.

**Saves: schema 12** adds `voice` (the rotation counters and the stop each flavour trigger last spoke) and an optional `speaker` on log entries.

**What was not taken from the 3D15 handover, and why** (`docs/narrative01/` keeps its original docs and the integration audit):
- **N06** (story beats, guardian lines, finale speech) follows an 11-beat storyline with its own guardians and finale actions (broadcast, seal, handover). It does not line up with the CONTENT06 campaign, whose guardians are the Warden, the Quarantine Eye and the Last Gate, and whose finale is Restore, Isolate or Destroy. Its guardian lines are spoken by a generic "guardian unit", not crew.
- **N05 and N07** use six factions and five endings that the game does not have.
- **N01–N04** are missing from the archive, as the handover's own audit says.

All of these wait for a mapping decision or a revised pack. The 3D renderer is also not integrated: plan §14 lists a 3D engine under "what not to build yet".

## Side stories and trust (DS08-2, CONTENT02)

CONTENT02's 12 personal quests and 24 pair events (12 relationship arcs) are now playable. They are read unchanged from the pack, through the same requirement and effect adapter as the CONTENT01 encounters. Two additive effects come from the pack: `crewDelta` with `target: crewId`, and `trustDelta`.

**Stories are downtime, not encounters.** They happen only at a safe stop: on the bridge, with no fight, fire or breach. They cost no jump and give no encounter XP or upkeep, and they never interrupt an event. When stories are ready, the bridge shows **one** notice, "Side story: …". The rest wait in **Crew → Stories**. Opening a story costs nothing.

Each story offers its authored choices plus:
- **Later**, which is not an engine action and changes nothing;
- **Decline this story**, which is permanent, has no effects, and asks first with Cancel focused.

Results are shown first, then Continue. A quest's second stage can be played at once or deferred, and its first-stage costs never reapply. Every choice is recorded, and the journal lists each story with what was chosen.

**When they appear** (CONTENT02 rules 6–7):
- **Quests:** full campaign, sector 2 or 3; the protagonist conscious, level 2+, morale 1+, and at least two stops since joining. "Stops" is `visited.length`; at a safe stop the current one is resolved. The starting crew count from 0, and recruits from the stop where they joined, which is stored in `joinedAt`.
- **Pairs:** both crew conscious, with two stops together for the first event. The follow-up needs four stops together and two since the first event **completed**, so declining the first event removes the follow-up.
- **Interruptions:** if someone dies with their story in progress, it closes as interrupted and is never replayed. Incapacitated crew's stories are hidden until they recover.
- **Not in the slice:** the Drift slice has no stories, because the pack starts quests in sector 2.

**Trust** is one symmetric value per sorted pair, from −2 to +2; unrecorded pairs count as 0. Only pair events change it.
- **At +2:** a crew member who contributed to a **won fight** alongside a +2 partner gains +1 morale, at most once per sector however many such partners they have, and only if below the cap.
- **Shared cap:** this bonus shares the +1-per-recipient-per-event cap with Amara's Steady Command, so they never stack.
- **Fights only:** the engine records contributions only in combat, so "shared success" means a won fight.
- **Negative trust** changes the relationship words (strained, wary), never orders, skills or availability.
- **Where it shows:** the crew screen shows the selected crew member's trust, and the journal and Stories screens list every non-neutral pair.

**Debrief** (rule 8) shows each crew member's actual fate and their personal story's status. CONTENT02's closing lines ("…starts planning a portable clinic") appear only after a **victory**; a lost run states fates factually. The `died` line honours the lost in every case, and the debrief also lists side stories and relationships.

**Saves: schema 11** adds `stories`, `trust` and `joinedAt`, migrated as empty: everyone aboard counts as joined at the start. Validation rejects unknown stories, scenes or choices, unsorted or unknown pairs, and trust outside −2..+2.

**Not done here (DS08-3):** CONTENT02's situational dialogue lines (low hull, low oxygen, fatigue, victory and so on).

## Crew roster and traits (DS08-1, CONTENT02)

All twelve CONTENT02 crew are now defined from the pack: skills, HP, morale, role, biography, portrait, trait and dialogue. The starting trio is unchanged. Recruits join with their pack stats. Sana's and Elias's skills now follow CONTENT02 (Sana: navigation 2, engineering 2; Elias: medicine 2, diplomacy 2).

**Traits.** Each CONTENT02 trait id maps to an engine trait id (`TRAIT_FROM_PACK`), and the trait text comes from the pack. A trait works only while its holder is conscious, with morale 2 or more and fatigue 3 or less. That gate is stricter than the old "morale above 1" and now covers the starting trio too. Hooks:
- **Pathfinder** (Sana, on the bridge): −1 fuel on one jump per sector.
- **Reclaimer** (Tomas): refunds the part on his first paid repair per encounter.
- **Broker** (Vesper): −1 scrap on her crew's first dock purchase.
- **Load Balancer** (Rafi, on shields): +1 shield capacity while shields work.
- **Steady Command** (Amara): +1 morale after the first victory per sector in which she and another conscious crew member both contributed, only if below the cap.
- **Covering Fire** (Dax, on weapons): +1 damage on the first Pulse Laser shot per fight.
- **Listener** (Kit): +1 morale on the first successful rescue per sector, only if below the cap. Successful means a choice in a rescue encounter that changed something, or a skill check that passed.
- Triage (Elias), Resolute and Improviser keep their existing hooks.

**One bonus per stack group.** CONTENT02 says that at most one bonus from the same group applies to a transaction. Each trait therefore shares a group with the matching perk:
- Pathfinder with Navigator: only the source actually used is spent;
- Broker with Negotiator;
- Load Balancer with Shield Specialist;
- Covering Fire with Steady Aim;
- Triage with Field Medic;
- Reclaimer with Efficient Repairs.
Before this, Field Medic and Steady Hands stacked. That was a bug against the pack, and it is fixed.

**Inert traits stay inert and say so.** Mara's Cautious and Lyra's Analyst reveal authored route or anomaly details, and no content has those yet. The crew screen labels them "no effect yet" rather than faking an effect.

**Recruiting.** Eight recruits come from their CONTENT01 encounters, which already ran through the engine in DS07c. Docks hire **Sana** in the Drift slice, as before, and **Rafi** at campaign docks, at the same 8-scrap price. CONTENT02 describes Rafi as a maintenance tender at a supply dock, and Sana joins campaigns through her own rescue instead. The hire button's text now comes from the crew definition instead of being hard-coded. Recruiting is refused, with a reason and at no cost, when the crew is full (incapacitated crew hold berths), when the person is already aboard, or when they are dead. A recruit's CONTENT02 `joined` line is logged when they join. The other dialogue lines (low morale, refusal, quest) wait for the quest and relationship systems (DS08-2/3).

**Saves: schema 10.** The only migration is Sana's placeholder trait `wayfinder`, which never had an effect, becoming `pathfinder`. Crew already aboard keep the stats they were saved with.

**Not done here (DS08-2/3):** personal quests, the relationship track and CONTENT02's debrief lines.

## Campaign balance and skill-check gear (DS07c-3)

`npm run balance` now also plays 1500 full campaigns: 100 per policy and difficulty. Dock purchasing in the agent follows the fuel plan: fuel to 6, and supplies for six jumps at the crew's upkeep, limited by the 6 in stock. It also sells parts for fuel when short, as a player can. Numbers are in docs/BALANCE.md. Simulations show where the numbers sit, not whether the game is fun, and do not replace human or switch playtests.

**Findings (Standard unless stated):**
1. **The campaign is far harder than the slice.** It averages 48% across policies, inside the plan's 30–60%, but that average hides a split:
   - careful policies win 95–100% (Defensive 95%, Resource-preserving 100%);
   - Aggressive and Repair-first lose 100%;
   - the random Explorer wins 45% (36–45% across difficulties).
2. **The Quarantine Eye is the wall for anyone who takes hits.** Policies that fight every guardian while trading damage arrive in sector 2 with around 25–35 hull lost and die there. Careful policies fight the same guardians and lose no hull, so it is the same "defending is free" pattern as the slice (Balance simulations, finding 2), now with real consequences.
3. **Supplies are the campaign's real clock.** Crews reach the second and third docks with a median of **0 supplies**. A dock sells at most 6, which is exactly six jumps for three crew. A recruited fourth member doubles upkeep, to 2 per jump, so a crew of 4–6 starves unless events give supplies. Explorer losses are mostly stranding (30 of 100) and crew loss (18 of 100), almost all in the Quiet Beyond. Fuel on arrival at the third dock has a median of 1, and scrap a median of 10.
4. **Difficulty changes little for careful play** (Defensive 99 → 95 → 98%). For hit-taking play it moves Repair-first from 100% on Story to 0% on Standard.
5. **Endings vary only with choices.** Scripted policies always reach Restore (supervised). The Explorer reaches all five variants. Surviving to the finale is what predicts a win, not any particular earlier choice.

**Recommendations (not applied):**
- Decide whether supplies should be this tight. Options: larger dock supply stock, supply rewards in pool events, or upkeep per 3 crew rounded down.
- The "defending is free" recommendations from the slice report apply even more strongly here.
- Show a guardian's threat on the gate scene, so a player who is losing fights knows that escort is free.

**Skill-check gear (CONTENT04)** has had no use until now. Pack encounters in the campaign make skill checks, so Envoy Credentials, Lab Analyser, Triage Reader and Signal Decoder are now **stocked and wearable in campaigns only** (`isEnabled(item, campaign)`). Each gives +10 points on its skill's checks, up to 95%, shown before choosing. The Drift slice has no checks, so it still never sells them. The navigation chart (`hazard_detail`) still waits for authored route details.

## Three-sector campaign (DS07c-2, CONTENT06)

A **Full campaign** option on the launch screen plays the three CONTENT06 sectors: the Drift, the Shattered Relay and the Quiet Beyond. The **Short expedition** (the original Drift slice) is still the default and is unchanged, as are its saves: a schema 8 save migrates with `campaign: null` and stays a one-sector run. A slice run is never silently turned into a campaign.

- **Graph.** The fixed CONTENT06 templates. Each sector has 9 nodes and 4 possible seven-node routes: arrival, a pool event, the guaranteed dock, a pool event, archive, guardian, exit. Every edge costs 1 fuel, and there is no backtracking. Node ids are scoped (`the_drift:archive`), so visited, claimed, reward and retreat keys never collide.
- **Pool events.** Chosen and stored (`campaign.assigned`) for the whole sector when you enter it, before anything about them is shown. The choice uses a seeded hash of the run and node, so the same seed always gives the same events and reloading never changes them. Only CONTENT01/03 events of the slot's category and sector are used, and none twice in a run (`campaign.used`). CONTENT06 `spoilerGates` hold back late-story events (c01_096–100) even where their pack lists earlier sectors. An exhausted pool falls back through the sector's declared category order, then to a safe no-reward "Empty coordinates" event. Route notes name the category ("Salvage contact. Contents unknown until you arrive"), with "unknown" reward, and never hint at what an event holds.
- **Docks.** Each sector's dock uses the normal shop (fuel stock 6, enough for the 4 jumps to the exit plus 2 to the next dock). Its trade terms show a **fuel plan**: the fuel needed to leave the sector and reach the next dock, and how much more to buy. Equipment stock uses the sector's CONTENT04 pool.
- **Crossing sectors** is a bridge action at a resolved exit ("Continue to the Shattered Relay"). It is not a jump: no fuel, supplies, oxygen or other upkeep. Per-sector uses reset (crew traits and perks; gear and upgrade once-per-sector flags are keyed by sector already). The next sector's events are assigned and its arrival scene starts. This is one reducer action, so the save is atomic.
- **Guardians** are CONTENT06 gate scenes. Escorted passage is free and needs nothing. A credential needs the named clue. Fighting starts the CONTENT05 boss with normal combat rewards, claimed once per node. A retreat escapes along the forward edge to the exit at normal retreat cost, with no victory or salvage.
- **Finale.** At the Quiet Beyond's exit, "The Last Decision" always shows LANTERN's read-only explanation, with or without clues. CONTENT06's structured conditions map to engine requirements, checked in the reducer:
  - Restore needs the source key or Relay Authority standing 2;
  - Isolate is always available;
  - Destroy needs hull 4 or more and either the echo map or working, powered weapons (integrity above 0 and power 1 or more), and costs 3 hull.

  Every choice confirms. The preview and the confirmation name the variant you would get now and what a better variant needs. At commit the conditions are rechecked, the first eligible variant in `variantOrder` is applied, and `result.endingVariantId` is stored permanently. No RNG is involved, and the result can't be chosen twice.
- **Journal** (campaign): CONTENT06 clue descriptions, and **story notes** from story flags, labelled as record-keeping, not bonuses. **Debrief:** variant title, cost and future, the route across all sectors, faction standing, and clues out of 4.
- **Not yet:** CONTENT02 crew, personal quests and relationships (DS08). The richer CONTENT06 debrief with per-crew epilogues needs CONTENT02 (DS08). The campaign is not yet the default, and its balance is not yet tuned or reported (next stage).

## Pack encounters (DS07c-1, CONTENT01/03/06)

`src/content/packEncounters.ts` translates the 129 pack encounters (CONTENT01: 100, CONTENT03: 18, CONTENT06: 11) into the engine's encounter shape at load. The JSON files are unchanged. If a pack uses something the engine does not support, loading fails and so do the tests. The encounters are registered and saveable, but **no sector places them yet**: that is DS07c-2 (the three-sector graph). The authored Drift slice is unchanged.

- **Fields.** `requirements` become choice requirements. `outcomes.fixed` becomes effects, result and next. `success`/`failure` with `check` becomes a skill check. `next: combat` starts a fight with that CONTENT05 enemy. Long faction ids map to the live ones (relay_authority → authority, free_haulers → haulers, choir_of_silence → choir). No new reputation currencies.
- **Skill checks (CONTENT01 rule 4).** The best conscious crew member makes the check. Fatigue 4 or more means their skill doesn't count, so with nobody else qualified the odds drop. The odds are qualified 75% or unqualified 40%. Matching skill gear adds 10 points, up to 95%. The preview always says who rolls and the real chance. The roll is stored when the encounter starts, so reloading never rerolls it. Success and failure can lead to different scenes. Four CONTENT01 choices use this (e.g. c01_054: failing starts a fight).
- **Costs and safety (rule 3).** A choice's resource minimum is raised to the worst outcome's cost, so a failed check never spends what you don't have. A choice that could take the hull to zero is disabled with the reason. No event choice can end the run.
- **Recruits.** The eight CONTENT01 recruits (Sana, Tomas, …) need CONTENT02 crew definitions, which are DS08. Until then, those choices are disabled with "They cannot join this crew."
- **Story flags** (`setStoryFlag`) are stored once in `storyFlags` (schema 8). They give no bonus.
- **Art.** Each pack scene's art uses its named-crew image only if those crew are aboard and conscious, otherwise the fallback (rule 7).
- **Choices marked `confirm`** ask for confirmation, and the confirmation shows the preview.
- **Bundle.** Including the packs grows the bundle to about 520 kB (114 kB gzip). Vite warns about chunk size. Splitting the packs into a lazily loaded chunk can wait until load time is measured.

## Balance simulations (DS07b, plan §11)

`npm run balance` plays seeded runs through the real reducer and writes `docs/BALANCE.md`. It covers 200 runs per policy and difficulty (3000 in total), plus a combat arena: one fight per item and enemy, from a fresh ship. It is local and offline, and is not part of `npm test` or CI. A unit test (`tests/unit/balance-agent.test.ts`) keeps the agent working as the game changes.

**Method.** There are four policies from the plan (Aggressive, Defensive, Repair-first, Resource-preserving) and one Explorer policy that picks routes and choices at random to measure which choices matter. Policies act only through `resolve`, so they can't do anything a player couldn't. They defend only against hits that would get past the shields, and if three shots in a row do no hull damage they divert power to weapons and scan, as a player would. Simulations do not show whether the game is fun, readable, or tiring with a switch, and they do not replace human playtests.

**Findings (current Drift slice, numbers in BALANCE.md):**
1. **Far too easy.** All five policies win 100% of runs on every difficulty: 0 defeats in 3000 runs and no stuck runs. The plan's Standard target is 30–60%.
2. **Defending is free and complete.** Every enemy attack is telegraphed, shields regenerate every round, and Brace (−3) plus Evade (−2/−3) fit in the 2 CP of one round. A player who defends only against hits that would get past the shields, and fires otherwise, loses no hull. In the arena the starting ship with no equipment beats 19 of 20 CONTENT05 enemies, including all three sector bosses, with 0 hull lost; the 20th flees. Rounds cost nothing, so caution only makes fights a little longer. This is the dominant strategy.
3. **Difficulty doesn't change outcomes.** It scales enemy damage, which only matters to a player who takes hits: the Aggressive policy loses 7.5, 10.4 and 13.4 hull on Story, Standard and Hard. Careful policies are unaffected.
4. **Choices don't change survival.** No route or encounter choice moves the Explorer win rate. The Isolate ending has no requirements, so reaching Kappa-7 always wins.
5. **Equipment bought in the slice is never used.** Lantern Yard is the only dock, and its only route leads to the final relay, so 0 of 934 runs that bought equipment had a fight afterwards. Scrap on arrival (median 15, p10 12) affords any single Drift item.
6. **Cooldown weapons let enemies escape.** Ion Disruptor, Cold Spike, Breaker Beam, Piercing Rail and Arc Cutter leave enemies at their flee threshold during cooldown rounds. In the Drift arena, 33–78% of their fights end with the enemy fleeing, with no salvage. The Pulse Laser is the best or joint-best weapon in every arena table. Ion lock works, in that the ship loses no hull with it, but it slows kills. The pack's suggested ion restriction (one interruption every two rounds) is already met by its cooldown.
7. **Turtling can stall a fight.** When a player keeps defending, the Glass Wasp's adaptive AI switches to a 2-damage sting every round, which Brace alone blocks, so a player who answers every attack with Brace and Evade never fires. Weapons at power 1 (3 damage) also can't break the Wasp's shield of 3 plus regeneration without Scan or more power. A player can always retreat or reallocate power, so this is not a soft lock.
8. **No required fight or ending needs bought equipment.** The policies that never buy any win every run.

**Recommendations. These need a design decision and none are applied:**
- **Tune after DS07c.** The 30–60% target is for the whole campaign, and DS07c adds two sectors (CONTENT06). Tuning the one-sector slice alone would be undone.
- **Give defending a cost or a limit.** For example: Brace and Evade not in the same round; Brace −2; shields not regenerating in a round you Brace; or per-round pressure such as enemy escalation after a few rounds, or oxygen or fatigue cost from long fights. Any of these makes risk real for careful players, which no difficulty multiplier on damage can do.
- **Make Hard change more than damage.** For example enemy hull and shield, fewer command points on Hard, or smaller rewards.
- **Put a dock before a fight,** or another fight after Lantern Yard, so equipment can matter in the slice.
- **Revisit flee thresholds for cooldown weapons,** or give fled enemies partial salvage.
- **Accessibility:** a hint when three shots in a row do no hull damage ("Their shields are absorbing your shots: try Scan or more weapons power") would help switch users who can't afford trial and error.

## Cockpit HUD (UI overhaul)

The first UI read as a web page, so the owner asked for an overhaul and chose the cockpit HUD direction (mock-up: `design/cockpit-hud-mockup.html`).

- **One fixed game screen.** No page scrolling. The layout has three parts: a HUD bar (segmented hull, shield and oxygen gauges, LCD store counters, hazard alarms), the main viewscreen (a glass screen in a metal bezel that scrolls inside itself), and the command console (physical-looking keys). Screens without a ship, such as the title and settings, drop the HUD bar.
- **Screen layouts.** The bridge shows the ship schematic on the viewscreen, with goal and log side screens. Encounters show the scene art and a dialogue box with the speaker's portrait when they are crew. Combat is a battlefield: both ships with health and shield plates, a red enemy-intent card, numbered order slots per command point, and a one-line projection. The full details sit in side screens below.
- **The scanned key lights up amber.** It gets a thick outline, a ▶ marker and an underlined label, so focus is never shown by colour alone. Disabled keys are hatched and dashed, with their reason shown.
- **The access layer is unchanged.** The scanner, menu tree, live regions, ids and text values stay the same. The HUD keeps its readable text (for example "Fuel 7") for screen readers and tests; gauges and plates are decorative duplicates.
- **Large text.** The switch from the fixed console to a scrolling stack uses a container query in em, because a media query's rem ignores the player's text-size setting. On a 1280 px screen the console holds at 18 and 22 px text and stacks at 26 px. Everything fits 360 px with no horizontal scroll.
- **High contrast.** Drops textures, gradients, glows and the title art. Panels become black with white borders, and the lit key is yellow.
- **Motion.** The UI adds no animation; the scanlines are static.
- **Fonts.** System fonts only: Bahnschrift and Cascadia Mono, with fallbacks. Bundling a display font would need an open-licence font file, so it is left for the owner to decide.

## QA fixes (DSQA01–DSQA09)

- **DSQA01: emergency patch.** A destroyed bridge or reactor (integrity 0) with no spare parts always gets its own +1 emergency patch each stop. It doesn't use the stop's general field patch, so spending that patch elsewhere can never strand the ship.
- **DSQA02: deep save validation.** `src/storage/validate.ts` checks every nested value's type, range and references: ship systems and power, hazards, the crew roster and stations, inventory, factions, clues, encounter id, scene and rolls, combat enemy, intent and orders, log, stats and result. Older saves are migrated on a copy and then validated. Saves are validated the same way before they are written.
- **DSQA03: save and quit.** Leaving to the title saves first. If the save fails, the session is kept and a dialog offers four choices: Cancel (first and focused), Try again, Export the save as a file, or leave without saving (behind a confirmation).
- **DSQA04: stranding.** At a dock, the stranding check counts every legitimate recovery: paying tow debt, selling spare parts, and buying fuel within the remaining stock at the real per-unit prices, including Negotiator and Free Haulers discounts. Shop pricing now lives in `src/engine/shop.ts`, which the shop, the check and the UI all use. Multi-unit purchases are priced per unit, the same as buying one at a time.
- **DSQA05: combat report.** A round's report is built from that round's events, not from a slice of the capped 80-entry log.
- **DSQA06: jump preview.** The preview runs the real jump on a copy of the state. So hazard burn and burn-out, power shedding, oxygen clamping, crew harm and run-ending outcomes are exactly what the jump will do. The confirm dialog lists them.
- **DSQA07: retreat fuel.** Retreat validation, the order description and the actual travel all use `retreatFuelCost()`: the jump cost after Navigator, minimum 1.
- **DSQA08: damaged saves.** The recovery screen shows the complete damaged save (no truncation). It adds switch-selectable Export (download a file) and Copy (clipboard) actions. The damaged save is never changed.
- **DSQA09:** an end-to-end test wins a full campaign using only the one-switch control (auto-scan, a single key). It covers combat (including putting out a fire), repairs, trading, save and resume, and the ending.
- **Bug found by the DSQA09 run: scan trap at the dock.** With 5 or fewer hull points missing, the hull menu showed two options with the same amount, and so the same id (for example "Repair 5" and "Repair all 5"). The scanner located focus by id, so it bounced between those two buttons forever and never reached Back, trapping a one-switch player. Fixes: the hull amounts are deduplicated (`hullOptions`); the scanner steps from the element it actually highlighted; any duplicate menu id now logs a console error; and the E2E tests fail on console errors.

## DS09-1: campaign balance, campaign by default, plan amended for 3D (2026-12-12)

The owner made four decisions: full 3D with the 3D15 demo layout (plan §14 amended), a dock top-up plus a softer sector 2 guardian, the campaign as the default launch, and asking ChatGPT for narrative N01–N04 and the ART08 audio pack.

- **Dock relief.** The first arrival at the Relay and Beyond campaign docks gives 3 free supplies, logged as "Relief stores". There is none at the Drift dock and none on a revisit. Before this, the median supplies on arrival at both docks was 0; it is now 3.
- **Quarantine Eye.** Hull 23 → 20, Isolation discharge 8 → 7. As with the training raider, this is an engine override in `src/content/enemies.ts`. The CONTENT05 file is unchanged, and `PACK_ENEMIES` keeps the supplied values.
- **Bug found in the balance agent.** When a discharge wrecked the reactor and no parts were left, the weapons had no power. The agent only diverted power after three wasted *shots*, so it never fired again. After the Eye was softened, one Story fight hit a stalemate and the unit test caught it. Every policy now diverts power and repairs when it cannot fire at all. This bug, not the Eye, caused most of Repair-first's 0% campaign win rate.
- **Each change measured separately** (Standard, 60 campaigns per policy, after the agent fix):

  | Eye | Dock relief | Overall | Explorer | Repair-first | Aggressive |
  |---|---|---|---|---|---|
  | Pack values (23 hull, 8 discharge) | none | 67% | 45% | 90% | 0% |
  | Pack values | +3 | 71% | 57% | 100% | 0% |
  | Softer (20 hull, 7 discharge) | none | 68% | 45% | 98% | 0% |

  Most of the gain comes from the relief. The softer Eye barely changes Standard; it matters on Story, where Aggressive goes from 0% to 39%. Aggressive still loses on Standard because it never defends against the telegraphed discharge, which is the counterplay the guardian is built to teach.
- **Result:** the Standard campaign win rate is 71% over the scripted policies, above the plan's 30–60% target for an experienced player. These bots do not stand in for players (plan §11), so the target should be checked in human playtests before any further tuning.
- **Campaign by default.** "New expedition" launches the three-sector campaign; the one-sector Drift run is the "Short expedition" option. The end-to-end tests that play the Drift run now select it explicitly.

## Narrative: Ad Astra Per Aspera canon (NARR-AAPA)

The owner chose to set the game fully in the SCP wiki's *Ad Astra Per Aspera* canon, naming the Foundation and the EAD directly. The full editorial review and story bible are in `docs/narrative-editorial/EDITORIAL_REVIEW.md`.

- **Text only.** Every record id, clue, guardian, choice, effect, ending condition and variant title is unchanged. The rewrite covers CONTENT06 (campaign spine), CONTENT03 (factions), CONTENT02 (crew bios, lines, quests and debriefs) and narrative01 N01–N08.
- **The truth.** The Lattice (the relay network) was built by the Foundation's EAD. Its reference clock began receiving corrections before they were sent (the Cadence). LANTERN, the containment AIC, severed the network. Operators were given amnestics, and the officers who could approve a restart no longer remember why. The failsafe was right, and nobody sabotaged anything. The new question is who gets to know, and who decides.
- **Spoiler timing.** Post-truth hails fire on `relay_log` (sector 1), so they only mention what Kestrel shows: a deliberate isolation and a Foundation stamp. Amnestics are revealed in the sector 2 archive. Crew talks foreshadow (Elias's protocol, Rafi's missing memory gap) without naming the Cadence.
- **Formal voices.** Amara and Vesper never use contractions. Everyone else does.
- **Licence.** The story text is CC BY-SA 3.0 with credit to the AAPA authors, on the Credits screen and in the README. The code licence is unchanged.
- **Pool encounters (follow-up).** All 100 CONTENT01 encounters and 10 follow-ups were rewritten in `docs/content01/encounters-source.txt` and `followups-source.txt` and rebuilt with `build_content.py`, which now reads and writes UTF-8 explicitly and rotates six exit lines instead of repeating one. Only the prose changed; every id, label, effect, requirement and check is identical (verified by diffing the JSON with text fields removed). Generic encounters never name a crew member who might be absent or dead, except the recruitment events about that person. The late signal events (c01_096–100) name LANTERN and the amnestics; earlier ones only foreshadow.
- **Still to do.** the `n01_n07_epilogue_truth_01` record now fits `restore_verified`. That record was left out under an earlier owner decision, so it still is.


## Piercing shot on Standard and Hard (2026-12-31)

One defensive tactic won every automated campaign without losing hull. The owner asked for a gentle version of a piercing shot, tuned so casual players on Standard still win about half, and then for the same shot on Hard.

- **Rule.** On Standard and Hard, shields stop only 1 damage from the Quarantine Eye's Isolation discharge. Brace, evade, damage, target and timing are unchanged. The rule is the `PIERCING` table in `src/engine/combat.ts`, one line per difficulty; Relaxed and Story are `null` and play as before.
- **Warning.** It is in the intent text (also spoken and logged), the one-line fight summary, the hint and the enemy's move list. The forecast runs the real round, so it is exact.
- **Why only the Eye.** The Explorer defends in the same way as the Defensive policy, so whatever beats one costs the other. Over 400 Explorer campaigns on Standard, adding the Drift Warden gave 198 wins (just under half), and the Last Gate with the Eye (shields stopping 1 at the Gate and 2 at the Eye) gave 159.
- **Hard.** The discharge does 8 there, so bracing and evading together usually still lets 1 or 2 through and damages the reactor. The Defensive policy already braces and evades against it, so the warned version plays the same. Both lose only by running out of fuel. Resource-preserving loses every time at the Eye.
- **Saves.** The limit is stored on the shown intent (`shieldStops`, optional). A save made while the discharge was already showing keeps the ordinary shot it promised.
- **Balance agent.** It never repaired a destroyed bridge, so it stopped after winning some fights on Hard. It now uses the free emergency patch. This changed no Standard result below.

| Automated player | Games each | Standard before | Standard after | Hard before | Hard after |
|---|---|---|---|---|---|
| Explorer (random choices) | 400 | 58% (232) | 52% (206) | 51% (203) | 32% (128) |
| Defensive (always defends the same way) | 100 | 100% | 96% | 100% | 93% |
| Defensive, but braces and evades when warned | 100 | 100% | 100% | 100% | 93% |
| Good player (one round of lookahead, some mistakes) | 20 Standard, 40 Hard | 100% | 100% | 100% | 100% |
| Repair-first | 100 | 100% | 100% | 96% | 96% |
| Resource-preserving, fighting every guardian | 100 | 100% | 80% | 100% | 0% |

Seeds are the same before and after. `docs/BALANCE.md` was generated before this change.

## Sector threats on Standard and Hard (2026-12-31)

The owner chose to give each sector one threat that no route avoids. The rules are in `src/engine/threats.ts`; Relaxed and Story keep free escorts, no fatigue and the old text.

- **Sector 1, Drift Warden.** The escort costs 3 supplies, or all of them if there are fewer. With none, it is free. The echo map still passes free.
- **Sector 2, Quarantine Eye.** The escort's scan does 2 damage to the shield system. If that is already destroyed, it is free. The crew manifest still passes free.
- **Sector 3, the Cadence.** Crossing into the Quiet Beyond gives everyone 2 fatigue, up to the usual 5. The bridge warns first and names anyone it would leave too tired to use skills. The Last Gate's escort and the source key are free.
- **Shown first, then asked.** The cost is on the route, on the choice and in a confirmation. A free choice still takes one press.
- **Never stuck.** No choice is ever unavailable for lack of supplies or shields, and fuel is never taken, so the fuel plan stays true.
- **Charged once.** An escort is paid when chosen and the Cadence is applied by the crossing itself. There are no dice, and no new save data.
- **The Cadence line** names Kit and Dax when they are aboard and conscious; otherwise it names two people who are.

| Automated player | Games each | Standard before | Standard after | Hard before | Hard after |
|---|---|---|---|---|---|
| Explorer (random choices) | 400 | 52% (206) | 50% (201) | 32% (128) | 31% (124) |
| Explorer who takes every escort | 100 | 9% | 8% | 6% | 4% |
| Explorer who shows the record when it has it | 100 | 11% | 11% | 4% | 4% |
| Defensive, fights every guardian | 100 | 96% | 96% | 93% | 93% |
| Repair-first, fights every guardian | 100 | 100% | 100% | 96% | 96% |
| Good player, fights every guardian | 20 | 100% | 100% | 100% | 100% |

Seeds are the same before and after. Players who avoid the guardians mostly lose by running out of fuel, before and after, because they miss the guardians' salvage.
