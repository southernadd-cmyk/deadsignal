# Enemy catalogue

| Enemy | Sector(s) | Hull | Shield | W/E/S | AI | Flee HP |
|---|---|---:|---:|---|---|---:|
| Raider cutter "Gnash" | drift | 12 | 2 | 2/2/2 | pattern | 3 |
| Maintenance drone 17 | drift, shattered relay | 9 | 1 | 1/1/1 | pattern | Never |
| Needle-class interceptor | drift, shattered relay | 10 | 2 | 2/3/1 | adaptive | 4 |
| Claim-jumper barge | drift, shattered relay | 15 | 3 | 1/2/2 | adaptive | 5 |
| Relay sentinel | shattered relay, quiet beyond | 18 | 4 | 3/1/2 | adaptive | Never |
| Rust Jackal skiff | drift | 8 | 0 | 1/2/0 | pattern | 3 |
| Tollkeeper customs cutter | drift, shattered relay | 13 | 2 | 2/2/1 | adaptive | 4 |
| Scrap Mantis recycler | drift, shattered relay | 13 | 1 | 2/1/1 | pattern | 3 |
| Glass Wasp scout | drift, shattered relay | 7 | 3 | 1/2/1 | adaptive | 4 |
| Drift Warden blockade ship | drift | 17 | 3 | 2/2/2 | pattern (guardian) | Never |
| Red Switch sabotage cutter | shattered relay, quiet beyond | 15 | 3 | 2/2/2 | adaptive | 4 |
| Suture repair drone | shattered relay | 14 | 2 | 3/1/1 | adaptive | Never |
| Ghost Lancer pursuit frigate | shattered relay, quiet beyond | 16 | 2 | 3/3/1 | adaptive | 5 |
| Ledger armoured transport | shattered relay, quiet beyond | 21 | 4 | 2/1/3 | adaptive | 6 |
| Quarantine Eye | shattered relay | 23 | 5 | 3/2/3 | pattern (guardian) | Never |
| Hollow Voice relay drone | quiet beyond | 16 | 4 | 2/1/2 | adaptive | Never |
| Oathbreaker corsair | quiet beyond | 19 | 3 | 3/2/2 | adaptive | 4 |
| Last Courier escort | quiet beyond | 18 | 4 | 2/3/2 | adaptive | 6 |
| Quiet Vault recovery ship | quiet beyond | 24 | 5 | 2/1/3 | adaptive | 5 |
| Last Gate sentinel | quiet beyond | 27 | 5 | 3/2/3 | pattern (guardian) | Never |

## Raider cutter "Gnash"
Aggressive and predictable: fires a light pulse, then a heavy shot, then stops to recharge shields. Repeats.

Counterplay: Fire at weapons to prevent the heavy shot; recharge round is a chance to scan or repair.

Pattern: Pulse shot (4 damage to weapons) → Heavy shot (6 damage to engines) → Recharge shields (+2).
Rewards: {'scrap': [4, 7], 'fuel': [0, 2], 'parts': [0, 1]}

## Maintenance drone 17
A maintenance unit mistakes your ship for obstructive debris.

Counterplay: One penetrating weapons hit forces repair; exploit its calibration cycle.

Pattern: Cutting pulse (3 damage to weapons) → Recharge shields (+1) → Calibration shot (4 damage to bridge).
Rewards: {'scrap': [3, 5], 'fuel': [0, 1], 'parts': [1, 2]}

## Needle-class interceptor
A fast patrol cutter tries to prevent a jump rather than destroy its quarry.

Counterplay: Protect engines; its fragile shield emitter is an excellent target.

Pattern: Pursuit pulse (4 damage to engines) → Sensor shot (3 damage to bridge) → Recharge shields (+2).
Rewards: {'scrap': [4, 6], 'fuel': [1, 2], 'parts': [0, 1]}

## Claim-jumper barge
A converted hauler hoards power for shields and salvage machinery.

Counterplay: Target its single weapon integrity or break the shield bank before attrition sets in.

Pattern: Salvage bolt (4 damage to weapons) → Recharge shields (+3) → Clamp burst (5 damage to cargo).
Rewards: {'scrap': [5, 8], 'fuel': [0, 1], 'parts': [1, 2]}

## Relay sentinel
An automated guardian maintains the quarantine perimeter.

Counterplay: Weak engines do not matter if it never flees; interrupt attacks and disable shields.

Pattern: Containment pulse (5 damage to weapons) → Isolation beam (6 damage to reactor) → Recharge shields (+3).
Rewards: {'scrap': [7, 10], 'fuel': [0, 2], 'parts': [1, 2]}

## Rust Jackal skiff
Desperate opportunists fly an unshielded, improvised ship.

Counterplay: One direct hit at weapons suppresses its attack; consider letting it escape to save time.

Pattern: Scrap shot (4 damage to cargo) → Close pass (3 damage to engines).
Rewards: {'scrap': [3, 5], 'fuel': [0, 1], 'parts': [0, 1]}

## Tollkeeper customs cutter
A corrupt checkpoint cutter tries to immobilise unauthorised ships.

Counterplay: Brace against the detention burst, keep your bridge and engines functional for retreat.

Pattern: Inspection beam (4 damage to bridge) → Detention burst (5 damage to engines) → Recharge shields (+2).
Rewards: {'scrap': [4, 7], 'fuel': [1, 2], 'parts': [0, 1]}

## Scrap Mantis recycler
Industrial cutting tools have been repurposed as close-range weapons.

Counterplay: The hull shear is particularly dangerous; disable weapons or spend CP on protection.

Pattern: Cutting torch (5 damage to cargo) → Hull shear (5 damage to weapons) → Repair weapons (+1).
Rewards: {'scrap': [5, 7], 'fuel': [0, 1], 'parts': [2, 3]}

## Glass Wasp scout
A lightly built scout depends on an oversized shield emitter.

Counterplay: Strip shields, then disable weapons or engines before it runs.

Pattern: Sensor sting (3 damage to bridge) → Recharge shields (+3) → Tracking pulse (4 damage to engines).
Rewards: {'scrap': [3, 6], 'fuel': [0, 1], 'parts': [0, 1]}

## Drift Warden blockade ship
Sector guardian. The breaker salvo is signalled by a fixed four-round cycle.

Counterplay: Use the second round to scan or recover; keep weapons intact before round three.

Pattern: Blockade shot (5 damage to engines) → Recharge shields (+2) → Breaker salvo (7 damage to weapons) → Patrol pulse (4 damage to bridge).
Rewards: {'scrap': [8, 10], 'fuel': [1, 2], 'parts': [1, 2]}

## Red Switch sabotage cutter
Saboteurs attack working infrastructure rather than the hull alone.

Counterplay: Protect reactor and life support; brace can prevent system damage entirely.

Pattern: Bus spike (5 damage to reactor) → Coolant strike (5 damage to life_support) → Recharge shields (+2).
Rewards: {'scrap': [6, 9], 'fuel': [0, 2], 'parts': [1, 2]}

## Suture repair drone
A self-maintaining drone chooses weapon repairs when damaged.

Counterplay: Sustained hull hits win faster than endlessly attacking a self-repairing gun.

Pattern: Tool pulse (4 damage to weapons) → Repair weapons (+1) → Cutting sweep (5 damage to shields).
Rewards: {'scrap': [5, 8], 'fuel': [0, 1], 'parts': [1, 3]}

## Ghost Lancer pursuit frigate
A pursuit ship reserves its heavy shot for exposed systems.

Counterplay: Break shields early, then keep the bridge safe; hull pressure may force withdrawal.

Pattern: Needle burst (5 damage to engines) → Lance shot (7 damage to bridge) → Recharge shields (+2).
Rewards: {'scrap': [7, 9], 'fuel': [1, 2], 'parts': [0, 2]}

## Ledger armoured transport
An armoured syndicate freighter favours survival over aggression.

Counterplay: Shield-targeted fire or CONTENT04 shield drain breaks the defensive cycle.

Pattern: Escort battery (4 damage to weapons) → Recharge shields (+3) → Cargo defence (5 damage to shields).
Rewards: {'scrap': [7, 11], 'fuel': [1, 3], 'parts': [1, 3]}

## Quarantine Eye
Sector guardian. A precharged discharge is not vulnerable to ion interruption, but still depends on working weapons.

Counterplay: The fixed recharge turn is recovery time. Destroy weapons or use defensive orders against the discharge.

Pattern: Quarantine pulse (5 damage to weapons) → Recharge shields (+3) → Isolation discharge (8 damage to reactor) → Sensor sweep (4 damage to bridge).
Rewards: {'scrap': [9, 12], 'fuel': [1, 2], 'parts': [1, 3]}

## Hollow Voice relay drone
Faulty rescue protocol targets life support and medical equipment.

Counterplay: Keep oxygen and treatment available. Shields stop the targeted damage.

Pattern: Carrier pulse (5 damage to life_support) → Echo burst (6 damage to medbay) → Recharge shields (+3).
Rewards: {'scrap': [6, 9], 'fuel': [0, 2], 'parts': [1, 2]}

## Oathbreaker corsair
An experienced corsair pressures the largest remaining escape risk.

Counterplay: A damaged engine is a dangerous loss; aim at weapons, then hull or engines to control the outcome.

Pattern: Broadside (6 damage to weapons) → Drive breaker (7 damage to engines) → Recharge shields (+2).
Rewards: {'scrap': [8, 11], 'fuel': [1, 2], 'parts': [1, 2]}

## Last Courier escort
An escort with orders to survive and deliver a last transmission.

Counterplay: If salvage matters, disable engines before lowering hull to six. Otherwise allow withdrawal.

Pattern: Escort pulse (5 damage to bridge) → Recharge shields (+3) → Egress strike (6 damage to engines).
Rewards: {'scrap': [7, 10], 'fuel': [2, 3], 'parts': [0, 2]}

## Quiet Vault recovery ship
A fortified recovery vessel prioritises keeping its salvage intact.

Counterplay: Shield control is valuable; avoid spending all your parts on a fight you can leave.

Pattern: Recovery bolt (5 damage to cargo) → Recharge shields (+4) → Shield saw (6 damage to shields).
Rewards: {'scrap': [8, 12], 'fuel': [1, 2], 'parts': [2, 3]}

## Last Gate sentinel
Final guardian. Its purpose is to prevent unsafe relay access, not to choose the ending for you.

Counterplay: Plan around the two recovery turns and the precharged discharge. Disabling weapons still prevents the discharge.

Pattern: Gate pulse (6 damage to weapons) → Recharge shields (+3) → Failsafe discharge (8 damage to reactor) → Containment sweep (5 damage to life_support) → Recharge shields (+2).
Rewards: {'scrap': [10, 14], 'fuel': [1, 3], 'parts': [2, 3]}
